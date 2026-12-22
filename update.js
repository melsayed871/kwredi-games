// Bring open tabs up to date. Browsers may hold the page for a while, and Chrome
// on iPhone has no service worker, so an old page could run beside new files.
// Bump BUILD, version.json and the cache name in sw.js together on a release.
'use strict';
const BUILD = 42;
(() => {
  let checked = 0, busy = false;
  // Never interrupt a game, the camera, a menu or someone typing a name.
  const idle = () => !somethingOpen() && !document.querySelector('dialog[open]');
  async function check() {
    if (busy || Date.now() - checked < 45000 || !location.protocol.startsWith('http')) return;
    busy = true;
    try {
      const { build } = await (await fetch('version.json?' + Date.now(), { cache:'no-store' })).json();
      checked = Date.now();
      let tried;
      try { tried = sessionStorage.getItem('kst-build'); } catch {}
      if (build > BUILD && tried !== String(build) && idle()) {
        try { sessionStorage.setItem('kst-build', build); } catch {}
        await fetch(location.pathname, { cache:'reload' });
        if (idle()) location.reload();
      }
    } catch { /* Offline. The copy on this device keeps working. */ } finally { busy = false; }
  }
  addEventListener('load', () => setTimeout(check, 400));
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(() => { if (!document.hidden) check(); }, 600000);
})();
