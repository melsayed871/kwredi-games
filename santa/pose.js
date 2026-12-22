// Camera frames stay local. Only the static models and WASM are fetched.
'use strict';
(()=>{
const inWorker=typeof importScripts==='function';
if(inWorker){self.exports={};importScripts('local.js?v=37','vision.js?v=37');}
const channel=inWorker?self:self.tracker;
if(!channel)return;
// See faces.js: without this, Chrome on iPhone cannot run the worker.
const canvasOption=()=>({canvas:inWorker?new OffscreenCanvas(1,1):document.createElement('canvas')});
const {PoseLandmarker,FaceDetector,FilesetResolver}=self.exports;
delete self.exports;
const wasm='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const models='https://storage.googleapis.com/mediapipe-models/';
const maxGuests=6;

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
  let faces;
  const detector=await PoseLandmarker.createFromOptions(files,{...canvasOption(),
    baseOptions:{modelAssetPath:models+'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses:maxGuests,outputSegmentationMasks:true,minPoseDetectionConfidence:.34
  });
  // One at a time: two tasks starting together share a loader and one fails.
  const extraModel=FaceDetector.createFromOptions(files,{...canvasOption(),
      baseOptions:{modelAssetPath:models+'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',delegate:'CPU'},
      minDetectionConfidence:.55
    }).then(model=>{faces=model;}).catch(()=>{ /* Optional model is offline. */ });
  // Do not stall a camera session on the optional face model.
  await Promise.race([extraModel,new Promise(resolve=>setTimeout(resolve,350))]);
  channel.onmessage=({data})=>{
    try {
      const people=[], w=data.width, h=data.height;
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
      if(!people.length && !extra.length){channel.postMessage({empty:true});return;}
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
      const alpha=new Uint8ClampedArray(union.length*4);
      for(let i=0;i<union.length;i++){
        let p=union[i];
        // Feather uncertain boundaries without copying a hard two-pixel halo.
        if(i>=w && i<union.length-w && i%w && i%w<w-1){
          const near=(union[i-1]+union[i+1]+union[i-w]+union[i+w])*.25;
          p=.68*p+.32*near;
        }
        const coverage=Math.max(0,Math.min(1,(p-.12)/.54));
        alpha[4*i+3]=255*coverage*coverage*(3-2*coverage);
      }
      channel.postMessage({people,mask:new ImageData(alpha,w,h)},[alpha.buffer]);
    } catch { channel.postMessage({failed:true}); }
  };
  channel.postMessage({ready:true});
}
if(inWorker && (typeof OffscreenCanvas==='undefined'|| !new OffscreenCanvas(2,2).getContext('webgl2'))){
  channel.postMessage({failed:true});
}else init().catch(error=>channel.postMessage({failed:true,why:String(error?.message||error).slice(0,160)}));

})();
