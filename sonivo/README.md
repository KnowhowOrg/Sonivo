# 🎵 sonivo

Music should be free. A Chrome extension that plays YouTube, SoundCloud and Spotify in one player, with synced lyrics, playlists, endless radio and 10 visual styles. **Close the popup and the music keeps playing.**

Made by **Sandesh Upreti (Knowhow)** in Nepal
- 🌐 Web app: [sonivos.netlify.app](https://sonivos.netlify.app/)
- 💻 GitHub: [github.com/KnowhowOrg](https://github.com/KnowhowOrg)
- 🪪 Google Developer: [g.dev/knowhow](https://g.dev/knowhow)
- 🎨 Portfolio: [kn0whow.netlify.app](https://kn0whow.netlify.app/)

## ✨ What's new in 1.1

- **Plays with the popup closed.** The YouTube and SoundCloud players now live in an offscreen document, so closing the popup no longer stops the song.
- **The queue keeps going in the background.** Next song, shuffle, repeat, endless radio and the sleep timer all work with the popup closed.
- **Picks up where you left off.** Reopen the popup and it shows the song, position and lyrics that are playing. After a browser restart, the last song is ready at the same spot.
- **Shortcuts from any tab:** `Alt+Shift+P` play or pause, `Alt+Shift+N` next, `Alt+Shift+B` previous. Change them at `chrome://extensions/shortcuts`.
- **Right-click to play:** on any YouTube, SoundCloud or Spotify link (or a YouTube or SoundCloud page), choose “Play with sonivo” or “Add to sonivo queue”.
- **Toolbar badge and tooltip** show what's playing.
- **Song alerts** (optional): a small notification with a “Next song” button when the track changes.
- **SoundCloud progress bar and seeking** now work.
- **Muted video view** stays in sync with the background audio.
- **About & links** in the account menu, plus links in the queue panel.
- Settings in Tools: turn background playback off if you want music to stop when the popup closes.

## 🧩 How it works

| Part | File | What it does |
| --- | --- | --- |
| Popup UI | `music.html`, `music.js` | Player, lyrics, search, queue, playlists, visuals |
| Bridge | `bridge.js` | Lets the popup control the background player |
| Offscreen player | `offscreen.html`, `offscreen.js` | Runs the YouTube and SoundCloud players and decides what plays next when the popup is closed |
| Service worker | `background.js` | Creates the offscreen player, shortcuts, right-click menu, badge and alerts |
| Referer rule | `rules.json` | Sets the Referer header that YouTube's embed player needs |
| Manifest | `manifest.json` | Extension settings and permissions |

Spotify's embed only plays after a click inside it, so Spotify songs still play only while the popup is open. YouTube and SoundCloud play in the background.

## 🚀 Install locally (developer mode)

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome (version 116 or newer).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Pin **sonivo** to your toolbar and start listening.

Search, radio and playlists use the sonivo backend at `sonivos.netlify.app`, so the extension never ships with an API key.

## ⚠️ Disclaimer

sonivo is an independent player that uses the public YouTube, SoundCloud and Spotify embed players. Respect their Terms of Service and the rights of artists. Not affiliated with or endorsed by YouTube, Google, SoundCloud or Spotify.

## 📄 License

MIT. See [LICENSE](LICENSE).
