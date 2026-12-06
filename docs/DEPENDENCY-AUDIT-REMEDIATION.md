# تحليل Dependency Audit لمعالجة TimeTasks 2.9.1

**تاريخ التحليل:** 2026-12-06  
**المستودع:** `abac332211-droid/time-tasks-app1`  
**فرع المعالجة:** `codex/2026-12-06-dependency-audit-remediation`  
**SHA المصدر الذي فُحص:** `004a92b4dccaa06ed262ea2c421e95feae9cf603`  
**بوابة التدقيق:** [GitHub Actions run 47644333971](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333971)  
**Artifact التقرير الكامل:** [npm-audit-004a92b4](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333971/artifacts/15985576935)  
**Digest للأثر:** `sha256:dc6cf8abcb94f1a8f82a0c50a845a2a535c19ac3751dc4ebdd265cd2926b284c`

## 1. النتيجة الفعلية من npm-audit.json

اُستخرج ملف `npm-audit.json` من Artifact المنشور للـSHA المحدد، وتم تحليل `metadata` وكامل عناصر `vulnerabilities` وحقول `via` و`range` و`nodes` و`fixAvailable`.

ملخص npm في التقرير:
- إجمالي سجلات الحزم المصابة: **6**.
- Critical: **2**، High: **1**، Moderate: **3**، Low: **0**.
- عدد Advisory records المفصلة في `via`: **30 GHSA** عبر أربع حزم تحمل advisories مباشرة.
- سجل `@capacitor/cli` تجميعي/انتقالي عبر `tar` و`rimraf`، وليس Advisory مستقلاً خامساً.
- سجل `rimraf` ناتج عن مسار `glob`، وليس Advisory مستقلاً إضافياً.
- التقرير يذكر 5 production و96 dev و100 total ضمن metadata؛ لذلك لا تُجمع هذه الخانات يدوياً باعتبارها فئات متنافية.

## 2. مسارات التبعية كما هي في package-lock.json

جميع الحزم الست المحددة في هذا التقرير عليها `dev: true` في ملف القفل على SHA المصدر، ولا تظهر كاعتماد تشغيل مباشر للتطبيق. هذا يقلل احتمال أن تكون شيفراتها موجودة في APK النهائي، لكنه لا يلغي مخاطر سلسلة البناء أو أوامر CLI أو معالجة ملفات القوالب.

المسارات المثبتة من manifests وlockfile:

| الحزمة المتأثرة | المسار |
|---|---|
| `@capacitor/cli@6.2.3` | اعتماد تطوير مباشر من جذر المشروع |
| `tar@6.2.1` | root devDependency → `@capacitor/cli` → `tar` |
| `rimraf@4.4.1` | root devDependency → `@capacitor/cli` → `rimraf` |
| `glob@9.3.5` | root devDependency → `@capacitor/cli` → `rimraf` → `glob` |
| `minimatch@8.0.7` | root devDependency → `@capacitor/cli` → `rimraf` → `glob` → `minimatch` |
| `cross-spawn@7.0.6` | root devDependency → `@capacitor/cli` → `@ionic/utils-subprocess@2.1.11` → `cross-spawn` |

## 3. Advisory inventory الكامل من تقرير SHA المصدر

### cross-spawn — الإصدار المقفل 7.0.6

| GHSA | CVE | النطاق المتأثر الوارد في التقرير | الإصلاح المنشور |
|---|---|---|---|
| [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | CVE-2026-137199 | `>=7.0.0 <7.1.0` | 7.1.0 |
| [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | CVE-2026-137198 | `>=7.0.4 <7.1.0` | 7.1.0 |
| [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) | CVE-2026-137197 | `>=7.0.0 <7.1.1` | 7.1.1 |

**المعالجة الممكنة:** استهداف 7.1.1 أو أحدث ضمن نطاق `@ionic/utils-subprocess@2.1.11` الذي يطلب `cross-spawn: ^7.0.3`. هذا تحديث داخل major 7 ويمكن أن يحل advisories الثلاثة دون ترقية Capacitor. يجب أن يؤكده lockfile جديد و`npm ci` وAudit لاحق؛ لم يجر تحديث القفل في هذا التحليل.

### glob — الإصدار المقفل 9.3.5

| GHSA | CVE | النطاق المتأثر | الإصلاح المنشور |
|---|---|---|---|
| [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | CVE-2026-118773 | `>=9.0.0 <13.0.7` وفق npm audit | 14.0.2 أو أحدث |
| [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | CVE-2026-144291 | `<=14.0.5` | 14.0.6 |

**الهدف الذي يغطي الاثنين:** `glob@14.0.6`. هذا Major jump من 9 إلى 14. المسار الحالي يأتي عبر `rimraf@4.4.1` الذي يطلب `glob ^9.2.0`؛ لا يسمح نطاقه بإصدار 14 دون تغيير rimraf أو override Major.

### minimatch — الإصدار المقفل 8.0.7

| GHSA | CVE | النطاق المتأثر | الإصلاح المنشور |
|---|---|---|---|
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | CVE-2026-118764 | `>=7.0.0 <11.0.1` | 11.0.1 |
| [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | CVE-2026-140006 | `>=7.4.0 <=11.0.7` | 11.0.8 |

**الهدف الذي ينبغي اعتماده بعد التحقق الحالي:** لا ينبغي التوقف عند 11.0.8؛ ظهر Advisory لاحق [GHSA-3924-r96c-gp9w / CVE-2026-141514](https://github.com/advisories/GHSA-3924-r96c-gp9w)، يؤثر في `11.0.6` حتى ما قبل `11.0.10`، وإصلاحه 11.0.10. هذا الـAdvisory اللاحق ليس جزءاً من حزمة npm-audit الأصلية لأن الإصدار الحالي 8.0.7 خارج نطاقه، لكنه مهم كي لا يُدخل التحديث الأمني إصداراً متأثراً جديداً. الهدف المقترح هو `minimatch@11.0.10` أو أحدث بعد إعادة Audit. وهو Major jump من 8 إلى 11، ويستلزم تحديث المسار الأعلى `glob`.

### tar — الإصدار المقفل 6.2.1

يحتوي التقرير على 23 GHSA تخص حزمة `tar`:

| GHSA | CVE إن كان محدداً في المصادر | النطاق المتأثر كما ورد في npm audit |
|---|---|---|
| [GHSA-34x7-hfp2-rc4v](https://github.com/advisories/GHSA-34x7-hfp2-rc4v) | غير ظاهر في JSON | `<7.5.7` |
| [GHSA-8qq5-rm4j-mr97](https://github.com/advisories/GHSA-8qq5-rm4j-mr97) | CVE-2026-23745 | `<=7.5.2` |
| [GHSA-83g3-92jg-28cx](https://github.com/advisories/GHSA-83g3-92jg-28cx) | غير ظاهر في JSON | `<7.5.8` |
| [GHSA-qffp-2rhf-9h96](https://github.com/advisories/GHSA-qffp-2rhf-9h96) | غير ظاهر في JSON | `<=7.5.9` |
| [GHSA-9ppj-qmqm-q256](https://github.com/advisories/GHSA-9ppj-qmqm-q256) | غير ظاهر في JSON | `<=7.5.10` |
| [GHSA-r6q2-hw4h-h46w](https://github.com/advisories/GHSA-r6q2-hw4h-h46w) | غير ظاهر في JSON | `<=7.5.3` |
| [GHSA-vmf3-w455-68vh](https://github.com/advisories/GHSA-vmf3-w455-68vh) | غير ظاهر في JSON | `<=7.5.15` |
| [GHSA-w8wr-v893-vjvp](https://github.com/advisories/GHSA-w8wr-v893-vjvp) | غير ظاهر في JSON | `<=7.5.17` |
| [GHSA-23hp-3jrh-7fpw](https://github.com/advisories/GHSA-23hp-3jrh-7fpw) | CVE-2026-59873 | `<=7.5.18` |
| [GHSA-8x88-c5mf-7j5w](https://github.com/advisories/GHSA-8x88-c5mf-7j5w) | غير ظاهر في JSON | `<=7.5.17` |
| [GHSA-gvwx-54wh-qm9j](https://github.com/advisories/GHSA-gvwx-54wh-qm9j) | غير ظاهر في JSON | `<=7.5.16` |
| [GHSA-r292-9mhp-454m](https://github.com/advisories/GHSA-r292-9mhp-454m) | غير ظاهر في JSON | `<=7.5.20` |
| [GHSA-mhqm-9wj8-w7r4](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-hqgx-p3r3-2cfg](https://github.com/advisories/GHSA-hqgx-p3r3-2cfg) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-gvrf-jx37-rjv5](https://github.com/advisories/GHSA-gvrf-jx37-rjv5) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-wpwg-r92p-fjjh](https://github.com/advisories/GHSA-wpwg-r92p-fjjh) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-qv2w-fc3h-pm27](https://github.com/advisories/GHSA-qv2w-fc3h-pm27) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-ffhw-4r4q-5cwv](https://github.com/advisories/GHSA-ffhw-4r4q-5cwv) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-7c32-79xj-j3jp](https://github.com/advisories/GHSA-7c32-79xj-j3jp) | CVE-2026-140240 | `<8.0.2` |
| [GHSA-xm6h-2993-3ch9](https://github.com/advisories/GHSA-xm6h-2993-3ch9) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x) | غير ظاهر في JSON | `<8.0.0` |
| [GHSA-9239-v992-p74f](https://github.com/advisories/GHSA-9239-v992-p74f) | غير ظاهر في JSON | `<8.0.0` |

رغم أن advisories أقدم لها إصلاحات داخل 7.x، فإن المجموعة الحالية تتضمن نطاقات `<8.0.0`، وأحدثها GHSA-7c32-ranges `<8.0.2`. لذلك لا يوجد إصدار 6.x أو 7.x يثبت إزالة كل advisories في المجموعة. الهدف الأمني الذي يغطيها جميعاً هو `tar@8.0.2` على الأقل.

**مانع توافق حقيقي قبل أي override:**
- `@capacitor/cli@6.2.3` يطلب `tar ^6.1.11`.
- فُحص كود CLI 6.2.4 عند tag `c624719`: الملف `cli/src/util/template.ts` يستورد `tar` كـdefault import ويستدعي `tar.extract({ file: src, cwd: dir })`.
- مصدر `tar@8.0.2` يعلن `type: module` ويصدّر `extract` كتصدير مسمى في `src/index.ts`؛ لا يظهر default export في المصدر. لا يمكن افتراض أن default-import runtime interop سيظل صحيحاً.
- `tar@8.0.2` يعلن `engines.node >=22`، بينما `@capacitor/cli@6.2.4` يعلن `engines.node >=18`.
- Node 22 هو إصدار CI الحالي، لكنه لا يثبت التوافق مع Node 18 الذي يسمح به CLI. يلزم إما توثيق رفع متطلبات بيئة التطوير إلى Node 22 مع اختبارها، أو حل upstream/patch موثق ومختبر لواجهة tar.

لهذه الأسباب لم يُطبّق override لـtar ولم يتغير ملف القفل.

### rimraf — الإصدار المقفل 4.4.1

سجل `rimraf` في تقرير npm audit يمر عبر `glob`، ولا يحتوي `via` على GHSA مستقل خاص بـrimraf. النطاق التجميعي المصاب في JSON هو `4.2.0 - 6.1.1`. إصدار `rimraf@6.1.4` يخرج من هذا النطاق، لكنه Major jump من 4 إلى 6، ويعلن `engines.node: 20 || >=22`، بينما Capacitor CLI يعلن Node >=18. ملف rimraf 6.1.4 يطلب `glob ^14.0.3`؛ وهذا متسق من ناحية خط glob مع الهدف 14.0.6، لكنه يزيد الحد الأدنى العملي إلى Node 20 (وNode 22 في CI). لا يُعد ذلك متوافقاً مع Node18 دون قرار واختبار صريح.

## 4. تحديث CLI ضمن Capacitor 6

تم التحقق من tag الرسمي `ionic-team/capacitor@c624719`:
- `@capacitor/cli@6.2.4` صدر بتاريخ 2026-11-25، وهو آخر patch ظاهر في خط 6 وقت هذا الفحص.
- ملف `cli/package.json` للإصدار 6.2.4 ما زال يطلب `rimraf ^4.4.1` و`tar ^6.1.11` و`@ionic/utils-subprocess 2.1.11`.
- بالتالي تحديث CLI إلى 6.2.4 وحده لا يزيل مجموعة Audit الحالية.
- التوصية الآلية في npm report هي `@capacitor/cli@8.6.3` مع `isSemVerMajor: true`. هذا ممنوع في هذا التكليف، كما لا يجوز ترقية CLI منفرداً إلى 8 مع بقاء Android/Core/Plugins في جيل 6.

## 5. مصفوفة المرشحين والتوافق

| الحزمة | الحالي | المرشح الأدنى/الأفضل من Advisory | نوع الانتقال | الحالة |
|---|---:|---:|---|---|
| `cross-spawn` | 7.0.6 | 7.1.1+ | ضمن major 7 | مرشح آمن نسبياً؛ يحتاج lock + CI |
| `tar` | 6.2.1 | 8.0.2+ | major 6 → 8 | **محجوب**: Node >=22 وواجهة default-import غير مثبتة التوافق |
| `glob` | 9.3.5 | 14.0.6+ | major 9 → 14 | **محجوب**: خارج نطاق rimraf4 الحالي؛ يتطلب مسار rimraf6/override واختبار API |
| `minimatch` | 8.0.7 | 11.0.10+ | major 8 → 11 | **محجوب**: خارج نطاق glob9، وإصدار 11.0.8 وحده غير كافٍ بسبب GHSA لاحق |
| `rimraf` | 4.4.1 | 6.1.4+ | major 4 → 6 | **محجوب**: Node 20 أو 22+، خلاف CLI المعلن Node >=18 |
| `@capacitor/cli` | 6.2.3 | 6.2.4 | patch | تحديث محافظ محتمل لكنه **لا يغلق Audit** |

## 6. قرار المعالجة

**لم يتم تعديل `package.json` أو `package-lock.json` بعد هذا التحليل.** السبب ليس تعذر فهم التقرير؛ بل أن إغلاق Audit بالكامل على هذا الخط يتطلب overrides/تغييرات Major لتبعيات CLI 6، وبعضها يغيّر متطلبات Node أو دلالة exports. تطبيق هذه القفزات بلا npm ci واختبارات CLI/Gradle على الشجرة الجديدة سيخالف شرط إثبات التوافق.

المسار الآمن المقترح:
1. تحديث `cross-spawn` إلى 7.1.1+ ضمن النطاق الذي يسمح به parent package.
2. إعداد candidate منفصل لتحديث `rimraf/glob/minimatch/tar` مع الاختبارات التالية قبل اعتماد overrides: Node 22؛ تشغيل `npx cap add android` على مشروع مؤقت؛ اختبار استخراج قالب Capacitor عبر `tar.extract`؛ `npx cap sync android`؛ اختبار rimraf binary وسلوك glob؛ ثم كامل npm test وBuild APK.
3. يجب أن يكون التغيير الذي يرفع Node minimum إلى 22 موثقاً بوضوح، وأن لا يُخفى عن مطوري المشروع. إذا لم يُقبل هذا التغيير، يبقى Audit حاجباً أو يلزم حل متوافق صادر عن upstream/تفرع CLI 6 موثق.
4. لا تستخدم `npm audit fix --force`، ولا ترفع Capacitor CLI إلى 8 منفرداً، ولا تستثن Advisory، ولا تغير مستوى/إعدادات فحص CI.
5. بعد إيجاد candidate مقبول، ولّد `package-lock.json` بواسطة npm على Node/CI المعتمد، ثم نفّذ `npm ci`, `npm ls --all`, `npm audit --json`, كامل الاختبارات وBuild. يجب أن تتطابق جميع نتائج Audit وVerify PWA وBuild APK على SHA واحد.

## 7. ما لم يُنفذ أو يُثبت

- لم يتم تغيير ملفات التطبيق أو الاعتمادات أو القفل.
- لم يتم تشغيل `npm ci` أو `npm ls --all` أو إعادة `npm audit` على فرع العمل؛ بيئة هذه الجلسة لا تستطيع حل أسماء مضيفي GitHub/npm، لذلك لا يمكن توليد قفل قابل لإعادة الإنتاج محلياً.
- نتائج CI السابقة على SHA المرجعي ليست نتائج معالجة.
- لم يُشغّل اختبار جهاز Android، وفق ترتيب المستخدم بأن يكون الاختبار الميداني آخر إجراء ممكن.
- لم يُنشأ Release ولا استُخدمت أسرار التوقيع.
- القرار يبقى **HOLD**.

## مصادر تحقق خارجية رئيسية

- [Capacitor CLI 6.2.4 package.json عند tag c624719](https://github.com/ionic-team/capacitor/blob/c624719/cli/package.json)
- [Capacitor CLI 6.2.4 template extraction](https://github.com/ionic-team/capacitor/blob/c624719/cli/src/util/template.ts)
- [tar 8.0.2 package.json](https://github.com/isaacs/node-tar/blob/v8.0.2/package.json)
- [tar 8.0.2 exports](https://github.com/isaacs/node-tar/blob/v8.0.2/src/index.ts)
- [rimraf 6.1.4 package.json](https://github.com/isaacs/rimraf/blob/v6.1.4/package.json)
- [rimraf 6.1.4 glob API use](https://github.com/isaacs/rimraf/blob/v6.1.4/src/index.ts)


## 7. تحقق مستقل من إصلاح cross-spawn — 2026-12-06

بعد التحليل الأصلي أُجري اختبار محدود لتحديث `cross-spawn` داخل النطاق المعلن من `@ionic/utils-subprocess@2.1.11` (`^7.0.3`). اختير الإصدار `7.1.2` بدلاً من الاكتفاء بـ7.1.1 لأنه يتضمن أيضاً إصلاح البحث عن ملفات batch الموجودة في PATH على Windows. لم تتغير `package.json` أو إصدارات Capacitor أو أي شيفرة تطبيق.

**فرع الاختبار:** `codex/2026-12-06-cross-spawn-7.1.2-pr59-base`  
**PR Draft:** [#61](https://github.com/abac332211-droid/time-tasks-app1/pull/61)  
**SHA الاختبار:** `e8b3cf7c6fd09e8faaaeeb09ceb9d510d187ef0b`  
**المقارنة مع رأس PR #59:** `004a92b4dccaa06ed262ea2c421e95feae9cf603`؛ تؤكد GitHub مقارنة commit واحد وملفاً واحداً معدلاً هو `package-lock.json`، بثلاثة أسطر مستبدلة فقط (version/resolved/integrity).

### النتائج الفعلية على SHA الاختبار

| البوابة | Run | النتيجة |
|---|---|---|
| Verify PWA / regression | [47677806898](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806898) | **PASS** — 563/563 اختباراً ناجحاً، صفر إخفاق |
| Android Debug build | [47677806859](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806859) | **PASS** — `npm ci`، `npx cap add android`، `npx cap sync android`، `assembleDebug`، فحوص Manifest/permissions ورفع Debug APK |
| Dependency audit | [47677806760](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806760) | **FAIL / HOLD** — `npm ci` نجح لكن `npm audit` عاد بالرمز 1 |

Artifact التدقيق: [npm-audit JSON](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806760/artifacts/15998979354)، digest `sha256:87faffee843cd3f8effd96bd636b8e1f3fe172093c0a171f5cb51afa3e8fb0f0`. النتيجة بعد تحديث الحزمة: **5 سجلات حزم متأثرة**، منها 1 Critical و1 High و3 Moderate و0 Low. اختفت سجلات `cross-spawn` الثلاثة من تقرير audit. بقيت سجلات `tar` و`rimraf` و`glob` و`minimatch`، إضافة إلى سجل `@capacitor/cli` التجميعي الذي يمر عبر `tar` و`rimraf`.

Artifact بناء Debug: [time-tasks-app-apk](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806859/artifacts/16000000500)، digest أرشيف الأثر `sha256:3f781e4df0c5cfe46067656954d6e846e087c25214c3067b8affa37cb50d8191`. بصمة الأرشيف ليست بصمة APK الخام.

### الاستنتاج وحدود الإثبات

- ثبت أن تحديث `cross-spawn@7.1.2` ضمن النطاق الحالي لا يكسر تثبيت npm أو اختبارات 563 حالة أو أوامر إضافة/مزامنة Android أو بناء Debug على Node 22.
- أُغلق PR #60 (الاختبار الأول) دون دمج لأنه استند إلى فرع الاستقرار قبل إصلاح XML الموجود في PR #59؛ اختبار سياسة النسخ فيه فشل على خط الأساس. PR #61 أعاد الاختبار على رأس PR #59 واجتاز جميع الاختبارات.
- هذا إصلاح جزئي قابل للإبقاء على فرع مرشح منفصل فقط؛ **لا يحقق بوابة Dependency Audit** ولا يبرر دمج PR #61 أو إطلاق النسخة.
- لم يُنفذ اختبار جهاز حقيقي. كما أن XML لا يثبت وجود payload أو Native restore bridge؛ بوابة Backup/Restore الفعلية ما زالت محجوبة. اختبار الهاتف يظل آخر إجراء بعد إغلاق بوابات الشيفرة والتبعيات والاستعادة.

**القرار المحدث:** يمكن اعتماد `cross-spawn@7.1.2` كإصلاح جزئي مثبت عند إعداد خطة ترقية أوسع، مع إبقاء PR #61 Draft وغير مدمج. لا يزال قرار معالجة مسارات Capacitor CLI 6 المتبقية يتطلب ترقية متوافقة منسقة أو حلاً upstream موثقاً؛ لا تُفرض `overrides` عابرة للـMajor.


## 8. المسار التالي لمعالجة بقية الثغرات دون كسر توافق Capacitor 6

تقرير `npm audit` في PR #61 يشير إلى `@capacitor/cli@8.6.3` كإصلاح متاح، مع `isSemVerMajor: true`. لذلك لا يصح إدخال CLI 8 وحده فوق `@capacitor/core/android 6.x`. بيانات الحزمة الرسمية تُظهر أن CLI 8.6.3 يحتاج Node `>=22` ويتحول إلى `@ionic/utils-subprocess ^3.0.1` و`rimraf ^6.0.1` و`tar ^7.5.3`، بينما `@capacitor/android@8.6.3` يطلب peer `@capacitor/core ^8.6.0`. كما أن قناة `latest-8` لإضافة Local Notifications هي `8.3.1` وفق سجل npm الحالي.

مراجع التوافق:
- [Capacitor CLI 8.6.3 package metadata](https://github.com/ionic-team/capacitor/blob/8.6.3/cli/package.json)
- [Capacitor Android 8.6.3 package metadata](https://github.com/ionic-team/capacitor/blob/8.6.3/android/package.json)
- [Capacitor 6 → 7 migration guide](https://capacitorjs.com/docs/v8/updating/7-0)
- [Capacitor 7 → 8 migration guide](https://capacitorjs.com/docs/v8/updating/8-0)
- [Local Notifications npm version channels](https://www.npmjs.com/package/@capacitor/local-notifications?activeTab=versions)

هذه ليست ترقية اعتماديات بسيطة: دليل 6→7 يفرض Node 20+ وJDK 21، ويرفع Android compile/target SDK إلى 35 مع AGP 8.7.2 وGradle 8.11.1. ودليل 7→8 يرفع الحد الأدنى إلى Node 22+ وAndroid compile/target SDK 36 وAGP 8.13.0 وGradle 8.14.3، إضافة إلى Android Studio Otter أو أحدث. لذلك إعداد CI الحالي على JDK 17 وتهيئة Android الناتجة عن Capacitor 6 لا تكفي لاعتماد v8 دون تهيئة واختبارات migration منسقة.

**التوصية العملية:** إبقاء PR #61 كدليل إصلاح جزئي فقط، وعدم دمجه أو دفعه إلى الإصدار ما دام Audit يفشل. إذا تقرر إكمال Audit عبر ترقية Capacitor، فيجب أن يكون ذلك مسار ترقية منفصلاً متناسق الإصدارات (CLI/Core/Android/Local Notifications على v8)، مع تعديل متطلبات Java/Gradle/SDK وخطوط CI اللازمة، ثم إعادة `npm ci` و`npm audit` واختبارات PWA وAndroid من البداية. يجب أن يؤكد تقرير audit الجديد أن جميع سجلات tar/rimraf/glob/minimatch أُغلقت فعلاً؛ لا يُفترض ذلك من رقم الإصدار وحده. ولم يُبدأ هذا المسار بعد.
