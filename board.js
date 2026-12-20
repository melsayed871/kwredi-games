// KWREDi Games: player names and the leaderboard. A player picks a nickname once; it is saved on this device and on the board.
// Every game has a board for this week (it starts again each Saturday) and one for all time. While you play, a small tag
// shows the next player to beat. Without a connection the games work exactly the same, just without the board.
'use strict';

const BOARD = { cache: {}, over: null, rivals: [], lead: false, passT: 0, open: false, g: 'tower', w: 'week', ask: 0, el: null, back: null };
const myName = () => store.get('kst-name') || '';
const isoName = n => `\u2068${n}\u2069`;   // keeps Arabic and English names from scrambling the sentence around them
const fmtN = n => Math.round(n).toLocaleString('en-US');
const boardUnit = g => g === 'tower' ? L('floors', 'دور') : g === 'compound' ? L('homes', 'بيت') : L('pts', 'نقطة');

// ================= Talking to the server =================
async function boardAsk(o) {
  if (!CREW.net) return { ok: false, why: 'web' };
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 9000);
  try { const r = await fetch(CREW.url, { method: 'POST', body: JSON.stringify(o), signal: stop.signal }); return r.status === 204 ? { ok: true } : await r.json(); }
  catch (e) { return { ok: false, why: 'net' }; } finally { clearTimeout(t); }
}
/** The board for one game. Kept for 45 seconds so flicking between tabs is instant. */
async function boardGet(g, w = 'week', fresh = false) {
  const k = g + '|' + w, c = BOARD.cache[k]; if (c && !fresh && Date.now() - c.at < 45000) return c.d;
  const d = await boardAsk({ a: 'board', g, w, ...(myName() ? { v: crewMe() } : {}) });
  if (d.ok) boardKeep(d); return d;
}
function boardKeep(d) {
  BOARD.cache[d.g + '|' + d.w] = { at: Date.now(), d };
  if (myName() && d.name === null && !store.get('kst-name-wait')) store.set('kst-name', ''); else if (d.name && d.name !== myName()) store.set('kst-name', d.name);   // removed or changed on the server
}

// ================= While you play: the next player to beat =================
function boardStart() {
  const run = BOARD.run = {}, g = mode; BOARD.over = null; BOARD.rivals = []; BOARD.lead = false; BOARD.passT = 0; BOARD.was = 0; BOARD.said = -999;
  if (!CREW.net) return;
  boardGet(g).then(d => {
    if (BOARD.run !== run || state !== 'play' || !d.ok) return;
    const from = Math.max(d.me ? d.me.s : 0, modeScore());
    BOARD.was = d.me ? d.me.pos : 0; BOARD.rivals = [...d.top.filter(x => !x.me), ...d.up].filter(x => x.s >= from).sort((a, b) => a.s - b.s); BOARD.lead = !BOARD.rivals.length && !!d.me;
  });
}
function boardTick() {
  if (BOARD.passT > 0) BOARD.passT--;
  const R = BOARD.rivals; if (!R.length || death) return;
  const s = modeScore(); let hit = null; while (R.length && s > R[0].s) hit = R.shift();
  if (!hit) return;
  BOARD.passT = 60; const k = R.length ? 3 : 15; addKeys(k); keysRun += k; FX.goal(); setMood('party', 60);
  if (R.length > 2 && frames - BOARD.said < 480) { addPop(W / 2, safeTop + 96, `✓ ${isoName(hit.n)}`, '#7dffb0', 17, true); return; }   // big call-outs stay rare until the top three
  BOARD.said = frames;
  if (!R.length) { BOARD.lead = true; FX.fanfare(); punch = 0.05; callout(L('NUMBER ONE!', 'رقم واحد!'), '#ffd166', 50, myName() ? L('Top of the board this week!', 'على قمة اللوحة الأسبوع ده!') : L('Save your name after this game!', 'احفظ اسمك بعد الجيم!')); for (let i = 0; i < 50; i++) scrSpark(W / 2, H * 0.4, ['#ffd166', '#fff', RED_A][i % 3], i % 3 ? 'confetti' : 'star', 14); }
  else callout(L('YOU PASSED', 'عدّيت'), '#7dffb0', 40, `🏆 ${isoName(hit.n)}  ·  ${fmtN(hit.s)}`);
}
/** The small tag under the pause button: who is next, and how close you are. */
function drawRival(y) {
  const r = BOARD.rivals[0]; if (!r && !BOARD.lead) return;
  const w = 138, x = W / 2 - w / 2, s = modeScore(), k = r ? Math.min(1, s / Math.max(1, r.s)) : 1, near = r && k > 0.85, pop = 1 + Math.max(0, BOARD.passT - 40) / 20 * 0.18 + (near ? Math.sin(frames * 0.25) * 0.02 : 0);
  ctx.save(); ctx.translate(W / 2, y + 9); ctx.scale(pop, pop); ctx.translate(-W / 2, -y - 9);
  ctx.fillStyle = 'rgba(20,20,32,.82)'; roundRect(x, y, w, 18, 9); ctx.fill(); ctx.save(); roundRect(x, y, w, 18, 9); ctx.clip(); ctx.fillStyle = r ? near ? 'rgba(255,120,40,.85)' : 'rgba(255,200,61,.45)' : 'rgba(255,190,40,.9)'; ctx.fillRect(x, y, w * k, 18); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; roundRect(x + 0.5, y + 0.5, w - 1, 17, 9); ctx.stroke();
  fitTxt(r ? `🏆 ${isoName(r.n)} · ${fmtN(r.s)}` : L('👑 You are #1', '👑 إنت رقم ١'), W / 2, y + 9.5, 11.5, w - 12, '#fff', 'center', false, 700); ctx.restore();
}

// ================= When a game ends: your place =================
function boardOver() {
  const g = mode, s = Math.round(score()) || 0, O = BOARD.over = { g, s, t: 0, state: 'wait', was: BOARD.was || 0 }; BOARD.rivals = []; BOARD.lead = false;
  const sent = crewEnd(true); if (!CREW.net) { O.state = 'web'; return; }
  Promise.resolve(sent || boardGet(g, 'week', true)).then(d => {
    if (d && d.ok && d.top) { boardKeep(d); delete BOARD.cache[g + '|all']; O.d = d; O.state = 'ok'; O.t = 0; if (d.me && O.was > d.me.pos) { O.up = O.was - d.me.pos; FX.goal(); } } else O.state = 'off';
  });
}
/** Two short lines for the strip under the results: your place, and the next player to beat. */
function boardLines(O) {
  if (O.state === 'wait') return ['🏆', L('Checking the leaderboard...', 'بنشوف ترتيبك...')];
  if (O.state !== 'ok') return ['🏆', L('Leaderboard', 'لوحة الأبطال'), O.state === 'web' ? L('Play on the web to join', 'العب على الويب وانضم') : L('No connection right now', 'مفيش نت دلوقتي')];
  const d = O.d, me = d.me;
  if (!myName()) { const p = 1 + d.top.filter(x => x.s >= O.s).length; return ['✏️', O.s > 0 && p <= 50 ? L(`You'd be #${p} this week!`, `هتبقى رقم ${p} الأسبوع ده!`) : L('Join the leaderboard', 'انضم للوحة الأبطال'), L('Tap to save your name', 'دوس واحفظ اسمك')]; }
  if (!me) return ['🏆', isoName(myName()), L('Score more to get on the board', 'هات نقط أكتر وادخل اللوحة')];
  if (me.pos === 1) return ['👑', L("You're #1 this week!", 'إنت رقم ١ الأسبوع ده!'), L('Can anyone catch you?', 'حد هيقدر يلحقك؟')];
  const next = d.up.find(x => x.s > me.s) || [...d.top].reverse().find(x => !x.me && x.s >= me.s);
  return ['🏆', L(`#${me.pos} this week`, `رقم ${me.pos} الأسبوع ده`) + (O.up ? `  ▲${O.up}` : ''), next ? L(`${fmtN(next.s - me.s + 1)} more to pass ${isoName(next.n)}`, `فاضل ${fmtN(next.s - me.s + 1)} وتعدّي ${isoName(next.n)}`) : L('See the board', 'شوف اللوحة')];
}
function drawRankStrip() {
  const O = BOARD.over; if (!O) return; O.t++;
  const b = B.rank, [ic, a, sub] = boardLines(O), join = O.state === 'ok' && !myName(), hot = join || O.state === 'ok' && O.d.me && (O.up || O.d.me.pos === 1), pop = O.state === 'ok' && O.t < 16 ? Math.sin(O.t / 16 * Math.PI) * 0.06 : join ? Math.sin(frames * 0.1) * 0.012 : 0;
  body3d(b, 20, hot ? '#ffe08a' : '#5c5f78', hot ? '#ffb52e' : '#34364a', hot ? '#b86e00' : '#191a27', 8, (cx, cy) => {
    const ink = hot ? '#4a2c00' : '#fff'; txt(ic, b.x + 32, cy + 1, 28, '#fff', 'center');
    if (sub) { fitTxt(a, cx + 12, cy - 9, 18, b.w - 106, ink); fitTxt(sub, cx + 12, cy + 13, 13.5, b.w - 106, hot ? '#7a4b00' : '#ffd166', 'center', false, 600); } else fitTxt(a, cx + 12, cy + 1, 16, b.w - 106, ink, 'center', false, 600);
    txt('›', b.x + b.w - 24, cy, 28, ink, 'center', false, 700);
  }, { gloss: hot ? 0.45 : 0.2, shine: join, scale: 1 + pop });
}

// ================= The leaderboard window =================
const BOARD_WHY = {
  short: ['Use at least 2 letters.', 'اكتب حرفين على الأقل.'], long: ['Keep it to 14 letters.', 'خليه ١٤ حرف بالكتير.'], letters: ['Use letters, numbers and spaces only.', 'استخدم حروف وأرقام ومسافات بس.'],
  digits: ['Too many numbers. Never use a phone number.', 'أرقام كتير. ماتكتبش رقم تليفون.'], bad: ["That name can't be used. Try another one.", 'الاسم ده مينفعش. جرّب اسم تاني.'], taken: ['Someone already has that name. Try another one.', 'الاسم ده متاخد. جرّب اسم تاني.'],
  wait: ['Too many changes. Try again later.', 'غيّرت الاسم كتير. جرّب بعدين.'], net: ['No connection. Check your internet and try again.', 'مفيش نت. اتأكد من النت وجرّب تاني.'], server: ['Something went wrong. Try again.', 'حصلت مشكلة. جرّب تاني.'],
};
const BOARD_CSS = `
#bd{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 12px) 12px calc(env(safe-area-inset-bottom) + 16px);background:rgba(10,10,20,.72);font-family:Fredoka,"Baloo Bhaijaan 2",ui-rounded,system-ui,"Geeza Pro",sans-serif;font-weight:500;color:#171719;touch-action:none;animation:bdfade .18s ease-out}
#bd *{box-sizing:border-box}#bd[hidden]{display:none}#bd canvas{position:static;flex:none;width:36px;height:38px;max-width:none;max-height:none;aspect-ratio:auto;border-radius:0;box-shadow:none;cursor:inherit}
.bdc{--r:26px;position:relative;display:flex;flex-direction:column;width:100%;max-width:430px;height:100%;max-height:720px;background:#fff;border-radius:var(--r);box-shadow:0 9px 0 #b3b7ca,0 24px 50px rgba(0,0,0,.45);overflow:hidden;animation:bdpop .42s cubic-bezier(.2,1.5,.4,1)}
#bd[data-look=pixel]{font-family:"Pixelify Sans",Fredoka,"Baloo Bhaijaan 2",sans-serif}#bd[data-look=pixel] .bdc{--r:4px}#bd[data-look=pixel] *{border-radius:3px!important}
.bdh{display:flex;align-items:center;gap:10px;padding:14px 14px 16px 18px;background:linear-gradient(#ff3045,#b40101);color:#fff}[dir=rtl] .bdh{padding:14px 18px 16px 14px}
.bdh h2{margin:0;flex:1;font-size:24px;font-weight:700;line-height:1.2;text-shadow:0 2px 0 #780010}.bdh small{display:block;font-size:13px;font-weight:500;text-shadow:none;opacity:.92}
#bd button{font:inherit;font-weight:600;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#bd button:focus-visible,#bd input:focus-visible{outline:3px solid #257de0;outline-offset:2px}
#bd .bdx{width:44px;height:44px;border-radius:50%;background:#fff;color:#b40101;font-size:20px;box-shadow:0 4px 0 #780010;transition:transform .08s,box-shadow .08s}#bd .bdx:active{transform:translateY(4px);box-shadow:none}
.bdn{display:flex;align-items:center;gap:10px;padding:12px 16px;background:#fff3d6;border-bottom:1px solid #f0dcae}.bdn form{display:flex;flex-wrap:wrap;gap:8px 10px;width:100%}.bdn label{flex-basis:100%;font-size:15px;font-weight:600}
.bdn input{flex:1;min-width:0;height:46px;padding:0 14px;font:inherit;font-size:18px;font-weight:600;color:#171719;background:#fff;border:2px solid #d9b865;border-radius:14px;-webkit-user-select:text;user-select:text;touch-action:manipulation}.bdn input::placeholder{color:#76746c;font-weight:500}
#bd .bds{height:46px;padding:0 22px;border-radius:14px;color:#fff;background:linear-gradient(#e3142f,#b40101);box-shadow:0 5px 0 #780010;transition:transform .08s,box-shadow .08s}#bd .bds:active{transform:translateY(4px);box-shadow:0 1px 0 #780010}#bd .bds:disabled{opacity:.6}
.bdn p{flex-basis:100%;margin:0;font-size:13px;color:#5c4a1e}.bdn p[role=alert]{font-size:14px;font-weight:600;color:#b40101}.bdn p:empty{display:none}
.bdn .who{flex:1;min-width:0;font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#bd .bde{height:40px;padding:0 14px;border-radius:12px;background:#fff;font-size:14px;box-shadow:0 3px 0 #d9b865}
.bdt{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:12px 12px 0}#bd .bdt button{min-width:0;padding:6px 2px;border-radius:14px;background:#eef0f7;font-size:11px;line-height:1.2;box-shadow:0 4px 0 #cfd3e2}#bd .bdt button b{display:block;font-size:22px;font-weight:500;line-height:1.25}
#bd .bdt button[aria-selected=true]{color:#fff;background:linear-gradient(#e3142f,#b40101);box-shadow:0 4px 0 #780010}
.bdw{display:flex;align-items:center;gap:8px;padding:14px 12px 8px}#bd .bdw button{height:36px;padding:0 14px;border-radius:18px;font-size:14px;background:#eef0f7}#bd .bdw button[aria-pressed=true]{color:#fff;background:#171719}.bdw span{flex:1;font-size:12.5px;text-align:end;color:#5d5f6e}
.bdl{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:0 12px 14px}
.pod{display:grid;grid-template-columns:1fr 1.12fr 1fr;align-items:end;gap:8px;padding:6px 0 12px}.pod div{min-width:0;text-align:center;animation:bdrise .5s backwards cubic-bezier(.2,1.4,.4,1)}#bd .pod canvas{display:block;width:74px;height:78px;margin:0 auto 3px}#bd .pod .p1 canvas{width:92px;height:97px}
.pod strong,.bdr strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}.pod strong{font-size:14px}.pod em{display:block;font-style:normal;font-size:13px;color:#5d5f6e}
.pod i{display:flex;align-items:center;justify-content:center;margin-top:4px;border-radius:12px 12px 4px 4px;font-style:normal;font-weight:700;font-size:24px;color:#4a3200}.p1 i{height:74px;background:linear-gradient(#ffe08a,#ffb52e)}.p2 i{height:54px;background:linear-gradient(#eef1f8,#b9c0d3)}.p3 i{height:40px;background:linear-gradient(#f5c79c,#d08a4d)}
.bdr{display:flex;align-items:center;gap:10px;min-height:48px;margin:0 0 6px;padding:5px 14px 5px 10px;border-radius:14px;background:#f4f5fa}.bdr>b{width:34px;text-align:center;font-weight:700;color:#5d5f6e}.bdr strong{flex:1;font-size:16px}.bdr em{font-style:normal;font-weight:700;font-variant-numeric:tabular-nums}
.bdr.me,.pod .me strong{background:#fff0c9}.bdr.me{box-shadow:inset 0 0 0 2px #ffb52e}.pod .me strong{border-radius:8px}.gap{text-align:center;color:#5d5f6e;line-height:1;margin:2px 0 8px}
.bdm{padding:34px 18px;text-align:center;font-size:16px;line-height:1.5}.bdm b{display:block;font-size:44px;font-weight:500;line-height:1.3}.bdm a{color:#b40101;font-weight:700}#bd .bdf{display:block;margin:12px auto 0;min-height:44px;padding:6px 12px;font-size:13px;font-weight:500;color:#5d5f6e;text-decoration:underline}
@keyframes bdfade{from{opacity:0}}@keyframes bdpop{from{transform:translateY(60px) scale(.9)}}@keyframes bdrise{from{transform:translateY(40px);opacity:0}}
@media (prefers-reduced-motion:reduce){#bd,#bd *{animation:none!important;transition:none!important}}`;

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function boardOpen(g = mode) {
  if (!BOARD.el) {
    const st = document.createElement('style'); st.textContent = BOARD_CSS; document.head.append(st);
    const el = BOARD.el = document.createElement('div'); el.id = 'bd'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el);
    el.addEventListener('click', boardClick); el.addEventListener('submit', e => { e.preventDefault(); boardSave(); });
  }
  BOARD.open = true; BOARD.g = g; BOARD.w = 'week'; BOARD.edit = false; BOARD.sure = false; BOARD.err = ''; BOARD.typed = ''; hold = null; swipe0 = null;
  FX.whoosh(); boardDraw(); boardLoad(); const f = BOARD.el.querySelector(BOARD.el.querySelector('input') && !TOUCH ? 'input' : '.bdx'); if (f) f.focus();
}
function boardClose() { BOARD.open = false; BOARD.el.hidden = true; FX.release(); if (document.activeElement) document.activeElement.blur(); }
function boardKey(e) {
  if (e.key === 'Escape') { boardClose(); return; }
  if (e.key !== 'Tab') return;
  const f = [...BOARD.el.querySelectorAll('button,input,a')].filter(x => !x.disabled), i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
}
async function boardLoad(fresh) {
  const id = ++BOARD.ask; BOARD.d = null; boardList(); const d = await boardGet(BOARD.g, BOARD.w, fresh);
  if (id !== BOARD.ask || !BOARD.open) return; BOARD.d = d; boardList();
}
function boardDraw() {
  const el = BOARD.el, me = myName(), form = CREW.net && (!me || BOARD.edit); el.hidden = false; el.dir = lang === 'ar' ? 'rtl' : 'ltr'; el.lang = lang; el.dataset.look = STYLE; el.setAttribute('aria-label', L('Leaderboard', 'لوحة الأبطال'));
  el.innerHTML = `<div class="bdc"><div class="bdh"><h2>🏆 ${L('Leaderboard', 'لوحة الأبطال')}</h2><button class="bdx" data-do="close" aria-label="${L('Close', 'إغلاق')}">✕</button></div>
  ${!CREW.net ? '' : form ? `<div class="bdn"><form autocomplete="off"><label for="bdname">${BOARD.edit ? L('Change your name', 'غيّر اسمك') : L('Add your name to play for first place', 'اكتب اسمك ونافس على المركز الأول')}</label><input id="bdname" name="nickname" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" placeholder="${L('Your nickname', 'اسم الشهرة')}" value="${esc(BOARD.typed || me)}" aria-describedby="bdhint"><button class="bds">${L('Save', 'احفظ')}</button><p role="alert">${esc(BOARD.err)}</p><p id="bdhint">${L('Everyone can see it, so use a nickname.', 'الكل هيشوفه، فاستخدم اسم شهرة.')}</p></form></div>`
    : `<div class="bdn"><canvas width="96" height="101" data-skin="${esc(SKINS[skinIdx].k)}"></canvas><span class="who"><bdi>${esc(me)}</bdi></span><button class="bde" data-do="edit">${L('Change name', 'غيّر الاسم')}</button></div>`}
  <div class="bdt" role="tablist">${GAMES.map(G => `<button role="tab" data-g="${G.k}" aria-selected="${G.k === BOARD.g}"><b>${G.icon}</b>${esc(L(G.en, G.ar))}</button>`).join('')}</div>
  <div class="bdw"><button data-w="week" aria-pressed="${BOARD.w === 'week'}">${L('This week', 'الأسبوع ده')}</button><button data-w="all" aria-pressed="${BOARD.w === 'all'}">${L('All time', 'كل الوقت')}</button><span></span></div><div class="bdl" tabindex="-1"></div></div>`;
  boardFaces(); boardList();
}
function boardList() {
  const box = BOARD.el && BOARD.el.querySelector('.bdl'); if (!box) return;
  const d = BOARD.d, left = BOARD.el.querySelector('.bdw span'), msg = (i, t) => { box.innerHTML = `<div class="bdm"><b>${i}</b>${t}</div>`; }; left.textContent = '';
  if (!CREW.net) return msg('🌍', `${L('The leaderboard is on the web version of the game.', 'لوحة الأبطال موجودة في نسخة الويب من اللعبة.')}<br><a href="https://melsayed871.github.io/kwredi-games/" target="_blank" rel="noopener">${L('Play on the web', 'العب على الويب')}</a>`);
  if (!d) return msg('⏳', L('Loading...', 'ثواني...'));
  if (!d.ok) return msg('📡', `${esc(L(...(BOARD_WHY[d.why] || BOARD_WHY.net)))}<br><button class="bde" data-do="retry">${L('Try again', 'جرّب تاني')}</button>`);
  if (d.w === 'week') { const h = Math.floor(d.ends / 3600), dd = Math.floor(h / 24); left.textContent = dd ? L(`New week in ${dd}d ${h % 24}h`, `بتتجدد بعد ${dd + (h % 24 ? 1 : 0)} ${dd + (h % 24 ? 1 : 0) > 10 ? 'يوم' : 'أيام'}`) : L(`New week in ${h}h ${Math.floor(d.ends / 60) % 60}m`, `بتتجدد بعد ${h} ساعة`); }
  if (!d.top.length) { msg('🥇', L('Nobody is on this board yet. Be the first!', 'مفيش حد على اللوحة لسه. كن أول واحد!')); return; }
  const unit = boardUnit(d.g), face = (x, w, h) => `<canvas width="${w}" height="${h}" data-skin="${esc(x.k || 'classic')}"></canvas>`, row = (x, p) => `<div class="bdr${x.me ? ' me' : ''}"><b>${p}</b>${face(x, 90, 95)}<strong><bdi>${esc(x.n)}</bdi></strong><em>${fmtN(x.s)}</em></div>`;
  const pod = [[d.top[1], 2], [d.top[0], 1], [d.top[2], 3]].map(([x, p]) => x ? `<div class="p${p}${x.me ? ' me' : ''}" style="animation-delay:${(3 - p) * 0.12}s">${face(x, 200, 211)}<strong><bdi>${esc(x.n)}</bdi></strong><em>${fmtN(x.s)} ${unit}</em><i>${p}</i></div>` : '<div></div>').join('');
  let html = `<div class="pod">${pod}</div>` + d.top.slice(3).map((x, i) => row(x, i + 4)).join('');
  if (d.me && d.me.pos > d.top.length) { const up = d.up.slice(0, 2).reverse(); html += '<p class="gap">···</p>' + up.map(x => row(x, x.pos)).join('') + row({ n: myName(), s: d.me.s, k: SKINS[skinIdx].k, me: 1 }, d.me.pos); }
  if (myName()) html += `<button class="bdf" data-do="forget">${BOARD.sure ? L('Tap again to remove your name and scores from the board', 'دوس تاني عشان نشيل اسمك ونقطك من اللوحة') : L('Remove my name', 'شيل اسمي')}</button>`;
  box.innerHTML = html; boardFaces(); const mine = box.querySelector('.me.bdr'); if (mine && !BOARD.sure) box.scrollTop = Math.max(0, mine.offsetTop - box.offsetTop - box.clientHeight / 2); else if (BOARD.sure) box.scrollTop = box.scrollHeight;
}
/** KWREDi in each player's own outfit. */
function boardFaces() {
  const main = ctx;
  for (const c of BOARD.el.querySelectorAll('canvas[data-skin]')) {
    if (c.done) continue; c.done = true; ctx = c.getContext('2d'); const s = c.width / 200, k = SKINS.some(x => x.k === c.dataset.skin) ? c.dataset.skin : 'classic';
    try { ctx.setTransform(s, 0, 0, s, 0, 0); drawRedi(100, 200, 0.94, { mood: 'happy', skin: k }); } catch (e) {} finally { ctx = main; }
  }
}
function boardClick(e) {
  const b = e.target.closest('button'); if (!b) { if (e.target === BOARD.el) boardClose(); return; }
  const inp = BOARD.el.querySelector('input'); if (inp) BOARD.typed = inp.value;
  if (b.dataset.g) { BOARD.g = b.dataset.g; FX.swish(1); boardDraw(); boardLoad(); BOARD.el.querySelector(`[data-g=${BOARD.g}]`).focus(); }
  else if (b.dataset.w) { BOARD.w = b.dataset.w; FX.swish(1); boardDraw(); boardLoad(); BOARD.el.querySelector(`[data-w=${BOARD.w}]`).focus(); }
  else if (b.dataset.do === 'close') boardClose();
  else if (b.dataset.do === 'retry') boardLoad(true);
  else if (b.dataset.do === 'edit') { BOARD.edit = true; BOARD.typed = myName(); FX.release(); boardDraw(); const i = BOARD.el.querySelector('input'); i.focus(); i.select(); }
  else if (b.dataset.do === 'forget') { if (!BOARD.sure) { BOARD.sure = true; FX.release(); boardList(); } else boardForget(); }
}
async function boardSave() {
  const inp = BOARD.el.querySelector('input'), btn = BOARD.el.querySelector('.bds'), name = inp.value.replace(/\s+/g, ' ').trim(), first = !myName(); if (btn.disabled) return;
  const fail = why => { BOARD.err = L(...(BOARD_WHY[why] || BOARD_WHY.server)); BOARD.typed = inp.value; BOARD.el.querySelector('[role=alert]').textContent = BOARD.err; btn.disabled = false; FX.no(); inp.focus(); };
  if ([...name].length < 2) return fail('short'); if (name === myName()) { BOARD.edit = false; boardDraw(); return; }
  btn.disabled = true; const d = await boardAsk({ a: 'name', v: crewMe(), name, k: SKINS[skinIdx].k, x: String(player().lv) });
  if (!d.ok) return fail(d.why);
  store.set('kst-name', d.name || name); store.set('kst-name-wait', ''); store.set('kst-welcomed', '1'); const gift = first && nameGift(); BOARD.edit = false; BOARD.err = ''; BOARD.typed = ''; BOARD.cache = {}; FX.fanfare(); setMood('party', 120); if (first) toast(L('Welcome to the leaderboard!', 'أهلًا بيك في لوحة الأبطال!'), '🏆', gift ? L('+25 keys for joining', '+٢٥ مفتاح هدية') : L('Your name is saved', 'اسمك اتحفظ'));
  if (BOARD.over && BOARD.over.state !== 'web') { const O = BOARD.over; boardGet(O.g, 'week', true).then(q => { if (q.ok && BOARD.over === O) { O.d = q; O.state = 'ok'; O.t = 0; } }); }
  if (BOARD.open) { boardDraw(); boardLoad(true); }
}
async function boardForget() {
  const d = await boardAsk({ a: 'forget', v: crewMe() }); if (!d.ok) { BOARD.sure = false; BOARD.d = d; boardList(); FX.no(); return; }
  store.set('kst-name', ''); store.set('kst-name-wait', ''); store.set('kst-welcomed', '1'); BOARD.cache = {}; BOARD.sure = false; BOARD.over = null; FX.release(); if (BOARD.open) { boardDraw(); boardLoad(true); }
}
