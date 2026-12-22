// Santa is rendered to a small transparent 3D surface. The final camera
// canvas composites the tree, Santa, the real foreground and KWREDi, with people in front.
'use strict';
function makeNoelEffect(art) {
  const sample=document.createElement('canvas'), mask=document.createElement('canvas');
  const read=sample.getContext('2d',{willReadFrequently:true}), matte=mask.getContext('2d');
  const layer=document.createElement('canvas'), compose=layer.getContext('2d');
  let trick='',thrown=-Infinity,serial=0;
  const clips={walk:[24,2],sit:[32,4],behind:[32,4],gift:[32,2.4],dance:[32,3.2],snow:[32,3.2],hearts:[32,3.2],hug:[8,4],giant:[16,1.795],wave:[40,5]};
  const sheets=new Map();
  function frames(name){
    if(!sheets.has(name)){
      const img=new Image(); img.src='santa/'+name+'.webp?v=31';sheets.set(name,img);
    }
    return sheets.get(name);
  }
  let sheet,slow=0,previous=0,baked=false;
  let checked=false,jobStart=0,prepared=false;
  let mode='off',actor,worker,ready=false,manual,person,seen,loading,failed;
  let next=0,scale=1,last=-Infinity,epoch=0,started=0,image,stillDone=false;
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  let guests=[], sideSince=0, hats=false, automatic='wave', pending='', changeAt=0;
  let glove, hugSince, previousPose, switchAt=0;
  let placement, lastHands=0, missing=0;
  let raised=0, heldSince=0, reacted=false;
  // Debounce a gesture and rearm only after hands have dropped. A manual
  // trick takes precedence. Two distinct guests waving together trigger hearts.
  function respond(now) {
    if(mode!=='smart' || loading || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const active=guests.filter(p=>p.time===now && p.raised);
    const hands=active.length>1?3:active[0]?.raised||0;
    if(hands) lastHands=now;
    else if(now-lastHands<180)return;
    if(hands!==raised){raised=hands;heldSince=now;return;}
    if(!hands) {if(now-heldSince>320)reacted=false;return;}
    if(reacted || now-heldSince<(hands===2?270:470) || now-thrown<4500)return;
    reacted=true;
    perform(hands===3?'hearts':hands===2?'snow':'wave');
  }
  function layout() {
    if(mode==='smart')return person?automatic:manual?'hug':'wave';
    return mode;
  }
  // Reserve headroom for a back row or choose the open side. Wait for
  // sustained posture changes before switching between standing and seated.
  function chooseLayout(now,w,h) {
    const seated=guests.filter(p=>p.seated).length;
    const top=Math.min(...guests.map(p=>p.nose.y-.42*p.width*w/h));
    const space=Math.max(person.lo,1-person.hi);
    const room=space>.17 && space>person.width*1.19;
    let next=room?'beside':'hug';
    if(seated && guests.length===1 && room) next='sit';
    else if(top>.21 && (guests.length>1 || seated || !room)) next='behind';
    else if(guests.length===1 && person.floor && room) next='hug';
    if(!seen || now-seen>750)automatic=next;
    if(next!==pending){pending=next;changeAt=now;}
    if(now-changeAt>540) automatic=next;
  }
  // Follow the outside shoulder of the group. Keep the same side when the
  // camera wobbles or one guest disappears briefly behind another.
  function group(data,now) {
    const {width:w,height:h}=data.mask;
    if(mask.width!==w || mask.height!==h){mask.width=w; mask.height=h;}
    matte.putImageData(data.mask,0,0);
    const old=guests.slice(), current=[];
    for(const p of data.people) {
      const distance=q=>Math.hypot(q.nose.x-p.nose.x,(q.nose.y-p.nose.y)*h/w)+.18*Math.abs(q.width-p.width);
      old.sort((a,b)=>distance(a)-distance(b));
      const match=old[0] && distance(old[0])<Math.max(.05,p.width*.61) ? old.shift() : null;
      if(match) {
        const rate=p.estimated ? .35 : .65;
        for(const key of ['x','y']){
          p[key]=match[key]+(p[key]-match[key])*rate;
          p.nose[key]=match.nose[key]+(p.nose[key]-match.nose[key])*.76;
        }
        if(p.shoulders && match.shoulders) p.shoulders.forEach((a,i)=>{
          const b=match.shoulders[i];
          const speed=Math.hypot(a.x-b.x,(a.y-b.y)*h/w)>.035?.84:.55;
          for(const key of ['x','y'])a[key]=b[key]+(a[key]-b[key])*speed;
        });
        p.width=match.width+(p.width-match.width)*rate;
        if(!p.floor && p.estimated) p.floor=match.floor;
        if(p.seated==null)p.seated=match.seated;
        if(p.eyes && match.eyes) {
          for(const key of ['x','y','roll','span']){
            const amount=key==='x'||key==='y' ? .78 : .43;
            p.eyes[key]=match.eyes[key]+(p.eyes[key]-match.eyes[key])*amount;
          }
        }
      }
      current.push({...p,time:now});
    }
    for(const p of old) {
      if(now-p.time<380 && current.length<6 && !current.some(q=>Math.abs(q.x-p.x)<p.width*.6))
        current.push({...p,estimated:true});
    }
    guests=current.sort((a,b)=>a.x-b.x);
    // Add an opaque face core even when a backlit segmentation edge is weak.
    // A guest with only a face observation gets a conservative body reserve.
    for(const p of guests) {
      const r=p.width*w, x=p.x*w, y=p.y*h;
      // Limit synthetic coverage to the face and neck on measured poses.
      if(p.estimated || p.nose.visibility>.45){
        matte.beginPath();
        matte.ellipse(p.nose.x*w,p.nose.y*h,r*.285,r*.36,0,0,Math.PI*2);
        matte.fill();
      }
      // Seal the neckline and both shoulders so a red sleeve cannot
      // bleed through a dark coat when the detector only sees the face.
      matte.beginPath();
      matte.ellipse(x,y+r*.19,r*(p.estimated ? .60 : .36),r*(p.estimated ? .47 : .28),0,0,Math.PI*2);
      matte.fill();
      if(p.estimated){
        matte.beginPath();
        matte.ellipse(x,y+r*1.06,r*.61,r*1.32,0,0,Math.PI*2);
        matte.fill();
        matte.fillRect(x-r*.41,y+1.65*r,r*.82,Math.max(0,Math.min(r*2.25,(p.floor||1)*h-y-r*1.65)));
      }
    }
    const left=guests[0], right=guests.at(-1);
    const lo=Math.min(...guests.map(p=>p.x-p.width*.57)),hi=Math.max(...guests.map(p=>p.x+p.width*.57));
    let dir=person?.dir || (lo>1-hi?1:-1);
    const room=dir===1?lo:1-hi, other=dir===1?1-hi:lo;
    if(other>room+.14){
      if(!switchAt)switchAt=now;
      if(now-switchAt>(room<.04?150:470) && now-sideSince>750){dir=-dir;sideSince=now;switchAt=0;}
    } else switchAt=0;
    const edge=dir===1?left:right;
    const nearest=guests.filter(p=>!p.estimated).sort((a,b)=>Math.abs(edge.x-a.x)-Math.abs(edge.x-b.x))[0];
    const floor=edge.floor || (nearest?.floor ? edge.y+nearest.floor-nearest.y : null);
    const rate=person && person.dir===dir && Math.abs(edge.x-person.x)<.15 ? .56 : 1;
    const smooth=(key,value)=>value==null ? null : value*rate+(person?.[key]??value)*(1-rate);
    person={dir,count:guests.length,gap:person?.count===guests.length ? person.gap : 0,lo,hi,x:smooth('x',edge.x),y:smooth('y',edge.y),
      width:smooth('width',edge.width),floor:smooth('floor',floor)};
    const shoulder=edge.shoulders?.[dir===1?0:1];
    if(!edge.estimated && shoulder?.confidence>.57 && shoulder.y>edge.nose.y+.025 && shoulder.x>.015 && shoulder.x<.985)
      person.shoulder=shoulder;
    chooseLayout(now,w,h);respond(now);
    seen=now;
  }
  let revision=0,inferenceRevision=0;
  function reframe(){
    revision++;
    placement=person=manual=glove=null;guests=[];faces.reframe();seen=undefined;
    switchAt=sideSince=0;previousPose=null;stillDone=false;
    checked=false;jobStart=performance.now();
  }
  function reset() {
    reframe();
    lenses?.dispose();lenses=null;requested=false;clean=null;
    faces.stop();
    placement=null; lastHands=missing=0; raised=0; reacted=false; guests=[]; sideSince=0; seen=undefined; pending=''; hats=false; automatic='wave';
    epoch++; serial++; thrown=-Infinity; trick=''; sheets.clear(); slow=previous=0; sheet=null; mode='off'; person=manual=image=null;
    worker?.terminate(); worker=null; checked=prepared=false; ready=loading=stillDone=failed=false;
    actor?.dispose(); actor=null; last=-Infinity; scale=1; next=0;
  }
  // Some mobile browsers support WebGL on a page but not inside a worker.
  // Use an isolated same-origin document only if the normal worker fails.
  function localTracker(){
    const frame=document.createElement('iframe');
    frame.hidden=true;frame.setAttribute('aria-hidden','true');
    const job={
      local:true,
      postMessage(data){frame.contentWindow.tracker.onmessage({data});},
      terminate(){frame.remove();}
    };
    frame.src='santa/tracker.html?v=37';
    frame.onload=()=>{
      const target=frame.contentWindow;
      if(!target?.tracker){job.onerror();return;}
      target.receive=data=>job.onmessage({data});
      if(target.tracker.onmessage)target.receive({ready:true});
      else if(target.tracker.failed)job.onerror();
    };
    frame.onerror=()=>job.onerror();
    document.body.append(frame);
    return job;
  }
  function track(local=false) {
    const token=epoch; jobStart=performance.now();
    try {
      const job=worker=local?localTracker():new Worker('santa/pose.js?v=37');
      function fail() {
        if(token!==epoch || worker!==job)return;
        job.terminate(); worker=null; ready=false; stillDone=false;
        if(!local){track(true);return;}
        failed=true;
      }
      job.onerror=fail;
      job.onmessage=({data})=>{
        if(token!==epoch || worker!==job) return;
        if(data.failed) { fail(); return; }
        ready=true;
        if(data.ready||inferenceRevision!==revision)return;
        checked=true;
        if(data.empty){
          if(++missing>=2 && performance.now()-seen>290){
            person=null; guests=[]; raised=0; reacted=false;
          }
          return;
        }
        missing=0;
        group(data,performance.now());
      };
    } catch { if(!local)track(true);else failed=true; }
  }
  async function select(name) {
    if(name==='off'){
      if(!hats)reset();
      else {serial++; mode='off'; manual=null; trick='';}
      return;
    }
    serial++;
    raised=0; reacted=false; thrown=-Infinity; mode=name; scale=1; started=performance.now(); last=-Infinity; manual=null;
    stillDone=false;
    if(!worker && !failed) track();
    previousPose=null;
    sheet=frames(mode==='smart'||mode==='beside'?'wave':mode);
    if(mode==='smart') for(const pose of ['behind','hug','sit'])frames(pose);
    frames('gift');
    if(baked || actor || loading) return;
    loading=true;
    const token=epoch;
    try {
      const {createNoel}=await import('./actor.js?v=37');
      if(token!==epoch) return;
      const model=await createNoel(768);
      if(token!==epoch){model.dispose();return;}
      actor=model;
    } catch {
      if(token!==epoch) return;
      baked=true;
    } finally { if(token===epoch) loading=false; }
  }
  // `solo` means nothing has to pass behind the people, so skip the cut-out.
  function capture(canvas,now,still,trees,solo) {
    prepared=false;glove=null;shape=canvas.height/canvas.width;
    if((hats||soft)&&!requested)loadLenses();
    if(hats||soft){
      faces.scan(canvas,now,guests,mode!=='off');
      if(soft)clean=copyOf(canvas);
    }
    if(mode==='off' && !trees && !hats) return;
    if(!worker && !failed) track();
    if(manual && !still && manual.pin && manual.pin(canvas,manual)==='weak') manual.pin=null;
    if(!still && person && now-seen>750) {person=null;guests=[];raised=0;reacted=false;}
    if(ready && now>=next && !(still && stillDone)) {
      const k=576/Math.max(canvas.width,canvas.height);
      // Keep the floating-point segmentation mask rows aligned on portrait frames.
      sample.width=8*Math.round(canvas.width*k/8); sample.height=8*Math.round(canvas.height*k/8);
      read.drawImage(canvas,0,0,sample.width,sample.height);
      const frame=read.getImageData(0,0,sample.width,sample.height);
      ready=false; next=now+(worker.local?150:mode==='off'&&!trees?210:guests.length>2?125:94); stillDone=still;
      inferenceRevision=revision;
      worker.postMessage(frame,[frame.data.buffer]);
    }
    if((person || manual) && !solo) {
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
  // Send a heart up from each guest during the group Hearts trick.
  function groupHearts(g,t) {
    const {width:w,height:h}=g.canvas;
    guests.forEach((p,i)=>{
      const phase=(t-.34-i*.12)/1.96;
      if(phase<=0 || phase>=1) return;
      const lift=1-Math.pow(1-phase,3);
      const r=Math.min(.032*w,p.width*w*.15);
      g.save();
      g.translate(p.nose.x*w+Math.sin(phase*6+i)*r*.48,Math.max(2*r,p.nose.y*h-p.width*w*(.46+lift*.63)));
      g.scale(r,r);g.globalAlpha=Math.min(1,phase*8,(1-phase)*5);
      g.beginPath();g.moveTo(0,1);g.bezierCurveTo(-2,-.55,-.82,-1.6,0,-.63);
      g.bezierCurveTo(.82,-1.6,2,-.55,0,1);
      g.fillStyle=i%2?'#ff5879':'#ef2349';g.fill();
      g.strokeStyle='#ffebad';g.lineWidth=.085;g.stroke();
      g.restore();
    });
  }
  async function perform(name){
    const id=++serial;
    const img=frames(name);
    if(baked && !img.naturalWidth) try{await img.decode();}catch{return false;}
    if(id!==serial || mode==='off')return false;
    trick=name; thrown=performance.now();last=-Infinity;return true;
  }
  // Generate the felt, piping and fur once per session. Anchor the centre
  // of the inner brim at (230, 315) and scale it with the eye separation.
  let cap;
  function makeCap() {
    const c=document.createElement('canvas');c.width=580;c.height=430;
    const g=c.getContext('2d');
    let seed=189;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const shade=(gradient,colors)=>{
      colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
      return gradient;
    };
    function shape(d,fill) { g.fillStyle=fill;g.fill(new Path2D(d)); }
    const red=shade(g.createLinearGradient(54,106,404,210),['#840321','#df0630','#ff3441','#cf0621','#750522']);
    const wool=shade(g.createLinearGradient(210,227,230,327),['#c39989','#fff7df','#fffef6','#dcc6b5']);
    shape('M236 52 Q380 16 467 172 Q506 246 504 318 L467 331 Q402 219 267 162Z',
      shade(g.createLinearGradient(411,201,483,171),['#54071d','#ac021a','#f61c32']));
    shape('M55 294 Q74 110 205 54 Q307 6 392 86 Q345 140 406 290Z',red);
    shape('M119 202 Q219 82 344 93 Q250 112 119 202','#ffd4b132');
    shape('M365 110 Q309 141 264 236 Q334 164 365 110','#49001855');
    shape('M94 238 Q145 123 234 103 Q160 139 94 238','#fff2c41e');
    shape('M42 285 Q52 241 112 232 Q268 194 396 237 Q441 254 420 331 Q233 285 50 340Z','#3e0a2055');
    shape('M43 280 Q42 254 79 240 Q231 192 385 228 Q426 237 421 312 Q415 333 388 321 Q247 285 71 331 Q36 340 43 280Z',wool);
    const puff=shade(g.createRadialGradient(468,307,4,490,333,65),['#fffef7','#fff9eb','#f3e4cc','#b69b8b']);
    g.beginPath();g.arc(489,331,57,0,Math.PI*2);g.fillStyle=puff;g.fill();
    g.lineWidth=1.6;
    for(let i=0;i<5400;i++){
      const pom=i<1400, a=rand()*Math.PI*2, k=Math.sqrt(rand()), f=rand();
      const x=pom?489+Math.cos(a)*59*k:47+rand()*371;
      const y=pom?331+Math.sin(a)*59*k:215+((x-249)/190)**2*29+f*91;
      g.strokeStyle=rand()<.75?'#fffdf654':'#80553429';
      g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(a)*7,y+Math.cos(a)*7);g.stroke();
    }
    // Gold embroidered snowflake above the temple.
    g.translate(328,176); g.lineCap='round';g.lineWidth=5;g.strokeStyle='#ffdc80';
    for(let i=0;i<6;i++){
      g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,30);
      g.moveTo(-8,21);g.lineTo(0,14);g.lineTo(8,21);g.stroke();
    }
    return c;
  }
  // The 3D lens engine loads once and shares one WebGL context with every guest.
  const faces=makeFaceTracker();
  let lenses,requested=false,lensFailed=false,style='classic',soft=0,clean,still=false,shape=16/9;
  const copy=document.createElement('canvas'),copier=copy.getContext('2d',{alpha:false});
  // Skin smoothing reads the frame before any effect is painted over it.
  function copyOf(canvas){
    const k=Math.min(1,960/canvas.height),w=Math.round(canvas.width*k),h=Math.round(canvas.height*k);
    if(copy.width!==w||copy.height!==h){copy.width=w;copy.height=h;}
    copier.drawImage(canvas,0,0,w,h);return copy;
  }
  function loadLenses(){
    if(requested||lensFailed)return;
    requested=true;
    const token=epoch;
    import('./lenses.js?v=37').then(({createLenses})=>{
      if(token!==epoch)return;
      lenses=createLenses();
      const small=navigator.hardwareConcurrency<=4||navigator.deviceMemory<=3;
      best=small?.68:.86;lenses.tune(best);
      if(style!=='mix')lenses.warm(style);
    }).catch(()=>{lensFailed=true; /* The canvas designs still work without WebGL. */});
  }
  // Keep the feed smooth on slower phones by lowering the lens resolution
  // before anything else. It recovers when the phone has time to spare.
  let paced=0,late=0,calm=0,best=.86;
  function pace(now){
    const gap=now-paced;paced=now;
    if(!lenses||gap>1500||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    if(gap>58){calm=0;late+=gap>120?4:1;if(late>14&&lenses.quality>.46){lenses.tune(lenses.quality-.17);late=0;}}
    else {late=Math.max(0,late-.5);if(gap<40&&++calm>240&&lenses.quality<best){lenses.tune(lenses.quality+.1);calm=0;}}
  }
  const styles=['classic','berry','elf','deer','gold','ice'];
  // Closest canvas design for browsers without WebGL.
  const flat={nick:'classic',snowman:'classic',tree:'elf',y27:'gold',beanie:'classic'};
  const designs=new Map();
  function design(name){
    if(designs.has(name))return designs.get(name);
    if(!cap)cap=makeCap();
    const c=document.createElement('canvas');c.width=580;c.height=430;
    const g=c.getContext('2d');
    const shape=(path,color)=>{g.fillStyle=color;g.fill(new Path2D(path));};
    const satin=(...colors)=>{
      const grad=g.createLinearGradient(40,0,420,0);
      colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));return grad;
    };
    const gold=satin('#b86c0c','#fff6ad','#f6b725','#fff5a7','#b86409');
    const pink=satin('#8a0950','#ff87bb','#ec2171','#ffc9e6','#bc1154');
    const pearl=satin('#90cfff','#fff','#79c1f6','#f7ffff','#a089fc');
    if(name==='classic'||name==='berry'){
      if(name==='berry')g.filter='hue-rotate(-30deg) brightness(1.14)';
      g.drawImage(cap,0,0);g.filter='none';
      if(name==='berry'){
        shape('M123 244 Q20 142 31 232 Q26 320 122 263 Q202 321 205 222 Q205 161 123 244Z',pink);
        shape('M98 238 Q120 214 145 238 L145 263 Q120 279 98 263Z',gold);
      }
    } else if(name==='deer'){
      for(const side of [false,true]){
        g.save();if(side){g.translate(460,0);g.scale(-1,1);}
        g.lineCap='round';g.lineJoin='round';
        const antler=new Path2D('M138 261 Q73 162 112 42 M98 155 Q48 138 39 82 M98 115 Q149 100 150 67');
        for(const [size,color] of [[31,'#612418'],[21,'#bc6235'],[7,'#f1af6c']]){
          g.lineWidth=size;g.strokeStyle=color;g.stroke(antler);g.translate(-2,0);
        }
        shape('M130 275 Q41 278 12 193 Q107 184 130 275','#964329');
        shape('M109 258 Q62 248 37 212 Q89 209 109 258','#ffb2a1');g.restore();
      }
      shape('M43 321 Q91 157 230 165 Q369 157 417 321 Q225 111 43 321', '#b10821');
      g.lineWidth=24;g.strokeStyle='#cc163a';g.stroke(new Path2D('M47 310 Q231 112 413 310'));
    } else if(name==='elf'){
      shape('M48 293 Q18 66 295 22 Q232 93 406 298Z',satin('#014a42','#27cc83','#087357','#01342b'));
      shape('M44 324 L29 192 L123 257 L156 178 L222 245 L297 172 L325 249 L419 189 L418 322 Q231 277 44 324',satin('#870019','#ff4343','#9b001c'));
      g.fillStyle=gold;g.beginPath();g.arc(292,34,32,0,Math.PI*2);g.fill();
    } else {
      shape('M49 322 L16 112 L128 208 L139 88 L191 168 L230 18 L269 168 L321 88 L332 208 L444 112 L411 322 Q230 287 49 322Z',name==='ice'?pearl:gold);
      shape('M47 280 Q230 245 413 280 L411 305 Q230 271 49 305Z','#ffffff99');
      for(const x of [104,168,230,292,356]){
        g.save();g.translate(x,225+Math.abs(x-230)*.18);g.scale(x===230?1.4:1,1);
        shape('M0 -32 L20 0 L0 32 L-20 0Z',name==='ice'?'#6651db':'#aa0024');
        shape('M0 -32 L20 0 L0 0Z','#fff9');g.restore();
      }
    }
    designs.set(name,c);return c;
  }
  function hatsOnGuests(g) {
    if(!hats&&!soft)return;
    const {width:w,height:h}=g.canvas,now=performance.now(),aspect=h/w;
    const heads=faces.heads(now,aspect,still,sharp);
    // Faces too small for the dense model still get a 3D hat. A close face
    // waits for the real pose instead of wearing a rough guess.
    if(hats)guests.forEach((p,i)=>{
      const e=p.eyes;
      if(!e || e.span<.006 || (e.span>.075 && !faces.failed) || now-p.time>620 || heads.some(q=>Math.hypot(q.eyeX-e.x,(q.eyeY-e.y)*aspect)<Math.max(q.width*.65,e.span*1.6)))return;
      heads.push(faces.fromEyes(e,i,aspect));
    });
    if(!heads.length)return;
    pace(now);
    const calmer=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let drawn=false;
    try{drawn=lenses?.draw(g,heads,{now,style:hats?style:null,soft,source:clean,still:calmer,scale:sharp?1:0});}
    catch{lenses?.dispose();lenses=null;lensFailed=true;}
    for(const p of heads){
      const size=p.width*w;
      if(hats&&!drawn&&lensFailed){
        const k=size*1.17/380,top=p.eyeY*h-size*.36*Math.cos(p.roll),left=p.eyeX*w+size*.36*Math.sin(p.roll);
        const vertical=clamp((top-3)/300,k*.68,k),name=style==='mix'?styles[p.slot%styles.length]:flat[style]||style;
        g.save();g.translate(left,top);g.rotate(p.roll);g.scale(p.flip?-k:k,vertical);g.drawImage(design(name),-230,-315);g.restore();
      }
      const t=(now-p.when)/1250;
      if(hats&&p.burst&&t<1&&!calmer)react(g,p,t,size);
    }
  }
  // Expression effects: hearts float up from a smile, a wink throws stars from
  // that eye and an open mouth blows snow in the direction of the face.
  const heart=new Path2D('M0 1C-2 -.5 -.8 -1.6 0 -.66C.8 -1.6 2 -.5 0 1Z');
  function react(g,p,t,size) {
    const {width:w,height:h}=g.canvas,n=p.burst==='snow'?30:p.burst==='hearts'?16:14;
    const cx=p.eyeX*w,cy=p.eyeY*h,down=[-Math.sin(p.roll),Math.cos(p.roll)];
    g.save();
    for(let i=0;i<n;i++){
      const seed=i*2.39996,spread=Math.sin(seed*3.1),delay=i/n*.38,life=clamp((t-delay)/(1-delay),0,1);
      if(life<=0||life>=1)continue;
      const fade=Math.min(1,life*7,(1-life)*3);
      g.save();g.globalAlpha=fade;
      if(p.burst==='hearts'){
        const side=i%2?1:-1,r=size*(.045+.035*((i*7)%5)/4)*(.5+life*.7);
        g.translate(cx+side*size*(.42+.34*Math.abs(spread)+.07*Math.sin(life*7+i)),cy+size*(.36-life*1.25+.16*spread));
        g.rotate(.35*Math.sin(life*5+i));g.scale(r,r);
        g.fillStyle=['#ff2f62','#ff6f9f','#ffcf5a'][i%3];g.shadowColor='#7a0b2f88';g.shadowBlur=r*.4;g.fill(heart);
        g.shadowBlur=0;g.fillStyle='#ffffffd0';g.beginPath();g.ellipse(-.5,-.52,.2,.13,-.6,0,7);g.fill();
      }else if(p.burst==='wink'){
        const r=size*(.03+.05*((i*3)%4)/3)*(1-life*.4),far=size*(.12+.62*(1-Math.pow(1-life,3))*(.55+.45*Math.abs(spread)));
        g.translate(cx+Math.cos(seed)*far,cy+Math.sin(seed)*far*.85);g.rotate(life*2+i);
        g.fillStyle=i%3?'#ffe27a':'#fff8dc';g.shadowColor='#ff9c1a';g.shadowBlur=r*.9;
        g.beginPath();for(let k=0;k<8;k++){const a=k*Math.PI/4,q=k%2?r*.3:r;g.lineTo(q*Math.cos(a),q*Math.sin(a));}g.closePath();g.fill();
      }else{
        const out=1-Math.pow(1-life,2),r=size*(.016+.03*((i*5)%7)/6);
        const mx=cx+down[0]*size*.48,my=cy+down[1]*size*.48;
        g.translate(mx+size*(spread*.72*out+.06*Math.sin(life*8+i)),my+size*(.22*Math.cos(seed)*out+life*life*.75));
        g.rotate(life*2.5+i);g.lineCap='round';g.strokeStyle=i%3?'#fff':'#bfeaff';g.lineWidth=Math.max(1.2,r*.2);g.shadowColor='#5cc4ff';g.shadowBlur=r*.5;
        g.beginPath();for(let k=0;k<6;k++){g.moveTo(0,0);g.lineTo(0,r);g.moveTo(-r*.27,r*.8);g.lineTo(0,r*.5);g.lineTo(r*.27,r*.8);g.rotate(Math.PI/3);}g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  let sharp=false;
  function toggleHats(value) {
    hats=value;
    if(value)loadLenses();
    if(!value&&!soft)faces.stop();
    if(hats && !worker && !failed)track();
    if(!hats && mode==='off')reset();
  }
  function foreground(g) {
    if(prepared) g.drawImage(layer,0,0);
    if(glove){
      const {pic,x,y,k,dir}=glove;
      g.save();g.translate(x,y);g.scale(dir*k,k);
      // Only the cuff and glove come forward across the measured shoulder.
      g.beginPath();g.ellipse(71,-131,15,25,-.32,0,Math.PI*2);g.clip();
      g.shadowColor='rgba(30,10,6,.32)';g.shadowBlur=2*k;g.shadowOffsetY=k;
      g.drawImage(pic,-110,-210,220,220);g.restore();
    }
    hatsOnGuests(g);
  }
  function draw(g,now,tree,defer=false) {
    if(mode==='off' || loading) {
      if(!defer)foreground(g);
      return;
    }
    const {width:w,height:h}=g.canvas, target=person?.count>1 ? person : manual||person;
    const pose=layout(), hug=pose==='hug', giant=pose==='giant';
    const behind=pose==='behind', sit=pose==='sit';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const play=trick && now>=thrown && now-thrown<clips[trick][1]*1000;
    const tour=pose==='walk'&&!play&&!reduced;
    const passage=((now-started)/1000)%12;
    const leg=passage%6, travel=tour && leg<4.5;
    const name=play?trick:pose==='walk'?(travel?'walk':'wave'):pose==='beside'?'wave':pose;
    const activeSheet=frames(name);
    if(previousPose!==name){previousPose=name;hugSince=now;last=-Infinity;}
    const reach=reduced?1:clamp((now-hugSince)/670,0,1);
    const contact=reach*reach*(3-2*reach);
    const t=reduced?(name==='gift'?.43:1.2):Math.max(0,(now-(play?thrown:started))/1000);
    // Drop live rendering only when it repeatedly misses the frame budget.
    // The fallback frames are rendered from the exact same joints and clips.
    if(actor && now-last>=48) {
      if(previous) slow=now-previous>145?slow+1:Math.max(0,slow-1);
      previous=now;
      if(slow>=7 && activeSheet.naturalWidth){
        actor.dispose(); actor=null; baked=true;
      } else { const yaw=travel ? .57 : hug ? .045 : target?.width ? .08 : 0;
        image=actor.render(name,travel?t*1.65:t,yaw,contact); last=now; }
    }
    if(baked) image=activeSheet;
    if(!image || image.complete===false || !image.width){
      if(!defer)foreground(g);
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
    if(person && target===person){
      const room=dir===1?person.lo:1-person.hi;
      // Fit the hat and boots inside the frame. In tight groups leave the
      // sleeve behind the last shoulder, with Santa's face on the open side.
      const inset=Math.min(.19*w,height*.181);
      const end=dir===1?person.lo*w:person.hi*w;
      const reach=Math.min(height*.19,Math.max(0,room*w*.5));
      if(person.count>1) x=end-dir*reach;
      x=clamp(x,inset,w-inset);
      if(hug && person.floor && scale===1) y=Math.min(person.floor*h,h*.986);
      if(hug && person.count>1 && room*w<height*.22) {
        const factor=clamp(room*w/(height*.22),.72,1);
        height*=factor;
        x=clamp(end-dir*reach,height*.14,w-height*.14);
      }
    }
    if(behind && person) {
      // The face goes in the gap nearest the group centre. Feet remain
      // behind the guests, and the untouched foreground is restored last.
      const mid=(person.lo+person.hi)/2;
      let best=Infinity, selected=0, centre=guests[0].x-dir*person.width*.58;
      // Stay on one gap as the group moves so Santa cannot flick between
      // equally good gaps in odd-sized groups.
      for(let i=1;i<guests.length;i++){
        const a=guests[i-1],b=guests[i],gap=(a.nose.x+b.nose.x)*.5;
        const cost=Math.abs(gap-mid)-.32*(b.nose.x-a.nose.x)+(person.gap && person.gap!==i ? .08 : 0);
        if(cost<best){centre=gap;best=cost;selected=i;}
      }
      person.gap=selected;
      const head=Math.min(...guests.map(p=>p.nose.y*h-p.width*w*(hats ? .68 : .37)));
      const ground=person.floor ? Math.min(h*.98,person.floor*h) : h*.95;
      const top=clamp(head-.23*h,.026*h,.48*h);
      height=Math.min((ground-top)*scale,w*1.48);
      y=Math.min(ground,top+height);
      // Tuck Santa behind an outer shoulder when headroom is limited.
      if(head<.19*h && Math.max(person.lo,1-person.hi)>.19)
        centre=dir===1 ? person.lo+person.width*.03 : person.hi-person.width*.03;
      x=clamp(centre*w,.14*w,.86*w);
    } else if(sit) {
      // The seat lowers the hips 38 cm. Match the real shoulder line
      // and floor, even when a table hides the lower body.
      const floor=target?.floor ? target.floor*h : target ? Math.min(h*.97,target.y*h+height*.55) : y;
      if(target){
        const fromShoulders=(floor-target.y*h)/.52;
        height=clamp(fromShoulders,.38*h,h*1.18)*scale;
        x=(dir===1?person?.lo:person?.hi)??target.x;
        x=x*w-dir*.205*height;
      }
      height=Math.min(height,w*1.29);
      x=clamp(x,height*.22,w-height*.22);
      y=Math.min(h*.985,floor);
    }
    if(tour){
      // Cross behind the people and pause at each edge to wave.
      const u=clamp(leg/4.5,0,1),step=u<.1?u*u/.18:u>.9?1-(1-u)**2/.18:(u-.05)/.9;
      dir=passage<6?1:-1;
      const scaleFromFeet=person?.floor && person.floor>person.y+.16?(person.floor-person.y)*h/.74:h*.68;
      height=Math.min(h*.68,w*.94,Math.max(.24*h,scaleFromFeet))*scale;
      y=clamp((person?.floor||.91)*h,height*1.04,h*.97);
      x=w*(.21+.58*(dir===1?step:1-step));
      if(!travel)dir=-dir;
    }
    if(hug && !play && target===person && person?.shoulder){
      const shoulder=person.shoulder,edge=dir===1?shoulder.x:1-shoulder.x;
      height=Math.min(height,edge*w*1.82,shoulder.y*h*2.84);
      if(edge>.14){
        x=shoulder.x*w-dir*height*(.345+.017*(1-contact));
        y=shoulder.y*h+height*.69;
      } else height=Math.max(height,.36*h);
    }
    // A seated Santa stands up for a trick and returns to his gift seat.
    height=Math.min(height,play && sit ? y*.99 : (sit?y*1.21:y*1.01));
    // Smooth in normalized coordinates across preview/export resolution changes.
    // Never slide across faces when switching to the opposite side.
    if((mode==='smart'||hug||behind||sit) && !manual && !reduced) {
      const prev=placement;
      if(prev && dir===prev.dir && now-prev.time<300 && Math.abs(x/w-prev.x)<.29){
        const weight=1-Math.exp(-Math.max(1,now-prev.time)/80);
        x=prev.x*w+(x-prev.x*w)*weight;
        y=prev.y*h+(y-prev.y*h)*weight;
        height=prev.size*h+(height-prev.size*h)*weight;
      }
      placement={x:x/w,y:y/h,size:height/h,time:now,dir};
    } else placement=null;
    const k=height/195;
    g.save();g.translate(x,y);g.scale(dir*k,k);
    g.save();g.scale(1,.19);
    const shadow=g.createRadialGradient(0,0,0,0,0,52);
    shadow.addColorStop(0,'#140b09a9');shadow.addColorStop(1,'#140b0900');
    g.fillStyle=shadow;g.fillRect(-52,-52,104,104);g.restore();
    if(target && hug && !play){
      // The arm may only reach the near shoulder, even while the mask is
      // catching up or the player is using manual placement without a mask.
      const shoulder=person?.shoulder;
      const aligned=shoulder && Math.abs(x+dir*67*k-shoulder.x*w)<10*k &&
        Math.abs(y-134*k-shoulder.y*h)<11*k;
      const safe=aligned && guests.every(p=>Math.hypot(p.nose.x*w-x-dir*71*k,p.nose.y*h-y+131*k)>p.width*w*.34+17*k);
      if(safe && !baked && contact>.87 && now-seen<270)glove={pic:image,x,y,k,dir};
      if(!person){g.beginPath();g.rect(-110,-210,153,220);g.clip();}
    }
    if(baked){
      const [n,duration]=clips[name],side=image.naturalWidth/8;
      const i=Math.floor(t*n/duration)%n;
      g.drawImage(image,side*(i%8),side*Math.floor(i/8),side,side,-110,-210,220,220);
    } else g.drawImage(image,-110,-210,220,220);
    g.restore();
    if(play && !reduced && name!=='wave'){
      g.save();g.translate(x,y);g.scale(dir*k,k);particles(g,name,t);g.restore();
      if(name==='hearts' && guests.length>1)groupHearts(g,t);
    }
    if(!defer)foreground(g);
  }
  function tap(x,y) {
    manual={x,y,dir:x<.5?-1:1,pin:makeScenePin(),zoom:1,roll:0};
  }
  return {select,capture,draw,reset,tap,
    reframe,perform,foreground,toggleHats,
    get hats(){return hats;},
    get layout(){return layout();},
    setStyle(name){style=name;lenses?.warm(name);toggleHats(true);},
    // 0 is off. Smoothing works with or without a hat.
    setSoft(value){soft=value;if(soft)loadLenses();else {clean=null;if(!hats)faces.stop();}},
    get soft(){return soft;},
    set sharp(value){sharp=value;},set still(value){still=value;},
    get smiling(){const now=performance.now();return faces.tracks.some(p=>now-p.time<230 && p.reaction==='hearts' && p.burst==='hearts');},
    // The top of a hat sits about one face width above the eyes.
    get needsSpace(){return faces.tracks.some(p=>p.eyeY*shape<p.width*.98);},
    get basicHats(){return faces.failed;},
    get tracking(){return {...faces.stats,faces:faces.tracks.length,quality:lenses?.quality,lens:!!lenses};},
    get preparing(){return (hats||soft)&&!faces.failed&&(!faces.seen||(!lenses&&!lensFailed));},
    get hatStyle(){return style;},
    get hasEyes(){return faces.tracks.length>0||guests.some(p=>p.eyes);},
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
