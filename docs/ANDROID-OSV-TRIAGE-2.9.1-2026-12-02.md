# فرز نتائج Android OSV — TimeTasks 2.9.1
التاريخ: 2 ديسمبر 2026  
الحالة: **سجل فرز أولي — لا يغلق بوابة الإصدار ولا يثبت خلو APK من كل المخاطر**

## 1. نطاق الدليل والالتزام

- المستودع: `abac332211-droid/time-tasks-app1`
- الفرع: `codex/2.9.1-release-candidate-2026-12-01`
- الرأس الذي فُحص: `04175f017543d928b5e877719685e5602dfcfd58`
- أساس PR #57: `main@960d5286c70f8590feddfcf5cbd107de695970d5`
- تشغيل Android SBOM/OSV: [46835901176](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901176)
- Artifact: [15582241598](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901176/artifacts/15582241598)
- SHA-256 لأرشيف Artifact: `fda552f54a63d60c90d5d47e38bd6f3f27af914586d69106ff6204cf07d4ddbb`
- Provenance داخل Artifact يربط `source_sha` بالرأس `04175f017543d928b5e877719685e5602dfcfd58`.

هذا الفرز مبني على ملفات CycloneDX وOSV الفعلية في Artifact، لا على ملخص Workflow وحده.

## 2. قراءة دقيقة للعدد والنطاق

| المقياس | العدد | المقصود |
|---|---:|---|
| نتائج/ظهورات OSV على مستوى المكوّن والإصدار | **83** | ليست 83 ثغرة مستقلة بالضرورة |
| سجلات مكوّن/إصدار متأثرة | **16** | كل سجل يخص إحداثيات Maven وإصداراً محدداً |
| إحداثيات مكونات Maven المتميزة | **9** | Netty وGuava وProtobuf |
| معرفات GHSA المتميزة | **42** | بعد إزالة التكرار حسب معرف الاستشارة |
| مكونات SBOM لجميع إعدادات Gradle | **197** | يشمل إعدادات البناء والاختبار |
| مكونات Release Runtime SBOM | **54** | شجرة `releaseRuntimeClasspath` |
| نتائج OSV داخل تقرير Release Runtime | **0** | لا توجد نتيجة مطابقة في هذا التقرير |

### توزيع 83 ظهوراً بحسب حقل severity في OSV

| التصنيف المسجل في بيانات OSV | الظهورات |
|---|---:|
| Critical | 2 |
| High | 37 |
| Moderate | 40 |
| Low | 4 |
| **المجموع** | **83** |

هذه الأعداد تقيس ظهور الاستشارة على مكوّن/إصدار، لا عدد الثغرات الفريدة. وعلى مستوى 42 GHSA المتميزة، كان التوزيع: 1 Critical و18 High و21 Moderate و2 Low وفق تصنيف المصدر في هذا التقرير.

**تنبيه تصنيف:** لا ينبغي التعامل مع تصنيف OSV المخزن باعتباره CVSS موحّداً دون مراجعة المصدر الأصلي. مثال واضح: Artifact يصنف `GHSA-xxph-c9ww-hj94` على Guava بدرجة `HIGH` في بيانات OSV، بينما صفحة GitHub Advisory الحالية تعرضه `Moderate` وCVSS 5.9. لذلك يجب الاحتفاظ بتصنيف OSV الخام، وتسجيل CVSS/الشدة من الاستشارة الأصلية في خانة منفصلة، وعدم تحويل الدرجات تلقائياً.

## 3. تفصيل المكونات المتأثرة

الأعداد التالية هي نتائج/ظهورات OSV لكل إحداثية وإصدار:

| مكوّن Maven | الإصدارات المتأثرة في التقرير | عدد الظهورات | توزيع الشدة |
|---|---|---:|---|
| `com.google.guava:guava` | `32.0.1-jre` (1)، `33.3.1-jre` (1) | 2 | 2 High |
| `com.google.protobuf:protobuf-java` | `3.24.4` | 1 | 1 High |
| `com.google.protobuf:protobuf-kotlin` | `3.24.4` | 1 | 1 High |
| `io.netty:netty-codec` | `4.1.93.Final` (3)، `4.1.110.Final` (3) | 6 | 4 High، 2 Moderate |
| `io.netty:netty-codec-http` | `4.1.93.Final` (19)، `4.1.110.Final` (18) | 37 | 12 High، 23 Moderate، 2 Low |
| `io.netty:netty-codec-http2` | `4.1.93.Final` (9)، `4.1.110.Final` (8) | 17 | 9 High، 8 Moderate |
| `io.netty:netty-common` | `4.1.93.Final` (2)، `4.1.110.Final` (2) | 4 | 4 Moderate |
| `io.netty:netty-handler` | `4.1.93.Final` (7)، `4.1.110.Final` (6) | 13 | 2 Critical، 8 High، 3 Moderate |
| `io.netty:netty-handler-proxy` | `4.1.93.Final` (1)، `4.1.110.Final` (1) | 2 | 2 Low |
| **الإجمالي** | **16 سجلاً لمكوّن/إصدار** | **83** | **2 Critical، 37 High، 40 Moderate، 4 Low** |

معرفات الاستشارات موزعة على المكونات في ملفات `android-osv-all-configurations.json` وCycloneDX داخل Artifact المذكور؛ يجب استخدام PURL مع الإصدار عند تتبع كل استشارة، لا اسم المكتبة وحده.

## 4. مسارات الاعتماد التي أدخلت النتائج

يُظهر رسم الاعتماد في `all-configurations.cdx.json` المسارات الأهم التالية:

1. `app → android-driver-instrumentation@0.0.9-alpha03 → guava@32.0.1-jre`
2. `app → android-driver-instrumentation@0.0.9-alpha03 → protobuf-java@3.24.4 / protobuf-kotlin@3.24.4`
3. `app → android-test-plugin-host-emulator-control@31.13.0 → guava@33.3.1-jre`
4. `app → android-test-plugin-result-listener-gradle@31.13.0 → grpc-netty@1.69.1 → Netty 4.1.110.Final`
5. `app → core@0.0.9-alpha03 → grpc-netty@1.57.2 → Netty 4.1.93.Final`

هذه المسارات تضع النتائج المرصودة ضمن سلسلة أدوات Android/UTP وgRPC المستخدمة في البناء والاختبار. المقارنة الآلية بين الإحداثيات والإصدارات المتأثرة وبين `runtime.cdx.json` لم تجد أي تطابق في Release Runtime، كما أن `android-osv-runtime.json` يحتوي `results=[]`.

**حد الاستنتاج:** هذا يثبت أن نتائج الـ83 ليست في شجرة `releaseRuntimeClasspath` التي جرى فحصها؛ ولا يساوي فحصاً ثنائياً مستقلاً لكل محتوى APK أو إثبات عدم قابلية استغلال أي أداة بناء. تبقى هذه ثغرات سلسلة توريد/بيئة بناء واختبار يجب إدارتها، لكنها ليست دليلاً على أن الـ83 موجودة في APK المستخدم النهائي.

## 5. خطة المعالجة المقترحة — لم تُطبّق بعد

لا تغيّر هذا التوثيق أي إصدار Gradle أو مكتبة. الهدف التالي هو معالجة سلسلة الأدوات بأقل تغيير ممكن، ثم التحقق من النتائج مجدداً:

| المجموعة | الإصدارات الحالية | نقطة الإصلاح المنشورة التي تم التحقق منها | هدف تحديث مرشح للفحص |
|---|---|---|---|
| Netty 4.1 modules | `4.1.93.Final` و`4.1.110.Final` | آخر إصدار 4.1 منشور وجدته حتى 2 ديسمبر هو `4.1.141.Final` بتاريخ 16 نوفمبر 2026 | اختبر توحيد كل Netty modules على `4.1.141.Final` أو إصدار أحدث متوافق؛ لا تعتمد التحديث حتى ينجح حل Gradle واختبارات UTP وOSV |
| Guava | `32.0.1-jre` و`33.3.1-jre` | `GHSA-xxph-c9ww-hj94` متأثر حتى `33.7.1`؛ النسخة المصححة تبدأ من `33.7.2` | اختبر `33.8.0-jre` كهدف موحّد لأدوات الاختبار، مع إعادة فحص OSV |
| Protobuf Java/Kotlin | `3.24.4` | `GHSA-735f-pc8j-v9w8`؛ النسخة المصححة في خط 3.x تبدأ من `3.25.5` | ارفع المكونات المتأثرة إلى `3.25.5` على الأقل، أو نسخة 3.x أحدث متوافقة؛ لا تقفز إلى major جديد لمجرد إزالة التحذير |

مصادر الإصلاح/الإصدارات:
- [Netty 4.1.141.Final — 16 Nov 2026](https://netty.io/news/2026/11/16/4-1-141-Final.html)
- [Netty 4.1 EOL announcement — 1 Jul 2027](https://netty.io/news/2026/09/09/4-1-EOL-announcement.html)
- [Guava GHSA-xxph-c9ww-hj94](https://github.com/google/guava/security/advisories/GHSA-xxph-c9ww-hj94)
- [Guava 33.8.0 release](https://github.com/google/guava/releases/tag/v33.8.0)
- [Protobuf GHSA-735f-pc8j-v9w8](https://github.com/protocolbuffers/protobuf/security/advisories/GHSA-735f-pc8j-v9w8)

ملاحظة توافق: Netty 4.1.141.Final هو هدف تحديث ضمن خط 4.1، وليس دليلاً بأن كل advisory قد أُغلقت بمجرد تغيير الرقم. أعلن Netty أن خط 4.1 يصل إلى EOL بتاريخ 1 يوليو 2027؛ لذلك يوضع الانتقال إلى 4.2 في خطة منفصلة بعد التحقق من توافق gRPC/UTP وCapacitor/AGP، ولا يُخلط مع الإصلاح العاجل الحالي.

### بوابات قبول الإصلاح

1. تحديد هل الأفضل تحديث Android Gradle Plugin/UTP الذي يجلب الإصدارات القديمة، أو فرض قيود dependency constraints محدودة على إعدادات build/test. لا تستخدم `force` عاماً قبل فحص التعارضات.
2. توثيق كل advisory مع: GHSA/CVE، PURL، النسخة المتأثرة، configuration، المسار الذي أدخلها، الشدة الخام ومصدر CVSS، مالك المعالجة، الإصدار المستهدف، والقرار النهائي.
3. إعادة توليد all-configurations وrelease-runtime SBOM من الصفر، والتحقق من أن كل المكونات لها هوية وإصدار صحيحان.
4. إعادة OSV على الملفين، وإثبات إزالة كل سجل متأثر أو تسجيل استثناء محدود ومعلل بمالك وتاريخ انتهاء/مراجعة.
5. إعادة `npm test` و`assembleDebug` و`assembleRelease` وفحص Manifest بعد أي تحديث Gradle/UTP.
6. لا تُغلق النتائج بمجرد أن يصبح Runtime scan صفراً؛ يجب أن يحتوي سجل build/test على قرار لكل واحدة من الـ42 GHSA وعلى كل سجل مكوّن/إصدار.

## 6. بوابة Backup/Restore

Manifest الفعلي في APK Release غير الموقع من التشغيل الحالي اجتاز validator، لكنه يصرّح:
- `allowBackup=true`
- `fullBackupContent` غير محدد
- `dataExtractionRules` غير محدد
- package `com.abac332211.timetasks`, version `2.9.1`, versionCode `2009001`, minSdk 24, targetSdk 36.

توضح وثائق Android الرسمية أن Auto Backup مفعّل افتراضياً للتطبيقات التي تستهدف API 23 فأعلى، وأن عدم وجود قواعد خاصة بنمط نقل معين يترك ذلك النمط مفعلاً لمعظم بيانات التطبيق. ولأن التطبيق يستهدف API 36 ويغطي minSdk 24، يجب عند تصميم القواعد مراعاة `dataExtractionRules` لـAndroid 12/API 31+ و`fullBackupContent` للأجهزة Android 11/API 30 وأقدم.

لا أوصي هنا بتغيير `allowBackup` إلى `false` كحل سريع؛ توضح وثائق Android أن بعض الشركات المصنعة قد تستمر في السماح بنقل الجهاز إلى الجهاز حتى مع تعطيل النسخ السحابي. القرار الصحيح يحتاج أولاً إلى تحديد مكان تخزين WebView/Local Storage الفعلي، وما يجب أن ينتقل بين الأجهزة، ثم اختبار النسخ والاستعادة والترقية على جهاز حقيقي دون فقدان المهام.

مرجع: [Android Auto Backup — قواعد Android 11/12+ وسلوك النقل](https://developer.android.com/identity/data/autobackup).

## 7. اختبار الجهاز والمراجعة

- ملف الاختبار الميداني الحالي لـ2.9.1 في `docs/ANDROID-FIELD-TEST-2.9.1-REDMI-NOTE-10-5G.md` ما زال نموذجاً غير معبأ، ويطلب ربط الاختبار بـSHA وArtifact وWebView provider الفعليين.
- يوجد تقرير يدوي سابق بتاريخ 25 نوفمبر 2026 لجهاز Redmi Note 10 5G Android 13، لكنه يخص SHA مختلفاً `31eb83c49acf08b6fcdd5b2ef12064909f7817fb` وعلى فرع آخر. وفيه كان اختبار Doze غير حاسم؛ لذلك لا يُنقل كاعتماد لهذا الرأس.
- مراجعات PR #57 الحالية على SHA `04175f017543d928b5e877719685e5602dfcfd58` كلها `COMMENTED` من حساب مالك المستودع؛ لا توجد موافقة مستقلة `APPROVED`.

## 8. القرار

**HOLD مستمر.** هذا السجل يصحح فهم نتائج OSV ويقترح مسار معالجة قابل للتحقق، لكنه لا يغلقها ولا يغيّر إعدادات التطبيق أو سياسة النسخ الاحتياطي.

تبقى الموانع: إغلاق triage لكل build/test advisory، حسم واختبار Backup/Restore، اختبار هاتف مرتبط بالرأس والـAPK نفسيهما، مراجعة مستقلة على الرأس النهائي، ثم تشغيل Release الموقّع من `main` عبر البيئة المحمية فقط. لم تُستخدم أسرار توقيع، ولم يتغير `main`، ولم يتم الدمج أو الإصدار.


## 9. Latest same-head build and audit confirmation — 2 December 2026

The documentation-only follow-up `04175f017543d928b5e877719685e5602dfcfd58` was checked with four completed workflows, all on that exact head:
- [Verify 46835901063](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901063): 675 passed, 0 failed, 0 skipped.
- [npm audit 46835901157](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901157): successful; the uploaded audit JSON reports 0 vulnerabilities across all severity levels.
- [Android SBOM/OSV 46835901176](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901176), Artifact [15582241598](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901176/artifacts/15582241598): 197 all-configuration components, 54 runtime components, no unversioned runtime components, and `results=[]` in the release-runtime OSV file. Archive SHA-256: `fda552f54a63d60c90d5d47e38bd6f3f27af914586d69106ff6204cf07d4ddbb`.
- [Build APK 46835901070](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901070), Artifact [15581513240](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46835901070/artifacts/15581513240): Debug and unsigned Release builds completed; both merged-manifest validators passed. Unsigned Release APK SHA-256: `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97`.

These runs are the pre-alignment baseline, not evidence that the new dependency alignment has passed. The new candidate commit must complete the same gates again.


## 10. Post-alignment scan result — 2 December 2026

On code SHA `30ed6ce58026e75d99fe3c96fde484c21fcd9a7c`, the all-configurations CycloneDX SBOM contained 180 components (baseline 197), and OSV `android-osv-all-configurations.json` returned `results=[]`. The release-runtime SBOM retained 54 components, no missing or `unspecified` versions, and runtime OSV also returned `results=[]`.

The generated all-configuration SBOM shows Netty `4.1.141.Final`, Guava `33.8.0-jre`, and Protobuf Java/Kotlin `3.25.5`. These overrides are scoped to Gradle configuration names containing `test` or `utp`; runtime configurations were not targeted.

Verification on the same code SHA:
- Verify [46841209626](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46841209626): 678 pass / 0 fail / 0 skipped.
- npm audit [46841209792](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46841209792): 0 findings across 98 packages.
- Android SBOM/OSV [46841209591](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46841209591), Artifact [15585170913](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46841209591/artifacts/15585170913).
- Build APK [46841209771](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46841209771), Artifact [15584349255](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46841209771/artifacts/15584349255): Debug and unsigned Release both built; actual merged Manifest validation passed for both.

Release unsigned APK SHA-256: `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97`. Debug APK SHA-256: `f742f33be7e0b0283751064ab6f3402fb05a2c98ea6a9cc606c69a0ae46a3507`.

**Decision remains HOLD.** The 83 previous OSV occurrences / 42 unique GHSAs no longer appear in the current scan results; retain the baseline history, but do not treat this as a waiver of device testing or release policy. `allowBackup=true` remains without explicit extraction rules; real-device backup/restore, independent review, and protected signed Release validation are still required. No merge or release occurred.
