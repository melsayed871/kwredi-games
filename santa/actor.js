// Papa Noël. Centimetres, Y up, +Z facing camera, rigid joints. Cross sections
// specify the scanline, left/right UV boundaries, depth radius and Z offset.
import * as T from './engine.js?v=37';
const pi=Math.PI, sin=Math.sin, cos=Math.cos;
const clamp=n=>Math.max(0,Math.min(1,n));
export async function createNoel(resolution=640) {
  const art=new Image();
  art.src=new URL('noel.png',import.meta.url);
  await art.decode();
  const atlas=new T.CanvasTexture(art);
  atlas.anisotropy=4;
  atlas.colorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-110,110,210,-10,1,800);
  camera.position.z=400;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  renderer.setSize(resolution,resolution,false);
  scene.add(new T.HemisphereLight(0xfffaff,0xe0c6c9,2.06));
  function light(color,power,x,y,z) {
    const l=new T.DirectionalLight(color,power); l.position.set(x,y,z); scene.add(l);
  }
  light(0xffecd8,1.27,-4,6,5);light(0xe1efff,.66,5,2,2);light(0xffedd6,2.6,1,3,-4);
  const cloth=new T.MeshPhysicalMaterial({specularIntensity:0.3,map:atlas,roughness:.93,alphaTest:.38,side:T.DoubleSide,vertexColors:true});
  const boot=cloth.clone();boot.roughness=.48;
  const velvetCoat=cloth.clone();
  velvetCoat.bumpMap=atlas;velvetCoat.bumpScale=.22;velvetCoat.roughness=.84;
  function joint(parent,name,x=0,y=0,z=0){
    const n=new T.Group(); n.name=name;n.position.set(x,y,z);parent.add(n);return n;
  }
  const root=joint(scene,'Root'),hips=joint(root,'Hips',0,94),body=joint(hips,'Back',0,40);
  let triangles=0,calls=0;
  function loft(parent,rows,cx,scale,offset,material=cloth,relief=null,back=.17) {
    const xyz=[],uv=[],index=[],color=[],n=48;
    // Curved cross-sections with a separate rear UV strip. Avoid repeating
    // facial features, front embroidery or the belt buckle on the back.
    const rings=[];
    rows.forEach((r,i)=>{
      if(i){
        const a=rows[i-1], steps=Math.ceil((r[0]-a[0])/9);
        for(let j=1;j<steps;j++) rings.push(r.map((v,k)=>a[k]+(v-a[k])*j/steps));
      }
      rings.push(r);
    });
    for(let i=0;i<rings.length;i++) {
      const [v,l,r,depth,center=0]=rings[i];
      for(let j=0;j<=n;j++){
        const theta=2*pi*j/n-pi/2,u=sin(theta),f=cos(theta);
        const src=l+(r-l)*(.5+.5*u);
        const x=(src-cx)*scale, y=offset-v*scale;
        let z=center+depth*f;
        if(relief && f>0)z+=relief(src,v)*f;
        xyz.push(x,y,z);
        const q=f>=-.001?src:l+(r-l)*(back+.11*u);
        uv.push(q/art.width,1-v/art.height);
        const shade=.84+.16*Math.max(f,0);
        color.push(shade,shade,shade);
        if(i && j){
          const a=i*(n+1)+j;
          index.push(a-n-2,a-1,a,a-n-2,a,a-n-1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    geo.setIndex(index);geo.computeVertexNormals();
    parent.add(new T.Mesh(geo,material));
    triangles+=index.length/3;calls++;
  }
  const head=joint(body,'Head',0,33,6);
  // Cheeks, bridge, tip of the nose, moustache, and the projecting beard.
  function face(x,y) {
    const hill=(u,v,w,h)=>Math.exp(-(((x-u)/w)**2+((y-v)/h)**2));
    return 3.7*hill(342,257,30,35)+1.5*hill(342,226,18,51)+
      1.65*(hill(270,255,42,36)+hill(412,255,42,36))+1.6*hill(340,304,105,24)
      -.9*(hill(293,206,28,18)+hill(387,206,28,18));
  }
  loft(head,[
    [9,289,306,.3,-2],[22,249,355,6,-2],[42,217,401,11,-2],[72,192,437,14,-2],
    [105,176,474,16,-1],[147,166,487,17,0],[176,166,488,16,0],[210,177,493,15,0],
    [240,168,517,15,.5],[277,167,519,15,1.4],[307,155,520,15,3],[341,170,515,14,5],
    [369,157,515,13,8],[402,162,502,12,12],[434,183,498,10,16],[460,191,485,8,20],
    [489,211,459,6.8,22],[521,250,423,5,24],[550,295,388,3.5,25],[585,341,345,.3,25]
  ],341,.103,28,cloth,face,.135);
  const hat=joint(head,'Cap',0,0,-2);
  loft(hat,[[18,257,290,0,0],[42,204,279,5,0],[94,153,240,7,0],[153,117,198,6,0],[211,98,173,5,0],[258,94,147,3,0],[306,105,115,1,0]],341,.103,28);
  loft(hat,[[289,89,102,1,.5],[304,60,126,4,.5],[337,44,142,5.6,.5],[370,56,134,4.4,.5],[389,82,103,1,.5]],341,.103,28);
  const coat=[
    [36,884,969,6,-1],[52,844,1011,13,-1],[75,796,1065,17,0],[99,781,1074,19,1],
    [162,784,1073,23,2],[209,786,1070,25,3],[242,789,1070,26,3],[254,791,1067,25,3],
    [300,788,1067,26,3],[311,787,1073,26.3,3],[369,758,1097,27.5,2],[434,739,1117,28,1],
    [475,732,1124,28,0],[493,712,1145,29,0],[530,701,1154,30,0],[550,711,1145,27,0],
    [566,739,1119,22,0],[580,776,1082,14,0],[587,910,942,1,0]
  ];
  loft(body,coat,928,.172,26,velvetCoat,(u,v)=>1.4*Math.exp(-(((u-928)/52)**6+((v-288)/47)**6)));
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
    loft(leg,mirror(legRows),cx,.15,1237*.15-88);
    loft(foot,mirror(bootRows),cx,.15,1237*.15,boot);
    foot.rotation.y=s*.12;
    const upper=joint(body,key+'Arm',s*23.5,6,0),fore=joint(upper,key+'Elbow',0,-30);
    const hand=joint(fore,key+'Hand',0,-26);
    arms.push({side:s,upper,fore,hand});
    // Overlapping rounded ends keep elbows covered throughout the wave.
    loft(upper,[[647,304,317,1,0],[658,278,346,6,0],[686,253,377,9,0],[729,243,385,11,0],[829,245,373,10.4,0],[890,248,372,10,0],[919,252,365,9,0],[945,270,349,6,0],[957,301,318,1,0]],309,.153,110.5);
    loft(fore,[[815,300,318,2,0],[833,260,361,8,0],[869,247,371,10,0],[923,248,366,10,0],[963,245,367,10,0],[983,233,383,11,0],[1009,227,390,12,0],[1050,229,385,12,0],[1065,254,365,8,0],[1075,296,319,1,0]],309,.145,127);
    loft(hand,[[1051,290,327,2,0],[1069,266,355,4,0],[1111,253,364,4.4,0],[1163,242,376,4,0],[1181,244,375,3,0],[1206,267,348,2.6,1],[1225,270,344,1.8,2],[1238,302,313,.5,2]],309,.109,116);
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
  // Raised hardware, catchlights and a separate gold frame over the face atlas.
  const brass=new T.MeshStandardMaterial({color:0xf4bf68,metalness:.55,roughness:.24});
  function detail(parent,geo,x,y,z,angle=0) {
    const mesh=new T.Mesh(geo,brass);mesh.position.set(x,y,z);mesh.rotation.y=angle;
    parent.add(mesh);calls++;triangles+=geo.index.count/3;return mesh;
  }
  for(const s of [-1,1]){
    detail(head,new T.TorusGeometry(4.05,.145,7,38),s*4.83,4.35,16.7,s*.22);
    detail(body,new T.BoxGeometry(.63,11,.73),s*6.36,-23.4,30);
    detail(body,new T.BoxGeometry(13.2,.64,.73),0,-23.4+s*5.5,30);
  }
  detail(head,new T.BoxGeometry(2.1,.26,.24),0,4.77,17.86);
  for(const [y,z] of [[6.8,22.7],[-4.45,26.6],[-15.5,29.3]])
    detail(body,new T.SphereGeometry(1.46,16,12),0,y,z);
  const tassel=hat.children[1];
  function render(mode,t,yaw=0,contact=1) {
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
    body.rotation.z=hug?-.078*squeeze:sin(t*1.5)*.014;
    head.rotation.set(.02*sin(t*2.5),(hug?.19:-.08)*reach+.055*sin(t*1.6),-.14*reach+.03*cos(t*2));
    // A planted step and alternating arms, a two-handed snow spell,
    // and a kiss blown from the glove to the camera.
    hips.position.x=groove*4;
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
    for (let i=0;i<2;i++){
      const {side:s,upper,fore,hand}=arms[i], {leg,knee,foot}=legs[i];
      const lift=s>0?wave:0, invite=hug&&s<0?0:reach, wrap=hug&&s>0;
      upper.rotation.set((running?.83:.42)*stride*s-.18+invite*.1,0,s*(.28+lift*(mode==='giant'?.65:1.02)+invite*1.16));
      fore.rotation.set(-.38+.23*lift+.3*invite-(mode==='primary-attack'?recoil:0),0,
        s*(lift*((mode==='giant'?2.14:1.47)+.32*sin(t*7))+invite*(wrap?.54:.14)));
      hand.rotation.set(.04,0,s*(lift*.41*sin(t*7)-.16*invite));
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
        upper.rotation.set(-.6-kiss,0,.32+.67*envelope-.8*kiss);
        fore.rotation.set(-.48-.8*kiss,-.65*kiss,.92*envelope+1.35*kiss);
        hand.rotation.z=-.38*envelope;
      }
      foot.rotation.y=s*.18;
    }
    if(present.visible){
      const flight=clamp((clock-.6)/.67);
      const palm=arms[1].hand.localToWorld(new T.Vector3(0,-7,0));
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
    brass.dispose();velvetCoat.dispose();velvet.dispose();cloth.dispose();boot.dispose();wrapPaper.dispose();foil.dispose();
    atlas.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
  return {render,dispose,triangles,calls,canvas:renderer.domElement};
}
