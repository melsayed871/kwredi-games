// Run with node scripts/test_track.cjs. Feeds the tracker synthetic heads with
// a known pose and checks what comes out: accuracy, crops, jitter and lag.
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const HALF=Math.tan(31.5*Math.PI/180),RAD=Math.PI/180,W=1080,H=1920,ASPECT=H/W;
const text=fs.readFileSync('santa/facemesh.js','utf8');
const VERTS=text.match(/VERTS=Float32Array\.of\(([^)]*)\)/)[1].split(',').map(n=>n/1000);
let now=1000,job,sent=[];
const pen={drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(576).fill(150)})};
const env=vm.createContext({performance:{now:()=>now},document:{createElement:()=>({getContext:()=>pen})},
  OffscreenCanvas:class{constructor(w,h){this.width=w;this.height=h;}getContext(){return pen;}transferToImageBitmap(){return {width:this.width,height:this.height};}},
  Worker:class{constructor(){job=this;}postMessage(m){sent.push(m);}terminate(){}},console});
vm.runInContext(fs.readFileSync('santa/track.js','utf8'),env);
const canvas={width:W,height:H};
const rot=(y,p,r)=>{ // Yaw, pitch, roll in degrees to a column-major 3x3.
  const [a,b,c]=[y,p,r].map(v=>v*RAD),[cy,sy,cp,sp,cr,sr]=[Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b),Math.cos(c),Math.sin(c)];
  return [cy*cr+sy*sp*sr,cp*sr,-sy*cr+cy*sp*sr,-cy*sr+sy*sp*cr,cp*cr,sy*sr+cy*sp*cr,sy*cp,-sp,cy*cp];
};
const apply=(m,x,y,z)=>[m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
const euler=q=>{const [x,y,z,w]=q;return [Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y)),Math.asin(-2*(y*z-w*x)),Math.atan2(2*(x*y+w*z),1-2*(x*x+z*z))].map(v=>v/RAD);};
// Project the head into the frame, then into whatever crop was requested.
function observe(truth,area,noise=0,rand=Math.random){
  const m=rot(...truth.a),pts=new Float32Array(478*3);
  for(let i=0;i<478;i++){
    const k=Math.min(i,467),p=apply(m,VERTS[3*k],VERTS[3*k+1],VERTS[3*k+2]).map((v,j)=>v+truth.t[j]);
    const u=.5+p[0]/-p[2]/(2*HALF/ASPECT)+(rand()-.5)*noise,v=.5-p[1]/-p[2]/(2*HALF)+(rand()-.5)*noise/ASPECT;
    pts[3*i]=(u-area.x)/area.w;pts[3*i+1]=(v-area.y)/area.h;
  }
  const out=new Float32Array(16);[0,1,2].forEach(c=>[0,1,2].forEach(r=>{out[4*c+r]=m[3*c+r];}));out[12]=0;out[13]=0;out[14]=-40;out[15]=1;
  return {m:out,pts,score:{eyeBlinkLeft:.1,eyeBlinkRight:.1,mouthSmileLeft:0,mouthSmileRight:0,jawOpen:0,browInnerUp:0,...truth.score}};
}
function session(){
  sent=[];const f=env.makeFaceTracker();f.scan(canvas,now,[],false);job.onmessage({data:{ready:true}});return f;
}
function pass(f,truth,{delay=30,guests=[],...o}={}){
  sent=[];f.scan(canvas,now,guests,false);const m=sent[0];if(!m)return false;
  const area=f.stats.region,seen=truth&&observe(truth,area,o.noise,o.rand);
  now+=delay;job.onmessage({data:{faces:seen?[seen]:[],id:m.id,ms:delay,delegate:'CPU',aspect:m.frame.height/m.frame.width}});return true;
}
// 1. Accuracy across the frame.
let worst=0,far=0;
for(const [a,t] of [[[0,0,0],[0,0,-45]],[[30,0,0],[4,6,-50]],[[-35,8,5],[-7,10,-60]],[[10,-15,-25],[5,-12,-55]],[[0,12,30],[-9,14,-90]],[[-20,-10,10],[14,20,-120]]]){
  const f=session();for(let i=0;i<4;i++){pass(f,{a,t});now+=30;}
  const p=f.heads(now,ASPECT,true)[0];assert.ok(p,'found '+a);
  const e=euler(p.q).map((v,i)=>Math.abs(v-a[i])),d=Math.hypot(...p.t.map((v,i)=>v-t[i]))/-t[2];
  worst=Math.max(worst,...e);far=Math.max(far,d);f.stop();
}
assert.ok(worst<1.5,'angles within 1.5 degrees, got '+worst);assert.ok(far<.02,'position within 2%, got '+far);
// 2. A distant guest reported by the body tracker gets a tighter crop.
{
  const f=session(),truth={a:[12,0,6],t:[-14,22,-210]};
  const x=.5+truth.t[0]/210/(2*HALF/ASPECT),y=.5-truth.t[1]/210/(2*HALF),guest=()=>[{time:now,nose:{x,y},width:.2,eyes:null}];
  for(let i=0;i<16;i++){const r=f.stats.region;pass(f,Math.max(r.w,r.h*ASPECT)<1?truth:null,{guests:guest()});now+=60;}
  const r=f.stats.region,p=f.heads(now,ASPECT,true)[0];
  assert.ok(Math.max(r.w,r.h*ASPECT)<.75,'crop tightened '+JSON.stringify(r));assert.ok(p,'distant face found');
  assert.ok(Math.abs(euler(p.q)[0]-12)<2&&Math.abs(euler(p.q)[2]-6)<2,'pose survives the crop '+euler(p.q));f.stop();
}
// 3. Standing still is steady, and a moving head is met rather than chased.
{
  let seed=5;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const f=session(),raw=[],out=[],still={a:[5,0,0],t:[0,2,-50]};
  for(let i=0;i<90;i++){pass(f,still,{noise:.006,rand});now+=20;const p=f.heads(now,ASPECT)[0];if(i>30)out.push(p.t[0]);}
  const spread=a=>{const m=a.reduce((x,y)=>x+y)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length);};
  assert.ok(spread(out)<.05,'jitter below half a millimetre, got '+spread(out));
  const g=session();let late=0,predicted=0,n=0;
  for(let i=0;i<120;i++){
    const at=s=>8*Math.sin(s/1000*2.6);
    pass(g,{a:[0,0,0],t:[at(now),2,-50]},{delay:45});now+=25;
    if(i<20)continue;
    predicted+=Math.abs(g.heads(now,ASPECT)[0].t[0]-at(now));late+=Math.abs(g.heads(now,ASPECT,true)[0].t[0]-at(now));n++;
  }
  assert.ok(predicted<late*.62,'prediction removes most of the lag '+[predicted/n,late/n]);
  console.log('steady to '+(spread(out)*10).toFixed(2)+' mm, lag '+(late/n).toFixed(2)+' cm cut to '+(predicted/n).toFixed(2)+' cm');
}
// 4. Expressions fire once, then rearm.
{
  const f=session(),t=[0,0,-45],smile={mouthSmileLeft:.8,mouthSmileRight:.8};
  for(let i=0;i<3;i++){pass(f,{a:[0,0,0],t});now+=30;}
  for(let i=0;i<4;i++){pass(f,{a:[0,0,0],t,score:smile});now+=30;}
  const first=f.tracks[0].when;assert.equal(f.tracks[0].burst,'hearts');
  for(let i=0;i<40;i++){pass(f,{a:[0,0,0],t,score:smile});now+=30;}
  assert.equal(f.tracks[0].when,first,'a held smile fires once');
}
console.log('PASS pose within '+worst.toFixed(2)+' degrees, distant crop, steadiness, prediction, expressions');
