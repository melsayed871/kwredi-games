// Santa is rendered to a small transparent 3D surface. The final camera
// canvas composites the tree, Santa, the real foreground and then KWREDi.
'use strict';
function makeNoelEffect() {
  const sample=document.createElement('canvas'), mask=document.createElement('canvas');
  const read=sample.getContext('2d',{willReadFrequently:true}), matte=mask.getContext('2d');
  const layer=document.createElement('canvas'), compose=layer.getContext('2d');
  let trick='',thrown=-Infinity,serial=0;
  const clips={gift:[32,2.4],dance:[32,3.2],snow:[32,3.2],hearts:[32,3.2],hug:[8,4],giant:[16,1.795],wave:[40,5]};
  const sheets=new Map();
  function frames(name){
    if(!sheets.has(name)){
      const img=new Image(); img.src='santa/'+name+'.webp?v=27';sheets.set(name,img);
    }
    return sheets.get(name);
  }
  let sheet,slow=0,previous=0,baked=false;
  let checked=false,jobStart=0,prepared=false;
  let mode='off',actor,worker,ready=false,manual,person,seen,loading,failed;
  let next=0,scale=1,last=-Infinity,epoch=0,started=0,image,stillDone=false;
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  function reset() {
    epoch++; serial++; thrown=-Infinity; trick=''; sheets.clear(); slow=previous=0; sheet=null; mode='off'; person=manual=image=null;
    worker?.terminate(); worker=null; checked=prepared=false; ready=loading=stillDone=failed=false;
    actor?.dispose(); actor=null; last=-Infinity; scale=1; next=0;
  }
  function track() {
    const token=epoch; jobStart=performance.now();
    try {
      const job=worker=new Worker('santa/pose.js?v=27');
      function fail() {
        if(token!==epoch) return;
        job.terminate(); worker=null; ready=false; failed=true;
      }
      job.onerror=fail;
      job.onmessage=({data})=>{
        if(token!==epoch) return;
        if(data.failed) { fail(); return; }
        ready=true;
        if(data.ready)return;
        checked=true;
        if(data.empty)return;
        const {left,right}=data;
        const x=(left.x+right.x)/2, y=(left.y+right.y)/2;
        const size=Math.hypot(left.x-right.x,(left.y-right.y)*data.mask.height/data.mask.width);
        if(size<.038) return;
        const f=person && Math.abs(x-person.x)<.14 ? .62 : 1;
        const feet=data.feet;
        const floor=feet && feet.visibility>.62 && feet.y<1.02?feet.y:null;
        const smooth=(v,old)=>old+(v-old)*f;
        person={dir:x<.43?-1:x>.57?1:(person?.dir||1),x:smooth(x,person?.x??x),y:smooth(y,person?.y??y),width:smooth(size,person?.width??size),floor:floor?smooth(floor,person?.floor??floor):null};
        mask.width=data.mask.width; mask.height=data.mask.height;
        matte.putImageData(data.mask,0,0);
        // Retain the face even if the segmentation confidence drops in
        // front of a bright window or the red ornaments.
        const nose=data.nose;
        if(nose?.visibility>.6){
          const radius=size*mask.width;
          matte.beginPath();
          matte.ellipse(nose.x*mask.width,nose.y*mask.height,radius*.32,radius*.43,0,0,Math.PI*2);
          matte.fill();
        }
        seen=performance.now();
      };
    } catch { failed=true; }
  }
  async function select(name) {
    if(name==='off'){reset();return;}
    serial++;
    thrown=-Infinity; mode=name; scale=1; started=performance.now(); last=-Infinity; manual=null;
    stillDone=false;
    if(!worker && !failed) track();
    sheet=frames(mode);
    frames('gift');
    if(baked || actor || loading) return;
    loading=true;
    const token=epoch;
    try {
      const {createNoel}=await import('./actor.js?v=27');
      if(token!==epoch) return;
      const model=await createNoel(512);
      if(token!==epoch){model.dispose();return;}
      actor=model;
    } catch {
      if(token!==epoch) return;
      baked=true;
    } finally { if(token===epoch) loading=false; }
  }
  function capture(canvas,now,still,trees) {
    prepared=false;
    if(mode==='off' && !trees) return;
    if(!worker && !failed) track();
    if(manual && !still && manual.pin && manual.pin(canvas,manual)==='weak') manual.pin=null;
    if(!still && person && now-seen>750) person=null;
    if(ready && now>=next && !(still && stillDone)) {
      const k=480/Math.max(canvas.width,canvas.height);
      // Keep the floating-point segmentation mask rows aligned on portrait frames.
      sample.width=8*Math.round(canvas.width*k/8); sample.height=8*Math.round(canvas.height*k/8);
      read.drawImage(canvas,0,0,sample.width,sample.height);
      const frame=read.getImageData(0,0,sample.width,sample.height);
      ready=false; next=now+84; stillDone=still;
      worker.postMessage(frame,[frame.data.buffer]);
    }
    if(person || (manual && trees)) {
      prepared=true;
      // Keep the unmodified subject, including their face, ahead of the tree
      // decorations and Santa's back arm. The guest is always the top layer.
      const w=canvas.width,h=canvas.height;
      if(layer.width!==w || layer.height!==h) { layer.width=w; layer.height=h; }
      compose.globalCompositeOperation='copy'; compose.drawImage(canvas,0,0,w,h);
      compose.globalCompositeOperation='destination-in';
      if(person) compose.drawImage(mask,0,0,w,h);
      else {
        // Manual fallback when pose inference isn't available. The player
        // taps between the shoulders to reserve a guest silhouette.
        const r=Math.min(w*.115,h*.1)*manual.zoom*scale;
        const x=manual.x*w,y=manual.y*h;
        compose.beginPath();
        compose.ellipse(x,y-r*.8,r*.74,r,0,0,Math.PI*2);
        compose.moveTo(x+r*1.2,y+r*2.55);
        compose.ellipse(x,y+r*2.55,r*1.2,r*2.95,0,0,Math.PI*2);
        compose.fill();
      }
      compose.globalCompositeOperation='source-over';
    }
  }
  function burst(g,t) {
    const b=t-1.19;
    if(b<0 || b>1.2) return;
    g.save(); g.translate(51,-182);
    g.globalCompositeOperation='lighter';
    const glow=g.createRadialGradient(0,0,1,0,0,38);
    glow.addColorStop(0,'#fffcd5');glow.addColorStop(.33,'#ffac1de8');glow.addColorStop(1,'#ffae0000');
    g.fillStyle=glow;g.globalAlpha=Math.max(0,1-b*2.8);g.fillRect(-38,-38,76,76);
    for(let i=0;i<42;i++) {
      const a=i*2.4, v=32+(i*19)%84, k=(1-Math.exp(-b*2.7))*.65;
      const x=v*k*Math.cos(a),y=v*k*Math.sin(a)+b*b*57;
      const r=(i%3===0?5:2.4)*(1-b*.64);
      g.globalAlpha=clamp((1.16-b)*2,0,1);
      g.fillStyle=['#ffd338','#fff3ae','#ff6a26','#ffe478'][i%4];
      g.beginPath();
      for(let j=0;j<10;j++){
        const angle=a+b*3+j*Math.PI/5,d=j%2?r*.42:r;
        g.lineTo(x+d*Math.cos(angle),y+d*Math.sin(angle));
      }
      g.fill();
    }
    g.restore();
  }
  function particles(g,name,t) {
    if(name==='gift'){burst(g,t);return;}
    const snow=name==='snow', love=name==='hearts';
    const count=snow?90:love?14:32;
    g.save();
    for(let i=0;i<count;i++){
      const phase=t-(love?1.37:snow?.68:.18)-i/count*(love?.8:1.65);
      if(phase<0)continue;
      const side=i%2?1:-1;
      const q=i*2.39996, drift=Math.sin(q);
      const life=phase/(love?1.28:snow?1.92:1.16);
      if(life>=1)continue;
      const fade=Math.min(1,life*9,(1-life)*3,(3.2-t)*3);
      g.save();g.globalAlpha=fade;
      if(snow){
        const x=side*64+drift*life*155, y=-163-(34+26*Math.cos(q))*Math.sin(life*3.14)+life*life*168;
        g.translate(x,y);g.rotate(q+t);
        const r=1.1+(i%6)*.65;
        g.strokeStyle=i%3?'#fff':'#a9edff'; g.lineWidth=1.2;
        g.beginPath();
        for(let j=0;j<6;j++){
          g.moveTo(0,0);g.lineTo(0,r);
          g.moveTo(-r*.23,r*.42);g.lineTo(0,r*.68);g.lineTo(r*.23,r*.42);
          g.rotate(Math.PI/3);
        }
        g.stroke();
      }else if(love){
        g.translate(20+life*(48+65*drift),-144-life*(95+34*Math.cos(q)));
        g.rotate(drift*.42);
        const r=3.6+life*6;g.scale(r,r);
        g.fillStyle=['#ee2452','#ff75ab','#ffca48'][i%3];
        g.beginPath();g.moveTo(0,1);g.bezierCurveTo(-2,-.5,-.8,-1.6,0,-.66);
        g.bezierCurveTo(.8,-1.6,2,-.5,0,1);g.fill();
        g.fillStyle='white';g.beginPath();g.arc(-.48,-.5,.16,0,7);g.fill();
      }else{
        g.translate(side*(35+life*(46+28*drift)),-92-life*115+35*Math.cos(q));
        g.rotate(q+phase*2);
        g.fillStyle=['#54f6db','#ffb626','#ff516e','#fff8b4'][i%4];
        g.fillRect(-2,-4,4,8);
      }
      g.restore();
    }
    g.restore();
  }
  async function perform(name){
    const id=++serial;
    const img=frames(name);
    if(baked && !img.naturalWidth) try{await img.decode();}catch{return false;}
    if(id!==serial || mode==='off')return false;
    trick=name; thrown=performance.now();last=-Infinity;return true;
  }
  function draw(g,now,tree) {
    if(mode==='off' || loading) {
      if(prepared)g.drawImage(layer,0,0);
      return;
    }
    const {width:w,height:h}=g.canvas, target=manual||person;
    const hug=mode==='hug', giant=mode==='giant';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const play=trick && now>=thrown && now-thrown<clips[trick][1]*1000;
    const name=play?trick:mode, activeSheet=play?frames(name):sheet;
    const t=reduced?(name==='gift'?.43:1.2):Math.max(0,(now-(play?thrown:started))/1000);
    // Drop live rendering only when it repeatedly misses the frame budget.
    // The fallback frames are rendered from the exact same joints and clips.
    if(actor && now-last>=48) {
      if(previous && now-previous>105) slow++;
      previous=now;
      if(slow>=3 && activeSheet.naturalWidth){
        actor.dispose(); actor=null; baked=true;
      } else { image=actor.render(name,t); last=now; }
    }
    if(baked) image=activeSheet;
    if(!image || image.complete===false || !image.width){
      if(prepared)g.drawImage(layer,0,0);
      return;
    }
    const ground=tree?.base ?? h*.87;
    let height=Math.min(h*.71,(tree?.height??h)*.69,w*.83);
    let dir=tree?.id===2 || tree?.id===3?-1:1;
    let x=tree ? tree.x-dir*tree.height*(tree.id===3?.34:.185) : w*.31;
    let y=ground;
    if(target){
      dir=target.dir;
      height=target.width?clamp(target.width*w*5.25,.24*h,h*1.45):height*(target.zoom||1);
      if(target.floor && target.floor>target.y+.16){
        const standing=(target.floor-target.y)*h/.74;
        if(standing>height*.6 && standing<height*1.65)height=standing;
      }
      y=target.y*h+height*.74;
      if(hug) {
        height*=scale;
        x=target.x*w-dir*height*.296;
        y=target.y*h+height*.74;
      } else x=target.x*w-dir*height*.33;
    }
    if (!hug || !target) {
      if(giant) height=Math.min(h*.96,w*1.36,Math.max(height*1.55,h*.9));
      height*=scale;
      y=Math.min(h*.99,Math.max(y,height*1.02));
      if(!tree || target || giant) x=clamp(x,Math.min(w*.38,height*.216),w-Math.min(w*.38,height*.216));
    }
    const k=height/195;
    g.save();g.translate(x,y);g.scale(dir*k,k);
    g.save();g.scale(1,.19);
    const shadow=g.createRadialGradient(0,0,0,0,0,52);
    shadow.addColorStop(0,'#140b09a9');shadow.addColorStop(1,'#140b0900');
    g.fillStyle=shadow;g.fillRect(-52,-52,104,104);g.restore();
    if(target && hug && !play){
      // The arm may only reach the near shoulder, even while the mask is
      // catching up or the player is using manual placement without a mask.
      const edge=person ? 51 : 39;
      g.beginPath();g.rect(-110,-210,110+edge,220);g.clip();
    }
    if(baked){
      const [n,duration]=clips[name],side=image.naturalWidth/8;
      const i=Math.floor(t*n/duration)%n;
      g.drawImage(image,side*(i%8),side*Math.floor(i/8),side,side,-110,-210,220,220);
    } else g.drawImage(image,-110,-210,220,220);
    g.restore();
    if(play && !reduced){
      g.save();g.translate(x,y);g.scale(dir*k,k);particles(g,name,t);g.restore();
    }
    if(prepared) {
      g.drawImage(layer,0,0,w,h);
    }
  }
  function tap(x,y) {
    manual={x,y,dir:x<.5?-1:1,pin:makeScenePin(),zoom:1,roll:0};
  }
  return {select,capture,draw,reset,tap,
    perform,
    get guest(){return person;},
    get detecting(){return !!worker && !checked && performance.now()-jobStart<4000;},
    get protected(){return !!(person || manual);},
    get needsTap(){return failed && !manual;},
    clearGuest(){manual=null;},
    get canToss(){return mode!=='off' && !loading;},
    resize:k=>{scale=clamp(scale*k,.45,1.8);},
    get mode(){return mode;},get loading(){return loading || (baked && !!sheet && !sheet.complete);},
    get status(){return manual?'manual':person?'person':failed?'fallback':'search';}};
}
