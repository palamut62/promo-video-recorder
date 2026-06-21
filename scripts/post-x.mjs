// post-x.mjs — Bir videoyu X'e yukler, ana tweet + opsiyonel repo-linkli yanit atar.
// OAuth 1.0a User Context (4 anahtar). twitter-api-v2 gerekir.
// Anahtarlari ya CONFIG_JSON (icinde {x:{appKey,appSecret,accessToken,accessSecret}})
// dosyasindan ya da ortam degiskenlerinden (X_APP_KEY...) okur.
//
// Calistir:
//   VIDEO=/yol/video.mp4 TWEET_TEXT="..." REPLY_TEXT="..." CONFIG_JSON=/yol/config.json node post-x.mjs
import { createRequire } from "module";
import fs from "fs";
const require = createRequire(import.meta.url);
const { TwitterApi, EUploadMimeType } = require("twitter-api-v2");

function creds() {
  if (process.env.CONFIG_JSON && fs.existsSync(process.env.CONFIG_JSON)) {
    const x = (JSON.parse(fs.readFileSync(process.env.CONFIG_JSON, "utf8")).x) || {};
    if (x.appKey) return x;
  }
  return {
    appKey: process.env.X_APP_KEY, appSecret: process.env.X_APP_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN, accessSecret: process.env.X_ACCESS_SECRET,
  };
}

const x = creds();
if (!x.appKey || !x.appSecret || !x.accessToken || !x.accessSecret) throw new Error("X anahtarlari eksik.");
const VIDEO = process.env.VIDEO;
const TWEET = process.env.TWEET_TEXT || "";
const REPLY = process.env.REPLY_TEXT || "";
if (!VIDEO || !fs.existsSync(VIDEO)) throw new Error("VIDEO yolu gecersiz: " + VIDEO);

const rw = new TwitterApi(x).readWrite;
const me = await rw.v2.me();
console.log("Hesap: @" + me.data.username);
console.log("Video yukleniyor...");
const mediaId = await rw.v1.uploadMedia(VIDEO, { mimeType: EUploadMimeType.Mp4, longVideo: true });
const main = await rw.v2.tweet({ text: TWEET, media: { media_ids: [mediaId] } });
console.log("Ana tweet:", main.data.id);
if (REPLY) {
  const reply = await rw.v2.tweet({ text: REPLY, reply: { in_reply_to_tweet_id: main.data.id } });
  console.log("Yanit:", reply.data.id);
}
console.log("HAZIR: https://x.com/" + me.data.username + "/status/" + main.data.id);
