// Live camera, local compositing and export. The game loop gives this view its frames.
'use strict';

const RediCamera = (() => {
  let session;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const stop = stream => stream?.getTracks().forEach(track => track.stop());
  const limit = 30;

  function drawCharacter(canvas, pos, now) {
    const main = ctx, style = STYLE, tick = frames;
    const { width: w, height: h } = canvas;
    const z = pos.size * pos.zoom * Math.min(w, h) / 200, t = now / 1000;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dance = pos.pose === 2, bounce = reduced ? 0 : Math.abs(Math.sin(t * (dance ? 6 : 2.4)));
    ctx = canvas.getContext('2d');
    ctx.save();
    try {
      STYLE = '3d'; frames = Math.floor(t * 60);
      ctx.translate(pos.x * w, pos.y * h); ctx.rotate(pos.roll); ctx.scale(z, z);
      ctx.save(); ctx.scale(1, 0.19);
      const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 116);
      shade.addColorStop(0, 'rgba(12,6,18,.55)'); shade.addColorStop(1, 'rgba(12,6,18,0)');
      ctx.fillStyle = shade; ctx.fillRect(-116, -116, 232, 232); ctx.restore();
      const outfit = wear(), weapon = myWeapon();
      if (outfit.trail) {
        for (let i = 0; i < 8; i++) {
          const f = (i / 8 + (reduced ? 0 : t * 0.45)) % 1;
          ctx.save();
          drawTrailBit(outfit.trail, { x: (i % 2 ? 1 : -1) * (82 + 34 * Math.sin(f * 3)), y: -15 - 165 * f, s: 0.9, i, r: i, life: f * 60, max: 60 });
          ctx.restore();
        }
      }
      const feet = -9 - bounce * (dance ? 34 : pos.locked ? 0 : 6);
      drawRedi(0, feet, 1, {
        skin: SKINS[skinIdx].k, xmas, talk: pos.talking ? 1 : 0, mood: ['idle', 'happy', 'party', 'scared'][pos.pose],
        yaw: pos.yaw + (reduced || pos.locked ? 0 : Math.sin(t * 1.4) * 0.15),
        tilt: dance && !reduced ? 0.16 * Math.sin(t * 6) : 0,
        squash: dance ? 0.12 * (0.5 - bounce) : 0, blink: t % 4 < 0.09
      });
      if (weapon) drawWeapon(weapon.k, 80, feet - 50, 0.5);
      if (outfit.friend) drawFriend(outfit.friend, -92, 5, 0.95, 1);
    } finally {
      ctx.restore(); ctx = main; STYLE = style; frames = tick;
    }
  }

  const icons = {
    close: 'M6 6l12 12M18 6 6 18',
    flip: 'M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6',
    pose: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 5 8 0M9 9v1m6-1v1',
    turn: 'M6 8a10 5 0 1 0 12 0M6 4v5h5M12 3v11',
    pin: 'M12 22V3m-9 9h18M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
    music: 'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0M21 16a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
    sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
    mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10a7 7 0 0 0 14 0M12 17v4M9 21h6',
    muted: 'M3 3l18 18M9 5a3 3 0 0 1 6 0v5M5 10a7 7 0 0 0 11 6M12 17v4M9 21h6'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
  const button = (name, label) => `<button data-cam="${name}" aria-label="${label}" title="${label}">${icon(name)}</button>`;

  function open(test = false) {
    if (session) return;
    const root = document.createElement('dialog');
    root.id = 'redi-camera'; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.setAttribute('aria-label', L('KWREDi Camera', 'كاميرا KWREDi'));
    root.innerHTML = `
      <div class="scene">
        <video class="feed" playsinline muted autoplay></video>
        <canvas aria-label="${L('Place KWREDi', 'حدد مكان KWREDi')}" tabindex="0"></canvas>
        <div class="preview"></div>
        <header>${button('close', L('Close', 'إغلاق'))}<b dir="ltr">KWREDi <span>CAM</span></b>
          <div class="audio-controls">
            ${button('mic', L('Microphone', 'الميكروفون'))}
            ${button('sound', L('KWREDi voice and effects', 'صوت ومؤثرات KWREDi'))}
            ${button('music', L('Background music', 'موسيقى الخلفية'))}
          </div>
          <span class="mic-status" hidden></span>
        </header>
        <div class="tools">
          ${button('pin', L('Track the spot under KWREDi', 'تتبّع المكان تحت KWREDi'))}
          ${button('turn', L('Rotate KWREDi', 'لفّ KWREDi'))}
          ${button('plus', L('Bigger', 'كبّر'))}${button('minus', L('Smaller', 'صغّر'))}
        </div>
        <div class="lock" role="status"></div>
        <div class="notice" role="status"></div>
        <div class="problem">
          <h2></h2><p></p>
          <button data-cam="retry">${L('Try camera again', 'جرّب الكاميرا تاني')}</button>
          <button data-cam="pick">${L('Use a photo', 'اختار صورة')}</button>
          <input type="file" accept="image/*" hidden>
        </div>
      </div>
      <footer>
        <div class="modes"><button data-cam="photo">${L('Photo', 'صورة')}</button><button data-cam="video">${L('Video', 'فيديو')}</button></div>
        <div class="shoot">
          ${button('pose', L('Change pose', 'غيّر الحركة'))}
          <button data-cam="shutter"></button>
          ${button('flip', L('Switch camera', 'بدّل الكاميرا'))}
        </div>
        <div class="actions">
          <button data-cam="retake">${L('Retake', 'إعادة')}</button>
          <a download>${L('Save', 'احفظ')}</a>
          <button data-cam="share">${L('Share', 'شارك')}</button>
        </div>
      </footer>`;
    const find = sel => root.querySelector(sel), control = name => find('[data-cam="' + name + '"]');
    const canvas = find('canvas'), feed = find('.feed'), notice = find('.notice'), title = find('header b');
    const g = canvas.getContext('2d', { alpha: false });
    const pos = { x: 0.5, y: 0.66, size: 0.53, yaw: -0.25, pose: 0, zoom: 1, roll: 0, locked: false };
    const points = new Map();
    const canRecord = !!(window.MediaRecorder && canvas.captureStream);
    let state, facing = 'environment', mirrored = false, video = test && canRecord, source, pin, mic;
    let lock = '', manualOff = false, lostSince = 0;
    let audio, sounds = false, music = false, loadingSound = '';
    const badge = find('.lock');
    function status(value) {
      if (lock === value) return;
      lock = value;
      pos.locked = lock === 'locked';
      badge.dataset.lock = lock;
      badge.textContent = lock === 'locked' ? L('● Pinned', '● ثابت')
        : lock === 'lost' ? L('Find the same spot', 'ارجع لنفس المكان') : '';
      control('pin').setAttribute('aria-pressed', String(!!pin));
      control('pin').disabled = state === 'recording' && lock === 'locked';
    }
    function arm() {
      pin = makeScenePin(); manualOff = false;
      status('pending');
    }
    let generation = 0, lastDraw = -Infinity, messageTimer, resultURL, recording, micPending = false;
    session = { close, frame };
    document.body.append(root);
    if (master) master.gain.value = 0;
    if (root.showModal) root.showModal(); else root.setAttribute('open', '');
    control('close').focus();
    root.oncancel = e => { e.preventDefault(); close(); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', close);

    function message(text, duration = 3200) {
      clearTimeout(messageTimer); notice.textContent = text;
      if (duration) messageTimer = setTimeout(() => notice.textContent = '', duration);
    }
    function mode(next) {
      state = next; root.dataset.state = next;
      const live = next === 'live', rec = next === 'recording';
      points.clear();
      badge.hidden = !live && !rec;
      find('footer').hidden = !live && !rec && next !== 'review';
      find('.tools').hidden = !live && !rec;
      find('.problem').hidden = next !== 'error';
      find('.actions').hidden = next !== 'review';
      find('.shoot').hidden = !live && !rec;
      find('.modes').hidden = !live;
      canvas.hidden = !live && !rec && next !== 'processing';
      find('.audio-controls').hidden = !live || !video;
      title.hidden = live && video;
      const channels = [
        ['mic', !!mic, L('Mic', 'مايك')],
        ['sound', sounds, L('Sound', 'صوت')],
        ['music', music, L('Music', 'موسيقى')]
      ];
      for (const [key, on, label] of channels) {
        const pending = key === loadingSound || (key === 'mic' && micPending);
        const symbol = key === 'mic' && !on ? 'muted' : key;
        const stateText = on ? L('on', 'شغال') : L('off', 'مقفول');
        const text = pending ? label + '…' : lang === 'ar' && key === 'music'
          ? label + (on ? ' شغالة' : ' مقفولة') : label + ' ' + stateText;
        control(key).innerHTML = icon(symbol) + '<span>' + text + '</span>';
        control(key).disabled = !!loadingSound || micPending;
        control(key).setAttribute('aria-pressed', String(on));
      }
      find('.mic-status').hidden = !rec;
      find('.mic-status').innerHTML = icon(mic ? 'mic' : 'muted') + (sounds ? icon('sound') : '') + (music ? icon('music') : '');
      control('flip').disabled = rec;
      control('pin').hidden = source !== feed;
      control('pin').setAttribute('aria-pressed', String(!!pin));
      control('pin').disabled = state === 'recording' && lock === 'locked';
      control('shutter').disabled = micPending || !!loadingSound;
      control('shutter').setAttribute('aria-label', rec ? L('Stop recording', 'وقف التسجيل') : video ? L('Record video', 'سجّل فيديو') : L('Take photo', 'خد صورة'));
      root.classList.toggle('video', video);
      control('photo').setAttribute('aria-pressed', String(!video));
      control('video').setAttribute('aria-pressed', String(video));
      title.innerHTML = rec ? '● 00:00' : 'KWREDi <span>CAM</span>';
      message('');
    }
    function releaseMic() {
      stop(mic); mic = null; micPending = false;
      if (navigator.audioSession) try { navigator.audioSession.type = actx ? 'playback' : 'auto'; } catch {}
    }
    function release() {
      generation++; releaseMic();
      audio?.stop(); loadingSound = ''; stop(feed.srcObject); feed.srcObject = null;
      source = null; unpin(); manualOff = false; points.clear();
    }
    function clearReview() {
      find('.preview').replaceChildren();
      control('share').onclick = null;
      if (resultURL) URL.revokeObjectURL(resultURL);
      resultURL = null; find('a').removeAttribute('href');
    }
    function close() {
      if (!session || session.close !== close) return;
      if (recording) { recording.discard = true; finish(); }
      release(); clearReview(); clearTimeout(messageTimer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', close);
      audio?.close(); root.remove(); session = null;
      if (master) master.gain.value = soundOn ? 1 : 0;
    }
    function visibility() {
      if (!document.hidden || state === 'review') return;
      if (recording) { finish(); release(); }
      else if (state !== 'processing' && (source === feed || mic || micPending || state === 'loading')) {
        problem(L('Camera paused', 'الكاميرا وقفت'), L('Return to the camera when you’re ready.', 'افتح الكاميرا تاني لما تكون جاهز.'));
      }
    }
    function problem(heading, detail) {
      release(); mode('error');
      find('h2').textContent = heading; find('.problem p').textContent = detail;
    }
    function ready(input) {
      source = input; badge.textContent = ''; mode('live');
      if (test && input === feed && video) {
        message(L('Tap a printed detail to pin KWREDi', 'دوس على تفصيلة مطبوعة لتثبيت KWREDi'), 0);
        return;
      }
      message(L('Drag to move · Pinch to resize', 'اسحب للتحريك · استخدم صباعين للتكبير'), 4500);
    }
    async function startCamera() {
      clearReview(); release(); mode('loading');
      const id = generation;
      message(L('Opening camera…', 'بنفتح الكاميرا…'), 0);
      if (!navigator.mediaDevices?.getUserMedia) {
        problem(L('Camera unavailable', 'الكاميرا مش متاحة'), L('Open the game over HTTPS in your browser or choose a photo.', 'افتح اللعبة في المتصفح برابط HTTPS أو اختار صورة.'));
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (generation !== id) { stop(stream); return; }
        const track = stream.getVideoTracks()[0];
        const actual = track.getSettings?.().facingMode;
        mirrored = (actual || facing) === 'user';
        feed.srcObject = stream; feed.muted = true;
        track.onended = () => {
          if (generation !== id) return;
          if (recording) finish();
          else problem(L('Camera stopped', 'الكاميرا وقفت'), L('Check that no other app is using it.', 'اتأكد إن مفيش تطبيق تاني بيستخدمها.'));
        };
        await feed.play();
        if (generation !== id) return;
        ready(feed);
        if (actual && actual !== facing) message(L('Only one camera available', 'في كاميرا واحدة بس'));
        if (actual) facing = actual;
      } catch (e) {
        if (generation !== id) return;
        problem(L('Can’t open camera', 'مش قادرين نفتح الكاميرا'), e.name === 'NotAllowedError'
          ? L('Allow camera access in your browser settings, or use a photo.', 'اسمح للمتصفح باستخدام الكاميرا أو اختار صورة.')
          : L('Close other camera apps and try again, or choose a photo.', 'اقفل أي تطبيق بيستخدم الكاميرا وجرّب تاني أو اختار صورة.'));
      }
    }
    const picker = find('input');
    picker.onchange = async () => {
      const file = picker.files[0]; if (!file) return;
      picker.value = '';
      release(); mode('loading');
      const id = generation, url = URL.createObjectURL(file), img = new Image();
      try {
        img.src = url; await img.decode();
        if (id !== generation) return;
        mirrored = false; ready(img);
      } catch {
        if (id === generation) problem(L('Can’t read this image', 'مش قادرين نفتح الصورة'), L('Choose a JPEG or PNG.', 'اختار صورة JPEG أو PNG.'));
      } finally { URL.revokeObjectURL(url); }
    };

    function frame(now) {
      if (!source || (state !== 'live' && state !== 'recording') || now - lastDraw < 31) return;
      lastDraw = now;
      const sw = source.videoWidth || source.naturalWidth, sh = source.videoHeight || source.naturalHeight;
      if (!sw || !sh || (source === feed && feed.readyState < 2)) return false;
      if (!recording) {
        const box = find('.scene').getBoundingClientRect();
        const k = (video ? 1280 : 1920) / Math.max(box.width, box.height);
        const width = Math.max(2, Math.round(box.width * k / 2) * 2);
        const height = Math.max(2, Math.round(box.height * k / 2) * 2);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width; canvas.height = height;
          // The reference grid is independent of photo/video export resolution.
        }
      }
      const { width: w, height: h } = canvas, scale = Math.max(w / sw, h / sh);
      g.save();
      if (mirrored) { g.translate(w, 0); g.scale(-1, 1); }
      g.drawImage(source, (w - sw * scale) / 2, (h - sh * scale) / 2, sw * scale, sh * scale);
      g.restore();
      if (pin) {
        const result = pin(canvas, pos);
        if (result === 'weak') {
          unpin();
          message(L('Tap a corner or printed detail to pin', 'دوس على ركن أو تفصيلة مطبوعة للتثبيت'), 5000);
        } else {
          if (result === 'lost' && lock !== 'lost') lostSince = now;
          status(result);
        }
      }
      if (recording) {
        recording.frames++;
        if (lock === 'locked') recording.matched++;
      }
      // A lost landmark is never replaced with a new one behind the user's back.
      pos.talking = sounds && video && audio.talking();
      if (lock !== 'lost' || now - lostSince < 100) drawCharacter(canvas, pos, now);
      if (recording) title.textContent = '● 00:' + String(Math.floor((now - recording.start) / 1000)).padStart(2, '0');
      return true;
    }

    function review(blob, movie, id, take) {
      if (id !== generation) return;
      const type = blob?.type.split(';')[0];
      if (!blob?.size) {
        problem(L('Couldn’t save this take', 'اللقطة ما اتحفظتش'), L('Please try again.', 'جرّب تاني.'));
        return;
      }
      release();
      const ext = movie ? (type === 'video/mp4' ? 'mp4' : 'webm') : 'jpg';
      const file = new File([blob], 'KWREDi-' + Date.now() + '.' + ext, { type });
      resultURL = URL.createObjectURL(file);
      const media = document.createElement(movie ? 'video' : 'img');
      if (movie) { media.playsInline = true; media.controls = true; media.muted = false; media.preload = 'auto'; }
      else media.alt = L('Photo with KWREDi', 'صورة مع KWREDi');
      if (movie) {
        let retried = false;
        media.onerror = () => {
          if (!media.isConnected || !resultURL) return;
          if (!retried) { retried = true; media.load(); return; }
          message(L('Preview unavailable. Save the clip to play it on your device.', 'المعاينة مش متاحة. احفظ الفيديو وشغّله على جهازك.'), 0);
        };
      }
      media.src = resultURL;
      find('.preview').replaceChildren(media);
      const save = find('a'); save.href = resultURL; save.download = file.name;
      const share = control('share');
      share.hidden = !navigator.share || !navigator.canShare?.({ files: [file] });
      share.onclick = async () => {
        try { await navigator.share({ files: [file] }); }
        catch (e) { if (e.name !== 'AbortError') message(L('Try Save instead', 'جرّب زرار احفظ')); }
      };
      mode('review'); control('retake').focus();
      if (test && take) {
        const percent = Math.round(100 * take.matched / Math.max(1, take.frames));
        badge.hidden = false;
        badge.textContent = L('Spot found in ' + percent + '% of frames', 'المكان ظاهر في ' + percent + '٪ من الإطارات');
      }
    }
    async function toggleSound(channel) {
      const song = channel === 'music';
      if (song ? music : sounds) {
        if (song) music = false; else sounds = false;
        audio.stop(); mode('live'); return;
      }
      const id = generation;
      loadingSound = channel; mode('live');
      try {
        if (!audio) audio = cameraAudio();
        await audio.load(song);
        if (id !== generation || !video) return;
        audio.preview(song);
        if (song) music = true; else sounds = true;
        loadingSound = ''; mode('live');
        message(song ? L('Music on · Starts with your video', 'الموسيقى هتبدأ مع الفيديو')
          : L('KWREDi greets you and reacts to poses', 'KWREDi هيسلّم عليك ويتفاعل مع الحركات'));
      } catch {
        if (id !== generation) return;
        loadingSound = ''; mode('live');
        message(L('Couldn’t load audio. Check your connection.', 'الصوت مش متاح. اتأكد من الاتصال.'));
      }
    }
    async function toggleMic() {
      if (micPending) return;
      if (mic) { releaseMic(); mode('live'); return; }
      const id = generation;
      micPending = true; mode('live');
      try {
        audio?.stop();
        if (navigator.audioSession) try { navigator.audioSession.type = 'play-and-record'; } catch {}
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (id !== generation || !video || !micPending) { stop(stream); return; }
        mic = stream; micPending = false; mode('live');
        const track = stream.getAudioTracks()[0];
        track.onended = () => {
          if (mic !== stream) return;
          if (recording) finish();
          else { releaseMic(); mode('live'); message(L('Microphone disconnected', 'المايك اتفصل')); }
        };
        message(L('Microphone on', 'الميكروفون شغال'));
      } catch {
        if (id !== generation) return;
        releaseMic(); mode('live');
        message(L('Mic off. Allow microphone access in browser settings.', 'المايك مقفول. اسمح باستخدامه من إعدادات المتصفح.'));
      }
    }
    function finish() {
      if (!recording) return;
      clearTimeout(recording.timer);
      if (recording.recorder.state !== 'inactive') recording.recorder.stop();
      mode('processing');
      message(L('Preparing video…', 'بنجهّز الفيديو…'), 0);
    }
    function record() {
      const stream = canvas.captureStream(30);
      try {
        if (sounds || music) stream.addTrack(audio.mix(mic));
        else if (mic) mic.getAudioTracks().forEach(track => stream.addTrack(track));
      } catch {
        stop(stream); sounds = music = false; audio?.stop(); mode('live');
        message(L('Sound mix unavailable. Tap record again.', 'مزج الصوت مش متاح. دوس تسجيل تاني.'));
        return;
      }
      const chunks = [];
      // Prefer a shareable MP4, then WebM, then the browser's default encoder.
      const avc = 'video/mp4;codecs=avc1.42E01F' + (stream.getAudioTracks().length ? ',mp4a.40.2' : '');
      const types = [avc, 'video/mp4', 'video/webm;codecs=vp8', 'video/webm', ''];
      for (const mimeType of types) {
        if (mimeType && !MediaRecorder.isTypeSupported?.(mimeType)) continue;
        try {
          const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
          const take = { recorder, start: performance.now(), frames: 0, matched: 0 };
          recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
          recorder.onerror = () => { take.failed = true; if (recording === take) finish(); };
          recorder.onstop = () => {
            clearTimeout(take.timer); stop(stream); audio?.stop();
            if (recording !== take || take.discard) return;
            recording = null;
            if (take.failed || !chunks.length) {
              problem(L('Recording failed', 'التسجيل ماكملش'), L('Try a shorter clip or take a photo.', 'جرّب فيديو أقصر أو خد صورة.'));
              return;
            }
            review(new Blob(chunks, { type: chunks[0].type || recorder.mimeType }), true, generation, take);
          };
          // Let the encoder finalize the short take as a single file. Joining
          // timed MP4 fragments can produce a clip WebKit refuses to preview.
          recorder.start();
          recording = take;
          if (music) audio.startMusic(!!mic || sounds);
          if (sounds) audio.greet();
          take.timer = setTimeout(finish, limit * 1000);
          mode('recording');
          if (!pin && source === feed && !mirrored && !manualOff) message(L('No pin · Tap a clear detail to track', 'مش ثابت · دوس على تفصيلة واضحة للتثبيت'));
          return;
        } catch {
          if (recording) {
            recording.discard = true;
            finish(); recording = null;
            break;
          }
          // Try the next encoder if this one could not start.
        }
      }
      stop(stream); audio?.stop(); throw new Error('No video encoder');
    }
    function shoot() {
      if (recording) { finish(); return; }
      if (state !== 'live' || micPending || loadingSound) return;
      const autoPin = video && source === feed && !mirrored && !manualOff;
      if (autoPin && !pin) arm();
      lastDraw = -Infinity;
      if (!frame(performance.now())) {
        message(L('Waiting for camera…', 'مستنيين الكاميرا…'));
        return;
      }
      if (lock === 'lost' || (test && autoPin && !pin)) {
        message(L('Tap a printed detail before recording', 'دوس على تفصيلة مطبوعة قبل التسجيل'));
        return;
      }
      if (video) {
        try { record(); }
        catch { releaseMic(); video = false; mode('live'); noVideo(); }
      } else {
        const id = generation;
        mode('processing');
        canvas.toBlob(blob => review(blob, false, id), 'image/jpeg', 0.95);
      }
    }
    function noVideo() { message(L('Video isn’t available in this browser. Try Photo.', 'الفيديو مش متاح في المتصفح ده. جرّب صورة.')); }
    function unpin() {
      pin = null; status('');
      pos.size = clamp(pos.size * pos.zoom, 0.14, 1.25);
      pos.zoom = 1; pos.roll = 0;
    }
    function place() {
      if (video && source === feed && !mirrored && !manualOff) arm();
    }
    function move(x, y) {
      if (recording && lock === 'locked') return;
      unpin(); pos.x = clamp(x, 0.04, 0.96); pos.y = clamp(y, 0.12, 0.97);
    }
    function resize(k) { pos.size = clamp(pos.size * k, 0.14, 1.25); }
    function action(name) {
      if (name === 'close') { close(); return; }
      if (name === 'retry' || name === 'retake') {
        control('retry').textContent = L('Try camera again', 'جرّب الكاميرا تاني');
        control('pick').hidden = false;
        startCamera(); return;
      }
      if (name === 'pick') { picker.click(); return; }
      if (state !== 'live' && state !== 'recording') return;
      switch (name) {
        case 'photo': if (!micPending && !loadingSound) { releaseMic(); audio?.stop(); video = false; mode('live'); } break;
        case 'video':
          if (!canRecord) { noVideo(); break; }
          video = true; mode('live');
          message(mic ? L('30 seconds · Mic on', '٣٠ ثانية · الميكروفون شغال') : L('30 seconds · Mic off', '٣٠ ثانية · الميكروفون مقفول')); break;
        case 'mic': toggleMic(); break;
        case 'sound': case 'music': toggleSound(name); break;
        case 'flip':
          if (source === feed) facing = facing === 'user' ? 'environment' : 'user';
          startCamera(); break;
        case 'pose':
          pos.pose = (pos.pose + 1) % 4;
          if (sounds && video) audio.react(pos.pose);
          message(L(['Smile', 'Happy', 'Dance', 'Surprise'], ['ابتسامة', 'فرحة', 'رقص', 'مفاجأة'])[pos.pose], 1100); break;
        case 'turn': pos.yaw += Math.PI / 6; break;
        case 'plus': resize(1.15); break;
        case 'minus': resize(1 / 1.15); break;
        case 'pin':
          if (pin) { unpin(); manualOff = true; message(L('Unpinned', 'تم إلغاء التثبيت')); }
          else { message(''); arm(); }
          break;
        case 'shutter': shoot(); break;
      }
    }
    // The home tile opens on pointerup. Its compatibility click can land on
    // the shutter if a camera starts immediately on a previously trusted site.
    let touched = false;
    root.onpointerdown = () => { touched = true; };
    root.onclick = e => {
      if (e.detail && !touched) return;
      const b = e.target.closest('button');
      if (b && !b.disabled) action(b.dataset.cam);
    };
    const distance = () => {
      const [a, b] = points.values();
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    };
    // Recording dimensions stay fixed if the phone rotates. Ignore letterboxing.
    function imageBounds() {
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(r.width / canvas.width, r.height / canvas.height);
      const width = canvas.width * scale, height = canvas.height * scale;
      return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
    }
    canvas.onpointerdown = e => {
      if (recording && lock === 'locked') {
        message(L('Position locked while filming', 'المكان ثابت أثناء التصوير'), 1400);
        return;
      }
      if (points.size >= 2) return;
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId, { x: e.clientX, y: e.clientY, start: true });
      message('');
    };
    canvas.onpointermove = e => {
      const p = points.get(e.pointerId); if (!p) return;
      const d = points.size === 2 && distance(), r = imageBounds();
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY; p.start = false;
      if (d) {
        for (const other of points.values()) other.pinch = true;
        resize(distance() / d);
      } else if (!p.pinch) move(pos.x + dx / r.width, pos.y + dy / r.height);
    };
    canvas.onpointerup = e => {
      const p = points.get(e.pointerId), r = imageBounds();
      if (p && points.size === 1 && !p.pinch && !(recording && lock === 'locked')) {
        if (p.start) move((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        place();
      }
      points.delete(e.pointerId);
      for (const other of points.values()) other.start = false;
    };
    canvas.onpointercancel = e => points.delete(e.pointerId);
    root.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.target !== canvas) return;
      if (e.key === 'Enter' || e.key === ' ') shoot();
      else if (e.key.startsWith('Arrow')) move(pos.x + (e.key === 'ArrowRight' ? 0.03 : e.key === 'ArrowLeft' ? -0.03 : 0), pos.y + (e.key === 'ArrowDown' ? 0.03 : e.key === 'ArrowUp' ? -0.03 : 0));
      else return;
      e.preventDefault();
    };
    if (test) {
      mode('error');
      find('h2').textContent = L('Test the camera pin', 'جرّب تثبيت الكاميرا');
      find('.problem p').textContent = L('Lay a printed book on a table. Tap a detail on the cover, then record while moving your phone sideways and back.', 'حط كتاب على ترابيزة. دوس على تفصيلة في الغلاف وسجّل وإنت بتحرّك الموبايل يمين وشمال.');
      control('retry').textContent = L('Start camera test', 'ابدأ تجربة الكاميرا');
      control('pick').hidden = true;
    } else startCamera();
  }
  return { open, get active() { return !!session; }, close: () => session?.close(), frame: now => session?.frame(now) };
})();

// One track for the encoder. The mic never goes to the speaker, and when it
// is live the character is mixed straight into the take to avoid echo.
function cameraAudio() {
  const context = new (window.AudioContext || window.webkitAudioContext)();
  const clips = new Map(), playing = new Set();
  const effects = context.createGain();
  effects.gain.value = 0.74;
  let output, input, voice, startedAt;
  function play(node, bus, delay = 0) {
    node.connect(bus);
    playing.add(node);
    node.onended = () => { playing.delete(node); node.disconnect(); };
    node.start(context.currentTime + delay);
  }
  function speak(key, delay) {
    if (voice) voice.stop();
    voice = context.createBufferSource();
    voice.buffer = clips.get(key);
    startedAt = context.currentTime + delay;
    play(voice, effects, delay);
  }
  function playMusic(volume, duration) {
    const source = context.createBufferSource(), level = context.createGain();
    source.buffer = clips.get('music');
    const t = context.currentTime;
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(volume, t + 0.12);
    level.connect(effects);
    play(source, level);
    if (duration) {
      level.gain.setValueAtTime(volume, t + duration - 0.3);
      level.gain.linearRampToValueAtTime(0, t + duration);
      source.stop(t + duration);
    }
  }
  function stop() {
    for (const node of playing) node.stop();
    playing.clear(); voice = null;
    input?.disconnect(); input = null;
    effects.disconnect();
    output?.stream.getTracks().forEach(t => t.stop()); output = null;
  }
  return {
    async load(song) {
      await context.resume();
      const file = xmas ? 'xmas.mp3' : 'menu.mp3';
      for (const key of song ? ['music'] : ['hi','cheer','fun.0']) {
        if (clips.has(key)) continue;
        const path = song ? 'music/' + file : 'voice/' + lang + '/' + key + '.mp3';
        // Reuse the game buffers when possible, especially on low-memory phones.
        const cached = song ? SONG.buf[file] : voiceBuf[lang][path];
        if (cached) { clips.set(key, cached); continue; }
        const response = await fetch(path);
        if (!response.ok) throw new Error('Clip unavailable');
        clips.set(key, await context.decodeAudioData(await response.arrayBuffer()));
      }
    },
    preview(song) {
      stop();
      effects.connect(context.destination);
      if (song) playMusic(0.30, 4);
      else speak('hi', 0);
    },
    startMusic(withSpeech) { playMusic(withSpeech ? 0.18 : 0.42); },
    mix(mic) {
      stop();
      context.resume().catch(() => {});
      output = context.createMediaStreamDestination();
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.connect(output);
      effects.connect(limiter);
      if (mic) {
        input = context.createMediaStreamSource(mic);
        input.connect(limiter);
      } else effects.connect(context.destination);
      return output.stream.getAudioTracks()[0];
    },
    talking() { return voice && context.currentTime >= startedAt && context.currentTime < startedAt + voice.buffer.duration; },
    greet() { speak('hi', 0.15); },
    react(pose) {
      if (!output) effects.connect(context.destination);
      const chime = context.createOscillator(), gain = context.createGain();
      const now = context.currentTime;
      chime.frequency.value = [523,659,784,988][pose];
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      gain.connect(effects); play(chime,gain); chime.stop(now + 0.21);
      speak(pose % 2 ? 'fun.0' : 'cheer', 0.12);
    },
    stop,
    close() { stop(); context.close().catch(() => {}); }
  };
}
