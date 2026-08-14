const express = require("express");
const { makeToken, resolveToken, resolveTokenFull } = require("../lib/tokens");
const { extractFromPage, fetchEgydeadPage, resolvePlayerM3u8, extractFromEgydeadHtml, findMixdropEmbedInHtml, extractStmrubyMaster, extractM3u8, extractMixdropWurl } = require("../lib/extractor");

const CODE = process.env.FHD_CODE || "";
const API = process.env.FHD_API || "https://fashd.com/faselhd15/public/api/";
const BACKUPS = (process.env.FHD_BACKUPS || [
  "https://7odaeg.com/v2/public/api/",
  "https://abcdef.flech.tn/egybestantojdid/public/api/",
  "https://hrrejhp.com/mycimaa/public/api/",
  "https://hrrejhp.com/mycimajihedv20/public/api/",
  "https://hrrejgh.com/wecima15/public/api/",
  "https://azertyquiz.com/shahed15/public/api/",
  "https://3echk.com/mortadha/public/api/",
  "https://flech.tn/egybestantoo/public/api/"
].join(",")).split(",").map((s) => s.trim()).filter(Boolean);
const SITE = process.env.FHD_SITE || "https://web8818x.faselhdx.life";
const EGYDEAD = process.env.EGYDEAD_SITE || "https://tv10.egydead.live";
const MIRROR = process.env.FHD_MIRROR || "https://web81318x.faselhdx.life";
const AKWAM = process.env.AKWAM_SITE || "https://akwam.it";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
const HEADERS = { "User-Agent": UA, "Accept-Language": "ar,en;q=0.9" };
const CDN_HEADERS = { ...HEADERS, Referer: SITE + "/", Origin: SITE };

const app = express();

process.on("unhandledRejection", (e) => { if (process.env.EXTRACT_DEBUG) console.log("[sandbox] ignored rejection:", e && e.message); }); // scrape sandbox: async ad scripts may reject; must not crash the server
const cache = new Map();
const rl = new Map();
const tokCache = new Map();
const detailCache = new Map();
const sitemapCache = new Map();
const restScanCache = new Map();
const yearCache = new Map();
const mirrorCache = new Map();
const SITEMAP_MS = 30 * 60 * 1000;
const MIRROR_MS = 30 * 60 * 1000;
const CACHE_MS = 1800 * 1000;
const DETAIL_MS = 15 * 60 * 1000;
const RATE_MAX = 5;

const INDEX_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>7esen HD | بث مباشر</title>
<style>
:root { --bg:#0a0b10; --card:#13151d; --border:rgba(255,255,255,.07); --text:#f2f4f8; --dim:#8b93a7; --accent:#e50914; --accent2:#6c5ce7; }
* { box-sizing:border-box; margin:0; padding:0; }
body { background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif; min-height:100vh; }
header { padding:54px 22px 34px; text-align:center; background:radial-gradient(1200px 420px at 50% -120px, rgba(229,9,20,.16), transparent 70%); border-bottom:1px solid var(--border); }
header h1 { font-size:30px; letter-spacing:-.5px; font-weight:800; }
header h1 span { color:var(--accent); }
header p { color:var(--dim); font-size:14px; margin-top:8px; }
.search-wrap { max-width:620px; margin:-22px auto 0; padding:0 16px; position:relative; z-index:2; }
.search-box { display:flex; gap:10px; background:var(--card); border:1px solid var(--border); border-radius:16px; padding:8px; box-shadow:0 18px 50px rgba(0,0,0,.55); }
.search-box input { flex:1; padding:12px 14px; border:none; background:transparent; color:var(--text); font-size:16px; outline:none; }
.search-box input::placeholder { color:var(--dim); }
.search-box button { padding:12px 26px; border:none; border-radius:12px; background:var(--accent); color:#fff; font-size:15px; font-weight:700; cursor:pointer; transition:filter .15s; }
.search-box button:hover { filter:brightness(1.12); }
.search-box button:disabled { opacity:.5; cursor:wait; }
#status { text-align:center; color:var(--dim); margin:18px 0 6px; font-size:14px; }
#results { max-width:1060px; margin:18px auto 60px; padding:0 16px; display:grid; grid-template-columns:repeat(auto-fill,minmax(168px,1fr)); gap:18px; }
.movie { background:var(--card); border:1px solid var(--border); border-radius:16px; overflow:hidden; cursor:pointer; transition:transform .18s, box-shadow .18s; }
.movie:hover { transform:translateY(-4px); box-shadow:0 14px 34px rgba(0,0,0,.5); }
.movie img { width:100%; aspect-ratio:2/3; object-fit:cover; background:#000; display:block; }
.movie .info { padding:10px 12px 12px; }
.movie .info .t { font-size:14px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.movie .info .y { color:var(--dim); font-size:12px; margin-top:3px; }
.movie .info .l { color:var(--accent2); font-size:11px; margin-top:5px; font-weight:600; }
.hint { text-align:center; color:var(--dim); margin-top:80px; font-size:15px; }
.hint b { color:var(--accent); }
@media (max-width:640px) {
  header { padding:44px 18px 40px; }
  header h1 { font-size:24px; }
  #results { grid-template-columns:repeat(3,1fr); gap:8px; padding:0 10px; }
  .movie { border-radius:10px; }
  .movie img { aspect-ratio:1/1; }
  .movie .info { padding:6px 8px 8px; }
  .movie .info .t { font-size:11px; }
  .movie .info .y, .movie .info .l { display:none; }
}
</style>
</head>
<body>
<header>
  <h1>🎬 7esen <span>HD</span></h1>
  <p>ابحث عن أي فيلم واحصل على رابط تشغيل فوري</p>
</header>
<div class="search-wrap">
  <div class="search-box">
    <input id="q" type="text" placeholder="اسم الفيلم... (مثال: Interstellar)">
    <button id="btn">بحث</button>
  </div>
</div>
<div id="status"></div>
<div id="results"></div>

<script>
const qEl = document.getElementById('q');
const btn = document.getElementById('btn');
const st = document.getElementById('status');
const res = document.getElementById('results');

btn.addEventListener('click', search);
qEl.addEventListener('keydown', e => { if (e.key === 'Enter') search(); });

async function search() {
  const q = qEl.value.trim();
  if (!q) return;
  btn.disabled = true;
  st.textContent = 'جاري البحث...';
  res.innerHTML = '';
  try {
    const r = await fetch('/api/search?q=' + encodeURIComponent(q));
    const data = await r.json();
    if (!data.results.length) { st.textContent = 'مفيش نتائج 😐'; return; }
    st.textContent = 'لقيت ' + data.results.length + ' نتيجة' + (data.server ? ' — المصدر: ' + data.server : '');
    render(data.results);
  } catch (e) { st.textContent = 'خطأ في البحث'; }
  btn.disabled = false;
}

function posterUrl(p) {
  if (!p) return '';
  if (p.startsWith('http')) return p.replace('http://', 'https://').replace('/w500/', '/w300/');
  return 'https://image.tmdb.org/t/p/w300' + p;
}

function render(movies) {
  res.innerHTML = '';
  for (const m of movies) {
    const poster = posterUrl(m.poster_path);
    const year = (m.release_date || '').slice(0, 4);
    const el = document.createElement('div');
    el.className = 'movie';
    el.innerHTML = \`
      <img src="\${poster}" onerror="this.style.display='none'" alt="">
      <div class="info">
        <div class="t">\${esc(m.title)}</div>
        <div class="y">\${year || ''}</div>
        <div class="l">اضغط للتشغيل ▶</div>
      </div>\`;
    el.addEventListener('click', () => openMovie(m));
    res.appendChild(el);
  }
}

let opening = false;
function openMovie(m) {
  if (opening) return;
  opening = true;
  const q = '?title=' + encodeURIComponent(m.title) +
    '&id=' + m.id +
    '&poster=' + encodeURIComponent(posterUrl(m.poster_path)) +
    '&year=' + encodeURIComponent((m.release_date || '').slice(0, 4)) +
    '&rating=' + encodeURIComponent(m.vote_average ? String(m.vote_average).slice(0, 3) : '') +
    '&overview=' + encodeURIComponent(m.overview || '');
  location.href = '/watch' + q;
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s || '';
  return d.innerHTML;
}
</script>
</body>
</html>`;

const WATCH_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#050507">
<title>{{title}} | 7esen HD</title>
<style>
:root { --bg:#050507; --text:#fff; --line:rgba(255,255,255,.14); --glass:rgba(255,255,255,.07); }
* { box-sizing:border-box; margin:0; padding:0; }
html, body { background:var(--bg); }
body { color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif; min-height:100vh; -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility; }
#bgimg { position:fixed; inset:-80px; z-index:0; display:none; background-size:cover; background-position:center 18%; filter:blur(56px) brightness(.5) saturate(1.15); transform:scale(1.1); }
#bg { position:fixed; inset:0; z-index:1; background:linear-gradient(to bottom, rgba(5,5,8,.42) 0%, rgba(5,5,8,.75) 38%, #050507 82%); }
.wrap { position:relative; z-index:2; max-width:1080px; margin:0 auto 70px; padding:0 20px; }
.top { position:relative; z-index:2; max-width:1080px; margin:0 auto; padding:18px 20px 4px; display:flex; }
.top a { display:inline-flex; align-items:center; gap:8px; padding:9px 16px; border-radius:999px; background:var(--glass); border:1px solid var(--line); backdrop-filter:blur(14px); color:var(--text); font-size:13px; font-weight:600; text-decoration:none; transition:background .18s; }
.top a:hover { background:rgba(255,255,255,.13); }
.stage { position:relative; margin-top:14px; }
.player-box { position:relative; border-radius:18px; overflow:hidden; background:#000; aspect-ratio:16/9; cursor:pointer; box-shadow:0 34px 90px rgba(0,0,0,.55); }
.player-box:fullscreen { border-radius:0; box-shadow:none; }
video { width:100%; height:100%; display:block; background:#000; outline:none; }
.cover { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:linear-gradient(135deg,#14141b,#050507); transition:opacity .5s; z-index:2; }
.cover img { width:100%; height:100%; object-fit:cover; opacity:.94; }
.cover::after { content:""; position:absolute; inset:0; background:linear-gradient(to top, rgba(0,0,0,.2), transparent 55%); }
.cover.hide { opacity:0; pointer-events:none; }
.center-play { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:86px; height:86px; border-radius:50%; border:1px solid rgba(255,255,255,.35); background:rgba(255,255,255,.18); backdrop-filter:blur(8px); color:#fff; font-size:34px; cursor:pointer; z-index:6; transition:transform .18s,background .18s,opacity .3s; box-shadow:0 14px 44px rgba(0,0,0,.5); padding:0 0 0 5px; }
.center-play:hover { transform:translate(-50%,-50%) scale(1.06); background:rgba(255,255,255,.26); }
.center-play.hidden { opacity:0; pointer-events:none; }
.spin { width:54px; height:54px; border:3px solid rgba(255,255,255,.16); border-top-color:#fff; border-radius:50%; position:absolute; top:50%; left:50%; margin:-27px 0 0 -27px; animation:rot .9s linear infinite; display:none; z-index:7; }
@keyframes rot { to { transform:rotate(360deg); } }
.hint { position:absolute; bottom:56px; left:50%; transform:translateX(-50%); background:rgba(12,12,14,.82); backdrop-filter:blur(10px); border:1px solid var(--line); color:#fff; font-size:12.5px; padding:7px 14px; border-radius:999px; opacity:0; transition:opacity .2s; pointer-events:none; white-space:nowrap; z-index:11; }
.hint.show { opacity:1; }
.controls { position:absolute; inset:auto 0 0 0; padding:72px 18px 13px; background:linear-gradient(to top, rgba(0,0,0,.86), rgba(0,0,0,.35) 60%, transparent); display:flex; align-items:center; gap:13px; opacity:0; transition:opacity .25s; z-index:5; pointer-events:none; }
.controls.visible { opacity:1; pointer-events:auto; }
.ic { width:40px; height:40px; flex:0 0 auto; border:none; background:transparent; color:#fff; font-size:18px; cursor:pointer; border-radius:50%; line-height:40px; text-align:center; padding:0; transition:background .15s,transform .12s; }
.ic:hover { background:rgba(255,255,255,.13); }
.ic:active { transform:scale(.93); }
#play { font-size:21px; }
#bar { flex:1; min-width:60px; -webkit-appearance:none; appearance:none; height:4px; border-radius:2px; cursor:pointer; outline:none; direction:ltr; touch-action:none; background:linear-gradient(to right,#fff 0,#fff var(--prog,0%),rgba(255,255,255,.24) var(--prog,0%),rgba(255,255,255,.24) var(--buf,100%),rgba(255,255,255,.09) var(--buf,100%)); }
#bar::-moz-range-track { height:4px; border-radius:2px; background:rgba(255,255,255,.09); }
#bar::-webkit-slider-thumb { -webkit-appearance:none; width:16px; height:16px; border-radius:50%; background:#fff; box-shadow:0 0 0 5px rgba(255,255,255,.16); opacity:0; transition:opacity .15s; border:none; }
#bar::-moz-range-thumb { width:14px; height:14px; border-radius:50%; background:#fff; box-shadow:0 0 0 5px rgba(255,255,255,.16); opacity:0; transition:opacity .15s; border:none; }
.player-box:hover #bar::-webkit-slider-thumb, .player-box:hover #bar::-moz-range-thumb, #bar:focus-visible::-webkit-slider-thumb { opacity:1; }
.time { font-size:12.5px; color:rgba(255,255,255,.88); direction:ltr; white-space:nowrap; font-variant-numeric:tabular-nums; }
.tsplit { color:rgba(255,255,255,.4); }
.qcur { height:30px; padding:0 11px; border-radius:999px; background:rgba(255,255,255,.13); color:#fff; font-size:11px; line-height:30px; direction:ltr; font-variant-numeric:tabular-nums; backdrop-filter:blur(8px); }
.menu-wrap { position:relative; flex:0 0 auto; }
.menu { position:absolute; bottom:50px; right:0; background:rgba(18,18,21,.9); backdrop-filter:blur(28px) saturate(1.5); border:1px solid var(--line); border-radius:16px; padding:7px; min-width:180px; display:none; flex-direction:column; gap:3px; z-index:12; box-shadow:0 24px 64px rgba(0,0,0,.65); max-height:300px; overflow-y:auto; }
.menu.open { display:flex; }
.menu .mi { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 14px; border-radius:10px; border:none; background:transparent; color:rgba(255,255,255,.85); font-size:13.5px; cursor:pointer; text-align:right; width:100%; transition:background .12s; }
.menu .mi:hover { background:rgba(255,255,255,.09); }
.menu .mi.active { color:#fff; background:rgba(255,255,255,.12); }
.menu .mi .chk { color:#fff; font-size:14px; opacity:.9; }
.menu .mi .sub { color:rgba(255,255,255,.45); font-size:11px; font-weight:400; }
.load { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; z-index:9; border-radius:18px; background:rgba(5,5,8,.28); backdrop-filter:blur(3px); }
.load .ld { width:42px; height:42px; border:3px solid rgba(255,255,255,.18); border-top-color:#fff; border-radius:50%; animation:rot .9s linear infinite; }
.load #loadmsg { color:rgba(255,255,255,.72); font-size:13px; letter-spacing:.2px; }
#err { display:none; margin-top:16px; padding:22px 16px; text-align:center; color:rgba(255,255,255,.8); font-size:14.5px; background:rgba(255,255,255,.05); border:1px solid var(--line); border-radius:16px; }
.hero { display:flex; gap:24px; margin:30px 4px 0; align-items:flex-start; }
.hero img { width:118px; height:177px; object-fit:cover; border-radius:14px; background:#101014; flex:0 0 auto; box-shadow:0 20px 54px rgba(0,0,0,.55); }
.hero .hmeta { flex:1; min-width:0; padding-top:6px; }
.hero .hmeta h2 { font-size:clamp(24px,3.2vw,38px); font-weight:800; letter-spacing:-.022em; line-height:1.14; color:#fff; }
.hrow { display:flex; align-items:center; gap:10px; margin:13px 0 16px; color:rgba(255,255,255,.6); font-size:13px; flex-wrap:wrap; }
.hrow .yr { padding:3px 11px; border-radius:999px; border:1px solid var(--line); background:var(--glass); color:rgba(255,255,255,.85); font-size:12px; }
.hrow .rt { color:#f5c518; font-weight:700; font-size:12px; letter-spacing:.3px; }
.hero p { color:rgba(255,255,255,.74); font-size:14.5px; line-height:1.8; max-width:72ch; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
.srvbar { display:none; flex-wrap:wrap; align-items:center; gap:10px; margin:22px 0 2px; }
.srvbar .lbl { color:rgba(255,255,255,.5); font-size:12px; margin-left:6px; }
.chip { height:42px; padding:0 18px; border-radius:999px; border:1px solid var(--line); background:var(--glass); backdrop-filter:blur(12px); color:#fff; font-size:14px; font-weight:600; cursor:pointer; transition:background .16s,border-color .16s,color .16s,transform .12s; display:inline-flex; align-items:center; gap:7px; }
.chip:hover { transform:translateY(-1px); border-color:rgba(255,255,255,.32); background:rgba(255,255,255,.11); }
.chip.active { background:#fff; border-color:#fff; color:#000; }
.chip:disabled { opacity:.42; cursor:default; }
.now { display:none; color:rgba(255,255,255,.5); font-size:12.5px; margin:10px 6px 0; letter-spacing:.15px; }
.now b { color:rgba(255,255,255,.85); font-weight:700; }
.ic:focus-visible, .chip:focus-visible, .mi:focus-visible, .top a:focus-visible { outline:2px solid #fff; outline-offset:2px; }
@media (prefers-reduced-motion: reduce) { * { animation:none !important; transition:none !important; } }
@media (max-width:720px) {
  .wrap { padding:0 12px; margin-bottom:40px; }
  .top { padding:12px 12px 0; }
  .stage { margin-top:10px; }
  .player-box { border-radius:12px; box-shadow:0 16px 44px rgba(0,0,0,.5); }
  .controls { padding:58px 8px 9px; gap:9px; }
  .ic { width:34px; height:34px; line-height:34px; font-size:16px; }
  #play { font-size:19px; }
  #bar { height:4px; }
  .time { font-size:10.5px; }
  .qcur { height:26px; line-height:26px; padding:0 9px; font-size:10px; }
  .menu { min-width:160px; max-height:260px; }
  .center-play { width:68px; height:68px; font-size:27px; }
  .load .ld { width:36px; height:36px; }
  .hero { gap:13px; margin-top:18px; }
  .hero img { width:86px; height:129px; border-radius:10px; }
  .hero .hmeta h2 { font-size:21px; }
  .hero p { -webkit-line-clamp:2; font-size:12.5px; line-height:1.7; }
  .hrow { margin:9px 0 12px; gap:8px; font-size:12px; }
  .chip { height:38px; padding:0 14px; font-size:13px; }
}
</style>
</head>
<body>
<div id="bgimg"></div>
<div id="bg"></div>
<div class="top">
  <a href="/">→ الرئيسية</a>
</div>
<div class="wrap">
  <div class="stage" id="stage">
    <div class="player-box" id="box">
      <video id="player" playsinline preload="metadata"></video>
      <div class="cover" id="cover"><img id="cposter" alt="" onerror="this.remove()"></div>
      <button class="center-play" id="bigplay" aria-label="تشغيل">▶</button>
      <div class="spin" id="spin"></div>
      <div class="hint" id="hint"></div>
      <div class="controls" id="controls">
        <button class="ic" id="play" aria-label="تشغيل/إيقاف">▶</button>
        <input type="range" id="bar" min="0" max="100" value="0" step="0.1" aria-label="شريط التقدم">
        <span class="time" id="tcur">0:00</span>
        <span class="time tsplit">/</span>
        <span class="time" id="tdur">0:00</span>
        <span class="qcur" id="qcur"></span>
        <div class="menu-wrap" id="qwrap">
          <button class="ic" id="qbtn" title="الجودة">⚙</button>
          <div class="menu" id="qmenu"></div>
        </div>
        <div class="menu-wrap" id="swrap">
          <button class="ic" id="sbtn" title="السرعة">▶▶</button>
          <div class="menu" id="smenu"></div>
        </div>
        <button class="ic" id="pip" title="نافذة صغيرة">▣</button>
        <button class="ic" id="full" title="ملء الشاشة">⛶</button>
      </div>
    </div>
    <div class="load" id="load">
      <div class="ld"></div>
      <div id="loadmsg">جاري تجهيز الفيلم...</div>
    </div>
  </div>
  <div class="hero" id="hero" style="display:none">
    <img id="hposter" alt="" onerror="this.style.display='none'">
    <div class="hmeta">
      <h2 id="htitle"></h2>
      <div class="hrow">
        <span class="yr" id="hyear" style="display:none"></span>
        <span class="rt" id="hrating" style="display:none">★</span>
      </div>
      <p id="hoverview" style="display:none"></p>
    </div>
  </div>
  <div class="srvbar" id="srvbar"><span class="lbl">السيرفر:</span></div>
  <div class="now" id="now"></div>
  <div id="err"></div>
</div>

<script src="https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js"></script>
<script>
const TITLE = {{titleJson}};
const VID = {{vidJson}};
const INIT = {{init}};
const POSTER = {{posterJson}};
const YEAR = {{yearJson}};
const RATING = {{ratingJson}};
const OVERVIEW = {{overviewJson}};
let DATA = null, hls = null, curLink = null, hideTimer = null;
let resumeAt = 0, autoplayNext = false, resumeDone = false, switching = false, scrubbing = false;
let curSrvIdx = 0, hasPlayed = false, lastSeek = 0, coverGone = false;
const failed = new Set();
const video = document.getElementById('player');
video.referrerPolicy = 'no-referrer';
const box = document.getElementById('box');
const err = document.getElementById('err');
const spin = document.getElementById('spin');
const ctr = document.getElementById('controls');
const big = document.getElementById('bigplay');
const hint = document.getElementById('hint');
const bar = document.getElementById('bar');
const tcur = document.getElementById('tcur');
const tdur = document.getElementById('tdur');
const qcur = document.getElementById('qcur');
const srvbar = document.getElementById('srvbar');
const nowEl = document.getElementById('now');
const loadBox = document.getElementById('load');
const stage = document.getElementById('stage');
const qmenu = document.getElementById('qmenu');
const playBtn = document.getElementById('play');

(function () {
  const hero = document.getElementById('hero');
  if (POSTER) {
    document.getElementById('hposter').src = POSTER;
    document.getElementById('cposter').src = POSTER;
    const bgimg = document.getElementById('bgimg');
    bgimg.style.backgroundImage = 'url("' + POSTER.replace(/"/g, '\\"') + '")';
    bgimg.style.display = 'block';
    hero.style.display = 'flex';
  } else if (YEAR || RATING || OVERVIEW) hero.style.display = 'flex';
  document.getElementById('htitle').textContent = TITLE;
  const ye = document.getElementById('hyear');
  if (YEAR) { ye.textContent = YEAR; ye.style.display = 'inline-block'; }
  const ra = document.getElementById('hrating');
  if (RATING) { ra.textContent = '★ ' + RATING; ra.style.display = 'inline-block'; }
  const ov = document.getElementById('hoverview');
  if (OVERVIEW) { ov.textContent = OVERVIEW; ov.style.display = '-webkit-box'; }
})();

function esc(s){ return String(s).replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function fmt(s) { if (!isFinite(s)) return '0:00'; s = Math.floor(s); const m = Math.floor(s/60), sec = s%60; return m + ':' + String(sec).padStart(2,'0'); }
function showSpin(on) { spin.style.display = on ? 'block' : 'none'; }
function showHint(t) { hint.textContent = t; hint.classList.add('show'); clearTimeout(showHint._t); showHint._t = setTimeout(() => hint.classList.remove('show'), 1600); }
function showControls() {
  ctr.classList.add('visible'); big.classList.add('hidden');
  clearTimeout(hideTimer);
  if (!video.paused) hideTimer = setTimeout(() => ctr.classList.remove('visible'), 2800);
}
function showBig() {
  syncPlayIcon();
  if (video.paused) { big.textContent = '▶'; big.classList.remove('hidden'); }
  else big.classList.add('hidden');
}

function syncPlayIcon() { playBtn.textContent = video.paused ? '▶' : '⏸'; }

function paintBar() {
  const d = video.duration || 0;
  const prog = d ? (video.currentTime / d) * 100 : 0;
  let buf = prog;
  if (d && video.buffered && video.buffered.length) {
    const end = video.buffered.end(video.buffered.length - 1);
    buf = Math.max(buf, (end / d) * 100);
  }
  bar.style.setProperty('--prog', prog.toFixed(2) + '%');
  bar.style.setProperty('--buf', Math.min(100, buf).toFixed(2) + '%');
}

document.querySelectorAll('.menu-wrap').forEach(w => {
  w.querySelector('.ic').addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = w.querySelector('.menu');
    document.querySelectorAll('.menu.open').forEach(m => { if (m !== menu) m.classList.remove('open'); });
    menu.classList.toggle('open');
  });
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu-wrap')) document.querySelectorAll('.menu.open').forEach(m => m.classList.remove('open'));
});

function showLoad(on, msg) {
  loadBox.style.display = on ? 'flex' : 'none';
  if (msg) loadBox.querySelector('#loadmsg').textContent = msg;
}

function boot() {
  if (INIT && INIT.length) {
    DATA = { servers: INIT };
    showLoad(false);
    render();
    loadMirror();
    return;
  }
  showLoad(true);
  const u = '/api/watch?id=' + encodeURIComponent(VID) + '&title=' + encodeURIComponent(TITLE);
  (function tryFetch(tries) {
    fetch(u)
      .then(r => r.json())
      .then(j => {
        if (j.error) throw new Error(j.error);
        DATA = j;
        if (!DATA.servers || !DATA.servers.length) throw new Error('مفيش روابط من أي سيرفر');
        showLoad(false);
        render();
        loadMirror();
      })
      .catch(e => {
        if (tries < 3 && String(e.message).indexOf('كثيرة') > -1) {
          setTimeout(() => tryFetch(tries + 1), 2500);
          return;
        }
        showLoad(false);
        err.style.display = 'block';
        err.textContent = 'مفيش روابط شغالة: ' + String(e.message || e);
      });
  })(0);
}

let mirrorTried = false;
function loadMirror() {
  if (mirrorTried) return;
  mirrorTried = true;
  fetch('/api/mirror?id=' + encodeURIComponent(VID) + '&title=' + encodeURIComponent(TITLE))
    .then(r => r.json())
    .then(j => {
      const sv = j.server;
      if (!sv || !sv.links || !sv.links.length) return;
      if (DATA.servers.some(s => s.host === sv.host)) return;
      const started = hasPlayed || video.currentTime > 0;
      DATA.servers.unshift(sv);
      curSrvIdx = 0;
      renderChips();
      setServer(0);
      if (started) showHint('بنبدّل للمصدر الأصلي — تشغيل أوضح ✓');
      else showHint('وصّلنا الفيلم من مصدره الأصلي ✓');
    })
    .catch(() => {});
}

function renderChips() {
  srvbar.innerHTML = '<span class="lbl">السيرفر:</span>';
  DATA.servers.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'chip srv' + (i === curSrvIdx ? ' active' : '');
    b.dataset.i = i;
    b.textContent = s.name;
    b.title = (i + 1) + ' — ' + s.name + ' (' + s.links.length + ' روابط)';
    b.addEventListener('click', () => setServer(i));
    srvbar.appendChild(b);
  });
}

function render() {
  renderChips();
  srvbar.style.display = 'flex';
  stage.style.display = 'block';
  setServer(0);
}

function setServer(i) {
  srvbar.querySelectorAll('.srv').forEach(c => c.classList.toggle('active', Number(c.dataset.i) === i));
  const sv = DATA.servers[i];
  qmenu.innerHTML = '';
  sv.links.forEach(l => {
    const b = document.createElement('button');
    b.className = 'mi';
    b.dataset.u = l.url;
    b.innerHTML = esc(l.label) + '<span class="chk"></span>';
    b.addEventListener('click', () => {
      loadLink(i, l);
      qmenu.classList.remove('open');
    });
    qmenu.appendChild(b);
  });
  const first = sv.links.find(l => l.tag === 'master' || l.tag === 'auto') || sv.links[0];
  loadLink(i, first);
}

function loadLink(i, l, auto) {
  curSrvIdx = i;
  if (auto !== true) failed.delete(DATA.servers[i].name + '|' + l.url);
  curLink = l;
  qmenu.querySelectorAll('.mi').forEach(m => m.classList.toggle('active', m.dataset.u === l.url));
  qmenu.querySelectorAll('.chk').forEach(c => c.textContent = '');
  const cur = qmenu.querySelector('button[data-u="' + l.url + '"] .chk');
  if (cur) cur.textContent = '✓';
  nowEl.style.display = 'block';
  nowEl.innerHTML = 'السيرفر <b>' + (i + 1) + '</b> — ' + esc(DATA.servers[i].name) + ' • ' + esc(l.label);
  switching = true;
  if (video.duration && isFinite(video.duration) && video.duration > 0 && video.readyState >= 1) {
    resumeAt = video.currentTime;
    autoplayNext = !video.paused;
  } else {
    resumeAt = 0;
    autoplayNext = false;
  }
  resumeDone = false;
  load(l.url);
}

function nextTry() {
  for (const s of DATA.servers) {
    for (const l of s.links) {
      const k = s.name + '|' + l.url;
      if (!failed.has(k)) {
        failed.add(k);
        showHint('بنحاول سيرفر تاني قبل التشغيل...');
        loadLink(DATA.servers.indexOf(s), l, true);
        return;
      }
    }
  }
  err.style.display = 'block';
  err.textContent = 'كل الروابط فشلت مؤقتًا، جرب فيلم تاني';
}

function sameServerNext() {
  const sv = DATA.servers[curSrvIdx];
  const others = (sv.links || []).filter((l) => {
    const k = sv.name + '|' + l.url;
    return !failed.has(k) && l !== curLink;
  });
  if (others.length) {
    failed.add(sv.name + '|' + others[0].url);
    showHint('بنحاول رابط تاني من نفس السيرفر...');
    loadLink(curSrvIdx, others[0], true);
    return;
  }
  showHint('بنحاول سيرفر تاني...');
  nextTry();
}

function tryResume() {
  if (resumeDone) return;
  if (!(video.duration && isFinite(video.duration) && video.duration > 0)) return;
  if (resumeAt > 0 && resumeAt < video.duration - 2) {
    try { video.currentTime = resumeAt; paintBar(); } catch (e) {}
  }
  resumeDone = true;
  switching = false;
  if (autoplayNext && video.paused) {
    video.play().catch(() => { switching = false; showBig(); });
  }
  showControls();
}

function load(src) {
  showSpin(true);
  switching = true;
  if (hls) { hls.destroy(); hls = null; }
  video.pause();
  video.removeAttribute('src');
  video.load();
  big.classList.remove('hidden');
  syncPlayIcon();
  if (/^mixdrop:\/\//i.test(src)) {
    const i = src.indexOf('|');
    const embed = i > -1 ? src.slice(10, i) : src.slice(10);
    const ref = i > -1 ? decodeURIComponent(src.slice(i + 1)) : '';
    fetch('/api/mixdrop?embed=' + encodeURIComponent(embed) + '&ref=' + encodeURIComponent(ref) + '&ua=' + encodeURIComponent(navigator.userAgent))
      .then(r => r.json())
      .then(j => {
        if (!j.url) throw new Error(j.error || 'مفيش فيديو');
        video.referrerPolicy = 'no-referrer';
        video.src = j.url;
        showSpin(false);
        tryResume();
      })
      .catch(e => {
        showSpin(false);
        showHint('السيرفر ده مش متاح دلوقتي — بنجرب غيره...');
        nextTry();
      });
    return;
  }
  if (Hls.isSupported() && /\.m3u8($|\?)/i.test(src)) {
    hls = new Hls({ enableWorker: true, maxBufferLength: 30, maxMaxBufferLength: 60, startLevel: -1, maxRetryCount: 2, maxRetryDelay: 6000, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3 });
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.ERROR, (evt, data) => {
      if (data.fatal) {
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls._f = (hls._f || 0) + 1;
          if (hls._f >= 3) {
            hls._f = 0;
            if (hasPlayed) sameServerNext();
            else nextTry();
          } else {
            showSpin(true);
            hls.startLoad();
          }
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        }
        return;
      }
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR && data.details === Hls.ErrorDetails.FRAG_LOAD_NETWORK_ERROR) {
        if (Date.now() - lastSeek < 8000) {
          hls._fragFails = 0;
          showHint('المصدر ده مش بيسحب — بننقلك لمصدر تاني ✓');
          nextTry();
          return;
        }
        const k = data.frag && data.frag.url;
        if (k === hls._lastFrag) hls._fragFails = (hls._fragFails || 0) + 1;
        else { hls._fragFails = 1; hls._lastFrag = k; }
        if (hls._fragFails >= 3) {
          hls._fragFails = 0;
          const cl = hls.currentLevel;
          if (cl > 0 && hls.levels && hls.levels.length > 1) {
            hls.nextLevel = cl - 1;
            const nh = hls.levels[cl - 1] && hls.levels[cl - 1].height;
            showHint('المقطع علق — نزّلنا الجودة' + (nh ? ' (' + nh + 'p)' : ''));
            hls.startLoad();
          } else if (hasPlayed) sameServerNext();
          else nextTry();
        }
      }
    });
    hls.on(Hls.Events.LEVEL_SWITCHED, (e, d) => {
      const lv = hls.levels[d.level];
      if (lv && lv.height) qcur.textContent = lv.height + 'p';
    });
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      hls._f = 0;
      showSpin(false);
      tryResume();
    });
  } else if (/\.mp4($|\?)/i.test(src) || video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = src; showSpin(false); tryResume();
  } else {
    err.style.display = 'block'; err.textContent = 'المتصفح لا يدعم HLS'; showSpin(false);
  }
}

function togglePlay() {
  if (video.paused) video.play().catch(() => {});
  else video.pause();
}
big.addEventListener('click', togglePlay);
playBtn.addEventListener('click', togglePlay);
box.addEventListener('click', (e) => {
  if (e.target.closest('.menu-wrap') || e.target.closest('#bar') || e.target === big) return;
  togglePlay();
});
box.addEventListener('dblclick', () => { fullscreen(); });

video.addEventListener('playing', () => { hasPlayed = true; if (!coverGone) { coverGone = true; document.getElementById('cover').classList.add('hide'); } showSpin(false); showControls(); });
video.addEventListener('waiting', () => { if (!video.paused) showSpin(true); });
video.addEventListener('pause', () => { if (!switching) showBig(); });
video.addEventListener('play', () => { showBig(); showControls(); });
video.addEventListener('timeupdate', () => {
  if (!scrubbing) paintBar();
  tcur.textContent = fmt(video.currentTime);
});
video.addEventListener('progress', paintBar);
video.addEventListener('seeked', paintBar);
video.addEventListener('durationchange', () => { tdur.textContent = fmt(video.duration); paintBar(); });
video.addEventListener('loadedmetadata', () => { tdur.textContent = fmt(video.duration); tryResume(); });
video.addEventListener('canplay', tryResume);

bar.addEventListener('pointerdown', () => { scrubbing = true; });
bar.addEventListener('input', () => {
  lastSeek = Date.now();
  if (video.duration) video.currentTime = (bar.value / 100) * video.duration;
  if (scrubbing) bar.style.setProperty('--prog', bar.value + '%');
});
const endScrub = () => { scrubbing = false; paintBar(); };
bar.addEventListener('pointerup', endScrub);
bar.addEventListener('pointercancel', endScrub);

const smenu = document.getElementById('smenu');
for (const sp of [0.5, 1, 1.5, 2]) {
  const b = document.createElement('button');
  b.className = 'mi';
  b.dataset.sp = sp;
  b.innerHTML = sp + 'x<span class="chk"></span>';
  if (sp === 1) { b.classList.add('active'); b.querySelector('.chk').textContent = '✓'; }
  b.addEventListener('click', () => {
    video.playbackRate = sp;
    smenu.querySelectorAll('.mi').forEach(m => m.classList.toggle('active', m.dataset.sp == sp));
    document.querySelectorAll('#smenu .chk').forEach(c => c.textContent = '');
    b.querySelector('.chk').textContent = '✓';
    smenu.classList.remove('open');
    showHint('السرعة: ' + sp + 'x');
  });
  smenu.appendChild(b);
}

document.getElementById('pip').addEventListener('click', async () => {
  try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else await video.requestPictureInPicture(); } catch (e) {}
});
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else box.requestFullscreen().catch(() => {});
}
document.getElementById('full').addEventListener('click', fullscreen);

box.addEventListener('mousemove', showControls);
box.addEventListener('touchstart', () => showControls(), { passive: true });
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) showControls(); });

boot();
</script>
</body>
</html>`;

function score(u) {
  if (u.includes("master")) return 5;
  const qs = ["1080", "720", "480", "360"];
  for (let i = 0; i < qs.length; i++) if (u.includes(qs[i])) return 4 - i;
  return 0;
}

function buildLinks(m3u8s) {
  return m3u8s
    .slice()
    .sort((a, b) => score(b) - score(a))
    .map((u) => {
      let tag, label;
      if (u.includes("master")) { tag = "master"; label = "جودة تلقائية (master)"; }
      else if (u.includes("1080")) { tag = "1080"; label = "1080p"; }
      else if (u.includes("720")) { tag = "720"; label = "720p"; }
      else if (u.includes("480")) { tag = "480"; label = "480p"; }
      else { tag = "360"; label = "360p"; }
      return { url: "/s/" + makeToken(u), tag, label };
    });
}

async function apiSearch(q) {
  const bases = [API, ...BACKUPS];
  const errs = [];
  for (const base of bases) {
    try {
      const url = base + "search/" + encodeURIComponent(q) + "/" + CODE;
      const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
      if (!r.ok) { errs.push(host(base) + " HTTP " + r.status); continue; }
      const data = await r.json();
      const found = (data.search || []).filter((m) => String(m.type || "").toLowerCase() === "movie");
      if (found.length) return { results: found, server: host(base) };
      errs.push(host(base) + " فارغ");
    } catch (e) {
      errs.push(host(base) + " " + String(e.message || e));
    }
  }
  throw new Error("كل السيرفرات فشلت: " + errs.join(" | "));
}

function host(base) {
  try { return new URL(base).host; } catch { return base; }
}

function serverKey(base) {
  return (base || "")
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/+$/, "")
    .replace(/\/public\/api$/, "");
}

const SERVER_NAMES = {
  "fashd.com/faselhd15": "فاشد",
  "azertyquiz.com/shahed15": "شاهد",
  "hrrejhp.com/mycimaa": "مسيما",
  "hrrejhp.com/mycimajihedv20": "مسيما V20",
  "hrrejgh.com/wecima15": "وي سيما",
  "3echk.com/mortadha": "مرتضى",
  "7odaeg.com/v2": "7odaeg",
  "abcdef.flech.tn/egybestantojdid": "EgyBest جديد",
  "flech.tn/egybestantoo": "EgyBest تي إن",
  "web81118x.faselhdx.life": "فاصل HD"
};

function serverName(base) { return SERVER_NAMES[serverKey(base)] || serverKey(base) || host(base); }

async function pMap(items, fn, n) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const k = i++;
      try { out[k] = { ok: true, v: await fn(items[k]) }; }
      catch (e) { out[k] = { ok: false, e }; }
    }
  }
  if (!items.length) return out;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

async function siteSearch(q) {
  const r = await fetch(SITE + "/?s=" + encodeURIComponent(q), { headers: HEADERS });
  if (!r.ok) return [];
  const text = await r.text();
  const links = [];
  for (const m of text.matchAll(/href="([^"]*\/movies\/[^"]*)"/g)) {
    const l = m[1].split("&")[0];
    if (!links.includes(l)) links.push(l);
  }
  return links;
}

function stripLang(h) { const x = { ...h }; delete x["Accept-Language"]; return x; }

async function verifyM3u8(url, extra) {
  try {
    const r = await fetch(url, { headers: stripLang({ ...CDN_HEADERS, ...(extra || {}) }), signal: AbortSignal.timeout(15000) });
    const buf = Buffer.from(await r.arrayBuffer());
    return r.ok && buf.subarray(0, 7).toString() === "#EXTM3U";
  } catch {
    return false;
  }
}

async function getApiToken(base) {
  if (tokCache.has(base)) return tokCache.get(base);
  const name = "hd" + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
  const email = name + "@t.co";
  const body = "name=" + encodeURIComponent(name) + "&email=" + encodeURIComponent(email) +
    "&password=Test1234!&password_confirmation=Test1234!";
  const r = await fetch(base + "register", {
    method: "POST",
    headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error("register " + r.status);
  const j = await r.json();
  const tok = j && j.access_token;
  if (!tok) throw new Error("no token");
  tokCache.set(base, tok);
  return tok;
}

async function apiDetail(id, base) {
  let tok = null;
  try { tok = await getApiToken(base); } catch { /* التوكن اختياري */ }
  const url = base + "media/detail/" + encodeURIComponent(id) + "/" + CODE;
  const run = async (h) => {
    const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error("detail " + r.status);
    const j = await r.json();
    return (j.videos || []).filter((v) => v && v.link && v.status === 1 && !v.downloadonly);
  };
  if (!tok) return run({ ...HEADERS });
  try {
    return await run({ ...HEADERS, Authorization: "Bearer " + tok });
  } catch (e) {
    if (/detail (404|401|403)/.test(String(e.message || ""))) {
      try { return await run({ ...HEADERS }); } catch { }
    }
    throw e;
  }
}

async function resolveEmbed(pageUrl, opts) {
  const ua = (opts && opts.ua) || UA;
  const ref = (opts && opts.referer) || new URL(pageUrl).origin + "/";
  const r = await fetch(pageUrl, {
    headers: { "User-Agent": ua, Referer: ref },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error("embed " + r.status);
  const text = await r.text();
  const urls = resolvePlayerM3u8(text, pageUrl);
  const cookies = [...text.matchAll(/\$\.cookie\(\s*'([^']+)'\s*,\s*'([^']+)'/g)].map((m) => m[1] + "=" + m[2]).join("; ");
  return { urls, cookies };
}

async function verifyAndLabel(url, extra) {
  const h = stripLang({ ...CDN_HEADERS, ...(extra || {}) });
  const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(15000) });
  if (!r.ok) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.subarray(0, 7).toString() !== "#EXTM3U") return null;
  const text = buf.toString("utf8");
  const widths = [...text.matchAll(/RESOLUTION=(\d+)x(\d+)/g)].map((m) => parseInt(m[1], 10));
  const w = widths.length ? Math.max(...widths) : 0;
  let tag = "auto", label = "تلقائي";
  if (w >= 1880) { tag = "1080"; label = "1080p"; }
  else if (w >= 1200) { tag = "720"; label = "720p"; }
  else if (w >= 800) { tag = "480"; label = "480p"; }
  else if (w >= 600) { tag = "360"; label = "360p"; }
  else if (widths.length) { tag = "360"; label = "360p"; }
  return { ok: true, tag, label };
}

async function extractFromEmbed(pageUrl, v) {
  const ua = (v && v.useragent) || UA;
  const ref = (v && v.header) || new URL(pageUrl).origin + "/";
  const { urls, cookies } = await resolveEmbed(pageUrl, { ua, referer: ref });
  const origin = new URL(pageUrl).origin;
  const eb = { Referer: origin + "/", Cookie: cookies, "User-Agent": ua, _embed: 1 };
  for (const u of urls) {
    try {
      const lab = await verifyAndLabel(u, eb);
      if (lab && lab.ok) {
        return { embed: pageUrl, headers: { ...eb, _tag: lab.tag }, label: lab.label };
      }
    } catch {
      /* جرّب الرابط التالي */
    }
  }
  return null;
}

const LINK_ORDER = { auto: 0, "1080": 1, "720": 2, "480": 3, "360": 4 };

async function extractFromServer(base, id) {
  const dk = "d:" + serverKey(base) + ":" + id;
  const dc = detailCache.get(dk);
  let videos;
  if (dc && Date.now() - dc.ts < DETAIL_MS) videos = dc.videos;
  else {
    videos = await apiDetail(id, base);
    detailCache.set(dk, { ts: Date.now(), videos });
  }
  if (!videos.length) return null;
  const res = await pMap(videos.slice(0, 26), (v) => extractFromEmbed(v.link, v), 8);
  const dedup = new Map();
  for (const r of res) {
    if (r.ok && r.v && !dedup.has(r.v.embed)) dedup.set(r.v.embed, r.v);
  }
  const sorted = [...dedup.values()]
    .sort((a, b) => (LINK_ORDER[(b.headers && b.headers._tag) || "auto"] ?? 9) - (LINK_ORDER[(a.headers && a.headers._tag) || "auto"] ?? 9));
  const entries = [];
  const seen = new Set();
  for (const e of sorted) {
    const label = e.label || "تلقائي";
    if (seen.has(label)) continue;
    seen.add(label);
    entries.push(e);
    if (entries.length >= 6) break;
  }
  if (!entries.length) return null;
  return {
    host: serverKey(base),
    name: serverName(base),
    links: entries.map((e) => ({
      url: "/s/" + makeToken(e.embed, e.headers),
      tag: (e.headers && e.headers._tag) || "auto",
      label: e.label || "تلقائي"
    }))
  };
}

async function extractApiLinks(id) {
  const bases = [API, ...BACKUPS];
  const res = await Promise.allSettled(bases.map((b) => extractFromServer(b, id)));
  const servers = [];
  const errs = [];
  res.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value) servers.push(r.value);
    else errs.push(serverName(bases[i]) + " " + (r.status === "rejected" ? String((r.reason && r.reason.message) || r.reason) : "بلا روابط"));
  });
  if (!servers.length) throw new Error("كل السيرفرات فشلت: " + errs.slice(0, 5).join(" | "));
  return { servers, errs };
}

function egTagOfWidth(w) {
  if (w >= 1880) return { tag: "1080", label: "1080p" };
  if (w >= 1200) return { tag: "720", label: "720p" };
  if (w >= 800) return { tag: "480", label: "480p" };
  if (w >= 600) return { tag: "360", label: "360p" };
  return { tag: "360", label: "360p" };
}

function pickVariant(text, baseUrl, tag, width) {
  const variants = [];
  let cur = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("#EXT-X-STREAM-INF")) {
      const wm = line.match(/RESOLUTION=(\d+)x(\d+)/);
      cur = wm ? parseInt(wm[1], 10) : 0;
    } else if (line.trim() && !line.startsWith("#") && cur) {
      variants.push({ url: new URL(line.trim(), baseUrl).toString(), w: cur });
      cur = 0;
    }
  }
  if (!variants.length) return null;
  variants.sort((a, b) => b.w - a.w);
  if (width) {
    const ex = variants.find((v) => v.w === width);
    if (ex) return ex;
  }
  if (tag) {
    const tg = variants.find((v) => egTagOfWidth(v.w).tag === tag);
    if (tg) return tg;
  }
  return variants[0];
}

async function extractEgydeadServer(title) {
  const q = encodeURIComponent(String(title || "").trim());
  if (!q) throw new Error("بلا عنوان");
  const sr = await fetch(EGYDEAD + "/?s=" + q, {
    headers: { "User-Agent": UA, Referer: EGYDEAD + "/" },
    signal: AbortSignal.timeout(15000),
  });
  if (!sr.ok) throw new Error("egydead search " + sr.status);
  const body = await sr.text();
  const hrefs = [...body.matchAll(/<a[^>]+href="(https?:\/\/[^"]+?)"/g)].map((m) => m[1]);
  const pageUrls = hrefs.filter((u) => {
    try {
      const d = decodeURIComponent(u);
      return /\.egydead\.live$/.test(new URL(u).hostname) && !/\/serie\/|\/season\/|\/episode\/|\/wp-|\/category\/|\/tag\/|\/label\/|\/assembly\/|\.(css|js|jpg|jpeg|png|webp|gif|svg|woff2?)$/i.test(d) && /-(\d{4})/.test(d);
    } catch {
      return false;
    }
  });
if (!pageUrls.length) throw new Error("لا نتيجة");
  let got = null;
  let pageUrl = "";
  for (const u of pageUrls) {
    pageUrl = u;
    try {
      const body = await fetchEgydeadPage(u);
      const g = await extractFromEgydeadHtml(body, u);
      if (g) { got = g; break; }
    } catch {
      /* جرّب الصفحة التالية */
    }
  }
  if (!got) throw new Error("لا سيرفرات في الصفحة");
  let mixdropEmbed = null;
  try {
    mixdropEmbed = await Promise.race([
      Promise.resolve().then(() => findMixdropEmbedInHtml(got._pageHtml)),
      new Promise((r) => setTimeout(() => r(null), 6000)),
    ]);
  } catch {
    mixdropEmbed = null;
  }
  const mr = await fetch(got.master, {
    headers: { "User-Agent": UA, Referer: got.embed, Origin: new URL(got.embed).origin },
    signal: AbortSignal.timeout(15000),
  });
  if (!mr.ok) throw new Error("master " + mr.status);
  const text = await mr.text();
  const variants = [];
  let cur = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("#EXT-X-STREAM-INF")) {
      const wm = line.match(/RESOLUTION=(\d+)x(\d+)/);
      cur = wm ? parseInt(wm[1], 10) : 0;
    } else if (line.trim() && !line.startsWith("#") && cur) {
      variants.push({ url: new URL(line.trim(), got.master).toString(), w: cur });
      cur = 0;
    }
  }
  if (variants.length) {
    variants.sort((a, b) => b.w - a.w);
    const entries = [];
    const seen = new Set();
    for (const v of variants) {
      const { tag, label } = egTagOfWidth(v.w);
      if (seen.has(tag)) continue;
      seen.add(tag);
      entries.push({ url: "/s/" + makeToken(got.embed, { "User-Agent": UA, _eg: 1, _tag: tag, _w: v.w, _ref: pageUrl }), tag, label });
      if (entries.length >= 4) break;
    }
    return { host: "egydead", name: "ايجي ديد", links: entries, mixdropEmbed, ref: pageUrl };
  }
  return { host: "egydead", name: "ايجي ديد", links: [{ url: "/s/" + makeToken(got.embed, { "User-Agent": UA, _eg: 1, _ref: pageUrl }), tag: "auto", label: "تلقائي" }], mixdropEmbed, ref: pageUrl };
}

async function movieYear(movieId, title) {
  if (!movieId && !title) return "";
  const key = String(movieId || "") + "|" + String(title || "");
  const c = yearCache.get(key);
  if (c && Date.now() - c.ts < 24 * 3600 * 1000) return c.y;
  let y = "";
  const pick = (m) => String((m && m.release_date) || "").slice(0, 4);
  try {
    if (title) {
      const { results } = await apiSearch(title);
      y = pick((results || []).find((x) => String(x.id) === String(movieId)) || results[0]);
    }
    if (!y && movieId) {
      const { results } = await apiSearch(String(movieId));
      y = pick((results || []).find((x) => String(x.id) === String(movieId)) || results[0]);
    }
  } catch {
    y = "";
  }
  yearCache.set(key, { ts: Date.now(), y });
  return y;
}

async function akwamSearch(q) {
  const queries = [q];
  const reduced = String(q).trim().replace(/\s*\(?\d{4}\)?$/, "").replace(/\s+(2|two|ii|iii|iv|v|ثاني|تاني|٢|3|three|iii|4|four|iv|5|five|v)\s*$/i, "");
  if (reduced && reduced !== q) queries.push(reduced);
  if (!queries[1]) {
    const words = String(q).trim().split(/\s+/).slice(0, 2).join(" ");
    if (words && words !== q) queries.push(words);
  }
  const seen = new Set();
  for (const query of queries) {
    try {
      const r = await fetch(AKWAM + "/search?q=" + encodeURIComponent(query), {
        headers: HEADERS,
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) continue;
      const t = await r.text();
      const paths = [...t.matchAll(/href="([^"]*\/movie\/\d+\/[^"]*)"/g)].map((m) => m[1].split("&")[0].replace(/^https?:\/\/[^/]+/, ""));
      if (!paths.length) continue;
      for (const p of paths) if (!seen.has(p)) seen.add(p);
      break;
    } catch {
      continue;
    }
  }
  return [...seen];
}

async function extractAkwamLinks(moviePath) {
  const r = await fetch(AKWAM + moviePath, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("akwam movie " + r.status);
  const t = await r.text();
  const watchLinks = [...new Set([...t.matchAll(/href="([^"]*\/watch\/\d+\/\d+\/[^"]*)"/g)].map((m) => m[1].split("&")[0].replace(/^https?:\/\/[^/]+/, "")))];
  if (!watchLinks.length) throw new Error("لا صفحة مشاهدة");
  const wr = await fetch(AKWAM + watchLinks[0], { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!wr.ok) throw new Error("akwam watch " + wr.status);
  const wt = await wr.text();
  const srcs = [...wt.matchAll(/<source[^>]+src="(https?:\/\/[^"]+\.mp4[^"]*)"[^>]*/g)].map((m) => m[1]);
  if (!srcs.length) throw new Error("لا سورس في المشغل");
  const seen = new Set();
  const links = [];
  for (const u of srcs) {
    const sizeM = u.match(/[/?&]size=(\d+)/i) || u.match(/\.(\d{3,4})p/);
    const size = sizeM ? parseInt(sizeM[1], 10) : 0;
    const tag = size >= 1080 ? "1080" : size >= 720 ? "720" : "auto";
    if (seen.has(tag)) continue;
    seen.add(tag);
    links.push({ url: u, tag, label: size >= 1080 ? "1080p مباشر" : size >= 720 ? "720p مباشر" : "مباشر" });
  }
  if (!links.length) throw new Error("لا روابط");
  return links;
}

async function akwamHandler(title) {
  const q = String(title || "").trim();
  if (!q) throw new Error("بلا عنوان");
  const paths = await akwamSearch(q);
  if (!paths.length) throw new Error("لا نتيجة في أكوام");
  let u = paths[0];
  const goal = q.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const last = goal.split("-").pop();
  const isYear = /^(19|20)\d{2}$/.test(last);
  const isNum = /^\d{1,2}$/.test(last);
  const goalWords = goal.split("-").filter((w) => !/^(19|20)\d{2}$/.test(w) && w.length > 2);
  const good = paths.filter((p) => {
    const slug = p.split("/").pop().toLowerCase();
    if (slug === goal) return true;
    if (isNum) return new RegExp("(^|-)(" + last + ")(-|$)").test(slug);
    let pos = -1;
    for (const w of goalWords) {
      pos = slug.indexOf(w, pos + 1);
      if (pos === -1) return false;
    }
    return true;
  });
  if (!good.length) throw new Error("لا نتيجة في أكوام");
  u = good[0];
  return { host: "akwam", name: "أكوام", links };
}

async function fetchViaJina(url) {
  try {
    const r = await fetch("https://r.jina.ai/" + url, {
      headers: { "X-Return-Format": "html", "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) return "";
    return await r.text();
  } catch {
    return "";
  }
}

async function findMirrorMovieUrl(origin, title, year) {
  const base = await scanForWords(origin, title, year);
  return base;
}

async function scanForWords(origin, title, year) {
  const STOP = new Set(["of", "the", "a", "an", "and", "in", "el", "al", "fe", "في", "ال", "من", "لي"]);
  const words = String(title || "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
  if (year) words.push(year);
  if (!words.length) return { why: "عنوان فارغ" };
  const slugRe = new RegExp(words.join("[\\s_-]+"), "i");
  const lenientRe = new RegExp("^" + words[0] + "[\\s_-]+(?:[^\\s_-]+[\\s_-]+){0,3}" + words[words.length - 1] + "(?:[\\s_-]|$)", "i");
  const unit = (d) => decodeURIComponent(d).split(/[\s_-]+/).map((t) => t.toLowerCase());
  const matchFn = (dec) => {
    const toks = unit(dec);
    const all = words.every((w) => toks.includes(w.toLowerCase()));
    if (all) return "strict";
    if (toks.includes(words[0].toLowerCase()) && toks.includes(words[words.length - 1].toLowerCase())) return "lenient";
    return "";
  };
  const cached = sitemapCache.get(origin);
  if (!cached || Date.now() - cached.ts > SITEMAP_MS) {
    let files = [];
    for (const attempt of [1, 2, 3]) {
      try {
        const si = await fetch(origin + "/sitemap_index.xml", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
        if (si.ok) {
          const index = await si.text();
          files = [...index.matchAll(/<loc>([^<]+?\.xml)<\/loc>/g)]
            .map((m) => m[1])
            .filter((u) => /movies-sitemap\d+\.xml$|dubbed-movies|asian-movies|anime-movies/.test(u))
            .slice(0, 15);
          break;
        }
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      } catch {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    if (!files.length) {
      for (let i = 1; i <= 15; i++) files.push(origin + "/movies-sitemap" + i + ".xml");
      files.push(origin + "/dubbed-movies-sitemap.xml");
      files.push(origin + "/anime-movies-sitemap.xml");
    }
    if (!files.length) return { why: "index فشل" };
    sitemapCache.set(origin, { ts: Date.now(), files, bodies: new Map() });
  }
  const box = sitemapCache.get(origin);
  const started = Date.now();
  const hits = [];
  let bodiesOk = 0;
  let samples = [];
  for (let i = 0; i < box.files.length; i += 4) {
    if (Date.now() - started > 30000) break;
    const chunk = box.files.slice(i, i + 4);
    const chunkTexts = await Promise.all(
      chunk.map(async (f) => {
        if (box.bodies.has(f)) { bodiesOk++; return box.bodies.get(f); }
        try {
          const r = await fetch(f, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
          if (!r.ok) {
            await new Promise((r2) => setTimeout(r2, 3000));
            try {
              const r2 = await fetch(f, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
              if (r2.ok) { const t2 = await r2.text(); bodiesOk++; box.bodies.set(f, t2); return t2; }
            } catch { /* ثم jina */ }
            return fetchViaJina(f).then((t) => (t ? (bodiesOk++, box.bodies.set(f, t), t) : ""));
          }
          const t = await r.text();
          bodiesOk++;
          box.bodies.set(f, t);
          return t;
        } catch {
          return "";
        }
      })
    );
    for (const t of chunkTexts) {
      const locs = [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).concat(
        [...t.matchAll(/<a[^>]+href="([^"]+)"/g)].map((m) => m[1])
      ).filter((u) => /^https?:/.test(u));
      for (const u of new Set(locs)) {
        if (samples.length < 6) samples.push(decodeURIComponent(u.split("/").pop()));
        const dec = decodeURIComponent(u).split("/").pop();
        const kind = matchFn(dec);
        if (!kind) continue;
        const ym = dec.match(/(?:^|[\s_-])(1[89]\d\d|20\d\d)(?:[\s_-]|$)/);
        hits.push({ url: u, strict: kind === "strict", year: ym ? +ym[1] : 0 });
      }
    }
  }
  hits.sort((a, b) => (b.strict - a.strict) || (b.year - a.year) || 0);
  if (hits.length) return { url: hits[0].url };
  const restHit = await restMovieScan(origin, words);
  if (restHit) return { url: restHit };
  const dbg = { words, samples, hitCount: hits.length };
  const noYearWords = words.filter((w) => !/^\d{4}$/.test(w));
  if (noYearWords.length !== words.length) {
    const alt = await scanForWords(origin, noYearWords.join(" "), "");
    if (alt && alt.url) return alt;
  }
  return { why: bodiesOk ? "لا تطابق (" + bodiesOk + "/" + box.files.length + ")" : "الملفات محجوبة", dbg };
}

async function restMovieScan(origin, words) {
  const key = origin + "|" + words.join(" ");
  if (restScanCache.has(key) && Date.now() - restScanCache.get(key).ts < 6 * 3600 * 1000) {
    const c = restScanCache.get(key);
    return c.url || null;
  }
  const matchFn = (dec) => {
    const toks = decodeURIComponent(dec).split(/[\s_-]+/).map((t) => t.toLowerCase());
    const all = words.every((w) => toks.includes(w.toLowerCase()));
    if (all) return "strict";
    if (toks.includes(words[0].toLowerCase()) && toks.includes(words[words.length - 1].toLowerCase())) return "lenient";
    return "";
  };
  const started = Date.now();
  const hits = [];
  for (let p = 1; p <= 40; p++) {
    if (Date.now() - started > 35000) break;
    try {
      const r = await fetch(origin + "/wp-json/wp/v2/tvepisodes?_fields=slug&orderby=slug&order=asc&per_page=100&page=" + p, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(12000),
      });
      if (!r.ok) break;
      const arr = await r.json();
      if (!Array.isArray(arr) || !arr.length) break;
      for (const it of arr) {
        const dec = decodeURIComponent(it.slug || "");
        const kind = matchFn(dec);
        if (!kind) continue;
        const ym = dec.match(/(?:^|[\s_-])(1[89]\d\d|20\d\d)(?:[\s_-]|$)/);
        hits.push({ url: origin + "/movies/" + it.slug + "/", strict: kind === "strict", year: ym ? +ym[1] : 0 });
      }
      if (hits.length) break;
    } catch {
      break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  hits.sort((a, b) => (b.strict - a.strict) || (b.year - a.year) || 0);
  const url = hits.length ? hits[0].url : null;
  restScanCache.set(key, { ts: Date.now(), url });
  return url;
}

const vm = require("vm");

async function execPlayerScript(vpHtml) {
  const scripts = [...vpHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const cand = scripts.find((s) => /jwplayer/.test(s)) || scripts.find((s) => /m3u8/.test(s));
  if (!cand) return [];
  const captured = [];
  const noop = () => {};
  const playerStub = () =>
    new Proxy(
      {},
      {
        get: (t, p) =>
          p === "setup"
            ? (cfg) => {
                const f = cfg.file || (cfg.sources && cfg.sources[0] && cfg.sources[0].file) || (cfg.playlist && cfg.playlist[0] && cfg.playlist[0].sources && cfg.playlist[0].sources[0] && cfg.playlist[0].sources[0].file);
                if (f) captured.push(f);
              }
            : noop,
      }
    );
  const sandbox = {
    jwplayer: playerStub,
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ setAttribute: noop, style: {}, appendChild: noop, remove: noop }),
      readyState: "complete",
      addEventListener: noop,
      cookie: "",
    },
    navigator: { userAgent: UA, language: "ar", platform: "Win32" },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    sessionStorage: { getItem: () => null, setItem: noop },
    Cookies: { get: () => undefined },
    $: playerStub,
    jQuery: playerStub,
    console: { log: noop, warn: noop, error: noop },
    setTimeout: noop,
    clearTimeout: noop,
  };
  sandbox.window = sandbox;
  try {
    vm.createContext(sandbox);
    vm.runInContext(cand, sandbox, { timeout: 6000 });
  } catch {
    /* اكتمل الالتقاط أو لا */
  }
  return [...new Set(captured)];
}

async function extractMirrorServer(site, title, movieId) {
  const q = String(title || "").trim();
  if (!q) throw new Error("بلا عنوان");
  const origins = [site];
  if (SITE !== site) origins.push(SITE);
  for (const o of ["https://web81318x.faselhdx.life", "https://web81212x.faselhdx.life", "https://web81118x.faselhdx.life", "https://web8818x.faselhdx.life", "https://www.fasel-hd.cam"]) {
    if (o !== site && !origins.includes(o)) origins.push(o);
  }
  let lastErr = "";
  for (const origin of origins) {
    try {
      let pageUrl = null;
      try {
        const sr = await fetch(origin + "/?s=" + encodeURIComponent(q), { headers: HEADERS, signal: AbortSignal.timeout(12000) });
        if (sr.ok) {
          const text = await sr.text();
          const links = [...new Set([...text.matchAll(/href="([^"]*\/movies\/[^"]*)"/g)].map((m) => m[1].split("&")[0]))];
          if (links.length) pageUrl = links[0].startsWith("http") ? links[0] : origin + links[0];
        }
      } catch { /* جرّب الاستدلال */ }
      if (!pageUrl) {
        try {
          const r = await fetch(origin + "/?rest_route=/wp/v2/search&search=" + encodeURIComponent(q) + "&subtype=tvepisodes&type=tvepisodes", { headers: HEADERS, signal: AbortSignal.timeout(12000) });
          if (r.ok) {
            const j = await r.json().catch(() => []);
            const hits = (Array.isArray(j) ? j : []).filter((x) => /movies\//.test(x.url || ""));
            if (hits.length) pageUrl = hits[0].url;
          }
        } catch { /* جرّب خريطة الموقع */ }
      }
      if (!pageUrl) pageUrl = await findMirrorMovieUrl(origin, q, await movieYear(movieId, q));
      if (!pageUrl || pageUrl.why) {
        lastErr = "لا نتيجة في " + origin + (pageUrl && pageUrl.why ? " (" + pageUrl.why + ")" : "") + (pageUrl && pageUrl.dbg ? " DBG:" + JSON.stringify(pageUrl.dbg).slice(0, 500) : "");
        continue;
      }
      if (typeof pageUrl !== "string") pageUrl = pageUrl.url;
      const pageCands = [...new Set([
        pageUrl,
        pageUrl.replace("fasel-hd.cam", "web81318x.faselhdx.life"),
        pageUrl.replace("fasel-hd.cam", "web81118x.faselhdx.life"),
        pageUrl.replace("fasel-hd.cam", "web8818x.faselhdx.life"),
      ])];
      let mHtml = null;
      let tokM = null;
      for (const pu of pageCands) {
        try {
          const pm = await fetch(pu, { headers: { "User-Agent": UA, Referer: origin + "/" }, signal: AbortSignal.timeout(15000) });
          if (pm.ok) {
            mHtml = await pm.text();
            tokM = mHtml.match(/player_token=([A-Za-z0-9_\-\.]+)/);
            if (tokM) break;
          }
        } catch { /* جرّب النطاق التالي */ }
      }
      if (!tokM) {
        const jh = await fetchViaJina(pageUrl);
        tokM = jh.match(/player_token=([A-Za-z0-9_\-\.]+)/);
        if (tokM) mHtml = jh;
      }
      if (!mHtml) { lastErr = "صفحة الفيلم محجوبة"; continue; }
      if (!tokM) { lastErr = "لا توكن في الصفحة"; continue; }
      let vpHtml = "";
      const vpUrl = origin + "/video_player?player_token=" + tokM[1];
      for (const attempt of [1, 2, 3]) {
        const vp = await fetch(vpUrl, {
          headers: { "User-Agent": UA, Referer: pageUrl },
          signal: AbortSignal.timeout(20000),
        });
        if (vp.ok) { vpHtml = await vp.text(); break; }
        await new Promise((r) => setTimeout(r, 2500 * attempt));
      }
      if (!vpHtml) vpHtml = await fetchViaJina(vpUrl);
      const urls = [...new Set([...(await execPlayerScript(vpHtml)), ...extractM3u8(vpHtml)])];
      if (!urls.length) { lastErr = "لا روابط في المشغل"; continue; }
      const entries = [];
      const seen = new Set();
      for (const u of urls) {
        const tag = u.includes("master") ? "auto" : u.includes("1080") ? "1080" : u.includes("720") ? "720" : u.includes("480") ? "480" : "360";
        if (seen.has(tag)) continue;
        seen.add(tag);
        const tok = makeToken(u, { "User-Agent": UA, Referer: origin + "/", Origin: origin });
        if (await verifyM3u8(resolveToken(tok), { Referer: origin + "/", Origin: origin })) {
          entries.push({ url: "/s/" + tok, tag, label: tag === "auto" ? "جودة تلقائية (master)" : tag + "p" });
        }
      }
      if (!entries.length) { lastErr = "لا روابط صالحة"; continue; }
      return { host: serverKey(site), name: serverName(site), links: entries, src: pageUrl };
    } catch (e) {
      lastErr = String((e && e.message) || e);
    }
  }
  throw new Error(lastErr || "فشل الاستخراج");
}

async function budgeted(items, ms) {
  const out = new Array(items.length);
  let done = 0;
  let settled = false;
  const finish = () => { if (!settled) { settled = true; } };
  const t = setTimeout(finish, ms);
  await new Promise((res) => {
    items.forEach((p, i) => {
      Promise.resolve(p)
        .then((v) => { out[i] = { status: "fulfilled", value: v }; if (++done === items.length) { clearTimeout(t); settled = true; res(); } })
        .catch((e) => { out[i] = { status: "rejected", reason: e }; if (++done === items.length) { clearTimeout(t); settled = true; res(); } });
    });
    const poll = setInterval(() => { if (settled) { clearInterval(poll); res(); } }, 40);
  });
  for (let i = 0; i < items.length; i++) if (!out[i]) out[i] = { status: "rejected", reason: new Error("بطيء") };
  return out;
}

async function siteFromTitle(title, movieId) {
  const siteLinks = await siteSearch(title);
  const pageUrl = siteLinks[0] || SITE + "/?p=" + movieId;
  const m3u8s = await extractFromPage(pageUrl);
  if (!m3u8s.length) throw new Error("لا روابط في الصفحة");
  let links = [];
  for (const l of buildLinks(m3u8s)) {
    const tok = l.url.split("/").pop();
    const ok = await Promise.race([
      verifyM3u8(resolveToken(tok)).then(Boolean).catch(() => false),
      new Promise((r) => setTimeout(() => r(false), 3500)),
    ]);
    if (ok) links.push(l);
    if (links.length >= 2) break;
  }
  if (!links.length) links = buildLinks(m3u8s).slice(0, 3);
  return { host: serverKey(SITE), name: serverName(SITE), links };
}

async function getMovieLinks(movieId, title) {
  const slow = (ms, name) => new Promise((_, rej) => setTimeout(() => rej(new Error(name + " بطيء")), ms));
  const [siteRes, egRes, akwamRes, apiRes] = await budgeted(
    [
      Promise.resolve().then(() => siteFromTitle(title, movieId)),
      Promise.resolve().then(() => extractEgydeadServer(title)),
      Promise.resolve().then(() => akwamHandler(title)),
      Promise.race([extractApiLinks(movieId), slow(4500, "API")]),
    ],
    16000
  );
  const egVal = egRes.status === "fulfilled" ? egRes.value : { err: String((egRes.reason && egRes.reason.message) || egRes.reason) };
  const servers = [];
  const errs = [];
  if (apiRes.status === "fulfilled" && apiRes.value) {
    servers.push(...apiRes.value.servers);
    errs.push(...apiRes.value.errs);
  } else if (apiRes.status === "rejected") {
    errs.push("API: " + String((apiRes.reason && apiRes.reason.message) || apiRes.reason));
  }
  if (siteRes.status === "fulfilled" && siteRes.value) servers.push(siteRes.value);
  else if (siteRes.status === "rejected") errs.push("موقع فاصل: " + String((siteRes.reason && siteRes.reason.message) || siteRes.reason));
  if (egVal && !egVal.err) {
    servers.push(egVal);
    if (egVal.mixdropEmbed) servers.push({ host: "mixdrop", name: "مكس دروب (مباشر)", links: [{ url: "mixdrop://" + egVal.mixdropEmbed + "|" + encodeURIComponent(egVal.ref || ""), tag: "direct", label: "مباشر (يتحرك بسلاسة)" }] });
  } else if (egVal) errs.push("ايجي ديد: " + egVal.err);
  if (akwamRes.status === "fulfilled" && akwamRes.value && !akwamRes.value.err) servers.push(akwamRes.value);
  else if (akwamRes.status === "rejected") errs.push("أكوام: " + String((akwamRes.reason && akwamRes.reason.message) || akwamRes.reason));
  if (!servers.length) throw new Error("كل المصادر فشلت: " + errs.slice(0, 5).join(" | "));
  return { servers, errs };
}

async function mirrorHandler(movieId, title) {
  const c = mirrorCache.get(movieId);
  if (c && Date.now() - c.ts < MIRROR_MS) return c.server;
  const v = await extractMirrorServer(MIRROR, title, movieId);
  if (!v || v.err) throw new Error((v && v.err) || "لا روابط");
  mirrorCache.set(movieId, { ts: Date.now(), server: v });
  return v;
}

function rateLimited(ip) {
  const now = Date.now();
  const e = rl.get(ip) || { n: 0, ts: now };
  if (now - e.ts > 60000) { e.n = 0; e.ts = now; }
  e.n += 1;
  rl.set(ip, e);
  return e.n > RATE_MAX;
}

app.get("/", (req, res) => {
  res.set("Content-Type", "text/html; charset=utf-8").send(INDEX_HTML);
});

app.get("/api/search", async (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q) return res.json({ results: [] });
  if (!CODE) return res.status(500).json({ error: "FHD_CODE غير مضبوط في الإعدادات" });
  try {
    const { results, server } = await apiSearch(q);
    res.json({ results, server });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
});

const MERGE_ORDER = ["direct", "auto", "1080", "720", "480", "360"];

function mergeServers(servers) {
  const byTag = new Map();
  for (const sv of servers) {
    for (const l of sv.links) {
      const tag = l.tag || "auto";
      if (!byTag.has(tag)) byTag.set(tag, l);
    }
  }
  const links = MERGE_ORDER
    .filter((t) => byTag.has(t))
    .map((t) => byTag.get(t))
    .concat(
      [...byTag.entries()]
        .filter(([t]) => !MERGE_ORDER.includes(t))
        .sort((a, b) => (LINK_ORDER[a[0]] ?? 9) - (LINK_ORDER[b[0]] ?? 9))
        .map(([, l]) => l)
    );
  if (!links.length) return null;
  return { host: "merged", name: "جميع السيرفرات", links };
}

async function linksHandler(movieId, title) {
  const cached = cache.get(movieId);
  if (cached && Date.now() - cached.ts < CACHE_MS && cached.servers.length) return cached;
  const got = await getMovieLinks(movieId, title);
  const merged = mergeServers(got.servers);
  const boxServers = [];
  const eg = got.servers.find((s) => s.host === "egydead");
  const mir = got.servers.find((s) => s.host === serverKey(MIRROR));
  if (mir) boxServers.push(mir);
  if (merged) boxServers.push(merged);
  if (eg) boxServers.push(eg);
  const box = { ts: Date.now(), servers: boxServers, errs: got.errs || [] };
  if (process.env.EXTRACT_DEBUG) console.log("[watch] errs:", JSON.stringify(box.errs));
  cache.set(movieId, box);
  return box;
}

function watchJson(got) {
  return {
    servers: got.servers,
    links: got.servers[0] ? got.servers[0].links : [],
    server: got.servers[0] ? got.servers[0].name : "",
    errs: (got.errs || []).slice(0, 5)
  };
}

app.get(["/api/extract", "/api/watch"], async (req, res) => {
  const movieId = String(req.query.id || "");
  const title = String(req.query.title || "");
  if (!movieId) return res.status(400).json({ error: "id مطلوب" });
  const ip = (req.headers["x-forwarded-for"] || req.ip || "?").split(",")[0].trim();
  if (rateLimited(ip)) return res.status(429).json({ error: "تم إرسال طلبات كثيرة، انتظر دقيقة" });
  res.set("Cache-Control", "no-store, max-age=0");

  try {
    const got = await linksHandler(movieId, title);
    res.json(watchJson(got));
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
});

app.get("/api/mirror", async (req, res) => {
  const movieId = String(req.query.id || "");
  const title = String(req.query.title || "");
  if (!movieId) return res.status(400).json({ error: "id مطلوب" });
  const ip = (req.headers["x-forwarded-for"] || req.ip || "?").split(",")[0].trim();
  if (rateLimited(ip)) return res.status(429).json({ error: "تم إرسال طلبات كثيرة، انتظر دقيقة" });
  res.set("Cache-Control", "no-store, max-age=0");
  try {
    const server = await mirrorHandler(movieId, title);
    res.json({ server });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
});

app.get("/api/mixdrop", async (req, res) => {
  const embed = String(req.query.embed || "").slice(0, 300);
  const ref = String(req.query.ref || "").slice(0, 500);
  const ua = String(req.query.ua || "").slice(0, 300);
  let host;
  try { host = new URL(embed).hostname; } catch { host = ""; }
  if (!/mixdrop|miixdrop|miiixdrop/i.test(host)) return res.status(400).json({ error: "رابط غير صالح" });
  if (!/egydead/i.test(ref)) return res.status(400).json({ error: "مرجع غير صالح" });
  if (rateLimited((req.headers["x-forwarded-for"] || req.ip || "?").split(",")[0].trim())) return res.status(429).json({ error: "تم إرسال طلبات كثيرة، انتظر دقيقة" });
  res.set("Cache-Control", "no-store, max-age=0");
  try {
    const url = await extractMixdropWurl(embed, ref, ua || UA);
    if (!url) return res.status(404).json({ error: "مفيش فيديو في السيرفر ده" });
    const tok = makeToken(url, { "User-Agent": ua || UA, Referer: "https://mixdrop.top/" });
    res.json({ url: "/s/" + tok });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
});

app.get("/s/:token", async (req, res) => {
  const full = resolveTokenFull(req.params.token);
  if (!full) return res.status(404).end();
  const { url, headers } = full;
  const h0 = headers || {};
  const eg = h0._eg === 1 || h0._eg === "1";
  const tag = h0._tag;
  const width = parseInt(h0._w, 10) || 0;
  const ref = h0._ref;
  const ua = h0["User-Agent"] || UA;
  const hdrs = stripLang(h0["User-Agent"] || h0._embed || h0._eg ? { ...h0 } : { ...CDN_HEADERS });
  delete hdrs._embed;
  delete hdrs._tag;
  delete hdrs._eg;
  delete hdrs._ref;
  delete hdrs._w;
  try {
    let src = url;
    let fh = hdrs;
    if (eg) {
      const er = await fetch(src, { headers: { "User-Agent": ua, Referer: ref || src }, signal: AbortSignal.timeout(20000) });
      if (!er.ok) return res.status(502).end();
      const master = extractStmrubyMaster(await er.text());
      if (!master) return res.status(502).end();
      src = master;
      const origin = new URL(src).origin;
      fh = { "User-Agent": ua, Referer: origin + "/", Origin: origin };
    } else if (h0._embed) {
      const re = await resolveEmbed(src, { ua });
      if (!re.urls.length) return res.status(502).end();
      if (re.cookies) hdrs.Cookie = re.cookies;
      hdrs.Referer = src;
      src = re.urls[0];
    }
    let r = await fetch(src, { headers: fh, signal: AbortSignal.timeout(30000) });
    if (!r.ok) return res.status(502).end();
    const ct = r.headers.get("content-type") || "";
    let body;
    let ranged = false;
    const range = req.headers.range;
    if (range) {
      const rr = await fetch(src, { headers: { ...fh, Range: range }, signal: AbortSignal.timeout(60000) });
      if (rr.ok && rr.status === 206) {
        r = rr;
        ranged = true;
        res.status(206);
        const cr = r.headers.get("content-range");
        const cl = r.headers.get("content-length");
        if (cr) res.set("Content-Range", cr);
        if (cl) res.set("Content-Length", cl);
      }
    }
    body = ranged ? null : Buffer.from(await r.arrayBuffer());
    if (ranged) {
      res.set("Content-Type", String(r.url).includes(".ts") ? "video/mp2t" : ct || "application/octet-stream");
      res.set("Access-Control-Allow-Origin", "*");
      res.set("Cache-Control", "no-cache");
      res.set("Accept-Ranges", "bytes");
      const { Readable } = require("stream");
      return Readable.fromWeb(r.body).pipe(res);
    }
    const isPlaylist = body.subarray(0, 7).toString() === "#EXTM3U" || String(r.url).includes("m3u8") || ct.includes("mpegurl") || ct.includes("playlist");
    if (isPlaylist) {
      let text = body.toString("utf8");
      if (text.includes("#EXT-X-STREAM-INF")) {
        const picked = pickVariant(text, r.url, tag, width);
        if (picked) {
          const vr = await fetch(picked.url, { headers: fh, signal: AbortSignal.timeout(30000) });
          if (!vr.ok) return res.status(502).end();
          r = vr;
          text = Buffer.from(await vr.arrayBuffer()).toString("utf8");
        }
      }
      const origin = new URL(r.url).origin;
      const segHdrs = { "User-Agent": ua, Referer: origin + "/", Origin: origin };
      if (hdrs.Cookie) segHdrs.Cookie = hdrs.Cookie;
      const lines = text.split(/\r?\n/).map((line) => {
        if (line.startsWith("#") || !line.trim()) return line;
        const abs = new URL(line.trim(), r.url).toString();
        return "/s/" + makeToken(abs, segHdrs);
      });
      res.set("Content-Type", "application/vnd.apple.mpegurl");
      res.set("Access-Control-Allow-Origin", "*");
      res.set("Cache-Control", "no-cache");
      return res.send(lines.join("\n"));
    }
    res.set("Content-Type", String(r.url).includes(".ts") ? "video/mp2t" : ct || "application/octet-stream");
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Cache-Control", "no-cache");
    return res.send(body);
  } catch (e) {
    return res.status(502).end();
  }
});

app.get("/watch", (req, res) => {
  const clean = (s, len) => String(s || "").replace(/[<>"'`]/g, "").slice(0, len || 600);
  const title = clean(req.query.title, 200) || "فيلم";
  const movieId = String(req.query.id || "");
  const poster = clean(req.query.poster, 500);
  const year = clean(req.query.year, 10);
  const rating = clean(req.query.rating, 10);
  const overview = clean(req.query.overview, 800);
  const cached = cache.get(movieId);
  const init = cached && Date.now() - cached.ts < CACHE_MS && cached.servers.length
    ? JSON.stringify(cached.servers)
    : "null";
  res.set("Cache-Control", "no-store, max-age=0");
  res.set("Content-Type", "text/html; charset=utf-8").send(
    WATCH_HTML
      .replace("{{title}}", title.replace(/</g, "&lt;"))
      .replace("{{titleJson}}", JSON.stringify(title))
      .replace("{{vidJson}}", JSON.stringify(movieId))
      .replace("{{init}}", init)
      .replace("{{posterJson}}", JSON.stringify(poster))
      .replace("{{yearJson}}", JSON.stringify(year))
      .replace("{{ratingJson}}", JSON.stringify(rating))
      .replace("{{overviewJson}}", JSON.stringify(overview))
  );
});

module.exports = app;
