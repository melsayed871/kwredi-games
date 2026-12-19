// KWREDi Games: real songs and layered sound effects.
// Loaded before the game script in index.html and shares its globals (actx, musicBus, sfxBus, state, mode ...).
'use strict';

// ================= Songs (music/tracks.json) =================
// Each slot names a seamless loop made with scripts/make_loop.sh. Slots can share a file. If a song is missing or
// still loading, the built-in chiptune plays instead.
const SONG = { list: null, asked: false, buf: {}, recent: [], busy: null, failed: {}, node: null, gain: null, filter: null, file: null };
const SONGS_KEPT = 3;   // decoded songs are large, so only the last few stay in memory

function bossFight() {
  return (mode === 'hunt' && !!hz && !!hz.boss && !hz.boss.dead) || (mode === 'maze' && !!mz && !!mz.boss && !mz.boss.dead);
}
function songSlot() {
  if (state === 'play' && !death) return bossFight() ? 'boss' : mode;
  return xmas ? 'xmas' : 'menu';
}
const songFor = slot => SONG.list && (SONG.list[slot] || SONG.list.menu) || null;

function loadSong(e) {
  if (!e || SONG.buf[e.file] || SONG.busy || (SONG.failed[e.file] || 0) > performance.now()) return;
  SONG.busy = e.file;
  fetch('music/' + e.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(a => actx.decodeAudioData(a)).then(b => { SONG.buf[e.file] = b; keepSong(e.file); })
    .catch(() => { SONG.failed[e.file] = performance.now() + 20000; })
    .finally(() => { SONG.busy = null; });
}
function keepSong(file) {
  SONG.recent = [file, ...SONG.recent.filter(f => f !== file)];
  for (const f of SONG.recent.slice(SONGS_KEPT)) if (f !== SONG.file) delete SONG.buf[f];
  SONG.recent = SONG.recent.filter(f => SONG.buf[f]);
}
function playSong(e) {
  const b = SONG.buf[e.file], t = actx.currentTime;
  if (!SONG.filter) { SONG.filter = actx.createBiquadFilter(); SONG.filter.type = 'lowpass'; SONG.filter.frequency.value = 18000; SONG.filter.Q.value = 0.6; SONG.filter.connect(musicBus); }
  stopSong(0.5);
  const s = actx.createBufferSource(), g = actx.createGain();
  // Some browsers keep the MP3 encoder's padding, others trim it: place the loop points to suit.
  const pad = b.duration > e.dur + 0.012 ? 1105 / 44100 : 0;
  s.buffer = b; s.loop = true; s.loopStart = pad; s.loopEnd = Math.min(b.duration, pad + e.dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(e.vol || 0.62, t + 0.5);
  s.connect(g).connect(SONG.filter); s.start(t, pad);
  SONG.node = s; SONG.gain = g; SONG.file = e.file; keepSong(e.file);
}
function stopSong(fade = 0.3) {
  if (!SONG.node) return;
  const n = SONG.node, g = SONG.gain, t = actx.currentTime;
  g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3);
  try { n.stop(t + fade + 0.2); } catch (e) {}
  SONG.node = SONG.gain = null; SONG.file = null;
}
/** Runs every 40 ms with the music clock. Returns true while a real song is playing. */
function songTick() {
  if (!SONG.asked) {
    SONG.asked = true;
    if (location.protocol.startsWith('http')) fetch('music/tracks.json').then(r => r.ok ? r.json() : null).then(l => { SONG.list = l; }).catch(() => {});
  }
  if (!SONG.list || !musicOn) { if (SONG.node) stopSong(); return false; }
  const e = songFor(songSlot()); if (!e) return false;
  if (SONG.file !== e.file) { if (SONG.buf[e.file]) playSong(e); else loadSong(e); }
  else if (state === 'title') loadSong(songFor(mode));                                  // get the next game's song ready
  else if (state === 'play' && (mode === 'maze' || mode === 'hunt')) loadSong(songFor('boss'));
  if (SONG.node) {
    const t = actx.currentTime, muffled = paused || drawerS || (typeof boxS !== 'undefined' && boxS) || (typeof howS !== 'undefined' && howS);
    SONG.filter.frequency.setTargetAtTime(muffled ? 750 : slowT > 0 ? 1700 : 18000, t, 0.12);
    SONG.node.playbackRate.setTargetAtTime(state === 'play' && slowT > 0 ? 0.86 : state === 'play' && combo >= 5 ? 1.05 : 1, t, 0.25);
  }
  return !!SONG.node;
}

// ================= Sound effect building blocks =================
let verbIn = null;
function fxReady() {
  if (!actx || !sfxBus || !soundOn) return false;
  if (!verbIn) {   // a small bright room, shared by everything that should ring
    const n = Math.floor(actx.sampleRate * 1.1), b = actx.createBuffer(2, n, actx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    const cv0 = actx.createConvolver(); cv0.buffer = b;
    verbIn = actx.createGain(); verbIn.gain.value = 0.32; verbIn.connect(cv0).connect(sfxBus);
  }
  return true;
}
/** One pitched voice, with optional glide and reverb. */
function ping(f, dur, vol, o = {}) {
  if (!fxReady()) return;
  const os = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + (o.delay || 0), a = o.attack || 0.004;
  os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t);
  if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
  if (o.detune) os.detune.value = o.detune;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
  let out = os.connect(g);
  if (o.lp) { const fl = actx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.lp, t); fl.frequency.exponentialRampToValueAtTime(Math.max(200, o.lpTo || o.lp * 0.3), t + dur); out = out.connect(fl); }
  out.connect(sfxBus); if (o.verb) { const s = actx.createGain(); s.gain.value = o.verb; out.connect(s).connect(verbIn); }
  os.start(t); os.stop(t + a + dur + 0.03);
}
/** A glassy bell: a note plus two inharmonic partials. */
function bell(midi, vol = 0.08, delay = 0, dur = 0.5, verb = 0.8) {
  const f = mtof(midi);
  ping(f, dur, vol, { delay, verb }); ping(f * 2.76, dur * 0.45, vol * 0.35, { delay, verb }); ping(f * 5.4, dur * 0.18, vol * 0.2, { delay });
}
/** Filtered noise that sweeps from f0 to f1: whooshes, hits and crowds. */
function hiss(dur, vol, f0, f1 = f0, o = {}) {
  if (!fxReady()) return;
  const s = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain(), t = actx.currentTime + (o.delay || 0), a = o.attack || 0.005;
  s.buffer = noiseBuf; s.loop = true; fl.type = o.type || 'bandpass'; fl.Q.value = o.q || 0.9;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + a + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
  const out = s.connect(fl).connect(g); out.connect(sfxBus); if (o.verb) { const v = actx.createGain(); v.gain.value = o.verb; out.connect(v).connect(verbIn); }
  s.start(t, Math.random() * 0.1); s.stop(t + a + dur + 0.03);
}
const thump = (vol = 0.3, f0 = 160, f1 = 42, dur = 0.2, delay = 0) => ping(f0, dur, vol, { to: f1, delay, attack: 0.002 });
/** A warm brass-like stab: detuned saws closing through a filter. */
function brass(notes, dur, vol, delay = 0) {
  for (const n of notes) for (const d of [-7, 7]) ping(mtof(n), dur, vol / notes.length, { type: 'sawtooth', detune: d, lp: 3200, lpTo: 700, delay, attack: 0.015, verb: 0.35 });
}
/** Turn the music down for a moment so a big sound lands. */
function duckMusic(sec = 0.4, k = 0.35) {
  if (!musicBus || !actx || actx.currentTime < duckUntil) return;
  const t = actx.currentTime, m = musicTarget();
  musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(m * k, t, 0.02); musicBus.gain.setTargetAtTime(m, t + sec, 0.18);
}

// ================= The effects =================
const PENTA = [0, 2, 4, 7, 9];
const FX = {
  // --- buttons and menus ---
  press() { thump(0.12, 260, 130, 0.05); hiss(0.025, 0.05, 2600, 1800); buzz(8); },
  release() { ping(620, 0.07, 0.07, { type: 'triangle', to: 1040 }); hiss(0.02, 0.03, 5200); },
  swish(d = 1) { hiss(0.16, 0.09, d > 0 ? 700 : 2400, d > 0 ? 2600 : 800, { q: 1.4 }); ping(d > 0 ? 520 : 620, 0.06, 0.05, { type: 'triangle', to: d > 0 ? 780 : 460, delay: 0.05 }); buzz(6); },
  whoosh() { hiss(0.42, 0.14, 260, 3400, { q: 1.1, attack: 0.12 }); ping(120, 0.35, 0.05, { to: 420, attack: 0.1 }); },
  no() { ping(220, 0.12, 0.1, { type: 'square', lp: 1200 }); ping(175, 0.18, 0.1, { type: 'square', lp: 1000, delay: 0.1 }); buzz([20, 40, 20]); },
  tick(i = 0) { ping(900 + i * 22, 0.025, 0.045, { type: 'triangle' }); },
  // --- building ---
  drop() { ping(560, 0.16, 0.08, { type: 'triangle', to: 260 }); hiss(0.14, 0.035, 1600, 500); },
  land(big) { thump(big ? 0.5 : 0.36, 150, 44, 0.2); hiss(0.09, 0.14, 900, 260); ping(92, 0.12, 0.12, { type: 'square', to: 60, lp: 500 }); },
  chop() { hiss(0.18, 0.2, 3200, 700, { q: 1.6 }); ping(310, 0.16, 0.09, { type: 'sawtooth', to: 120, lp: 1500 }); },
  oops() { ping(520, 0.34, 0.11, { type: 'triangle', to: 250, verb: 0.4 }); ping(330, 0.5, 0.1, { type: 'triangle', to: 110, delay: 0.2, verb: 0.4 }); thump(0.25, 110, 40, 0.3, 0.1); },
  // --- Home Setup ---
  place() { thump(0.22, 210, 85, 0.08); hiss(0.05, 0.07, 1500, 600); ping(640, 0.08, 0.045, { type: 'triangle', to: 860, delay: 0.03 }); buzz(10); },
  roomDone(n = 1) { [0, 4, 7, 12].forEach((s, i) => bell(70 + n * 2 + s, 0.085, i * 0.055, 0.55, 0.9)); hiss(0.3, 0.05, 2400, 7000, { attack: 0.1 }); buzz([14, 24, 30]); },
  smash() { thump(0.6, 190, 42, 0.2); hiss(0.22, 0.26, 3600, 500, { verb: 0.3 }); for (let i = 0; i < 4; i++) ping(900 + Math.random() * 1500, 0.07, 0.045, { type: 'square', lp: 5000, delay: 0.03 + i * 0.04 }); buzz([40, 20, 30]); },
  // --- combos ---
  combo(n) {
    const i = Math.min(Math.max(1, n), 16) - 1, m = 72 + PENTA[i % 5] + 12 * Math.floor(i / 5);
    bell(m, 0.1); ping(mtof(m + 12), 0.14, 0.04, { type: 'triangle', delay: 0.05 }); if (n >= 3) bell(m + 7, 0.055, 0.06);
  },
  rampage(l = 1) {
    duckMusic(0.7); hiss(0.3, 0.12, 400, 5200, { attack: 0.18 }); thump(0.55, 130, 36, 0.35, 0.16); hiss(0.22, 0.16, 4200, 900, { delay: 0.16 });
    brass([48 + l * 2, 55 + l * 2, 60 + l * 2, 64 + l * 2], 0.5, 0.34, 0.16); [0, 4, 7, 12].forEach((s, i) => bell(76 + l * 2 + s, 0.06, 0.2 + i * 0.06));
    buzz([30, 30, 60, 30, 90]);
  },
  comboLost() { ping(420, 0.22, 0.05, { type: 'triangle', to: 210 }); },
  // --- pickups and powers ---
  coin(i = 0) { const m = 86 + PENTA[i % 5]; ping(mtof(m), 0.05, 0.07, { type: 'square', lp: 6000 }); ping(mtof(m + 5), 0.16, 0.07, { type: 'triangle', delay: 0.045, verb: 0.4 }); buzz(8); },
  coins(n = 6) { for (let i = 0; i < n; i++) { const m = 84 + PENTA[Math.floor(Math.random() * 5)] + (Math.random() < 0.4 ? 12 : 0); ping(mtof(m), 0.1, 0.05, { type: 'triangle', delay: 0.05 + i * 0.055, verb: 0.5 }); } },
  key() { bell(84, 0.09, 0, 0.3); bell(91, 0.07, 0.07, 0.4); buzz(10); },
  power() { hiss(0.25, 0.06, 1200, 6000, { attack: 0.1 }); [0, 4, 7, 12].forEach((s, i) => bell(74 + s, 0.08, i * 0.06)); buzz([18, 30, 18, 30, 18]); },
  heartLost() { hiss(0.1, 0.24, 5200, 1500, { q: 1.2 }); ping(1900, 0.07, 0.06, { type: 'square', to: 900, lp: 5000 }); ping(440, 0.4, 0.13, { type: 'triangle', to: 120, delay: 0.05, verb: 0.4 }); thump(0.35, 120, 40, 0.26, 0.05); buzz([50, 30, 90]); },
  heart() { [0, 5, 12].forEach((s, i) => bell(76 + s, 0.09, i * 0.08, 0.45)); },
  shield() { ping(220, 0.35, 0.1, { type: 'triangle', to: 880, verb: 0.8 }); ping(330, 0.35, 0.07, { to: 1320, verb: 0.8 }); bell(88, 0.06, 0.25); },
  shieldHit() { bell(79, 0.1); bell(86, 0.07, 0.03); hiss(0.1, 0.08, 5000, 2000); buzz(20); },
  magnet() { for (let i = 0; i < 4; i++) ping(180 + i * 40, 0.09, 0.07, { type: 'sawtooth', to: 360 + i * 60, lp: 1600, delay: i * 0.07 }); bell(81, 0.06, 0.28); },
  freeze() { [96, 91, 88, 84, 79].forEach((m, i) => bell(m, 0.06, i * 0.05, 0.6, 1)); hiss(0.5, 0.05, 7000, 3500, { verb: 0.6 }); },
  double() { bell(79, 0.1); bell(79, 0.1, 0.13); brass([60, 64, 67], 0.25, 0.2, 0.13); },
  turbo() { ping(110, 0.5, 0.12, { type: 'sawtooth', to: 760, lp: 1800, lpTo: 4000 }); hiss(0.55, 0.14, 500, 4200, { attack: 0.15 }); },
  bomb() { duckMusic(0.6, 0.2); thump(0.8, 130, 28, 0.6); hiss(0.6, 0.34, 2200, 180, { verb: 0.5 }); thump(0.4, 80, 25, 0.5, 0.14); buzz([60, 30, 120]); },
  crate() { thump(0.2, 220, 90, 0.08); hiss(0.07, 0.12, 1400, 600); brass([62, 66, 69], 0.2, 0.2, 0.08); },
  // --- piñata ---
  bop(n = 1) { thump(0.3, 240 + n * 30, 110, 0.1); hiss(0.06, 0.16, 800 + n * 160, 400, { q: 2 }); ping(300 + n * 70, 0.12, 0.07, { type: 'triangle', to: 420 + n * 90 }); buzz(22); },
  burst() { duckMusic(0.5); thump(0.6, 170, 40, 0.3); hiss(0.4, 0.24, 1500, 5200); FX.coins(10); brass([60, 64, 67, 72], 0.4, 0.28, 0.06); FX.cheer(0.15); buzz([40, 20, 40, 20, 80]); },
  cheer(delay = 0) { for (let i = 0; i < 5; i++) hiss(0.35 + Math.random() * 0.4, 0.028, 900 + Math.random() * 900, 1300 + Math.random() * 900, { attack: 0.12, delay: delay + i * 0.06, q: 2.2, verb: 0.5 }); },
  gold() { [0, 4, 7, 11, 14].forEach((s, i) => bell(81 + s, 0.05, i * 0.045, 0.6, 1)); },
  // --- enemies ---
  zap() { ping(1500, 0.09, 0.06, { type: 'sawtooth', to: 500, lp: 5000 }); hiss(0.06, 0.06, 5200, 2400); },
  pop() { ping(420, 0.1, 0.11, { to: 1250 }); hiss(0.1, 0.12, 2600, 900); thump(0.18, 180, 70, 0.1); },
  bossHit() { thump(0.34, 190, 60, 0.12); ping(340, 0.1, 0.07, { type: 'square', to: 130, lp: 1800 }); hiss(0.05, 0.1, 2200, 900); },
  bossDown() { duckMusic(1); for (let i = 0; i < 4; i++) { thump(0.5, 150 - i * 15, 34, 0.3, i * 0.13); hiss(0.25, 0.2, 2400, 300, { delay: i * 0.13 }); } brass([48, 55, 60, 64, 67], 0.9, 0.42, 0.5); [0, 4, 7, 12, 16].forEach((s, i) => bell(76 + s, 0.08, 0.5 + i * 0.07, 0.8)); FX.cheer(0.55); buzz([60, 30, 60, 30, 150]); },
  heartbeat() { thump(0.32, 78, 42, 0.12); thump(0.22, 66, 38, 0.14, 0.17); buzz([14, 120, 10]); },
  // --- results ---
  star(i = 0) { thump(0.26, 200, 80, 0.1); bell([76, 81, 88][i] || 88, 0.14, 0, 0.8, 1); hiss(0.12, 0.06, 5000, 8000); buzz(24); },
  goal() { [0, 7, 12].forEach((s, i) => bell(79 + s, 0.1, i * 0.07, 0.5)); buzz([14, 30, 14]); },
  fanfare() { duckMusic(0.9); brass([60, 64, 67], 0.16, 0.3); brass([60, 64, 67], 0.14, 0.26, 0.17); brass([65, 69, 72], 0.55, 0.36, 0.33); [0, 4, 7, 12, 16].forEach((s, i) => bell(77 + s, 0.07, 0.36 + i * 0.06, 0.7)); FX.cheer(0.35); buzz([30, 40, 30, 40, 80]); },
  over() { [67, 64, 60, 55].forEach((m, i) => ping(mtof(m), 0.3, 0.1, { type: 'triangle', delay: i * 0.15, verb: 0.6, to: mtof(m) * 0.98 })); buzz(120); },
  xp(k) { ping(380 + k * 620, 0.05, 0.045, { type: 'triangle' }); },
  boxShake(n) { thump(0.3, 150 + n * 25, 70, 0.1); for (let i = 0; i < 3; i++) hiss(0.04, 0.1, 1800 + n * 400, 1200, { delay: i * 0.06 }); buzz([20, 30, 20]); },
  boxOpen() { duckMusic(1.1, 0.25); hiss(0.5, 0.16, 300, 6500, { attack: 0.3 }); thump(0.6, 140, 36, 0.35, 0.32); brass([60, 67, 72, 76], 0.8, 0.4, 0.34); [0, 4, 7, 12, 16, 19].forEach((s, i) => bell(79 + s, 0.08, 0.34 + i * 0.06, 0.9, 1)); FX.cheer(0.4); buzz([20, 20, 20, 20, 120]); },
};
