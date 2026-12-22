// The people cut-out that lets Santa stand behind you. The network sees one
// small frame a few times a second. This file follows the people between those
// answers and redraws the edge on the live picture, hair included.
'use strict';
function makeMatte() {
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  // ---- Motion between two small grey pictures --------------------------------
  // x' = c + (1+a)(x-c) - b(y-c) + tx, and the same turned for y. Robust least
  // squares, coarse to fine. A plain wall has nothing to hold on to, so the
  // damping keeps its estimate near zero instead of inventing a move.
  const still=()=>[0,0,0,0];
  function half({w,h,d}) {
    const W=w>>1,H=h>>1,out=new Float32Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=2*y*w+2*x;out[y*W+x]=(d[i]+d[i+1]+d[i+w]+d[i+w+1])*.25;}
    return {w:W,h:H,d:out};
  }
  function register(ref,img,weight,start) {
    let p=start.slice(),support=0,left=0;
    for(let level=1;level>=0;level--){
      const A=ref[level],B=img[level],m=weight[level].d,{w,h,d}=A,e=B.d,cx=w/2,cy=h/2,unit=1/w,step=level?1:2;
      for(let turn=0;turn<(level?7:4);turn++){
        const H=new Float64Array(15),g=new Float64Array(5);let n=0,sum=0;
        const [a,b,tx,ty]=p,dx=tx*w,dy=ty*w;
        for(let y=1+(turn&1&&step>1?1:0);y<h-1;y+=step)for(let x=1;x<w-1;x+=step){
          const i=y*w+x,u0=m[i];if(u0<.05)continue;
          const X=x-cx,Y=y-cy,px=cx+(1+a)*X-b*Y+dx,py=cy+b*X+(1+a)*Y+dy;
          if(px<0||py<0||px>=w-1||py>=h-1)continue;
          const ix=px|0,iy=py|0,fx=px-ix,fy=py-iy,k=iy*w+ix;
          const v=(e[k]*(1-fx)+e[k+1]*fx)*(1-fy)+(e[k+w]*(1-fx)+e[k+w+1]*fx)*fy;
          const gx=(d[i+1]-d[i-1])*.5,gy=(d[i+w]-d[i-w])*.5,r=v-d[i];
          const u=u0/(1+r*r/220),J=[(gx*X+gy*Y)*unit,(gy*X-gx*Y)*unit,gx,gy,1];
          let q=0;for(let s=0;s<5;s++){g[s]+=u*J[s]*r;for(let t=0;t<=s;t++)H[q++]+=u*J[s]*J[t];}
          n+=u;sum+=u*Math.abs(r);
        }
        if(n<12)return {p:start.slice(),support:0,left:99};
        // Damping: more for zoom and roll than for sliding.
        H[0]+=n*.9;H[2]+=n*.9;H[5]+=n*.35;H[9]+=n*.35;H[14]+=n*.05;
        const z=solve(H,g);if(!z)break;
        p[0]-=z[0]*unit;p[1]-=z[1]*unit;p[2]-=z[2]*unit;p[3]-=z[3]*unit;
        support=n;left=sum/n;
        if(Math.abs(z[2])+Math.abs(z[3])<.01&&turn>1)break;
      }
    }
    if(Math.abs(p[2])>.4||Math.abs(p[3])>.4||Math.abs(p[0])>.3||Math.abs(p[1])>.3)return {p:start.slice(),support:0,left:99};
    return {p,support,left};
  }
  function solve(H,g) {
    const L=new Float64Array(15),at=(i,j)=>i*(i+1)/2+j,z=new Float64Array(5);
    for(let i=0;i<5;i++)for(let j=0;j<=i;j++){
      let s=H[at(i,j)];for(let k=0;k<j;k++)s-=L[at(i,k)]*L[at(j,k)];
      if(i===j){if(s<=1e-9)return null;L[at(i,i)]=Math.sqrt(s);}else L[at(i,j)]=s/L[at(j,j)];
    }
    for(let i=0;i<5;i++){let s=g[i];for(let k=0;k<i;k++)s-=L[at(i,k)]*z[k];z[i]=s/L[at(i,i)];}
    for(let i=4;i>=0;i--){let s=z[i];for(let k=i+1;k<5;k++)s-=L[at(k,i)]*z[k];z[i]=s/L[at(i,i)];}
    return z;
  }
  // Moves in units of the picture width around its centre.
  const join=(q,p)=>{ // first p, then q
    const a=(1+q[0])*(1+p[0])-q[1]*p[1]-1,b=q[1]*(1+p[0])+(1+q[0])*p[1];
    return [a,b,(1+q[0])*p[2]-q[1]*p[3]+q[2],q[1]*p[2]+(1+q[0])*p[3]+q[3]];
  };
  const undo=p=>{
    const s=(1+p[0])**2+p[1]**2,a=(1+p[0])/s-1,b=-p[1]/s;
    return [a,b,-((1+a)*p[2]-b*p[3]),-(b*p[2]+(1+a)*p[3])];
  };
  const mini=document.createElement('canvas'),small=mini.getContext('2d',{willReadFrequently:true,alpha:false});
  const guide=document.createElement('canvas'),shrink=guide.getContext('2d',{alpha:false});
  function look(frame) {
    const tall=frame.height>=frame.width,k=detail/Math.max(frame.width,frame.height);
    const W=Math.round(frame.width*Math.min(1,k)),H=Math.round(frame.height*Math.min(1,k));
    if(guide.width!==W||guide.height!==H){guide.width=W;guide.height=H;}
    shrink.drawImage(frame,0,0,W,H);
    const w=tall?4*Math.round(18*Math.min(1,W/H/.5625)):128,h=tall?128:4*Math.round(32*H/W);
    if(mini.width!==w||mini.height!==h){mini.width=w;mini.height=h;view=held=null;}
    small.imageSmoothingQuality='medium';small.drawImage(guide,0,0,w,h);
    const rgba=small.getImageData(0,0,w,h).data,d=new Float32Array(w*h);
    for(let i=0,j=0;i<d.length;i++,j+=4)d[i]=(rgba[j]+2*rgba[j+1]+rgba[j+2])*.25;
    const full={w,h,d};return [full,half(full)];
  }
  let detail=768,view,held,pending,people,room,answer,moved=still(),camera=still(),stamp=0;
  // In a selfie the phone and the guest turn together while the room rushes
  // past. Someone standing in the room moves with it. Try both, then trust the
  // start from which more of the people is found again.
  function follow(ref,weight,starts) {
    let best=null;
    for(const start of starts){
      const q=register(ref,view,weight,start);
      if(q.support&&q.left<26&&(!best||q.support>best.support*1.02))best=q;
      if(best&&best.left<5&&best.support>.82*mass)break;
    }
    return best?best.p:null;
  }
  let mass=1,filled=0;
  // Everyone's weight and the room's weight on the small grid.
  function weigh(data) {
    const [{w,h}]=view,on=new Float32Array(w*h),off=new Float32Array(w*h),W=data.width,H=data.height,a=data.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const v=a[4*(Math.min(H-1,Math.round((y+.5)*H/h))*W+Math.min(W-1,Math.round((x+.5)*W/w)))+3]/255;
      on[y*w+x]=v>.6?1:0;
      off[y*w+x]=v<.25?1:0;
    }
    // Keep the room estimate clear of the moving outline.
    const safe=off.slice();
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!off[y*w+x])
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const u=x+i,v=y+j;if(u>=0&&v>=0&&u<w&&v<h)safe[v*w+u]=0;}
    const pack=d=>{const f={w,h,d};return [f,half(f)];};
    const area=on.reduce((n,v)=>n+v,0);mass=Math.max(1,area/4);filled=area/(w*h);
    people=pack(on);room=pack(safe);
  }
  // Call once for every camera frame before drawing.
  function step(frame,now) {
    const before=view;view=look(frame);
    if(!before||!view||before[0].w!==view[0].w){camera=still();held=pending=null;}
    else {
      // After a pause the room may have moved too far to follow, but the people
      // are still worth finding again from where they were.
      const pause=now-stamp>420,r=room&&!pause?register(before,view,room,still()):null;
      camera=r?.support?r.p:still();
      if(held&&answer&&people){
        const swept=join(camera,moved),near=filled>.24;
        moved=follow(held,people,near?[moved,swept]:[swept,moved])||(near?moved:swept);
      }
    }
    if(pending)pending.since=join(camera,pending.since);
    stamp=now;
  }
  // The frame sent to the network, remembered until its answer is back.
  function sent(){pending={view,since:still()};}
  function lost(){pending=null;}
  function rest(){camera=still();}
  function received(data) {
    answer=data;fresh=true;
    if(pending&&view){held=pending.view;weigh(data);
      const near=filled>.24,swept=pending.since;
      moved=follow(held,people,near?[still(),swept]:[swept,still()])||(near?still():swept);pending=null;}
    else {held=view;if(view)weigh(data);moved=still();}
  }
  // ---- The edge ---------------------------------------------------------------
  const size=26,vertex=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  // Left half: the cut-out. Right half: the person's own colour for edge pixels,
  // so no wall shows between hair strands.
  const fragment=`#version 300 es
precision highp float;
uniform sampler2D live,old;uniform vec4 move;uniform vec2 aspect,reach;uniform vec2 disc[${size}];
in vec2 uv;out vec4 color;
void main(){
  bool side=uv.x>.5;vec2 at=vec2(fract(uv.x*2.),1.-uv.y);
  vec2 c=(at-.5)*aspect;
  vec2 q=vec2((1.+move.x)*c.x-move.y*c.y+move.z,move.y*c.x+(1.+move.x)*c.y+move.w)/aspect+.5;
  vec3 here=texture(live,at).rgb;
  float near=texture(old,clamp(q,0.,1.)).a,sum=0.,all=1e-4,plain=0.,flat_=0.;
  vec3 body=vec3(0.);float own=1e-4;
  for(int i=0;i<${size};i++){
    vec2 o=disc[i];vec4 s=texture(old,clamp(q+o*reach,0.,1.));
    vec3 d=here-s.rgb;float r=dot(o,o),luma=dot(d,vec3(.3,.5,.2));
    float e=dot(d,d)*.8+luma*luma*.4,w=exp(-e*95.-r*1.6);
    sum+=w*s.a;all+=w;
    float f=exp(-r*2.2);plain+=f*s.a;flat_+=f;
    float b=smoothstep(.86,1.,s.a)*exp(-r*2.-e*9.);body+=b*s.rgb;own+=b;
  }
  float soft=plain/flat_,sharp=sum/all,trust=clamp(all*1.4,0.,1.);
  float a=mix(soft,sharp,trust);
  // Deep inside or far outside, keep the network's answer.
  a=mix(a,near,smoothstep(.93,.995,soft)+1.-smoothstep(.004,.05,soft));
  a=smoothstep(.34,.70,a);
  if(!side)color=vec4(0.,0.,0.,a);
  else {float k=smoothstep(0.,.08,a)*(1.-smoothstep(.88,1.,a))*clamp(own*3.,0.,1.);color=vec4(body/own*k,k);}
}`;
  let gl,canvas,failed=false,uniforms,textures,fresh=false;
  function begin() {
    canvas=document.createElement('canvas');
    gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
    if(!gl)throw Error('no webgl2');
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
    uniforms=Object.fromEntries(['live','old','move','aspect','reach','disc'].map(n=>[n,gl.getUniformLocation(program,n)]));
    textures=['live','old'].map((name,i)=>{
      const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
      gl.uniform1i(uniforms[name],i);return t;
    });
    // A sunflower disc covers the neighbourhood evenly without a grid pattern.
    const disc=[];for(let i=0;i<size;i++){const r=Math.sqrt((i+.35)/size),a=i*2.39996;disc.push(r*Math.cos(a),r*Math.sin(a));}
    gl.uniform2fv(uniforms.disc,disc);gl.disable(gl.BLEND);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;});
  }
  // Returns {canvas,w}: the cut-out in the left half and edge colours in the right.
  function render() {
    if(failed||!answer||!guide.width)return null;
    try {
      if(!gl)begin();
      const w=guide.width,h=guide.height;
      if(canvas.width!==2*w||canvas.height!==h){canvas.width=2*w;canvas.height=h;}
      gl.viewport(0,0,2*w,h);
      gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,guide);
      if(fresh){
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,answer.width,answer.height,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(answer.data.buffer));fresh=false;
      }
      const back=undo(moved),ratio=h/w;
      gl.uniform4f(uniforms.move,...back);gl.uniform2f(uniforms.aspect,1,ratio);
      // Look further around while things move fast.
      const speed=Math.hypot(camera[2]-0,camera[3])+Math.hypot(moved[2]-lastMove[2],moved[3]-lastMove[3]);lastMove=moved;
      const r=clamp(.017+speed*.35,.017,.034);
      gl.uniform2f(uniforms.reach,r,r/ratio);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return {canvas,w,h};
    } catch(error) {failed=true;why=String(error?.message||error);return null;}
  }
  let lastMove=still(),why='';
  function clear(){view=held=pending=people=room=answer=null;moved=still();camera=still();lastMove=still();}
  return {step,sent,lost,rest,received,render,clear,set detail(value){detail=value;},get camera(){return camera;},get moved(){return moved;},get failed(){return failed;},get why(){return why;},
    register,look,join,undo,
    dispose(){clear();gl?.getExtension('WEBGL_lose_context')?.loseContext();gl=canvas=null;failed=false;}};
}
