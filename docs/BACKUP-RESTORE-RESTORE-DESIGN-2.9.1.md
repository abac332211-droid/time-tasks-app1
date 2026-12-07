# تصميم مسار الاستعادة الآمن — TimeTasks Android Backup/Restore

- الحالة: **PROPOSAL / NOT APPROVED / NOT IMPLEMENTED**
- SHA خط الأساس: 291630d00b3a9f601d5a14698c6636a2646efd04
- يعتمد على عقد البيانات المقترح في BACKUP-RESTORE-DATA-CONTRACT-2.9.1.md.

## 1. النطاق والضمان المطلوب

المقصود استعادة ملف Android cloud payload المشفر إلى مجموعات تخزين التطبيق. لا يصف هذا إعادة تنفيذ الاستيراد اليدوي JSON من الصفر، ولا يعتبرها بديلاً عن Native file bridge.

الضمان المستهدف: لا تعرض واجهة التطبيق بيانات نصف مستعادة، ولا يسمح بدء المؤقت أو توليد مهام التكرار أو كتابة أي سجل أثناء عدم حسم الاستعادة. إذا تعذر إثبات نجاح الاستعادة أو التراجع، يبقى التطبيق مغلقاً أمام الكتابة ويعرض وضع استرداد واضحاً؛ لا يتظاهر بالنجاح.

لا يمكن جعل ثمانية مفاتيح localStorage معاملة مادية ذرية. المطلوب ذرية منطقية على مستوى التطبيق عبر startup gate وJournal دائم وتراجع متحقق، ويجب أن يراجع الخبير هذا الحد صراحةً.

## 2. حدود المكونات المقترحة

### JavaScript / WebView

- يبني لقطة البيانات المنطقية ويستعمل validator مشتركاً.
- يفك تشفير الحمولة ويتحقق من مخططها بعد التحقق من الغلاف.
- يكتسب Stopwatch Web Lock الحالي قبل أي تغيير.
- يطبق المجموعات الثماني بترتيب ثابت، ويقارن القيم بعد الكتابة.
- لا يبدأ timers أو recurring generation أو notification sync قبل قرار المنسق.

### Native Capacitor bridge — غير موجود حالياً

واجهة مستقبلية ضيقة:

- getBackupFileStatus() لمعرفة وجود الملف وحجمه وحالته فقط.
- readBackupCiphertext() لقراءة الملف المشفر إلى WebView.
- writeBackupCiphertextAtomically() لكتابة ملف مشفر إلى مؤقت ثم fsync/rename.
- prepareRestoreJournal() لحفظ نسخة التخزين السابقة مشفرة بمفتاح Android Keystore مع حالة transaction وbackupId.
- setRestoreJournalState() لتسجيل PREPARED/APPLYING/COMMITTED/ROLLING_BACK.
- readRestoreJournal() وclearRestoreJournal() لاستكمال recovery بعد process death.
- إدارة الملف السابق المؤقت وتنظيفه بعد commit متحقق.

لا يتلقى bridge مفتاح التشفير المحمول أو عبارة مرورها. ولا يكتب المفاتيح الثمانية في LocalStorage بنفسه؛ التطبيق يطبقها تحت القفل بعد إثبات وجود Journal.

## 3. مخطط الحالة

~~~mermaid
stateDiagram-v2
    [*] --> STARTUP_GATE
    STARTUP_GATE --> LOCAL_RECOVERY: journal موجود
    STARTUP_GATE --> CHECK_BACKUP: لا journal
    LOCAL_RECOVERY --> RECOVERY_REQUIRED: فشل الاسترداد أو القراءة
    LOCAL_RECOVERY --> CHECK_BACKUP: recovery حُسم وتحقق
    CHECK_BACKUP --> NORMAL_START: لا توجد نسخة cloud
    CHECK_BACKUP --> ENVELOPE_CHECK: توجد نسخة
    ENVELOPE_CHECK --> REJECTED: غلاف/حجم/خوارزمية غير صالحة
    ENVELOPE_CHECK --> PASSPHRASE: غلاف صالح
    PASSPHRASE --> REJECTED: كلمة مرور خاطئة أو tag failure
    PASSPHRASE --> PAYLOAD_VALIDATE: فك تشفير ناجح
    PAYLOAD_VALIDATE --> REJECTED: مخطط/معرف/مرجع غير صالح
    PAYLOAD_VALIDATE --> STAGED: التحقق كامل
    STAGED --> USER_DECISION: معاينة واضحة
    USER_DECISION --> NORMAL_START: المستخدم اختار التخطي
    USER_DECISION --> PREPARE_JOURNAL: المستخدم وافق
    PREPARE_JOURNAL --> RECOVERY_REQUIRED: تعذر حفظ Journal
    PREPARE_JOURNAL --> APPLYING: Journal durable
    APPLYING --> ROLLING_BACK: أي كتابة/قراءة راجعة فشلت
    APPLYING --> VERIFYING: جميع الكتابات تمت
    VERIFYING --> ROLLING_BACK: عدم تطابق/فشل تحقق
    VERIFYING --> COMMIT: التحقق الكامل ناجح
    COMMIT --> NORMAL_START: commit marker durable
    ROLLING_BACK --> NORMAL_START: rollback كامل ومتحقق
    ROLLING_BACK --> RECOVERY_REQUIRED: rollback غير مكتمل
    REJECTED --> NORMAL_START: لا تغيير في بيانات الجهاز
    RECOVERY_REQUIRED --> [*]
    NORMAL_START --> [*]
~~~

## 4. التسلسل التنفيذي

### المرحلة A — حارس البدء

1. تبدأ MainActivity / Capacitor مبكراً بإعلام طبقة التطبيق بأن حالة الاستعادة لم تُحسم بعد. لا يستدعي التطبيق loadData() أو مؤقتات التركيز أو recurring scheduler أو writers قبل رد المنسق.
2. يسأل Native bridge عن Journal غير محسوم. وجود Journal يسبق أي محاولة لقراءة نسخة cloud جديدة.
3. إن وجد Journal، ينفذ recovery المحلي. لا يفتح التطبيق للمستخدم قبل تحقق commit أو rollback.
4. عند عدم وجود Journal، يفحص وجود الملف في المسار المحدد وحجمه فقط.

### المرحلة B — فحص الملف وفك التشفير

5. يقرأ الملف المشفر كاملاً مع سقف حجم معلوم؛ لا يقبل stream ناقصاً أو يقتطع الملف.
6. يتحقق من format وenvelopeVersion والخوارزميات المسموحة والمعلمات وأطوال Salt/Nonce/Base64 وSHA-256.
7. يطلب عبارة المرور، ثم ينفذ مصادقة AES-GCM قبل إتاحة plaintext. أي كلمة مرور خاطئة أو tag غير صالح يعني رفضاً كاملاً.
8. يتحقق من payloadSchemaVersion وbackupId وcreatedAt وpayloadSha256 وbackupFormatVersion وschemaVersion.
9. يبني نسخة مرشحة immutable في الذاكرة أو مساحة staging، وينفذ migration للإصدارات القديمة المعتمدة فقط.
10. ينفذ تحققاً كاملاً على المجموعات والمعرفات والتكرار والعلاقات وسجل العمليات والمؤقت. أي فشل يوقف المسار قبل الكتابة.

### المرحلة C — المعاينة والموافقة

11. تعرض المعاينة مصدر النسخة وتاريخها وbackupId وإصدار المخطط وعدد المهام والمشاريع والجلسات والسجلات، وما سيستبدل وما سيعاد بناؤه.
12. توضح أن الاستعادة استبدال كامل للمجموعات المحددة وليست دمجاً؛ وتبين تعارض البيانات الحالية مع النسخة.
13. تتطلب موافقة صريحة. إذا اختار المستخدم التخطي، تبقى بياناته كما هي ولا يحذف الملف. يسجل التطبيق محلياً أن backupId تم تخطيه لمنع مطالبة متكررة بلا نهاية، مع إتاحة إعادة المحاولة من الإعدادات.
14. لا يعاد تطبيق backupId تلقائياً إذا سبق حسمه. إعادة الاستعادة يدوياً تحتاج تأكيداً جديداً؛ الاستبدال الكامل لا يضيف الجلسات مرة ثانية، ويستمر منع خفض سجل اعتمادات الرصيد.

### المرحلة D — القفل وتهيئة نقطة التراجع

15. يوقف التطبيق أوامر timer start/pause/finish/phase transition وتوليد المهام المتكررة والجدولة وكل writers الثانوية. تبقى واجهة الاستعادة وحدها نشطة.
16. يكتسب _withStopwatchTransactionLock أو نفس قفل التخزين المعتمد؛ لا ينشئ قفلاً موازياً.
17. يعيد قراءة مفاتيح التخزين الثمانية تحت القفل، ويفحص علامات import/reset/migration/rolling restore وpending Stopwatch/focus commit. عند تعذر قراءة أي مفتاح أو وجود معاملة غير محسومة، يرفض البدء دون كتابة.
18. يرسل لقطة القيم السابقة الخام إلى Native journal، ويشترط أن يحفظ Native bridge نسخة مشفرة في noBackupFilesDir مع backupId ومجموعة المفاتيح وبصمات SHA-256 وحالة PREPARED. لا تبدأ الكتابة قبل تأكيد journal durable.
19. يكتب انتقال APPLYING إلى Journal ذرياً، ثم يضع marker يربط العملية بالـbackupId.

### المرحلة E — التطبيق والتحقق

20. يطبق البيانات المرشحة على المفاتيح الثمانية بترتيب ثابت: main، projects، thoughts، mentalInbox، focusSessions، focusTimer، focusSettings، notifications. يجب أن تكون كل مجموعة حاضرة في عقد السحابة.
21. يقرأ كل مفتاح بعد كتابته ويطابق القيمة الخام مع القيمة المتوقعة. كل خطأ يوقف العملية ويبدأ rollback؛ لا يواصل إلى المجموعة التالية.
22. يعيد تشغيل validator الكامل على القراءة الراجعة لجميع المجموعات، لا على كائن الذاكرة وحده.
23. يتحقق من العلاقات والعدادات والدفتر: task/project refs، session and operation identities، revisions، رصيد كل مهمة، ومطابقة آخر عملية لآخر رصيد.
24. يتحقق من أن لقطة المؤقت متوقفة ولا تحمل pendingFocusCommit أو pendingStopwatchTransaction داخلياً، وأن الزمن المستعاد يساوي زمن اللقطة دون إضافة زمن انقطاع التطبيق.
25. يكتب COMMITTED إلى Journal بعد التحقق من البيانات، ثم يحسم marker. إذا قتل التطبيق بين marker وJournal أو بين الكتابة والتحقق، يحدد Journal عند الإقلاع هل يكتمل commit أم rollback.
26. لا يحذف الملف المشفر الأصلي. يبقى متاحاً للمستخدم وللاستعادة الصريحة. تحفظ علامة محلية lastAppliedBackupId ونتيجة العملية دون محتوى شخصي.
27. يمسح Journal السابق فقط بعد أن يصبح commit نهائياً ومتحققاً. بعد ذلك يعيد تحميل التطبيق، ويعيد بناء إشعارات المهام من بياناتها وبصلاحيات الجهاز الحالية، مع إبقاء المؤقت متوقفاً.

## 5. منع الكتابات المتنافسة

من STARTUP_GATE وحتى الحسم:

- لا يبدأ Stopwatch ولا Pomodoro ولا تتغير المرحلة.
- لا يعتمد جلسة ولا يعدل رصيد مهمة.
- لا ينشئ مولد التكرار مهاماً جديدة.
- لا تنفذ writers لمجموعات المشاريع أو الأفكار أو السجلات.
- لا تعاد جدولة إشعارات ولا تستخدم معرفات قديمة.
- لا يسمح لنافذة WebView ثانية بتعديل التخزين؛ يجب أن تشارك نفس Web Lock / gate.
- إذا تعذر اكتساب القفل، تتوقف الاستعادة ولا تكتب أي مفتاح.

## 6. اختلاف البيانات الحالية

- لا يوجد دمج تلقائي ولا «آخر كتابة تفوز» صامت.
- تعرض المعاينة counts وbackupId والوقت، وتشرح أن بيانات المجموعات المشمولة ستستبدل.
- تحتفظ الحالة الحالية في Journal قبل أي كتابة.
- إذا كان دفتر creditOperations في النسخة أقدم من هويات عمليات محفوظة على الجهاز، يرفض المسار افتراضياً؛ لا تمحى هويات سابقة قد تسمح بتكرار اعتماد جلسة قديمة.
- إذا كانت النسخة أقدم وتفتقد حقولاً اختيارية، يطبق محوّل معروف في staging فقط. لا تستخدم البيانات الحالية لتكميل سجلات النسخة دون قاعدة توافق صريحة ومختبرة.
- الاستعادة المتكررة لنفس النسخة تكون استبدالاً idempotent للمجموعات؛ لا append. يعاد فحص دفتر الاعتمادات قبل السماح بها.

## 7. سيناريوهات الفشل وسلوك الأمان

| الحالة | التصرف المطلوب | مصير البيانات الحالية |
|---|---|---|
| غياب الملف | بدء التطبيق بعد recovery المحلي العادي | لا تغيير |
| ملف صفري/مبتور/JSON غير صالح | رفض قبل import | لا تغيير |
| SHA أو GCM tag غير صحيح | رفض الملف | لا تغيير |
| كلمة مرور خاطئة | رسالة عامة وحد للمحاولات؛ لا log للسر | لا تغيير |
| خوارزمية أو schema مستقبلية غير مدعومة | رفض وطلب إصدار أحدث | لا تغيير |
| schema قديم مدعوم | migration في staging ثم validate كامل | لا تغيير قبل commit |
| معرّف مكرر أو مرجع project غير صالح | رفض قبل journal/apply | لا تغيير |
| مساحة تخزين غير كافية قبل journal | لا تبدأ transaction | لا تغيير |
| امتلاء التخزين أثناء التطبيق | إيقاف وrollback من Journal | الحالة السابقة أو Recovery Required |
| تعذر قراءة أحد مفاتيح الحالة الحالية | رفض قبل أول كتابة | لا تغيير |
| الكتابة أو read-back تفشل | rollback لجميع المفاتيح من snapshot | لا تظهر حالة جزئية |
| توقف العملية بعد PREPARED | startup recovery من Journal | لا كتابة غير محسومة |
| توقف العملية وسط APPLYING | startup يستعيد مفاتيح snapshot ويتحقق | لا يسمح ببدء التطبيق |
| توقف العملية بعد VERIFYING قبل COMMITTED | يفحص hashes ثم commit أو rollback | لا حالة ملتبسة |
| فشل قراءة/كتابة Journal | Recovery Required ولا يحذف marker | لا ادعاء نجاح |
| تكرار نفس الملف | منع auto-apply بواسطة backupId؛ restore صريح بتأكيد | استبدال لا append |
| اختلاف بيانات جهازين | لا تستورد علامات المعاملة المحلية أو notification IDs | لا دمج ضمني |

## 8. التراجع الآمن

- Journal يحتوي جميع القيم السابقة الثماني، بما فيها null للمفتاح غير الموجود، وبصمات للقيم وحالة العملية وbackupId.
- تحفظ نسخة journal مشفرة محلياً في مساحة مستثناة من Android backup وبمفتاح Android Keystore لا يغادر الجهاز.
- عند rollback يعاد كل مفتاح إلى القيمة الأصلية أو يحذف إذا كانت القيمة الأصلية null، ثم تقرأ المفاتيح كلها للتحقق.
- لا يحذف Journal أو marker بعد فشل جزئي في rollback.
- إذا لم ينجح rollback أو تعذرت قراءة journal، يعرض التطبيق شاشة Recovery Required تمنع جميع writers والمؤقتات وتطلب مسار دعم آمن؛ لا يتلف النسخة السابقة بمحاولة غير موثقة.
- لا تدعي الواجهة أن كل البيانات عادت ما لم تنجح مقارنة القراءة الراجعة لكل مفتاح.

## 9. استرداد الانقطاع عند بدء التشغيل

1. لا Journal ولا marker: ابدأ recovery العادي ثم افحص backup payload.
2. Journal PREPARED دون APPLYING: تحقق من بصمات الحالة ثم أغلق العملية بأمان.
3. Journal APPLYING: أعد snapshot الأصلية لكل المفاتيح، اقرأها وتحقق منها، ثم أزل marker وJournal.
4. Journal VERIFYING: إذا طابقت كل القيم hashes المتوقعة وكان سجل الانتقال سليماً، يمكن إتمام COMMITTED؛ وإلا ارجع إلى snapshot.
5. Journal COMMITTED: تحقق من الحالة المستهدفة والـbackupId ثم نظّف Journal والعلامة.
6. Journal تالف أو ناقص أو غير معروف: لا تخمن الحالة ولا تكتب من النسخة الواردة؛ اترك التطبيق في Recovery Required.

كل انتقال Journal يكتب إلى ملف مؤقت ثم fsync/rename في نفس نظام الملفات. يجب اختبار هذه المتانة على Android فعلي، لا بمحاكاة JavaScript فقط.

## 10. سجل التدقيق والرسائل

يسجل فقط backupId وإصدارات المخطط ووقت البدء/الانتهاء والنتيجة وعدد المجموعات وعدد السجلات ورمز خطأ ثابت مثل READ_FAILED أو AUTH_FAILED أو STORAGE_FULL أو VERIFY_MISMATCH.

لا تسجل أسماء المهام أو نصوص الأفكار أو كلمات المرور أو plaintext JSON أو محتوى ملف النسخة.

## 11. شروط بدء التنفيذ

لا يبدأ تنفيذ Native bridge أو تعديلات XML حتى:

1. اعتماد Data Contract.
2. اعتماد التصميم من مراجع Android Storage/Capacitor/Data Recovery مستقل.
3. اعتماد حدود localStorage/Journal وعدم الادعاء بالذرية الفيزيائية.
4. اعتماد نسخة النموذج التجريبي المحدود على فرع منفصل.
5. تشغيل CI على SHA واحد ناجح، ثم Round-trip Android حقيقي.
6. بقاء Release version وmain دون تعديل إلى أن تصدر موافقة منفصلة.

**النتيجة: تصميم مقترح محافظ. لا توجد دعوى بأن restore bridge أو journal أو startup gate قد تم تنفيذها.**
