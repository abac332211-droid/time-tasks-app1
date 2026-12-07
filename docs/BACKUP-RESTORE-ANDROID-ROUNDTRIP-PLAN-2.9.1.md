# خطة إثبات Round-trip على Android — TimeTasks Backup/Restore

- الحالة: **PLAN ONLY / NOT RUN / NOT ACCEPTED**
- خط الأساس المصدري: 291630d00b3a9f601d5a14698c6636a2646efd04
- لا تدعي الخطة وجود Payload أو Native bridge حالياً، ولا تصرح بالبدء في نموذج تجريبي قبل اعتماد التصميم ومراجعته.

## 1. لماذا يلزم نموذج تجريبي أولاً؟

لا يحتوي SHA المرجعي على الملف الذي تنتظره سياسة Android ولا على Native bridge للكتابة والقراءة والاستعادة. لذلك يستحيل اختبار Android cloud backup/restore حقيقي قبل إنشاء مسار تجريبي قابل للتشغيل.

لا يكفي تصدير JSON إلى Downloads ثم استيراده من WebView لإثبات Auto Backup؛ هذا يختبر export/import اليدوي فقط ولا يمر عبر Android Backup Manager أو المسار المحدد في XML.

## 2. أقل نموذج تجريبي مطلوب — بعد الموافقة فقط

ينشأ فرع مستقل معزول من خط الأساس المعتمد، مثلاً:

    codex/backup-restore-prototype-2026-12-07

ولا ينشأ قبل موافقة المراجع البشري المستقل وصاحب المنتج. لا يعمل على main أو فرع الاستقرار مباشرة.

يشمل النموذج الحد الأدنى التالي، ويظل Debug/Test only. يجب أن يفرض المنتج سقفاً صارماً 1.8 MiB على الملف السحابي النهائي كاملاً؛ وثائق Android تميز في Android 12+ بين حد cloud backup البالغ 2 MiB وحد D2D الأكبر، لكن قواعد المشروع الحالية تستبعد D2D. لا يجوز تقسيم الملف أو قصه أو حذف سجلات لتجاوزه. حد 10 MiB في مستورد JSON اليدوي منفصل تماماً عن هذا السقف:
https://developer.android.com/identity/data/testingbackup

1. شاشة Debug مخفية أو test harness تنشئ Dataset حتمياً معروف القيم.
2. مُنتج payload يقرأ مجموعات التخزين الثماني ويكوّن العقد المقترح ويشفره.
3. Native test bridge يكتب الملف المشفر إلى files/timetasks/cloud-backup-v1.json ويعيد قراءته، مع atomic temp/flush/rename وبصمة SHA-256.
4. قارئ payload يفك التشفير ويعرض preview ثم يمرر البيانات إلى validator.
5. Restore coordinator تجريبي يستخدم Journal محلياً مشفراً ويطبق المجموعات مع read-back وrollback.
6. شاشة diagnostics لا تعرض بيانات شخصية؛ تعرض backupId وschema والحجم والبصمات وعدد السجلات والنتيجة.
7. لا يفعّل مسار إنتاج افتراضي ولا تتغير قواعد XML أو app version في النموذج إلا بقرار مراجعة منفصل.

### عزل التطبيق والبيانات

- يستخدم Debug package id الحالي com.abac332211.timetasks.debug، ولا يثبت فوق نسخة الإنتاج.
- تستخدم بيانات اصطناعية ببادئة RTT-TEST-، لا حسابات أو أسماء أو سجلات حقيقية.
- يحتفظ بملف APK نفسه وبصمته ومفتاح Debug نفسه عبر مرحلتي backup وreinstall. استخدام APK مختلف بتوقيع Debug مختلف قد يفسد تجربة الاستعادة.
- لا تستخدم أسرار Release ولا Keystore الإنتاج، ولا ترفع بيانات جهاز أو نسخة احتياطية إلى المستودع.

## 3. جهاز الاختبار والبيئة

### الجهاز المقترح

يوجد تقرير سابق في المستودع عن جهاز **Xiaomi Redmi Note 10 5G** لاختبارات المهام والمؤقت. يصلح كمرشح أول لجهاز الاختبار، لكنه لا يثبت أي Backup/Restore round-trip.

قبل التنفيذ يجب تسجيل هذه الحقول مباشرة من الجهاز:

| الحقل | المطلوب |
|---|---|
| الشركة والطراز | Redmi Note 10 5G أو الجهاز الفعلي البديل |
| Android | رقم الإصدار الكامل وAPI level |
| Build fingerprint | القيمة الكاملة |
| Security patch | تاريخ التحديث الأمني |
| Android System WebView | الإصدار |
| Google Play services | الإصدار، إن استخدم GMS cloud transport |
| Backup transport | الاسم المختار فعلياً عبر bmgr |
| Backup setting | مفعّل/معطل ووجود حساب/خدمة النسخ إن لزم |
| التطبيق | Debug package id وappVersion وSHA المصدر |
| APK | SHA-256 للملف الخام بعد استخراجه، لا ZIP artifact فقط |

لا يحتوي تقرير Redmi السابق دليلاً كافياً هنا لتثبيت إصدار Android/WebView المستعمل في round-trip؛ تلتقط هذه القيم من الجهاز يوم الاختبار ولا تخمن.

### مصفوفة الإصدارات

- اختبار مادي واحد على الأقل على API 31+ للتحقق من data-extraction-rules الحالية.
- اختبار توافق إضافي على API 28–30 إن توفر جهاز مناسب، بسبب قواعد full-backup-content وrequireFlags.
- API 24–27 يجب أن يثبت عدم إدراج النسخة تلقائياً وفق سياسة المنع الحالية؛ لا يعامل كمسار cloud restore مدعوم.
- لا يختبر device-to-device transfer بوصفه ميزة مدعومة؛ القواعد الحالية تستبعده.

## 4. إنشاء Dataset اصطناعي قابل للمقارنة

أنشئ داخل التطبيق مجموعة ثابتة تغطي كل فرع بيانات:

- مهام Pending وDone وCancelled، مهمة متكررة، مهمة ذات Checklist، ومهمة مرتبطة بمشروع.
- مشروعان بمعرفين مختلفين، مع التحقق من projectId references.
- Daily logs لعدة أيام تشمل تقييمات wellbeing/energy/distractions وملاحظات.
- Thoughts وMental Inbox مع معرّفات متعددة وحالة convertedTaskId.
- Focus sessions: Stopwatch، Pomodoro work، short break، long break، وسجل legacy وسجل V2 إن أمكن.
- Credit operations متعددة revisions، وتشمل session credit وmanual adjustment ضمن البيانات المدعومة.
- Focus timer snapshot في وضع متوقف مع baseElapsed وremainder، ومرحلة تنتظر confirmation في سيناريو منفصل.
- Focus settings بقيم غير افتراضية.
- Theme mode = system، وoperationalDayStart غير افتراضي، وnotifications preference enabled/disabled في تكرارين منفصلين.

احفظ canonical JSON baseline في مساحة اختبار خارج بيانات التطبيق مع hash لكل مجموعة وعدد السجلات، ولا ترفعه إلى GitHub إن احتوى أي بيانات شخصية؛ يجب أن تكون العينة اصطناعية فقط.

## 5. سيناريو Round-trip الإيجابي

1. ثبّت APK Debug من SHA التجريبي المعتمد وسجّل package/version/signature/hash والجهاز.
2. امسح حالة Debug القديمة فقط قبل بدء السيناريو، وتأكد من عدم وجود production package ضمن العملية.
3. أنشئ Dataset الاختبار وسجّل counts وcanonical hashes لكل مجموعة من الثماني.
4. تحقق من أن التطبيق يرفض إنشاء نسخة عند وجود pending Stopwatch transaction أو focus commit أو storage conflict.
5. أنشئ النسخة المشفرة باستخدام عبارة مرور اختبارية لا تستخدم خارج بيئة الاختبار.
6. تحقق من وجود الملف في app-private path المحدد، وسجّل الحجم وSHA-256. افحص bytes/strings للتأكد من عدم ظهور أسماء المهام أو نصوص الأفكار أو JSON plaintext.
7. فعّل Android Backup transport المختار، ونفّذ cloud backup عبر Backup Manager. سجّل مخرجات bmgr وLogcat.
8. بعد تأكيد نجاح backup، أزل تثبيت Debug app فقط بالطريقة المحددة في سيناريو الاختبار، مع الاحتفاظ بملف APK المطابق.
9. أعد تثبيت نفس APK الموقّع نفسه. انتظر اكتمال Android restore، ثم افتح التطبيق.
10. يجب أن يفحص startup gate وجود الملف المستعاد، ويطلب عبارة المرور، ويتحقق من الملف قبل إظهار البيانات أو بدء المؤقتات.
11. وافق على الاستعادة، ثم انتظر commit/verification/reload. سجّل النتيجة ورموز الخطأ.
12. صدّر قراءة مقارنة بعد الاستعادة من test harness، وقارن جميع الحقول والمجموعات مع baseline canonical.
13. افتح التطبيق مرة ثانية وتحقق من عدم إعادة تطبيق النسخة أو تكرار أي جلسة/عملية.
14. أعد الاختبار على تثبيت Debug نظيف ثانٍ إذا كان transport يدعم ذلك، دون استخدام بيانات إنتاج.

**ملاحظة bmgr:** توثيق Android يشرح استخدام adb shell bmgr backupnow <package> ثم إزالة التطبيق وإعادة تثبيت APK لاختبار الاستعادة. كما يحذر مرجع bmgr من أن أمر bmgr restore لا يعمل للنسخ المشفرة؛ لذلك يستخدم اختبار النسخة المشفرة مسار uninstall/reinstall/restore أو test harness رسمي مناسب، ولا يعتمد على bmgr restore وحده.

## 6. سيناريوهات الفشل الإلزامية

كل سيناريو يستخدم جهاز/تثبيت Debug وDataset اصطناعياً، ويحفظ قبل الاختبار بصمات مفاتيح التخزين الثمانية:

| الحالة | طريقة الاختبار | معيار النجاح |
|---|---|---|
| ملف مفقود | حذف ملف النسخة من حالة Debug قبل startup | يبدأ التطبيق ببياناته الحالية دون محاولة استعادة |
| ملف مبتور | اقتطاع bytes من نهاية ciphertext | يرفض قبل أي كتابة |
| تغيير byte | تعديل ciphertext مع إبقاء hash أو إعادة حسابه في fixture | يفشل hash/GCM auth ولا يتغير أي مفتاح |
| كلمة مرور خاطئة | إدخال passphrase غير صحيحة | رفض آمن ولا تتغير البيانات |
| نسخة مستقبلية | payloadSchemaVersion أعلى من المدعوم | رفض مع رسالة تحديث |
| مخطط قديم مدعوم | fixture V1 معروف ومختبر | يمر عبر migration staging فقط ثم يطابق قواعد التوافق |
| معرف مهمة مكرر | تكرار task.id في fixture | رفض قبل journal/apply |
| مشروع مفقود | task.projectId غير موجود بالمشاريع | رفض قبل journal/apply |
| سجل اعتماد فاسد | revision أو target أو operationId غير متسق | رفض النسخة وعدم خفض ledger الموجود |
| مساحة تخزين غير كافية | حقن ENOSPC عند حفظ Journal ثم أثناء temp payload/apply | إن فشل Journal لا تبدأ الاستعادة؛ وإن فشل التطبيق يتم rollback متحقق |
| فشل قراءة مفتاح | حقن read failure لمفتاح من الثمانية | لا تبدأ الكتابة أو يبقى Recovery Required مع Journal |
| فشل كتابة مفتاح | حقن failure لكل موضع كتابة بالتتابع | عودة المفاتيح إلى baseline byte-for-byte أو Recovery Required بلا فتح التطبيق |
| قتل التطبيق بعد PREPARED | إيقاف العملية بعد تثبيت Journal | startup يستعيد الحالة السابقة ويتحقق |
| قتل التطبيق في منتصف APPLYING | الإيقاف بعد كل مفتاح على حدة | لا تعرض الحالة الجزئية؛ rollback كامل |
| قتل التطبيق بعد VERIFYING | الإيقاف قبل commit marker | تحقق hashes ثم commit أو rollback وفق Journal |
| rollback failure | فشل متعمد في استرجاع مفتاح | يبقى التطبيق read-only وJournal محفوظاً |
| تكرار الاستعادة | تطبيق backupId نفسه مرتين | لا append ولا تضاعف sessions/operations |
| تعارض بيانات الجهاز | dataset الحالي مختلف عن payload | معاينة واضحة؛ استعادة كاملة أو إلغاء بلا تغيير |
| إعداد notifications | استعادة enabled على جهاز لا يملك الإذن | يحفظ التفضيل ويعرض حالة الإذن الحقيقية |
| المؤقت | Stopwatch/Pomodoro كانت تعمل قبل النسخ | المستعاد متوقف عند captured elapsed ولا يضاف زمن الانقطاع |

## 7. حد الحجم السحابي — بوابة قبول مستقلة

- الملف النهائي الواحد الذي تسمح به قاعدة cloud-only يجب ألا يتجاوز 1.8 MiB، ويقاس بعد UTF-8 serialization وBase64 والتغليف والتشفير.
- على Android 12+ تشير وثائق Android لاختلاف حد cloud backup (2 MiB) عن D2D transfer (2 GiB). لا يجوز الاستناد إلى حد D2D لأن هذه السياسة تستبعد النقل بين الأجهزة.
- حد 10 MiB الذي يطبقه مستورد JSON اليدوي لا علاقة له بحصة Android Auto Backup.
- إذا تجاوزت البيانات 1.8 MiB، يجب أن يرفض المنتج إنشاء/تحديث النسخة السحابية وأن يبقي الملف السابق السليم كما هو. لا truncate أو omit أو split في هذا التصميم.
- يجب اختبار ملف يساوي الحد أو يقل عنه وملف يتجاوزه ببايت واحد. أي تجاوز أو تغيير صامت في البيانات FAIL.

مرجع: https://developer.android.com/identity/data/testingbackup

## 8. طريقة المقارنة ومعيار سلامة البيانات

تجرى المقارنة على canonical logical records لكل المجموعات:

- عدد المهام وحالاتها وجميع حقولها بما فيها recurrence/checklist/projectId/actual seconds.
- IDs المشاريع وعلاقات المهام بالمشاريع.
- عدد وتاريخ Daily logs وجميع الحقول.
- كل creditOperations بالترتيب، operationId، revision، previous/target seconds، ومطابقة رصيد المهمة الأخير.
- جميع sessions القديمة وV2؛ لا duplicate في id/sessionId/transactionId.
- الأفكار والخواطر ومعرفاتها ومحتواها.
- Focus settings وtheme/app settings وتواريخ التكرار.
- Focus timer: نفس mode/phase/elapsed/remainder/cyclePosition/task reference/confirmation، مع running=false وstartedAt=null.
- Notifications preference، مع إعادة إنشاء platform scheduling state وعدم نقل IDs القديمة.

الاستثناءات الوحيدة يجب أن تذكر في العقد قبل الاختبار، مثل إنشاء backupId جديد أو وقت Restore audit. لا تستثنِ حقلاً من المقارنة بعد رؤية mismatch.

### قرار PASS

PASS فقط إذا:
- الملف المشفر حُفظ واستُرجع عبر Android Backup transport الفعلي.
- نجح فك التشفير والـschema validation وrestore journal.
- تساوت بيانات المجموعات بعد الاستعادة مع baseline حسب القواعد المعتمدة.
- لم يفقد أو يتكرر أي معرف أو عملية اعتماد أو جلسة.
- بقي المؤقت متوقفاً، ولم يدخل الزمن المنقطع في المدة.
- كل حالات الفشل رفضت بأمان أو استعادت baseline كاملة.
- لم تبدأ الكتابات أو المؤقتات قبل حسم الاستعادة.
- توثقت النتائج على SHA واحد واجتازت CI على SHA نفسه.
- استكمل المراجع المستقل مراجعة الأدلة وقرر قبولها.

### قرار FAIL / HOLD

فشل أي مقارنة، أو اختلاف غير مفسر، أو ظهور بيانات جزئية، أو عدم عودة rollback، أو فقد عبارة المرور/تجاوز التشفير، أو استعادة غير مثبتة من Android transport، أو CI فاشل، أو غياب مراجع مستقل = FAIL/HOLD. لا تتحول النتيجة إلى PASS بسبب نجاح XML أو Unit Tests.

## 9. الأدلة الواجب إرفاقها

- نوع الجهاز والطراز، Android version/API، build fingerprint، security patch، WebView version، GMS/transport version عند الحاجة.
- Branch/SHA للتطبيق، Build workflow/run ID، Artifact ID، اسم APK وSHA-256 للـAPK الخام، package id، versionName/versionCode، وشهادة توقيع Debug.
- backup transport المختار، إعداد backup manager، مخرجات bmgr وسجل Logcat بعد إزالة القيم الحساسة.
- SHA-256 وحجم الملف المشفر فقط؛ لا ترفق عبارة المرور أو plaintext أو نسخة مستخدم.
- صور/تسجيل للخطوات ونتائج المعاينة والرسائل بعد التأكد من عدم ظهور بيانات شخصية.
- baseline manifest يحتوي counts وhashes، ومقارنة ما بعد الاستعادة، وسجل كل fault injection والنتيجة.
- نسخة اختبار تالفة وfixture مستقبلي اصطناعيان يمكن مشاركتهما.
- قرار PASS/FAIL مع اسم المراجع المستقل وصفته وتاريخ مراجعته ورابط مراجعة GitHub.

## 10. أدوات Android الرسمية

- Test Backup and Restore: https://developer.android.com/identity/data/testingbackup
- bmgr: https://developer.android.com/tools/bmgr
- Android Auto Backup: https://developer.android.com/identity/data/autobackup

تشرح وثائق Android استخدام bmgr وadb وlogcat لاختبار النسخ، وتوصي بالتحقق من ظهور الإعدادات والبيانات بعد إعادة التثبيت. يجب أن يتوافق اختبار المشروع مع سياسة cloud-only الحالية، ولا يدعي دعم D2D المستبعد في XML.

## 11. سجل نتائج الاختبار — يملأ بعد التنفيذ فقط

| البند | النتيجة الفعلية |
|---|---|
| الجهاز / Android / WebView | لم ينفذ |
| المصدر SHA / APK SHA-256 | لم ينفذ |
| Backup transport / run | لم ينفذ |
| payload size / SHA-256 | لم ينفذ |
| task/project/log/ledger/session counts قبل/بعد | لم ينفذ |
| canonical hash comparison | لم ينفذ |
| failure injection / rollback | لم ينفذ |
| صور أو تسجيل | لم ينفذ |
| اسم المراجع المستقل / التاريخ / قرار المراجعة | لا يوجد مراجع موثق بعد |
| قرار Round-trip | **NOT RUN / HOLD** |

**هذه خطة اختبار وليست تقرير نجاح. لا توجد حالياً أدلة Round-trip فعلية على جهاز Android لهذا المسار.**
