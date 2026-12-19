// KWREDi Games: the animated "how to play". KWREDi explains each game in his own voice with three little live scenes.
// Opens by itself before the first run of a game, and any time from the ? button.
'use strict';

let howS = null;
const HOW_STEP = 290;   // frames per scene before it moves on by itself
const HOW = {
  tower: [
    ['Tap to drop the floor', 'دوس عشان الدور ينزل'],
    ['Land it dead centre = PERFECT. Chain them for ×2, ×3, ×5!', 'نزّله في النص بالظبط = مظبوط. وصّلهم ورا بعض ×٢ ×٣ ×٥!'],
    ['Tap ghosts, catch gifts and smash piñatas for powers', 'دوس على الأشباح وامسك الهدايا وكسّر البينياتا عشان القوى'],
  ],
  compound: [
    ['Swipe ↔ to steer the crane, tap to drop', 'اسحب ↔ عشان توجّه الونش ودوس عشان ينزل'],
    ['Finish the roof and the home is SOLD', 'خلّص السقف والبيت يتباع'],
    ['Perfect drops build a combo. Ghosts and gifts bring powers', 'النزلات المظبوطة بتعمل كومبو. والأشباح والهدايا فيها قوى'],
  ],
  furnish: [
    ['Swipe each item to its own room', 'اسحب كل حاجة لأوضتها'],
    ['Be quick! Fill a room to light it up and win a bonus', 'بسرعة! املا الأوضة عشان تنوّر وتاخد بونص'],
    ['Tap junk to smash it, and swipe like crazy at piñatas!', 'دوس على الكراكيب تكسّرها، واسحب بجنون على البينياتا!'],
  ],
  hunt: [
    ['Drag KWREDi under the homes with the star', 'اسحب ريدي تحت البيوت اللي عليها نجمة'],
    ['Stay away from the ghosts. Each one takes a heart', 'ابعد عن الأشباح. كل شبح بياخد قلب'],
    ['Is it a boss? Keep catching stars to hit him!', 'الشبح الكبير جه؟ كمّل امسك النجوم وهي هتضربه!'],
  ],
  maze: [
    ['Swipe to run and find every key', 'اسحب عشان تجري ولاقي كل المفاتيح'],
    ['Your weapon fires by itself. Tap to dash through ghosts!', 'سلاحك بيضرب لوحده. دوس عشان تندفع جوه الأشباح!'],
    ['Beat the Maze Keeper and run through the door', 'اهزم حارس المتاهة واجري على الباب'],
  ],
};
const HOW_KEYS = {   // the same steps, worded for a keyboard
  tower: [['Press Space to drop the floor', 'اضغط Space عشان الدور ينزل'], null, ['Click ghosts, catch gifts and smash piñatas for powers', 'دوس على الأشباح وامسك الهدايا وكسّر البينياتا عشان القوى']],
  compound: [['← → steer the crane, Space drops', '← → توجّه الونش و Space ينزّل'], null, null],
  furnish: [['Press the arrow of the right room', 'اضغط سهم الأوضة الصح'], null, ['Space smashes junk. Hit the arrows like crazy at piñatas!', 'Space بيكسّر الكراكيب. واضرب الأسهم بجنون على البينياتا!']],
  hunt: [['Move the mouse, or hold ← →. Catch the homes with the star', 'حرّك الماوس أو دوس ← →. وامسك البيوت اللي عليها نجمة'], null, null],
  maze: [['Arrows run. Find every key', 'الأسهم للجري. لاقي كل المفاتيح'], ['Your weapon fires by itself. Space dashes through ghosts!', 'سلاحك بيضرب لوحده. Space يندفع جوه الأشباح!'], null],
};
const howSeen = m => store.get('kst-how-' + m) === '1';
function openHow(m, then) {
  howS = { mode: m, step: 0, t: 0, f: 0, then: then || null }; store.set('kst-how-' + m, '1');
  FX.whoosh(); say(m === 'hunt' && !clipPath('q_hunt', lang) ? 'h_start' : 'q_' + m, true);
}
function howNext() {
  const h = howS; FX.swish(1);
  if (h.step < 2) { h.step++; h.t = 0; } else closeHow();
}
function closeHow() { const h = howS; howS = null; bubble = null; try { if (curVoice) curVoice.stop(); } catch (e) {} if (h.then) h.then(); }
const howBtns = () => { const y = howBox().y + 468; return { go: { x: W / 2 - 110, y, w: 220, h: 58 }, skip: { x: W - 92, y: howBox().y + 14, w: 62, h: 34 } }; };
const howBox = () => ({ x: 18, y: Math.max(safeTop + 20, H / 2 - 285), w: W - 36, h: 556 });
function howTap(pt) { const b = howBtns(); if (inRect(pt, b.skip)) { FX.release(); closeHow(); } else howNext(); }
function howKey(k) { if (k === 'escape') { FX.release(); closeHow(); } else if (['enter', ' ', 'arrowright'].includes(k)) howNext(); }
function updateHow() { const h = howS; if (!h) return; h.f++; h.t++; if (h.t > HOW_STEP && h.step < 2) { h.step++; h.t = 0; FX.swish(1); } }

// ---------- Scene helpers ----------
/** The pointing hand. `d` is how far it is pressed (0..1). */
function drawHand(x, y, d = 0, s = 1) {
  if (d > 0.5) { ctx.strokeStyle = `rgba(255,255,255,${0.9 * d})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 12 + d * 12, 0, 7); ctx.stroke(); }
  ctx.save(); ctx.translate(x, y + (1 - d) * 12); ctx.scale(s * (1 - d * 0.08), s * (1 - d * 0.08)); ctx.rotate(-0.25);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; roundRect(-5, 4, 15, 34, 7); ctx.fill(); roundRect(-13, 25, 35, 32, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b2b38'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 3); ctx.quadraticCurveTo(0, -5, 6, 3); ctx.lineTo(6, 20); ctx.quadraticCurveTo(13, 17, 14, 24); ctx.quadraticCurveTo(21, 22, 20, 30); ctx.lineTo(19, 44); ctx.quadraticCurveTo(18, 54, 6, 54); ctx.quadraticCurveTo(-8, 54, -12, 42); ctx.lineTo(-17, 31); ctx.quadraticCurveTo(-17, 25, -11, 27); ctx.lineTo(-6, 32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = RED_A; roundRect(-10, 50, 28, 11, 4); ctx.fill(); ctx.stroke(); ctx.restore();
}
function howFloor(x, y, w, c = '#f1e4ca') { side3d(x, y, w, 30, c, 12); ctx.fillStyle = c; ctx.fillRect(x, y, w, 30); ctx.fillStyle = '#7fb3d8'; for (let i = 0; i < Math.floor(w / 22); i++) { roundRect(x + 8 + i * 22, y + 7, 13, 15, 2); ctx.fill(); } ctx.fillStyle = '#b79f78'; ctx.fillRect(x, y + 26, w, 4); }
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
function howSky(c1, c2) { const g = ctx.createLinearGradient(0, 0, 0, 280); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, 400, 300); }
function howBadge(s, x, y, c, k = 1) { if (k <= 0) return; ctx.save(); ctx.translate(x, y); const z = 1 + (1 - Math.min(1, k)) * 1.6; ctx.scale(z, z); ctx.globalAlpha = Math.min(1, k * 1.5); ctx.rotate(-0.06); txt3d(s, 0, 0, 30, '#fff', shade(c, -0.35), 4); ctx.restore(); }

// ---------- The scenes: 400 × 280, redrawn every frame. t counts frames in the step. ----------
const SCENE = {
  tower(step, t) {
    howSky('#4aa8ff', '#cfeaff');
    if (step < 2) {
      const c = t % 140, n = step === 1 ? Math.min(3, Math.floor(t / 70)) : 0, dropT = 78, fallK = ease((c - dropT) / 14), sx = c < dropT ? Math.sin((c - dropT) * 0.045) * 90 : 0, base = 238;
      howFloor(140, base, 120); howFloor(140, base - 30, 120, '#e8d7b6');
      if (step === 0) {
        const y = 60 + (base - 60 - 60) * fallK, x = 140 + sx;
        if (fallK < 1) { ctx.strokeStyle = '#3b3b40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + 60, y - 34); ctx.lineTo(x + 116, y); if (fallK === 0) { ctx.moveTo(x + 60, y - 34); ctx.lineTo(x + 60, 0); } ctx.stroke(); }
        howFloor(x, y, 120); drawRedi(x + 60, y, 0.24, { mood: fallK >= 1 ? 'party' : 'focus', squash: fallK >= 1 ? Math.max(0, 0.3 - (c - 92) * 0.02) : 0 });
        drawHand(318, 176, c > 62 && c < 90 ? 1 : 0); if (fallK >= 1) howBadge(L('PERFECT!', 'مظبوط!'), 200, 40, '#ffb020', (c - 92) / 8);
      } else {
        for (let i = 0; i < n; i++) howFloor(140, base - 60 - i * 30, 120, i % 2 ? '#e8d7b6' : '#f1e4ca');
        const k = ease(((t % 70) - 30) / 14), y = 10 + (base - 60 - n * 30 - 10) * (n < 3 ? k : 1); if (n < 3) howFloor(140, y, 120); drawRedi(200, n < 3 ? y : base - 120, 0.22, { mood: 'party' });
        ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(200, 0); ctx.lineTo(200, 280); ctx.stroke(); ctx.setLineDash([]);
        ['×2', '×3', '×5'].forEach((s, i) => howBadge(s, 60, 200 - i * 62, ['#ffd166', '#ff8a3d', '#ff3d7f'][i], (t - 50 - i * 70) / 8));
      }
    } else {
      const c = t % 150, hit = c > 60; if (!hit) drawGhost({ x: 110, y: 110 + Math.sin(t * 0.06) * 8, t, s: 1.3, face: 1 }, 0, true); else { const k = ease((c - 60) / 24); for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.fillStyle = ['#ffd166', '#fff', '#c9b6ff'][i % 3]; ctx.globalAlpha = 1 - k; star(110 + Math.cos(a) * 70 * k, 110 + Math.sin(a) * 70 * k, 9, 4); } ctx.globalAlpha = 1; drawOrb(['shield', 'magnet', 'double'][Math.floor(t / 150) % 3], 110, 110 + k * 20, 26 * k); }
      drawPinata(300, 118, 1.5, c > 60 && c % 22 < 8 ? 8 : 0, t); drawHand(c < 80 ? 128 : 318, c < 80 ? 128 : 140, (c > 48 && c < 66) || (c > 80 && c % 22 < 8) ? 1 : 0); drawRedi(200, 276, 0.3, { mood: 'happy', lookX: c < 80 ? -0.8 : 0.8, lookY: -0.5 });
    }
  },
  compound(step, t) {
    howSky('#6fcf97', '#dff5e4'); ctx.fillStyle = '#8fbf6a'; ctx.fillRect(0, 246, 400, 40);
    if (step === 0) {
      const c = t % 150, sx = c < 50 ? -70 + c * 0.6 : c < 90 ? -40 + (c - 50) : 0, k = ease((c - 104) / 14), y = 64 + 122 * k, x = 130 + (c < 90 ? sx : 0); howFloor(130, 216, 140, '#f5e7cc'); howFloor(x, y, 140, '#f5e7cc'); if (k <= 0) { ctx.strokeStyle = '#3b3b40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 70, 0); ctx.lineTo(x + 70, 34); ctx.lineTo(x + 4, 64); ctx.moveTo(x + 70, 34); ctx.lineTo(x + 136, 64); ctx.stroke(); }
      drawRedi(x + 70, y, 0.24, { mood: k >= 1 ? 'party' : 'idle' }); drawHand(c < 90 ? 250 + sx : 300, 150, (c > 40 && c < 88) || (c > 96 && c < 112) ? 1 : 0); if (c > 40 && c < 88) txt('➜', 300 + sx, 130, 30, '#fff', 'center', true);
    } else if (step === 1) {
      const c = t % 150, k = ease((c - 40) / 26); drawMiniHome(HOMES[0], 200, 250, 2.6); if (k < 1) { ctx.fillStyle = '#dff5e4'; ctx.globalAlpha = 1 - k; ctx.fillRect(90, 90, 220, 72); ctx.globalAlpha = 1; }
      if (c > 70) { ctx.save(); ctx.translate(200, 110); ctx.rotate(-0.16); const z = 1 + Math.max(0, 1 - (c - 70) / 8) * 2; ctx.scale(z, z); ctx.strokeStyle = RED_A; ctx.lineWidth = 6; ctx.fillStyle = 'rgba(255,255,255,.92)'; roundRect(-78, -27, 156, 54, 12); ctx.fill(); ctx.stroke(); txt(L('SOLD!', 'اتباع!'), 0, 1, 36, RED_A, 'center', false, 700); ctx.restore(); } drawRedi(60, 262, 0.3, { mood: c > 70 ? 'party' : 'happy', lookX: 0.8 });
    } else SCENE.tower(2, t);
  },
  furnish(step, t) {
    ctx.fillStyle = CHAR; ctx.fillRect(0, 0, 400, 300); const R = { up: [8, 8, 384, 74, 'bed'], left: [8, 90, 112, 100, 'kitchen'], right: [280, 90, 112, 100, 'living'], down: [8, 198, 384, 74, 'bath'] };
    for (const d in R) { const [x, y, w, h, k] = R[d]; ctx.fillStyle = ROOMS[k].floor; roundRect(x, y, w, h, 8); ctx.fill(); txt(`${L(ROOMS[k].en, ROOMS[k].ar)}`, x + w / 2, y + 16, 14, CHAR, 'center', false, 700); }
    ctx.fillStyle = '#fbf3e6'; roundRect(128, 90, 144, 100, 8); ctx.fill();
    if (step < 2) {
      const len = step ? 62 : 120, i = Math.floor(t / len) % 4, c = t % len, [e, dx, dy] = [['🛏️', 0, -1], ['📺', 1, 0], ['🛁', 0, 1], ['🍳', -1, 0]][i], st = step ? 22 : 56, k = ease((c - st) / 16), x = 200 + dx * 136 * k, y = 138 + dy * 96 * k;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 30 * (1 - k * 0.3), 0, 7); ctx.fill(); ctx.font = `${34 * (1 - k * 0.2)}px ${FONT_STD}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y + 2); ctx.textBaseline = 'alphabetic'; drawHand(200 + dx * 60 * k + 14, 150 + dy * 50 * k, c > st - 8 && c < st + 16 ? 1 : 0);
      if (k >= 1) howBadge(step ? `⚡ ×${Math.min(5, 2 + Math.floor(t / 62))}` : '✓', x, y - 2, step ? '#ff8a3d' : '#2fb36b', (c - st - 16) / 6);
    } else { const hit = t % 16 < 8, a = Math.floor(t / 16) % 4, d = [[1, 0], [-1, 0], [0, 1], [0, -1]][a]; drawPinata(200, 138, 1.5, hit ? 8 : 0, t); drawHand(200 + d[0] * 46 + 10, 150 + d[1] * 36, hit ? 1 : 0); if (t % 100 > 70) { howBadge('🔑 🔑 🔑', 200, 70, '#ffb020', (t % 100 - 70) / 8); } }
  },
  hunt(step, t) {
    howSky(step === 2 ? '#3b2a78' : '#ff9ec0', step === 2 ? '#b98be0' : '#ffe3ec');
    const starHome = (x, y, s = 1.05) => { const g = ctx.createRadialGradient(x, y - 22, 8, x, y - 22, 66); g.addColorStop(0, 'rgba(255,214,90,.85)'); g.addColorStop(1, 'rgba(255,214,90,0)'); ctx.fillStyle = g; ctx.fillRect(x - 66, y - 88, 132, 132); drawMiniHome(HOMES[0], x, y, s); ico('star', x, y - 74, 28); };
    const mark = (x, c, k) => { ctx.globalAlpha = 0.3 + 0.7 * k; ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, 268, 50 - 18 * k, 10 - 3 * k, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; };
    const me = (x, mood) => drawRedi(x, 266, 0.34, { mood, lookX: 0.5, lookY: -0.8 });
    if (step === 0) {
      const c = t % 160, k = ease((c - 20) / 60), x = 110 + 170 * k, y = Math.min(214, -20 + c * 2.1), on = c < 112; ctx.globalAlpha = 0.6; drawMiniHome(HOMES[1], 90, (c * 1.6 + 60) % 320, 0.8); ctx.globalAlpha = 1;
      if (on) { mark(280, '#ffd166', c / 112); starHome(280, y); } me(x, on ? 'happy' : 'party'); drawHand(x + 20, 232, c > 14 && c < 100 ? 1 : 0); if (!on) howBadge(L('YES!', 'هو ده!'), 280, 120, '#ffb020', (c - 112) / 8);
    } else if (step === 1) {
      const c = t % 150, y = -30 + c * 2.5, x = 200 - 120 * ease((c - 34) / 34); if (y < 300) { mark(200, '#ff3045', Math.min(1, y / 230)); drawGhost({ x: 200, y, t, s: 1.35, face: 1 }, 0, true); }
      me(x, c > 30 && c < 100 ? 'scared' : 'happy'); drawHand(x + 20, 232, c > 26 && c < 76 ? 1 : 0); heart(330, 60, 2.6 + Math.sin(t * 0.12) * 0.2, true); if (c > 104) howBadge(L('SAFE!', 'نجينا!'), 130, 130, '#2fb36b', (c - 104) / 8);
    } else {
      const c = t % 90, n = Math.floor(t / 90) % 3, hp = 1 - (n + (c > 62 ? 1 : 0)) / 3, hx = 200 + (n - 1) * 90, up = ease((c - 38) / 24);
      drawBigGhost({ kind: 'land', t, big: 1.25, face: -1, hit: c > 62 && c < 72 ? 5 : 0 }, 200, 112, 1); ctx.fillStyle = 'rgba(0,0,0,.4)'; roundRect(120, 10, 160, 12, 6); ctx.fill(); ctx.fillStyle = RED_A; roundRect(120, 10, Math.max(8, 160 * hp), 12, 6); ctx.fill();
      if (c < 38) { mark(hx, '#ffd166', c / 38); starHome(hx, 80 + c * 3.8, 0.85); } else if (c < 62) ico('star', hx + (200 - hx) * up, 214 - 104 * up, 40); me(hx, c > 38 ? 'party' : 'happy');
    }
  },
  maze(step, t) {
    const G = ['1111111111', '1000000001', '1011110101', '1000000101', '1111011101', '1000000001', '1111111111'], s = 40, Wd = MZW[0]; ctx.fillStyle = Wd.bg; ctx.fillRect(0, 0, 400, 300);
    G.forEach((r, y) => [...r].forEach((c, x) => { if (c === '0') { ctx.fillStyle = (x + y) % 2 ? Wd.f1 : Wd.f2; ctx.fillRect(x * s, y * s, s, s); } })); G.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') { if (G[y + 1] && G[y + 1][x] === '0') { ctx.fillStyle = Wd.face; ctx.fillRect(x * s, y * s + s - 9, s, 10); } ctx.fillStyle = Wd.top; ctx.fillRect(x * s, y * s - 9, s, s); ctx.fillStyle = Wd.edge; ctx.fillRect(x * s, y * s - 9, s, 3); } }));
    const at = (p, k) => { const n = p.length - 1, f = Math.max(0, Math.min(n - 0.001, k * n)), i = Math.floor(f), q = f - i; return [p[i][0] + (p[i + 1][0] - p[i][0]) * q, p[i][1] + (p[i + 1][1] - p[i][1]) * q]; };
    if (step === 0) { const c = t % 190, k = Math.min(1, c / 150), [x, y] = at([[60, 60], [200, 60], [340, 60], [340, 140], [340, 220], [200, 220]], k); if (k < 0.36) ico('key', 200, 58, 26); if (k < 0.78) ico('key', 340, 178, 26); ico('key', 200, 218, k < 0.98 ? 26 : 0.01); drawRedi(x, y + 16, 0.17, { mood: 'happy', lookX: 0.7 }); const dn = k > 0.4 && k < 0.78; drawHand(120 + (dn ? 0 : (c % 50) * 0.8), 150 + (dn ? (c % 50) * 0.8 : 0), 1); }
    else if (step === 1) { const c = t % 150, d = c > 96, x = d ? 130 + Math.min(1, (c - 96) / 26) * 190 : 60 + c * 0.73; if (c < 60) drawGhost({ x: 230, y: 56, t, s: 0.75, face: -1 }, 0, true); if (c > 20 && c < 60) { ctx.fillStyle = '#ffb84d'; star(x + ((c * 6) % 130), 54, 7, 5); } if (c >= 60 && c < 84) howBadge('+50', 230, 50, '#ffb020', (c - 60) / 8); for (let i = 0; i < 2; i++) if (c < 106 + i * 8) drawGhost({ x: 260 + i * 46, y: 56, t: t + i * 9, s: 0.7, face: -1, tint: i ? 'rgba(255,175,210,.96)' : null }, 0, true); if (d) for (let i = 3; i > 0; i--) { ctx.globalAlpha = 0.2; drawRedi(x - i * 16, 76, 0.17, { mood: 'party' }); } ctx.globalAlpha = 1; drawRedi(x, 76, 0.17, { mood: d ? 'party' : 'happy', lookX: 0.8 }); drawHand(200, 170, d && c < 116 ? 1 : 0); }
    else { const c = t % 200, x = c < 110 ? 80 : 80 + ease((c - 110) / 60) * 246; drawMiniHome(HOMES[0], 340, 238, 0.7); if (c < 104) { const dead = c > 80; drawBigGhost({ kind: 'keeper', t, big: 1.5, face: -1, hit: c > 20 && c % 18 < 6 ? 5 : 0, dead, dt: (c - 80) * 2.4 }, 230, 196, 1); if (c < 80) { ctx.fillStyle = '#ffb84d'; star(90 + (c * 7) % 120, 206, 8, 5); ctx.fillStyle = 'rgba(0,0,0,.5)'; roundRect(160, 120, 140, 12, 6); ctx.fill(); ctx.fillStyle = RED_A; roundRect(160, 120, 140 * (1 - c / 84), 12, 6); ctx.fill(); } } else ico('lock', 340, 180 - ease((c - 104) / 20) * 30, 22 * (1 - ease((c - 104) / 20)) + 0.01); drawRedi(x, 236, 0.18, { mood: c > 104 ? 'party' : 'happy', lookX: 0.8 }); if (c > 172) howBadge(L('HOME!', 'وصلنا!'), 200, 90, '#2fb36b', (c - 172) / 8); }
  },
};

function drawHow() {
  const h = howS; if (!h) return;
  const b = howBox(), k = Math.min(1, h.f / 18), e = 1 - Math.pow(1 - k, 3), G = GAMES.find(g => g.k === h.mode), hb = howBtns(), line = (!TOUCH && HOW_KEYS[h.mode][h.step]) || HOW[h.mode][h.step];
  ctx.fillStyle = `rgba(10,8,24,${0.78 * k})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(0, (1 - e) * 160); ctx.globalAlpha = e;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(b.x + 4, b.y + 20, b.w, b.h, 34); ctx.fill(); ctx.fillStyle = '#b3b7ca'; roundRect(b.x, b.y + 11, b.w, b.h, 34); ctx.fill(); ctx.fillStyle = '#fff'; roundRect(b.x, b.y, b.w, b.h, 34); ctx.fill();
  fitTxt(`${G.icon} ${L(G.en, G.ar)}`, b.x + 24, b.y + 33, 24, b.w - 130, RED, 'left');
  glassBtn(hb.skip, L('Skip', 'تخطي'), { size: 14, depth: 4 });
  const sx = b.x + 22, sy = b.y + 58; ctx.fillStyle = '#d4d7e4'; roundRect(sx - 6, sy - 6, 412, 292, 22); ctx.fill();
  ctx.save(); roundRect(sx, sy, 400, 280, 18); ctx.clip(); ctx.translate(sx, sy); ctx.lineWidth = 1; SCENE[h.mode](h.step, h.t);
  const w = Math.min(1, h.t / 14); if (w < 1 && h.f > 20) { ctx.globalAlpha = 1; ctx.fillStyle = RED_A; ctx.fillRect(400 * ease(w), 0, 400, 300); ctx.fillStyle = RED_D; ctx.fillRect(400 * ease(w), 0, 14, 300); } ctx.restore(); ctx.globalAlpha = e;
  // KWREDi reads it out
  drawRedi(b.x + 56, b.y + 452, 0.42, { mood: redi.talk > 0 ? 'happy' : 'idle', talk: redi.talk, blink: redi.blink > 0, lookX: 0.6, lookY: -0.4, skin: SKINS[skinIdx].k });
  ctx.fillStyle = '#fff0f1'; roundRect(b.x + 108, b.y + 362, b.w - 130, 84, 20); ctx.fill(); ctx.beginPath(); ctx.moveTo(b.x + 112, b.y + 396); ctx.lineTo(b.x + 96, b.y + 408); ctx.lineTo(b.x + 112, b.y + 416); ctx.fill();
  const ls = wrap(L(line[0], line[1]), b.w - 160, 18).slice(0, 3), ar = lang === 'ar'; ls.forEach((l, i) => txt(l, ar ? b.x + b.w - 38 : b.x + 124, b.y + 405 + (i - (ls.length - 1) / 2) * 23, 18, CHAR, ar ? 'right' : 'left', false, 600));
  for (let i = 0; i < 3; i++) { ctx.fillStyle = i === h.step ? RED_A : '#d9dbe6'; roundRect(W / 2 - 34 + i * 24 - (i === h.step ? 4 : 0), b.y + 456, i === h.step ? 24 : 12, 6, 3); ctx.fill(); }
  bigBtn(hb.go, h.step < 2 ? L('NEXT  ▶', 'اللي بعده  ◀') : h.then ? L("LET'S PLAY!", 'يلا نلعب!') : L('GOT IT!', 'فهمت!'), RED_A, RED, { size: 24, pulse: h.step === 2 });
  ctx.restore();
}
