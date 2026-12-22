// Render the 3D frame artwork into frames/*.webp and the picker sheet.
// Run at the project root with Playwright, sharp and a server on port 8241.
// Pass frame names to render only those.
const fs=require('fs'),sharp=require('sharp'),{chromium}=require('playwright');
(async()=>{
  fs.mkdirSync('frames',{recursive:true});
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
    const p=await b.newPage({serviceWorkers:'block'});p.setDefaultTimeout(0);
    p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(/error/i.test(m.type()))console.log(m.text().slice(0,300));});
    await p.goto('http://127.0.0.1:8241/santa/manifest.json');
    const names=await p.evaluate(async()=>{const m=await import('/scripts/frame_art.mjs');window.S=m.studio();return S.names;});
    const wanted=process.argv.slice(2);
    for(const name of names.filter(n=>!wanted.length||wanted.includes(n))){
      const t=Date.now(),url=await p.evaluate(n=>S.bake(n,2).toDataURL('image/png'),name);
      await sharp(Buffer.from(url.split(',')[1],'base64')).webp({quality:80,alphaQuality:86,effort:6}).toFile('frames/'+name+'.webp');
      console.log(name,Math.round((Date.now()-t)/1000)+'s',(fs.statSync('frames/'+name+'.webp').size/1024|0)+'KB');
    }
    // Picker thumbnails: every frame over the same portrait backdrop.
    const w=120,h=213,cells=[];
    const back=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#9a8794"/><stop offset="1" stop-color="#463a50"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#a)"/><ellipse cx="60" cy="182" rx="50" ry="56" fill="#5c4a63"/><rect x="50" y="110" width="20" height="26" fill="#c9a48c"/><ellipse cx="60" cy="94" rx="21" ry="27" fill="#d9b8a2"/></svg>`);
    for(const [i,name] of names.entries())if(fs.existsSync('frames/'+name+'.webp'))cells.push({left:i*w,top:0,input:await sharp(back).composite([{input:await sharp('frames/'+name+'.webp').resize(w,h).png().toBuffer()}]).png().toBuffer()});
    await sharp({create:{width:names.length*w,height:h,channels:3,background:'#252536'}}).composite(cells).webp({quality:84}).toFile('frames/previews.webp');
  }finally{await b.close();}
})();
