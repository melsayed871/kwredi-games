// KWREDi Games: the shop, the daily spin, boosters and the collection. What is for sale and how it looks is in wares.js.
// Everything costs keys that a player wins by playing. There is no real money anywhere, and the spin is always free.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

// ================= What is worn right now =================
let wearS = null, stockS = null;
/** Weapon, friend, trail, and two sets of decorations: n for every day, x for Christmas mode. */
function wear() {
  if (!wearS) {
    let s = null; try { s = JSON.parse(store.get('kst-wear') || 'null'); } catch (e) {} s = s && typeof s === 'object' ? s : {};
    wearS = { weapon: s.weapon || '', friend: s.friend || '', trail: s.trail || '', n: { lights: '', yard: '', sky: '', ...s.n }, x: { lights: 'fairy', yard: '', sky: 'snow', ...s.x } };
  }
  return wearS;
}
const saveWear = () => store.set('kst-wear', JSON.stringify(wear()));
const decorOn = slot => wear()[xmas ? 'x' : 'n'][slot];
const myWeapon = () => wear().weapon && WEAPONS.find(w => w.k === wear().weapon) || null;
/** Weapons that can turn up in drawers and crates: the first four, and the ones this player bought. */
const weaponPool = () => WEAPONS.filter(w => !w.cost || owned.has('w:' + w.k));
/** Boosters waiting for the next game: how many of each, and which ones are switched off. */
function stock() {
  if (!stockS) { try { stockS = JSON.parse(store.get('kst-stock') || 'null'); } catch (e) {} if (!stockS || typeof stockS !== 'object') stockS = { n: {}, off: {} }; stockS.n ||= {}; stockS.off ||= {}; }
  return stockS;
}
const saveStock = () => store.set('kst-stock', JSON.stringify(stock()));
const stockOf = k => stock().n[k] || 0;
const boostReady = k => stockOf(k) > 0 && !stock().off[k];
function addBoost(k, n = 1) { stock().n[k] = Math.min(9, stockOf(k) + n); delete stock().off[k]; saveStock(); }
let boostQ = [], saverOn = false;
/** A new game starts: use one of each booster that is switched on. */
function boostsUse() {
  boostQ = []; saverOn = false; const used = BOOSTS.filter(b => boostReady(b.k)); if (!used.length) return;
  for (const b of used) { stock().n[b.k]--; if (b.k === 'heart') hearts = Math.min(MAX_HEARTS, hearts + 1); else if (b.k === 'saver') saverOn = true; else boostQ.push(b.k); } saveStock();
  toast(used.map(b => L(b.en, b.ar)).join(' · '), '🚀', L('Boosters used in this game', 'المعزّزات شغالة في الجيم ده'));
}
/** The game is over: boosters that never got their turn go back on the shelf. */
function boostsBack() { for (const k of boostQ) addBoost(k); if (saverOn) addBoost('saver'); boostQ = []; saverOn = false; }
/** The last heart is gone, but a second chance was ready. Returns true when it saved him. */
function saverUse() {
  if (!saverOn) return false;
  saverOn = false; hearts = 2; hurtT = HURT_SAFE * 2; FX.fanfare(); setMood('party', 120); punch = 0.08;
  callout(L('SECOND CHANCE!', 'فرصة تانية!'), '#5fe08a', 46, L('2 hearts back. Go!', 'رجعلك قلبين. يلا!')); for (let i = 0; i < 40; i++) scrSpark(W / 2, H * 0.45, ['#5fe08a', '#fff', '#ffd166'][i % 3], i % 3 ? 'confetti' : 'star', 13);
  return true;
}
/** The friend brings his keys at the end of a real game (20 seconds or more). */
function friendPay() {
  const f = FRIENDS.find(x => x.k === wear().friend); if (!f || frames < 1200) return 0;
  addKeys(f.keys, true); keysRun += f.keys; toast(L(`${f.en} found ${f.keys} keys!`, `${f.ar} لقى ${f.keys} مفاتيح!`), '🔑'); return f.keys;
}

// ================= Goods: one list for everything =================
const TABS = [
  { k: 'deal',   i: '🔥', en: 'Deals',    ar: 'عروض' },
  { k: 'look',   i: '👕', en: 'Costumes', ar: 'ملابس' },
  { k: 'weapon', i: '⚡', en: 'Weapons',  ar: 'أسلحة' },
  { k: 'friend', i: '🐱', en: 'Friends',  ar: 'أصحاب' },
  { k: 'decor',  i: '🎄', en: 'Decor',    ar: 'زينة' },
  { k: 'trail',  i: '✨', en: 'Trails',   ar: 'آثار' },
  { k: 'boost',  i: '🚀', en: 'Boosters', ar: 'معزّزات' },
];
const SLOTS = [['lights', 'Lights', 'أنوار'], ['yard', 'Garden', 'الجنينة'], ['sky', 'Sky', 'السما']];
let goodsAll = null;
function goods(tab) {
  if (!goodsAll) {
    const add = (t, p, list) => list.map(it => ({ id: p + it.k, t, k: it.k, cost: it.cost || 0, x: !!it.x, it }));
    goodsAll = [...add('look', '', SKINS), ...add('weapon', 'w:', WEAPONS), ...add('friend', 'f:', FRIENDS), ...add('trail', 't:', TRAILS), ...add('decor', 'd:', DECOR).map(g => ({ ...g, s: g.it.s })), ...add('boost', 'b:', BOOSTS)];
  }
  return tab ? goodsAll.filter(g => g.t === tab) : goodsAll;
}
const good = id => goods().find(g => g.id === id);
const isMine = g => g.t === 'boost' ? false : g.it.streak ? owned.has(g.k) : !g.cost || owned.has(g.id);
/** Is it in use? Decorations can be used in the every-day set (n) and in the Christmas set (x). */
const inUse = (g, set) => g.t === 'look' ? SKINS[skinIdx].k === g.k : g.t === 'decor' ? wear()[set || (xmas ? 'x' : 'n')][g.s] === g.k : g.t === 'boost' ? boostReady(g.k) : wear()[g.t] === g.k;
const saveOwned = () => store.set('kst-owned', [...owned].join(','));
const forSale = () => goods().filter(g => g.cost > 0 && g.t !== 'boost' && !g.it.streak);

// ================= Today's deals: three items, cheaper until midnight =================
let dealS = null;
function deals() {
  const day = dayKey(); if (dealS && dealS.day === day) return dealS.list;
  try { dealS = JSON.parse(store.get('kst-deal') || 'null'); } catch (e) { dealS = null; }
  if (!dealS || dealS.day !== day) {
    let n = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => (n = (n * 1103515245 + 12345) >>> 0) / 4294967296, left = forSale().filter(g => !isMine(g)), list = [];
    for (const [lo, hi, off] of [[0, 160, 50], [140, 340, 40], [300, 9999, 30]]) { let pool = left.filter(g => g.cost >= lo && g.cost <= hi && !list.some(q => q[0] === g.id || good(q[0]).t === g.t)); if (!pool.length) pool = left.filter(g => !list.some(q => q[0] === g.id)); if (pool.length) list.push([pool[Math.floor(rnd() * pool.length)].id, off]); }
    dealS = { day, list }; store.set('kst-deal', JSON.stringify(dealS));
  }
  return dealS.list;
}
const dealOff = g => { const d = deals().find(q => q[0] === g.id); return d ? d[1] : 0; };
const priceOf = g => { const o = dealOff(g); return o ? Math.max(5, Math.round(g.cost * (1 - o / 100) / 5) * 5) : g.cost; };
function dealLeft() { const n = new Date(), e = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), m = Math.max(1, Math.round((e - n) / 60000)); return L(`${Math.floor(m / 60)}h ${m % 60}m`, `${Math.floor(m / 60)} س ${m % 60} د`); }

// ================= Buying and wearing =================
function useGood(g, set, on = !inUse(g, set)) {
  if (g.t === 'look') { const i = on ? SKINS.findIndex(s => s.k === g.k) : 0; skinIdx = Math.max(0, i); store.set('kst-skin', SKINS[skinIdx].k); redi.squash = 0.3; setMood('party', 60); }
  else if (g.t === 'decor') { wear()[set || (xmas ? 'x' : 'n')][g.s] = on ? g.k : ''; saveWear(); }
  else if (g.t === 'boost') { if (on) delete stock().off[g.k]; else stock().off[g.k] = 1; saveStock(); }
  else { wear()[g.t] = on ? g.k : ''; saveWear(); if (g.t === 'friend') friendAt = null; if (g.t === 'trail') trailP = []; }
}
/** Pays with keys. Returns false when there are not enough. */
function buyGood(g, set) {
  const p = priceOf(g); if (isMine(g) || g.it.streak || (g.t === 'boost' && stockOf(g.k) >= 9)) return false;
  if (keysTotal < p) { store.set('kst-wish', g.id); FX.no(); say('needKeys', true); return false; }
  addKeys(-p);
  if (g.t === 'boost') { addBoost(g.k); FX.power(); } else { owned.add(g.id); saveOwned(); useGood(g, set, true); FX.fanfare(); say(g.t === 'look' ? 'skinNew' : g.t === 'weapon' ? 'w_got' : 'cheer', true); if (store.get('kst-wish') === g.id) store.set('kst-wish', ''); }
  collectCheck(); return true;
}
// The collection: every few items there is a gift.
const COLLECT = [[3, 40], [8, 80], [15, 150], [25, 250], [40, 400], [60, 700]];
const collected = () => forSale().filter(isMine).length;
function collectSteps() { const all = forSale().length; return [...COLLECT.filter(([n]) => n < all), [all, 1500]]; }
const collectNext = () => collectSteps()[+(store.get('kst-coll') || 0)] || null;
function collectCheck() {
  let got = 0; for (let c = collectNext(); c && collected() >= c[0]; c = collectNext()) { store.set('kst-coll', String(+(store.get('kst-coll') || 0) + 1)); addKeys(c[1], true); got += c[1]; }
  if (got) { SHEET.party = 70; SHEET.note = L(`Collection gift: +${got} keys!`, `هدية المجموعة: +${got} مفتاح!`); setTimeout(() => FX.coins(12), 350); }
  return got;
}
/** The item a player is saving for: the one they picked, or the next one they could get. */
function goalGood() {
  const w = good(store.get('kst-wish') || ''); if (w && w.t !== 'boost' && !isMine(w)) return w;
  const left = forSale().filter(g => !isMine(g) && (xmas || !g.x)).sort((a, b) => priceOf(a) - priceOf(b)); return left.find(g => priceOf(g) > keysTotal) || left[left.length - 1] || null;
}
const shopHot = () => { const g = goalGood(); return !!(g && store.get('kst-wish') === g.id && keysTotal >= priceOf(g)) || store.get('kst-shop-day') !== dayKey(); };

// ================= The daily spin: always free, one a day, and one more when all missions are done =================
const WHEEL = [
  { k: 'keys', n: 20, w: 22, c: '#ff3045' }, { k: 'boost', w: 18, c: '#8a5cff' }, { k: 'keys', n: 40, w: 18, c: '#ffb52e' }, { k: 'box', w: 11, c: '#1c9a55' },
  { k: 'keys', n: 30, w: 15, c: '#257de0' }, { k: 'item', w: 6, c: '#ff5a9a' }, { k: 'keys', n: 60, w: 8, c: '#ff7a1f' }, { k: 'keys', n: 150, w: 2, c: '#171719' },
];
const spin0 = () => { let s = null; try { s = JSON.parse(store.get('kst-spin') || 'null'); } catch (e) {} return s && s.day === dayKey() ? s : { day: dayKey(), used: 0 }; };
const spinsLeft = () => Math.max(0, 1 + (missionsDone() === 3 ? 1 : 0) - spin0().used);
let wheelS = null;   // { a: angle, from, to, t, i, prize }
function wheelStart() {
  if (wheelS && wheelS.t < 1 || spinsLeft() < 1) return false;
  const s = spin0(); s.used++; store.set('kst-spin', JSON.stringify(s));
  let r = Math.random() * WHEEL.reduce((a, b) => a + b.w, 0), i = 0; while ((r -= WHEEL[i].w) > 0) i++;
  const seg = Math.PI * 2 / WHEEL.length, from = wheelS ? wheelS.a % (Math.PI * 2) : 0, to = Math.PI * 2 * 6 - (i + 0.5 + (Math.random() - 0.5) * 0.6) * seg;
  wheelS = { a: from, from, to, t: 0, i, prize: null, pin: 0, at: performance.now() }; FX.whoosh(); return true;
}
/** Gives the prize. Called once, when the wheel stops. */
function wheelPrize(i) {
  const p = WHEEL[i]; if (p.k === 'keys') { addKeys(p.n, true); return { icon: 'key', text: L(`+${p.n} keys!`, `+${p.n} مفتاح!`), big: p.n >= 100 }; }
  if (p.k === 'boost') { const b = BOOSTS[Math.floor(Math.random() * BOOSTS.length)]; addBoost(b.k); return { boost: b.k, text: L(b.en + '!', b.ar + '!'), sub: L('Ready for your next game', 'جاهز للجيم الجاي') }; }
  if (p.k === 'box') { player().boxes++; savePlayer(); return { icon: 'gift', text: L('A prize box!', 'صندوق هدايا!'), sub: L('Open it from the home screen', 'افتحه من الشاشة الرئيسية') }; }
  const left = forSale().filter(g => !isMine(g) && g.cost <= 170); if (!left.length) { addKeys(80, true); return { icon: 'key', text: L('+80 keys!', '+٨٠ مفتاح!'), big: true }; }
  const g = left[Math.floor(Math.random() * left.length)]; owned.add(g.id); saveOwned(); useGood(g, g.x ? 'x' : 'n', true); collectCheck(); return { id: g.id, text: L(g.it.en + '!', g.it.ar + '!'), sub: L('New in your collection', 'جديد في مجموعتك'), big: true };
}
function wheelTick() {
  const w = wheelS; if (!w || w.t >= 1) return;
  w.t = Math.min(1, (performance.now() - w.at) / 4200); const e = 1 - Math.pow(1 - w.t, 3.2); w.a = w.from + (w.to - w.from) * e;
  const n = Math.floor(w.a / (Math.PI * 2 / WHEEL.length)); if (n !== w.pin) { w.pin = n; w.kick = 1; FX.tick(n % 12); } w.kick = (w.kick || 0) * 0.84;
  if (w.t >= 1) { w.prize = wheelPrize(w.i); SHEET.party = w.prize.big ? 130 : 70; (w.prize.big ? FX.fanfare : FX.coins)(8); if (SHEET.open && SHEET.v === 'spin') sheetDraw(); }
}
function drawWheel(cw, ch) {
  const s = cw / 480, w = wheelS || { a: 0 }, R = 186, n = WHEEL.length, seg = Math.PI * 2 / n; ctx.scale(s, s); ctx.translate(240, 226);
  disc(0, 12, R + 20, 'rgba(0,0,0,.25)'); disc(0, 6, R + 18, '#780010'); disc(0, 0, R + 18, '#ffc83d'); disc(0, 0, R + 6, '#b87900');
  ctx.save(); ctx.rotate(w.a - Math.PI / 2);
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.rotate(i * seg); const p = WHEEL[i]; ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, seg); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, seg / 2); ctx.closePath(); ctx.fill(); line([[0, 0], [R, 0]], 'rgba(255,255,255,.75)', 3);
    ctx.rotate(seg / 2); ctx.translate(R * 0.68, 0); ctx.rotate(Math.PI / 2); const t = wheelS && wheelS.t >= 1 && wheelS.i === i ? 1.12 + Math.sin(frames * 0.2) * 0.08 : 1; ctx.scale(t, t);
    if (p.k === 'keys') { ico('key', 0, -20, 44); txt(String(p.n), 0, 18, p.n > 99 ? 32 : 28, p.n > 99 ? '#ffd166' : '#fff', 'center', true, 700); }
    else if (p.k === 'box') { ico('gift', 0, -12, 56); } else if (p.k === 'boost') { ctx.save(); ctx.translate(0, -14); drawOrb('shield', 0, 0, 26); ctx.restore(); } else { txt('?', 0, -12, 60, '#fff', 'center', true, 700); }
    ctx.restore();
  }
  ctx.restore();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; disc(Math.cos(a) * (R + 12), Math.sin(a) * (R + 12), 5, ((frames >> 3) + i) % 2 ? '#fff' : '#ff3045'); }
  disc(0, 4, 40, '#780010'); disc(0, 0, 40, '#fff'); drawRedi(0, 31, 0.36, { mood: wheelS && wheelS.t < 1 ? 'scared' : 'party', skin: SKINS[skinIdx].k, squash: 0 });
  ctx.save(); ctx.translate(0, -R - 16); ctx.rotate(-(w.kick || 0) * 0.45); poly([[-20, -16], [20, -16], [0, 34]], '#4a000a'); poly([[-18, -20], [18, -20], [0, 28]], '#ff3045'); disc(0, -12, 7, '#fff'); ctx.restore();
}

// ================= Small pictures of every item =================
function drawGood(g, w, h, t = frames) {
  const cx = w / 2, cy = h / 2, s = h / 100; ctx.save();
  if (g.t === 'look') drawRedi(cx, h * 0.96, 0.43 * s, { mood: 'happy', skin: g.k, xmas: false });
  else if (g.t === 'weapon') drawWeapon(g.k, cx, cy + 6 * s, 0.82 * s);
  else if (g.t === 'friend') { disc(cx, h * 0.9, 26 * s, 'rgba(0,0,0,.12)', 6 * s); drawFriend(g.k, cx, h * 0.9, 1.12 * s, 1, t); }
  else if (g.t === 'trail') { for (let i = 0; i < 9; i++) { const u = i / 8; ctx.save(); drawTrailBit(g.k, { i, x: w * (0.14 + u * 0.7), y: h * (0.74 - u * 0.42) + Math.sin(i * 1.9) * 9 * s, s: s * (0.55 + u * 1.1), life: 8, max: 60, r: i }); ctx.restore(); } }
  else if (g.t === 'boost') { ctx.translate(cx, cy); if (g.k === 'heart') { ico('heart', 0, 0, 66 * s); txt('+1', 22 * s, 20 * s, 26 * s, '#fff', 'center', true, 700); } else if (g.k === 'saver') { for (const x of [-15, 15]) ico('heart', x * s, -3 * s, 42 * s); ctx.strokeStyle = '#1c9a55'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 39 * s, 0.5, 5.6); ctx.stroke(); ctx.save(); ctx.rotate(5.6); ctx.translate(39 * s, 0); poly([[-11 * s, -4 * s], [11 * s, -4 * s], [0, 13 * s]], '#1c9a55'); ctx.restore(); } else drawOrb(g.k, 0, 0, 30 * s, 1); }
  else if (g.s === 'lights') drawGarland(g.k, -6, w + 6, h * 0.3, 1, 18 * s, 1.5 * s);
  else if (g.s === 'yard') drawYard(g.k, cx, h * 0.95, 0.72 * s);
  else if (g.k === 'snow') { for (let i = 0; i < 16; i++) disc(hash(i) * w, (hash(i + 9) * h + t * 0.4) % h, (1.5 + hash(i + 4) * 3) * s, '#fff'); }
  else { const H0 = H; H = 150; try { const z = w / W; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); const [q, X, Y, T] = { hotair: [2.6, -10, 35, 1300], works: [2.8, 258, 40, 75], sleigh: [2.1, 150, 95, 400], aurora: [1.7, 96, 6, 120] }[g.k] || [1.7, 96, 12, 120]; ctx.scale(z * q, z * q); ctx.translate(-X, Y); drawSkyDecor(g.k, T); drawWeather(g.k, t); } finally { H = H0; } }
  ctx.restore();
}
const nightly = g => g.t === 'decor' && (g.s === 'sky' || g.x || g.k === 'fairy') || g.t === 'trail';
/** The big picture on top of the shop: try anything on before you buy it. */
function drawTryOn(g, cw, ch, set) {
  const z = cw / W, h = ch / z, H0 = H, gy = h - 34, dark = set === 'x' || nightly(g), base = wear()[set], sel = s => g.t === 'decor' && g.s === s ? g.k : base[s], w = g.t === 'weapon' ? g.k : wear().weapon, f = g.t === 'friend' ? g.k : wear().friend, tr = g.t === 'trail' ? g.k : wear().trail;
  ctx.scale(z, z); H = h;
  try {
    const bg = ctx.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, dark ? '#101b4a' : '#58b6ff'); bg.addColorStop(1, dark ? '#5a3a8a' : '#d8f0ff'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, h);
    const sky = sel('sky'); if (dark) for (let i = 0; i < 26; i++) disc(hash(i) * W, hash(i + 40) * h * 0.7, 1.2, `rgba(255,255,255,${0.35 + 0.5 * Math.abs(Math.sin(frames * 0.03 + i))})`); drawSkyDecor(sky);
    ctx.fillStyle = dark ? '#2a2a5c' : '#9fc6e4'; for (let i = 0; i < 9; i++) ctx.fillRect(i * 56 - 8, gy - 46 - hash(i + 2) * 54, 46, 130); ctx.fillStyle = set === 'x' ? '#eef5fb' : dark ? '#24603f' : '#6cbf6a'; ctx.fillRect(0, gy - 4, W, 60); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, gy - 4, W, 4);
    const yd = sel('yard'); if (yd) { drawYard(yd, 66, gy + 10, 0.98); drawYard(yd, W - 66, gy + 10, 0.98, -1); } drawGarland(sel('lights'), -4, W + 4, 6, 3, 18, 1.15);
    const cx = W / 2 + (g.t === 'trail' ? Math.sin(frames * 0.045) * 110 : 0), face = Math.cos(frames * 0.045) > 0 ? 1 : -1; drawStage(W / 2, gy + 2, 82);
    if (tr) { if (frames % 3 === 0) SHEET.tr.push({ i: SHEET.tn++, x: cx + (Math.random() - 0.5) * 50, y: gy - 14 - Math.random() * 30, vx: (g.t === 'trail' ? -face * 0.9 : 0) + (Math.random() - 0.5), vy: -0.4 - Math.random() * 0.6, s: 1.1, life: 0, max: 46, r: Math.random() * 6 }); for (const p of SHEET.tr) { p.x += p.vx; p.y += p.vy; p.life++; } SHEET.tr = SHEET.tr.filter(p => p.life < p.max); for (const p of SHEET.tr) { ctx.save(); drawTrailBit(tr, p); ctx.restore(); } }
    drawRedi(cx, gy - Math.abs(Math.sin(frames * 0.06)) * 5, 0.76, { mood: SHEET.party > 0 ? 'party' : 'happy', skin: g.t === 'look' ? g.k : SKINS[skinIdx].k, xmas: set === 'x' && g.t !== 'look', yaw: Math.sin(frames * 0.03) * (g.t === 'look' ? 0.55 : 0.2), squash: Math.max(0, SHEET.party - 50) / 80, lookX: g.t === 'trail' ? face * 0.6 : 0 });
    if (w) drawWeapon(w, cx + 76, gy - 58 + Math.sin(frames * 0.08) * 3, g.t === 'weapon' ? 0.86 : 0.5); if (f) drawFriend(f, cx - 88, gy + 4, g.t === 'friend' ? 1.25 : 0.85, 1);
    if (g.t === 'boost') { ctx.save(); ctx.translate(W / 2 + 112, 20); drawGood(g, 84, 84); ctx.restore(); }
    drawWeather(sky); if (sky === 'snow') for (let i = 0; i < 34; i++) disc((hash(i) * W + Math.sin(frames * 0.02 + i) * 12), (hash(i + 9) * h + frames * (0.4 + hash(i + 3))) % h, 1.4 + hash(i + 5) * 2, 'rgba(255,255,255,.9)');
    if (SHEET.party > 0) for (let i = 0; i < 46; i++) { const u = 1 - SHEET.party / 80, a = hash(i) * 6.3, v = 60 + hash(i + 7) * 190; ctx.save(); ctx.translate(W / 2 + Math.cos(a) * v * u, gy - 70 + Math.sin(a) * v * u + u * u * 130); ctx.rotate(i + u * 9); ctx.globalAlpha = Math.max(0, 1 - u); ctx.fillStyle = BULBS[i % 5]; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); }
  } finally { H = H0; }
}

// ================= The shop window =================
const WHERE = { lights: ['Shows on the home screen and in every game', 'بتظهر في الشاشة الرئيسية وفي كل الألعاب'], yard: ['Shows on the home screen, Sky Tower, Compound and Home Hunt', 'بتظهر في الشاشة الرئيسية وبرج السما والكمبوند ودوّر على بيتك'], sky: ['Shows on the home screen, Sky Tower, Compound and Home Hunt', 'بتظهر في الشاشة الرئيسية وبرج السما والكمبوند ودوّر على بيتك'] };
function goodNote(g) {
  if (g.t === 'look') return g.it.d ? L(...g.it.d) : g.it.streak ? L('Finish all 3 missions 7 days in a row', 'خلّص المهام التلاتة ٧ أيام ورا بعض') : L('A look for KWREDi', 'لوك لريدي');
  if (g.t === 'weapon') return L(g.it.d[0], g.it.d[1]) + ' · ' + L('Sky Tower, Compound, Key Maze', 'برج السما، الكمبوند، المتاهة');
  if (g.t === 'friend') return L(`Follows you and brings ${g.it.keys} keys after every game`, `بيمشي معاك ويجيبلك ${g.it.keys} مفاتيح بعد كل جيم`);
  if (g.t === 'trail') return L('Follows KWREDi when he moves', 'بيمشي ورا ريدي وهو بيتحرك');
  if (g.t === 'boost') return L(...g.it.d) + ' · ' + L('used in your next game', 'بيشتغل في الجيم الجاي');
  return L(...WHERE[g.s]);
}
function shopOpen(tab, id) {
  const s = SHEET.s = { tab: tab || 'deal', sel: id || '', set: xmas ? 'x' : 'n' }; SHEET.tr = []; SHEET.tn = 0; store.set('kst-shop-day', dayKey());
  if (id && !tab) { const g = good(id); s.tab = g.t; if (g.x) s.set = 'x'; } if (!s.sel) s.sel = shopFirst(); sheetOpen('shop');
}
const shopList = () => SHEET.s.tab === 'deal' ? deals().map(q => good(q[0])).filter(Boolean) : goods(SHEET.s.tab);
function shopFirst() { const l = shopList(); return ((SHEET.s.tab === 'deal' ? l.find(g => !isMine(g)) : l.find(g => inUse(g, SHEET.s.set)) || l.find(g => !isMine(g))) || l[0] || goods('look')[0]).id; }
function shopCard(g) {
  const s = SHEET.s, mine = isMine(g), on = g.t === 'boost' ? stockOf(g.k) > 0 : mine && inUse(g, s.set), off = dealOff(g), p = priceOf(g), b = g.t === 'boost' && stockOf(g.k);
  return `<button class="kc${s.sel === g.id ? ' sel' : ''}${mine ? ' own' : ''}${on ? ' on' : ''}" data-id="${g.id}" aria-pressed="${s.sel === g.id}">${off && !mine ? `<i class="off">−${off}%</i>` : b ? `<i class="cnt">×${b}</i>` : g.x ? '<i class="xm" aria-hidden="true">🎄</i>' : ''}<canvas width="190" height="190" data-good="${g.id}"${nightly(g) ? ' class="dk"' : ''}></canvas><b>${esc(L(g.it.en, g.it.ar))}</b><em>${g.t !== 'boost' && on ? L('✓ Using', '✓ شغال') : mine ? L('Yours', 'بتاعك') : g.it.streak ? '🔥 7' : `<u class="k">${fmtN(p)}</u>${off ? `<s>${g.cost}</s>` : ''}`}</em></button>`;
}
function shopMain(g) {   // the one big button under the picture
  const s = SHEET.s, p = priceOf(g), mine = isMine(g), short = p - keysTotal;
  if (g.t === 'boost') return `${stockOf(g.k) ? `<button class="kb alt" data-do="use" aria-pressed="${boostReady(g.k)}">${boostReady(g.k) ? L('✓ On for next game', '✓ شغال الجيم الجاي') : L('Off', 'مقفول')}</button>` : ''}<button class="kb${short > 0 ? ' no' : ''}" data-do="buy"${stockOf(g.k) >= 9 ? ' disabled' : ''}>${short > 0 ? L(`${fmtN(short)} more keys`, `فاضل ${fmtN(short)} مفتاح`) : `${L('Buy', 'اشتري')} <u class="k">${p}</u>`}</button>`;
  if (g.it.streak && !mine) return `<button class="kb no" disabled>🔥 ${Math.min(7, streakNow())}/7</button>`;
  if (mine) { const on = inUse(g, s.set); return on && g.k === 'classic' ? `<button class="kb alt" disabled>${L('✓ Wearing it', '✓ لابسه')}</button>` : `<button class="kb${on ? ' alt' : ''}" data-do="use">${on ? (g.t === 'look' ? L('✓ Take it off', '✓ اقلعه') : L('✓ Stop using it', '✓ وقّفه')) : g.t === 'look' ? L('Wear it', 'البسه') : g.t === 'decor' ? L('Put it up', 'علّقها') : L('Use it', 'استخدمه')}</button>`; }
  return short > 0 ? `<button class="kb no" data-do="wish">${store.get('kst-wish') === g.id ? L(`Saving: ${fmtN(short)} keys to go`, `بتحوّش: فاضل ${fmtN(short)}`) : L(`Save for it · ${fmtN(short)} to go`, `حوّش ليه · فاضل ${fmtN(short)}`)}</button>` : `<button class="kb" data-do="buy">${L('Buy', 'اشتري')} <u class="k">${fmtN(p)}</u></button>`;
}
VIEWS.shop = {
  title: () => L('Shop', 'المحل'), cls: 'shop',
  head: () => `<button class="kk" data-do="earn"><u class="k">${fmtN(keysTotal)}</u></button>`,
  html() {
    const s = SHEET.s, g = good(s.sel) || goods('look')[0], next = collectNext(), n = collected(), dec = s.tab === 'decor' || g.t === 'decor' && s.tab === 'deal', list = shopList();
    const grid = l => `<div class="kg">${l.map(shopCard).join('')}</div>`;
    const body = s.tab === 'deal' ? `<p class="kh">${L(`New deals in ${dealLeft()}`, `عروض جديدة بعد ${dealLeft()}`)}</p>${list.length ? grid(list) : `<p class="kn">${L('You own everything. Wow!', 'كل حاجة بقت بتاعتك. واو!')}</p>`}<div class="kl"><b>${L('Your collection', 'مجموعتك')} ${n}/${forSale().length}</b><div class="bar"><i style="width:${next ? Math.round(n / next[0] * 100) : 100}%"></i></div><span>${next ? L(`Next gift at ${next[0]} items: ${next[1]} keys`, `الهدية الجاية عند ${next[0]} حاجة: ${next[1]} مفتاح`) : L('Complete!', 'كاملة!')}</span></div>`
      : s.tab === 'decor' ? SLOTS.map(([k, en, ar]) => `<h3>${L(en, ar)}</h3>${grid(list.filter(q => q.s === k))}`).join('')
      : s.tab === 'weapon' ? `<p class="kh">${L('Pick one to start every game with it. Or let the drawers surprise you.', 'اختار واحد تبدأ بيه كل جيم. أو سيب الأدراج تفاجئك.')}</p>${grid(list)}` : grid(list);
    return `<div class="kt"><canvas data-live="try" width="860" height="396"></canvas>${dec ? `<div class="ks" role="group"><button data-set="n" aria-pressed="${s.set === 'n'}">☀️ ${L('Every day', 'كل يوم')}</button><button data-set="x" aria-pressed="${s.set === 'x'}">🎄 ${L('Christmas', 'الكريسماس')}</button></div>` : ''}</div>
    <div class="ki"><div><b>${esc(L(g.it.en, g.it.ar))}</b><span role="status">${esc(SHEET.note || goodNote(g))}</span></div><div class="ka">${shopMain(g)}</div></div>
    <div class="ktab" role="tablist">${TABS.map(q => `<button role="tab" data-tab="${q.k}" aria-selected="${q.k === s.tab}"><b>${q.i}</b>${L(q.en, q.ar)}</button>`).join('')}</div><div class="kbody" tabindex="-1">${body}</div>`;
  },
  after(el) {
    for (const c of el.querySelectorAll('canvas[data-good]')) paintOn(c, (w, h) => { const g = good(c.dataset.good); if (c.classList.contains('dk')) { const b = ctx.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#16225c'); b.addColorStop(1, '#5a3a8a'); ctx.fillStyle = b; ctx.fillRect(0, 0, w, h); } drawGood(g, w, h); });
    const t = el.querySelector('.ktab [aria-selected=true]'); if (t) { const p = t.parentElement; p.scrollLeft = t.offsetLeft - p.clientWidth / 2 + t.offsetWidth / 2; }
  },
  live: { try(w, h) { drawTryOn(good(SHEET.s.sel) || goods('look')[0], w, h, SHEET.s.set); } },
  click(b) {
    const s = SHEET.s, g = good(s.sel), d = b.dataset; SHEET.note = '';
    if (d.tab) { s.tab = d.tab; s.sel = shopFirst(); FX.swish(1); sheetDraw({ top: true }); return; }
    if (d.set) { s.set = d.set; FX.swish(d.set === 'x' ? 1 : -1); sheetDraw(); return; }
    if (d.id) { if (d.id === s.sel && isMine(good(d.id))) { useGood(g, s.set); FX.release(); } else { s.sel = d.id; const q = good(d.id); if (q.t === 'decor' && s.tab === 'deal') s.set = q.x ? 'x' : s.set; FX.press(); } sheetDraw(); return; }
    if (d.do === 'buy') { if (buyGood(g, s.set)) SHEET.party = Math.max(SHEET.party, 80); sheetDraw(); }
    else if (d.do === 'use') { useGood(g, s.set); FX.release(); sheetDraw(); }
    else if (d.do === 'wish') { store.set('kst-wish', g.id); SHEET.note = L('We will tell you when you have enough keys.', 'هنقولك أول ما المفاتيح تكفي.'); FX.key(); sheetDraw(); }
    else if (d.do === 'earn') { SHEET.note = L('Win keys: play, finish missions, spin the wheel.', 'اكسب مفاتيح: العب، خلّص المهام، لف العجلة.'); FX.key(); sheetDraw(); }
  },
};
VIEWS.spin = {
  title: () => L('Daily spin', 'لفة النهارده'), cls: 'spin', head: () => `<span class="kk"><u class="k">${fmtN(keysTotal)}</u></span>`,
  html() {
    const n = spinsLeft(), w = wheelS, busy = w && w.t < 1, p = w && w.prize;
    return `<div class="kw"><canvas data-live="wheel" width="960" height="904"></canvas></div><div class="kp"><b role="status">${p ? esc(p.text) : busy ? L('Good luck!', 'بالتوفيق!') : n ? L('Spin and win!', 'لف واكسب!') : L('Come back tomorrow!', 'ارجعلنا بكرة!')}</b><span>${p && p.sub ? esc(p.sub) : missionsDone() < 3 ? L(`Finish all 3 missions for one more spin (${missionsDone()}/3)`, `خلّص المهام التلاتة وخد لفة كمان (${missionsDone()}/3)`) : L('A new free spin every day', 'لفة جديدة ببلاش كل يوم')}</span>
    <button class="kb big" data-do="${n ? 'spin' : 'close'}"${busy ? ' disabled' : ''}>${n ? L('SPIN', 'لف العجلة') + (n > 1 ? ` ×${n}` : '') : L('Done', 'تمام')}</button></div>`;
  },
  live: { wheel(w, h) { wheelTick(); drawWheel(w, h); if (SHEET.party > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 60; i++) { const u = 1 - SHEET.party / 130, a = hash(i) * 6.3, v = 120 + hash(i + 7) * 420; ctx.save(); ctx.translate(w / 2 + Math.cos(a) * v * u, h * 0.45 + Math.sin(a) * v * u + u * u * 300); ctx.rotate(i + u * 9); ctx.globalAlpha = Math.max(0, 1 - u); ctx.fillStyle = BULBS[i % 5]; ctx.fillRect(-9, -6, 18, 12); ctx.restore(); } } } },
  click(b) { if (b.dataset.do === 'spin') { if (wheelS) wheelS.prize = null; if (wheelStart()) sheetDraw(); } else if (b.dataset.do === 'close') sheetClose(); },
  closing() { if (wheelS && wheelS.t < 1) { wheelS.t = 1; wheelS.prize = wheelPrize(wheelS.i); toast(wheelS.prize.text, '🎁'); } },   // closing early still gives the prize
};
