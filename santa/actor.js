// Papa Noël. Centimetres, Y up, +Z facing camera, rigid joints. Cross sections
// specify the scanline, left/right UV boundaries, depth radius and Z offset.
import * as T from './engine.js?v=44';
const pi=Math.PI, sin=Math.sin, cos=Math.cos;
const clamp=n=>Math.max(0,Math.min(1,n));
export async function createNoel(resolution=640) {
  const art=new Image();
  art.src=new URL('noel.png',import.meta.url);
  const [glove]=await Promise.all([fetch(new URL('hand.bin?v=44',import.meta.url)).then(r=>{if(!r.ok)throw Error('hand');return r.arrayBuffer();}),art.decode()]);
  const portrait=new Image();
  portrait.src=new URL('tefa.webp?v=44',import.meta.url);
  await portrait.decode();
  const likeness=new T.CanvasTexture(portrait);
  likeness.colorSpace=T.SRGBColorSpace;likeness.anisotropy=4;
  const atlas=new T.CanvasTexture(art);
  atlas.anisotropy=4;
  atlas.colorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-110,110,210,-10,1,800);
  camera.position.z=400;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  renderer.setSize(resolution,resolution,false);
  const lamps=[],base=new T.Color();
  function light(l,x,y,z) {
    if(l.position)l.position.set(x||0,y||1,z||0);
    lamps.push({l,color:l.color.clone(),ground:l.groundColor?.clone(),power:l.intensity,x:x||0});scene.add(l);
  }
  light(new T.HemisphereLight(0xfffaff,0xe0c6c9,2.06));
  light(new T.DirectionalLight(0xffecd8,1.27),-4,6,5);light(new T.DirectionalLight(0xe1efff,.66),5,2,2);light(new T.DirectionalLight(0xffedd6,2.6),1,3,-4);
  // Match the room: `level` is brightness, `tint` its colour cast and `side`
  // where the light comes from (-1 left, 1 right), as measured on the guest.
  let lit='';
  function mood({level=1,tint=[1,1,1],side=0}={}) {
    const key=[level,...tint,side].map(v=>v.toFixed(2)).join();
    if(key===lit)return;lit=key;
    base.setRGB(...tint);
    for(const m of lamps){
      m.l.color.copy(m.color).multiply(base);if(m.ground)m.l.groundColor.copy(m.ground).multiply(base);
      m.l.intensity=m.power*level;
    }
    // A strong side light moves the key lamp round and lets the far side fall off.
    const s=clamp(Math.abs(side)*1.6),d=Math.sign(side)||-1;
    lamps[1].l.position.x=-4*(1-s)+7*d*s;lamps[1].l.intensity*=1+.75*s;
    lamps[2].l.position.x=5*(1-s)-5*d*s;lamps[2].l.intensity*=1-.55*s;
    lamps[0].l.intensity*=1-.16*s;
  }
  const cloth=new T.MeshPhysicalMaterial({specularIntensity:0.3,map:atlas,roughness:.93,alphaTest:.38,side:T.DoubleSide,vertexColors:true});
  const boot=cloth.clone();boot.roughness=.48;
  // The face is one photograph. Blinks, glances and laughter bend how it is
  // read, so every wrinkle and hair moves with them.
  const layers=10;let full=layers;const holding=[false,false],over=[false,false];
  const life={lids:{value:new T.Vector2()},gaze:{value:new T.Vector2()},mouth:{value:new T.Color(0,0,0)},brows:{value:new T.Vector3()},cheek:{value:new T.Vector2()},wind:{value:new T.Vector2()},span:{value:1/layers},coarse:{value:1}};
  // mouth: r shuts the lips, g drops the jaw in pixels, b purses them.
  // brows: left, right, and z opens the eyes. cheek: x lifts the smile, y the cheeks.
  const read=`
vec2 px=vMapUv*${art.width.toFixed(1)};px.y=${art.height.toFixed(1)}-px.y;vec2 gx=dFdx(vMapUv),gy=dFdy(vMapUv);float lash=0.,seam=0.;
{
  vec2 o=px;
  // Purse: draw the mouth and moustache in towards the middle.
  float ring=exp(-pow(abs(o.y-796.)/66.,3.))*exp(-pow(abs(o.x-588.)/170.,4.));
  px.x=588.+(o.x-588.)*(1.+mouth.b*.62*ring);
  // The corners of the smile.
  float corner=exp(-pow(abs(abs(px.x-588.)-112.)/46.,2.))*exp(-pow(abs(o.y-782.)/44.,2.));
  px.y+=cheek.x*9.*corner;
  // Jaw. The lower lip rides up over the teeth to close, and the dark between
  // the teeth stretches to open. Chin and beard follow either way.
  float q=abs(px.x-588.)/118.,bow=max(0.,1.-q*q*q*q),lip=783.+41.*bow,shut=mouth.r*59.*bow,wide=exp(-pow(abs(px.x-579.)/205.,2.));
  float edge=lip-shut;
  if(shut>.5&&px.y>edge){
    seam=mouth.r*bow*exp(-pow((px.y-edge)/5.,2.));
    px.y+=shut*(1.-smoothstep(edge,946.,px.y));
  }
  // The line between the rows of teeth is curved. Stretch only that dark line.
  float m=clamp((px.x-581.)/100.,-1.4,1.4),line=806.5-9.5*m*m;
  px.y-=mouth.g*wide*smoothstep(line-3.5,line+mouth.g*wide+4.5,px.y)*(1.-smoothstep(932.,1200.,px.y));
  // Cheeks rise under the eyes.
  px.y+=cheek.y*7.*exp(-pow(abs(abs(px.x-579.)-185.)/92.,2.))*exp(-pow(abs(o.y-661.)/70.,2.));
  for(int i=0;i<2;i++){
    vec2 e=i==0?vec2(459.,549.):vec2(697.,541.);
    float lidded=i==0?lids.x:lids.y,brow=i==0?brows.x:brows.y,u=(px.x-e.x)/62.;
    // Eyebrow, moved as a whole with the skin around it.
    vec2 b=(o-(i==0?vec2(446.,504.):vec2(716.,489.)))/vec2(118.,46.);
    px.y+=brow*17.*exp(-dot(b*b,b*b));
    if(abs(u)<1.){
      float hold=1.-u*u,top=e.y+u*u*(i==0?25.:21.)-brows.z*4.*hold,low=e.y+(i==0?21.:22.)+u*(i==0?-3.:0.)+brows.z*2.*hold,lid=mix(top,low,lidded);
      if(px.y>top&&px.y<low+1.){
        // Wide eyes show more of the iris: read a slightly smaller slice.
        px.y=e.y+10.5+(px.y-e.y-10.5)/(1.+.34*brows.z*hold);
        px.x-=gaze.x*1.95*hold;
      }
      if(o.y>top-1.&&o.y<lid){lash=smoothstep(lid-3.4,lid-.6,o.y)*lidded;px.y=top-3.-(lid-o.y)*.88;px.x=o.x;}
      else if(o.y<=top-1.&&o.y>top-14.)px.y-=lidded*4.*(1.-(top-1.-o.y)/13.)*hold;
    }
  }
}
vec4 sampledDiffuseColor=textureGrad(map,vec2(px.x,${art.height.toFixed(1)}-px.y)/${art.width.toFixed(1)},gx,gy);
sampledDiffuseColor.rgb*=1.-.66*lash-.5*seam;
diffuseColor*=sampledDiffuseColor;
`;
  const skin=cloth.clone();skin.map=likeness;
  skin.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,life);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec2 gaze,lids,cheek;uniform vec3 mouth,brows;')
      .replace('#include <map_fragment>',read);
  };
  // Fur, hair and beard: thin layers of strands grown out of every white part
  // of the costume, so edges end in hair instead of a cut line.
  function strands(length,droop,density) {
    const fur=cloth.clone();fur.alphaTest=0;fur.transparent=true;fur.depthWrite=false;fur.side=0;fur.roughness=1;fur.specularIntensity=.08;
    fur.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,life);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float layer;varying float depth_;uniform vec2 wind;uniform float span;')
        .replace('#include <begin_vertex>',`vec3 transformed=position;float up_=layer*span;depth_=up_;
transformed+=normalize(normal)*${length.toFixed(2)}*up_;transformed.y-=${droop.toFixed(2)}*up_*up_;transformed.xy+=wind*up_*up_*${(length*.5).toFixed(2)};`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying float depth_;uniform float coarse;
float grain(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}`)
        .replace('#include <map_fragment>',`
vec4 sampledDiffuseColor=texture2D(map,vMapUv);
vec2 px=vMapUv*${art.width.toFixed(1)};px.y=${art.height.toFixed(1)}-px.y;
vec3 c=sampledDiffuseColor.rgb;float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
// White, and not skin, teeth or eyes.
float white=smoothstep(.05,.16,hi)*(1.-smoothstep(.46,.66,(hi-lo)/max(hi,.02)));
vec2 f=(px-vec2(341.,262.))/vec2(118.,104.);if(px.x<620.&&px.y<600.&&dot(f,f)<1.)white=0.;
vec2 cell=px*vec2(${density.toFixed(2)},${(density*.55).toFixed(2)})*coarse,id=floor(cell),in_=fract(cell)-.5;
in_+=(vec2(grain(id+3.),grain(id+19.))-.5)*vec2(.62,.5);
float tall=.35+.65*grain(id+7.);
// The photograph already shows the hair facing the camera. Layers matter where
// the surface turns away, which is what the eye reads as a fluffy outline.
float turn=1.-smoothstep(.12,.58,abs(normalize(vNormal).z));
float tip=1.-smoothstep(tall*.45,tall,depth_),strand=1.-smoothstep(.22,.66,length(in_)*(1.+depth_*.9));
float a=white*turn*tip*mix(strand,1.,.35*(1.-depth_))*.62;
if(a<.015)discard;
sampledDiffuseColor=vec4(c*(.56+.12*depth_+.10*(tall-.6)),a);
diffuseColor*=sampledDiffuseColor;`)
        // Light strands like the fur they grow from, not like a thin shell.
        .replace('#include <normal_fragment_maps>','normal=normalize(mix(normal,vec3(0.,.12,1.),.75));');
    };
    fur.customProgramCacheKey=()=>['fur',length,droop,density].join();
    return fur;
  }
  const coatFur=strands(1.35,.35,.50),beardHair=strands(1.4,1.1,.42),puff=strands(1.7,.3,.50);
  // Velvet pile catches light across folds. Keep the leather and metal
  // response separate from velvet, including where the belt curves away.
  const velvetCoat=cloth.clone();
  velvetCoat.bumpMap=atlas;velvetCoat.bumpScale=.32;velvetCoat.roughness=.81;
  velvetCoat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec2 suitPx=vec2(vMapUv.x,1.-vMapUv.y)*1254.;
float torso=step(680.,suitPx.x)*(1.-step(600.,suitPx.y));
float belt=torso*smoothstep(246.,254.,suitPx.y)*(1.-smoothstep(310.,317.,suitPx.y));
float nap=smoothstep(.016,.13,diffuseColor.r-2.2*diffuseColor.g)*(1.-belt);
float bib=118.*(1.-clamp((suitPx.y-34.)/158.,0.,1.));
diffuseColor.rgb*=1.-torso*.54*(1.-smoothstep(bib-30.,bib+20.,abs(suitPx.x-928.)))*step(suitPx.y,200.);
diffuseColor.rgb*=mix(vec3(1.),vec3(.79,.73,.95),nap);
diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.52,.56),belt*(1.-smoothstep(.08,.25,diffuseColor.r)));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,.46,belt);`)
      .replace('#include <opaque_fragment>',`
float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
outgoingLight+=nap*rim*vec3(.17,.018,.027);
#include <opaque_fragment>`);
  };
  function joint(parent,name,x=0,y=0,z=0){
    const n=new T.Group(); n.name=name;n.position.set(x,y,z);parent.add(n);return n;
  }
  const root=joint(scene,'Root'),hips=joint(root,'Hips',0,94),body=joint(hips,'Back',0,40);
  let triangles=0,calls=0;const furs=[];
  function loft(parent,rows,cx,scale,offset,material=cloth,relief=null,back=.17,hair=null,pitch=5,n=56) {
    const xyz=[],uv=[],index=[],color=[],cols=n+2;
    // Curved cross-sections with a separate rear UV strip. Avoid repeating
    // facial features, front embroidery or the belt buckle on the back.
    // Follow the measured rows with a smooth curve that never overshoots.
    const rings=[],slope=(i,k)=>{
      if(!i||i>=rows.length-1)return 0;
      const a=rows[i-1],b=rows[i],c=rows[i+1],p=((b[k]??0)-(a[k]??0))/(b[0]-a[0]),q=((c[k]??0)-(b[k]??0))/(c[0]-b[0]);
      return p*q<=0?0:2*p*q/(p+q);
    };
    rows.forEach((r,i)=>{
      if(i){
        const a=rows[i-1],gap=r[0]-a[0],steps=Math.ceil(gap/pitch);
        const of=(q,k)=>q[k]??(k===5?q[0]:0);
        const curve=Array.from({length:r[5]?6:5},(_,k)=>[of(a,k),of(r,k),
          i===1?((r[k]??0)-(a[k]??0))/gap*(k&&k<4?1.6:1):slope(i-1,k),i===rows.length-1?((r[k]??0)-(a[k]??0))/gap*(k&&k<4?1.6:1):slope(i,k)]);
        for(let j=1;j<steps;j++){
          const t=j/steps,h=t*t*(3-2*t);
          rings.push(curve.map(([p,q,m,n],k)=>k?p+(q-p)*h+gap*(t*(1-t)*(1-t)*m-t*t*(1-t)*n):p+gap*t));
        }
      }
      rings.push(r);
    });
    for(let i=0;i<rings.length;i++) {
      const [v,l,r,depth,center=0]=rings[i];
      // Front and back read different parts of the picture, so the two columns
      // on the outline exist twice: once for each side.
      for(let c=0;c<cols;c++){
        const front=c<=n/2,j=front?c:c-1,theta=2*pi*j/n-pi/2,u=sin(theta),f=cos(theta);
        const src=l+(r-l)*(.5+.5*u);
        const x=(src-cx)*scale, y=offset-v*scale;
        let z=center+depth*f;
        if(relief && f>0)z+=relief(src,v)*f;
        xyz.push(x,y,z);
        // Strands take their colour a little inside the painted outline.
        const q=front?(material?(material.map===likeness?l+(r-l)*(.5+.489*u):src):l+(r-l)*(.5+.44*u)):l+(r-l)*(back+Math.min(.11,back*.8)*u);
        uv.push(q/art.width,1-(rings[i][5]||v)/art.height);
        const shade=.84+.16*Math.max(f,0);
        color.push(shade,shade,shade);
        if(i && c && c!==n/2+1){
          const a=i*cols+c;
          index.push(a-cols-1,a-1,a,a-cols-1,a,a-cols);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    geo.setIndex(index);geo.computeVertexNormals();
    // One smooth normal where the two halves meet.
    const N=geo.getAttribute('normal');
    for(let i=0;i<rings.length;i++)for(const [a,b] of [[0,cols-1],[n/2,n/2+1]]){
      const p=i*cols+a,q=i*cols+b,v=[N.getX(p)+N.getX(q),N.getY(p)+N.getY(q),N.getZ(p)+N.getZ(q)],l=Math.hypot(...v)||1;
      N.setXYZ(p,...v.map(x=>x/l));N.setXYZ(q,...v.map(x=>x/l));
    }
    if(material===null){
      const fuzz=new T.InstancedBufferGeometry();fuzz.index=geo.index;
      for(const k of ['position','normal','uv','color'])fuzz.setAttribute(k,geo.getAttribute(k));
      fuzz.setAttribute('layer',new T.InstancedBufferAttribute(Float32Array.from({length:layers},(_,i)=>i+1),1));
      fuzz.instanceCount=layers;
      const mesh=new T.Mesh(fuzz,hair);mesh.frustumCulled=false;parent.add(mesh);furs.push(mesh);
      triangles+=index.length/3*layers;calls++;return;
    }
    parent.add(new T.Mesh(geo,material));
    triangles+=index.length/3;calls++;
    if(hair)loft(parent,rows,cx,scale,offset,null,relief,back,hair,14,40);
  }
  // One gloved hand with sixteen bones, modelled in scripts/bake_hand.mjs. The
  // left one is its mirror image. Fingers lie along -Y with the back to +Z.
  const leather=new T.MeshPhysicalMaterial({color:0xf8f5ee,emissive:0x111114,roughness:.61,specularIntensity:.40,vertexColors:true});
  const cut={value:9};
  leather.onBeforeCompile=shader=>{
    shader.uniforms.cut=cut;
    // Fine grain of soft leather, in the hand's own space so it never swims.
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 hide_;').replace('#include <begin_vertex>','#include <begin_vertex>\nhide_=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 hide_;uniform float cut;
float speck(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float hide(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(speck(i),speck(i+vec3(1,0,0)),f.x),mix(speck(i+vec3(0,1,0)),speck(i+vec3(1,1,0)),f.x),f.y),mix(mix(speck(i+vec3(0,0,1)),speck(i+vec3(1,0,1)),f.x),mix(speck(i+vec3(0,1,1)),speck(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>',`if(hide_.y>cut)discard;
// The fur cuff shades the wrist.
diffuseColor.rgb*=1.-(cut>5.?.42:.16)*smoothstep(-3.6,-.9,hide_.y);
float grain=hide(hide_*4.5);
diffuseColor.rgb*=.88+.09*grain+.09*hide(hide_*1.1);
// The leather gathers at the wrist and pinches at the finger joints.
float v=-hide_.y,across=hide_.x;
float joint=v+.19*cos(across*2.6)-.15*hide_.z;
float gathering=(1.-smoothstep(1.4,4.6,v))*sin(10.*joint+.8*sin(across*1.5));
float fingerFold=exp(-abs(joint-13.1)*2.7)+.7*exp(-abs(joint-15.7)*3.);
diffuseColor.rgb*=1.+.082*gathering-.16*fingerFold;
float palm=1.-smoothstep(-1.7,-.2,hide_.z);
float crease=abs(v-7.35+.22*across-.045*across*across);
diffuseColor.rgb*=1.-palm*.16*exp(-crease*6.);
diffuseColor.rgb*=mix(vec3(1.),vec3(.98,.86,.84),1.-smoothstep(.4,4.,v));
// Fine wrist stitching and compression folds at the finger joints.
float seam=abs(hide_.y+3.65+.11*sin(hide_.x*.85));
diffuseColor.rgb*=1.-.19*(1.-smoothstep(.035,.105,seam))*step(.26,fract(hide_.x*2.4));
float fold=abs(hide_.y+9.7+.22*cos(hide_.x*2.9));
diffuseColor.rgb*=1.-.095*(1.-smoothstep(.03,.18,fold));
// Three sewn ridges on the back of the glove.
if(hide_.z>.2){
  float t=clamp((-hide_.y-3.2)/5.0,0.,1.),on=smoothstep(3.2,3.9,-hide_.y)*(1.-smoothstep(7.7,8.3,-hide_.y));
  for(int i=0;i<3;i++){
    float x=(i==0?2.1:i==1?-.03:-2.09)*mix(.64,1.,t),d=hide_.x-x;
    diffuseColor.rgb*=1.-on*(.30*exp(-pow((abs(d)-.13)/.055,2.))-.05*exp(-pow(d/.07,2.)));
  }
}`);
  };
  const skinned=(()=>{
    const [n,m]=new Uint32Array(glove,0,2),joints=new Float32Array(glove,8,48);let at=200;
    const take=(Kind,size)=>{const a=new Kind(glove,at,size);at+=Math.ceil(a.byteLength/4)*4;return a;};
    const p=take(Int16Array,n*3),q=take(Int8Array,n*3),tone=take(Uint8Array,n),bone=take(Uint8Array,n*4),weight=take(Uint8Array,n*4),index=take(Uint16Array,m);
    const geo=new T.BufferGeometry(),shade=new Float32Array(n*3);
    // Folds pick up warm light from the leather around them.
    for(let i=0;i<n;i++){const v=tone[i]/255;shade[3*i]=v**1.0;shade[3*i+1]=v**1.12;shade[3*i+2]=v**1.2;}
    geo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(p,v=>v/1000),3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(Float32Array.from(q,v=>v/127),3));
    geo.setAttribute('color',new T.Float32BufferAttribute(shade,3));
    geo.setAttribute('skinIndex',new T.BufferAttribute(bone,4));
    geo.setAttribute('skinWeight',new T.BufferAttribute(weight,4,true));
    geo.setIndex(new T.BufferAttribute(index,1));
    return {geo,joints,count:m/3};
  })();
  const across=new T.Vector3(.615,.28,-.695).normalize();
  // Finger bends in radians: [knuckle, middle, tip, spread] from index to
  // little finger, then the thumb's three joints.
  const grips={
    rest:[.22,.34,.20,-.3, .30,.42,.25,-.1, .38,.48,.28,-.1, .46,.50,.30,-.4, .22,.18,.16],
    open:[-.03,.13,.07,.86, .01,.14,.07,.83, .06,.18,.10,.90, .12,.22,.13,.94, -.22,-.04,.0],
    hold:[.36,.52,.34,.3, .42,.56,.36,.2, .46,.58,.38,.1, .50,.56,.36,0, .30,.28,.26],
    rest_on:[.56,.66,.40,-.3, .58,.70,.42,-.1, .62,.72,.44,-.1, .68,.70,.42,-.5, .30,.30,.20],
    kiss:[.12,.22,.14,-.8, .14,.24,.15,-.3, .18,.28,.18,-.5, .24,.32,.2,-1, .32,.2,.12],
    cup:[.10,.34,.24,.7, .10,.34,.24,.6, .14,.36,.24,.6, .2,.36,.24,.7, .05,.12,.1]
  };
  function makeHand(parent,s) {
    const mirror=joint(parent,'Glove'),turn=joint(mirror,'Wrist',0,.6,0);
    mirror.scale.set(-s*1.18,1.15,1.19);
    const mesh=new T.SkinnedMesh(skinned.geo,leather),bones=[];
    const J=i=>new T.Vector3(...skinned.joints.subarray(3*i,3*i+3));
    for(let i=0;i<16;i++){
      const b=new T.Bone(),up=!i?null:(i-1)%3?bones[i-1]:bones[0];
      b.position.copy(J(i));if(up&&up!==bones[0])b.position.sub(J(i-1));
      (up||mesh).add(b);bones.push(b);
    }
    mesh.updateMatrixWorld(true);mesh.bind(new T.Skeleton(bones));mesh.frustumCulled=false;turn.add(mesh);
    triangles+=skinned.count;calls++;
    // Each finger bends in its own direction: across the line of its bones.
    const axes=[0,1,2,3].map(f=>{const d=J(3*f+2).sub(J(3*f+1)).normalize();return {bend:new T.Vector3(-d.y,d.x,0).normalize(),fan:Math.sign(d.x)*Math.min(.2,Math.abs(d.x))};});
    const now=grips.rest.slice(),z=new T.Vector3(0,0,1),q=new T.Quaternion();
    return {turn,mesh,wiggle:0,pose(name,rate,t=0){
      const want=grips[name];
      for(let i=0;i<now.length;i++)now[i]+=(want[i]-now[i])*rate;
      for(let f=0;f<4;f++){
        const wave=this.wiggle*sin(t*7.5-f*.75);
        for(let i=0;i<3;i++)bones[1+3*f+i].quaternion.setFromAxisAngle(axes[f].bend,now[4*f+i]+wave*(i?.16:.10)+.02*sin(t*1.3+f));
        bones[1+3*f].quaternion.premultiply(q.setFromAxisAngle(z,(now[4*f+3]-1)*axes[f].fan*.8));
      }
      for(let i=0;i<3;i++)bones[13+i].quaternion.setFromAxisAngle(across,now[16+i]+.02*sin(t*1.1));
    }};
  }
  const head=joint(body,'Head',0,33,6);
  // Tefa's portrait uses its own 1254-square UV space. The red cap tail
  // and pompom pivot independently of the brows and cheek surface.
  const cap=cloth.clone();cap.map=likeness;
  const capHair=strands(1.15,.4,.26);
  capHair.map=beardHair.map=puff.map=likeness;
  function face(x,y){
    const hill=(u,v,w,h)=>Math.exp(-(((x-u)/w)**2+((y-v)/h)**2));
    return 3.5*hill(579,663,79,56)+1.6*hill(575,578,47,100)
      +1.15*(hill(377,659,94,71)+hill(773,655,94,71))
      +1.7*hill(577,742,210,42)-hill(460,562,68,42)-hill(692,553,68,42);
  }
  loft(head,[
    [7,636,665,1,-2],[39,539,720,6,-2],[105,446,798,11,-1],
    [187,348,842,14,0],[282,251,890,16,1],[366,217,920,17,1],
    [462,212,926,16,0],[549,198,939,15,0],[605,209,937,15,1],
    [676,279,902,15,1],[728,272,884,15,2],[806,250,914,14,4],
    [932,244,933,13,7],[1054,264,903,11,10],[1149,332,798,8,14],
    [1214,419,733,5,17],[1245,507,646,2,19],[1251,562,593,.4,19]
  ],574,.047,28,skin,face,.095,beardHair,10,80);
  const hat=joint(head,'Cap',0,0,-2);
  loft(hat,[[15,634,680,1,0],[100,692,804,5,0],[215,799,923,7,0],[399,889,1004,6,0],[575,922,1058,5,0],[671,993,1053,2,0]],574,.047,28,cap,null,.17,capHair,9);
  const tassel=joint(hat,'Pompom');
  loft(tassel,[[650,1021,1085,2,.5],[690,950,1145,4,.5],[773,921,1178,6,.5],[845,947,1151,5,.5],[895,1015,1087,1,.5]],574,.047,28,cap,null,.17,puff,9);
  const coat=[
    [36,884,969,6,-1],[52,844,1011,13,-1],[75,796,1065,17,0],[99,781,1074,19,1],
    [162,784,1073,23,2],[209,786,1070,25,3],[242,789,1070,26,3],[254,791,1067,25,3],
    [300,788,1067,26,3],[311,787,1073,26.3,3],[369,758,1097,27.5,2],[434,739,1117,28,1],
    [475,732,1124,28,0],[493,712,1145,29,0],[530,701,1154,30,0],[550,711,1145,27,0],
    [566,739,1119,22,0],[580,776,1082,14,0],[587,910,942,1,0]
  ];
  loft(body,coat,928,.172,26,velvetCoat,(u,v)=>1.4*Math.exp(-(((u-928)/52)**6+((v-288)/47)**6)),.17,coatFur);
  const legs=[],arms=[];
  for(const s of [-1,1]) {
    const key=s>0?'Left':'Right';
    const leg=joint(hips,key+'Thigh',s*15,-6);
    const knee=joint(leg,key+'Knee',0,-42);
    const foot=joint(knee,key+'Foot',0,-46);
    foot.scale.x=1.17;leg.scale.x=1.08;
    legs.push({leg,knee,foot});
    const legRows=[[650,787,918,10,0],[772,785,915,11,0],[832,791,908,10,0],[899,783,902,10,0],[961,781,895,9,0],[975,793,885,7,0]];
    const bootRows=[[966,790,892,8,0],[996,796,889,8.1,0],[1044,801,884,8,0],[1114,808,882,7,0],[1150,808,884,9,1],[1182,801,884,13,5],[1208,795,889,15,7],[1234,792,889,15,7],[1237,843,845,.3,7]];
    const mirror=rows=>s<0?rows:rows.map(([v,l,r,d,z])=>[v,1850-r,1850-l,d,z]);
    const cx=s<0?844:1006;
    loft(leg,mirror(legRows),cx,.15,1237*.15-88,velvetCoat);
    loft(foot,mirror(bootRows),cx,.15,1237*.15,boot);
    foot.rotation.y=s*.12;
    const upper=joint(body,key+'Arm',s*23.5,6,0),fore=joint(upper,key+'Elbow',0,-30);
    const hand=joint(fore,key+'Hand',0,-26);
    arms.push({side:s,upper,fore,hand});
    // Overlapping rounded ends keep elbows covered throughout the wave.
    loft(upper,[[645,310,311,.1,0],[647,304,317,1,0],[658,278,346,6,0],[686,253,377,9,0],[729,243,385,11,0],[829,245,373,10.4,0],[890,248,372,10,0],[919,252,365,9,0],[945,270,349,6,0],[957,301,318,1,0]],309,.153,110.5,velvetCoat);
    // Cloth and fur are a little slimmer than painted, so the hand suits the arm.
    const sleeve=joint(fore,key+'Sleeve');sleeve.scale.set(.86,1,.86);
    // The cuff is its own part, so it can be laid over a guest with the glove.
    const trimmed=joint(sleeve,key+'Cuff'),wristband=[235.5,379.5,10.8,0];
    loft(sleeve,[[815,300,318,2,0],[833,260,361,8,0],[869,247,371,10,0],[923,248,366,10,0],[963,245,367,10,0],[979,...wristband]],309,.145,127,velvetCoat);
    loft(trimmed,[[979,...wristband],[983,233,383,11,0],[1009,227,390,12,0],[1046,231,383,12,0,1040],[1058,252,366,10,0,1034],[1061,290,325,3,0,1028]],309,.145,127,velvetCoat,null,.17,coatFur);
    arms.at(-1).glove=makeHand(hand,s);arms.at(-1).cuff=trimmed;
  }
  const present=joint(root,'Surprise');
  const wrapPaper=new T.MeshPhysicalMaterial({specularIntensity:0.3,color:0x007a64,roughness:.36});
  const foil=new T.MeshStandardMaterial({color:0xffc338,metalness:.25,roughness:.23});
  function parcelPart(geo,mat,x,y,z,tilt=0){
    const item=new T.Mesh(geo,mat);
    item.position.set(x,y,z); item.rotation.z=tilt;
    present.add(item); triangles+=geo.index.count/3; calls++;
  }
  parcelPart(new T.BoxGeometry(20,18,20),wrapPaper,0,0,0);
  parcelPart(new T.BoxGeometry(21,4,21),wrapPaper,0,7,0);
  parcelPart(new T.BoxGeometry(3.5,18.4,21.3),foil,0,0,0);
  parcelPart(new T.BoxGeometry(21.3,18.4,3.5),foil,0,0,0);
  for(const s of [-1,1]) parcelPart(new T.TorusGeometry(3.2,1,8,22),foil,s*3.15,12,0,s*.4);
  const velvet=new T.MeshStandardMaterial({color:0x800e16,roughness:.97});
  const knees=legs.map(({knee})=>{
    const cushion=new T.Mesh(new T.SphereGeometry(9.4,24,16),velvet);
    cushion.position.set(0,-.25,-.7);
    knee.add(cushion); calls++;triangles+=cushion.geometry.index.count/3;
    return cushion;
  });
  const seat=joint(root,'Gift seat',0,21,4);
  for(const part of present.children.slice(0,4)) seat.add(part.clone());
  const band=new T.Mesh(new T.BoxGeometry(21.12,.45,21.12),foil);
  band.position.y=5;seat.add(band);
  seat.scale.set(3.4,2.32,2.56);
  seat.rotation.y=-.17;
  calls+=5; triangles+=60;
  // Raised buttons over the painted ones.
  const brass=new T.MeshStandardMaterial({color:0xf4bf68,metalness:.55,roughness:.24});
  function detail(parent,geo,x,y,z,angle=0) {
    const mesh=new T.Mesh(geo,brass);mesh.position.set(x,y,z);mesh.rotation.y=angle;
    parent.add(mesh);calls++;triangles+=geo.index.count/3;return mesh;
  }
  for(const [y,z] of [[6.65,22.7],[-4.1,26.6],[-15.2,29.3]])
    detail(body,new T.SphereGeometry(1.5,18,12),.4,y,z);
  // Raised buckle and prong. A thin inset behind the bevel darkens the rim.
  const edging=[];
  function trim(parent,geos){
    const merged=T.mergeGeometries(geos);
    detail(parent,merged,0,0,0);
    geos.forEach(part=>part.dispose());
  }
  for(const side of [-1,1]){
    edging.push(new T.BoxGeometry(.82,10.2,1.15).translate(side*6.2,-23.6,30.82));
    edging.push(new T.BoxGeometry(13.1,.88,1.15).translate(0,-23.6+side*5.25,30.82));
  }
  edging.push(new T.BoxGeometry(7.7,.48,.73).translate(-2.55,-23.6,31.45));
  trim(body,edging);
  // Braided gold piping above the ivory cuffs, attached to the elbow rig.
  for(const {fore} of arms){
    const braid=[];
    for(const y of [-10.85,-12.5]){
      braid.push(new T.TorusGeometry(8.62,.22,6,48).rotateX(Math.PI/2).translate(0,y,0));
    }
    const points=Array.from({length:80},(_,i)=>{
      const a=i*pi/40;
      return new T.Vector3(8.66*cos(a),-11.66+.58*sin(a*16),8.66*sin(a));
    });
    braid.push(new T.TubeGeometry(new T.CatmullRomCurve3(points,true),112,.19,5,true));
    trim(fore,braid);
  }
  // A heavy hat tip on a soft cap: a damped spring pulled by the head.
  const swing={x:0,y:0,vx:0,vy:0,t:0,lean:0};
  const chance=(slot,k)=>{const v=Math.sin(slot*127.1+k*311.7)*43758.5;return v-Math.floor(v);};
  const blinkAt=t=>{
    // One or two quick blinks in every slot of 3.4 seconds, never on a beat.
    const slot=Math.floor(t/3.4);
    const one=at=>{const d=t-slot*3.4-at;return d<0||d>.26?0:d<.08?d/.08:d<.13?1:1-(d-.13)/.13;};
    const first=.3+chance(slot,1)*2.4;return Math.max(one(first),chance(slot,2)>.72?one(first+.32):0);
  };
  // Every expression in the same order: lips shut, jaw, purse, smile, cheeks,
  // left brow, right brow, wide eyes, left lid, right lid.
  const faces={
    grin:  [0,0,0,.25,.25, .05,.05,0, 0,0],
    warm:  [1,0,.06,.80,.40, .15,.15,.10, .08,.08],
    calm:  [1,0,.16,-.30,0, 0,0,.18, .02,.02],
    laugh: [0,17,0,.80,1, .45,.45,0, .52,.52],
    wink:  [.55,0,.05,.90,.55, -.10,.85,.20, 1,0],
    brow:  [.9,0,.08,.45,.10, -.25,1.15,.15, .16,0],
    wow:   [0,24,.42,-.55,0, 1.10,1.10,1, 0,0],
    kiss:  [1,0,1,-.35,.15, .30,.30,0, .88,.88],
    shy:   [1,0,.05,.80,.75, .35,.35,0, .42,.42]
  };
  const mien=faces.grin.slice();let moment=0;
  // He changes his face every few seconds by himself. Tricks and the guest's
  // own expression take over, and nothing ever snaps from one to the next.
  function express(real,cue,still,extra) {
    const slot=Math.floor(real/2.9),into=real-slot*2.9,r=chance(slot,5);
    let name=cue;
    if(!name){
      name=r<.30?'warm':r<.56?'grin':r<.70?'laugh':r<.80?'wink':r<.89?'brow':r<.95?'shy':'wow';
      if(name==='wink'&&into>.85)name='warm';
      if(name==='wow'&&into>1.1)name='grin';
    }
    // For a saved photo: a full smile with the eyes open.
    if(still&&!cue)name='grin';
    const want=faces[name],dt=clamp((real-moment)*4)/4,go=real<moment||real-moment>1?1:1-Math.exp(-dt*(name==='wink'?17:10));moment=real;
    for(let i=0;i<want.length;i++)mien[i]+=(want[i]-mien[i])*go;
    const blink=still?0:blinkAt(real),lid=v=>Math.max(still&&!cue?Math.min(v,.1):v,blink);
    life.mouth.value.setRGB(clamp(mien[0]),Math.max(0,mien[1]+extra),mien[2]);
    life.cheek.value.set(mien[3],mien[4]+extra*.04);
    life.brows.value.set(mien[5],mien[6],mien[7]);
    life.lids.value.set(clamp(lid(mien[8])),clamp(lid(mien[9])));
    return {name,joy:clamp(mien[1]/17)*clamp(mien[4])};
  }
  // options: view {x,y,s} is the square of the scene to draw, in centimetres.
  // gaze [x,y] is where the guest's face is seen from Santa's, -1 to 1.
  // near 0..1 is a shoulder-to-shoulder selfie, outer waves the free hand.
  // touch {inner,outer} are shoulders [x,y] for his hands, in centimetres.
  // greet 0..1 waves the free hand while the other arm hugs.
  // mood names an expression to hold, for example to answer the guest's own.
  // still is a photo: eyes open and a full smile.
  // laugh 0..1 joins in when the guest laughs. push tugs at the hat tip.
  function render(mode,t,yaw=0,contact=1,{view,gaze=[0,0],near=0,outer=false,laugh=0,light,push=[0,0],reach:touch=null,greet=0,mood:answer='',still=false,clock:real=t}={}) {

    mood(light);
    const v=view||{x:0,y:100,s:220};
    camera.left=v.x-v.s/2;camera.right=v.x+v.s/2;camera.top=v.y+v.s/2;camera.bottom=v.y-v.s/2;camera.updateProjectionMatrix();
    // Fine strands only read when Santa is large in the picture.
    const coats=Math.min(full,v.s>150?6:v.s>80?10:layers);life.span.value=1/coats;
    // Strands thinner than three pixels turn into speckles, so draw them thicker.
    const dense=renderer.domElement.width/v.s;life.coarse.value=dense<11?.55:1;
    for(const f of furs)f.geometry.instanceCount=coats;
    const sit=mode==='sit', peek=mode==='behind';
    seat.visible=sit;
    for(const knee of knees)knee.visible=sit;
    const hello=(1-cos(2*pi*(t%4)/4))*.5;
    const lean=peek ? .075*sin(t*pi/2) : 0;
    const gift=mode==='gift', clock=t%2.4;
    const throwUp=gift?clamp((clock-.31)/.42)*clamp((1.6-clock)/.6):0;
    const windup=gift?sin(pi*clamp(clock/.55)):0;
    present.visible=gift && clock<1.27;
    const dance=mode==='dance', magic=mode==='snow', love=mode==='hearts';
    const phase=clamp(t/3.2);
    const envelope=sin(pi*phase);
    const groove=dance?sin(phase*8*pi)*envelope:0;
    const liftUp=magic?clamp((phase-.06)*4)*clamp((1-phase)*3):0;
    const kiss=love?clamp(phase*5)*clamp((.53-phase)*6):0;
    const greeting=mode==='wave', hug=mode==='hug';
    const wave=greeting ? clamp(2.3-Math.abs((t%5)-1.45)*1.5) : mode==='giant'?.85:0;
    const squeeze=hug?contact*(.94+.06*cos(t*2.6)):0;
    const reach=hug?squeeze:greeting?1-wave:0;
    const running=mode==='run', walking=mode==='walk'||running;
    const stride=walking?sin(t*pi*(running?2:1)):0;
    const fall=mode==='death'?clamp(t/1.6):0;
    const recoil=sin(pi*clamp(t));
    root.rotation.set(-fall*1.42,yaw,mode==='dodge'?recoil*.24:0);
    hips.position.y=94+Math.abs(stride)*3;
    body.rotation.x=mode==='hit'?-recoil*.34:sin(t*2)*.012;
    body.rotation.y=sit?.12:hug?.10*squeeze:stride*.065;
    body.scale.set(1+.005*sin(t*2),1+.006*sin(t*2),1+.014*sin(t*2));
    tassel.position.x=.6*sin(t*2.1)+stride*1.2;
    tassel.position.y=.35*cos(t*2.1)+Math.abs(stride)*.75;
    // A lifelike head for his frame. The portrait was drawn a little larger.
    head.scale.setScalar(.87);
    // Side by side in a selfie he already leans in, so the hug adds less.
    const tip=1-.8*near;
    body.rotation.z=hug?-.078*squeeze*tip:sin(t*1.5)*.014;
    head.rotation.set(.02*sin(t*2.5),(hug?.19:-.08)*reach*tip+.055*sin(t*1.6),-.14*reach*tip+.03*cos(t*2));
    // A planted step and alternating arms, a two-handed snow spell,
    // and a kiss blown from the glove to the camera.
    hips.position.x=groove*4;body.position.y=40;
    if(peek){
      body.rotation.z=lean;
      head.rotation.z=-lean*1.6;
      head.rotation.x=.08*sin(t*pi);
    }
    if(sit) {
      hips.position.y=55.9;
      body.rotation.x=.09+.018*sin(t*pi);
      head.rotation.set(-.06,.13*sin(t*pi/2),.053*cos(t*pi/2));
    }
    if(dance){
      hips.position.y-=3*groove*groove;
      body.rotation.z=groove*.15;
      body.rotation.y=groove*.18;
      head.rotation.z=-groove*.22;
      head.rotation.x=.08*sin(phase*16*pi)*envelope;
    }
    if(magic)head.rotation.x=-liftUp*.27;
    if(love)head.rotation.set(.1*kiss,-.12*kiss,.14*envelope);
    if(gift){
      head.rotation.x=-throwUp*.24;
      head.rotation.y=.24*throwUp;
      body.rotation.z=.08*windup-.08*throwUp;
    }
    hat.rotation.z=.034*sin(t*2.3);
    // Ho ho ho: every ten seconds or so, or whenever the guest is laughing.
    const social=!walking&&!(peek&&!touch)&&mode!=='hit'&&mode!=='death'&&mode!=='dodge';
    // What each trick feels like, before his own mood and the guest's.
    const cue=love?(phase<.45?'kiss':phase<.8?'shy':'warm'):gift?(clock<.62?'brow':clock<1.35?'wow':'laugh'):magic?(phase<.3?'wow':'grin'):
      dance?'laugh':mode==='hit'?'wow':answer||(laugh>.3?'laugh':'');
    const now_=express(real,cue,still,0),joy=now_.name==='laugh'?now_.joy:0,ho=still?0:joy*Math.max(0,sin(real*19));
    life.mouth.value.g+=ho*9;
    body.position.y=40+ho*.55;body.rotation.x-=joy*.03;head.rotation.x-=joy*.07+ho*.025;head.rotation.z+=joy*.035*sin(real*5);
    // The head goes with the face: a tilt for a wink, back for a surprise.
    head.rotation.z+=(mien[9]-mien[8])*.07+(mien[6]-mien[5])*.03;head.rotation.x-=mien[7]*.05;head.rotation.y+=(mien[6]-mien[5])*.04;
    const calm=social&&!gift&&!dance&&!magic&&!love;
    if(calm){
      // Look at the guest, with a glance at the camera now and then.
      const glance=clamp(((real*.21)%1-.62)*12)*clamp((1-(real*.21)%1)*12),k=1-glance;
      life.gaze.value.x+=((gaze[0]*k*4.2+(1-k)*-yaw*2)-life.gaze.value.x)*.35;
      head.rotation.y+=gaze[0]*k*.26;head.rotation.x+=gaze[1]*k*.16;
      if(near){
        // Cheek to cheek: lean towards the guest and sway a little.
        const sway=sin(real*.8)*.5+sin(real*1.7)*.2;
        body.rotation.z-=near*(.045+.02*sway);head.rotation.z-=near*(.085+.035*sway);head.position.y=33+near*.6*sin(real*1.3);
      } else head.position.y=33;
    } else {life.gaze.value.x*=.8;head.position.y=33;}
    {
      const dt=clamp((real-swing.t)*10)/10;swing.t=real;
      const leanNow=head.rotation.z+body.rotation.z;
      const pull=(leanNow-swing.lean)*26+push[0]*60;swing.lean=leanNow;
      for(let i=0;i<4;i++){
        const h=dt/4;
        swing.vx+=(-70*swing.x-6.5*swing.vx)*h-pull*.9/4;swing.vy+=(-90*swing.y-7*swing.vy)*h-(ho*.4+push[1]*40)/4;
        swing.x+=swing.vx*h;swing.y+=swing.vy*h;
      }
      swing.x=Math.max(-5,Math.min(5,swing.x));swing.y=Math.max(-3,Math.min(3,swing.y));
      tassel.position.x+=swing.x;tassel.position.y+=swing.y-Math.abs(swing.x)*.12;
      life.wind.value.set(-swing.x*.10+.10*sin(real*1.9),-swing.y*.08);
    }
    for (let i=0;i<2;i++){
      const {side:s,upper,fore,hand}=arms[i], {leg,knee,foot}=legs[i];
      const lift=s>0?wave:0, invite=hug&&s<0?0:reach, wrap=hug&&s>0;
      upper.rotation.set((running?.83:.42)*stride*s-.18+invite*.1,0,s*(.28+lift*(mode==='giant'?.65:1.02)+invite*1.16));
      fore.rotation.set(-.38+.23*lift+.3*invite-(mode==='primary-attack'?recoil:0),0,
        s*(lift*((mode==='giant'?2.14:1.47)+.32*sin(t*7))+invite*(wrap?.54:.14)));
      hand.rotation.set(.04,0,s*(lift*.41*sin(t*7)-.16*invite));
      upper.position.z=0;
      if((greeting && outer) || (greet>0 && s<0)) {
        // Wave with the free hand, clear of the guest's head.
        const up=s<0?(greet>0?greet:wave):0,rest=1-up;
        upper.rotation.set(-.18-.25*up,0,s*(.24+.16*up));
        fore.rotation.set(-.38+.2*up,0,s*(up*(2.36+.24*sin(t*7))+.05*rest));
        hand.rotation.set(.04,0,s*(up*.34*sin(t*7-.5)));
        if(near){
          upper.rotation.set(-.18-.78*up,0,s*(.24-.36*up));
          fore.rotation.set(-.38+1.3*up,0,s*(up*(2.98+.16*sin(t*7))+.05*rest));
          hand.rotation.set(.04,0,s*(up*(-.05+.3*sin(t*7-.5))));
        }
      }
      // Bend the forearm away from the lens and rest the wrist behind the
      // guest's back. The hand stays attached to the elbow at its bind length.
      if(wrap) {
        upper.rotation.set(.08,.14,.34+1.42*squeeze);
        fore.rotation.set(-.28-.49*squeeze,0,-.54*squeeze);
        hand.rotation.set(.22,-.14,-1.05*squeeze);
      }
      if(gift && s>0) {
        upper.rotation.set(-.34,0,.73+.46*throwUp-.15*windup);
        fore.rotation.set(-.23,0,1.22+.18*throwUp-.35*windup);
        hand.rotation.set(-.24,0,-.46);
      }
      leg.rotation.x=-s*stride*(running?.75:.45);
      knee.rotation.x=Math.max(0,-stride*s)*(running?1.1:.53);
      leg.rotation.z=-.075*groove;
      if(sit) {
        // Fold the thighs forward and counter-rotate the knees so both
        // soles stay planted. The outer arm lifts into a seated wave.
        leg.rotation.x=-1.47; knee.rotation.x=1.34;
        const greet=s<0 ? hello*hello : 0;
        upper.rotation.set(-.53+.33*greet,0,s*(.23+.97*greet));
        fore.rotation.set(-.65+.43*greet,s*.12,s*(-.58+2.28*greet+.25*greet*sin(t*pi*3)));
        hand.rotation.x=.54*(1-greet);
        hand.rotation.z=s*.32*sin(t*pi*3)*greet;
      }
      if(peek){
        const lift=.5+.5*sin(t*pi/2+s*pi/2);
        upper.rotation.set(-.3,0,s*(.97+.3*lift));
        fore.rotation.set(-.21,0,s*(1.13+.56*lift+.2*sin(t*pi*3)));
        hand.rotation.z=s*.29*cos(t*pi*3);
      }
      if(dance){
        const push=Math.max(0,groove*s);
        upper.rotation.set(-.4,0,s*(.36+envelope*.72+.64*groove*s));
        fore.rotation.set(-.55,0,s*(1+.72*groove*s));
        leg.rotation.x=-.38*push;
        knee.rotation.x=.51*push;
      }
      if(magic){
        upper.rotation.set(-.3,0,s*(.32+1.32*liftUp));
        fore.rotation.set(-.34,0,s*(.34+1.01*liftUp+.18*sin(t*8)*envelope));
        hand.rotation.z=s*.22*sin(t*10)*envelope;
      }
      if(love && s>0){
        // Glove to the lips, then an open palm sends the kiss on its way.
        upper.rotation.set(-.18-.78*kiss,0,.26+.42*envelope-.12*kiss);
        fore.rotation.set(-.38+1.15*kiss,0,.2+1.3*envelope+1.95*kiss);
        hand.rotation.set(.04,0,-.1*envelope+.22*kiss);
      }
      foot.rotation.y=s*.18;
    }
    // Rest a wrist exactly on a point of the guest: two bones, one elbow. The
    // far arm goes round behind them. The near one crosses Santa's own chest.
    holding.fill(false);
    if(touch){
      root.updateMatrixWorld(true);
      for(const {side:s,upper,fore,hand} of arms){
        const goal=touch[s>0?'inner':'outer'];if(!goal)continue;
        // The elbow stays low and behind: at the guest's back for the arm round
        // them, under the shoulder for the near one. The sleeve then runs
        // straight from Santa to the hand instead of sticking up beside a face.
        const p=body.worldToLocal(new T.Vector3(goal[0],goal[1],0)),cross=s*p.x<17,k=contact;
        const to=aim.set(p.x-s*23.5,p.y-6,cross?33:3),far=to.length();if(far>61)continue;
        const d=Math.max(12,Math.min(55.4,far));to.normalize();
        const run=(900+d*d-676)/(2*d),rise=Math.sqrt(Math.max(0,900-run*run));
        knee.set(...(cross?[s*.85,-1,.35]:mode==='behind'?[s*.08,.1,-1]:[0,-1,-.30]));knee.addScaledVector(to,-knee.dot(to)).normalize();
        const elbow=knee.multiplyScalar(rise).addScaledVector(to,run),wrist=to.multiplyScalar(d).sub(elbow).normalize();
        bent.setFromUnitVectors(down,elbow.normalize());
        upper.quaternion.setFromEuler(tilt.set(-.18,0,s*.28,'XYZ')).slerp(bent,k);
        bent.setFromUnitVectors(down,wrist.applyQuaternion(level.copy(bent).invert()));
        fore.quaternion.setFromEuler(tilt.set(-.38,0,0,'XYZ')).slerp(bent,k);
        // The palm lies on top of the shoulder and points at the camera, tilted
        // with the slope, so only the fingers show, folded over the front.
        fore.updateWorldMatrix(true,false);
        fore.getWorldQuaternion(level).invert();
        lay.setFromEuler(tilt.set(-1.22,s*-.12,s*-.20,'ZYX'));
        hand.quaternion.slerpQuaternions(hand.quaternion.setFromEuler(tilt.set(.04,0,0,'XYZ')).clone(),level.multiply(lay),k);
        holding[s>0?1:0]=far<58;over[s>0?1:0]=cross||mode==='behind';
      }
    }
    // Hands: what the fingers do and which way the palm looks.
    const ease=clamp((real-(render.was??real-1))*9);render.was=real;
    for(const {side:s,glove} of arms){
      const inner=s>0,held=holding[inner?1:0],busy=held?0:!inner&&greet?greet:greeting&&(outer?!inner:inner)?wave:mode==='giant'&&inner?1:sit&&!inner?hello*hello:peek?1:0;
      const name=held?'rest_on':busy>.35?'open':gift&&inner?(clock>.72?'open':'cup'):dance?'hold':magic?'open':love&&inner?(phase<.42?'kiss':phase<.86?'cup':'rest'):hug&&inner?'rest_on':sit&&inner?'rest_on':'rest';
      // 0 shows the back of the hand, PI the palm. Hanging hands turn thumb-forward.
      const face=held?-1.05*(1-contact):busy>.02?-1.05+(pi+1.05-.12)*clamp(busy*1.6):gift&&inner?pi-.3:magic?-1.05+(pi+.95)*liftUp:love&&inner?-1.05+1.15*clamp(phase*5)+(pi-.55)*clamp((phase-.42)*7)*clamp((1-phase)*6):dance?-.5:hug&&inner?-1.05+1.05*squeeze:sit?-.35:-1.05;
      glove.wiggle+=((busy>.6?1:magic?.8*liftUp:0)-glove.wiggle)*ease;
      glove.turn.rotation.y+=(face-glove.turn.rotation.y)*Math.min(1,ease*1.6);
      glove.pose(name,ease,real);
    }
    if(present.visible){
      const flight=clamp((clock-.6)/.67);
      const palm=arms[1].hand.localToWorld(new T.Vector3(0,-9,0));
      root.worldToLocal(palm);
      present.position.set(palm.x*(1-flight)+51*flight,palm.y+17+(182-palm.y-17)*flight+84*flight*(1-flight),palm.z+5);
      present.rotation.set(.08+flight*3,.46+flight*5,.09+flight*4);
      present.scale.setScalar(clamp(clock*6)*clamp((1.27-clock)*10));
    }
    renderer.render(scene,camera);
    return renderer.domElement;
  }
  function dispose() {
    scene.traverse(n=>n.geometry?.dispose());
    brass.dispose();leather.dispose();velvetCoat.dispose();skin.dispose();coatFur.dispose();beardHair.dispose();puff.dispose();velvet.dispose();cloth.dispose();boot.dispose();wrapPaper.dispose();foil.dispose();
    likeness.dispose();cap.dispose();capHair.dispose();atlas.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
  // Only the gloves and cuffs that rest on a guest, to lay over their shoulders.
  const solo=[],level=new T.Quaternion(),lay=new T.Quaternion(),bent=new T.Quaternion(),tilt=root.rotation.clone();
  const aim=new T.Vector3(),knee=new T.Vector3(),down=new T.Vector3(0,-1,0);
  function gloveOnly() {
    solo.length=0;
    const shown=arms.filter(a=>holding[a.side>0?1:0]).flatMap(a=>over[a.side>0?1:0]?[a.glove.mesh,...a.cuff.children]:[a.glove.mesh]);
    scene.traverse(n=>{if(n.isMesh&&n.visible&&!shown.includes(n)){solo.push(n);n.visible=false;}});
    renderer.render(scene,camera);for(const n of solo)n.visible=true;
    return renderer.domElement;
  }
  return {render,dispose,triangles,calls,canvas:renderer.domElement,glove:gloveOnly,get holding(){return holding[0]||holding[1];},
    // One larger render for a saved photo, then back to the live size.
    size(n){if(renderer.domElement.width!==n)renderer.setSize(n,n,false);},
    // Ask for less work on a slow phone. False when nothing is left to save.
    ease(){if(full===4)return false;full=full===layers?7:4;const n=full===7?640:512;renderer.setSize(n,n,false);return true;}};
}
