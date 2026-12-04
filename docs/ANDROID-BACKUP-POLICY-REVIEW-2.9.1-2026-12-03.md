# مراجعة سياسة Android Auto Backup — TimeTasks 2.9.1

- تاريخ الفحص الأصلي: 3 ديسمبر 2026؛ تصحيح مرجعية الأدلة: 4 ديسمبر 2026
- المستودع: `abac332211-droid/time-tasks-app1`
- الفرع: `codex/2.9.1-release-candidate-2026-12-01`
- PR #57 إلى `main`: Open / Draft / Not merged؛ لا موافقة أو دمج.

## مراجع الرؤوس الثلاثة — لا تخلط بينها

| الدور | SHA | ما يثبته والدليل المرتبط |
|---|---|---|
| **رأس التطبيق الذي فُحصت عليه سياسة Backup وManifest** | [`663a6c8f116bd740fe10298d672acae13aededfe`](https://github.com/abac332211-droid/time-tasks-app1/commit/663a6c8f116bd740fe10298d672acae13aededfe) | Build run [46842279307](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46842279307)، Artifact [15584963313](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46842279307/artifacts/15584963313)، Release APK غير موقّع. بصمة APK الموثقة: `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97`. هذه أدلة هذا الرأس وحده. |
| **رأس commit الذي أضاف تقرير المراجعة** | [`38847ae251c827b13a95af199f2399ffccb6e6a4`](https://github.com/abac332211-droid/time-tasks-app1/commit/38847ae251c827b13a95af199f2399ffccb6e6a4) | مقارنة [`663a6c8…38847ae`](https://github.com/abac332211-droid/time-tasks-app1/compare/663a6c8f116bd740fe10298d672acae13aededfe...38847ae251c827b13a95af199f2399ffccb6e6a4) تُظهر أن الالتزام أضاف/عدّل وثيقتين فقط: تقرير Backup وسجل التقدم؛ لم يضف تغييراً كودياً للتطبيق. |
| **رأس CI الذي فحصته التشغيلات الأربع المذكورة أدناه** | [`38847ae251c827b13a95af199f2399ffccb6e6a4`](https://github.com/abac332211-droid/time-tasks-app1/commit/38847ae251c827b13a95af199f2399ffccb6e6a4) | التشغيلات [47023416398](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416398)، [47023416419](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416419)، [47023416408](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416408)، و[47023416496](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416496) تحققت من هذا الرأس نفسه وفق سجلات Checkout وSHA والتحقق داخل الوظائف. |

**تنبيه نطاق إلزامي:** نتائج Build/Manifest وArtifact النسخ الاحتياطي من run `46842279307` تخص SHA `663a6c8…` فقط. ونتائج CI وArtifacts من runs `470234…` تخص SHA `38847ae…` فقط. لا يجوز نسب نتائج أحد الرأسين إلى الآخر.

### رأس الفرع الحالي وقت تصحيح هذه الوثيقة

- قبل هذا التعديل كان رأس الفرع `ad74b30beeebaa12155dc1794b59f65310e1d4e9`، أباً مباشراً لـ`38847ae…`.
- الالتزام [`ad74b30`](https://github.com/abac332211-droid/time-tasks-app1/commit/ad74b30beeebaa12155dc1794b59f65310e1d4e9) غيّر وثيقة مراجعة Backup فقط (25 إضافة وحذفان)؛ لا يغيّر رأس التطبيق الذي فُحص أو SHA الذي فحصته تشغيلات CI الأربع.
- لذلك فإن `38847ae…` هو **رأس CI المثبت لتلك التشغيلات**، وليس ادعاءً بأنه رأس الفرع الحالي بعد الالتزام التوثيقي `ad74b30…`. لا تُنسب تشغيلات `470234…` إلى `ad74b30…`.

- قاعدة PR / `main`: `960d5286c70f8590feddfcf5cbd107de695970d5`
- القرار: **HOLD — لم تتغير إعدادات النسخ في التطبيق**.

## 1. الأدلة التي فُحصت

### APK وManifest الناتج فعلياً
- Build APK workflow: [46842279307](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46842279307).
- Artifact: [15584963313](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46842279307/artifacts/15584963313).
- Provenance داخل Artifact يربط `source_sha` و`pull_request_head_sha` بالرأس `663a6c8f116bd740fe10298d672acae13aededfe`، و`pull_request_base_sha` بـ`960d5286c70f8590feddfcf5cbd107de695970d5`.
- Release Manifest المفكوك من `app-release-unsigned.apk` يثبت: package `com.abac332211.timetasks`، version `2.9.1`، versionCode `2009001`، minSdk 24، targetSdk 36، `allowBackup=true`، ولا يوجد `fullBackupContent` أو `dataExtractionRules`.
- validator أعاد PASS، لكن هذا النجاح يعني مطابقة السياسة المتوقعة حالياً، ولا يعني أن سياسة النسخ الاحتياطي مكتملة أو آمنة أو جرى اختبار الاستعادة.
- SHA-256 للـRelease APK غير الموقع: `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97`.

### تشغيلات CI الأربع على رأس `38847ae251c827b13a95af199f2399ffccb6e6a4` — 3 ديسمبر 2026

هذه مجموعة أدلة جديدة منفصلة عن Artifact النسخ الاحتياطي الأصلي أعلاه. سجلات Checkout وخطوات `Verify checked-out source SHA` تثبت أن وظائف CI الأربع تحققت من `38847ae251c827b13a95af199f2399ffccb6e6a4` نفسه، لا من `663a6c8...`.

| الفحص | التشغيل والوظيفة | النتيجة على SHA `38847ae...` | Artifact / البصمة |
|---|---|---|---|
| Verify PWA | [47023416398](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416398) — `verify` | **678/678 ناجحة، 0 فشل، 0 تخطٍ** | لا Artifact في هذا التشغيل |
| Build APK | [47023416419](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416419) — `build` | **نجاح**؛ 678/678 اختبارات؛ Debug APK وRelease APK غير موقع؛ فحصا Merged Manifest ناجحان | [Artifact 15679474289](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416419/artifacts/15679474289)، بصمة ZIP SHA-256: `00c75bcdea0eb776d141b707f494a1067cff2705dc36160cf953035f90555c6c` |
| npm Dependency Audit | [47023416408](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416408) — `audit` | **نجاح**؛ `npm audit exit code 0`؛ 98 اعتماداً، 0 vulnerabilities (0 Critical/High/Moderate/Low) | [Artifact 15680810856](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416408/artifacts/15680810856)، بصمة ZIP SHA-256: `a8da50ccbbaea9a04492dd7c0728652ab2ed6665ec0ac4b35a8bb8fdd309d198` |
| Android SBOM / OSV | [47023416496](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416496) — `android-supply-chain` | **نجاح**؛ CycloneDX 1.6: 180 مكوّناً لكل التكوينات و54 مكوّناً في release-runtime؛ تقريري OSV يحتويان `results=[]` | [Artifact 15680087281](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416496/artifacts/15680087281)، بصمة ZIP SHA-256: `04d1516c6e20a6e5a36fb0c4ac55aa44d6dadad49bed8e8261b37b6084f795d1` |


### توضيح قابلية إعادة إنتاج npm Audit

- سجل وظيفة [npm Audit run 47023416408](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47023416408) يثبت Checkout على `38847ae251c827b13a95af199f2399ffccb6e6a4`، ويُظهر نجاح تثبيت 98 حزمة ثم `npm audit exit code: 0`.
- شيفرة Workflow في ذلك الوقت كانت تحتوي فرعاً احتياطياً ينشئ Lockfile مؤقتاً عند غيابه، لكن سجل الوظيفة الفعلي **لا يُظهر** رسالة `No package-lock.json exists...` ولا يُظهر مخرجات إنشاء Lockfile؛ لذلك لا يوجد دليل على أن الفرع الاحتياطي نُفذ في هذا التشغيل. لا نصف هذا التشغيل بأنه تدقيق مؤقت.
- تحقق قراءة المستودع على SHA `38847ae…` من وجود `package-lock.json` ملتزم به. كما تطابق `name` و`version` وحقول `dependencies` و`devDependencies` في جذر Lockfile مع `package.json` (4 اعتماديات و2 اعتماديات تطوير). تنفيذ `npm ci` في التشغيل يختبر اتساق lockfile/package manifests عند التثبيت.
- سجل provenance للتشغيل يكتب `package_lock_sha256=59c5deae51bb73f59caaa7c901ec82ddaedd1ea1fbfa36ac52474853809fd6ae`. هذه بصمة Lockfile التي سجلها ذلك التشغيل، وليست بصمة Artifact ZIP.
- مع ذلك، كان السماح بإنشاء Lockfile احتياطي عند غيابه ثغرة في عقد Workflow. التعديل الحالي يزيل ذلك المسار: يجب أن يكون `package-lock.json` غير فارغ وملتزماً في Git، ثم يُستخدم `npm ci` فقط؛ أي غياب أو عدم اتساق يوقف الوظيفة بدلاً من إنشاء Lockfile صامتاً.
- بناءً على ذلك، نتيجة run `47023416408` صالحة لشجرة الاعتماديات التي ثبتها ذلك التشغيل، لكن ضمان fail-closed وإعادة التدقيق على الرأس الجديد يثبتان فقط بعد CI الجديد.

**هوية APK وManifest في Artifact 15679474289:**
- ملف `build-provenance.json` يسجل `source_sha` و`pull_request_head_sha` = `38847ae251c827b13a95af199f2399ffccb6e6a4`، و`pull_request_base_sha` = `960d5286c70f8590feddfcf5cbd107de695970d5`، و`integration_sha` = `9f1879ca8d7e2bce74ab6373afa24e87f0e61b39`، وRun ID = `47023416419`. قيمة integration SHA هي مرجع تكامل PR في provenance، ولا تستبدل source/head SHA.
- بعد تنزيل وفك Artifact `15679474289` مباشرةً، حُسبت SHA-256 للملف الخام `android/app/build/outputs/apk/release/app-release-unsigned.apk`: `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97` (4,256,388 بايت). وللملف الخام `android/app/build/outputs/apk/debug/app-debug.apk`: `02e8d2b7b703c449b9fc635f5d8cf30f08334241a5ecb4769825fb7fb9392499` (6,613,895 بايت). هذه بصمات ملفات APK بعد الاستخراج، وليست بصمة ZIP.
- تقرير Release merged-manifest-validation يثبت على هذا الرأس: package `com.abac332211.timetasks`، version `2.9.1`، versionCode `2009001`، minSdk 24، targetSdk 36، و`allowBackup=true` مع `fullBackupContent` و`dataExtractionRules` غير مضبوطين. نتيجة validator هي PASS بمعنى اجتياز القواعد الحالية، ولا تعني إغلاق سياسة النسخ.
- بصمتا ملفي SBOM داخل Artifact 15680087281: all-configurations `cd1c606776bb6ac89acc89048a012a14a3f3d87d80b7e5a3a0192a1db1f2e09d`، وrelease-runtime `69df124d263296f60ae092be4cad7632cc1af370a5ec38424128ea675816f6e0`.
- Provenance لتقرير npm audit يثبت `source_sha=38847ae...` و`package_lock_sha256=59c5deae51bb73f59caaa7c901ec82ddaedd1ea1fbfa36ac52474853809fd6ae`.

لا تخلط مجموعة CI هذه مع أدلة الرأس `663a6c8...` السابقة: Artifact `15584963313` يظل دليلاً على APK ذلك الرأس فقط، أما Artifact `15679474289` وتقارير Audit/SBOM أعلاه فمرتبطة بالرأس `38847ae...` وفق provenance داخل كل Artifact.

### نموذج تخزين بيانات التطبيق
- `capacitor.config.json` يحدد `webDir: web`، والتطبيق يستخدم WebView.
- مسارات الحفظ التشغيلية في `index.html` تعتمد `localStorage`؛ لا يوجد استعمال مباشر لـIndexedDB أو Cache API أو cookies في مصدر التطبيق الذي فُحص.
- `buildBackupObject()` يقرأ لقطة متناسقة تحت القفل الحصري، ويتضمن مجموعات `main`, `focusSessions`, `focusTimer`, `mentalInbox`, `thoughts`, `projects`, `focusSettings`, و`notifications`، ويوقف التصدير عند وجود علامات استرداد/استيراد/ترحيل أو معاملات غير مكتملة.
- اختبار `tests/focus-timer-backup.test.cjs` يتحقق من نسخة المستخدم V2، ولقطة المؤقت المتوقف، واحتفاظ سجل عمليات الرصيد، ورفض التصدير عند فساد السجلات أو وجود معاملة داخلية معلقة.
- ملف JSON الذي يصدره التطبيق بإجراء المستخدم هو مسار نسخ مستقل عن Android Auto Backup؛ لا يثبت وجود استعادة نظام Android ولا يحل محل اختبارها.

## 2. لماذا لا يصح استبعاد مجلد WebView الآن؟

- توثق OWASP أن ملف WebView الشخصي يوجد عادةً تحت `app_webview/`، ويحتوي DOM Storage مثل LocalStorage، إضافة إلى Cookies وIndexedDB وService Worker data؛ وتختلف تفاصيل المسار باختلاف WebView/profile.
- وفق وثائق Android، قواعد Auto Backup هي قواعد ملفات/مجلدات ضمن نطاق بيانات التطبيق الخاص، وليست قواعد لتصفية مفاتيح LocalStorage الفردية.
- لذلك فإن استبعاد `app_webview` بالكامل قد يستبعد ملف LocalStorage الذي يحمل بيانات TimeTasks الأساسية. وفي الاتجاه المقابل، الإبقاء على النسخ الافتراضي من دون قواعد صريحة قد يترك ملفات WebView إضافية ضمن نطاق النسخ، بحسب المسار الفعلي وقواعد النظام.
- هذا استنتاج تصميمي مبني على بنية WebView ومصدر التطبيق؛ لم يُثبت بعد باختبار `adb` على APK هذا الرأس، ولا يجوز تحويله إلى ادعاء بأن مجلدات بعينها دخلت فعلياً في نسخة Android.

## 3. متطلبات Android التي تؤثر على القرار

- التطبيقات التي تستهدف API 23+ تشارك تلقائياً في Auto Backup افتراضياً ما لم تُعطّل ذلك صراحةً.
- عند `targetSdk=36` يلزم تعريف `dataExtractionRules` للأجهزة Android 12/API 31 فأحدث، ويجب كذلك تعريف `fullBackupContent` للأجهزة Android 11/API 30 وما دون.
- `dataExtractionRules` يفصل قواعد Cloud Backup عن Device-to-Device transfer. غياب قسم لنمط نقل معين يبقي ذلك النمط مفعلاً لمحتوى التطبيق الذي تسمح به قواعد النظام، مع استثناء cache وno-backup.
- `allowBackup=false` ليس اختصاراً آمناً على كل الأجهزة: وثائق Android تنبه إلى أن بعض الشركات قد تظل تسمح بنقل الجهاز إلى الجهاز حتى مع تعطيل Cloud Backup.
- `root` نطاق واسع لبيانات التطبيق الخاصة؛ و`file`, `database`, `sharedpref`, و`external` نطاقات أكثر تحديداً. الـXML لا يستطيع حذف مفتاح LocalStorage منفرداً من قاعدة WebView.

## 4. خيارات السياسة — لا قرار مطبق

| الخيار | أثره | مخاطر/متطلبات |
|---|---|---|
| استبعاد `app_webview` | يقلل نقل بيانات WebView | قد يفقد المهام والجلسات والمشاريع والإعدادات المخزنة في LocalStorage؛ غير مقبول قبل نقل موثوق أو موافقة صريحة على عدم النسخ |
| تضمين Local Storage فقط | يهدف إلى الحفاظ على بيانات TimeTasks دون بقية ملف WebView | مسار Chromium الداخلي قد يتغير؛ يلزم إثبات المسار على WebView الفعلي، وفحص اتساق LevelDB عند النسخ/الاستعادة، وإثبات أن بقية بيانات التطبيق لا توجد في مسارات أخرى |
| إبقاء WebView ضمن النسخ مع استثناء مكونات معروفة | يقلل بعض بيانات الملف الشخصي الإضافية مع استمرار حفظ LocalStorage | يتطلب حصر المسارات الفعلية والتمييز بين البيانات المهمة والملفات المؤقتة؛ أي استثناء خاطئ قد يكسر استعادة المستخدم |
| تعطيل Auto Backup | يمنع Cloud Backup وفق سلوك Android الموثق | لا يضمن منع D2D على كل الشركات، ويفقد قناة استعادة تلقائية لبيانات التطبيق؛ لا يعوض التصدير اليدوي ما لم يصدّر المستخدم نسخة حديثة خارج الجهاز |

لا أختار أحد هذه الخيارات في هذه المراجعة. قرار Cloud Backup مقابل Device Transfer، ومدى قبول نقل بيانات المهام الشخصية، قرار منتج/خصوصية يجب أن يسبق كتابة XML.

## 5. اختبار الجهاز المطلوب قبل تعديل Manifest

على جهاز Android فعلي مرتبط بالـAPK والـSHA أعلاه أو بمرشح أحدث مطابق:

1. سجّل إصدار Android وWebView provider/version والشركة المصنّعة؛ أضف مهاماً وجلسات ومشروعاً وإعدادات ومؤقتاً متوقفاً، ثم احفظ نسخة JSON يدوية للتحوط.
2. تحقق عبر `run-as`/وسيلة Debug مسموحة على جهاز الاختبار من موضع WebView profile الفعلي، ومسار Local Storage ووجود الملفات المصاحبة لقواعد LevelDB؛ لا تستنتج المسار من اسم إصدار Chromium فقط.
3. أنشئ Android Auto Backup و/أو D2D transfer وفق مسار الاختبار المسموح، وافحص محتوى النسخة/سلوك الاستعادة دون نشر بيانات شخصية.
4. اختبر استعادة نظيفة على تثبيت جديد: تحقق من عدد المهام ومعرّفاتها، المشاريع وروابطها، Focus Sessions، المؤقت، السجل المالي/الاعتمادات، إعدادات الإشعارات، وسلامة علامات الاسترداد وعدم استئناف معاملة قديمة.
5. اختبر عدم عودة cookies أو بيانات جلسة/Service Worker غير لازمة، وعدم فقد LocalStorage؛ ثم اختبر الترقية من تثبيت سابق إلى APK المرشح.
6. أعد الاختبار منفصلاً على API 30 أو أدنى لقواعد `fullBackupContent`، وعلى API 31+ لقواعد `dataExtractionRules`، مع فصل Cloud Backup وDevice Transfer.
7. بعد تحديد القرار، أضف XML للنسختين من القواعد واختبارات عقد للـManifest/XML، ثم أعد Verify وBuild APK وفحص Release Manifest. لا تغلق البوابة قبل اختبار الاستعادة الفعلي.

## 6. الحالة والقرار

- لم تتغير `allowBackup` أو `fullBackupContent` أو `dataExtractionRules` أو أي كود تطبيق في هذا العمل.
- لا يوجد اختبار Auto Backup/Restore على جهاز Android مربوط بـ`663a6c8…` أو بالـArtifact `15584963313`.
- لا يوجد دليل على أن نسخ Android الفعلية تتضمن أو تستبعد LocalStorage كما هو متوقع؛ هذا هو الاختبار الحاسم التالي.
- **HOLD مستمر** إلى أن تعتمد سياسة النقل وتُختبر استعادة البيانات على جهازين/إصدارين مناسبين، مع بقاء المراجعة المستقلة وRelease الموقع المحمي بوابتين منفصلتين.

## مراجع تقنية

- Android Developers — [Back up user data with Auto Backup](https://developer.android.com/identity/data/autobackup)
- Android Developers — [WebView API: setDataDirectorySuffix](https://developer.android.com/reference/android/webkit/WebView#setDataDirectorySuffix(java.lang.String))
- OWASP MASTG — [WebViews and WebView Storage](https://mas.owasp.org/MASTG/knowledge/android/MASVS-PLATFORM/MASTG-KNOW-0018/)

## نتائج دورة CI/Artifacts على الرأس `ac9e66e9feec739c18469ef533261b6fea58bee6` — 4 ديسمبر 2026

### ربط الأدلة بالرأس الصحيح
- رأس المصدر الذي تحققت منه الوظائف الأربع: `ac9e66e9feec739c18469ef533261b6fea58bee6`.
- تحقق كل سجل وظيفة من checkout عبر `Verify checked-out source SHA`، وأثبت تطابق SHA الفعلي والمتوقع في Verify وBuild وnpm Audit وAndroid SBOM/OSV.
- هذا هو رأس كود التحقق لهذه الدورة، وليس رأس commit التوثيق اللاحق الذي يضيف هذا الملحق.
- رأس `main` المستهدف من PR عند التحديث: `960d5286c70f8590feddfcf5cbd107de695970d5`. PR #57 ما زال Open / Draft / Not merged.

### الالتزامات التي سبقت دورة التحقق
| SHA | الرسالة | الملفات المتغيرة |
|---|---|---|
| `32de448f56025c5a759a0fe6156d49e8de331768` | `ci: require committed lockfile for dependency audit and clarify backup evidence` | `.github/workflows/dependency-audit.yml`; `docs/ANDROID-BACKUP-POLICY-REVIEW-2.9.1-2026-12-03.md`; `docs/DAILY-PROGRESS.md`; `package.json`; `tests/dependency-audit-workflow.test.cjs` |
| `ac9e66e9feec739c18469ef533261b6fea58bee6` | `test: align lockfile guard contract with explicit shell check` | `.github/workflows/dependency-audit.yml`; `docs/DAILY-PROGRESS.md`; `tests/dependency-audit-workflow.test.cjs` |

لا تُحذف نتيجة الفشل على `32de448...`: نجح npm Audit، لكن Verify PWA وBuild APK فشلا في اختبار عقد Lockfile؛ إذ توقع الاختبار النص الحرفي `test -s package-lock.json` بينما كان الحارس بصيغة `[[ ! -s package-lock.json ]]`. كان ذلك عدم تطابق بين صيغة shell وعقد الاختبار، لا إخفاقاً في التطبيق. صحح `ac9e66e...` الحارس إلى `if ! test -s package-lock.json` ومواءمة تأكيد الاختبار. دورة `ac9e66e...` الجديدة أدناه هي دليل إعادة التحقق بعد الإصلاح، ولا تمحو سجل الفشل.

### نتائج CI على SHA `ac9e66e...` فقط
| البوابة | التشغيل | النتيجة |
|---|---:|---|
| Verify PWA | [47268869251](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869251) | **681/681 ناجحة، صفر فشل، صفر تخطٍّ**؛ تحقق checkout من SHA المصدر. |
| Build APK | [47268869323](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869323) | **نجاح**؛ `assembleDebug` و`assembleRelease` غير الموقع، وفحصا Merged Manifest للنسختين PASS، و`BUILD SUCCESSFUL`. |
| npm Dependency Audit | [47268869328](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869328) | **نجاح**؛ Lockfile المتتبع، `npm ci`، و`npm audit exit code: 0`، و98 اعتماداً، و0 ثغرات. تخطي `Enforce audit result` شرطي ومتوقع لأن شرطه لا يُفعّل إلا إذا كان exit code غير صفري؛ لم يتم تخطي فحص npm audit نفسه. |
| Android SBOM / OSV | [47268869507](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869507) | **نجاح**؛ CycloneDX all-configurations: 180 مكوناً؛ release-runtime: 54 مكوناً؛ تقريرا OSV يعيدان `results=[]`. |

### Lockfile وnpm Audit
- بصمة `package-lock.json` من Artifact التدقيق: SHA-256 `59c5deae51bb73f59caaa7c901ec82ddaedd1ea1fbfa36ac52474853809fd6ae`؛ وتطابقت مع `package_lock_sha256` في provenance الخاص بـAudit وSBOM.
- `npm-audit.json` يثبت 98 اعتماداً إجمالياً و0 vulnerabilities (0 info / low / moderate / high / critical).
- Workflow يفرض وجود Lockfile غير فارغ ومتتبعاً في Git، ويستخدم `npm ci` بدلاً من توليد Lockfile مؤقت.

### Artifacts وبصمات ZIP
البصمات التالية لأرشيف ZIP وليست للـAPK الخام:
| Artifact | Run | Artifact ID | SHA-256 لأرشيف ZIP |
|---|---:|---:|---|
| Build APK | 47268869323 | [15810920099](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869323/artifacts/15810920099) | `6571d4d363b8152987e0f13fa5cfff1ba8119c0690608a8dc719fc33fc9bb279` |
| npm Audit | 47268869328 | [15810770512](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869328/artifacts/15810770512) | `e2ef0bb9322dedb4b776876994e86a99a761603c51c0936f7f448b7ba691ae6f` |
| Android SBOM/OSV | 47268869507 | [15810605808](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47268869507/artifacts/15810605808) | `51259e3582d7744b73a9bcf71aee073f27e2daeb57b9fd6f4105e2e3a502ff33` |

تم تنزيل أرشيفات Artifacts الثلاثة وفحص سلامة ZIP، واستخراج APK الخام وحساب البصمات التالية مباشرة:

| نوع APK | المسار داخل Artifact | الحجم | SHA-256 |
|---|---|---:|---|
| Debug APK | `android/app/build/outputs/apk/debug/app-debug.apk` | 6,613,895 bytes | `02733be3a1e7e855a9cc384367b637ee5be0919a7ae4d592c624feaf0905d9cb` |
| Release APK غير موقع | `android/app/build/outputs/apk/release/app-release-unsigned.apk` | 4,256,388 bytes | `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97` |

طابقت بصمتا APK الخام الملفات داخل الأرشيف وملفي checksum المرفقين، كما ربط `build-provenance.json` كلّاً من `source_sha` و`pull_request_head_sha` بالرأس `ac9e66e...` وRun ID `47268869323`. Debug وRelease غير الموقع ملفان مختلفان؛ لا يثبت اختبار أحدهما صلاحية الآخر، وRelease APK هنا ليس إنتاجياً موقعاً.

### Merged Manifest
- Debug validator: **PASS**؛ package `com.abac332211.timetasks.debug`، version `2.9.1-debug`، versionCode `2009001`، minSdk 24، targetSdk 36، compileSdk 36.
- Release unsigned validator: **PASS**؛ package `com.abac332211.timetasks`، version `2.9.1`، versionCode `2009001`، minSdk 24، targetSdk 36.
- Release Manifest الفعلي يسجل `allowBackup=true`، ولا يحدد `fullBackupContent` أو `dataExtractionRules`. نجاح validator لا يغلق سياسة Backup/Restore.

### البوابات المتبقية والقرار
- CI وLockfile وnpm Audit وSBOM/OSV: **Done على SHA ac9e66e فقط**.
- اعتماد قرار Cloud Backup مقابل Device-to-Device transfer: **Blocked**؛ لا قرار منتج/خصوصية نهائي.
- إثبات مسارات WebView وLocalStorage على جهاز اختبار: **Not done**.
- اختبار Android Backup/Restore الفعلي للمهام والمشاريع والجلسات والسجلات والإعدادات، والتحقق من عدم استعادة مؤقت قديم أو معاملات غير مكتملة: **Not done**.
- اختبار الجهاز المرتبط بـArtifact `15810920099`: **Not done**؛ لا دليل جهاز أو Android API أو WebView أو نتائج التخزين والمؤقت والإشعارات وDoze وForce Stop وإعادة التشغيل مرتبط بهذا الرأس.
- المراجعة المستقلة: **Not done**؛ سجل PR لا يعرض APPROVED مستقلة على الرأس النهائي. التعليقات السابقة COMMENTED ولا تُعد موافقة.
- التوقيع والإصدار الإنتاجي: **Not done**؛ لم تستخدم أسرار التوقيع، ولم يُشغّل Release محمي، ولم يُنشر إصدار.
- القرار النهائي: **HOLD مستمر**؛ لا موافقة، ولا دمج، ولا نشر، ولا تحويل PR #57 من Draft إلى Ready.


## استكمال التسليم والتحقق من رأس الفرع الحالي — 4 ديسمبر 2026

### نقطة الانطلاق والتحقق من سلامة الفرع
- رأس PR #57 عند بدء هذا الاستكمال: `f229280a9ebc67b7ec9bd159e3e79756bc4b3c12`.
- PR #57: Open / Draft / Not merged؛ قاعدة المقارنة `main` عند `960d5286c70f8590feddfcf5cbd107de695970d5`.
- تم التحقق من رأس PR مباشرة قبل تجهيز كتابة التوثيق؛ سيُحدّث الفرع باستخدام مقارنة متوقعة للرأس السابق، وأي تحرك متزامن يمنع تحديث المرجع.
- الالتزامات التوثيقية التي أضيفت بعد `ac9e66e9feec739c18469ef533261b6fea58bee6`:
  - `e20e74433ea6f1f95edc423de0b5635124a76147` — `docs: record 2.9.1 CI and artifact verification on ac9e66e`؛ عدّل هذا التقرير وسجل التقدم فقط.
  - `35f825a301cf67e2408dc804e77dcd87df2ddbbd` — `docs(android): prepare field test record for 2.9.1 head e20e744`؛ أضاف `docs/ANDROID-FIELD-TEST-2.9.1-E20E744-2026-12-04.md`.
  - `f229280a9ebc67b7ec9bd159e3e79756bc4b3c12` — `docs: record current-head Android field test preparation`؛ عدّل `docs/DAILY-PROGRESS.md` فقط.
- لا تُنسب تشغيلات `ac9e66e...` إلى `f229280...`. نتائج `ac9e66e...` تظل صحيحة للرأس الذي شغّلت عليه فقط. نتائج هذا الملحق مخصصة لتشغيلات الرأس `f229280...`.

### نتائج CI المثبتة على `f229280...`
| البوابة | Run | النتيجة على SHA الحالي |
|---|---:|---|
| Verify PWA | [47274751021](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751021) | **Success — 681/681، صفر فشل، صفر تخطٍ**. سجل الوظيفة يثبت تطابق Verified/Expected SHA مع `f229280...`. |
| npm Dependency Audit | [47274751138](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751138) | **Success**؛ فحص Lockfile المتتبع، `npm ci` أضاف 98 حزمة، `npm audit exit code: 0)، وتقرير JSON يحتوي 98 اعتماداً و0 vulnerabilities. سجل provenance يثبت `source_sha=f229280...` وLockfile SHA-256 `59c5deae51bb73f59caaa7c901ec82ddaedd1ea1fbfa36ac52474853809fd6ae`. |
| Android SBOM / OSV | [47274751000](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751000) | **Success**؛ سجل الوظيفة يثبت checkout SHA = `f229280...`؛ CycloneDX all-configurations: 180 مكوناً، release-runtime: 54 مكوناً؛ OSV: صفر سجلات ذات ثغرات في النطاقين. |
| Build APK | [47274751033](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751033) | **قيد التنفيذ وقت تدوين هذا الملحق**؛ لا تُسجل نتيجة أو Artifact أو بصمة APK لهذا التشغيل حتى اكتماله والتحقق من provenance. |

### Artifacts المثبتة على الرأس `f229280...`
- npm Audit Artifact [15813095746](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751138/artifacts/15813095746)، ZIP SHA-256: `af17c8e37bd30116f3cc5a7fdc7fa983e0ddcd836a743c11aba14fade4d213f2`.
- Android SBOM/OSV Artifact [15811938898](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751000/artifacts/15811938898)، ZIP SHA-256: `0c605ce00964a0f239d66e93494206dda889a78eef086e3aa375e13f574f1fd9`.
- بصمات ZIP أعلاه تخص أرشيفات Actions، ولا تمثل بصمة Lockfile أو APK الخام.
- بصمة Lockfile `59c5deae...` هي بصمة `package-lock.json` المسجلة في provenance، وليست بصمة Artifact ZIP.

### بروتوكول القبول الإضافي قبل الإغلاق
1. **فحص الرأس قبل كل كتابة:** أعد قراءة رأس الفرع وPR، وتأكد أن الحالة Open/Draft/Not merged والقاعدة main. استخدم تحديثاً مشروطاً بالرأس المتوقع. عند أي تحرك متزامن، أوقف الكتابة وأعد فحص الفرق والالتزامات.
2. **حدود النطاق:** لا تعدّل التطبيق أو Manifest أو XML أو Workflow أو Lockfile أو إعدادات الأسرار أثناء استكمال التوثيق. إذا تطلبت الملاحظة تغييراً خارج ملفات التوثيق، سجّلها كطلب مستقل ولا تنفذها دون تفويض.
3. **إثبات التغيير:** أرفق مقارنة الملفات قبل/بعد، وقائمة الملفات المتغيرة، ورسالة وSHA الالتزام. ينبغي أن يثبت الفرق أن هذه الجولة توثيقية فقط.
4. **Backup/Restore:** لا تُكتب قواعد XML قبل قرار مكتوب من مالك المنتج/الخصوصية يحدد Cloud Backup وDevice-to-Device كلّاً على حدة، والبيانات المشمولة والمستبعدة، ومتطلبات الاحتفاظ والحذف.
5. **تحديد التخزين الفعلي:** على جهاز Debug، وثّق مسار بيانات التطبيق وملف WebView الشخصي ومسار DOM Storage/LocalStorage الفعلي، ونسخة WebView provider/version. لا تعتمد على مسار نموذجي من الإنترنت أو على اسم مجلد مفترض.
6. **مصفوفة الاستعادة:** اختبر على بيانات اصطناعية ومعرّفات ثابتة المهام، والمشاريع وروابطها، والجلسات والسجلات والأرصدة، والخواطر والإعدادات والإشعارات. تحقق من عدد العناصر ومعرّفاتها وروابطها قبل/بعد الاستعادة، وعدم تكرار سجل أو معاملة.
7. **حالات المؤقت والمعاملات:** اختبر مؤقتاً متوقفاً وآخر نشطاً عند إنشاء النسخة، ومرحلة Pomodoro بانتظار التأكيد، وسجلاً مكتمل الحفظ، ومعاملة غير مكتملة. يجب ألا يستأنف مؤقت قديم تلقائياً، وألا تُستعاد معاملة نصف مكتملة أو يُحتسب رصيد/جلسة مرتين؛ ويجب أن يفشل المسار المغلق بأمان عند وجود حالة استرداد غير محسومة.
8. **تغطية النظام:** افصل Cloud Backup عن D2D، واختبر قواعد `fullBackupContent` على API 30 وما دون وقواعد `dataExtractionRules` على API 31+، مع تسجيل الشركة والجهاز وإصدار Android وWebView.
9. **اختبار إعادة التشغيل والإشعارات:** اختبر إعادة تشغيل الجهاز، وForce Stop بعد اكتمال حفظ دائم فقط، وDoze والخلفية، وأذونات الإشعار وقنواته وجدولته وتسليمه وعدم تنفيذ الإجراء مرتين.
10. **المراجعة المستقلة:** لا تُغلق البوابة إلا بمراجعة رسمية من حساب مستقل غير صاحب PR، مربوطة برأس المراجعة النهائي نفسه، وبحالة APPROVED صريحة بعد معالجة الملاحظات الحرجة. التعليق COMMENTED أو مراجعة صاحب PR لا يفيان بالشرط.

### الحالة بعد التحقق
- Verify / npm Audit / Android SBOM-OSV على `f229280...`: **Done**.
- Build APK على `f229280...`: **Pending وقت هذا الملحق**.
- إعداد سجل ميداني للبناء `e20e744...`: **Done**؛ لكن السجل يحدد بناء Debug فقط للاختبار ويحتوي مصفوفة غير منفذة.
- اختبار جهاز فعلي وإثبات مسارات WebView/LocalStorage: **Not done**.
- قرار سياسة Cloud مقابل D2D واختبار Backup/Restore الفعلي: **Blocked / Not done**.
- المراجعة المستقلة: **Not done**؛ المراجعات المتاحة حتى الآن COMMENTED من صاحب PR ولا يوجد APPROVED مستقل.
- Release إنتاجي موقع، بصمة شهادة، AAB/16 KB، ونشر: **Not done**؛ لم تستخدم أسرار توقيع ولم يُنشر إصدار.
- القرار الملزم: **HOLD**؛ لا موافقة، لا Ready، لا دمج، ولا إصدار إنتاجي.



## تحديث إغلاق دورة البناء على f229 ودورة CI اللاحقة على 8cca — 4 ديسمبر 2026

### اكتمال Build الذي كان قيد التنفيذ عند الملحق السابق
استُكمل لاحقاً Build run `47274751033` على SHA `f229280a9ebc67b7ec9bd159e3e79756bc4b3c12` بنجاح. سجل الوظيفة وprovenance يثبتان SHA المصدر/رأس PR، والنتيجة `BUILD SUCCESSFUL`، وفحوص Merged Manifest للـDebug وRelease غير الموقع كلاهما PASS.
- Artifact Build: [15813141137](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47274751033/artifacts/15813141137).
- ZIP SHA-256: `b9fd0a5dc4ca7ecceb2ab76e226c99ab187041ada4c8cdba1c9c77797bf8c8a7`.
- Debug APK الخام: `android/app/build/outputs/apk/debug/app-debug.apk`، 6,613,895 bytes، SHA-256 `33c02056b4678553306b8da0807998dba6203715fa2c2573477b582968a5cc9b`.
- Release APK غير الموقع: `android/app/build/outputs/apk/release/app-release-unsigned.apk`، 4,256,388 bytes، SHA-256 `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97`.
- بصمة Debug أعلاه تخص Build run `47274751033` ورأس `f229280...`، وليست بصمة Debug من Build run الأقدم `47271278593` على `e20e744...`. بصمة Release متطابقة، لكن provenance يظل منفصلاً حسب التشغيل والرأس.
- جميع البصمات الخام حُسبت من APK المستخرج من Artifact ZIP، ولا تختلط ببصمة ZIP.

### نتائج الدورة اللاحقة على SHA `8cca531c55a814f987dc1bae006abbc7ed602abe`
هذه دورة CI على رأس التوثيق الذي سبقه هذا الملحق، ولا تُنسب إلى commit التوثيق الحالي أو إلى أي رأس سابق/لاحق. تحقق سجلا Audit وSBOM من source SHA `8cca531...`.

| الفحص | Run | الحالة في آخر تحقق | الدليل |
|---|---:|---|---|
| npm Dependency Audit | [47275310005](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275310005) | **Success** | verified source SHA `8cca531...`؛ `npm ci` أضاف 98 حزمة؛ Lockfile SHA-256 `59c5deae51bb73f59caaa7c901ec82ddaedd1ea1fbfa36ac52474853809fd6ae`؛ `npm audit exit code: 0`؛ تقرير JSON: 98 اعتماداً و0 vulnerabilities. |
| Android SBOM / OSV | [47275310055](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275310055) | **Success** | verified source SHA `8cca531...`؛ all-configurations 180 مكوناً؛ release-runtime 54 مكوناً؛ صفر سجلات ذات ثغرات في نطاقي OSV. |
| Verify PWA | [47275310086](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275310086) | **In progress وقت آخر تحقق** | checkout SHA تحقق من `8cca531...`؛ كانت خطوة تثبيت Playwright Chromium قيد التنفيذ، ولم يبدأ regression suite في هذا التشغيل بعد. لا تُسجل نتيجة نهائية. |
| Build APK | [47275310038](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275310038) | **In progress وقت آخر تحقق** | checkout SHA تحقق من `8cca531...`؛ خطوة regression tests في وظيفة Build انتهت بنجاح، ثم كانت خطوة Build APK قيد التنفيذ. لم تكن بصمة Artifact أو نتيجة البناء النهائي متاحة بعد. |

Artifacts المثبتة على دورة `8cca531...`:
- npm Audit Artifact [15812353748](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275310005/artifacts/15812353748)، ZIP SHA-256 `66e678a238a516e5c1d547cd089e76c1e0c1517e56e34de7612387a68805aa82`. فُحص JSON من الأرشيف: prod 6، dev 93، total 98، vulnerabilities 0 (info/low/moderate/high/critical = 0).
- Android SBOM/OSV Artifact [15812129497](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275310055/artifacts/15812129497)، ZIP SHA-256 `45d45f3a9e8069cfdb0b108bb8edb14176b00864ce089d3f956515fc2c5d4e2c`. فُحصت الملفات داخل الأرشيف: 180 و54 مكوناً؛ `results=[]` في تقريري OSV.
- بصمات SHA أعلاه تخص ZIPs الخاصة بـArtifacts؛ لم يصدر Build Artifact على `8cca531...` في لحظة التحقق، فلا توجد له بصمة APK خام مسجلة هنا.

### حالة الحوكمة والمراجعة
- أُضيف تعليق طلب مراجعة مستقل إلى PR #57، تعليق رقم `7402629575`، يطلب من maintainer/reviewer غير مؤلف PR مراجعة رأس المرشح المقصود وتقديم مراجعة GitHub رسمية. هذا تعليق طلب، وليس مراجعة ولا موافقة.
- آخر قائمة مراجعات مسجلة تضمنت حالات `COMMENTED` فقط من حساب صاحب PR؛ لا توجد `APPROVED` مستقلة. تبقى بوابة المراجعة **Not done** حتى مراجعة مستقلة معتمدة على الرأس النهائي.
- لا توجد أدلة جهاز فعلي: لا طراز/Android/API/WebView، ولا اختبار تخزين ومؤقت وإشعارات/Doze/Force Stop/reboot، ولا مسارات WebView/LocalStorage مثبتة على جهاز.
- لا يوجد قرار منتج/خصوصية نهائي حول Cloud Backup مقابل Device-to-Device؛ ولا قواعد XML جديدة، ولا Backup/Restore فعلي.
- لم تُستخدم أسرار توقيع، ولم ينتج APK موقع، ولم تُفحص شهادة إنتاج أو AAB/16 KB، ولم يُنشر إصدار.

### خلاصة البوابات
- CI على `f229280...`: Verify وAudit وSBOM/OSV وBuild **Done**.
- CI على `8cca531...`: Audit وSBOM/OSV **Done**؛ Verify وBuild **In progress عند آخر تحقق**.
- Lockfile/npm Audit: **Done** على الرؤوس التي اكتملت فيها دورات التدقيق.
- الاختبار الميداني وBackup/Restore: **Not done / Blocked**.
- المراجعة المستقلة: **Not done**.
- التوقيع والإصدار الإنتاجي: **Not done**.
- القرار الملزم: **HOLD**؛ لا موافقة، لا Ready، لا دمج، ولا إصدار إنتاجي.


## نتيجة Verify على الرأس النهائي e5acf5a وحالة دورة Build — 4 ديسمبر 2026

### تحقق الرأس ودورة Actions
PR #57 عند هذه القراءة Open / Draft / Not merged، والرأس `e5acf5a59054a69a9b51bbe0aa5c4604dfe13b9e`، والقاعدة `main`. سجلات الوظائف أثبتت تطابق checkout SHA الفعلي والمتوقع مع هذا الرأس.

| البوابة | Run | النتيجة |
|---|---:|---|
| npm Audit | [47275838033](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275838033) | **Success**؛ 98 اعتماداً، صفر vulnerabilities؛ `npm ci` أضاف 98 حزمة؛ `npm audit exit code: 0`. Lockfile SHA-256 `59c5deae51bb73f59caaa7c901ec82ddaedd1ea1fbfa36ac52474853809fd6ae`. Artifact [15813042063](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275838033/artifacts/15813042063)، ZIP SHA-256 `8287735b8b7cf3a1569bfbdc1789c6c610956fdaa3cc0f61fc838c2e1f33bd70`. فُحص JSON داخل ZIP: 6 prod + 93 dev = 98، و0 في كل مستويات الخطورة. |
| Android SBOM/OSV | [47275837943](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275837943) | **Success**؛ 180 all-configurations، 54 release-runtime، و0 vulnerable package/version records في النطاقين. Artifact [15814130145](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275837943/artifacts/15814130145)، ZIP SHA-256 `bb408edf7c1d0abc84e11c0ea9c69a6c187d025fcfdd3a9718f30bcfb56a5099`. |
| Verify PWA | [47275838159](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275838159) | **Failure**؛ 681 tests، 680 pass، 1 fail، صفر تخطٍ. الفشل موضح أدناه. |
| Build APK | [47275838129](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47275838129) | **In progress عند آخر تحقق**؛ checkout/expected SHA مطابقان لـ`e5acf5a...`، وخطوة Regression Tests داخل وظيفة Build انتهت بنجاح، وكانت خطوة `Build APK` لا تزال جارية. لم يكتمل Artifact أو Manifest validation عند تلك القراءة؛ لا تسجل Build Success قبل اكتمال التشغيل. |

### تفاصيل فشل Verify — الاختبار 271
- الاسم: `a stale page refuses manual and rolling backups while another page has a pending Stopwatch journal`.
- الموضع: `tests/multi-window-browser.test.cjs:379`؛ assert المتعثر عند السطر 555.
- التوقع: `attempt.exportChangedKeys` يساوي `[]`.
- الفعلي في المحاولة الأولى: `["timeTasksApp_v1"]`. بقي التصدير مرفوضاً برسالة الصفحة القديمة/تغيير نافذة أخرى، و`rollingSaved=false` مع `rollingFailure=external_storage_conflict`.
- أثر التشخيص في السجل نفسه أظهر `stalePageWrites=[]` و`attributionFailures=[]`، كما سجل كتابة ناجحة من `owner-page-A` إلى `timeTasksApp_v1` وإشعار storage للصفحة الثانية. هذا يثير احتمال أن المقارنة الشاملة قبل/بعد على `localStorage` المشترك رصدت كتابة متزامنة مشروعة من الصفحة المالكة، وليس كتابة الصفحة القديمة؛ لكنه **احتمال تفسير وليس حكماً نهائياً**.
- النتيجة التي يجب اعتمادها: Verify **Failed** على هذا التشغيل؛ لا تمحُ الفشل ولا تصفه بأنه مجرد flaky. المطلوب من منفّذ التطبيق: إعادة إنتاج الاختبار مع مزامنة/حاجز زمني واضح، وإسناد كل تغيير إلى الصفحة الكاتبة، ثم مراجعة ما إذا كان assertion يقيس كتابة الصفحة القديمة تحديداً أو أي كتابة في الأصل المشترك. لا تُغيّر التطبيق أو الاختبار دون تكليف مستقل.
- وظيفة Build على الرأس نفسه أكملت خطوة regression tests بنجاح ثم انتقلت إلى Build APK؛ هذا لا يلغي فشل Verify المنفصل، ويجب توثيق نتائج كل وظيفة كما هي.

### حالة التنفيذ عند هذه القراءة
- Audit وSBOM/OSV على `e5acf5a...`: **Done**.
- Verify على `e5acf5a...`: **Not done — Failed** (680/681).
- Build APK على `e5acf5a...`: **In progress** وقت آخر تحقق؛ لا Artifact نهائي مثبت بعد.
- لا توجد أدلة اختبار جهاز فعلي أو Restore؛ ولا قرار Cloud/D2D؛ ولا مراجعة مستقلة APPROVED.
- لم تُستخدم أسرار التوقيع ولم يُنشر إصدار؛ PR يبقى Draft وغير مدمج.
- القرار: **HOLD**. لا تعتمد نجاح Audit/SBOM/خطوة regression داخل Build كبديل عن Verify الكامل الناجح أو اختبار الجهاز أو المراجعة المستقلة.


## قرار المالك المعتمد وتنفيذ السياسة الأولي — 4 ديسمبر 2026

اعتمد مالك المنتج:
- Cloud Backup مسموح فقط مع إشارة Android إلى تفعيل تشفير جهة العميل.
- Device-to-Device Transfer مسموح على API 28+ بعد فحص transport flags مستقلاً.
- API 24–27: لا يُرسل أي محتوى عبر Android Auto Backup؛ لأن هذه الإصدارات لا توفر transport flags اللازمة للتمييز الموثوق بين النسخ السحابي والنقل المحلي. يتعطل Cloud وD2D التلقائيان على هذه الإصدارات، ويظل التصدير اليدوي داخل التطبيق متاحاً.
- المؤقت يستعاد متوقفاً عند آخر مدة موثوقة؛ ولا تُنقل مراسي التوقيت أو طوابير إشعارات الجهاز أو المعاملات المعلقة.
- لا يُسمح إلا بملف اللقطة الموحدة files/timetasks/cloud-backup-v1.json بعد إنشائه والتحقق منه. **لم يُنفذ بعد إنشاء هذا الملف أو بوابة الاستعادة**؛ لذلك لا توجد بيانات تطبيق فعلية تدخل النسخ حتى اكتمالهما.
- نقل iOS cross-platform مستثنى من السياسة الحالية.

### تنفيذ السياسة الأولي على المرشح
- API 24–27: قواعد deny-all صريحة وBackupAgent لا يرسل بيانات.
- API 28–30: تضمين ملف اللقطة وحده؛ BackupAgent يسمح إذا تحقق علم تشفير السحابة أو علم D2D.
- API 31+: Cloud يتطلب disableIfNoEncryptionCapabilities=true، وD2D يسمح بالملف نفسه عبر قسم مستقل.
- allowBackup=true لا يعني نسخ بيانات التطبيق كلها؛ BackupAgent والقواعد يقيدان المحتوى إلى اللقطة المحددة.
- هذا تغيير تأسيسي فقط، وليس دليلاً على نجاح Backup/Restore. يلزم CI وفحص Manifest/XML واختبار فعلي مستقل لكل من Cloud وD2D قبل إغلاق HOLD.
