// Render the picker thumbnails from the live 3D lenses into santa/lenses.webp.
// Run at the project root with Playwright, sharp and a server on port 8241.
const sharp=require('sharp'),{chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
    const p=await b.newPage({serviceWorkers:'block'});
    await p.goto('http://127.0.0.1:8241/santa/manifest.json');
    const cells=await p.evaluate(async()=>{
      const {createLenses,LENSES}=await import('./lenses.js');
      const L=createLenses(),size=704,out=[];
      const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');
      const crop=async(name,[x,y,z],turn=.32)=>{
        g.clearRect(0,0,size,size);
        L.draw(g,[{slot:0,q:[0,Math.sin(turn/2),0,Math.cos(turn/2)],t:[x,y,z],pts:null,jaw:0}],{now:1200,style:name,still:true,scale:1});
        return c.toDataURL('image/png');
      };
      const view={classic:[-1.6,-12.5,-34],nick:[-1.2,-3.5,-50],berry:[-.5,-12.8,-38],elf:[1.4,-15.5,-42],deer:[0,-11.6,-42],snowman:[-.6,-9.8,-39],gold:[0,-14.6,-31],ice:[0,-14.6,-33],tree:[0,-16.2,-37],y27:[0,-6.2,-27],beanie:[0,-13.7,-35]};
      for(const name of LENSES)out.push(await crop(name,view[name],name==='y27'?0:.26));
      L.dispose();return out;
    });
    const size=176,art=[];
    for(const [i,url] of cells.entries())art.push({input:await sharp(Buffer.from(url.split(',')[1],'base64')).resize(size,size).png().toBuffer(),left:i*size,top:0});
    // The mixed cell shows three of the set together.
    const small=async(i,s)=>sharp(Buffer.from(cells[i].split(',')[1],'base64')).resize(s,s).png().toBuffer();
    art.push({input:await small(3,100),left:11*size+4,top:12},{input:await small(6,96),left:11*size+76,top:20},{input:await small(0,112),left:11*size+34,top:62});
    await sharp({create:{width:12*size,height:size,channels:4,background:'#00000000'}}).composite(art).webp({quality:88,alphaQuality:92}).toFile('santa/lenses.webp');
  }finally{await b.close();}
})();
