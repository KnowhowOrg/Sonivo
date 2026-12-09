/* sonivo offscreen player: the real YouTube and SoundCloud players live here, so music keeps going after the popup closes.
   It shares localStorage with the popup, so it reads the same queue, shuffle, repeat, radio and volume settings. */
const SITE = 'https://sonivos.netlify.app', API = SITE + '/.netlify/functions/';
const box = document.getElementById('players');
const ports = new Set();
const S = { st: -1, t: 0, dur: 0, at: performance.now() };
const num = (v, d) => (v == null || v === '' || !isFinite(+v) ? d : +v);
let cur = null, curIdx = -1, cued = false, cueT = 0, want = false;
let ytf = null, ytReady = false, scf = null, scStart = 0;
let baseVol = num(localStorage.wl_vol, 100), rate = 1, fade = 1, sleep = { at: 0, song: false };

const tkey = t => (t ? t.provider + ':' + (t.id || t.url) : '');
const slim = t => ({ provider: t.provider, id: t.id, url: t.url, uri: t.uri, title: t.title, artist: t.artist, art: t.art });
const me = () => { try { return JSON.parse(localStorage.wl_user) || { sub: 'guest' }; } catch { return { sub: 'guest' }; } };
const qKey = () => 'wl_q_' + me().sub;
const readQ = () => { try { return JSON.parse(localStorage.getItem(qKey())) || []; } catch { return []; } };
const writeQ = q => localStorage.setItem(qKey(), JSON.stringify(q));
const isOn = () => S.st === 1 || S.st === 3;
const pos = () => S.t + (S.st === 1 ? (performance.now() - S.at) / 1000 * (cur && cur.provider === 'youtube' ? rate : 1) : 0);
const post = m => ports.forEach(p => { try { p.postMessage(m); } catch {} });
const toSW = m => chrome.runtime.sendMessage({ to: 'sw', ...m }).catch(() => {});

function setSt(st) {
  if (st === S.st) return;
  S.st = st;
  if (st === 1) { applyVol(); if (cur && cur.provider === 'youtube' && rate !== 1) ytCmd('setPlaybackRate', [rate]); }
  post({ ev: 'state', st, playing: isOn(), provider: cur && cur.provider });
  toSW({ ev: 'np', track: cur ? slim(cur) : null, playing: isOn() });
}

/* ---------- players ---------- */
const ytCmd = (func, args = []) => { try { ytf && ytf.contentWindow && ytf.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); } catch {} };
const scPost = (method, value) => { try { scf && scf.contentWindow && scf.contentWindow.postMessage(JSON.stringify(value === undefined ? { method } : { method, value }), '*'); } catch {} };
function dropYT() { if (ytf) { ytf.remove(); ytf = null; ytReady = false; } }
function dropSC() { if (scf) { scf.remove(); scf = null; } }

function loadTrack(t, start = 0) {
  cur = t; cued = false; cueT = 0; want = true;
  S.t = start; S.dur = 0; S.at = performance.now(); S.st = -1;
  post({ ev: 'tick', t: start, dur: 0 });
  if (t.provider === 'youtube') {
    dropSC();
    if (ytf && ytReady) ytCmd('loadVideoById', [t.id, start]);
    else {
      dropYT();
      const f = ytf = document.createElement('iframe');
      f.allow = 'autoplay; encrypted-media';
      f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(t.id) + '?enablejsapi=1&autoplay=1&playsinline=1&rel=0&start=' + Math.floor(start) + '&widget_referrer=' + encodeURIComponent(SITE + '/');
      f.addEventListener('load', () => {
        const hi = () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'ytf', channel: 'widget' }), '*'); } catch {} };
        hi(); setTimeout(hi, 600); setTimeout(hi, 1600); ytReady = true;
      });
      box.append(f);
    }
    setTimeout(() => { if (cur === t && want && !isOn()) ytCmd('playVideo'); }, 2500);
  } else if (t.provider === 'soundcloud') {
    dropYT(); dropSC(); scStart = start;
    scf = document.createElement('iframe');
    scf.allow = 'autoplay';
    scf.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(t.url) + '&auto_play=true&visual=false&show_artwork=false&enable_api=true';
    box.append(scf);
  } else { dropYT(); dropSC(); return; }
  saveNow();
  toSW({ ev: 'np', track: slim(t), playing: false });
}
function doPlay() {
  if (!cur) { const q = readQ(), i = q.findIndex(x => x.provider !== 'spotify'); if (i >= 0) playIdx(q, i); return; }
  if (cued) return loadTrack(cur, cueT);
  want = true;
  if (cur.provider === 'youtube') ytCmd('playVideo'); else scPost('play');
}
function doPause() {
  want = false;
  if (!cur || cued) return;
  if (cur.provider === 'youtube') ytCmd('pauseVideo'); else scPost('pause');
}
function doSeek(t) {
  t = Math.max(0, +t || 0); S.t = t; S.at = performance.now();
  if (cued) { cueT = t; return; }
  if (cur && cur.provider === 'youtube') ytCmd('seekTo', [t, true]); else if (cur) scPost('seekTo', t * 1000);
}
function applyVol() { const v = Math.round(baseVol * fade); if (ytf) ytCmd('setVolume', [v]); if (scf) scPost('setVolume', v); }
function stopAll() {
  dropYT(); dropSC(); cur = null; cued = false; want = false; S.t = 0; S.dur = 0;
  localStorage.removeItem('wl_now');
  S.st = 99; setSt(-1);
}

addEventListener('message', e => {
  let d = e.data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
  if (!d || typeof d !== 'object') return;
  if (ytf && e.source === ytf.contentWindow) {
    if (d.event === 'onStateChange') ytState(d.info);
    else if (d.event === 'onError') onErr();
    else if (d.event === 'infoDelivery' || d.event === 'initialDelivery') {
      const i = d.info || {};
      if (typeof i.currentTime === 'number') { S.t = i.currentTime; S.at = performance.now(); }
      if (typeof i.duration === 'number' && i.duration > 0) S.dur = i.duration;
      if (typeof i.playerState === 'number') ytState(i.playerState);
    }
  } else if (scf && e.source === scf.contentWindow) {
    const m = d.method, v = d.value;
    if (m === 'ready') {
      ['play', 'pause', 'finish', 'playProgress', 'error'].forEach(ev => scPost('addEventListener', ev));
      applyVol(); scPost('getDuration');
      if (scStart > 0) scPost('seekTo', scStart * 1000);
      if (want) scPost('play');
    } else if (m === 'play') { setSt(1); scPost('getDuration'); }
    else if (m === 'pause') setSt(2);
    else if (m === 'finish') { if (S.st !== 0) { setSt(0); onEnded(); } }
    else if (m === 'playProgress' && v) { S.t = v.currentPosition / 1000; S.at = performance.now(); if (!S.dur) scPost('getDuration'); if (S.st !== 1) setSt(1); }
    else if (m === 'getDuration' && v > 0) S.dur = v / 1000;
    else if (m === 'error') onErr();
  }
});
function ytState(st) { if (typeof st !== 'number' || st === S.st) return; setSt(st); if (st === 0) onEnded(); }
function onErr() { if (ports.size) post({ ev: 'error' }); else setTimeout(() => advance(1, true, true), 800); }

/* ---------- what plays next (used when the popup is closed) ---------- */
function onEnded() {
  if (sleep.song) { sleep = { at: 0, song: false }; want = false; fade = 1; post({ ev: 'sleep' }); return; }
  if (ports.size) return post({ ev: 'ended' }); // the popup is open and decides
  advance(1, true);
}
function playIdx(q, n) { if (n < 0 || !q[n]) return; curIdx = n; loadTrack(q[n], 0); logPlay(q[n]); }
function advance(d, auto, skip) {
  const q = readQ(); if (!q.length) return;
  let i = q.findIndex(x => tkey(x) === tkey(cur)); if (i < 0) i = Math.min(curIdx, q.length - 1);
  const shuf = localStorage.wl_shuf === '1', rep = num(localStorage.wl_rep, 0), radioOn = localStorage.wl_radio !== '0';
  const ok = q.map((_, n) => n).filter(n => q[n].provider !== 'spotify');
  if (!ok.length) return;
  if (auto && !skip && rep === 2 && i >= 0) return playIdx(q, i);
  if (auto && !shuf && !rep && !ok.some(n => n > i)) { if (radioOn) return radio(q); want = false; return; }
  let n = i;
  if (shuf && ok.length > 1) { do { n = ok[Math.random() * ok.length | 0]; } while (n === i); }
  else for (let k = 0; k < q.length; k++) { n = (n + d + q.length) % q.length; if (q[n].provider !== 'spotify') break; }
  playIdx(q, n);
}
const clean = s => s.replace(/[\(\[][^\)\]]*(official|video|audio|lyrics?|visualizer|hd|4k|remaster)[^\)\]]*[\)\]]/ig, '').replace(/\s+/g, ' ').trim();
function ytTrack(i) {
  let title = i.title, artist = (i.artist || '').replace(/ - Topic$|VEVO$/i, '').trim();
  const m = title.match(/^(.+?)\s[-–—]\s(.+)$/); if (m) { artist = m[1]; title = m[2]; }
  return { provider: 'youtube', id: i.id, url: 'https://www.youtube.com/watch?v=' + i.id, title: clean(title), artist, art: i.art };
}
async function radio(q) { // endless radio: find similar songs and keep going
  const t = cur; if (!t) return;
  const have = new Set(q.map(tkey));
  for (const s of [((t.artist || '') + ' ' + t.title).trim(), t.artist ? t.artist + ' songs' : '', 'popular songs'].filter(Boolean)) {
    try {
      const r = await fetch(API + 'yt?' + new URLSearchParams({ type: 'search', q: s })); if (!r.ok) continue;
      const add = (await r.json()).map(ytTrack).filter(x => x.id && x.id !== t.id && !have.has(tkey(x))).slice(0, 6);
      if (add.length) { const fresh = readQ(), from = fresh.length; fresh.push(...add); writeQ(fresh); return playIdx(fresh, from); }
    } catch {}
  }
  playIdx(q, q.findIndex(x => x.provider !== 'spotify'));
}
function logPlay(t) {
  const k = 'wl_log_' + me().sub; let h = [];
  try { h = JSON.parse(localStorage.getItem(k)) || []; } catch {}
  h.push({ ts: Date.now(), t: slim(t) }); localStorage.setItem(k, JSON.stringify(h.slice(-400)));
}

/* ---------- links from the right-click menu ---------- */
function parse(url) {
  let m;
  if ((m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/))) return { provider: 'youtube', id: m[1], url: 'https://www.youtube.com/watch?v=' + m[1] };
  if ((m = url.match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|episode)\/(\w+)/))) return { provider: 'spotify', id: m[2], uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` };
  if (/soundcloud\.com\/[^/]+\/[^/?#]+/.test(url)) return { provider: 'soundcloud', id: url.split('?')[0], url: url.split('?')[0] };
}
async function meta(t) {
  try {
    const u = t.provider === 'spotify' ? 'https://open.spotify.com/oembed?url=' : 'https://noembed.com/embed?url=';
    const r = await (await fetch(u + encodeURIComponent(t.url))).json();
    let title = r.title || 'Unknown track', artist = (r.author_name || '').replace(/ - Topic$|VEVO$/i, '').trim();
    if (t.provider !== 'spotify') { const m = title.match(/^(.+?)\s[-–—]\s(.+)$/); if (m) { artist = m[1]; title = m[2]; } }
    return { title: clean(title), artist, art: r.thumbnail_url || '' };
  } catch { return { title: 'Unknown track', artist: '', art: '' }; }
}
async function addUrl(url, now) {
  const t = parse(url || '');
  if (!t) return toSW({ ev: 'tell', text: "That link isn't a song sonivo can play. Try a YouTube, SoundCloud or Spotify song link." });
  Object.assign(t, await meta(t));
  if (ports.size) return post({ ev: 'add', t, now }); // the popup is open, so it adds the song itself
  const q = readQ();
  if (now && t.provider !== 'spotify') {
    const i = q.findIndex(x => tkey(x) === tkey(cur)), at = i >= 0 ? i + 1 : q.length;
    q.splice(at, 0, t); writeQ(q); playIdx(q, at);
  } else {
    q.push(t); writeQ(q);
    toSW({ ev: 'tell', text: t.provider === 'spotify' ? `Added “${t.title}”. Spotify songs play while the sonivo popup is open.` : `Added “${t.title}” to your queue.` });
  }
}

/* ---------- talking to the popup and the service worker ---------- */
function onCmd(m) {
  switch (m.cmd) {
    case 'load': curIdx = num(m.idx, -1); loadTrack(m.t, m.start || 0); break;
    case 'play': doPlay(); break;
    case 'pause': doPause(); break;
    case 'seek': doSeek(m.t); break;
    case 'idx': curIdx = num(m.i, curIdx); break;
    case 'vol': baseVol = num(m.v, 100); applyVol(); break;
    case 'rate': rate = num(m.r, 1); if (cur && cur.provider === 'youtube') ytCmd('setPlaybackRate', [rate]); break;
    case 'sleep': sleep = { at: num(m.at, 0), song: !!m.song }; if (!sleep.at && !sleep.song) { fade = 1; applyVol(); } break;
    case 'stop': stopAll(); break;
  }
}
chrome.runtime.onConnect.addListener(p => {
  if (p.name !== 'popup') return;
  ports.add(p);
  p.onMessage.addListener(onCmd);
  p.onDisconnect.addListener(() => { ports.delete(p); if (!ports.size && localStorage.wl_bgplay === '0') doPause(); });
  p.postMessage({ ev: 'snap', track: cur, idx: curIdx, cued, rate, sleep, s: { st: S.st, t: pos(), dur: S.dur, playing: isOn(), provider: cur && cur.provider } });
});
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (!m || m.to !== 'off') return;
  if (m.cmd === 'toggle') isOn() ? doPause() : doPlay();
  else if (m.cmd === 'next' || m.cmd === 'prev') {
    if (ports.size) post({ ev: 'remote', a: m.cmd });
    else if (m.cmd === 'prev' && pos() > 4) doSeek(0);
    else advance(m.cmd === 'next' ? 1 : -1, false);
  } else if (m.cmd === 'addUrl') addUrl(m.url, m.now);
  reply(true);
});

/* ---------- timers ---------- */
function saveNow() { if (cur) localStorage.wl_now = JSON.stringify({ t: slim(cur), idx: curIdx, pos: pos(), dur: S.dur }); }
setInterval(() => { if (ports.size) post({ ev: 'tick', t: pos(), dur: S.dur }); }, 250);
setInterval(saveNow, 2000);
setInterval(() => { // sleep timer: fades over the last 30 seconds, then pauses
  if (!sleep.at && !sleep.song) return;
  const rem = sleep.song ? (S.dur ? S.dur - pos() : 999) : (sleep.at - Date.now()) / 1000;
  const f = Math.max(0, Math.min(1, rem / 30));
  if (Math.abs(f - fade) > .01) { fade = f; applyVol(); }
  if (!sleep.song && rem <= .3) { sleep = { at: 0, song: false }; doPause(); setTimeout(() => { fade = 1; applyVol(); }, 800); post({ ev: 'sleep' }); }
}, 500);

/* resume where you left off: the last song is ready to play, paused at the same spot */
try {
  const n = JSON.parse(localStorage.wl_now || 'null');
  if (n && n.t) { cur = n.t; curIdx = num(n.idx, -1); cued = true; cueT = n.pos || 0; S.t = cueT; S.dur = n.dur || 0; S.st = 2; }
} catch {}
