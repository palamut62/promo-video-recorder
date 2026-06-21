// recorder-lib.mjs — Yeniden kullanilabilir tanitim/kullanim videosu kaydetme kutuphanesi.
// Bir lokal web uygulamasini Playwright ile gezer; sahte animasyonlu imlec ve
// tiklama-odakli yumusak CSS zoom (Recordly/Screen Studio tarzi) uygular, ekrana
// Turkce/promo altyazi (caption) basabilir, istege bagli sakin bir muzik mix'ler,
// sonra ffmpeg ile X/sosyal-medya uyumlu mp4 cikartir.
//
// Tum video kategorileri icin geneldir (urun demo, kullanim kilavuzu, ozellik tanitimi).
//
// Kullanim: bir koreografi dosyasi yaz (ornek: example-choreography.mjs),
//   import { record } from "./recorder-lib.mjs";
//   await record({ url, out, width, height,
//     brand: "🌿 Uygulamam",            // sol-ust kalici filigran (opsiyonel)
//     captions: true,                    // ekran altyazi sistemi (h.caption ile)
//     music: "generate" | "/yol/ses.m4a",// sakin pad uret ya da hazir parca mix'le
//     headless: false,                   // PDF/yerel dosya gostermek gerekiyorsa false
//     choreograph: async (h) => { ... }
//   });
// "h" yardimcilari: h.zoomSel, h.zoomAt, h.unzoom, h.tap, h.typeIn, h.moveSel,
//   h.moveTo, h.clickFx, h.waitForSelector, h.caption(text, alt), h.captionHide(),
//   h.download(triggerSelector) -> indirilen dosyanin yolu, h.showFile(path) (headed),
//   h.page, h.sleep, h.center.

import { chromium } from "playwright";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import { resolve, dirname } from "path";
import { pathToFileURL } from "url";

const execFileP = promisify(execFile);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Sayfaya enjekte edilen imlec + zoom + altyazi altyapisi. Idempotent (bir kez kurar),
// boylece SPA gecisleri VE tam sayfa yenilemelerinde (addInitScript ile) hayatta kalir.
function INIT(opts) {
  if (window.__recReady) return;
  const W_ = opts.W, H_ = opts.H, CURPX = opts.cur, BRAND = opts.brand, CAP = opts.captions;
  const boot = () => {
    if (window.__recReady) return;
    const style = document.createElement("style");
    style.textContent = `
      body { transition: transform .8s cubic-bezier(.33,0,.2,1) !important; }
      #__cur { position:fixed; z-index:2147483647; left:0; top:0; width:${CURPX}px; height:${CURPX}px;
        pointer-events:none; transition: transform .55s cubic-bezier(.33,0,.2,1);
        filter: drop-shadow(0 4px 8px rgba(0,0,0,.35)); }
      #__cur.click { animation: __cb .4s ease; }
      @keyframes __cb { 0%{transform:scale(1)} 40%{transform:scale(.72)} 100%{transform:scale(1)} }
      #__ring { position:fixed; z-index:2147483646; width:${CURPX}px;height:${CURPX}px;border-radius:50%;
        border:3px solid rgba(193,90,40,.9); pointer-events:none; opacity:0; left:0;top:0; }
      #__ring.go { animation: __rg .6s ease-out; }
      @keyframes __rg { 0%{opacity:.9;transform:translate(-50%,-50%) scale(.3)} 100%{opacity:0;transform:translate(-50%,-50%) scale(3)} }
      #__brand{position:fixed;top:22px;left:26px;z-index:2147483600;font:600 22px system-ui,Segoe UI,sans-serif;
        color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.55);letter-spacing:.3px}
      #__cap{position:fixed;left:50%;bottom:54px;transform:translateX(-50%) translateY(16px);z-index:2147483601;
        max-width:80%;padding:16px 30px;border-radius:16px;background:rgba(17,24,20,.82);backdrop-filter:blur(6px);
        color:#fff;font:600 30px system-ui,Segoe UI,sans-serif;text-align:center;letter-spacing:.2px;opacity:0;
        transition:opacity .5s ease, transform .5s ease;box-shadow:0 10px 30px rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08)}
      #__cap.show{opacity:1;transform:translateX(-50%) translateY(0)}
      #__cap .sub{display:block;margin-top:6px;font:500 18px system-ui;color:#a7e3b0}
    `;
    document.head.appendChild(style);
    const cur = document.createElement("div");
    cur.id = "__cur";
    cur.innerHTML = `<svg viewBox="0 0 24 24" width="${CURPX}" height="${CURPX}"><path d="M3 2 L3 20 L8 15 L11.5 22 L14 21 L10.5 14 L17 14 Z" fill="#fff" stroke="#1d1d1f" stroke-width="1.2"/></svg>`;
    const ring = document.createElement("div");
    ring.id = "__ring";
    document.body.appendChild(cur);
    document.body.appendChild(ring);
    // marka + altyazi <html>'e eklenir ki body'ye uygulanan zoom (scale) onlari olceklemesin
    const root = document.documentElement;
    if (BRAND) {
      const b = document.createElement("div"); b.id = "__brand"; b.textContent = BRAND; root.appendChild(b);
    }
    if (CAP) {
      const cap = document.createElement("div"); cap.id = "__cap"; root.appendChild(cap);
      window.__cap = (text, sub) => { cap.innerHTML = text + (sub ? '<span class="sub">' + sub + "</span>" : ""); cap.classList.add("show"); };
      window.__capHide = () => cap.classList.remove("show");
    }
    window.__moveTo = (x, y) => { cur.style.transform = `translate(${x - 4}px, ${y - 2}px)`; };
    window.__moveTo(W_ / 2, H_ / 2);
    window.__clickFx = (x, y) => {
      cur.classList.remove("click"); void cur.offsetWidth; cur.classList.add("click");
      ring.style.left = x + "px"; ring.style.top = y + "px";
      ring.classList.remove("go"); void ring.offsetWidth; ring.classList.add("go");
    };
    window.__zoom = (cx, cy, s) => {
      document.body.style.transformOrigin = `${cx + window.scrollX}px ${cy + window.scrollY}px`;
      document.body.style.transform = `scale(${s})`;
    };
    window.__unzoom = () => { document.body.style.transform = "scale(1)"; };
    window.__recReady = true;
  };
  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot);
}

// Sakin (ambient) pad uretir: A-major akoru + yavas tremolo + reverb + fade.
async function generateCalmMusic(path, durationSec, ffmpegPath) {
  const d = Math.ceil(durationSec + 2);
  await execFileP(ffmpegPath, [
    "-y",
    "-f", "lavfi", "-i", `sine=frequency=110:duration=${d}`,
    "-f", "lavfi", "-i", `sine=frequency=164.81:duration=${d}`,
    "-f", "lavfi", "-i", `sine=frequency=220:duration=${d}`,
    "-f", "lavfi", "-i", `sine=frequency=277.18:duration=${d}`,
    "-filter_complex",
    "[0][1][2][3]amix=inputs=4:duration=longest:normalize=0,tremolo=f=0.1:d=0.5," +
    "lowpass=f=1100,aecho=0.8:0.88:900:0.35,volume=0.34,aformat=channel_layouts=stereo",
    "-c:a", "aac", "-b:a", "160k", path,
  ]);
  return path;
}

export async function record({
  url,
  out,                       // cikti mp4 yolu
  width = 1920, height = 1080,
  deviceScaleFactor = 1,
  fps = 30, crf = 18,
  brand = null,              // sol-ust kalici filigran metni (opsiyonel)
  captions = false,          // true ise h.caption/h.captionHide kullanilabilir
  music = null,              // "generate" | dosya yolu | null
  musicVolume = 1.0,         // hazir muzik ses carpani
  headless = true,           // PDF/yerel dosya goruntulemek gerekirse false
  launchOptions = {},
  beforeChoreograph = null,  // async (page) => {} : ilk enjeksiyondan ONCE (or. dil sec)
  choreograph,               // async (helpers) => {} : sahneleri kur
  ffmpegPath = "ffmpeg",
}) {
  const vdir = resolve(dirname(out), ".rec-raw");
  fs.mkdirSync(vdir, { recursive: true });
  const dldir = resolve(dirname(out), ".rec-dl");
  fs.mkdirSync(dldir, { recursive: true });
  const browser = await chromium.launch({ headless, ...launchOptions });
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor, acceptDownloads: true,
    recordVideo: { dir: vdir, size: { width, height } },
  });
  const page = await ctx.newPage();

  const curpx = Math.round(width / 56);
  const initOpts = { W: width, H: height, cur: curpx, brand, captions };
  const initSrc = `(${INIT.toString()})(${JSON.stringify(initOpts)})`;
  // Tam sayfa yenilemelerinde de yeniden enjekte olsun:
  await page.addInitScript({ content: initSrc });

  await page.goto(url, { waitUntil: "networkidle" });
  if (beforeChoreograph) await beforeChoreograph(page);
  await page.waitForTimeout(300);
  await page.evaluate(initSrc); // mevcut dokuman icin
  await page.waitForTimeout(400);

  // --- Koreografi yardimcilari ---
  // center: once elemani gorunur alana kaydirir (alt/ust kesilmesini onler), sonra merkezini doner.
  const center = async (sel) => {
    try { await page.locator(sel).first().scrollIntoViewIfNeeded({ timeout: 3000 }); } catch {}
    await sleep(120);
    return page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  };
  const h = {
    page, sleep, center,
    moveTo: async (x, y, w = 650) => { await page.evaluate(([x, y]) => window.__moveTo(x, y), [x, y]); await sleep(w); },
    moveSel: async (sel, w) => { const c = await center(sel); await h.moveTo(c.x, c.y, w); return c; },
    clickFx: (x, y) => page.evaluate(([x, y]) => window.__clickFx(x, y), [x, y]),
    zoomSel: async (sel, s = 1.45, w = 900) => { const c = await center(sel); await page.evaluate(([x, y, s]) => window.__zoom(x, y, s), [c.x, c.y, s]); await sleep(w); return c; },
    zoomAt: async (x, y, s = 1.45, w = 900) => { await page.evaluate(([x, y, s]) => window.__zoom(x, y, s), [x, y, s]); await sleep(w); },
    unzoom: async (w = 850) => { await page.evaluate(() => window.__unzoom()); await sleep(w); },
    tap: async (sel, w) => { const c = await h.moveSel(sel, 550); await h.clickFx(c.x, c.y); await sleep(150); await page.click(sel, { force: true }); await sleep(w ?? 300); return c; },
    typeIn: async (sel, text, perChar = 50) => { const c = await h.moveSel(sel, 500); await h.clickFx(c.x, c.y); await page.click(sel, { force: true }); await page.fill(sel, ""); for (const ch of text) { await page.type(sel, ch, { delay: 0 }); await sleep(perChar); } await sleep(300); },
    waitForSelector: async (sel, timeoutMs = 220000, pollMs = 1500) => { const t0 = Date.now(); while (Date.now() - t0 < timeoutMs) { if (await page.$(sel)) return true; await sleep(pollMs); } return false; },
    // Ekran altyazisi (captions:true olmali)
    caption: async (text, sub = "") => { await page.evaluate(([t, s]) => window.__cap && window.__cap(t, s), [text, sub]); },
    captionHide: async () => { await page.evaluate(() => window.__capHide && window.__capHide()); },
    // Bir indirme tetikleyip dosyayi kaydeder, yolu doner
    download: async (triggerSel) => {
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click(triggerSel, { force: true })]);
      const dest = resolve(dldir, dl.suggestedFilename() || "indirilen");
      await dl.saveAs(dest);
      return dest;
    },
    // Yerel bir dosyayi (PDF vb.) tarayicida acar — PDF icin headless:false gerekir
    showFile: async (filePath, waitMs = 4000) => { await page.goto(pathToFileURL(filePath).href).catch(() => {}); await sleep(waitMs); },
  };

  await choreograph(h);

  await ctx.close();
  const raw = await page.video().path();
  await browser.close();

  // ffmpeg -> once video-only (X uyumlu h264/yuv420p/faststart)
  fs.mkdirSync(dirname(out), { recursive: true });
  const needsMux = !!music;
  const videoOnly = needsMux ? resolve(dirname(out), ".rec-video.mp4") : out;
  await execFileP(ffmpegPath, [
    "-y", "-i", raw,
    "-vf", `scale=${width}:${height}:flags=lanczos,format=yuv420p,fps=${fps}`,
    "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-profile:v", "high",
    "-movflags", "+faststart", videoOnly,
  ]);

  if (needsMux) {
    // sure
    const { stdout } = await execFileP(ffmpegPath.replace(/ffmpeg(\.exe)?$/i, "ffprobe$1"),
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", videoOnly]).catch(() => ({ stdout: "0" }));
    const dur = parseFloat(stdout) || 60;
    let musicPath = music;
    if (music === "generate" || (music && music.generate)) {
      musicPath = resolve(dirname(out), ".rec-music.m4a");
      await generateCalmMusic(musicPath, dur, ffmpegPath);
    }
    const fadeSt = Math.max(0, dur - 5);
    await execFileP(ffmpegPath, [
      "-y", "-i", videoOnly, "-i", musicPath,
      "-filter_complex", `[1:a]volume=${musicVolume},afade=t=out:st=${fadeSt.toFixed(2)}:d=4.5[a]`,
      "-map", "0:v:0", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k",
      "-movflags", "+faststart", "-shortest", out,
    ]);
    try { fs.rmSync(videoOnly, { force: true }); } catch {}
    if (musicPath !== music) { try { fs.rmSync(musicPath, { force: true }); } catch {} }
  }

  try { fs.rmSync(vdir, { recursive: true, force: true }); } catch {}
  return out;
}

// Opsiyonel: bekleme/duragan bir bolumu hizlandirip toplam videoyu kisalt.
export async function speedRampSection(inMp4, outMp4, startSec, endSec, speed = 5, ffmpegPath = "ffmpeg") {
  const filter =
    `[0:v]trim=0:${startSec},setpts=PTS-STARTPTS[a];` +
    `[0:v]trim=${startSec}:${endSec},setpts=(PTS-STARTPTS)/${speed}[b];` +
    `[0:v]trim=${endSec},setpts=PTS-STARTPTS[c];` +
    `[a][b][c]concat=n=3:v=1:a=0[v]`;
  await execFileP(ffmpegPath, [
    "-y", "-i", inMp4, "-filter_complex", filter, "-map", "[v]",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", outMp4,
  ]);
  return outMp4;
}

export { generateCalmMusic };
