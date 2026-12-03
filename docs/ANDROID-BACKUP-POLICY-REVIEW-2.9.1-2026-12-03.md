# مراجعة سياسة Android Auto Backup — TimeTasks 2.9.1

- تاريخ الفحص: 3 ديسمبر 2026
- المستودع: `abac332211-droid/time-tasks-app1`
- الفرع: `codex/2.9.1-release-candidate-2026-12-01`
- الرأس البرمجي/مرجع الأدلة: `663a6c8f116bd740fe10298d672acae13aededfe`
- PR: #57 — Open / Draft / Not merged
- القرار: **HOLD — لم تتغير إعدادات النسخ في التطبيق**

## 1. الأدلة التي فُحصت

### APK وManifest الناتج فعلياً
- Build APK workflow: [46842279307](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46842279307).
- Artifact: [15584963313](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46842279307/artifacts/15584963313).
- Provenance داخل Artifact يربط `source_sha` و`pull_request_head_sha` بالرأس `663a6c8f116bd740fe10298d672acae13aededfe`، و`pull_request_base_sha` بـ`960d5286c70f8590feddfcf5cbd107de695970d5`.
- Release Manifest المفكوك من `app-release-unsigned.apk` يثبت: package `com.abac332211.timetasks`، version `2.9.1`، versionCode `2009001`، minSdk 24، targetSdk 36، `allowBackup=true`، ولا يوجد `fullBackupContent` أو `dataExtractionRules`.
- validator أعاد PASS، لكن هذا النجاح يعني مطابقة السياسة المتوقعة حالياً، ولا يعني أن سياسة النسخ الاحتياطي مكتملة أو آمنة أو جرى اختبار الاستعادة.
- SHA-256 للـRelease APK غير الموقع: `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97`.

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
