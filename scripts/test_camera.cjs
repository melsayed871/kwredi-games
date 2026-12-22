// Serve this directory on localhost:8241 and run with Playwright installed.
// Browser media encoders are real. Every camera and microphone input is synthetic.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = new URL(process.env.CAMERA_URL || 'http://127.0.0.1:8241/');
const out = fs.mkdtempSync(require('node:os').tmpdir() + '/kwcam-');
console.log('Artifacts', out);

function setup(lang) {
  for (const [k, v] of Object.entries({ welcomed: 1, nocount: 1, xmas: lang === 'ar' ? '1' : '0', skin: 'crown', lang, style: 'pixel',
    wear: JSON.stringify({ friend: 'cat', trail: 'hearts', weapon: 'broom' }) })) localStorage.setItem('kst-' + k, v);
  window.streams = [];
  window.pan = 0;
  const media = async opts => {
    if (window.deny) throw new DOMException('Denied', 'NotAllowedError');
    let stream;
    if (opts.audio) {
      const ctx = new AudioContext(), osc = ctx.createOscillator(), dest = ctx.createMediaStreamDestination();
      const gain = ctx.createGain(); gain.gain.value = 0.08;
      osc.frequency.value = 1600;
      osc.connect(gain).connect(dest); osc.start(); stream = dest.stream;
    } else {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      const rear = opts.video.facingMode.ideal === 'environment';
      const separate = rear && opts.video.deviceId?.exact === 'ultra';
      let zoom = 1;
      c.width = 720; c.height = 960;
      const draw = () => {
        g.fillStyle = '#97cce4'; g.fillRect(0, 0, 720, 960);
        g.fillStyle = '#d7b68a'; g.fillRect(0, 610, 720, 350);
        g.fillStyle = '#695344'; g.fillRect(352 + window.pan, 610, 22, 350);
        g.fillStyle = 'white'; g.fillRect(0, 120, 308, 120);
        if (separate || zoom === .5) {
          g.fillStyle = '#00ff00'; g.fillRect(0,0,165,960);
        }
      };
      draw(); stream = c.captureStream(30);
      const interval = setInterval(() => stream.active ? draw() : clearInterval(interval), 33);
      const track = stream.getVideoTracks()[0];
      track.getSettings = () => ({ facingMode: opts.video.facingMode.ideal, zoom, deviceId:separate ? 'ultra' : 'regular' });
      if (rear && ['native','ignored','both'].includes(window.lenses)) {
        track.getCapabilities = () => ({zoom:{min:.5,max:8}});
        track.applyConstraints = async constraints => {
          if (window.lenses === 'native') zoom = constraints.advanced[0].zoom;
        };
      }
    }
    window.streams.push(stream);
    return stream;
  };
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: media,
    enumerateDevices:async () => ['separate','both'].includes(window.lenses)
      ? [{deviceId:'ultra',kind:'videoinput',label:'Back Ultra Wide Camera'}] : [] } });
  Object.defineProperty(navigator, 'canShare', { value: () => true });
  Object.defineProperty(navigator, 'share', { value: async ({files}) => window.shared = files[0].name });
}

async function run(browser, name, width, height, lang, full) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => { console.error(e); errors.push(e.message); });
  await page.route(/^https?:/, r => {
    const u = new URL(r.request().url());
    if (u.origin !== base.origin || (/\/(voice|music)\//.test(u.pathname) && !/\/(hi|cheer|fun\.0|menu|xmas)\.mp3$/.test(u.pathname))) return r.fulfill({ status: 204 });
    return r.continue();
  });
  const key = name + '-' + width + '-' + lang;
  const shot = suffix => page.screenshot({ path: out + '/' + key + '-' + suffix + '.png' });
  const btn = k => page.locator('[data-cam="' + k + '"]');
  const tap = k => btn(k).tap();
  const zoom = value => page.waitForSelector('[data-cam=zoom-reset]:text-is("' + value + '×")');
  // At 2× the white patch at the top right of the mirrored test image
  // leaves the frame. This area becomes blue sky, including in exports.
  const sky = selector => page.locator(selector).evaluate(img => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 100;
    g.drawImage(img,0,0,100,100);
    const [r,,b] = g.getImageData(87,18,1,1).data;
    return b > r + 30;
  });
  const view = '.scene > canvas';
  const wait = s => page.waitForSelector('#redi-camera[data-state="' + s + '"]');
  const released = async () => assert.ok(await page.evaluate(() => streams.every(s => !s.active)));
  const layout = async () => {
    const bad = await page.locator('#redi-camera button:visible,#redi-camera a:visible').evaluateAll(nodes => nodes.filter(n => {
      const r = n.getBoundingClientRect();
      return r.top < 0 || r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.width < 44 || r.height < 44 ||
        !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }).map(n => n.outerHTML));
    assert.deepEqual(bad, []);
  };
  try {
    await page.addInitScript(setup, lang);
    await page.goto(base.href);
    const xy = await page.evaluate(() => {
      const r = cv.getBoundingClientRect(), b = B.camera;
      return [r.left + r.width * (b.x + b.w / 2) / W, r.top + r.height * (b.y + b.h / 2) / H];
    });
    await page.touchscreen.tap(...xy); await wait('live');
    await page.waitForTimeout(300); await layout(); await shot('live');
    if (full) {
      if (process.env.AXE) {
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const violations = await page.evaluate(async () => (await axe.run('#redi-camera')).violations.map(v => v.id));
        assert.deepEqual(violations, []);
      }
      const redCenter = () => page.locator('.scene > canvas').evaluate(c => {
        const d = c.getContext('2d').getImageData(0, Math.floor(c.height * 0.58), c.width, 1).data;
        let x = 0, n = 0;
        for (let i = Math.floor(c.width * 0.29) * 4; i < d.length * 0.72; i += 4) if (d[i] > 150 && d[i+1] < 90 && d[i+2] < 90) { x += i / 4; n++; }
        return x / n / c.width;
      });
      // KWREDi waits at the side in a selfie. Track him with the back camera.
      assert.ok(await btn('light').isVisible());
      await tap('light'); assert.equal(await btn('light').getAttribute('aria-pressed'), 'true'); await tap('light');
      await tap('flip'); await wait('live'); await page.waitForTimeout(300);
      assert.ok(await btn('light').isHidden());
      assert.ok(await btn('lens').isHidden());
      const startX = await redCenter();
      await tap('pin'); await page.waitForTimeout(240);
      await page.evaluate(() => window.pan = 14); await page.waitForTimeout(300);
      assert.equal(await btn('pin').getAttribute('aria-pressed'), 'true');
      let endX = await redCenter();
      for (let i = 0; i < 10 && endX < startX + 0.01; i++) {
        await page.waitForTimeout(100); endX = await redCenter();
      }
      assert.ok(endX > startX + 0.01, 'character follows the scene ' + [startX, endX]);
      await tap('pin');
      // Every picker opens, applies at once and stays open until dismissed.
      for (const [open, list, pick] of [['party','frames-list','border-6'],['looks','looks-list','look-7'],['looks','looks-list','look-0'],['party','frames-list','border-0']]) {
        if (!await page.locator('#' + list).isVisible()) await tap(open);
        await btn(pick).evaluate(b => b.click());
        assert.equal(await btn(pick).getAttribute('aria-pressed'), 'true');
        assert.ok(await page.locator('#' + list).isVisible());
      }
      await page.locator('.scene > canvas').tap({position:{x:200,y:300}});
      assert.ok(await page.locator('#frames-list').isHidden());
      await tap('flip'); await wait('live'); await page.waitForTimeout(300);
      await tap('plus'); await tap('minus'); await tap('turn'); await tap('pose');
      assert.equal(await sky(view), false);
      await page.locator(view).evaluate(c => {
        const r = c.getBoundingClientRect();
        // Synthetic events have no native capture target.
        c.setPointerCapture = () => {};
        const touch = (type, pointerId, dx) => c.dispatchEvent(new PointerEvent('pointer'+type, {
          pointerId, pointerType:'touch', clientX:r.left+r.width/2+dx, clientY:r.top+r.height/2
        }));
        touch('down',1,-40); touch('down',2,40);
        touch('move',1,-80); touch('move',2,80);
        touch('up',2,80); touch('up',1,-80);
        delete c.setPointerCapture;
      });
      await zoom(2); await page.waitForTimeout(150);
      assert.equal(await sky(view), true);
    }
    await tap('shutter'); await wait('review'); await layout(); await released();
    await page.locator('.preview img').evaluate(img => img.decode());
    if (full) assert.equal(await sky('.preview img'), true);
    await shot('photo');
    await tap('share'); assert.match(await page.evaluate(() => window.shared), /\.jpg$/);
    const save = async () => {
      const a = page.locator('#redi-camera a');
      const file = await a.getAttribute('download');
      const data = await a.evaluate(async link => {
        const reader = new FileReader();
        const loaded = new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => reject(reader.error);
        });
        reader.readAsDataURL(await (await fetch(link.href)).blob());
        return loaded;
      });
      const bytes = Buffer.from(data, 'base64');
      assert.ok(bytes.length > 3000); fs.writeFileSync(out + '/' + key + '-' + file, bytes);
    };
    await save(); await tap('retake'); await wait('live'); await tap('video');
    await layout();
    if (full || width === 320) {
      await tap('sound');
      await page.waitForSelector('[data-cam=sound][aria-pressed=true]');
      await layout();
    }
    if (full || width === 375 || width === 320) {
      await tap('music');
      await page.waitForSelector('[data-cam=music][aria-pressed=true]');
      if (full) {
        await tap('music');
        assert.equal(await btn('music').getAttribute('aria-pressed'),'false');
        await tap('music');
        await page.waitForSelector('[data-cam=music][aria-pressed=true]');
      }
      await layout();
    }
    if (full || width === 412) { await tap('mic'); await page.waitForSelector('[data-cam=mic][aria-pressed=true]'); }
    if (full || width === 320) await shot('audio');
    await tap('shutter'); await wait('recording'); await layout();
    if (full) {
      await tap('zoom-reset'); await zoom(1);
      assert.equal(await sky(view), false);
      for(let i=0; i<4; i++) await tap('zoom-in');
      await zoom(2);
      assert.equal(await sky(view), true);
    }
    await tap('pose'); await page.waitForTimeout(1300); await shot('recording'); await tap('shutter');
    await wait('review'); await released(); await save();
    await page.locator('.preview video').evaluate(async v => { v.muted = true; await v.play(); });
    await page.waitForTimeout(400);
    assert.ok(await page.locator('.preview video').evaluate(v => v.currentTime > 0 && v.videoWidth > 0));
    await tap('close');
    if (full) {
      // A green strip represents extra scene content visible only through the
      // wider source. Verify the exported image, not just the zoom readout.
      const wideEdge = selector => page.locator(selector).evaluate(img => {
        const c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = c.height = 100; g.drawImage(img,0,0,100,100);
        return g.getImageData(5,30,1,1).data[0] < 45;
      });
      for (const type of ['native','separate','both','ignored']) {
        await page.evaluate(t => window.lenses = t, type);
        await page.keyboard.press('c'); await wait('live');
        await tap('flip'); await wait('live');
        await btn('lens').waitFor(); await layout();
        await tap(type === 'native' ? 'zoom-out' : 'lens'); await wait('live');
        if (type === 'ignored') {
          await zoom(1); assert.ok(await btn('lens').isHidden());
          assert.ok(await btn('zoom-out').isDisabled());
        } else {
          await zoom(.5); await page.waitForTimeout(250);
          assert.equal(await wideEdge(view),true);
          await tap('shutter'); await wait('review');
          await page.locator('.preview img').evaluate(img => img.decode());
          assert.equal(await wideEdge('.preview img'),true);
          await tap('retake'); await wait('live'); await zoom(.5);
          await tap('lens'); await wait('live'); await zoom(1);
          await tap('video'); await tap('mic'); await page.waitForSelector('[data-cam=mic][aria-pressed=true]');
          await tap('lens'); await wait('live'); await zoom(.5);
          assert.equal(await btn('mic').getAttribute('aria-pressed'),'true');
          await tap('shutter'); await wait('recording'); await layout();
          await tap('zoom-reset'); await zoom(1); assert.equal(await wideEdge(view),false);
          await tap('zoom-out'); await tap('zoom-out'); await zoom(.5);
          assert.equal(await wideEdge(view),true);
          await tap('shutter'); await wait('review');
        }
        await tap('close'); await released();
        console.log('Lens check', name, type);
      }
      await page.evaluate(() => window.lenses = null);
      await page.keyboard.press('c'); await wait('live');
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', {value: true, configurable: true});
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;
      });
      await wait('error'); await released(); await tap('close');
      await page.evaluate(() => window.deny = true);
      await page.keyboard.press('c'); await wait('error'); await layout(); await shot('denied');
      await page.locator('#redi-camera input').setInputFiles('icon-512.png');
      await wait('live'); await tap('shutter'); await wait('review');
      await page.keyboard.press('Escape');
      await page.evaluate(() => { window.deny = false; window.MediaRecorder = undefined; });
      await page.keyboard.press('c'); await wait('live'); await tap('video');
      assert.equal(await btn('photo').getAttribute('aria-pressed'), 'true');
      await page.goBack(); await page.waitForSelector('#redi-camera', {state:'detached'});
      await released();
    }
    assert.equal(await page.evaluate(() => STYLE === 'pixel' && state === 'title' && !RediCamera.active), true);
    assert.deepEqual(errors, []);
    console.log('PASS', key);
  } catch (e) {
    await shot('failure'); console.error('FAIL', key, e); process.exitCode = 1;
  } finally { await page.close(); }
}

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      const sizes = [[390,844,'en',true],[320,568,'ar'],[375,667,'en'],[412,915,'ar'],[768,1024,'en'],[844,390,'ar'],[1440,900,'en']];
      for (const size of sizes.slice(0, process.env.QUICK ? 1 : sizes.length)) await run(browser, engine.name(), ...size);
    } finally { await browser.close(); }
  }
})();
