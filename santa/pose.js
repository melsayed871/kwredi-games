// Camera frames stay in this worker. Only the static models and WASM are fetched.
'use strict';
self.exports={};
importScripts('vision.js');
const {PoseLandmarker,FaceDetector,FilesetResolver}=self.exports;
delete self.exports;
const wasm='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const models='https://storage.googleapis.com/mediapipe-models/';
const maxGuests=6;

// A second face can be visible even when overlapping shoulders produce one
// pose. Check overlapping windows along the eye line so small faces survive
// the face detector's input downsampling. These are positions, not identities.
function findFaces(detector,frame,people) {
  if(!detector || !people.length || people.length>=maxGuests) return [];
  const {width:w,height:h}=frame, faces=[];
  const row=people.reduce((sum,p)=>sum+p.nose.y,0)/people.length;
  const side=Math.min(w,h,Math.max(144,Math.round(w*.53)));
  const top=Math.min(h-side,Math.max(0,Math.round(row*h-side/2)));
  const steps=Math.ceil((w-side)/(side*.67));
  const tile=new ImageData(side,side);
  for(let j=0;j<=steps;j++){
    const left=Math.round((w-side)*j/Math.max(1,steps));
    for(let i=0;i<side;i++){
      const start=4*((top+i)*w+left);
      tile.data.set(frame.data.subarray(start,start+4*side),i*side*4);
    }
    for(const d of detector.detect(tile).detections){
      const {originX:x,originY:y,width:size}=d.boundingBox;
      if(size<12 || x<1 || x+size>=side-1) continue;
      faces.push({x:(left+x+size/2)/w,y:(top+y+size/2)/h,width:size/w,score:d.categories[0].score});
    }
  }
  return faces.sort((a,b)=>b.score-a.score);
}
async function init() {
  const files=await FilesetResolver.forVisionTasks(wasm);
  let faces;
  const extraModel=FaceDetector.createFromOptions(files,{
      baseOptions:{modelAssetPath:models+'face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',delegate:'CPU'},
      minDetectionConfidence:.55
    }).then(model=>{faces=model;}).catch(()=>{ /* Optional model is offline. */ });
  const detector=await PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:models+'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses:maxGuests,outputSegmentationMasks:true,minPoseDetectionConfidence:.34
  });
  // Do not stall a camera session on the optional face model.
  await Promise.race([extraModel,new Promise(resolve=>setTimeout(resolve,350))]);
  self.onmessage=({data})=>{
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
          people.push({x:(left.x+right.x)/2,y:(left.y+right.y)/2,width,nose:body[0],floor:feet?.y});
        });
      });
      if(!people.length){self.postMessage({empty:true});return;}
      let extra=[];
      try { extra=findFaces(faces,data,people); } catch { faces=null; }
      // Match face candidates back to shoulders before filling gaps. Reject
      // tiny figures in the display and duplicate hits at window seams.
      const typical=people.map(p=>p.width).sort((a,b)=>a-b)[Math.floor(people.length/2)];
      const paired=new Set();
      for(const face of extra){
        if(face.width<typical*.26 || face.width>typical*.82)continue;
        if(!people.some(p=>Math.abs(p.nose.y-face.y)*h<typical*w*1.35))continue;
        // Overlapping torsos can pull a pose toward the space between two
        // guests. Pair each face once, then use it to refine that pose.
        const distance=p=>Math.hypot(face.x-p.nose.x,(face.y-p.nose.y)*h/w);
        const near=people.filter(p=>!p.estimated && !paired.has(p)).sort((a,b)=>distance(a)-distance(b))[0];
        if(near && distance(near)<Math.max(face.width,near.width*.74)){
          paired.add(near);
          near.nose={x:face.x,y:face.y,visibility:1};
          near.x=near.x*.4+face.x*.6;
          continue;
        }
        if(people.length>=maxGuests || people.some(p=>distance(p)<Math.max(face.width*.87,p.width*.46)))continue;
        const width=Math.min(typical*1.18,face.width*1.94);
        people.push({x:face.x,y:face.y+face.width*w/h*1.06,width,nose:face,estimated:true});
      }
      const alpha=new Uint8ClampedArray(union.length*4);
      for(let i=0;i<union.length;i++){
        let p=union[i];
        if(p<.6 && i>2*w && i<union.length-2*w && i%w>1 && i%w<w-2){
          p=Math.max(p,union[i-2],union[i+2],union[i-2*w],union[i+2*w],
            union[i-w-1],union[i-w+1],union[i+w-1],union[i+w+1]);
        }
        alpha[4*i+3]=(p-.13)*710;
      }
      self.postMessage({people,mask:new ImageData(alpha,w,h)},[alpha.buffer]);
    } catch { self.postMessage({failed:true}); }
  };
  self.postMessage({ready:true});
}
init().catch(()=>self.postMessage({failed:true}));
