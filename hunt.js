// KWREDi Games: Home Hunt.
// One rule: catch the homes with the star, and stay away from the ghosts. Nothing else costs a heart.
// Every third family lives with a boss ghost: the star homes you catch fly up and hit him.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

const HOMES = [
  { k: 'villa',  en: 'Villa',        ar: 'فيلا',      body: '#f5e7cc', roof: '#b8492e', glass: '#86b9dc', door: '#7a4b2a', w: 62, h: 34, rt: 'gable', pool: true },
  { k: 'town',   en: 'Townhouse',    ar: 'تاون هاوس', body: '#e6b39a', roof: '#6b5a50', glass: '#a8d6ff', door: '#4a2e22', w: 42, h: 50, rt: 'flat', tree: true },
  { k: 'twin',   en: 'Twin House',   ar: 'توين هاوس', body: '#f3f3ef', roof: '#3d5a80', glass: '#86cbc4', door: '#2b3f5c', w: 68, h: 32, rt: 'twin' },
  { k: 'apt',    en: 'Apartment',    ar: 'شقة',       body: '#f1e4ca', roof: '#8a8a8a', glass: '#7fb3d8', door: '#3a3a3a', w: 44, h: 66, rt: 'flat', rows: 4 },
  { k: 'chalet', en: 'Beach Chalet', ar: 'شاليه',     body: '#ffffff', roof: '#22bcc4', glass: '#46cfd8', door: '#e07a4f', w: 54, h: 30, rt: 'gable', sea: true },
  { k: 'pent',   en: 'Penthouse',    ar: 'بنتهاوس',   body: '#3f73ae', roof: '#ffd166', glass: '#a8d6ff', door: '#24476f', w: 48, h: 56, rt: 'flat', rows: 3, gold: true },
];
const WHO = [['A young couple', 'عرسان جداد', '💑'], ['A big family', 'عيلة كبيرة', '👨‍👩‍👧‍👦'], ['Grandma and Grandpa', 'جدو وتيتة', '👵👴'], ['A new doctor', 'دكتورة جديدة', '👩‍⚕️'], ['Three best friends', 'تلات صحاب', '👧🧒👦'], ['A family with a puppy', 'عيلة معاها كلب صغير', '👩‍👦🐶']];
const HWORLDS = [   // a new sky every three levels
  { en: 'Sunny Suburbs', ar: 'الضواحي المشمسة', alt: 0 },
  { en: 'Sunset Coast', ar: 'ساحل الغروب', alt: 62 },
  { en: 'Night City', ar: 'مدينة الليل', alt: 100 },
  { en: 'Space Resort', ar: 'منتجع الفضاء', alt: 140 },
];
const HBOSS = ['land', 'storm', 'wreck'];
const HPARTY = 190;   // frames of "Welcome home!" between two families
let hz = null;
const huntFoot = () => H - safeBottom - 34;
const huntClamp = x => Math.max(40, Math.min(W - 40, x));

// ================= Levels =================
function huntStart() {
  hz = { score: 0, found: 0, homes: 0, level: 0, lvl: 0, items: [], fly: [], wish: null, got: 0, need: 3, missed: 0, inRow: 0, spawnT: 40, lastX: W / 2, noStar: 0, tx: W / 2, key: 0, party: 0, partyHome: 0, t: 0, boss: null, bossN: 0, alt: 0, world: HWORLDS[0], treats: [] };
  camY = 0; Object.assign(redi, { mode: 'hunt', x: W / 2, y: 0 });
  nextHuntLevel(); say('h_start', true);
}
function nextHuntLevel() {
  hz.level++; hz.lvl = hz.level - 1; hz.got = 0; hz.missed = 0; hz.t = 0; hz.spawnT = 40;
  hz.world = HWORLDS[Math.min(HWORLDS.length - 1, Math.floor(hz.lvl / 3))];
  let h; do { h = Math.floor(Math.random() * HOMES.length); } while (hz.wish && h === hz.wish.home);
  const boss = hz.level % 3 === 0;
  hz.wish = { home: h, who: WHO[Math.floor(Math.random() * WHO.length)], pop: 0 };
  hz.need = boss ? Math.min(9, 4 + hz.level / 3) : Math.min(7, 3 + Math.floor(hz.lvl / 2));
  // One treat at a time, so there is never much to look at: a power, sometimes a golden home, and a heart when you need one.
  hz.treats = hz.level < 2 ? [] : [{ k: 'pw', in: 3 + Math.floor(Math.random() * 4) }];
  if (hz.level > 1 && hz.level % 2 === 0) hz.treats.push({ k: 'gold', in: 8 + Math.floor(Math.random() * 3) });
  if (hz.level > 2 && hearts < 3) hz.treats.push({ k: 'heart', in: 5 });
  newGoals(hz.level);
  if (boss) huntBoss(); else if (hz.level > 1) say('h_wish');
  levelBanner();
}
/** Frames a home takes to reach the ground: the same on a tall phone and a small window. */
const huntFall = () => Math.max(54, 262 - hz.lvl * 13);
const huntSpeed = () => (huntFoot() + 60) / huntFall();
const huntGap = () => Math.max(20, 66 - hz.lvl * 3);
const huntGhosts = () => hz.boss || hz.level < 2 ? 0 : Math.min(7, 1 + Math.floor(hz.level / 2));   // how many may fall at once

/** One new thing in the sky. */
function spawnHuntItem() {
  let x; do { x = 52 + Math.random() * (W - 104); } while (Math.abs(x - hz.lastX) < 70); hz.lastX = x;
  const v = huntSpeed(), add = o => hz.items.push(Object.assign({ home: -1, x, x0: x, y: -50, vy: v, t: 0, ph: Math.random() * 6 }, o));
  for (const q of hz.treats) if (--q.in <= 0) {
    hz.treats.splice(hz.treats.indexOf(q), 1);
    if (q.k === 'pw' && pwRoom()) { add({ kind: 'pw', p: randPower() }); return; }
    if (q.k === 'heart' && hearts < START_HEARTS) { add({ kind: 'heart' }); return; }
    if (q.k === 'gold') { hz.noStar = 0; add({ kind: 'home', home: hz.wish.home, gold: true }); FX.gold(); return; }
    break;
  }
  const r = Math.random();
  if (r < 0.1) { for (let i = 0; i < 4; i++) add({ kind: 'coin', y: -50 - i * 46, ph: 0 }); return; }
  if (r < 0.1 + Math.min(0.64, 0.18 + hz.lvl * 0.03) && ghosts.filter(liveGhost).length < huntGhosts()) { huntGhost(Math.random() < Math.min(0.75, 0.35 + hz.lvl * 0.04) ? huntClamp(redi.x + (Math.random() - 0.5) * 60) : x, -50); return; }
  const star = hz.noStar >= 2 || Math.random() < 0.55; hz.noStar = star ? 0 : hz.noStar + 1;
  let home = hz.wish.home; if (!star) do { home = Math.floor(Math.random() * HOMES.length); } while (home === hz.wish.home);
  add({ kind: 'home', home });
}
function huntGhost(x, y, from) {
  const v = huntSpeed() * 0.94, n = Math.max(20, (huntFoot() - 40 - y) / v);
  ghosts.push({ fall: true, x: from === undefined ? x : from, x0: from === undefined ? x : from, dx: from === undefined ? 0 : (x - from) / n, y, vy: v, t: 0, sp: 0, face: 1, s: 1, sway: 14, ph: Math.random() * 6 });
  spookySound();
  if (!ghostTipShown) { ghostTipShown = true; if (hz.level < 4) callout(L('A GHOST!', 'شبح!'), '#c9b6ff', 44, L('Stay away! It takes a heart', 'ابعد عنه! بياخد قلب')); }
}

// ================= Moving: the finger, the mouse or the arrow keys =================
function huntInput(dir, pt) { if (dir === 'tap' && pt) hz.tx = huntClamp(pt.x); else if (dir === 'left' || dir === 'right') hz.tx = huntClamp(hz.tx + (dir === 'left' ? -30 : 30)); }
const huntPlaying = () => state === 'play' && mode === 'hunt' && !!hz && !paused && !death && !howS;
/** Arrow keys (or A and D) move him for as long as they are held. */
function huntKey(k, down) {
  const d = k === 'arrowleft' || k === 'a' ? -1 : k === 'arrowright' || k === 'd' ? 1 : 0; if (!hz || !d) return;
  if (down) hz.key = d; else if (hz.key === d) hz.key = 0;
}

// ================= Catching =================
const isStar = it => it.home >= 0 && it.home === hz.wish.home && !hz.party && !(hz.boss && hz.boss.dead);
function catchHunt(it) {
  it.got = true; redi.squash = 0.3;
  if (it.kind !== 'home') { lootGet(it.kind, it.p, it.x, it.y - 20); return; }
  hz.homes++; mEvent('h_home');
  if (!isStar(it)) { const p = 5 * ptsX(); hz.score += p; addPop(it.x, it.y - 50, `+${p}`, '#fff', 17); sfx.land(); return; }
  combo++; perfects++; hz.inRow = 0; comboHit(true); mEvent('h_star');
  const pts = (25 + Math.min(combo, 10) * 2) * ptsX() * (it.gold ? 3 : 1), kk = keysX(); hz.score += pts; addKeys(kk); keysRun += kk; punch = Math.max(punch, 0.03); setMood('party', 60);
  addPop(Math.max(it.gold ? 125 : 80, Math.min(W - (it.gold ? 125 : 80), it.x)), it.y - 62, `${it.gold ? L('JACKPOT!', 'جاكبوت!') : L('YES!', 'هو ده!')} +${pts}`, '#ffd166', it.gold ? 32 : 25);
  for (let i = 0; i < (it.gold ? 46 : 18); i++) spark(it.x, it.y - 24, ['#ffd166', '#fff', RED_A, '#6cf08a'][i % 4], i % 2 ? 'confetti' : 'star');
  if (it.gold) { FX.coins(10); for (let i = 0; i < 8; i++) huntDrop(it.x, it.y - 30, 'coin'); }
  hz.fly.push({ home: it.home, x: it.x, y: it.y, slot: hz.got, t: 0 }); hz.got++;
  if (hz.got < hz.need && Math.random() < 0.25) say('yes' + (combo % 4));
}
/** The caught home reaches the family's card, or the boss. */
function huntFlyDone(f) {
  if (hz.boss) { if (!hz.boss.dead) hitBoss(hz.boss, 1); return; }
  hz.wish.hop = 1; FX.star(Math.min(2, f.slot));
  if (f.slot === hz.need - 1) foundHome();
}
/** Everything still in the sky turns into coins. */
function huntSweep() {
  for (const g of ghosts) if (liveGhost(g)) popGhost(g);
  let n = 0; for (const it of hz.items) if (it.kind === 'home' && !it.got) { it.gone = true; for (let i = 0; i < 12; i++) spark(it.x, it.y - 20, ['#ffd166', '#fff'][i % 2], 'star'); if (it.y > 0 && n++ < 6) huntDrop(it.x, it.y, 'coin'); }
}
function foundHome() {
  hz.found++; const bonus = 6 + hz.found, pts = 100 * Math.min(hz.found, 10); addKeys(bonus); keysRun += bonus; hz.score += pts;
  hz.party = HPARTY; hz.partyHome = hz.wish.home; huntSweep(); levelClear(hz.level); mEvent('h_foundRun', hz.found);
  sfx.record(); setMood('party', 170); say('h_found', true);
  if (best > 0 && hz.score > best && !recordSaid) { recordSaid = true; newRecord = true; }
  for (let i = 0; i < 70; i++) spark(W / 2 + (Math.random() - .5) * 320, H * 0.4, ['#ffd166', RED_A, '#fff', '#6cf08a'][i % 4], 'confetti');
}

// ================= The boss: every third family =================
function huntBoss() {
  const n = ++hz.bossN, kind = HBOSS[(n - 1) % HBOSS.length];
  hz.boss = { kind, n, hp: hz.need, max: hz.need, show: hz.need, x: W / 2, y: -160, ty: safeTop + 300, t: 0, sp: 0.011 + Math.min(n, 6) * 0.0012, atk: 130, rate: Math.max(46, 138 - n * 14), hit: 0, face: 1, big: 2.2, tip: L('Catch ⭐ homes to hit him!', 'امسك بيوت ⭐ عشان تضربه!') };
  say('g_boo', true); spookySound(); shake = 10; punch = 0.06; mEvent('h_bossSeen');
}
function updateHuntBoss() {
  const b = hz.boss; b.t++; if (b.hit > 0) b.hit--;
  if (b.dead) {
    b.dt++; if (b.dt < 130 && b.dt % 7 === 0) hz.items.push({ kind: 'coin', home: -1, x: 0, x0: 40 + Math.random() * (W - 80), y: -30, vy: 5.5, t: 0, ph: 0 });   // coin rain
    if (b.dt === 200) { hz.boss = null; nextHuntLevel(); } return;
  }
  b.y += (b.ty - b.y) * 0.04; b.x = W / 2 + Math.sin(b.t * b.sp) * (W / 2 - 100); b.face = redi.x > b.x ? 1 : -1;
  if (b.y < b.ty - 30 || isOn('freeze')) return;
  if (--b.atk <= 0) { b.atk = b.rate; huntGhost(redi.x, b.y + 30, b.x); addPop(b.x, b.y - 90, L('BOO!', 'بخ!'), '#c9b6ff', 24); }
}

// ================= Every frame =================
function updateHunt() {
  hz.t++; hz.alt += (hz.world.alt - hz.alt) * 0.01;
  if (hz.wish.pop < 1) hz.wish.pop = Math.min(1, hz.wish.pop + 0.06); if (hz.wish.hop) hz.wish.hop = hz.wish.hop < 0.03 ? 0 : hz.wish.hop * 0.88;
  if (hz.key) hz.tx = huntClamp(hz.tx + hz.key * 12);
  for (const f of hz.fly) if (++f.t === 24) huntFlyDone(f); hz.fly = hz.fly.filter(f => f.t < 24);
  if (hz.party > 0 && --hz.party === 0) nextHuntLevel();
  if (hz.boss) updateHuntBoss();
  const foot = huntFoot(), calm = hz.party > 0 || (hz.boss && hz.boss.dead) || hz.got >= hz.need;
  if (!calm && --hz.spawnT <= 0) { spawnHuntItem(); hz.spawnT = huntGap(); }
  if (isOn('turbo')) {   // autopilot: go for the best thing that is falling
    let b0 = null, bv = -1e9; for (const it of hz.items) { if (it.y > foot - 20) continue; const v = it.y + (isStar(it) ? 500 : it.kind !== 'home' ? 250 : 0) - Math.abs(it.x - redi.x) * 0.5; if (v > bv) { bv = v; b0 = it; } }
    if (b0) hz.tx = huntClamp(b0.x);
  }
  for (const it of hz.items) {
    const star = isStar(it);
    if (it.g) it.vy = Math.min(5, it.vy + it.g);
    if (it.loot) { if (it.x0 < 34 || it.x0 > W - 34) { it.dx = -(it.dx || 0); it.x0 = Math.max(34, Math.min(W - 34, it.x0)); } it.dx *= 0.99; }
    if (isOn('magnet') && it.y > 60 && (it.kind !== 'home' || star)) it.x0 += (redi.x - it.x) * 0.09;
    it.t++; it.y += it.vy; if (it.dx) it.x0 += it.dx; it.x = it.x0 + Math.sin(it.t * 0.04 + it.ph) * 7;
    // Good things are easy to catch: a star home counts from further away than the rest.
    if (it.y > foot - 100 && it.y < foot + 4 && Math.abs(it.x - redi.x) < (star ? 68 : it.kind === 'home' ? 40 : 54)) catchHunt(it);
    else if (it.y > H + 70) {
      it.gone = true;
      if (star) { hz.missed++; if (combo >= 3) addPop(huntClamp(it.x), foot - 60, L('Missed!', 'فاتك!'), '#fff', 20); if (!isOn('shield')) combo = 0; if (++hz.inRow === 3) { hz.inRow = 0; say('h_time'); } }
    }
  }
  hz.items = hz.items.filter(i => !i.got && !i.gone);
}

// ================= Drawing =================
// A little home, bottom-centre at (x, y).
function drawMiniHome(Hm, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const w = Hm.w, h = Hm.h, x0 = -w / 2, top = -h;
  if (Hm.pool) { ctx.fillStyle = '#4fc3e8'; roundRect(x0 + w - 6, -7, 26, 7, 3); ctx.fill(); }
  if (Hm.tree) { ctx.fillStyle = '#2f9a4f'; ctx.beginPath(); ctx.arc(x0 - 7, -12, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#7a4b2a'; ctx.fillRect(x0 - 8, -5, 3, 5); }
  if (Hm.sea) { ctx.fillStyle = '#f0dcaa'; ctx.fillRect(x0 - 10, -4, w + 20, 4); ctx.strokeStyle = '#7a4b2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + w + 8, 0); ctx.lineTo(x0 + w + 8, -20); ctx.stroke(); ctx.fillStyle = RED_A; ctx.beginPath(); ctx.arc(x0 + w + 8, -20, 10, Math.PI, 0); ctx.fill(); }
  if (STYLE === '3d') side3d(x0, top, w, h, Hm.body, 11); else { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x0 + 3, top + 3, w, h); }
  ctx.fillStyle = Hm.body; ctx.fillRect(x0, top, w, h);
  const rows = Hm.rows || (h > 40 ? 2 : 1), cols = Math.max(2, Math.floor(w / 15)), gw = (w - 8) / cols, gh = (h - 16) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const wx = x0 + 4 + c * gw + gw * 0.2, wy = top + 4 + r * gh + gh * 0.15;
    if (r === rows - 1 && Math.abs(wx + gw * 0.3 - (Hm.rt === 'twin' ? x0 + w * 0.25 : 0)) < 9) continue;
    if (r === rows - 1 && Hm.rt === 'twin' && Math.abs(wx + gw * 0.3 - (x0 + w * 0.75)) < 9) continue;
    ctx.fillStyle = Hm.glass; roundRect(wx, wy, gw * 0.6, gh * 0.6, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(wx + 1.5, wy + 1.5, 2, gh * 0.4);
  }
  for (const dx of Hm.rt === 'twin' ? [x0 + w * 0.25, x0 + w * 0.75] : [0]) { ctx.fillStyle = Hm.door; roundRect(dx - 5, -14, 10, 14, [4, 4, 0, 0]); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.fillRect(dx + 2, -7, 2, 2); }
  if (Hm.rt === 'twin') { ctx.fillStyle = Hm.roof; ctx.fillRect(-1.5, top, 3, h); }
  ctx.fillStyle = Hm.roof;
  const tri = (a, b, hh) => { ctx.beginPath(); ctx.moveTo(a - 5, top); ctx.lineTo((a + b) / 2, top - hh); ctx.lineTo(b + 5, top); ctx.closePath(); ctx.fill(); if (xmas) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(a - 5, top); ctx.lineTo((a + b) / 2, top - hh); ctx.lineTo(b + 5, top); ctx.lineTo(b + 1, top - 4); ctx.lineTo((a + b) / 2, top - hh + 5); ctx.lineTo(a - 1, top - 4); ctx.closePath(); ctx.fill(); ctx.fillStyle = Hm.roof; } };
  if (Hm.rt === 'gable') tri(x0, x0 + w, 20);
  else if (Hm.rt === 'twin') { tri(x0, -2, 17); tri(2, x0 + w, 17); }
  else { ctx.fillRect(x0 - 3, top - 6, w + 6, 6); if (Hm.gold) { ctx.fillRect(x0 + 6, top - 16, w - 12, 10); ctx.fillStyle = '#fff6c8'; ctx.fillRect(x0 + 10, top - 13, w - 20, 4); } if (xmas) { ctx.fillStyle = '#fff'; roundRect(x0 - 4, top - 9, w + 8, 4, 2); ctx.fill(); } }
  ctx.restore();
}
const GOLD_HOME = { body: '#ffd166', roof: '#e07a00', glass: '#fff6c8', door: '#a85b00' };
let glowBmp = null;
/** The gold glow behind a star home: painted once, then reused. */
function starGlow() {
  if (!glowBmp) { glowBmp = document.createElement('canvas'); glowBmp.width = glowBmp.height = 148; const c = glowBmp.getContext('2d'), g = c.createRadialGradient(74, 74, 12, 74, 74, 74); g.addColorStop(0, 'rgba(255,214,90,.9)'); g.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 148, 148); }
  return glowBmp;
}
function drawHuntItem(it) {
  if (it.kind !== 'home') { drawLoot(it.kind, it.p, it.x, it.y - 20, it.t, it.kind === 'coin' ? 1.25 : it.kind === 'pw' ? 1.7 : 1.6); return; }
  const want = isStar(it), Hm = it.gold ? { ...HOMES[it.home], ...GOLD_HOME } : HOMES[it.home], s = want ? 1.28 : 0.86, topY = -Hm.h - (Hm.rt === 'flat' ? 10 : 20);
  ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(Math.sin(it.t * 0.05 + it.ph) * 0.08); ctx.scale(s, s); if (!want) ctx.globalAlpha = 0.72;
  const cr = Math.max(26, Hm.w * 0.45), cyc = topY - 34;   // the parachute
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const sx of [-1, 0, 1]) { ctx.moveTo(sx * cr, cyc); ctx.lineTo(sx * (Hm.w / 2 - 4), topY + 4); } ctx.stroke();
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : want ? '#ffc83d' : '#b9c2d6'; ctx.beginPath(); ctx.moveTo(0, cyc); ctx.arc(0, cyc, cr, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6 + 0.01); ctx.closePath(); ctx.fill(); }
  if (want) {
    const ga = ctx.globalAlpha; ctx.globalAlpha = 0.85 + Math.sin(frames * 0.15) * 0.15; ctx.drawImage(starGlow(), -74, -Hm.h / 2 - 74, 148, 148); ctx.globalAlpha = ga;
    if (it.gold) { ctx.save(); ctx.translate(0, -Hm.h / 2); ctx.rotate(frames * 0.03); ctx.fillStyle = 'rgba(255,246,200,.55)'; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, -78); ctx.lineTo(8, -78); ctx.fill(); } ctx.restore(); }
  }
  drawMiniHome(Hm, 0, 0, 1);
  if (want) ico('star', 0, cyc - cr - 12, 30 + Math.sin(frames * 0.2) * 3);
  ctx.restore();
}
/** A ring on the ground where something is about to land: gold to catch, red to run from. */
function huntMark(x, y, foot, c) {
  const k = Math.max(0, Math.min(1, (y - foot * 0.2) / (foot * 0.8))); if (k <= 0 || y > foot + 10) return;
  ctx.globalAlpha = 0.25 + 0.75 * k; ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, foot + 5, 62 - 26 * k, 13 - 5 * k, 0, 0, 7); ctx.stroke();
  ctx.globalAlpha = 0.28 * k; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, foot + 5, 34, 8, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
const wishSlot = (i, y) => ({ x: W - 44 - (hz.need - 1 - i) * 30, y: y + 37 });
/** The family's card: the home they want, and a star for each one you have found. */
function drawWish(y) {
  const w0 = hz.wish, Hm = HOMES[w0.home], k = w0.pop, x = 14, w = W - 28, h = 74, full = i => i < hz.got && !hz.fly.some(f => f.slot === i);
  ctx.save(); ctx.globalAlpha = k; ctx.translate(W / 2, y + h / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(y + h / 2));
  ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(x + 2, y + 10, w - 2, h, 24); ctx.fill(); ctx.fillStyle = '#c9ccda'; roundRect(x, y + 6, w, h, 24); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(x, y, w, h, 24); ctx.fill();
  ctx.fillStyle = '#fff0c4'; roundRect(x + 8, y + 8, 82, 58, 18); ctx.fill(); ctx.strokeStyle = '#ffc83d'; ctx.lineWidth = 2.5; ctx.stroke();
  drawMiniHome(Hm, x + 49, y + 60, Math.min(62 / (Hm.w + 14), 42 / (Hm.h + 20))); ico('star', x + 84, y + 14, 21);
  const room = wishSlot(0, y).x - 20 - (x + 102);
  fitTxt(`${w0.who[2]} ${L(`${w0.who[0]}`, `${w0.who[1]}`)}`, x + 102, y + 22, 14, room, '#6b6b73', 'left', false, 600); fitTxt(L(Hm.en, Hm.ar), x + 102, y + 50, 24, room, CHAR, 'left', false, 700);
  for (let i = 0; i < hz.need; i++) { const s = wishSlot(i, y); starBadge(s.x, s.y, 14 * (1 + (i === hz.got - 1 ? (w0.hop || 0) * 0.5 : 0)), full(i) ? 1 : 0); }
  ctx.restore();
}
function drawHuntParty() {   // the family walks into its new home
  const t = HPARTY - hz.party, k = Math.min(1, t / 18), e = 1 - Math.pow(1 - k, 3) * Math.cos(k * 4), a = Math.min(1, hz.party / 18), Hm = HOMES[hz.partyHome], cy = H * 0.42, walk = Math.min(1, Math.max(0, (t - 26) / 50)), inK = Math.max(0, (t - 76) / 14);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, cy - 50); ctx.rotate(frames * 0.01);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = i % 2 ? 'rgba(255,209,102,.35)' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-34, -280); ctx.lineTo(34, -280); ctx.fill(); } ctx.restore();
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(W / 2, cy + 4, 130 * k, 12, 0, 0, 7); ctx.fill();
  drawMiniHome(Hm, W / 2, cy, 2.6 * e + Math.max(0, Math.sin(Math.min(1, inK) * Math.PI)) * 0.14);
  if (inK < 1) { ctx.globalAlpha = a * Math.min(1, t / 20) * (1 - inK); ctx.font = `44px ${FONT_STD}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(hz.wish.who[2], W / 2 - 210 * (1 - walk), cy + 8 - Math.abs(Math.sin(t * 0.28)) * 9 * (walk < 1 ? 1 : 0)); ctx.globalAlpha = a; }
  if (t > 12) txt3d(L('Welcome home!', 'أهلاً بيكم في بيتكم!'), W / 2, cy + 46, 32, '#fff', '#b97a00', 4);
  ctx.restore();
}
function drawHunt() {
  drawBackdrop(-(H - safeBottom - 30), hz.alt);
  ctx.save(); if (shake) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  const foot = huntFoot(), r = redi, cardY = safeTop + 92;
  if (decorOn('lights')) { for (const x of [10, W - 10]) { line([[x, foot + 4], [x, foot - 178]], '#5b3b2c', 6); disc(x, foot - 181, 6, '#ffc83d'); } drawGarland(decorOn('lights'), 10, W - 10, foot - 176, 3, 20, 1); }
  if (hz.party > 0) drawHuntParty();
  if (!hz.party) { for (const it of hz.items) if (isStar(it)) huntMark(it.x, it.y, foot, '#ffd166'); for (const g of ghosts) if (liveGhost(g)) huntMark(g.x, g.y, foot, '#ff3045'); }
  for (const it of hz.items) if (!isStar(it)) drawHuntItem(it);
  for (const it of hz.items) if (isStar(it)) drawHuntItem(it);
  if (hz.boss) drawBigGhost(hz.boss, hz.boss.x, hz.boss.y, 1);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(r.x, foot + 4, 50, 9, 0, 0, 7); ctx.fill();
  drawTrail(); drawBuddy();
  if (!death) { ctx.save(); ctx.globalAlpha = hurtBlink(); drawRedi(r.x, foot + Math.sin(frames * 0.15) * 1.5, 0.46, { mood: r.mood, squash: r.squash, tilt: r.tilt, lookX: r.lookX, lookY: r.lookY, blink: r.blink > 0, talk: r.talk, skin: SKINS[skinIdx].k }); ctx.restore(); drawAura(r.x, foot - 36, 54); }
  drawSpooks(0); drawParticles(0);
  for (const p of pops) if (!p.scr) { ctx.globalAlpha = 1 - p.life / 60; txt(p.text, p.x, p.y, p.size, p.color, 'center', true); } ctx.globalAlpha = 1;
  ctx.restore();
  if (hz.t > 170 && !hz.party && !death && bubble && state === 'play') worldBubble(r.x, foot - 102, true);
}
/** Caught homes fly over everything else, up to the card or into the boss. */
function drawHuntFly(y) {
  for (const f of hz.fly) {
    const k = f.t / 24, e = k * k * (3 - 2 * k), to = hz.boss ? { x: hz.boss.x, y: hz.boss.y } : wishSlot(f.slot, y), x = f.x + (to.x - f.x) * e, yy = f.y + (to.y - f.y) * e;
    for (let i = 1; i < 5; i++) { const q = Math.max(0, k - i * 0.05), eq = q * q * (3 - 2 * q); ctx.globalAlpha = 0.5 - i * 0.1; ctx.fillStyle = '#ffd166'; star(f.x + (to.x - f.x) * eq, f.y + (to.y - f.y) * eq, 10 - i, 5); } ctx.globalAlpha = 1;
    ico('star', x, yy, 54 - 22 * e);
  }
}
