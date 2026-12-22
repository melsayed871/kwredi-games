// The detector and the tracker only see clean camera frames. Draw the lights
// in tree-relative coordinates so the same projection goes into the export.
'use strict';
function makeTreeScene() {
  // The lettering alone, traced directly from the supplied KW RED SVG polygon.
  const logo = new Path2D('M102.4 154.4 102.4 357.6 130.9 357.6 130.9 309.8 151.6 289.3 180.5 357.6 209.2 357.6 171.0 266.9 197.9 237.2 249.9 357.6 260.9 357.6 299.8 264.5 339.4 357.6 350.2 357.6 409.6 220.5 380.6 220.5 344.8 303.7 310.1 220.5 290.0 220.5 255.0 303.7 219.1 220.5 181.3 220.5 130.9 270.9 130.9 154.4Z');
  const sample = document.createElement('canvas');
  const read = sample.getContext('2d', {willReadFrequently:true});
  let worker, unavailable=false, busy=false, next=0, hit, target, lost=0, start=0;
  let style=0,choice='auto', taps=[], aspect=0;

  function reset(mode='auto') {
    worker?.terminate();
    worker=null; unavailable=false; busy=false; next=0; hit=null; target=null; lost=0;
    choice=mode; taps=[]; votes=null;
  }
  function scan(canvas,now) {
    if (unavailable || busy || now<next) return;
    try {
      if (!worker) {
        const job=worker=new Worker('tree-match.js?v=30');
        job.onmessage=e=>{
          if(worker!==job)return;
          hit=e.data;busy=false;
        };
        job.onerror=()=>{
          if(worker!==job)return;
          unavailable=true;busy=false;job.terminate();worker=null;
        };
      }
      sample.width=Math.round(512*canvas.width/Math.max(canvas.width,canvas.height));
      sample.height=Math.round(512*canvas.height/Math.max(canvas.width,canvas.height));
      read.drawImage(canvas,0,0,sample.width,sample.height);
      const image=read.getImageData(0,0,sample.width,sample.height);
      worker.postMessage(image,[image.data.buffer]);
      busy=true;
      next=now+(target && !lost ? 1250 : 330);
    } catch { unavailable=true; }
  }
  // Posters, shelves and faces can match a tree by chance. A strong match counts
  // at once. A weak one must come back in the same place before lights appear.
  let votes=null;
  function sure(m,now) {
    if (target && target.id===m.id) return true;
    if (m.score>=10) { votes=null; return true; }
    const same=votes && votes.id===m.id && now-votes.time<2600 &&
      Math.hypot((m.x-votes.x)*aspect,m.y-votes.y)<m.height*.06 && Math.abs(m.height/votes.height-1)<.07 && Math.abs(m.roll-votes.roll)<.07;
    const total=(same?votes.total:0)+m.score;
    votes={id:m.id,x:m.x,y:m.y,height:m.height,roll:m.roll,time:now,total};
    return total>=21;
  }
  function anchor(model,reference,now) {
    // Aim at the upper branches rather than a guest standing at the trunk.
    const pin=makeScenePin(Math.min(.26,model.height*(model.id===3?.30:.23)));
    const pose={x:model.x,y:model.y,roll:0,zoom:1};
    const tracked=pin(reference,pose)==='locked';
    if (!target || target.id!==model.id) start=now;
    target={...model,pose,pin:tracked?pin:null};
    // In the lobby the farther tree moves differently when the user walks
    // sideways. Give it a separate reference instead of assuming one plane.
    if (model.other) {
      const [u,v,k]=model.other, a=Math.cos(model.roll), b=Math.sin(model.roll);
      const pos={x:model.x+(a*u-b*v)*model.height/aspect,
        y:model.y+(b*u+a*v)*model.height,zoom:1,roll:0};
      const follow=makeScenePin(Math.min(.21,model.height*k*.27));
      if (pos.x>0 && pos.x<1 && follow(reference,pos)==='locked')
        target.secondary={pos,follow,k,visible:true};
    }
    lost=0;
  }
  function tap(x,y) {
    if (typeof choice!=='number' || target) return;
    const prev=taps.at(-1);
    if (taps.length%2 && y-prev.y<0.16) return;
    taps.push({x,y});
  }
  function hint() {
    if (typeof choice!=='number' || target) return '';
    return [
      L('Tap the tree top','دوس على قمة الشجرة'),
      L('Tap the tree base','دوس على قاعدة الشجرة'),
      L('Tap the second tree top','دوس على قمة الشجرة التانية'),
      L('Tap the second tree base','دوس على قاعدة الشجرة التانية')
    ][taps.length];
  }
  // Recheck both crowns against the original scene. Correct drift and
  // perspective changes, but leave a solid local lock alone for small errors.
  function needsAnchor(model) {
    if (!target || lost || !target.pin) return true;
    if (target.id!==model.id || model.score<10) return false;
    const {pose}=target;
    if (model.other && (!target.secondary || !target.secondary.visible)) return true;
    const height=target.height*pose.zoom;
    if (Math.abs(model.height-height)>height*.07 || Math.abs(model.roll-target.roll-pose.roll)>.072 ||
        Math.hypot((model.x-pose.x)*aspect,model.y-pose.y)>height*.055) return true;
    if(model.other && target.secondary) {
      const [u,v,k]=model.other, {pos,k:oldK}=target.secondary;
      const a=Math.cos(model.roll), b=Math.sin(model.roll);
      const dx=(model.x-pos.x)*aspect+(a*u-b*v)*model.height;
      const dy=model.y-pos.y+(a*v+b*u)*model.height;
      return Math.hypot(dx,dy)>height*.05 || Math.abs(k*model.height-oldK*target.height*pos.zoom)>height*.055;
    }
    return false;
  }
  function update(canvas,now,still) {
    if (choice==='off') return;
    const ratio=canvas.width/canvas.height;
    if (aspect && Math.abs(ratio-aspect)>0.04) reset(choice);
    aspect=ratio;
    if (choice==='auto') {
      if (hit) {
        // Seed on the exact image recognized by the worker, then match the
        // current frame to compensate for motion during the worker round trip.
        if (sure(hit,now) && needsAnchor(hit)) anchor(hit,sample,now);
        hit=null;
      }
      if (!target || !still) scan(canvas,now);
    } else if (!target && !hint()) {
      const [a,b,c,d]=taps;
      const x=(a.x+b.x)/2, y=(a.y+b.y)/2, height=b.y-a.y;
      const other=c ? [((c.x+d.x)/2-x)*ratio/height,((c.y+d.y)/2-y)/height,(d.y-c.y)/height] : null;
      anchor({id:choice,x,y,height,roll:0,other},canvas,now);
    }
    if (!target || still || !target.pin) return;
    const second=target.secondary;
    if (second) {
      second.visible=second.follow(canvas,second.pos)==='locked';
      if(second.visible && Math.abs(second.pos.roll-target.pose.roll)>.17) second.visible=false;
    }
    if (target.pin(canvas,target.pose)==='locked') lost=0;
    else {
      if (!lost) {lost=now; next=now;}
      if (choice==='auto' && now-lost>1400) target=null;
    }
  }

  const sprites = new Map();
  function glow(g,color,x,y,r,opacity) {
    if (!sprites.has(color)) {
      const c=document.createElement('canvas'); c.width=c.height=96;
      const p=c.getContext('2d'), grad=p.createRadialGradient(48,48,0,48,48,48);
      grad.addColorStop(0,'white'); grad.addColorStop(.085,'#fffde6');
      grad.addColorStop(.16,color+'e0'); grad.addColorStop(.38,color+'65'); grad.addColorStop(1,color+'00');
      p.fillStyle=grad; p.fillRect(0,0,96,96); sprites.set(color,c);
    }
    g.globalAlpha=opacity; g.drawImage(sprites.get(color),x-r,y-r,2*r,2*r); g.globalAlpha=1;
  }
  function star(g,y,t) {
    g.save(); g.translate(0,y);
    glow(g,'#ffb426',0,0,139,.78+.16*Math.sin(t*3));
    g.globalCompositeOperation='source-over';
    const point=i=>{
      const angle=Math.PI*i/5,r=i%2?27:64;
      g.lineTo(r*Math.sin(angle),-r*Math.cos(angle));
    };
    g.beginPath();
    for (let i=0;i<10;i++) point(i);
    g.closePath(); g.lineWidth=5; g.strokeStyle='#fff6b3'; g.stroke();
    for (let i=0;i<10;i++) {
      g.beginPath(); g.moveTo(0,0); point(i); point(i+1); g.closePath();
      g.fillStyle=['#fffacc','#ffbf29','#fff386','#ea8820','#ffdb45','#e98205','#fff8be','#ffb618','#ffe487','#fffcdc'][i];
      g.fill(); g.strokeStyle=g.fillStyle; g.lineWidth=1; g.stroke();
    }
    g.globalCompositeOperation='lighter';
    glow(g,'#ffcd58',0,0,48,.86);
    glow(g,'#ffe588',-44,-14,40,.5+.48*Math.sin(t*4));
    g.restore();
  }
  function decorate(g,id,height,top,roll,t,main) {
    g.save(); g.rotate(roll); g.scale(height/1000,height/1000); g.translate(0,-500);
    g.globalCompositeOperation='lighter';
    const palette=style===1?['#ffcd58','#ffa746','#fff1a1']:
      style===2?['#a2ddff','#d3fcff','#839fff']:
      style===3?['#ff426c','#62e8c7','#ffca49','#8799ff']:[null,['#ff991e','#ffda69','#ff4636'],['#b2edff','#ffeac7','#7dcaff'],['#ffbb32','#ff5047','#fff2b8']][id];
    // A repeatable pattern keeps every bulb attached to the same branch.
    let seed=81*id;
    const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const width=y=>Math.min(1,.16+y/1080)*(id===3?173:207);
    const tip=72-top*1000/height;
    const starY=Math.max(-18,tip);
    const markY=Math.max(id===1?475:id===3?306:413,starY+142);
    const behindLogo=(x,y)=>main && Math.abs(x)<78 && Math.abs(y-markY)<55;
    for (let row=0;row<7;row++) {
      const y=118+row*114, r=width(y);
      if (id===1 && row<2) continue;
      const line=x=>y+44*(1-x*x)+x*(row%2?26:-26);
      g.beginPath();
      for (let j=-20;j<=20;j++) g.lineTo(j*r/20,line(j/20));
      g.strokeStyle='#ffdf832b'; g.lineWidth=1.3; g.stroke();
      const count=Math.max(2,Math.floor(r/21));
      for (let i=-count;i<=count;i++) {
        const x=i/count, v=line(x);
        if (behindLogo(x*r,v)) continue;
        const flare=Math.exp(-(((1-v/1000)-(t%5)*.79)**2)*110);
        const pulse=.58+.22*Math.sin(t*(2+rand()*2)+rand()*7);
        glow(g,palette[(i+count+row)%palette.length],x*r,v,14+rand()*5+7*flare,Math.min(.92,pulse+.29*flare));
      }
    }
    for (let i=0;i<98;i++) {
      const y=92+rand()*800, x=(rand()*2-1)*width(y);
      if ((id===1 && y<300) || behindLogo(x,y)) continue;
      const flash=Math.pow(.5+.5*Math.cos(i+t*(1+rand()*3)),6);
      glow(g,palette[i%palette.length],x,y,10+rand()*10+flash*8,.46+flash*.43);
      if (flash>.68) {
        g.fillStyle='#fff2bc'; g.fillRect(x-6,y-.8,12,1.6); g.fillRect(x-.8,y-8,1.6,16);
      }
    }
    // Keep the star visible on a closely framed tip, but never follow the
    // screen edge when the user pans away from the tree.
    if(tip<325) star(g,starY,t);
    if (main && markY<650) {
      g.translate(0,markY);
      g.scale(.36,.36); g.translate(-256,-256);
      g.globalCompositeOperation='source-over';
      g.lineJoin='round';
      // Draw the illuminated outline in local units to keep its thickness
      // identical in the viewfinder, photos and the smaller video canvas.
      for (const [width,color] of [[36,'#ffc32234'],[23,'#ffb91860'],[12,'#995009'],[6,'#fff2a5']]) {
        g.lineWidth=width; g.strokeStyle=color; g.stroke(logo);
      }
      const gold=g.createLinearGradient(0,154,0,358);
      for (const [stop,color] of [[0,'#fffde2'],[.33,'#ffcf39'],[.53,'#fff9b5'],[.8,'#ffa912'],[1,'#ffea73']])
        gold.addColorStop(stop,color);
      g.fillStyle=gold; g.fill(logo);
      g.globalCompositeOperation='lighter';
      glow(g,'#ffbb2e',116,167,79,.61+.36*Math.sin(t*3));
      glow(g,'#ffdb56',388,229,67,.62-.33*Math.sin(t*3));
    }
    g.restore();
  }
  function draw(g,pos,now) {
    if (!target || (lost && now-lost>260)) return;
    const {width:w,height:h}=g.canvas;
    const {id,pose,other}=target, height=target.height*h*pose.zoom, angle=pose.roll+target.roll;
    const x=pose.x*w, y=pose.y*h;
    const t=matchMedia('(prefers-reduced-motion: reduce)').matches?2:(now-start)/1000;
    g.save(); g.translate(x,y);
    decorate(g,id,height,y-height*Math.cos(angle)/2,angle,t,true);
    const second=target.secondary;
    if (second?.visible) {
      const sx=second.pos.x*w, sy=second.pos.y*h, sh=second.k*target.height*h*second.pos.zoom;
      g.translate(sx-x,sy-y);
      decorate(g,id,sh,sy-sh/2,target.roll+second.pos.roll,t,false);
    } else if (other) {
      const [u,v,k]=other;
      const dx=height*(u*Math.cos(angle)-v*Math.sin(angle)), dy=height*(v*Math.cos(angle)+u*Math.sin(angle));
      g.translate(dx,dy);
      decorate(g,id,height*k,y+dy-height*k/2,angle,t,false);
    }
    g.restore();
    const size=.205*height*pos.size/.53;
    const u=id===3?.34:id===2?-.2:.2, v=id===3?.72:.52;
    return {...pos,tree:{id,x,base:y+height*.52,height},locked:true,zoom:1,roll:angle,size:size/Math.min(w,h),
      x:(x+height*(u*Math.cos(angle)-v*Math.sin(angle)))/w,
      y:(y+height*(v*Math.cos(angle)+u*Math.sin(angle)))/h};
  }
  return {update,draw,reset,tap,hint,
    light(){style=(style+1)%4; start=performance.now();},
    get style(){return style;},
    replay:now=>{ start=now; },
    get id(){return target?.id;}, get mode(){return choice;}, get lost(){return !!lost;},
    get weak(){return target && !target.pin;}, get unavailable(){return unavailable;}};
}
