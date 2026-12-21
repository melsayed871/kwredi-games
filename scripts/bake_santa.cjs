// Render the same 3D model for low-power devices that cannot run live WebGL.
// Run at the project root with Playwright, sharp and localhost:8241.
const fs=require('node:fs'),sharp=require('sharp'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();
 try{
 const p=await b.newPage({serviceWorkers:'block'});
 await p.goto('http://127.0.0.1:8241/santa/manifest.json');
 const size=448;
 console.log(await p.evaluate(async n=>{
   const {createNoel}=await import('./actor.js');
   const a=window.actor=await createNoel(n);
   return [a.calls,a.triangles];
 },size));
 for(const [pose,count,time] of [['sit',32,4],['behind',32,4],['hug',8,4],['giant',16,1.795],['wave',40,5],['gift',32,2.4],['dance',32,3.2],['snow',32,3.2],['hearts',32,3.2]]){
   if(process.argv.length>2 && !process.argv.slice(2).includes(pose)) continue;
   const frames=[];
   for(let i=0;i<count;i++){
     const data=await p.evaluate(([pose,t])=>actor.render(pose,t).toDataURL(),[pose,time*i/count+(pose==='hug'?.1:0)]);
     const input=Buffer.from(data.split(',')[1],'base64');
     if(pose==='wave' && i===8) fs.writeFileSync('santa/card.png',input);
     frames.push({input,top:Math.floor(i/8)*size,left:i%8*size});
   }
   const sheet=await sharp({create:{width:size*8,height:size*(count/8),channels:4,background:'#00000000'}})
     .composite(frames).png().toBuffer();
   const width=count===32?2560:size*8;
   await sharp(sheet).resize(width).webp({quality:87}).toFile('santa/'+pose+'.webp');
   console.log(pose,count);
 }
 } finally { await b.close(); }
})();
