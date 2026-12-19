// KWREDi Games: anonymous counts for the owner's private stats page (stats.html).
// Sends a random number for this device, which game was started, its score and how long it lasted. No real names, no
// precise location, nothing from other sites. Only the public web version sends anything, and privacy.html has an off switch.
// A player who joins the leaderboard (board.js) while counting is off still sends scores, marked so the stats page leaves them out.
'use strict';
const CREW = {
  url: 'https://ssncgcipqpuenorsbbdp.supabase.co/functions/v1/kwredi-players',
  net: location.hostname === 'melsayed871.github.io' && !navigator.webdriver && !/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent),
  get count() { return store.get('kst-nocount') !== '1' && !navigator.globalPrivacyControl; },   // looked up when needed: this file loads before the saved settings
  visit: '', play: '', secs: 0, awayAt: 0,
};
function crewId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const crewMe = () => { let v = store.get('kst-visitor'); if (!v) { v = crewId(); store.set('kst-visitor', v); } return v; };
/** Sends one event. With `reply`, returns a promise for the fresh leaderboard instead. */
function crewSend(a, more, reply) {
  if (!CREW.net || !CREW.count && (a === 'view' || !myName())) return;
  try {
    if (!CREW.visit) CREW.visit = crewId();
    const o = { a, v: crewMe(), s: CREW.visit, ...more }; if (!CREW.count) o.q = '1';
    if (a !== 'end') {
      const small = Math.min(screen.width, screen.height);
      o.d = !TOUCH ? 'computer' : small >= 700 ? 'tablet' : 'phone'; o.l = lang; o.r = crewSource();
      if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) o.i = '1';
    }
    const body = JSON.stringify(o); if (reply) return boardAsk(o);
    if (!(navigator.sendBeacon && navigator.sendBeacon(CREW.url, body))) fetch(CREW.url, { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch (e) {}
}
/** The site that linked here (only its name), or ?utm_source=... from a shared link. */
function crewSource() {
  const tag = new URLSearchParams(location.search).get('utm_source'); if (tag) return tag.slice(0, 60);
  try { const h = new URL(document.referrer).hostname; return h === location.hostname ? '' : h.replace(/^(www|m|l|lm|out)\./, ''); } catch (e) { return ''; }
}
function crewStart() { crewEnd(); CREW.play = crewId(); CREW.secs = 0; crewSend('play', { p: CREW.play, g: mode }); boardStart(); }
function crewScore(reply) { try { return crewSend('end', { p: CREW.play, n: Math.round(score()) || 0, t: CREW.secs, ...(myName() ? { k: SKINS[skinIdx].k, x: String(player().lv) } : {}), ...(reply ? { g: mode, b: 1 } : {}) }, reply); } catch (e) {} }
function crewEnd(reply) { const r = CREW.play ? crewScore(reply) : undefined; CREW.play = ''; return r; }
setInterval(() => { if (state === 'play' && !paused && !document.hidden) CREW.secs++; }, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { CREW.awayAt = Date.now(); if (CREW.play && state === 'play') crewScore(); }
  else if (CREW.awayAt && Date.now() - CREW.awayAt > 30 * 60000 && state !== 'play') { CREW.visit = ''; crewSend('view'); }   // back after half an hour: a new visit
});
