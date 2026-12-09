/* sonivo service worker: keeps the offscreen player alive and handles shortcuts, right-click menus, the badge and alerts */
const OFF = 'offscreen.html';
let creating = null, lastKey = '';

async function ensureOffscreen() {
  const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL(OFF)] });
  if (ctx.length) return;
  if (!creating) creating = chrome.offscreen.createDocument({ url: OFF, reasons: ['AUDIO_PLAYBACK'], justification: 'Keep music playing after the popup is closed' }).finally(() => { creating = null; });
  await creating;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function toOff(msg) {
  await ensureOffscreen();
  for (let i = 0; i < 12; i++) { try { return await chrome.runtime.sendMessage({ to: 'off', ...msg }); } catch { await wait(150); } }
}
function tell(text) {
  chrome.notifications.create('sonivo-info', { type: 'basic', iconUrl: 'icons/icon-128.png', title: 'sonivo', message: text, silent: true });
}

/* badge, toolbar tooltip and optional "now playing" alert */
async function nowPlaying(m) {
  const t = m.track;
  chrome.action.setBadgeText({ text: t && m.playing ? '♪' : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#8b5cf6' });
  chrome.action.setTitle({ title: t ? `${m.playing ? 'Playing' : 'Paused'}: ${t.title}${t.artist ? ' – ' + t.artist : ''}` : 'Open sonivo' });
  if (!t || !m.playing) return;
  const k = t.provider + ':' + t.id;
  if (k === lastKey) return;
  lastKey = k;
  const { notify } = await chrome.storage.local.get('notify');
  if (notify) chrome.notifications.create('sonivo-np', { type: 'basic', iconUrl: 'icons/icon-128.png', title: t.title, message: t.artist || 'Now playing on sonivo', buttons: [{ title: '⏭ Next song' }], silent: true });
}

chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (!m || m.to !== 'sw') return;
  if (m.cmd === 'ensure') { ensureOffscreen().then(() => reply(true), () => reply(false)); return true; }
  if (m.ev === 'np') nowPlaying(m);
  if (m.ev === 'tell') tell(m.text);
});

/* keyboard shortcuts (change them at chrome://extensions/shortcuts) */
chrome.commands.onCommand.addListener(c => toOff({ cmd: c === 'play-pause' ? 'toggle' : c }));
chrome.notifications.onButtonClicked.addListener(id => { if (id === 'sonivo-np') toOff({ cmd: 'next' }); });

/* right-click menus on YouTube, SoundCloud and Spotify links and pages */
const LINKS = ['*://*.youtube.com/*', '*://youtu.be/*', '*://soundcloud.com/*', '*://*.soundcloud.com/*', '*://open.spotify.com/*'];
const PAGES = ['*://*.youtube.com/watch*', '*://*.youtube.com/shorts/*', '*://soundcloud.com/*/*', '*://open.spotify.com/track/*'];
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'play-link', title: '▶ Play with sonivo', contexts: ['link'], targetUrlPatterns: LINKS });
    chrome.contextMenus.create({ id: 'queue-link', title: '＋ Add to sonivo queue', contexts: ['link'], targetUrlPatterns: LINKS });
    chrome.contextMenus.create({ id: 'play-page', title: '▶ Play this in sonivo', contexts: ['page'], documentUrlPatterns: PAGES });
    chrome.contextMenus.create({ id: 'queue-page', title: '＋ Add this to sonivo queue', contexts: ['page'], documentUrlPatterns: PAGES });
  });
});
chrome.contextMenus.onClicked.addListener(info => {
  const url = info.linkUrl || info.pageUrl;
  if (url) toOff({ cmd: 'addUrl', url, now: String(info.menuItemId).startsWith('play') });
});
chrome.runtime.onStartup.addListener(() => chrome.action.setBadgeText({ text: '' }));
