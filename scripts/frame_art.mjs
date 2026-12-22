// 3D artwork for the party frames, built with the lens modelling kit.
// Units are 400ths of the frame width: x 0..400 left to right, y 0..711 down.
import {createLenses} from '../santa/lenses.js';
const TAU=Math.PI*2,W=400,H=711.11;
let seed=7;const rand=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

export function studio(){
  const lenses=createLenses(),K=lenses.kit();
  const {T,renderer,scene,flex,rig,furs,key,rim,ambient,V,ease,clamp,drawn,mat,velvet,satin,metal,gem,gloss,plain,ice,fur,sheet,sweep,ball,mesh,holly,bell,bow,nap}=K;
  const LAYERS=30;flex.layers.value=LAYERS;flex.sway.value.set(0,0,0);flex.jaw.value=0;
  const far=1500,camera=new T.PerspectiveCamera(2*Math.atan(H/2/far)*180/Math.PI,W/H,200,2600);camera.position.z=far;
  const at=(x,y,z=0)=>V(x-W/2,H/2-y,z);
  let stage;
  const add=o=>{stage.add(o);return o;};
  const place=(o,x,y,z=0,k=1,rx=0,ry=0,rz=0)=>{o.position.copy(at(x,y,z));o.scale.setScalar(k);o.rotation.set(rx,ry,rz);return add(o);};
  const group=(...m)=>{const g=new T.Group();g.add(...m);return g;};

  // ---- Greenery --------------------------------------------------------------
  function sprig(len,snow=0,wide=1){
    return fur(sweep([[0,0,0],[0,len*.5,len*.05],[0,len,len*.02]],v=>[1.5*wide*(1-v*.8)+.3,1.2*wide*(1-v*.8)+.3],{nu:14,nv:18}),
      {color:snow?0x3f8a5c:0x1c7a3c,root:0x06270f,tip:snow?0xf4fbff:0x79c06a,length:6.4*wide,density:.62,curl:.25,droop:[0,.9,0]});
  }
  function pine(points,{snow=0,every=11,size=20}={}){
    const c=new T.CatmullRomCurve3(points.map(p=>at(...p)));
    const n=Math.round(c.getLength()/every);
    add(fur(new T.TubeGeometry(c,n*3,3.2,10),{color:0x176b34,root:0x041d0b,tip:snow?0xe4f3ee:0x5aa85a,length:9,density:.5,curl:.3,droop:[0,-.2,0]}));
    for(let i=0;i<=n;i++){
      const p=c.getPointAt(i/n),t=c.getTangentAt(i/n),base=Math.atan2(t.y,t.x);
      for(const s of [-1,1]){
        const g=sprig(size*rand(.75,1.2),snow&&rand()<.75);g.position.copy(p);g.position.z+=rand(-5,7);
        g.rotation.set(rand(-.5,.5),rand(-.5,.5),base-Math.PI/2+s*rand(.55,1.5));add(g);
      }
    }
    return c;
  }
  // ---- Ornaments ---------------------------------------------------------------
  const RED=0xc00a1e,GOLD=0xffc04a,SILVER=0xe9eef6,GREEN=0x0b7a45,BLUE=0x1d56c4;
  function bauble(x,y,z,r,color,{shiny=true,band,hang=0}={}){
    const g=group(mesh(ball(r,0,0,0,44),shiny?metal(color,.12):gloss(color)));
    const gold=metal(GOLD,.2);
    g.add(mesh(new T.CylinderGeometry(r*.2,r*.23,r*.24,18).translate(0,r*1.06,0),gold),mesh(new T.TorusGeometry(r*.13,r*.035,8,20).translate(0,r*1.28,0),gold));
    if(band)for(const k of [-.34,0,.34]){const a=Math.sqrt(1-k*k);g.add(mesh(new T.TorusGeometry(r*a*1.005,r*(k?.035:.07),8,60).rotateX(Math.PI/2).translate(0,r*k,0),k?gold:mat('band'+band,()=>new T.MeshPhysicalMaterial({color:band,roughness:.4,clearcoat:.5}))));}
    if(hang)g.add(mesh(new T.CylinderGeometry(.35,.35,hang,6).translate(0,r*1.3+hang/2,0),gold));
    return place(g,x,y,z,1,rand(-.1,.25),rand(0,6),rand(-.12,.12));
  }
  function cone(x,y,z,r,turn=0){
    const g=new T.Group(),bark=plain(0x6b4024,.7),tip=plain(0xf4f1ea,.8),n=74;
    for(let i=0;i<n;i++){
      const t=i/n,a=i*2.39996,w=Math.sin(Math.pow(t,.75)*Math.PI*.93+.12),m=mesh(ball(1,0,0,0,10,.34,.13,.42),bark);
      m.position.set(Math.cos(a)*w*r*.62,(t-.5)*r*2.1,Math.sin(a)*w*r*.62);m.scale.setScalar(r*.62*(.55+w*.6));m.rotation.set(0,-a+Math.PI/2,0);m.rotateX(-.65);g.add(m);
      if(i%2){const s=mesh(ball(1,0,.09,.3,8,.26,.07,.14),tip);s.position.copy(m.position);s.scale.copy(m.scale);s.rotation.copy(m.rotation);g.add(s);}
    }
    return place(g,x,y,z,1,.35,0,turn);
  }
  const stripes=(a,b,n,lean=1)=>drawn(256,256,(c,w,h)=>{c.fillStyle=b;c.fillRect(0,0,w,h);c.fillStyle=a;for(let i=-n;i<2*n;i++){c.beginPath();c.moveTo(0,(i)*h/n);c.lineTo(w,(i+lean)*h/n);c.lineTo(w,(i+lean+.5)*h/n);c.lineTo(0,(i+.5)*h/n);c.fill();}});
  const candyMat=()=>mat('candy',()=>{const m=stripes('#c9071f','#fff8f4',1);m.wrapS=m.wrapT=T.RepeatWrapping;return new T.MeshPhysicalMaterial({map:m,roughness:.16,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:.8});});
  function tube(points,r,material,repeat=1,closed=false,seg=200){
    const c=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed,'centripetal'),g=new T.TubeGeometry(c,seg,r,22,closed),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i)*repeat);
    return mesh(g,material);
  }
  function cane(x,y,z,k,turn,mirror=1){
    const pts=[[0,-34,0],[0,-10,0],[0,14,0]];for(let i=0;i<=8;i++){const a=Math.PI-i/8*Math.PI*1.12;pts.push([11+Math.cos(a)*11,18+Math.sin(a)*12,0]);}
    const g=group(tube(pts,4.6,candyMat(),7)),end=pts.at(-1);
    g.add(mesh(ball(4.6,...pts[0],20),gloss(0xfff4f0)),mesh(ball(4.6,...end,20),gloss(0xfff4f0)));
    g.scale.x=mirror;const o=group(g);return place(o,x,y,z,k,0,.2*mirror,turn);
  }
  function gift(x,y,z,w,h,d,paper,ribbon,turn=.45){
    const g=new T.Group(),box=mesh(new T.BoxGeometry(w,h,d).translate(0,h/2,0),paper),lid=mesh(new T.BoxGeometry(w*1.07,h*.2,d*1.07).translate(0,h*1.02,0),paper),silk=satin(ribbon);
    g.add(box,lid);
    for(const [a,b] of [[w*.17,d*1.09],[w*1.09,d*.17]])g.add(mesh(new T.BoxGeometry(a,h*1.13,b).translate(0,h*.565,0),silk));
    const top=bow(0,h*1.2,0,w*.088,ribbon);g.add(top);
    return place(g,x,y,z,1,.2,turn,0);
  }
  const paper=(name,paint)=>mat('paper'+name,()=>new T.MeshPhysicalMaterial({map:drawn(256,256,paint),roughness:.5,clearcoat:.35,envMapIntensity:.7}));
  const starShape=(R,r,n=5)=>{const s=new T.Shape();for(let i=0;i<n*2;i++){const q=i%2?r:R,a=i*Math.PI/n+Math.PI/2;s[i?'lineTo':'moveTo'](Math.cos(a)*q,Math.sin(a)*q);}return s;};
  function star(x,y,z,R,material,{hang=0,turn=0,yaw=.25}={}){
    // A faceted star: the centre is raised so every arm catches the light.
    const pos=[],pts=[];for(let i=0;i<10;i++){const q=i%2?R*.44:R,a=i*Math.PI/5+Math.PI/2;pts.push([Math.cos(a)*q,Math.sin(a)*q]);}
    for(const s of [1,-1])for(let i=0;i<10;i++){const a=pts[i],b=pts[(i+1)%10];pos.push(0,0,s*R*.36);if(s>0)pos.push(a[0],a[1],0,b[0],b[1],0);else pos.push(b[0],b[1],0,a[0],a[1],0);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
    const g=group(mesh(geo,material));if(hang)g.add(mesh(new T.CylinderGeometry(.3,.3,hang,6).translate(0,R+hang/2,0),metal(GOLD,.2)));
    return place(g,x,y,z,1,0,yaw,turn);
  }
  function mirrorBall(x,y,z,r,color,hang=0){
    const pos=[],nor=[],rows=Math.round(9+r*.24);
    for(let j=0;j<rows;j++){
      const b0=(j+.06)/rows*Math.PI,b1=(j+.94)/rows*Math.PI,n=Math.max(3,Math.round(Math.sin((j+.5)/rows*Math.PI)*rows*2));
      for(let i=0;i<n;i++){
        const a0=(i+.06)/n*TAU,a1=(i+.94)/n*TAU,p=(a,b)=>[Math.sin(b)*Math.cos(a)*r,Math.cos(b)*r,Math.sin(b)*Math.sin(a)*r];
        const q=[p(a0,b0),p(a0,b1),p(a1,b1),p(a1,b0)],m=(a0+a1)/2,k=(b0+b1)/2,e=[rand(-.13,.13),rand(-.13,.13),rand(-.13,.13)];
        const v=V(Math.sin(k)*Math.cos(m)+e[0],Math.cos(k)+e[1],Math.sin(k)*Math.sin(m)+e[2]).normalize();
        for(const o of [0,2,1,0,3,2]){pos.push(...q[o]);nor.push(v.x,v.y,v.z);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    const o=group(mesh(g,mat('mirror'+color,()=>new T.MeshStandardMaterial({color,metalness:1,roughness:.07,side:T.DoubleSide,envMapIntensity:1.7}))),mesh(ball(r*.975,0,0,0,30),plain(0x2a2018)));
    o.add(mesh(new T.CylinderGeometry(r*.13,r*.16,r*.2,16).translate(0,r*1.05,0),metal(GOLD,.2)));
    if(hang)o.add(mesh(new T.CylinderGeometry(.35,.35,hang,6).translate(0,r*1.1+hang/2,0),metal(GOLD,.2)));
    return place(o,x,y,z,1,.2,rand(0,3),0);
  }
  function streamer(x,y,z,len,r,color,turns=4,lean=0){
    return place(mesh(sheet(4,150,(u,v)=>{const a=v*turns*TAU,q=r*(.55+.45*v);return [Math.cos(a)*q+lean*v,-v*len+(u-.5)*7,Math.sin(a)*q];}),satin(color)),x,y,z);
  }
  const foil=color=>mat('foil'+color,()=>new T.MeshPhysicalMaterial({color,metalness:1,roughness:.17,bumpMap:nap,bumpScale:.5,envMapIntensity:1.35,side:T.DoubleSide}));
  function balloon(kind,x,y,z,k,color,turn=0,yaw=0){
    const two=[[-1.05,1.05],[-.8,1.8],[0,2.15],[.85,1.8],[1,1.05],[.55,.15],[-.4,-.95],[-1.05,-1.95],[0,-1.98],[1.15,-1.95]],seven=[[-1.1,2],[0,2.04],[1.12,1.98],[.7,.8],[.15,-.6],[-.25,-2.05]];
    const zero=Array.from({length:16},(_,i)=>{const a=i/16*TAU;return [Math.sin(a)*1.02,Math.cos(a)*1.85];});
    const pts=(kind==='0'?zero:kind==='7'?seven:two).map(([a,b])=>[a,b,0]),r=.6;
    const g=new T.Group();
    if(kind==='0'){const c=new T.CatmullRomCurve3(pts.map(p=>V(...p)),true),q=new T.TubeGeometry(c,160,r,28,true);wrinkle(q,c);g.add(mesh(q,foil(color)));}
    else {
      const c=new T.CatmullRomCurve3(pts.map(p=>V(...p)),false,'centripetal'),q=new T.TubeGeometry(c,170,r,28,false);wrinkle(q,c);
      g.add(mesh(q,foil(color)));for(const e of [pts[0],pts.at(-1)])g.add(mesh(ball(r*1.0,...e,26),foil(color)));
    }
    return place(g,x,y,z,k,.08,yaw,turn);
  }
  // Foil balloons pucker toward their seam.
  function wrinkle(g,c){
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
    for(let i=0;i<p.count;i++){const a=uv.getY(i)*TAU,s=Math.abs(Math.cos(a)),d=.016*Math.sin(uv.getX(i)*170+Math.sin(uv.getX(i)*31)*2)*Math.pow(s,6)-.035*Math.pow(s,8);p.setXYZ(i,p.getX(i)+n.getX(i)*d,p.getY(i)+n.getY(i)*d,p.getZ(i)*1.05+n.getZ(i)*d);}
    g.computeVertexNormals();
  }
  // A folded satin banner. The caption itself is drawn live by camera-fx.js.
  function banner(color,edge,{y=677,half=122,tall=24}={}){
    const silk=satin(color),dark=satin(new T.Color(color).multiplyScalar(.55).getHex()),trim=metal(edge,.2);
    const curve=x=>5*(1-(x/half)**2);
    for(const s of [-1,1])add(mesh(sheet(24,8,(u,v)=>{const x=half-16+u*46,notch=u>.99?0:0;return [s*(x-(Math.abs(v-.5)*2<1?0:0)-(u===1?10*(1-Math.abs(v-.5)*2):0)),H/2-y-tall-7+v*tall*1.75+3*Math.sin(u*5),-13+3*Math.sin(u*6)];}),dark));
    add(mesh(sheet(60,14,(u,v)=>{const x=(u*2-1)*half;return [x,H/2-y+(v*2-1)*tall+curve(x)*.0,8*Math.cos((u*2-1)*1.35)+1.2*Math.sin(v*Math.PI)];}),silk));
    for(const v of [-1,1])add(tube([-1,-.66,-.33,0,.33,.66,1].map(u=>[u*half,H/2-y+v*(tall-3.2),8*Math.cos(u*1.35)+1.6]),1.05,trim,1,false,90));
  }
  function mound(y0,height,z,color,phase,k=1){
    const snow=mat('snow'+color,()=>new T.MeshPhysicalMaterial({color,roughness:.75,specularIntensity:.4,bumpMap:nap,bumpScale:3,sheen:.6,sheenColor:0xbfdcff,sheenRoughness:.4,envMapIntensity:.9}));
    add(mesh(sheet(110,16,(u,v)=>{const x=(u-.5)*460,top=height*(.62+.26*Math.sin(u*7*k+phase)+.12*Math.sin(u*17*k+phase*2));
      return [x,H/2-y0+top*Math.sin(v*Math.PI/2)-60*(1-v),z+46*(1-Math.sin(v*Math.PI/2))];}),snow));
    return u=>height*(.62+.26*Math.sin(u*7*k+phase)+.12*Math.sin(u*17*k+phase*2));
  }
  function firtree(x,y,z,k){
    const g=new T.Group();
    [[0,17,20],[13,13.5,18],[25,9.6,17]].forEach(([b,r,h],i)=>g.add(fur(sheet(44,14,(u,v)=>{const a=u*TAU,q=r*(1-.86*v)*(1+.07*Math.sin(a*(8-i)));return [Math.sin(a)*q,b+h*v,Math.cos(a)*q];}),
      {color:0x2a7a4e,root:0x062815,tip:0xf2fbff,length:4.6,density:.85,curl:.3,droop:[0,-.7,0]})));
    g.add(mesh(new T.CylinderGeometry(2.4,3,9,12).translate(0,-3,0),plain(0x5c3a22)));
    return place(g,x,y,z,k,.1,rand(0,3),0);
  }
  function flake(x,y,z,r,hang=0,turn=0,material=ice){
    const g=new T.Group(),bar=(len,w,px,py,a)=>{const m=mesh(new T.OctahedronGeometry(1,0).scale(w,len/2,w*.8),material,3);m.position.set(px,py,0);m.rotation.z=a;return m;};
    for(let i=0;i<6;i++){const arm=new T.Group();arm.add(bar(r,r*.075,0,r*.5,0));
      for(const [d,l] of [[.42,.36],[.66,.3],[.84,.18]])for(const s of [-1,1])arm.add(bar(r*l,r*.05,s*r*l*.36,r*d+r*l*.3,-s*.9));
      arm.rotation.z=i*Math.PI/3;g.add(arm);}
    g.add(mesh(new T.OctahedronGeometry(r*.17,0),gem(0x9fdcff)));
    if(hang)g.add(mesh(new T.CylinderGeometry(.25,.25,hang,6).translate(0,r+hang/2,0),metal(SILVER,.2)));
    return place(g,x,y,z,1,0,.3,turn);
  }
  function house(x,y,z,k,wall,roof,{wide=30,tall=30,yaw=.35}={}){
    const g=new T.Group(),d=26,shape=new T.Shape();shape.moveTo(-wide/2-4,0);shape.lineTo(0,20);shape.lineTo(wide/2+4,0);shape.lineTo(-wide/2-4,0);
    const gable=new T.Shape();gable.moveTo(-wide/2,0);gable.lineTo(0,17.5);gable.lineTo(wide/2,0);
    g.add(mesh(new T.BoxGeometry(wide,tall,d).translate(0,tall/2,0),plain(wall,.7)),mesh(new T.ExtrudeGeometry(gable,{depth:d,bevelEnabled:false}).translate(0,tall,-d/2),plain(wall,.7)));
    const slab=(material,off,thick,grow)=>{for(const s of [-1,1]){const L=Math.hypot(wide/2+4,20)+grow,m=mesh(new T.BoxGeometry(L,thick,d+7+grow).translate(s*L/2,0,0),material);m.position.set(0,tall+20+off,0);m.rotation.z=-s*Math.atan2(20,wide/2+4);g.add(m);}};
    slab(plain(roof,.55),0,2.6,0);
    const snow=plain(0xe0ebff,.7);
    for(const s of [-1,1]){const L=Math.hypot(wide/2+4,20);const m=mesh(sheet(20,10,(u,v)=>{const e=Math.sin(u*Math.PI)*Math.sin(v*Math.PI);return [s*u*L*(.9+.06*Math.sin(v*19)),2.1+2.4*Math.pow(e,.35),(v-.5)*(d+5)];}),snow);m.position.set(0,tall+20,0);m.rotation.z=-s*Math.atan2(20,wide/2+4);g.add(m);}
    const lit=mat('lit',()=>new T.MeshStandardMaterial({color:0xffd27a,emissive:0xffa62e,emissiveIntensity:1.25,roughness:.4})),frame=plain(0xffffff,.6),z1=d/2;
    for(const [wx,wy] of tall>34?[[-wide*.24,tall*.32],[wide*.24,tall*.32],[-wide*.24,tall*.74],[wide*.24,tall*.74]]:[[-wide*.27,tall*.5],[wide*.27,tall*.5]]){
      g.add(mesh(new T.BoxGeometry(8.4,9.4,1).translate(wx,wy,z1+.2),frame),mesh(new T.BoxGeometry(6.8,7.8,1.4).translate(wx,wy,z1+.3),lit),mesh(new T.BoxGeometry(.7,7.8,1).translate(wx,wy,z1+1),frame),mesh(new T.BoxGeometry(6.8,.7,1).translate(wx,wy,z1+1),frame),mesh(ball(1,wx,wy-5.2,z1+1,12,5,1.2,1.4),snow));}
    g.add(mesh(new T.CylinderGeometry(3.1,3.1,1,28).rotateX(Math.PI/2).translate(0,tall+7,z1+.3),lit));
    g.add(mesh(new T.BoxGeometry(7.4,13,1.4).translate(0,6.5,z1+.4),plain(roof,.45)),mesh(new T.TorusGeometry(1.9,.7,8,20).translate(0,9.4,z1+1.7),plain(0x1b7a3e)));
    g.add(mesh(new T.BoxGeometry(5,13,5).translate(wide*.27,tall+19,-4),plain(0x8a3a2a)),mesh(ball(1,wide*.27,tall+26,-4,14,3.7,1.7,3.7),snow));
    return place(g,x,y,z,k,.16,yaw,0);
  }

  // ---- Frames -----------------------------------------------------------------
  const ART={
    christmas(){
      for(const s of [0,1]){
        const X=x=>s?W-x:x;
        pine([[X(-14),64,-6],[X(30),30,0],[X(96),15,2],[X(150),24,0],[X(204),12,-3]]);
        pine([[X(4),40,-10],[X(12),92,-6],[X(8),132,-8]],{size:15});
        pine([[X(-14),648,-6],[X(24),672,0],[X(70),697,2],[X(122),712,-2]]);
        const b=bow(0,0,0,7.4,RED);place(b,X(46),42,34,7.4,.1,s?-.25:.25,s?.16:-.16);
        bauble(X(92),50,22,13.5,GOLD,{band:RED,hang:16});bauble(X(20),92,20,12,RED,{band:0xfff2dc});bauble(X(128),46,16,9,GREEN,{hang:12});bauble(X(17),124,16,7.5,GOLD);
        cone(X(76),20,20,8.5,s?.9:-.9);place(bell(8,0,0,0),X(152),44,16,1,.1,.2,s?.15:-.15);
        place(holly(0,0,0,1),X(112),18,18,5.2,0,0,s?.5:-.5);
        gift(X(28),697,30,34,29,30,paper('red',(c,w,h)=>{c.fillStyle='#a90a1f';c.fillRect(0,0,w,h);c.fillStyle='#ffe9c4';for(let i=0;i<32;i++){c.save();c.translate(i%4*64+(i>>2)%2*32+16,(i>>2)*32+16);for(let k=0;k<6;k++){c.rotate(TAU/6);c.fillRect(-1.6,0,3.2,11);}c.restore();}}),GOLD,s?-.5:.5);
        gift(X(66),704,42,23,19,22,paper('green',(c,w,h)=>{c.fillStyle='#0d6b3b';c.fillRect(0,0,w,h);c.fillStyle='#ffe7ae';for(let i=0;i<8;i++)c.fillRect(i*32+12,0,5,h);}),RED,s?.3:-.3);
        bauble(X(12),650,30,11,GOLD,{band:RED});cone(X(50),658,14,9,s?-.6:.6);cane(X(76),668,18,.86,s?-.5:.5,s?-1:1);place(holly(0,0,0,1),X(26),640,18,4.4,0,0,0);
      }
      banner(0x9d0819,GOLD);
    },
    newyear(){
      '2027'.split('').forEach((d,i)=>balloon(d,[128,177,224,272][i],[54,49,51,53][i],20+i*2,12.6,0xffb833,[.1,-.04,.05,-.08][i],[.22,.08,-.08,-.22][i]));
      for(const s of [0,1]){
        const X=x=>s?W-x:x;
        mirrorBall(X(36),62,10,33,SILVER,60);mirrorBall(X(76),26,26,17,0xffc861,30);mirrorBall(X(18),116,22,13.5,0xffc861,120);
        star(X(66),88,24,14,foil(0xffb833),{hang:90,turn:.2});star(X(94),58,10,8,metal(SILVER,.12),{hang:60,turn:-.2});star(X(40),142,14,7.5,foil(0xffb833),{hang:150});
        streamer(X(54),92,0,86,6,GOLD,5,s?-6:6);streamer(X(9),120,6,96,6,0xe9eef6,5,s?-4:4);
        mirrorBall(X(27),678,24,29,0xffc861);mirrorBall(X(66),697,30,17,SILVER);star(X(16),636,26,14,foil(0xffb833),{turn:.3});star(X(54),650,16,9,metal(SILVER,.12),{turn:-.3});
        gift(X(90),716,20,22,18,20,paper('gold',(c,w,h)=>{c.fillStyle='#181420';c.fillRect(0,0,w,h);c.fillStyle='#f4c45c';for(let i=0;i<64;i++){c.beginPath();c.arc(i%8*32+((i>>3)%2)*16+8,(i>>3)*32+16,4.5,0,7);c.fill();}}),GOLD,s?-.4:.4);
      }
      banner(0x17111f,GOLD);
    },
    midnight(){
      const gold=metal(GOLD,.17),cx=200,cy=56,r=42,g=new T.Group();
      g.add(mesh(new T.TorusGeometry(r,4.4,22,90),gold),mesh(new T.TorusGeometry(r-6,1,10,80),gold));
      const dial=drawn(512,512,(c,w)=>{const m=c.createRadialGradient(256,230,20,256,256,256);m.addColorStop(0,'#27346e');m.addColorStop(1,'#0a0d2c');c.fillStyle=m;c.beginPath();c.arc(256,256,256,0,7);c.fill();
        c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffe2a0';c.font='bold 56px Georgia,serif';['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{const a=i*TAU/12-Math.PI/2;c.save();c.translate(256+Math.cos(a)*184,256+Math.sin(a)*184);c.rotate(a+Math.PI/2);c.fillText(n,0,0);c.restore();});
        for(let i=0;i<60;i++){const a=i*TAU/60;c.beginPath();c.arc(256+Math.cos(a)*230,256+Math.sin(a)*230,i%5?2.6:5.5,0,7);c.fill();}});
      g.add(mesh(new T.CylinderGeometry(r,r,2,90).rotateX(Math.PI/2).translate(0,0,-3),plain(0x0a0d2c)),mesh(new T.PlaneGeometry(2*r,2*r),mat('dial',()=>new T.MeshPhysicalMaterial({map:dial,transparent:true,roughness:.35,clearcoat:1}))));
      const hand=(len,w,a)=>{const s=new T.Shape();s.moveTo(-w*.4,-6);s.lineTo(-w,len*.55);s.lineTo(0,len);s.lineTo(w,len*.55);s.lineTo(w*.4,-6);const m=mesh(new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:true,bevelSize:.4,bevelThickness:.5}).translate(0,0,2.4),gold);m.rotation.z=a;g.add(m);};
      hand(20,2.4,.17);hand(29,1.7,.035);g.add(mesh(ball(3.2,0,0,4,20),gold));place(g,cx,cy,26,1,.05);
      for(const s of [0,1]){const X=x=>s?W-x:x;
        // Swagged velvet curtains tied back with gold cord.
        add(mesh(sheet(70,60,(u,v)=>{const y=v*735,wide=y<186?94*(1-.7*ease(0,186,y)):28+16*ease(186,420,y),x=-10+u*wide,f=5.5*Math.sin(u*34+v*3)*(y<186?.7+.3*(1-y/186):.8);return [(s?1:-1)*(200-x),H/2+6-y,f-14];}),velvet(0x141a5c,0x7f8cff)));
        const tie=at(X(16),186,6);const t=mesh(new T.TorusGeometry(17,2.8,14,50).scale(1,.36,.6),gold);t.position.copy(tie);t.rotation.z=s?-.2:.2;add(t);
        place(mesh(ball(4.6,0,0,0,20),gold),X(26),194,16);place(fur(sweep([[0,0,0],[0,-9,0],[0,-18,0]],v=>[3+v*2.6,3+v*2.6],{nu:18,nv:12}),{color:0xffc65a,root:0x8a5a14,tip:0xffe9ae,length:2.4,density:1.3,droop:[0,-1.6,0]}),X(26),198,16);
        star(X(112),36,18,12,metal(GOLD,.12),{hang:40,turn:.15});star(X(136),88,12,8,metal(SILVER,.12),{hang:100,turn:-.2});star(X(94),96,18,7.5,metal(GOLD,.12),{hang:100});bauble(X(76),66,12,8,BLUE,{hang:60});
        star(X(18),668,24,19,metal(GOLD,.12),{turn:.25});star(X(54),692,30,12,metal(SILVER,.12),{turn:-.2});star(X(44),646,12,7,metal(GOLD,.12));mirrorBall(X(76),704,22,12,0xffc861);
      }
      banner(0x141a5c,GOLD);
    },
    snow(){
      for(const s of [0,1]){const X=x=>s?W-x:x;
        const cluster=(x,y,down)=>{for(let i=0;i<13;i++){const a=(down?-1:1)*(.12+i*.115),h=rand(26,74)*(1-.35*Math.abs(i-5)/7),r=rand(4.5,8.5);
          const c=mesh(T.mergeGeometries([new T.CylinderGeometry(r,r*.75,h*.74,6).translate(0,h*.37,0).toNonIndexed(),new T.ConeGeometry(r,h*.26,6).translate(0,h*.87,0).toNonIndexed()]),ice,3);c.geometry.computeVertexNormals();
          c.position.copy(at(X(x),y,rand(-6,16)));c.rotation.set(rand(-.25,.25),rand(0,2),0);c.rotation.z=(s?1:-1)*(down?Math.PI-Math.abs(a):Math.abs(a));add(c);}};
        cluster(-4,-6,true);
        flake(X(72),52,20,17,50,.1);flake(X(112),26,12,10,30,.3);flake(X(30),112,20,12.5,110,.2);flake(X(146),44,8,7.5,50);
        pine([[X(-10),6,-16],[X(60),4,-14],[X(140),-2,-14],[X(202),2,-16]],{snow:1,size:15});
      }
      mound(711,62,-60,0xc6dcff,.6);firtree(52,666,-24,1.45);firtree(20,668,0,1.05);firtree(352,668,-30,1.6);firtree(386,672,-6,1);
      mound(711,40,-8,0xdfebff,2.6,1.3);
      const man=new T.Group(),white=mat('snowman',()=>new T.MeshPhysicalMaterial({color:0xe6efff,roughness:.7,bumpMap:nap,bumpScale:2.4,sheen:.6,sheenColor:0xcfe6ff}));
      man.add(mesh(ball(13,0,11,0,34),white),mesh(ball(9,0,29,0,30),white),mesh(new T.ConeGeometry(1.5,9,14).rotateX(Math.PI/2).translate(0,29,12),plain(0xf26a12)));
      for(const [x,y,z] of [[-3,32,8.3],[3,32,8.3],[0,18,11.6],[0,12.5,13]])man.add(mesh(ball(1.15,x,y,z,12),gloss(0x15161a)));for(let i=-2;i<=2;i++)man.add(mesh(ball(.62,i*1.6,26.2+Math.abs(i)*.55,8.6-Math.abs(i)*.4,8),gloss(0x15161a)));
      man.add(mesh(new T.TorusGeometry(8.2,2.3,14,40).rotateX(Math.PI/2).translate(0,21.6,0),velvet(RED,0xff8a80)),mesh(new T.BoxGeometry(4.4,13,2.4).rotateZ(.2).translate(5,15.5,9.6),velvet(RED,0xff8a80)));
      man.add(mesh(new T.CylinderGeometry(6.2,6,9.5,30).translate(0,41.5,0),velvet(0x17171c,0x6d7285)),mesh(new T.CylinderGeometry(9.8,9.8,1.1,36).translate(0,36.8,0),velvet(0x17171c,0x6d7285)),mesh(new T.CylinderGeometry(6.35,6.25,2.4,30).translate(0,38.8,0),satin(RED)));
      place(man,316,688,26,1.05,.08,-.35,0);
      banner(0x1b5a93,SILVER);
    },
    fireworks(){
      // Giza at night. The bursts themselves are animated by camera-fx.js.
      const stone=mat('stone',()=>{const m=drawn(512,512,(c,w,h)=>{c.fillStyle='#d9a75f';c.fillRect(0,0,w,h);for(let y=0;y<32;y++)for(let x=-1;x<16;x++){const k=rand(.72,1.08);c.fillStyle=`rgb(${222*k|0},${168*k|0},${96*k|0})`;c.fillRect(x*34+(y%2)*17+1,y*16+1,32,14);}});m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(4,2);return new T.MeshPhysicalMaterial({map:m,bumpMap:m,bumpScale:5,roughness:.85,specularIntensity:.25,flatShading:true,emissive:0x7a3a06,emissiveIntensity:.35});});
      const sand=mat('sand',()=>new T.MeshPhysicalMaterial({color:0x9a5a2a,roughness:.95,bumpMap:nap,bumpScale:3,emissive:0x3a1404,emissiveIntensity:.5}));
      for(const [x,y,r,h,yaw,z] of [[70,712,74,88,.62,-90],[196,712,56,62,.9,-130],[318,712,82,102,.72,-100],[394,714,40,44,.5,-70]]){const m=mesh(new T.ConeGeometry(r,h,4,1).translate(0,h/2,0),stone);place(m,x,y-10,z,1,.03,yaw,0);}
      add(mesh(sheet(90,10,(u,v)=>[(u-.5)*460,-H/2-14+(24+7*Math.sin(u*11)+4*Math.sin(u*23))*Math.sin(v*Math.PI/2),-40+30*(1-v)]),sand));
      const leafy=plain(0x1f5a2c,.7),trunk=plain(0x6a4422,.9);
      for(const [x,y,k,l] of [[22,700,1,.12],[46,706,.72,-.1],[376,702,1.05,-.12],[350,708,.7,.12]]){const p=new T.Group();p.add(mesh(sweep([[0,0,0],[l*30,24,0],[l*70,50,0]],v=>[2.3*(1-.35*v)*(1+.12*Math.sin(v*70)),2.3*(1-.35*v)*(1+.12*Math.sin(v*70))],{nu:12,nv:90}),trunk));
        for(let i=0;i<13;i++){const a=i*TAU/13,f=mesh(sheet(8,16,(u,v)=>{const w=(u-.5)*7*Math.sin(Math.min(1,v*1.05+.04)*Math.PI*.96)*(1+.3*Math.sin(v*60));return [v*27,9*v-19*v*v-Math.abs(u-.5)*3.5,w];}),leafy);f.position.set(l*70,50,0);f.rotation.y=a;p.add(f);}place(p,x,y,16,k);}
      for(const s of [0,1]){const X=x=>s?W-x:x;star(X(30),36,20,17,foil(0xff7ad9),{hang:40,turn:.2});star(X(64),68,14,10,foil(0xffb833),{hang:70,turn:-.2});star(X(92),26,14,8.5,metal(SILVER,.12),{hang:30});star(X(18),88,14,8.5,foil(0xffb833),{hang:90});streamer(X(46),20,-4,74,6,0xff5cc8,4,s?-8:8);streamer(X(8),52,0,86,5,GOLD,5,s?-4:4);}
      banner(0x5a1062,0xffb7ee);
    },
    gala(){
      const gold=metal(GOLD,.2),bar=(x,y,w,h,d=4,z=0,rz=0)=>{const m=mesh(new T.BoxGeometry(w,h,d),gold);m.position.copy(at(x,y,z));m.rotation.z=rz;add(m);};
      for(const s of [0,1])for(const low of [0,1]){const X=x=>s?W-x:x,Y=y=>low?H-y:y,g=new T.Group();
        [[7,150],[14,112],[21,78]].forEach(([o,l],i)=>{bar(X(o),Y(o+l/2),2.4-i*.4,l,4);bar(X(o+l/2),Y(o),l,2.4-i*.4,4);});
        const cx=X(27),cy=Y(27);
        for(let i=0;i<9;i++){const a=(i+.5)/9*Math.PI/2,len=i%2?34:46,r0=11,dx=(s?-1:1)*Math.cos(a),dy=(low?-1:1)*Math.sin(a);
          const m=mesh(new T.CylinderGeometry(.6,2.1,len,4).rotateY(Math.PI/4),gold);m.position.copy(at(cx+dx*(r0+len/2),cy+dy*(r0+len/2),3));m.rotation.z=Math.atan2(-dy,dx)-Math.PI/2;add(m);
          const b=mesh(ball(i%2?1.9:2.6,0,0,0,16),i%2?metal(SILVER,.12):gold);b.position.copy(at(cx+dx*(r0+len+3),cy+dy*(r0+len+3),4));add(b);}
        place(mesh(new T.IcosahedronGeometry(9.5,1).scale(1,1,.55),gem(0x067a55)),cx,cy,5,1,0,0,.3);place(mesh(new T.TorusGeometry(10.4,1.7,12,50),gold),cx,cy,5);
      }
      for(const x of [7,W-7])bar(x,H/2,1.6,H-330,3);
      const bowTop=bow(0,0,0,1,0x0a5a3e);place(bowTop,200,30,24,6.6);place(mesh(new T.IcosahedronGeometry(6,1),gem(0xfff3d0)),200,29,42);
      for(const s of [-1,1]){const pts=[];for(let i=0;i<=16;i++){const u=i/16;pts.push([200+s*(26+u*124),20+26*4*u*(1-u)*.8-u*8]);}pts.forEach(([x,y],i)=>place(mesh(ball(i%4===2?4.2:2.5,0,0,0,18),i%4===2?gem(0x0a8a60):metal(i%2?SILVER:GOLD,.13)),x,y,8));}
      banner(0x07382f,GOLD);
    },
    candy(){
      const r=22,x0=9,y0=9,pts=[];const corner=(cx,cy,a0)=>{for(let i=0;i<=6;i++){const a=a0+i/6*Math.PI/2;pts.push([cx+Math.cos(a)*r-W/2,H/2-cy-Math.sin(a)*r*-1*-1,0]);}};
      const path=new T.Path();path.absarc(W/2-x0-r,H/2-y0-r,r,0,Math.PI/2);path.absarc(-W/2+x0+r,H/2-y0-r,r,Math.PI/2,Math.PI);path.absarc(-W/2+x0+r,-H/2+y0+r,r,Math.PI,Math.PI*1.5);path.absarc(W/2-x0-r,-H/2+y0+r,r,Math.PI*1.5,TAU);path.closePath();
      add(tube(path.getSpacedPoints(260).slice(0,-1).map(p=>[p.x,p.y,0]),8.6,candyMat(),92,true,1400));
      const swirl=(a,b)=>mat('swirl'+a,()=>new T.MeshPhysicalMaterial({map:drawn(256,256,(c,w)=>{c.fillStyle=b;c.fillRect(0,0,w,w);c.translate(128,128);c.fillStyle=a;for(let i=0;i<6;i++){c.rotate(TAU/6);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(70,10,128,-46);c.lineTo(128,30);c.quadraticCurveTo(66,50,0,0);c.fill();}}),roughness:.14,clearcoat:1,envMapIntensity:.8,side:T.DoubleSide}));
      const mint=(x,y,z,q,a='#c9071f',turn=0)=>{const g=group(mesh(ball(1,0,0,0,40,1,1,.4),gloss(0xfff6f2)));const d=mesh(sheet(48,10,(u,v)=>{const t=u*TAU,k=v*.96;return [Math.cos(t)*k,Math.sin(t)*k,.4*Math.sqrt(1-k*k)+.012];}),swirl(a,'#fff8f4'));const uv=d.geometry.attributes.uv,p=d.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)*.5+.5,p.getY(i)*.5+.5);g.add(d);return place(g,x,y,z,q,.1,.15,turn);};
      const gum=(x,y,z,q,color)=>place(fur(sheet(30,16,(u,v)=>{const a=u*TAU,b=v*Math.PI/2;return [Math.cos(a)*Math.cos(b)*(1-.12*v),Math.sin(b)*1.25,Math.sin(a)*Math.cos(b)*(1-.12*v)].map(n=>n*10);}),{color,root:color,tip:0xffffff,length:.7,density:1.5,curl:0,droop:[0,0,0]}),x,y,z,q/10,.25);
      const ginger=(x,y,z,k,turn)=>{const s=new T.Shape();s.absarc(0,15,8.5,-.9,Math.PI+.9,false);s.bezierCurveTo(-9,8,-19,10,-19.5,4.5);s.bezierCurveTo(-20,-1,-12,0,-8.5,-1.5);s.bezierCurveTo(-9,-9,-15,-15,-11.5,-19);s.bezierCurveTo(-7,-23,-3,-16,0,-11);s.bezierCurveTo(3,-16,7,-23,11.5,-19);s.bezierCurveTo(15,-15,9,-9,8.5,-1.5);s.bezierCurveTo(12,0,20,-1,19.5,4.5);s.bezierCurveTo(19,10,9,8,5.3,8.4);
        const g=group(mesh(new T.ExtrudeGeometry(s,{depth:2.4,bevelEnabled:true,bevelSize:1.5,bevelThickness:1.7,bevelSegments:5,curveSegments:20}),plain(0xb5672c,.7))),icing=gloss(0xfffaf3),line=(p,r=.72)=>g.add(tube(p.map(([a,b])=>[a,b,4.4]),r,icing,1,false,50));
        line([[-18,7],[-16.4,4],[-17,1]]);line([[18,7],[16.4,4],[17,1]]);line([[-14,-15],[-10.5,-15.5],[-8,-18]]);line([[14,-15],[10.5,-15.5],[8,-18]]);line([[-3.6,11.4],[0,10],[3.6,11.4]],.6);
        for(const [a,b,c,q] of [[-3,16.6,0x201512,1.1],[3,16.6,0x201512,1.1],[0,4.4,0xc9071f,1.5],[0,-.4,0x0b7a45,1.5],[0,-5,0xc9071f,1.5]])g.add(mesh(ball(q,a,b,4.4,14),gloss(c)));
        const tie=bow(0,0,0,1,RED);tie.position.set(0,8,6);tie.scale.setScalar(1.15);g.add(tie);return place(g,x,y,z,k,.05,.2,turn);};
      const top=bow(0,0,0,1,RED);place(top,200,24,34,8.4);place(holly(0,0,0,1),156,18,20,4.6,0,0,.7);place(holly(0,0,0,1),244,18,20,4.6,0,0,-.7);
      for(const s of [0,1]){const X=x=>s?W-x:x;mint(X(28),30,16,20,'#c9071f',.4);mint(X(60),17,20,11.5,'#0b7a45',.2);gum(X(20),64,18,11,0xffb02e);gum(X(84),19,16,7.5,0xe23a6e);mint(X(16),86,14,9,'#c9071f');
        cane(X(30),634,14,1,s?-.28:.28,s?-1:1);mint(X(62),694,26,16.5,'#0b7a45');gum(X(18),694,30,14,s?0x39b36a:0xe23a6e);gum(X(86),702,28,9.5,0xffb02e);}
      ginger(46,662,30,1.15,.14);ginger(354,662,30,1.15,-.14);
      banner(0x9d0819,0xfff1e0,{half:112});
    },
    polaroid(){
      const paperMat=mat('card',()=>new T.MeshPhysicalMaterial({color:0xe9f0ff,roughness:.85,specularIntensity:.25,bumpMap:nap,bumpScale:.6,envMapIntensity:.62}));
      const o=new T.Shape();o.moveTo(-W/2-2,-H/2-2);o.lineTo(W/2+2,-H/2-2);o.lineTo(W/2+2,H/2+2);o.lineTo(-W/2-2,H/2+2);o.closePath();
      const q=new T.Path(),l=-W/2+17,r=W/2-17,t=H/2-17,b=-H/2+96;q.moveTo(l,b);q.lineTo(l,t);q.lineTo(r,t);q.lineTo(r,b);q.closePath();o.holes.push(q);
      add(mesh(new T.ExtrudeGeometry(o,{depth:3,bevelEnabled:true,bevelSize:.8,bevelThickness:1.2,bevelSegments:3}).translate(0,0,-6),paperMat));
      for(const [px,s,list] of [[60,1,[[-22,50],[30,26],[104,12]]],[346,1,[[418,648],[372,672],[300,698]]]])pine(list.map(([x,y])=>[x,y,4]),{size:16});
      const b1=bow(0,0,0,1,RED);place(b1,46,38,34,8,.1,.2,-.42);place(bell(9,0,0,0),76,64,30,1,.1,.2,.2);bauble(18,82,24,11,GOLD,{band:RED});cone(100,24,22,8,-1);place(holly(0,0,0,1),24,30,22,4.6);
      bauble(364,664,28,13,RED,{band:0xfff2dc});bauble(336,688,26,9,GOLD);cone(384,640,18,9,.7);place(holly(0,0,0,1),312,690,20,4.4,0,0,.6);cane(384,690,22,.7,-.5,-1);
      flake(30,680,10,17,0,.1,metal(GOLD,.16));flake(62,656,8,9.5,0,.3,metal(GOLD,.16));
    },
    red(){
      mound(711,74,-70,0xc6dcff,1.2);firtree(26,650,-60,1.25);firtree(180,652,-66,1.1);firtree(222,650,-62,1.35);firtree(376,646,-60,1.35);
      house(64,668,-34,1.18,0xfaf1e2,0xb40101,{tall:38,yaw:.42});house(134,664,-44,1,0xf2d9b8,0x8f0a12,{wide:28,tall:26,yaw:.2});house(272,664,-44,1.02,0xfaf1e2,0x8f0a12,{wide:28,tall:28,yaw:-.22});house(338,668,-34,1.2,0xf0d3ad,0xb40101,{tall:40,yaw:-.42});
      mound(711,46,-4,0xdfebff,2.2,1.2);firtree(20,692,16,.8);firtree(384,692,16,.85);
      for(const s of [0,1]){const X=x=>s?W-x:x;pine([[X(-12),48,-8],[X(26),20,-4],[X(88),6,-4],[X(136),0,-6]],{snow:1,size:15});const b=bow(0,0,0,1,0xb40101);place(b,X(38),32,28,6.6,.1,s?-.2:.2,s?.2:-.2);bauble(X(80),38,18,11,0xb40101,{band:0xffffff,hang:16});bauble(X(16),72,16,9.5,SILVER,{band:0xb40101});bauble(X(108),24,14,7,GOLD,{hang:10});}
      // The brand plaque hangs from the garland.
      const plaque=new T.Shape(),w=62,h=21,q=9;plaque.moveTo(-w+q,-h);plaque.lineTo(w-q,-h);plaque.quadraticCurveTo(w,-h,w,-h+q);plaque.lineTo(w,h-q);plaque.quadraticCurveTo(w,h,w-q,h);plaque.lineTo(-w+q,h);plaque.quadraticCurveTo(-w,h,-w,h-q);plaque.lineTo(-w,-h+q);plaque.quadraticCurveTo(-w,-h,-w+q,-h);
      place(mesh(new T.ExtrudeGeometry(plaque,{depth:4,bevelEnabled:true,bevelSize:1.6,bevelThickness:1.6,bevelSegments:5}),mat('plaque',()=>new T.MeshPhysicalMaterial({color:0xb40101,roughness:.28,clearcoat:1,clearcoatRoughness:.08}))),200,36,14);
      const words=mat('words',()=>new T.MeshPhysicalMaterial({map:drawn(1024,340,(c,cw,ch)=>{c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 230px system-ui,Arial';c.fillText('KW RED',cw/2,ch/2+8,cw-70);}),transparent:true,alphaTest:.25,roughness:.35,envMapIntensity:.6}));
      place(mesh(new T.PlaneGeometry(118,39),words),200,36,21);
      for(const x of [158,242])place(mesh(new T.CylinderGeometry(.6,.6,24,8),metal(GOLD,.2)),x,4,10);
      banner(0xb40101,0xffffff,{y:682});
    }
  };

  function bake(name,scale=2){
    seed=7;if(stage)scene.remove(stage);stage=new T.Group();scene.add(stage);
    for(const o of scene.children)if(o!==stage&&!o.isLight)o.visible=false;
    ART[name]();
    for(const g of furs)g.instanceCount=LAYERS;
    const w=1080,h=1920;renderer.setScissorTest(false);renderer.setSize(w*scale,h*scale,false);
    key.position.set(-420,760,900);key.intensity=2.2;key.color.set(0xffeed8);flex.key.value.set(-.4,.62,.68).normalize();flex.light.value.setRGB(1,1,1);rim.position.set(500,300,-600);rim.intensity=1.7;ambient.intensity=.66;scene.environmentIntensity=1;renderer.toneMappingExposure=1;
    renderer.clear();renderer.render(scene,camera);
    // A soft contact shadow separates the artwork from any background.
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';
    const flat=document.createElement('canvas');flat.width=w;flat.height=h;const f=flat.getContext('2d');f.imageSmoothingQuality='high';f.drawImage(renderer.domElement,0,0,w,h);
    g.shadowColor='#0009';g.shadowBlur=26;g.shadowOffsetY=11;g.drawImage(flat,0,0);
    return c;
  }
  return {bake,names:Object.keys(ART)};
}
