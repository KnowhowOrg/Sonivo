/* ---------- extension setup ---------- */
const SITE = 'https://sonivos.netlify.app';
const API = SITE + '/.netlify/functions/';
const SB_URL = 'https://cchxietabjibuuotfvvq.supabase.co', SB_KEY = 'sb_publishable_qt2jh_0ZY5SqsJIi8UEbQQ_J4_--6gG';
window.WL = { sb: (path, opt = {}) => fetch(SB_URL + path, { ...opt, headers: { apikey: SB_KEY, 'content-type': 'application/json', ...(opt.headers || {}) } }) };
const CLIENT_ID = "1085662804647-vog7jeu2dq3uqr6cn6g93e0uc5o571u0.apps.googleusercontent.com"; // <-- paste your Google OAuth Web client ID here

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let user, queue = [], idx = -1, lines = [], offset = 0, mode = 'cover';
let playing = false, lastT = 0, lastStamp = 0, dur = 0, active = -1, dragging = false;
let ctl = null, yt = BG.yt, scw, sp, spLast = 0;
const P = {}; let HUE = 268;

/* ---------- login ---------- */
function addScript(src) { return new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = r; document.head.appendChild(s); }); }
function boot() {
  const u = localStorage.getItem('wl_user');
  if (u) { user = JSON.parse(u); return enter(); }
  login({ name: 'Guest', sub: 'guest' });
}
function login(u) { user = u; localStorage.setItem('wl_user', JSON.stringify(u)); enter(); }
function enter() {
  $('#login').hidden = true; $('#app').hidden = false;
  const pr = (() => { try { return JSON.parse(localStorage.getItem('wl_prof_' + user.sub)) || {}; } catch { return {}; } })();
  $('#uname').innerHTML = '<span class="nm">' + (pr.emoji ? esc(pr.emoji) + ' ' : '') + esc((pr.name || user.name || 'You').split(' ')[0]) + ' · </span>sign out';
  try { likes = JSON.parse(localStorage.getItem('wl_likes_' + user.sub)) || []; } catch { likes = []; }
  try { queue = JSON.parse(localStorage.getItem('wl_q_' + user.sub)) || []; } catch { queue = []; }
  plLoad(); renderQ();
  { const qp = new URLSearchParams(location.search), pid = qp.get('pl'); if (pid) { const pp = pls.find(x => x.id === pid); history.replaceState(null, '', location.pathname); if (pp) playPl(pp, +qp.get('i') || 0, qp.get('sh') === '1'); else toast('That playlist was not found on this device'); } }
  const sq = new URLSearchParams(location.search), shared = sq.get('t') || ((sq.get('url') || sq.get('text') || '').match(/https?:\/\/\S+/) || [])[0], ppid = sq.get('pp'), yp = sq.get('yp');
  if (shared || ppid || yp) history.replaceState(null, '', location.pathname); if (shared) addUrl(shared); if (ppid) playPublic(ppid); if (yp && /^[\w-]{10,60}$/.test(yp)) importPl(yp);
}
$('#out').onclick = () => {
  localStorage.removeItem('wl_user');
  try { yt && yt.pauseVideo(); scw && scw.pause(); sp && sp.pause(); } catch {}
  BG.cmd('stop'); want = false; ka.pause(); setPlaying(false); queue = []; idx = -1; lines = []; ctl = null; setQ(false);
  $('#app').hidden = true; $('#login').hidden = false; document.title = 'sonivo · Music should be free';
  try { google.accounts.id.disableAutoSelect(); } catch {}
  boot();
};
const save = () => { localStorage.setItem('wl_q_' + user.sub, JSON.stringify(queue)); BG.cmd('idx', { i: idx }); };

/* ---------- tracks ---------- */
function parse(url) {
  let m;
  if ((m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/))) return { provider: 'youtube', id: m[1], url: 'https://www.youtube.com/watch?v=' + m[1] };
  if ((m = url.match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|episode)\/(\w+)/))) return { provider: 'spotify', id: m[2], uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` };
  if (/soundcloud\.com\//.test(url)) return { provider: 'soundcloud', id: url, url: url.split('?')[0] };
}
const clean = s => s.replace(/[\(\[][^\)\]]*(official|video|audio|lyrics?|visualizer|hd|4k|remaster)[^\)\]]*[\)\]]/ig, '').replace(/\s+/g, ' ').trim();
async function meta(t) {
  try {
    const u = t.provider === 'spotify' ? 'https://open.spotify.com/oembed?url=' : 'https://noembed.com/embed?url=';
    const r = await (await fetch(u + encodeURIComponent(t.url))).json();
    let title = r.title || 'Unknown track', artist = (r.author_name || '').replace(/ - Topic$|VEVO$/i, '').trim();
    if (t.provider !== 'spotify') { const m = title.match(/^(.+?)\s[-–—]\s(.+)$/); if (m) { artist = m[1]; title = m[2]; } }
    return { title: clean(title), artist, art: r.thumbnail_url || '' };
  } catch { return { title: 'Unknown track', artist: '', art: '' }; }
}
async function addUrl(url) {
  const t = parse(url.trim());
  if (!t) return toast('That link isn\'t supported. Use YouTube, Spotify or SoundCloud.');
  Object.assign(t, await meta(t));
  queue.push(t); save(); renderQ();
  if (idx < 0) play(queue.length - 1); else toast('Added to queue');
}
const yf = async q => { try { const r = await fetch(API + 'yt?' + new URLSearchParams(q)); if (r.status === 501) { toast('Add YT_API_KEY in Netlify to enable search and playlists'); return null; } if (!r.ok) throw 0; return await r.json(); } catch (e) { console.error('[sonivo] YouTube lookup failed:', e); toast('YouTube lookup failed. Check the key, quota, or playlist privacy.'); return null; } };
function ytTrack(i) { let title = i.title, artist = (i.artist || '').replace(/ - Topic$|VEVO$/i, '').trim(); const m = title.match(/^(.+?)\s[-–—]\s(.+)$/); if (m) { artist = m[1]; title = m[2]; } return { provider: 'youtube', id: i.id, url: 'https://www.youtube.com/watch?v=' + i.id, title: clean(title), artist, art: i.art }; }
async function search(q) {
  $('#res').innerHTML = '<div class="hint">Searching…</div>'; const r = await yf({ type: 'search', q });
  if (!r) return $('#res').innerHTML = ''; $('#res').innerHTML = r.length ? '' : '<div class="hint">No results.</div>';
  r.forEach(i => { const t = ytTrack(i), d = document.createElement('div'); d.className = 'it'; d.tabIndex = 0;
    d.innerHTML = `<img src="${esc(t.art)}" alt=""><div><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></div><span class="ab"><button aria-label="Add">＋</button></span>`;
    d.onclick = () => { queue.push(t); save(); renderQ(); idx < 0 ? play(queue.length - 1) : toast('Added to queue'); }; d.onkeydown = e => e.key === 'Enter' && d.click(); $('#res').appendChild(d); });
}
async function importPl(id) {
  toast('Importing playlist…'); const r = await yf({ type: 'playlist', id });
  if (!r) return; if (!r.length) return toast('That playlist is empty or private');
  const was = queue.length; r.forEach(i => queue.push(ytTrack(i))); save(); renderQ(); toast(`Added ${r.length} songs`); if (idx < 0) play(was);
}
$('#af').onsubmit = e => {
  e.preventDefault(); const v = $('#url').value.trim(); if (!v) return; $('#url').value = '';
  if (!/^https?:\/\//i.test(v)) return openSearch(v);
  if (/open\.spotify\.com\/(playlist|album)/.test(v)) return toast("Spotify playlists aren't supported yet. Paste track links for now.");
  const pl = v.match(/youtu.*[?&]list=([\w-]+)/); if (pl && !pl[1].startsWith('RD')) return importPl(pl[1]);
  addUrl(v);
};

let drag = null;
function moveTo(a, b) { const t = queue.splice(a, 1)[0]; queue.splice(b, 0, t); if (idx === a) idx = b; else if (a < idx && b >= idx) idx--; else if (a > idx && b <= idx) idx++; save(); renderQ(); }
function renderQ() {
  $('#q').innerHTML = queue.length ? '' : '<div class="hint">Your queue is empty.</div>';
  queue.forEach((t, i) => {
    const d = document.createElement('div');
    d.className = 'it' + (i === idx ? ' cur' : ''); d.tabIndex = 0; d.draggable = true;
    d.innerHTML = `<img src="${esc(t.art)}" alt=""><div><b>${isLiked(t) ? '♥ ' : ''}${esc(t.title)}</b><small>${esc(t.artist || t.provider)}</small></div><span class="ab"><button data-a="next" aria-label="Play next" title="Play next"><svg viewBox="0 0 24 24"><path d="M5 5.9v12.2a.9.9 0 0 0 1.4.8l8.8-6.1a.9.9 0 0 0 0-1.6L6.4 5.1A.9.9 0 0 0 5 5.9zM17 5h2.5v14H17z"/></svg></button><button data-a="up" aria-label="Move up">↑</button><button data-a="rm" aria-label="Remove">✕</button></span>`;
    d.onclick = e => { const a = e.target.dataset.a; if (a === 'rm') { queue.splice(i, 1); if (i < idx) idx--; else if (i === idx) idx = -1; save(); renderQ(); } else if (a === 'next') { if (idx >= 0 && i !== idx) moveTo(i, i > idx ? idx + 1 : idx); } else if (a === 'up') { if (i > 0) moveTo(i, i - 1); } else { play(i); if (innerWidth <= 820) { tab = 0; setQ(false); } } };
    d.onkeydown = e => e.key === 'Enter' && d.click();
    d.ondragstart = () => { drag = i; d.classList.add('drag'); }; d.ondragend = () => d.classList.remove('drag');
    d.ondragover = e => e.preventDefault(); d.ondrop = e => { e.preventDefault(); if (drag !== null && drag !== i) moveTo(drag, i); drag = null; };
    $('#q').appendChild(d);
  });
}

/* ---------- playback ---------- */
const sw = n => ['yt', 'sc', 'sp'].forEach(k => $('#w-' + k).classList.toggle('vis', k === n));
function setPlaying(b) { applyVol(); onPlayState(b); holdLock(b); bgKeep(b); wake(b); playing = b; lastStamp = performance.now(); document.body.classList.toggle('playing', b); $('#pp').classList.toggle('on', b); $('#pp').setAttribute('aria-label', b ? 'Pause' : 'Play'); }
function tick(t) { lastT = t; lastStamp = performance.now(); }

async function play(i) {
  if (i < 0 || i >= queue.length) return;
  idx = i; want = true; kaPlay(); const t = queue[i];
  try { yt && yt.pauseVideo(); scw && scw.pause(); sp && sp.pause(); } catch {}
  ui(t); logPlay(t); renderQ(); lastT = 0; dur = 0; active = -1; setLines([], 'Searching lyrics…');
  setPlaying(false);
  await P[t.provider](t);
  setTimeout(() => { if (idx === i && !playing) toast('Tap ▶ to start playback'); }, 4500);
  loadLyrics(t);
}
function ui(t) {
  let h = 0; for (const c of t.title + t.artist) h = (h * 31 + c.charCodeAt(0)) % 360;
  document.documentElement.style.setProperty('--h', h); HUE = h;
  $('#ttl').textContent = t.title; $('#art').textContent = t.artist || t.provider;
  const img = t.art ? `url("${t.art}")` : 'none';
  $('#vinyl').style.backgroundImage = img; $('#bgart').style.backgroundImage = img;
  document.title = `${t.title} · sonivo`; setMood(t);
  document.querySelector('meta[name=theme-color]').content = `hsl(${h} 35% 9%)`; paintLike();
  ['#media', '.meta'].forEach(q => { const e = $(q); e.classList.remove('swap'); void e.offsetWidth; e.classList.add('swap'); });
  const yv = t.provider === 'youtube';
  $('#mbtn').hidden = !yv; applyMode();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, artwork: t.art ? [{ src: t.art }] : [] });
}
let vis = null, visId = '';
function applyMode() { // the sound plays in the background; the video view is a muted copy kept in sync
  const t = queue[idx], on = t?.provider === 'youtube' && mode === 'video';
  $('#media').classList.toggle('video', on);
  $('#w-yt').classList.toggle('vis', on);
  document.body.classList.toggle('vidopen', on);
  if (on && visId !== t.id) { vis = YTW.create($('#yt'), t.id, () => {}, '&mute=1&controls=0&start=' + Math.floor(lastT)); visId = t.id; }
  if (!on && vis) { $('#yt').replaceChildren(); vis = null; visId = ''; }
}
setInterval(() => { if (!vis) return; const st = vis.getPlayerState();
  if (playing && st !== 1 && st !== 3) vis.playVideo(); else if (!playing && st === 1) vis.pauseVideo();
  if (st === 1 && Math.abs(vis.getCurrentTime() - lastT) > 1.5) vis.seekTo(lastT + .3, true); }, 1000);
const openVideo = o => { mode = o ? 'video' : 'cover'; applyMode(); };
$('#mbtn').onclick = () => openVideo(true); $('#vclose').onclick = () => openVideo(false);

/* YouTube without the remote IFrame API (MV3 forbids remote scripts): plain embed + postMessage commands. */
const YTW = (() => {
  function create(host, videoId, onState, extra = '') {
    const f = document.createElement('iframe');
    f.id = 'ytf'; f.title = 'YouTube player'; f.width = '100%'; f.height = '100%';
    f.style.border = '0';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.setAttribute('allowfullscreen', '');
    f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(videoId) + '?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1&widget_referrer=' + encodeURIComponent(SITE + '/') + extra;
    host.replaceChildren(f);
    const s = { state: -1, time: 0, dur: 0 };
    const post = msg => { try { if (f.contentWindow) f.contentWindow.postMessage(JSON.stringify(msg), '*'); } catch {} };
    const cmd = (func, args = []) => post({ event: 'command', func, args });
    const setState = st => { if (typeof st !== 'number' || st === s.state) return; s.state = st; onState(st); };
    f.addEventListener('load', () => post({ event: 'listening', id: 'ytf', channel: 'widget' }));
    window.addEventListener('message', e => {
      if (e.source !== f.contentWindow) return;
      let d = e.data;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
      if (!d || typeof d !== 'object') return;
      if (d.event === 'onStateChange') setState(d.info);
      else if (d.event === 'infoDelivery' || d.event === 'initialDelivery') {
        const i = d.info || {};
        if (typeof i.currentTime === 'number') s.time = i.currentTime;
        if (typeof i.duration === 'number') s.dur = i.duration;
        setState(i.playerState);
      }
    });
    return {
      playVideo: () => cmd('playVideo'),
      pauseVideo: () => cmd('pauseVideo'),
      seekTo: (sec, ahead) => { s.time = sec; cmd('seekTo', [sec, !!ahead]); },
      loadVideoById: id => { s.time = 0; s.dur = 0; cmd('loadVideoById', [id]); },
      setVolume: v => cmd('setVolume', [v]),
      setPlaybackRate: r => cmd('setPlaybackRate', [r]),
      getCurrentTime: () => s.time,
      getDuration: () => s.dur,
      getPlayerState: () => s.state
    };
  }
  return { create };
})();
const bgCtl = () => ({ play: () => BG.cmd('play'), pause: () => BG.cmd('pause'), seek: t => BG.yt.seekTo(t) });
P.youtube = async t => {
  BG.cmd('load', { t, idx }); ctl = bgCtl();
  $('#w-sc').classList.remove('vis'); $('#w-sp').classList.remove('vis'); $('#sp-el').innerHTML = ''; applyMode();
};
P.soundcloud = async t => {
  BG.cmd('load', { t, idx }); ctl = bgCtl();
  $('#w-yt').classList.remove('vis'); $('#w-sp').classList.remove('vis'); $('#sp-el').innerHTML = ''; $('#media').classList.remove('video');
};
scw = { pause: () => BG.cmd('pause'), setVolume: v => BG.cmd('vol', { v }) };
P.spotify = async t => {
  BG.cmd('stop'); if (!localStorage.wl_sptip) { localStorage.wl_sptip = 1; setTimeout(() => toast('Spotify songs play only while this popup is open'), 1200); }
  $('#sp-el').innerHTML = `<iframe title="Spotify player" src="https://open.spotify.com/embed/track/${encodeURIComponent(t.id)}?utm_source=generator&autoplay=1" width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" style="border-radius:12px"></iframe>`;
  sp = null;
  ctl = { play: () => toast('Use the Spotify player controls'), pause: () => toast('Use the Spotify player controls'), seek: () => {} };
  $('#w-yt').classList.remove('vis'); $('#w-sc').classList.remove('vis'); $('#media').classList.remove('video'); $('#w-sp').classList.add('vis');
  setPlaying(true);
};

let shuf = localStorage.wl_shuf === '1', rep = +localStorage.wl_rep || 0;
const pick = d => { if (shuf && queue.length > 1) { let n; do { n = Math.random() * queue.length | 0; } while (n === idx); return n; } return (idx + d + queue.length) % queue.length; };
const next = () => queue.length && play(pick(1));
const ended = () => { if (rtGuest()) return; if (sl.song) return sleepStop(); if (rep === 2) return play(idx); if (shuf || rep || idx < queue.length - 1) return next(); if (radioOn) return radio(); setPlaying(false); };
const RPD = ['M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z', 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z', 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z'];
const paintMode = () => { $('#shuf').classList.toggle('act', shuf); $('#shuf').setAttribute('aria-pressed', shuf); $('#rep').classList.toggle('act', rep > 0); $('#rep').setAttribute('aria-pressed', rep > 0); $('#rep path').setAttribute('d', RPD[rep]); $('#rep').title = ['Repeat off', 'Repeat all', 'Repeat one'][rep]; };
$('#shuf').onclick = () => { shuf = !shuf; localStorage.wl_shuf = shuf ? 1 : 0; paintMode(); };
$('#rep').onclick = () => { rep = (rep + 1) % 3; localStorage.wl_rep = rep; paintMode(); };
paintMode();
const prev = () => lastT > 4 ? ctl.seek(0) : play((idx - 1 + queue.length) % queue.length);
$('#next').onclick = next; $('#prev').onclick = prev;
$('#pp').onclick = () => { if (!ctl) return; const ps = queue[idx] && queue[idx].provider !== 'spotify' ? BG.yt.getPlayerState() : null, on = ps != null ? (ps === 1 || ps === 3) : playing;
  if (on) { want = false; ctl.pause(); $('#pp').classList.remove('on'); } else { want = true; kaPlay(); ctl.play(); $('#pp').classList.add('on'); } };
setInterval(() => { const t = queue[idx]; if (t && t.provider !== 'spotify' && BG.live()) { tick(BG.now()); dur = BG.yt.getDuration() || dur; } }, 150);

/* ---------- lyrics ---------- */
const J = async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch { return null; } };
let cands = [], ci = 0;
const waitDur = async ms => { const t0 = performance.now(); while (!dur && performance.now() - t0 < ms) await new Promise(r => setTimeout(r, 200)); };
async function findLyrics(a, ti, q) {
  const e = encodeURIComponent, out = [];
  if (!q && a) { const r = await J(`https://lrclib.net/api/get?artist_name=${e(a)}&track_name=${e(ti)}`); if (r) out.push(r); }
  const s1 = await J(`https://lrclib.net/api/search?q=${e(q || (a + ' ' + ti).trim())}`); if (s1) out.push(...s1);
  if (!q && a) { const s2 = await J(`https://lrclib.net/api/search?track_name=${e(ti)}&artist_name=${e(a)}`); if (s2) out.push(...s2); }
  const seen = new Set(), list = [];
  out.forEach(r => { if (r.id && !seen.has(r.id) && (r.syncedLyrics || r.plainLyrics)) { seen.add(r.id); list.push(r); } });
  return list;
}
function parseLrc(str) {
  const out = [];
  str.split('\n').forEach(l => { const x = l.replace(/\[[^\]]*\]/g, '').trim(); [...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)].forEach(m => out.push({ t: +m[1] * 60 + +m[2], x })); });
  return out.sort((a, b) => a.t - b.t);
}
function showPlain(txt, src) { lines = []; active = -1; $('#lsrc').textContent = 'Plain, not synced · ' + src; $('#lyr').innerHTML = `<div class="plain">${esc(txt)}</div>`; }
function showCand() {
  const r = cands[ci], d = dur && r.duration ? Math.round(r.duration - dur) : null;
  $('#lsrc').textContent = `Synced · LRCLIB ${ci + 1}/${cands.length}` + (d !== null ? (Math.abs(d) <= 2 ? ' · matches audio' : ` · ${Math.abs(d)}s ${d > 0 ? 'longer' : 'shorter'} than audio`) : '');
  setLines(parseLrc(r.syncedLyrics));
  setOff(0, +localStorage.getItem('wl_off_' + queue[idx].id) || 0);
}
async function loadLyrics(t, q) {
  const my = idx; setLines([], 'Searching lyrics…'); $('#lsrc').textContent = 'Lyrics';
  const [list] = await Promise.all([findLyrics(t.artist, t.title, q), waitDur(6000)]);
  if (my !== idx) return;
  const rank = r => dur && r.duration ? Math.abs(r.duration - dur) : 0;
  cands = list.filter(r => r.syncedLyrics).sort((a, b) => rank(a) - rank(b)); ci = 0;
  if (cands.length) return showCand();
  const pl = list.find(r => r.plainLyrics);
  if (pl) return showPlain(pl.plainLyrics, 'LRCLIB');
  const o = t.artist && !q ? await J(`https://api.lyrics.ovh/v1/${encodeURIComponent(t.artist)}/${encodeURIComponent(t.title)}`) : null;
  if (my !== idx) return;
  if (o?.lyrics) return showPlain(o.lyrics, 'lyrics.ovh');
  showNoLyrics();
}
$('#nv').onclick = () => { if (cands.length < 2) return toast('No other synced version found'); ci = (ci + 1) % cands.length; showCand(); };
function showNoLyrics() { // when no lyrics exist, the free space becomes a live "now playing" scene instead of an empty message
  setLines([], ''); const t = queue[idx], box = $('#lyr'); if (!t) return;
  box.innerHTML = `<div id="nl"><div class="nlc"><i></i><i></i><i></i><div class="nla" style="background-image:${t.art ? `url(&quot;${esc(t.art)}&quot;)` : 'none'}"></div></div><div class="nlt">${esc(t.title)}</div><div class="nls">${esc(t.artist || '')}</div><p>No lyrics found for this one. Enjoy the visuals, or help it find them.</p><div class="nlb"></div><div class="tools"><button class="chip" id="nl1">Search lyrics</button><button class="chip" id="nl2">Paste a lyrics link</button><button class="chip" id="nl3">Another version</button></div></div>`;
  const bars = box.querySelector('.nlb'); for (let i = 0; i < 26; i++) { const b = document.createElement('span'); b.style.animationDuration = (.4 + Math.random() * .7) + 's'; b.style.animationDelay = -Math.random() + 's'; bars.appendChild(b); }
  $('#nl1').onclick = () => $('#lq').focus(); $('#nl2').onclick = () => { $('#lq').focus(); toast('Paste a Genius or other lyrics link in the box'); }; $('#nl3').onclick = () => $('#nv').click();
}
function setLines(arr, msg) {
  lines = arr; active = -1; $('#peek').textContent = ''; $('#vcap').textContent = ''; const box = $('#lyr');
  if (!arr.length) { box.innerHTML = `<div class="empty">${esc(msg || '')}</div>`; return; }
  box.innerHTML = '';
  arr.forEach(l => { const d = document.createElement('div'); d.className = 'ln'; d.textContent = l.x || '♪'; d.onclick = () => ctl && (ctl.seek(l.t), tick(l.t)); box.appendChild(d); });
  box.scrollTop = 0;
}
function setActive(i) {
  if (i === active) return; active = i; peek(i);
  const els = $('#lyr').children, box = $('#lyr');
  [...els].forEach((el, k) => { el.className = 'ln' + (k === i ? ' on' : k < i ? ' past' : ''); el.style.setProperty('--d', Math.min(Math.abs(k - i), 6)); });
  const el = els[i]; if (el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
}
async function lyricsFromUrl(u) {
  setLines([], 'Reading that page…'); $('#lsrc').textContent = 'Lyrics';
  const tries = [API + 'lyrics?url=' + encodeURIComponent(u), 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u)];
  for (const f of tries) {
    try {
      const r = await fetch(f); if (!r.ok) continue;
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      let nodes = [...doc.querySelectorAll('[data-lyrics-container="true"]')];
      if (!nodes.length) nodes = [...doc.querySelectorAll('#lyrics,.lyrics,[class*="yrics"],.entry-content,article')].slice(0, 1);
      const txt = nodes.map(n => { n.querySelectorAll('br').forEach(b => b.replaceWith('\n')); n.querySelectorAll('script,style,[data-exclude-from-selection]').forEach(x => x.remove()); return n.textContent.trim(); }).join('\n\n').replace(/\n{3,}/g, '\n\n');
      if (txt.length > 40) return showPlain(txt, new URL(u).hostname.replace('www.', ''));
    } catch {}
  }
  setLines([], "Couldn't read lyrics from that page. Try another site, or search by song name.");
}
$('#lf').onsubmit = e => { e.preventDefault(); const q = $('#lq').value.trim(); if (!q) return; if (/^https?:\/\//i.test(q)) lyricsFromUrl(q); else if (queue[idx]) loadLyrics(queue[idx], q); };
const setOff = (d, abs) => { offset = abs ?? Math.round((offset + d) * 100) / 100; $('#ov').textContent = (offset > 0 ? '+' : '') + offset.toFixed(1) + 's'; if (queue[idx]) localStorage.setItem('wl_off_' + queue[idx].id, offset); };
$('#om').onclick = () => setOff(-.5); $('#op').onclick = () => setOff(.5); $('#om1').onclick = () => setOff(-.1); $('#op1').onclick = () => setOff(.1);

/* ---------- loop, seek, keys ---------- */
const fmt = s => { s = Math.max(0, s | 0); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
(function loop() {
  const t = playing ? lastT + (performance.now() - lastStamp) / 1000 : lastT;
  if (!dragging && dur) { const p = Math.min(1000, t / dur * 1000); $('#seek').value = p; $('#seek').style.setProperty('--p', p / 10 + '%'); }
  $('#tc').textContent = fmt(t); $('#td').textContent = fmt(dur);
  if (lines.length) { const x = t - offset + .15; let i = -1; for (let k = 0; k < lines.length; k++) { if (lines[k].t <= x) i = k; else break; } setActive(i);
    const el = i >= 0 && $('#lyr').children[i]; if (el) { const n = lines[i + 1] ? lines[i + 1].t : lines[i].t + 4; el.style.setProperty('--f', Math.min(1, Math.max(0, (x - lines[i].t) / Math.max(.5, (n - lines[i].t) * .85))) * 100 + '%'); } }
  requestAnimationFrame(loop);
})();
$('#seek').oninput = e => { dragging = true; $('#seek').style.setProperty('--p', e.target.value / 10 + '%'); };
$('#seek').onchange = e => { if (ctl && dur) { const s = e.target.value / 1000 * dur; ctl.seek(s); tick(s); } dragging = false; };
const setQ = o => { if (o) { $('#sdr').classList.remove('open'); $('#pld').classList.remove('open'); } $('#drawer').classList.toggle('open', o); $('#scrim').classList.toggle('on', o); paintTabs(); };
$('#qbtn').onclick = () => setQ(!$('#drawer').classList.contains('open')); $('#qx').onclick = () => setQ(false); $('#scrim').onclick = () => { setQ(false); setS(false); setP(false); };
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#media').classList.contains('video')) openVideo(false); else { setQ(false); setS(false); setP(false); } } });
document.addEventListener('keydown', e => {
  if (/INPUT/.test(document.activeElement.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); $('#pp').click(); }
  if (e.code === 'KeyF' && queue[idx]?.provider === 'youtube') openVideo(mode !== 'video');
  if (e.key === '/') { e.preventDefault(); setS(true); }
  if (e.code === 'ArrowRight') e.shiftKey ? next() : (ctl && (ctl.seek(lastT + 5), tick(lastT + 5)));
  if (e.code === 'ArrowLeft') e.shiftKey ? prev() : (ctl && (ctl.seek(Math.max(0, lastT - 5)), tick(Math.max(0, lastT - 5))));
});
if ('mediaSession' in navigator) { navigator.mediaSession.setActionHandler('play', () => ctl?.play()); navigator.mediaSession.setActionHandler('pause', () => ctl?.pause()); navigator.mediaSession.setActionHandler('nexttrack', next); navigator.mediaSession.setActionHandler('previoustrack', prev); }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 2600); }
/* ---------- background playback (best effort) ---------- */
let want = false, resumes = 0;
const ka = new Audio("data:audio/wav;base64,UklGRsQPAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAPAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA"); ka.loop = true; ka.setAttribute('playsinline', '');
function kaPlay() { ka.play().catch(() => {}); }
addEventListener('pointerdown', () => { ka.play().then(() => { if (!want) ka.pause(); }).catch(() => {}); }, { once: true });
function bgKeep(b) {
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = b ? 'playing' : 'paused';
  if (!b && want && document.hidden && resumes < 3) { resumes++; setTimeout(() => { if (want && ctl) ctl.play(); }, 300); }
}
document.addEventListener('visibilitychange', () => { resumes = 0; if (document.hidden && want) setTimeout(() => { if (want && !playing && ctl) ctl.play(); }, 500); });
setInterval(() => { if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && dur > 0 && isFinite(dur)) { try { navigator.mediaSession.setPositionState({ duration: dur, position: Math.min(lastT, dur), playbackRate: 1 }); } catch {} } }, 1000);
if ('mediaSession' in navigator) { const M = navigator.mediaSession, h = (a, f) => { try { M.setActionHandler(a, f); } catch {} };
  h('play', () => { want = true; kaPlay(); ctl && ctl.play(); }); h('pause', () => { want = false; ctl && ctl.pause(); });
  h('seekto', d => { ctl && ctl.seek(d.seekTime); tick(d.seekTime); });
  h('seekbackward', () => { const t = Math.max(0, lastT - 10); ctl && ctl.seek(t); tick(t); }); h('seekforward', () => { const t = lastT + 10; ctl && ctl.seek(t); tick(t); }); }

/* ---------- mobile + extras ---------- */
const mob = () => innerWidth <= 820;
let likes = [], tab = 0, sleepAt = 0, sli = 0, wl = null, fs = +localStorage.wl_fs || 1; const SL = [0, 15, 30, 60];
const tabBtns = [...document.querySelectorAll('#tabs button')];
function paintTabs() { const n = $('#drawer').classList.contains('open') ? 2 : tab; $('#tabs').style.setProperty('--ti', n); tabBtns.forEach((b, i) => b.classList.toggle('on', i === n)); document.body.dataset.tab = ['player', 'lyrics'][tab]; }
function setTab(n) { if (n === 2) return setQ(true); tab = n; setQ(false); }
tabBtns.forEach((b, i) => b.onclick = () => setTab(i)); paintTabs();
function swipe(el, l, r, stop) { let x0, y0; el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => { const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (stop) e.stopPropagation(); (dx < 0 ? l : r)(); } }, { passive: true }); }
swipe($('#media'), () => next(), () => prev(), true);
swipe($('main'), () => mob() && setTab(1), () => mob() && setTab(0));
{ let y0; const h = $('.dh'); h.addEventListener('touchstart', e => y0 = e.touches[0].clientY, { passive: true }); h.addEventListener('touchend', e => { if (e.changedTouches[0].clientY - y0 > 50) setQ(false); }, { passive: true }); }
addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; navigator.vibrate && navigator.vibrate(8);
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span'); s.className = 'rip';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`; b.appendChild(s); setTimeout(() => s.remove(), 600); });
function peek(i) { const p = $('#peek'); p.textContent = (lines[i] && lines[i].x) || ''; $('#vcap').textContent = p.textContent; if (p.textContent) kick(.8); p.classList.remove('pk'); void p.offsetWidth; p.classList.add('pk'); }
const isLiked = t => likes.some(x => x.id === t.id && x.provider === t.provider);
function paintLike() { const t = queue[idx], on = !!(t && isLiked(t)); $('#like span').textContent = on ? 'Liked' : 'Like'; $('#like').classList.toggle('liked', on); $('#like').setAttribute('aria-pressed', on); }
function burst(x, y) { const m = $('#media').getBoundingClientRect(); if (x == null) { x = m.left + m.width / 2; y = m.top + m.height / 2; }
  for (let i = 0; i < 10; i++) { const h = document.createElement('span'); h.className = 'heart'; h.textContent = '❤';
    h.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.random() - .5) * 160}px;--dy:${-80 - Math.random() * 120}px;--r:${(Math.random() - .5) * 60}deg;color:hsl(${HUE + i * 12} 90% 68%);font-size:${14 + Math.random() * 16}px`; document.body.appendChild(h); setTimeout(() => h.remove(), 1200); } }
function toggleLike(x, y) { const t = queue[idx]; if (!t) return;
  if (isLiked(t)) likes = likes.filter(v => !(v.id === t.id && v.provider === t.provider)); else { likes.push(t); burst(x, y); }
  localStorage.setItem('wl_likes_' + user.sub, JSON.stringify(likes)); paintLike(); renderQ(); }
$('#like').onclick = () => toggleLike();
{ let last = 0; $('#media').addEventListener('pointerup', e => { const n = Date.now(); if (n - last < 320) { toggleLike(e.clientX, e.clientY); last = 0; } else last = n; }); }
$('#lkd').onclick = () => { if (!likes.length) return toast('No liked songs yet. Tap ♡ on a song.'); queue = [...likes]; save(); renderQ(); play(0); if (mob()) { tab = 0; setQ(false); } };
$('#clr').onclick = () => { queue = idx >= 0 ? [queue[idx]] : []; idx = queue.length ? 0 : -1; save(); renderQ(); };
$('#slp').onclick = () => { sli = (sli + 1) % 4; sleepAt = SL[sli] ? Date.now() + SL[sli] * 60000 : 0; BG.cmd('sleep', { at: sleepAt, song: false }); $('#slp').textContent = SL[sli] ? `Sleep: ${SL[sli]} min` : 'Sleep: off'; toast(SL[sli] ? `Music will pause in ${SL[sli]} minutes` : 'Sleep timer off'); };
setInterval(() => { if (sleepAt && Date.now() > sleepAt) { sleepAt = 0; sli = 0; $('#slp').textContent = 'Sleep: off'; want = false; ka.pause(); ctl && ctl.pause(); toast('Sleep timer: paused. Good night 🌙'); } }, 1000);
$('#shr').onclick = async () => { const t = queue[idx]; if (!t) return toast('Play a song first'); const url = SITE + '/s?t=' + encodeURIComponent(t.url);
  try { if (navigator.share) await navigator.share({ title: t.title, text: `${t.title}${t.artist ? ' by ' + t.artist : ''} on sonivo`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {} };
async function wake(on) { try { if (on && !wl && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.onrelease = () => wl = null; } else if (!on && wl) { wl.release(); wl = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) wake(true); });
const setFs = d => { fs = Math.min(1.6, Math.max(.7, Math.round((fs + d) * 10) / 10)); document.documentElement.style.setProperty('--fs', fs); localStorage.wl_fs = fs; active = -1; };
$('#fm').onclick = () => setFs(-.1); $('#fp').onclick = () => setFs(.1); setFs(0);
$('#fsb').hidden = !document.fullscreenEnabled; $('#fsb').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

/* ---------- visual styles ---------- */
const STYLES = [
  { n: 'Vinyl', c: 'vinyl' }, { n: 'Circle', c: 'disc', fx: 'radial' }, { n: 'Wave', c: 'disc', fx: 'wave' },
  { n: 'Molecules', c: 'disc', fx: 'mol' }, { n: 'Orbit', c: 'disc', fx: 'orbit' }, { n: 'Bars', c: 'card', fx: 'bars' },
  { n: 'Aurora', c: 'card', fx: 'aurora' }, { n: 'Spin', c: 'disc' }, { n: 'Sway', c: 'card' }, { n: 'Tilt', c: 'tilt' }, { n: 'Auto', c: 'disc', auto: true }
];
let sty = 0;
const AUTO_STYLE = { chill: 6, sad: 2, love: 4, epic: 3, pop: 1, dance: 1, rock: 5, hiphop: 3 }; let autoIdx = 6; // Auto picks the style that fits the song
const curStyle = () => STYLES[sty].auto ? STYLES[autoIdx] : STYLES[sty];
function applyStyle() { const st = curStyle(), m = $('#media'); m.classList.remove('c-vinyl', 'c-disc', 'c-card', 'c-tilt'); m.classList.add('c-' + st.c); $('#sbtn').textContent = 'Style · ' + (STYLES[sty].auto ? 'Auto · ' + st.n : st.n); }
function setStyle(i) { sty = (i + STYLES.length) % STYLES.length; localStorage.wl_style = sty; applyStyle(); }
$('#sbtn').onclick = () => setStyle(sty + 1);
addEventListener('keydown', e => { if (!/INPUT/.test(document.activeElement.tagName) && e.code === 'KeyV') setStyle(sty + (e.shiftKey ? -1 : 1)); });
addEventListener('pointermove', e => { const m = $('#media'); m.style.setProperty('--rx', ((e.clientY / innerHeight - .5) * -26) + 'deg'); m.style.setProperty('--ry', ((e.clientX / innerWidth - .5) * 34) + 'deg'); });
let BEAT = 0, KICK = 0, PARTY = false, phue = 280; const AN = { on: false, b: new Float32Array(64), lv: 0, env: 0 };
const vz = $('#viz'), vg = vz.getContext('2d'), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let fxi = localStorage.wl_fx === undefined ? (RM ? 1 : 2) : +localStorage.wl_fx; // 0 Off, 1 Calm, 2 Full
let VW = 0, VH = 0, DPR = 1, lvl = 0, AVG = 0; const bands = new Float32Array(64);
const vs = () => { const r = vz.parentElement.getBoundingClientRect(); DPR = Math.min(2, devicePixelRatio || 1); VW = r.width; VH = r.height; vz.width = VW * DPR; vz.height = VH * DPR; };
new ResizeObserver(vs).observe(vz.parentElement); vs();
const nodes = Array.from({ length: 40 }, () => ({ a: Math.random() * 6.28, d: Math.random(), s: (Math.random() - .5) * .0006, p: Math.random() }));
const FX = {
  radial(g, t, cx, cy, R) { const n = 72, r0 = R * 1.1 + 6; g.lineCap = 'round'; g.lineWidth = Math.max(2, R * .035);
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + t * .0002, L = 4 + bands[i < 36 ? i : 71 - i] * R * .55; g.strokeStyle = `hsl(${HUE + i * 2.5} 90% 68%)`; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * (r0 + L), cy + Math.sin(a) * (r0 + L)); g.stroke(); } },
  wave(g, t, cx, cy) { const amp = 8 + AVG * VH * .3;
    for (let l = 0; l < 5; l++) { g.beginPath();
      for (let x = 0; x <= VW; x += 6) { const y = cy + Math.sin(x * .012 * (1 + l * .35) + t * .0021 * (1 + l * .2) + l * 1.7) * amp * (1 - l * .14) * (.55 + .45 * Math.sin(x * .004 - t * .0012 + l)); x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.strokeStyle = `hsla(${HUE + l * 24} 90% 70% / ${.85 - l * .13})`; g.lineWidth = 3 - l * .3; g.shadowColor = `hsl(${HUE} 90% 60%)`; g.shadowBlur = 14; g.stroke(); }
    g.shadowBlur = 0; },
  mol(g, t, cx, cy, R, m, beat) { const dmin = R * 1.25, dmax = Math.max(dmin + 30, m * .98), k = 1 + beat * .06;
    const P = nodes.map(n => { const d = dmin + n.d * (dmax - dmin), a = n.a + t * n.s; return { x: Math.min(VW - 8, Math.max(8, cx + Math.cos(a) * d * k * 1.15)), y: Math.min(VH - 8, Math.max(8, cy + Math.sin(a) * d * k * .85)), r: 2.5 + n.d * 3 + bands[n.p * 63 | 0] * 7 }; });
    const L = Math.max(90, m * .5); g.lineWidth = 1;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y); if (d < L) { g.strokeStyle = `hsla(${HUE + 40} 90% 75% / ${(1 - d / L) * .55})`; g.beginPath(); g.moveTo(P[i].x, P[i].y); g.lineTo(P[j].x, P[j].y); g.stroke(); } }
    P.forEach((p, i) => { g.fillStyle = `hsl(${HUE + i * 5} 90% 72%)`; g.shadowColor = g.fillStyle; g.shadowBlur = 12; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }); g.shadowBlur = 0; },
  orbit(g, t, cx, cy, R, m, beat) {
    for (let k = 0; k < 3; k++) { const r = Math.max(R * 1.12, Math.min(R * (1.25 + k * .28), m * (.7 + k * .14)));
      g.strokeStyle = `hsla(${HUE + k * 30} 80% 70% / .22)`; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
      for (let j = 0; j <= k + 1; j++) { const a = t * .0004 * (1 + k * .5) * (k % 2 ? -1 : 1) + j * 6.2832 / (k + 2); g.fillStyle = `hsl(${HUE + k * 40 + j * 20} 90% 72%)`; g.shadowColor = g.fillStyle; g.shadowBlur = 16; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4 + bands[(k * 9 + j * 5) % 64] * 10 + beat * 2, 0, 7); g.fill(); } }
    g.shadowBlur = 0; },
  bars(g) { const n = 48, w = VW / n;
    for (let i = 0; i < n; i++) { const h = 6 + bands[i * 64 / n | 0] * VH * .5; g.fillStyle = `hsla(${HUE + i * 3} 90% 66% / .8)`; g.beginPath(); g.roundRect ? g.roundRect(i * w + w * .18, VH - h, w * .64, h, 6) : g.rect(i * w + w * .18, VH - h, w * .64, h); g.fill(); } },
  aurora(g, t, cx, cy) { g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let l = 0; l < 4; l++) { g.beginPath();
      for (let x = -20; x <= VW + 20; x += 8) { const y = cy + Math.sin(x * .006 + t * .0008 * (1 + l * .3) + l * 2) * VH * (.12 + AVG * .25) + Math.sin(x * .013 - t * .0011 + l) * VH * .05; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.strokeStyle = `hsla(${HUE + l * 35} 90% 60% / ${.1 + AVG * .12})`; g.lineWidth = 40 + l * 18 + AVG * 40; g.stroke(); }
    g.globalCompositeOperation = 'source-over'; }
};
(function vizLoop(t) {
  requestAnimationFrame(vizLoop);
  vg.setTransform(DPR, 0, 0, DPR, 0, 0); vg.clearRect(0, 0, VW, VH);
  const st = curStyle(); lvl += ((playing ? (fxi === 1 ? .65 : 1) : .12) - lvl) * .04;
  if (!st.fx || !fxi || !VW || $('#media').classList.contains('video')) return;
  const beat = playing ? BEAT : 0; AVG = 0;
  for (let i = 0; i < 64; i++) { if (AN.on) { bands[i] = AN.b[i] * (fxi === 1 ? .7 : 1); AVG += bands[i] / 64; continue; } bands[i] = lvl * (.25 + .75 * (.5 + .5 * Math.sin(t * .003 * (1 + i % 5 * .35) + i * .9)) * (.55 + .45 * Math.sin(t * .0017 + i * .33))) * (1 - i / 64 * .45) * (.7 + .5 * beat); AVG += bands[i] / 64; }
  const lr = vz.getBoundingClientRect(), mr = $('#media').getBoundingClientRect();
  FX[st.fx](vg, t, mr.left - lr.left + mr.width / 2, mr.top - lr.top + mr.height / 2, mr.width / 2, Math.min(VW, VH) / 2, beat);
})(0);
setStyle(localStorage.wl_style === undefined ? STYLES.length - 1 : +localStorage.wl_style);
for (let i = 0; i < 28; i++) { const b = document.createElement('span'); b.style.animationDuration = (.5 + Math.random() * .9) + 's'; b.style.animationDelay = -Math.random() + 's'; $('#eq').appendChild(b); }
/* ---------- mood-driven particles (the players are cross-origin, so the mood is estimated from title/artist; the beat is simulated and pulses on every lyric line) ---------- */
if (/smart-?tv|tizen|web0s|webos|hbbtv|crkey|bravia|viera|netcast|aft[a-z]/i.test(navigator.userAgent)) document.body.classList.add('tv');
const MOODS = {
  chill: { n: 'Chill', bpm: 72, d: .8, sh: 'orb', vy: -.18, pulse: .012, hue: 0 }, pop: { n: 'Pop', bpm: 112, d: 1, sh: 'orb', vy: -.45, pulse: .02, hue: 20 },
  dance: { n: 'Dance', bpm: 128, d: 1.4, sh: 'burst', vy: 0, pulse: .035, hue: 40 }, rock: { n: 'Rock', bpm: 138, d: 1.2, sh: 'spark', vy: -1.3, pulse: .03, hue: -40 },
  hiphop: { n: 'Hip-hop', bpm: 90, d: 1, sh: 'square', vy: -.35, pulse: .04, hue: -20 }, sad: { n: 'Mellow', bpm: 66, d: 1, sh: 'rain', vy: 1.1, pulse: .01, hue: -10 },
  love: { n: 'Romantic', bpm: 84, d: .8, sh: 'heart', vy: -.4, pulse: .02, hue: 30 }, epic: { n: 'Cinematic', bpm: 76, d: 1, sh: 'star', vy: -.1, pulse: .015, hue: 0 }
};
const MRX = [['dance', /\b(edm|remix|dj|house|techno|club|dance|bass boosted|trance|electro|rave|dubstep)\b/], ['rock', /\b(rock|metal|punk|guitar|grunge)\b/], ['hiphop', /\b(rap|hip.?hop|trap|drill|freestyle|cypher)\b/],
  ['love', /\b(love|romantic|heart|valentine|pyaar|prem|maya|dil|jaan)\b/], ['sad', /\b(sad|cry|tears|alone|broken|lonely|miss you|goodbye|heartbreak|slow|ballad)\b/],
  ['chill', /\b(lo.?fi|chill|acoustic|piano|sleep|relax|ambient|study|jazz|calm|unplugged|instrumental)\b/], ['epic', /\b(orchestra|symphony|cinematic|soundtrack|ost|theme|epic|classical|score)\b/]];
let PROF = MOODS.pop, PK = 'pop'; const FXN = ['Off', 'Calm', 'Full'];
function useMood(k) { PK = k; PROF = MOODS[k]; autoIdx = AUTO_STYLE[k]; if (STYLES[sty].auto) applyStyle(); paintFx(); }
function setMood(t) { const s = ((t && t.title) || '') + ' ' + ((t && t.artist) || ''); let k = 'pop'; for (const [m, r] of MRX) if (r.test(s.toLowerCase())) { k = m; break; } anVote = ''; useMood(k); }
function paintFx() { const b = $('#fxb'); document.body.classList.toggle('fx0', fxi === 0); b.textContent = 'FX · ' + FXN[fxi] + (queue[idx] ? ' · ' + PROF.n : '') + (AN.on ? ' · Live' : ''); b.title = AN.on ? 'Reacting to the real audio of this tab.' : 'Particles and motion. Without Sync audio the mood is estimated from the title and artist, because the players cannot share their audio.'; }
$('#fxb').onclick = () => { fxi = (fxi + 1) % 3; localStorage.wl_fx = fxi; paintFx(); };
function kick(v = 1) { KICK = Math.max(KICK, v); }
addEventListener('pointerdown', () => kick(.6));
/* ---------- live audio sync (laptop): analyses the tab audio locally; nothing is recorded or sent ---------- */
const rings = []; let lastHueT = 0, anCtx = null, anNode = null, anBuf = null, anPrev = 0, anAvgF = .02, anBeats = [], anLast = 0, anCls = 0, anVote = ''; const anE = { lv: 0, bass: 0, hi: 0 };
function onBeat() {
  if ((fxi === 2 || PARTY) && /burst|spark|square/.test(PROF.sh) && rings.length < 6) rings.push({ r: 20, a: .5 });
  const n = performance.now(); if (PARTY && n - lastHueT > 330) { lastHueT = n; phue = (phue + 47 + Math.random() * 40) % 360; document.documentElement.style.setProperty('--h', phue | 0); }
}
function classify() {
  const now = performance.now(); anBeats = anBeats.filter(x => x > now - 8000); const bps = anBeats.length / 8; let k;
  if (anE.lv < .26 && bps < 1.2) k = 'chill'; else if (anE.bass > .55 && anE.lv > .3) k = bps > 1.8 ? 'dance' : 'hiphop'; else if (anE.hi > .3 && anE.lv > .32) k = 'rock'; else k = 'pop';
  if (k === anVote && k !== PK) useMood(k); anVote = k; // needs two matching readings in a row
}
function audioTick(t) {
  if (!AN.on || !anNode) return false;
  anNode.getByteFrequencyData(anBuf); const n = anBuf.length, hz = anCtx.sampleRate / (n * 2);
  const avg = (a, b) => { let s = 0, c = 0; for (let i = Math.max(1, Math.floor(a / hz)); i < Math.min(n, Math.floor(b / hz)); i++) { s += anBuf[i]; c++; } return c ? s / c / 255 : 0; };
  const bass = avg(30, 150), mid = avg(150, 2000), hi = avg(2000, 9000), top = n * .75;
  for (let i = 0; i < 64; i++) { const lo = Math.max(1, Math.pow(top, i / 64) | 0), hb = Math.max(lo + 1, Math.pow(top, (i + 1) / 64) | 0); let m = 0; for (let k = lo; k < hb && k < n; k++) m = Math.max(m, anBuf[k]); AN.b[i] = Math.pow(m / 255, 1.4); }
  AN.lv = (bass + mid + hi) / 3; anE.lv += (AN.lv - anE.lv) * .02; anE.bass += (bass - anE.bass) * .02; anE.hi += (hi - anE.hi) * .02;
  const flux = Math.max(0, bass - anPrev); anPrev = bass; anAvgF += (flux - anAvgF) * .05;
  if (flux > anAvgF * 1.8 + .02 && t - anLast > 280 && bass > .3) { anLast = t; anBeats.push(t); AN.env = 1; onBeat(); }
  AN.env *= .9; if (t - anCls > 2000) { anCls = t; classify(); } return true;
}
function attachAudio(stream) {
  anCtx = anCtx || new AudioContext(); anCtx.resume(); const src = anCtx.createMediaStreamSource(stream); anNode = anCtx.createAnalyser();
  anNode.fftSize = 2048; anNode.smoothingTimeConstant = .55; anNode.minDecibels = -90; anNode.maxDecibels = -25; anBuf = new Uint8Array(anNode.frequencyBinCount); src.connect(anNode); // not connected to the speakers
  AN.on = true; $('#sync').textContent = '🎧 Live audio ✓'; paintFx();
}
function stopSync() { AN.on = false; anNode = null; $('#sync').textContent = '🎧 Sync audio'; paintFx(); }
function drawParty(g, t, W, H) { // club lights: colour wash, sweeping beams and a floor glow, all following the beat
  g.fillStyle = `hsla(${phue},100%,50%,${.05 + BEAT * .2})`; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) { const x0 = (i + .5) / 8 * W, a = Math.sin(t * .0006 + i * 1.3) * .7 + (i % 2 ? .25 : -.25) * BEAT, x1 = x0 + Math.tan(a) * H, hh = phue + i * 38;
    g.strokeStyle = `hsla(${hh},100%,60%,${.05 + BEAT * .1})`; g.lineWidth = 22 + BEAT * 20; g.beginPath(); g.moveTo(x0, -10); g.lineTo(x1, H); g.stroke();
    g.strokeStyle = `hsla(${hh},100%,70%,${.35 + BEAT * .4})`; g.lineWidth = 1.5 + BEAT * 2; g.stroke(); }
  const gr = g.createRadialGradient(W / 2, H, 10, W / 2, H, H * .8); gr.addColorStop(0, `hsla(${phue + 60},100%,55%,${.18 + BEAT * .3})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
(function () {
  const c = $('#fx'), g = c.getContext('2d'), v = $('#vinyl'), bg = $('#bg'), tv = document.body.classList.contains('tv'); let W, H, N, q = 1, last = 0, ema = 16, fr = 0, lph = 0;
  const ps = [];
  const rs = () => { W = c.width = innerWidth; H = c.height = innerHeight; N = Math.min(520, Math.max(150, Math.round(W * H / 4200 * (tv ? 1.3 : 1)))); }; rs(); addEventListener('resize', rs);
  for (let i = 0; i < 640; i++) ps.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .7, vy: 0, r: Math.random() * 2.4 + .8, p: Math.random() * 6.28, h: Math.random() * 70 - 20, l: Math.random() });
  (function f(t) {
    requestAnimationFrame(f);
    const dt = Math.min(60, t - last || 16); last = t; ema += (dt - ema) * .05;
    if (++fr % 40 === 0) q = ema > 27 ? Math.max(.3, q * .85) : ema < 20 ? Math.min(1, q * 1.06) : q; // adapts to slow phones and TVs
    const lv = PARTY ? 1 : [0, .5, 1][fxi], now = playing ? lastT + (performance.now() - lastStamp) / 1000 : 0, ph = (now * PROF.bpm / 60) % 1;
    KICK *= .9; if (audioTick(t)) BEAT = Math.min(1, Math.max(AN.env, KICK)); else { if (playing && ph < lph) onBeat(); lph = ph; BEAT = playing ? Math.min(1, Math.max(Math.exp(-ph * 6), KICK)) : 0; }
    g.clearRect(0, 0, W, H); if (fr % 2 === 0) { bg.style.setProperty('--bt', (BEAT * lv).toFixed(2)); const nl = document.getElementById('nl'); if (nl) { nl.style.setProperty('--bt', (BEAT * lv).toFixed(2)); nl.style.setProperty('--ps', playing ? 'running' : 'paused'); } }
    v.style.scale = 1 + BEAT * PROF.pulse * lv; if (!lv) return;
    const mr = $('#media').getBoundingClientRect(), cx = mr.left + mr.width / 2, cy = mr.top + mr.height / 2;
    const n = Math.min(ps.length, Math.round(N * q * PROF.d * lv * (PARTY ? 1.3 : AN.on ? .5 + Math.min(1, AN.lv * 1.6) * .9 : 1))), sp = playing ? 1 : .25, sh = PROF.sh, pb = 1 + BEAT * (sh === 'burst' ? 3 : 1.2);
    g.globalCompositeOperation = 'lighter'; if (PARTY) drawParty(g, t, W, H);
    for (let i = 0; i < n; i++) {
      const p = ps[i], col = (PARTY ? phue : HUE + PROF.hue) + p.h; p.p += .02 * sp;
      if (sh === 'burst') {
        if (p.l <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) { const an = Math.random() * 6.283, s = .8 + Math.random() * 3; p.x = cx; p.y = cy; p.vx = Math.cos(an) * s; p.vy = Math.sin(an) * s; p.l = 1; }
        p.x += p.vx * pb * sp; p.y += p.vy * pb * sp; p.l -= .004 * sp;
        g.fillStyle = `hsla(${col},90%,68%,${p.l * .8})`; g.beginPath(); g.arc(p.x, p.y, p.r * (1 + BEAT), 0, 7); g.fill(); continue;
      }
      p.x += (p.vx * .4 + Math.sin(p.p) * .35 * (1 + BEAT * 2.5)) * sp; p.y += PROF.vy * sp * (1 + BEAT * 2.2) * (.6 + p.r * .3);
      if (p.y < -20) { p.y = H + 20; p.x = Math.random() * W; } else if (p.y > H + 20) { p.y = -20; p.x = Math.random() * W; }
      if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
      const a = .22 + BEAT * .3;
      if (sh === 'spark' || sh === 'rain') { g.strokeStyle = `hsla(${col},${sh === 'rain' ? 60 : 95}%,${sh === 'rain' ? 75 : 65}%,${a + .15})`; g.lineWidth = sh === 'rain' ? 1 : p.r * .7; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (sh === 'rain' ? 1 : p.vx * 3), p.y - PROF.vy * (sh === 'rain' ? 9 : 7) * sp - 2); g.stroke(); }
      else if (sh === 'square') { const s = p.r * 2.2 * (1 + BEAT * .8); g.fillStyle = `hsla(${col},85%,65%,${a})`; g.save(); g.translate(p.x, p.y); g.rotate(p.p + BEAT * .5); g.fillRect(-s, -s, s * 2, s * 2); g.restore(); }
      else if (sh === 'heart') { const s = p.r * 2.4 * (1 + BEAT * .5); g.fillStyle = `hsla(${col},90%,70%,${a + .1})`; g.beginPath(); g.moveTo(p.x, p.y + s * .35); g.bezierCurveTo(p.x - s, p.y - s * .3, p.x - s * .6, p.y - s, p.x, p.y - s * .45); g.bezierCurveTo(p.x + s * .6, p.y - s, p.x + s, p.y - s * .3, p.x, p.y + s * .35); g.fill(); }
      else if (sh === 'star') { const tw = .5 + .5 * Math.sin(p.p * 3), s = p.r * (1.5 + tw * 2); g.strokeStyle = `hsla(${col},90%,80%,${.2 + tw * .5})`; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x - s, p.y); g.lineTo(p.x + s, p.y); g.moveTo(p.x, p.y - s); g.lineTo(p.x, p.y + s); g.stroke(); }
      else { const r = p.r * (1 + BEAT * .9); g.fillStyle = `hsla(${col},90%,72%,${a * .3})`; g.beginPath(); g.arc(p.x, p.y, r * 3, 0, 7); g.fill(); g.fillStyle = `hsla(${col},90%,78%,${a + .1})`; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); }
    }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += 6 + r.r * .03; r.a *= .96; if (r.a < .02) { rings.splice(i, 1); continue; } g.strokeStyle = `hsla(${HUE + PROF.hue},90%,70%,${r.a})`; g.lineWidth = 2 + r.a * 6; g.beginPath(); g.arc(cx, cy, r.r, 0, 7); g.stroke(); }
    if (fxi === 2 && (sh === 'burst' || sh === 'spark') && BEAT > .05) { g.fillStyle = `hsla(${HUE},90%,60%,${BEAT * .05})`; g.fillRect(0, 0, W, H); } // soft, low-alpha pulse (no hard strobing)
    g.globalCompositeOperation = 'source-over';
  })(0);
})();
paintFx(); if (RM && localStorage.wl_fx === undefined) { localStorage.wl_fx = 1; setTimeout(() => toast('Your device asks for reduced motion, so effects start on Calm. Tap FX to go Full.'), 2500); }
/* ---------- laptop extras: keep-alive lock, mini player, install ---------- */
let lockRel = null;
function holdLock(on) { // a held Web Lock tells the browser this tab is busy, so it is less likely to freeze it in the background
  if (!navigator.locks) return;
  if (on && !lockRel) navigator.locks.request('wavelength-playing', () => new Promise(r => lockRel = r)).catch(() => {});
  else if (!on && lockRel) { lockRel(); lockRel = null; }
}
let pip = null;
async function openMini() {
  if (pip) { pip.close(); return; }
  let w; try { w = await documentPictureInPicture.requestWindow({ width: 380, height: 176 }); } catch { return toast("Couldn't open the mini player"); }
  pip = w; const d = w.document, g = id => d.getElementById(id);
  const st = d.createElement('style');
  st.textContent = `*{box-sizing:border-box;margin:0}
body{font-family:system-ui,sans-serif;background:#0d0b14;color:#f3eefc;height:100vh;padding:12px;display:grid;grid-template-columns:96px 1fr;grid-template-rows:1fr auto;gap:10px 12px;overflow:hidden}
#a{width:96px;height:96px;border-radius:12px;background:#222 center/cover;cursor:pointer;align-self:center}
.m{min-width:0;display:grid;gap:3px;align-content:center}
b,small,i{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
b{font-size:15px}small{color:#a69fb8;font-size:12px}i{font-style:normal;font-size:12px;color:#d8c8ff;min-height:1.3em}
.r{display:flex;gap:6px;align-items:center;margin-top:4px}
button{border:0;background:rgba(255,255,255,.1);color:inherit;width:34px;height:34px;border-radius:50%;font-size:14px;cursor:pointer}
button:hover{background:rgba(255,255,255,.2)}
#p{background:hsl(var(--h,268) 90% 68%);color:#14101f;width:42px;height:42px;font-size:16px}
#bar{grid-column:1/-1;height:4px;border-radius:2px;background:rgba(255,255,255,.15);overflow:hidden}
#fill{height:100%;background:hsl(var(--h,268) 90% 68%)}`;
  d.head.appendChild(st);
  d.body.innerHTML = '<div id="a" title="Back to sonivo"></div><div class="m"><b id="t"></b><small id="s"></small><i id="l"></i><div class="r"><button id="pv" aria-label="Previous">⏮</button><button id="p" aria-label="Play or pause">▶</button><button id="nx" aria-label="Next">⏭</button></div></div><div id="bar"><div id="fill"></div></div>';
  g('pv').onclick = () => idx >= 0 && prev(); g('p').onclick = () => $('#pp').click(); g('nx').onclick = () => next(); g('a').onclick = () => window.focus();
  const upd = () => {
    const t = queue[idx], now = playing ? lastT + (performance.now() - lastStamp) / 1000 : lastT, x = now - offset + .15; let li = -1;
    for (let k = 0; k < lines.length; k++) { if (lines[k].t <= x) li = k; else break; }
    g('t').textContent = t ? t.title : 'Nothing playing'; g('s').textContent = t ? (t.artist || t.provider) : '';
    g('a').style.backgroundImage = t && t.art ? `url("${t.art}")` : 'none';
    g('l').textContent = lines[li] ? lines[li].x : ''; g('p').textContent = playing ? '⏸' : '▶';
    g('fill').style.width = (dur ? Math.min(100, now / dur * 100) : 0) + '%'; d.documentElement.style.setProperty('--h', HUE);
  };
  upd(); const iv = setInterval(upd, 300);
  w.addEventListener('pagehide', () => { clearInterval(iv); pip = null; });
}
if ('documentPictureInPicture' in window) $('#mini').hidden = false;
$('#mini').onclick = openMini;
let instEv = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; $('#inst').hidden = false; });
$('#inst').onclick = async () => { if (!instEv) return; instEv.prompt(); await instEv.userChoice.catch(() => {}); instEv = null; $('#inst').hidden = true; };
addEventListener('appinstalled', () => { $('#inst').hidden = true; toast('Installed. Open sonivo from your apps'); });


/* ---------- in-app YouTube search ---------- */
let recent = []; try { recent = JSON.parse(localStorage.wl_recent) || []; } catch {}
const scache = new Map(); let sTok = 0;
function setS(o) {
  if (o) { setQ(false); $('#pld').classList.remove('open'); }
  $('#sdr').classList.toggle('open', o); $('#scrim').classList.toggle('on', o || $('#drawer').classList.contains('open')); paintTabs();
  if (o) { if (!$('#sres').children.length) showHome(); setTimeout(() => $('#sq').focus(), 350); }
}
const sNote = t => { const d = document.createElement('div'); d.className = 'hint'; d.textContent = t; $('#sres').replaceChildren(d); };
function showHome0() {
  const r = $('#sres'); r.replaceChildren();
  const h = document.createElement('div'); h.className = 'hint'; h.textContent = recent.length ? 'Recent searches' : 'Search YouTube for any song, artist or album.'; r.appendChild(h);
  if (!recent.length) return;
  const w = document.createElement('div'); w.className = 'tools';
  recent.forEach(q => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = q; b.onclick = () => { $('#sq').value = q; runSearch(q); }; w.appendChild(b); });
  const c = document.createElement('button'); c.className = 'chip'; c.textContent = 'Clear'; c.onclick = () => { recent = []; localStorage.wl_recent = '[]'; showHome(); }; w.appendChild(c); r.appendChild(w);
}
function playNow(t) { const at = idx >= 0 ? idx + 1 : queue.length; queue.splice(at, 0, t); save(); renderQ(); play(at); }
async function runSearch(q) {
  q = q.trim(); if (!q) return showHome(); if (q[0] === '>') return runCmd(q.slice(1).trim());
  if (/^https?:\/\//i.test(q)) { $('#url').value = q; $('#af').dispatchEvent(new Event('submit', { cancelable: true })); $('#sq').value = ''; return setS(false); }
  const my = ++sTok, key = q.toLowerCase(); sNote('Searching…');
  let items = scache.get(key);
  if (!items) {
    let why = '';
    try {
      const r = await fetch(API + 'yt?' + new URLSearchParams({ type: 'search', q }));
      if (my !== sTok) return;
      if (r.status === 501) return sNote('Search is not set up yet. Add YT_API_KEY under Netlify > Site settings > Environment variables, then redeploy.');
      if (!r.ok) { why = 'HTTP ' + r.status; throw new Error(why); }
      items = await r.json(); scache.set(key, items);
    } catch (e) {
      why = why || (e && e.message) || 'network error';
      console.error('[sonivo] YouTube search failed:', why, 'url:', API + 'yt?type=search');
      if (my === sTok) sNote("Couldn't reach YouTube search (" + why + "). Check your connection, the API key and the daily quota, then try again.");
      return;
    }
  }
  if (my !== sTok) return;
  recent = [q, ...recent.filter(x => x !== q)].slice(0, 8); localStorage.wl_recent = JSON.stringify(recent);
  if (!items.length) return sNote('No results. Try the song name with the artist.');
  const box = $('#sres'); box.replaceChildren();
  items.forEach(i => {
    const t = ytTrack(i), d = document.createElement('div'); d.className = 'it sr'; d.tabIndex = 0;
    d.innerHTML = `<img src="${esc(t.art)}" alt=""><div><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></div><span class="ab"><button data-a="pl" aria-label="Add to playlist" title="Add to playlist">♪</button><button data-a="add" aria-label="Add to queue" title="Add to queue">＋</button><button data-a="play" aria-label="Play now" title="Play now">▶</button></span>`;
    d.onclick = e => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'pl') addToPl(t); else if (a === 'add' && rtGuest()) { rtSend('add', { t: rtSlim(t) }); toast('Sent to the host'); } else if (a === 'add') { queue.push(t); save(); renderQ(); if (idx < 0) play(queue.length - 1); else toast('Added to queue'); }
      else { playNow(t); if (mob()) { tab = 0; setS(false); } }
    };
    d.onkeydown = e => e.key === 'Enter' && d.click(); box.appendChild(d);
  });
  box.scrollTop = 0;
}
function openSearch(q) { setS(true); if (q) { $('#sq').value = q; runSearch(q); } }
$('#sf').onsubmit = e => { e.preventDefault(); runSearch($('#sq').value); };
$('#srbtn').onclick = () => setS(!$('#sdr').classList.contains('open')); $('#sx').onclick = () => setS(false);
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setS(true); } });
{ let y0; const h = $('#sdr .dh'); h.addEventListener('touchstart', e => y0 = e.touches[0].clientY, { passive: true }); h.addEventListener('touchend', e => { if (e.changedTouches[0].clientY - y0 > 50) setS(false); }, { passive: true }); }
/* ---------- playlists (saved in this browser, per signed-in user) ---------- */
let pls = [], plOpen = null;
const plKey = () => 'wl_pl_' + user.sub, plSave = () => localStorage.setItem(plKey(), JSON.stringify(pls)), tkey = t => t.provider + ':' + (t.id || t.url);
function plLoad() { try { pls = JSON.parse(localStorage.getItem(plKey())) || []; } catch { pls = []; } }
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const pbtn = (txt, fn, label) => { const e = el('button', 'chip', txt); if (label) e.setAttribute('aria-label', label); e.onclick = ev => { ev.stopPropagation(); fn(); }; return e; };
const newPl = (name, tracks = []) => { const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name.trim().slice(0, 60), tracks }; pls.unshift(p); plSave(); return p; };
function setP(o) { if (o) { setQ(false); setS(false); renderP(); } $('#pld').classList.toggle('open', o); $('#scrim').classList.toggle('on', o || $('#drawer').classList.contains('open')); }
function playPl(pl, from = 0, shuf) {
  if (!pl.tracks.length) return toast('This playlist is empty');
  const a = pl.tracks.map(x => ({ ...x })); if (shuf) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } from = 0; }
  queue = a; save(); renderQ(); play(from); if (mob()) { tab = 0; setP(false); }
}
function renderP() {
  const b = $('#pbody'), pl = pls.find(p => p.id === plOpen); b.replaceChildren(); $('#pht').textContent = pl ? pl.name : 'Playlists';
  const row = (t, title, sub, acts, click) => { const r = el('div', 'it'); r.tabIndex = 0; const th = el('div', 'pc', t.art ? '' : '♪'); if (t.art) th.style.backgroundImage = `url("${t.art}")`; const m = el('div'); m.append(el('b', '', title), el('small', '', sub)); const ab = el('span', 'ab'); ab.append(...acts); r.append(th, m, ab); r.onclick = click; r.onkeydown = e => e.key === 'Enter' && r.click(); return r; };
  if (!pl) {
    const f = el('form', 'pf'), i = el('input'); i.placeholder = 'New playlist name'; i.maxLength = 60; i.setAttribute('aria-label', 'Playlist name'); f.append(i, el('button', 'go', 'Create'));
    f.onsubmit = e => { e.preventDefault(); if (!i.value.trim()) return; newPl(i.value); renderP(); }; b.append(f);
    b.append(pbtn('Save the current queue as a playlist', () => { if (!queue.length) return toast('The queue is empty'); const n = prompt('Playlist name', 'My queue'); if (n && n.trim()) { newPl(n, queue.map(x => ({ ...x }))); renderP(); toast('Playlist saved'); } }));
    if (!pls.length) b.append(el('div', 'hint', 'No playlists yet. Create one above, then add songs with the ＋ Playlist button on the player or the ♪ button in search results.'));
    pls.forEach(p => b.append(row(p.tracks[0] || {}, p.name, p.tracks.length + (p.tracks.length === 1 ? ' song' : ' songs'), [pbtn('▶', () => playPl(p), 'Play ' + p.name)], () => { plOpen = p.id; renderP(); })));
    return;
  }
  const bar = el('div', 'pt'); bar.append(pbtn('← All', () => { plOpen = null; renderP(); }), pbtn('▶ Play', () => playPl(pl)), pbtn('🔀 Shuffle', () => playPl(pl, 0, true)),
    pbtn('Rename', () => { const n = prompt('Playlist name', pl.name); if (n && n.trim()) { pl.name = n.trim().slice(0, 60); plSave(); renderP(); } }),
    pbtn('Delete', () => { if (confirm('Delete "' + pl.name + '"?')) { pls = pls.filter(x => x !== pl); plSave(); plOpen = null; renderP(); } })); b.append(bar);
  if (!pl.tracks.length) b.append(el('div', 'hint', 'Empty. Add songs with the ＋ Playlist button on the player.'));
  const mv = (i, d) => { const j = i + d; if (j < 0 || j >= pl.tracks.length) return; [pl.tracks[i], pl.tracks[j]] = [pl.tracks[j], pl.tracks[i]]; plSave(); renderP(); };
  pl.tracks.forEach((t, i) => b.append(row(t, t.title, t.artist || t.provider, [pbtn('↑', () => mv(i, -1), 'Move up'), pbtn('↓', () => mv(i, 1), 'Move down'), pbtn('✕', () => { pl.tracks.splice(i, 1); plSave(); renderP(); }, 'Remove')], () => playPl(pl, i))));
}
function putTrack(p, t) { if (p.tracks.some(x => tkey(x) === tkey(t))) return toast('Already in ' + p.name); p.tracks.push({ ...t }); plSave(); if (plOpen === p.id) renderP(); toast('Added to ' + p.name); }
function addToPl(t) {
  if (!t) return toast('Play a song first'); const d = $('#pdl'); d.replaceChildren();
  pls.forEach(p => d.append(pbtn(p.name + ' · ' + p.tracks.length, () => { putTrack(p, t); $('#pdlg').close(); })));
  d.append(pbtn('＋ New playlist', () => { const n = prompt('Playlist name'); if (n && n.trim()) { putTrack(newPl(n), t); $('#pdlg').close(); } })); $('#pdlg').showModal();
}
$('#pdx').onclick = () => $('#pdlg').close(); $('#pdlg').onclick = e => e.target.id === 'pdlg' && $('#pdlg').close();
$('#addpl').onclick = () => addToPl(queue[idx]); $('#plbtn').onclick = () => setP(!$('#pld').classList.contains('open')); $('#px').onclick = () => setP(false);
addEventListener('keydown', e => { // TV remote keys
  const k = e.key, c = e.keyCode;
  if (k === 'MediaPlayPause' || k === 'MediaPlay' || k === 'MediaPause') { e.preventDefault(); $('#pp').click(); }
  else if (k === 'MediaTrackNext') $('#next').click(); else if (k === 'MediaTrackPrevious') $('#prev').click();
  else if (k === 'GoBack' || c === 10009 || c === 461) { if ($('#media').classList.contains('video')) openVideo(false); else { setQ(false); setS(false); setP(false); } }
});
/* ---------- party mode + audio sync buttons ---------- */
let pwl = null;
function setParty(o) {
  PARTY = o; document.body.classList.toggle('party', o); $('#party').textContent = o ? '🎉 Party on' : '🎉 Party';
  if (o) { document.documentElement.requestFullscreen?.().catch(() => {}); navigator.wakeLock?.request('screen').then(l => pwl = l).catch(() => {}); toast('Party on! Turn your brightness up to full'); }
  else { document.documentElement.style.setProperty('--h', HUE); if (pwl) { pwl.release().catch(() => {}); pwl = null; } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
}
$('#party').onclick = () => PARTY ? setParty(false) : $('#pty').showModal(); $('#pgo').onclick = () => { $('#pty').close(); setParty(true); }; $('#pno').onclick = () => $('#pty').close();
if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || /Mobi|Android|Tizen|Web0S|SMART-TV/i.test(navigator.userAgent)) $('#sync').hidden = true;
$('#sync').hidden = true; // the sound plays in the background player, which tab capture can't hear
$('#sync').onclick = async () => {
  if (AN.on) return stopSync(); toast('Choose "This tab" and tick "Share tab audio". Nothing is recorded or sent.');
  try {
    const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' });
    const at = st.getAudioTracks(); st.getVideoTracks().forEach(v => v.stop());
    if (!at.length) return toast('No audio was shared. Try again and tick "Share tab audio".');
    attachAudio(new MediaStream(at)); at[0].onended = stopSync;
  } catch { toast('Audio sync was cancelled'); }
};
/* ---------- discover, history, radio, speed, lyric card, shortcuts, commands, public playlists ---------- */
const logKey = () => 'wl_log_' + user.sub, lastKey = () => 'wl_last_' + user.sub;
let hist = [], pendingSeek = null, rate = 1, radioOn = localStorage.wl_radio !== '0';
const loadHist = () => { try { hist = JSON.parse(localStorage.getItem(logKey())) || []; } catch { hist = []; } };
function logPlay(t) {
  $('#spd').hidden = t.provider !== 'youtube'; $('#spd').textContent = rate + '×';
  if (!user) return; if (!hist.length) loadHist();
  hist.push({ ts: Date.now(), t: { provider: t.provider, id: t.id, url: t.url, uri: t.uri, title: t.title, artist: t.artist, art: t.art } });
  hist = hist.slice(-400); localStorage.setItem(logKey(), JSON.stringify(hist));
}
function histTracks() { if (!hist.length) loadHist(); const seen = new Set(), out = []; for (let i = hist.length - 1; i >= 0 && out.length < 30; i--) { const t = hist[i].t, k = tkey(t); if (!seen.has(k)) { seen.add(k); out.push(t); } } return out; }
setInterval(() => { const t = queue[idx]; if (playing && t && user && lastT > 3) localStorage.setItem(lastKey(), JSON.stringify({ t, pos: Math.floor(lastT) })); }, 5000);
function onPlayState(b) {
  if (!b) return;
  if (pendingSeek != null && ctl) { const s = pendingSeek; pendingSeek = null; setTimeout(() => { ctl.seek(s); tick(s); }, 500); }
  if (yt && queue[idx] && queue[idx].provider === 'youtube' && rate !== 1) { try { yt.setPlaybackRate(rate); } catch {} }
}
$('#spd').onclick = () => { const R = [.75, 1, 1.25, 1.5, 2]; rate = R[(R.indexOf(rate) + 1) % R.length]; try { yt.setPlaybackRate(rate); } catch {} $('#spd').textContent = rate + '×'; };
$('#art').onclick = () => { const a = queue[idx] && queue[idx].artist; if (a) openSearch(a + ' songs'); };

const paintRadio = () => { $('#rdo').textContent = 'Radio: ' + (radioOn ? 'on' : 'off'); };
$('#rdo').onclick = () => { radioOn = !radioOn; localStorage.wl_radio = radioOn ? 1 : 0; paintRadio(); toast(radioOn ? 'Radio on: similar songs play when the queue ends' : 'Radio off'); }; paintRadio();
async function radio() {
  const t = queue[idx]; if (!t) return setPlaying(false);
  const have = new Set(queue.map(tkey));
  const qs = [((t.artist || '') + ' ' + t.title).trim(), t.artist ? t.artist + ' songs' : '', 'popular songs'];
  let add = [];
  for (const q of qs) {
    const r = await yf({ type: 'search', q }).catch(() => null);
    if (r) add = r.map(ytTrack).filter(x => x.id && x.id !== t.id && !have.has(tkey(x))).slice(0, 6);
    if (add.length) break;
  }
  if (!add.length) { toast('No new songs found, replaying the queue'); return play(0); }
  const from = queue.length; queue.push(...add); save(); renderQ(); toast('Radio added ' + add.length + ' songs'); play(from);
}

function renderTracks(tracks, title) {
  const box = $('#sres'); box.replaceChildren(); const h = el('div', 'hint', title || ''); box.append(h);
  if (!tracks.length) { h.textContent = (title || '') + ': nothing here yet'; return; }
  tracks.forEach(t => { const d = el('div', 'it sr'); d.tabIndex = 0;
    d.innerHTML = `<img src="${esc(t.art)}" alt=""><div><b>${esc(t.title)}</b><small>${esc(t.artist || t.provider)}</small></div><span class="ab"><button data-a="pl" aria-label="Add to playlist" title="Add to playlist">♪</button><button data-a="add" aria-label="Add to queue" title="Add to queue">＋</button><button data-a="play" aria-label="Play now" title="Play now">▶</button></span>`;
    d.onclick = e => { const a = e.target.closest('button')?.dataset.a;
      if (a === 'pl') addToPl(t); else if (a === 'add' && rtGuest()) { rtSend('add', { t: rtSlim(t) }); toast('Sent to the host'); } else if (a === 'add') { queue.push(t); save(); renderQ(); if (idx < 0) play(queue.length - 1); else toast('Added to queue'); } else { playNow(t); if (mob()) { tab = 0; setS(false); } } };
    d.onkeydown = e => e.key === 'Enter' && d.click(); box.append(d); });
  box.scrollTop = 0;
}
async function loadTrending() { sNote('Loading trending…'); const r = await yf({ type: 'trending' }); if (!r) return showHome(); renderTracks(r.map(ytTrack), 'Trending in Nepal'); }
function discover() {
  const r = $('#sres'), w = el('div', 'tools'), chip = (txt, fn) => { const b = el('button', 'chip', txt); b.onclick = fn; w.append(b); };
  r.append(el('div', 'hint', 'Discover. Tip: type > for commands'));
  chip('🔥 Trending in Nepal', loadTrending);
  ['Nepali pop', 'Nepali lofi', 'Nepali rock', 'Nepali folk', 'Nepali hip hop', 'Nepali classics'].forEach(q => chip(q, () => { $('#sq').value = q; runSearch(q); }));
  chip('🕘 Recently played', () => renderTracks(histTracks(), 'Recently played'));
  let l = null; try { l = JSON.parse(localStorage.getItem(lastKey())); } catch {}
  if (l && l.t) chip('▶ Resume: ' + l.t.title.slice(0, 26), () => { pendingSeek = l.pos; playNow(l.t); if (mob()) { tab = 0; setS(false); } });
  r.append(w);
}
function showHome() { showHome0(); discover(); }

const CMDS = () => [['Like or unlike this song', () => toggleLike()], ['Share this song', () => $('#shr').click()], ['More by this artist', () => openArtist(queue[idx] && queue[idx].artist)], ['Start or join a listening room', () => $('#ltb').click()], ['Next visual style', () => setStyle(sty + 1)],
  ...STYLES.map((x, i) => ['Style: ' + x.n, () => setStyle(i)]), ['Sleep timer', () => $('#slp').click()], ['Toggle shuffle', () => $('#shuf').click()], ['Cycle repeat', () => $('#rep').click()],
  ['Toggle radio', () => $('#rdo').click()], ['Playback speed', () => $('#spd').click()], ['Make a lyric card', () => $('#lc').click()], ['Keyboard shortcuts', () => $('#kb').showModal()],
  ['Go to Playlists page', () => window.open(SITE + '/playlists.html', '_blank', 'noopener')], ['Go to Profile', () => window.open(SITE + '/profile.html', '_blank', 'noopener')], ['Go home', () => window.open(SITE + '/', '_blank', 'noopener')]];
function runCmd(f) { const box = $('#sres'), q = f.toLowerCase(); box.replaceChildren(); box.append(el('div', 'hint', 'Commands. Keep typing after > to filter.'));
  CMDS().filter(c => c[0].toLowerCase().includes(q)).forEach(c => { const b = el('button', 'it sr'); b.innerHTML = `<div style="grid-column:1/-1;text-align:left"><b>${esc(c[0])}</b></div>`; b.onclick = () => { setS(false); c[1](); }; box.append(b); }); }
$('#kbx').onclick = () => $('#kb').close();
addEventListener('keydown', e => { if (e.key === '?' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) $('#kb').showModal(); });

async function sendFeedback(kind, msg) { try { const r = await WL.sb('/rest/v1/wl_feedback', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ kind, message: msg.slice(0, 1000) }) }); toast(r.ok ? 'Thanks, sent!' : 'Could not send feedback'); } catch { toast('Could not send feedback'); } }
$('#rl').onclick = () => { const t = queue[idx]; if (!t) return toast('Play a song first'); const m = prompt('What is wrong with the lyrics for "' + t.title + '"?'); if (m && m.trim().length > 2) sendFeedback('lyrics', m.trim() + ' | ' + t.title + ' - ' + (t.artist || '') + ' | ' + t.url); };
async function playPublic(id) {
  try { const r = await WL.sb('/rest/v1/rpc/get_public_playlist', { method: 'POST', body: JSON.stringify({ pid: id }) }), row = r.ok ? (await r.json())[0] : null;
    if (!row || !row.tracks.length) return toast('That shared playlist was not found');
    const okArt = a => /^https:\/\/([\w-]+\.)?(ytimg\.com|scdn\.co|spotifycdn\.com|sndcdn\.com|ggpht\.com)\//.test(a || ''), ok = row.tracks.filter(t => ['youtube', 'spotify', 'soundcloud'].includes(t.provider) && t.id).map(t => ({ provider: t.provider, id: String(t.id), url: String(t.url || ''), uri: t.uri ? String(t.uri) : undefined, title: String(t.title || 'Unknown').slice(0, 200), artist: String(t.artist || '').slice(0, 120), art: okArt(t.art) ? t.art : '' }));
    if (!ok.length) return toast('That shared playlist is empty');
    const at = queue.length; queue.push(...ok); save(); renderQ(); toast('Playing "' + row.name + '"'); play(at); } catch { toast('Could not open that playlist'); }
}
/* ---------- artist pages ---------- */
async function openArtist(name) {
  name = (name || '').replace(/ - Topic$|VEVO$/i, '').trim(); if (!name) return toast('This song has no artist');
  setS(true); sNote('Loading ' + name + '…'); const r = await yf({ type: 'search', q: name, order: 'viewCount' }); if (!r) return showHome();
  renderTracks(r.map(ytTrack), name + ' · top songs');
}
$('#art').onclick = () => queue[idx] && openArtist(queue[idx].artist);

/* ---------- listen together + friends add songs (Supabase Realtime broadcast; nothing is stored) ---------- */
const RT = { ws: null, code: '', host: false, joined: false, id: Math.random().toString(36).slice(2, 8), seen: new Map(), ref: 1, k: '', p: false, pos: 0, at: 0, sent: 0, tries: 0 };
const rtGuest = () => !!(RT.ws && RT.joined && !RT.host), tkey2 = t => t ? t.provider + ':' + (t.id || t.url) : '';
const rtSlim = t => ({ provider: t.provider, id: String(t.id || '').slice(0, 300), uri: t.uri, url: t.url, title: String(t.title || '').slice(0, 200), artist: String(t.artist || '').slice(0, 120), art: t.art });
const rtClean = t => { // everything from the network is validated before it can reach the player
  if (!t || !['youtube', 'spotify', 'soundcloud'].includes(t.provider) || typeof t.id !== 'string' || !t.id) return null;
  const o = { provider: t.provider, id: t.id.slice(0, 300), title: String(t.title || '').slice(0, 200), artist: String(t.artist || '').slice(0, 120), art: /^https:\/\/[^\s"'()<>\\]+$/.test(t.art || '') ? t.art : '' };
  if (t.provider === 'spotify' && /^spotify:(track|episode):\w+$/.test(t.uri || '')) o.uri = t.uri; if (typeof t.url === 'string' && /^https:\/\//.test(t.url)) o.url = t.url.slice(0, 300); return o;
};
const rtSend = (event, payload) => { if (RT.ws && RT.ws.readyState === 1) RT.ws.send(JSON.stringify({ topic: 'realtime:wl-room-' + RT.code, event: 'broadcast', payload: { type: 'broadcast', event, payload }, ref: String(++RT.ref) })); };
const rtCount = () => { const n = performance.now(); for (const [k, v] of RT.seen) if (n - v > 35000) RT.seen.delete(k); return 1 + RT.seen.size; };
function rtPaint() {
  const on = RT.joined; $('#ltb').textContent = on ? '👥 ' + RT.code + ' · ' + rtCount() : '👥 Together'; $('#lt-live').hidden = !on; $('#lt-start').hidden = on;
  if (on) { $('#lt-c').textContent = RT.code; $('#lt-n').textContent = rtCount() + ' listening · you are the ' + (RT.host ? 'host' : 'guest'); }
}
function rtSync(force) { // host: tell everyone what is playing, only when something changed (or every 5 s)
  const t = queue[idx], k = tkey2(t), now = performance.now(), exp = RT.pos + (RT.p ? (now - RT.at) / 1000 : 0);
  if (!force && k === RT.k && playing === RT.p && Math.abs(lastT - exp) < 2 && now - RT.sent < 5000) return;
  RT.k = k; RT.p = playing; RT.pos = lastT; RT.at = now; RT.sent = now; rtSend('sync', { t: t ? rtSlim(t) : null, pos: lastT, playing });
}
function rtApply(m) { // guest: follow the host
  const t = rtClean(m && m.t); if (!t) return; const pos = (+m.pos || 0) + (m.playing ? .3 : 0);
  if (tkey2(queue[idx]) !== tkey2(t)) { pendingSeek = pos; playNow(t); if (!m.playing) setTimeout(() => ctl && ctl.pause(), 2500); return; }
  if (ctl && Math.abs(lastT - pos) > 2.5) { ctl.seek(pos); tick(pos); }
  if (ctl) { if (m.playing && !playing) ctl.play(); else if (!m.playing && playing) ctl.pause(); }
}
function rtClose(keep) {
  clearInterval(RT.t1); clearInterval(RT.t2); const w = RT.ws; RT.ws = null; if (w) { w.onclose = null; try { w.close(); } catch {} }
  if (!keep) { RT.code = ''; RT.joined = false; RT.tries = 0; } rtPaint();
}
function rtOpen(code, host) {
  rtClose(true); RT.code = code; RT.host = host; RT.joined = false; RT.seen.clear(); RT.k = '';
  const ws = RT.ws = new WebSocket('wss://cchxietabjibuuotfvvq.supabase.co/realtime/v1/websocket?apikey=sb_publishable_qt2jh_0ZY5SqsJIi8UEbQQ_J4_--6gG&vsn=1.0.0');
  ws.onopen = () => ws.send(JSON.stringify({ topic: 'realtime:wl-room-' + code, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, ref: '1' }));
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event === 'phx_reply' && m.ref === '1') {
      if (m.payload && m.payload.status === 'ok') { RT.joined = true; RT.tries = 0; rtSend('hb', { id: RT.id }); if (host) rtSync(true); else rtSend('ask', { id: RT.id }); rtPaint(); toast(host ? 'Room ' + code + ' is live' : 'Joined room ' + code); }
      else { toast('Could not join the room'); rtClose(); } return;
    }
    if (m.event !== 'broadcast' || !m.payload) return; const ev = m.payload.event, p = m.payload.payload || {};
    if (ev === 'hb' && p.id) { RT.seen.set(String(p.id).slice(0, 12), performance.now()); rtPaint(); }
    else if (ev === 'sync' && !RT.host) rtApply(p);
    else if (ev === 'ask' && RT.host) { rtSend('hb', { id: RT.id }); rtSync(true); }
    else if (ev === 'add' && RT.host) { const t = rtClean(p.t); if (t) { queue.push(t); save(); renderQ(); toast('A friend added ' + t.title); if (idx < 0) play(queue.length - 1); } }
  };
  ws.onclose = () => { if (RT.ws !== ws) return; RT.joined = false; rtPaint(); if (RT.code && RT.tries++ < 5) setTimeout(() => RT.ws === ws && RT.code && rtOpen(RT.code, RT.host), 2000 * RT.tries); };
  RT.t1 = setInterval(() => { if (ws.readyState === 1) { ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++RT.ref) })); rtSend('hb', { id: RT.id }); } }, 15000);
  RT.t2 = setInterval(() => host && RT.joined && rtSync(false), 1000);
}
$('#ltb').onclick = () => $('#lt').showModal(); $('#ltx').onclick = () => $('#lt').close();
$('#lt-host').onclick = () => rtOpen(Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join(''), true);
$('#lt-join').onclick = () => { const c = $('#lt-code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Enter the room code'); rtOpen(c, false); };
$('#lt-copy').onclick = async () => { const u = SITE + '/music.html?room=' + RT.code; try { await navigator.clipboard.writeText(u); toast('Invite link copied'); } catch { prompt('Copy this link', u); } };
$('#lt-leave').onclick = () => { rtSend('bye', {}); rtClose(); toast('You left the room'); };
{ const rp = new URLSearchParams(location.search).get('room'); if (rp && /^[A-Za-z0-9]{4,8}$/.test(rp)) { let n = 0; const iv = setInterval(() => { if (user || ++n > 60) { clearInterval(iv); if (user) { $('#lt-code').value = rp.toUpperCase(); $('#lt').showModal(); } } }, 500); } }
/* ---------- player tools: volume, A-B loop, sleep timer, follow artists, remote ---------- */
let vol = Math.max(0, Math.min(100, +(localStorage.wl_vol ?? 100))), fade = 1, ab = { a: null, b: null, k: '' }, sl = { at: 0, song: false }, sleepOn = false, fol = [];
const posNow = () => lastT + (playing ? (performance.now() - lastStamp) / 1000 : 0), mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function applyVol() { BG.cmd('vol', { v: Math.round(vol) }); }
function volPaint() { const t = queue[idx], sp2 = t && t.provider === 'spotify'; $('#tl-vol').value = vol; $('#tl-vv').textContent = vol + '%'; $('#tl-vol').disabled = !!sp2; $('#tl-vn').textContent = sp2 ? "Spotify's embed doesn't allow volume control. Use your device volume." : ''; }
function setVol(v) { vol = Math.max(0, Math.min(100, Math.round(v) || 0)); localStorage.wl_vol = vol; applyVol(); volPaint(); }
$('#tl-vol').oninput = e => setVol(+e.target.value);
function abPaint() { $('#ab-s').textContent = ab.a == null ? 'Press Set A where the loop should start.' : ab.b == null ? 'A is at ' + mmss(ab.a) + '. Now press Set B where it should end.' : 'Looping ' + mmss(ab.a) + ' to ' + mmss(ab.b) + '.'; }
$('#ab-a').onclick = () => { ab.a = posNow(); ab.k = tkey2(queue[idx]); if (ab.b != null && ab.b <= ab.a + 1) ab.b = null; abPaint(); };
$('#ab-b').onclick = () => { if (ab.a == null) return toast('Set A first'); const b = posNow(); if (b <= ab.a + 1) return toast('B must come after A'); ab.b = b; abPaint(); if (ctl) { ctl.seek(ab.a); tick(ab.a); } };
$('#ab-x').onclick = () => { ab = { a: null, b: null, k: '' }; abPaint(); };
function slPaint() { $('#tlb').classList.toggle('on', sleepOn || ab.b != null); }
function sleepSet(min, song) { sl = { at: min ? Date.now() + min * 6e4 : 0, song: !!song }; BG.cmd('sleep', sl); sleepOn = !!(min || song); if (!sleepOn) { fade = 1; applyVol(); $('#tlb').textContent = '🎚 Tools'; } slPaint(); toast(sleepOn ? (song ? 'Sleep: stops after this song' : 'Sleep timer: ' + min + ' min') : 'Sleep timer off'); }
function sleepStop() { sl = { at: 0, song: false }; sleepOn = false; fade = 1; try { if (ctl) ctl.pause(); } catch {} applyVol(); slPaint(); $('#tlb').textContent = '🎚 Tools'; toast('Sleep timer: goodnight 😴'); }
document.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { const v = b.dataset.sl; sleepSet(v === 'song' ? 0 : +v, v === 'song'); });
setInterval(() => {
  if (ab.b != null && playing && ctl) { if (tkey2(queue[idx]) !== ab.k) { ab = { a: null, b: null, k: '' }; abPaint(); } else if (posNow() >= ab.b) { ctl.seek(ab.a); tick(ab.a); } }
  if (!sleepOn) return;
  const rem = sl.song ? (dur ? dur - posNow() : 999) : (sl.at - Date.now()) / 1000, f = Math.max(0, Math.min(1, rem / 30));
  if (f !== fade) { fade = f; applyVol(); } if (rem <= .3) return sleepStop();
  $('#tlb').textContent = '🎚 😴 ' + (sl.song ? 'song' : mmss(rem)); $('#sl-s').textContent = sl.song ? 'Stops at the end of this song.' : 'Stops in ' + mmss(rem) + '.';
}, 500);
const folKey = () => 'wl_fol_' + user.sub, folSave = () => localStorage.setItem(folKey(), JSON.stringify(fol));
function folLoad() { try { fol = JSON.parse(localStorage.getItem(folKey())) || []; } catch { fol = []; } }
function folPaint() { const l = $('#fo-l'); l.replaceChildren(); fol.forEach((f, i) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = f.name + ' ✕'; b.setAttribute('aria-label', 'Unfollow ' + f.name); b.onclick = () => { fol.splice(i, 1); folSave(); folPaint(); }; l.append(b); }); }
$('#fo-b').onclick = async () => {
  const t = queue[idx]; if (!t || t.provider !== 'youtube') return toast('Follow works for YouTube songs'); if (fol.length >= 30) return toast('You can follow up to 30 artists');
  try { const r = await fetch(API + 'yt?type=channel&vid=' + encodeURIComponent(t.id)), a = r.ok ? await r.json() : []; if (!a[0] || !/^UC[\w-]{22}$/.test(a[0].id)) throw 0;
    if (fol.some(f => f.ch === a[0].id)) return toast('Already following ' + a[0].title); fol.unshift({ ch: a[0].id, name: a[0].title.replace(/ - Topic$|VEVO$/i, '').slice(0, 60) }); folSave(); folPaint(); toast('Following ' + fol[0].name);
  } catch { toast('Could not follow right now'); } };
/* remote control: the phone opens remote.html and types the code (Supabase Realtime broadcast, nothing stored) */
const RC = { ws: null, code: '', ref: 1, t1: 0, t2: 0 };
const rcSend = (event, payload) => { if (RC.ws && RC.ws.readyState === 1) RC.ws.send(JSON.stringify({ topic: 'realtime:wl-rc-' + RC.code, event: 'broadcast', payload: { type: 'broadcast', event, payload }, ref: String(++RC.ref) })); };
function rcState() { const t = queue[idx]; rcSend('state', { t: t ? { title: String(t.title || '').slice(0, 200), artist: String(t.artist || '').slice(0, 120), art: /^https:\/\/[^\s"'()<>\\]+$/.test(t.art || '') ? t.art : '' } : null, playing: !!playing, pos: Math.round(posNow()), dur: Math.round(dur || 0), vol, sp: !!(t && t.provider === 'spotify') }); }
function rcDo(c) {
  if (!c || typeof c.a !== 'string') return; const v = +c.v;
  if (c.a === 'pp') $('#pp').click(); else if (c.a === 'next') $('#next').click(); else if (c.a === 'prev') $('#prev').click(); else if (c.a === 'like') $('#like').click();
  else if (c.a === 'seek' && ctl && isFinite(v)) { const s = Math.max(0, Math.min(v, dur || 1e5)); ctl.seek(s); tick(s); }
  else if (c.a === 'skip' && ctl && isFinite(v)) { const s = Math.max(0, posNow() + Math.max(-30, Math.min(30, v))); ctl.seek(s); tick(s); }
  else if (c.a === 'vol' && isFinite(v)) setVol(v);
  setTimeout(rcState, 400);
}
function rcStop() { clearInterval(RC.t1); clearInterval(RC.t2); const w = RC.ws; RC.ws = null; RC.code = ''; if (w) { w.onclose = null; try { w.close(); } catch {} } $('#rc-b').textContent = 'Start remote'; $('#rc-s').textContent = 'Control this player from your phone.'; }
function rcStart() {
  rcStop(); RC.code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  const ws = RC.ws = new WebSocket('wss://cchxietabjibuuotfvvq.supabase.co/realtime/v1/websocket?apikey=sb_publishable_qt2jh_0ZY5SqsJIi8UEbQQ_J4_--6gG&vsn=1.0.0');
  ws.onopen = () => ws.send(JSON.stringify({ topic: 'realtime:wl-rc-' + RC.code, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, ref: '1' }));
  ws.onmessage = e => { let x; try { x = JSON.parse(e.data); } catch { return; }
    if (x.event === 'phx_reply' && x.ref === '1') { if (x.payload && x.payload.status === 'ok') { $('#rc-b').textContent = 'Stop remote'; $('#rc-s').innerHTML = 'On your phone open <b>' + new URL(SITE).host + '/remote.html</b> and enter the code <b style="letter-spacing:.15em;font-size:1.2em">' + RC.code + '</b>'; } else { toast('Could not start the remote'); rcStop(); } return; }
    if (x.event !== 'broadcast' || !x.payload) return; if (x.payload.event === 'cmd') rcDo(x.payload.payload); else if (x.payload.event === 'hi') rcState(); };
  RC.t1 = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++RC.ref) })); }, 15000); RC.t2 = setInterval(rcState, 2000);
}
$('#rc-b').onclick = () => RC.ws ? rcStop() : rcStart();
$('#tlb').onclick = () => { folLoad(); folPaint(); volPaint(); abPaint(); $('#tl').showModal(); }; $('#tlx').onclick = () => $('#tl').close();
boot();

/* ===== v2: nav menu, tools, stop, lyric card ===== */
{ const pn = $('#pn'), ind = pn.querySelector('.ind'), bs = [...pn.querySelectorAll('button')];
  const mv = b => { ind.style.opacity = 1; ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; };
  bs.forEach(b => { b.onpointerenter = () => mv(b); b.onfocus = () => mv(b); }); pn.onpointerleave = () => { ind.style.opacity = 0; };
  const pairs = [['srbtn', 'sdr'], ['plbtn', 'pld'], ['qbtn', 'drawer']], sync = () => pairs.forEach(([b, d]) => $('#' + b).setAttribute('aria-pressed', $('#' + d).classList.contains('open')));
  pairs.forEach(([, d]) => new MutationObserver(sync).observe($('#' + d), { attributes: true, attributeFilter: ['class'] })); sync();
  const ub = $('#ub'), um = $('#um'), setUb = () => { const n = $('#uname .nm'); ub.textContent = (Array.from((n ? n.textContent : $('#uname').textContent).trim())[0] || '🎧').toUpperCase(); };
  new MutationObserver(setUb).observe($('#uname'), { childList: true, subtree: true }); setUb();
  const closeM = () => { um.hidden = true; ub.setAttribute('aria-expanded', false); }; ub.onclick = e => { e.stopPropagation(); um.hidden = !um.hidden; ub.setAttribute('aria-expanded', !um.hidden); };
  um.addEventListener('click', e => { if (e.target.closest('button')) closeM(); }); addEventListener('pointerdown', e => { if (!um.hidden && !um.contains(e.target) && e.target !== ub) closeM(); });
  const mo = $('#more'); $('#mre').onclick = e => { e.stopPropagation(); mo.classList.toggle('open'); $('#mre').setAttribute('aria-expanded', mo.classList.contains('open')); }; addEventListener('pointerdown', e => { if (!mo.contains(e.target) && e.target.closest('#mre') == null) mo.classList.remove('open'); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeM(); mo.classList.remove('open'); } });
  $('#ltg').onclick = () => { const o = $('#ltools').classList.toggle('open'); $('#ltg').setAttribute('aria-expanded', o); };
  $('#stp').onclick = () => { if (!ctl) return; want = false; try { ctl.pause(); ctl.seek(0); } catch {} tick(0); setPlaying(false); $('#seek').value = 0; $('#seek').style.setProperty('--p', '0%'); };
}
const LC = { st: +localStorage.wl_lcs || 0, sz: 0, sel: [], blob: null, img: null, imgId: null }, LST = ['Aurora', 'Cover', 'Neon', 'Paper'], LSZ = [['Story 9:16', 1080, 1920], ['Post 4:5', 1080, 1350], ['Square', 1080, 1080]];
const lcCap = t => `♫ ${t.title}${t.artist ? ' – ' + t.artist : ''}\nListen free: ${SITE}/s?t=${encodeURIComponent(t.url)}`;
const lcImg = t => new Promise(r => { if (!t.art) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = t.art; });
function lcText() { const v = $('#lcin').value.trim(); return v ? [v] : LC.sel.slice().sort((a, b) => a - b).map(i => lines[i] && lines[i].x).filter(Boolean); }
const lcCrop = i => { const w = i.width, h = i.height, s = Math.min(w, h * (w / h > 1.3 && w / h < 1.4 ? .75 : 1)); return [(w - s) / 2, (h - s) / 2, s, s]; };
function lcDraw() {
  const t = queue[idx], c = $('#lcv'), [, W, H] = LSZ[LC.sz], g = c.getContext('2d'), F = '"Bricolage Grotesque", system-ui, sans-serif', st = LC.st, h = HUE, story = H > 1500;
  c.width = W; c.height = H; const P = 90, top = story ? 300 : 120, bot = story ? 420 : 140;
  if (st === 2) { g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H); } else if (st === 3) { g.fillStyle = '#f4efe6'; g.fillRect(0, 0, W, H); }
  else if (st === 1 && LC.img) { const s = document.createElement('canvas'); s.width = s.height = 24; s.getContext('2d').drawImage(LC.img, ...lcCrop(LC.img), 0, 0, 24, 24); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, H); g.fillStyle = 'rgba(8,6,16,.55)'; g.fillRect(0, 0, W, H); }
  else { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `hsl(${h} 70% 34%)`); gr.addColorStop(1, `hsl(${h + 60} 70% 16%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    [[.9, .15, 520, h + 40], [.1, .85, 620, h - 30]].forEach(([x, y, r, hh]) => { const rg = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, r); rg.addColorStop(0, `hsla(${hh} 90% 60%/.45)`); rg.addColorStop(1, 'transparent'); g.fillStyle = rg; g.fillRect(0, 0, W, H); }); }
  if (st === 2) { g.strokeStyle = `hsl(${h} 100% 68%)`; g.lineWidth = 6; g.shadowColor = `hsl(${h} 100% 60%)`; g.shadowBlur = 30; g.strokeRect(40, 40, W - 80, H - 80); g.shadowBlur = 0; }
  const txt = st === 3 ? '#16121f' : '#fff', sub = st === 3 ? '#16121fa0' : '#ffffffcc', L = lcText(); g.textBaseline = 'top';
  let fs = story ? 104 : 92, rows; const wrap = () => { g.font = `800 ${fs}px ${F}`; rows = []; L.forEach(l => { let cur = ''; l.split(' ').forEach(w => { const x = cur ? cur + ' ' + w : w; if (g.measureText(x).width > W - P * 2 && cur) { rows.push(cur); cur = w; } else cur = x; }); rows.push(cur); }); };
  wrap(); while (rows.length * fs * 1.14 > H - top - bot - 90 && fs > 40) { fs -= 4; wrap(); }
  const lh = fs * 1.14, y0 = top + (H - top - bot - 90 - rows.length * lh) / 2; g.fillStyle = txt;
  if (st === 2) { g.shadowColor = `hsl(${h} 100% 62%)`; g.shadowBlur = 28; g.fillStyle = `hsl(${h} 100% 88%)`; } rows.forEach((r, i) => g.fillText(r, P, y0 + i * lh)); g.shadowBlur = 0;
  if (st === 3) { g.fillStyle = `hsl(${h} 70% 50%)`; g.fillRect(P, y0 - 40, 120, 10); }
  const by = H - bot - 20, fit = (x, m) => { x = String(x || ''); if (g.measureText(x).width <= m) return x; while (x.length > 1 && g.measureText(x + '…').width > m) x = x.slice(0, -1); return x + '…'; };
  if (LC.img) { g.save(); g.beginPath(); g.roundRect ? g.roundRect(P, by, 130, 130, 22) : g.rect(P, by, 130, 130); g.clip(); g.drawImage(LC.img, ...lcCrop(LC.img), P, by, 130, 130); g.restore(); }
  const tx = P + (LC.img ? 160 : 0), mw = W - P * 2 - (LC.img ? 160 : 0) - 230; g.fillStyle = txt; g.font = `800 42px ${F}`; g.fillText(fit(t.title, mw), tx, by + 10); g.fillStyle = sub; g.font = `600 34px ${F}`; g.fillText(fit(t.artist, mw), tx, by + 66);
  g.textAlign = 'right'; g.fillStyle = st === 3 ? `hsl(${h} 70% 40%)` : '#fff'; g.font = `800 36px ${F}`; g.fillText('sonivo', W - P, by + 36); g.textAlign = 'left';
  try { g.getImageData(0, 0, 1, 1); c.toBlob(b => { LC.blob = b; }, 'image/png'); } catch { LC.img = null; LC.blob = null; if (!LC.retry) { LC.retry = 1; lcDraw(); } }
  LC.retry = 0;
}
function lcPaint() {
  const bt = (id, arr, k) => { $(id).innerHTML = arr.map((x, i) => `<button aria-pressed="${LC[k] === i}" data-i="${i}">${Array.isArray(x) ? x[0] : x}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; LC[k] = +b.dataset.i; if (k === 'st') localStorage.wl_lcs = LC.st; lcPaint(); }; };
  bt('#lcs-style', LST, 'st'); bt('#lcs-size', LSZ, 'sz');
  const a = Math.max(0, active - 2), win = lines.slice(a, a + 8); $('#lcl').innerHTML = win.length ? win.map((l, i) => `<button data-i="${a + i}" aria-pressed="${LC.sel.includes(a + i)}">${esc(l.x)}</button>`).join('') : '<small>No lyrics yet. Type a line below.</small>';
  $('#lcl').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i, k = LC.sel.indexOf(i); if (k >= 0) LC.sel.splice(k, 1); else { LC.sel.push(i); if (LC.sel.length > 4) LC.sel.shift(); } lcPaint(); };
  $('#lcn').textContent = 'On a phone, tap Instagram or TikTok and choose the app in the share sheet.'; lcDraw();
}
$('#lc').onclick = async () => { const t = queue[idx]; if (!t) return toast('Play a song first');
  const a = Math.max(0, active); LC.sel = lines.length ? [a, a + 1].filter(i => lines[i]) : []; $('#lcin').value = lines.length ? '' : ($('#peek').textContent || '');
  if (LC.imgId !== t.id) { LC.img = await lcImg(t); LC.imgId = t.id; } $('#lcd').showModal(); lcPaint(); };
$('#lcin').oninput = () => lcDraw(); $('#lcx').onclick = () => $('#lcd').close();
function lcSave() { if (!LC.blob) return toast('Still preparing, try again'); const a = document.createElement('a'); a.href = URL.createObjectURL(LC.blob); a.download = 'sonivo-lyric-card.png'; a.click(); }
async function lcShare(kind) { const t = queue[idx]; if (!LC.blob) return toast('Still preparing, try again'); const f = new File([LC.blob], 'sonivo-lyric-card.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: lcCap(t) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  lcSave(); try { await navigator.clipboard.writeText(lcCap(t)); } catch {}
  if (kind === 'ig') { window.open('https://www.instagram.com/', '_blank', 'noopener'); toast('Saved. Post it as a Story in Instagram. Caption copied'); }
  else if (kind === 'tt') { window.open('https://www.tiktok.com/upload', '_blank', 'noopener'); toast('Saved. Upload it on TikTok. Caption copied'); } else toast('Saved. Caption copied'); }
$('#lcsh').onclick = () => lcShare(); $('#lcig').onclick = () => lcShare('ig'); $('#lctt').onclick = () => lcShare('tt'); $('#lcsv').onclick = lcSave;
$('#lccp').onclick = async () => { try { await navigator.clipboard.writeText(lcCap(queue[idx])); toast('Caption copied'); } catch { toast('Could not copy'); } };


/* ===== v3 (extension): background playback, restore on open, settings, about ===== */
let bgRestored = false;
BG.on('snap', m => { // the popup opened while something was already playing (or paused) in the background
  if (bgRestored) return; bgRestored = true;
  const t = m.track; if (!t || !user || idx >= 0) return;
  let i = queue.findIndex(x => tkey(x) === tkey(t));
  if (i < 0) { queue.push(t); i = queue.length - 1; localStorage.setItem('wl_q_' + user.sub, JSON.stringify(queue)); }
  idx = i; ui(t); renderQ(); ctl = bgCtl();
  if (m.rate) { rate = m.rate; $('#spd').hidden = t.provider !== 'youtube'; $('#spd').textContent = rate + '×'; }
  lastT = (m.s && m.s.t) || 0; dur = (m.s && m.s.dur) || 0; want = !!(m.s && m.s.playing); setPlaying(want);
  if (m.sleep && (m.sleep.at || m.sleep.song)) { sl = { ...m.sleep }; sleepOn = true; slPaint(); }
  loadLyrics(t);
});
BG.on('state', m => {
  if (queue[idx]?.provider === 'spotify') return;
  document.body.classList.toggle('buf', m.st === 3);
  if (m.st === 1) setPlaying(true); else if (m.st === 2 || m.st === 0 || m.st === -1) setPlaying(false);
});
BG.on('ended', () => ended());
BG.on('error', () => { toast("This video can't play outside YouTube. Skipping"); setTimeout(next, 900); });
BG.on('remote', m => m.a === 'next' ? next() : prev());
BG.on('add', m => { if (m.now && m.t.provider !== 'spotify') { playNow(m.t); return; } queue.push(m.t); save(); renderQ(); if (idx < 0) play(queue.length - 1); else toast('Added ' + m.t.title); });
BG.on('sleep', () => { if (!sleepOn) return; sl = { at: 0, song: false }; sleepOn = false; fade = 1; slPaint(); $('#tlb').textContent = '🎚 Tools'; toast('Sleep timer: goodnight 😴'); });

const bgpPaint = () => { $('#bgp').textContent = 'Keep playing when closed: ' + (localStorage.wl_bgplay === '0' ? 'off' : 'on'); };
$('#bgp').onclick = () => { const off = localStorage.wl_bgplay !== '0'; localStorage.wl_bgplay = off ? '0' : '1'; bgpPaint(); toast(off ? 'Music will pause when you close the popup' : 'Music keeps playing when you close the popup'); };
let ntfOn = false; const ntfPaint = () => { $('#ntf').textContent = 'Song alerts: ' + (ntfOn ? 'on' : 'off'); };
chrome.storage.local.get('notify').then(r => { ntfOn = !!r.notify; ntfPaint(); });
$('#ntf').onclick = () => { ntfOn = !ntfOn; chrome.storage.local.set({ notify: ntfOn }); ntfPaint(); toast(ntfOn ? 'You’ll get a small alert when the song changes' : 'Song alerts off'); };
$('#kbs').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
bgpPaint(); ntfPaint();
$('#abtb').onclick = () => { $('#abt-v').textContent = 'Version ' + chrome.runtime.getManifest().version; $('#abt').showModal(); };
$('#abx').onclick = () => $('#abt').close();
$('#abt').onclick = e => e.target.id === 'abt' && $('#abt').close();
