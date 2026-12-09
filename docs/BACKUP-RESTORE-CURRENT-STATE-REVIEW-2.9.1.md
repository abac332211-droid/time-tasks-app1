# مراجعة الوضع الحالي لميزة Backup / Restore — TimeTasks 2.9.1

- تاريخ المراجعة: 2026-12-07
- الفرع المرجعي: codex/v2.9.1-stability
- SHA المرجعي: 291630d00b3a9f601d5a14698c6636a2646efd04
- النطاق: مراجعة مصدر ومستندات وسجلات GitHub للقراءة فقط.

## 1. القرار

**NOT IMPLEMENTED / HOLD** بالنسبة إلى تكامل Android Auto Backup/Restore الذي يستهدف الملف:

    files/timetasks/cloud-backup-v1.json

يوجد تصدير واستيراد يدوي حقيقي داخل واجهة التطبيق بصيغة JSON، مع تحقق ومعاينة واسترداد وتراجع. هذا مسار مستقل عن ملف Android Auto Backup المحدد أعلاه. لا يوجد في SHA المرجعي دليل على منتج ذلك الملف أو جسر Native لقراءته وكتابته أو منسق استعادة له عند بدء التطبيق. لذلك لا يصح القول إن كل وظائف النسخ والاستعادة غير موجودة، ولا يصح أيضاً عدّ مسار JSON اليدوي اكتمالاً لتكامل Android.

لم تثبت بوابات Payload Android أو Native Bridge أو Android cloud round-trip أو مراجعة بشرية مستقلة معتمدة.

## 2. سلامة نقطة البداية

- رأس codex/v2.9.1-stability وقت الفحص يساوي SHA المرجعي أعلاه.
- main كان على 960d5286c70f8590feddfcf5cbd107de695970d5؛ لم يُستخدم خط أساس بديل.
- الالتزام المرجعي مؤرخ في 2026-12-07T05:34:11Z ورسالتُه توثيق مراجعة بوابات الإصدار؛ ويعدل docs/DAILY-PROGRESS.md فقط.
- شجرة SHA المرجعي تضم 71 ملفاً، ولا تضم مجلد Android مولداً أو Native Backup Plugin. سكربت السياسة يتوقع وجود android/app بعد تنفيذ npx cap add android.

## 3. الملفات والأدلة المفحوصة

| المسار | ما يثبته | ما لا يثبته |
|---|---|---|
| index.html | JSON export/import يدوي، validator، preview، rollback، import recovery، ومجموعات التخزين | لا يثبت Android Auto Backup payload أو Native bridge |
| scripts/configure-android-backup-policy.py | إنشاء قواعد XML وإضافة مراجعها إلى Manifest | لا ينشئ ملف النسخة ولا يكتب محتواه ولا يستعيده |
| tests/android-backup-policy.test.cjs | اختبارات XML وManifest وidempotence ورفض namespace غير صحيح | لا يختبر payload أو تشفيره أو Android restore |
| tests/focus-timer-backup.test.cjs وtests/regression.test.cjs | تغطية منطق JSON اليدوي ولقطة المؤقت ومسارات الاستيراد والتراجع المحاكاة | لا تمثل اختبار Android cloud transport |
| docs/TESTING-2.9.1.md | خطوات اختبار يدوي تتضمن تصدير JSON واستعادته | دليل إجراءات؛ ليس نتيجة Round-trip على الجهاز عند SHA الحالي |
| docs/RELEASE-2.9.1-PLAN.md | يجعل سلامة النسخ والاستعادة بوابة P0 ويعدد حالات القبول | وجود مطلب في الخطة لا يعني اكتمال التنفيذ |
| docs/STORAGE-WRITER-AUDIT-AR.md | يشرح أقفال الكتابة والحواجز والقراءة الراجعة | يصرح بأن localStorage ليست معاملة متعددة المفاتيح مثل قاعدة بيانات |
| docs/reviews/backup-storage-review-4.1-4.4-ar.md | مراجعة تاريخية لبعض مخاطر التخزين والاستيراد | رأسها 3490b6f... لا SHA الحالي؛ لا تمثل اعتماداً لهذا التصميم |
| docs/ANDROID-FIELD-TEST-RESULTS-REDMI-NOTE-10-5G-2026-11-25.md | دليل يدوي سابق على جهاز Redmi Note 10 5G لبيانات المهام والمؤقت وForce Stop | لا يختبر إنشاء ملف Android cloud payload أو استعادته عبر نظام Android Backup |

## 4. ما هو منفذ في التطبيق حالياً

### 4.1 التصدير اليدوي

في index.html توجد الدوال التالية:

- buildBackupObject() يقرأ مجموعات التخزين الأساسية ويمنع التصدير عند وجود تعارض مرصود أو نافذة قديمة أو معاملة Stopwatch / focus commit معلقة.
- يتحقق من السجل الرئيسي والمجموعات الثانوية، ويعيد القراءة بعد تجهيز اللقطة للتأكد من عدم تغير القيم أثناء الإنشاء.
- exportBackup() ينشئ JSON باسم time_tasks_backup_<date>.json ويمرر الملف إلى Web Share أو مسار مشاركة/نص بديل.
- النسخة الحالية تحمل backupFormatVersion=2 وschemaVersion=2 وappVersion=2.9.0.
- JSON اليدوي غير مشفر في المصدر الحالي؛ يجب التعامل معه كملف يحوي بيانات شخصية حساسة.

### 4.2 التحقق والاستيراد اليدوي

توجد الدوال validateBackup() وhandleImportFile() وimportFromText() وshowImportPreview() و_recoverInterruptedImport() وundoLastImport().

يتحقق validator من الغلاف والمهام والسجلات والإعدادات والمعرفات وسجل عمليات الاعتماد وحالة المؤقت والمشاريع والجلسات. يقرأ handleImportFile() ملف JSON يختاره المستخدم، بحد إدخال 10 MiB في المسار الحالي. تعرض المعاينة مجموعات الاستبدال والمجموعات التي ستبقى، ثم تطلب تأكيداً صريحاً بكتابة «استبدال».

ينفذ الاستيراد قفلاً مشتركاً عبر Stopwatch Web Lock، ويرفض البدء عند وجود علامات استرداد أو معاملات تركيز معلقة. يلتقط القيم السابقة لمجموعات التخزين الثماني، يضع علامة للعملية، يكتب المجموعات ثم يقارن القراءة الراجعة بالقيم المتوقعة. عند الفشل يحاول إعادة الحالة السابقة. هذا ضمان على مستوى منطق التطبيق، وليس معاملة ذرية مادية في localStorage؛ إذ تُكتب المفاتيح تباعاً.

### 4.3 مجموعات التخزين

| المجموعة المنطقية | مفتاح التخزين |
|---|---|
| السجل الرئيسي: الإعدادات والمهام وسجلات الأيام وعمليات الرصيد | timeTasksApp_v1 |
| المشاريع | timeTasksApp_projects_v1 |
| الخواطر | timeTasksApp_thoughts_v1 |
| صندوق الأفكار المفتوحة | timeTasksApp_mentalInbox |
| جلسات التركيز | timeTasksApp_focusSessions |
| لقطة المؤقت | timeTasksApp_focusTimer |
| إعدادات التركيز | timeTasksApp_focusSettings |
| تفضيلات الإشعارات | timeTasksApp_notifications |

مفاتيح التحكم والاسترداد تشمل timeTasksApp_backup_v1 وtimeTasksApp_preImportBackup وtimeTasksApp_importInProgress وtimeTasksApp_migrationInProgress وtimeTasksApp_resetInProgress وtimeTasksApp_recoveryBackupA وtimeTasksApp_recoveryBackupB وtimeTasksApp_rollingRestoreInProgress وtimeTasksApp_recoveryBackupGeneration، إضافة إلى علامات بيانات الاختبار. هذه ليست مجموعات بيانات مستخدم قابلة للنقل.

**تنبيه تسمية:** الثابت BACKUP_KEY اسم مستعار لـMIGRATION_ARCHIVE_KEY، أي سجل أرشيف ترحيل V1، وليس ملف JSON الذي يشاركه المستخدم ولا ملف Android cloud payload.

### 4.5 حصر واجهات التخزين في مصدر التطبيق

فُحص ملف index.html كاملاً بحثاً عن واجهات التخزين المعروفة، وفُحصت تبعيات package.json:

- localStorage مستخدم بكثافة (331 ظهوراً في الملف عند SHA المرجعي)؛ ومفاتيح بيانات المستخدم الثمانية أعلاه هي المجموعات التي يضمها buildBackupObject().
- sessionStorage يظهر في أربع مواضع، وكلها لمفتاح _pendingToastAfterReload المؤقت لإظهار رسالة بعد إعادة التحميل/الاسترداد؛ لا يحمل مجموعة بيانات مستخدم دائمة.
- لم تظهر مراجع إلى indexedDB أو SQLite أو CacheStorage أو document.cookie أو CapacitorStorage أو Capacitor Filesystem في index.html.
- تبعيات Capacitor عند SHA المرجعي هي @capacitor/android و@capacitor/core و@capacitor/local-notifications؛ لا توجد تبعية @capacitor/preferences أو @capacitor/filesystem.
- تبقى حالة الإشعارات المجدولة التي يديرها Android/إضافة Local Notifications حالة منصة/جهاز، لا تنقل IDs الخاصة بها داخل عقد البيانات؛ يعاد بناؤها من التفضيل والمهام بعد الاستعادة وفق صلاحيات الجهاز.

هذا جرد للمصدر الموجود في الالتزام المرجعي، وليس ادعاءً بأن نظام Android أو إضافة الإشعارات لا يحتفظان داخلياً ببيانات تقنية خاصة بهما.


### 4.4 محتوى النسخة اليدوية

تتضمن data: settings وtasks وdailyLogs وcreditOperations وfocusSessions وfocusTimer وmentalInbox وthoughts وprojects وfocusSettings وnotifications.

تُحوّل لقطة المؤقت الحالة الحية إلى حالة متوقفة، وتحفظ الزمن المتراكم وجزء الثانية ومرحلة Pomodoro وحالة انتظار التأكيد، وتزيل مرجع مهمة غير صالح. ولا يُصدّر سجلا المعاملة الداخليان pendingStopwatchTransaction وpendingFocusCommit.

## 5. سياسة Android الحالية: XML فقط

يحدد scripts/configure-android-backup-policy.py المسار النسبي:

    timetasks/cloud-backup-v1.json

وينشئ قواعد Android التالية:

- API 24–27: منع النسخ الاحتياطي التلقائي للنطاقات التي يسردها السكربت.
- API 28–30: إدراج ملف واحد فقط في نطاق file مع requireFlags=clientSideEncryption.
- API 31+: إدراج الملف في cloud-backup مع disableIfNoEncryptionCapabilities=true.
- device-transfer وcross-platform-transfer (iOS) مستبعدان في القواعد الحالية.

يذكر السكربت أن ملف payload سيُنشأ بواسطة إضافة Native لاحقة، وتنتهي رسالته بـpayload bridge not installed. إذن السياسة تحدد ما يسمح لنظام Android بنسخه لو وجد الملف؛ لا تنشئه ولا تشفره ولا تنفذ الاستعادة.

يختبر tests/android-backup-policy.test.cjs XML وManifest في fixture مؤقت. لا يتعامل الاختبار مع Android Backup Manager أو تطبيق مثبت أو ملف على الجهاز.



### قيد الحجم السحابي — ملاحظة تاريخية مستبدلة
GZIP RFC1952 level 6 is specified in Cloud Envelope v1. The earlier one-task sparse 10,000-operation control measured 250,869 bytes and remains a sparse historical control, not a representative dataset. The previously published populated-scenario values 12,925 / 141,069 / 419,585 bytes are **LEGACY HISTORICAL / NOT REPRODUCED** and are not active expected outputs. The proposed replacement `GV-SIZE-SCENARIOS-002` candidate values are 12,921 / 141,073 / 419,589 bytes (small / representative / large); the synthetic Python reference passed 24/24 clean-checkout stage byte/SHA comparisons in [Verify run 48391652175](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175), artifact [16328122183](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175/artifacts/16328122183). These candidate values remain **NOT COORDINATOR-APPROVED / NON-NORMATIVE** and are not application roundtrips. No Ledger history is trimmed. The 1,900,000-byte cap is project policy; Android transport tests remain Gate 1B NOT RUN.

## 6. حالة PRs والمراجعات

| PR | الحالة المرصودة | HEAD | الملاحظات |
|---|---|---|---|
| #4 | Open / Draft / غير مدمج | 61daddbe9aeddc6e1568a504e1f0aa90b88259b2 | مرجع بصري؛ لا توجد مراجعات؛ Verify run 41988390849 وBuild run 41988385954 ناجحان على هذا الرأس التاريخي |
| #6 | Closed / غير مدمج | 101d88062506c839f26e9beb4d80c2455c94c332 تاريخياً | أُغلق باعتباره متجاوزاً؛ مراجعاته الظاهرة من حساب مالك المستودع نفسه، وآخرها COMMENTED لا APPROVED؛ على الرأس التاريخي Verify run 46171403353 ناجح، Build run 46171397750 ناجح، وAudit run 46171403349 فاشل |
| #59 | Open / Draft | 004a92b4... | تصحيح XML واختبار Checklist؛ لا ينفذ payload أو bridge؛ المراجعة الظاهرة من حساب مالك المستودع نفسه |
| #61 | Open / Draft | e8b3cf7c... | تحديث lockfile فقط؛ لا توجد مراجعات |
| #62 | Open / Draft | 38cf30d9... | معالجة تبعيات/Capacitor؛ لا تنفذ Backup/Restore؛ لا توجد مراجعات |
| #63 | Open / Draft | ee679e21... | وثيقة فجوة Backup/Restore فقط؛ لا توجد مراجعات |

لا تُعد مراجعات PR #6 مستقلة: كل مراجعاته الظاهرة التي فُحصت منشورة بحساب abac332211-droid، وهو حساب مالك المستودع/مؤلف الطلب. لا توجد مراجعة APPROVED من مراجع مستقل في الطلبات المذكورة. لم أستنتج اسماً أو صفة مراجع من غياب البيانات.

## 7. CI: فصل الرؤوس بدقة

### الفرع المرجعي: 291630d...

| Workflow | Run | النتيجة | خطوة الفشل |
|---|---:|---|---|
| Verify PWA / Regression | 47757263653 | FAIL | Run regression tests |
| Dependency Audit | 47757263810 | FAIL | Enforce audit result |
| Build APK | 47757263659 | FAIL | Run regression tests قبل Gradle |

هذه النتائج الثلاث على SHA واحد هو 291630d.... فشل Build قبل Gradle؛ لذلك لا يثبت إنتاج APK.

### رؤوس PR الأخرى — لا تُنقل نتائجها إلى الفرع المرجعي

| PR / SHA | Verify | Build | Audit |
|---|---|---|---|
| #59 / 004a92b4... | PASS | PASS | FAIL |
| #61 / e8b3cf7c... | PASS | PASS | FAIL |
| #62 / 38cf30d9... | PASS | PASS | PASS |
| #63 / ee679e21... | FAIL | FAIL | FAIL |

PR #62 هو الوحيد من هذه الرؤوس الذي كانت فحوصاته الثلاثة ناجحة؛ لكنه تغيير تبعيات مستقل ولا يثبت وجود Backup payload أو Native restore أو اختبار ميداني.

لا تظهر تفاصيل الاستثناء أو تقرير Audit الكامل ضمن بيانات التشغيل التي أمكن قراءتها؛ لذلك لم أضع سبباً تخمينياً لفشل SHA المرجعي.

## 8. فجوات القبول المثبتة

| بوابة | الحالة |
|---|---|
| تصدير JSON يدوي | موجود |
| استيراد JSON يدوي + validator + preview | موجود |
| استرداد import/rollback في مسار الويب | موجود في المصدر، مع حدود localStorage |
| Android XML backup policy | موجود |
| ملف timetasks/cloud-backup-v1.json الذي ينتجه التطبيق | غير مثبت |
| تشفير التطبيق للـPayload وإدارة كلمة المرور | غير مثبت |
| Native Backup file bridge | غير مثبت |
| Native restore/startup coordinator | غير مثبت |
| Journal أصلي وتعافٍ بعد قتل العملية | غير مثبت |
| Android Auto Backup cloud restore round-trip | غير مثبت |
| مقارنة سلامة كل البيانات بعد استعادة على جهاز | غير مثبت |
| مراجعة بشرية مستقلة معتمدة للتصميم | لم تُجرَ في المراجعة التاريخية؛ ولم تعد شرط قبول للمختبر وفق Acceptance في #69. المراجعة الحالية AI-assisted ومعلنة بهذا الوصف |
| CI أخضر على SHA المرجعي | غير متحقق؛ الثلاثة فاشلة |

## 9. حدود المراجعة والنتيجة

هذه مراجعة مصدرية للالتزام المحدد وملفات GitHub التي أمكن جلبها. لم أشغل التطبيق أو اختبارات محلية، ولم أصل إلى جهاز Android أو بيانات مستخدم، ولم أجر تجربة سحابية فعلية. كما لم أعتبر ملف اختبار أو تقرير جهاز سابق بديلاً عن round-trip لميزة Android.

يبقى قرار الإنتاج **HOLD**. لا يمكن إعلان Backup/Restore مكتملاً اعتماداً على التصدير اليدوي أو XML أو CI أو اختبار Force Stop سابق. وفق حوكمة #65/#66/#69 المنقحة، يجوز إجراء AI-assisted technical cross-review للمختبر إذا سُجلت هويته التقنية وSHA والأدلة والحدود بوضوح؛ ولا تُوصف كمراجعة بشرية مستقلة ولا تُشترط هوية مراجع بشري أو توقيعه لقبول Gate 1A/1B. يظل المنسق وحده صاحب قرار البوابة على SHA كامل واحد. وبعد اجتياز بوابات المختبر، يبقى Production Approval قراراً منفصلاً ويحتاج أدلة إنتاج/أجهزة/نقل فعلية.


## ملحق حوكمي بعد المراجعة الأولية — 2026-12-07

هذا الملف يحفظ سجل الحالة الأولية عند SHA المرجعي المذكور في المقدمة؛ لذلك تبقى بعض النتائج التاريخية صحيحة بوصفها وصفاً لما كان معروفاً حينها فقط. عند أي تعارض في متطلبات التصميم/القبول مع الحزمة الحالية، تكون الوثائق المنقحة التالية هي مرجع Gate 1A:
- `BACKUP-RESTORE-KDF-ADR-2.9.1.md`
- `BACKUP-RESTORE-GOLDEN-VECTORS-1.md`
- `BACKUP-RESTORE-DATA-CONTRACT-2.9.1.md`
- `BACKUP-RESTORE-FIELD-MAP-2.9.1.md`
- `BACKUP-RESTORE-RESTORE-DESIGN-2.9.1.md`
- `BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md`
- `BACKUP-RESTORE-GATE-1A-DECISION-REGISTER-2.9.1.md`

الحالة عند رأس PR #64 الحالي: Gate 1A revised draft / NOT APPROVED؛ Gate 1B BLOCKED / NOT STARTED؛ Production HOLD. لا تفويض بالتنفيذ ما لم يسجل المنسق `APPROVE GATE 1A` على SHA كامل محدد.
