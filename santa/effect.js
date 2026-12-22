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
  let revision=0,inferenceRevision=0,faceRevision=0;
  function reframe(){
    revision++;
    placement=person=manual=glove=null;guests=[];tracks=[];seen=undefined;
    switchAt=sideSince=0;previousPose=null;stillDone=false;
    checked=false;jobStart=performance.now();
  }
  function reset() {
    reframe();
    hats3D?.dispose();hats3D=null;requested=false;
    stopFaces();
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
    frame.src='santa/tracker.html?v=35';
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
      const job=worker=local?localTracker():new Worker('santa/pose.js?v=35');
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
      const {createNoel}=await import('./actor.js?v=35');
      if(token!==epoch) return;
      const model=await createNoel(768);
      if(token!==epoch){model.dispose();return;}
      actor=model;
    } catch {
      if(token!==epoch) return;
      baked=true;
    } finally { if(token===epoch) loading=false; }
  }
  function capture(canvas,now,still,trees) {
    prepared=false;glove=null;
    if(hats)scanFaces(canvas,now);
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
      ready=false; next=now+(worker.local?150:guests.length>2?125:94); stillDone=still;
      inferenceRevision=revision;
      worker.postMessage(frame,[frame.data.buffer]);
    }
    if(person || manual) {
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
  let hats3D,requested=false;
  function loadHats(){
    if(requested)return;
    requested=true;
    const token=epoch;
    import('./millinery.js?v=34').then(({createHats})=>{
      if(token===epoch && hats)hats3D=createHats(art);
      else if(token===epoch)requested=false;
    }).catch(()=>{ /* Keep the canvas designs on WebGL-limited devices. */ });
  }
  let faceJob,available=false,nextFace=0,tracks=[],style='classic',sequence=0,faceFailed=false;
  function stopFaces(){
    faceJob?.terminate();faceJob=null;available=false;tracks=[];nextFace=sequence=0;faceFailed=false;
  }
  function follow(faces,now,aspect){
    const old=tracks.filter(q=>now-q.time<400);
    tracks=faces.sort((a,b)=>a.x-b.x).map(p=>{
      const distance=q=>Math.hypot(p.eyeX-q.eyeX,(p.eyeY-q.eyeY)*aspect);
      old.sort((a,b)=>distance(a)-distance(b));
      const q=old.length && distance(old[0])<p.width*.6?old.shift():null;
      if(q){
        const rate=distance(q)>.07*p.width?.84:.48;
        for(const key of ['x','y','width','roll','yaw','pitch'])p[key]=q[key]+(p[key]-q[key])*rate;
      }
      p.time=now;p.slot=q?.slot??sequence++;
      p.flip=q?.flip??p.x>.67;
      p.burst=q?.burst;p.when=q?.when??-Infinity;
      const active=p.reaction && (p.reaction==='wink'||q?.reaction===p.reaction);
      if(!p.reaction)p.armed=true;
      else if(active && q?.armed!==false && now-p.when>1100){
        p.burst=p.reaction;p.when=now;p.armed=false;
      }else p.armed=q?.armed;
      return p;
    });
  }
  function scanFaces(canvas,now){
    if(faceFailed)return;
    if(!faceJob){
      try{
        const job=faceJob=new Worker('santa/faces.js?v=34');
        const fail=()=>{if(job===faceJob){stopFaces();faceFailed=true;}};
        job.onerror=fail;
        job.onmessage=({data})=>{
          if(job!==faceJob)return;
          if(data.failed){fail();return;}
          available=true;
          if(data.faces && faceRevision===revision)follow(data.faces,performance.now(),canvas.height/canvas.width);
        };
      }catch{faceFailed=true;}
    }
    if(!available||now<nextFace)return;
    available=false;nextFace=now+(tracks.length>2?115:74);
    const k=576/Math.max(canvas.width,canvas.height);
    sample.width=8*Math.round(canvas.width*k/8);sample.height=8*Math.round(canvas.height*k/8);
    read.drawImage(canvas,0,0,sample.width,sample.height);
    const frame=read.getImageData(0,0,sample.width,sample.height);
    faceRevision=revision;
    faceJob.postMessage(frame,[frame.data.buffer]);
  }
  const styles=['classic','berry','elf','deer','gold','ice'];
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
    if(!hats)return;
    const {width:w,height:h}=g.canvas,now=performance.now();
    const heads=tracks.filter(p=>now-p.time<420);
    // Keep an eye-based fallback for small faces missed by the dense model.
    guests.forEach((p,i)=>{
      const e=p.eyes;
      if(!e || e.span<.006 || p.time<seen-150 || heads.some(q=>Math.hypot(q.eyeX-e.x,(q.eyeY-e.y)*h/w)<Math.max(q.width*.65,e.span*1.6)))return;
      heads.push({eyeX:e.x,eyeY:e.y,x:e.x+Math.sin(e.roll)*e.span*.86,y:e.y-Math.cos(e.roll)*e.span*.86*w/h,
        width:clamp(e.span*2.47,p.width*.34,p.width*.66),roll:e.roll,flip:e.x>.67,slot:i});
    });
    for(const p of heads){
      const size=p.width*w, k=size*1.17/380;
      const vertical=clamp((p.y*h-3)/300,k*.68,k);
      const name=style==='mix'?styles[p.slot%styles.length]:style;
      g.save();g.translate(p.x*w,p.y*h);g.rotate(p.roll);g.scale(p.flip?-1:1,1);
      let rendered=false;
      try{rendered=hats3D?.draw(g,p,name,now,size,size*vertical/k);}
      catch{hats3D?.dispose();hats3D=null;}
      if(!rendered){g.scale(k,vertical);g.drawImage(design(name),-230,-315);}
      g.restore();
      const t=(now-p.when)/1050;
      if(!p.burst || t>=1 || matchMedia('(prefers-reduced-motion: reduce)').matches)continue;
      g.save();g.globalAlpha=Math.min(1,(1-t)*3);g.textAlign='center';
      g.font='bold '+Math.max(12,size*.18)+'px system-ui';
      g.fillStyle=p.burst==='hearts'?'#ff3970':p.burst==='wink'?'#ffe368':'#e3f9ff';
      g.shadowColor='#54153b';g.shadowBlur=3;
      for(let i=0;i<8;i++){
        const x=p.eyeX*w+(i%2?1:-1)*size*(.55+.38*t+.08*Math.sin(i+t*7));
        const y=p.eyeY*h+size*((i>>1)*.24+(p.burst==='snow'?t-.9:-t));
        g.fillText(p.burst==='hearts'?'♥':p.burst==='wink'?'✦':'❄',x,y);
      }
      g.restore();
    }
  }
  function toggleHats(value) {
    hats=value;
    if(value)loadHats();
    if(!value)stopFaces();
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
    setStyle(name){style=name;toggleHats(true);},
    get smiling(){return tracks.some(p=>performance.now()-p.time<230 && p.reaction==='hearts' && p.burst==='hearts');},
    get needsSpace(){return tracks.some(p=>performance.now()-p.time<420 && p.y*sample.height<p.width*sample.width*.65);},
    get basicHats(){return faceFailed;},
    get hatStyle(){return style;},
    get hasEyes(){return tracks.some(p=>performance.now()-p.time<420)||guests.some(p=>p.eyes);},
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
