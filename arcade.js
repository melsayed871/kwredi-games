// KWREDi Games: the arcade layer shared by all five games.
// Combos with multipliers and rampages, timed powers, loot, piñatas, three goals per level, player levels and prize boxes.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

// ================= Powers =================
const PWR = {
  shield: { c: '#ffc83d', d: '#b97a00', dur: 600, en: 'STAR SHIELD', ar: 'درع النجوم' },
  magnet: { c: '#ff5a8a', d: '#a81f4c', dur: 600, en: 'MAGNET', ar: 'المغناطيس' },
  freeze: { c: '#63d2ff', d: '#1877b8', dur: 420, en: 'FREEZE', ar: 'تجميد' },
  double: { c: '#5fe08a', d: '#1c8a49', dur: 720, en: 'DOUBLE ×2', ar: 'دوبل ×٢' },
  turbo:  { c: '#ff8a3d', d: '#b34700', dur: 300, en: 'TURBO', ar: 'تيربو' },
  bomb:   { c: '#b58cff', d: '#5b2fb8', dur: 0,   en: 'BOOM!', ar: 'بووم!' },
};
const PWR_TIP = {
  shield: { any: ['Nothing can hurt you', 'مفيش حاجة تقدر تأذيك'] },
  magnet: { tower: ['Every drop snaps into place', 'كل دور بيلزق مكانه'], compound: ['Every drop snaps into place', 'كل دور بيلزق مكانه'], furnish: ['The right room lights up', 'الأوضة الصح بتنوّر'], hunt: ['The star homes fly to you', 'بيوت النجمة بتيجي لك'], maze: ['Keys and coins fly to you', 'المفاتيح والعملات بتيجي لك'] },
  freeze: { tower: ['The crane slows right down', 'الونش بقى بطيء جدًا'], compound: ['The crane slows right down', 'الونش بقى بطيء جدًا'], furnish: ['The clock stops', 'الوقت وقف'], any: ['Ghosts are ice. Smash them!', 'الأشباح بقت تلج. كسّرها!'] },
  double: { tower: ['Every key ×2', 'كل مفتاح ×٢'], compound: ['Every key ×2', 'كل مفتاح ×٢'], any: ['Every point ×2', 'كل نقطة ×٢'] },
  turbo:  { tower: ['Floors build themselves!', 'الأدوار بتتبني لوحدها!'], compound: ['Floors build themselves!', 'الأدوار بتتبني لوحدها!'], furnish: ['Everything places itself!', 'كل حاجة بتروح مكانها لوحدها!'], hunt: ['Autopilot on!', 'الطيار الآلي شغال!'], maze: ['Run right through ghosts!', 'اجري من جوه الأشباح!'] },
  bomb:   { any: ['All ghosts gone', 'كل الأشباح طارت'] },
};
let pw = {}, lastPw = null, boostNow = null, wLvl = 1;
const isOn = k => (pw[k] || 0) > 0;
const building2 = () => mode === 'tower' || mode === 'compound';
const pwRoom = () => Object.keys(pw).filter(isOn).length < 2;   // new powers wait while two are already running

function randPower() {
  const opts = (mode === 'hunt' ? ['shield', 'magnet', 'double'] : Object.keys(PWR)).filter(k => k !== lastPw && !(k === 'bomb' && mode === 'furnish'));   // Home Hunt keeps to the three simplest
  return lastPw = opts[Math.floor(Math.random() * opts.length)];
}
function powerUp(k) {
  const P = PWR[k]; if (!P) return;
  const tip = PWR_TIP[k][mode] || PWR_TIP[k].any;
  FX[k](); gEvent('power'); callout(L(P.en, P.ar), P.c, 46, L(tip[0], tip[1]));
  punch = 0.06; redi.squash = 0.35; setMood('party', 90);
  for (let i = 0; i < 34; i++) scrSpark(W / 2, H * 0.4, [P.c, '#fff', '#ffd166'][i % 3], i % 3 ? 'confetti' : 'star', 11);
  if (k === 'bomb') { keyBomb(); return; }
  pw[k] = Math.min(P.dur * 2, (pw[k] || 0) + P.dur);
}
function keyBomb() {
  flash = 16; shake = 22; punch = 0.12;
  for (let i = 0; i < 50; i++) scrSpark(W / 2, H * 0.5, ['#ffd166', '#ff8a3d', '#fff', '#b58cff'][i % 4], i % 2 ? 'star' : 'confetti', 18);
  if (mode === 'maze') {
    for (const e of [...mz.foes]) if (!e.dead && Math.hypot(e.x - mz.x, e.y - mz.y) < MT * 8) mzHit(e, 99);
    for (const p of [...mz.pins]) if (Math.hypot(p.x - mz.x, p.y - mz.y) < MT * 8) mzPinHit(p, 99);
    if (mz.boss && !mz.boss.dead) hitBoss(mz.boss, 8);
  } else if (mode === 'hunt') {
    for (const g of ghosts) if (liveGhost(g)) popGhost(g);
    if (hz.boss && !hz.boss.dead) hitBoss(hz.boss, 2);
  } else {
    for (const g of ghosts) if (liveGhost(g)) popGhost(g);
    if (cur) cur.w = Math.min(maxW(), cur.w + 30);
  }
}

// ================= Combos =================
const RAMP = [
  { at: 5,  en: 'RAMPAGE!',     ar: 'لعب شديد!',     c: '#ff8a3d' },
  { at: 10, en: 'UNSTOPPABLE!', ar: 'محدش يوقفك!',   c: '#ff3d7f' },
  { at: 15, en: 'LEGENDARY!',   ar: 'أسطورة!',       c: '#b07bff' },
  { at: 25, en: 'SKY KING!',    ar: 'ملك السما!',    c: '#ffd166' },
];
const COMBO_TIME = 270;   // Key Maze: frames to keep a combo alive
let comboT = 0, comboPop = 0, comboShown = 0, calls = [];
const multOf = c => c >= 15 ? 5 : c >= 10 ? 4 : c >= 5 ? 3 : c >= 3 ? 2 : 1;
const ptsX = () => multOf(combo) * (isOn('double') ? 2 : 1);
const keysX = () => (combo >= 5 && building2() ? 2 : 1) * (isOn('double') ? 2 : 1);

function comboHit(sound) {
  comboPop = 1; comboT = COMBO_TIME; maxCombo = Math.max(maxCombo, combo); gEvent('xcombo', combo);
  if (sound) FX.combo(combo);
  const i = RAMP.findIndex(r => r.at === combo);
  if (i >= 0) rampage(i);
}
function rampage(i) {
  const R = RAMP[i], k = 5 * (i + 1);
  FX.rampage(i + 1); shake = Math.max(shake, 12); punch = 0.08; addKeys(k); keysRun += k;
  callout(L(R.en, R.ar), R.c, i === 1 ? 50 : 58, `${L('Points', 'النقط')} ×${multOf(combo)}  ·  +${k} 🔑`);
  if (i === 0) say('r_rampage');
  if (i >= 1) gainHeart(1);
  for (let j = 0; j < 46; j++) scrSpark(j % 2 ? 0 : W, H * (0.3 + Math.random() * 0.4), [R.c, '#fff', '#ffd166'][j % 3], j % 3 ? 'confetti' : 'star', 13);
}
/** Big slam-in words in the middle of the screen. */
function callout(text, color, size = 48, sub) { calls.push({ text, color, size, sub, t: 0, max: 86 }); if (calls.length > 2) calls.shift(); }
function scrSpark(x, y, color, type, pow = 8) {
  parts.push({ x, y, vx: (Math.random() - 0.5) * pow * 1.6, vy: -Math.random() * pow, life: 0, max: 45 + Math.random() * 30, color, type, size: 4 + Math.random() * 4, rot: Math.random() * 6, scr: true });
}

// ================= Goals: three small missions per level (or per stage in the endless games) =================
const GOAL = {
  t_floors: { k: 'max', n: l => 6 + l * 6,  en: n => `Build ${n} floors`,      ar: n => `ابني ${n} دور` },
  perfect:  { k: 'add', n: l => 2 + l * 2,  en: n => `${n} perfect drops`,     ar: n => `${n} نزلات مظبوطة` },
  cperf:    { k: 'add', n: l => 2 + l * 2,  en: n => `${n} perfect drops`,     ar: n => `${n} نزلات مظبوطة` },
  xcombo:   { k: 'max', n: l => 3 + l,      en: n => `Combo ×${n}`,            ar: n => `كومبو ×${n}` },
  ghost:    { k: 'add', n: l => 2 + l,      en: n => `Zap ${n} ghosts`,        ar: n => `اضرب ${n} أشباح` },
  gift:     { k: 'add', n: l => 1 + l,      en: n => `Catch ${n} gifts`,       ar: n => `امسك ${n} هدايا` },
  power:    { k: 'add', n: l => 1 + Math.floor(l / 3), en: n => n > 1 ? `Grab ${n} powers` : 'Grab a power', ar: n => n > 1 ? `خد ${n} قوى` : 'خد قوة' },
  pinata:   { k: 'add', n: () => 1,         en: () => 'Smash the piñata',      ar: () => 'كسّر البينياتا' },
  coin:     { k: 'add', n: l => 4 + l * 2,  en: n => `Collect ${n} coins`,     ar: n => `لمّ ${n} عملات` },
  crate:    { k: 'add', n: () => 1,         en: () => 'Open a weapon crate',   ar: () => 'افتح صندوق سلاح' },
  c_soldRun:{ k: 'max', n: l => 1 + l,      en: n => `Sell ${n} homes`,        ar: n => `بيع ${n} بيوت` },
  f_item:   { k: 'add', n: l => 4 + l * 8,  en: n => `Place ${n} items`,       ar: n => `حط ${n} حاجات` },
  f_fast:   { k: 'add', n: l => 2 + l * 4,  en: n => `${n} fast moves`,        ar: n => `${n} حركات سريعة` },
  f_gold:   { k: 'add', n: () => 1,         en: () => 'Catch a golden item',   ar: () => 'امسك حاجة دهب' },
  nohit:    { k: 'end', n: () => 1,         en: () => 'Take no damage',        ar: () => 'من غير ولا ضربة' },
  h_find:   { k: 'end', n: () => 1,         en: () => 'Finish the level',      ar: () => 'خلّص المرحلة' },
  h_all:    { k: 'end', n: () => 1,         en: () => 'Miss no star home',     ar: () => 'متفوّتش ولا بيت عليه نجمة' },
  h_safe:   { k: 'end', n: () => 1,         en: () => 'Dodge every ghost',     ar: () => 'ابعد عن كل الأشباح' },
  fast:     { k: 'end', n: () => 30,        en: n => `${n}s left at the end`,  ar: n => `خلّص وفاضل ${n} ث` },
};
const GOAL_POOL = {
  tower:    ['t_floors', 'perfect', 'xcombo', 'ghost', 'gift', 'power', 'pinata'],
  compound: ['c_soldRun', 'cperf', 'xcombo', 'ghost', 'gift', 'power', 'pinata'],
  furnish:  ['f_item', 'f_fast', 'xcombo', 'f_gold', 'power', 'pinata'],
  hunt:     ['h_find', 'h_all', 'h_safe'],   // always the same three, in this order
  maze:     ['ghost', 'coin', 'xcombo', 'power', 'pinata', 'nohit', 'fast'],
};
let goals = null, runStars = 0, clearS = null;
function newGoals(lv) {
  const pool = [...GOAL_POOL[mode]], list = [];
  if (building2() || mode === 'furnish') list.push(pool.shift());   // the first goal always follows the main job
  while (list.length < 3) list.push(pool.splice(mode === 'hunt' ? 0 : Math.floor(Math.random() * pool.length), 1)[0]);
  goals = { lv, hits: 0, t: 0, next: 0, list: list.map(id => { const G = GOAL[id]; return { id, n: G.n(Math.min(lv, 12)), p: 0, done: false, pop: 0 }; }) };
  // Endless games count "max" goals from where you already are.
  if (lv > 1) for (const g of goals.list) if (g.id === 't_floors') g.n = count() + 8 + lv * 2; else if (g.id === 'c_soldRun') g.n = sold + 2; else if (g.id === 'xcombo') g.n = Math.max(Math.min(12, g.n + 1), Math.min(60, combo + 4));
}
const goalText = g => { const G = GOAL[g.id]; return L(G.en(g.n), G.ar(g.n)); };
function gEvent(ev, v = 1) {
  if (!goals || state !== 'play') return;
  if (ev === 'hit') { goals.hits++; return; }
  for (const g of goals.list) {
    const G = GOAL[g.id]; if (g.id !== ev || g.done || G.k === 'end') continue;
    const np = Math.min(g.n, G.k === 'max' ? Math.max(g.p, v) : g.p + v);
    if (np > g.p) { g.p = np; g.pop = 1; }
    if (g.p >= g.n) goalDone(g);
  }
}
function goalDone(g) {
  g.done = true; g.pop = 2; runStars++; FX.goal();
  addKeys(5); keysRun += 5; addRunScore(200);
  addPop(W / 2, safeTop + 196, `⭐ ${goalText(g)}  +5 🔑`, '#ffd166', 18, true);
  for (let i = 0; i < 18; i++) scrSpark(W / 2, safeTop + 90, ['#ffd166', '#fff', '#5fe08a'][i % 3], 'star', 7);
  if (goals.list.every(x => x.done) && mode !== 'maze' && mode !== 'hunt') goals.next = 100;
}
function addRunScore(n) { if (mode === 'maze') mz.score += n; else if (mode === 'hunt') hz.score += n; else if (mode === 'furnish') fz.score += Math.round(n / 4); }
/** Key Maze and Home Hunt: the level is over. Score the stars and show the card. */
function levelClear(lv, nextName) {
  if (!goals) return;
  const won = { nohit: goals.hits === 0, h_safe: goals.hits === 0, h_find: true, h_all: mode === 'hunt' && hz.missed === 0, fast: mode === 'maze' && Math.ceil(mz.time / 60) >= GOAL.fast.n() };
  for (const g of goals.list) if (!g.done && won[g.id]) { g.done = true; g.p = g.n; runStars++; addRunScore(200); }
  const stars = goals.list.filter(g => g.done).length;
  clearS = { lv, stars, t: 0, nextName, list: goals.list };
  if (stars === 3) { addKeys(15); keysRun += 15; }
  if (mode !== 'hunt') homeHeart(stars === 3); else if (!hz.boss && goals.hits === 0) homeHeart(false);   // Home Hunt: dodge every ghost to win a heart back (a boss gives an extra one)
  const top = maxLevel(mode); if (lv + 1 > top) { store.set('kst-maxlv-' + mode, lv + 1); startLv[mode] = null; }
}

// ---------- Start from a level you already reached (checkpoints at the start of each world) ----------
const CHECK = { maze: 2 };
const startLv = { maze: null };
const maxLevel = m => Math.max(1, +(store.get('kst-maxlv-' + m) || 1));
const checkpoints = m => { const out = [], s = CHECK[m]; for (let l = 1; l <= maxLevel(m); l += s) out.push(l); return out; };
function startLevelOf(m) { if (!CHECK[m]) return 1; const c = checkpoints(m); return c.includes(startLv[m]) ? startLv[m] : c[c.length - 1]; }
function stepStart(m, d) { const c = checkpoints(m), i = c.indexOf(startLevelOf(m)); startLv[m] = c[(i + d + c.length) % c.length]; }

// ================= Loot (Key Maze) =================
let coinChain = 0, coinChainT = 0, coinCount = 0;
function mzDrop(x, y, k, p) { const a = Math.random() * 6.28, s = 2 + Math.random() * 3.4; mz.loot.push({ k, p, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0 }); }
/** What a defeated ghost leaves behind. */
function mzFoeLoot(e) {
  if (e.gold) { for (let i = 0; i < 7; i++) mzDrop(e.x, e.y, 'coin'); mzDrop(e.x, e.y, 'pw', randPower()); mzDrop(e.x, e.y, hearts < MAX_HEARTS ? 'heart' : 'crate'); return; }
  const r = Math.random();
  if (r < 0.10) mzDrop(e.x, e.y, 'crate');
  else if (r < 0.21 && pwRoom()) mzDrop(e.x, e.y, 'pw', randPower());
  else if (r < 0.28 && hearts < MAX_HEARTS) mzDrop(e.x, e.y, 'heart');
  else if (r < 0.37) mzDrop(e.x, e.y, 'clock');
  else if (r < 0.85) for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) mzDrop(e.x, e.y, 'coin');
}
function mzLootTick() {
  const m = mz;
  if (coinChainT > 0 && --coinChainT === 0) coinChain = 0;
  for (const o of m.loot) {
    o.t++;
    if (o.t < 30) { if (!mzWallAt(o.x + o.vx, o.y)) o.x += o.vx; else o.vx *= -0.6; if (!mzWallAt(o.x, o.y + o.vy)) o.y += o.vy; else o.vy *= -0.6; o.vx *= 0.9; o.vy *= 0.9; }
    const dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy) || 1;
    if (o.t > 14 && d < MT * (isOn('magnet') ? 6 : 1.2)) { const s = isOn('magnet') ? 7 : 4.2; o.x += dx / d * Math.min(s, d); o.y += dy / d * Math.min(s, d); }
    if (o.t > 10 && d < 24) { o.got = true; lootGet(o.k, o.p, o.x, o.y); }
    else if (o.t > 1500) o.got = true;
  }
  m.loot = m.loot.filter(o => !o.got);
}
/** Pick something up, in Key Maze or Home Hunt. */
function lootGet(k, p, x, y) {
  redi.squash = Math.max(redi.squash, 0.2);
  if (k === 'coin') {
    const pts = 25 * ptsX(), n = (++coinCount % 3 ? 0 : 1) + (isOn('double') ? 1 : 0);   // every third coin is also a key
    FX.coin(coinChain++); coinChainT = 50; addRunScore(pts); if (n) { addKeys(n); keysRun += n; } gEvent('coin');
    addPop(x, y - 22, `+${pts}`, '#ffd166', 16); for (let i = 0; i < 6; i++) spark(x, y, '#ffd166', 'star');
  } else if (k === 'heart') gainHeart(1);
  else if (k === 'clock') { mz.time += 15 * 60; FX.power(); addPop(x, y - 30, '+15 ⏰', '#7fd3ff', 22); }
  else if (k === 'crate') weaponUp();
  else if (k === 'pw') powerUp(p);
}
function weaponUp() {
  FX.crate(); gEvent('crate'); setMood('party', 60);
  const mine = weapon && weapon === myWeapon();   // the weapon chosen in the shop stays and only gets stronger
  if (mine && wLvl === 3) { addKeys(10); keysRun += 10; FX.coins(5); callout('+10 🔑', '#6cf08a', 40, L(weapon.en + ' is at its best', weapon.ar + ' في أقوى حالاته')); return; }
  if (weapon && wLvl < 3 && (mine || Math.random() < 0.6)) wLvl++;
  else { const o = weaponPool().filter(w => w !== weapon); weapon = o[Math.floor(Math.random() * o.length)]; }
  callout(`${L(weapon.en, weapon.ar)}`, weapon.color, 36, L(`Level ${wLvl}${wLvl === 3 ? ' MAX' : ''}  ·  ${weapon.d[0]}`, `مستوى ${wLvl}  ·  ${weapon.d[1]}`));
}
/** Weapon stats at the current weapon level. */
const lvWeapon = w => wLvl === 1 ? w : { ...w, cd: w.cd * (1 - 0.17 * (wLvl - 1)), dmg: w.dmg * (1 + 0.35 * (wLvl - 1)), rng: w.rng * (1 + 0.08 * (wLvl - 1)) };

// ================= Piñatas: a different way to smash one in every game but Home Hunt =================
function pinBurstFx(x, y, scr) {
  FX.burst(); shake = Math.max(shake, 14); punch = 0.09; flash = 6; gEvent('pinata'); setMood('party', 120);
  const cols = ['#ff3d7f', '#ffd166', '#3fa9ff', '#5fe08a', '#b07bff', '#fff'];
  for (let i = 0; i < 70; i++) if (scr) scrSpark(x, y, cols[i % 6], i % 4 ? 'confetti' : 'star', 14); else spark(x, y, cols[i % 6], i % 4 ? 'confetti' : 'star');
  callout(L('PIÑATA!', 'بينياتا!'), '#ff3d7f', 54, L('Grab the prizes!', 'لمّ الهدايا!'));
}
// Key Maze: KWREDi's weapon and dash break it open.
function mzPinHit(p, dmg) {
  if (p.dead) return; p.hp -= dmg; p.hit = 10; FX.bop(p.max - Math.max(0, p.hp)); for (let i = 0; i < 6; i++) spark(p.x, p.y - 10, ['#ff3d7f', '#ffd166', '#3fa9ff'][i % 3], 'confetti');
  if (p.hp > 0) return;
  p.dead = true; pinBurstFx(p.x, p.y - 10); mz.score += 300 * ptsX();
  for (let i = 0; i < 8; i++) mzDrop(p.x, p.y, 'coin');
  mzDrop(p.x, p.y, 'pw', randPower()); mzDrop(p.x, p.y, Math.random() < 0.5 && hearts < MAX_HEARTS ? 'heart' : 'crate');
}
/** Something pops out and falls (Home Hunt). */
function huntDrop(x, y, kind, p) { hz.items.push({ kind, p, home: -1, x, x0: x, dx: (Math.random() - 0.5) * 2.6, y, vy: -3.2 - Math.random() * 3, g: 0.15, t: 0, ph: Math.random() * 6, loot: true }); }
// Sky Tower and Compound: it floats by, tap it four times.
let skyPin = null, skyPinT = 0;
function updateSkyPin() {
  if (!skyPin) { if (cur && !building && --skyPinT <= 0) { skyPin = { x: -50, y: safeTop + 250, hp: 4, t: 0, hit: 0 }; FX.gold(); say('r_pinata'); toast(L('A piñata! Smash it!', 'بينياتا! كسّرها!'), '🎉', T(L('Click it 4 times, or press F', 'دوس عليها ٤ مرات أو F'), L('Tap it 4 times', 'دوس عليها ٤ مرات'))); } return; }
  const p = skyPin; p.t++; if (p.hit > 0) p.hit--;
  const gone = p.t > 840, tx = gone ? W + 90 : W / 2 + Math.sin(p.t * 0.016) * 150;
  p.x += (tx - p.x) * (gone ? 0.03 : 0.05); p.y = safeTop + 250 + Math.sin(p.t * 0.05) * 10;
  if (p.x > W + 70) { skyPin = null; skyPinT = 60 * 40; }
}
const skyPinAt = pt => !!skyPin && Math.hypot(skyPin.x - pt.x, skyPin.y - pt.y) < 54;
function hitSkyPin() {
  const p = skyPin; if (!p) return false;
  p.hp--; p.hit = 10; FX.bop(4 - p.hp); for (let i = 0; i < 10; i++) scrSpark(p.x, p.y, ['#ff3d7f', '#ffd166', '#3fa9ff'][i % 3], 'confetti', 7);
  if (p.hp > 0) return true;
  pinBurstFx(p.x, p.y, true); const k = 12 * keysX(); addKeys(k); keysRun += k; addPop(p.x, p.y + 60, `+${k} 🔑`, '#6cf08a', 26, true);
  skyPin = null; skyPinT = 60 * 45; powerUp(randPower()); return true;
}
// Home Setup: swipe any way you like, as fast as you can.
function furnishPinBop() {
  const p = fz.pin; p.hp--; p.hit = 10; FX.bop(p.max - p.hp); redi.squash = 0.3; shake = Math.max(shake, 4);
  const y = B.hub.y + 60; for (let i = 0; i < 10; i++) scrSpark(W / 2, y, ['#ff3d7f', '#ffd166', '#3fa9ff'][i % 3], 'confetti', 8);
  if (p.hp > 0) return;
  fz.pin = null; fz.wait = 50; pinBurstFx(W / 2, y, true); const k = 12 * keysX(), pts = 60 * ptsX(); addKeys(k); keysRun += k; fz.score += pts;
  addPop(W / 2, y + 70, `+${pts}  ·  +${k} 🔑`, '#ffd166', 22, true); powerUp(randPower());
}

// ================= Every frame while playing =================
function arcReset() {
  pw = {}; wLvl = 1; comboT = 0; comboPop = 0; comboShown = 0; calls = []; goals = null; runStars = 0; clearS = null; coinChain = 0; xpAnim = null;
  skyPin = null; skyPinT = 60 * 28; boostNow = store.get('kst-boost') || null; if (boostNow) store.set('kst-boost', '');
  if (mode !== 'maze' && mode !== 'hunt') newGoals(1);
}
function updateArcade() {
  boardTick();
  for (const c of calls) c.t++; calls = calls.filter(c => c.t < c.max);
  comboPop *= 0.86;
  if (comboShown !== combo) { if (combo === 0 && comboShown >= 3) FX.comboLost(); comboShown = combo; }
  if (clearS) { const i = [26, 46, 66].indexOf(++clearS.t); clearS.stars = clearS.list.filter(g => g.done).length; if (i >= 0 && i < clearS.stars) { FX.star(i); punch = 0.03; } if (clearS.t > 178) clearS = null; }
  if (death || drawerS) return;
  if (boostNow) { const k = boostNow; boostNow = null; powerUp(k); } else if (boostQ.length && frames % 40 === 0 && pwRoom()) powerUp(boostQ.shift());
  for (const k in pw) if (pw[k] > 0) { pw[k]--; if (pw[k] > 0 && pw[k] <= 120 && pw[k] % 40 === 0) FX.tick(0); }
  if (mode === 'maze' && combo > 0 && !mz.won && --comboT <= 0) combo = 0;
  if (hearts === 1 && frames % 66 === 0) FX.heartbeat();
  if (building2()) updateSkyPin();
  if (goals) {
    goals.t++; for (const g of goals.list) g.pop *= 0.9;
    if (goals.next > 0 && --goals.next === 0) {
      const lv = goals.lv + 1; addKeys(15); keysRun += 15; gainHeart(1);
      callout(L('ALL GOALS!', 'كل الأهداف!'), '#5fe08a', 50, L(`+15 🔑 +1 ❤️  ·  Stage ${lv}`, `+١٥ 🔑 +١ ❤️  ·  مرحلة ${lv}`)); FX.fanfare(); newGoals(lv);
    }
  }
}

// ================= Player level and prize boxes =================
let plv = null, xpAnim = null, boxS = null;
function player() {
  if (!plv) { try { plv = JSON.parse(store.get('kst-plv') || 'null'); } catch (e) {} if (!plv || !(plv.lv >= 1)) plv = { lv: 1, xp: 0, boxes: 0 }; }
  return plv;
}
const savePlayer = () => store.set('kst-plv', JSON.stringify(plv));
const xpNeed = lv => 70 + lv * 45;
function runXp() {
  const s = score(), base = mode === 'tower' ? s * 6 : mode === 'compound' ? s * 26 : mode === 'furnish' ? s / 70 : s / 24;
  return Math.round(Math.min(420, base) + runStars * 20 + Math.min(maxCombo, 25) * 3 + 10);
}
/** Bank the XP at once (so quitting never loses it) and let the results screen animate it. */
function bankXp() {
  const P = player(), gain = runXp();
  xpAnim = { lv: P.lv, xp: P.xp, left: gain, gain, ups: 0 };
  P.xp += gain; while (P.xp >= xpNeed(P.lv)) { P.xp -= xpNeed(P.lv); P.lv++; P.boxes++; }
  savePlayer();
}
function xpTick() {
  const a = xpAnim; if (!a || a.left <= 0 || overTimer < 80) return;
  const st = Math.min(a.left, Math.max(1, Math.ceil(a.gain / 70))); a.left -= st; a.xp += st;
  if (overTimer % 3 === 0) FX.xp(Math.min(1, a.xp / xpNeed(a.lv)));
  if (a.xp >= xpNeed(a.lv)) { a.xp -= xpNeed(a.lv); a.lv++; a.ups++; FX.fanfare(); say('r_level', true); for (let i = 0; i < 50; i++) scrSpark(W / 2, H * 0.55, ['#ffd166', '#fff', RED_A, '#5fe08a'][i % 4], i % 3 ? 'confetti' : 'star', 15); }
}
function openBox() {
  if (player().boxes <= 0 || boxS) return;
  boxS = { hp: 3, t: 0, shake: 0, open: 0, prize: null }; FX.whoosh(); say('r_box', true);
}
function rollPrize() {
  const left = forSale().filter(g => !isMine(g) && g.cost <= 250), r = Math.random();
  if (left.length && r < 0.2) { const g = left[Math.floor(Math.random() * left.length)]; owned.add(g.id); saveOwned(); useGood(g, g.x ? 'x' : 'n', true); collectCheck(); return { k: 'good', id: g.id, en: g.it.en, ar: g.it.ar, sub: ['New in your collection!', 'جديد في مجموعتك!'] }; }
  if (r < 0.34) { const b = BOOSTS[Math.floor(Math.random() * BOOSTS.length)]; addBoost(b.k); return { k: 'good', id: 'b:' + b.k, en: b.en, ar: b.ar, sub: ['Ready for your next game', 'جاهز للجيم الجاي'] }; }
  if (r < 0.5) { const p = randPower(); store.set('kst-boost', p); return { k: 'pw', p, en: PWR[p].en, ar: PWR[p].ar, sub: ['Starts your next game!', 'هيبدأ معاك الجيم الجاي!'] }; }
  const n = Math.random() < 0.12 ? 150 : 30 + Math.floor(Math.random() * 9) * 5; addKeys(n, true);
  return { k: 'keys', n, en: `+${n} 🔑`, ar: `+${n} 🔑`, sub: n === 150 ? ['JACKPOT!', 'جاكبوت!'] : ['Spend them in the shop', 'اصرفهم في المحل'] };
}
function boxTap() {
  const b = boxS;
  if (b.open) { if (b.open > 55) { boxS = null; FX.release(); if (player().boxes > 0) openBox(); } return; }
  if (b.t < 14) return;
  b.hp--; b.shake = 1;
  if (b.hp > 0) { FX.boxShake(3 - b.hp); return; }
  player().boxes--; savePlayer(); b.prize = rollPrize(); b.open = 1; FX.boxOpen(); setMood('party', 140);
  for (let i = 0; i < 80; i++) scrSpark(W / 2, H * 0.5, ['#ffd166', '#fff', RED_A, '#5fe08a', '#3fa9ff'][i % 5], i % 3 ? 'confetti' : 'star', 17);
}
function updateBox() { const b = boxS; if (!b) return; b.t++; b.shake *= 0.9; if (b.open) b.open++; }

/** "So close" line for the results screen. */
function nearMiss() {
  const s = score(), gap = best - s;
  if (newRecord || best <= 0 || gap <= 0 || gap > Math.max(3, best * 0.3)) return null;
  return mode === 'tower' ? L(`So close! ${gap} more to beat your record`, `قربت! فاضل ${gap} وتكسر رقمك`) : mode === 'compound' ? L(`So close! ${gap} more to beat your record`, `قربت! فاضل ${gap} وتكسر رقمك`) : L(`So close! ${gap} points from your record`, `قربت! ${gap} نقطة من رقمك`);
}

// ================= Golden ghosts: rare, tougher to miss, worth a fortune =================
let goldGap = 0;
/** About one ghost in twelve is golden, and never two in a row. */
function goldLuck() { if (--goldGap > 0 || Math.random() > 0.09) return false; goldGap = 6; return true; }
function goldCry(g) { if (!g || !g.gold) return; FX.gold(); say('r_gold', true); callout(L('GOLDEN GHOST!', 'شبح دهبي!'), '#ffd166', 38, L('Catch it for a big prize', 'امسكه وخد جايزة كبيرة')); }
