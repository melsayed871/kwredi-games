// Local landmark matching, off the render thread. Each model contains only
// tree-relative locations and 128 binary brightness comparisons per point.
'use strict';
const pairs = [];
let seed = 235;
function offset() {
  seed = Math.imul(seed,1664525) + 1013904223 | 0;
  return Math.round(13 * seed / 2147483648);
}
for (let i=0; i<256; i++) pairs.push([offset(),offset()]);

function features({data,width,height}, scale, limit, accept) {
  const w = Math.floor(width*scale), h = Math.floor(height*scale);
  const plane = new Uint8Array(w*h), gray = new Uint8Array(w*h);
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const k = 4*(Math.floor(y/scale)*width + Math.floor(x/scale));
    plane[y*w+x] = (data[k]+2*data[k+1]+data[k+2])>>2;
  }
  for (let i=w+1; i<plane.length-w-1; i++) {
    gray[i] = (plane[i-w-1]+plane[i-w]+plane[i-w+1]+plane[i-1]+plane[i]+plane[i+1]+plane[i+w-1]+plane[i+w]+plane[i+w+1])/9;
  }
  const candidates = [];
  for (let y=14; y<h-14; y+=2) for (let x=14; x<w-14; x+=2) {
    if (accept && !accept(x/scale,y/scale)) continue;
    let xx=0, yy=0, xy=0;
    for (let j=-2; j<=2; j+=2) for (let i=-2; i<=2; i+=2) {
      const p = (y+j)*w+x+i;
      const u = gray[p+1]-gray[p-1], v = gray[p+w]-gray[p-w];
      xx+=u*u; yy+=v*v; xy+=u*v;
    }
    const score = (xx*yy-xy*xy)/(1+xx+yy);
    if (score>320) candidates.push({x,y,score});
  }
  candidates.sort((a,b)=>b.score-a.score);
  const used = new Uint8Array(w*h), points = [];
  const indices = pairs.map(([i,j])=>i+j*w);
  for (const {x,y} of candidates) {
    const p = x+y*w;
    if (used[p]) continue;
    for (let j=-4;j<=4;j++) used.fill(1,p+j*w-4,p+j*w+5);
    const bits = [0,0,0,0];
    for (let i=0; i<128; i++) {
      if (gray[p+indices[i*2]] < gray[p+indices[i*2+1]]) bits[i>>5] |= 1<<(i&31);
    }
    points.push({x,y,bits});
    if (points.length===limit) break;
  }
  return points;
}
function count(n) {
  n -= (n>>>1)&0x55555555;
  n = (n&0x33333333)+((n>>>2)&0x33333333);
  return Math.imul((n+(n>>>4))&0x0f0f0f0f,0x01010101)>>>24;
}
function decode(view) {
  const raw = Uint8Array.from(atob(view.data), c=>c.charCodeAt(0));
  const words = new Int32Array(raw.buffer), points = [];
  for (let i=0; i<words.length; i+=5) {
    points.push({u:words[i]>>16,v:words[i]<<16>>16,bits:Array.from(words.subarray(i+1,i+5))});
  }
  return {...view,points};
}
function fit(points, model) {
  const matches = new Map();
  for (const p of points) {
    const a=p.bits;
    let first=39, second=48, winner;
    for (const ref of model.points) {
      const b=ref.bits;
      const d=count(a[0]^b[0])+count(a[1]^b[1])+count(a[2]^b[2])+count(a[3]^b[3]);
      if (d<first) { second=first; first=d; winner=ref; }
      else if (d<second) second=d;
    }
    if (winner && first<0.88*second && first<(matches.get(winner)?.d ?? 39))
      matches.set(winner,{x:p.x,y:p.y,u:winner.u,v:winner.v,d:first});
  }
  if (matches.size<6) return;
  // Vote for a shared translation, scale and roll. Repeated baubles alone
  // can't identify a location without agreement across the branches.
  const list=Array.from(matches.values());
  let group=[];
  for (let i=0; i<list.length; i++) for (let j=0; j<i; j++) {
    const p=list[i], q=list[j], u=q.u-p.u, v=q.v-p.v, d=u*u+v*v;
    if (d<42*42) continue;
    const a=((q.x-p.x)*u+(q.y-p.y)*v)/d, b=((q.y-p.y)*u-(q.x-p.x)*v)/d;
    if (a<0.8 || a>1.21 || Math.abs(b)>0.25) continue;
    const x=p.x-a*p.u+b*p.v, y=p.y-b*p.u-a*p.v;
    const inliers=list.filter(m=>(x+a*m.u-b*m.v-m.x)**2+(y+b*m.u+a*m.v-m.y)**2<36);
    if (inliers.length>group.length) group=inliers;
    if (group.length>30) break;
  }
  if (group.length<6) return;
  const mean=k=>group.reduce((s,p)=>s+p[k],0)/group.length;
  const u=mean('u'),v=mean('v'),x=mean('x'),y=mean('y');
  let dot=0,cross=0,length=0;
  for (const p of group) {
    dot+=(p.u-u)*(p.x-x)+(p.v-v)*(p.y-y);
    cross+=(p.u-u)*(p.y-y)-(p.v-v)*(p.x-x);
    length+=(p.u-u)**2+(p.v-v)**2;
  }
  if (length<group.length*550) return;
  const a=dot/length, b=cross/length;
  return {score:group.length,x:x-a*u+b*v,y:y-b*u-a*v,roll:Math.atan2(b,a),height:240*Math.hypot(a,b)};
}
function detect(frame,models) {
  let best;
  for (const scale of [0.62,0.78,0.5,1,0.4,1.26,1.55]) {
    const points=features(frame,scale,320);
    for (const model of models) {
      const hit=fit(points,model);
      if (!hit || hit.score <= (best?.score || 0)) continue;
      // Window details help in the lobby but require stronger agreement
      // than a model composed purely of ornament and branch patches.
      if (model.lobby && hit.score<10) continue;
      best={...hit,id:model.id,other:model.other,x:hit.x/(scale*frame.width),y:hit.y/(scale*frame.height),height:hit.height/(scale*frame.height)};
    }
    if (best?.score>=24) break;
  }
  return best;
}
if (typeof module !== 'undefined') module.exports={features,decode,detect};
else {
  importScripts('tree-data.js?v=30');
  const models=treeViews.map(decode);
  self.onmessage=({data})=>self.postMessage(detect(data,models));
}
