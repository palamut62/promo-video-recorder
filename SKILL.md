---
name: promo-video-recorder
description: >-
  Record a polished video of ANY LOCAL running web app by driving it with
  Playwright — fake animated cursor, smooth click-focused zoom (Recordly /
  Screen Studio style), optional on-screen Turkish/English CAPTIONS, a brand
  watermark, and calm background MUSIC — then export an X/social-ready mp4 with
  ffmpeg, and optionally post it to X (Twitter). General-purpose for every video
  category: product demo, usage/how-to walkthrough, feature highlight, onboarding,
  release teaser. Use this WHENEVER the user wants to "record a demo video", "make
  a promo / tanıtım / kullanım videosu", "ekran kaydı / demo çek", add captions or
  music to a screen recording, capture an app walkthrough with zoom, or share an
  app demo on X/Twitter — even if they don't name this skill. Especially relevant
  when a native screen recorder (Recordly etc.) is unavailable or conflicts with the app.
---

# Promo Video Recorder

Produces shareable product-demo videos of a **locally running web app** without
needing a native screen recorder. It opens the app in Playwright's Chromium,
overlays a fake animated cursor, applies smooth zoom that focuses on whatever is
being clicked (the thing that makes app-store / X promo videos feel premium),
then encodes an X-compatible mp4. It can also upload the result to X.

## Why this approach
Native recorders (Recordly, Screen Studio) give auto-zoom + cursor effects but
can't be driven programmatically and may even conflict with the app under test.
Here the "zoom" is a real CSS `transform: scale()` on the page focused at the
clicked element, so it's crisp at any resolution and perfectly synced to the
action — no post-hoc guessing. The tradeoff: it's not pixel-identical to a
native cursor-follow auto-zoom, but it reads as a clean, professional promo.

## Prerequisites
- The target app is **running locally** (note its URL, e.g. `http://localhost:5179`).
- `playwright` available (with Chromium installed) and `ffmpeg` on PATH.
- For posting to X: `twitter-api-v2` and 4 OAuth 1.0a keys
  (`appKey, appSecret, accessToken, accessSecret`).

## Workflow

### 1. Understand the app and plan a choreography
Open the app (or read its HTML) to find the **selectors** for the features to
showcase and the natural click order. A good promo is ~30–60s and tells a story:
hero → key inputs → the core action → the payoff (result) → a nice closing beat.
If a step runs a real backend job (generation, build), decide whether to show the
real process live (`waitForSelector` on the result) or skip the wait.

Confirm the rough storyline, resolution, and aspect ratio with the user before recording.

### 2. Write a choreography file
Copy `scripts/example-choreography.mjs` next to the app (or into a temp dir) and
adapt it. It imports the reusable engine from `scripts/recorder-lib.mjs` and
calls `record({ url, out, width, height, brand, captions, music, headless,
beforeChoreograph, choreograph })`.

`record()` options (beyond url/out/width/height/fps/crf):
- `brand: "🌿 My App"` — persistent top-left watermark (optional).
- `captions: true` — enable the on-screen caption system (then use `h.caption`).
- `music: "generate"` — auto-mix a calm ambient pad (A-major, slow tremolo + reverb,
  auto fade-out). Or pass a file path (`music: "/path/song.m4a"`, `musicVolume: 0.5`).
- `headless: false` — needed ONLY when you must render a local file (e.g. open a
  downloaded PDF in-browser). DEFAULT `true` = exact full HD viewport with no
  window clamping. On a 1080p screen, headed mode CANNOT reach a 1080-tall viewport
  (the app looks cut off) — so keep headless:true for clean full-page capture and
  open PDFs for the user out-of-band instead.

Inside `choreograph(h)` you script the scenes with these helpers:
- `h.zoomSel(selector, scale=1.45, waitMs)` / `h.zoomAt(x,y,scale,waitMs)` / `h.unzoom(waitMs)` — focus zoom, then reset.
- `h.tap(selector, waitMs)` — move the cursor to it, play the click ripple, then click. Auto-scrolls the element into view first (prevents below-the-fold targets going off-screen).
- `h.typeIn(selector, text, perCharMs=50)` — human-like typing.
- `h.moveSel` / `h.moveTo` / `h.clickFx` — lower-level cursor control.
- `h.caption(text, sub="")` / `h.captionHide()` — show/hide a promo caption (needs `captions:true`). Captions live on `<html>` so page zoom never scales them.
- `h.waitForSelector(sel, timeoutMs)` — wait for a real async result (e.g. generation done).
- `h.download(triggerSelector)` → returns the saved file path of whatever the click downloaded.
- `h.showFile(path, waitMs)` — open a local file (e.g. a downloaded PDF) in the browser (needs `headless:false`).
- `h.page` — the raw Playwright page for anything custom; `h.sleep(ms)` for pacing.
- `beforeChoreograph(page)` runs right after load, before the cursor is injected
  (use it for things like switching the UI language: `setUILang('en')`).

The cursor + captions are re-injected on every full navigation (via `addInitScript`),
so they survive `page.goto` between pages. To drive elements inside a **same-origin
iframe** (e.g. a side result panel), use `h.page.frameLocator(sel)` and position the
fake cursor with `locator.boundingBox()` (returns main-frame coords) before
`locator.click()`. Note: an app CSP with `frame-ancestors 'none'` will blank such a
panel — it must be `'self'` for same-origin framing to work.

Keep motion deliberate: zoom in, hold ~0.8–1.1s so the viewer reads it, then unzoom.

### 3. Record
Run the choreography file: `node example-choreography.mjs` (set `DEMO_URL` / `OUT`
env vars to override). It records, then encodes `out` as h264/yuv420p/faststart —
ready for X. Higher res = set `width/height` to `1920x1080` and `crf` ~18.

### 4. Verify before sharing
Always sanity-check the output: read duration with `ffprobe`, and extract a few
frames (`ffmpeg -i out.mp4 -vf fps=1/8 f_%02d.png`) to confirm the cursor, zooms,
language, and content look right. Show the user. Outward-facing — don't post until
they approve the actual caption text.

### 5. (Optional) Shorten a dull wait
If a real backend step left a long static spinner segment, compress just that
slice with `speedRampSection(inMp4, outMp4, startSec, endSec, speed)` from the lib
instead of re-recording.

### 6. (Optional) Post to X
Use `scripts/post-x.mjs`. Draft an English (or requested-language) caption and an
optional reply (e.g. the repo link), **confirm the exact text with the user**,
then run:
```bash
VIDEO=/path/out.mp4 TWEET_TEXT="..." REPLY_TEXT="https://github.com/<repo>" \
CONFIG_JSON=/path/config.json node post-x.mjs
```
Keys come from `CONFIG_JSON` (`{ "x": { appKey, appSecret, accessToken, accessSecret } }`)
or `X_APP_KEY`/`X_APP_SECRET`/`X_ACCESS_TOKEN`/`X_ACCESS_SECRET` env vars. The repo
link goes in the **reply**, keeping the main tweet clean. Report the resulting URL.

## Bundled scripts
- `scripts/recorder-lib.mjs` — the reusable engine (cursor + zoom injection, action
  helpers, ffmpeg export, `speedRampSection`). Don't rewrite this; import it.
- `scripts/example-choreography.mjs` — a worked example (smart_slayt) to adapt.
- `scripts/post-x.mjs` — generic X video poster (tweet + optional reply).

## Tips
- Cursor size auto-scales with resolution; zoom origin tracks the element center.
- X limits: mp4, < 512MB, ≤ 2:20 for standard accounts — a 30–110s promo is fine.
- For vertical (Reels/Shorts) use `width:1080, height:1920`; for square `1080x1080`.
- If the app needs a specific theme/state for a clean shot, set it in
  `beforeChoreograph` or with a `h.page.evaluate(...)` at the start.
