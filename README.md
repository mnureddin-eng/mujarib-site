# mujarib.net

Static site for Mujarib: one short fix video per screen, with the full written fix beside it.

- Content: `content/fixes/<slug>/` holds `fix.md` (front matter + sections), `video.json` (question, steps, chapters), `video.mp4` and `poster.jpg`.
- Build: `npm ci && node build.mjs` writes `dist/`.
- Deploy: every push to `main` builds and publishes to GitHub Pages (`.github/workflows/pages.yml`).
- Styling: `assets/site.css`; behaviour: `assets/site.js`.
