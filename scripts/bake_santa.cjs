// Render the same 3D model for low-power devices that cannot run live WebGL.
// Run at the project root with Playwright, sharp and localhost:8241.
const fs=require('node:fs'),sharp=require('sharp'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{
 const p=await b.newPage({serviceWorkers:'block'});
 await p.goto('http://127.0.0.1:8241/santa/manifest.json');
 const size=448;
 console.log(await p.evaluate(async n=>{
   const {createNoel}=await import('./actor.js');
   const a=window.actor=await createNoel(n);
   return [a.calls,a.triangles];
 },size));
 for(const [pose,count,time] of [['walk',24,2],['sit',32,4],['behind',32,4],['hug',8,4],['giant',16,1.795],['wave',40,5],['gift',32,2.4],['dance',32,3.2],['snow',32,3.2],['hearts',32,3.2],['close',24,5]]){
   if(process.argv.length>2 && !process.argv.slice(2).includes(pose)) continue;
   const frames=[],shoot=(i,keep)=>p.evaluate(([pose,t,clock,keep])=>{
     const near=pose==='close';
     const c=actor.render(near?'wave':pose,t,pose==='walk'?.57:0,1,{outer:near||pose==='wave',near:near?1:0,clock,...(near?{view:{x:0,y:157,s:84}}:{})});
     return keep?c.toDataURL():'';
   },[pose,time*((i+count)%count)/count+(pose==='hug'?.1:0),2+time*i/count,keep]);
   // Let the fingers and the hat tip settle into the loop first.
   for(let i=-6;i<0;i++) await shoot(i,false);
   for(let i=0;i<count;i++){
     const input=Buffer.from((await shoot(i,true)).split(',')[1],'base64');
     if(pose==='wave' && i===11) fs.writeFileSync('santa/card.png',await sharp(input).png({palette:true,quality:92}).toBuffer());
     frames.push({input,top:Math.floor(i/8)*size,left:i%8*size});
   }
   const sheet=await sharp({create:{width:size*8,height:size*(count/8),channels:4,background:'#00000000'}})
     .composite(frames).png().toBuffer();
   const width=count===32||pose==='walk'?2560:pose==='close'?3200:size*8;
   await sharp(sheet).resize(width).webp({quality:pose==='close'?74:84,alphaQuality:90}).toFile('santa/'+pose+'.webp');
   console.log(pose,count);
 }
 } finally { await b.close(); }
})();
