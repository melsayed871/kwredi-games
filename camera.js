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
    cap: 'M4 16Q5 4 13 4Q19 4 21 13L18 13Q16 9 14 9L17 16M3 16Q10 13 18 16L18 20Q11 18 3 20ZM22 15A2 2 0 1 1 18 15A2 2 0 1 1 22 15',
    santa: 'M5 11Q6 2 16 4l4 4M4 11h15v3H4zM6 14q0 7 5 8 6-1 6-8m-8 3h.1m4 0h.1M20 8a1.5 1.5 0 1 0 .1 0',
    dance: 'M4 16v-6m4 10V4m4 12V8m4 13V3m4 13v-6',
    hearts: 'M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5Z',
    snow: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m15 6-4-2 1-4M3 13l4 2-1 4m15-6-4 2 1 4',
    lights: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    gift: 'M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7C1 7 6-4 12 7M12 7c11 0 6-11 0 0',
    trees: 'M12 2 6 10h3l-5 6h4l-4 3h16l-4-3h4l-5-6h3zM12 19v3',
    close: 'M6 6l12 12M18 6 6 18',
    flip: 'M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6',
    pose: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 5 8 0M9 9v1m6-1v1',
    turn: 'M6 8a10 5 0 1 0 12 0M6 4v5h5M12 3v11',
    pin: 'M12 22V3m-9 9h18M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    'zoom-in': 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6',
    'zoom-out': 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6',
    plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
    music: 'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0M21 16a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
    sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
    mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10a7 7 0 0 0 14 0M12 17v4M9 21h6',
    looks: 'M4 20 15 9M14 4v3m0 0V4m-1.5 1.5h3M19 9v3m-1.5-1.5h3M7 4v2M6 5h2M13 7l4 4',
    light: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.400M5.6 18.4 7 17M17 7l1.400-1.400M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    lens: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8.5 10v.5m7-.5v.5M8 14.5q4 3.5 8 0M7 6l2-4 3 3 3-3 2 4',
    muted: 'M3 3l18 18M9 5a3 3 0 0 1 6 0v5M5 10a7 7 0 0 0 11 6M12 17v4M9 21h6'
  };
  const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
  const button = (name, label) => `<button data-cam="${name}" aria-label="${label}" title="${label}">${icon(name)}</button>`;

  function open(test = false, treeLink = false, partyLink = false) {
    if (session) return;
    const root = document.createElement('dialog');
    root.id = 'redi-camera'; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    root.setAttribute('aria-label', L('KWREDi Camera', 'كاميرا KWREDi'));
    const {FRAMES:frames,LOOKS:looks}=CameraFX;
    const art=new Image();art.src='santa/holiday.webp?v=34';
    // Order matches the cells of santa/lenses.webp.
    const lensNames=[['classic','Santa','بابا نويل'],['nick','Full Santa','سانتا كامل'],['berry','Pink bow','فيونكة'],['elf','Elf','إلف'],['deer','Reindeer','غزال'],
      ['snowman','Snowman','رجل التلج'],['gold','Royal','تاج ملكي'],['ice','Ice queen','ملكة التلج'],['tree','Tree','شجرة'],['y27','2027','٢٠٢٧'],['beanie','KW RED','KW RED'],['mix','Mix it up','تشكيلة']];
    root.innerHTML = `
      <div class="scene">
        <video class="feed" playsinline muted autoplay></video>
        <canvas aria-label="${L('Place KWREDi', 'حدد مكان KWREDi')}" tabindex="0"></canvas>
        <div class="ring" hidden></div>
        <div class="preview"></div>
        <header>${button('close', L('Close', 'إغلاق'))}<b dir="ltr">KWREDi <span>CAM</span></b>
          <div class="audio-controls">
            ${button('mic', L('Microphone', 'الميكروفون'))}
            ${button('sound', L('KWREDi voice and effects', 'صوت ومؤثرات KWREDi'))}
            ${button('music', L('Background music', 'موسيقى الخلفية'))}
          </div>
          <span class="mic-status" hidden></span>
        </header>
        <div class="camera-zoom" role="group" dir="ltr" aria-label="${L('Camera zoom', 'تقريب الكاميرا')}" hidden>
          ${button('zoom-in', L('Zoom camera in', 'قرّب الكاميرا'))}
          <button data-cam="zoom-reset" title="${L('Reset camera zoom', 'رجّع الكاميرا للحجم الطبيعي')}">1×</button>
          ${button('zoom-out', L('Zoom camera out', 'بعّد الكاميرا'))}
          <button data-cam="lens" hidden></button>
        </div>
        <div class="extras" role="group" aria-label="${L('Camera effects','مؤثرات الكاميرا')}" hidden>
          <button data-cam="looks" aria-expanded="false" aria-controls="looks-list">${icon('looks')}<span>${L('Looks','ألوان')}</span></button>
          <button data-cam="light" aria-pressed="false">${icon('light')}<span>${L('Light','إضاءة')}</span></button>
        </div>
        <div class="tools">
          ${button('pin', L('Track the spot under KWREDi', 'تتبّع المكان تحت KWREDi'))}
          ${button('turn', L('Rotate KWREDi', 'لفّ KWREDi'))}
          ${button('plus', L('Bigger', 'كبّر'))}${button('minus', L('Smaller', 'صغّر'))}
        </div>
        <div class="lock" role="status"></div>
        <div class="count" role="status" hidden></div><div class="notice" role="status"></div>
        <div class="problem">
          <h2></h2><p></p>
          <button data-cam="retry">${L('Try camera again', 'جرّب الكاميرا تاني')}</button>
          <button data-cam="pick">${L('Use a photo', 'اختار صورة')}</button>
          <input type="file" accept="image/*" hidden>
        </div>
      </div>
        <div class="tree-controls" hidden>
          <div class="effect-triggers">
          <button data-cam="selfie-hat" aria-pressed="false" aria-expanded="false" aria-controls="hat-list" hidden>${icon('lens')}<span>${L('Lenses','فلاتر')}</span></button>
          <button data-cam="trees" aria-expanded="false" aria-controls="tree-list">${icon('trees')}<span></span></button>
          <button data-cam="santa" aria-expanded="false" aria-controls="santa-list">${icon('santa')}<span>${L('Santa','بابا نويل')}</span></button>
          </div>
          <div class="effect-list strip" id="frames-list" hidden>
            ${frames.map(([en,ar,accent,base],i)=>`<button data-cam="border-${i}" style="--accent:${accent};--base:${base};--cell:${i}"><i></i><span>${L(en,ar)}</span></button>`).join('')}
          </div>
          <div class="effect-list strip" id="looks-list" hidden>
            <button data-cam="soft" aria-pressed="false"><i class="soft">${icon('pose')}</i><span>${L('Soft skin','بشرة ناعمة')}</span></button>
            ${looks.map(([en,ar,fill],i)=>`<button data-cam="look-${i}"><i style="background:${fill}"></i><span>${L(en,ar)}</span></button>`).join('')}
          </div>
          <div class="effect-list strip" id="hat-list" hidden>
            <button data-cam="hat-off"><i class="none">${icon('close')}</i><span>${L('None','من غير')}</span></button>
            ${lensNames.map(([id,en,ar],i)=>`<button data-cam="hat-${id}"><i style="--cell:${i}"></i><span>${L(en,ar)}</span></button>`).join('')}
            <button data-cam="smile"><i class="smile">${icon('pose')}</i><span>${L('Smile shutter','صوّر بابتسامة')}</span></button>
          </div>
          <div class="effect-list" id="santa-list" hidden>
            <button data-cam="smart">${L('Auto','تلقائي')}</button>
            <button data-cam="walk">${L('Walk behind','امشي ورانا')}</button>
            <button data-cam="fit">${L('Group fit','كلنا في الكادر')}</button>
            <button data-cam="behind">${L('Behind','وراكم')}</button>
            <button data-cam="beside">${L('Beside','جنبكم')}</button>
            <button data-cam="sit">${L('Sit & wave','اقعد وسلّم')}</button>
            <button data-cam="hug">${L('Hug','حضن')}</button>
            <button data-cam="giant">${L('Giant','عملاق')}</button>
            <button data-cam="wave">${L('Wave & invite','ترحيب')}</button>
            <button data-cam="santa-off">${L('Santa off','إخفاء بابا نويل')}</button>
            <button data-cam="hats" aria-pressed="false">${L('Lenses & hats','فلاتر وطواقي')}</button>
            <button data-cam="redi" aria-pressed="true">KWREDi</button>
          </div>
          <div class="effect-list" id="tree-list" hidden>
            <button data-cam="auto">${L('Auto detect','تلقائي')}</button>
            <button data-cam="tree1">${L('Tree 1 · Red bow','شجرة ١ · الفيونكة')}</button>
            <button data-cam="tree2">${L('Tree 2 · Frost','شجرة ٢ · التلج')}</button>
            <button data-cam="tree3">${L('Tree 3 · Lobby','شجرة ٣ · المدخل')}</button>
            <button data-cam="off">${L('Off','إيقاف')}</button>
          </div>
        </div>
      <div class="tricks" hidden>
        <button data-cam="gift">${icon('gift')}${L('Gift','هدية')}</button>
        <button data-cam="dance">${icon('dance')}${L('Dance','رقصة')}</button>
        <button data-cam="snow">${icon('snow')}${L('Snow','تلج')}</button>
        <button data-cam="hearts">${icon('hearts')}${L('Hearts','قلوب')}</button>
        <button data-cam="lights">${icon('lights')}<span></span></button>
      </div>
      <footer>
        <div class="modes">
          <button data-cam="party" aria-pressed="${!test && !treeLink}">${L('Frames','إطارات')}</button>
          <button data-cam="timer" aria-label="${L('Self-timer','مؤقت التصوير')}">◷</button><button data-cam="photo">${L('Photo', 'صورة')}</button><button data-cam="video">${L('Video', 'فيديو')}</button></div>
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
    // Normalized crop of the complete AR frame. Tracking always sees the full image.
    const view = { x: .5, y: .5, zoom: 1 };
    const zoomLabel = control('zoom-reset'), maxZoom = 4;
    // Keep crop math in source pixels. A verified ultra-wide source starts
    // at 0.5×, so a 2× crop of that source gives the normal 1× framing.
    const lens = control('lens');
    let targetZoom = 1, pinch, baseZoom = 1, wideOption = null;
    function lensUI() {
      const wide = baseZoom === .5;
      lens.hidden = state !== 'live' || !wideOption;
      lens.disabled = !!loadingSound || micPending;
      lens.textContent = wide ? '1×' : '0.5×';
      lens.setAttribute('aria-label', wide ? L('Use standard camera, 1×', 'الكاميرا العادية 1×')
        : L('Use ultra-wide camera, 0.5×', 'الكاميرا الواسعة 0.5×'));
      control('zoom-out').disabled = targetZoom <= 1 && (lens.hidden || wide || lens.disabled);
    }
    function setView(zoom, x, y) {
      const edge = .5 / zoom;
      view.x = clamp(x, edge, 1 - edge);
      view.y = clamp(y, edge, 1 - edge);
      view.zoom = zoom;
      const label = Number((zoom * baseZoom).toFixed(2)) + '×';
      if (zoomLabel.textContent !== label) zoomLabel.textContent = label;
      zoomLabel.setAttribute('aria-label', label + L(' · Reset camera zoom', ' · رجّع الكاميرا للحجم الطبيعي'));
      control('zoom-in').disabled = targetZoom >= maxZoom / baseZoom;
      control('zoom-out').disabled = targetZoom <= 1 && (lens.hidden || baseZoom === .5 || lens.disabled);
    }
    setView(1, .5, .5);
    const canRecord = !!(window.MediaRecorder && canvas.captureStream);
    let state, facing = test || treeLink ? 'environment' : 'user', mirrored = false, video = (test || treeLink) && canRecord, source, pin, mic;
    let lock = '', manualOff = false, lostSince = 0;
    let audio, sounds = false, music = false, loadingSound = '';
    const badge = find('.lock');
    const trees = makeTreeScene(), list = find('#tree-list'), treeLabel = find('[data-cam=trees] span');
    const frameList=find('#frames-list'),hatList=find('#hat-list'),looksList=find('#looks-list'), santa=makeNoelEffect(art), santaList=find('#santa-list');
    function santaMenu(show) {
      santaList.hidden=!show;
      control('santa').setAttribute('aria-expanded', String(show));
      for(const b of santaList.children) {
        const name=b.dataset.cam;
        const on=name==='fit'?fitGroup:name==='hats'?santa.hats:name==='redi'?showRedi:name==='santa-'+santa.mode || name===santa.mode;
        b.setAttribute('aria-pressed',String(on));
      }
    }
    const santaLabel=find('[data-cam=santa] span');
    const tray=find('.tricks'), styles=L(['Lights','Gold','Ice','Rainbow'],['إضاءة','ذهبي','ثلج','ألوان']);
    let lastStyle=-1,restoreSanta=treeLink||partyLink?'smart':'off',restoreHats=false,showRedi=true,treeOff=false,trickTimer;
    const poseLabels=L({behind:'Behind',sit:'Sitting',hug:'Hug',beside:'Beside',wave:'Wave'},
      {behind:'وراكم',sit:'قاعد',hug:'حضن',beside:'جنبكم',wave:'ترحيب'});
    const checking=()=>!!(trees.id || santa.mode!=='off') && santa.detecting;
    const trickButtons=['gift','dance','snow','hearts'].map(control);
    const treeStatus = document.createElement('div');
    treeStatus.className = 'tree-status';
    treeStatus.setAttribute('role', 'status');
    badge.after(treeStatus);
    function treeMenu(show) {
      frameList.hidden=true;control('party').setAttribute('aria-expanded','false');
      hatList.hidden=looksList.hidden=true;
      control('selfie-hat').setAttribute('aria-expanded','false');control('looks').setAttribute('aria-expanded','false');
      root.classList.remove('strip-open');
      santaMenu(false);
      list.hidden = !show;
      control('trees').setAttribute('aria-expanded', String(show));
      for (const b of list.children) b.setAttribute('aria-pressed', String(b.dataset.cam ===
        (typeof trees.mode === 'number' ? 'tree'+trees.mode : trees.mode)));
    }
    // Lens, look and frame pickers stay open so you can swipe through them
    // with the live camera behind. Tap the picture to put them away.
    function strip(el,name,on) {
      const open=el.hidden;
      treeMenu(false);
      if(!open)return;
      el.hidden=false;control(name).setAttribute('aria-expanded','true');root.classList.add('strip-open');
      choose(el,on);
    }
    function choose(el,on) {
      for(const b of el.children)b.setAttribute('aria-pressed',String(on(b.dataset.cam)));
      el.querySelector('[aria-pressed=true]')?.scrollIntoView({inline:'center',block:'nearest'});
    }
    const hatOn=name=>name==='hat-'+(santa.hats?santa.hatStyle:'off');
    const lookOn=name=>name==='soft'?!!santa.soft:name==='look-'+lookId;
    const frameOn=name=>name==='border-'+frameId;
    function treeUI() {
      const id = trees.id, placing = trees.hint();
      const label = id ? L('Tree ','شجرة ') + id : L('Trees','الشجر');
      if (treeLabel.textContent !== label) treeLabel.textContent = label;
      const groupHug=santa.mode==='hug' && santa.guest?.count>1;
      const santaText=groupHug?L('Group hug','حضن جماعي'):L('Santa','بابا نويل');
      const autoText=L('Auto','تلقائي')+(santa.mode==='smart'?' · '+poseLabels[santa.layout]:'');
      if(control('smart').textContent!==autoText)control('smart').textContent=autoText;
      if(control('selfie-hat').getAttribute('aria-pressed')!==String(santa.hats))
        control('selfie-hat').setAttribute('aria-pressed',String(santa.hats));
      if(santaLabel.textContent!==santaText) santaLabel.textContent=santaText;
      const info = placing || (trees.lost ? L('Find the tree again','رجّع الشجرة في الكادر')
        : trees.weak && source === feed ? L('Hold still · No tracking','ثبّت الموبايل · بدون تتبّع')
        : santa.loading ? L('Loading Santa…','بنجهّز بابا نويل…')
        : checking() ? L('Checking for people…','بندور على الأشخاص…')
        : (santa.hats||santa.soft) && santa.preparing ? L('Loading lens…','بنجهّز الفلتر…')
        : santa.hats && santa.needsSpace ? L('Leave more room above your head','سيب مساحة فوق راسك')
        : santa.hats && santa.basicHats && santa.hasEyes ? L('Simple lenses · Face detail unavailable','فلاتر بسيطة · تفاصيل الوجه مش متاحة')
        : santa.hats && !santa.hasEyes ? (santa.status==='fallback'?L('Lenses need face tracking · Retry online','الفلاتر محتاجة تتبّع الوجه · جرّب بالإنترنت'):L('Look at the camera','بص للكاميرا'))
        : santa.mode==='sit' && santa.guest && Math.max(santa.guest.lo,1-santa.guest.hi)<.21 ? L('Frame a little wider for the seat','وسّع الكادر شوية عشان الكرسي')
        : santa.mode!=='off' && !santa.guest && santa.waking ? L('Getting Santa ready to stand behind you…','بنجهّز بابا نويل يقف وراك…')
        : santa.searching && !id ? L('Show your head and shoulders to Santa','ورّي راسك وكتافك لبابا نويل')
        : santa.mode==='behind' && santa.status==='search' ? L('Step into view for Behind','ادخلوا في الكادر')
        : id && santa.needsTap ? L('Tap between shoulders to hide lights','دوس بين الكتفين لإخفاء الأنوار')
        : santa.mode==='hug' && santa.status==='search' ? L('Face the camera or tap between shoulders','بص للكاميرا أو دوس بين الكتفين')
        : santa.mode==='hug' && santa.status==='fallback' ? L('Tap between the shoulders','دوس بين الكتفين')
        : trees.unavailable && trees.mode === 'auto' ? L('Tap Trees to place lights','اختار الشجرة لتحديد الإضاءة') : '');
      const shooting=state==='live'||state==='recording';
      const showTricks=santa.canToss && !placing;
      const lights=!!id && !trees.lost;
      tray.hidden=!shooting || !(showTricks || lights);
      for(const b of trickButtons) b.hidden=!showTricks;
      control('lights').hidden=!lights;
      if(lastStyle!==trees.style){
        lastStyle=trees.style;
        find('[data-cam=lights] span').textContent=styles[lastStyle];
      }
      const usable=!(placing || trees.lost || santa.loading || checking() || loadingSound || micPending);
      control('shutter').disabled=state==='live' && !usable;
      root.classList.toggle('has-tricks', !tray.hidden);
      const tool=santa.mode==='off'?'KWREDi':L('Santa','بابا نويل');
      if (find('.tools').dataset.target!==tool) {
        find('.tools').dataset.target=tool;
        control('plus').setAttribute('aria-label',L('Enlarge ','كبّر ')+tool);
        control('minus').setAttribute('aria-label',L('Shrink ','صغّر ')+tool);
      }
      control('santa').classList.toggle('detected',santa.mode!=='off' || santa.hats);
      find('.tools').hidden = !shooting || (state==='recording' && !test) || (!showRedi && santa.mode==='off');
      control('pose').style.visibility = showRedi ? '' : 'hidden';
      control('turn').hidden = !showRedi;
      if (treeStatus.textContent !== info) treeStatus.textContent = info;
      control('pin').hidden = source !== feed || !!id || !!placing || santa.mode!=='off' || !!recording?.trees;
      control('trees').classList.toggle('detected', !!id && !trees.lost && !santa.detecting);
    }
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
      points.clear(); pinch = null;
      find('.camera-zoom').hidden = !live && !rec;
      find('.extras').hidden = !live || test;
      lightUI();
      lensUI();
      badge.hidden = !live && !rec;
      find('.tree-controls').hidden = !live || test;
      const portrait=mirrored || (!!source && source!==feed && !treeLink);
      control('trees').hidden = portrait;
      control('selfie-hat').hidden = !portrait;
      treeStatus.hidden = !live && !rec;
      treeMenu(false);
      find('footer').hidden = !live && !rec && next !== 'review';
      find('.tools').hidden = !live && !(rec && test);
      control('flip').hidden=rec;
      control('video').textContent=L('Video','فيديو');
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
      treeUI();
      control('pin').setAttribute('aria-pressed', String(!!pin));
      control('pin').disabled = state === 'recording' && lock === 'locked';
      control('shutter').disabled = !rec && !!(micPending || loadingSound || trees.hint() || trees.lost || santa.loading || checking());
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
    const shutter = control('shutter'), count = find('.count');
    let fitGroup=false;
    let smileUntil=0, lookId=0, lightOn=false, torch=null, placed=false, hinted=false, frameId=test||treeLink?frames.length-1:new URLSearchParams(location.search).get('frame')==='2027'?1:0;
    let holiday = !test && !treeLink, delay = 0, tick, held, press, quick;
    // Tell the layout how much of the caption to keep clear of the buttons.
    const caption=()=>{root.classList.toggle('event',holiday);root.style.setProperty('--clear',holiday?frames[frameId][6]||60:14);if(holiday)CameraFX.load(frameId);};
    caption();
    function cancelTimer() {
      clearInterval(tick); tick = null; count.hidden = true;
    }
    function capture() {
      if (tick) { cancelTimer(); return; }
      if (!delay || state !== 'live') { shoot(); return; }
      let left = delay;
      count.hidden = false; count.textContent = left;
      tick = setInterval(() => {
        if (--left) { count.textContent = left; return; }
        cancelTimer();
        if (state === 'live' && !shutter.disabled) shoot();
      }, 1000);
    }
    // The selfie light is a bright border on the screen. The back camera uses
    // the phone's own torch where the browser allows it.
    function lightUI() {
      const front=mirrored && source===feed;
      control('light').hidden=!(front || torch);
      control('light').setAttribute('aria-pressed',String(lightOn));
      const ring=lightOn && front && (state==='live' || state==='recording');
      find('.ring').hidden=!ring;root.classList.toggle('lit',ring);
    }
    async function toggleLight() {
      const next=!lightOn;
      if(torch){
        try{await torch.applyConstraints({advanced:[{torch:next}]});}
        catch{message(L('The flash isn’t available','الفلاش مش متاح'));return;}
      }
      lightOn=next;lightUI();
    }
    function release(keepMic = false) {
      torch=null;lightOn=false;smileUntil=0;cancelTimer(); clearTimeout(held); press = quick = null;
      generation++;
      if (!keepMic) releaseMic();
      audio?.stop(); loadingSound = ''; stop(feed.srcObject); feed.srcObject = null;
      clearTimeout(trickTimer);tray.removeAttribute('data-playing');
      if(source) {restoreSanta=santa.mode; restoreHats=santa.hats;}
      santa.reset(); trees.reset('off'); source = null; unpin(); manualOff = false; points.clear();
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
      audio?.close(); CameraFX.clear(); root.remove(); session = null;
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
      trees.reset(test || mirrored || treeOff ? 'off' : 'auto');
      if (restoreSanta!=='off') santa.select(restoreSanta);
      if (restoreHats) santa.toggleHats(true);
      source = input; badge.textContent = '';
      santa.still = input !== feed;
      // In a selfie KWREDi waits beside you instead of covering your face.
      if (!placed) Object.assign(pos, mirrored ? {x:.84,y:.7,size:.23} : {x:.5,y:.66,size:.53});
      const track = input === feed && !mirrored ? feed.srcObject?.getVideoTracks()[0] : null;
      try { torch = track?.getCapabilities?.().torch ? track : null; } catch { torch = null; }
      mode('live');
      if (partyLink && santa.mode==='smart') {
        message(L('Raise both hands for snow · Wave together for hearts','ارفع إيديك للتلج · لوّحوا مع بعض للقلوب'),4200);
        return;
      }
      if (!test && !treeLink && !video && canRecord) {
        message(L('Tap for photo · Hold for silent video','دوس للصورة · دوس مطوّل لفيديو صامت'),3500);
        return;
      }
      if (treeLink && !mirrored && santa.mode==='smart') {
        message(L('Frame the tree · Raise both hands for snow','خلّي الشجرة في الكادر · ارفع إيديك الاتنين للتلج'), 3800);
        return;
      }
      if (test && input === feed && video) {
        message(L('Tap a printed detail to pin KWREDi', 'دوس على تفصيلة مطبوعة لتثبيت KWREDi'), 0);
        return;
      }
      if(mirrored) {
        if(!santa.hats)message(L('Tap Lenses for a Santa selfie','دوس على فلاتر لسيلفي بابا نويل'),2400);
        return;
      }
      message(L('Drag to move · Pinch to zoom camera', 'اسحب للتحريك · قرّب الكاميرا بصباعين'), 4500);
    }
    // Ask for device labels only after camera permission. Never infer an
    // ultra-wide lens from the order of cameras or a generic "Back Camera".
    const isUltra = label => /ultra[\s‐‑-]*(?:wide|grand|weit|gran)|0[.,]5\s*[x×]|فائقة (?:الاتساع|العرض)|(?:واسعة|عريضة) (?:للغاية|جدً?ا)|超広角|超广角|超廣角/i.test(label || '');
    function canWiden(track) {
      try {
        const range = track.getCapabilities?.().zoom;
        return range?.min > 0 && range.min <= .5 && range.max >= 1 && !!track.applyConstraints;
      }
      catch { return false; }
    }
    async function discoverWide(track, id) {
      if (mirrored || baseZoom === .5) return;
      const native = canWiden(track);
      if (native) { wideOption = {native:true}; lensUI(); }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (generation !== id) return;
        const device = devices.find(d => d.kind === 'videoinput' && d.deviceId &&
          d.deviceId !== track.getSettings?.().deviceId && isUltra(d.label) && !/front|أمامية/i.test(d.label));
        if (device) {
          const physical = {deviceId:device.deviceId};
          wideOption = native ? {native:true, fallback:physical} : physical;
        }
      } catch { /* Device labels are optional. Keep any native zoom support. */ }
      lensUI();
    }
    async function openLens(option, id) {
      const video = { facingMode:{ideal:facing}, width:{ideal:1920}, height:{ideal:1080}, frameRate:{ideal:30} };
      if (option?.deviceId) video.deviceId = {exact:option.deviceId};
      const stream = await navigator.mediaDevices.getUserMedia({video, audio:false});
      const track = stream.getVideoTracks()[0];
      try {
        if (generation !== id) { stop(stream); return; }
        if (option?.native) {
          if (!canWiden(track)) throw new Error('Ultra-wide zoom unavailable');
          await track.applyConstraints({advanced:[{zoom:.5}]});
          if (generation !== id) { stop(stream); return; }
          if (track.getSettings?.().zoom !== .5) throw new Error('Ultra-wide zoom ignored');
        }
        const settings = track.getSettings?.() || {};
        if (option && (settings.facingMode === 'user' || (option.deviceId &&
          (settings.deviceId ? settings.deviceId !== option.deviceId : !isUltra(track.label))))) {
          throw new Error('Ultra-wide camera unavailable');
        }
        return stream;
      } catch (error) { stop(stream); throw error; }
    }
    async function startCamera(option = null, switching = false) {
      clearReview(); release(switching); wideOption = null; mode('loading');
      const id = generation;
      message(L('Opening camera…', 'بنفتح الكاميرا…'), 0);
      if (!navigator.mediaDevices?.getUserMedia) {
        problem(L('Camera unavailable', 'الكاميرا مش متاحة'), L('Open the game over HTTPS in your browser or choose a photo.', 'افتح اللعبة في المتصفح برابط HTTPS أو اختار صورة.'));
        return;
      }
      try {
        let stream, failed = false;
        // A camera may advertise zoom and silently ignore the constraint.
        // Try a separately identified ultra-wide lens before reverting to 1×.
        while (generation === id) {
          try { stream = await openLens(option, id); break; }
          catch (error) {
            if (!option || error.name === 'NotAllowedError') throw error;
            option = option.fallback || null;
            failed = !option;
          }
        }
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
        const previous = baseZoom;
        const wide = !mirrored && (!!option || track.getSettings?.().zoom === .5 || isUltra(track.label));
        baseZoom = wide ? .5 : 1;
        if (switching || failed || previous !== baseZoom) {
          targetZoom = 1;
          setView(1, .5, .5);
        }
        if (wide && !failed) wideOption = option;
        ready(feed);
        if (failed) message(L('0.5× unavailable · Back to 1×', 'التقريب 0.5× مش متاح · رجعنا إلى 1×'));
        else discoverWide(track, id);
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
        mirrored = false; wideOption = null; baseZoom = targetZoom = 1;
        setView(1,.5,.5); ready(img);
      } catch {
        if (id === generation) problem(L('Can’t read this image', 'مش قادرين نفتح الصورة'), L('Choose a JPEG or PNG.', 'اختار صورة JPEG أو PNG.'));
      } finally { URL.revokeObjectURL(url); }
    };

    // Add ?ar to the address to see what the trackers are doing.
    const report=/[?&]ar\b/.test(location.search)&&find('.scene').appendChild(document.createElement('pre'));
    if(report)report.className='ar-report';
    let reported=0;
    let inputAspect=0;
    function frame(now) {
      if (!source || (state !== 'live' && state !== 'recording') || now - lastDraw < 31) return;
      const elapsed = now - lastDraw;
      lastDraw = now;
      if(report&&now-reported>400){reported=now;report.textContent='v'+(document.querySelector('script[src*="camera.js"]')?.src.split('v=')[1]||'')+' '+Math.round(1000/elapsed)+'fps '+source.videoWidth+'×'+source.videoHeight+'\n'+Object.entries(santa.debug).map(([k,v])=>k+': '+v).join('\n');}
      const sw = source.videoWidth || source.naturalWidth, sh = source.videoHeight || source.naturalHeight;
      if (!sw || !sh || (source === feed && feed.readyState < 2)) return false;
      if(inputAspect && Math.abs(inputAspect-sw/sh)>.1){santa.reframe();unpin();}
      inputAspect=sw/sh;
      if (!recording) {
        // Use exact vertical pixel grids independent of browser toolbars and rotation.
        const width=video?720:1080, height=video?1280:1920;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width; canvas.height = height;
          // The reference grid is independent of photo/video export resolution.
        }
      }
      const { width: w, height: h } = canvas, scale = fitGroup?Math.min(w/sw,h/sh):Math.max(w/sw,h/sh);
      if(fitGroup){
        const bg=g.createLinearGradient(0,0,w,h);
        bg.addColorStop(0,'#320b25');bg.addColorStop(.5,'#150f20');bg.addColorStop(1,'#092d2a');
        g.fillStyle=bg;g.fillRect(0,0,w,h);
      }
      g.save();
      if (mirrored) { g.translate(w, 0); g.scale(-1, 1); }
      g.drawImage(source, (w - sw * scale) / 2, (h - sh * scale) / 2, sw * scale, sh * scale);
      g.restore();

      if (!pin || (recording?.autoScan && !manualOff)) {
        trees.update(canvas,now,source !== feed);
        if (recording && trees.id && !recording.trees) {
          recording.trees=true; unpin(); trees.replay(now); message('');
        }
        treeUI();
      }
      // In a selfie KWREDi stands in front. Everywhere else people come first.
      const front=mirrored && santa.mode==='off' && !trees.id;
      santa.capture(canvas,now,source!==feed,!!trees.id,front);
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
      if (!trees.hint() && (trees.id || (!recording?.trees && (lock !== 'lost' || now - lostSince < 100)))) {
        const actor = trees.id ? (santa.detecting ? null : trees.draw(g,pos,now))
          : santa.mode==='off' ? pos : {...pos,x:.83,y:.72,size:.21};
        const close=front || !!(!trees.id && santa.mode!=='off' && santa.guest?.near);
        santa.draw(g,now,actor?.tree,true);
        if (actor && actor!==pos) {
          // Reserve the opposite edge for KWREDi, clear of the whole group.
          const guest=santa.guest;
          if(guest && close) {actor.x=guest.dir>0?.15:.85;actor.y=.885;actor.size=.17;}
          else if(guest) {
            const room=guest.dir>0?1-guest.hi:guest.lo;
            actor.x=guest.dir>0?1-room*.49:room*.49;
            if(guest.floor) actor.y=clamp(guest.floor-.008,.32,.96);
            actor.size=Math.min(actor.size,clamp(room*.92,.13,.27));
          }
          actor.x=clamp(actor.x,.095,.905);actor.y=Math.min(.966,actor.y);
        }
        if(actor && showRedi && !close) drawCharacter(canvas,actor,now);
        santa.foreground(g);
        if(actor && showRedi && close) drawCharacter(canvas,actor,now);
      }
      // Ease button steps while filming. The same canvas supplies preview, JPEG and video.
      if (targetZoom !== view.zoom) {
        const delta = targetZoom - view.zoom;
        const z = Math.abs(delta) < .005 ? targetZoom : targetZoom - delta * Math.exp(-elapsed / 65);
        setView(z, view.x, view.y);
      }
      if (view.zoom > 1) {
        const cw = w / view.zoom, ch = h / view.zoom;
        g.drawImage(canvas, view.x * w - cw / 2, view.y * h - ch / 2, cw, ch, 0, 0, w, h);
      }
      if (lookId) CameraFX.look(g,w,h,lookId,now);
      if (holiday) CameraFX.frame(g,w,h,now,frameId);
      if(smileUntil && state==='live'){
        if(now>smileUntil){smileUntil=0;message(L('Tap to take a photo','دوس للتصوير'));}
        else if(now>smileUntil-11300 && santa.smiling && !shutter.disabled){
          smileUntil=0;message('');
          const id=generation;
          queueMicrotask(()=>{if(id===generation && state==='live')capture();});
        }
      }
      if (recording) shutter.style.setProperty('--elapsed', Math.min(360,360*(now-recording.start)/(limit*1000))+'deg');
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
          else { releaseMic(); if (state === 'loading') return; mode('live'); message(L('Microphone disconnected', 'المايك اتفصل')); }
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
          const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond:8000000 } : {});
          const take = { recorder, trees: !!trees.id, autoScan: trees.mode==='auto', start: performance.now(), frames: 0, matched: 0 };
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
          if (take.trees) trees.replay(take.start);
          if (music) audio.startMusic(!!mic || sounds);
          if (sounds) audio.greet();
          take.timer = setTimeout(finish, limit * 1000);
          mode('recording');
          if (!take.trees && santa.mode==='off' && showRedi && !pin && source === feed && !mirrored && !manualOff) message(L('No pin · Tap a clear detail to track', 'مش ثابت · دوس على تفصيلة واضحة للتثبيت'));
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
      treeMenu(false);
      if (trees.hint() || trees.lost || santa.loading || checking()) { treeUI(); return; }
      const autoPin = !trees.id && santa.mode==='off' && showRedi && video && source === feed && !mirrored && !manualOff;
      if (autoPin && !pin) arm();
      lastDraw = -Infinity;
      santa.sharp = !video;
      const drawn = frame(performance.now());
      santa.sharp = false;
      if (!drawn) {
        message(L('Waiting for camera…', 'مستنيين الكاميرا…'));
        return;
      }
      if (trees.lost || checking()) {treeUI();return;}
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
      if (showRedi && !trees.id && video && source === feed && !mirrored && !manualOff) arm();
    }
    function move(x, y) {
      if (!showRedi || trees.id || trees.hint() || recording?.trees || (recording && lock === 'locked')) return;
      if (trees.mode === 'auto') trees.reset('off');
      placed = true; unpin(); pos.x = clamp(x, 0.04, 0.96); pos.y = clamp(y, 0.12, 0.97);
    }
    function resize(k) { if(santa.mode!=='off') { santa.resize(k); return; } placed = true; pos.size = clamp(pos.size * k, 0.14, 1.25); }
    function action(name) {
      if(smileUntil){smileUntil=0;message('');}
      if (tick && name !== 'shutter') cancelTimer();
      if (name === 'close') { close(); return; }
      if (name === 'retry' || name === 'retake') {
        control('retry').textContent = L('Try camera again', 'جرّب الكاميرا تاني');
        control('pick').hidden = false;
        startCamera(name === 'retake' && baseZoom === .5 ? wideOption : null); return;
      }
      if (name === 'pick') { picker.click(); return; }
      if (state !== 'live' && state !== 'recording') return;
      if(name==='party'){strip(frameList,'party',frameOn);return;}
      if(name==='looks'){strip(looksList,'looks',lookOn);return;}
      if(name==='light'){toggleLight();return;}
      if(name==='soft'){
        santa.setSoft(santa.soft?0:.78);choose(looksList,lookOn);treeUI();return;
      }
      if(name?.startsWith('look-')){lookId=Number(name.slice(5));choose(looksList,lookOn);control('looks').setAttribute('aria-pressed',String(!!lookId));return;}
      if(name?.startsWith('border-')){
        frameId=Number(name.slice(7));holiday=frameId!==frames.length-1;
        caption();control('party').setAttribute('aria-pressed',String(holiday));
        choose(frameList,frameOn);message('');return;
      }
      if(name==='smile'){
        treeMenu(false);if(state!=='live'||video)return;
        if(!santa.hats)santa.setStyle('classic');
        smileUntil=performance.now()+12000;
        message(L('Smile to take one photo · Tap another control to cancel','ابتسم للصورة · دوس أي اختيار تاني للإلغاء'),12000);return;
      }
      if(name==='selfie-hat'||name==='hats'){
        control('smile').hidden=video;
        strip(hatList,'selfie-hat',hatOn);return;
      }
      if(name?.startsWith('hat-')){
        if(name==='hat-off'){santa.toggleHats(false);message('');}
        else {
          santa.setStyle(name.slice(4));
          if(!hinted){hinted=true;message(L('Smile for hearts · Wink for stars · Open wide for snow','ابتسم للقلوب · اغمز للنجوم · افتح بقك للتلج'),4200);}
        }
        choose(hatList,hatOn);treeUI();return;
      }
      if (name === 'santa') {
        const show=santaList.hidden;
        treeMenu(false); santaMenu(show); return;
      }
      if (name === 'trees') { treeMenu(list.hidden); return; }
      if (!list.hidden || !santaList.hidden || root.classList.contains('strip-open')) treeMenu(false);
      switch (name) {
        case 'lens':
          if (!lens.hidden && !lens.disabled) startCamera(baseZoom === .5 ? null : wideOption, true);
          break;
        case 'zoom-in': case 'zoom-out': case 'zoom-reset':
          if (name === 'zoom-out' && targetZoom === 1 && baseZoom === 1 && !lens.hidden && !lens.disabled) {
            startCamera(wideOption, true); break;
          }
          targetZoom = name === 'zoom-reset' ? 1 / baseZoom
            : clamp(targetZoom + (name === 'zoom-in' ? .25 : -.25) / baseZoom, 1, maxZoom / baseZoom);
          message('');
          break;
        case 'lights':
          trees.light();treeUI();
          if(sounds && video)audio.bells('lights');
          break;
        case 'gift': case 'dance': case 'snow': case 'hearts':
          if(santa.canToss){
            const id=generation; message('');
            santa.perform(name).then(played=>{
              if(id!==generation)return;
              if(!played){message(L('Try the trick again','جرّب الحركة تاني'));return;}
              clearTimeout(trickTimer);tray.dataset.playing=name;
              trickTimer=setTimeout(()=>tray.removeAttribute('data-playing'),name==='gift'?2400:3200);
              if(sounds && video)audio.bells(name);
            });
          }
          break;
        case 'redi':
          showRedi=!showRedi;if(!showRedi)unpin();
          santaMenu(true); treeUI(); message('');
          break;
        case 'fit':
          fitGroup=!fitGroup;unpin();targetZoom=1;setView(1,.5,.5);
          santa.reframe();
          message(fitGroup?L('Group fit · Full camera view in 9:16','كل الكادر ظاهر في ٩:١٦'):L('9:16 · Fill screen','٩:١٦ · ملء الكادر'));
          break;
        case 'walk': case 'smart': case 'behind': case 'beside': case 'sit':
        case 'hug': case 'giant': case 'wave': case 'santa-off':
          unpin();
          if(!mirrored && !treeOff && trees.mode==='off') trees.reset('auto');
          santa.select(name==='santa-off'?'off':name);
          tray.removeAttribute('data-playing');
          control('santa').focus(); treeUI();
          message(name==='walk'?L('Leave room on both sides','سيبوا مساحة على الجانبين'):name==='santa-off'?'':name==='behind'||name==='smart'
            ?L('Face the camera · Leave space above your heads','بصوا للكاميرا · سيبوا مساحة فوق راسكم')
            :L('Face the camera together · Leave room on one side','بصوا للكاميرا مع بعض · سيبوا مساحة على جنب'),3200);
          break;
        case 'auto': case 'off': case 'tree1': case 'tree2': case 'tree3':
          unpin(); manualOff = false; treeOff=name==='off';santa.clearGuest();
          trees.reset(name.startsWith('tree') ? Number(name.slice(-1)) : name);
          treeUI(); control('trees').focus();
          message(name === 'auto' ? L('Frame the whole tree','خلّي الشجرة كلها في الكادر') : '');
          break;
        case 'timer':
          delay = delay === 0 ? 3 : delay === 3 ? 10 : 0;
          control(name).textContent = delay ? delay+'s' : '◷';
          control(name).setAttribute('aria-pressed', String(!!delay));
          message(delay ? L('Tap shutter · Tap again to cancel','دوس للتصوير · دوس تاني للإلغاء') : L('Timer off','المؤقت مقفول')); break;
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
        case 'turn':
          pos.yaw=pos.yaw<-.1?0:pos.yaw===0?.48:-.48;
          break;
        case 'plus': resize(1.15); break;
        case 'minus': resize(1 / 1.15); break;
        case 'pin':
          trees.reset('off');
          if (pin) { unpin(); manualOff = true; message(L('Unpinned', 'تم إلغاء التثبيت')); }
          else { message(''); arm(); }
          break;
        case 'shutter': capture(); break;
      }
    }
    // The home tile opens on pointerup. Its compatibility click can land on
    // the shutter if a camera starts immediately on a previously trusted site.
    let touched = false;
    root.onpointerdown = () => { touched = true; };
    // Handle pointer taps here. Leave keyboard and assistive clicks to the button.
    shutter.oncontextmenu = e => e.preventDefault();
    shutter.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0 || shutter.disabled) return;
      if(smileUntil){smileUntil=0;message('');}
      press = e.pointerId; shutter.setPointerCapture(press);
      if (state !== 'live' || delay || video || !canRecord) return;
      held = setTimeout(() => {
        if (state !== 'live' || shutter.disabled || video || press == null) return;
        sounds = music = false; audio?.stop();
        video = true;
        shoot();
        quick = recording;
        video = false;
        if (!quick && state === 'live') mode('live');
      }, 350);
    };
    function endPress(e) {
      if (press !== e.pointerId) return;
      clearTimeout(held); press = null;
      if (quick) {
        if (quick === recording) {
          const take = quick;
          setTimeout(() => { if (recording === take) finish(); },
            Math.max(0,500-performance.now()+take.start));
        }
        quick = null;
      } else if (e.type === 'pointerup' && !shutter.disabled) capture();
    }
    shutter.onpointerup = shutter.onpointercancel = shutter.onlostpointercapture = endPress;
    root.onclick = e => {
      if (e.detail && !touched) return;
      const b = e.target.closest('button');
      if (b === shutter && e.detail) return;
      if (b && !b.disabled) action(b.dataset.cam);
    };
    // Recording dimensions stay fixed if the phone rotates. Ignore letterboxing.
    function imageBounds() {
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(r.width / canvas.width, r.height / canvas.height);
      const width = canvas.width * scale, height = canvas.height * scale;
      return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
    }
    function pinchGeometry(r) {
      const [a,b] = points.values();
      return {
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        x: ((a.x + b.x) / 2 - r.left) / r.width - .5,
        y: ((a.y + b.y) / 2 - r.top) / r.height - .5
      };
    }
    canvas.onpointerdown = e => {
      if (!list.hidden || !santaList.hidden || root.classList.contains('strip-open')) { treeMenu(false); return; }
      if (points.size >= 2) return;
      const r = imageBounds();
      if (e.clientX < r.left || e.clientX > r.left + r.width || e.clientY < r.top || e.clientY > r.top + r.height) return;
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId, { x:e.clientX, y:e.clientY, start:true });
      if (points.size === 2) {
        const mid = pinchGeometry(r);
        targetZoom = view.zoom;
        pinch = { ratio:view.zoom / mid.distance, x:view.x + mid.x / view.zoom, y:view.y + mid.y / view.zoom };
        for (const p of points.values()) p.pinched = true;
      }
      message('');
    };
    canvas.onpointermove = e => {
      const p = points.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (!pinch && p.start && Math.hypot(dx,dy) < 6) return;
      const r = imageBounds();
      p.x = e.clientX; p.y = e.clientY; p.start = false;
      if (pinch) {
        const mid = pinchGeometry(r);
        targetZoom = clamp(mid.distance * pinch.ratio, 1, maxZoom / baseZoom);
        setView(targetZoom, pinch.x - mid.x / targetZoom, pinch.y - mid.y / targetZoom);
      } else if (!p.pinched && santa.mode === 'off') {
        move(pos.x + dx / (r.width * view.zoom), pos.y + dy / (r.height * view.zoom));
      }
    };
    // Defer placement until release so the first finger of a pinch never sets
    // a tree tip, moves the guest or drops a pin.
    canvas.onpointerup = e => {
      const p = points.get(e.pointerId);
      points.delete(e.pointerId); pinch = null;
      if (!p || p.pinched) return;
      const r = imageBounds();
      const x = view.x + ((e.clientX - r.left) / r.width - .5) / view.zoom;
      const y = view.y + ((e.clientY - r.top) / r.height - .5) / view.zoom;
      if (trees.hint()) {
        if (p.start) { trees.tap(x,y); treeUI(); }
      } else if (santa.mode !== 'off' || (trees.id && !santa.protected)) {
        if (p.start && !recording) santa.tap(x,y);
      } else if (showRedi && !trees.id && !recording?.trees) {
        if (recording && lock === 'locked') {
          message(L('Position locked while filming', 'المكان ثابت أثناء التصوير'), 1400);
          return;
        }
        if (p.start) move(x,y);
        place();
      }
    };
    canvas.onpointercancel = canvas.onlostpointercapture = e => { points.delete(e.pointerId); pinch = null; };
    root.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.target !== canvas) return;
      if (e.key === 'Enter' || e.key === ' ') capture();
      else if (e.key.startsWith('Arrow')) move(pos.x + (e.key === 'ArrowRight' ? 0.03 : e.key === 'ArrowLeft' ? -0.03 : 0), pos.y + (e.key === 'ArrowDown' ? 0.03 : e.key === 'ArrowUp' ? -0.03 : 0));
      else return;
      e.preventDefault();
    };
    if (partyLink) {
      mode('error');
      find('h2').textContent = 'KW RED ✦ 2026 / 2027';
      find('.problem p').textContent = L('9:16 • Tap for photo, hold for silent video. For wide groups, choose Santa → Group fit.', 'دوس للصورة أو دوس مطوّل لفيديو صامت. للمجموعات اختار بابا نويل ثم كلنا في الكادر.');
      control('retry').textContent = L('Open selfie camera','افتح كاميرا السيلفي');
    } else if (treeLink) {
      mode('error');
      find('h2').textContent = L('Light up the trees','نوّر الشجر');
      find('.problem p').textContent = L('Point at the red bow, frosted tree or lobby display. Leave room for the star above the tree.', 'وجّه الكاميرا ناحية شجرة الفيونكة أو التلج أو المدخل. سيب مساحة للنجمة فوق الشجرة.');
      control('retry').textContent = L('Open tree camera','افتح كاميرا الشجر');
    } else if (test) {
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
    bells(name) {
      if(!output) effects.connect(context.destination);
      const phrase={
        dance:[392,523,659,784,392,523,659,1047],
        snow:[1047,1319,1568,2093,1568,1319,1047],
        hearts:[523,659,784,659,1047],
        lights:[784,1047,1568]
      }[name];
      const notes=phrase?phrase.map((hz,i)=>[i*(name==='dance'?.39:.22),hz]):
        [[.05,523],[.41,659],[.61,784],[1.19,1047],[1.27,1319],[1.38,1568]];
      for(const [delay,hz] of notes) {
        for(const harmonic of [1,2.01]){
          const tone=context.createOscillator(),gain=context.createGain();
          const onset=context.currentTime+delay;
          tone.frequency.value=hz*harmonic;
          gain.gain.setValueAtTime(.073/(harmonic*harmonic),onset);
          gain.gain.exponentialRampToValueAtTime(.0001,onset+.64);
          gain.connect(effects);play(tone,gain,delay);tone.stop(onset+.65);
        }
      }
    },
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
