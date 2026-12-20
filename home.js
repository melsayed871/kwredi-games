// KWREDi Games: Home Setup. KWREDi hands you furniture; send each piece to its room before the ring runs out.
// Every home has its own style and, from the third one, a twist: rooms that swap places, a power cut, or a moving-truck rush.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

const ARROW = { up: '▲', down: '▼', left: '◀', right: '▶' };
const ROOM_KEYS = ['bed', 'kitchen', 'living', 'bath'];
// Wall colours for bedroom, kitchen, living room, bathroom, and the view from the windows.
const FLATS = [
  { en: 'Family Flat',     ar: 'شقة العيلة',    e: '👨👩👧',   wall: ['#f7b8c4', '#ffd98a', '#a9d5a0', '#9fd3ee'], view: 'city' },
  { en: 'Student Loft',    ar: 'شقة الطلبة',    e: '👫',     wall: ['#b9b0f2', '#ffb98a', '#8fd0c8', '#f5a9cf'], view: 'city' },
  { en: 'Beach Chalet',    ar: 'شاليه الساحل',  e: '👩👦',   wall: ['#8fd8f0', '#ffe29a', '#ffc2a1', '#9be3cf'], view: 'sea' },
  { en: 'Garden Villa',    ar: 'فيلا بجنينة',   e: '👴👵',   wall: ['#c6dd9b', '#f9c99b', '#f2e0a8', '#a6d8d0'], view: 'garden' },
  { en: 'Night Penthouse', ar: 'بنتهاوس الليل', e: '👨👩👦👦', wall: ['#7d7fd6', '#e58aa6', '#5fa6c9', '#8d9be0'], view: 'night' },
  { en: 'Royal Palace',    ar: 'القصر الملكي',  e: '🤴👸',   wall: ['#e9a0b4', '#f3cf74', '#d99a7c', '#a8c5f0'], view: 'garden' },
];
const homeOf = n => FLATS[(n - 1) % FLATS.length];
const JUNK = ['🕷️', '🦴', '💣', '🥾', '🗑️'];
const TWIST = {
  swap: { e: '🔄', en: 'ROOM SHUFFLE', ar: 'الأوض بتتبدل', tip: ['Two rooms will swap places!', 'أوضتين هيبدلوا مكانهم!'] },
  dark: { e: '⚡', en: 'POWER CUT',    ar: 'النور قاطع',   tip: ['Remember the rooms!', 'افتكر مكان الأوض!'] },
  rush: { e: '🚚', en: 'MOVING TRUCK', ar: 'عربية العفش',  tip: ['15 seconds · no hearts lost · points ×2', '١٥ ثانية · من غير خسارة قلوب · النقط ×٢'] },
  junk: { e: '💣', en: 'JUNK ALERT',   ar: 'خلي بالك من الكراكيب', tip: ['Tap junk to smash it', 'دوس على الكراكيب عشان تكسّرها'], keys: ['Press Space to smash junk', 'دوس Space عشان تكسّر الكراكيب'] },
};
const RUSH_TIME = 900;

const twistOf = n => n === 2 ? 'junk' : n < 3 ? null : n === 3 ? 'swap' : n === 4 ? 'dark' : ['swap', 'dark', null][n % 3];
const emptyRooms = () => ({ bed: [], kitchen: [], living: [], bath: [] });
const roomCounts = v => ({ bed: v, kitchen: v, living: v, bath: v });

function shuffleRooms(old) {
  let map;
  do { const k = [...ROOM_KEYS].sort(() => Math.random() - 0.5); map = { up: k[0], left: k[1], right: k[2], down: k[3] }; } while (old && DIRS.every(d => old[d] === map[d]));
  return map;
}
function furnishStart() {
  fz = { apt: 1, score: 0, total: 0, golds: 0, junked: 0, pin: null, pinAt: 8, extra: 0, flies: [], item: null, rush: null, wait: 40, newApt: 0, family: null, lastE: '', truckT: 0 };
  furnishHome();
  Object.assign(redi, { mode: 'hub', x: W / 2, y: 0 });
  say('f_start', true);
}
/** Get the next home ready: rooms, how many pieces each one needs, and the order they arrive in. */
function furnishHome() {
  Object.assign(fz, { map: shuffleRooms(fz.map), placed: emptyRooms(), done: 0, need: Math.min(12, 5 + fz.apt), item: null, glow: null, swap: null, swapped: false, full: {}, lit: roomCounts(0), miss: 0, fast: 0, speed: 0, age: 0, twist: twistOf(fz.apt) });
  const quota = roomCounts(1), order = [...ROOM_KEYS].sort(() => Math.random() - 0.5);
  for (let i = 0; i < fz.need - 4; i++) quota[order[i % 4]]++;
  fz.quota = quota; fz.queue = [];
  for (const k of ROOM_KEYS) { const bag = furnishBag(k); for (let i = 0; i < quota[k]; i++) fz.queue.push({ room: k, e: bag[i % bag.length] }); }
  fz.queue.sort(() => Math.random() - 0.5);
  if (fz.apt > 1) for (let i = 2; i < fz.queue.length; i += 3 + Math.floor(Math.random() * 3)) if (fz.apt === 2 && i === 2 || Math.random() < 0.6) fz.queue.splice(i, 0, { junk: true, e: JUNK[Math.floor(Math.random() * JUNK.length)] });
}
const furnishBag = k => (xmas ? ROOMS[k].xitems.concat(ROOMS[k].items) : [...ROOMS[k].items]).map((e, i) => [xmas && i < ROOMS[k].xitems.length ? Math.random() * 0.6 : Math.random(), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
function furnishRushItem() {
  const k = ROOM_KEYS[Math.floor(Math.random() * 4)], pool = ROOMS[k].items; let e; do { e = pool[Math.floor(Math.random() * pool.length)]; } while (e === fz.lastE);
  fz.lastE = e; return { room: k, e, rush: true };
}
function furnishItem() {
  if (fz.rush) { while (fz.rush.q.length < 3) fz.rush.q.push(furnishRushItem()); fz.item = Object.assign(fz.rush.q.shift(), { t: 1, max: 1, pop: 0.4 }); return; }
  if (fz.total >= fz.pinAt) {   // a piñata drops in: swipe like crazy
    fz.pinAt = fz.total + 15 + Math.floor(Math.random() * 8); const hp = 8 + Math.min(6, fz.apt); fz.pin = { hp, max: hp, hit: 0, t: 0 }; FX.gold(); say('r_pinata', true);
    callout(L('PIÑATA!', 'بينياتا!'), '#ff3d7f', 48, T(L('Hit the arrows like crazy!', 'اضرب الأسهم بسرعة!'), L('Swipe like crazy!', 'اسحب بسرعة جنونية!'))); return;
  }
  const it = fz.queue.shift(); if (!it) return;
  // Lots of time at first (8 s), a little less with every home: under 3 s by the sixth, then it keeps shrinking until nobody can keep up.
  const least = fz.apt > 5 ? Math.max(34, 160 - (fz.apt - 6) * 13) : 200, max = Math.round(Math.max(least, 480 - (fz.apt - 1) * 46 - fz.done * 8) * (fz.extra ? 1.5 : 1));
  fz.item = Object.assign(it, { t: max, max, pop: 0 });
  if (it.junk) { it.t = it.max = Math.min(max, 170); FX.no(); if (fz.junked < 2) addPop(W / 2, B.hub.y - 6, T(L('Junk! Press Space', 'كراكيب! دوس Space'), L('Junk! Tap it!', 'كراكيب! دوس عليها!')), '#ff8a3d', 20, true); return; }
  it.gold = it.gold || fz.total > 2 && Math.random() < 0.13; it.pw = it.pw || (fz.total > 3 && Math.random() < 0.05 && pwRoom() ? randPower() : null);
  if (it.gold) FX.gold();
}
function furnishInput(dir, pt) {
  if (fz.pin) { if (dir !== 'pick') furnishPinBop(); return; }
  if (fz.newApt) { if (fz.newApt < 95) fz.newApt = 1; return; }
  const it = fz.item; if (!it || fz.swap || hearts <= 0) return;
  let smash = dir === 'pick';
  if (dir === 'tap') { dir = null; for (const d of DIRS) if (inRect(pt, B.room[d])) dir = d; if (!dir) { if (!inRect(pt, B.hub)) return; smash = true; } }
  if (smash) { if (it.junk) furnishSmash(); else { redi.squash = 0.2; FX.no(); } return; }
  const room = fz.map[dir], r = B.room[dir];
  redi.squash = 0.25; redi.lookX = dir === 'left' ? -1 : dir === 'right' ? 1 : 0; redi.lookY = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  fz.item = null; fz.wait = it.rush || isOn('turbo') ? 1 : 4;
  if (room === it.room) {
    combo++; perfects++; fz.glow = { dir, ok: true, t: 24 }; fz.total++;
    fz.flies.push({ e: it.e, room, dir, t: 0, ok: true, gold: it.gold, rush: it.rush });
    const fast = !it.rush && it.max - it.t < 75;
    let pts = it.rush ? 24 : 10 + Math.round(10 * it.t / it.max) + Math.min(combo, 10) * 2 + (fast ? 10 : 0); pts *= (it.gold ? 2 : 1) * ptsX();
    fz.score += pts; addPop(r.x + r.w / 2, r.y + r.h * 0.4, `+${pts}`, '#ffd166', 22, true); comboHit(true);
    mEvent('f_item'); mEvent('f_combo', combo); setMood(combo >= 4 ? 'party' : 'happy', 40);
    if (it.rush) { fz.rush.n++; fz.rush.pop = 1; return; }
    const k = (it.gold ? 3 : 1) * keysX(); addKeys(k); keysRun += k; fz.speed += it.t / it.max;
    if (fast) { fz.fast++; gEvent('f_fast'); FX.swish(1); addPop(W / 2, B.hub.y - 6, L('⚡ FAST! +10', '⚡ سريع! +١٠'), '#7fd3ff', 18, true); }
    if (it.gold) { mEvent('f_gold'); fz.golds++; addPop(W / 2, B.hub.y + 30, L('⭐ GOLDEN ×2', '⭐ ذهبي ×٢'), '#ffd166', 22, true); sfx.power(); }
    if (it.pw) powerUp(it.pw);
    if (combo > 10 && combo % 10 === 0) gainHeart(1);
    if (combo === 10) say('always'); else if (combo > 1 && Math.random() < 0.15) say('yes' + (combo % 4));
    return;
  }
  fz.flies.push({ e: it.e, room, dir, t: 0, ok: false }); fz.glow = { dir, ok: false, t: 24 }; shake = it.rush ? 5 : 10; setMood('scared', 60);
  if (it.rush) { combo = 0; sfx.miss(); return; }
  fz.miss++; if (!it.junk) furnishBack(it);
  if (isOn('shield')) { FX.shieldHit(); addPop(W / 2, B.hub.y - 6, L('SHIELD!', 'الدرع!'), PWR.shield.c, 22, true); return; }
  combo = 0; if (!loseHeart('splat', it.junk ? '' : L('WRONG ROOM!', 'أوضة غلط!'), true)) sfx.miss();
  if (it.junk) addPop(r.x + r.w / 2, r.y + r.h * 0.4, L('EWW! Junk!', 'إيه القرف ده!'), '#ff8a3d', 24, true); else say('f_wrong' + (hearts % 2 + 2) % 2, true);
}
/** A piece that missed its room comes round again a little later. */
function furnishBack(it) { fz.queue.splice(Math.min(fz.queue.length, 2), 0, { room: it.room, e: it.e, gold: it.gold, pw: it.pw }); }
function furnishSmash() {
  const it = fz.item, hx = B.hub.x + B.hub.w / 2, hy = B.hub.y + 58, pts = 20 * ptsX();
  fz.item = null; fz.wait = 4; fz.junked++; combo++; fz.score += pts; FX.smash(); shake = 7; punch = 0.04; setMood('party', 40); redi.squash = 0.35;
  addPop(hx, hy - 20, L(`SMASH! +${pts}`, `طاخ! +${pts}`), '#ff8a3d', 26, true); comboHit(false); addKeys(1); keysRun++;
  for (let i = 0; i < 22; i++) parts.push({ x: hx, y: hy, vx: (Math.random() - .5) * 13, vy: (Math.random() - .7) * 11, life: 0, max: 40, color: ['#ff8a3d', '#5b5b66', '#fff', '#ffd166'][i % 4], type: i % 3 ? 'confetti' : 'star', size: 5, rot: Math.random() * 6, scr: true });
}
function furnishLand(f) {
  const r = B.room[f.dir]; FX.place();
  for (let i = 0; i < (f.rush ? 5 : 10); i++) parts.push({ x: r.x + r.w / 2, y: r.y + r.h * 0.6, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 6, life: 0, max: 30, color: ['#ffd166', '#fff', RED_A][i % 3], type: 'star', size: 3, rot: 0, scr: true });
  if (f.rush) return;
  const list = fz.placed[f.room]; list.push({ e: f.e, t: 0, gold: f.gold }); fz.done++;
  if (list.length >= fz.quota[f.room] && !fz.full[f.room]) {
    fz.full[f.room] = frames; const d = DIRS.find(q => fz.map[q] === f.room), q = B.room[d], pts = 40 * ptsX(); fz.score += pts; addKeys(2); keysRun += 2; FX.roomDone(Object.keys(fz.full).length);
    addPop(q.x + q.w / 2, q.y + q.h * 0.62, q.w < 200 ? L(`READY! +${pts}`, `جاهزة! +${pts}`) : L(`ROOM READY! +${pts}`, `الأوضة جاهزة! +${pts}`), '#7dffb0', q.w < 200 ? 17 : 22, true);
    for (let i = 0; i < 20; i++) parts.push({ x: q.x + Math.random() * q.w, y: q.y + q.h, vx: (Math.random() - .5) * 3, vy: -3 - Math.random() * 5, life: 0, max: 45, color: ['#7dffb0', '#ffd166', '#fff'][i % 3], type: 'star', size: 4, rot: 0, scr: true });
  }
  if (fz.done >= fz.need) furnishDone();
  else if (fz.twist === 'swap' && !fz.swapped && fz.done >= Math.floor(fz.need / 2)) {
    const open = DIRS.filter(d => !fz.full[fz.map[d]]), from = open.length > 1 ? open : DIRS, a = from[Math.floor(Math.random() * from.length)]; let b; do { b = from[Math.floor(Math.random() * from.length)]; } while (b === a);
    fz.swapped = true; fz.swap = { t: 0, a, b }; [fz.map[a], fz.map[b]] = [fz.map[b], fz.map[a]]; FX.whoosh(); shake = 6; callout(L('SHUFFLE!', 'الأوض اتبدلت!'), '#7fd3ff', 46, L('Two rooms swapped places', 'أوضتين بدلوا مكانهم'));
  }
}
/** The home is finished: stars, keys, and a family moves in. */
function furnishDone() {
  const av = fz.speed / fz.need, stars = fz.miss === 0 && av > 0.5 ? 3 : fz.miss <= 1 ? 2 : 1, keys = 3 + fz.apt + stars * 2, homes = +(store.get('kst-homes') || 0) + 1, pts = 50 * Math.min(fz.apt, 8) * stars, heal = homeHeart(stars === 3);
  store.set('kst-homes', homes); addKeys(keys); keysRun += keys; fz.score += pts; mEvent('f_aptsRun', fz.apt);
  sfx.record(); setMood('party', 120); say('f_done', true); fz.item = null; fz.newApt = 190;
  const gift = homes % 10 === 0; if (gift) { player().boxes++; savePlayer(); }
  fz.family = { t: 0, who: homeOf(fz.apt).e, stars, keys, pts, heal, homes, gift, rush: fz.apt % 3 === 0, next: fz.apt % 3 === 0 ? 'rush' : twistOf(fz.apt + 1) };
  for (let i = 0; i < 60; i++) scrSpark(W / 2 + (Math.random() - .5) * 300, H / 2, ['#ffd166', RED_A, '#fff', '#6cf08a'][i % 4], 'confetti', 12);
}
function furnishNext() {
  const rush = fz.family && fz.family.rush; fz.family = null; fz.apt++; fz.extra = 0; furnishHome(); FX.whoosh(); fz.wait = 50;
  if (rush) { fz.rush = { t: RUSH_TIME, n: 0, pop: 0, q: [], ready: 70 }; callout(L('MOVING TRUCK!', 'عربية العفش!'), '#ffb020', 46, L(...TWIST.rush.tip)); FX.turbo(); return; }
  furnishBanner(); if (fz.apt % 2 === 1) openDrawer('bonus');
}
function furnishBanner() {
  const h = homeOf(fz.apt), tw = TWIST[fz.twist]; say('f_new', true); banner = { text: `${L(`Home ${fz.apt}`, `بيت ${fz.apt}`)} · ${L(h.en, h.ar)}`, icon: '🏢', t: 100 };
  if (tw) callout(`${tw.e} ${L(tw.en, tw.ar)}`, '#7fd3ff', 38, L(...(T(tw.keys, 0) || tw.tip)));
}
function updateFurnish() {
  fz.age++; if (fz.glow && --fz.glow.t <= 0) fz.glow = null;
  for (const k of ROOM_KEYS) { for (const it of fz.placed[k]) if (it.t < 1) it.t = Math.min(1, it.t + 0.045); fz.lit[k] += ((fz.rush ? 1 : fz.placed[k].length / fz.quota[k]) - fz.lit[k]) * 0.08; }
  if (fz.swap && ++fz.swap.t > 44) fz.swap = null;
  for (const f of fz.flies) { f.t += f.rush ? 1 / 9 : 1 / 13; if (f.t >= 1 && f.ok) furnishLand(f); }
  fz.flies = fz.flies.filter(f => f.t < 1);
  if (fz.family) { const f = fz.family; f.t++; for (let i = 0; i < f.stars; i++) if (f.t === 34 + i * 16) FX.star(i); }
  if (fz.newApt > 0) { if (--fz.newApt === 0) furnishNext(); return; }
  if (hearts <= 0) { if (!fz.flies.length) killRedi(fz.lateKill ? 'time' : 'splat', B.hub.x + B.hub.w / 2, B.hub.y + B.hub.h - 22); return; }
  if (overDelay > 0 || fz.swap) return;
  if (fz.rush) {
    const R = fz.rush; R.pop *= 0.88; if (R.ready > 0) { R.ready--; return; }
    if (--R.t <= 0) {
      const k = R.n + (R.n >= 20 ? 15 : R.n >= 12 ? 5 : 0); addKeys(k); keysRun += k; fz.rush = null; fz.item = null; fz.wait = 70; fz.age = 0; sfx.record(); setMood('party', 90);
      callout(L(`${R.n} PIECES!`, `${R.n} قطعة!`), '#ffd166', 46, R.n >= 20 ? L(`Amazing! +${k} 🔑`, `خرافي! +${k} 🔑`) : `+${k} 🔑`); furnishBanner(); return;
    }
    if (R.t < 180 && R.t % 60 === 0) FX.tick(10);
  }
  if (fz.pin) { const p = fz.pin; p.t++; if (p.hit > 0) p.hit--; if (p.t > 420) { fz.pin = null; fz.wait = 40; FX.comboLost(); } return; }
  if (!fz.item) { if (--fz.wait <= 0) furnishItem(); return; }
  const it = fz.item; if (it.pop < 1) it.pop = Math.min(1, it.pop + 0.2);
  if (isOn('turbo') && it.pop >= 0.95) { if (it.junk) furnishSmash(); else furnishInput(DIRS.find(d => fz.map[d] === it.room)); return; }
  if (isOn('freeze') || it.rush) return;
  if (!it.junk && it.t < it.max * 0.3 && it.t % 20 === 0) beep(900, 900, 0.03, 'square', 0.02);
  if (--it.t > 0) return;
  fz.item = null; fz.wait = 24; shake = 8;
  if (it.junk) { combo = 0; FX.oops(); addPop(W / 2, B.hub.y - 6, L('Too slow! Combo lost', 'اتأخرت! الكومبو راح'), '#ff8a3d', 20, true); return; }
  fz.miss++; furnishBack(it);
  if (isOn('shield')) { FX.shieldHit(); return; }
  combo = 0; if (!loseHeart('time', L('TOO SLOW!', 'اتأخرت!'), true)) sfx.miss(); say('f_slow', true); fz.lateKill = hearts <= 0;
}

// ================= Drawing =================
const roomArt = {};
const wallH = r => Math.round(r.h * (r.w > r.h ? 0.4 : 0.27));
/** The empty room, seen like a doll's house: back wall with a window, floor running away from you. Drawn once, then reused. */
function roomBmp(key, r, theme) {
  const id = [key, FLATS.indexOf(theme), Math.round(r.w), Math.round(r.h), STYLE, xmas].join('|'); if (roomArt[id]) return roomArt[id];
  const names = Object.keys(roomArt); if (names.length > 40) delete roomArt[names[0]];
  const c = document.createElement('canvas'), q = Math.min(2, DPR || 1); c.width = r.w * q; c.height = r.h * q;
  const main = ctx; ctx = c.getContext('2d'); ctx.setTransform(q, 0, 0, q, 0, 0);
  try {
    const w = r.w, h = r.h, wh = wallH(r), RM = ROOMS[key], wall = theme.wall[ROOM_KEYS.indexOf(key)], cx = w / 2, wide = w > h;
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, wh);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    if (key === 'bed') for (let x = 6; x < w; x += 22) ctx.fillRect(x, 0, 9, wh);
    else if (key === 'living') for (let y = 12, i = 0; y < wh; y += 18, i++) for (let x = i % 2 ? 12 : 24; x < w; x += 24) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let y = wh; y > 0; y -= 13) { ctx.moveTo(0, y); ctx.lineTo(w, y); } for (let x = 10; x < w; x += 20) { ctx.moveTo(x, 0); ctx.lineTo(x, wh); } ctx.stroke(); }
    const sg = ctx.createLinearGradient(0, 0, 0, wh); sg.addColorStop(0, 'rgba(0,0,0,.2)'); sg.addColorStop(0.5, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, w, wh);
    // windows
    const ww = wide ? 62 : 44, hh = Math.min(wh - 22, 44); for (const x of wide ? [w * 0.14, w * 0.86] : [w * 0.5]) if (hh > 14) paintWindow(x - ww / 2, wh - hh - 8 + (wide ? -6 : 2), ww, hh, theme.view);
    // floor, with boards or tiles running to a point far behind the wall
    const fg = ctx.createLinearGradient(0, wh, 0, h); fg.addColorStop(0, RM.tile); fg.addColorStop(1, RM.floor); ctx.fillStyle = fg; ctx.fillRect(0, wh, w, h - wh);
    ctx.save(); ctx.beginPath(); ctx.rect(0, wh, w, h - wh); ctx.clip(); ctx.strokeStyle = 'rgba(90,60,30,.2)'; ctx.lineWidth = 1.5; const vy = wh - h * 0.75; ctx.beginPath();
    for (let x = -w; x < w * 2; x += key === 'kitchen' || key === 'bath' ? 34 : 24) { ctx.moveTo(cx + (x - cx) * 0.5, wh + (wh - vy) * 0 + 0); ctx.lineTo(cx + (x - cx) * 1.4, h); }
    if (key === 'kitchen' || key === 'bath') for (let y = wh, s = 8; y < h; y += s, s *= 1.22) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    if (key === 'bed' || key === 'living') { ctx.fillStyle = key === 'bed' ? 'rgba(160,90,200,.22)' : 'rgba(190,20,30,.2)'; ctx.beginPath(); ctx.ellipse(cx, wh + (h - wh) * 0.55, w * 0.36, (h - wh) * 0.3, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, wh + (h - wh) * 0.55, w * 0.31, (h - wh) * 0.25, 0, 0, 7); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, wh - 5, w, 6); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, wh + 1, w, 5);
    for (const [x0, x1] of [[0, w * 0.1], [w, w * 0.9]]) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(0,0,0,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  } finally { ctx = main; }
  return roomArt[id] = c;
}
function paintWindow(x, y, w, h, view) {
  ctx.fillStyle = 'rgba(0,0,0,.2)'; roundRect(x - 3, y - 1, w + 8, h + 8, 5); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(x - 4, y - 4, w + 8, h + 8, 5); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const g = ctx.createLinearGradient(0, y, 0, y + h), n = view === 'night' || xmas; g.addColorStop(0, n ? '#1b2559' : '#6ec3ff'); g.addColorStop(1, n ? '#4a55a5' : '#d6f0ff'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = n ? '#fff3c4' : '#ffe066'; ctx.beginPath(); ctx.arc(x + w * 0.76, y + h * 0.28, 5, 0, 7); ctx.fill();
  if (view === 'sea') { ctx.fillStyle = n ? '#22408c' : '#2f9fe0'; ctx.fillRect(x, y + h * 0.58, w, h); ctx.fillStyle = '#f4dca0'; ctx.fillRect(x, y + h * 0.84, w, h); }
  else if (view === 'garden') { ctx.fillStyle = n ? '#1f5a3c' : '#57b96a'; for (const k of [0.1, 0.5, 0.95]) { ctx.beginPath(); ctx.arc(x + w * k, y + h * 1.02, h * 0.42, 0, 7); ctx.fill(); } }
  else for (let i = 0; i < 5; i++) { const bh = h * [0.4, 0.62, 0.34, 0.55, 0.44][i]; ctx.fillStyle = n ? '#141a3d' : '#8fb0d0'; ctx.fillRect(x + w * i / 5, y + h - bh, w / 5 - 1.5, bh); if (n) { ctx.fillStyle = '#ffd166'; ctx.fillRect(x + w * i / 5 + 3, y + h - bh + 4, 2, 2); ctx.fillRect(x + w * i / 5 + 6, y + h - bh + 10, 2, 2); } }
  ctx.restore(); ctx.fillStyle = '#fff'; ctx.fillRect(x + w / 2 - 1.5, y, 3, h); ctx.fillRect(x, y + h / 2 - 1.5, w, 3); ctx.fillRect(x - 7, y + h + 2, w + 14, 5);
}
/** Where piece number i stands when the room holds n of them. */
function slotPos(r, i, n) {
  const wh = wallH(r), fh = r.h - wh;
  if (r.w > r.h) return { x: r.x + r.w * (0.09 + 0.82 * (i + 0.5) / n), y: r.y + wh + fh * (i % 2 ? 0.72 : 0.42), s: i % 2 ? 1.12 : 0.98 };
  const rows = Math.ceil(n / 2), row = Math.floor(i / 2), last = n % 2 && i === n - 1; return { x: r.x + r.w * (last ? 0.5 : i % 2 ? 0.73 : 0.27), y: r.y + wh + fh * (0.2 + 0.68 * (row + 0.5) / rows), s: 0.92 + 0.1 * row };
}
const bounceIn = t => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375; };
function drawEmoji(e, x, y, size) { ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.direction = 'ltr'; ctx.fillText(e, x, y); ctx.textBaseline = 'alphabetic'; }

function drawRoom(d, theme, hideNames) {
  const key = fz.map[d], RM = ROOMS[key], to = B.room[d]; let r = to, art = to;
  if (fz.swap && (d === fz.swap.a || d === fz.swap.b)) {   // sliding to its new place
    const o = B.room[d === fz.swap.a ? fz.swap.b : fz.swap.a], q = Math.min(1, fz.swap.t / 34), e = q * q * (3 - 2 * q), up = Math.sin(q * Math.PI) * 14; r = { x: o.x + (to.x - o.x) * e, y: o.y + (to.y - o.y) * e - up, w: o.w + (to.w - o.w) * e, h: o.h + (to.h - o.h) * e }; art = q < 0.5 ? o : to;
  }
  const lit = fz.lit[key], full = fz.full[key] !== undefined, since = full ? frames - fz.full[key] : 0, n = fz.quota[key], list = fz.placed[key];
  ctx.save(); roundRect(r.x, r.y, r.w, r.h, 10); ctx.clip(); ctx.drawImage(roomBmp(key, art, theme), r.x, r.y, r.w, r.h);
  // ceiling lamp and its light
  const lx = r.x + r.w / 2, dark = fz.twist === 'dark' && !fz.rush, flick = dark && frames % 300 < 10 ? 0.5 : 0;
  if (lit > 0.05) { const g = ctx.createRadialGradient(lx, r.y + 20, 4, lx, r.y + r.h * 0.5, Math.max(r.w, r.h) * 0.6); g.addColorStop(0, `rgba(255,236,170,${0.5 * lit})`); g.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h); }
  if (!fz.rush) for (let i = list.length; i < n; i++) { const p = slotPos(r, i, n), a = 0.5 + 0.2 * Math.sin(frames * 0.08 + i); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 20 * p.s, 8 * p.s, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  const shade = Math.max(0, (dark ? 0.74 : 0.36) * (1 - lit) - flick); if (shade > 0.01) { ctx.fillStyle = `rgba(16,18,52,${shade})`; ctx.fillRect(r.x, r.y, r.w, r.h); }
  list.map((it, i) => [it, i, slotPos(r, i, n)]).sort((a, b) => a[2].y - b[2].y).forEach(([it, i, p]) => {
    const b = bounceIn(it.t), size = (r.w > r.h ? 46 : 40) * p.s, hop = full ? Math.max(0, Math.sin(since * 0.18 - i * 0.7)) * (since < 90 ? 12 : 2.5) : 0;
    ctx.fillStyle = `rgba(0,0,0,${0.28 * b})`; ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + size * 0.42, size * 0.46, size * 0.15, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - (1 - b) * r.h * 0.6 - hop); const sq = it.t < 1 && b > 0.9 ? 1 - (1 - it.t) * 0.5 : 1; ctx.scale(2 - sq, sq); if (it.gold) { ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16; } drawEmoji(it.e, 0, 0, size); ctx.restore();
  });
  if (since && since < 26) { ctx.fillStyle = `rgba(255,250,210,${0.75 * (1 - since / 26)})`; ctx.fillRect(r.x, r.y, r.w, r.h); }
  const G = fz.glow && fz.glow.dir === d ? fz.glow : null; if (G) { ctx.globalAlpha = G.t / 24; ctx.fillStyle = G.ok ? 'rgba(47,209,118,.22)' : 'rgba(255,48,69,.35)'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.globalAlpha = 1; }
  ctx.restore();
  // edges: the room you picked, the right room with the magnet, rampage colours, or a finished room
  const edge = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; roundRect(r.x + w / 2, r.y + w / 2, r.w - w, r.h - w, 9); ctx.stroke(); };
  if (G) { ctx.save(); ctx.globalAlpha = G.t / 24; edge(G.ok ? '#2fd176' : RED_A, 7); ctx.restore(); } else if (isOn('magnet') && fz.item && key === fz.item.room) { ctx.save(); ctx.globalAlpha = 0.55 + 0.4 * Math.sin(frames * 0.25); edge(PWR.magnet.c, 8); ctx.restore(); }
  else if (combo >= 5) edge(`hsl(${(frames * 4 + DIRS.indexOf(d) * 90) % 360},90%,62%)`, 4); else if (full) edge('#7dffb0', 3);
  // name plate, with a dot for every piece the room needs
  const name = hideNames && !lit ? '? ? ?' : L(RM.en, RM.ar), label = `${ARROW[d]}  ${name}`, tw = Math.min(r.w - 10, textW(label, 16, 600) + 26), px = r.x + r.w / 2 - tw / 2, py = r.y + 8;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(px, py + 4, tw, 30, 15); ctx.fill(); ctx.fillStyle = full ? '#1d8a4f' : CHAR; roundRect(px, py, tw, 30, 15); ctx.fill(); fitTxt(full ? `${name}  ✓` : label, r.x + r.w / 2, py + 15.5, 16, tw - 16, '#fff', 'center', false, 600);
  if (!fz.rush && !full) for (let i = 0; i < n; i++) { const x = r.x + r.w / 2 + (i - (n - 1) / 2) * 13; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(x, py + 42, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = i < list.length ? '#ffd166' : 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(x, py + 42, 3.6, 0, 7); ctx.fill(); }
}
function drawHubItem(hx, h) {
  const it = fz.item, small = h.h < 250, iy = h.y + (small ? 50 : 60), R = small ? 34 : 40;
  // the next two pieces, so you can plan
  const next = fz.pin ? [] : (fz.rush ? fz.rush.q : fz.queue).slice(0, 2), ny = small ? h.y + h.h - 34 : iy + R + 38; if (next.length && !small) txt(L('NEXT', 'اللي بعده'), hx, ny - 23, 11, xmas ? 'rgba(255,255,255,.75)' : '#8a6a44', 'center', false, 700);
  next.forEach((q, i) => { const x = small ? hx + (i ? 58 : -58) : hx - 22 + i * 46, rr = i ? 16 : 20; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.arc(x, ny + 3, rr, 0, 7); ctx.fill(); ctx.fillStyle = q.junk ? '#ffd9c2' : '#fff'; ctx.beginPath(); ctx.arc(x, ny, rr, 0, 7); ctx.fill(); drawEmoji(q.e, x, ny + 1, rr * 1.15); });
  if (!it) return;
  const k = it.pop, frac = it.rush ? fz.rush.t / RUSH_TIME : it.t / it.max, bob = Math.sin(frames * 0.12) * 3;
  ctx.save(); ctx.translate(hx, iy + bob); ctx.scale(k, k);
  if (it.gold || it.junk) { ctx.save(); ctx.rotate(frames * (it.junk ? 0.06 : 0.03)); ctx.fillStyle = it.junk ? '#ff7a2e' : 'rgba(255,209,102,.45)'; for (let a = 0; a < (it.junk ? 10 : 8); a++) { ctx.rotate(Math.PI / (it.junk ? 5 : 4)); ctx.beginPath(); ctx.moveTo(-9, -R + 2); ctx.lineTo(0, -R - (it.junk ? 13 : 24)); ctx.lineTo(9, -R + 2); ctx.fill(); } ctx.restore(); }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(0, 6, R + 1, 0, 7); ctx.fill(); const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, 3, 0, 0, R * 1.15); g.addColorStop(0, '#fff'); g.addColorStop(1, it.junk ? '#ffc9a8' : it.gold ? '#ffe7a3' : '#e3e7f2'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke(); ctx.strokeStyle = frac < 0.3 ? RED_A : frac < 0.6 ? '#ffb020' : '#2fb36b'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, frac)); ctx.stroke();
  ctx.rotate(it.junk ? Math.sin(frames * 0.6) * 0.16 : frac < 0.3 ? Math.sin(frames * 0.8) * 0.12 : Math.sin(frames * 0.07) * 0.05); drawEmoji(it.e, 0, 2, R * 1.1);
  if (it.gold) txt('⭐', R - 9, -R + 9, 18, '#ffd166'); if (it.pw) drawOrb(it.pw, -R + 10, -R + 10, 14); ctx.restore();
  if (it.junk) { txt(T(L('Space!', 'Space!'), L('TAP!', 'دوس!')), hx, iy + R + 14, 17, '#ff7a2e', 'center', true, 700); return; }
  if (fz.apt === 1 && fz.total < 3 && it.t < it.max - 40) {   // first home: show where the first pieces go
    const d = DIRS.find(q => fz.map[q] === it.room), pulse = Math.sin(frames * 0.2) * 6, tx = d === 'left' ? h.x - 4 - pulse : d === 'right' ? h.x + h.w + 4 + pulse : hx, ty = d === 'up' ? h.y - 4 - pulse : d === 'down' ? h.y + h.h + 4 + pulse : h.y + h.h / 2;
    drawEmoji('👆', tx, ty, 34); txt(T(L(`Press ${ARROW[d]}`, `دوس ${ARROW[d]}`), L(`Swipe ${ARROW[d]}`, `اسحب ${ARROW[d]}`)), hx, iy + R + 14, 16, '#fff', 'center', true, 600);
  }
}
function drawFurnish() {
  const theme = homeOf(fz.apt), night = xmas || theme.view === 'night', g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, night ? '#1d2b4f' : '#8fd3ff'); g.addColorStop(1, night ? '#0f1730' : '#f8dcae'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); if (shake) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  // the house: thick walls with a lighter top edge
  const R = B.room, ox = 5, oy = R.up.y - 7, ow = W - 10, oh = R.down.y + R.down.h + 7 - oy;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; roundRect(ox + 2, oy + 8, ow, oh, 16); ctx.fill(); ctx.fillStyle = '#5b3b2c'; roundRect(ox, oy + 4, ow, oh, 16); ctx.fill(); ctx.fillStyle = '#8a5d46'; roundRect(ox, oy, ow, oh, 16); ctx.fill();
  drawGarland(decorOn('lights'), ox + 8, ox + ow - 8, oy - 1, 5, 7, 0.85);
  const h = B.hub, hx = h.x + h.w / 2, hide = fz.twist === 'dark' && !fz.rush && fz.age > 190 && frames % 300 > 10;
  const hg = ctx.createRadialGradient(hx, h.y + h.h * 0.4, 10, hx, h.y + h.h * 0.5, h.h * 0.7); hg.addColorStop(0, xmas ? '#3d5190' : '#fff6e2'); hg.addColorStop(1, xmas ? '#22305c' : '#e8c99a'); ctx.fillStyle = hg; roundRect(h.x, h.y, h.w, h.h, 10); ctx.fill();
  ctx.fillStyle = 'rgba(180,1,1,.2)'; ctx.beginPath(); ctx.ellipse(hx, h.y + h.h - 24, h.w * 0.4, 18, 0, 0, 7); ctx.fill();
  const sw = fz.swap ? [fz.swap.a, fz.swap.b] : []; for (const d of [...DIRS].sort((a, b) => sw.includes(a) - sw.includes(b))) drawRoom(d, theme, hide);
  if (!fz.swap) for (const d of DIRS) {   // arrows pointing to each room
    const p = 0.5 + 0.5 * Math.sin(frames * 0.12), ax = d === 'left' ? h.x + 12 - p * 3 : d === 'right' ? h.x + h.w - 12 + p * 3 : hx, ay = d === 'up' ? h.y + 10 - p * 3 : d === 'down' ? h.y + h.h - 9 + p * 3 : h.y + h.h / 2; ctx.globalAlpha = 0.45 + p * 0.45; txt(ARROW[d], ax, ay, 16, xmas ? '#ffd166' : RED, 'center', false, 900); ctx.globalAlpha = 1;
  }
  const rs = Math.min(0.42, h.w / 360, h.h / 620);
  drawTrail(); drawBuddy();
  if (!death) { ctx.globalAlpha = hurtBlink(); drawRedi(hx, h.y + h.h - 22, rs, { mood: redi.mood, squash: redi.squash, lookX: redi.lookX, lookY: redi.lookY, yaw: redi.lookX * 0.5, blink: redi.blink > 0, talk: redi.talk, skin: SKINS[skinIdx].k }); ctx.globalAlpha = 1; drawAura(hx, h.y + h.h - 22 - 78 * rs, 100 * rs); }
  if (fz.pin) { const p = fz.pin, e = Math.min(1, p.t / 14); drawPinata(hx, h.y + 64 - (1 - e) * 160, Math.min(1.25, h.w / 130), p.hit, p.t, p.hp / p.max); ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(hx - 48, h.y + 122, 96, 10, 5); ctx.fill(); ctx.fillStyle = '#ff3d7f'; roundRect(hx - 48, h.y + 122, Math.max(4, 96 * p.hp / p.max), 10, 5); ctx.fill(); const q = DIRS[Math.floor(frames / 9) % 4]; txt(T(ARROW[q], '👆'), hx + (q === 'left' ? -56 : q === 'right' ? 56 : 0), h.y + 150 + (q === 'up' ? -8 : 8), 26, RED, 'center', true); }
  else if (!death && !fz.newApt) drawHubItem(hx, h);
  for (const f of fz.flies) {   // pieces on their way to a room
    const n = fz.quota[f.room], r = R[f.dir], p = f.ok && !f.rush ? slotPos(r, Math.min(n - 1, fz.placed[f.room].length + fz.flies.filter(q => q.ok && q.room === f.room && q.t > f.t).length), n) : { x: r.x + r.w / 2, y: r.y + r.h * 0.55 }, e = 1 - Math.pow(1 - Math.min(1, f.t), 2), x = hx + (p.x - hx) * e, y = h.y + 60 + (p.y - r.h * (f.ok && !f.rush ? 0.3 : 0) - h.y - 60) * e - Math.sin(f.t * Math.PI) * 34;
    ctx.save(); ctx.translate(x, y); ctx.rotate(f.ok ? (1 - e) * 0.8 : f.t * 7); drawEmoji(f.e, 0, 0, 42); if (!f.ok) txt('✖', 18, -18, 24, RED_A, 'center', true); ctx.restore();
  }
  if (fz.rush) {   // moving-truck rush: how many, and how long is left
    const q = fz.rush, k = 1 + q.pop * 0.25; ctx.save(); const small = h.h < 250; ctx.translate(hx, small ? h.y + h.h * 0.56 : Math.max(h.y + h.h * 0.56, h.y + 186)); ctx.scale(k, k); drawEmoji('🚚', -24 - (q.n > 9 ? 8 : 0), 0, 30); txt3d(String(q.n), 18, 0, 40, '#fff', RED_D, 5); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(40, R.down.y - 13, W - 80, 14, 7); ctx.fill(); ctx.fillStyle = q.t < 240 ? RED_A : '#ffb020'; roundRect(40, R.down.y - 13, Math.max(10, (W - 80) * q.t / RUSH_TIME), 14, 7); ctx.fill();
  }
  if (fz.newApt) drawMoveIn();
  drawParticles(0);
  for (const p of pops) if (!p.scr) { ctx.globalAlpha = 1 - p.life / 60; txt(p.text, p.x, p.y, p.size, p.color, 'center', true); } ctx.globalAlpha = 1;
  ctx.restore();
  if (bubble && state === 'play' && !death && !fz.newApt) worldBubble(hx, h.y + h.h - 70, true);
}
/** The family gets its keys: stars, rewards, how close the next prize box is, and what comes next. */
function drawMoveIn() {
  const f = fz.family, t = f.t, k = Math.min(1, t / 16), e = 1 - Math.pow(1 - k, 3) * Math.cos(k * 5), cy = H / 2, hm = homeOf(fz.apt), w = 340, hh = 334, top = cy - hh / 2;
  ctx.fillStyle = `rgba(12,14,32,${0.62 * k})`; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(W / 2, cy + (1 - e) * 200); ctx.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e); ctx.translate(-W / 2, -cy);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(W / 2 - w / 2 + 3, top + 18, w, hh, 32); ctx.fill(); ctx.fillStyle = '#b3b7ca'; roundRect(W / 2 - w / 2, top + 10, w, hh, 32); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(W / 2 - w / 2, top, w, hh, 32); ctx.fill();
  for (let i = 0; i < 3; i++) { const q = Math.min(1, Math.max(0, (t - 34 - i * 16) / 14)), s = i < f.stars ? 1 + (1 - q) * 1.6 : 1, x = W / 2 + (i - 1) * 74, y = top + 4 - (i === 1 ? 14 : 0); starBadge(x, y, i === 1 ? 40 : 33, 0); if (i < f.stars && q > 0) { ctx.save(); ctx.globalAlpha = q; starBadge(x, y, (i === 1 ? 40 : 33) * s, 1); ctx.restore(); } }
  fitTxt(f.stars === 3 ? L('PERFECT HOME!', 'بيت مثالي!') : L('HOME SWEET HOME!', 'البيت جاهز!'), W / 2, top + 66, 25, w - 40, RED); fitTxt(L(hm.en, hm.ar), W / 2, top + 92, 15, w - 40, '#6b6b73', 'center', false, 600);
  const walk = Math.min(1, t / 46); drawEmoji('🏡', W / 2 + 40, top + 140, 60); drawEmoji(f.who, W / 2 - 170 + 116 * walk, top + 150 + Math.abs(Math.sin(t * 0.25)) * (walk < 1 ? -8 : -3), 36);
  fitTxt(`+${f.pts}   ·   +${f.keys} 🔑${f.heal ? '   ·   +1 ❤️' : ''}`, W / 2, top + 196, 17, w - 40, CHAR);
  const n = f.gift ? 10 : f.homes % 10, bx = W / 2 - 120, bw = 200; ctx.fillStyle = '#e3e5ee'; roundRect(bx, top + 220, bw, 18, 9); ctx.fill(); ctx.fillStyle = '#ffb020'; roundRect(bx, top + 220, Math.max(18, bw * (n - 1 + Math.min(1, t / 50)) / 10), 18, 9); ctx.fill(); drawEmoji('🎁', bx + bw + 24, top + 228, f.gift ? 34 + Math.sin(t * 0.3) * 4 : 26);
  fitTxt(f.gift ? L('Prize box won! Open it after the game', 'كسبت صندوق هدايا! افتحه بعد الجيم') : L(`${f.homes} homes furnished · ${10 - n} more for a prize box`, `فرشت ${f.homes} بيت · فاضل ${10 - n} وتاخد صندوق هدايا`), W / 2, top + 252, 13, w - 36, '#6b6b73', 'center', false, 600);
  const nx = TWIST[f.next], nh = homeOf(fz.apt + 1); ctx.fillStyle = nx ? '#fff0d6' : '#eef0f7'; roundRect(W / 2 - w / 2 + 18, top + 276, w - 36, 40, 20); ctx.fill(); fitTxt(`${L('Next', 'اللي جاي')}: ${nx ? `${nx.e} ${L(nx.en, nx.ar)}` : L(nh.en, nh.ar)}`, W / 2, top + 296.5, 16, w - 60, nx ? '#b85c00' : '#555');
  ctx.restore(); if (t > 95) txt(T(L('Space to go on', 'Space عشان تكمل'), L('Tap to go on', 'دوس عشان تكمل')), W / 2, cy + hh / 2 + 36, 15, `rgba(255,255,255,${0.6 + 0.4 * Math.sin(frames * 0.15)})`, 'center', true, 600);
}
