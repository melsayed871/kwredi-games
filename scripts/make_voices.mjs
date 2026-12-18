#!/usr/bin/env node
// Records KWREDi's game lines (lines.js) with Gemini TTS from Google AI Studio, in the same voice as his
// original clips on the KW RED AI site (Zubenelgenubi, gemini-3.1-flash-tts-preview).
//
//   node scripts/make_voices.mjs --dry-run                 list every line and whether it needs recording
//   GEMINI_API_KEY=... node scripts/make_voices.mjs         record new and changed lines, one request each
//   GEMINI_API_KEY=... node scripts/make_voices.mjs --batch 10   several lines per request (free tier: 10 requests a day)
//   GEMINI_API_KEY=... node scripts/make_voices.mjs --only en/streak --force
//
// The key is read from your shell and sent in a request header. It is never written to any file.
// Needs Node 18+ and ffmpeg.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'voice');
const MODEL = process.env.REDI_TTS_MODEL || 'gemini-3.1-flash-tts-preview';
const VOICE = process.env.REDI_TTS_VOICE || 'Zubenelgenubi';
const PACE_MS = 6000, RETRIES = 3;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** FNV-1a over UTF-16 code units, 8 hex digits. index.html uses the same function. */
export function lineHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function loadLines() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(path.join(ROOT, 'lines.js'), 'utf8'), sandbox);
  return sandbox.window.KW_LINES;
}
/** Lines that need a generated clip: every (lang, key) without an original recording. */
function generatedLines(lines) {
  const out = [];
  for (const lang of ['en', 'ar']) for (const [key, l] of Object.entries(lines)) {
    const rec = typeof l.rec === 'string' ? l.rec : l.rec?.[lang];
    if (!rec) out.push({ lang, key, text: l[lang] });
  }
  return out;
}
/** The English voice spells out the brand name. */
const spoken = (lang, text) => lang === 'en' ? text.replace(/KWREDi/g, 'K W Reddy') : text;

async function synthesize(lang, text, key) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: spoken(lang, text) }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      }),
    });
    if (res.ok) {
      const json = await res.json();
      const part = json.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
      if (!part) throw new Error('Gemini TTS returned no audio');
      const m = /rate=(\d+)/.exec(part.inlineData.mimeType || '');
      return { pcm: Buffer.from(part.inlineData.data, 'base64'), rate: m ? +m[1] : 24000 };
    }
    const body = (await res.text()).slice(0, 300);
    if (attempt >= RETRIES || ![429, 500, 503].includes(res.status)) throw new Error(`Gemini TTS ${res.status}: ${body}`);
    console.log(`  ${res.status}, retrying in ${20 * (attempt + 1)} s`);
    await sleep(20000 * (attempt + 1));
  }
}
/** PCM to a trimmed, loudness-matched mono MP3 (same settings as the site's clips). */
function encode(pcm, rate, file) {
  mkdirSync(path.dirname(file), { recursive: true });
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
    '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,afade=t=in:d=0.06,areverse,loudnorm=I=-16:TP=-1.5',
    '-c:a', 'libmp3lame', '-b:a', '48k', '-ar', '24000', file], { input: pcm });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`);
}
function silences(pcm, rate) {
  const det = spawnSync('ffmpeg', ['-hide_banner', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0', '-af', 'silencedetect=noise=-40dB:d=0.25', '-f', 'null', '-'], { input: pcm });
  const out = []; let start = null;
  for (const m of String(det.stderr).matchAll(/silence_(start|end): ([\d.]+)/g)) {
    if (m[1] === 'start') start = +m[2]; else if (start !== null) { out.push({ start, end: +m[2] }); start = null; }
  }
  return out;
}
/** One request for several lines of one language, cut at its longest pauses. */
async function recordBatch(group, key) {
  const { pcm, rate } = await synthesize(group[0].lang, group.map(l => l.text).join('\n\n'), key);
  const total = pcm.length / 2 / rate, sil = silences(pcm, rate);
  if (sil.length < group.length - 1) return `too few pauses (${sil.length})`;
  const cuts = [...sil].sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, group.length - 1).map(s => (s.start + s.end) / 2).sort((a, b) => a - b);
  const edges = [0, ...cuts, total];
  const pieces = group.map((l, i) => ({ l, from: edges[i], to: edges[i + 1] }));
  for (const p of pieces) {
    const sec = p.to - p.from - 0.3, words = p.l.text.trim().split(/\s+/).length;
    if (sec < 0.3 || words / Math.max(sec, 0.1) > 5 || (words > 2 && words / sec < 0.8)) return `${p.l.key} would be ${sec.toFixed(1)} s`;
  }
  for (const p of pieces) encode(pcm.subarray(Math.floor(p.from * rate) * 2, Math.floor(p.to * rate) * 2), rate, path.join(OUT, p.l.lang, 'game', `${p.l.key}.mp3`));
  return null;
}

async function main(argv) {
  const lines = loadLines();
  const manifestFile = path.join(OUT, 'manifest.json');
  let manifest; try { manifest = JSON.parse(readFileSync(manifestFile, 'utf8')); } catch { manifest = { clips: {} }; }
  manifest.clips ||= {};
  const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
  const force = argv.includes('--force');
  const all = generatedLines(lines).filter(l => !only || `${l.lang}/${l.key}` === only);
  const todo = all.filter(l => force || manifest.clips[`${l.lang}/${l.key}`] !== lineHash(l.text));
  const save = () => {
    const clips = Object.fromEntries(Object.entries(manifest.clips).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(manifestFile, JSON.stringify({ voice: VOICE, model: MODEL, clips }, null, 2) + '\n');
  };
  if (argv.includes('--dry-run')) {
    for (const l of all) console.log(`${todo.includes(l) ? 'record' : 'ok    '} ${l.lang}/${l.key}  ${l.text}`);
    console.log(`${todo.length} of ${all.length} to record (${MODEL}, voice ${VOICE})`);
    return;
  }
  let key = process.env.GEMINI_API_KEY;
  if (!key) { try { key = readFileSync(path.join(ROOT, 'gemini_key.txt'), 'utf8').replace(/\s+/g, ''); } catch {} }   // never printed
  if (!key) throw new Error('Set GEMINI_API_KEY in your shell first (get one free at https://aistudio.google.com/apikey).');
  const batch = argv.includes('--batch') ? +argv[argv.indexOf('--batch') + 1] : 1;
  let done = 0;
  for (const lang of ['en', 'ar']) {
    const mine = todo.filter(l => l.lang === lang);
    for (let i = 0; i < mine.length; i += batch) {
      const group = mine.slice(i, i + batch);
      let why = null;
      if (group.length > 1) why = await recordBatch(group, key);
      else { const { pcm, rate } = await synthesize(lang, group[0].text, key); encode(pcm, rate, path.join(OUT, lang, 'game', `${group[0].key}.mp3`)); }
      if (!why) { for (const l of group) manifest.clips[`${l.lang}/${l.key}`] = lineHash(l.text); done += group.length; }
      console.log(`${why ? 'SKIPPED' : 'recorded'} ${group.map(l => `${l.lang}/${l.key}`).join(', ')}${why ? `  (${why}; try a smaller --batch)` : ''}`);
      save();   // after every request, so a quota stop keeps what was recorded
      await sleep(PACE_MS);
    }
  }
  console.log(`${done} recorded; manifest has ${Object.keys(manifest.clips).length} clips. Push the voice folder to publish them.`);
}
main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
