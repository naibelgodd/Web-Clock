# Relax Clock

A local-first clock and relaxation space for desktop and mobile browsers. The project is static and can be hosted directly on **GitHub Pages**; it does not need a server, database account, or paid API key.

## Included features

- Ten clock presentations: digital, analog, LED, flip, minimal, modern, classic, words, immersive and glass.
- 12/24-hour time, seconds, weekday/month/year visibility, locale, timezone, date formats, colors, size, opacity, weight, spacing, shadow, optional uploaded fonts and a personal greeting.
- Eight original SVG landscape scenes plus locally uploaded backgrounds, brightness/contrast/saturation/blur/overlay settings, favorites, random selection, day/night scene switching, parallax and optional weather-style particles.
- Eighteen procedural ambient sound layers created with the Web Audio API. Layers can be mixed and individually controlled; mixes can be saved as presets.
- YouTube video and playlist playback through the official YouTube IFrame Player API. The player supports playlist/video links, playback controls, volume, previous/next where available, and playback error messages.
- Multiple countdown timers, stopwatch with laps, configurable Pomodoro sessions, one-time and weekday alarms, snooze and synthesized chimes.
- Local guest/name profile, automatic settings save, IndexedDB uploads, JSON backup/restore and local-data deletion.
- Responsive desktop, tablet and mobile layouts.

## Run locally

Use a local static server rather than opening `index.html` directly, because JavaScript modules and browser storage work more reliably over HTTP.

```bash
cd relax-clock
python -m http.server 8000
```

Open `http://localhost:8000` in your browser. You can also use the VS Code Live Server extension.

## Deploy to GitHub Pages

1. Create a new GitHub repository, for example `relax-clock`.
2. Upload the contents of this folder to the repository root. Keep the `backgrounds`, `assets`, `css` and `js` folders in their current positions.
3. Open **Settings → Pages** in the repository.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose your publishing branch (normally `main`) and the `/ (root)` folder, then save.
6. Wait for GitHub Pages to publish the site. The address usually follows `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.
7. After future changes, commit and push the updated files. GitHub Pages will publish the new version automatically.

The site uses relative asset and module paths, so it is designed to work from a repository subpath such as `/relax-clock/`, not only from a domain root. Keep `.nojekyll` in the repository root.

### Git command example

```bash
git init
git add .
git commit -m "Add Relax Clock website"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/relax-clock.git
git push -u origin main
```

## Project structure

```text
relax-clock/
├── .nojekyll
├── index.html
├── README.md
├── LICENSE
├── package.json
├── assets/
│   └── favicon.svg
├── backgrounds/
│   ├── forest.svg
│   ├── mountain.svg
│   ├── ocean.svg
│   ├── sunset.svg
│   ├── starry.svg
│   ├── rain.svg
│   ├── field.svg
│   └── mist.svg
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── audio.js
│   ├── backgrounds.js
│   ├── clock.js
│   ├── storage.js
│   ├── timers.js
│   └── youtube.js
└── tests/
    └── core.test.js
```

## Checks

Node.js 18 or newer can run the source checks and unit tests:

```bash
npm run check
npm test
```

The checks cover JavaScript syntax and core timer, clock-formatting and YouTube-link parsing behavior. The site also requires manual browser testing for sound output, IndexedDB uploads and YouTube playback because those depend on browser permissions, device support and network availability.

## Real-world limitations

- **Profiles are local only.** A name/avatar is stored in the current browser. There is no online identity, password, account recovery or cross-device sync.
- **Alarms require the page to remain open.** Browsers throttle background tabs and may suspend a device. Relax Clock cannot reliably sound an alarm after the tab is closed, the browser exits, or the device sleeps. A notification is optional and depends on browser permission.
- **Ambient layers are synthesized.** The rain, water, wind, birds, insects, fire and noise layers are procedural Web Audio textures, not field recordings. Your browser must support Web Audio and receive a user gesture before audio starts.
- **YouTube needs internet access.** Some videos/playlists are private, removed, region-restricted or disallow embedding. Autoplay, advertisements and playback availability are controlled by YouTube and the browser. This project does not extract audio or bypass restrictions.
- **Custom files use browser storage.** Background uploads are limited to 12 MB and font uploads to 8 MB. IndexedDB quotas differ by browser and device. Export a JSON backup before clearing site data or moving to another browser.
- **Weather information is not shown.** The interface includes optional decorative weather particles, not live forecast data. No weather provider or API key is configured.
- **External connections.** Google Fonts may be requested for Manrope/DM Mono, and YouTube's official player API is loaded for music. System-font fallbacks and all local SVG scenes remain available if Google Fonts cannot load; YouTube playback naturally needs the YouTube service.
- **Timezone changes.** The main clock uses the browser's `Intl.DateTimeFormat` implementation and the selected IANA timezone. Alarm scheduling uses the device's local timezone.

## Privacy

No analytics, tracking pixels, login service or remote database are included. Settings and profile data stay in browser storage unless the user exports a backup. YouTube and Google Fonts are third-party services when used.

## License

The project source and original SVG landscape illustrations are provided under the MIT License. Third-party brand names and services remain the property of their respective owners.
