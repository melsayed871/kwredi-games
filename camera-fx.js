// Colour looks and party frames for the camera. Everything is painted straight
// onto the export canvas, so the preview, the JPEG and the video always match.
'use strict';
const CameraFX=(()=>{
  const TAU=Math.PI*2;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

  // Looks are stacks of blend layers. They run on the GPU in every current
  // browser, including Safari, which has no canvas filters.
  // [operation, colour, strength]. 'self' multiplies contrast back in.
  const LOOKS=[
    ['Natural','طبيعي','linear-gradient(135deg,#f7d9c4,#8fb7d9)',[]],
    ['Warm','دافي','linear-gradient(135deg,#ffcf8f,#c9582e)',[['soft-light','#ffae63',.5],['screen','#3a1c0a',.4]]],
    ['Golden','دهبي','linear-gradient(135deg,#ffe27a,#a8590c)',[['multiply','#ffe3ab',.55],['soft-light','#ff9d2e',.5],['vignette','#3a1500',.5]]],
    ['Rose','وردي','linear-gradient(135deg,#ffc3d8,#b8407a)',[['soft-light','#ff86b4',.45],['screen','#33101f',.45]]],
    ['Frost','تلج','linear-gradient(135deg,#e8f8ff,#3a76b8)',[['soft-light','#86c9ff',.6],['screen','#0c2442',.5],['vignette','#dff3ff',.34]]],
    ['Vivid','زاهي','linear-gradient(135deg,#ff4d5e,#ffb800,#00a884)',[['saturation','#ff0000',.17],['self','soft-light',.38]]],
    ['Film','فيلم','linear-gradient(135deg,#e6d2b0,#5a5068)',[['multiply','#fff0d2',.7],['lighten','#231a2b',.85],['soft-light','#b08a6a',.3],['vignette','#0c0712',.55],['grain','',.11]]],
    ['Noir','أبيض وأسود','linear-gradient(135deg,#fff,#111)',[['saturation','#000000',1],['self','soft-light',.42],['vignette','#000000',.5]]]
  ];
  let noise;
  function grain(){
    if(noise)return noise;
    noise=document.createElement('canvas');noise.width=noise.height=256;
    const c=noise.getContext('2d'),d=c.createImageData(256,256);
    for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;}
    c.putImageData(d,0,0);return noise;
  }
  function look(g,w,h,id,now=0){
    const layers=LOOKS[id]?.[3];if(!layers?.length)return;
    g.save();
    for(const [op,color,alpha] of layers){
      g.globalAlpha=alpha;
      if(op==='self'){g.globalCompositeOperation=color;g.drawImage(g.canvas,0,0,w,h);continue;}
      if(op==='vignette'){
        g.globalCompositeOperation='source-over';
        const r=g.createRadialGradient(w/2,h*.48,Math.min(w,h)*.42,w/2,h*.48,Math.hypot(w,h)*.56);
        r.addColorStop(0,color+'00');r.addColorStop(1,color);g.fillStyle=r;
      }else if(op==='grain'){
        g.globalCompositeOperation='overlay';
        const k=w/540,x=(now*7.13%256),y=(now*3.71%256),p=g.createPattern(grain(),'repeat');
        g.save();g.scale(k,k);g.translate(-x,-y);g.fillStyle=p;g.fillRect(x,y,w/k,h/k);g.restore();continue;
      }else {g.globalCompositeOperation=op;g.fillStyle=color;}
      g.fillRect(0,0,w,h);
    }
    g.restore();
  }

  // Name, Arabic name, accent, base, caption, artwork, and how much of the
  // bottom (in 400ths of the width) the caption needs clear of the buttons.
  // Artwork is rendered in 3D by scripts/bake_frames.cjs into frames/*.webp.
  const FRAMES=[
    ['Christmas 2026','كريسماس ٢٠٢٦','#ffdd92','#87041c','Merry Christmas 2026','christmas',62],
    ['New Year 2027','سنة جديدة ٢٠٢٧','#ffdc83','#18111e','Happy New Year 2027','newyear',62],
    ['Midnight','نص الليل','#ffe08c','#141035','HELLO 2027','midnight',62],
    ['Snow globe','تلج','#dcfaff','#144674','Winter 2026','snow',62],
    ['Fireworks','ألعاب نارية','#ff98e9','#490e4f','Cheers to 2027!','fireworks',62],
    ['Gala 2026','حفلة ٢٠٢٦','#ffd072','#082e29','Holiday Party 2026','gala',62],
    ['Candy cane','كاندي كين','#ffffff','#b50a22','Sweet Christmas 2026','candy',62],
    ['Polaroid','بولارويد','#b40101','#f1ebe2','Christmas 2026','polaroid',98],
    ['KW RED','KW RED','#ffffff','#b40101','Season’s Greetings','red',60],
    ['Clean','بدون إطار','#ffffff','#252536','','']
  ];
  const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const glows=new Map();
  function glow(color){
    if(!glows.has(color)){
      const c=make(48,48),g=c.getContext('2d'),r=g.createRadialGradient(24,24,0,24,24,24);
      r.addColorStop(0,'#fff');r.addColorStop(.16,color);r.addColorStop(.42,color+'66');r.addColorStop(1,color+'00');
      g.fillStyle=r;g.fillRect(0,0,48,48);glows.set(color,c);
    }
    return glows.get(color);
  }
  // Load a frame when it is first chosen. The rest stay on the server.
  const artwork=new Map();
  function load(kind){
    if(!artwork.has(kind)){
      const image=new Image();image.decoding='async';
      image.onerror=()=>setTimeout(()=>artwork.delete(kind),4000);
      image.src='frames/'+kind+'.webp?v=43';artwork.set(kind,image);
    }
    const image=artwork.get(kind);return image.complete&&image.naturalWidth?image:null;
  }
  // Night scenes darken the top and bottom a little so the lights glow.
  const MOOD={midnight:['#0a0c33',.55,.62],fireworks:['#1c0526',.62,.7],snow:['#123a66',.26,.3],gala:['#04211b',.34,.4]};
  function wash(g,w,h,[base,top,low]){
    const hex=v=>Math.round(255*v).toString(16).padStart(2,'0'),r=g.createLinearGradient(0,0,0,h);
    r.addColorStop(0,base+hex(top));r.addColorStop(.26,base+'00');r.addColorStop(.7,base+'00');r.addColorStop(1,base+hex(low));
    g.fillStyle=r;g.fillRect(0,0,w,h);
  }
  // Captions are live text on the rendered banner, so they stay sharp.
  function captionOn(g,w,h,kind,accent,label){
    g.save();g.textAlign='center';g.direction='ltr';
    if(kind==='polaroid'){
      g.fillStyle='#2b2320';g.font='italic 29px "Snell Roundhand","Segoe Script","Brush Script MT",Georgia,cursive';g.fillText(label,w/2,h-50);
      g.fillStyle=accent;g.font='bold 11px system-ui';g.fillText('K W   R E D',w/2,h-26);g.restore();return;
    }
    const y=kind==='red'?682:677;
    g.shadowColor='#0007';g.shadowBlur=3;g.shadowOffsetY=1.4;
    if(kind==='red'){g.fillStyle='#fff';g.font='italic bold 22px Georgia,serif';g.fillText(label,w/2,y+3,210);g.font='600 10.5px system-ui';g.fillText('2026  ✦  2027',w/2,y+17);}
    else {
      g.fillStyle=accent;g.font='bold 10px system-ui';g.fillText('K W   R E D',w/2,y-7.5);
      g.fillStyle='#fff';g.font='italic bold 20.5px Georgia,serif';g.fillText(label,w/2,y+13,206);
    }
    g.restore();
  }
  // Seeded flakes at three depths. Near ones are larger, softer and faster.
  function snowfall(g,w,h,t,count,tint='#ffffff'){
    const dot=glow(tint);
    for(let i=0;i<count;i++){
      const near=i%3,size=[4.4,8,17][near],y=((i*.61803*h)+t*(16+near*17+(i%5)*3))%(h+30)-15;
      const x=((i*97.3)%w)+Math.sin(t*.8+i*1.7)*(5+near*7);
      g.globalAlpha=[.95,.75,.34][near];g.drawImage(dot,x-size/2,y-size/2,size,size);
    }
    g.globalAlpha=1;
  }
  function sparkle(g,w,h,t,count,color){
    const dot=glow(color);
    for(let i=0;i<count;i++){
      const k=Math.sin(t*2.1+i*2.4),edge=6+((i*37)%30),x=i%2?w-edge:edge,y=(i*.618*h)%h;
      if(k<=0)continue;const s=(3+(i%4)*2.6)*k;g.globalAlpha=k;g.drawImage(dot,x-s,y-s,2*s,2*s);
      if(i%5===0){g.strokeStyle='#fff';g.lineWidth=.7;g.beginPath();g.moveTo(x-s*1.5,y);g.lineTo(x+s*1.5,y);g.moveTo(x,y-s*1.5);g.lineTo(x,y+s*1.5);g.stroke();}
    }
    g.globalAlpha=1;
  }
  function confetti(g,w,h,t,colors,count=46){
    for(let i=0;i<count;i++){
      const side=i%2,y=((i*.618*h)+t*(24+(i%5)*9))%(h+16)-8,x=(side?w-34:4)+((i*29)%30)+Math.sin(t*1.5+i)*4;
      g.save();g.translate(x,y);g.rotate(t*1.8+i);g.scale(1,Math.cos(t*4+i*1.3));g.globalAlpha=.92;g.fillStyle=colors[i%colors.length];
      if(i%4)g.fillRect(-2,-3.4,4,6.8);else {g.beginPath();g.arc(0,0,2.5,0,TAU);g.fill();}g.restore();
    }
    g.globalAlpha=1;
  }
  function burst(g,x,y,r,k,colors,seed){
    // Sparks slow down, fall and fade, each with a short tail.
    const n=34,out=1-Math.pow(1-k,3),fade=Math.min(1,(1-k)*1.9);
    g.save();g.globalCompositeOperation='lighter';g.lineCap='round';
    for(let i=0;i<n;i++){
      const a=i/n*TAU+seed,v=r*(i%2?1:.66),x1=x+Math.cos(a)*v*out,y1=y+Math.sin(a)*v*out+r*.34*k*k,back=Math.max(0,out-.17);
      g.globalAlpha=fade*(.6+.4*Math.sin(i*5+k*26));g.strokeStyle=colors[i%colors.length];g.lineWidth=1.7*(1-k*.5);
      g.beginPath();g.moveTo(x+Math.cos(a)*v*back,y+Math.sin(a)*v*back+r*.34*(k*.8)**2);g.lineTo(x1,y1);g.stroke();
      g.drawImage(glow(colors[i%colors.length]),x1-3,y1-3,6,6);
    }
    if(k<.12){const s=r*.45*(1-k/.12);g.globalAlpha=.32;g.drawImage(glow(colors[0]),x-s,y-s,2*s,2*s);}
    g.restore();
  }
  const BULBS=['#ff5a4d','#ffd257','#59e08a','#62b6ff'];
  // Fairy lights follow the rendered garland.
  const LIGHTS=[[-2,70],[14,92],[6,118],[34,36],[58,18],[84,24],[108,10],[132,26],[156,14],[180,26],[200,10]];
  const MOVE={
    christmas(g,w,h,t){
      LIGHTS.forEach(([x,y],i)=>{const k=.35+.65*Math.max(0,Math.sin(t*2.2+i*1.9)),s=7+5*k;g.globalAlpha=k;for(const X of i===10?[x]:[x,w-x])g.drawImage(glow(BULBS[(i+(X>200?2:0))%4]),X-s,y-s,2*s,2*s);});
      g.globalAlpha=1;snowfall(g,w,h,t,30);
    },
    newyear(g,w,h,t){confetti(g,w,h,t,['#ffe28a','#fff','#d9a441','#f6c64f']);sparkle(g,w,h,t,26,'#ffdf8a');},
    midnight(g,w,h,t){
      // The second hand sweeps the last minute of the year.
      const a=t%60/60*TAU-Math.PI/2;g.strokeStyle='#ff4f66';g.lineCap='round';g.lineWidth=1.1;g.beginPath();g.moveTo(200-Math.cos(a)*7,55-Math.sin(a)*7);g.lineTo(200+Math.cos(a)*31,55+Math.sin(a)*31);g.stroke();
      g.fillStyle='#ffe9b0';g.beginPath();g.arc(200,55,2,0,TAU);g.fill();sparkle(g,w,h,t,40,'#ffe6a0');
    },
    snow(g,w,h,t){snowfall(g,w,h,t,62);},
    fireworks(g,w,h,t){
      const P=[['#ff8ae2','#ffd1f4'],['#ffd257','#fff0b8'],['#69e6ff','#d8fbff'],['#ff6b6b','#ffd0b8'],['#8dff9e','#e3ffd9']];
      for(let i=0;i<5;i++){
        const cycle=t/1.9+i*.41,n=Math.floor(cycle),k=cycle-n,s=n*7.3+i*3.1,side=(n+i)%2;
        burst(g,side?w*(.87+.08*Math.sin(s)):w*(.13+.08*Math.sin(s)),h*(.07+.13*Math.abs(Math.sin(s*1.7))),50+18*Math.sin(s*2.3),k,P[(n+i)%5],s);
      }
    },
    gala(g,w,h,t){sparkle(g,w,h,t,40,'#ffd98a');},
    candy(g,w,h,t){snowfall(g,w,h,t,20);},
    polaroid(){},
    red(g,w,h,t){snowfall(g,w,h,t,34);}
  };
  const cached=new Map();
  // The artwork is scaled once per export size. Only the lights and particles
  // cost anything on each frame.
  function frame(g,w,h,now,id,calm=matchMedia('(prefers-reduced-motion: reduce)').matches){
    const spec=FRAMES[id],kind=spec?.[5];if(!kind)return;
    const art=load(kind);if(!art)return;
    const u=Math.min(w,h)/400,W=w/u,H=h/u,key=kind+w+'x'+h;
    if(!cached.has(key)){
      const c=make(w,h),s=c.getContext('2d');s.imageSmoothingQuality='high';
      // Artwork is 9:16. Other shapes keep its top and bottom at full width.
      const tall=w*16/9;
      if(Math.abs(tall-h)<2)s.drawImage(art,0,0,w,h);
      else {const half=Math.min(h/2,tall/2),k=art.naturalHeight/tall;s.drawImage(art,0,0,art.naturalWidth,half*k,0,0,w,half);s.drawImage(art,0,art.naturalHeight-half*k,art.naturalWidth,half*k,0,h-half,w,half);}
      s.scale(u,u);s.translate(0,H-711.11);captionOn(s,W,711.11,kind,spec[2],spec[4]);
      if(cached.size>2)cached.delete(cached.keys().next().value);
      cached.set(key,c);
    }
    const t=calm?3.2:now/1000,behind=kind==='fireworks';
    g.save();g.scale(u,u);if(MOOD[kind])wash(g,W,H,MOOD[kind]);if(behind)MOVE[kind](g,W,H,t);g.restore();
    g.drawImage(cached.get(key),0,0);
    if(!behind){g.save();g.scale(u,u);MOVE[kind](g,W,H,t);g.restore();}
  }
  return {LOOKS,FRAMES,look,frame,load:id=>FRAMES[id]?.[5]&&load(FRAMES[id][5]),clear(){cached.clear();}};
})();
