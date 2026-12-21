// All detection runs in this worker. Only static library/model downloads go
// over the network. No camera pixels or estimation results leave the device.
'use strict';
self.exports={};
importScripts('vision.js');
const {PoseLandmarker,FilesetResolver}=self.exports;
delete self.exports;
const wasm='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const model='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
async function init() {
  const files=await FilesetResolver.forVisionTasks(wasm);
  const detector=await PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:model,delegate:'CPU'}, runningMode:'VIDEO',
    numPoses:1,outputSegmentationMasks:true,minPoseDetectionConfidence:.45
  });
  self.onmessage=({data})=>{
    try {
      detector.detectForVideo(data,performance.now(),result=>{
        const body=result.landmarks[0], mask=result.segmentationMasks?.[0];
        if (!body || Math.min(body[11].visibility,body[12].visibility)<.45 || !mask) {
          self.postMessage({empty:true});return;
        }
        const probs=mask.getAsFloat32Array();
        const alpha=new Uint8ClampedArray(probs.length*4);
        for(let i=0;i<probs.length;i++) alpha[4*i+3]=(probs[i]-.26)*535;
        self.postMessage({left:body[11],right:body[12],mask:new ImageData(alpha,mask.width,mask.height)},[alpha.buffer]);
      });
    } catch { self.postMessage({failed:true}); }
  };
  self.postMessage({ready:true});
}
init().catch(()=>self.postMessage({failed:true}));
