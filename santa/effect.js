// Santa is rendered to a small transparent 3D surface. The final camera
// canvas composites the tree, Santa, the real foreground and KWREDi, with people in front.
'use strict';
function makeNoelEffect(art) {
  const sample=document.createElement('canvas'), mask=document.createElement('canvas');
  const read=sample.getContext('2d',{willReadFrequently:true}), matte=mask.getContext('2d');
  const layer=document.createElement('canvas'), compose=layer.getContext('2d');
  const edge=makeMatte();
  let nextFull=0,relied=false;
  let trick='',thrown=-Infinity,serial=0;
  const clips={walk:[24,2],sit:[32,4],behind:[32,4],gift:[32,2.4],dance:[32,3.2],snow:[32,3.2],hearts:[32,3.2],hug:[8,4],giant:[16,1.795],wave:[40,5],close:[24,5],embrace:[16,4]};
  // Backup frames show the whole figure. In a selfie `close` is head and chest
  // and `embrace` adds both arms, with the gloves again on their own below.
  const whole={x:0,y:100,s:220},bust={x:0,y:157,s:84},arms={x:20,y:146,s:116};
  const sheets=new Map();
  function frames(name){
    if(!sheets.has(name)){
      const img=new Image(); img.src='santa/'+name+'.webp?v=44';sheets.set(name,img);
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
    // In a selfie he hugs from the side when his whole face fits next to yours,
    // else he looks over your head. Being there already is reason to stay.
    const {head}=person,open=person.dir===1?head.x-8.6*head.cm:1-head.x-8.6*head.cm;
    const room=person.near?open>(automatic==='behind'?13.5:9)*head.cm:space>.17 && space>person.width*1.19;
    let next=person.near?'hug':room?'beside':'hug';
    if(seated && guests.length===1 && room) next='sit';
    else if(person.near && !room) next=head.y*h/w>21*head.cm?'behind':'hug';
    else if(top>.21 && (guests.length>1 || seated || !room)) next='behind';
    else if(guests.length===1 && person.floor && room) next='hug';
    if(!seen || now-seen>750)automatic=next;
    if(next!==pending){pending=next;changeAt=now;}
    if(now-changeAt>(person.near?1300:540)) automatic=next;
  }
  // Follow the outside shoulder of the group. Keep the same side when the
  // camera wobbles or one guest disappears briefly behind another.
  function group(data,now) {
    const {width:w,height:h}=data.mask;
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
    const left=guests[0], right=guests.at(-1);
    const lo=Math.min(...guests.map(p=>p.x-p.width*.57)),hi=Math.max(...guests.map(p=>p.x+p.width*.57));
    const only=guests.length===1&&guests[0].eyes?guests[0].eyes.x:null;
    let dir=person?.dir || (only!=null&&hi-lo>.62?(only>.5?1:-1):lo>1-hi?1:-1);
    let room=dir===1?lo:1-hi, other=dir===1?1-hi:lo, patience=room<.04?150:470;
    if(person?.near && guests.length===1){
      // Shoulders fill a selfie from edge to edge, so go by the head. Change
      // side only when this one has become too narrow for a second.
      const x=person.head.x,half=8.6*person.head.cm;
      room=(dir===1?x:1-x)-half;other=(dir===1?1-x:x)-half;patience=room<9*person.head.cm?1000:1e9;
    }
    if(other>room+.14){
      if(!switchAt)switchAt=now;
      if(now-switchAt>patience && now-sideSince>750){dir=-dir;sideSince=now;switchAt=0;}
    } else switchAt=0;
    const edge=dir===1?left:right,before=person;
    const nearest=guests.filter(p=>!p.estimated).sort((a,b)=>Math.abs(edge.x-a.x)-Math.abs(edge.x-b.x))[0];
    const floor=edge.floor || (nearest?.floor ? edge.y+nearest.floor-nearest.y : null);
    const rate=person && person.dir===dir && Math.abs(edge.x-person.x)<.15 ? .56 : 1;
    const smooth=(key,value)=>value==null ? null : value*rate+(person?.[key]??value)*(1-rate);
    person={dir,count:guests.length,gap:person?.count===guests.length ? person.gap : 0,lo,hi,x:smooth('x',edge.x),y:smooth('y',edge.y),
      width:smooth('width',edge.width),floor:smooth('floor',floor)};
    const shoulder=edge.shoulders?.[dir===1?0:1];
    if(!edge.estimated && shoulder?.confidence>.57 && shoulder.y>edge.nose.y+.025 && shoulder.x>.015 && shoulder.x<.985)
      person.shoulder=shoulder;
    // Centimetres on the guest's face, from the distance between the eyes. It
    // shrinks when the head turns, so a smaller reading only counts slowly.
    const eyes=edge.eyes,size=Math.max(eyes?eyes.span/6.3:0,edge.width/(eyes?46:36)),was=before?.dir===dir&&before.head;
    const cm=was?Math.max(was.cm+(size-was.cm)*.35,was.cm*.985,size*.8):size;
    person.head={x:was?was.x+((eyes?.x??edge.nose.x)-was.x)*.7:eyes?.x??edge.nose.x,y:eyes?.y??edge.nose.y-3.5*cm*w/h,cm};
    // Feet out of the picture: frame Santa by the faces, not by the floor.
    person.near=!person.floor && cm>(before?.near?.0062:.0074);
    // Everyone's real scale from face, shoulders and legs. A bowed head, a turned
    // body or bent knees only ever make a measure smaller, so trust the largest.
    const sizes=guests.map(p=>Math.max(p.eyes?p.eyes.span/6.3:0,p.width/38,p.floor?(p.floor-p.y)*h/w/(p.seated?102:142):0)).sort((a,b)=>a-b);
    const measured=person.near?cm:sizes[sizes.length>>1];
    person.cm=was&&before.cm&&before.near===person.near?before.cm+(measured-before.cm)*.3:measured;
    person.joints=edge.estimated?null:edge.shoulders;
    if(data.mask.data){roomLight(data.mask,person.head);findShoulders(data.mask,true);}
    chooseLayout(now,w,h);respond(now);
    seen=now;
  }
  // Without WebGL the cut-out is the network's own soft outline.
  function flatten(data) {
    const {width:w,height:h}=data,out=new ImageData(w,h);
    if(mask.width!==w || mask.height!==h){mask.width=w; mask.height=h;}
    for(let i=3;i<data.data.length;i+=4){const v=clamp((data.data[i]-105)/110,0,1);out.data[i]=255*v*v*(3-2*v);}
    matte.putImageData(out,0,0);
  }
  // Where a hand can rest: the top edge of each shoulder in the cut-out. The
  // outline gives the height, so it holds for thick coats, for a shoulder that
  // is half out of the picture and when the body model sees no joints at all.
  let holds={near:null,far:null},ground=.56;
  const shift=([a,b,tx,ty],[x,y],r)=>{const X=x-.5,Y=(y-.5)*r;return [.5+(1+a)*X-b*Y+tx,.5+(b*X+(1+a)*Y+ty)/r];};
  function findShoulders({width:w,height:h,data:d},fresh) {
    if(!person?.head)return;
    const {head,dir,cm,joints}=person,ratio=h/w;ground=ratio;
    const body=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&d[4*((y|0)*w+(x|0))+3]>128;
    for(const [name,sign] of [['near',-dir],['far',dir]]){
      const joint=joints?.[sign>0?1:0];let side=15.5;
      if(joint?.confidence>.5){const v=(joint.x-head.x)*sign/cm;if(v>9&&v<27)side=clamp(v+.5,11.5,20);}
      // Keep the glove inside the picture when the arm leaves it.
      side=Math.min(side,((sign>0?.93:1-.07)-(sign>0?head.x:1-head.x))/cm);
      const top=side=>{
        const x=(head.x+sign*side*cm)*w,from=head.y*h+9*cm*w,to=Math.min(h*.96,head.y*h+44*cm*w);
        if(!body(x,from))for(let y=from;y<to;y+=2)if(body(x,y)&&body(x,y+1.5*cm*w)&&body(x,y+3*cm*w))return [x/w,y/h];
        return null;
      };
      let found=null;const closer=[];
      if(side>=10){
        found=top(side);
        if(!found&&joint?.confidence>.6)found=[head.x+sign*side*cm,joint.y-5.5*cm*w/h];
        // Further in along the same shoulder, for when his arm is too short.
        if(found)for(let s=side-2.5;s>=10;s-=2.5){const p=top(s);if(p)closer.push([p[0]-found[0],p[1]-found[1]]);}
      }
      const old=holds[name];
      if(!found){if(old&&fresh&&++old.lost>3)holds[name]=null;continue;}
      const near=old&&Math.hypot(old.at[0]-found[0],(old.at[1]-found[1])*ratio)<9*cm;
      holds[name]={at:near?[old.at[0]+(found[0]-old.at[0])*.3,old.at[1]+(found[1]-old.at[1])*.45]:found,closer,lost:0};
    }
  }
  const holdPoint=(name,w,h)=>{
    const p=holds[name];if(!p)return [];
    const [x,y]=shift(edge.moved,p.at,ground);return [[x*w,y*h],...p.closer.map(d=>[(x+d[0])*w,(y+d[1])*h])];
  };
  // How bright the room is, its colour cast and which side of the face is lit.
  let lamp={level:1,tint:[1,1,1],side:0};
  function roomLight({width:w,height:h,data:d},head) {
    const bins=new Uint32Array(64),sum=[0,0,0];let n=0;
    for(let y=4;y<h;y+=9)for(let x=4;x<w;x+=9){
      const i=4*(y*w+x),l=(d[i]*2+d[i+1]*5+d[i+2])>>3;bins[l>>2]++;n++;
      if(l>40)for(let k=0;k<3;k++)sum[k]+=d[i+k];
    }
    let left=n*.06,top=63;while(top>8&&(left-=bins[top])>0)top--;
    const mean=(sum[0]+sum[1]+sum[2])/3||1,box=(cx,r)=>{
      let s=0,m=0;const X=Math.round((head.x+cx*head.cm)*w),Y=Math.round(head.y*h+4*head.cm*w),R=Math.max(2,Math.round(r*head.cm*w));
      for(let y=Y-R;y<=Y+R;y+=2)for(let x=X-R;x<=X+R;x+=2)if(x>=0&&y>=0&&x<w&&y<h){const i=4*(y*w+x);s+=d[i]+2*d[i+1];m++;}
      return m?s/m:0;
    };
    const a=box(-4.6,1.4),b=box(4.6,1.4);
    const want={level:clamp(top*4/204,.62,1.08)**1.5,side:a&&b?clamp((b-a)/(a+b)*3,-1,1):0,tint:sum.map(v=>clamp(1+(v/mean-1)*.62,.80,1.22))};
    const k=seen?.22:1;
    lamp={level:lamp.level+(want.level-lamp.level)*k,side:lamp.side+(want.side-lamp.side)*k,tint:lamp.tint.map((v,i)=>v+(want.tint[i]-v)*k)};
  }
  let revision=0,inferenceRevision=0;
  function reframe(){
    revision++;edge.clear();nextFull=0;holds={near:null,far:null};
    placement=person=manual=glove=null;guests=[];faces.reframe();seen=undefined;
    switchAt=sideSince=0;previousPose=null;stillDone=false;
    checked=false;jobStart=performance.now();
  }
  function reset() {
    reframe();
    lenses?.dispose();lenses=null;requested=false;clean=null;
    faces.stop();edge.dispose();relied=false;
    placement=null; lastHands=missing=0; raised=0; reacted=false; guests=[]; sideSince=0; seen=undefined; pending=''; hats=false; automatic='wave';
    epoch++; serial++; thrown=-Infinity; trick=''; sheets.clear(); slow=previous=0; sheet=null; mode='off'; person=manual=image=null;
    worker?.terminate(); worker=null; asked=emptySince=routes=0; checked=prepared=false; ready=loading=stillDone=failed=false;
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
    frame.src='santa/tracker.html?v=44';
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
  let asked=0,answered=0,emptySince=0,routes=0,halt=null;
  function track(local=false) {
    const token=epoch; jobStart=performance.now();asked=emptySince=0;
    try {
      const job=worker=local?localTracker():new Worker('santa/pose.js?v=44');
      function fail() {
        if(token!==epoch || worker!==job)return;
        job.terminate(); worker=null; ready=false; stillDone=false;
        if(!local){track(true);return;}
        failed=true;
      }
      job.onerror=fail;halt=()=>{if(worker===job)fail();};
      job.onmessage=({data})=>{
        if(token!==epoch || worker!==job) return;
        if(data.failed) { fail(); return; }
        ready=true;answered=performance.now();asked=0;
        if(data.ready||inferenceRevision!==revision){edge.lost();return;}
        if(data.mask){
          // Carry the points over to the new answer before it replaces the old.
          const before=edge.moved;edge.received(data.mask);if(edge.failed)flatten(data.mask);
          const carry=edge.join(edge.undo(edge.moved),before);
          for(const p of [holds.near,holds.far])if(p)p.at=shift(carry,p.at,ground);
        }
        if(data.quick){findShoulders(data.mask,false);return;}
        checked=true;relied=!!data.rely;
        if(data.empty){
          edge.lost();
          // Nobody for a while in a tracker that should see someone: let the
          // other route look once. Some phones only work with one of them.
          if(!emptySince)emptySince=answered;
          else if(answered-emptySince>3500 && routes<2 && !still){
            routes++;emptySince=0;
            job.terminate();worker=null;ready=false;track(!local);return;
          }
          if(++missing>=2 && performance.now()-seen>290){
            person=null; guests=[]; raised=0; reacted=false;
          }
          return;
        }
        missing=0;emptySince=0;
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
      const {createNoel}=await import('./actor.js?v=44');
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
    const cutting=!solo && (mode!=='off'||trees);
    if(cutting && !failed){edge.detail=sharp?1152:768;edge.step(canvas,now);}
    else edge.rest();
    // A tracker that took a picture and never answers has crashed quietly.
    if(worker && asked && performance.now()-asked>(answered?4500:12000)){asked=0;halt?.();}
    if(ready && now>=next && !(still && stillDone)) {
      const k=576/Math.max(canvas.width,canvas.height);
      // Keep the floating-point segmentation mask rows aligned on portrait frames.
      sample.width=8*Math.round(canvas.width*k/8); sample.height=8*Math.round(canvas.height*k/8);
      read.drawImage(canvas,0,0,sample.width,sample.height);
      const frame=read.getImageData(0,0,sample.width,sample.height);
      // The outline refreshes many times a second. Faces, shoulders and
      // gestures need less, and cost the phone much more.
      const quick=cutting && !still && relied && !!person && now<nextFull;
      ready=false; next=now+(worker.local?150:!cutting?210:quick?36:guests.length>2?70:45); stillDone=still;
      if(!quick)nextFull=now+(guests.length>2?210:170);
      inferenceRevision=revision;if(cutting)edge.sent();
      asked=performance.now();worker.postMessage({frame,quick},[frame.data.buffer]);
    }
    if((person || manual) && !solo) {
      prepared=true;
      // Keep the unmodified subject, including their face, ahead of the tree
      // decorations and Santa's back arm. The guest is always the top layer.
      const w=canvas.width,h=canvas.height;
      if(layer.width!==w || layer.height!==h) { layer.width=w; layer.height=h; }
      compose.globalCompositeOperation='copy'; compose.drawImage(canvas,0,0,w,h);
      compose.globalCompositeOperation='destination-in';
      const cut=person&&edge.render();
      if(cut){
        compose.drawImage(cut.canvas,0,0,cut.w,cut.h,0,0,w,h);
        compose.globalCompositeOperation='source-atop';
        compose.drawImage(cut.canvas,cut.w,0,cut.w,cut.h,0,0,w,h);
      } else if(person) {
        const [a,b,tx,ty]=edge.moved;
        compose.save();compose.translate(w/2+tx*w,h/2+ty*w);compose.transform(1+a,b,-b,1+a,0,0);
        compose.drawImage(mask,-w/2,-h/2,w,h);compose.restore();
      } else {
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
    import('./lenses.js?v=44').then(({createLenses})=>{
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
      // Only the glove comes forward across the measured shoulder.
      const {onto,box,k,cell}=glove;
      g.save();onto(g);
      g.shadowColor='rgba(30,10,6,.36)';g.shadowBlur=2*k;g.shadowOffsetY=k;
      g.drawImage(worn(cell?image:grip,cell,g.getTransform(),box),...box);g.restore();
    }
    hatsOnGuests(g);
  }
  const eyeLine=169.3; // Santa's eyes above the ground, in centimetres
  const surface=()=>{const c=document.createElement('canvas');return [c,c.getContext('2d')];};
  const [picture,paint]=surface(),[grip,gripper]=surface(),[toned,tone]=surface(),[dim,dimmer]=surface();
  let shown,gripped=false;
  // Keep a copy of the newest render, and of the resting glove on its own.
  function hold(canvas,view,withGrip) {
    const n=canvas.width;shown=view;
    if(picture.width!==n){picture.width=picture.height=n;}
    paint.globalCompositeOperation='copy';paint.drawImage(canvas,0,0);
    gripped=!!withGrip;
    if(gripped){
      if(grip.width!==n)grip.width=grip.height=n;
      gripper.globalCompositeOperation='copy';gripper.drawImage(actor.glove(),0,0);
    }
  }
  // People stand in front of Santa, so they dim him softly along their outline.
  function shaded(x,y,k,roll,dir,[bx,by,size],w,h) {
    const n=picture.width;
    if(toned.width!==n)toned.width=toned.height=n;
    if(dim.width!==54||dim.height!==Math.round(54*h/w)){dim.width=54;dim.height=Math.round(54*h/w);}
    dimmer.globalCompositeOperation='copy';dimmer.imageSmoothingQuality='medium';dimmer.drawImage(layer,0,0,dim.width,dim.height);
    dimmer.globalCompositeOperation='source-in';dimmer.fillStyle='#1c0c08';dimmer.fillRect(0,0,dim.width,dim.height);
    tone.setTransform(1,0,0,1,0,0);tone.globalAlpha=1;tone.globalCompositeOperation='copy';tone.drawImage(picture,0,0);
    const back=new DOMMatrix().translateSelf(x,y).rotateSelf(roll*180/Math.PI).scaleSelf(dir*k,k).translateSelf(bx,by).scaleSelf(size/n,size/n).inverse();
    tone.globalCompositeOperation='source-atop';tone.setTransform(back);tone.imageSmoothingQuality='high';
    for(const [grow,alpha] of [[.012,.30],[.034,.20]]){
      tone.globalAlpha=alpha;tone.drawImage(dim,-w*grow-dir*w*.012,-w*grow+h*.004,w*(1+2*grow),h+2*w*grow);
    }
    return toned;
  }
  // A glove shows only where there is a guest to hold. Its wrist disappears over
  // the shoulder line, exactly where the arm behind them comes up to it.
  const [sheath,trim]=surface();
  function worn(source,cell,onto,[bx,by,size]) {
    const n=cell?cell[2]:source.width;
    if(sheath.width!==n)sheath.width=sheath.height=n;
    // Lay the guest down three times so soft edge pixels count as solid. Else
    // a dark line of cloth would run across the glove at the shoulder.
    trim.setTransform(1,0,0,1,0,0);trim.globalCompositeOperation='source-over';trim.clearRect(0,0,n,n);
    if(prepared){
      trim.globalCompositeOperation='source-over';
      trim.setTransform(new DOMMatrix([onto.a,onto.b,onto.c,onto.d,onto.e,onto.f]).translateSelf(bx,by).scaleSelf(size/n,size/n).inverse());
      for(let i=0;i<3;i++)trim.drawImage(layer,0,0);
      trim.setTransform(1,0,0,1,0,0);trim.globalCompositeOperation='source-in';
    }
    if(cell)trim.drawImage(source,...cell,0,0,n,n);else trim.drawImage(source,0,0);
    return sheath;
  }
  // In a selfie he stands close to the wall and leaves a faint shadow on it.
  const [ghost,blot]=surface();
  function halo(g,onto,[bx,by,size],k) {
    ghost.width=ghost.height=48;
    blot.globalCompositeOperation='copy';blot.drawImage(picture,2,2,44,44);
    blot.globalCompositeOperation='source-in';blot.fillStyle='#24140c';blot.fillRect(0,0,48,48);
    const m=size/22;
    g.save();onto(g);g.globalAlpha=.20;g.imageSmoothingQuality='high';
    g.drawImage(ghost,bx-m-2.4,by-m+2.6,size+2*m,size+2*m);g.restore();
  }
  // Santa belongs to the room. When the phone moves he moves with the wall
  // behind him, then eases back to his place beside the guest. A change of
  // side or pose takes him out of the picture and back in, never across a face.
  function stage(want,{now,h,hold,tight,place}) {
    const p=placement,gap=p?now-p.time:1e9,rest={roll:0,vx:0,vy:0};
    if(hold){placement={...want,...rest,time:now,place,born:-Infinity};return placement;}
    if(!p||gap>420){placement={...want,...rest,time:now,place,born:want.near?now:-Infinity};}
    else {
      // In a selfie the guest carries the phone, so he goes where they go and the
      // room only tugs at him a little.
      const tug=want.near?.16:1,[a,b,tx,ty]=edge.camera.map(v=>v*tug),X=p.x-.5,Y=p.y*h-.5*h,old=[p.x,p.y];
      p.x=.5+(1+a)*X-b*Y+tx;p.y=(.5*h+b*X+(1+a)*Y+ty)/h;p.c*=1+a;p.roll+=b;
      if(!p.leave&&(want.dir!==p.dir||want.near!==p.near||(want.near&&place!==p.place)))p.leave=now;
      const span=want.c*(want.near?9:1e3);
      if(p.leave){
        if(now-p.leave>230){placement={...want,...rest,time:now,place,born:now};return enter(placement,now,h);}
      } else {
        // Compare faces, not feet: a small roll would swing distant feet widely.
        const off=Math.hypot(want.x-p.x,(want.y-p.y)*h),sizeGap=Math.abs(want.c/p.c-1);
        const pull=tight?70:want.near?clamp(300-off*2400,90,300):clamp(420-off*2200,110,420),k=1-Math.exp(-Math.max(1,gap)/pull);
        if(!want.near&&off>.29)Object.assign(p,want,{roll:0});
        else {p.x+=(want.x-p.x)*k;p.y+=(want.y-p.y)*k;p.c*=(want.c/p.c)**(sizeGap>.25?Math.max(k,.12):k);p.roll*=1-k;p.place=place;}
        // Never far enough away to cover his face or lose hold of a shoulder.
        p.x=clamp(p.x,want.x-span,want.x+span);p.y=clamp(p.y,want.y-span/h,want.y+span/h);
      }
      const s=clamp(1000/Math.max(8,gap),0,60);
      p.vx=clamp((p.x-old[0]-tx)*s,-1,1);p.vy=clamp((p.y-old[1]-ty/h)*s,-1,1);p.time=now;
    }
    return enter(placement,now,h);
  }
  function enter(p,now,h) {
    const out=p.leave?clamp((now-p.leave)/230,0,1)**2:0,t=clamp((now-p.born)/460,0,1),back=1-(1+2.2*(t-1)**3+1.2*(t-1)**2);
    const e=p.leave?out:back;
    if(!e)return p;
    // Step out towards the open edge, or duck down behind the guest.
    return p.place.startsWith('behind')?{...p,y:p.y+e*30*p.c/h}:{...p,x:p.x-p.dir*e*34*p.c,roll:p.roll-p.dir*e*.10};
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
    const near=!!(person?.near && target===person && !giant && pose!=='walk' && !((sit||(behind&&guests.length>1)) && person.head.cm<.0125));
    // He stands behind the guest with an arm round them and a hand on each
    // shoulder he can reach. Beside is the exception: there he only waves.
    const alone=guests.length===1,cuddle=target===person && !!person && !play && mode!=='beside' && !giant && pose!=='walk' && (hug || near || (behind&&alone));
    const name=play?trick:cuddle?(behind?'behind':'hug'):near?'wave':pose==='walk'?(travel?'walk':'wave'):pose==='beside'?'wave':pose;
    const over=near && behind && person.head.y*h>24.5*person.head.cm*w;
    const closeUp=near && !over && !play && (cuddle || person.head.cm>.0125),plate=closeUp?(cuddle?'embrace':'close'):name;
    const activeSheet=near&&!baked&&slow<2&&sheet?sheet:frames(plate);
    if(previousPose!==name){previousPose=name;hugSince=now;last=-Infinity;}
    const reach=reduced?1:clamp((now-hugSince)/670,0,1);
    const contact=reach*reach*(3-2*reach);
    const t=reduced?(name==='gift'?.43:1.2):Math.max(0,(now-(play?thrown:started))/1000);
    if((baked && !(image=activeSheet)) || (baked && (image.complete===false || !image.width)) || (!baked && !actor)){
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
    if(near){
      // Shoulder to shoulder: size Santa from the guest's own face, stand him a
      // step further back and keep his face whole in the space beside or above.
      // Close to the lens a face grows much faster than the one behind it, so
      // the nearer the guest, the smaller Santa is beside them.
      const {head}=person,cm=head.cm*w,hx=head.x*w,ey=head.y*h,rank=clamp(.96-(head.cm-.0062)*24,.56,.93);
      const open=dir===1?hx-8.6*cm:w-hx-8.6*cm;
      let c,eye;
      if(over){
        const top=ey-12.5*cm;
        c=clamp(top/42,.70*rank*cm,.85*rank*cm)*scale;eye=Math.max(top-12.8*c,24*c);
        x=clamp(hx-dir*2.5*cm,17*c,w-17*c);
      } else {
        // The backup frames are drawn for one distance between the two heads.
        c=(baked&&cuddle?.56*cm:clamp(open/36,.9*rank*cm,rank*cm))*scale;eye=Math.max(ey-4.5*cm,h*.015+27*c);
        x=hx-dir*(8.6*cm+12*c);
        x=dir===1?Math.max(x,10.5*c):Math.min(x,w-10.5*c);
      }
      height=195*c;y=eye+eyeLine*c;
    }
    else if(target===person && person && !tour && !giant && !tree){
      // In a wide shot he is a man of normal height standing on the same floor.
      const cm=person.cm*w,most=195*1.1*cm*scale;
      if(!alone)height=clamp(height,195*.88*cm*scale,most);
      else {
        const {head}=person,c=Math.min(.95*cm*scale,(sit?1e9:(person.floor?person.floor*h:h*1.4)*.985/199));
        const feet=person.floor?person.floor*h:person.y*h+(guests[0].seated?102:142)*cm;
        height=195*c;
        if(sit){x=clamp((dir===1?person.lo:person.hi)*w-dir*36*c,24*c,w-24*c);y=Math.min(feet,h*1.2);}
        else if(hug||behind){
          y=feet-5*c;
          // Look over the guest if they are lower, else over their shoulder.
          const hair=head.y*h-12*cm,above=y-eyeLine*c<hair-10*c;
          x=head.x*w-dir*(above?4*c:8.6*cm+12.5*c);
          x=clamp(x,17*c,w-17*c);
        } else {x=clamp((dir===1?person.lo:person.hi)*w-dir*31*c,26*c,w-26*c);y=feet;}
      }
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
    // A seated Santa stands up for a trick and returns to his gift seat.
    if(!near && !(alone && target===person && !tree))height=Math.min(height,play && sit ? y*.99 : (sit?y*1.21:y*1.01));
    const spot=stage({x:x/w,y:y/h,c:height/195/w,dir,near},{now,h:h/w,
      hold:tour||manual||tree||reduced||still,tight:baked&&cuddle,place:pose+(near?'/near':'')});
    x=spot.x*w;y=spot.y*h;height=spot.c*w*195;dir=spot.dir;
    const k=height/195,roll=spot.roll;
    // The part of Santa's 220 cm stage that is on screen, as a square.
    let view=baked&&closeUp?(cuddle?arms:bust):whole;
    if(!baked){
      const ax=(0-x)/k*dir,bx=(w-x)/k*dir,x0=Math.max(-110,Math.min(ax,bx)-5),x1=Math.min(110,Math.max(ax,bx)+5);
      let y0=Math.max(-10,(y-h)/k-5),y1=Math.min(210,y/k+5);
      // In a close selfie the guest covers everything below the shoulders.
      if(near && !behind && person.head.cm>.0135)y0=Math.max(y0,eyeLine-(person.head.y*h+44*person.head.cm*w-(y-eyeLine*k))/k);
      const side=clamp(Math.ceil(Math.max(x1-x0,y1-y0,40)/6)*6,42,220);
      if(side<205)view={x:clamp((x0+x1)/2,-110+side/2,110-side/2),y:clamp((y0+y1)/2,-10+side/2,210-side/2),s:side};
    }
    // Drop live rendering only when it repeatedly misses the frame budget.
    // The fallback frames are rendered from the exact same joints and clips.
    if(actor && (sharp || now-last>=(slow?44:28))) {
      const late=previous?now-previous:0;
      slow=now-started<2500?0:late>145?slow+1:late>85?slow+.4:Math.max(0,slow-1);
      previous=now;
      if(slow>=7 && actor.ease())slow=0;
      if(slow>=7 && late>145 && activeSheet.naturalWidth){
        actor.dispose(); actor=null; baked=true;
        image=activeSheet;view=closeUp?(cuddle?arms:bust):whole;
      } else {
        // Santa's own coordinates of the shoulders he holds. A hand never lands
        // on a face: skip a shoulder that another guest's head covers.
        let touch=null;
        if(cuddle){
          const within=p=>!!p&&Math.hypot(p[0]-23.5,p[1]-140)<54,local=(name,reachable)=>{
            const spots=holdPoint(name,w,h).filter(p=>!guests.some(q=>Math.hypot(q.nose.x*w-p[0],q.nose.y*h-p[1])<9*person.cm*w))
              .map(p=>[(p[0]-x)*dir/k,(y-p[1])/k+4.4]);
            return (reachable&&spots.find(within))||spots[0]||null;
          },far=local('far',true),close=local('near',false);
          // A friendly pat on the far shoulder every few seconds.
          const pat=(now/1000)%7.5;if(far&&pat<.95)far[1]+=1.8*Math.abs(Math.sin(pat*Math.PI/.475));
          touch={inner:within(far)?far:within(close)?close:null,outer:close&&(behind||within(far))?close:null};
        }
        // In Auto the free hand waves hello now and then.
        const beat=((now-started)/1000)%13,greet=cuddle&&!behind&&!touch?.outer?clamp(beat*1.7,0,1)*clamp((4.4-beat)*1.7,0,1):0;
        const yaw=travel ? .57 : hug ? .045 : target?.width ? .08 : 0,head=person?.head;
        const gaze=head&&target===person?[clamp((head.x*w-x)*dir/(34*k),-1,1),clamp((head.y*h-(y-eyeLine*k))/(34*k),-1,1)]:[0,0];
        const laugh=faces.tracks.reduce((m,p)=>now-p.time<260?Math.max(m,p.reaction==='hearts'?clamp(p.jaw*4,0,.8):0):m,0);
        const usual=actor.canvas.width;if(sharp)actor.size(1440);
        // With a lens on he can read your face too, and answers in kind.
        const seenFace=faces.tracks.find(p=>now-p.time<260&&p.reaction),mood=seenFace?{wink:'wink',snow:'wow',hearts:'laugh'}[seenFace.reaction]:'';
        actor.render(name,travel?t*1.65:t,yaw,contact,{view,gaze,mood,still:sharp,near:near&&!behind?1:0,outer:!!target&&name==='wave',laugh,clock:now/1000,reach:touch,greet,
          light:{level:lamp.level,tint:lamp.tint,side:lamp.side*dir},push:[spot.vx*dir,spot.vy]});
        last=now;hold(actor.canvas,view,cuddle&&actor.holding&&contact>.7);
        image=picture;if(sharp)actor.size(usual);
      }
    }
    if(!baked)view=shown;
    const box=[view.x-view.s/2,-view.y-view.s/2,view.s,view.s];
    const onto=q=>{q.translate(x,y);q.rotate(roll);q.scale(dir*k,k);};
    const cut=prepared&&person&&!edge.failed&&!baked;
    if(near && !baked)halo(g,onto,box,k);
    g.save();onto(g);
    if(!near && y<h*1.06){
      g.save();g.scale(1,.19);
      const shadow=g.createRadialGradient(0,0,0,0,0,52);
      shadow.addColorStop(0,'#140b09a9');shadow.addColorStop(1,'#140b0900');
      g.fillStyle=shadow;g.fillRect(-52,-52,104,104);g.restore();
    }
    if(cuddle && gripped && !baked && now-seen<420)glove={onto,box,k};
    if(target && hug && !person){g.beginPath();g.rect(-110,-210,153,220);g.clip();}
    if(baked){
      const [n,duration]=clips[plate],side=image.naturalWidth/8;
      const i=Math.floor(t*n/duration)%n;
      if(plate==='embrace'&&now-seen<420)glove={onto,box,k,cell:[side*(i%8),side*(2+Math.floor(i/8)),side,side]};
      g.drawImage(image,side*(i%8)+1,side*Math.floor(i/8)+1,side-2,side-2,...box);
    } else g.drawImage(cut?shaded(x,y,k,roll,dir,box,w,h):image,...box);
    g.restore();
    if(play && !reduced && name!=='wave'){
      g.save();onto(g);
      if(near){g.translate(0,-eyeLine);g.scale(.72,.72);g.translate(0,eyeLine-6);}
      particles(g,name,t);g.restore();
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
    // Tracker still loading, or running but nobody found yet.
    get waking(){return !!worker&&!answered&&!ready;},
    get searching(){return mode!=='off'&&!!worker&&!!answered&&!person&&!manual;},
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
