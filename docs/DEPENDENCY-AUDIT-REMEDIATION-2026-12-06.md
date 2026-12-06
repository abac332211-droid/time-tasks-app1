# تحليل إغلاق Dependency Audit — 2026-12-06

> **الحالة: BLOCKED / HOLD — تحليل موثق، وليس إصلاحاً للتبعيات.**
>
> المصدر المقروء: `004a92b4dccaa06ed262ea2c421e95feae9cf603` على الفرع
> `codex/2026-12-06-backup-xml-recursive-test`. أنشئ هذا التقرير على فرع مستقل
> `codex/2026-12-06-dependency-audit-remediation` دون تغيير `main` أو فرع الاستقرار.
> لم يُعدّل `package.json` أو `package-lock.json`، ولم تُضف `overrides`.

> **تقسيم الوثائق:** هذه الوثيقة موجز تنفيذي لنتيجة التدقيق وبوابات Backup/Restore وAndroid وRelease. قائمة جميع الـGHSA وحقول النطاقات وإصدارات الإصلاح وتحليل توافق API/Node مفصّلة في [تحليل التبعيات الفني](DEPENDENCY-AUDIT-REMEDIATION.md)، وهو المرجع المعتمد لتفاصيل قرار التبعيات. لا تُعد أي من الوثيقتين إثباتاً لإصلاح Audit أو نجاح CI جديد.

## 1. مصدر الدليل ونتيجة التدقيق الأصلية

- GitHub Actions: [Dependency audit — run 47644333971](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333971)
- Artifact JSON: [npm-audit.json — artifact 15985576935](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333971/artifacts/15985576935)
- SHA-256 لأرشيف Artifact كما أعلنه GitHub: `dc6cf8abcb94f1a8f82a0c50a845a2a535c19ac3751dc4ebdd265cd2926b284c`.
- أكد سجل المهمة checkout والتحقق من SHA نفسه، ونجاح `npm ci --no-audit --no-fund` وتوليد JSON ورفع التقرير. فشلت خطوة `Enforce audit result` لأن `npm audit` أعاد `exit code 1`.
- ملخص JSON: 6 حزم متأثرة: 2 حرجة، 1 عالية، 3 متوسطة؛ 5 تبعيات إنتاج و96 تطوير و100 إجمالي وفق حقول metadata التي أعادها npm. الأرقام تصف شجرة الفحص وليست ست ثغرات تشغيلية مستقلة.
- لم يتضمن ملف JSON حقلاً موحداً لـCVE لكل Advisory؛ عرّف التقرير الحالات بواسطة GHSA وروابطها. لا أضيف أرقام CVE غير موجودة في مصدر التدقيق.

## 2. مسارات الاعتماد ونطاق الاستخدام

كل المسارات المتأثرة أدناه تبعيات تطويرية في القفل (`dev: true`)، وليست تبعيات مباشرة يعلنها التطبيق للمستخدم النهائي. التبعية المباشرة الوحيدة من المجموعة الست هي `@capacitor/cli` في `devDependencies`.

| المسار | الحزمة والإصدار المقفل | النوع | الملاحظة |
|---|---|---|---|
| الجذر ← `@capacitor/cli` | `@capacitor/cli@6.2.3` | تطويرية مباشرة | CLI هو أصل مجموعة الأدوات المتأثرة |
| CLI ← `@ionic/utils-subprocess@2.1.11` ← `cross-spawn` | `cross-spawn@7.0.6` | تطويرية غير مباشرة | `@ionic/utils-subprocess` يطلب `cross-spawn ^7.0.3` |
| CLI ← `tar` | `tar@6.2.1` | تطويرية غير مباشرة | CLI يطلب `tar ^6.1.11` |
| CLI ← `rimraf` ← `glob` ← `minimatch` | `rimraf@4.4.1`, `glob@9.3.5`, `minimatch@8.0.7` | تطويرية غير مباشرة | القيود الحالية: `rimraf ^4.4.1`، ثم `glob ^9.2.0`، ثم `minimatch ^8.0.2` |

شجرة القفل في SHA المرجعي تحتوي نسخة واحدة من كل واحدة من الحزم الست. لا توجد في هذه المجموعة نسخة ثانية متداخلة يمكن أن تفسر النتيجة.

## 3. Advisory والإصدارات المعالجة وحدود SemVer

| الحزمة | الإصدار الحالي | Advisory / نطاق التدقيق | الإصدار المعالج الذي يلزم فحصه | التوافق مع قيود الشجرة الحالية |
|---|---:|---|---:|---|
| `cross-spawn` | 7.0.6 | 3 GHSA: `ghv9-86vm-4v8m`, `m6qr-m48x-3xhh`, `w3gc-668g-rf8f`; النطاق النهائي في التقرير `7.0.0–7.1.0` | 7.1.1 أو أحدث ضمن 7.x | **ممكن SemVer**: `^7.0.3` يسمح بـ7.1.1. يتطلب تجديد القفل ثم `npm ci` واختبارات خاصة بسلوك Windows؛ لم يُحدّث القفل في هذا التغيير |
| `tar` | 6.2.1 | 23 GHSA؛ النطاق النهائي في التقرير `<=8.0.1`، وتشمل الحالات الحديثة إصدارات ما قبل 8.0.2 | 8.0.2 أو أحدث بحسب تقرير المصدر | **غير ممكن ضمن القيد**: CLI 6 يطلب `^6.1.11`؛ لا يتقاطع مع 8.x. فرض 7.5.3+ على CLI 6 موثق كسبب لفشل `npx cap add android` في [Capacitor #8573](https://github.com/ionic-team/capacitor/issues/8573)، ولذلك لن يُفرض override |
| `glob` | 9.3.5 | `GHSA-3g3m-2fjr-6pw4` و`GHSA-c6wh-w8c3-cv3g`; النطاق المجمع `<=14.0.5` | 14.0.6 أو أحدث ضمن 14.x | **غير ممكن ضمن القيد**: `rimraf@4.4.1` يطلب `glob ^9.2.0`؛ 14.x خارج النطاق |
| `minimatch` | 8.0.7 | `GHSA-g3hv-75wg-m249` و`GHSA-c859-jr93-m5j4`; النطاق المجمع يصل إلى `11.0.7` | 11.0.8 أو أحدث ضمن 11.x | **غير ممكن ضمن القيد**: `glob@9.3.5` يطلب `minimatch ^8.0.2`؛ 11.x خارج النطاق |
| `rimraf` | 4.4.1 | سجل npm متوسط ينتقل من `glob`؛ نطاق الحزمة المتأثرة في JSON `4.2.0–6.1.1`، دون Advisory مستقل في `via` | 6.1.2 أو أحدث؛ فُحصت metadata لـ6.1.4 | **غير ممكن ضمن القيد**: CLI يطلب `^4.4.1`؛ 6.x خارج النطاق. metadata لـ`rimraf@6.1.4` تبين اعتماده على `glob ^14.0.3` |
| `@capacitor/cli` | 6.2.3 | نتيجة عالية مشتقة من `rimraf` و`tar` في حزم CLI؛ لا توجد Advisory مستقلة في `via` | npm يقترح `@capacitor/cli@8.6.3` مع `isSemVerMajor: true` | **تتطلب ترقية رئيسية**. تمت مقارنة `@capacitor/cli@6.2.4` أيضاً: ما زال يطلب `tar ^6.1.11` و`rimraf ^4.4.1` و`@ionic/utils-subprocess 2.1.11`؛ لذا لا يزيل مسار الثغرات |

### تفاصيل Advisory الخاصة بـtar كما في JSON

`GHSA-34x7-hfp2-rc4v`, `GHSA-8qq5-rm4j-mr97`, `GHSA-83g3-92jg-28cx`, `GHSA-qffp-2rhf-9h96`, `GHSA-9ppj-qmqm-q256`, `GHSA-r6q2-hw4h-h46w`, `GHSA-vmf3-w455-68vh`, `GHSA-w8wr-v893-vjvp`, `GHSA-23hp-3jrh-7fpw`, `GHSA-8x88-c5mf-7j5w`, `GHSA-gvwx-54wh-qm9j`, `GHSA-r292-9mhp-454m`, `GHSA-mhqm-9wj8-w7r4`, `GHSA-hqgx-p3r3-2cfg`, `GHSA-gvrf-jx37-rjv5`, `GHSA-wpwg-r92p-fjjh`, `GHSA-qv2w-fc3h-pm27`, `GHSA-mpg7-vg3p-wc3m`, `GHSA-ffhw-4r4q-5cwv`, `GHSA-7c32-79xj-j3jp`, `GHSA-xm6h-2993-3ch9`, `GHSA-9hmx-4f52-v64x`, `GHSA-9239-v992-p74f`.

### توافق Node.js وCapacitor

- CI يستخدم Node.js 22. قُرئت metadata للإصدارات المرشحة: `tar@8.0.2` يتطلب Node `>=22`، و`glob@14.0.6` يتطلب Node 18 أو 20 أو `>=22`، و`minimatch@11.0.8` يتطلب Node 20 أو `>=22`، و`rimraf@6.1.4` يتطلب Node 20 أو `>=22`. إذن Node 22 ليس العائق الرئيسي لهذه المرشحات.
- العائق هو واجهة CLI 6 والقيود المعلنة أعلاه. وجود توافق Node engine لا يثبت توافق API أو سلوك `cap add android` أو `cap sync android`.
- إصدار `@capacitor/cli@6.2.4` لا يعالج التعارض؛ مواصفاته المنشورة تحتفظ بقيود tar/rimraf نفسها. كما أن رفع CLI وحده إلى جيل آخر مع إبقاء Android/Core/plugins على جيل 6 غير مقبول دون خطة توافق واختبارات منصة كاملة.

## 4. قرار التعديل

**لم أغيّر `package-lock.json` أو `package.json` عمداً.** السبب أن أربعة مسارات (tar، glob، minimatch، rimraf) لا يمكن تحديثها إلى الإصدارات المعالجة داخل قيود Capacitor CLI 6 الحالية. وفرضها بـ`overrides` يتجاوز SemVer؛ أما توافق واجهاتها مع CLI 6 فلم يُثبت. حالة tar أخطر تحديداً بسبب تقرير فشل `cap add android` عند فرض إصدارات 7.5.3+ على CLI 6.

هناك إصلاح جزئي متاح نظرياً لـ`cross-spawn@7.1.1` داخل النطاق الحالي، لكنه لا يغلق التدقيق، ولم يُنشأ lockfile قابل لإعادة الإنتاج أو يُختبر على Windows هنا. تركه دون تغيير يمنع تقديم قفل جزئي بوصفه معالجة مكتملة، خصوصاً مع عدم القدرة على تشغيل `npm ci` على قفل معدل و`npm audit --json` على كامل الشجرة بعده من البيئة الحالية.

**البدائل التي تحتاج قراراً هندسياً:**

1. ترقية Capacitor بالكامل إلى جيل متوافق (CLI وCore وAndroid وجميع plugins معاً)، ثم مراجعة تغييرات API وبناء Android وإعادة اختبارها؛ لا تُنفذ كترقية تلقائية لمجرد جعل audit أخضر.
2. استبدال/فصل مسار أوامر CLI الذي يستهلك `tar` و`rimraf` بتصميم مدعوم ومختبر، أو طلب تحديث متوافق من upstream؛ لا ننسخ CLI أو نفرض تبعيات داخله قبل اختبارات تكامل موثقة.
3. إذا اختيرت معالجة جزئية أولاً، يمكن تحديث `cross-spawn` ضمن 7.x بعد توليد القفل بواسطة npm وتشغيل `npm ci` واختبارات Windows، مع إبقاء البوابة حمراء حتى حل بقية المسارات.

## 5. تدقيق CI على SHA المرجعي

تشغيلات CI الثلاثة التالية كلها checkout على الرأس نفسه `004a92b4dccaa06ed262ea2c421e95feae9cf603`:

| Workflow | Run | النتيجة المؤكدة |
|---|---|---|
| Dependency audit | [47644333971](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333971) | **FAIL**؛ `npm ci` نجح، `npm audit` أعاد 1، ورفِع JSON كاملاً |
| Verify PWA / regression | [47644333948](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333948) | **PASS**؛ سجل الخطوات ينتهي بـ`563/563` اختبار ناجح، و0 فشل |
| Build APK | [47644333930](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47644333930) | **PASS**؛ `assembleDebug` وManifest/permissions ورفع Debug artifact نجحت |

Artifact البناء هو Debug فقط، وليس Release. بصمة `10c371cd53bca4101697e0424e471794fbe941fed98805b57643287b31ad5475` تخص أرشيف Artifact الذي أبلغ عنه GitHub، وليست بصمة APK الخام.

## 6. Backup / Restore وAndroid الميداني وRelease

### Backup / Restore

- `scripts/configure-android-backup-policy.py` يضع قواعد XML ويذكر صراحةً أن payload file سيُوفّر عبر تغيير native-plugin لاحق.
- شجرة المصدر عند SHA المرجعي لا تحتوي Java/Kotlin plugin أو bridge لكتابة/قراءة `timetasks/cloud-backup-v1.json`. لا يوجد في هذا SHA تنفيذ مثبت لدورة snapshot/restore الأصلية أو startup restore gate.
- وجود `include` في XML لا ينشئ الملف ولا يحدّثه. كما أن تصدير/استيراد JSON اليدوي في الواجهة ليس دليلاً على أن Android Auto Backup يستدعي جسرًا أصليًا أو أن الاستعادة تمت قبل بدء التطبيق.
- لا يوجد هنا قرار مكتوب مكتمل يحدد مجموعات البيانات المسموح نسخها إلى cloud، وتفاصيل التشفير، وسياسة الاحتفاظ، وتعارض النسخ/الاستعادة. لذلك لم أضف bridge تخمينياً قد يعرّض بيانات المستخدم أو يستبدل مجموعات التخزين جزئياً.

### اختبارات الأجهزة

- يوجد تقرير Redmi Note 10 5G بتاريخ 2026-11-25 على SHA مختلف `31eb83c49acf08b6fcdd5b2ef12064909f7817fb`؛ التقرير يصف النتائج بأنها إفادة يدوية غير مستقلة. ونتيجة Doze فيه غير حاسمة، ولم يختبر Cloud Backup/Restore.
- دليل اختبار 2.9.1 لا يحتوي نتائج مكتملة مرتبطة بـSHA الحالي. لا يوجد دليل على هذا SHA لأجهزة API 30 وما دون وAPI 31+، أو إعادة تشغيل الجهاز/Doze/استعادة backup على أجهزة فعلية.

### Release موقّع

- Workflow التوقيع `.github/workflows/build-release-apk.yml` يقبل `workflow_dispatch` من `main` فقط؛ ويقرأ أسراراً من البيئة المحمية `android-release` ويتحقق من بصمة شهادة الإنتاج.
- تشغيله من هذا الفرع لن يبني release؛ كما أن شرط العمل الحالي يمنع تعديل/دمج main. لم أحاول تشغيله أو الوصول إلى الأسرار، ولم يُنتج Release موقّع أو بصمة APK نهائية.

## 7. الملفات والالتزامات

- الملف المضاف في هذا الفرع: `docs/DEPENDENCY-AUDIT-REMEDIATION-2026-12-06.md` — توثيق تقرير audit، ومسارات الاعتماد، وحدود التوافق، والقرار الآمن بعدم فرض تحديثات غير مثبتة.
- لا تغيير في ملفات التطبيق أو الاختبارات أو `package.json` أو `package-lock.json`.
- هذا الالتزام لا يغلق Dependency Audit ولا يفي ببوابات 2.9.1 الأخرى؛ وهو سجل قرار يمنع إخفاء التعارض أو تمرير CI على نحو مضلل.

## 8. المطلوب قبل إعادة فتح المعالجة

1. اعتماد مسار ترقية Capacitor المتناسقة أو حل upstream مدعوم لتبعيات CLI 6، مع إثبات `cap add android` و`cap sync android` لا مجرد نجاح npm audit.
2. توليد `package-lock.json` بواسطة Node/npm المعتمدين، ثم إثبات `npm ci` و`npm ls --all` و`npm audit --json` على الرأس نفسه.
3. تشغيل Audit وVerify PWA وBuild APK على SHA واحد؛ عدم تجميع نتائج من commits مختلفة.
4. استكمال native Backup/Restore وفق سياسة بيانات/تشفير معتمدة واختبارات rollback/failure/startup-gate.
5. توثيق اختبارات أجهزة فعلية على API 30 وما دون وAPI 31+ بالخطوات والسجلات وبـSHA التطبيق.
6. بناء وتثبيت Release موقّع من المصدر المعتمد بعد المراجعة المستقلة، مع التحقق من شهادة الإنتاج وبصمة APK الخام.

**القرار النهائي الحالي: HOLD. لا توجد موافقة على الدمج أو إعلان جاهزية TimeTasks 2.9.1.**


## تحديث التحقق التنفيذي — 2026-12-06 (بعد التحليل الأصلي)

أُجري اختبار فعلي مستقل لـ`cross-spawn@7.1.2` في [PR #61 Draft](https://github.com/abac332211-droid/time-tasks-app1/pull/61)، على رأس PR #59 `004a92b4dccaa06ed262ea2c421e95feae9cf603`. مقارنة GitHub تؤكد أن الفرق الإضافي عن ذلك الرأس هو commit واحد وملف واحد: `package-lock.json` فقط؛ لا تغيير في `package.json` أو الشيفرة أو إصدارات Capacitor.

**نتائج SHA `e8b3cf7c6fd09e8faaaeeb09ceb9d510d187ef0b`:**
- [Verify PWA / regression — run 47677806898](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806898): **PASS، 563/563**.
- [Android Debug build — run 47677806859](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806859): **PASS**؛ شملت الخطوات `npm ci` و`npx cap add android` و`npx cap sync android` و`assembleDebug` والتحقق من الأذونات.
- [Dependency audit — run 47677806760](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806760): **FAIL / HOLD**؛ بقي 5 سجلات حزم (1 Critical و1 High و3 Moderate). اختفت ثغرات `cross-spawn`، وما زالت عائلة `tar`/`rimraf`/`glob`/`minimatch` تعيق الإغلاق.

أثر APK التجريبي: [artifact 16000000500](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47677806859/artifacts/16000000500)، SHA-256 لأرشيف الأثر `3f781e4df0c5cfe46067656954d6e846e087c25214c3067b8affa37cb50d8191`.

هذه النتائج تثبت إصلاحاً جزئياً وبناء Debug ناجحاً، لكنها لا تجعل المرشح جاهزاً للإصدار: PR #61 ما زال Draft وغير مدمج، وDependency Audit لم ينجح، وتنفيذ Backup/Restore الفعلي (payload/native bridge) واختبار الجهاز لم يكتملَا. لا يوجد signed Release APK، ولم تُستخدم أسرار الإصدار أو يُشغّل مسار Release.


## قرار المسار التالي

لا تُرقِّ `@capacitor/cli` وحده إلى 8.x فوق Core/Android 6.x. خيار الإغلاق المحتمل هو ترقية منسقة إلى Capacitor 8 في فرع منفصل، لأن ترحيل 6→7→8 يرفع متطلبات JDK إلى 21، وAndroid SDK إلى 36، وAGP إلى 8.13، وGradle إلى 8.14.3؛ بينما خط CI الحالي يستخدم JDK 17. التفاصيل ومراجع وثائق Ionic الرسمية في [تحليل التبعيات الفني، القسم 8](DEPENDENCY-AUDIT-REMEDIATION.md#8-المسار-التالي-لمعالجة-بقية-الثغرات-دون-كسر-توافق-capacitor-6). هذا المسار لم يبدأ بعد، ونتيجة Audit الحالية تظل HOLD.
