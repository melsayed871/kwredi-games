// One shallow orthographic stage shared across all hats in a camera session.
import * as T from './engine.js';
const pi=Math.PI;
export function createHats(art){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  renderer.setSize(512,512,false);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1.45,-.55,.1,12);
  camera.position.z=5;
  scene.add(new T.HemisphereLight(0xfff6ec,0x907086,1.55));
  for(const [x,y,z,c,p] of [[-3,4,4,0xffecd9,2.1],[3,2,-3,0xb8dbff,3.2],[2,1,3,0xffe9ed,.68]]){
    const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);scene.add(light);
  }
  const noise=new Uint8Array(128*128*4);
  let seed=33;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<noise.length;i+=4){
    const v=rand()*255;noise.set([v,v,v,255],i);
  }
  const bump=new T.DataTexture(noise,128,128,T.RGBAFormat);
  bump.wrapS=bump.wrapT=T.RepeatWrapping;bump.repeat.set(4,2);bump.needsUpdate=true;
  const materials=new Map(),models=new Map(),slots=new Map();
  function mat(color,type='cloth'){
    const key=color+type;
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({
      color,side:T.DoubleSide,...(type==='metal'?{roughness:.24,metalness:.48}:
        {roughness:.88,bumpMap:bump,bumpScale:type==='fur'?.012:.003})
    }));
    return materials.get(key);
  }
  function make(name){
    const pieces=new Map(),root=new T.Group();
    function add(geo,m,x,y,z,sx=1,sy=1,sz=1,rot=0){
      geo.scale(sx,sy,sz);geo.rotateZ(rot);geo.translate(x,y,z);
      if(!pieces.has(m))pieces.set(m,[]);
      pieces.get(m).push(geo);
    }
    const ball=(m,x,y,z,a,b=a,c=a,rot=0,n=16)=>add(new T.SphereGeometry(1,n,Math.max(4,n/2)),m,x,y,z,a,b,c,rot);
    const tube=(m,pts,r)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),16,r,8,false),m,0,0,0);
    const ruby=mat(0xb40520),gold=mat(0xffbd42,'metal'),white=mat(0xfff6e8,'fur');
    function ring(m,y,r,thick,sy=1){
      add(new T.TorusGeometry(r,thick,12,48).rotateX(pi/2),m,0,y,0,1,sy,.89);
    }
    if(name==='gold'||name==='ice'){
      const icy=name==='ice',metal=icy?mat(0xa7eaff,'metal'):gold,gem=mat(icy?0x7046f9:0xc80736,'metal');
      ring(metal,.07,.525,.042);ring(metal,.2,.53,.03);
      const pos=[],indices=[],uv=[];
      for(let i=0;i<=80;i++){
        const a=i*pi/40,rise=Math.pow((1+Math.cos(10*a))/2,2);
        for(const top of [0,1]){
          const r=.535+top*(.02+.08*rise);
          pos.push(Math.sin(a)*r,top?.28+rise*(.31+.18*Math.cos(a)):.065,Math.cos(a)*r*.89);
          uv.push(i/80,top);
        }
        const j=2*i;if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
      }
      const shell=new T.BufferGeometry();
      shell.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      shell.setIndex(indices);shell.computeVertexNormals();add(shell,metal,0,0,0);
      for(let i=0;i<10;i++){
        const a=i*pi/5,x=Math.sin(a),z=Math.cos(a);
        ball(metal,x*.635,.59+.18*z,z*.565,.035);
        ball(gem,x*.56,.25,z*.50,.078,.118,.078,0,6);
        ball(white,x*.58-.018,.30,z*.53,.015);
      }
    }else if(name==='deer'){
      const bark=mat(0x914623);
      for(const d of [-1,1]){
        const branch=(pts,r)=>tube(bark,pts.map(([x,y])=>[x*d,y,0]),r);
        branch([[.30,.18],[.46,.45],[.49,.72],[.42,.96]],.05);
        branch([[.47,.57],[.64,.68],[.68,.83]],.041);
        branch([[.48,.73],[.33,.82],[.31,.89]],.038);
        ball(bark,.56*d,.34,0,.115,.245,.085,-d*.88);
        ball(mat(0xffaa9b),.56*d,.34,.066,.068,.168,.032,-d*.88);
        ball(gold,.41*d,.17,.34,.072);
      }
      ring(ruby,.09,.51,.065);ring(gold,.14,.51,.027);
    }else{
      const elf=name==='elf',cloth=elf?mat(0x007849):name==='berry'?mat(0xe32b82):ruby;
      // Vary radii, lean and pleats along the fabric shell.
      const shell=new T.SphereGeometry(1,48,28),a=shell.attributes.position;
      for(let i=0;i<a.count;i++){
        const t=(a.getY(i)+1)/2,x=a.getX(i),z=a.getZ(i);
        const radius=.55*Math.pow(1-t,.69)*(1+.035*Math.sin(9*Math.atan2(x,z)+t*4));
        const k=radius/Math.max(.001,Math.hypot(x,z));
        a.setXYZ(i,x*k+(elf?-.20:.46)*t*t,.115+t*(elf?1.01:.84)-.12*t*t*x,z*k*.91);
      }
      shell.computeVertexNormals();add(shell,cloth,0,0,0);
      if(!elf){
        const bend=new T.CatmullRomCurve3([[.18,.705,0],[.38,.78,0],[.575,.658,0],[.69,.43,0],[.745,.21,0]].map(v=>new T.Vector3(...v)));
        const fold=new T.TubeGeometry(bend,32,.16,24,false);
        const v=fold.attributes.position;
        for(let j=0;j<v.count;j++){
          const t=Math.floor(j/25)/32,center=bend.getPointAt(t);
          const point=new T.Vector3().fromBufferAttribute(v,j).sub(center).multiplyScalar(1.35-.88*t).add(center);
          v.setXYZ(j,point.x,point.y,point.z);
        }
        fold.computeVertexNormals();add(fold,cloth,0,0,0);
      }
      const trim=elf?ruby:white;
      ring(trim,.112,.481,.108,1.12);
      for(let j=0;j<170;j++){
        const t=j*2.4,r=.542+rand()*.023;
        ball(trim,r*Math.cos(t),.054+rand()*.117,r*.89*Math.sin(t),.031,.049,.031,rand()-.5,6);
      }
      const px=elf?-.20:.752,py=elf?1.12:.18;
      ball(elf?gold:white,px,py,.02,elf?.096:.155);
      if(!elf)for(let j=0;j<84;j++){
        const t=j*2.4,r=.143*Math.sqrt(rand());
        ball(white,px+r*Math.sin(t),py+r*Math.cos(t),Math.sqrt(.0225-r*r),.037,.038,.037,0,6);
      }
      if(name==='berry'){
        for(const d of [-1,1])ball(mat(0xff529b),-.24+d*.128,.24,.5,.16,.102,.054,d*.34);
        ball(gold,-.24,.24,.55,.072);
      }
      if(elf)for(let i=0;i<12;i++)ball(gold,.562*Math.sin(i*pi/6),.11,.505*Math.cos(i*pi/6),.042);
    }
    for(const [m,geos] of pieces){
      const merged=T.mergeGeometries(geos);
      root.add(new T.Mesh(merged,m));geos.forEach(g=>g.dispose());
    }
    models.set(name,root);scene.add(root);return root;
  }
  function draw(g,p,name,now,size,vertical){
    if(renderer.getContext().isContextLost())return false;
    let cache=slots.get(p.slot%6);
    if(!cache){
      const c=document.createElement('canvas');c.width=c.height=512;
      cache={c,ctx:c.getContext('2d')};slots.set(p.slot%6,cache);
    }
    const yaw=(p.yaw||0)*(p.flip?-1:1),pitch=p.pitch||0;
    if(cache.name!==name || (now-cache.time>48 && (Math.abs(yaw-cache.yaw)>.017||Math.abs(pitch-cache.pitch)>.014))){
      const model=models.get(name)||make(name);
      for(const obj of models.values())obj.visible=obj===model;
      model.rotation.set(pitch,yaw,0,'YXZ');
      renderer.render(scene,camera);
      cache.ctx.globalCompositeOperation='copy';cache.ctx.drawImage(renderer.domElement,0,0);
      Object.assign(cache,{name,yaw,pitch,time:now});
    }
    g.drawImage(cache.c,-size,-1.45*vertical,2*size,2*vertical);
    if(art?.naturalWidth && (name==='classic'||name==='elf')){
      const half=art.naturalWidth/2;
      const dim=size*(name==='classic'?.215:.32);
      const left=(-.22+.45*Math.sin(yaw))*size;
      g.drawImage(art,name==='classic'?0:half,half*(name==='classic'?.94:1.04),half,half*.95,left-dim/2,-vertical*.27-dim/2,dim,dim);
    }
    return true;
  }
  function dispose(){
    scene.traverse(obj=>obj.geometry?.dispose());materials.forEach(m=>m.dispose());
    bump.dispose();renderer.dispose();renderer.forceContextLoss();slots.clear();
  }
  return {draw,dispose};
}
