# AGENTS.md — إرشادات الوكلاء (7esen-hd)

> موجز عملي للوكلاء المستقبليين. التفاصيل المعمارية في `docs/ARCHITECTURE.md`، الاختبارات في `docs/TESTING.md`، وسجل الحقائق في `docs/AUDIT.md`. آخر تحديث: 2026-08-16 (W5-D).

## 0) الأمان الأساسي للنطاقات

| المنطقة | من يلمسها |
|---|---|
| `docs/` + `AGENTS.md` + `README.md` (تعديل متحفظ) | وكيل التوثيق (W5-D) |
| `api/index.js` | وكيل الـ API/الإنتاج فقط |
| `lib/` (tokens, extractor, cache) | وكيل الوحدات فقط |
| `templates/` | وكيل الواجهات فقط |
| `tests/` | وكيل الاختبارات فقط |
| `vercel.json`, `public/`, `.env*`, `PRODUCT.md` | حسب موجة محددة — لا تلمس بلا إذن |

قاعدة عامة: لا وكيل يعدّل خارج منطقته؛ إن احتاج تغييرًا في منطقة أخرى يوثّقه في `docs/AUDIT.md` ويعرضه على مسؤول الموجة.

## 1) كيف تتحقق من عملك (إلزامي قبل أن تعلن "تم")

```
node --check api/index.js         # ولمس أي ملف lib/* عدّلته
node tests/run-all.js             # من جذر المشروع؛ المطلوب: 0 failed (الـ skips مسموحة وموثقة)
```

- Smoke محلي: لا يوجد `srv.js`/`test_server.js` في الشجرة الحالية — إن وجد من قبل فقد أُزيل؛ البنية القياسية للتجربة المحلية هي `http.createServer(app)` كما تفعل `tests/test-proxy-mock.js` و`tests/test-health.js`.
- النتيجة المرجعية وقت الكتابة (2026-11-22): 171 passed / 1 failed (`test-oscartv` حي 403 من المصدر الخارجي) / 1 skipped — أي فشل إضافي يُعد خللًا في العمل الحالي.
- `node --check` يفحص النحو فقط — ولا يكشف ReferenceErrors زمن التشغيل (مثال حي في AUDIT §1-1): أي متغير يُرجع في return بلا إعلان في النطاق = انفجار عند التنفيذ.

## 2) ما يُحظر لمسه (مقفول بالاختبارات أو بالعقد)

- **تصديرات lib/ التي يستوردها api/index.js** — لا تحذف ولا تعيد تسمية:
  - من `lib/tokens.js`: `makeToken, resolveToken, resolveTokenFull` (معها `tokenInfo, randomString, makeTokenWithExpiry, makeLegacyToken` تحميها test-tokens).
  - من `lib/extractor.js`: `extractFromPage, fetchEgydeadPage, resolvePlayerM3u8, extractFromEgydeadHtml, findMixdropEmbedInHtml, extractStmrubyMaster, extractM3u8, extractMixdropWurl` — وكل دوالها الـ 24 مغطاة بـ test-extract.
  - `lib/cache.js` غير مستوردة بعد (AUDIT §1-2) — «جاهزة بلا ممّن».
- **شكل وأسماء الـ placeholders في watch.html** — 8 بالضبط: `title, titleJson, vidJson, init, posterJson, yearJson, ratingJson, overviewJson` بصيغة `{{...}}` — ومطابقة أسماء الاستبدال في api/index.js مقفولة بـ test-templates.
- **`vercel.json` rewrites**: `/ , /api/(.*), /s/(.*), /watch, /404` كلها إلى `/api/index`؛ لا مسار مضاف بلا تحديث موازٍ.
- **`module.exports = app`** في نهاية api/index.js — لا توجد app.listen؛ أي إضافة listen تفسد عقد Vercel والاختبارات.
- `tests/run-all.js` بترتيب SUITE المنطقي المعلن في الملف.

## 3) نمط الكود

- **لا تعليقات جديدة** (القاعدة المعلنة للموجة الحالية). التعليقات الموجودة عربية أصلية — لا تترجمها ولا تضيف إنجليزية فوقها.
- عَلامات الواجهة والنصوص العربية أصلية وتُحفظ كما هي ("طلبات كثيرة — حاول بعد ثانية"… إلخ).
- JavaScript خالص بلا dependencies جديدة (الاعتماديات الحالية فقط: `express@4.21.2`, `jsdom@24.1.3` في package.json) — اتفق مع مسؤول الموجة قبل أي إضافة.
- أسماء السيرفرات العربية عبر `SERVER_NAMES` — عند إضافة سيرفر جديد أضِف اسمه في الخريطة (ناقصة حاليًا لـ web8818x/web81318x — AUDIT §2-7).
- حذار: دوال extractor تلوّث `global.*` (AUDIT §2-6) — لا تبنِ فوق ذلك افتراضات التوازي.

## 4) خصوصيات التشغيل

- env المطلوبة إنتاجيًا: `FHD_CODE` (تبدأ فارغة — بدونه `/api/search` يرد 500)، و`TOKEN_SECRET` يُفضَّل ضبطه (وهناك fallback ثابت "7esen-secret" في tokens.js — AUDIT §2-8). الأخرى اختيارية بقيم افتراضية موثقة في ARCHITECTURE §3.
- `EXTRACT_DEBUG=1` للوغ الداخلي (يطبع داخل function).
- الـ env تُقرأ عند تحميل الوحدة — أي تغيير env يتطلب إعادة تشغيل/نشر؛ لا توجد قراءة ديناميكية.
- بيئة العمل **حية**: ملفات قد تتعدّل من موجات أخرى أثناء عملك — أعد قراءة قبل التحرير ولا تعتمد أرقام أسطر ثابتة (مثال: `api/index.js:1136` في تعليق قديم، والمسار عند 1146).
- كل الأخطاء JSON موحّد `{error, status}`؛ 429 مع `Retry-After`؛ الوزن الثقيل `/api/search`=3؛ `/api/health` وزن 0؛ `/s/:token` بلا وزن (توكنات مؤقتة).

## 5) التوثيق

- أي حقيقة جديدة (سلوك، ثغرة، تغيّر) تُسجَّل في `docs/AUDIT.md` — لا تُترك داخل تعليقات الكود.
- التغييرات المعمارية تُمَرَّر على `docs/ARCHITECTURE.md` في نفس الموجة.
- تغيير سلوك يخالف توقع اختبار = إما أن الاختبار يُحدَّث بتوثيق السبب أو أن الكود يُعاير؛ لا تلاعب بالاختبار ليمر.

## 6) الوكلاء المتاحون (`.opencode/agent/`)

التقسيم داخلي حسب الأنظمة لا حسب المجلدات: كل وكيل يملك مسارًا كاملًا من الطلب إلى النتيجة.

| الوكيل | النظام الداخلي | الملفات/الدوال |
|---|---|---|
| `sources` | محولات المصادر والبحث المجمّع | `lib/egyfilm|genral|oscartv.js` + `apiSearch, siteSearch, akwamSearch, searchRankResults, SERVER_NAMES` |
| `links` | من معرّف الفيلم إلى روابط تعمل | `lib/extractor.js` + `linksHandler, mergeServers, extract*Server, akwamHandler, mirror scan` |
| `stream` | الوسيط `/s/:token` والتوكنات | `lib/tokens.js`, `lib/cache.js`, `servePlaylist`, توكنات الـ segments |
| `web` | الصفحات والقوالب | `templates/**`, `public/**`, هاندلرات `/`, `/watch`, `/404` |
| `platform` | النشر والحدود والحماية | `vercel.json`, `/api/health`, `rateLimit`, catch-all, عقد env |
| `tests` | الاختبارات | `tests/**` |
| `docs` | التوثيق | `docs/**`, `AGENTS.md`, `README.md` |
| `reviewer` | مراجعة فقط | لا يعدّل شيئًا |

`api/index.js` **ملف مشترك**: كل وكيل يعدّل دالته/قسمه فقط، بلا إعادة تنسيق أو نقل كود. تغيير عقد دالة يستخدمها وكيل آخر يُذكر كاعتماد متقاطع في التقرير. `reviewer` يشغّل الاختبارات ويصدر حكمًا ولا يصلح شيئًا.