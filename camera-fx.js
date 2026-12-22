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

  // Name, Arabic name, accent, base, caption, painter.
  const FRAMES=[
    ['Christmas 2026','كريسماس ٢٠٢٦','#ffdd92','#87041c','Merry Christmas 2026','christmas'],
    ['New Year 2027','سنة جديدة ٢٠٢٧','#ffdc83','#18111e','Happy New Year 2027','newyear'],
    ['Midnight','نص الليل','#ffe08c','#141035','HELLO 2027','midnight'],
    ['Snow globe','تلج','#dcfaff','#144674','Winter 2026','snow'],
    ['Fireworks','ألعاب نارية','#ff98e9','#490e4f','Cheers to 2027!','fireworks'],
    ['Gala 2026','حفلة ٢٠٢٦','#ffd072','#082e29','Holiday Party 2026','gala'],
    ['Candy cane','كاندي كين','#ffffff','#b50a22','Sweet Christmas 2026','candy'],
    ['Polaroid','بولارويد','#b40101','#fbf7f0','Christmas 2026','polaroid'],
    ['KW RED','KW RED','#ffffff','#b40101','Season’s Greetings','red'],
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
  // The four painted ornaments: garland, mirror balls, jewel, green bow.
  function decal(g,art,index,x,y,size,turn=0,mirror=false){
    const half=art?.naturalWidth/2;if(!half)return;
    const top=[.08,.08,.94,1.04][index],tall=[.82,.86,.96,.88][index];
    g.save();g.translate(x,y);g.rotate(turn);if(mirror)g.scale(-1,1);
    g.drawImage(art,index%2*half,top*half,half,tall*half,-size/2,-size*tall/2,size,size*tall);g.restore();
  }
  const both=(g,w,paint)=>{for(const side of [0,1]){g.save();if(side){g.translate(w,0);g.scale(-1,1);}paint(side);g.restore();}};
  const box=(g,x,y,w,h,r)=>{g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);};
  // A string of bulbs hangs between points along the top edge.
  function strand(w,y,drops,sag,count){
    const bulbs=[],span=w/drops;
    for(let i=0;i<count;i++){
      const x=(i+.5)/count*w,k=(x%span)/span;
      bulbs.push([x,y+sag*4*k*(1-k)]);
    }
    return bulbs;
  }
  function wire(g,w,y,drops,sag){
    const span=w/drops;
    g.strokeStyle='#10301c';g.lineWidth=1.7;g.beginPath();
    for(let i=0;i<drops;i++){g.moveTo(i*span,y);g.quadraticCurveTo((i+.5)*span,y+2*sag,(i+1)*span,y);}
    g.stroke();
  }
  function ribbon(g,w,h,accent,base,label,serif){
    const y=h-34,half=122;
    g.save();g.translate(w/2,y);
    g.shadowColor='#0008';g.shadowBlur=9;g.shadowOffsetY=3;
    const fill=g.createLinearGradient(0,-24,0,24);fill.addColorStop(0,base);fill.addColorStop(1,shade(base,-.42));
    box(g,-half,-24,2*half,48,24);g.fillStyle=fill;g.fill();
    g.shadowColor='transparent';g.lineWidth=1.6;g.strokeStyle=accent;g.stroke();
    box(g,-half+4,-20,2*half-8,40,20);g.lineWidth=.7;g.globalAlpha=.55;g.stroke();g.globalAlpha=1;
    g.textAlign='center';g.direction='ltr';g.fillStyle=accent;g.font='bold 10px system-ui';g.fillText('K W   R E D',0,-7.5);
    g.fillStyle='#fff';g.font=serif?'italic bold 19.5px Georgia,serif':'bold 16.5px system-ui';g.fillText(label,0,12.5,2*half-34);
    g.restore();
  }
  function shade(hex,k){
    const n=parseInt(hex.slice(1),16),f=v=>clamp(Math.round(k<0?v*(1+k):v+(255-v)*k),0,255);
    return '#'+[n>>16,n>>8&255,n&255].map(v=>f(v).toString(16).padStart(2,'0')).join('');
  }
  const wash=(g,w,h,base,top=.42,low=.72)=>{
    const hex=v=>Math.round(255*v).toString(16).padStart(2,'0'),r=g.createLinearGradient(0,0,0,h);
    r.addColorStop(0,base+hex(top));r.addColorStop(.17,base+'00');r.addColorStop(.8,base+'00');r.addColorStop(1,base+hex(low));
    g.fillStyle=r;g.fillRect(0,0,w,h);
  };
  // Snow piled along the bottom, with a soft blue shadow.
  function drift(g,w,h,height,seed=0){
    const r=g.createLinearGradient(0,h-height-8,0,h);r.addColorStop(0,'#fff');r.addColorStop(1,'#bcdcf5');
    g.fillStyle=r;g.beginPath();g.moveTo(0,h);
    for(let x=0;x<=w;x+=4)g.lineTo(x,h-height*(.55+.25*Math.sin(x*.021+seed)+.2*Math.sin(x*.047+seed*2)));
    g.lineTo(w,h);g.fill();
  }
  const STILL={
    christmas(g,w,h,art,[,,accent,base]){
      wash(g,w,h,base);wire(g,w,2,3,19);
      both(g,w,()=>{decal(g,art,0,44,34,136,-.1);decal(g,art,0,43,h-34,132,.05);});
      decal(g,art,2,w/2,22,40);
    },
    newyear(g,w,h,art,[,,accent,base]){
      wash(g,w,h,base,.5,.8);
      g.strokeStyle=accent;g.lineWidth=1.5;box(g,8,8,w-16,h-16,20);g.stroke();g.globalAlpha=.5;g.lineWidth=.8;box(g,12,12,w-24,h-24,17);g.stroke();g.globalAlpha=1;
      both(g,w,side=>{decal(g,art,1,47,46,132,-.12);decal(g,art,1,44,h-54,122,.2);});
    },
    midnight(g,w,h,art,[,,accent,base]){
      wash(g,w,h,base,.8,.86);
      const cx=w/2,cy=52,r=40;
      g.fillStyle='#0b0a24e0';g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();
      const ring=g.createLinearGradient(cx-r,cy-r,cx+r,cy+r);ring.addColorStop(0,'#fff3c0');ring.addColorStop(.5,'#c98a22');ring.addColorStop(1,'#ffe9a4');
      g.strokeStyle=ring;g.lineWidth=4;g.stroke();
      g.fillStyle=accent;g.textAlign='center';g.textBaseline='middle';g.direction='ltr';g.font='bold 8.5px Georgia,serif';
      ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].forEach((n,i)=>{const a=i*TAU/12-Math.PI/2;g.fillText(n,cx+Math.cos(a)*(r-9.5),cy+Math.sin(a)*(r-9.5));});
      g.textBaseline='alphabetic';g.strokeStyle='#ffe9b0';g.lineCap='round';
      for(const [a,l,t] of [[-Math.PI/2-.075,17,3.2],[-Math.PI/2-.02,25,2]]){g.lineWidth=t;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*l,cy+Math.sin(a)*l);g.stroke();}
      both(g,w,()=>{
        g.strokeStyle=accent;g.lineWidth=1.3;g.beginPath();g.moveTo(9,h*.5);g.lineTo(9,30);g.quadraticCurveTo(9,9,30,9);g.lineTo(w/2-50,9);g.stroke();
        decal(g,art,1,34,h-46,98,.15);
      });
    },
    snow(g,w,h,art,[,,accent,base]){
      wash(g,w,h,base,.42,.5);
      // Frosted glass creeps in from the edges.
      const r=g.createRadialGradient(w/2,h*.47,w*.42,w/2,h*.47,h*.6);r.addColorStop(0,'#eafaff00');r.addColorStop(.62,'#eafaff30');r.addColorStop(1,'#f4fcffd0');
      g.fillStyle=r;g.fillRect(0,0,w,h);
      g.strokeStyle='#ffffffa8';g.lineWidth=.9;g.lineCap='round';
      both(g,w,()=>{for(const low of [0,1]){g.save();if(low){g.translate(0,h);g.scale(1,-1);}
        for(let i=0;i<9;i++){const a=.08+i*.18,l=66+30*Math.sin(i*2.7);
          for(let k=0;k<1;k+=.14){const x=Math.cos(a)*l*k,y=Math.sin(a)*l*k,s=13*(1-k);
            g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l*.14,y+Math.sin(a)*l*.14);
            for(const d of [-.8,.8]){g.moveTo(x,y);g.lineTo(x+Math.cos(a+d)*s,y+Math.sin(a+d)*s);}g.stroke();}}
        g.restore();}decal(g,art,2,40,42,66);});
      drift(g,w,h,52,1.2);drift(g,w,h,30,4);
    },
    fireworks(g,w,h,art,[,,accent,base]){
      wash(g,w,h,base,.7,.86);
      // A quiet skyline for the bursts to rise behind.
      g.fillStyle='#12041cd8';g.beginPath();g.moveTo(0,h);
      for(let i=0,x=0;x<w;i++){const b=15+((i*37)%19),t=26+((i*53)%44);g.lineTo(x,h-t);g.lineTo(x+b,h-t);x+=b;}
      g.lineTo(w,h);g.fill();
      g.fillStyle='#ffd98a';for(let i=0;i<70;i++){g.globalAlpha=.3+.5*((i*7)%10)/10;g.fillRect((i*47)%w,h-6-((i*31)%44),1.5,2.2);}g.globalAlpha=1;
    },
    gala(g,w,h,art,[,,accent,base]){
      wash(g,w,h,base,.6,.86);
      const gold=g.createLinearGradient(0,0,w,h);gold.addColorStop(0,'#fff1bd');gold.addColorStop(.5,'#c98f2f');gold.addColorStop(1,'#ffe9a8');g.strokeStyle=gold;
      both(g,w,()=>{for(const low of [0,1]){g.save();if(low){g.translate(0,h);g.scale(1,-1);}
        g.lineWidth=1.4;for(let i=0;i<4;i++){g.globalAlpha=1-i*.2;g.beginPath();g.moveTo(8+i*5,118-i*18);g.lineTo(8+i*5,30+i*5);g.lineTo(30+i*5,8+i*5);g.lineTo(118-i*18,8+i*5);g.stroke();}
        g.globalAlpha=.85;for(let i=0;i<7;i++){const a=.13+i*.217;g.beginPath();g.moveTo(26+Math.cos(a)*9,26+Math.sin(a)*9);g.lineTo(26+Math.cos(a)*(32+(i%2)*8),26+Math.sin(a)*(32+(i%2)*8));g.stroke();}
        g.restore();}});
      g.globalAlpha=1;decal(g,art,3,w/2,33,86);
    },
    candy(g,w,h,art,[,,accent,base]){
      const t=15;
      g.save();box(g,0,0,w,h,0);g.beginPath();g.rect(0,0,w,h);if(g.roundRect)g.roundRect(t,t,w-2*t,h-2*t,22);else g.rect(t,t,w-2*t,h-2*t);g.clip('evenodd');
      g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#cf0a24';
      for(let x=-h;x<w+h;x+=30){g.beginPath();g.moveTo(x,0);g.lineTo(x+15,0);g.lineTo(x+15-h,h);g.lineTo(x-h,h);g.fill();}
      const r=g.createLinearGradient(0,0,t,0);
      g.strokeStyle='#ffffff90';g.lineWidth=3;box(g,4,4,w-8,h-8,26);g.stroke();g.restore();
      g.strokeStyle='#0003';g.lineWidth=2;box(g,t,t,w-2*t,h-2*t,22);g.stroke();
      const s=g.createLinearGradient(0,h*.8,0,h);s.addColorStop(0,base+'00');s.addColorStop(1,base+'aa');g.save();box(g,t,t,w-2*t,h-2*t,22);g.clip();g.fillStyle=s;g.fillRect(0,h*.8,w,h*.2);g.restore();
      decal(g,art,0,w/2,24,150);both(g,w,()=>decal(g,art,0,33,h-24,94,.06));
    },
    polaroid(g,w,h,art,[,,accent,base,label]){
      const t=16,low=92;
      g.beginPath();g.rect(0,0,w,h);if(g.roundRect)g.roundRect(t,t,w-2*t,h-t-low,4);else g.rect(t,t,w-2*t,h-t-low);
      const paper=g.createLinearGradient(0,0,w,h);paper.addColorStop(0,'#fffdf8');paper.addColorStop(1,'#f0e9dd');g.fillStyle=paper;g.fill('evenodd');
      g.strokeStyle='#0002';g.lineWidth=1.4;box(g,t,t,w-2*t,h-t-low,4);g.stroke();
      g.fillStyle='#2b2320';g.textAlign='center';g.direction='ltr';g.font='italic 27px "Snell Roundhand","Segoe Script","Brush Script MT",Georgia,cursive';g.fillText(label,w/2,h-42);
      g.fillStyle=accent;g.font='bold 11px system-ui';g.fillText('K W   R E D',w/2,h-19);
      decal(g,art,0,48,34,112,-.24);decal(g,art,2,w-34,h-46,50,.2);decal(g,art,2,34,h-46,34,-.2);
    },
    red(g,w,h,art,[,,accent,base,label]){
      const r=g.createLinearGradient(0,h-150,0,h);r.addColorStop(0,'#b4010100');r.addColorStop(.42,'#b40101d8');r.addColorStop(1,'#7d0008');
      g.fillStyle=r;g.fillRect(0,h-150,w,150);
      g.strokeStyle='#fff';g.lineWidth=2;box(g,11,11,w-22,h-22,16);g.stroke();
      g.fillStyle='#b40101';box(g,w/2-49,0,98,37,[0,0,14,14]);g.fill();
      g.textAlign='center';g.direction='ltr';g.fillStyle='#fff';g.font='900 20px system-ui,Arial';g.fillText('KW RED',w/2,26);
      g.font='italic bold 24px Georgia,serif';g.fillText(label,w/2,h-47);g.font='600 12px system-ui';g.globalAlpha=.92;g.fillText('2026  ✦  2027',w/2,h-26);g.globalAlpha=1;
      both(g,w,()=>decal(g,art,2,33,h-43,40));
    }
  };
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
    if(k<.16){const s=r*.7*(1-k/.16);g.globalAlpha=.8;g.drawImage(glow(colors[0]),x-s,y-s,2*s,2*s);}
    g.restore();
  }
  const BULBS=['#ff5a4d','#ffd257','#59e08a','#62b6ff'];
  const MOVE={
    christmas(g,w,h,t){
      strand(w,2,3,19,21).forEach(([x,y],i)=>{const k=.45+.55*Math.max(0,Math.sin(t*2.4+i*1.9)),s=9+3*k;g.globalAlpha=k;g.drawImage(glow(BULBS[i%4]),x-s,y+3-s,2*s,2*s);});
      g.globalAlpha=1;snowfall(g,w,h,t,30);
    },
    newyear(g,w,h,t){confetti(g,w,h,t,['#ffe28a','#fff','#d9a441','#f6c64f']);sparkle(g,w,h,t,26,'#ffdf8a');},
    midnight(g,w,h,t){
      const a=t%60/60*TAU-Math.PI/2;g.strokeStyle='#ff5b6e';g.lineWidth=1.2;g.beginPath();g.moveTo(w/2,52);g.lineTo(w/2+Math.cos(a)*28,52+Math.sin(a)*28);g.stroke();
      g.fillStyle='#ffe9b0';g.beginPath();g.arc(w/2,52,2.8,0,TAU);g.fill();sparkle(g,w,h,t,44,'#ffe6a0');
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
    candy(g,w,h,t){snowfall(g,w,h,t,22);},
    polaroid(){},
    red(g,w,h,t){sparkle(g,w,h,t,26,'#ffffff');}
  };
  const cached=new Map();
  // Static artwork is painted once per size. Only the lights and particles
  // cost anything on each frame.
  function frame(g,w,h,now,id,art,calm=matchMedia('(prefers-reduced-motion: reduce)').matches){
    const spec=FRAMES[id],kind=spec?.[5];if(!kind)return;
    const u=Math.min(w,h)/400,W=w/u,H=h/u,key=id+':'+w+'x'+h+(art?.naturalWidth?'':'-');
    if(!cached.has(key)){
      const c=make(w,h),s=c.getContext('2d');s.scale(u,u);
      s.save();STILL[kind](s,W,H,art,spec);s.restore();
      if(kind!=='polaroid'&&kind!=='red')ribbon(s,W,H,spec[2],spec[3],spec[4],kind==='newyear'||kind==='gala');
      if(cached.size>3)cached.delete(cached.keys().next().value);
      cached.set(key,c);
    }
    g.save();g.drawImage(cached.get(key),0,0);g.scale(u,u);MOVE[kind](g,W,H,calm?3.2:now/1000);g.restore();
  }
  // Small previews for the picker, drawn over a neutral portrait backdrop.
  function preview(id,art){
    const c=make(108,192),big=make(400,711),g=big.getContext('2d'),r=g.createLinearGradient(0,0,0,711);
    r.addColorStop(0,'#8a7a86');r.addColorStop(1,'#3d3345');g.fillStyle=r;g.fillRect(0,0,400,711);
    g.fillStyle='#d9b8a2';g.beginPath();g.ellipse(200,310,72,92,0,0,TAU);g.fill();g.fillStyle='#5c4a63';g.beginPath();g.ellipse(200,610,168,190,0,0,TAU);g.fill();
    frame(g,400,711,3200,id,art,true);
    const p=c.getContext('2d');p.imageSmoothingQuality='high';p.drawImage(big,0,0,108,192);return c;
  }
  return {LOOKS,FRAMES,look,frame,preview,clear(){cached.clear();}};
})();
