// On-device face tracking. Frames arrive as bitmaps and leave memory after each
// pass. Only geometry goes back to the page: a 3D head pose, 478 face points
// and a few expression scores. Nothing identifies a person.
'use strict';
(()=>{
const inWorker=typeof importScripts==='function';
if(inWorker){self.exports={};importScripts('local.js?v=39','vision.js?v=39');}
const channel=inWorker?self:self.tracker;
if(!channel)return;
const {FaceLandmarker,FilesetResolver}=self.exports;
delete self.exports;
const WASM='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL='https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
// Always hand the library its canvas. It only trusts OffscreenCanvas on WebKit
// when the user agent carries Safari's version number, so in Chrome, Edge and
// in-app browsers on iPhone it reached for a document and crashed the worker.
const canvas=()=>({canvas:inWorker?new OffscreenCanvas(1,1):document.createElement('canvas')});
// WebKit has had GPU process crashes and scrambled results with this delegate,
// so Apple mobile devices use the SIMD CPU path. It is fast on their chips.
const agent=self.navigator;
const apple=/iP(hone|ad|od)/.test(agent.userAgent)||(/Mac/.test(agent.userAgent)&&agent.maxTouchPoints>1);

let files,model,delegate,busy=false;
const create=async use=>FaceLandmarker.createFromOptions(files,{...canvas(),
  baseOptions:{modelAssetPath:MODEL,delegate:use},runningMode:'VIDEO',numFaces:6,
  minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.5,
  outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true});

const keep=['eyeBlinkLeft','eyeBlinkRight','mouthSmileLeft','mouthSmileRight','jawOpen','browInnerUp','mouthPucker','cheekPuff'];
function pack(result){
  const faces=[],moved=[];
  result.faceLandmarks.forEach((points,i)=>{
    const matrix=result.facialTransformationMatrixes[i]?.data;
    if(!matrix||matrix.length!==16)return;
    const pts=new Float32Array(points.length*3);
    for(let j=0;j<points.length;j++){pts[3*j]=points[j].x;pts[3*j+1]=points[j].y;pts[3*j+2]=points[j].z;}
    const m=Float32Array.from(matrix),score={};
    for(const v of result.faceBlendshapes[i]?.categories||[])if(keep.includes(v.categoryName))score[v.categoryName]=v.score;
    if(!m.every(Number.isFinite)||!pts.every(Number.isFinite))return;
    faces.push({m,pts,score});moved.push(m.buffer,pts.buffer);
  });
  return [faces,moved];
}
// GPU results are only trusted after they agree with a head-shaped face.
function plausible(faces){
  return faces.every(({pts})=>{
    const eye=Math.hypot(pts[33*3]-pts[263*3],pts[33*3+1]-pts[263*3+1]);
    const tall=Math.hypot(pts[30]-pts[152*3],pts[31]-pts[152*3+1]);
    return eye>.002&&tall>.004&&tall/eye<9&&pts[30]>-1&&pts[30]<2;
  });
}
let timed=0,spent=0;
async function toCPU(){
  busy=true;
  try{const next=await create('CPU');model.close();model=next;delegate='CPU';}
  finally{busy=false;}
}
async function start(){
  files=await FilesetResolver.forVisionTasks(WASM);
  try{
    if(apple)throw 0;
    delegate='GPU';model=await create('GPU');
  }catch{delegate='CPU';model=await create('CPU');}
  channel.onmessage=async({data})=>{
    const {frame,time,id}=data,aspect=frame.height/frame.width;
    if(busy){frame.close?.();channel.postMessage({skip:true,id});return;}
    try{
      const begin=performance.now(),result=model.detectForVideo(frame,Math.max(begin,time||0));
      const ms=performance.now()-begin;
      frame.close?.();
      const [faces,moved]=pack(result);
      if(delegate==='GPU'){
        // The first passes compile shaders, so judge the speed after those.
        // A phone without a usable GPU shows itself within three frames.
        if(++timed>6)spent+=ms;
        if(!plausible(faces)||(timed>2&&timed<7&&ms>140)||(timed===18&&spent/12>42)){
          channel.postMessage({skip:true,id});await toCPU();return;
        }
      }
      channel.postMessage({faces,id,time,ms,delegate,aspect},moved);
    }catch(error){
      frame.close?.();
      if(delegate==='GPU'){
        try{await toCPU();channel.postMessage({skip:true,id});return;}catch{}
      }
      channel.postMessage({failed:true});
    }
  };
  channel.postMessage({ready:true,delegate});
}
if(inWorker&&(typeof OffscreenCanvas==='undefined'||!new OffscreenCanvas(2,2).getContext('webgl2')))channel.postMessage({failed:true});
else start().catch(error=>channel.postMessage({failed:true,why:String(error?.message||error).slice(0,160)}));
})();
