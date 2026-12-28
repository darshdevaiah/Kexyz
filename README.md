# Kexyz

**Your keyboard. Your sound.**

No mechanical keyboard? No problem. Kexyz turns every keystroke into the sound you want, right in the browser. Free, and no account needed.

**Live:** [kexyz.vercel.app](https://kexyz.vercel.app)

![Kexyz home](screenshots/home.png)

## What it does

- **20 sound packs.** Mechanical, Typewriter, Retro Computer, Laser Mode, Cartoon, Thunder, Glass Break, Water Drop and more. Preview any pack before picking it.
- **Playground.** Pick a pack, start typing, and hear it straight away. There's a volume control and an on-screen keyboard that lights up as you type.
- **Custom sounds.** Upload your own WAV, MP3 or OGG file and use it as your keyboard sound. It stays in your browser; nothing gets uploaded to a server.
- **Fast playback.** Sounds play through the Web Audio API so they keep up with fast typing instead of lagging behind.
- **Works on desktop and mobile.**

## Screenshots

![Sound packs](screenshots/sound-packs.png)

| Playground | Custom sounds | Mobile |
| --- | --- | --- |
| ![Playground](screenshots/playground.png) | ![Custom sounds](screenshots/custom-sounds.png) | ![Mobile](screenshots/home-mobile.png) |

## Tech stack

- **Next.js** + **React** + **TypeScript**
- **Web Audio API** for keystroke playback
- **Tailwind CSS** for styling
- Deployed on **Vercel**

## Run it locally

```bash
git clone https://github.com/darshdevaiah/Kexyz.git
cd Kexyz
npm install
npm run dev
```

Then open http://localhost:3000.

---

Built by [Darsh Devaiah](https://www.linkedin.com/in/darsh-devaiah-a622b22a5/)
