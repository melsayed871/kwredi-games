// Run with node scripts/test_matte.cjs. Moves a synthetic room by known amounts
// and checks that the motion estimate behind Santa's cut-out finds them.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const env=vm.createContext({document:{createElement:()=>({getContext:()=>({})})},Float32Array,Float64Array,Math});
vm.runInContext(fs.readFileSync('santa/matte.js','utf8'),env);
const M=env.makeMatte(),w=72,h=128;
const half=({w,h,d})=>{const W=w>>1,H=h>>1,o=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=2*y*w+2*x;o[y*W+x]=(d[i]+d[i+1]+d[i+w]+d[i+w+1])/4;}return {w:W,h:H,d:o};};
const pair=f=>{const d=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)d[y*w+x]=f(x,y);const a={w,h,d};return [a,half(a)];};
const scene=(x,y)=>120+38*Math.sin(x*.21+1)*Math.cos(y*.17)+26*Math.sin(x*.09-y*.12)+18*Math.cos(x*.4+y*.05);
// The picture after a move p shows at x' what the first showed at x.
const moved=(p,f=scene)=>{const q=M.undo(p);return pair((x,y)=>{const X=(x-w/2)/w,Y=(y-h/2)/w;return f(w/2+((1+q[0])*X-q[1]*Y+q[2])*w,h/2+(q[1]*X+(1+q[0])*Y+q[3])*w);});};
const all=pair(()=>1),ref=pair(scene);
let worst=0;
for(const p of [[0,0,.02,0],[0,0,-.03,.025],[.03,0,.01,-.01],[0,.03,0,.015],[-.02,-.02,.03,.02]]){
  const r=M.register(ref,moved(p),all,[0,0,0,0]).p;
  worst=Math.max(worst,...r.map((v,i)=>Math.abs(v-p[i])));
}
assert(worst<.003,'motion error '+worst);
// Someone else moving through a third of the picture must not steer the room.
const p=[0,0,.02,-.01],crowd=moved(p),person=moved([0,0,-.06,.04],(x,y)=>200-scene(x*1.3,y*1.3)*.5);
for(let y=30;y<98;y++)for(let x=20;x<44;x++)crowd[0].d[y*w+x]=person[0].d[y*w+x];crowd[1]=half(crowd[0]);
const c=M.register(ref,crowd,all,[0,0,0,0]).p;
assert(Math.abs(c[2]-p[2])<.006&&Math.abs(c[3]-p[3])<.006,'crowd '+c);
// A blank wall holds no information, so it must report no movement.
const blank=M.register(pair(()=>140),pair(()=>143),all,[0,0,0,0]).p;
assert(blank.every(v=>Math.abs(v)<1e-3),'blank '+blank);
// Joining a move with its opposite gives no move.
const both=M.join(M.undo([.04,-.03,.02,.05]),[.04,-.03,.02,.05]);
assert(both.every(v=>Math.abs(v)<1e-9));
console.log('PASS motion within '+(worst*1000).toFixed(2)+' thousandths of the width, crowd and blank wall');
