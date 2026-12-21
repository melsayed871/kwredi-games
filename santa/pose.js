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
        if (!body || Math.min(body[11].visibility,body[12].visibility)<.27 || !mask) {
          self.postMessage({empty:true});return;
        }
        const probs=mask.getAsFloat32Array();
        const alpha=new Uint8ClampedArray(probs.length*4);
        // A slightly expanded, feathered edge protects hair and clothing
        // from bright points between detections, including backlit guests.
        const w=mask.width;
        for(let i=0;i<probs.length;i++){
          let p=probs[i];
          if(p<.6 && i>2*w && i<probs.length-2*w && i%w>1 && i%w<w-2){
            p=Math.max(p,probs[i-2],probs[i+2],probs[i-2*w],probs[i+2*w],
              probs[i-w-1],probs[i-w+1],probs[i+w-1],probs[i+w+1]);
          }
          alpha[4*i+3]=(p-.13)*710;
        }
        const feet=body[29].y>body[30].y?body[29]:body[30];
        self.postMessage({left:body[11],right:body[12],nose:body[0],feet,mask:new ImageData(alpha,mask.width,mask.height)},[alpha.buffer]);
      });
    } catch { self.postMessage({failed:true}); }
  };
  self.postMessage({ready:true});
}
init().catch(()=>self.postMessage({failed:true}));
