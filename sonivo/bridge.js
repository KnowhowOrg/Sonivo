/* sonivo bridge: the popup's remote control for the offscreen player (offscreen.js) */
const BG = (() => {
  const s = { st: -1, t: 0, dur: 0, at: performance.now(), playing: false };
  const h = {};
  let port = null, live = false, outbox = [], tries = 0, lastSnap = null;
  const emit = (ev, d) => (h[ev] || []).forEach(f => { try { f(d); } catch (e) { console.error('[sonivo]', e); } });
  const on = (ev, fn) => { (h[ev] = h[ev] || []).push(fn); if (ev === 'snap' && lastSnap) fn(lastSnap); };
  function send(m) { if (port && live) { try { port.postMessage(m); return; } catch {} } outbox.push(m); }
  async function connect() {
    try { await chrome.runtime.sendMessage({ to: 'sw', cmd: 'ensure' }); } catch {}
    const p = port = chrome.runtime.connect({ name: 'popup' });
    p.onMessage.addListener(m => {
      if (m.ev === 'snap') {
        live = true; tries = 0; Object.assign(s, m.s || {}); s.at = performance.now();
        const q = outbox; outbox = []; q.forEach(send);
        lastSnap = m; emit('snap', m); return;
      }
      if (m.ev === 'tick') { s.t = m.t; s.dur = m.dur; s.at = performance.now(); return; }
      if (m.ev === 'state') { s.st = m.st; s.playing = m.playing; s.at = performance.now(); }
      emit(m.ev, m);
    });
    p.onDisconnect.addListener(() => { void chrome.runtime.lastError; if (port !== p) return; port = null; live = false; if (tries++ < 40) setTimeout(connect, 250); });
  }
  connect();
  const cmd = (c, extra) => {
    if (c === 'load') { s.t = (extra && extra.start) || 0; s.dur = 0; s.st = -1; s.playing = false; s.at = performance.now(); }
    send({ cmd: c, ...(extra || {}) });
  };
  const now = () => s.t + (s.st === 1 ? (performance.now() - s.at) / 1000 : 0);
  const yt = {
    playVideo: () => cmd('play'), pauseVideo: () => cmd('pause'),
    seekTo: t => { s.t = t; s.at = performance.now(); cmd('seek', { t }); },
    loadVideoById: () => {}, setVolume: v => cmd('vol', { v }), setPlaybackRate: r => cmd('rate', { r }),
    getCurrentTime: now, getDuration: () => s.dur, getPlayerState: () => s.st
  };
  return { on, cmd, yt, now, live: () => live };
})();
