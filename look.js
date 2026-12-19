// KWREDi Games: the 3D interface. Buttons that press and spring back, the game carousel, the HUD, results and prize box.
// Loaded before the game script in index.html and shares its globals; nothing here runs until the game calls it.
'use strict';

// ================= Touch feel: press on finger down, act on finger up, spring back =================
let hold = null, sprung = null;
const para = { x: 0, y: 0 };
let carPos = null, carV = 0, spin = 0, spinV = 0, scoreShown = 0, scorePop = 0, barShown = 0;

/** True while taps belong to menus, not to the game itself. */
const uiMode = () => state !== 'play' || paused || !!boxS || !!howS;
function holdStart(pt, e) {
  hold = { id: e.pointerId, pt, now: pt, f: frames, off: false, drag: null, x0: pt.x, car0: carPos, lx: pt.x };
  if (anyButtonAt(pt)) FX.press();
}
function holdMove(pt) {
  const h = hold, dx = pt.x - h.x0, dy = pt.y - h.pt.y;
  if (state === 'title' && !missionsOpen && !boxS && !howS && !h.drag && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
    if (Math.abs(h.pt.y - (B.card.y + B.card.h / 2)) < B.card.h / 2 + 14) h.drag = 'car'; else if (inRect(h.pt, B.redi)) h.drag = 'spin';
  }
  if (h.drag === 'car') { carPos = h.car0 - dx / 170; carV = (h.lx - pt.x) / 170; }
  else if (h.drag === 'spin') { spinV = (pt.x - h.lx) * 0.016; spin += spinV; }
  h.lx = pt.x; h.now = pt;
  if (Math.hypot(dx, dy) > 30) h.off = true;
}
function holdEnd() {
  const h = hold; hold = null;
  if (h.drag === 'car') { const n = GAMES.length, t = Math.round(carPos + Math.max(-0.6, Math.min(0.6, carV * 6))); const i = ((t % n) + n) % n; if (i !== gIdx) { setGame(i); FX.swish(carV >= 0 ? 1 : -1); redi.squash = 0.2; } return; }
  if (h.drag === 'spin') { if (Math.abs(spinV) > 0.05) { FX.whoosh(); setMood('party', 90); } return; }
  if (h.off) return;
  sprung = { pt: h.pt, f: frames };
  uiTap(h.pt);
}
function uiTap(pt) {
  if (howS) { howTap(pt); return; }
  if (boxS) { boxTap(); return; }
  if (state !== 'play') tapMenu(pt); else tapPlay(pt);
}
/** Press a button from the keyboard: it dips and springs like a real tap. */
function springBtn(b) { sprung = { pt: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, f: frames }; }
function anyButtonAt(pt) {
  if (boxS) return false;
  const on = state === 'title' ? (missionsOpen ? ['mgo'] : ['play', 'skin', 'sprev', 'snext', 'gprev', 'gnext', 'dprev', 'dnext', 'lang', 'snd', 'mus', 'xmas', 'style', 'how', 'daily', 'box', 'board', 'card']) : state === 'over' ? ['again', 'change', 'share', 'rank'] : paused ? ['resume', 'pshare', 'psnd', 'pmus', 'pvib', 'quit'] : ['pause', 'cam'];
  return on.some(k => B[k] && inRect(pt, B[k])) || !!howS;
}
/** How far a button is pushed in: 1 while held, then a springy overshoot below 0 on release. */
function pressK(b) {
  if (hold && !hold.off && !hold.drag && inRect(hold.pt, b)) return Math.min(1, (frames - hold.f + 1) / 3);
  if (sprung && inRect(sprung.pt, b)) { const k = (frames - sprung.f) / 22; if (k >= 0 && k < 1) return Math.cos(k * Math.PI * 2.4) * (1 - k) * (1 - k); }
  return 0;
}
const hoverK = b => !TOUCH && !hold && inRect(pointer, b) ? 1 : 0;

// ================= Buttons =================
/** A thick, rounded 3D body. Calls face(cx, cy) to draw what is on top. */
function body3d(b, r, c1, c2, edge, depth, face, o = {}) {
  const p = pressK(b), hv = hoverK(b), cx = b.x + b.w / 2, cy = b.y + b.h / 2, px = STYLE === 'pixel';
  const dp = Math.max(1, depth * (1 - p * 0.82) + hv * 1.5), up = depth - dp, sc = (o.scale || 1) * (1 + hv * 0.015 - p * 0.025);
  ctx.save(); ctx.globalAlpha *= o.alpha ?? 1;
  ctx.translate(cx, cy); ctx.scale(sc, sc);
  if (p > 0 && hold) ctx.rotate(Math.max(-0.5, Math.min(0.5, (hold.pt.x - cx) / b.w)) * 0.05 * p);   // leans toward the finger
  ctx.translate(-cx, -cy);
  // shadow on the floor, then the side wall, then the face
  ctx.fillStyle = `rgba(0,0,0,${0.26 - p * 0.08})`; roundRect(b.x + 3, b.y + depth + 5, b.w - 6, b.h - 2, r); ctx.fill();
  if (!px) { ctx.fillStyle = 'rgba(0,0,0,.12)'; roundRect(b.x - 2, b.y + depth + 7, b.w + 4, b.h, r); ctx.fill(); }
  const eg = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0); eg.addColorStop(0, edge); eg.addColorStop(0.5, shade(edge, 0.16)); eg.addColorStop(1, edge);
  ctx.fillStyle = edge[0] === '#' ? eg : edge; roundRect(b.x, b.y + up + dp * 0.5, b.w, b.h + dp * 0.5, r); ctx.fill(); roundRect(b.x, b.y + depth, b.w, b.h, r); ctx.fill();
  ctx.translate(0, up);
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; roundRect(b.x, b.y, b.w, b.h, r); ctx.fill();
  ctx.save(); roundRect(b.x, b.y, b.w, b.h, r); ctx.clip();
  const gl = ctx.createLinearGradient(0, b.y, 0, b.y + b.h * 0.55); gl.addColorStop(0, `rgba(255,255,255,${o.gloss ?? 0.38})`); gl.addColorStop(1, 'rgba(255,255,255,.04)');
  ctx.fillStyle = gl; roundRect(b.x + 4, b.y + 3, b.w - 8, b.h * 0.5, Math.max(3, r - 4)); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(b.x, b.y + b.h - 4, b.w, 4);
  if (o.shine) { const sx = b.x - 90 + ((frames * 4.2) % (b.w + 460)); ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.beginPath(); ctx.moveTo(sx, b.y); ctx.lineTo(sx + 36, b.y); ctx.lineTo(sx + 6, b.y + b.h); ctx.lineTo(sx - 30, b.y + b.h); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; roundRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, r); ctx.stroke();
  face(cx, cy); ctx.restore();
}
// The main call to action.
function bigBtn(b, label, c1, c2, opts = {}) {
  const pulse = opts.pulse ? 1 + Math.sin(frames * 0.1) * 0.022 : 1;
  body3d(b, Math.min(b.h / 2, 30), c1, c2, opts.edge || RED_D, opts.depth ?? 10, (cx, cy) => {
    const s = opts.size || 26; fitTxt(label, cx, cy + 3, s, b.w - 26, 'rgba(70,0,8,.55)'); fitTxt(label, cx, cy + 1, s, b.w - 26, '#fff');
  }, { scale: pulse, alpha: opts.alpha, shine: opts.pulse });
}
// Menus, toggles and the skin picker.
function glassBtn(b, label, opts = {}) {
  const on = opts.active;
  body3d(b, opts.r ?? Math.min(b.h / 2, 18), on ? '#ffffff' : '#5c5f78', on ? '#e6e8f1' : '#34364a', on ? '#a9adc2' : '#191a27', opts.depth ?? 6,
    (cx, cy) => fitTxt(label, cx, cy + 1, opts.size || 17, b.w - 14, opts.color || (on ? CHAR : '#fff'), 'center', false, 600), { alpha: opts.alpha, gloss: on ? 0.6 : 0.2 });
}
// Round icon buttons for the top bar.
function iconBtn(b, icon, on = true) {
  body3d(b, b.h / 2, on ? '#ffffff' : '#5c5f78', on ? '#dfe2ee' : '#34364a', on ? '#a2a7c0' : '#191a27', 5, (cx, cy) => {
    ctx.save(); ctx.translate(cx, cy); const rr = b.h / 2, ink = on ? CHAR : 'rgba(255,255,255,.75)';
    if (icon === 'snd') {
      ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -4); ctx.lineTo(2, -9); ctx.lineTo(2, 9); ctx.lineTo(-4, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
      if (on) { ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(3, 0, 6, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(3, 0, 10.5, -0.9, 0.9); ctx.stroke(); }
    } else if (icon === 'mus') {
      ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 2.4; if (on) ctx.rotate(Math.sin(frames * 0.12) * 0.12);
      ctx.beginPath(); ctx.ellipse(-5, 6, 4, 3.2, -0.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(6, 3, 4, 3.2, -0.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1.6, 5); ctx.lineTo(-1.6, -9); ctx.lineTo(9.4, -12); ctx.lineTo(9.4, 2); ctx.stroke();
      ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-1.6, -8); ctx.lineTo(9.4, -11); ctx.stroke();
    } else txt(icon, 0, 1, icon === '‹' || icon === '›' ? 28 : 19, ink, 'center', false, 700);
    if (!on) { ctx.strokeStyle = '#ff6b7a'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-rr * 0.5, rr * 0.5); ctx.lineTo(rr * 0.5, -rr * 0.5); ctx.stroke(); }
    ctx.restore();
  }, { gloss: on ? 0.7 : 0.2 });
}
// Sunset-gradient share button (Instagram colours).
function igBtn(b, label, size = 17) {
  body3d(b, Math.min(b.h / 2, 24), 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', '#5a1a78', 8, (cx, cy) => {
    const g = ctx.createLinearGradient(b.x, b.y + b.h, b.x + b.w, b.y); g.addColorStop(0, '#feda75'); g.addColorStop(0.25, '#fa7e1e'); g.addColorStop(0.5, '#d62976'); g.addColorStop(0.75, '#962fbf'); g.addColorStop(1, '#4f5bd5');
    ctx.fillStyle = g; roundRect(b.x, b.y, b.w, b.h, Math.min(b.h / 2, 24)); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; roundRect(b.x + 5, b.y + 3, b.w - 10, b.h * 0.42, 18); ctx.fill();
    fitTxt(label, cx, cy + 1, size, b.w - 16, '#fff');
  });
}
function textW(s, size, weight = 700) { ctx.font = `${fw(weight)} ${size}px ${FONT}`; return String(s).split(ICON_SPLIT).reduce((a, t, i) => a + (i % 2 ? size * 1.2 : t ? ctx.measureText(t).width : 0), 0); }
/** Text that shrinks to stay inside `max` pixels. */
function fitTxt(s, x, y, size, max, color, align = 'center', outline = false, weight = 700) { const w = textW(s, size, weight); txt(s, x, y, w > max ? Math.max(8, size * max / w) : size, color, align, outline, weight); }
/** A raised dark panel for the HUD. */
function panel3d(x, y, w, h, r = 18) {
  ctx.fillStyle = 'rgba(6,6,14,.55)'; roundRect(x, y + 5, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(74,76,100,.9)'); g.addColorStop(1, 'rgba(30,31,46,.9)'); ctx.fillStyle = g; roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.2; roundRect(x + 0.6, y + 0.6, w - 1.2, h - 1.2, r); ctx.stroke();
}

// ================= Powers, coins, crates and piñatas =================
function pwIcon(k, s) {
  ctx.save(); ctx.scale(s / 24, s / 24); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  if (k === 'shield') { ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, -7); ctx.quadraticCurveTo(9, 6, 0, 11); ctx.quadraticCurveTo(-9, 6, -9, -7); ctx.closePath(); ctx.fill(); ctx.fillStyle = PWR.shield.d; star(0, 0, 6, 5); }
  else if (k === 'magnet') { ctx.lineWidth = 6; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-7, -9); ctx.lineTo(-7, 1); ctx.arc(0, 1, 7, Math.PI, 0, true); ctx.lineTo(7, -9); ctx.stroke(); ctx.strokeStyle = PWR.magnet.d; ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(-7, -5.5); ctx.moveTo(7, -10); ctx.lineTo(7, -5.5); ctx.stroke(); }
  else if (k === 'freeze') { ctx.lineWidth = 2.6; for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 10); for (const d of [-1, 1]) { ctx.moveTo(-3.4, d * 9); ctx.lineTo(0, d * 5.6); ctx.lineTo(3.4, d * 9); } ctx.stroke(); ctx.restore(); } }
  else if (k === 'double') { ctx.font = `700 19px ${FONT_STD}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('×2', 0, 1); ctx.textBaseline = 'alphabetic'; }
  else if (k === 'turbo') { ctx.beginPath(); ctx.moveTo(3, -12); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2); ctx.lineTo(-3, 12); ctx.lineTo(8, -3); ctx.lineTo(1, -3); ctx.closePath(); ctx.fill(); }
  else if (k === 'bomb') { ctx.fillStyle = '#2b2140'; ctx.beginPath(); ctx.arc(-1, 3, 8.5, 0, 7); ctx.fill(); ctx.fillRect(1.5, -8, 5, 5); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, -8); ctx.quadraticCurveTo(6, -13, 10, -11); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(-4, 0, 2.4, 0, 7); ctx.fill(); }
  ctx.restore();
}
/** A glossy power ball. `left` (0..1) draws a timer ring around it. */
function drawOrb(k, x, y, r, left) {
  const P = PWR[k];
  ctx.save(); ctx.translate(x, y);
  if (left === undefined) { const gl = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.9); gl.addColorStop(0, P.c); gl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = 0.4 + 0.15 * Math.sin(frames * 0.15); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.fillStyle = P.d; ctx.beginPath(); ctx.arc(0, r * 0.14, r, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.05); g.addColorStop(0, '#fff'); g.addColorStop(0.28, P.c); g.addColorStop(1, P.d);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  pwIcon(k, r * 1.25);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.58, r * 0.36, r * 0.16, -0.5, 0, 7); ctx.fill();
  if (left !== undefined) { ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(0, 0, r + 3, 0, 7); ctx.stroke(); ctx.strokeStyle = left < 0.25 && frames % 16 < 8 ? '#fff' : P.c; ctx.beginPath(); ctx.arc(0, 0, r + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left)); ctx.stroke(); }
  ctx.restore();
}
function drawCoin(x, y, r, ph) {
  const c = Math.cos(ph), w = Math.max(0.12, Math.abs(c));
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#b97a00'; ctx.beginPath(); ctx.ellipse(Math.sin(ph) * r * 0.22, 0, r * w, r, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffc83d'; ctx.beginPath(); ctx.ellipse(0, 0, r * w, r, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe48a'; ctx.beginPath(); ctx.ellipse(0, 0, r * w * 0.72, r * 0.72, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.scale(w, 1); ctx.fillStyle = '#d99a00'; ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.5, -r * 0.05); ctx.lineTo(r * 0.32, -r * 0.05); ctx.lineTo(r * 0.32, r * 0.42); ctx.lineTo(-r * 0.32, r * 0.42); ctx.lineTo(-r * 0.32, -r * 0.05); ctx.lineTo(-r * 0.5, -r * 0.05); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.restore();
}
function drawCrate(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#6b4020'; ctx.beginPath(); ctx.moveTo(14, -13); ctx.lineTo(20, -18); ctx.lineTo(20, 9); ctx.lineTo(14, 14); ctx.fill();
  ctx.fillStyle = '#e8bd82'; ctx.beginPath(); ctx.moveTo(-14, -13); ctx.lineTo(-8, -18); ctx.lineTo(20, -18); ctx.lineTo(14, -13); ctx.fill();
  ctx.fillStyle = '#c28650'; ctx.fillRect(-14, -13, 28, 27); ctx.fillStyle = '#a56d40'; ctx.fillRect(-14, -13, 28, 4); ctx.fillRect(-14, 10, 28, 4); ctx.fillRect(-14, -13, 4, 27); ctx.fillRect(10, -13, 4, 27);
  ctx.fillStyle = RED_A; star(0, 0.5, 8.5, 5); ctx.fillStyle = '#fff'; star(0, 0.5, 4, 5); ctx.restore();
}
function drawLoot(k, p, x, y, t, s = 1) {
  const b = Math.sin(t * 0.12) * 2.5;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 12 * s, 9 * s, 3 * s, 0, 0, 7); ctx.fill();
  if (k === 'coin') drawCoin(x, y + b, 9.5 * s, t * 0.13); else if (k === 'pw') drawOrb(p, x, y + b, 13 * s); else if (k === 'crate') drawCrate(x, y + b, 0.78 * s);
  else { ctx.save(); ctx.translate(x, y + b); ico(k, 0, 0, 25 * s); ctx.restore(); }
}
/** The house piñata: striped paper fringe, a roof and a worried smile. */
function drawPinata(x, y, s, hit = 0, t = frames, hp = 1) {
  const cols = ['#ff3d7f', '#ffd166', '#3fa9ff', '#5fe08a', '#b07bff'];
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.07) * 0.12 + (hit > 0 ? Math.sin(hit * 1.6) * 0.35 : 0)); ctx.scale(s * (hit > 0 ? 1.12 : 1), s * (hit > 0 ? 0.9 : 1));
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(0, -52); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(-20, -8, 48, 38, 6); ctx.fill();
  for (let i = 0; i < 5; i++) { const yy = -14 + i * 8; ctx.fillStyle = shade(cols[i], -0.3); ctx.fillRect(22, yy + 2, 6, 8); ctx.fillStyle = cols[i]; ctx.fillRect(-23, yy, 46, 8); ctx.fillStyle = shade(cols[i], -0.18); for (let j = 0; j < 8; j++) { ctx.beginPath(); ctx.moveTo(-23 + j * 5.75, yy + 8); ctx.lineTo(-20.1 + j * 5.75, yy + 12 + Math.sin(t * 0.2 + j + i) * 1.2); ctx.lineTo(-17.2 + j * 5.75, yy + 8); ctx.fill(); } }
  ctx.fillStyle = '#b4003c'; ctx.beginPath(); ctx.moveTo(30, -14); ctx.lineTo(6, -38); ctx.lineTo(0, -38); ctx.lineTo(24, -12); ctx.fill();
  ctx.fillStyle = '#ff3d7f'; ctx.beginPath(); ctx.moveTo(-29, -12); ctx.lineTo(0, -38); ctx.lineTo(29, -12); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(-20, -15); ctx.lineTo(0, -32); ctx.lineTo(20, -15); ctx.lineTo(14, -15); ctx.lineTo(0, -26); ctx.lineTo(-14, -15); ctx.fill();
  ctx.fillStyle = '#fff'; for (const ex of [-8, 8]) { ctx.beginPath(); ctx.arc(ex, 3, 6, 0, 7); ctx.fill(); } ctx.fillStyle = '#2b2140'; for (const ex of [-8, 8]) { ctx.beginPath(); ctx.arc(ex, 4, hit > 0 ? 1.6 : 2.8, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); if (hit > 0 || hp < 0.5) ctx.arc(0, 19, 5, Math.PI, 0); else ctx.arc(0, 13, 5, 0.1, Math.PI - 0.1); ctx.stroke();
  ctx.restore();
}
/** What a power looks like on KWREDi while it lasts. (x, y) is his middle, r his size. */
function drawAura(x, y, r) {
  if (isOn('shield')) {
    const bl = pw.shield < 120 && frames % 20 < 8 ? 0.25 : 1, g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.2, x, y, r * 1.15); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(0.75, 'rgba(255,214,102,.16)'); g.addColorStop(1, 'rgba(255,200,61,.6)');
    ctx.save(); ctx.globalAlpha = bl; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffe48a'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#fff6c8'; for (let i = 0; i < 4; i++) { const a = frames * 0.05 + i * 1.57; star(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12, 4.5, 4); } ctx.restore();
  }
  if (isOn('magnet')) { ctx.save(); ctx.strokeStyle = PWR.magnet.c; ctx.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const k = 1 - ((frames * 0.016 + i / 3) % 1); ctx.globalAlpha = (1 - k) * 0.65; ctx.beginPath(); ctx.arc(x, y, r * (0.7 + k * 1.8), 0, 7); ctx.stroke(); } ctx.restore(); }
  if (isOn('turbo')) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = frames % 8 < 4 ? '#ff8a3d' : '#ffd166'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + frames * 0.12, rr = r * (i % 2 ? 0.9 : 1.35); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.restore(); }
}

// ================= Combo call-outs and level card =================
function drawCalls() {
  const c = calls[calls.length - 1]; if (!c) return;
  const inK = Math.min(1, c.t / 9), out = Math.max(0, (c.t - (c.max - 16)) / 16), s = inK < 1 ? 3 - 2 * (1 - Math.pow(1 - inK, 3)) : 1 + Math.sin(Math.min(1, (c.t - 9) / 16) * Math.PI * 2) * 0.07 * (1 - Math.min(1, (c.t - 9) / 16));
  const y = Math.max(safeTop + 232, H * 0.29) - out * 60, sz = Math.min(c.size, c.size * (W - 44) / Math.max(1, textW(c.text, c.size)));
  ctx.save(); ctx.translate(W / 2, y); ctx.globalAlpha = Math.min(1, inK * 1.4) * (1 - out);
  ctx.save(); ctx.rotate(frames * 0.008); ctx.globalAlpha *= 0.22; ctx.fillStyle = c.color; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -190); ctx.lineTo(16, -190); ctx.fill(); } ctx.restore();
  ctx.scale(s, s); ctx.rotate(-0.05);
  for (let i = 9; i >= 1; i--) txt(c.text, i * 0.35, i, sz, i > 6 ? 'rgba(0,0,0,.35)' : shade(c.color, -0.5), 'center', false, 700, true);
  ctx.lineJoin = 'round'; txt(c.text, 0, 0, sz, '#fff', 'center', true, 700); const g = ctx.createLinearGradient(0, -sz / 2, 0, sz / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.55, c.color); g.addColorStop(1, shade(c.color, -0.15)); txt(c.text, 0, 0, sz, g, 'center', false, 700);
  ctx.rotate(0.05);
  if (c.sub && c.t > 10) { const k = Math.min(1, (c.t - 10) / 8), w = Math.min(W - 30, textW(c.sub, 16) + 34); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(14,12,26,.82)'; roundRect(-w / 2, sz / 2 + 10, w, 32, 16); ctx.fill(); ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.stroke(); fitTxt(c.sub, 0, sz / 2 + 27, 16, w - 20, '#fff', 'center', false, 600); }
  ctx.restore();
}
/** Key Maze and Home Hunt: three stars land when a level is finished. */
function drawClearCard() {
  const c = clearS; if (!c) return;
  const k = Math.min(1, c.t / 16), e = 1 - Math.pow(1 - k, 3), w = 320, h = 214, cy = mode === 'hunt' ? Math.min(H - safeBottom - 250, H * 0.63) : H * 0.46;
  ctx.save(); const out = Math.max(0, (c.t - 164) / 14); ctx.translate(W / 2, cy + (1 - e) * 260 - out * 40); ctx.globalAlpha = e * (1 - Math.min(1, out));
  ctx.fillStyle = 'rgba(0,0,0,.32)'; roundRect(-w / 2 + 4, -h / 2 + 16, w, h, 30); ctx.fill(); ctx.fillStyle = '#c9ccda'; roundRect(-w / 2, -h / 2 + 9, w, h, 30); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(-w / 2, -h / 2, w, h, 30); ctx.fill();
  txt(L(`LEVEL ${c.lv} CLEAR!`, `مرحلة ${c.lv} خلصت!`), 0, h / 2 - 96, 24, RED, 'center', false, 700);
  for (let i = 0; i < 3; i++) starBadge((i - 1) * 84, -h / 2 + 42 + (i === 1 ? -14 : 0), i === 1 ? 42 : 34, i < c.stars ? Math.min(1, Math.max(0, (c.t - 22 - i * 20) / 10)) : 0);
  c.list.forEach((g, i) => { const y = h / 2 - 66 + i * 21; fitTxt(`${g.done ? '⭐' : '·'} ${goalText(g)}`, 0, y, 14, w - 40, g.done ? '#1d8a4f' : '#9a9aa8', 'center', false, 600); });
  ctx.restore();
}
/** A thick star that slams in (k 0..1). At k 0 only the empty socket shows. */
function starBadge(x, y, r, k) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#d9dbe6'; star(0, 3, r, 5); ctx.fillStyle = '#eceef5'; star(0, 0, r * 0.92, 5);
  if (k > 0) { const s = 1 + (1 - k) * 2.2 + (k >= 1 ? Math.sin(frames * 0.1 + x) * 0.03 : 0); ctx.scale(s, s); ctx.rotate((1 - k) * -1.5); ctx.globalAlpha *= Math.min(1, k * 2); ctx.fillStyle = '#b97a00'; star(0, 6, r, 5); star(0, 3, r, 5); const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#fff3a8'); g.addColorStop(0.5, '#ffc83d'); g.addColorStop(1, '#ff9d1f'); ctx.fillStyle = g; star(0, 0, r, 5); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.35, r * 0.2, r * 0.1, -0.6, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ================= In-game HUD =================
function heart(x, y, s, full) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const path = () => { ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-14, -4, -8, -16, 0, -8); ctx.bezierCurveTo(8, -16, 14, -4, 0, 6); };
  if (full) { ctx.save(); ctx.translate(0, 2.4); path(); ctx.fillStyle = '#7a0010'; ctx.fill(); ctx.restore(); path(); const g = ctx.createLinearGradient(0, -14, 0, 6); g.addColorStop(0, '#ff6b7c'); g.addColorStop(1, '#d90a24'); ctx.fillStyle = g; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(-4.6, -8, 2.6, 1.7, -0.6, 0, 7); ctx.fill(); }
  else { path(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.6; ctx.stroke(); }
  ctx.restore();
}
function drawBanner() {
  if (!banner || calls.length || clearS) return;
  const k = Math.max(0, Math.min(1, (150 - banner.t) / 10, banner.t / 15)), y = H * 0.34, w = Math.min(W - 24, textW(`${banner.icon} ${banner.text}`, 23) + 44);
  ctx.save(); ctx.globalAlpha = k; ctx.translate(W / 2, y); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); ctx.rotate((1 - k) * -0.1);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; roundRect(-w / 2 + 3, -20, w, 56, 26); ctx.fill(); ctx.fillStyle = RED_D; roundRect(-w / 2, -22, w, 56, 26); ctx.fill();
  const g = ctx.createLinearGradient(0, -28, 0, 28); g.addColorStop(0, RED_A); g.addColorStop(1, RED); ctx.fillStyle = g; roundRect(-w / 2, -28, w, 54, 26); ctx.fill(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
  fitTxt(`${banner.icon} ${banner.text}`, 0, 0, 23, w - 34, '#fff'); ctx.restore();
}
function progressBar(k, label) {
  const by = H - safeBottom - 40, bw = 352, bx = W / 2 - bw / 2; barShown += (Math.min(1, k) - barShown) * 0.14;
  panel3d(bx, by, bw, 28, 14);
  const g = ctx.createLinearGradient(0, by + 3, 0, by + 25); g.addColorStop(0, '#ff7a88'); g.addColorStop(0.5, RED_A); g.addColorStop(1, RED); ctx.fillStyle = g; roundRect(bx + 3, by + 3, Math.max(22, (bw - 6) * barShown), 22, 11); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.3)'; roundRect(bx + 8, by + 5, Math.max(12, (bw - 16) * barShown), 6, 3); ctx.fill();
  fitTxt(label, W / 2, by + 15, 13, bw - 20, '#fff', 'center', true, 600);
}
function drawGoals(y) {
  if (!goals) return;
  const w = (W - 32) / 3;
  goals.list.forEach((g, i) => {
    const x = 10 + i * (w + 6), k = g.done ? 1 : Math.min(1, g.p / g.n), pop = 1 + Math.min(0.16, g.pop * 0.12), end = GOAL[g.id].k === 'end';
    ctx.save(); ctx.translate(x + w / 2, y + 13); ctx.scale(pop, pop); ctx.translate(-x - w / 2, -y - 13);
    ctx.fillStyle = 'rgba(6,6,14,.5)'; roundRect(x, y + 3, w, 26, 13); ctx.fill(); ctx.fillStyle = g.done ? '#2fb36b' : 'rgba(38,40,58,.88)'; roundRect(x, y, w, 26, 13); ctx.fill();
    if (!g.done && k > 0) { ctx.save(); roundRect(x, y, w, 26, 13); ctx.clip(); ctx.fillStyle = 'rgba(255,200,61,.5)'; ctx.fillRect(x, y, w * k, 26); ctx.restore(); }
    ctx.strokeStyle = g.done ? '#a9f5c4' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; roundRect(x + 0.5, y + 0.5, w - 1, 25, 13); ctx.stroke();
    ico('star', x + 15, y + 12.5, g.done ? 17 : 14); if (!g.done) { ctx.fillStyle = 'rgba(38,40,58,.55)'; ctx.beginPath(); ctx.arc(x + 15, y + 12.5, 9, 0, 7); ctx.fill(); }
    fitTxt(g.done || end || g.n === 1 ? goalText(g) : `${goalText(g)} ${g.p}/${g.n}`, x + 28, y + 13.5, 12, w - 36, '#fff', 'left', false, 600);
    ctx.restore();
  });
}
/** The multiplier badge. In Key Maze a ring shows how long the combo still lives. */
function drawCombo(x, y) {
  if (combo < 2) return;
  const m = ptsX(), R = [...RAMP].reverse().find(r => combo >= r.at), c = R ? R.c : '#ffd166', s = 1 + comboPop * 0.45 + (combo >= 5 ? Math.sin(frames * 0.3) * 0.04 : 0), w = 112;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(frames * 0.12) * 0.02);
  if (combo >= 5) for (let i = 0; i < 5; i++) { const t = (frames * 0.03 + i / 5) % 1; ctx.globalAlpha = (1 - t) * 0.7; ico('fire', -w / 2 + 10 + i * 23, -10 - t * 26, 18 * (1 - t * 0.5)); } ctx.globalAlpha = 1;
  ctx.fillStyle = shade(c, -0.55); roundRect(-w / 2, -13, w, 34, 16); ctx.fill(); const g = ctx.createLinearGradient(0, -18, 0, 16); g.addColorStop(0, shade(c, 0.25)); g.addColorStop(1, shade(c, -0.12)); ctx.fillStyle = g; roundRect(-w / 2, -18, w, 34, 16); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  txt(`×${m}`, -24, 0, 24, '#fff', 'center', true, 700); txt(L('COMBO', 'كومبو'), 24, -8, 10, '#fff', 'center', false, 700); txt(String(combo), 24, 6, 17, '#fff', 'center', true, 700);
  if (mode === 'maze') { ctx.fillStyle = 'rgba(0,0,0,.4)'; roundRect(-w / 2 + 8, 22, w - 16, 5, 2.5); ctx.fill(); ctx.fillStyle = comboT < 80 && frames % 14 < 7 ? '#fff' : c; roundRect(-w / 2 + 8, 22, Math.max(3, (w - 16) * Math.max(0, comboT) / COMBO_TIME), 5, 2.5); ctx.fill(); }
  ctx.restore();
}
function drawPowerRow(y) {
  let x = W - 30; const step = 38;
  for (const k in PWR) if (isOn(k)) { drawOrb(k, x, y, 14, pw[k] / PWR[k].dur); x -= step; }
  const small = (icon, label, frac, c) => { ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(20,20,32,.8)'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac)); ctx.stroke(); ico(icon, 0, -1, 17); if (label) txt(label, 10, 11, 12, '#fff', 'center', true, 700); ctx.restore(); x -= step; };
  if (slowT > 0) small('hourglass', '', slowT / SLOW_TIME, '#7fd3ff');
  if (pinLeft > 0) small('pin', String(pinLeft), 1, '#ff8fa3'); if (slowLeft > 0) small('lens', String(slowLeft), 1, '#7fd3ff'); if (spookT > 0) small('ghost', '', spookT / 200, '#c9b6ff');
}
function drawWeaponChip(x, y) {
  if (!weapon || mode === 'furnish') return;
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(20,20,32,.8)'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.strokeStyle = weapon.color; ctx.lineWidth = 2.5; ctx.stroke(); drawWeapon(weapon.k, 0, 2, 0.24);
  for (let i = 0; i < 3; i++) { ctx.fillStyle = i < wLvl ? '#ffd166' : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(-7 + i * 7, 20, 2.6, 0, 7); ctx.fill(); } ctx.restore();
}
const modeScore = () => mode === 'tower' ? count() : score();
function drawHUD() {
  const top = safeTop + 10;
  panel3d(10, top, 162, 60); panel3d(W - 162, top, 152, 60);
  let unit, line;
  if (mode === 'tower') { const c = count(); unit = L('FLOORS', 'دور'); line = `EGP ${value.toFixed(1)}M · ${(c * M_PER_FLOOR).toFixed(0)}${L('m', 'م')}`; }
  else if (mode === 'compound') { unit = L('SOLD', 'اتباع'); line = `EGP ${value.toFixed(1)}M`; }
  else if (mode === 'maze') { unit = L('PTS', 'نقطة'); line = L(`Level ${mz.level} · 🔑 ${mz.got}/${mz.total}`, `مرحلة ${mz.level} · 🔑 ${mz.got}/${mz.total}`); }
  else if (mode === 'hunt') { unit = L('PTS', 'نقطة'); line = L(`Level ${hz.level} · 🏡 ${hz.found}`, `مرحلة ${hz.level} · 🏡 ${hz.found}`); }
  else { unit = L('PTS', 'نقطة'); line = fz.rush ? L('Moving truck rush!', 'سباق عربية العفش!') : L(`Home ${fz.apt} · ${fz.done}/${fz.need}`, `بيت ${fz.apt} · ${fz.done}/${fz.need}`); }
  const big = String(Math.round(scoreShown)), bs = big.length > 5 ? 24 : 30; ctx.save(); ctx.translate(22, top + 24); const ps = 1 + scorePop * 0.16; ctx.scale(ps, ps); txt(big, 0, 2, bs, 'rgba(0,0,0,.45)', 'left', false, 700); txt(big, 0, 0, bs, scorePop > 0.3 ? '#ffe48a' : '#fff', 'left', false, 700); ctx.restore();
  const ux = 28 + textW(big, bs) * (1 + scorePop * 0.16); fitTxt(unit, ux, top + 27, 12, 164 - ux, 'rgba(255,255,255,.8)', 'left', false, 600); fitTxt(line, 22, top + 47, 13, 142, '#ffd166', 'left', false, 600);
  const nH = Math.max(START_HEARTS, hearts), sp = Math.min(24, 124 / (nH - 1)), low = hearts === 1 ? 1 + Math.max(0, Math.sin(frames * 0.19)) * 0.35 : 1, hs = Math.min(1, sp / 22) * (1 + (heartFx > 0 ? Math.sin(heartFx * 0.5) * 0.2 : 0));
  for (let i = 0; i < nH; i++) heart(W - 144 + i * sp, top + 22, hs * (i === 0 ? low : 1), i < hearts);
  txt(`🔑 ${keysTotal}`, W - 24, top + 46, 14, '#6cf08a', 'right', false, 700);
  glassBtn(B.pause, '❚❚', { size: 15 }); glassBtn(B.cam, '📸', { size: 17 });
  drawRival(safeTop + 57); drawGoals(top + 68);
  let py = top + 102;
  if (mode === 'hunt') { if (hz.boss && !hz.boss.dead) drawBossBar(py, hz.boss); else if (!hz.party && !hz.boss) drawWish(py); py += 70; }
  if (mode === 'maze' && mz.boss && !mz.boss.dead) { drawBossBar(py, mz.boss); py += 70; }
  const ry = py + 19, timed = (mode === 'hunt' && !hz.party && !(hz.boss && hz.boss.dead)) || (mode === 'maze' && !mz.won);
  if (timed) timerPill(62, ry, mode === 'hunt' ? hz.time : mz.time);
  drawWeaponChip(timed ? 136 : 30, ry - 2); drawCombo(W / 2, ry); drawPowerRow(ry);
  if (mode === 'tower') {
    const c = count(), nextLm = LANDMARKS.find(l => l.f > c), goal = (best > c && (!nextLm || best < nextLm.f)) ? { f: best, name: L('your record', 'رقمك القياسي'), icon: '🏆' } : nextLm ? { f: nextLm.f, name: L(nextLm.en, nextLm.ar), icon: nextLm.icon } : null;
    if (goal) progressBar(c / goal.f, `${goal.icon} ${goal.name}: ${goal.f - c} ${L('floors to go', 'دور فاضلين')}`);
  } else if (mode === 'compound' && proj) {
    const c = building ? proj.floors : count();
    progressBar(c / proj.floors, `${L(proj.en, proj.ar)} · ${c}/${proj.floors} ${L('floors', 'دور')}  ·  ${T(L('← → steer · Space drops', '← → توجيه · Space إنزال'), L('↔ swipe to steer · tap drops', '↔ اسحب للتوجيه · دوس للإنزال'))}`);
  } else if (mode === 'maze') progressBar(mz.door ? 1 : mz.got / mz.total, mz.door ? L('🏡 The door is open! Run to the house', '🏡 الباب اتفتح! اجري على البيت') : mz.boss ? L('👻 Beat the Maze Keeper to open the door', '👻 اهزم حارس المتاهة عشان الباب يفتح') : `🔑 ${mz.got}/${mz.total}  ·  ${T(L('Arrows run · Space dash', 'الأسهم للجري · Space اندفاع'), L('Swipe to run · tap to dash', 'اسحب للجري · دوس للاندفاع'))}`);
  else if (mode === 'hunt') txt(T(L('← → move  ·  ↑ or F zaps ghosts', '← → اتحرك  ·  ↑ أو F تضرب الأشباح'), L('Drag to move  ·  tap a ghost to zap it', 'اسحب عشان تتحرك  ·  دوس على الشبح')), W / 2, H - safeBottom - 12, 12, 'rgba(255,255,255,.85)', 'center', true, 600);
  drawEdges(); drawBanner(); drawClearCard(); drawCalls();
  for (const p of pops) if (p.scr) { ctx.globalAlpha = 1 - p.life / 60; fitTxt(p.text, p.x, p.y, p.size, W - 30, p.color, 'center', true); } ctx.globalAlpha = 1;
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash / 40})`; ctx.fillRect(0, 0, W, H); }
}
/** Danger and power glow around the screen edge. */
function drawEdges() {
  let c = null, a = 0; for (const k in PWR) if (isOn(k)) { c = PWR[k].c; a = 0.3 * Math.min(1, pw[k] / 60); }
  if (hearts === 1 && state === 'play' && !death) { c = '#ff1030'; a = 0.2 + 0.25 * Math.max(0, Math.sin(frames * 0.19)); }
  if (!c || a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 46, 0, 0, 0, 46, H], [W, 0, W - 46, 0, W - 46, 0, 46, H], [0, H, 0, H - 70, 0, H - 70, W, 70]]) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh); } ctx.restore();
}

// ================= Title screen: 3D carousel, rotating stage, KWREDi you can spin =================
const CARD_W = 226, CARD_H = 158, CARD_C = { tower: ['#58b6ff', '#1d57c9'], compound: ['#6fdc97', '#168150'], furnish: ['#ffc45e', '#df6317'], hunt: ['#ff8fb6', '#bf2560'], maze: ['#ab82ff', '#4525ab'] };
const cardCache = {}; let fontsIn = 0;
try { document.fonts.ready.then(() => { fontsIn++; }); } catch (e) {}
function cardBmp(i) {
  const G = GAMES[i], bst = G.k === 'tower' ? bestOf(D.k) : +(store.get('kst-best-' + G.k) || 0), key = [lang, STYLE, xmas, bst, fontsIn, frames > 240].join('|');
  const hit = cardCache[G.k]; if (hit && hit.key === key) return hit.c;
  const c = document.createElement('canvas'), q = 2; c.width = CARD_W * q; c.height = CARD_H * q;
  const main = ctx; ctx = c.getContext('2d'); ctx.setTransform(q, 0, 0, q, 0, 0);
  try { paintCard(G, bst); } finally { ctx = main; }
  cardCache[G.k] = { key, c }; return c;
}
function paintCard(G, bst) {
  const [c1, c2] = CARD_C[G.k], w = CARD_W, h = CARD_H, sh = h - 48;
  ctx.fillStyle = '#fff'; roundRect(0, 0, w, h, 24); ctx.fill();
  ctx.save(); roundRect(5, 5, w - 10, sh, 20); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, sh); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 7; i++) { ctx.save(); ctx.translate(w / 2, sh); ctx.rotate(-1.2 + i * 0.4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -200); ctx.lineTo(14, -200); ctx.fill(); ctx.restore(); }
  const base = sh + 4;
  if (G.k === 'tower') { for (let i = 0; i < 4; i++) { const x = w / 2 - 42 + (i % 2) * 5, y = base - 20 - i * 21; side3d(x, y, 78, 20, i % 2 ? '#e8d7b6' : '#f1e4ca', 9); ctx.fillStyle = i % 2 ? '#e8d7b6' : '#f1e4ca'; ctx.fillRect(x, y, 78, 20); ctx.fillStyle = '#7fb3d8'; for (let j = 0; j < 5; j++) ctx.fillRect(x + 6 + j * 14.5, y + 5, 9, 10); } drawRedi(w / 2 - 2, base - 82, 0.17, { mood: 'party', skin: 'classic' }); ctx.strokeStyle = '#3b3b40'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2 + 70, 0); ctx.lineTo(w / 2 + 70, 24); ctx.stroke(); ctx.fillStyle = '#ffc83d'; roundRect(w / 2 + 61, 22, 18, 12, 3); ctx.fill(); }
  else if (G.k === 'compound') { ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(0, base - 10, w, 20); drawMiniHome(HOMES[2], 50, base - 6, 0.95); drawMiniHome(HOMES[0], w - 54, base - 6, 1); drawMiniHome(HOMES[1], w / 2, base - 4, 1.2); ico('key', w / 2 + 44, 22, 26); }
  else if (G.k === 'furnish') { const rm = [['#dcb98f', 14, 14], ['#eef3f6', 118, 14], ['#ecdcbc', 14, 62], ['#d3ebf4', 118, 62]]; for (const [c, x, y] of rm) { ctx.fillStyle = c; roundRect(x, y, 96, 42, 7); ctx.fill(); } ctx.font = `26px ${FONT_STD}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ['🛏️', '🍳', '📺', '🛁'].forEach((e, i) => ctx.fillText(e, 40 + (i % 2) * 146, 36 + Math.floor(i / 2) * 48)); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w / 2, 60, 29, 0, 7); ctx.fill(); ico('sofa', w / 2, 60, 40); }
  else if (G.k === 'hunt') { for (const [hi, x, y, s] of [[0, 52, 62, 0.85], [5, w - 50, 72, 0.8]]) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 24, y - 62); ctx.lineTo(x - 12, y - 34); ctx.moveTo(x + 24, y - 62); ctx.lineTo(x + 12, y - 34); ctx.stroke(); ctx.fillStyle = hi ? '#fff' : '#ffc83d'; ctx.beginPath(); ctx.arc(x, y - 58, 25, Math.PI, 0); ctx.fill(); drawMiniHome(HOMES[hi], x, y, s); } drawRedi(w / 2, base - 4, 0.3, { mood: 'happy', lookX: -0.7, lookY: -1, skin: 'classic' }); }
  else { const t = 26; for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) { const wall = (x * 7 + y * 5) % 4 === 0 || (y % 2 === 0 && x % 3 === 1); ctx.fillStyle = wall ? '#5d418c' : 'rgba(255,255,255,.2)'; ctx.fillRect(x * t - 4, y * t, t - 1, t - 1); if (wall) { ctx.fillStyle = '#9878d6'; ctx.fillRect(x * t - 4, y * t, t - 1, 4); } } ico('key', 52, 40, 34); drawGhost({ x: w - 56, y: 46, t: 8, s: 0.95, face: -1 }, 0, true); drawRedi(w / 2, base - 8, 0.27, { mood: 'happy', lookX: 0.8, skin: 'classic' }); }
  ctx.restore();
  fitTxt(L(G.en, G.ar), 16, h - 25, 21, w - 94, CHAR, 'left');
  const bt = `🏆 ${bst}`, bw = textW(bt, 13, 600) + 16; ctx.fillStyle = '#fff4d6'; roundRect(w - bw - 12, h - 37, bw, 24, 12); ctx.fill(); txt(bt, w - 12 - bw / 2, h - 24, 13, '#9a6a00', 'center', false, 600);
}
function drawCard3d(i, d) {
  const a = Math.max(-1.1, Math.min(1.1, d * 0.92)), ad = Math.min(1.9, Math.abs(d)), x = W / 2 + Math.sin(Math.max(-1.5, Math.min(1.5, d * 1.05))) * 176 + para.x * 5 * (1 - ad * 0.5), cy = B.card.y + B.card.h / 2 + para.y * 3;
  const p = ad < 0.5 ? pressK(B.card) : 0, s = (1 - ad * 0.17) * (1 - p * 0.05), bmp = cardBmp(i), hw = CARD_W / 2 * s, hh = CARD_H / 2 * s, F = 560, ca = Math.cos(a + (ad < 0.5 ? para.x * 0.1 : 0)), sa = Math.sin(a + (ad < 0.5 ? para.x * 0.1 : 0));
  const pr = u => { const f = F / (F + u * hw * sa); return [x + u * hw * ca * f, hh * f]; };
  const quad = (ox, oy, c, al) => { const [xl, hl] = pr(-0.985), [xr, hr] = pr(0.985); ctx.globalAlpha = al; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(xl + ox + 10 * s, cy - hl + oy); ctx.lineTo(xr + ox - 10 * s, cy - hr + oy); ctx.lineTo(xr + ox, cy - hr + 12 * s + oy); ctx.lineTo(xr + ox, cy + hr - 12 * s + oy); ctx.lineTo(xr + ox - 10 * s, cy + hr + oy); ctx.lineTo(xl + ox + 10 * s, cy + hl + oy); ctx.lineTo(xl + ox, cy + hl - 12 * s + oy); ctx.lineTo(xl + ox, cy - hl + 12 * s + oy); ctx.closePath(); ctx.fill(); };
  ctx.save(); const al = ad > 1 ? Math.max(0, 1 - (ad - 1) * 1.5) : 1; if (al <= 0) { ctx.restore(); return; }
  quad(4, 20 - p * 8, '#000', 0.28 * al); for (let k = 9; k >= 3; k -= 3) quad(-sa * k * 0.9, k * (1 - p * 0.7), '#a5a9bd', al);
  ctx.globalAlpha = al;
  if (ad < 0.02 && Math.abs(para.x) < 0.02) ctx.drawImage(bmp, x - hw, cy - hh, hw * 2, hh * 2);
  else { const N = 28; for (let k = 0; k < N; k++) { const [xa, ha] = pr(k / N * 2 - 1), [xb, hb] = pr((k + 1) / N * 2 - 1), h = (ha + hb); ctx.drawImage(bmp, bmp.width * k / N, 0, bmp.width / N, bmp.height, xa, cy - h / 2, xb - xa + 0.7, h); } }
  if (ad > 0.05) { ctx.globalAlpha = al * Math.min(0.42, ad * 0.42); quad(0, 0, '#0a0a1e', ctx.globalAlpha); }
  ctx.restore();
}
function drawCarousel() {
  const n = GAMES.length, list = GAMES.map((_, i) => [i, (((i - carPos) + n / 2) % n + n) % n - n / 2]).filter(([, d]) => Math.abs(d) < 1.7).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  for (const [i, d] of list) drawCard3d(i, d);
  for (let i = 0; i < n; i++) { const on = i === gIdx; ctx.fillStyle = on ? '#fff' : 'rgba(255,255,255,.4)'; roundRect(W / 2 - n * 10 + 4 + i * 20 - (on ? 6 : 0), B.card.y + B.card.h + 17, on ? 22 : 10, 8, 4); ctx.fill(); }
  iconBtn(B.gprev, '‹'); iconBtn(B.gnext, '›');
}
/** The round stage KWREDi stands on. */
function drawStage(x, y, r) {
  const ry = r * 0.27, th = r * 0.17, n = 18;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + th + 10, r * 1.1, ry * 1.1, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a0010'; ctx.beginPath(); ctx.ellipse(x, y + th, r, ry, 0, 0, 7); ctx.fill(); ctx.fillRect(x - r, y, r * 2, th);
  for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2 + frames * 0.012, a1 = a0 + Math.PI / n; if (Math.sin(a0) < 0 || Math.sin(a1) < 0) continue; ctx.fillStyle = i % 2 ? '#ffd166' : '#ffffff'; ctx.beginPath(); ctx.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * ry + 3); ctx.lineTo(x + Math.cos(a1) * r, y + Math.sin(a1) * ry + 3); ctx.lineTo(x + Math.cos(a1) * r, y + Math.sin(a1) * ry + th - 3); ctx.lineTo(x + Math.cos(a0) * r, y + Math.sin(a0) * ry + th - 3); ctx.fill(); }
  const g = ctx.createRadialGradient(x, y - ry * 0.3, 4, x, y, r); g.addColorStop(0, '#ff6a7a'); g.addColorStop(0.6, RED_A); g.addColorStop(1, RED); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, ry * 0.9, 0, 0, 7); ctx.stroke();
}
function drawLogo(y) {
  const s = 'KWREDi', size = 58; ctx.font = `${fw(700)} ${size}px ${FONT}`; const ws = [...s].map(ch => ctx.measureText(ch).width), tw = ws.reduce((a, b) => a + b, 0); let x = W / 2 - tw / 2 + para.x * 8;
  [...s].forEach((ch, i) => { const b = Math.sin(frames * 0.06 - i * 0.55) * 4, hop = Math.max(0, Math.sin(frames * 0.02 - i * 0.12)) > 0.985 ? -3 : 0; ctx.save(); ctx.translate(x + ws[i] / 2, y + b + hop); ctx.rotate(Math.sin(frames * 0.05 - i * 0.5) * 0.035); for (let k = 9; k >= 1; k--) txt(ch, para.x * k * 0.35, k, size, k > 7 ? 'rgba(0,0,0,.3)' : k > 4 ? '#4a000a' : RED_D, 'center', false, 700, true); const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#fff'); g.addColorStop(1, '#ffd9dd'); txt(ch, 0, 0, size, g, 'center', false, 700); ctx.restore(); x += ws[i]; });
}
function drawLevelPill() {
  const b = B.box, P = player(), k = P.xp / xpNeed(P.lv), bx = P.boxes > 0;
  glassBtn(b, '', { r: 19 }); const dy = Math.max(0, pressK(b)) * 4;
  ctx.save(); ctx.translate(0, dy); starBadge(b.x + 20, b.y + 18, 17, 1); txt(String(P.lv), b.x + 20, b.y + 20, 14, '#7a4b00', 'center', false, 700);
  const x = b.x + 42, w = b.w - 52 - (bx ? 34 : 0); txt(L('LEVEL', 'مستوى') + ' ' + P.lv, x, b.y + 12, 11, '#fff', 'left', false, 700); ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(x, b.y + 21, w, 9, 4.5); ctx.fill(); ctx.fillStyle = '#ffc83d'; roundRect(x, b.y + 21, Math.max(6, w * k), 9, 4.5); ctx.fill();
  if (bx) { const j = frames % 90 < 24 ? Math.sin(frames * 1.1) * 0.22 : 0; ctx.save(); ctx.translate(b.x + b.w - 22, b.y + 18); ctx.rotate(j); ico('gift', 0, 0, 30); ctx.restore(); ctx.fillStyle = RED_A; ctx.beginPath(); ctx.arc(b.x + b.w - 8, b.y + 4, 9, 0, 7); ctx.fill(); txt(String(P.boxes), b.x + b.w - 8, b.y + 5, 12, '#fff', 'center', false, 700); }
  ctx.restore();
}
function drawTitle() {
  ctx.save(); ctx.translate(W / 2 + para.x * 10, H / 2 + para.y * 6); ctx.scale(1.07, 1.07); ctx.translate(-W / 2, -H / 2); drawBackdrop(-(H - safeBottom - 30), 0); ctx.restore();
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(23,23,25,.72)'); g.addColorStop(0.42, 'rgba(23,23,25,.1)'); g.addColorStop(1, 'rgba(23,23,25,.66)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // KWREDi on his stage, with keys and coins orbiting him
  const r = redi, rs = B.rs, rb = B.rb, fl = Math.abs(Math.sin(frames * 0.05)) * 7, wig = r.wiggle > 0 ? Math.sin(r.wiggle * 0.8) * 0.15 * (r.wiggle / 40) : 0, cx = W / 2 + para.x * 14;
  ctx.save(); ctx.globalAlpha = 0.16; ctx.translate(cx, rb - 90 * rs); ctx.rotate(frames * 0.004); ctx.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-17 * rs, -250 * rs); ctx.lineTo(17 * rs, -250 * rs); ctx.fill(); } ctx.restore();
  drawStage(cx, rb + 2, 112 * rs);
  const orbit = front => { for (let i = 0; i < 6; i++) { const a = frames * 0.02 + i * Math.PI / 3, z = Math.sin(a); if ((z > 0) !== front) continue; const x = cx + Math.cos(a) * 132 * rs, y = rb - 78 * rs + z * 30 * rs + Math.sin(frames * 0.06 + i) * 5, s = 0.75 + (z + 1) * 0.22; ctx.globalAlpha = front ? 1 : 0.75; if (i % 2) drawCoin(x, y, 11 * s, frames * 0.06 + i); else { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(frames * 0.05 + i) * 0.4); ico(i === 2 ? 'heart' : 'key', 0, 0, 25 * s); ctx.restore(); } } ctx.globalAlpha = 1; };
  orbit(false);
  drawRedi(cx, rb - 2 - fl, rs, { mood: r.mood, squash: r.squash + (fl < 1 ? 0.04 : 0), tilt: wig, yaw: spin + r.lookX * 0.5 + Math.sin(frames * 0.02) * 0.14, lookX: r.lookX, lookY: r.lookY, blink: r.blink > 0, talk: r.talk, sleep: r.sleep, skin: SKINS[skinView].k });
  orbit(true);
  if (r.sleep) { for (let i = 0; i < 3; i++) { const t = (frames * 0.01 + i / 3) % 1; ctx.globalAlpha = 1 - t; txt('z', W / 2 + 70 * rs + t * 30, rb - 160 * rs - t * 50, 16 + i * 6, '#fff', 'center', true); } ctx.globalAlpha = 1; }
  drawParticles(0); pixelPass(3);
  // top bar
  const kw = Math.max(86, textW(String(keysTotal), 18) + 58); body3d({ x: 14, y: safeTop + 14, w: kw, h: 40 }, 20, '#fff', '#e3e6f0', '#a2a7c0', 5, () => { ctx.fillStyle = '#2fb36b'; ctx.beginPath(); ctx.arc(34, safeTop + 34, 14, 0, 7); ctx.fill(); txt('🔑', 34, safeTop + 35, 14, '#fff'); txt(String(keysTotal), 55, safeTop + 35, 18, CHAR, 'left', false, 700); }, { gloss: 0.7 });
  iconBtn(B.how, '?'); iconBtn(B.lang, lang === 'en' ? 'ع' : 'EN'); iconBtn(B.snd, 'snd', soundOn); iconBtn(B.mus, 'mus', musicOn && soundOn); iconBtn(B.xmas, '🎄', xmas); iconBtn(B.style, STYLE === 'pixel' ? 'PX' : STYLE === '3d' ? '3D' : 'HD', true);
  const md = missionsDone(); glassBtn(B.daily, `📅 ${md}/3  🔥 ${streakNow()}`, { size: 14, active: md === 3 }); if (md < 3) { ctx.fillStyle = RED_A; ctx.beginPath(); ctx.arc(B.daily.x + B.daily.w - 6, B.daily.y + 4, 5 + Math.sin(frames * 0.15), 0, 7); ctx.fill(); }
  drawLevelPill(); glassBtn(B.board, `🏆 ${myName() ? isoName(myName()) : L('Leaderboard', 'الأبطال')}`, { size: 15, color: '#ffd166' });
  const ty = safeTop + 146; drawLogo(ty);
  const sub = xmas ? L('🎄 CHRISTMAS GAMES', '🎄 ألعاب الكريسماس') : L('REAL ESTATE GAMES', 'ألعاب العقارات'), sw = textW(sub, 15, 600) + 34; ctx.fillStyle = RED_D; roundRect(W / 2 - sw / 2, ty + 40, sw, 30, 15); ctx.fill(); ctx.fillStyle = RED; roundRect(W / 2 - sw / 2, ty + 36, sw, 30, 15); ctx.fill(); txt(sub, W / 2, ty + 52, 15, '#fff', 'center', false, 600);
  if (dailyBonus && frames < 600) { ctx.globalAlpha = Math.min(1, (600 - frames) / 60); ctx.fillStyle = '#6cf08a'; roundRect(W / 2 - 115, ty + 76, 230, 28, 14); ctx.fill(); txt(L(`🎁 Daily bonus +${dailyBonus} keys!`, `🎁 هدية النهارده +${dailyBonus} مفتاح!`), W / 2, ty + 90, 14, CHAR, 'center', false, 600); ctx.globalAlpha = 1; }
  drawCarousel();
  // second row: district, start level, or how to control this game
  const sb = B.sub, unl = mode !== 'tower' || isUnlocked(D), pick = CHECK[mode] && checkpoints(mode).length > 1;
  if (mode === 'tower' || pick) { glassBtn(sb, mode === 'tower' ? `${unl ? '📍' : '🔒'} ${L(D.en, D.ar)}${unl ? '' : ` · ${D.unlock}`}` : L(`🏁 Start at level ${startLevelOf(mode)}`, `🏁 ابدأ من مرحلة ${startLevelOf(mode)}`), { size: 16 }); glassBtn(B.dprev, '‹', { size: 24 }); glassBtn(B.dnext, '›', { size: 24 }); }
  else { const ht = mode === 'compound' ? T(L('← → steer · Space drops', '← → توجيه · Space إنزال'), L('Swipe ↔ to steer · tap to drop', 'اسحب ↔ للتوجيه · دوس للإنزال')) : mode === 'hunt' ? T(L('← → move · ↑ zaps ghosts', '← → اتحرك · ↑ اضرب الأشباح'), L('Drag to move · tap ghosts', 'اسحب للحركة · دوس على الأشباح')) : mode === 'maze' ? T(L('Arrows run · Space dash · auto-fire', 'الأسهم للجري · Space اندفاع'), L('Swipe to run · tap to dash', 'اسحب للجري · دوس للاندفاع')) : T(L('Arrow keys → the right room', 'الأسهم → الأوضة الصح'), L('Swipe each item to its room', 'اسحب كل حاجة لأوضتها')), hw = Math.min(W - 40, textW(ht, 15, 600) + 30); ctx.fillStyle = 'rgba(20,20,32,.55)'; roundRect(W / 2 - hw / 2, sb.y + 4, hw, 34, 17); ctx.fill(); fitTxt(ht, W / 2, sb.y + 21, 15, hw - 20, '#fff', 'center', false, 600); }
  bigBtn(B.play, unl ? L('PLAY', 'يلا نلعب') + '  ▶' : '🔒', RED_A, RED, { pulse: unl, alpha: unl ? 1 : 0.6, size: 31, depth: 12 });
  const s = SKINS[skinView], own = owned.has(s.k), eq = skinView === skinIdx;
  glassBtn(B.skin, own ? `👕 ${L(s.en, s.ar)}${eq ? '  ✓' : ''}` : s.streak ? `⭐ ${L(s.en, s.ar)} · 🔥 7` : `👕 ${L(s.en, s.ar)} · 🔑 ${s.cost}`, { size: 16, active: eq, color: own ? null : (keysTotal >= s.cost ? '#6cf08a' : 'rgba(255,255,255,.7)') });
  glassBtn(B.sprev, '‹', { size: 26 }); glassBtn(B.snext, '›', { size: 26 });
  fitTxt(T(L('← → game · Space play · H how · D missions · R leaderboard', '← → اللعبة · Space العب · H الشرح · D المهام · R الأبطال'), L('Swipe the cards to pick a game · spin KWREDi!', 'اسحب الكروت واختار لعبة · لف ريدي!')), W / 2, H - safeBottom - 20, 13, W - 30, 'rgba(255,255,255,.85)', 'center', false, 500);
  if (bubble) drawBubble(W / 2 - 70 * rs + 36, rb - 120 * rs, 'left');
}

// ================= Results =================
function drawOver() {
  ctx.fillStyle = `rgba(10,10,20,${Math.min(0.66, overTimer / 30)})`; ctx.fillRect(0, 0, W, H);
  const p = B.panel, k = Math.min(1, overTimer / 22), e = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 4) : 1, sc = score();
  if (newRecord) { ctx.save(); ctx.translate(W / 2, p.y + 80); ctx.rotate(frames * 0.006); ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffd166'; for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -600); ctx.lineTo(30, -600); ctx.fill(); } ctx.restore(); }
  ctx.save(); ctx.translate(W / 2, p.y + p.h / 2 + (1 - e) * 220); ctx.scale(0.8 + 0.2 * e, 0.8 + 0.2 * e); ctx.translate(-W / 2, -(p.y + p.h / 2)); ctx.globalAlpha = Math.min(1, k * 1.5);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(p.x + 4, p.y + 20, p.w, p.h, 34); ctx.fill(); ctx.fillStyle = '#b3b7ca'; roundRect(p.x, p.y + 11, p.w, p.h, 34); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(p.x, p.y, p.w, p.h, 34); ctx.fill();
  drawRedi(W / 2, p.y + 12 - Math.abs(Math.sin(frames * 0.08)) * (newRecord ? 12 : 3), 0.46, { mood: redi.mood, squash: redi.squash, yaw: newRecord ? Math.sin(frames * 0.05) * 0.8 : redi.lookX * 0.4, lookX: redi.lookX * 0.5, lookY: 0.3, blink: redi.blink > 0, talk: redi.talk, skin: SKINS[skinIdx].k });
  const head = newRecord ? L('🏆 NEW RECORD!', '🏆 رقم قياسي جديد!') : lastDeath ? deathHead() : L('GREAT GAME!', 'جيم حلو!');
  fitTxt(head, W / 2, p.y + 40, 26, p.w - 40, newRecord ? '#e8a90c' : RED);
  const ck = Math.min(1, Math.max(0, (overTimer - 18) / 46)), shown = Math.round(sc * (1 - Math.pow(1 - ck, 3))), pp = ck >= 1 ? 1 + Math.max(0, 1 - (overTimer - 64) / 12) * 0.22 : 1;
  ctx.save(); ctx.translate(W / 2, p.y + 92); ctx.scale(pp, pp); for (let i = 6; i >= 1; i--) txt(String(shown), 0, i, 58, i > 4 ? '#e2e4ee' : '#b9bccb', 'center', false, 700); txt(String(shown), 0, 0, 58, CHAR, 'center', false, 700); ctx.restore();
  fitTxt(mode === 'tower' ? L(`floors · ${(sc * M_PER_FLOOR).toFixed(0)} m tall`, `دور · ارتفاع ${(sc * M_PER_FLOOR).toFixed(0)} م`) : mode === 'compound' ? L('homes sold', 'بيت اتباع') : ptsUnit(), W / 2, p.y + 132, 15, p.w - 40, '#555', 'center', false, 600);
  // so close, or the goals you finished
  const nm = nearMiss(), ny = p.y + 148; ctx.fillStyle = nm ? '#fff0d6' : '#f1f2f7'; roundRect(p.x + 24, ny, p.w - 48, 28, 14); ctx.fill();
  fitTxt(nm ? `🔥 ${nm}` : runStars ? L(`⭐ ${runStars} goal${runStars > 1 ? 's' : ''} finished`, `⭐ خلصت ${runStars} أهداف`) : L('⭐ Finish goals to level up faster', '⭐ خلّص الأهداف وهتكبر أسرع'), W / 2, ny + 15, 14, p.w - 66, nm ? '#b85c00' : '#555', 'center', false, 600);
  // player level
  const a = xpAnim, P = player(), lv = a ? a.lv : P.lv, xk = (a ? a.xp : P.xp) / xpNeed(lv), xy = p.y + 190, bx = p.x + 72, bw = p.w - 72 - 86;
  starBadge(p.x + 44, xy + 14, 24, 1); txt(String(lv), p.x + 44, xy + 17, 17, '#7a4b00', 'center', false, 700);
  txt(L(`Player level ${lv}`, `مستوى اللاعب ${lv}`), bx, xy + 2, 12, '#80808a', 'left', false, 600); ctx.fillStyle = '#d8dae6'; roundRect(bx, xy + 12, bw, 16, 8); ctx.fill(); const xg = ctx.createLinearGradient(bx, 0, bx + bw, 0); xg.addColorStop(0, '#ffc83d'); xg.addColorStop(1, '#ff8a1f'); ctx.fillStyle = xg; roundRect(bx, xy + 12, Math.max(14, bw * Math.min(1, xk)), 16, 8); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; roundRect(bx + 5, xy + 14, Math.max(6, bw * Math.min(1, xk) - 10), 4, 2); ctx.fill();
  txt(`+${a ? a.gain - a.left : 0} XP`, p.x + p.w - 46, xy + 20, 14, '#e07a00', 'center', false, 700);
  const K = [`+${keysRun} 🔑`, L('keys', 'مفاتيح')], Bs = [`${best}`, L('best', 'الأفضل')], C = [`×${maxCombo}`, L('best combo', 'أعلى كومبو')];
  const stats = mode === 'maze' ? [[`${mz.level}`, L('level', 'المرحلة')], C, K, Bs] : mode === 'hunt' ? [[`${hz.found}`, L('homes found', 'بيوت')], C, K, Bs] : mode === 'furnish' ? [[`${fz.apt - (fz.done < fz.need ? 1 : 0)}`, L('homes', 'بيوت')], C, K, Bs] : [[`${value.toFixed(1)}M`, L('EGP value', 'جنيه')], C, K, Bs];
  stats.forEach(([v, l], i) => { const w = (p.w - 40) / 4, x = p.x + 20 + i * w + w / 2; fitTxt(v, x, p.y + 246, 17, w - 6, CHAR); fitTxt(l, x, p.y + 266, 12, w - 6, '#80808a', 'center', false, 500); });
  const md = missionsDone(); ctx.fillStyle = md === 3 ? '#dff7e8' : '#f1f2f7'; roundRect(W / 2 - 125, p.y + 280, 250, 24, 12); ctx.fill(); txt(`📅 ${L('Daily missions', 'مهام النهارده')} ${md}/3   🔥 ${streakNow()}`, W / 2, p.y + 292.5, 13, md === 3 ? '#1d8a4f' : '#555', 'center', false, 600);
  ctx.restore();
  if (overTimer > 20) { bigBtn(B.again, L('↻  PLAY AGAIN', '↻  العب تاني'), RED_A, RED, { pulse: true, alpha: overTimer > 40 ? 1 : 0.5 }); glassBtn(B.change, L('Other games', 'ألعاب تانية'), { size: 16, active: true, depth: 7 }); igBtn(B.share, L('📸  Share', '📸  شارك')); drawRankStrip(); }
  if (bubble) drawBubble(W / 2 + 50, p.y - 70);
  drawParticles(0, 1);
}

// ================= Prize box =================
function drawBox() {
  const b = boxS; if (!b) return;
  const k = Math.min(1, b.t / 14), cy = H * 0.52, o = b.open ? Math.min(1, b.open / 22) : 0;
  ctx.fillStyle = `rgba(12,8,30,${0.82 * k})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, cy - 40); ctx.rotate(frames * 0.008); ctx.globalAlpha = 0.16 + 0.34 * o; for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); ctx.fillStyle = i % 2 ? '#ffd166' : '#fff'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-38, -640); ctx.lineTo(38, -640); ctx.fill(); } ctx.restore();
  ctx.save(); ctx.globalAlpha = k; txt3d(L('PRIZE BOX!', 'صندوق هدايا!'), W / 2, cy - 250, 44, '#fff', RED_D, 6);
  fitTxt(b.open ? '' : L(`Tap ${b.hp} more time${b.hp > 1 ? 's' : ''}!`, `دوس كمان ${b.hp} مرات!`), W / 2, cy - 206, 18, W - 60, '#ffd166', 'center', true); ctx.restore();
  const idle = !b.open && frames % 70 < 20 ? Math.sin(frames * 0.9) * 0.05 : 0, s = (0.4 + 0.6 * (1 - Math.pow(1 - k, 3))) * (1 + (3 - b.hp) * 0.06 + b.shake * 0.12);
  ctx.save(); ctx.translate(W / 2, cy + 60); ctx.rotate(idle + Math.sin(frames * 1.5) * b.shake * 0.14); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 64, 96, 16, 0, 0, 7); ctx.fill();
  side3d(-72, -40, 144, 100, '#e11d3a', 30); const bg = ctx.createLinearGradient(0, -40, 0, 60); bg.addColorStop(0, '#ff5468'); bg.addColorStop(1, '#b4011c'); ctx.fillStyle = bg; ctx.fillRect(-72, -40, 144, 100); ctx.fillStyle = '#ffd166'; ctx.fillRect(-13, -40, 26, 100); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-72, -40, 144, 8);
  if (o > 0) { const g = ctx.createLinearGradient(0, -40, 0, -260); g.addColorStop(0, `rgba(255,240,170,${0.85 * o})`); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-66, -44); ctx.lineTo(-130, -260); ctx.lineTo(150, -260); ctx.lineTo(80, -50); ctx.fill(); }
  ctx.save(); ctx.translate(o * 150, -40 - o * 190 + o * o * 90); ctx.rotate(o * 2.2); ctx.globalAlpha = 1 - Math.max(0, o - 0.6) * 2.5; side3d(-82, -32, 164, 32, '#ff5468', 32); ctx.fillStyle = '#ff5468'; ctx.fillRect(-82, -32, 164, 32); ctx.fillStyle = '#ffd166'; ctx.fillRect(-14, -32, 28, 32);
  ctx.fillStyle = '#ffc83d'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(d * 24 + 8, -54, 25, 14, d * 0.5, 0, 7); ctx.fill(); } ctx.fillStyle = '#e0a020'; ctx.beginPath(); ctx.arc(8, -50, 9, 0, 7); ctx.fill(); ctx.restore(); ctx.restore();
  if (b.prize && b.open > 10) {
    const q = b.prize, e = 1 - Math.pow(1 - Math.min(1, (b.open - 10) / 26), 3), y = cy + 10 - e * 120;
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(e, e); if (q.k === 'pw') drawOrb(q.p, 0, 0, 52); else if (q.k === 'skin') drawRedi(0, 70, 0.72, { mood: 'party', skin: q.skin, xmas: false, yaw: Math.sin(frames * 0.05) * 0.7 }); else { ctx.rotate(Math.sin(frames * 0.07) * 0.2); ico('key', 0, 0, 112); } ctx.restore();
    if (b.open > 30) { ctx.globalAlpha = Math.min(1, (b.open - 30) / 10); txt3d(L(q.en, q.ar), W / 2, cy + 168, 36, '#fff', RED_D, 5); fitTxt(L(q.sub[0], q.sub[1]), W / 2, cy + 206, 18, W - 60, '#ffd166', 'center', true, 600); ctx.globalAlpha = 1; }
    if (b.open > 55) txt(T(L('Space to continue', 'Space للمتابعة'), L('Tap to continue', 'دوس للمتابعة')), W / 2, cy + 250, 15, `rgba(255,255,255,${0.6 + 0.4 * Math.sin(frames * 0.15)})`, 'center', true, 600);
  }
  drawParticles(0, 1);
}

// ================= Every frame, whatever is on screen =================
function updateLook() {
  const tx = TOUCH ? (hold ? (hold.now.x - W / 2) / W : 0) + Math.sin(frames * 0.013) * 0.28 : (pointer.x - W / 2) / (W / 2), ty = TOUCH ? Math.sin(frames * 0.017) * 0.25 : (pointer.y - H / 2) / (H / 2);
  para.x += (Math.max(-1, Math.min(1, tx)) - para.x) * 0.07; para.y += (Math.max(-1, Math.min(1, ty)) - para.y) * 0.07;
  if (carPos === null) carPos = gIdx;
  if (!hold || hold.drag !== 'car') { const n = GAMES.length; let d = ((gIdx - carPos + n / 2) % n + n) % n - n / 2; carPos += d * 0.17; if (Math.abs(d) < 0.002) carPos = gIdx; }
  if (!hold || hold.drag !== 'spin') { spin += spinV; spinV *= 0.965; if (Math.abs(spinV) < 0.03) { spinV = 0; const full = Math.round(spin / (Math.PI * 2)) * Math.PI * 2; spin += (full - spin) * 0.1; } }
  if (state === 'play') { const s = modeScore(); if (s > scoreShown + 0.5) { scorePop = Math.min(1, scorePop + 0.14); scoreShown += Math.max(1, (s - scoreShown) * 0.2); if (scoreShown > s) scoreShown = s; } else scoreShown = s; scorePop *= 0.88; }
  if (state === 'over' && overTimer > 18 && overTimer < 64 && overTimer % 3 === 0 && score() > 0) FX.tick((overTimer - 18) / 2);
  if (state === 'over' && xpAnim && xpAnim.left <= 0 && xpAnim.ups > 0 && !xpAnim.shown && overTimer > 150) { xpAnim.shown = true; openBox(); }
}
// Screen change: the red curtain opens through a house-shaped door.
function finishFx() {
  if (state !== lastState) { if (state === 'play' || (lastState === 'play' && state === 'title') || (lastState === 'over' && state === 'title')) { wipeF = frames; FX.whoosh(); } lastState = state; }
  const k = (frames - wipeF) / 34; if (k >= 1 || k < 0 || ctx.canvas !== cv) return;
  const e = k * k * (3 - 2 * k), R = 30 + Math.hypot(W, H) * 1.5 * e * e, cx = W / 2, cy = H * 0.52, rot = (1 - e) * 0.5;
  const house = s => { const pt = [[0, -1], [0.98, -0.1], [0.74, -0.1], [0.74, 0.9], [-0.74, 0.9], [-0.74, -0.1], [-0.98, -0.1]]; pt.forEach(([x, y], i) => { const X = (x * Math.cos(rot) - y * Math.sin(rot)) * R * s + cx, Y = (x * Math.sin(rot) + y * Math.cos(rot)) * R * s + cy; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.closePath(); };
  ctx.save(); for (const [c, s] of [[RED_D, 1.12], [RED, 1.05], [RED_A, 1]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.rect(0, 0, W, H); house(c === RED_D ? 1 : c === RED ? 1.06 : 1.13); ctx.fill('evenodd'); }
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.beginPath(); house(1); ctx.stroke(); ctx.restore();
}
