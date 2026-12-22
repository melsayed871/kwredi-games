// Face lenses. Every piece is modelled in centimetres on the canonical face, then
// posed with the tracked 3D head. An invisible head writes depth first, so brims,
// crowns and glasses disappear behind the real person instead of floating on top.
import * as T from './engine.js?v=38';
import {VERTS,UVS,TRIS} from './facemesh.js?v=38';

const pi=Math.PI,TAU=pi*2,HALF=Math.tan(31.5*pi/180);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ease=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t);};
export const LENSES=['classic','nick','berry','elf','deer','snowman','gold','ice','tree','y27','beanie'];

// `mannequin` shows the hidden head, for checking the fit of a lens.
export function createLenses({mannequin=false}={}){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(1);renderer.autoClear=false;
  renderer.toneMapping=T.NeutralToneMapping;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,4,900);
  const flex={sway:{value:V()},jaw:{value:0},key:{value:V(-.4,.7,.6)},
    light:{value:new T.Color(1,1,1)},time:{value:0},layers:{value:16}};
  let seed=91;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

  // A small studio with warm and cool softboxes gives the metals and gems
  // something to reflect. It is rendered once into the environment map.
  const env=(()=>{
    const room=new T.Scene(),box=new T.BoxGeometry(1,1,1);
    const panel=(color,power,x,y,z,sx,sy,sz)=>{
      const m=new T.Mesh(box,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)}));
      m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.lookAt(0,0,0);room.add(m);
    };
    const shell=new T.Mesh(box,new T.MeshBasicMaterial({color:0x3a2c2a,side:T.BackSide}));
    shell.scale.setScalar(40);room.add(shell);
    panel(0xffe2bd,9,-9,9,9,9,6,.2);panel(0xc7dcff,5,12,4,5,4,12,.2);
    panel(0xffffff,6,0,16,-1,12,8,.2);panel(0xff9a62,3.4,-13,-3,-4,4,7,.2);panel(0x6a7dff,2.6,8,-8,-10,8,4,.2);
    for(let i=0;i<34;i++){
      const a=i*2.4,y=-9+18*rand();
      panel([0xffcf73,0xff5b4a,0x7dffb2,0x8ec5ff][i%4],16,15*Math.sin(a),y,15*Math.cos(a),.5,.5,.2);
    }
    const maker=new T.PMREMGenerator(renderer),map=maker.fromScene(room,.025);
    maker.dispose();box.dispose();
    return map;
  })();
  scene.environment=env.texture;
  const ambient=new T.HemisphereLight(0xfff4e6,0x6d5468,.62);
  const key=new T.DirectionalLight(0xffeed8,2.1),rim=new T.DirectionalLight(0xcfe2ff,1.5);
  rim.position.set(5,6,-9);scene.add(ambient,key,rim);

  // ---- Textures ---------------------------------------------------------
  const textures=[];
  function drawn(w,h,paint,{color=true,repeat}={}){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    paint(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);
    if(color)t.colorSpace=T.SRGBColorSpace;
    if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...repeat);}
    t.anisotropy=4;textures.push(t);return t;
  }
  const speck=(w,h,low,high)=>g=>{
    const d=g.createImageData(w,h);
    for(let i=0;i<d.data.length;i+=4){const v=low+(high-low)*rand();d.data.set([v,v,v,255],i);}
    g.putImageData(d,0,0);
  };
  const nap=drawn(256,256,speck(256,256,90,190),{color:false,repeat:[5,3]});
  // Interlocking V stitches for the knitted beanie.
  const stitch=(g,w,h,color)=>{
    g.fillStyle='#262626';g.fillRect(0,0,w,h);
    const cw=w/16,ch=h/16;
    for(let y=-1;y<17;y++)for(let x=0;x<16;x++)for(const s of [-1,1]){
      g.save();g.translate((x+.5+s*.23)*cw,(y+.5)*ch);g.rotate(s*.5);
      const r=g.createRadialGradient(0,0,0,0,0,ch*.72);
      r.addColorStop(0,color?.(x,(y+16)%16)||'#fff');r.addColorStop(1,'#444');
      g.fillStyle=r;g.beginPath();g.ellipse(0,0,cw*.25,ch*.66,0,0,TAU);g.fill();g.restore();
    }
  };
  const glowMap=drawn(64,64,(g,w)=>{
    const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
    r.addColorStop(0,'#ffff');r.addColorStop(.2,'#fffa');r.addColorStop(.5,'#fff3');r.addColorStop(1,'#fff0');
    g.fillStyle=r;g.fillRect(0,0,w,w);
  });
  const starMap=drawn(64,64,(g,w)=>{
    g.translate(w/2,w/2);
    for(let i=0;i<2;i++){
      const r=g.createLinearGradient(-w/2,0,w/2,0);
      r.addColorStop(0,'#fff0');r.addColorStop(.5,'#ffff');r.addColorStop(1,'#fff0');
      g.fillStyle=r;g.beginPath();g.moveTo(-w/2,0);g.quadraticCurveTo(0,-2.4,w/2,0);g.quadraticCurveTo(0,2.4,-w/2,0);g.fill();g.rotate(pi/2);
    }
    const r=g.createRadialGradient(0,0,0,0,0,w*.2);r.addColorStop(0,'#fffd');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(-w/2,-w/2,w,w);
  });

  // ---- Materials --------------------------------------------------------
  const materials=new Map();
  // Tails swing (flex.x) and the beard follows the jaw (flex.y) on the GPU.
  function bend(material){
    material.onBeforeCompile=s=>{
      s.uniforms.uSway=flex.sway;s.uniforms.uJaw=flex.jaw;
      s.vertexShader='attribute vec2 flex;uniform vec3 uSway;uniform float uJaw;\n'+
        s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=uSway*flex.x*flex.x;transformed.y-=uJaw*flex.y;');
    };
    return material;
  }
  function mat(name,make){
    if(!materials.has(name))materials.set(name,bend(make()));
    return materials.get(name);
  }
  const velvet=(color,glow)=>mat('velvet'+color,()=>new T.MeshPhysicalMaterial({color,roughness:.9,specularIntensity:.22,
    sheen:.85,sheenRoughness:.34,sheenColor:new T.Color(glow),bumpMap:nap,bumpScale:1.6,side:T.DoubleSide,envMapIntensity:.42}));
  const satin=color=>mat('satin'+color,()=>new T.MeshPhysicalMaterial({color,roughness:.33,sheen:.6,sheenRoughness:.3,sheenColor:0xffffff,
    side:T.DoubleSide,envMapIntensity:.8}));
  const metal=(color,rough=.2)=>mat('metal'+color+rough,()=>new T.MeshStandardMaterial({color,metalness:1,roughness:rough,side:T.DoubleSide,envMapIntensity:1.25}));
  const gem=color=>mat('gem'+color,()=>new T.MeshPhysicalMaterial({color,metalness:.12,roughness:.04,clearcoat:1,clearcoatRoughness:.03,
    flatShading:true,envMapIntensity:2.2,emissive:color,emissiveIntensity:.22}));
  const gloss=(color,glow=0)=>mat('gloss'+color+glow,()=>new T.MeshPhysicalMaterial({color,roughness:.2,clearcoat:1,clearcoatRoughness:.1,emissive:color,emissiveIntensity:glow}));
  const plain=(color,rough=.8)=>mat('plain'+color+rough,()=>new T.MeshPhysicalMaterial({color,roughness:rough,specularIntensity:.4,bumpMap:nap,bumpScale:.8,side:T.DoubleSide,envMapIntensity:.6}));
  const ice=mat('ice',()=>new T.MeshPhysicalMaterial({color:0xbfe9ff,roughness:.05,metalness:.05,clearcoat:1,clearcoatRoughness:.04,iridescence:.7,
    iridescenceIOR:1.35,flatShading:true,transparent:true,opacity:.8,emissive:0x3a9fe0,emissiveIntensity:.2,envMapIntensity:1.9,side:T.DoubleSide}));

  // Shell fur: the same surface is drawn in thin layers, each one keeping
  // only the strands that are still long enough at that height.
  const furVertex=`
    attribute vec2 flex;attribute float thick;
    uniform vec3 uSway,uDroop;uniform float uJaw,uLength,uLayers;
    varying vec3 vBase,vNormal,vView;varying float vHeight;
    void main(){
      vHeight=float(gl_InstanceID)/max(1.,uLayers-1.);
      vBase=position;
      vec3 p=position+normalize(normal+uDroop*vHeight*vHeight)*uLength*thick*vHeight;
      p+=uSway*flex.x*flex.x;p.y-=uJaw*flex.y;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      vNormal=normalize(normalMatrix*normal);vView=normalize(-eye.xyz);
      gl_Position=projectionMatrix*eye;
    }`;
  const furFragment=`
    uniform vec3 uColor,uRoot,uTip,uKey,uLight;uniform float uDensity,uCurl,uCut;
    varying vec3 vBase,vNormal,vView;varying float vHeight;
    vec3 hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    void main(){
      vec3 q=vBase*uDensity;
      q+=uCurl*vHeight*vec3(sin(vBase.y*1.9+vBase.z*1.3+vHeight*3.),cos(vBase.x*1.7+vHeight*2.6),sin(vBase.x*1.5-vBase.y));
      vec3 cell=floor(q),r=hash(cell+17.);
      float d=length(fract(q)-(.5+(r-.5)*.46));
      float tall=.42+.58*r.x;
      float width=.66*(1.-.92*vHeight/tall);
      if(vHeight>tall)discard;
      if(vHeight>.02&&d>width)discard;
      ${'#ifdef MOUTH'}
      // Leave the lips clear so expressions still read through the beard.
      vec2 m=vec2(vBase.x/3.05,(vBase.y+4.6)/1.32);
      if(dot(m,m)<1.)discard;
      ${'#endif'}
      vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
      float wrap=clamp(dot(n,normalize(uKey))*.5+.5,0.,1.);
      float edge=pow(1.-clamp(dot(n,normalize(vView)),0.,1.),2.5);
      vec3 base=mix(uRoot,mix(uColor,uTip,vHeight*vHeight),smoothstep(0.,.5,vHeight));
      base*=.9+.2*r.y;
      vec3 c=base*(.52+.66*wrap*wrap+.10*n.y)*uLight+edge*vHeight*.2*uLight;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const furs=[];
  function fur(geometry,{color=0xfffaf2,root=0xd9cabb,tip=0xffffff,length=.9,density=5.4,curl=.5,droop=[0,-.35,0],mouth=false}={}){
    const g=new T.InstancedBufferGeometry();
    g.index=geometry.index;
    for(const name of ['position','normal','flex','thick'])if(geometry.attributes[name])g.setAttribute(name,geometry.attributes[name]);
    const n=geometry.attributes.position.count;
    if(!g.attributes.flex)g.setAttribute('flex',new T.BufferAttribute(new Float32Array(n*2),2));
    if(!g.attributes.thick)g.setAttribute('thick',new T.BufferAttribute(new Float32Array(n).fill(1),1));
    g.instanceCount=16;
    const m=new T.ShaderMaterial({vertexShader:furVertex,fragmentShader:furFragment,side:T.DoubleSide,defines:mouth?{MOUTH:1}:{},uniforms:{
      uSway:flex.sway,uJaw:flex.jaw,uKey:flex.key,uLight:flex.light,uLayers:flex.layers,
      uDroop:{value:V(...droop)},uLength:{value:length},uDensity:{value:density},uCurl:{value:curl},
      uColor:{value:new T.Color(color)},uRoot:{value:new T.Color(root)},uTip:{value:new T.Color(tip)}}});
    materials.set('fur'+materials.size,m);
    const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;furs.push(g);return mesh;
  }

  // ---- Geometry ---------------------------------------------------------
  const setFlex=(g,fn)=>{
    const p=g.attributes.position,a=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){const [x,y]=fn(p.getX(i),p.getY(i),p.getZ(i),i);a[2*i]=x;a[2*i+1]=y;}
    g.setAttribute('flex',new T.BufferAttribute(a,2));return g;
  };
  // Build a surface from a (u,v) function. u can close into a ring.
  function sheet(nu,nv,fn){
    const pos=[],uv=[],index=[],flexes=[],thick=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const r=fn(i/nu,j/nv);
      pos.push(r[0],r[1],r[2]);uv.push(i/nu,j/nv);flexes.push(r[3]||0,r[4]||0);thick.push(r[5]??1);
      if(i<nu&&j<nv){const a=j*(nu+1)+i,b=a+nu+1;index.push(a,a+1,b,b,a+1,b+1);}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('flex',new T.Float32BufferAttribute(flexes,2));
    g.setAttribute('thick',new T.Float32BufferAttribute(thick,1));
    g.setIndex(index);g.computeVertexNormals();
    // Weld the normals where a ring meets itself so no seam shows.
    const n=g.attributes.normal,p=g.attributes.position,a=V(),b=V();
    for(let j=0;j<=nv;j++){
      const l=j*(nu+1),r=l+nu;
      if(a.fromBufferAttribute(p,l).distanceTo(b.fromBufferAttribute(p,r))<1e-4){
        a.fromBufferAttribute(n,l).add(b.fromBufferAttribute(n,r)).normalize();
        n.setXYZ(l,a.x,a.y,a.z);n.setXYZ(r,a.x,a.y,a.z);
      }
    }
    return g;
  }
  // Sweep an ellipse along a curve, carrying the frame so it never twists.
  function sweep(points,size,{nu=40,nv=40,start=V(1,0,0),ripple,flexAt}={}){
    const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal');
    const frames=[];let side=start.clone();
    for(let j=0;j<=nv;j++){
      const t=j/nv,c=curve.getPointAt(t),tan=curve.getTangentAt(t);
      side.addScaledVector(tan,-side.dot(tan)).normalize();
      frames.push({c,side:side.clone(),front:V().crossVectors(side,tan).normalize()});
    }
    return sheet(nu,nv,(u,v)=>{
      const f=frames[Math.round(v*nv)],a=u*TAU,[rx,rz]=size(v),k=1+(ripple?.(a,v)||0);
      const x=Math.sin(a)*rx*k,z=Math.cos(a)*rz*k;
      return [f.c.x+f.side.x*x+f.front.x*z,f.c.y+f.side.y*x+f.front.y*z,f.c.z+f.side.z*x+f.front.z*z,flexAt?.(v)||0];
    });
  }
  const lerpList=(list,t)=>{const k=clamp(t,0,1)*(list.length-1),i=Math.min(list.length-2,Math.floor(k)),f=k-i;return list[i]+(list[i+1]-list[i])*(f*f*(3-2*f));};
  // Where a hat meets the head: over the forehead, lower at the back.
  const HEAD={rx:8.9,rz:10.3,cz:-3.1,y:8.7,tilt:.25};
  const onHead=(a,o={})=>{
    const h={...HEAD,...o},z=h.cz+h.rz*Math.cos(a);
    return [h.rx*Math.sin(a),h.y+h.tilt*(z-h.cz-h.rz),z];
  };
  function band(rOut,rUp,{nu=88,nv=14,...o}={}){
    return sheet(nu,nv,(u,v)=>{
      const a=u*TAU,b=v*TAU,[x,y,z]=onHead(a,o),nx=Math.sin(a),nz=Math.cos(a);
      return [x+nx*rOut*Math.cos(b),y+rUp*Math.sin(b),z+nz*rOut*Math.cos(b)];
    });
  }
  const ball=(r,x=0,y=0,z=0,n=24,sx=1,sy=1,sz=1)=>new T.SphereGeometry(r,n,Math.max(8,n*.7|0)).scale(sx,sy,sz).translate(x,y,z);
  const mesh=(geometry,material,order=0)=>{const m=new T.Mesh(geometry,material);m.frustumCulled=false;m.renderOrder=order;return m;};
  function sprite(map,color,size,x,y,z){
    const m=mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,color,transparent:true,depthWrite:false,toneMapped:false}),6);
    materials.set('sprite'+materials.size,m.material);
    m.position.set(x,y,z);m.userData.face=true;return m;
  }
  const leaf=(()=>{
    const s=new T.Shape();s.moveTo(0,0);
    const right=[[.35,.5],[.95,.62],[.62,1.15],[1.05,1.6],[.6,1.95],[.7,2.45],[.28,2.6],[0,3.3]];
    for(let i=0;i<right.length;i++){const p=i?right[i-1]:[0,0],q=right[i];s.quadraticCurveTo((p[0]+q[0])/2-.16,(p[1]+q[1])/2,q[0],q[1]);}
    for(let i=right.length-1;i>=0;i--){const p=right[i],q=i?right[i-1]:[0,0];s.quadraticCurveTo(-(p[0]+q[0])/2+.16,(p[1]+q[1])/2,-q[0],q[1]);}
    const g=new T.ExtrudeGeometry(s,{depth:.06,bevelEnabled:true,bevelSize:.05,bevelThickness:.06,bevelSegments:2,curveSegments:5});
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+.16*p.getX(i)**2-.035*p.getY(i)**2);
    g.computeVertexNormals();return g;
  })();
  function holly(x,y,z,scale=1,turn=0){
    const g=new T.Group();
    for(const a of [-.95,.35,1.6]){const m=mesh(leaf,satin(0x0b6b34));m.rotation.z=a-1.3;g.add(m);}
    for(const [bx,by] of [[0,0],[.72,.22],[.24,.74]])g.add(mesh(ball(.45,bx,by,.42,16),gloss(0xd1061f)));
    g.position.set(x,y,z);g.scale.setScalar(scale);g.rotation.y=turn;return g;
  }
  function bell(r,x,y,z){
    const g=new T.Group(),gold=metal(0xffc24a,.18);
    g.add(mesh(ball(r,0,0,0,20),gold),mesh(new T.TorusGeometry(r*1.01,r*.11,8,24).rotateX(pi/2),gold));
    g.add(mesh(new T.BoxGeometry(r*.2,r*.9,r*.3).translate(0,-r*.55,r*.72),plain(0x2a1608)));
    g.position.set(x,y,z);return g;
  }

  // ---- Santa hats, elf hat ----------------------------------------------
  function santaHat(cloth,extra){
    const g=new T.Group();
    const spine=[[0,6.1,-3.1],[.2,11.4,-4.2],[1.7,16.2,-5],[5.6,19,-4.9],[10.1,17.4,-3.9],[12.9,12.7,-2.7],[13.9,7.4,-1.7]];
    const wide=[8.75,8.55,7.2,4.9,3.25,2.15,1.25],deep=[10.1,9.3,7.1,4.7,3.1,2.1,1.25];
    const hang=v=>ease(.36,1,v);
    const body=sweep(spine,v=>[lerpList(wide,v),lerpList(deep,v)],{nu:72,nv:72,flexAt:hang,
      ripple:(a,v)=>.018*Math.sin(5*a+v*9)*ease(0,.2,v)+.05*Math.sin(v*46+1.8*Math.sin(a))*ease(.3,.45,v)*(1-ease(.88,1,v))
        +.035*Math.sin(3*a-v*22)*ease(.1,.4,v)});
    g.add(mesh(body,cloth));
    g.add(fur(band(1.05,1.75),{length:.95,density:4.6,curl:.9}));
    g.add(fur(setFlex(ball(2.05,14.1,5.7,-1.5,28),()=>[1,0]),{length:1.15,density:4.4,curl:1}));
    extra?.(g);
    g.userData={flip:true,tail:V(14.1,5.7,-1.5)};
    return g;
  }
  function elfHat(){
    const g=new T.Group(),green=velvet(0x045c2d,0x4fe58b),red=velvet(0x9d0716,0xff6a58);
    const spine=[[0,6.1,-3.1],[-.2,12,-4.4],[-1,18,-5.4],[-3.2,23.2,-5.4],[-7,25.3,-4.6],[-10,23.2,-3.8],[-10.6,19.8,-3.3]];
    const wide=[8.75,7.7,5.6,3.6,2.3,1.35,.7],deep=[10.1,8.5,5.9,3.7,2.3,1.35,.7];
    g.add(mesh(sweep(spine,v=>[lerpList(wide,v),lerpList(deep,v)],{nu:64,nv:64,flexAt:v=>ease(.42,1,v),
      ripple:(a,v)=>.02*Math.sin(6*a+v*7)*ease(0,.2,v)+.045*Math.sin(v*40+2*Math.sin(a))*ease(.42,.6,v)}),green));
    // A felt collar with folded points and a bell on every tip.
    const points=12;
    g.add(mesh(sheet(180,8,(u,v)=>{
      const a=u*TAU,[x,y,z]=onHead(a),wave=Math.abs(((u*points+.5)%1)*2-1),drop=.9+2.7*(1-wave);
      const out=.55+1.5*Math.sin(v*2.1)*.9,h=2.1-v*(2.1+drop);
      return [x+Math.sin(a)*out,y+h+.4,z+Math.cos(a)*out];
    }),red));
    g.add(mesh(sheet(120,10,(u,v)=>{
      const a=u*TAU,b=v*TAU,[x,y,z]=onHead(a);
      return [x+Math.sin(a)*(.6+.55*Math.cos(b)),y+2.3+.6*Math.sin(b),z+Math.cos(a)*(.6+.55*Math.cos(b))];
    }),metal(0xffc24a,.28)));
    for(let i=0;i<points;i++){
      const a=(i+.5)/points*TAU,[x,y,z]=onHead(a);
      g.add(bell(.62,x+Math.sin(a)*1.7,y-1.25,z+Math.cos(a)*1.7));
    }
    const tip=bell(1.25,-10.6,18.4,-3.2);
    tip.traverse(o=>{if(o.geometry)setFlex(o.geometry=o.geometry.clone(),()=>[1,0]);});g.add(tip);
    g.add(holly(4.6,11.6,6.4,.82,.5));
    g.userData={flip:true,tail:V(-10.6,18.4,-3.2)};
    return g;
  }

  // ---- Beard, brows and glasses for the full Santa ------------------------
  function beard(){
    const g=new T.Group();
    // The top edge follows the jaw from the ears to under the lip. Below the
    // chin the volume hangs forward and narrows into soft waves.
    const shape=sheet(72,48,(u,v)=>{
      const s=1-u*2,a=s*1.62,side=Math.abs(s);
      const top=-3.3+6.1*Math.pow(side,2.4),fall=Math.sqrt(Math.max(0,1-side*side));
      const y=top-v*(2.6+13.2*Math.pow(fall,1.25));
      const down=ease(-5,-17.5,y),full=Math.sin(Math.min(1,.12+v)*pi*.86);
      const w=(8.05-.9*ease(-2,-7,y))*(1-.62*down*down),d=(7.75-.6*down)*(1-.3*down);
      const curl=(.42*Math.sin(s*13+v*6+1.5*Math.sin(v*9))+.3*Math.sin(s*24-v*12)+.24*Math.sin(v*21+s*5))*ease(.04,.35,v);
      return [Math.sin(a)*(w+.7*full*fall+curl),y,-1.9+Math.cos(a)*(d+1.5*full*fall+curl*1.2),.55*ease(.45,1,v)*fall,
        ease(-1.2,-6.2,y),.4+.6*ease(0,.14,v)*ease(0,.12,1-side)];
    });
    g.add(fur(shape,{length:1.5,density:3.3,curl:1.9,droop:[0,-1.5,0],root:0xcfc3b8,color:0xf4eee6,mouth:true}));
    for(const s of [-1,1]){
      const m=sweep([[.05*s,-2.75,7.2],[1.5*s,-2.95,7.35],[3.2*s,-3.65,6.55],[4.9*s,-4.5,5.1],[6.2*s,-4.25,4],[6.9*s,-3.3,3.3]],
        v=>[lerpList([.62,1.12,1.18,.95,.62,.12],v),lerpList([.6,.95,1,.85,.55,.1],v)],{nu:22,nv:34,start:V(0,1,0),
        ripple:(a,v)=>.1*Math.sin(4*a+v*12)});
      setFlex(m,(x,y)=>[0,.22*ease(2,6,Math.abs(x))]);
      g.add(fur(m,{length:.62,density:4,curl:1,droop:[.7*s,-.5,0],root:0xcfc3b8}));
    }
    return g;
  }
  function brows(){
    const g=new T.Group();
    for(const s of [-1,1])g.add(fur(sweep([[1.6*s,4.5,5.9],[3.4*s,5.35,5.5],[5.7*s,4.75,3.6]],v=>[.42*Math.sin(.5+v*2.2),.34*Math.sin(.5+v*2.2)],{nu:14,nv:18,start:V(0,1,0)}),
      {length:.55,density:4.2,curl:.8,droop:[.6*s,.1,0],root:0xcfc3b8}));
    return g;
  }
  function spectacles(radius,frame,tint,opacity){
    const g=new T.Group();
    for(const s of [-1,1]){
      const one=new T.Group();
      one.add(mesh(new T.TorusGeometry(radius,.13,12,48),frame));
      const glass=mat('glass'+tint+opacity,()=>new T.MeshPhysicalMaterial({color:tint,transparent:true,opacity,roughness:.03,clearcoat:1,envMapIntensity:1.6,depthWrite:false}));
      one.add(mesh(new T.SphereGeometry(radius*1.9,28,8,0,TAU,0,.55).rotateX(pi/2).translate(0,0,-radius*1.62),glass,4));
      one.position.set(3.25*s,2.05,6.15);one.rotation.y=.12*s;g.add(one);
      g.add(mesh(sweep([[(3.25+radius)*s,2.5,5.9],[7.7*s,2.5,3.6],[8.15*s,2.3,-1.5],[7.9*s,.9,-4.5]],()=>[.11,.11],{nu:8,nv:22,start:V(0,1,0)}),frame));
    }
    g.add(mesh(sweep([[-3.25+radius,2.5,6.3],[0,3.05,6.9],[3.25-radius,2.5,6.3]],()=>[.11,.11],{nu:8,nv:12,start:V(0,1,0)}),frame));
    return g;
  }

  // ---- Bow, reindeer, snowman, crowns, tree, glasses, beanie --------------
  function bow(x,y,z,scale,color){
    const g=new T.Group(),silk=satin(color);
    for(const s of [-1,1]){
      const loop=sheet(30,24,(u,v)=>{
        const a=u*TAU,puff=Math.pow(Math.sin(Math.min(1,v*.93+.02)*pi*.82),.72),fold=1+.13*Math.sin(3*a+v*4);
        return [s*(.35+v*4.7),(.62*v+.5)*0+Math.sin(a)*2.15*puff*fold+v*.75,Math.cos(a)*1.25*puff*fold+.35*Math.sin(v*pi)];
      });
      g.add(mesh(loop,silk));
      g.add(mesh(sheet(10,20,(u,v)=>[s*(.3+v*3.2+(u-.5)*(1.1+v*1.1)),-.3-v*4.6-Math.abs(u-.5)*-1.1*v,.35+.4*Math.sin(v*7+u*2)]),silk));
    }
    g.add(mesh(ball(1.02,0,.1,.55,20,.9,1.15,.85),silk));
    g.add(mesh(new T.OctahedronGeometry(.62,1).translate(0,.1,1.5),gem(0xffe6f4)));
    g.position.set(x,y,z);g.scale.setScalar(scale);return g;
  }
  function deer(){
    const g=new T.Group(),bark=mat('bark',()=>new T.MeshPhysicalMaterial({color:0x7a4a26,roughness:.78,specularIntensity:.35,bumpMap:nap,bumpScale:2.2,sheen:.5,sheenColor:0xd89b62,sheenRoughness:.5}));
    for(const s of [-1,1]){
      const horn=(pts,r)=>g.add(mesh(sweep(pts.map(([x,y,z])=>[x*s,y,z]),v=>[r*(1-.72*v**1.4)*(1+.06*Math.sin(v*30)),r*(1-.72*v**1.4)],{nu:14,nv:26,start:V(0,0,1)}),bark));
      const cap=(x,y,z,r)=>g.add(mesh(ball(r,x*s,y,z,12),bark));
      horn([[3.6,10.8,-1],[4.6,15,-1.6],[7.6,19,-1.6],[8.3,23.4,-.8],[6.6,27.4,.2]],.86);
      horn([[4.3,14,-1.5],[3,17.4,-.4],[2.5,20.6,.9]],.6);horn([[7.1,18.3,-1.7],[10.4,20.4,-1.3],[12.2,23.6,-.4]],.62);
      horn([[8.2,22,-1.1],[10.2,25,-.6],[10.7,27.6,0]],.5);
      cap(6.6,27.4,.2,.25);cap(2.5,20.6,.9,.19);cap(12.2,23.6,-.4,.19);cap(10.7,27.6,0,.16);cap(3.6,10.8,-1,.95);
      // Cupped ears with pale down inside.
      const ear=inner=>sheet(22,22,(u,v)=>{
        const a=(u-.5)*(inner?1.9:2.5),w=(inner?1.75:2.35)*Math.pow(Math.sin(clamp(v*.93+.05,0,1)*pi),.62),l=v*7.4;
        const bx=Math.sin(a)*w,bz=-Math.cos(a)*w*.72+(inner?.34:0);
        return [s*(5.6+l*.93+bx*.36),10.1+l*.34-bx*.93,-2.6+bz+l*-.08,.12*v];
      });
      g.add(fur(ear(false),{color:0x9a5f33,root:0x54301a,tip:0xc58b57,length:.36,density:6.5,curl:.3}));
      g.add(fur(ear(true),{color:0xffdccb,root:0xe0a08c,tip:0xfff2ea,length:.5,density:6,curl:.5}));
    }
    g.add(holly(-1.1,10.1,5.5,1.02,0));g.add(bell(.78,1.5,9.6,6.2));
    const nose=mesh(ball(1.5,0,-.35,8.15,30,1.06,.94,.95),gloss(0xf01226,.38));nose.name='nose';g.add(nose);
    const halo=sprite(glowMap,0xff3a2e,8.2,0,-.35,8.9);halo.name='halo';g.add(halo);
    return g;
  }
  function snowman(){
    const g=new T.Group(),felt=velvet(0x17171c,0x6d7285),o={rx:7.5,rz:8.5,y:10.4,cz:-2.7};
    const wall=(y,r,u)=>{const a=u*TAU,[x,yy,z]=onHead(a,o);return [x*r,yy+y,o.cz+(z-o.cz)*r];};
    g.add(mesh(sheet(72,20,(u,v)=>wall(v*11.2,1-.09*Math.sin(v*pi)+.075*v,u)),felt));
    g.add(mesh(sheet(72,8,(u,v)=>{const p=wall(11.2+.5*Math.sin(v*pi/2),1.075*(1-v),u);return p;}),felt));
    g.add(mesh(sheet(96,18,(u,v)=>{
      const b=v*TAU,a=u*TAU,k=1.22+.23*Math.cos(b);
      const p=wall(.28*Math.sin(b)+.95*Math.sin(a)**2*ease(1.05,1.45,k),k,u);return p;
    }),felt));
    g.add(mesh(sheet(72,6,(u,v)=>wall(.35+v*2.7,1.025-.02*v,u)),satin(0xc30a22)));
    g.add(holly(4.3,13.1,5.1,1.12,.6));
    const carrot=sweep([[0,-.7,6.9],[.1,-.85,9.4],[.45,-.7,12],[1,-.2,14.6]],v=>{const r=1.32*Math.pow(1-v*.97,.8)*(1+.05*Math.sin(v*38));return [r,r];},
      {nu:26,nv:46,ripple:(a,v)=>.03*Math.sin(v*90+3*a)});
    g.add(mesh(carrot,plain(0xf26a12,.55)));
    return g;
  }
  function crown(){
    const g=new T.Group(),o={rx:7.9,rz:8.9,y:10.2,cz:-2.9},gold=metal(0xffc04d,.16);
    const chase=drawn(512,128,(c,w,h)=>{
      c.fillStyle='#808080';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=5;
      for(let i=0;i<8;i++){c.save();c.translate((i+.5)*w/8,h/2);
        for(const s of [-1,1]){c.save();c.scale(s,1);c.beginPath();c.moveTo(0,30);c.bezierCurveTo(34,30,34,-26,12,-24);c.bezierCurveTo(-2,-22,4,-4,14,-8);c.stroke();c.restore();}
        c.beginPath();c.arc(0,-34,6,0,7);c.stroke();c.restore();}
    },{color:false});
    const engraved=mat('engraved',()=>new T.MeshStandardMaterial({color:0xffb63e,metalness:1,roughness:.24,bumpMap:chase,bumpScale:3,side:T.DoubleSide,envMapIntensity:1.2}));
    const peaks=8,rise=u=>{const k=.5+.5*Math.cos(u*peaks*TAU);return 3.4+(4.7+1.5*Math.cos(u*TAU))*Math.pow(k,1.7);};
    const wall=(u,h,off=0)=>{const a=u*TAU,[x,y,z]=onHead(a,o),k=1+h*.017;return [(x+Math.sin(a)*off)*k,y+h,o.cz+(z-o.cz+Math.cos(a)*off)*k];};
    g.add(mesh(sheet(320,14,(u,v)=>wall(u,.5+v*(rise(u)-.5))),engraved));
    const wire=(h,r)=>g.add(mesh(sheet(320,8,(u,v)=>{const b=v*TAU;return wall(u,(typeof h==='function'?h(u):h)+r*Math.sin(b),r*Math.cos(b)+.05);}),gold));
    wire(rise,.2);wire(3.5,.17);wire(1.05,.2);
    for(let i=0;i<peaks;i++){
      const u=i/peaks,top=wall(u,rise(u)+.55),mid=wall(u,2.3,.42),half=wall((i+.5)/peaks,2.3,.42),a=u*TAU;
      g.add(mesh(ball(.62,...top,18),gold));
      const put=(p,color,sx,sy,ang)=>{
        const m=mesh(new T.IcosahedronGeometry(1,1).scale(sx,sy,.5),gem(color));m.position.set(...p);m.rotation.y=ang;
        const rimmed=mesh(new T.TorusGeometry(1,.16,8,28).scale(sx*1.12,sy*1.12,1),gold);rimmed.position.copy(m.position);rimmed.rotation.y=ang;g.add(m,rimmed);
      };
      put(mid,[0xc4062b,0x0a4fc9][i%2],.92,1.05,a);put(half,0xfff4e2,.46,.46,(i+.5)/peaks*TAU);
      const up=wall(u,rise(u)*.63+.6,.3);put(up,[0x0b9c5d,0xc4062b][i%2],.42,.62,a);
    }
    // Red velvet lining hides the parting. White ermine hides the join.
    g.add(mesh(sheet(56,18,(u,v)=>{const a=u*TAU,r=Math.cos(v*pi/2)*.94,[x,y,z]=onHead(a,o);
      return [x*r*(1+.03*Math.sin(8*a)),y+1+6.4*Math.sin(v*pi/2)-(y-o.y)*v,o.cz+(z-o.cz)*r*(1+.03*Math.sin(8*a))];}),velvet(0xa30a22,0xff8c86)));
    g.add(fur(band(.85,1.15,o),{length:.7,density:5.4,curl:.6}));
    for(const [x,y,z,s] of [[-5.2,16.6,5.2,3],[4.4,13,6.6,2.4],[.3,20,6.2,3.4]]){const p=sprite(starMap,0xfff3c8,s,x,y,z);p.name='twinkle';g.add(p);}
    return g;
  }
  function frost(){
    const g=new T.Group(),o={rx:8.1,rz:9.2,y:9.7,cz:-2.9};
    const crystal=(a,h,r,lean,lift=0)=>{
      const [x,y,z]=onHead(a,o),c=new T.CylinderGeometry(r*.86,r*.62,h*.72,6,1).translate(0,h*.36,0),tip=new T.ConeGeometry(r*.86,h*.3,6).translate(0,h*.87,0);
      const m=mesh(T.mergeGeometries([c.toNonIndexed(),tip.toNonIndexed()]),ice,3);
      m.geometry.computeVertexNormals();
      m.position.set(x,y+lift,z);m.rotation.set(lean*Math.cos(a),a*.4,-lean*Math.sin(a),'YXZ');g.add(m);
    };
    for(let i=-9;i<=9;i++){
      const a=i*.31,f=Math.cos(a*.5),big=i%2===0;
      crystal(a,(big?6.2:3.7)+(big?6.4:2.6)*f**3,(big?1.02:.72),.13+.1*(i%3===0));
      if(Math.abs(i)<7)crystal(a+.14,2.4+1.6*f,.5,.32,-.2);
    }
    const silver=metal(0xdff3ff,.14);
    g.add(mesh(band(.34,.62,o),silver));
    g.add(fur(band(.6,.75,{...o,y:o.y-.95}),{color:0xeefaff,root:0x9fc6de,length:.55,density:6,curl:.5}));
    const heart=mesh(new T.OctahedronGeometry(1.05,0).scale(1,1.35,.6),gem(0x4d8dff));heart.position.set(0,10,6.9);g.add(heart);
    for(const [x,y,z,s] of [[-4,18,4.5,3.2],[3.2,21.5,4,3.8],[6.7,14.6,3.4,2.6],[-7.2,13.6,2.8,2.6]]){const p=sprite(starMap,0xdff5ff,s,x,y,z);p.name='twinkle';g.add(p);}
    return g;
  }
  function tree(){
    const g=new T.Group(),o={y:9.2};
    // Four needled tiers, wide enough to sit on the head like a hat.
    const tiers=[[7.6,10.6,4.6],[11.6,8.4,4.6],[15.4,6.2,4.4],[19,4,4.6]];
    tiers.forEach(([y,r,h],i)=>g.add(fur(sheet(72,16,(u,v)=>{
      const a=u*TAU,k=r*(1-.66*Math.pow(v,.8))*(1+.055*Math.sin(a*(11-i))*(1-v)),lean=-.17*(y+h*v-6);
      return [Math.sin(a)*k*.93,y+h*v-1.1*(1-v)**3-(i===0?.25*(1-Math.cos(a))*4.4*(1-v):0),-3+lean+Math.cos(a)*k*1.02,.25*ease(8,26,y+h*v)];
    }),{color:0x138a47,root:0x033619,tip:0x7fd68f,length:1.5,density:3.1,curl:.45,droop:[0,-.75,0]})));
    const at=(t,a,off=.9)=>{const [y,r,h]=tiers[t],v=.12;return [Math.sin(a)*(r*.9+off)*.93,y+h*v-.6-(t===0?.9*(1-Math.cos(a)):0),-3-.17*(y+h*v-6)+Math.cos(a)*(r*.9+off)];};
    const tones=[0xd30c26,0xffbd3a,0x1b63d6,0xe8edf5];
    tiers.forEach((_,t)=>{const n=[11,9,7,5][t];for(let i=0;i<n;i++){
      const a=i/n*TAU+t*.5,[x,y,z]=at(t,a,1.15);
      g.add(mesh(ball(.8-.07*t,x,y,z,18),metal(tones[(i+t)%4],.13)));
      const [bx,by,bz]=at(t,a+pi/n,1.05),bulb=sprite(glowMap,[0xffe08a,0xff7a6a,0x8affc0,0x9fd0ff][(i+t)%4],2.1,bx,by+.75,bz);
      bulb.name='bulb';bulb.userData.phase=i*1.7+t;g.add(bulb);
    }});
    const s=new T.Shape();for(let i=0;i<10;i++){const r=i%2?1.15:2.75,a=i*pi/5+pi/2;s[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}
    const star=mesh(new T.ExtrudeGeometry(s,{depth:.5,bevelEnabled:true,bevelSize:.22,bevelThickness:.35,bevelSegments:3}).translate(0,25.2,-6.4),metal(0xffcf5c,.17));
    g.add(star);const halo=sprite(glowMap,0xffdf8a,12,0,25.2,-5.2);halo.name='starlight';g.add(halo);
    g.add(mesh(band(.7,.8,{...o,y:8.2}),velvet(0x9d0716,0xff6a58)));
    return g;
  }
  function year(){
    const g=new T.Group(),glitter=mat('glitter',()=>new T.MeshPhysicalMaterial({color:0xffc451,metalness:1,roughness:.3,bumpMap:nap,bumpScale:5,clearcoat:.6,envMapIntensity:1.6,side:T.DoubleSide}));
    const thick=.34;
    const two=[[-1.05,1.15],[-.75,1.85],[0,2.15],[.8,1.85],[1,1.05],[.5,.2],[-.5,-1.05],[-1.15,-2.05],[0,-2.1],[1.15,-2.05]];
    const seven=[[-1.15,2.05],[0,2.12],[1.15,2.05],[.65,.8],[.05,-.7],[-.3,-2.1]];
    // Novelty frames: the digits rise from the rims and glow at the edges.
    const digit=(pts,x,y,z,k,turn)=>{
      const m=mesh(sweep(pts.map(([a,b])=>[a,b,0]),()=>[thick,thick],{nu:12,nv:70,start:V(0,0,1)}),glitter);
      const ends=[pts[0],pts.at(-1)].map(([a,b])=>mesh(ball(thick,a,b,0,12),glitter));
      const d=new T.Group();d.add(m,...ends);d.position.set(x,y,z);d.scale.setScalar(k);d.rotation.y=turn;g.add(d);
    };
    digit(two,-6.7,7,4.2,1.35,-.42);digit(two,2.35,7.3,6.3,1.35,.12);digit(seven,6.8,7,4.2,1.35,.42);
    const zero=mesh(new T.TorusGeometry(1.75,thick*1.3,14,44).scale(.86,1.36,1),glitter);zero.position.set(-2.35,7.3,6.3);zero.rotation.y=-.12;g.add(zero);
    g.add(spectacles(2.75,glitter,0x7a1240,.34));
    for(const [x,y,z,s] of [[-7.6,10.2,5,3.4],[3.8,10.6,7.2,4],[7.8,4.2,5.4,2.8],[-.8,4.6,7.4,2.4]]){const p=sprite(starMap,0xfff1c4,s,x,y,z);p.name='twinkle';g.add(p);}
    return g;
  }
  function beanie(){
    const g=new T.Group();
    const flake=[7,8].flatMap(x=>[4,5,6,7,8,9,10,11].map(y=>x+','+y)).concat(['4,7','5,7','6,7','9,7','10,7','11,7','4,8','5,8','6,8','9,8','10,8','11,8','5,5','10,5','5,10','10,10','6,6','9,6','6,9','9,9']);
    const rib=drawn(256,256,(c,w,h)=>stitch(c,w,h,(x,y)=>y<1||y>14?'#fff3e6':flake.includes(x+','+y)?'#fffaf0':'#d50f28'),{repeat:[7,1.55]});
    const rows=drawn(256,256,(c,w,h)=>stitch(c,w,h),{color:false,repeat:[7,1.55]});
    const wool=mat('wool',()=>new T.MeshPhysicalMaterial({map:rib,bumpMap:rows,bumpScale:9,roughness:.95,specularIntensity:.2,sheen:.7,sheenRoughness:.6,sheenColor:0xffb3a6,side:T.DoubleSide,envMapIntensity:.6}));
    g.add(mesh(sheet(80,30,(u,v)=>{
      const a=u*TAU,[x,y,z]=onHead(a),k=Math.pow(Math.cos(v*pi/2),.62),lift=9.9*Math.sin(v*pi/2);
      return [x*1.03*k*(1+.012*Math.sin(24*a)*(1-v)),y+lift-(y-HEAD.y)*v*.9-.6,HEAD.cz+(z-HEAD.cz)*1.02*k-1.1*v];
    }),wool));
    const cuffMap=drawn(256,64,(c,w,h)=>{for(let i=0;i<16;i++){const r=c.createLinearGradient(i*16,0,i*16+16,0);r.addColorStop(0,'#1c1c1c');r.addColorStop(.5,'#fff');r.addColorStop(1,'#1c1c1c');c.fillStyle=r;c.fillRect(i*16,0,16,h);}},{color:false,repeat:[7,1]});
    const cuff=mat('cuff',()=>new T.MeshPhysicalMaterial({color:0xb30b20,bumpMap:cuffMap,bumpScale:12,roughness:.95,specularIntensity:.2,sheen:.7,sheenRoughness:.6,sheenColor:0xff9c8c,envMapIntensity:.6,side:T.DoubleSide}));
    g.add(mesh(sheet(140,16,(u,v)=>{
      const a=u*TAU,b=v*TAU,[x,y,z]=onHead(a),e=.62*Math.sign(Math.cos(b))*Math.abs(Math.cos(b))**.6*(1+.09*Math.sin(112*a)),n=2.15*Math.sign(Math.sin(b))*Math.abs(Math.sin(b))**.7;
      return [x+Math.sin(a)*(.5+e),y+n+.1,z+Math.cos(a)*(.5+e)];
    }),cuff));
    const label=drawn(512,224,(c,w,h)=>{
      c.fillStyle='#fdf8ef';c.beginPath();c.roundRect?.(6,6,w-12,h-12,26);c.fill();
      c.strokeStyle='#b40101';c.lineWidth=7;c.setLineDash([18,11]);c.beginPath();c.roundRect?.(24,24,w-48,h-48,16);c.stroke();
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#b40101';c.font='900 112px system-ui,Arial';c.fillText('KW RED',w/2,h/2+6,w-90);
    });
    const patch=mat('patch',()=>new T.MeshPhysicalMaterial({map:label,roughness:.8,specularIntensity:.3,transparent:true,alphaTest:.4,envMapIntensity:.7}));
    const tag=sheet(16,2,(u,v)=>{const a=(u-.5)*.62,[x,y,z]=onHead(a);return [x+Math.sin(a)*1.32,y-1.15+v*2.55,z+Math.cos(a)*1.32];});
    g.add(mesh(tag,patch));
    g.add(fur(setFlex(ball(2.7,0,20.1,-5.7,30),()=>[.8,0]),{length:1.75,density:3.6,curl:1.1}));
    g.userData={tail:V(0,20.1,-5.7)};
    return g;
  }
  function ears(skin){
    const g=new T.Group();
    for(const s of [-1,1])for(const inner of [false,true]){
      const m=sheet(18,26,(u,v)=>{
        const a=(u-.5)*(inner?2.1:2.9),w=(inner?1.12:1.75)*Math.pow(Math.sin(clamp(v*.9+.08,0,1)*pi),.62)*(1-.42*v),l=v*8.4;
        const across=Math.sin(a)*w,deep=(inner?.32:0)-Math.cos(a)*w*.5;
        // Root at the real ear, tip up and out, the cup facing forward.
        return [s*(7.2+l*.66+.5*v*v-across*.62+deep*.3),-1.9+l*.8+across*.78-.5*v*v,-2.2-l*.16+deep*.9,.14*v*v];
      });
      g.add(mesh(m,inner?skin.inner:skin.outer));
    }
    return g;
  }

  // ---- Face paint -------------------------------------------------------
  // Drawn in the canonical UV layout, then stretched over the live 468 points
  // so blush, freckles and frost move with every expression.
  const at=(i,w,h)=>[UVS[2*i]*w,(1-UVS[2*i+1])*h];
  const EYES=[[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],[263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249]];
  const LIPS=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
  const BROWS=[[46,53,52,65,55,107,66,105,63,70],[276,283,282,295,285,336,296,334,293,300]];
  const dab=(g,[x,y],r,color,a=1)=>{
    const s=g.createRadialGradient(x,y,0,x,y,r);
    s.addColorStop(0,color+Math.round(255*a).toString(16).padStart(2,'0'));s.addColorStop(.5,color+Math.round(120*a).toString(16).padStart(2,'0'));s.addColorStop(1,color+'00');
    g.fillStyle=s;g.fillRect(x-r,y-r,2*r,2*r);
  };
  const face=(paint)=>drawn(512,512,paint);
  const blush=(g,w,h,color,a)=>{for(const i of [50,280])dab(g,at(i,w,h),w*.105,color,a);for(const i of [205,425])dab(g,at(i,w,h),w*.07,color,a*.5);dab(g,at(4,w,h),w*.04,color,a*.7);};
  const flakeAt=(g,[x,y],r,turn=0)=>{
    g.save();g.translate(x,y);g.rotate(turn);g.lineCap='round';g.strokeStyle='#fff';g.lineWidth=Math.max(1.4,r*.14);g.shadowColor='#59b9ff';g.shadowBlur=r*.5;
    for(let i=0;i<6;i++){g.rotate(pi/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,r);g.moveTo(-r*.28,r*.8);g.lineTo(0,r*.52);g.lineTo(r*.28,r*.8);g.stroke();}g.restore();
  };
  const PAINT={
    nick:(g,w,h)=>blush(g,w,h,'#ef4b45',.5),
    classic:(g,w,h)=>blush(g,w,h,'#ff6a63',.22),
    berry:(g,w,h)=>{blush(g,w,h,'#ff4f97',.3);for(const [i,r] of [[117,5],[118,3.4],[119,4.2],[346,5],[347,3.4],[348,4.2]])flakeAt(g,at(i,w,h),r*1.5);},
    elf:(g,w,h)=>{
      blush(g,w,h,'#ff6047',.36);g.fillStyle='#9a4a2499';
      for(const c of [50,280,6])for(let i=0;i<(c===6?10:17);i++){const [x,y]=at(c,w,h),a=i*2.4,r=Math.sqrt(i/17)*(c===6?20:36);
        g.beginPath();g.arc(x+Math.cos(a)*r*1.2,y+(c===6?26:0)+Math.sin(a)*r*.7,1.3+(i%3)*.55,0,7);g.fill();}
    },
    deer:(g,w,h)=>{
      blush(g,w,h,'#c9683c',.36);const [nx,ny]=at(4,w,h);dab(g,[nx,ny-w*.12],w*.085,'#7a431f',.34);dab(g,[nx,ny],w*.1,'#5e2f14',.4);
      g.fillStyle='#fff6e8e6';for(const [i,r] of [[116,5],[117,3.6],[118,4.4],[123,3.8],[50,3],[345,5],[346,3.6],[347,4.4],[352,3.8],[280,3],[151,4.6],[108,3.4],[337,3.4],[9,3]]){const [x,y]=at(i,w,h);g.beginPath();g.ellipse(x,y,r,r*.84,.3,0,7);g.fill();}
    },
    snowman:(g,w,h)=>{
      for(const i of [151,50,280,205,425,199,9,103,332])dab(g,at(i,w,h),w*.17,'#f4fbff',.3);
      blush(g,w,h,'#ff6d7c',.62);
      const [cx,cy]=at(17,w,h);g.fillStyle='#17181d';for(let i=-3;i<=3;i++){g.beginPath();g.ellipse(cx+i*w*.043,cy+w*.052-i*i*w*.0068,5.6,5.1,i,0,7);g.fill();}
    },
    gold:(g,w,h)=>{blush(g,w,h,'#ffb35c',.3);g.fillStyle='#ffe28fdd';for(let i=0;i<46;i++){const [x,y]=at(i%2?116:345,w,h),a=i*2.4,r=Math.sqrt(i/46)*42;g.beginPath();g.arc(x+Math.cos(a)*r*(i%2?1:1),y-6+Math.sin(a)*r*.55,.8+(i%4)*.45,0,7);g.fill();}},
    ice:(g,w,h)=>{
      for(const [i,r,a] of [[70,.13,.5],[300,.13,.5],[50,.12,.36],[280,.12,.36],[10,.17,.42],[4,.045,.36],[152,.08,.3],[116,.1,.4],[345,.1,.4]])dab(g,at(i,w,h),w*r,'#aee6ff',a);
      dab(g,at(0,w,h),w*.05,'#9ab8ff',.3);dab(g,at(17,w,h),w*.05,'#9ab8ff',.3);
      g.strokeStyle='#ffffffcc';g.lineWidth=2.2;g.lineCap='round';
      for(const [brow,s] of [[BROWS[0],-1],[BROWS[1],1]])for(const i of brow){const [x,y]=at(i,w,h);for(let k=0;k<4;k++){g.beginPath();g.moveTo(x+k*3*s,y);g.lineTo(x+(k*3+4)*s,y-5-k);g.stroke();}}
      [[116,13],[117,7],[345,13],[346,7],[123,6],[352,6],[151,11],[108,6],[337,6]].forEach(([i,r],k)=>flakeAt(g,at(i,w,h),r,k));
    },
    tree:(g,w,h)=>{blush(g,w,h,'#ff6157',.4);['#ffd257','#ff4b4b','#63e08c','#6cb8ff'].forEach((c,k)=>{for(const i of [[116,345],[117,346],[118,347],[123,352]][k]){const p=at(i,w,h);dab(g,p,9,c,.8);g.fillStyle=c;g.beginPath();g.arc(...p,2.9,0,7);g.fill();}});},
    y27:(g,w,h)=>{blush(g,w,h,'#ff7f6b',.3);const c=['#ffd257','#ff5b7c','#59d8ff','#fff'];for(let i=0;i<38;i++){const [x,y]=at(i%2?50:280,w,h),a=i*2.4,r=Math.sqrt(i/38)*46;g.save();g.translate(x+Math.cos(a)*r,y+Math.sin(a)*r*.7);g.rotate(i);g.fillStyle=c[i%4];g.fillRect(-2.2,-1.3,4.4,2.6);g.restore();}},
    beanie:(g,w,h)=>blush(g,w,h,'#ff584e',.42)
  };
  // White where skin may be softened. Eyes, brows, lips and nostrils stay sharp.
  const maskMap=drawn(256,256,(g,w,h)=>{
    g.fillStyle='#000';g.fillRect(0,0,w,h);
    const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
    const poly=(list,color,grow)=>{g.beginPath();list.forEach((i,k)=>g[k?'lineTo':'moveTo'](...at(i,w,h)));g.closePath();g.fillStyle=g.strokeStyle=color;g.lineJoin='round';g.fill();if(grow){g.lineWidth=grow;g.stroke();}};
    for(let k=9;k>=0;k--){
      const v=Math.round(255*(1-k/10));g.save();g.translate(w/2,h/2);g.scale(1-.022*(9-k),1-.022*(9-k));g.translate(-w/2,-h/2);poly(oval,`rgb(${v},${v},${v})`);g.restore();
    }
    for(let k=5;k>=0;k--){const v=Math.round(255*k/6),c=`rgb(${v},${v},${v})`;for(const e of [...EYES,LIPS,...BROWS])poly(e,c,2+k*4.2);}
    for(const i of [98,327,94]){g.fillStyle='#000a';g.beginPath();g.arc(...at(i,w,h),5,0,7);g.fill();}
  },{color:false});

  const faceShape=new T.BufferGeometry();
  const facePos=new T.BufferAttribute(new Float32Array(468*3),3);
  faceShape.setAttribute('position',facePos);faceShape.setAttribute('uv',new T.BufferAttribute(UVS,2));
  const screen=new T.BufferAttribute(new Float32Array(468*2),2);faceShape.setAttribute('screen',screen);
  faceShape.setIndex(new T.BufferAttribute(TRIS,1));
  const hidden=mannequin?new T.MeshStandardMaterial({color:0xc79a80,roughness:.7,side:T.DoubleSide}):new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
  if(mannequin)faceShape.setAttribute('normal',new T.BufferAttribute(new Float32Array(468*3).fill(.57),3));
  const skull=new T.Group();
  skull.add(mesh(ball(1,0,1.4,-3.8,32,7.35,11,7.7),hidden,-3));
  const faceHole=mesh(faceShape,hidden,-3),paintMesh=mesh(faceShape,new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,side:T.DoubleSide}),-1);
  const patchCanvas=document.createElement('canvas');patchCanvas.width=patchCanvas.height=320;
  const patchPen=patchCanvas.getContext('2d'),patchMap=new T.CanvasTexture(patchCanvas);
  patchMap.minFilter=T.LinearFilter;patchMap.generateMipmaps=false;textures.push(patchMap);
  // Edge-aware smoothing: neighbours count only when their tone is close, so
  // pores soften while the jaw line, hair and glasses keep their edges.
  const softMesh=mesh(faceShape,new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,
    uniforms:{map:{value:patchMap},mask:{value:maskMap},box:{value:null},amount:{value:.75}},
    vertexShader:`attribute vec2 screen;uniform vec4 box;varying vec2 vPatch,vFace;
      void main(){vPatch=(screen-box.xy)/box.zw;vFace=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D map,mask;uniform float amount;varying vec2 vPatch,vFace;
      vec3 at(vec2 p){return texture2D(map,vec2(p.x,1.-p.y)).rgb;}
      void main(){
        vec3 c=at(vPatch),sum=c;float total=1.;
        for(int i=1;i<22;i++){
          float a=float(i)*2.39996,r=sqrt(float(i)/22.)*.034;
          vec3 s=at(vPatch+vec2(cos(a),sin(a))*r);vec3 d=s-c;
          float w=exp(-dot(d,d)*62.);sum+=s*w;total+=w;
        }
        vec3 soft=sum/total;
        soft=mix(soft,1.-(1.-soft)*(1.-soft*.5),.14);
        gl_FragColor=vec4(soft,texture2D(mask,vFace).r*amount);
      }`}),-2);
  softMesh.material.uniforms.box.value={x:0,y:0,z:1,w:1,isVector4:true};
  scene.add(faceHole,softMesh,paintMesh);

  const skin={outer:mat('skin',()=>new T.MeshPhysicalMaterial({color:0xe0ac8a,roughness:.55,specularIntensity:.35,side:T.DoubleSide,envMapIntensity:.5})),
    inner:mat('skinIn',()=>new T.MeshPhysicalMaterial({color:0xc97f63,roughness:.6,specularIntensity:.3,side:T.DoubleSide,envMapIntensity:.4}))};
  const rig=new T.Group();rig.matrixAutoUpdate=false;rig.add(skull);scene.add(rig);
  const models=new Map();
  const red=velvet(0x96020f,0xff5a4c);
  const BUILD={
    classic:()=>[santaHat(red)],
    nick:()=>[santaHat(red),beard(),brows(),spectacles(2.2,metal(0xffc24a,.2),0xffffff,.12)],
    berry:()=>[santaHat(velvet(0xc31a66,0xff8cc4),g=>g.add(bow(-5.6,9.2,7.6,.98,0xff5da6)))],
    elf:()=>[elfHat(),ears(skin)],deer:()=>[deer()],snowman:()=>[snowman()],gold:()=>[crown()],
    ice:()=>[frost()],tree:()=>[tree()],y27:()=>[year()],beanie:()=>[beanie()]
  };
  function model(name){
    let m=models.get(name);
    if(!m){
      m=new T.Group();const parts=BUILD[name]();m.add(...parts);m.userData={hat:parts[0],tail:parts[0].userData.tail,flip:parts[0].userData.flip};
      m.userData.marks=[];m.traverse(o=>{if(o.name||o.userData.face)m.userData.marks.push(o);});
      if(PAINT[name]){m.userData.paint=face(PAINT[name]);}
      rig.add(m);models.set(name,m);
    }
    return m;
  }

  // ---- Drawing ----------------------------------------------------------
  const springs=new Map();
  const M=new T.Matrix4(),Q=new T.Quaternion(),P=V(),one=V(1,1,1),tmp=V(),inverse=new T.Quaternion();
  // The tip of a hat is a damped pendulum in camera space. It trails behind
  // quick turns and hangs toward the floor when the head tilts.
  function swing(p,m,side,now,still){
    const tail=m.userData.tail;
    if(!tail||still){flex.sway.value.set(0,0,0);return;}
    const rest=tmp.copy(tail);rest.x*=side;rest.applyQuaternion(Q).add(P);
    let s=springs.get(p.slot);
    if(!s||now-s.time>420||s.name!==m){s={tip:rest.clone(),speed:V(),time:now,name:m};springs.set(p.slot,s);}
    let dt=clamp((now-s.time)/1000,0,.1);s.time=now;
    while(dt>0){
      const h=Math.min(dt,.012);dt-=h;
      s.speed.x+=((rest.x-s.tip.x)*95-s.speed.x*7.5)*h;s.speed.y+=((rest.y-s.tip.y)*95-s.speed.y*7.5)*h;s.speed.z+=((rest.z-s.tip.z)*95-s.speed.z*7.5)*h;
      s.tip.addScaledVector(s.speed,h);
    }
    const lag=s.tip.clone().sub(rest),down=V(0,-1,0).applyQuaternion(inverse.copy(Q).invert());
    const droop=down.add(V(0,1,0)).multiplyScalar(5.2);
    lag.applyQuaternion(inverse).add(droop);
    if(lag.length()>7.5)lag.setLength(7.5);
    lag.x*=side;flex.sway.value.copy(lag);
    if(springs.size>14)for(const [k,v] of springs)if(now-v.time>2000)springs.delete(k);
  }
  let w=0,h=0,quality=1;
  function fit(width,height,k){
    const a=Math.round(width*k),b=Math.round(height*k);
    if(a===w&&b===h)return;
    w=a;h=b;renderer.setSize(a,b,false);
  }
  function pose(p,aspect){
    Q.set(p.q[0],p.q[1],p.q[2],p.q[3]);P.set(p.t[0],p.t[1],p.t[2]);
    M.compose(P,Q,one);rig.matrix.copy(M);rig.matrixWorldNeedsUpdate=true;
    const e=M.elements,a=facePos.array,s=screen.array;
    for(let j=0;j<468;j++){
      const x=VERTS[3*j],y=VERTS[3*j+1],z=VERTS[3*j+2];
      const depth=-(e[2]*x+e[6]*y+e[10]*z+e[14]);
      if(p.pts){
        // Lock to the live points on screen and keep the posed depth.
        const u=p.pts[3*j],v=p.pts[3*j+1],d=depth+.3;
        a[3*j]=(2*u-1)*d*HALF*aspect;a[3*j+1]=(1-2*v)*d*HALF;a[3*j+2]=-d;s[2*j]=u;s[2*j+1]=v;
      }else{
        a[3*j]=e[0]*x+e[4]*y+e[8]*z+e[12];a[3*j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];a[3*j+2]=-depth-.3;
      }
    }
    facePos.needsUpdate=screen.needsUpdate=true;
  }
  // `faces` carry a pose in the full-frame camera. `source` is the clean frame.
  function draw(g,faces,{now,style,soft=0,light,still=false,source,scale}){
    if(renderer.getContext().isContextLost())return false;
    const W=g.canvas.width,H=g.canvas.height,aspect=W/H;
    fit(W,H,scale||Math.min(1,quality*1080/Math.min(W,H)));
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    // Touch only the part of the picture that holds a lens.
    let left=1,right=0,top=1,low=0;
    for(const {t:[x,y,z]} of faces){
      const r=34/-z/(2*HALF),cx=.5+x/-z/(2*HALF*aspect),cy=.5-(y+6)/-z/(2*HALF);
      left=Math.min(left,cx-r/aspect);right=Math.max(right,cx+r/aspect);top=Math.min(top,cy-r);low=Math.max(low,cy+r);
    }
    const sx=Math.floor(clamp(left,0,1)*w),sy=Math.floor(clamp(top,0,1)*h),sw=Math.ceil(clamp(right,0,1)*w)-sx,sh=Math.ceil(clamp(low,0,1)*h)-sy;
    if(sw<2||sh<2)return true;
    renderer.setScissorTest(true);renderer.setScissor(sx,h-sy-sh,sw,sh);
    renderer.clear();
    flex.time.value=now/1000;
    const t=now/1000;
    // Nearest guest last, sharing one depth buffer, so a brim in front of
    // someone else covers them and one behind stays behind.
    for(const p of [...faces].sort((a,b)=>a.t[2]-b.t[2])){
      const name=style&&(style==='mix'?LENSES[p.slot%LENSES.length]:style),m=name&&BUILD[name]?model(name):null;
      pose(p,aspect);
      const l=p.light||light||{level:1,side:0,tint:[1,1,1],skin:null};
      renderer.toneMappingExposure=1;
      key.position.set(-3.4*l.side-1.6,6,7);flex.key.value.copy(key.position).normalize();
      key.intensity=2.1*l.level;rim.intensity=1.4*l.level;ambient.intensity=.62*l.level;scene.environmentIntensity=.95*l.level;
      key.color.setRGB(...l.tint);flex.light.value.setRGB(...l.tint).multiplyScalar(l.level);
      if(l.skin){skin.outer.color.setRGB(...l.skin,T.SRGBColorSpace);skin.inner.color.copy(skin.outer.color).multiply(new T.Color(.86,.6,.55));}
      skull.visible=faceHole.visible=!!m;
      for(const v of models.values())v.visible=v===m;
      paintMesh.visible=!!(m?.userData.paint&&p.pts);
      if(paintMesh.visible){
        if(paintMesh.material.map!==m.userData.paint){paintMesh.material.map=m.userData.paint;paintMesh.material.needsUpdate=true;}
        paintMesh.material.color.setScalar(clamp(.35+.65*l.level,.35,1));
      }
      softMesh.visible=!!(soft&&p.pts&&source);
      if(softMesh.visible){
        let x0=1,x1=0,y0=1,y1=0;
        for(let j=0;j<468;j++){const u=screen.array[2*j],v=screen.array[2*j+1];x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);}
        const size=1.08*Math.max((x1-x0)*W,(y1-y0)*H),bx=((x0+x1)*W-size)/2,by=((y0+y1)*H-size)/2;
        patchPen.fillStyle='#000';patchPen.fillRect(0,0,320,320);const k=source.width/W;patchPen.drawImage(source,bx*k,by*k,size*k,size*k,0,0,320,320);
        patchMap.needsUpdate=true;
        Object.assign(softMesh.material.uniforms.box.value,{x:bx/W,y:by/H,z:size/W,w:size/H});
        softMesh.material.uniforms.amount.value=soft;
      }
      if(m){
        const side=m.userData.flip&&p.flip?-1:1;
        m.userData.hat.scale.x=side;
        swing(p,m,side,now,still);
        flex.jaw.value=clamp(p.jaw||0,0,5.5);
        const back=inverse.copy(Q).invert();
        for(const o of m.userData.marks){
          if(o.userData.face)o.quaternion.copy(back);
          if(still)continue;
          if(o.name==='twinkle'){const k=Math.max(0,Math.sin(t*2.3+o.position.x*1.9+o.position.y))**3;o.material.opacity=k;o.scale.setScalar(.5+.6*k);}
          else if(o.name==='bulb')o.material.opacity=.35+.65*Math.max(0,Math.sin(t*3.1+o.userData.phase))**2;
          else if(o.name==='starlight')o.material.opacity=.42+.16*Math.sin(t*2.6);
          else if(o.name==='halo')o.material.opacity=.36+.2*Math.sin(t*3.4)+.3*(p.brow||0);
          else if(o.name==='nose')o.material.emissiveIntensity=.38+.2*Math.sin(t*3.4)+.5*(p.brow||0);
        }
      }
      renderer.render(scene,camera);
    }
    g.drawImage(renderer.domElement,sx,sy,sw,sh,sx/w*W,sy/h*H,sw/w*W,sh/h*H);
    return true;
  }
  function tune(next){
    quality=clamp(next,.45,1);
    const n=quality>.8?16:quality>.6?12:9;
    flex.layers.value=n;for(const g of furs)g.instanceCount=n;
  }
  function dispose(){
    scene.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());
    paintMesh.material.dispose();softMesh.material.dispose();hidden.dispose();
    textures.forEach(t=>t.dispose());env.dispose();renderer.dispose();renderer.forceContextLoss();
    models.clear();springs.clear();
  }
  // Compile a lens before it is needed so choosing it never stalls the feed.
  const warm=name=>{if(BUILD[name])model(name);};
  // The modelling kit, shared with scripts/frame_art.mjs to render the frames.
  const kit=()=>({T,renderer,scene,flex,rig,furs,key,rim,ambient,V,ease,clamp,drawn,mat,velvet,satin,metal,gem,gloss,plain,ice,fur,sheet,sweep,ball,mesh,leaf,holly,bell,bow,nap});
  return {draw,tune,dispose,warm,kit,get quality(){return quality;},canvas:renderer.domElement};
}
