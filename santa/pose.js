// Camera frames stay local. Only the static models and WASM are fetched.
'use strict';
(()=>{
const inWorker=typeof importScripts==='function';
if(inWorker){self.exports={};importScripts('local.js?v=44','vision.js?v=44');}
const channel=inWorker?self:self.tracker;
if(!channel)return;
// See faces.js: without this, Chrome on iPhone cannot run the worker.
const canvasOption=()=>({canvas:inWorker?new OffscreenCanvas(1,1):document.createElement('canvas')});
const {PoseLandmarker,FaceDetector,ImageSegmenter,FilesetResolver}=self.exports;
delete self.exports;
const wasm='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const models='https://storage.googleapis.com/mediapipe-models/';
const maxGuests=6;
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a)),smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
const home=inWorker?self.location.href:document.currentScript.src;

// A second face can be visible even when overlapping shoulders produce one
// pose. Check overlapping windows along the eye line so small faces survive
// the face detector's input downsampling. These are positions, not identities.
function eyeLine(a,b,w,h) {
  if(!a || !b) return;
  if(a.x>b.x) [a,b]=[b,a];
  const dx=(b.x-a.x)*w, dy=(b.y-a.y)*h;
  if(dx<2) return;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(dx,dy)/w,roll:Math.atan2(dy,dx)};
}
function findFaces(detector,frame,people) {
  if(!detector) return [];
  const {width:w,height:h}=frame, faces=[];
  const row=people.length ? people.reduce((sum,p)=>sum+p.nose.y,0)/people.length : .42;
  function scan(image,left,top) {
    const map=p=>({x:(left+p.x*image.width)/w,y:(top+p.y*image.height)/h});
    for(const d of detector.detect(image).detections){
      const {originX:x,originY:y,width:size}=d.boundingBox;
      if(size<12 || x<1 || x+size>=image.width-1) continue;
      const eyes=eyeLine(map(d.keypoints[0]),map(d.keypoints[1]),w,h);
      faces.push({x:(left+x+size/2)/w,y:(top+y+size/2)/h,width:size/w,eyes,score:d.categories[0].score});
    }
  }
  // Selfies may contain only a face. A full-frame pass also covers large
  // faces that straddle two of the smaller windows.
  if(!people.length || people.some(p=>p.width>.32))scan(frame,0,0);
  if(!faces.length || people.length>1 || h>w*1.35) {
    const side=Math.min(w,h,Math.max(144,Math.round(w*.53)));
    // Stagger a second scan to pick up seated and standing rows in portrait.
    const bands=[row];
    if(h>w*1.35 && people.length<maxGuests)bands.push(row+(row>.47?-.19:.19));
    for (const band of bands) {
      const top=Math.min(h-side,Math.max(0,Math.round(band*h-side/2)));
      const steps=Math.ceil((w-side)/(side*.67));
      const tile=new ImageData(side,side);
      for(let j=0;j<=steps;j++){
        const left=Math.round((w-side)*j/Math.max(1,steps));
        for(let i=0;i<side;i++){
          const start=4*((top+i)*w+left);
          tile.data.set(frame.data.subarray(start,start+4*side),i*side*4);
        }
        scan(tile,left,top);
      }
    }
  }
  return faces.sort((a,b)=>b.score-a.score);
}
// A seated guest has a more horizontal thigh and a bent knee. Ignore
// landmarks outside the picture instead of treating cropped legs as bent.
function seated(body,world) {
  const votes=[];
  for(const i of [23,24]){
    const hip=body[i],knee=body[i+2],foot=body[i+4];
    if(Math.min(hip.visibility,knee.visibility)<.48 || knee.y>1.02) continue;
    const thighRise=(knee.y-hip.y)/Math.max(.035,hip.y-body[i-12].y);
    let bend=false;
    if(world && foot.visibility>.4){
      const a=world[i], b=world[i+2], c=world[i+4];
      const u=[a.x-b.x,a.y-b.y,a.z-b.z], v=[c.x-b.x,c.y-b.y,c.z-b.z];
      const cos=u.reduce((s,n,j)=>s+n*v[j],0)/(Math.hypot(...u)*Math.hypot(...v)||1);
      bend=cos>-.65;
    }
    votes.push(thighRise<.32 || (thighRise<.7 && bend));
  }
  return votes.length ? votes.every(Boolean) : null;
}
async function init() {
  const files=await FilesetResolver.forVisionTasks(wasm);
  let faces,outline;
  const detector=await PoseLandmarker.createFromOptions(files,{...canvasOption(),
    baseOptions:{modelAssetPath:models+'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses:maxGuests,outputSegmentationMasks:true,minPoseDetectionConfidence:.34
  });
  // One at a time: two tasks starting together share a loader and one fails.
  // The outline model traces hair, ears and clothes far more tightly than the
  // body model and takes a fraction of the time. Both extras are optional.
  const extras=ImageSegmenter.createFromOptions(files,{...canvasOption(),
      baseOptions:{modelAssetPath:new URL('selfie.tflite?v=44',home).href,delegate:'CPU'},
      outputConfidenceMasks:true,outputCategoryMask:false
    }).then(model=>{outline=model;}).catch(()=>{})
    .then(()=>FaceDetector.createFromOptions(files,{...canvasOption(),
      baseOptions:{modelAssetPath:models+'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',delegate:'CPU'},
      minDetectionConfidence:.55
    })).then(model=>{faces=model;}).catch(()=>{ /* Optional model is offline. */ });
  // Do not stall a camera session on the optional models.
  await Promise.race([extras,new Promise(resolve=>setTimeout(resolve,500))]);
  // Coverage of everyone in the frame, 0 to 1 per pixel.
  function trace(frame) {
    if(!outline)return null;
    try {
      let map=null;
      outline.segment(frame,result=>{const m=result.confidenceMasks;if(m?.length)map=m[m.length-1].getAsFloat32Array().slice();});
      return map?.length===frame.width*frame.height?map:null;
    } catch { outline=null;return null; }
  }
  // Answer in the pixels of the frame itself: its colours with the coverage
  // stored as alpha. The camera needs both to redraw the edge.
  function pack(frame,cover,head) {
    const d=frame.data;
    for(let i=0;i<cover.length;i++)d[4*i+3]=255*cover[i];
    channel.postMessage({...head,mask:frame},[d.buffer]);
  }
  // Read head and shoulders from the outline alone. Very close selfies, dark
  // rooms and turned heads can defeat the body and face models.
  function silhouette(cover,w,h) {
    const rows=[];let area=0;
    for(let y=0;y<h;y+=2){
      let best=0,from=0,run=0;
      for(let x=0;x<=w;x++){
        if(x<w&&cover[y*w+x]>.5){run++;area++;}
        else {if(run>best){best=run;from=x-run;}run=0;}
      }
      rows.push([best,from+best/2]);
    }
    if(area*2<w*h*.045)return null;
    const top=rows.findIndex((r,i)=>r[0]>w*.05&&rows[i+1]?.[0]>w*.05&&rows[i+3]?.[0]>w*.05);
    if(top<0||top*2>h*.72)return null;
    // The head widens to the ears, then narrows to the neck. Hair can hide the
    // neck, so stop at the height a head of that width would have.
    let wide=0,end=top;
    for(let i=top;i<rows.length;i++){
      const r=rows[i];
      if(r[0]>wide*1.28&&wide&&(i-top)*2>wide*.8)break;
      if(r[0]<wide*.8&&(i-top)*2>wide*.7)break;
      if((i-top)*2>Math.max(wide,w*.05)*1.45)break;
      wide=Math.max(wide,r[0]);end=i;
    }
    const cm=wide/w/17.5;if(wide<w*.07||wide>w*.86)return null;
    let x=0,n=0;for(let i=top;i<=end;i++){x+=rows[i][1]*rows[i][0];n+=rows[i][0];}
    x=x/n/w;const eye=(top*2)/h+12*cm*w/h;
    return {x,y:eye+22*cm*w/h,width:36*cm,nose:{x,y:eye+3.5*cm*w/h,visibility:0},eyes:null,estimated:true,raised:0,seated:null};
  }
  // The outline model also traces faces on posters, screens and drawings. In a
  // wide shot, keep only what belongs to a body the pose model can see.
  const cell=4;let stencil=null,wide=0;
  function onlyPeople(cover,union,w,h,people,now) {
    const cm=Math.max(...people.map(p=>p.width))*w/38,W=Math.ceil(w/cell),H=Math.ceil(h/cell);
    if(cm*38>w*.46||people.some(p=>p.estimated)){stencil=null;return;}
    const grid=(map,level)=>{
      const g=new Uint8Array(W*H);
      for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2)if(map[y*w+x]>level)g[(y>>2)*W+(x>>2)]=1;
      return g;
    };
    const grow=(g,r)=>{
      const a=new Uint8Array(W*H),b=new Uint8Array(W*H);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(g[y*W+x])for(let i=Math.max(0,x-r);i<=Math.min(W-1,x+r);i++)a[y*W+i]=1;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(a[y*W+x])for(let j=Math.max(0,y-r);j<=Math.min(H-1,y+r);j++)b[j*W+x]=1;
      return b;
    };
    const body=grid(union,.4),near=grow(body,Math.max(1,Math.round(4.5*cm/cell))),seen=grid(cover,.3);
    const size=body.reduce((n,v)=>n+v,0)/people.length,done=new Uint8Array(W*H),drop=new Uint8Array(W*H);
    // Anything outside a body that is small next to one is a picture or a
    // prop. A large area is a guest the pose model missed, so it stays.
    for(let i=0;i<seen.length;i++)if(seen[i]&&!near[i]&&!done[i]){
      const part=[i];done[i]=1;
      for(let k=0;k<part.length;k++){
        const c=part[k],x=c%W;
        for(const n of [c-W,c+W,x?c-1:-1,x<W-1?c+1:-1])if(n>=0&&n<seen.length&&seen[n]&&!near[n]&&!done[n]){done[n]=1;part.push(n);}
      }
      if(part.length<size*.16)for(const c of part)drop[c]=1;
    }
    stencil={W,H,drop:grow(drop,1),near:near,time:now};
  }
  function clean(cover,w,h,now) {
    if(!stencil||stencil.W!==Math.ceil(w/cell)||now-stencil.time>1300)return;
    const {W,drop,near}=stencil;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y>>2)*W+(x>>2);if(drop[i]&&!near[i])cover[y*w+x]=0;}
  }
  // Near the camera the outline is sure of the guest and only half sure of a
  // ghost: a dark panel, a reflection, a window beside the head. Keep the sure
  // part that belongs to somebody, a margin for loose hair, and no holes in it.
  let known=null;
  function tidy(cover,w,h) {
    if(!known||performance.now()-known.time>4000)return;
    const W=Math.ceil(w/cell),H=Math.ceil(h/cell),n=W*H,{people,cm}=known;
    const sure=new Uint8Array(n),part=new Int32Array(n),sizes=[0],stack=new Int32Array(n);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const a=cover[Math.min(h-1,y*cell+1)*w+Math.min(w-1,x*cell+1)],b=cover[Math.min(h-1,y*cell+3)*w+Math.min(w-1,x*cell+3)];
      sure[y*W+x]=a+b>1.44?1:0;
    }
    const flood=(from,open,label)=>{
      let top=0,size=0;stack[top++]=from;part[from]=label;
      while(top){
        const c=stack[--top],x=c%W;size++;
        for(const q of [c-W,c+W,x?c-1:-1,x<W-1?c+1:-1])if(q>=0&&q<n&&!part[q]&&open(q)){part[q]=label;stack[top++]=q;}
      }
      return size;
    };
    for(let i=0;i<n;i++)if(sure[i]&&!part[i])sizes.push(flood(i,q=>sure[q]===1,sizes.length));
    const keep=new Uint8Array(sizes.length),largest=Math.max(...sizes);
    if(!largest)return;
    sizes.forEach((v,i)=>{if(i&&v>largest*.3)keep[i]=1;});
    for(const p of people)for(const [dx,dy] of [[0,0],[0,5],[-3,0],[3,0]]){
      const x=Math.floor((p.nose.x+dx*cm)*w/cell),y=Math.floor((p.nose.y*h+dy*cm*w)/cell);
      if(x>=0&&y>=0&&x<W&&y<H)keep[part[y*W+x]]=1;
    }
    keep[0]=0;
    const mine=new Uint8Array(n);for(let i=0;i<n;i++)mine[i]=keep[part[i]];
    // Everything the outside cannot reach is a hole. Fill the small ones.
    part.fill(0);const holes=[0];
    for(let i=0;i<n;i++)if(!mine[i]&&!part[i])holes.push(flood(i,q=>!mine[q],holes.length));
    const limit=Math.max(6,(6*cm*w/cell)**2);
    const edge=new Set();
    for(let x=0;x<W;x++){edge.add(part[x]);edge.add(part[(H-1)*W+x]);}
    for(let y=0;y<H;y++){edge.add(part[y*W]);edge.add(part[y*W+W-1]);}
    // Distance to the guest in cells, in two sweeps.
    const far=new Float32Array(n);
    for(let i=0;i<n;i++){const fill=!mine[i]&&!edge.has(part[i])&&holes[part[i]]<limit;far[i]=mine[i]?0:fill?-1:99;}
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(far[i]>0){if(x)far[i]=Math.min(far[i],Math.max(0,far[i-1])+1);if(y)far[i]=Math.min(far[i],Math.max(0,far[i-W])+1);}}
    for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;if(far[i]>0){if(x<W-1)far[i]=Math.min(far[i],Math.max(0,far[i+1])+1);if(y<H-1)far[i]=Math.min(far[i],Math.max(0,far[i+W])+1);}}
    const reach=Math.max(1.5,1.7*cm*w/cell);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const f=far[(y>>2)*W+(x>>2)],j=y*w+x;
      if(f<0)cover[j]=1;else if(f>reach)cover[j]=f>reach+1?0:cover[j]*.4;
    }
  }
  // Reserve a soft body shape for a guest the networks can only see as a face.
  function reserve(cover,w,h,p) {
    const r=p.width*w,x=p.x*w,y=p.y*h,shapes=[[p.nose.x*w,p.nose.y*h,r*.27,r*.35]];
    if(p.estimated)shapes.push([x,y+r*.19,r*.6,r*.47],[x,y+r*1.06,r*.61,r*1.32]);
    for(const [cx,cy,rx,ry] of shapes)
      for(let j=Math.max(0,Math.floor(cy-ry));j<Math.min(h,cy+ry);j++)for(let i=Math.max(0,Math.floor(cx-rx));i<Math.min(w,cx+rx);i++){
        const v=1-smooth(.72,1,((i-cx)/rx)**2+((j-cy)/ry)**2),k=j*w+i;if(v>cover[k])cover[k]=v;
      }
  }
  const seenBy=(cover,w,h,x,y,r)=>{
    let n=0,sum=0;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      const u=Math.round(x+i*r/2),v=Math.round(y+j*r/2);
      if(u<0||v<0||u>=w||v>=h)continue;n++;sum+=cover[v*w+u];
    }
    return n?sum/n:1;
  };
  channel.onmessage=({data:{frame:data,quick}})=>{
    try {
      const people=[], w=data.width, h=data.height, began=performance.now();
      // The outline model is made for people near the camera. Further away it
      // picks up crowds, posters and dark windows, and the body masks are better.
      const cover=wide && began-wide<1600 ? null : trace(data);
      // Between body checks only the outline is refreshed.
      if(quick && cover){clean(cover,w,h,performance.now());tidy(cover,w,h);pack(data,cover,{quick:true});return;}
      const union=new Float32Array(w*h);
      detector.detectForVideo(data,performance.now(),result=>{
        result.landmarks.forEach((body,i)=>{
          const mask=result.segmentationMasks?.[i];
          if(!mask || Math.min(body[11].visibility,body[12].visibility)<.25) return;
          const [left,right]=[body[11],body[12]];
          const width=Math.hypot(left.x-right.x,(left.y-right.y)*h/w);
          if(width<.035 || body[0].y>(left.y+right.y)/2+.035)return;
          const probs=mask.getAsFloat32Array();
          for(let j=0;j<probs.length;j++) if(probs[j]>union[j]) union[j]=probs[j];
          const feet=body.slice(29,33).filter(p=>p.visibility>.56 && p.y<=1.02).sort((a,b)=>b.y-a.y)[0];
          const shoulders=[left,right].sort((a,b)=>a.x-b.x).map(p=>({x:p.x,y:p.y,confidence:p.visibility}));
          people.push({shoulders,x:(left.x+right.x)/2,y:(left.y+right.y)/2,width,nose:body[0],floor:feet?.y,
            raised:[15,16].filter(j=>{
              const wrist=body[j], elbow=body[j-2], shoulder=body[j-4];
              return wrist.visibility>.62 && wrist.y>0 && wrist.x>0 && wrist.x<1 &&
                wrist.y<Math.min(body[0].y,shoulder.y-.08*width*w/h) &&
                (elbow.visibility<.45 || wrist.y<elbow.y);
            }).length,
            eyes:eyeLine(body[2],body[5],w,h),seated:seated(body,result.worldLandmarks?.[i])});
        });
      });
      let extra=[];
      try { extra=findFaces(faces,data,people); } catch { faces=null; }
      if(!people.length && !extra.length){
        wide=0;const shape=cover&&silhouette(cover,w,h);
        if(shape){pack(data,cover,{people:[shape],rely:true});return;}
        channel.postMessage({empty:true});return;
      }
      const faceOnly=!people.length;
      // Match face candidates back to shoulders before filling gaps. Reject
      // tiny figures in the display and duplicate hits at window seams.
      const typical=people.map(p=>p.width).sort((a,b)=>a-b)[Math.floor(people.length/2)];
      const paired=new Set();
      for(const face of extra){
        if(faceOnly) {
          if(face.score<.64 || people.length>=maxGuests || people.some(p=>Math.hypot(p.x-face.x,(p.nose.y-face.y)*h/w)<face.width*.79))continue;
          people.push({x:face.x,y:face.y+face.width*w/h,width:face.width*1.94,nose:face,eyes:face.eyes,estimated:true});
          continue;
        }
        if(face.width<typical*.26 || face.width>typical*.82)continue;
        if(!people.some(p=>Math.abs(p.nose.y-face.y)*h<typical*w*1.35))continue;
        // Overlapping torsos can pull a pose toward the space between two
        // guests. Pair each face once, then use it to refine that pose.
        const distance=p=>Math.hypot(face.x-p.nose.x,(face.y-p.nose.y)*h/w);
        const near=people.filter(p=>!p.estimated && !paired.has(p)).sort((a,b)=>distance(a)-distance(b))[0];
        if(near && distance(near)<Math.max(face.width*.82,near.width*.49)){
          paired.add(near);
          near.eyes=face.eyes||near.eyes;
          near.nose={x:face.x,y:face.y,visibility:1};
          near.x=near.x*.4+face.x*.6;
          continue;
        }
        if(people.length>=maxGuests || people.some(p=>distance(p)<Math.max(face.width*.87,p.width*.46)))continue;
        const width=Math.min(typical*1.18,face.width*1.94);
        people.push({x:face.x,y:face.y+face.width*w/h*1.06,width,nose:face,eyes:face.eyes,estimated:true});
      }
      if(!people.length){channel.postMessage({empty:true});return;}
      if(people.every(p=>!p.estimated) && Math.max(...people.map(p=>p.width))<(wide?.33:.30)){
        if(!wide||began-wide>=1600)wide=began;
        for(let i=0;i<union.length;i++)union[i]=smooth(.24,.74,union[i]);
        pack(data,union,{people,rely:false});return;
      }
      wide=0;
      // Small people in a big group can be lost by the outline model, so the
      // body masks fill in wherever the two disagree about a whole person.
      let rely=!!cover;
      if(cover)for(const p of people){
        if(!p.estimated&&seenBy(cover,w,h,p.x*w,(p.y+.25*p.width*w/h)*h,p.width*w*.5)<.72)rely=false;
        if(seenBy(cover,w,h,p.nose.x*w,p.nose.y*h,p.width*w*.12)<.62)rely=false;
      }
      const map=cover||union;
      if(!rely){
        for(let i=0;i<map.length;i++){const p=smooth(cover?.42:.2,cover?.86:.78,union[i]);map[i]=cover?Math.max(cover[i],p):p;}
        for(const p of people)if(p.estimated||p.nose.visibility>.45)
          if(seenBy(map,w,h,p.nose.x*w,p.nose.y*h,p.width*w*.12)<.8||(p.estimated&&seenBy(map,w,h,p.x*w,p.y*h,p.width*w*.3)<.6))reserve(map,w,h,p);
      }
      if(cover){onlyPeople(cover,union,w,h,people,performance.now());clean(map,w,h,performance.now());}
      const measured=people.filter(p=>!p.estimated||p.eyes),near=Math.max(...people.map(p=>p.width))>.4;
      known=near&&rely&&measured.length===people.length?{people,time:performance.now(),cm:Math.max(...people.map(p=>p.eyes?p.eyes.span/6.3:p.width/38))}:null;
      tidy(map,w,h);
      pack(data,map,{people,rely});
    } catch(error) { channel.postMessage({failed:true,why:String(error?.message||error).slice(0,160)}); }
  };
  channel.postMessage({ready:true});
}
if(inWorker && (typeof OffscreenCanvas==='undefined'|| !new OffscreenCanvas(2,2).getContext('webgl2'))){
  channel.postMessage({failed:true});
}else init().catch(error=>channel.postMessage({failed:true,why:String(error?.message||error).slice(0,160)}));

})();
