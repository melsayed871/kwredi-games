// Run from the game root with Playwright and the same local model fixtures as
// test_trees.cjs. Pass a second directory with private IMG_6995/6998.JPG shots.
// Only guest regions without a rendered Santa enter this synthetic camera test.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fixtures=process.argv[2], photos=process.argv[3];
const root='http://127.0.0.1:8241/';
async function test(engine) {
  const browser=await engine.launch();
  try {
    const page=await browser.newPage({serviceWorkers:'block'});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url()), f=u.pathname.slice(1);
      if (u.origin===new URL(root).origin) {
        if(!f)return r.fulfill({contentType:'text/html',body:'<script src="tracking.js"></script><script src="santa/track.js"></script><script src="santa/matte.js"></script><script src="santa/effect.js"></script>'});
        if(/^IMG_699[58]\.JPG$/.test(f))return r.fulfill({path:path.join(photos,f)});
        return r.fulfill({path:f});
      }
      const file=f.endsWith('face_landmarker.task')?'face_landmarker.task':f.endsWith('.task')?'pose.task':f.endsWith('.tflite')?'face.tflite':
        'deps/node_modules/@mediapipe/tasks-vision/wasm/'+path.basename(f);
      return r.fulfill({path:path.join(fixtures,file),headers:{'Access-Control-Allow-Origin':'*','Cross-Origin-Resource-Policy':'cross-origin'}});
    });
    await page.goto(root);
    for (const count of [2,3,4]) {
      const result=await page.evaluate(async count=>{
        const photos=await Promise.all([5,8].map(async n=>{
          const image=new Image(); image.src='IMG_699'+n+'.JPG'; await image.decode(); return image;
        }));
        const c=document.createElement('canvas'), g=c.getContext('2d',{willReadFrequently:true});
        c.width=760; c.height=620;
        const effect=makeNoelEffect(), probes=[];
        await effect.select('hug');
        const source=()=>{
          g.fillStyle='#444';g.fillRect(0,0,760,620);
          for(let i=0;i<count;i++){
            const image=photos[i%2], x=90+i*135, scale=i%2 ? .425 : .345;
            g.save();g.beginPath();g.rect(x-67,0,135,620);g.clip();
            g.drawImage(image,x-(i%2?596:420)*scale,560-(i%2?1595:1830)*scale,image.width*scale,image.height*scale);
            g.restore();
          }
        };
        for(let j=0;j<70;j++){
          source();effect.capture(c,performance.now(),false,true);
          await new Promise(r=>setTimeout(r,100));
          if(j>=12 && effect.guest?.count===count)break;
        }
        const group=effect.guest;
        for(let i=0;i<count;i++) for(const y of [i%2?181:167,270,350])probes.push([90+i*135,y]);
        const checks=[];
        for(const trick of [null,'hearts']){
          if(trick) await effect.perform(trick);
          source();effect.capture(c,performance.now(),false,true);
          const before=probes.map(([x,y])=>g.getImageData(x,y,1,1).data);
          g.fillStyle='lime';for(const [x,y] of probes)g.fillRect(x,y,2,2);
          effect.draw(g,performance.now()+(trick?1300:0),null);
          checks.push(probes.every(([x,y],i)=>g.getImageData(x,y,1,1).data.every((v,k)=>Math.abs(v-before[i][k])<=4)));
        }
        await effect.select('smart');
        const layout=effect.layout;
        effect.toggleHats(true);
        source();effect.capture(c,performance.now(),false,true);
        const original=g.getImageData(0,0,c.width,c.height).data;
        effect.foreground(g);
        const after=g.getImageData(0,0,c.width,c.height).data;
        // Every guest gets a red cap above the eyes, with the central
        // face and clothing pixels left intact.
        const hats=Array.from({length:count},(_,i)=>{
          let changed=0;
          for(let y=84;y<158;y++)for(let x=70+i*135;x<110+i*135;x++){
            const k=(y*c.width+x)*4;
            if(after[k]>after[k+1]*1.6 && Math.abs(after[k]-original[k])>15)changed++;
          }
          return changed>90;
        });
        effect.reset();
        return {group,checks,hats,layout};
      },count);
      assert.equal(result.group?.count,count);
      assert.equal(result.group.dir,-1,'Santa should stand on the open right side');
      assert.deepEqual(result.checks,[true,true]);
      assert.equal(result.layout,'behind');
      assert.ok(result.hats.every(Boolean),JSON.stringify(result.hats));
      console.log('PASS',engine.name(),count,'guests, masks, automatic back row and hats');
    }
  } finally { await browser.close(); }
}
(async()=>{for(const engine of [chromium,webkit])await test(engine);})().catch(e=>{console.error(e);process.exitCode=1;});
