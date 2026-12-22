// Model Santa's gloved hand and write santa/hand.bin. Run: node scripts/bake_hand.mjs
// The hand is described as a distance field (bones, pads and creases),
// turned into one skin, then bound to 16 bones so every finger can bend.
// Centimetres. Wrist at the origin, fingers along -Y, back of the hand +Z and
// the thumb towards +X. The other hand is its mirror image.
import fs from 'node:fs';
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),unit=a=>{const l=len(a)||1;return a.map(v=>v/l);};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v);};
const blend=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
// Knuckle, direction in degrees, bone lengths and radii of each finger.
const fingers=[
  {at:[3.15,-9.3,-.10],turn:10,bones:[4.0,2.5,1.95],r:[1.20,1.12,1.05,.86]},
  {at:[1.05,-9.75,.12],turn:2.5,bones:[4.4,2.75,2.05],r:[1.22,1.14,1.07,.88]},
  {at:[-1.10,-9.45,.04],turn:-5.5,bones:[4.1,2.6,2.0],r:[1.17,1.09,1.02,.84]},
  {at:[-3.08,-8.6,-.28],turn:-15,bones:[3.2,2.0,1.8],r:[1.06,.98,.92,.77]}];
const thumb={joints:[[2.0,-1.9,-.75],[4.55,-5.0,-1.0],[5.95,-7.95,-.85],[6.75,-10.35,-.55]],r:[1.62,1.38,1.22,.92]};
for(const f of fingers){
  const a=f.turn*Math.PI/180;f.dir=[Math.sin(a),-Math.cos(a),0];
  f.joints=[f.at];for(const l of f.bones)f.joints.push(add(f.joints.at(-1),f.dir,l));
}
function cone(p,a,b,ra,rb,flat=1) {
  const ab=sub(b,a),t=clamp(dot(sub(p,a),ab)/dot(ab,ab)),c=add(a,ab,t),d=sub(p,c);
  return Math.hypot(d[0],d[1],d[2]/flat)*(flat<1?flat+(1-flat)*Math.min(1,Math.abs(d[0])/(Math.hypot(d[0],d[2])+1e-6)):1)-mix(ra,rb,t)*(flat<1?1:1);
}
const blob=(p,c,r)=>{const d=[(p[0]-c[0])/r[0],(p[1]-c[1])/r[1],(p[2]-c[2])/r[2]],k=len(d),g=len([d[0]/r[0],d[1]/r[1],d[2]/r[2]]);return k*(k-1)/(g||1e-6);};
function finger(p,f) {
  let d=9;const J=f.joints;
  for(let i=0;i<3;i++)d=blend(d,cone(p,J[i],J[i+1],f.r[i],f.r[i+1]),.22);
  // Pads under each bone and a slightly squared, blunt fingertip of leather.
  const q=sub(p,f.at),c=dot(q,f.dir),z=q[2],side=Math.abs(q[0]*f.dir[1]-q[1]*f.dir[0]);
  let at=0;
  for(let i=0;i<3;i++){const mid=at+f.bones[i]*.5;if(z<0)d-=.10*Math.exp(-(((c-mid)/(f.bones[i]*.36))**2))*smooth(0,.6,-z);at+=f.bones[i];}
  // Creases: deep on the palm side, a few fine folds over the knuckles.
  at=0;
  for(let i=0;i<2;i++){at+=f.bones[i];
    if(z<0)d+=.075*Math.exp(-(((c-at+.05)/.20)**2));
    else for(const o of [-.45,0,.45])d+=.030*Math.exp(-(((c-at-o)/.14)**2))*smooth(.2,.7,z);}
  return d;
}
function thumbField(p) {
  const J=thumb.joints;let d=9;
  for(let i=0;i<3;i++)d=blend(d,cone(p,J[i],J[i+1],thumb.r[i],thumb.r[i+1]),i?.25:.8);
  for(const j of [2])for(const o of [-.35,0,.35]){const u=unit(sub(J[3],J[2])),c=dot(sub(p,J[j]),u);d+=.028*Math.exp(-(((c-o)/.15)**2));}
  return d;
}
const carpals=[[1.55,-.6,0],[.55,-.4,.1],[-.5,-.4,.06],[-1.45,-.6,-.1]];
function palm(p) {
  let d=9;
  fingers.forEach((f,i)=>{d=blend(d,cone(p,carpals[i],add(f.at,[0,.1,-.12]),1.42,1.24),1.1);});
  d=blend(d,blob(p,[2.45,-4.3,-1.05],[1.65,3.0,1.25]),1.1);     // ball of the thumb
  d=blend(d,blob(p,[-2.35,-4.9,-.95],[1.35,3.2,1.10]),1.0);    // heel of the hand
  d=blend(d,blob(p,[.1,-8.6,-.85],[3.6,1.15,.75]),.8);         // pads below the fingers
  // Life lines where the palm folds.
  if(p[2]<-.4){const y=-p[1];d+=.06*Math.exp(-(((y-7.35-.16*p[0]-.03*p[0]*p[0])/.24)**2))*smooth(3.4,2.0,Math.abs(p[0]));d+=.05*Math.exp(-(((p[0]-.2-.05*(y-5)**2*-.6-.1*(y-4))/.22)**2))*smooth(2.2,3.4,y)*smooth(6.8,5.8,y);}
  // Wrist, running up into the fur cuff, with soft folds.
  const wrist=(()=>{const y=clamp(p[1],-1.2,6),dx=p[0]/1.32,dz=p[2]-.02,r=2.15+.05*Math.max(0,p[1]);let v=Math.hypot(dx,dz)-r;const cap=p[1]-5.4;v=Math.max(v,cap);if(p[1]<-1.2)v=Math.hypot(Math.max(0,v+0),(-1.2-p[1]))-0+(v<0?v*0:0);return v;})();
  d=blend(d,wrist,1.3);
  d+=.05*Math.sin(p[1]*4.2+p[0]*.7)*smooth(-1.6,-.2,p[1]);
  return d;
}
function field(p) {
  const base=palm(p);let d=base;
  let near=9;for(const f of fingers)near=Math.min(near,finger(p,f));
  d=blend(d,near,.55);
  return blend(d,thumbField(p),.95);
}
const grad=p=>{const e=.02;return unit([0,1,2].map(i=>{const a=p.slice(),b=p.slice();a[i]+=e;b[i]-=e;return field(a)-field(b);}));};
// ---- Surface nets --------------------------------------------------------------
const step=.29,lo=[-6.4,-21.6,-3.4],hi=[8.6,4.6,2.6],n=lo.map((v,i)=>Math.ceil((hi[i]-v)/step)+1),id=(x,y,z)=>x+n[0]*(y+n[1]*z);
const grid=new Float32Array(n[0]*n[1]*n[2]);
for(let z=0;z<n[2];z++)for(let y=0;y<n[1];y++)for(let x=0;x<n[0];x++)grid[id(x,y,z)]=field([lo[0]+x*step,lo[1]+y*step,lo[2]+z*step]);
const cell=new Int32Array(grid.length).fill(-1),verts=[],index=[];
for(let z=0;z<n[2]-1;z++)for(let y=0;y<n[1]-1;y++)for(let x=0;x<n[0]-1;x++){
  const v=[];for(let k=0;k<8;k++)v.push(grid[id(x+(k&1),y+(k>>1&1),z+(k>>2))]);
  if(v.every(a=>a<0)||v.every(a=>a>=0))continue;
  let c=[0,0,0],m=0;
  for(const [a,b] of [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]])if((v[a]<0)!==(v[b]<0)){
    const t=v[a]/(v[a]-v[b]),P=[a&1,a>>1&1,a>>2],Q=[b&1,b>>1&1,b>>2];c=c.map((s,i)=>s+mix(P[i],Q[i],t));m++;}
  let p=[x,y,z].map((s,i)=>lo[i]+(s+c[i]/m)*step);
  for(let k=0;k<3;k++){const g=grad(p);p=add(p,g,-field(p)*.7);}
  cell[id(x,y,z)]=verts.length;verts.push(p);
}
const quad=(a,b,c,d,flip)=>{if([a,b,c,d].some(v=>v<0))return;const tri=len(sub(verts[a],verts[c]))<len(sub(verts[b],verts[d]))?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]];for(const t of tri)index.push(...(flip?[t[0],t[2],t[1]]:t));};
for(let z=1;z<n[2]-1;z++)for(let y=1;y<n[1]-1;y++)for(let x=1;x<n[0]-1;x++){
  const s=grid[id(x,y,z)]<0;
  if(s!==grid[id(x+1,y,z)]<0)quad(cell[id(x,y-1,z-1)],cell[id(x,y,z-1)],cell[id(x,y,z)],cell[id(x,y-1,z)],!s);
  if(s!==grid[id(x,y+1,z)]<0)quad(cell[id(x-1,y,z-1)],cell[id(x-1,y,z)],cell[id(x,y,z)],cell[id(x,y,z-1)],!s);
  if(s!==grid[id(x,y,z+1)]<0)quad(cell[id(x-1,y-1,z)],cell[id(x,y-1,z)],cell[id(x,y,z)],cell[id(x-1,y,z)],!s);
}
// ---- Skin: which bones move each point ----------------------------------------------
// 0 palm, 1-3 index, 4-6 middle, 7-9 ring, 10-12 little, 13-15 thumb.
function bind(p) {
  const w=new Float64Array(16);let left=1;
  const T=thumb.joints,tf=thumbField(p),pf=palm(p),ff=fingers.map(f=>finger(p,f)),best=ff.indexOf(Math.min(...ff));
  const chain=(first,c,lengths,share,soft)=>{
    let at=0;const b=[];
    for(let i=0;i<3;i++){b.push(smooth(-soft[i],soft[i],c-at));at+=lengths[i];}
    w[first]+=share*b[0]*(1-b[1]);w[first+1]+=share*b[0]*b[1]*(1-b[2]);w[first+2]+=share*b[0]*b[1]*b[2];return share*b[0];
  };
  // Thumb: its base carries the whole ball of the hand.
  let c=0,near=1e9,sum=0;const L=[];
  for(let i=0;i<3;i++){const ab=sub(T[i+1],T[i]),l=len(ab),t=dot(sub(p,T[i]),ab)/l,q=add(T[i],ab,clamp(t/l,i?0:-9,i<2?1:9)),d=len(sub(p,q));if(d<near){near=d;c=sum+t;}sum+=l;L.push(l);}
  const share=smooth(1.0,-.55,tf-Math.min(pf,ff[best]))*smooth(-1.2,1.6,c);
  left-=chain(13,c,L,share*(tf<ff[best]?1:0),[1.3,1.0,.8]);
  const f=fingers[best],along=dot(sub(p,f.at),f.dir);
  // The palm keeps the web between two fingers from tearing.
  const hold=smooth(.55,-.35,ff[best]-pf-.0*along);
  left-=chain(1+3*best,along,f.bones,left*Math.max(hold,smooth(.6,1.6,along)),[1.15,.75,.62]);
  w[0]+=Math.max(0,left);return w;
}
const count=verts.length,out={pos:new Int16Array(count*3),nor:new Int8Array(count*3),tone:new Uint8Array(count),bone:new Uint8Array(count*4),weight:new Uint8Array(count*4)};
verts.forEach((p,i)=>{
  const g=grad(p);let ao=1;
  for(const [h,k] of [[.35,.38],[.9,.28],[2.0,.14]])ao-=k*clamp((h-field(add(p,g,h)))/h);
  out.tone[i]=Math.round(255*clamp(ao,.18,1));
  const w=[...bind(p)].map((v,b)=>[v,b]).sort((a,b)=>b[0]-a[0]).slice(0,4),s=w.reduce((q,v)=>q+v[0],0);let rest=255;
  p.forEach((v,k)=>out.pos[3*i+k]=Math.round(v*1000));g.forEach((v,k)=>out.nor[3*i+k]=Math.round(v*127));
  w.forEach(([v,b],k)=>{const q=k===3?rest:Math.min(rest,Math.round(v/s*255));out.bone[4*i+k]=b;out.weight[4*i+k]=q;rest-=q;});
  if(rest>0)out.weight[4*i]+=rest;
});
const joints=[[0,0,0],...fingers.flatMap(f=>f.joints.slice(0,3)),...thumb.joints.slice(0,3)];
const head=new ArrayBuffer(8+16*12);new Uint32Array(head,0,2).set([count,index.length]);new Float32Array(head,8).set(joints.flat());
const pad=b=>Buffer.concat([Buffer.from(b),Buffer.alloc((4-b.byteLength%4)%4)]);
const file=Buffer.concat([Buffer.from(head),...[out.pos,out.nor,out.tone,out.bone,out.weight,Uint16Array.from(index)].map(a=>pad(a.buffer))]);
fs.writeFileSync(new URL('../santa/hand.bin',import.meta.url),file);
console.log(count,'points',index.length/3,'triangles',(file.length/1024|0)+' KB');
