// Exercise the real renderer and encoder with a known moving camera target.
// CAMERA_URL can point to the isolated preview. No camera or mic is opened.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = new URL('./?pin-test=1', process.env.CAMERA_URL || 'http://127.0.0.1:8241/');
const out = require('node:fs').mkdtempSync(require('node:os').tmpdir() + '/pin-');
console.log(out);

function setup() {
  localStorage.setItem('kst-nocount','1');
  window.shift = 0;
  Object.defineProperty(navigator, 'mediaDevices', {value: { getUserMedia: async opts => {
    if (opts.audio) {
      const audio = new AudioContext(), tone = audio.createOscillator(), gain = audio.createGain();
      const mix = audio.createMediaStreamDestination();
      tone.frequency.value = 1600; gain.gain.value = 0.08;
      tone.connect(gain).connect(mix); tone.start();
      return mix.stream;
    }
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 720; c.height = 1280;
    const book = document.createElement('canvas');
    book.width = 580; book.height = 460;
    const b = book.getContext('2d');
    b.fillStyle='#fff'; b.fillRect(0,0,580,460);
    let seed = 7;
    for (let i=0; i<600; i++) {
      const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      b.fillStyle = rand() < 0.5 ? '#5d7891' : '#0f2141';
      b.fillRect(Math.floor(rand()*565), Math.floor(rand()*445), 5+rand()*17, 7+rand()*12);
    }
    b.fillStyle='#00ff00'; b.fillRect(280,230,20,160);
    const draw = () => {
      g.fillStyle='#c3b6a9'; g.fillRect(0,0,720,1280);
      if (window.blank) return;
      g.save();
      g.translate(360 + window.shift, 845);
      g.rotate(window.angle || 0);
      g.scale(window.zoom || 1, window.zoom || 1);
      g.drawImage(book,-290,-230); g.restore();
    };
    draw(); const stream = c.captureStream(30);
    const timer = setInterval(() => stream.active ? draw() : clearInterval(timer), 33);
    return stream;
  } }});
}
async function run(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({viewport: {width:390,height:844}, hasTouch:true, isMobile:true, serviceWorkers:'block'});
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === base.origin ? r.continue() : r.fulfill({status:204}));
    await page.addInitScript(setup);
    await page.goto(base.href);
    const tap = k => page.locator('[data-cam='+k+']').tap();
    const wait = state => page.waitForSelector('[data-state='+state+']',{timeout:10000});
    await tap('retry'); await wait('live'); await page.waitForTimeout(400);
    await tap('mic'); await page.waitForSelector('[data-cam=mic][aria-pressed=true]');
    await tap('music'); await page.waitForSelector('[data-cam=music][aria-pressed=true]');
    await tap('sound'); await page.waitForSelector('[data-cam=sound][aria-pressed=true]');
    await page.touchscreen.tap(195,453);
    await page.waitForSelector('[data-lock=locked]', {timeout:3000});
    await tap('shutter'); await wait('recording');
    assert.ok(await page.locator('[data-cam=pin]').isDisabled());
    await page.touchscreen.tap(95,200);
    // Test the exported video's frame positions, not just the on-screen badge.
    await page.evaluate(async () => {
      for (let i=0; i<=90; i++) {
        window.shift = Math.round(Math.sin(i * Math.PI / 45)*135);
        await new Promise(r => setTimeout(r, 35));
      }
    });
    await tap('shutter'); await wait('review');
    const badge = await page.locator('.lock').textContent();
    const link = page.locator('#redi-camera a');
    const bytes = await link.evaluate(async a => {
      const reader = new FileReader();
      const loaded = new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(reader.error);
      });
      reader.readAsDataURL(await (await fetch(a.href)).blob());
      return loaded;
    });
    const ext = (await link.getAttribute('download')).split('.').pop();
    require('node:fs').writeFileSync(out+'/'+engine.name()+'.'+ext,Buffer.from(bytes,'base64'));
    const samples = await page.locator('.preview video').evaluate(async v => {
      const c = document.createElement('canvas'), g = c.getContext('2d',{willReadFrequently:true});
      c.width = 360; c.height = 640;
      v.muted = true;
      const results = [];
      await v.play();
      while (!v.ended && results.length < 100) {
        await new Promise(r=>setTimeout(r,55));
        g.drawImage(v,0,0,360,640);
        const data = g.getImageData(0,0,360,640).data;
        let green = 0, gn = 0, red = 0, rn = 0;
        for (let i=0; i<data.length; i+=4) {
          const x=(i/4)%360;
          if (data[i+1]>155 && data[i]<60 && data[i+2]<60) {green += x; gn++;}
          if (data[i]>140 && data[i+1]<85 && data[i+2]<88) {red += x; rn++;}
        }
        results.push({target:green/gn,feet:red/rn});
      }
      return results;
    });
    const good = samples.filter(p => p.target && p.feet);
    const offsets = good.map(p => p.feet-p.target);
    const mean = offsets.reduce((a,b)=>a+b,0)/offsets.length;
    const error = Math.max(...offsets.map(o => Math.abs(o-mean)));
    console.log(engine.name(),badge,'video samples',good.length,'max relative slip at 360px',error);
    assert.ok(good.length > 12 && good.length === samples.length);
    assert.ok(Math.max(...good.map(p=>p.target))-Math.min(...good.map(p=>p.target))>100);
    assert.ok(error < 4);
    await tap('retake'); await wait('live'); await page.waitForTimeout(300);
    await page.touchscreen.tap(195,453); await page.waitForSelector('[data-lock=locked]');
    await page.evaluate(async () => {
      for (let i=0; i<=18; i++) {
        window.zoom = 1 + i*0.02; window.angle = i*0.012;
        await new Promise(r=>setTimeout(r,75));
      }
    });
    await page.waitForTimeout(300);
    await page.screenshot({path:out+'/'+engine.name()+'-zoom.png'});
    assert.equal(await page.locator('.lock').getAttribute('data-lock'), 'locked');
    await page.evaluate(() => window.blank = true);
    await page.waitForSelector('[data-lock=lost]',{timeout:3000});
    await page.evaluate(() => window.blank = false);
    await page.waitForSelector('[data-lock=locked]',{timeout:3000});
    await tap('close');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name());
  } finally { await browser.close(); }
}
(async()=>{for(const engine of [chromium,webkit]) await run(engine);})();
