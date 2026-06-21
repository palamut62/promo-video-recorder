// example-choreography.mjs — Bir koreografi ornegi (smart_slayt uygulamasi icin).
// Bunu yeni uygulamalara uyarlamak icin: url, secicileri ve sahne sirasini degistir.
// Calistir:  node example-choreography.mjs
import { record } from "./recorder-lib.mjs";
import { resolve } from "path";

const URL = process.env.DEMO_URL || "http://localhost:5179";
const OUT = process.env.OUT || resolve(process.cwd(), "demo-out", "demo_1080p.mp4");

await record({
  url: URL,
  out: OUT,
  width: 1920, height: 1080,
  // Enjeksiyondan once: arayuzu Ingilizceye al (uygulamaya ozel)
  beforeChoreograph: async (page) => { await page.evaluate(() => { try { setUILang("en"); } catch {} }); },
  choreograph: async (h) => {
    // 1) Acilis: basliga hafif zoom
    await h.sleep(700);
    await h.zoomSel("h1.title", 1.22, 1100);
    await h.unzoom(800);

    // 2) Konu yaz + ayarlar
    await h.zoomSel("#topic", 1.35, 600);
    await h.typeIn("#topic", "React Hooks tips");
    await h.unzoom(500);
    await h.page.evaluate(() => { const d = document.getElementById("deep"); if (d && d.checked) d.click(); });
    await h.tap("#steps", 200); await h.page.fill("#steps", "3"); await h.sleep(300);

    // 3) Sablon + palet sec
    await h.zoomSel("#tpls", 1.45, 600);
    await h.tap("#tpls .pal:nth-child(2)", 400);
    await h.unzoom(450);
    await h.zoomSel("#pals", 1.45, 600);
    await h.tap("#pals .pal:nth-child(3)", 400);
    await h.unzoom(450);

    // 4) GERCEK uretim: butona bas, sonuc gorunene kadar bekle
    await h.zoomSel("#genBtn", 1.5, 700);
    await h.tap("#genBtn", 900);
    await h.unzoom(700);
    await h.zoomSel("#working", 1.25, 800);
    await h.waitForSelector("#genCarousel .slide, #genCarousel img", 220000);
    await h.unzoom(700);

    // 5) Sonuc kartlarini goster + karusel
    await h.page.$eval("#result", (el) => el.scrollIntoView({ block: "center" })).catch(() => {});
    await h.sleep(600);
    if (await h.page.$("#genCarousel img")) { await h.zoomSel("#genCarousel img", 1.18, 1100); await h.unzoom(700); }
    for (let i = 0; i < 3; i++) { if (!(await h.page.$("#czNext"))) break; await h.tap("#czNext", 900); }

    // 6) Kutuphane + tema kapanis
    await h.tap("#nav-library", 800);
    if (await h.page.$("#setlist .setcard")) { await h.zoomSel("#setlist .setcard:first-child", 1.25, 1000); await h.unzoom(600); }
    if (await h.page.$("#themeFab")) { await h.tap("#themeFab", 1500); }
    await h.sleep(700);
  },
});
console.log("HAZIR:", OUT);
