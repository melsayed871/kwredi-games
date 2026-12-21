// KWREDi Games: windows and menus. The sheet that slides up (name, settings, shop, spin), the home button inside every game,
// the Back button of the phone or browser, and the tiles along the bottom of the home screen.
// Loaded before shop.js and the game script in index.html; nothing here runs until the game calls it.
'use strict';

// ================= The sheet: one window that can show any view =================
/** Each view: { title(), html(), click(button), live: { name(w, h) }, after(el), head(), must(), closing(), cls }. shop.js adds the shop and the spin. */
const VIEWS = {};
const SHEET = { open: false, v: '', el: null, s: {}, note: '', party: 0, tr: [], tn: 0, f: -1, busy: false };
/** Draws on another canvas with all the game's own drawing functions. */
function paintOn(c, f) {
  const main = ctx; ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, c.width, c.height);
  ctx.save(); try { f(c.width, c.height); } catch (e) { if (window.KWDEV) throw e; } finally { ctx.restore(); ctx = main; }
}
const SHEET_CSS = `
#kw{position:fixed;inset:0;z-index:21;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 10px) 10px calc(env(safe-area-inset-bottom) + 16px);background:rgba(10,10,20,.74);font-family:Fredoka,"Baloo Bhaijaan 2",ui-rounded,system-ui,"Geeza Pro",sans-serif;font-weight:500;color:#171719;touch-action:none}
#kw *{box-sizing:border-box}#kw[hidden]{display:none}#kw canvas{position:static;max-width:none;max-height:none;aspect-ratio:auto;border-radius:0;box-shadow:none;cursor:inherit}#kw.kbd{align-items:flex-start}
#kw u,#kw s,#kw em,#kw i{font-style:normal}#kw u{text-decoration:none}
.kcard{--r:26px;position:relative;display:flex;flex-direction:column;width:100%;max-width:440px;max-height:100%;background:#fff;border-radius:var(--r);box-shadow:0 9px 0 #b3b7ca,0 24px 50px rgba(0,0,0,.45);overflow:hidden}.kcard.shop{height:100%;max-height:800px}
#kw.in{animation:kwfade .18s ease-out}#kw.in .kcard{animation:kwpop .42s cubic-bezier(.2,1.5,.4,1)}
#kw[data-look=pixel]{font-family:"Pixelify Sans",Fredoka,"Baloo Bhaijaan 2",sans-serif}#kw[data-look=pixel] .kcard{--r:4px}#kw[data-look=pixel] *{border-radius:3px!important}
.kh0{display:flex;align-items:center;gap:10px;min-height:66px;padding:10px 12px 14px 18px;background:linear-gradient(#ff3045,#b40101);color:#fff}[dir=rtl] .kh0{padding:10px 18px 14px 12px}.kh0 h2{margin:0;flex:1;min-width:0;font-size:24px;font-weight:700;line-height:1.2;text-shadow:0 2px 0 #780010}
#kw button{font:inherit;font-weight:600;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#kw button:focus-visible,#kw input:focus-visible,#kw a:focus-visible{outline:3px solid #257de0;outline-offset:2px}
#kw .kx{flex:none;width:44px;height:44px;border-radius:50%;background:#fff;color:#b40101;font-size:20px;box-shadow:0 4px 0 #780010;transition:transform .08s,box-shadow .08s}#kw .kx:active{transform:translateY(4px);box-shadow:none}
#kw .kk{display:flex;align-items:center;min-height:40px;padding:0 14px 0 10px;border-radius:20px;background:#fff;color:#171719;font-size:18px;font-weight:700;box-shadow:0 4px 0 #780010}
#kw u.k::before{content:"";display:inline-block;width:1.25em;height:1.25em;margin-inline-end:.22em;vertical-align:-.28em;background:var(--key) center/contain no-repeat}
#kw .kb{min-height:46px;padding:0 18px;border-radius:15px;font-size:16px;font-weight:700;color:#fff;background:linear-gradient(#e3142f,#b40101);box-shadow:0 5px 0 #780010;white-space:nowrap;transition:transform .08s,box-shadow .08s}#kw .kb:active{transform:translateY(4px);box-shadow:0 1px 0 #780010}
#kw .kb.alt{color:#171719;background:linear-gradient(#f2f3f8,#dfe2ee);box-shadow:0 5px 0 #a9adc2}#kw .kb.no{color:#5c4a1e;background:linear-gradient(#fff0c9,#ffe2a0);box-shadow:0 5px 0 #d9b865}#kw .kb:disabled{opacity:.75;cursor:default}#kw .kb.big{width:100%;min-height:60px;border-radius:22px;font-size:23px}
.ktab{display:flex;gap:6px;padding:10px 12px 8px;overflow-x:auto;overscroll-behavior:contain;touch-action:pan-x;scrollbar-width:none;border-bottom:1px solid #e3e5ee}.ktab::-webkit-scrollbar{display:none}
#kw .ktab button{flex:1 0 62px;padding:4px 4px 5px;border-radius:14px;background:#eef0f7;font-size:11.5px;line-height:1.25;box-shadow:0 4px 0 #cfd3e2;white-space:nowrap}#kw .ktab b{display:block;font-size:20px;font-weight:500;line-height:1.25}#kw .ktab [aria-selected=true]{color:#fff;background:linear-gradient(#e3142f,#b40101);box-shadow:0 4px 0 #780010}
.kt{position:relative;background:#101b4a}#kw .kt canvas{display:block;width:100%;height:min(200px,25vh);object-fit:cover}
.ks{position:absolute;top:8px;left:0;right:0;display:flex;justify-content:center;gap:6px}#kw .ks button{min-height:36px;padding:0 13px;border-radius:18px;background:rgba(255,255,255,.9);font-size:13.5px;box-shadow:0 3px 0 rgba(0,0,0,.3)}#kw .ks [aria-pressed=true]{color:#fff;background:#b40101;box-shadow:0 3px 0 #5a0010}
.ki{display:flex;align-items:center;gap:10px;min-height:76px;padding:9px 12px 12px 16px;background:#fff3d6;border-bottom:1px solid #f0dcae}[dir=rtl] .ki{padding:9px 16px 12px 12px}.ki>div:first-child{flex:1;min-width:0}.ki b{display:block;font-size:18px;font-weight:700;line-height:1.2}.ki span{display:block;margin-top:2px;font-size:13px;line-height:1.3;color:#5c4a1e}.ka{display:flex;flex-direction:column;gap:9px;align-items:stretch}#kw .ka .kb+.kb{margin-top:0}#kw .ka .kb:not(:only-child){min-height:36px;font-size:14px;padding:0 12px}
.kbody{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:10px 12px 18px;outline:none}.kbody h3{margin:12px 4px 8px;font-size:16px;font-weight:700}.kbody h3:first-child{margin-top:2px}.kh{margin:0 4px 10px;font-size:13.5px;color:#5d5f6e}.kn{padding:20px;text-align:center}
.kg{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 9px;padding-bottom:6px}
#kw .kc{position:relative;display:flex;flex-direction:column;align-items:center;min-width:0;padding:5px 5px 8px;border-radius:18px;background:#f4f5fa;box-shadow:0 5px 0 #cfd3e2;transition:transform .08s,box-shadow .08s}#kw .kc:active{transform:translateY(4px);box-shadow:0 1px 0 #cfd3e2}#kw .kc canvas{width:100%;height:auto;border-radius:14px}
#kw .kc b{width:100%;margin-top:5px;font-size:13px;font-weight:600;line-height:1.2;min-height:2.4em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;align-content:center;text-align:center;overflow:hidden}.kc em{margin-top:2px;font-size:14px;font-weight:700;color:#8a5a00}.kc em s{margin-inline-start:5px;font-size:12px;font-weight:500;color:#76746c}.kc.own em{color:#5d5f6e;font-weight:600;font-size:13px}.kc.on em{color:#12713a}
#kw .kc.on{background:#e6f8ed;box-shadow:0 5px 0 #a6d9b9}#kw .kc.sel{outline:3px solid #b40101;outline-offset:-1px}.kc>i{position:absolute;top:-5px;inset-inline-end:-3px;z-index:1;padding:2px 8px;border-radius:11px;background:#12713a;color:#fff;font-size:12.5px;font-weight:700}.kc>i.off{background:#b40101}#kw .kc>i.xm{padding:0;background:none;font-size:17px;top:3px;inset-inline-end:5px}
.kl{margin-top:14px;padding:12px 14px;border-radius:18px;background:#eef0f7}.kl b{font-size:15px}.kl span{font-size:13px;color:#5d5f6e}.bar{height:13px;margin:7px 0 6px;border-radius:7px;background:#d3d6e2;overflow:hidden}.bar i{display:block;height:100%;border-radius:7px;background:linear-gradient(90deg,#ffc83d,#ff8a1f)}
.kw{padding:6px 14px 0;background:linear-gradient(#2a1a5e,#5a2a86);text-align:center}#kw .kw canvas{display:inline-block;width:min(100%,380px,52vh);height:auto}.kp{padding:12px 18px 22px;text-align:center}.kp b{display:block;font-size:24px;font-weight:700;line-height:1.2}.kp span{display:block;min-height:20px;margin:4px 0 14px;font-size:14.5px;color:#5d5f6e}#kw .kp .kb{display:inline-flex;align-items:center;justify-content:center;max-width:300px}
.nw{background:linear-gradient(#58b6ff,#d8f0ff)}#kw .nw canvas{display:block;width:100%;height:min(230px,30vh);object-fit:cover}.nf{padding:16px 18px 6px}.nf label{display:block;margin-bottom:9px;font-size:22px;font-weight:700;text-align:center}.nr{display:flex;gap:10px}
.nf input{flex:1;min-width:0;height:56px;padding:0 16px;font:inherit;font-size:21px;font-weight:600;text-align:center;color:#171719;background:#fff;border:3px solid #d3d6e2;border-radius:18px;-webkit-user-select:text;user-select:text;touch-action:manipulation}.nf input:focus{border-color:#b40101}.nf input::placeholder{color:#76746c;font-weight:500}
#kw .dice{flex:none;width:58px;height:56px;border-radius:18px;background:linear-gradient(#ffd66b,#ffb52e);font-size:28px;box-shadow:0 5px 0 #b86e00;transition:transform .08s,box-shadow .08s}#kw .dice:active{transform:translateY(4px) rotate(14deg);box-shadow:0 1px 0 #b86e00}
.nf p{margin:8px 2px 0;font-size:14px;line-height:1.35;text-align:center;color:#5d5f6e}.nf p[role=alert]{font-weight:600;color:#b40101}.nf p:empty{display:none}#kw .nf .kb{margin:14px 0 8px}.nl{display:flex;justify-content:center;gap:8px;padding:2px 14px 12px}#kw .nl button{min-height:44px;padding:0 16px;font-size:15px;color:#5d5f6e;text-decoration:underline;text-underline-offset:3px}
.st{padding:12px 14px 18px;overflow-y:auto;touch-action:pan-y}.sr{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;margin-bottom:8px;padding:6px 14px;border-radius:18px;background:#f4f5fa;font-size:17px;font-weight:600;text-align:start}#kw button.sr{box-shadow:0 4px 0 #d9dce8}.sr>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.sr>i{width:28px;text-align:center;font-size:21px}
.tg{flex:none;width:56px;height:32px;border-radius:16px;background:#8b8fa6;position:relative;transition:background .15s}.tg::after{content:"";position:absolute;top:3px;left:3px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.3);transition:transform .18s cubic-bezier(.3,1.6,.5,1)}[aria-checked=true] .tg{background:#12713a}[aria-checked=true] .tg::after{transform:translateX(24px)}
.sg{display:flex;gap:5px}#kw .sg button{min-height:40px;padding:0 12px;border-radius:13px;background:#e1e4ef;font-size:14px}#kw .sg [aria-pressed=true]{color:#fff;background:#b40101}.sl{display:flex;justify-content:center;gap:20px;padding-top:8px}.sl a{padding:10px;font-size:14px;color:#5d5f6e}
@keyframes kwfade{from{opacity:0}}@keyframes kwpop{from{transform:translateY(60px) scale(.9)}}
@media (max-width:350px){.kg{gap:10px 7px}#kw .kc b{font-size:12px}}
@media (prefers-reduced-motion:reduce){#kw,#kw *{animation:none!important;transition:none!important}}`;

function sheetOpen(v, s) {
  if (!SHEET.el) {
    const st = document.createElement('style'); st.textContent = SHEET_CSS; document.head.append(st);
    const el = SHEET.el = document.createElement('div'); el.id = 'kw'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el);
    const k = document.createElement('canvas'); k.width = k.height = 64; paintOn(k, () => ico('key', 32, 32, 50)); el.style.setProperty('--key', `url(${k.toDataURL()})`);
    el.addEventListener('click', sheetClick); el.addEventListener('submit', e => { e.preventDefault(); const f = VIEWS[SHEET.v].submit; if (f) f(); });
    el.addEventListener('input', e => { const f = VIEWS[SHEET.v].input; if (f) f(e.target); });
    // Make room for the phone's keyboard. The window then stays where it is until it closes: if it moved back while a finger is on a button, the tap would miss it.
    el.addEventListener('focusin', e => { if (TOUCH && e.target.tagName === 'INPUT') setTimeout(() => { if (SHEET.open && document.activeElement === e.target) el.classList.add('kbd'); }, 150); });
  }
  if (SHEET.open && SHEET.v !== v && VIEWS[SHEET.v].closing) VIEWS[SHEET.v].closing();
  if (s) SHEET.s = s; SHEET.el.classList.remove('kbd');
  SHEET.open = true; SHEET.v = v; SHEET.note = ''; SHEET.party = 0; SHEET.busy = false; hold = null; swipe0 = null; FX.whoosh(); sheetDraw({ fresh: true });
  const f = SHEET.el.querySelector(TOUCH ? '.kx' : 'input,.kx,button'); if (f) f.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur();
}
/** Builds the window again. Keeps the scroll position and the focused button. */
function sheetDraw(o = {}) {
  const el = SHEET.el, V = VIEWS[SHEET.v], old = el.querySelector('.kbody'), top = old && !o.top && !o.fresh ? old.scrollTop : 0, a = el.contains(document.activeElement) ? document.activeElement : null, key = a && ['id', 'tab', 'set', 'do'].find(k => a.dataset[k]), sel = key ? `[data-${key}="${a.dataset[key]}"]` : '';
  el.hidden = false; el.dir = lang === 'ar' ? 'rtl' : 'ltr'; el.lang = lang; el.dataset.look = STYLE; el.classList.toggle('in', !!o.fresh); el.setAttribute('aria-label', V.title());
  el.innerHTML = `<div class="kcard ${V.cls || ''}"><div class="kh0"><h2>${V.title()}</h2>${V.head ? V.head() : ''}${V.must && V.must() ? '' : `<button class="kx" data-do="shut" aria-label="${L('Close', 'إغلاق')}">✕</button>`}</div>${V.html()}</div>`;
  if (V.after) V.after(el); const box = el.querySelector('.kbody'); if (box && top) box.scrollTop = top;
  if (a && !o.fresh) { const f = sel && el.querySelector(sel) || el.querySelector('.ka button:not(:disabled)') || el.querySelector('.kx'); if (f) f.focus({ preventScroll: true }); }
  sheetFrame(true);
}
function sheetClose(force) {
  const V = VIEWS[SHEET.v]; if (!SHEET.open || !force && V.must && V.must()) return false;
  if (V.closing) V.closing(); SHEET.open = false; SHEET.el.hidden = true; SHEET.el.classList.remove('kbd'); FX.release(); if (document.activeElement) document.activeElement.blur(); return true;
}
function sheetClick(e) {
  const b = e.target.closest('button'); if (!b) { if (e.target === SHEET.el) sheetClose(); return; }
  if (b.dataset.do === 'shut') sheetClose(); else if (b.type !== 'submit' || !b.form) VIEWS[SHEET.v].click(b);
}
function sheetKey(e) {
  if (e.key === 'Escape') { sheetClose(); return; } if (e.key !== 'Tab') return;
  const f = [...SHEET.el.querySelectorAll('button,input,a')].filter(x => !x.disabled), i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
}
/** The moving pictures inside the window, once per game frame. */
function sheetFrame(now) {
  if (!SHEET.open || !now && SHEET.f === frames) return; SHEET.f = frames; const V = VIEWS[SHEET.v];
  for (const c of SHEET.el.querySelectorAll('canvas[data-live]')) paintOn(c, V.live[c.dataset.live]);
  if (SHEET.party > 0 && !now) SHEET.party--;
}

// ================= The player's name =================
const NICK = {
  en: [['Lucky', 'Happy', 'Turbo', 'Magic', 'Super', 'Golden', 'Speedy', 'Brave', 'Cosmic', 'Sunny', 'Mighty', 'Jolly'], ['Key', 'Door', 'Tower', 'Villa', 'Ghost', 'Star', 'Tiger', 'Falcon', 'Camel', 'Cat', 'Panda', 'Rocket']],
  ar: [['الأسد', 'النمر', 'الصقر', 'البطل', 'النجم', 'الملك', 'الفهد', 'التنين'], ['السريع', 'الجامد', 'الشجاع', 'الدهبي', 'الطاير', 'الذكي', 'الهادي', 'العالي']],
};
function randomNick() { for (;;) { const [a, b] = NICK[lang], p = q => q[Math.floor(Math.random() * q.length)], n = `${p(a)} ${p(b)}${Math.random() < 0.6 ? ' ' + (10 + Math.floor(Math.random() * 90)) : ''}`; if ([...n].length <= 14) return n; } }
/** +25 keys, once on this device, for giving a name. */
function nameGift() { if (store.get('kst-name-gift')) return 0; store.set('kst-name-gift', '1'); addKeys(25, true); return 25; }
const nameAsk = name => boardAsk({ a: 'name', v: crewMe(), name, k: SKINS[skinIdx].k, x: String(player().lv) });
/** A name that could not reach the board yet is kept here and sent as soon as there is a connection. */
async function nameRetry() {
  const n = store.get('kst-name-wait'); if (!n || !CREW.net || nameRetry.on) return; nameRetry.on = true;
  try {
    let d = await nameAsk(n); for (let i = 0; i < 4 && !d.ok && d.why === 'taken'; i++) d = await nameAsk(`${[...n].slice(0, 11).join('').trim()} ${10 + Math.floor(Math.random() * 90)}`);
    if (store.get('kst-name-wait') !== n) return;   // changed by hand in the meantime
    if (d.ok) { store.set('kst-name', d.name || n); store.set('kst-name-wait', ''); BOARD.cache = {}; } else if (['bad', 'letters', 'digits', 'long', 'short'].includes(d.why)) { store.set('kst-name', ''); store.set('kst-name-wait', ''); store.set('kst-welcomed', ''); }
  } finally { nameRetry.on = false; }
}
addEventListener('online', () => nameRetry());
VIEWS.name = {
  cls: 'name', title: () => SHEET.s.edit ? L('Your name', 'اسمك') : L('Welcome to KWREDi Games!', 'أهلًا بيك في ألعاب ريدي!'), must: () => !SHEET.s.edit && !SHEET.s.skip,
  html() {
    const s = SHEET.s; return `<div class="nw"><canvas data-live="hello" width="880" height="460"></canvas></div>
    <form class="nf" autocomplete="off"><label for="kwname">${s.edit ? L('Change your name', 'غيّر اسمك') : L("What's your name?", 'اسمك إيه؟')}</label><div class="nr"><input id="kwname" name="nickname" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="${L('Your nickname', 'اسم الشهرة')}" value="${esc(s.typed || '')}" aria-describedby="kwhint"><button type="button" class="dice" data-do="dice" aria-label="${L('Pick a name for me', 'اختارلي اسم')}">🎲</button></div>
    <p role="alert">${esc(s.err || '')}</p><p id="kwhint">${L('Players can see it on the leaderboard, so use a nickname. No idea? Tap the dice!', 'اللاعبين هيشوفوه في لوحة الأبطال، فاستخدم اسم شهرة. محتار؟ دوس على النرد!')}</p>
    <button class="kb big" type="submit">${s.edit ? L('Save', 'احفظ') : L("Let's play!", 'يلا نلعب!')}</button>${!s.edit && !store.get('kst-name-gift') ? `<p><u class="k"></u>${L('+25 keys as a welcome gift', '+٢٥ مفتاح هدية الترحيب')}</p>` : ''}</form>
    <div class="nl">${s.edit ? '' : `<button data-do="lang" lang="${lang === 'ar' ? 'en' : 'ar'}">${lang === 'ar' ? 'English' : 'العربية'}</button>`}${s.skip && !s.edit ? `<button data-do="skip">${L('Not now', 'مش دلوقتي')}</button>` : ''}</div>`;
  },
  live: {
    hello(w, h) {
      const z = w / W, H0 = h / z, gy = H0 - 26, n = (SHEET.s.typed || '').trim(), hop = Math.abs(Math.sin(frames * 0.07)) * 9; ctx.scale(z, z);
      const g = ctx.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, xmas ? '#1d2b6b' : '#58b6ff'); g.addColorStop(1, xmas ? '#6a4aa8' : '#d8f0ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H0);
      ctx.save(); ctx.translate(W / 2, gy - 70); ctx.rotate(frames * 0.004); ctx.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -330); ctx.lineTo(22, -330); ctx.fill(); } ctx.restore();
      ctx.fillStyle = xmas ? '#eef5fb' : '#6cbf6a'; ctx.fillRect(0, gy - 6, W, 60); drawYard(xmas ? 'bigtree' : 'palms', 58, gy + 8, 0.82); drawYard(xmas ? 'gifts' : 'flamingo', W - 62, gy + 8, 0.82, -1);
      const bt = n || '?', bw = Math.min(W - 60, Math.max(120, textW(bt, 30) + 50)), by = 26 + Math.sin(frames * 0.05) * 3; line([[W / 2 - bw / 2 + 14, by + 20], [W / 2 - 34, gy - 96 - hop]], '#8a5a35', 4); line([[W / 2 + bw / 2 - 14, by + 20], [W / 2 + 34, gy - 96 - hop]], '#8a5a35', 4);
      drawRedi(W / 2, gy - hop, 0.62, { mood: n ? 'party' : 'happy', skin: SKINS[skinIdx].k, lookY: n ? -0.8 : 0.9, yaw: Math.sin(frames * 0.03) * 0.25, squash: hop < 1 ? 0.08 : 0 });
      ctx.fillStyle = '#780010'; roundRect(W / 2 - bw / 2, by - 18, bw, 48, 14); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(W / 2 - bw / 2, by - 22, bw, 46, 14); ctx.fill(); ctx.strokeStyle = '#ff3045'; ctx.lineWidth = 4; ctx.stroke(); fitTxt(n ? isoName(bt) : bt, W / 2, by + 2, 30, bw - 26, RED);
      if (xmas) for (let i = 0; i < 30; i++) disc((hash(i) * W + Math.sin(frames * 0.02 + i) * 12), (hash(i + 9) * H0 + frames * (0.4 + hash(i + 3))) % H0, 1.4 + hash(i + 5) * 2, 'rgba(255,255,255,.9)');
    },
  },
  input(i) { if (i.id === 'kwname') { SHEET.s.typed = i.value; redi.squash = 0.2; FX.tick([...i.value].length); } },
  click(b) {
    const s = SHEET.s, d = b.dataset.do;
    if (d === 'dice') { s.typed = randomNick(); s.err = ''; FX.boxShake(1); SHEET.el.querySelector('input').value = s.typed; SHEET.el.querySelector('[role=alert]').textContent = ''; }
    else if (d === 'lang') { toggleLang(); sheetDraw(); } else if (d === 'skip') { store.set('kst-welcomed', '1'); sheetClose(true); }
  },
  async submit() {
    const s = SHEET.s, inp = SHEET.el.querySelector('input'), btn = SHEET.el.querySelector('.kb.big'), name = inp.value.replace(/\s+/g, ' ').trim(), n = [...name].length; if (SHEET.busy) return;
    const fail = why => { SHEET.busy = false; s.err = L(...(BOARD_WHY[why] || BOARD_WHY.server)); s.typed = inp.value; if (!SHEET.open || SHEET.v !== 'name') return; SHEET.el.querySelector('[role=alert]').textContent = s.err; btn.disabled = false; FX.no(); inp.focus(); };
    if (n < 2) return fail('short'); if (n > 14) return fail('long'); if (!/^[\p{L}\p{M}\p{N} ._-]+$/u.test(name) || !/\p{L}/u.test(name)) return fail('letters'); if ((name.match(/\p{N}/gu) || []).length > 4) return fail('digits');
    if (name === myName()) { sheetClose(true); return; }
    SHEET.busy = true; btn.disabled = true; let late = false;
    const ask = CREW.net ? nameAsk(name) : Promise.resolve({ ok: true, name }), slow = new Promise(r => setTimeout(() => r({ ok: false, why: 'net' }), 5000)), d = await Promise.race([ask, slow]);
    if (!d.ok && d.why !== 'net') return fail(d.why);
    if (!d.ok) { if (s.edit) return fail('net'); late = true; store.set('kst-name-wait', name); }   // a slow or missing connection never keeps anyone from playing
    nameDone(d.name || name, late);
  },
};
function nameDone(name, late) {
  const edit = SHEET.s.edit; store.set('kst-name', name); store.set('kst-welcomed', '1'); if (!late) store.set('kst-name-wait', ''); BOARD.cache = {}; SHEET.busy = false; sheetClose(true); FX.fanfare(); setMood('party', 160); redi.squash = 0.35; greeted = true;
  const k = nameGift(); toast(edit ? L(`Hi ${isoName(name)}!`, `أهلًا ${isoName(name)}!`) : L(`Welcome, ${isoName(name)}!`, `أهلًا بيك يا ${isoName(name)}!`), '🎉', k ? L(`+${k} keys! Spend them in the shop`, `+${k} مفتاح! اصرفهم في المحل`) : L('Your name is saved', 'اسمك اتحفظ')); if (!edit) sayWhenReady(xmas ? 'x_hi' : 'hello');
  for (let i = 0; i < 60; i++) scrSpark(W / 2, H * 0.4, ['#ffd166', '#fff', RED_A, '#5fe08a'][i % 4], i % 3 ? 'confetti' : 'star', 15); if (late) setTimeout(nameRetry, 15000);
}
const nameOpen = () => sheetOpen('name', { edit: !!myName(), skip: true, typed: myName() });
/** When the page opens: ask a new player for a name, or say welcome back. */
function menuHello() {
  const bonus = dailyBonus ? L(`Daily bonus: +${dailyBonus} keys`, `هدية النهارده: +${dailyBonus} مفتاح`) : spinsLeft() ? L('Your free spin is ready', 'لفتك المجانية جاهزة') : L('Ready to beat your best?', 'جاهز تكسر رقمك؟');
  if (myName()) { store.set('kst-welcomed', '1'); store.set('kst-name-gift', '1'); toast(L(`Welcome back, ${isoName(myName())}!`, `أهلًا بيك تاني يا ${isoName(myName())}!`), '👋', bonus); nameRetry(); }
  else if (!store.get('kst-welcomed')) sheetOpen('name', { skip: !CREW.count || !!store.get('kst-plv') });   // people who played before, or turned counting off, may skip
  else if (dailyBonus) toast(L('Good to see you!', 'نورتنا!'), '🎁', bonus);
}

// ================= Settings =================
VIEWS.set = {
  cls: 'set', title: () => L('Settings', 'الإعدادات'),
  html() {
    const tg = (k, i, t, on) => `<button class="sr" role="switch" aria-checked="${on}" data-do="${k}"><i>${i}</i><span>${t}</span><b class="tg"></b></button>`, home = location.protocol.startsWith('http') ? './' : 'https://melsayed871.github.io/kwredi-games/';
    return `<div class="st kbody"><button class="sr" data-do="name"><i>😎</i><span>${myName() ? `<bdi>${esc(myName())}</bdi>` : L('Add your name', 'اكتب اسمك')}</span><b>${myName() ? L('Change', 'غيّر') : '＋'}</b></button>
    ${tg('snd', '🔊', L('Sound', 'الصوت'), soundOn)}${tg('mus', '🎵', L('Music', 'الموسيقى'), musicOn)}${TOUCH ? tg('vib', '📳', L('Buzz', 'الاهتزاز'), hapticOn) : ''}${tg('xmas', '🎄', L('Christmas mode', 'وضع الكريسماس'), xmas)}
    <div class="sr"><i>🎨</i><span>${L('Look', 'الشكل')}</span><div class="sg">${[['classic', L('Classic', 'عادي')], ['pixel', L('Pixel', 'بكسل')], ['3d', '3D']].map(([k, t]) => `<button data-set="${k}" aria-pressed="${STYLE === k}">${t}</button>`).join('')}</div></div>
    <div class="sr"><i>🌍</i><span>${L('Language', 'اللغة')}</span><div class="sg"><button data-tab="en" lang="en" aria-pressed="${lang === 'en'}">English</button><button data-tab="ar" lang="ar" aria-pressed="${lang === 'ar'}">العربية</button></div></div>
    <button class="sr" data-do="how"><i>❓</i><span>${L('How to play', 'إزاي تلعب')}</span><b>›</b></button><div class="sl"><a href="${home}privacy.html" target="_blank" rel="noopener">${L('Privacy', 'الخصوصية')}</a><a href="${home}support.html" target="_blank" rel="noopener">${L('Help', 'المساعدة')}</a></div></div>`;
  },
  click(b) {
    const d = b.dataset;
    if (d.set) { while (STYLE !== d.set) cycleStyle(); toasts = []; } else if (d.tab) { if (d.tab !== lang) toggleLang(); }
    else if (d.do === 'snd') toggleSound(); else if (d.do === 'mus') toggleMusic(); else if (d.do === 'vib') toggleHaptic(); else if (d.do === 'xmas') toggleXmas();
    else if (d.do === 'name') { nameOpen(); return; } else if (d.do === 'how') { sheetClose(); openHow(mode); return; }
    sheetDraw();
  },
};

// ================= Going home from inside a game =================
let askHome = false;
const hitHome = pt => inRect(pt, { x: B.home.x - 6, y: B.home.y - 6, w: B.home.w + 10, h: B.home.h + 12 });
/** The home button. At the very start it just goes; later it asks first. */
function homeTap() { if (drawerS && drawerS.kind === 'weapon' || modeScore() <= 0 && frames < 300) goHome(); else { paused = true; askHome = true; FX.whoosh(); } }
/** Leave the game and keep everything that was won: keys, best score, player level and the leaderboard score. */
function goHome() {
  if (state === 'play') {
    const s = Math.round(score()) || 0, rec = s > best;
    if (rec) { best = s; store.set(bestKey(), s); } if (s > 0 && frames > 300) { bankXp(); xpAnim = null; } friendPay(); boostsBack(); crewEnd();
    if (s > 0) toast(rec ? L(`New best: ${fmtN(s)}!`, `رقمك الجديد: ${fmtN(s)}!`) : L(`Score saved: ${fmtN(s)}`, `نتيجتك اتحفظت: ${fmtN(s)}`), rec ? '🏆' : '✓', keysRun ? L(`You won ${fmtN(keysRun)} keys in this game`, `كسبت ${fmtN(keysRun)} مفتاح في الجيم ده`) : '');
  }
  BOARD.run = null; BOARD.rivals = []; BOARD.lead = false; BOARD.over = null; paused = false; askHome = false; death = null; drawerS = null; howS = null; bubble = null; banner = null; parts = []; shake = 0; flash = 0; trailP = []; friendAt = null; state = 'title'; idleT = 0; setMood('happy', 90); redi.sleep = false;
}
function drawAskHome() {
  const p = B.ask, s = Math.round(score()) || 0; ctx.fillStyle = 'rgba(10,10,14,.74)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(p.x + 4, p.y + 20, p.w, p.h, 32); ctx.fill(); ctx.fillStyle = '#b3b7ca'; roundRect(p.x, p.y + 11, p.w, p.h, 32); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(p.x, p.y, p.w, p.h, 32); ctx.fill();
  drawRedi(W / 2, p.y + 14 - Math.abs(Math.sin(frames * 0.06)) * 4, 0.5, { mood: 'sad', skin: SKINS[skinIdx].k, yaw: Math.sin(frames * 0.04) * 0.4 });
  fitTxt(L('Leave this game?', 'تسيب الجيم؟'), W / 2, p.y + 48, 28, p.w - 40, RED); fitTxt(s > 0 ? L(`Your score (${fmtN(s)}) and keys will be saved.`, `نتيجتك (${fmtN(s)}) ومفاتيحك هتتحفظ.`) : L('Your keys will be saved.', 'مفاتيحك هتتحفظ.'), W / 2, p.y + 84, 16, p.w - 40, '#555', 'center', false, 600);
  bigBtn(B.stay, L('▶  Keep playing', '▶  كمّل لعب'), RED_A, RED, { size: 24 }); glassBtn(B.leave, L('🏠  Go home', '🏠  الشاشة الرئيسية'), { size: 19, active: true, depth: 8 });
}

// ================= The Back button of the phone or browser =================
// While something is open, one extra history step makes Back close it instead of leaving the page.
let backOn = false;
const backOk = (() => { try { return window.top === window && location.protocol.startsWith('http'); } catch (e) { return false; } })();
const somethingOpen = () => RediCamera.active || state !== 'title' || SHEET.open || BOARD.open || missionsOpen || !!howS || !!boxS;
function backTick() { if (backOk && !backOn && somethingOpen() && !(SHEET.open && VIEWS[SHEET.v].must && VIEWS[SHEET.v].must())) try { history.pushState({ kst: 1 }, ''); backOn = true; } catch (e) {} }
addEventListener('popstate', () => {
  if (!backOn) return; backOn = false;
  if (RediCamera.active) RediCamera.close(); else if (SHEET.open) sheetClose(); else if (BOARD.open) boardClose(); else if (howS) closeHow(); else if (boxS) { if (boxS.open > 55) boxS = null; } else if (missionsOpen) missionsOpen = false;
  else if (state === 'play') { if (askHome) { FX.release(); goHome(); } else homeTap(); } else if (state === 'over') { FX.release(); state = 'title'; }
  else toast(L('Press Back again to leave', 'ارجع تاني عشان تخرج'), '👋');
});

// ================= The home screen: player card, side buttons and the tiles at the bottom =================
const badge = (x, y, s, c = '#ff3045') => { const w = Math.max(20, textW(s, 12) + 12), p = 1 + Math.sin(frames * 0.13) * 0.06; ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(-w / 2, -8, w, 20, 10); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(-w / 2 - 2, -12, w + 4, 24, 12); ctx.fill(); ctx.fillStyle = c; roundRect(-w / 2, -10, w, 20, 10); ctx.fill(); txt(s, 0, 0.5, 12, '#fff', 'center', false, 700); ctx.restore(); };
function drawPlayerCard() {
  const b = B.me, P = player(), k = P.xp / xpNeed(P.lv), n = myName();
  body3d(b, 22, '#ffffff', '#e3e6f0', '#a2a7c0', 6, () => {
    ctx.save(); ctx.beginPath(); ctx.arc(b.x + 27, b.y + b.h / 2, 20, 0, 7); ctx.fillStyle = '#ffd9dd'; ctx.fill(); ctx.clip(); drawRedi(b.x + 27, b.y + b.h + 3, 0.25, { mood: 'happy', skin: SKINS[skinIdx].k, blink: redi.blink > 0 }); ctx.restore();
    fitTxt(n ? isoName(n) : L('Add your name', 'اكتب اسمك'), b.x + 56, b.y + 17, 17, b.w - 68, n ? CHAR : RED, 'left');
    starBadge(b.x + 66, b.y + 36, 11, 1); txt(String(P.lv), b.x + 66, b.y + 37.5, 9.5, '#7a4b00', 'center', false, 700); const x = b.x + 82, w = b.w - 96; ctx.fillStyle = '#cfd3e2'; roundRect(x, b.y + 32, w, 9, 4.5); ctx.fill(); ctx.fillStyle = '#ff9d1f'; roundRect(x, b.y + 32, Math.max(8, w * k), 9, 4.5); ctx.fill();
  }, { gloss: 0.7 });
}
function drawKeysPill() {
  const b = B.keys; body3d(b, 22, '#ffffff', '#e3e6f0', '#a2a7c0', 6, () => { ico('key', b.x + 24, b.y + b.h / 2, 30); fitTxt(fmtN(keysTotal), b.x + 43, b.y + b.h / 2 + 1, 20, b.w - 84, CHAR, 'left'); ctx.fillStyle = '#12713a'; ctx.beginPath(); ctx.arc(b.x + b.w - 22, b.y + b.h / 2, 13, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x + b.w - 28, b.y + b.h / 2); ctx.lineTo(b.x + b.w - 16, b.y + b.h / 2); ctx.moveTo(b.x + b.w - 22, b.y + b.h / 2 - 6); ctx.lineTo(b.x + b.w - 22, b.y + b.h / 2 + 6); ctx.stroke(); }, { gloss: 0.7 });
  const g = B.set; body3d(g, g.h / 2, '#5c5f78', '#34364a', '#191a27', 6, (cx, cy) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(frames * 0.006 + pressK(g)); ctx.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-3.4, -8); ctx.lineTo(-2.6, -14); ctx.lineTo(2.6, -14); ctx.lineTo(3.4, -8); ctx.fill(); } ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.arc(0, 0, 4.4, 0, 7, true); ctx.fill(); ctx.restore(); }, { gloss: 0.2 });
}
const bagIcon = (x, y, s) => { ctx.save(); ctx.translate(x, y); ctx.scale(s / 24, s / 24); ctx.strokeStyle = '#7a0010'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -5, 5.4, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#b36a00'; roundRect(-10, -4, 20, 16, 3); ctx.fill(); ctx.fillStyle = '#ffd166'; roundRect(-10, -5, 20, 15, 3); ctx.fill(); ctx.fillStyle = '#ff3045'; star(0, 2.5, 5, 5); ctx.restore(); };
const wheelIcon = (x, y, r) => { const c = ['#ff3045', '#ffb52e', '#257de0', '#1c9a55', '#8a5cff', '#ff5a9a'], hot = spinsLeft() > 0; disc(x, y + 2, r + 3, '#7a4b00'); disc(x, y, r + 3, '#ffc83d'); ctx.save(); ctx.translate(x, y); ctx.rotate(hot ? frames * 0.03 : 0.4); c.forEach((q, i) => { ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, i * Math.PI / 3, (i + 1) * Math.PI / 3); ctx.fill(); }); ctx.restore(); disc(x, y, r * 0.28, '#fff'); poly([[x - 6, y - r - 7], [x + 6, y - r - 7], [x, y - r + 5]], '#fff'); };
function drawDock() {
  const md = missionsDone(), P = player(), tile = (b, c1, c2, e, label, face, bd, bc) => { body3d(b, 20, c1, c2, e, 8, cx => { face(cx, b.y + 27); fitTxt(label, cx, b.y + b.h - 13, 14, b.w - 10, '#fff', 'center', false, 700); }, { gloss: 0.28 }); if (bd) badge(b.x + b.w - 14, b.y + 3, bd, bc); };
  tile(B.shop, '#ff4a5e', '#b40101', '#6a000c', L('Shop', 'المحل'), (x, y) => bagIcon(x, y, 36), shopHot() ? L('NEW', 'جديد') : '', '#12713a');
  tile(B.daily, '#ff9d3d', '#c9530f', '#7a2f00', L('Missions', 'المهام'), (x, y) => { ico('calendar', x - 12, y, 32); fitTxt(`${md}/3`, x + 20, y + 1, 18, 34, '#fff', 'center', true); }, md < 3 ? '!' : '✓', md < 3 ? '#ff3045' : '#12713a');
  tile(B.camera, '#ff5860', '#b40101', '#600014', L('Camera', 'الكاميرا'), (x, y) => { ico('camera', x, y, 42); ctx.save(); ctx.fillStyle='#ffdf77'; star(x+21,y-12,6+Math.sin(frames*.065),4); ctx.restore(); }, 'AR', '#08745b');
  tile(B.board, '#4a9bff', '#1d57c9', '#0e2f78', L('Leaders', 'الأبطال'), (x, y) => ico('trophy', x, y, 36), '');
  tile(B.box, '#a07bff', '#5a2fc0', '#2f1470', L('Prizes', 'الهدايا'), (x, y) => { ctx.save(); ctx.translate(x, y); if (P.boxes > 0 && frames % 90 < 26) ctx.rotate(Math.sin(frames * 1.1) * 0.2); ico('gift', 0, 0, 36); ctx.restore(); }, P.boxes > 0 ? String(P.boxes) : '');
}
function drawSides() {
  const n = spinsLeft(), s = B.spin; body3d(s, 20, '#4a3a8a', '#2a1a5e', '#140a38', 6, cx => { wheelIcon(cx, s.y + 29, 20); fitTxt(n ? L('SPIN', 'لف') : L('Tomorrow', 'بكرة'), cx, s.y + s.h - 9, 12.5, s.w - 8, '#fff', 'center', false, 700); }, { gloss: 0.2, scale: n ? 1 + Math.sin(frames * 0.12) * 0.03 : 1 }); if (n) badge(s.x + s.w - 12, s.y + 2, L('FREE', 'ببلاش'), '#12713a');
  const g = goalGood(), b = B.goal; if (g) { const p = priceOf(g), k = Math.min(1, keysTotal / p); body3d(b, 20, nightly(g) ? '#31407e' : '#ffffff', nightly(g) ? '#1b2559' : '#e3e6f0', nightly(g) ? '#0c1236' : '#a2a7c0', 6, () => { ctx.save(); roundRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8, 14); ctx.clip(); ctx.translate(b.x + 6, b.y + 4); drawGood(g, b.w - 12, b.h - 24); ctx.restore(); const x = b.x + 8, w = b.w - 16, y = b.y + b.h - 17; ctx.fillStyle = 'rgba(0,0,0,.28)'; roundRect(x, y, w, 11, 5.5); ctx.fill(); ctx.fillStyle = k >= 1 ? '#1c9a55' : '#ff9d1f'; roundRect(x, y, Math.max(11, w * k), 11, 5.5); ctx.fill(); }, { gloss: nightly(g) ? 0.15 : 0.5, scale: k >= 1 ? 1 + Math.sin(frames * 0.12) * 0.03 : 1 }); if (k >= 1) badge(b.x + 14, b.y + 2, L('BUY', 'اشتري'), '#12713a'); else badge(b.x + 14, b.y + 2, '🎯', '#b36a00'); }
  const bs = B.boost, rd = BOOSTS.filter(q => boostReady(q.k)); body3d(bs, 18, rd.length ? '#5fe08a' : '#5c5f78', rd.length ? '#168150' : '#34364a', rd.length ? '#0a4a2c' : '#191a27', 6, (cx, cy) => txt('🚀', cx, cy + 1, 24, '#fff'), { gloss: 0.25 }); badge(bs.x + bs.w - 8, bs.y + 2, rd.length ? `×${rd.length}` : '+', rd.length ? '#12713a' : '#ff3045');
  iconBtn(B.how, '?');
}
/** The missions and "saving for" row on the results card. */
function drawOverRow() {
  const a = B.omis, b = B.ogoal, md = missionsDone(), g = goalGood(); ctx.fillStyle = md === 3 ? '#dff7e8' : '#f1f2f7'; roundRect(a.x, a.y, a.w, a.h, 16); ctx.fill(); fitTxt(`📅 ${md}/3   🔥 ${streakNow()}`, a.x + a.w / 2, a.y + a.h / 2 + 1, 14, a.w - 14, md === 3 ? '#12713a' : '#555', 'center', false, 600);
  if (!g) return; const p = priceOf(g), k = Math.min(1, keysTotal / p), hot = k >= 1; ctx.fillStyle = '#d8dae6'; roundRect(b.x, b.y, b.w, b.h, 16); ctx.fill(); ctx.save(); roundRect(b.x, b.y, b.w, b.h, 16); ctx.clip(); ctx.fillStyle = hot ? '#1c9a55' : '#ffc861'; ctx.fillRect(b.x, b.y, b.w * k, b.h); if (hot) { ctx.fillStyle = 'rgba(255,255,255,.3)'; const x = b.x + (frames * 3) % (b.w + 120) - 60; ctx.fillRect(x, b.y, 24, b.h); } ctx.restore();
  ctx.save(); ctx.translate(b.x + 4, b.y + 2); drawGood(g, 30, 28); ctx.restore(); fitTxt(hot ? L(`Buy ${g.it.en}!`, `اشتري ${g.it.ar}!`) : `${L(g.it.en, g.it.ar)}  ${fmtN(keysTotal)}/${fmtN(p)} 🔑`, b.x + b.w / 2 + 15, b.y + b.h / 2 + 1, 14, b.w - 50, hot ? '#fff' : '#4a3200', 'center', false, 700);
}
