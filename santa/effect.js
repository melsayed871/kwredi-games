// Santa is rendered to a small transparent 3D surface. The final camera
// canvas composites the tree, Santa, the real foreground and then KWREDi.
'use strict';
function makeNoelEffect() {
  const sample=document.createElement('canvas'), mask=document.createElement('canvas');
  const read=sample.getContext('2d',{willReadFrequently:true}), matte=mask.getContext('2d');
  const layer=document.createElement('canvas'), compose=layer.getContext('2d');
  let giftSheet,thrown=-Infinity;
  let sheet,slow=0,previous=0,baked=false;
  let mode='off',actor,worker,ready=false,manual,person,seen,loading,failed;
  let next=0,scale=1,last=-Infinity,epoch=0,started=0,image,stillDone=false;
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  function reset() {
    epoch++; thrown=-Infinity; giftSheet=null; slow=previous=0; sheet=null; mode='off'; person=manual=image=null;
    worker?.terminate(); worker=null; ready=loading=stillDone=failed=false;
    actor?.dispose(); actor=null; last=-Infinity; scale=1; next=0;
  }
  function track() {
    const token=epoch;
    try {
      const job=worker=new Worker('santa/pose.js?v=25');
      function fail() {
        if(token!==epoch) return;
        job.terminate(); worker=null; ready=false; failed=true;
      }
      job.onerror=fail;
      job.onmessage=({data})=>{
        if(token!==epoch) return;
        if(data.failed) { fail(); return; }
        ready=true;
        if(data.ready || data.empty || manual) return;
        const {left,right}=data;
        const x=(left.x+right.x)/2, y=(left.y+right.y)/2;
        const size=Math.abs(left.x-right.x);
        if(size<.038) return;
        const f=person && Math.abs(x-person.x)<.14 ? .45 : 1;
        const smooth=(v,old)=>old+(v-old)*f;
        person={dir:x<.43?-1:x>.57?1:(person?.dir||1),x:smooth(x,person?.x??x),y:smooth(y,person?.y??y),width:smooth(size,person?.width??size)};
        mask.width=data.mask.width; mask.height=data.mask.height;
        matte.putImageData(data.mask,0,0); seen=performance.now();
      };
    } catch { failed=true; }
  }
  async function select(name) {
    if(name==='off'){reset();return;}
    thrown=-Infinity; mode=name; scale=1; started=performance.now(); last=-Infinity; manual=null;
    stillDone=false;
    if(!worker && !failed) track();
    sheet=new Image();
    sheet.src='santa/'+mode+'.webp?v=26';
    if(!giftSheet){ giftSheet=new Image(); giftSheet.src='santa/gift.webp?v=26'; }
    if(baked || actor || loading) return;
    loading=true;
    const token=epoch;
    try {
      const {createNoel}=await import('./actor.js?v=26');
      if(token!==epoch) return;
      const model=await createNoel(512);
      if(token!==epoch){model.dispose();return;}
      actor=model;
    } catch {
      if(token!==epoch) return;
      baked=true;
    } finally { if(token===epoch) loading=false; }
  }
  function capture(canvas,now,still) {
    if(mode==='off') return;
    if(manual) {
      if(!still && manual.pin && manual.pin(canvas,manual)==='weak') manual.pin=null;
      return;
    }
    if(!still && person && now-seen>750) person=null;
    if(ready && now>=next && !(still && stillDone)) {
      const k=480/Math.max(canvas.width,canvas.height);
      // Keep the floating-point segmentation mask rows aligned on portrait frames.
      sample.width=8*Math.round(canvas.width*k/8); sample.height=8*Math.round(canvas.height*k/8);
      read.drawImage(canvas,0,0,sample.width,sample.height);
      const frame=read.getImageData(0,0,sample.width,sample.height);
      ready=false; next=now+126; stillDone=still;
      worker.postMessage(frame,[frame.data.buffer]);
    }
    if(person) {
      // Keep the unmodified subject, including their face, ahead of the tree
      // decorations and Santa's back arm. The glove is drawn over the shoulder.
      const w=mask.width,h=mask.height;
      if(layer.width!==w || layer.height!==h) { layer.width=w; layer.height=h; }
      compose.globalCompositeOperation='copy'; compose.drawImage(canvas,0,0,w,h);
      compose.globalCompositeOperation='destination-in'; compose.drawImage(mask,0,0);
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
  function draw(g,now,tree) {
    if(mode==='off' || loading) return;
    const {width:w,height:h}=g.canvas, target=manual||person;
    const hug=mode==='hug', giant=mode==='giant';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gift=now>=thrown && now-thrown<2400;
    const activeSheet=gift?giftSheet:sheet;
    const t=gift?(reduced?.43:(now-thrown)/1000):reduced?1.2:Math.max(0,(now-started)/1000);
    // Drop live rendering only when it repeatedly misses the frame budget.
    // The fallback frames are rendered from the exact same joints and clips.
    if(actor && now-last>=48) {
      if(previous && now-previous>105) slow++;
      previous=now;
      if(slow>=3 && activeSheet.naturalWidth){
        actor.dispose(); actor=null; baked=true;
      } else { image=actor.render(gift?'gift':mode,t); last=now; }
    }
    if(baked) image=activeSheet;
    if(!image || image.complete===false || !image.width) return;
    const ground=tree?.base ?? h*.87;
    let height=Math.min(h*.71,(tree?.height??h)*.69,w*.83);
    let dir=tree?.id===2 || tree?.id===3?-1:1;
    let x=tree ? tree.x-dir*tree.height*(tree.id===3?.34:.185) : w*.31;
    let y=ground;
    if(target){
      dir=target.dir;
      height=target.width?clamp(target.width*w*5.25,.24*h,h*1.45):height*(target.zoom||1);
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
    function paint(glove) {
      g.save(); g.translate(x,y); g.scale(dir*k,k);
      if(glove) {
        g.beginPath(); g.ellipse(79,-140,7.9,12,-.25,0,Math.PI*2); g.clip();
      } else {
        g.save(); g.scale(1,.19);
        const shadow=g.createRadialGradient(0,0,0,0,0,52);
        shadow.addColorStop(0,'#140b09a9'); shadow.addColorStop(1,'#140b0900');
        g.fillStyle=shadow; g.fillRect(-52,-52,104,104);g.restore();
        if(manual && hug && !gift) {
          // In manual mode reserve the opening inside the arm for the guest.
          g.beginPath();g.rect(-110,-210,220,220);
          g.ellipse(58,-154,19,36,0,0,Math.PI*2);g.clip('evenodd');
        }
      }
      if(baked){
        const n=gift?32:hug?8:giant?16:40, duration=gift?2.4:hug?4:giant?1.795:5;
        const i=Math.floor(t*n/duration)%n;
        g.drawImage(image,448*(i%8),448*Math.floor(i/8),448,448,-110,-210,220,220);
      } else g.drawImage(image,-110,-210,220,220);
      g.restore();
    }
    paint(false);
    if(gift){
      g.save();g.translate(x,y);g.scale(dir*k,k);burst(g,t);g.restore();
    }
    if(person && !manual && layer.width) {
      g.drawImage(layer,0,0,w,h);
      if(hug && !gift) paint(true);
    }
  }
  function tap(x,y) {
    if(mode==='off')return;
    manual={x,y,dir:x<.5?-1:1,pin:makeScenePin(),zoom:1,roll:0}; person=null;
  }
  return {select,capture,draw,reset,tap,
    toss(){thrown=performance.now();last=-Infinity;},
    get canToss(){return mode!=='off' && !loading && (!baked || giftSheet?.naturalWidth>0);},
    resize:k=>{scale=clamp(scale*k,.45,1.8);},
    get mode(){return mode;},get loading(){return loading || (baked && !!sheet && !sheet.complete);},
    get status(){return manual?'manual':person?'person':failed?'fallback':'search';}};
}
