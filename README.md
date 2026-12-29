# Jana's Christmas Experience

A personalized, responsive romantic Christmas and New Year website for Jana.

## Run locally

Open `index.html` directly in a modern browser, or serve the folder:

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.

## Personalize

Edit `config.js`:

- `countdownTimezone`: use `"auto"` or an IANA timezone such as `"Africa/Cairo"`.
- `customCelebrationDate`: set `null` or an ISO date such as `"2027-01-01T00:00:00+02:00"` when you need a preview or custom target.
- `firstMeetingDate`: set an ISO date to enable the optional time counter, or leave `null` to omit it.
- `music.title`, `music.embedUrl`, and `music.sourcePage`: configure the music player and Audio.com source link. The site requests autoplay when the visitor opens or skips the intro. Interacting with the embedded player minimizes its panel without unloading it; use the music-note button to reopen the controls.
- `gallery`: replace each `src` with a local image path or URL. Captions and dates are editable.
- `heartGame.targetScore` and `heartGame.secretMessage`: set the score needed to win and the message revealed in the Heart Collector game.
- `visual`: adjust particle intensities and motion preferences.

Most messages are embedded in `index.html` and can be replaced directly. The wishes, gallery, and random love notes are centralized in `config.js`.

## Dream city builder

The interactive city section is added before the footer. Its rendering and responsive styles live in `city-builder.js` and `city-builder.css`. Place pieces from the toolbar, use the arrow keys and Enter to build from the keyboard, and press R to rotate. Drag the canvas to pan, use the zoom controls or wheel to zoom, and use the move/remove tools to edit pieces. City layouts are saved locally in the browser; use the JSON import/export controls to transfer a layout to another device.

## Publish

Upload the entire folder to GitHub Pages, Netlify, Vercel, or any static host. The website has no build step and no required npm dependencies.

## Optional additions

- Additional personal photos in `assets/photos/`; update `gallery` in `config.js` to use them.
- A custom social sharing image

The certificate is explicitly designed as a symbolic future achievement card, not an academic qualification.
