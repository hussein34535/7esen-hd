# 7esen HD — التوثيق المعماري (ARCHITECTURE.md)

> إعداد: الوكيل W5-D (مدقق الجودة) — تدقيق قراءة-فقط في 2026-08-16 ~04:45 (بتوقيت الملفات).
> ملاحظة حيوية: المشروع كان **قيد تعديل متزامن** أثناء التدقيق (شاهد docs/AUDIT.md §"بيئة حيّة") — الأسطر المرجعية أدناه صحيحة لحظة التدقيق وقد تنزاح.

## 0) مدخل الطلب (Entry)

`vercel.json` (كما رُصدت 04:42، 2137 بايت):

- **rewrites** — كلها تصب في نقطة واحدة `api/index.js`:
  - `/` → `/api/index`
  - `/api/(.*)` → `/api/index` (يغطي `/api/search`, `/api/extract`, `/api/watch`, `/api/mirror`, `/api/mixdrop`, `/api/health`)
  - `/s/(.*)` → `/api/index` (وسيط البث)
  - `/watch` → `/api/index`
  - `/404` → `/api/index` (أُضيف أثناء الموجة الحالية)
- **functions**: `api/index.js` → `maxDuration: 300` ثانية.
- **headers**: أمان عام `/(.*)` (nosniff, SAMEORIGIN, Referrer-Policy, Permissions-Policy, COOP, CORP) + تخصيصات لـ `/s/(.*)` (CORS عام، `Range, If-None-Match` مسمّح) و`/api/search` (Cache-Control `s-maxage=60, max-age=10`) وملفات public الثابتة.

## 1) ما الذي يصدّره api/index.js فعليًا (وليس ما قد تظن)

الحقيقة المرصودة (أُعيد فحصها تجريبيًا):

- **`module.exports = app` فقط** — السطر الأخير (كان 1298 وقت التدقيق).
- **لا يوجد `app.listen` إطلاقًا** — ولا حتى `require.main === module` شرطيّ. (المعطى في مهمة التوثيق "قد يكون app.listen مشروطًا" — **غير صحيح**؛ لا يوجد أي إصغاء في الملف).
- النتيجة العملية: Vercel Node runtime يستقبل كائن Express app نفسه كمعالج (Express app دالة `(req, res)` قابلة للنداء)، والمنتج الفعلي الوحيد هو الـ rewrites أعلاه + التصدير.
- للاختبار المحلي لا يُستعمل `test_server.js` (غير موجود في الشجرة — انظر AUDIT §5) بل يُبنى سيرفر محلي من `app` مباشرة: `http.createServer(app)` كما تفعل `tests/test-proxy-mock.js` و`tests/test-health.js`.
- المرفقات الاختبارية على كائن app (للاختبارات فقط): `app.normalizeArabic` و`app.searchRankResults` (سطر 1285-1286). لا تُستخدم في أي مسار HTTP.

## 2) تدفق القوالب (Templates)

- تُقرأ ملفات HTML **مرة واحدة عند تحميل الوحدة** عبر `fs.readFileSync` بالمسار النسبي `__dirname + "/../templates/..."`:
  - `INDEX_HTML` (سطر 95) من `templates/index.html` — يُرسل **كما هو** في `GET /` (بلا استبدال؛ فُحص: لا placeholders إطلاقًا في index.html).
  - `WATCH_HTML` (سطر 98) من `templates/watch.html` — يُستبدل فيه في `GET /watch` (سطر ~1255) عبر سلسلة `.replace` حرفية.
  - `NOT_FOUND_HTML` من `public/404.html` (أُضيف مع الموجة الحالية؛ يُرسل في `GET /404` وفي catch-all `app.use` بلا مسار — كليهما 404 HTML).
- **Placeholders في watch.html — 8 فقط، أسماؤها مقفلة** (تطابق أسماء الاستبدال في api/index.js — يتحقق منها `tests/test-templates.js`):

  | placeholder | القيمة البديلة في `GET /watch` |
  |---|---|
  | `{{title}}` | العنوان منقى `[<>"'`]` و`<` تُستبدل `&lt;` — في `<title>` و`<h1>` |
  | `{{titleJson}}` | `JSON.stringify(title)` |
  | `{{vidJson}}` | `JSON.stringify(movieId)` |
  | `{{init}}` | `JSON.stringify(cached.servers)` إن وُجد كاش طازج (CACHE_MS) وإلا السلسلة `null` |
  | `{{posterJson}}` | poster منقى |
  | `{{yearJson}}` / `{{ratingJson}}` / `{{overviewJson}}` | year / rating / overview منقاة (أطوال مقصوصة: 200/500/10/10/800) |

- شكل القالب: `{{...}}` (أقواس معقوفة مزدوجة) — **لا يجوز تغيير شكلها أو أسمائها** (مقفلة بالاختبار).
- `watch.html` يستضيف hls.js من CDN: `https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js` (سطر 182، يتحقق منه الاختبار).

## 3) المتغيرات البيئية والثوابت الفعلية (فُحصت من السطر 6–25)

| الثابت | env | القيمة الافتراضية الفعلية في الكود |
|---|---|---|
| `CODE` | `FHD_CODE` | `""` — بدونه يعود `/api/search` بـ 500 "FHD_CODE غير مضبوط في الإعدادات" |
| `API` | `FHD_API` | `https://fashd.com/faselhd15/public/api/` |
| `BACKUPS` | `FHD_BACKUPS` | 8 واجهات مفصولة بفواصل (7odaeg, egybestantojdid, mycimaa, mycimajihedv20, wecima15, shahed15, mortadha, egybestantoo) — تُقسَّم وتُنقّى |
| `SITE` | `FHD_SITE` | `https://web8818x.faselhdx.life` |
| `EGYDEAD` | `EGYDEAD_SITE` | `https://tv10.egydead.live` |
| `MIRROR` | `FHD_MIRROR` | `https://web81318x.faselhdx.life` |
| `AKWAM` | `AKWAM_SITE` | `https://akwam.it` |
| `UA` | — | Chrome 137 ثابت + `Accept-Language: ar,en;q=0.9` |
| `APP_VERSION` | — | `"1.0.0"` مثبتة (تُعاد داخل `/api/health`) |
| `EXTRACT_DEBUG` | env | لوغ المساعدة (اختياري؛ يطبع سجلات داخلية) |

## 4) المصادر الأربعة للروابط (Sources)

جبل في `getMovieLinks(movieId, title)` بميزانية زمنية **16 ثانية** (`budgeted(...)`) وبالتزامن:

1. **موقع فاصل HD (SITE/MIRROR)** — `siteFromTitle`: بحث `/ ?s=` → ربط `/movies/...` أو استدلال `?p=<id>` → `extractFromPage` (مجرّد jsdom لصفحة `video_player?player_token=` ويشغّل سكربتات المشغل في DOM معزول — lib/extractor.js `extractM3u8`) → `buildLinks` يقدّر الجودة من اسم الرابط (master/1080/720/480/360) → تحقق `verifyM3u8` (بصمة `#EXTM3U` أول 7 بايتات) ويُبقي أول رابطين صالحين. الميرور مسار استدلالي آخر (`mirrorHandler` + `extractMirrorServer`) يسبر 5 نطاقات (web81318x, web81212x, web81118x, web8818x, fasel-hd.cam) بآليات: بحث WP (`/?rest_route=/wp/v2/search`)، خريطة موقع sitemaps، أو REST `tvepisodes` صفحة-بصفحة مع حد 35 ثانية.
2. **واجهات API list (API + 8 BACKUP)** — `apiSearch` (بحث `search/<q>/<CODE>`، فلترة `type=movie`، ترتيب عبر `searchRankResults`) و`apiDetail` (`media/detail/<id>/<CODE>`) مع **تسجيل ذاتي لـ token** (`getApiToken`: يرسل POST `register` ببريد مصنّع `<rand>@t.co` وكلمة مرور ثابتة، يُعاد عبر `boundedSet(tokCache, …)` حتى 50 مفتاحًا، ويُحاول مرتين). الرد يُفلتر: `videos` حيث `status === 1` وغير `downloadonly`، ثم كل embed يُمرر عبر `extractFromEmbed` (تحقق + تسمية عرضية من RESOLUTION)، تُدمج وتُرتَّب حسب `LINK_ORDER {auto,1080,720,480,360}` حتى 6 روابط.
3. **EgyptDead** — `extractEgydeadServer`: بحث `/?s=` → مستخرَج `href` بشرط `.egydead.live` ويستثني سيريز/فئات/ملفات — POST `View=1` لصفحة الفيلم → `extractFromEgydeadHtml`: قائمة سيرفرات `data-link` (StreamRuby/earnvids تفضَّل) → جلب embed واستخراج `master.m3u8` (فك packer عبر `unpackPacker` + `extractStmrubyMaster`) → عروض جودة من RESOLUTION حتى 4.
4. **أكوام** — `akwamSearch`/`akwamHandler` (بحث `/search?q=` → ربط `/movie/<id>/...` → مطابقة slug احتمالي سنة/كلمات). **⚠ ثغرة حرجة:** `akwamHandler` يرجع `{ host: "akwam", name: "أكوام", links }` لكن **`links` غير معرّف في النطاق** — لا إعلان داخل الدالة ولا على مستوى الوحدة (فحص آلي مؤكد) ⇒ `ReferenceError: links is not defined` عند كل نداء. والدالة الكاملة `extractAkwamLinks` (المخططة لجلب `<source src=...mp4>` من صفحة `/watch/...`) **معرّفة ولا تُستدعى** (فحص call sites). الخلاصة: مصدر أكوام **معطّل عمليًا** — يظهر كـ "أكوام: links is not defined" في قائمة errs (لا يُكسر الطلب إلا إذا فشلت باقي المصادر كلها).

`mergeServers` يدمج نتائج كل المصادر في "جميع السيرفرات" بترتيب `MERGE_ORDER = [direct, auto, 1080, 720, 480, 360]`.

## 5) التوكنات (lib/tokens.js — 109 سطرًا)

- الغلاف v3: `base64url( IV[12] | GCM Tag[16] | ciphertext )` بمفتاح `KEY = SHA-256(SECRET)` حيث `SECRET = TOKEN_SECRET || FHD_CODE || "7esen-secret"` (سطر 3 — **وقع في الأسفل: fallback ثابت معروف** في غياب الاثنين).
- الحمولة المشفرة: `{ u: url, e: unixSeconds, v: 3, h?: headers }` وإلا `{ u, v, h? }` للقديمة.
- **TTL الافتراضي = 3600 ثانية (ساعة)**؛ انتهاء الصلاحية يُطبَّق فقط لـ `v >= 3` (`resolveTokenFull`).
- `sanitizeHeaders` تجرّد: `host, content-length, transfer-encoding, connection, cookie` + أي قيمة فارغة/null — قبل التشفير.
- دوال مصدَّرة (مقفلة): `makeToken, resolveToken, resolveTokenFull, tokenInfo, randomString, makeTokenWithExpiry, makeLegacyToken` — تُعتمد في api/index.js: `makeToken, resolveToken, resolveTokenFull`.
- جيل التوكنات: `buildLinks` (`/s/<makeToken(url)>`)، `extractFromServer` (`/s/<makeToken(embed, headers)>`)، `extractEgydeadServer` (+ `_eg`, `_tag`, `_w`, `_ref`)، **وكل سطر segment** في قائمة التشغيل يُلَف في توكن جديد بترويسات `{UA, Referer: origin/, Origin: origin}` (+Cookie إن وُجد).
- في `GET /s/:token` (سطر 1146): فشل `resolveTokenFull` ⇒ 404 JSON `رابط غير صالح`؛ علامات داخلية `_eg` (استخراج master من stmruby على الطاير) و`_embed` (حل embed عبر `resolveEmbed`) و`_tag`/`_w` (اختيار النسخة من master) و`_ref`.

## 6) الكاش (Caching)

**حقيقة تدقيقية:** `lib/cache.js` (109 سطرًا: `createCache` — TTL قابلة للتخصيص + إقصاء LRU بسقف `maxKeys` وبالافتراضي 500/30د، و`withInflight` — مشاركة الوعد للطلبات المتزامنة) موجودة ومكتملة ومختبرة (`test-cache.js`, `test-cache2.js`) لكنها **غير مستوردة إطلاقًا في api/index.js** (فحص سطور الاستيراد 1–4). كل الكاش في الإنتاج **مضمّن inline** — خرائط Map داخل الجذر:

| الخريطة | الغرض | TTL | سقف LRU |
|---|---|---|---|
| `cache` (سطر 30) | نتائج الروابط الكاملة لكل فيلم | `CACHE_MS` = 1800 ثانية (30 د) | 300 |
| `inflight` | ربط الطلبات المتزامنة لنفس الفيلم | — (يُحذف في finally) | 200 |
| `rl` | حاويات الرافعات (rate) | — (تحديث مستمر) | 5000 |
| `tokCache` | توكنات الـ API الذاتية التسجيل | — حتى إقصاء | 50 |
| `detailCache` | تفاصيل الـ API لكل سيرفر | `DETAIL_MS` = 15 د | 500 |
| `sitemapCache` | قوائم خرائط المواقع للنطاقات | `SITEMAP_MS` = 30 د | 20 |
| `yearCache` | سنوات الأفلام | 24 ساعة | 500 |
| `restScanCache` | نتائج مسح REST للسلجات | 6 ساعات | 500 |
| `mirrorCache` | سيرفر الميرور لكل فيلم | `MIRROR_MS` = 30 د | 300 |
| `etagCache` | ETag للماستر في `/s/` | `ETAG_TTL_MS` = 60 ثانية | 500 |

نمط الإدراج الموحد: `boundedSet(map, key, value, cap)` — يجدّد الترتيب ويطرد الأقدم عند تجاوز السقف.

## 7) استراتيجية الأخطاء و Rate Limit

- كل الأخطاء JSON موحّد: `{ error: <نص عربي>, status: <كود> }`.
  - 400: `id مطلوب` (extract/watch/mirror) و`رابط غير صالح`/`مرجع غير صالح` (mixdrop).
  - 429: `طلبات كثيرة — حاول بعد ثانية` + ترويسة `Retry-After`.
  - 404: `رابط غير صالح` (/s/) أو صف 404.html للمسارات العشوائية و`GET /404`.
  - 416: `نطاق غير صالح` مع تمرير `Content-Range`.
  - 500: `FHD_CODE غير مضبوط` و`انتهت مهلة البحث` ورسائل السيرفرات.
  - 502: فشل جلب الوسائط/المصدر؛ كل المصادر فشلت.
- **Rate limit**: جرافة رمزية لكل IP (`x-forwarded-for` مقسّمة على أول فاصلة): سقف `RATE_CAP=10`، إعادة تعبئة 1 رمز/ثانية. الأوزان الفعلية:
  - `GET /` → 1
  - `GET /api/search` → **3** (الأثقل: ~3.3 استدعاء/ثانية تشبعيًا)
  - `GET /api/extract`, `/api/watch`, `/api/mirror`, `/api/mixdrop`, `/watch` → 2
  - `GET /api/health` → **0** (لا يستهلك ولا يرفض أبدًا)
  - `GET /s/:token` → **بلا وزن إطلاقًا** (غير محدود — الحماية فيه عبر صلاحية/انتهاء التوكن نفسه)
- ترويسات الحماية على البث: `no-cache` + `Access-Control-Allow-Origin: *` على كل ردود `/s/*`، و`Accept-Ranges: bytes`.

## 8) تدفق البث في `/s/:token` (تفصيل)

1. فك التوكن → 404 عند الفشل.
2. إن كان `_eg`: جلب الصفحة الأصلية، استخراج الماستر (`extractStmrubyMaster`)، إعادة بناء الترويسات بـ referer = أصل الماستر.
3. إن كان `_embed`: حل embed (`resolveEmbed`) وتحديث Cookie/Referer.
4. دعم `If-None-Match` → 304 من `etagCache` (بصلاحية 60 ثانية) لموفّر الطلعات المتكررة.
5. تمرير `Range`/`If-Range` للمصدر: 206 → **بث تدفقي** `Readable.fromWeb(r.body).pipe(res)` بترويسات المصدر الأربعة (Content-Type/Length/Range/Accept-Ranges).
6. ردود كاملة (200): إن كانت قائمة `#EXTM3U` (playlist):
   - master به `#EXT-X-STREAM-INF` → اختيار النسخة حسب `_tag`/`_w` ثم جلبها؛ خزن ETag.
   - كل سطر URI غير تعليقي يُحوَّل إلى `/s/<makeToken(abs, segHdrs)>` — **كل segment بتوكن منفصل**؛ الناتج `application/vnd.apple.mpegurl`.
   - وإلا mp4/ts يُعاد الجسم مباشرة (`video/mp2t` للـ .ts).
7. أخطاء الجلب كلها 502 `فشل الوسائط`.

## 9) المسارات الكاملة (10 تسجيلات — رصد 04:45)

`app.get("/")` · `app.get("/api/health")` · `app.get("/api/search")` · `app.get(["/api/extract","/api/watch"])` · `app.get("/api/mirror")` · `app.get("/api/mixdrop")` · `app.get("/s/:token")` (سطر 1146) · `app.get("/watch")` · `app.get("/404")` · `app.use(catch-all 404)` — ثم `module.exports = app` (سطر 1298).

## 10) ملاحظات تشغيلية

- `unhandledRejection` مُحصَّر في الجذر (سطر 29) حتى لا تًسقط سكربتات الإعلانات المرفوضة العملية.
- `lib/extractor.js` **يلوّث النطاق العام** (global.window/self/document/navigator/location/Cookies/jwplayer/$ في `extractM3u8` و`resolvePlayerM3u8`) — يعمل رغم ذلك، لكنه قابلة للكسر إذا اشتغل أكثر من مثيل في نفس العملية (راجع AUDIT §6).
- `SERVER_NAMES` خرائط الأسماء العربية للسيرفرات لا تضم الافتراضيين `web8818x` (SITE) ولا `web81318x` (MIRROR) — بل `web81118x` — فتظهر أسماؤهما كـ host خام عند العرض.
- Cold start على Vercel Hobby مقبول (بضع ثوانٍ)؛ كل الاستخراج بلا متصفح (jsdom + vm + regex).