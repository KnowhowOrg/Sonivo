# 🎵 sonivo Player

A free YouTube music player for Chrome. Search songs, build a queue, turn on endless radio, and keep the music playing when the popup is closed.

Made by **Knowhow (kn)**
- 🌐 [g.dev/knowhow](https://g.dev/knowhow)
- 🌐 [kn0whow.netlify.app](https://kn0whow.netlify.app/)
- 💻 [github.com/SoundDrout12](https://github.com/SoundDrout12)

---

## ✨ Features

- **Search YouTube music** right from the toolbar popup
- **Queue** songs and play them in order, with previous and next controls
- **Endless radio** keeps the music going with similar songs when your queue runs out
- **Keeps playing in the background**, even when the popup is closed (audio runs in an offscreen document)
- **Clean, free, and lightweight**, with no ads and no account required

## 🧩 How it works

| Part | File | What it does |
| --- | --- | --- |
| Popup UI | `popup.html`, `popup.js`, `popup.css` | Search box, now-playing card, progress bar, controls, queue |
| Background worker | `background.js` | Holds the queue and decides what plays next |
| Offscreen player | `offscreen.html`, `offscreen.js` | Runs the YouTube embed so audio keeps playing |
| Referer rule | `rules.json` | Sets the Referer header that YouTube's embed player needs |
| Manifest | `manifest.json` | Extension settings and permissions |

Search requests go through a small server-side function, so the extension never ships with an API key.

## 🚀 Install locally (developer mode)

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome (or any Chromium browser, version 116 or newer).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the project folder.
5. Pin **sonivo** to your toolbar and start listening.

> **Note:** Search needs the sonivo backend at `sonivos.netlify.app`. If you run your own backend, change the `API` constant in `background.js` and the matching host in `manifest.json`.

## 🛠️ Development

- No build step. Edit the files and click the reload button on the extension card in `chrome://extensions`.
- Keep secrets such as API keys on the server (for example, Netlify environment variables), never in these files.

## ⚠️ Disclaimer

This project is an independent player that uses YouTube's public embed player. Respect YouTube's Terms of Service and the rights of artists. This project is not affiliated with or endorsed by YouTube or Google.

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

---

Built with ❤️ by **Knowhow (kn)**. Got an idea or found a bug? Open an issue or send a pull request!
