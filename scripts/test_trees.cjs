// Run from the project root. The browser uses local files only. Pass a private fixture directory
// with 1.jpg, 2.jpg and 3.jpg. No source photos belong in the game bundle.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = 'http://127.0.0.1:8241/';
const fixtures=process.argv[2];
const out=fs.mkdtempSync(require('node:os').tmpdir()+'/tree-test-');
console.log(out);
async function run(engine) {
  const browser=await engine.launch();
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    page.setDefaultTimeout(9000);
    if(process.env.DEBUG) page.on('console',m=>console.log(m.text().slice(0,140)));
    const errors=[];
    page.on('pageerror',e=>{console.log(e); errors.push(e.message);});
    await page.route(/^https?:/,r=>{
      const url=r.request().url();
      if (process.env.CHECK_SANTA && (url.includes('storage.googleapis.com') || url.includes('cdn.jsdelivr.net'))) {
        const file=url.endsWith('.task')?'pose.task':'deps/node_modules/@mediapipe/tasks-vision/wasm/'+url.split('/').pop();
        return r.fulfill({path:path.join(fixtures,file),headers:{'Access-Control-Allow-Origin':'*','Cross-Origin-Resource-Policy':'cross-origin'}});
      }
      if (!url.startsWith(root)) return r.fulfill({status:204});
      if (url.endsWith('fixture4')) return r.fulfill({path:path.join(fixtures,'pose.jpg')});
      if (/fixture[123]$/.test(url)) return r.fulfill({path:path.join(fixtures,url.slice(-1)+'.jpg')});
      const asset=new URL(url).pathname.slice(1) || 'index.html';
      if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-z0-9.]+$/.test(asset) || !fs.existsSync(asset)) return r.fulfill({status:404});
      return r.fulfill({path:asset});
    });
    await page.addInitScript(()=>{
      localStorage.setItem('kst-lang','en');
      localStorage.setItem('kst-nocount','1');
      window.tid=1;
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async opts=>{
        if (opts.audio) {
          const ctx=new AudioContext(), tone=ctx.createOscillator(), sink=ctx.createMediaStreamDestination();
          const gain=ctx.createGain(); gain.gain.value=.04;
          tone.frequency.value=1600; tone.connect(gain).connect(sink); tone.start(); return sink.stream;
        }
        const image=new Image();
        image.src='/fixture'+window.tid; await image.decode();
        const c=document.createElement('canvas'),g=c.getContext('2d');
        c.width=720; c.height=1280;
        const k=Math.max(c.width/image.naturalWidth,c.height/image.naturalHeight);
        const w=k*image.naturalWidth,h=k*image.naturalHeight;
        const draw=()=>{
          g.fillStyle='#333'; g.fillRect(0,0,720,1280);
          if (!window.blank) g.drawImage(image,360-w/2+(window.pan || 0),640-h/2,w,h);
        };
        draw(); const stream=c.captureStream(30);
        const timer=setInterval(()=>stream.active?draw():clearInterval(timer),33);
        return stream;
      }}});
    });
    await page.goto(root+'?trees=1');
    const tap=n=>page.locator('[data-cam='+n+']').tap();
    const state=s=>page.waitForSelector('#redi-camera[data-state='+s+']');
    const label=n=>page.locator('[data-cam=trees].detected').filter({hasText:'Tree '+n}).waitFor();
    for (const id of [1,2,3]) {
      await page.evaluate(id=>{ window.tid=id; window.pan=0; },id);
      await tap(id===1?'retry':'retake'); await state('live'); await label(id);
      await page.waitForTimeout(450);
      const prefix=out+'/'+engine.name()+'-'+id;
      if (process.env.CHECK_SANTA) {
        const pose=['','wave','hug','giant'][id];
        await tap('santa');await tap(pose);
        await page.waitForSelector('[data-cam=santa].detected');
        await page.waitForTimeout(1700);
      }
      await page.screenshot({path:prefix+'.png'});
      if (id===1) {
        for (const name of ['mic','music','sound']) {
          await tap(name); await page.waitForSelector('[data-cam='+name+'][aria-pressed=true]');
        }
        await tap('shutter'); await state('recording');
        if(process.env.CHECK_SANTA) await tap('gift');
        await page.evaluate(async()=>{
          for(let i=0;i<66;i++){
            window.pan=64*Math.sin(i*Math.PI/33);
            await new Promise(r=>setTimeout(r,45));
          }
        });
        await tap('shutter'); await state('review');
        const a=page.locator('#redi-camera a');
        const ext=(await a.getAttribute('download')).split('.').pop();
        const data=await a.evaluate(async a=>{
          const blob=await (await fetch(a.href)).blob();
          return new Promise(done=>{
            const reader=new FileReader();
            reader.onload=()=>done(reader.result.split(',')[1]);
            reader.readAsDataURL(blob);
          });
        });
        fs.writeFileSync(prefix+'.'+ext,Buffer.from(data,'base64'));
      } else {
        await tap('photo'); await tap('shutter'); await state('review');
        await page.locator('.preview img').evaluate(img=>img.decode());
        await page.screenshot({path:prefix+'-review.png'});
      }
      console.log(engine.name(),id,'recognized and exported');
    }
    await tap('retake'); await state('live'); await label(3);
    await page.evaluate(()=>window.blank=true);
    await page.waitForSelector('.tree-status:not(:empty)');
    await page.evaluate(()=>window.blank=false);
    await label(3);
    await tap('trees'); await tap('off');
    await tap('trees'); await tap('tree3');
    for (const [x,y] of [[113,90],[113,420],[260,172],[260,455]]) await page.touchscreen.tap(x,y);
    await label(3);
    if(process.env.CHECK_SANTA){
      await tap('shutter');await state('review');
      await page.evaluate(()=>window.tid=4);
      await tap('retake');await state('live');
      await tap('santa');await tap('hug');
      await page.waitForTimeout(2900);
      console.log('pose status',await page.locator('.tree-status').textContent());
      await page.screenshot({path:out+'/'+engine.name()+'-before-guest.png'});
      await page.waitForFunction(()=>document.querySelector('[data-cam=santa].detected') && !document.querySelector('.tree-status').textContent);
      await page.waitForTimeout(1400);
      await page.screenshot({path:out+'/'+engine.name()+'-guest.png'});
      await page.touchscreen.tap(195,335);
      await tap('plus');await tap('minus');
      await tap('shutter');await state('review');
    }
    await tap('close');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name());
  } finally {await browser.close();}
}
(async()=>{await run(chromium);await run(webkit)})().catch(e=>{ console.error(e);process.exitCode=1; });
