// Turns raw face detections into steady 3D heads. Loaded before effect.js.
//  1. Aim: the detector misses faces under a fifth of a tall frame, so a group
//     or a distant guest gets a tighter crop around the people.
//  2. Lift: every crop is converted to one shared full-frame camera.
//  3. Steady: an adaptive filter removes jitter at rest and opens up on motion.
//  4. Predict: poses are carried forward to the frame being drawn, so a hat
//     stays on a moving head while the next detection is still running.
'use strict';
function makeFaceTracker(){
  const HALF=Math.tan(31.5*Math.PI/180);
  // Points that barely move with expression: [index, x, y, z] in centimetres.
  const RIGID=[[10,0,8.26,4.48],[109,-1.89,8.24,4.27],[338,1.89,8.24,4.27],[67,-3.52,8.01,3.73],[297,3.52,8.01,3.73],[151,0,6.55,5.03],[9,0,4.89,5.39],[168,0,3.27,5.24],[6,0,2.47,5.79],[197,0,1.73,6.32],[127,-7.74,2.36,-2.01],[356,7.74,2.36,-2.01],[234,-7.66,0.67,-2.44],[454,7.66,0.67,-2.44],[33,-4.45,2.66,3.17],[263,4.45,2.66,3.17],[133,-1.86,2.59,3.76],[362,1.86,2.59,3.76],[93,-7.54,-1.05,-2.43],[323,7.54,-1.05,-2.43]];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const step=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t);};
  const FULL={x:0,y:0,w:1,h:1};
  let job,ready=false,failed=false,seen=false,pixels=false,next=0,tracks=[],sequence=0,passes=0,count=0;
  let region=FULL,aimed=0,search=0,revision=0,cost=0,engine='';
  const pending=new Map();
  // How long a face outlives its last sighting. Slow phones get more time.
  let beat=0,lastPass=0;
  const life=()=>clamp(Math.max(cost*2.6,beat*2.4),420,1300);
  let lamp={level:1,side:0,tint:[1,1,1],skin:null},lampAt=0;

  // ---- Small vector helpers. Quaternions are [x,y,z,w]. ------------------
  const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
    a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const unit=q=>{const n=Math.hypot(...q)||1;return q.map(v=>v/n);};
  const flip=q=>[-q[0],-q[1],-q[2],q[3]];
  const turn=(q,[x,y,z])=>{
    const [a,b,c,w]=q,tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);
    return [x+w*tx+b*tz-c*ty,y+w*ty+c*tx-a*tz,z+w*tz+a*ty-b*tx];
  };
  function fromMatrix(m){
    const [a,b,c]=[0,4,8].map(k=>Math.hypot(m[k],m[k+1],m[k+2])||1);
    const r=[m[0]/a,m[1]/a,m[2]/a,m[4]/b,m[5]/b,m[6]/b,m[8]/c,m[9]/c,m[10]/c],t=r[0]+r[4]+r[8];
    if(t>0){const s=2*Math.sqrt(t+1);return [(r[5]-r[7])/s,(r[6]-r[2])/s,(r[1]-r[3])/s,s/4];}
    if(r[0]>r[4]&&r[0]>r[8]){const s=2*Math.sqrt(1+r[0]-r[4]-r[8]);return [s/4,(r[3]+r[1])/s,(r[6]+r[2])/s,(r[5]-r[7])/s];}
    if(r[4]>r[8]){const s=2*Math.sqrt(1+r[4]-r[0]-r[8]);return [(r[3]+r[1])/s,s/4,(r[7]+r[5])/s,(r[6]-r[2])/s];}
    const s=2*Math.sqrt(1+r[8]-r[0]-r[4]);return [(r[6]+r[2])/s,(r[7]+r[5])/s,s/4,(r[1]-r[3])/s];
  }
  const between=(a,b)=>{ // Shortest rotation from one direction to another.
    const na=Math.hypot(...a),nb=Math.hypot(...b),d=(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/(na*nb);
    return unit([(a[1]*b[2]-a[2]*b[1])/(na*nb),(a[2]*b[0]-a[0]*b[2])/(na*nb),(a[0]*b[1]-a[1]*b[0])/(na*nb),1+d]);
  };
  const ray=(u,v,aspect)=>[(2*u-1)*HALF/aspect,(1-2*v)*HALF,-1];

  // Solve the head position that best explains the live points for a known
  // rotation. The perspective equations are linear in x, y and z.
  function place(q,pts,aspect){
    let n=0,su=0,sw=0,suu=0,a=0,b=0,c=0;
    for(const [i,x,y,z] of RIGID){
      const p=turn(q,[x,y,z]),[u,w]=ray(pts[3*i],pts[3*i+1],aspect);
      const e=-u*p[2]-p[0],f=-w*p[2]-p[1];
      n++;su+=u;sw+=w;suu+=u*u+w*w;a+=e;b+=f;c+=u*e+w*f;
    }
    const z=(c-su*a/n-sw*b/n)/Math.min(-1e-9,-(suu-(su*su+sw*sw)/n))*-1;
    return [(a-su*z)/n,(b-sw*z)/n,z];
  }
  // Settle all six degrees of freedom on the live points. The model's own
  // rotation is a gentle prior, so an unusual face shape cannot tip the hat.
  function settle(q,t,pts,aspect){
    for(let pass=0;pass<3;pass++){
      const A=Array.from({length:6},()=>new Float64Array(7)),scale=-t[2]/15.3;
      for(const [i,x,y,z] of RIGID){
        const c=turn(q,[x,y,z]),X=c[0]+t[0],Y=c[1]+t[1],Z=c[2]+t[2],[u,w]=ray(pts[3*i],pts[3*i+1],aspect);
        const row=(value,gx,gy,gz)=>{
          const g=[gz*c[1]-gy*c[2],gx*c[2]-gz*c[0],gy*c[0]-gx*c[1],gx,gy,gz].map(v=>v*scale),e=value*scale;
          for(let a=0;a<6;a++){for(let b=0;b<6;b++)A[a][b]+=g[a]*g[b];A[a][6]+=g[a]*e;}
        };
        row(u+X/Z,-1/Z,0,X/Z**2);row(w+Y/Z,0,-1/Z,Y/Z**2);
      }
      A[0][0]+=2.4;A[1][1]+=1.6;A[2][2]+=.05;
      for(let k=3;k<6;k++)A[k][k]+=1e-9;
      for(let a=0;a<6;a++){
        let best=a;for(let b=a+1;b<6;b++)if(Math.abs(A[b][a])>Math.abs(A[best][a]))best=b;
        [A[a],A[best]]=[A[best],A[a]];
        if(Math.abs(A[a][a])<1e-14)return [q,t];
        for(let b=0;b<6;b++)if(b!==a){const k=A[b][a]/A[a][a];for(let c=a;c<7;c++)A[b][c]-=k*A[a][c];}
      }
      const d=A.map((v,a)=>v[6]/v[a]),angle=Math.hypot(d[0],d[1],d[2]);
      if(!d.every(Number.isFinite)||angle>.6)return [q,t];
      const k=angle>1e-9?Math.sin(angle/2)/angle:0;
      q=unit(mul([d[0]*k,d[1]*k,d[2]*k,Math.cos(angle/2)],q));t=[t[0]+d[3],t[1]+d[4],t[2]+d[5]];
    }
    return [q,t];
  }
  // aspect is height / width of the full frame throughout this file.
  function lift(face,area,aspect,cropAspect){
    const pts=face.pts,m=face.m;
    let q=unit(fromMatrix(m));
    const mid=[(pts[33*3]+pts[263*3])/2,(pts[33*3+1]+pts[263*3+1])/2];
    if(area!==FULL){
      for(let i=0;i<pts.length;i+=3){pts[i]=area.x+pts[i]*area.w;pts[i+1]=area.y+pts[i+1]*area.h;pts[i+2]*=area.w;}
      const was=ray(mid[0],mid[1],cropAspect),is=ray(area.x+mid[0]*area.w,area.y+mid[1]*area.h,aspect);
      // Swing back to the crop's axis, then out to the full frame, so the two
      // offsets never add a false roll.
      q=unit(mul(between([0,0,-1],is),mul(flip(between([0,0,-1],was)),q)));
    }
    let t=place(q,pts,aspect);
    if(t[2]<-6)[q,t]=settle(q,t,pts,aspect);
    if(!t.every(Number.isFinite)||t[2]>-6||t[2]<-1500)return null;
    const px=i=>[pts[3*i],pts[3*i+1]*aspect];
    const gap=(i,j)=>{const a=px(i),b=px(j);return Math.hypot(a[0]-b[0],a[1]-b[1]);};
    const scale=1/(2*HALF/aspect*-t[2]); // frame widths per centimetre at the face
    const s=face.score,[l,r]=[px(33),px(263)];
    const wink=Math.max(s.eyeBlinkLeft,s.eyeBlinkRight)>.56&&Math.min(s.eyeBlinkLeft,s.eyeBlinkRight)<.30;
    return {q,t,pts,jaw:Math.max(0,gap(13,14)/scale-.15),brow:s.browInnerUp||0,
      reaction:wink?'wink':s.jawOpen>.42?'snow':(s.mouthSmileLeft+s.mouthSmileRight)/2>.52?'hearts':'',
      roll:Math.atan2(r[1]-l[1],r[0]-l[0]),eyeX:(l[0]+r[0])/2,eyeY:(l[1]+r[1])/2/aspect,width:15.3*scale,scale};
  }

  // ---- Steady -------------------------------------------------------------
  const keep=(hz,dt)=>{const tau=1/(2*Math.PI*hz);return 1/(1+tau/dt);};
  function steady(p,old,time){
    const dt=clamp((time-old.time)/1000,.008,.25);
    // Position, with a cutoff that rises with speed in centimetres a second.
    const jump=p.t.map((v,i)=>(v-old.t[i])/dt);
    const speed=jump.map((v,i)=>old.v[i]+(v-old.v[i])*keep(4,dt));
    const depth=Math.max(.35,-p.t[2]/60),pace=Math.hypot(speed[0],speed[1],speed[2]*.35)/depth;
    const kt=keep(1.5+.32*pace,dt),kz=keep(1+.1*pace,dt);
    p.v=speed;p.t=p.t.map((v,i)=>old.t[i]+(v-old.t[i])*(i===2?kz:kt));
    // Rotation, on the short way round.
    let d=mul(p.q,flip(old.q));if(d[3]<0)d=d.map(v=>-v);
    const angle=2*Math.atan2(Math.hypot(d[0],d[1],d[2]),d[3]),n=Math.hypot(d[0],d[1],d[2])||1;
    const spin=[0,1,2].map(i=>old.w[i]+(d[i]/n*angle/dt-old.w[i])*keep(4,dt));
    const kq=keep(1.4+3.4*Math.hypot(...spin),dt),half=angle*kq/2;
    p.w=spin;p.q=unit(mul([d[0]/n*Math.sin(half),d[1]/n*Math.sin(half),d[2]/n*Math.sin(half),Math.cos(half)],old.q));
    // Face points, relative to the size of the face.
    if(old.pts){
      const a=p.pts,b=old.pts,inv=1/(p.width*dt);
      for(let i=0;i<a.length;i+=3){
        const dx=a[i]-b[i],dy=a[i+1]-b[i+1],k=keep(2.4+7*Math.hypot(dx,dy)*inv,dt);
        a[i]=b[i]+dx*k;a[i+1]=b[i+1]+dy*k;
      }
    }
    for(const key of ['jaw','brow'])p[key]=old[key]+(p[key]-old[key])*keep(7,dt);
  }
  function follow(faces,time,aspect){
    const old=tracks.filter(q=>time-q.time<life());
    tracks=faces.sort((a,b)=>b.width-a.width).map(p=>{
      const distance=q=>Math.hypot(p.eyeX-q.eyeX,(p.eyeY-q.eyeY)*aspect);
      old.sort((a,b)=>distance(a)-distance(b));
      const q=old.length&&distance(old[0])<Math.max(p.width,old[0].width)*.75?old.shift():null;
      p.v=[0,0,0];p.w=[0,0,0];
      if(q)steady(p,q,time);
      p.time=time;p.slot=q?.slot??sequence++;p.flip=q?.flip??p.eyeX>.67;p.since=q?.since??time;
      p.burst=q?.burst;p.when=q?.when??-Infinity;
      const active=p.reaction&&(p.reaction==='wink'||q?.reaction===p.reaction);
      if(!p.reaction)p.armed=true;
      else if(active&&q?.armed!==false&&time-p.when>1100){p.burst=p.reaction;p.when=time;p.armed=false;}
      else p.armed=q?.armed;
      return p;
    });
    // Hold a face through a dropped frame instead of blinking the hat off.
    for(const q of old)if(time-q.time<life()*.6&&!tracks.some(p=>Math.hypot(p.eyeX-q.eyeX,(p.eyeY-q.eyeY)*aspect)<p.width*.7))tracks.push(q);
  }

  // ---- Predict ------------------------------------------------------------
  const centre=(q,t,aspect)=>{const c=turn(q,[0,0,3]);const z=-(c[2]+t[2]);return [.5+(c[0]+t[0])/z/(2*HALF/aspect),.5-(c[1]+t[1])/z/(2*HALF),z];};
  const rolled=q=>{const x=turn(q,[1,0,0]);return Math.atan2(x[1],x[0]);};
  function ahead(p,now,aspect,still){
    const lead=still?0:clamp((now-p.time)/1000,0,.13);
    const depth=Math.max(.35,-p.t[2]/60);
    // Only real motion is carried forward. Standing still never shimmers.
    const go=lead*step(3,13,Math.hypot(p.v[0],p.v[1])/depth)*.92,rate=Math.hypot(...p.w),spin=lead*step(.25,1.1,rate)*.85;
    const t=[p.t[0]+p.v[0]*go,p.t[1]+p.v[1]*go,p.t[2]];
    let q=p.q;
    if(spin>0){const a=clamp(rate*spin,0,.35)/2,s=Math.sin(a)/rate;q=unit(mul([p.w[0]*s,p.w[1]*s,p.w[2]*s,Math.cos(a)],p.q));}
    let pts=p.pts;
    if(go>0||spin>0){
      const a=centre(p.q,p.t,aspect),b=centre(q,t,aspect),turned=rolled(p.q)-rolled(q),c=Math.cos(turned),s=Math.sin(turned),k=a[2]/b[2];
      const out=p.moved?.length===pts.length?p.moved:p.moved=new Float32Array(pts.length);
      for(let i=0;i<pts.length;i+=3){
        const x=(pts[i]-a[0])*k,y=(pts[i+1]-a[1])*aspect*k;
        out[i]=b[0]+x*c-y*s;out[i+1]=b[1]+(x*s+y*c)/aspect;out[i+2]=pts[i+2];
      }
      pts=out;
    }
    return {...p,q,t,pts,light:lamp};
  }

  // ---- Aim ----------------------------------------------------------------
  // `guests` come from the body tracker, which sees people from further away.
  function aim(guests,now,aspect){
    const heads=tracks.filter(p=>now-p.time<life()).map(p=>({x:p.eyeX,y:p.eyeY+.12*p.width/aspect,w:p.width}));
    let missing=0;
    for(const p of guests){
      if(now-p.time>900)continue;
      const w=p.eyes?clamp(p.eyes.span*2.43,p.width*.3,p.width*.75):p.width*.5;
      if(heads.some(q=>Math.hypot(q.x-p.nose.x,(q.y-p.nose.y)*aspect)<Math.max(q.w,w)*.9))continue;
      heads.push({x:p.nose.x,y:p.nose.y,w});missing++;
    }
    if(!heads.length){
      // Nobody yet: sweep a full view, then two closer squares.
      const h=1/aspect;
      search=(search+1)%(aspect>1.2?6:2);
      region=search<2||aspect<=1.2?FULL:search<4?{x:0,y:.08,w:1,h}:{x:0,y:Math.min(1-h,.36),w:1,h};
      return;
    }
    if(now-aimed<(missing?260:700))return;
    aimed=now;
    const small=Math.min(...heads.map(p=>p.w)),big=Math.max(...heads.map(p=>p.w));
    if(!missing&&region===FULL)return;
    if(small/aspect>.19){region=FULL;return;}
    const pad=big*1.15;
    let x0=Math.min(...heads.map(p=>p.x))-pad,x1=Math.max(...heads.map(p=>p.x))+pad;
    let y0=Math.min(...heads.map(p=>p.y))*aspect-pad,y1=Math.max(...heads.map(p=>p.y))*aspect+pad;
    const least=small*3.4,grow=(a,b,min)=>{const m=(a+b)/2,h=Math.max(b-a,min)/2;return [m-h,m+h];};
    [x0,x1]=grow(x0,x1,least);[y0,y1]=grow(y0,y1,least);
    x0=clamp(x0,0,1);x1=clamp(x1,0,1);y0=clamp(y0,0,aspect);y1=clamp(y1,0,aspect);
    const want={x:x0,y:y0/aspect,w:x1-x0,h:(y1-y0)/aspect};
    if(want.w>.92&&want.h>.8){region=FULL;return;}
    // Moving the crop costs the detector a frame, so hold a view that works.
    const inside=heads.every(p=>p.x-p.w*.62>region.x-1e-3&&p.x+p.w*.62<region.x+region.w+1e-3&&
      p.y*aspect-p.w*.7>region.y*aspect-1e-3&&p.y*aspect+p.w*.7<(region.y+region.h)*aspect+1e-3);
    const ratio=Math.max(want.w,want.h*aspect)/Math.max(region.w,region.h*aspect);
    if(region!==FULL&&inside&&ratio>.62&&ratio<1.5&&!missing)return;
    region=want;
  }

  // ---- Light ----------------------------------------------------------------
  const probe=document.createElement('canvas');probe.width=probe.height=12;
  const look=probe.getContext('2d',{willReadFrequently:true});
  function meter(canvas,now){
    if(now<lampAt||!tracks.length)return;
    lampAt=now+420;
    const p=tracks[0],{width:w,height:h}=canvas,r=p.width*w*.62;
    look.drawImage(canvas,p.eyeX*w-r,p.eyeY*h-r*.55,2*r,2*r,0,0,12,12);
    const d=look.getImageData(0,0,12,12).data;
    const mean=(x0,x1,y0,y1)=>{const s=[0,0,0];let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=4*(y*12+x);s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2];n++;}return s.map(v=>v/n/255);};
    const luma=c=>.3*c[0]+.59*c[1]+.11*c[2],left=mean(2,5,4,9),right=mean(7,10,4,9),all=mean(2,10,2,10);
    const level=clamp(.36+1.2*luma(all),.42,1.1),side=clamp((luma(right)-luma(left))*2.6,-1,1);
    const top=Math.max(...all)||1,tint=all.map((v,i)=>1+((v/top)/[1,.8,.7][i]-1)*.22).map(v=>clamp(v,.8,1.16));
    const cheek=luma(left)>luma(right)?left:right,mix=(a,b)=>a+(b-a)*(lamp.skin?.3:1);
    lamp={level:mix(lamp.level,level),side:mix(lamp.side,side),tint:lamp.tint.map((v,i)=>mix(v,tint[i])),skin:cheek.map((v,i)=>mix(lamp.skin?.[i]??v,v))};
  }

  // ---- Worker ---------------------------------------------------------------
  let sheet,pen;
  function snap(canvas,area){
    const w=canvas.width*area.w,h=canvas.height*area.h,k=Math.min(1,(pixels?512:640)/Math.max(w,h));
    const a=Math.max(16,Math.round(w*k)),b=Math.max(16,Math.round(h*k));
    if(!sheet){
      if(!pixels&&typeof OffscreenCanvas!=='undefined'){sheet=new OffscreenCanvas(a,b);pen=sheet.getContext('2d',{alpha:false});}
      else {pixels=true;sheet=document.createElement('canvas');pen=sheet.getContext('2d',{willReadFrequently:true});}
    }
    if(sheet.width!==a||sheet.height!==b){sheet.width=a;sheet.height=b;}
    pen.drawImage(canvas,canvas.width*area.x,canvas.height*area.y,w,h,0,0,a,b);
    return pixels?pen.getImageData(0,0,a,b):sheet.transferToImageBitmap();
  }
  // Some browsers have WebGL on the page but not in a worker. Give the
  // tracker its own hidden same-origin document there.
  function local(){
    const frame=document.createElement('iframe');
    frame.hidden=true;frame.setAttribute('aria-hidden','true');
    const own={local:true,postMessage(data){frame.contentWindow.tracker.onmessage({data});},terminate(){frame.remove();}};
    frame.src='santa/tracker.html?faces&v=36';
    frame.onload=()=>{
      const target=frame.contentWindow?.tracker;
      if(!target){own.onerror();return;}
      frame.contentWindow.receive=data=>own.onmessage({data});
      if(target.onmessage)own.onmessage({data:{ready:true}});else if(target.failed)own.onerror();
    };
    frame.onerror=()=>own.onerror();document.body.append(frame);return own;
  }
  function start(onPage=false){
    let own;
    try{own=job=onPage?local():new Worker('santa/faces.js?v=36');}catch{if(onPage)failed=true;else start(true);return;}
    const fail=()=>{
      if(own!==job)return;
      own.terminate();job=null;ready=false;pending.clear();
      // Retry with plain pixels before leaving the worker, then the page.
      if(!pixels){pixels=true;sheet=null;start(onPage);}
      else if(!onPage)start(true);else failed=true;
    };
    own.onerror=fail;
    own.onmessage=({data})=>{
      if(own!==job)return;
      if(data.failed){fail();return;}
      ready=true;
      const sent=pending.get(data.id);pending.delete(data.id);
      if(!data.faces||!sent||sent.revision!==revision)return;
      const at=performance.now();if(lastPass)beat+=(Math.min(900,at-lastPass)-beat)*.25;lastPass=at;
      seen=true;cost+=(data.ms-cost)*.2;engine=data.delegate;count++;
      const faces=data.faces.map(f=>lift(f,sent.area,sent.aspect,data.aspect)).filter(p=>p&&p.width>.03&&Math.abs(p.roll)<1.45);
      follow(faces,sent.time,sent.aspect);
    };
  }
  return {
    scan(canvas,now,guests,calm){
      if(failed)return;
      if(!job)start();
      meter(canvas,now);
      if(!ready||now<next)return;
      const aspect=canvas.height/canvas.width;
      aim(guests,now,aspect);
      ready=false;
      next=now+(job.local?130:calm?90:Math.max(30,cost*1.3));
      const id=++passes,frame=snap(canvas,region);
      pending.set(id,{area:region,aspect,time:now,revision});
      job.postMessage({frame,time:now,id},frame.data?[frame.data.buffer]:[frame]);
    },
    // `hold` keeps the last good pose a little longer while a photo is taken.
    heads(now,aspect,still,hold){return tracks.filter(p=>now-p.time<(hold?Math.max(1500,life()):life())).map(p=>ahead(p,now,aspect,still));},
    // Small faces the dense model cannot reach still get a full 3D hat from
    // the eye line reported by the body tracker.
    fromEyes(e,slot,aspect){
      const z=6.3/(e.span*2*HALF/aspect),q=[0,0,Math.sin(-e.roll/2),Math.cos(e.roll/2)],d=ray(e.x,e.y,aspect),c=turn(q,[0,2.3,3.9]);
      return {q,t:[d[0]*z-c[0],d[1]*z-c[1],-z-c[2]],pts:null,jaw:0,brow:0,slot,eyeX:e.x,eyeY:e.y,width:e.span*2.43,roll:e.roll,flip:e.x>.67,when:-Infinity,light:lamp};
    },
    reframe(){revision++;tracks=[];region=FULL;aimed=0;},
    stop(){job?.terminate();job=null;ready=seen=failed=false;pending.clear();tracks=[];region=FULL;next=0;lamp={level:1,side:0,tint:[1,1,1],skin:null};},
    get tracks(){const now=performance.now();return tracks.filter(p=>now-p.time<life());},get failed(){return failed;},get seen(){return seen;},
    get stats(){return {engine,ms:Math.round(cost),passes:count,region:{...region}};}
  };
}
