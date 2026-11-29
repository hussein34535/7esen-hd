# 7esen HD — دليل الاختبارات (TESTING.md)

> إعداد: الوكيل W5-D — 2026-08-16. الحقائق مبنية على فحص فعلي للملفات وتشغيل حي (`node tests/run-all.js` → **140 passed, 0 failed, 1 skipped**).

## 1) التشغيل

من جذر المشروع (`E:\7esen-hd`)، Node فقط بلا اعتماد إضافي (كل الاختبارات محلية/بلا شبكة خارجية):

```
node tests/run-all.js
```

- يدير **SUITE** — ترتيب منطقي مقصود (رُصد في `run-all.js:4`): `test-normalize, test-search-http, test-tokens, test-proxy-mock, test-extract, test-cache, test-cache2, test-templates, test-health`.
- **9 ملفات الآن** (كانت 8 قبل إضافة `test-health` أثناء الموجة الحالية — راجع AUDIT §"بيئة حيّة"; `tests/README.md` لا يزال يوثّق 8 — نصّ قديم).
- كل ملف يصدر `run()` async تعيد `{ name, cases: [...] }`؛ وكل حالة `{ pass: boolean, detail }` أو `{ skip: true, detail }`.
- الإخراج: سطر لكل حالة `[PASS]/[FAIL]/[SKIP] <name> — <detail>` ثم `SUMMARY: X passed, Y failed, Z skipped` وسطر `skipped: N` إن وُجدت.
- **كود الخروج**: `1` عند وجود أي FAIL (و0 غير ذلك)؛ الـ skips لا تؤثر.
- التشغيل الفردي: `node tests/test-<name>.js` يعمل **فقط** للملفات التي تحوي غلاف `if (require.main === module)` — فعليًا: `test-tokens.js` و`test-cache.js` فقط. باقي الملفات (normalize/search-http/proxy-mock/extract/cache2/templates/health) تصدر `run()` فحسب — تشغيلها منفردة لن يُنفّذ شيئًا؛ المسار المعتمد هو `run-all.js` (وهذا خلاف ما يوحي به `tests/README.md` القائل "يمكن تشغيل أي ملف منفردًا").

## 2) معنى skip

- الحالة تُكتب `{ skip: true, detail: "(S) خارج Scope: <السبب> — <التفصيل>" }`.
- تُعدّ skip: **لا تمرير ولا فشل** — تُطبع `[SKIP]` وتُحصى في خط `skipped:`.
- الغرض: لا FAIL كاذب لشيء خارج نطاق الموجة (دالة غير مصدَّرة، مسار يتطلب شبكة).
- المثال الحي: `test-proxy-mock` يسجّل skip موثّقًا — **"لا دالة proxy مصدرة"**: `api/index.js` يصدّر كائن Express app فقط، ومعالج `/s/:token` مضمّن في تعريف المسار (كان يُشار إليه بسطر 1136 في تعليق الاختبار؛ **الرقم الفعلي اليوم 1146** — أرقام الأسطر في تعليقات الاختبارات تتقادم) وليس دالة قابلة للاستيراد، فبدل فشل كاذب تُغطَّى المسارات الحتمية (404) وتُحاكى منطق التوكنات.

## 3) اختبارات placeholders — test-templates.js

الآلية الفعلية (من الكود، 90 سطرًا):

1. يقرأ القالبين من `templates/` ويفحص الافتتاحية `<!DOCTYPE html>`.
2. يستخرج كل `{{...}}` — يتوقع **بالضبط 8** في watch.html بأسماء: `init, overviewJson, posterJson, ratingJson, title, titleJson, vidJson, yearJson` — أي **نفس أسماء الاستبدال في api/index.js** (أي تغيير في جانبي الاستبدال يكسر الاختبار — هذا هو القفل). وindex.html بلا placeholders.
3. **استبدال تجريبي**: يستبدل كل `{{...}}` بقيمة مرشحة من `["null", "[]", "0", "\"\"", "{}"]` حتى ينجح تحليل السكربت الداخلي.
4. **فحص النحو فقط، لا تنفيذ**: يجمع السكربتات inline (يستثني `src=` و`ld+json`) ويشغّل `new Function(s)` — SyntaxError فقط؛ لا يُنفَّذ الكود.
5. يتأكد: سكربت داخلي واحد، لا placeholder متبقٍّ، ومرجع `hls.js` من jsdelivr لم يُمس.

## 4) test-proxy-mock.js — المحاكاة المحلية

- يستورد `app` ويعمل **سيرفر http محلي** على `127.0.0.1` بمنفذ عشوائي: `http.createServer(app)` ثم طلبات `fetch` حقيقية — بلا أي شبكة خارجية.
- يغطي مسارين حتميين للمعالج الفعلي: `/s/<توكن معطوب>` و`/s/<توكن منتهٍ>` ⇒ 404 `رابط غير صالح`.
- يحاكي منطق `/s/` عبر `makeTokenWithExpiry`: +3600 (جيد ويُفك بوصف v3 ويحمل headers بعد sanitize)، −10 (منتهٍ ⇒ null)، 0 (يُرفض فورًا).
- **لا يزور** المسار الكامل بتوكن صالح — لأن المعالج سيجلب المصدر الخارجي (شبكة) — خارج Scope، موثّق.
- نفس نمط السيرفر المحلي يتبعه `test-health.js` (أحدث ملف إضافة): يفحص `/api/health` (200, `status:"ok"`, `ts` حيّ يونكس-ms, `version` = "1.0.0"، **8 طلبات متتابعة كلها 200 بوزن 0**)، و`GET /` (text/html)، ومسار غير معروف ⇒ 404 HTML.

## 5) خريطة الملفات

| الملف | ما يفحصه (مختصر) |
| --- | --- |
| `run-all.js` | نقطة الدخول؛ يسلسل الـ 9 والخلاصة وكود الخروج |
| `test-normalize.js` | `app.normalizeArabic` (تشكيل، همزات، ة→ه، null-safe) و`app.searchRankResults` (tier والإرجاع كما هو عند لا-تطابق) |
| `test-search-http.js` | صفات ترتيب البحث (tier 3/2/1، سنة تنازليًا، سنة من release_date، soft matching مختلط، كلمات رقمية بحدود) بلا شبكة |
| `test-tokens.js` | كل دوال tokens (v3 + v1/v2 legacy، sanitizeHeaders، عبث، انتهاء) |
| `test-proxy-mock.js` | محاكاة منطق `/s/` (توكنات + مسارات 404 الحتمية) + skip موثق |
| `test-extract.js` | **كل دوال lib/extractor.js الـ 24** بدُمى HTML مضمّنة و fetch stub (بلا شبكة) |
| `test-cache.js` | `createCache` (get/set/del/ttl/LRU/keys/clear) و`withInflight` (مشاركة، فشل، تنظيف) |
| `test-cache2.js` | تكميلات cache (ttl≤0 بلا انتهاء، عزل المفاتيح، nesting عمق 2، عزل بين النسخ) |
| `test-templates.js` | placeholders + new Function (نحو فقط) |
| `test-health.js` | `/api/health` وزن 0 + `/` + 404 (سيرفر محلي؛ أُضيف في الموجة الحالية) |

ملاحظة: `test-extract` و`test-cache*` تختبر الوحدات مباشرة؛ الاختبارات **تقرأ ملفات المشروع فقط** ولا تعدّل شيئًا خارج `tests/`.

## 6) قاعدة ذهبية

التوقعات في الاختبارات مبنية على **سلوك التنفيذ الفعلي** (موثّق في الـ details) — لا قيم مفرضة؛ إن غيّر كود لاحق سلوكًا مقصودًا، العبث بالاختبار كي "يمر" ممنوع — بدّل التوثيق في `docs/` أولًا.