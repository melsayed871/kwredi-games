// KWREDi Games: hearts. One set of rules for all five games, so losing or winning a heart always looks and works the same.
//   - You start with 5. Extra hearts (up to 8) wait behind a gold badge.
//   - Losing one always shows "-1", breaks that heart on the panel, and keeps KWREDi safe while he blinks.
//   - Winning one sends a heart flying to the panel. When you are already full it becomes keys.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

const START_HEARTS = 5, MAX_HEARTS = 8;
const HURT_SAFE = 110;   // frames after a lost heart when nothing can take another one
let hurtT = 0, heartFly = [], heartLost = [], heartPop = [];
function heartsReset() { hearts = START_HEARTS; hurtT = 0; heartFly = []; heartLost = []; heartPop = []; }

/** Where KWREDi is on the screen: his middle, and his feet. */
function rediAt() {
  if (mode === 'furnish') return { x: B.hub.x + B.hub.w / 2, y: B.hub.y + 70, foot: B.hub.y + B.hub.h - 22 };
  if (mode === 'hunt') return { x: redi.x, y: huntFoot() - 60, foot: huntFoot() };
  if (mode === 'maze') return { x: mz.x - mz.camX, y: mz.y - mz.camY, foot: mz.y - mz.camY + 40 };
  return { x: redi.x, y: redi.y - camY - 40, foot: redi.y - camY };
}
/** Where heart number `i` sits on the panel. Number 6 and up share the gold badge. */
const heartAt = i => ({ x: i < START_HEARTS ? W - 145 + i * 22 : W - 32, y: safeTop + 32 });
const heartPopAt = (p, up) => [Math.max(70, Math.min(W - 70, p.x)), Math.max(safeTop + 190, Math.min(H - 60, p.y - up))];

/** Win hearts. Returns false when they were already full (then they turn into keys). */
function gainHeart(n = 1) {
  const add = Math.max(0, Math.min(n, MAX_HEARTS - hearts)), p = rediAt(), k = (n - add) * 3, [px, py] = heartPopAt(p, 50);
  for (let i = 0; i < add; i++) heartFly.push({ slot: hearts + i, x: p.x, y: p.y, t: -i * 9 });
  hearts += add;
  if (add) { FX.heart(); addPop(px, py, L(`+${add} ❤️`, `+${add} ❤️`), '#ff5a6e', 26, true); }
  if (k) { addKeys(k); keysRun += k; FX.key(); addPop(px, py, L(`Hearts full! +${k} 🔑`, `القلوب كاملة! +${k} 🔑`), '#6cf08a', 18, true); }
  return add > 0;
}
/** A finished home or level gives a heart back. A perfect one can take you above the first five. */
const homeHeart = perfect => (perfect || hearts < START_HEARTS) && gainHeart(1);

/**
 * Lose one heart: the only place it happens. Returns false if KWREDi is still safe from the last hit.
 * `why` is a short word for the pop-up. With `later`, the game ends the run by itself when the last heart goes.
 */
function loseHeart(type, why, later) {
  if (state !== 'play' || death || hurtT > 0 || hearts <= 0) return false;
  const p = rediAt(), [px, py] = heartPopAt(p, 46);
  hearts--; hurtT = HURT_SAFE; combo = 0; gEvent('hit');
  heartFly = heartFly.filter(f => f.slot < hearts); heartLost.push({ slot: hearts, t: 0 });
  FX.heartLost(); shake = Math.max(shake, 12); punch = 0.05; redi.squash = 0.4; setMood('scared', 70);
  addPop(px, py, `${why ? why + ' ' : ''}${L('-1', '-١')} ❤️`, '#ff5a6e', 28, true);
  if (hearts === 0 && saverUse()) return true;   // a Second Chance from the shop
  if (hearts === 0) { if (!later) killRedi(type, p.x, p.foot); }
  else if (hearts === 1) callout(L('LAST HEART!', 'آخر قلب!'), '#ff3045', 44, L('Careful now!', 'خلي بالك!'));
  return true;
}
/** KWREDi blinks while he is safe. */
const hurtBlink = () => hurtT > 0 && Math.floor(hurtT / 7) % 2 === 1 ? 0.35 : 1;

function heartTick() {
  if (hurtT > 0 && !drawerS) hurtT--;
  for (const f of heartFly) if (++f.t === 26) { heartPop[f.slot] = 1; FX.tick(8); }
  heartFly = heartFly.filter(f => f.t < 26);
  for (const b of heartLost) b.t++; heartLost = heartLost.filter(b => b.t < 46);
  for (let i = 0; i < heartPop.length; i++) if (heartPop[i]) heartPop[i] = heartPop[i] < 0.03 ? 0 : heartPop[i] * 0.88;
}

// ================= The panel =================
function drawHearts() {
  const coming = i => heartFly.some(f => f.slot === i), hurt = heartLost.some(b => b.t < 22) ? Math.sin(frames * 1.5) * 2.5 : 0, beat = hearts === 1 ? 1 + Math.max(0, Math.sin(frames * 0.19)) * 0.3 : 1;
  for (let i = 0; i < START_HEARTS; i++) { const a = heartAt(i); heart(a.x + hurt, a.y, 1.04 * (i === 0 ? beat : 1) * (1 + (heartPop[i] || 0) * 0.55), i < hearts && !coming(i)); }
  let extra = 0, pop = 0; for (let i = START_HEARTS; i < hearts; i++) if (!coming(i)) { extra++; pop = Math.max(pop, heartPop[i] || 0); }
  if (extra) { const a = heartAt(START_HEARTS), s = 1 + pop * 0.4; ctx.save(); ctx.translate(a.x, a.y - 1); ctx.scale(s, s); ctx.fillStyle = '#b97a00'; roundRect(-13, -8, 26, 20, 10); ctx.fill(); ctx.fillStyle = '#ffc83d'; roundRect(-13, -10, 26, 20, 10); ctx.fill(); txt(`+${extra}`, 0, 0.5, 13, '#5c3a00', 'center', false, 700); ctx.restore(); }
  for (const b of heartLost) {   // it flashes, then falls apart in two halves
    const a = heartAt(b.slot);
    if (b.t < 7) { ctx.save(); ctx.globalAlpha = 1 - b.t / 9; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(a.x, a.y - 2, 8 + b.t * 3.4, 0, 7); ctx.fill(); ctx.restore(); }
    const k = b.t / 46;
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(a.x + sd * (3 + k * 16), a.y - Math.sin(Math.min(1, k * 2.2) * Math.PI) * 10 + k * k * 64); ctx.rotate(sd * k * 1.5); ctx.scale(1.45, 1.45);
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-2.5, -8); ctx.lineTo(2.5, -3); ctx.lineTo(-1.5, 2); ctx.lineTo(0, 12); ctx.lineTo(sd * 22, 12); ctx.lineTo(sd * 22, -20); ctx.closePath(); ctx.clip();
      heart(0, 0, 1, true); ctx.restore();
    }
  }
  for (const f of heartFly) {
    if (f.t < 0) continue;
    const k = f.t / 26, e = k * k * (3 - 2 * k), a = heartAt(f.slot), x = f.x + (a.x - f.x) * e, y = f.y + (a.y - f.y) * e - Math.sin(k * Math.PI) * 40;
    ctx.save(); ctx.shadowColor = '#ff5a6e'; ctx.shadowBlur = 16; heart(x, y, 2.3 - 1.2 * e, true); ctx.restore();
  }
}
/** One soft red glow when a heart goes. It fades once and never flashes. */
function drawHurtGlow() {
  const k = (hurtT - (HURT_SAFE - 38)) / 38; if (k <= 0) return;
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, H * 0.62); g.addColorStop(0, 'rgba(255,30,55,0)'); g.addColorStop(1, `rgba(255,30,55,${0.6 * k})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
