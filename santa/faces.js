// Local-only, optional face tracking. Return compact geometry, never pixels.
'use strict';
self.exports={};
importScripts('vision.js');
const {FaceLandmarker,FilesetResolver}=self.exports;
delete self.exports;
function measure(points,blend,w,h) {
  const pt=i=>({x:points[i].x*w,y:points[i].y*h,z:points[i].z*w});
  const a=pt(33),b=pt(263),top=pt(10),chin=pt(152),l=pt(234),r=pt(454);
  const roll=Math.atan2(b.y-a.y,b.x-a.x);
  const length=Math.hypot(top.x-chin.x,top.y-chin.y);
  const across=Math.hypot(r.x-l.x,r.y-l.y);
  // Include some depth when the head turns, bounded by projected head height.
  const width=Math.max(across,Math.min(length*.87,Math.hypot(across,.82*(r.z-l.z))));
  const mid={x:(l.x+r.x)/2,y:(l.y+r.y)/2};
  const x=mid.x*.42+top.x*.58;
  const y=top.y+Math.tan(roll)*(x-top.x)+.095*length;
  const score=Object.fromEntries((blend?.categories||[]).map(v=>[v.categoryName,v.score]));
  const {eyeBlinkLeft:left,eyeBlinkRight:right,mouthSmileLeft:sl,mouthSmileRight:sr,jawOpen}=score;
  const reaction=Math.max(left,right)>.56 && Math.min(left,right)<.30?'wink':
    jawOpen>.42?'snow':(sl+sr)/2>.52?'hearts':'';
  const yaw=Math.max(-.85,Math.min(.85,Math.atan2(r.z-l.z,across)));
  const pitch=Math.max(-.19,Math.min(.19,(chin.z-top.z)/Math.max(1,length)*.52));
  return {yaw,pitch,x:x/w,y:y/h,width:width/w,roll,reaction,eyeX:(a.x+b.x)/(2*w),eyeY:(a.y+b.y)/(2*h)};
}
async function start(){
  const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm');
  const model=await FaceLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate:'CPU'},
    runningMode:'VIDEO',numFaces:6,outputFaceBlendshapes:true
  });
  self.onmessage=({data})=>{
    try{
      const result=model.detectForVideo(data,performance.now());
      const faces=result.faceLandmarks.map((points,i)=>measure(points,result.faceBlendshapes[i],data.width,data.height))
        .filter(p=>Number.isFinite(p.y)&&p.width>.035&&Math.abs(p.roll)<1.32);
      self.postMessage({faces});
    }catch{ self.postMessage({failed:true}); }
  };
  self.postMessage({ready:true});
}
start().catch(()=>self.postMessage({failed:true}));
