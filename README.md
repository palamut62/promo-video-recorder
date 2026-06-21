# Promo Video Recorder

A Claude Code skill that records polished, Screen-Studio-style demo videos of a
**locally running web app** — fully automated. It drives your app with Playwright,
overlays an animated cursor with click ripples, applies smooth click-focused zoom,
and exports an X/social-ready MP4 with ffmpeg. It can optionally post to X (Twitter).

## What's inside
- `SKILL.md` — the full workflow Claude Code follows automatically
- `scripts/recorder-lib.mjs` — reusable recording engine (cursor, zoom, ffmpeg export, speed-ramp)
- `scripts/example-choreography.mjs` — a worked example to adapt to your app
- `scripts/post-x.mjs` — optional one-command X video poster (tweet + reply)

## Requirements
- [Claude Code](https://claude.com/claude-code)
- Node.js
- Playwright with Chromium installed:
  ```bash
  npm i playwright && npx playwright install chromium
  ```
- `ffmpeg` available on your PATH
- (Optional, for posting to X) `twitter-api-v2` and OAuth 1.0a keys

## Installation
Unzip this folder into your Claude Code skills directory:

```
~/.claude/skills/promo-video-recorder/      (macOS / Linux)
C:\Users\<you>\.claude\skills\promo-video-recorder\   (Windows)
```

Claude will use the skill automatically whenever you ask it to
"record a demo video" or "make a promo video" of your local app.

## Quick start
1. Start your web app locally (note the URL, e.g. `http://localhost:5179`).
2. Ask Claude Code: *"Record a 40s promo video of my app at localhost:5179."*
3. Claude plans the choreography, records, exports the MP4, and shows you the result.
4. (Optional) Ask it to post the approved video to X.

## Notes
- This product does **not** include any API keys. You supply your own X
  credentials if you choose to use the posting feature.
- Output presets: landscape (1920×1080), vertical (1080×1920), square (1080×1080).

## License
Single-user license. You may use this skill on your own projects, including
commercial ones. Redistribution or resale of the skill files is not permitted.
