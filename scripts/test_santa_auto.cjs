// Run with node scripts/test_santa_auto.cjs. Simulate landmark observations
// and time, including a chair, a table covering the knees and two gestures.
const assert=require('node:assert/strict');
const vm=require('node:vm'), fs=require('node:fs');
let now=1000, job;
const ctx={
  putImageData(){},beginPath(){},ellipse(){},fill(){},fillRect(){},
  save(){},restore(){},translate(){},scale(){},rotate(){},rect(){},clip(){},
  createRadialGradient(){return {addColorStop(){}};},
  drawImage(image){if(image.src)this.frame=image.src;},
  canvas:{width:400,height:640}
};
const env=vm.createContext({
  performance:{now:()=>now},document:{createElement:()=>({getContext:()=>ctx})},
  matchMedia:()=>({matches:true}),navigator:{},Path2D:class {},Worker:class {constructor(){job=this;} terminate(){}},
  Image:class {width=2560; naturalWidth=2560;complete=true;},
  self:{},importScripts(){},setTimeout
});
const load=name=>fs.readFileSync('santa/'+name+'.js','utf8');
// The posture rule is private to the worker, so read just that function.
const pose=load('pose');
vm.runInContext(pose.slice(pose.indexOf('function seated'),pose.indexOf('async function init')),env);
vm.runInContext(load('track'),env);vm.runInContext(load('matte'),env);vm.runInContext(load('effect'),env);
const body=Array.from({length:33},()=>({visibility:1,y:.4}));
for(const i of [23,24]){body[i].y=.6;body[i+2].y=.8;}
assert.equal(env.seated(body),false);
for(const i of [25,26])body[i].y=.63;
assert.equal(env.seated(body),true);
for(const i of [25,26])body[i].visibility=.1;
assert.equal(env.seated(body),null);
(async()=>{
  const santa=env.makeNoelEffect();
  await santa.select('smart');
  const send=(seated,raised,delta=100)=>{
    now+=delta;
    const guest={x:.31,y:.45,width:.18,floor:.91,nose:{x:.31,y:.38,visibility:1},seated,raised};
    job.onmessage({data:{mask:{width:400,height:640},people:[guest]}});
  };
  send(false,0);assert.equal(santa.layout,'hug');
  send(true,0);assert.equal(santa.layout,'hug');
  send(true,0,610);assert.equal(santa.layout,'sit');
  santa.draw(ctx,now,null);assert.match(ctx.frame,/sit.webp/);
  env.matchMedia=()=>({matches:false});
  send(true,1);send(true,1,520);
  santa.draw(ctx,now,null);assert.match(ctx.frame,/wave.webp/);
  // Hands must stay down for a moment before the next gesture counts.
  send(true,0);send(true,0,5100);send(true,0,400);
  send(true,2);send(true,2,320);
  santa.draw(ctx,now,null);assert.match(ctx.frame,/snow.webp/);
  send(true,2,5500);santa.draw(ctx,now,null);assert.match(ctx.frame,/sit.webp/);
  santa.reset();
  console.log('PASS posture, auto selection, wave, snow and gesture rearming');
})().catch(e=>{console.error(e);process.exitCode=1;});
