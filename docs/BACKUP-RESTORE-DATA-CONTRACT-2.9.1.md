# عقد Backup/Restore الموحد — TimeTasks Cloud Envelope v1

- الحالة: GATE 1A DRAFT — جاهز لمراجعة المنسق، غير معتمد وغير منفذ
- خط أساس المختبر فقط: 38cf30d97056f667ebc2e9d7b64fb2934ad74044
- هذا SHA ليس SHA العقد، وليس فرع main أو فرع الاستقرار.
- مرجع جرد الحقول: المصدر عند خط الأساس أعلاه؛ لا تُقرأ أو تُكتب بيانات مستخدم حقيقية في المختبر.

## 1. قرارات العقد

1. النسخة السحابية ملف محمول مشفر على مستوى التطبيق، مستقل عن تصدير JSON اليدوي.
2. التشفير AES-256-GCM. اختيار KDF وملفه موثق في ADR منفصل.
3. لا تعديل للتخزين قبل فك التشفير، والتحقق من الغلاف والحمولة والعلاقات والـLedger بالكامل.
4. الاستعادة استبدال صريح للمجموعات المحمولة، وليست دمجاً أو «آخر كتابة تفوز».
5. كل الاختبارات تستخدم بيانات اصطناعية فقط. Native state وtokens وIDs المنصة لا تنتقل بين الأجهزة.

## 2. Canonical JSON وUTF-8

- المعيار: RFC 8785 JSON Canonicalization Scheme (JCS).
- الإدخال UTF-8 صحيح بلا BOM. يُرفض UTF-8 غير الصحيح أو Unicode غير الصالح.
- يجب اكتشاف المفاتيح المكررة ورفضها أثناء parsing الخام؛ لا يجوز ترك القرار لـJSON.parse أو قبول first-wins/last-wins.
- لا تطبّق Unicode normalization على محتوى JSON عند canonicalization؛ JCS يحافظ على قيم السلاسل كما هي. عبارة المرور وحدها تطبّع NFC قبل تحويلها إلى UTF-8 وفق ADR.
- يمنع NaN وInfinity و-0 حيث يخالف المجال الدلالي، وتفرض جميع حقول المدد والاعتمادات أعداداً صحيحة آمنة.
- الكائنات canonical تخرج دون مسافات زائدة، وترتيب المفاتيح حسب JCS. لا تستعمل JSON.stringify كبديل عن JCS إلا بعد إثبات تطابق كامل.
- يمنع أي اعتماد على ترتيب خصائص كائن JavaScript أو ترتيب مفاتيح map في Kotlin.

## 3. الغلاف الخارجي

الحقول المطلوبة:
- format: com.abac332211.timetasks.android-cloud-backup
- envelopeVersion: 1
- kdf: الاسم وإصدار الخوارزمية ومعلمات الملف الثابتة وsalt.
- cipher: AES-256-GCM، nonce، tagLengthBits=128.
- ciphertext: Base64 للـciphertext متبوعاً بوسم GCM ذي 16 بايت.
- ciphertextSha256: 64 حرفاً hex صغيرة.

قواعد:
- salt عشوائي 16 بايت على الأقل، nonce عشوائي 12 بايت. لا يعاد استخدام nonce مع المفتاح نفسه.
- يتحقق التطبيق من اسم الخوارزمية والإصدار والمعلمات والأطوال والحدود قبل أي KDF مكلف.
- لا يسمح الغلاف بأي حقل مجهول أو مكرر أو نوع غير مطابق.
- أي خوارزمية أو معلمات غير مدعومة ترفض. لا downgrade ولا تخفيف صامت للمعلمات.
- تغيير KDF أو canonicalization أو envelope أو AAD ينتج إصدار بروتوكول جديداً وGolden Vectors جديدة.

## 4. AAD والـHashes

AAD هي بايتات UTF-8 الناتجة حرفياً عن JCS للكائن التالي، دون ciphertext أو hash أو salt أو nonce:
{
  "cipher": {"name":"AES-256-GCM","tagLengthBits":128},
  "envelopeVersion":1,
  "format":"com.abac332211.timetasks.android-cloud-backup",
  "kdf": {"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"passes":2,"version":19}
}

salt يدخل كمدخل KDF، وnonce يدخل كـGCM IV؛ لا يكرران داخل AAD في v1. تغيير salt يغير المفتاح المشتق، وتغيير nonce يغير IV، وفي الحالتين يجب أن تفشل مصادقة GCM. التمثيل النهائي الدقيق للـAAD مثبت في Golden Vector GV-AEAD-001.

- ciphertextSha256 = SHA-256(ciphertextBytes || tagBytes). هذا فحص فساد/نقل فقط وليس مصادقة.
- payloadSha256 = SHA-256(JCS(payload بعد حذف عضو payloadSha256)).
- مصادقة البيانات تأتي من GCM tag وAAD، لا من SHA وحده.
- يجب تثبيت ترتيب التحقق: حدود/صيغة الغلاف، ثم ciphertext hash، ثم KDF، ثم GCM authentication، ثم plaintext hash، ثم schema/relations. لا تُتاح plaintext للـvalidator قبل نجاح GCM.

## 5. الحمولة المحمولة

الحقول الخارجية للحمولة: payloadSchemaVersion=1، backupId UUID، createdAt UTC ISO-8601 milliseconds، appVersion، storageSchemaVersion، source=android-cloud-backup، payloadSha256، backup.

داخل backup: backupFormatVersion=2، schemaVersion=2، exportedAt، appVersion، data.

مجموعات data المطلوبة صراحة:
settings، tasks، dailyLogs، creditOperations، projects، thoughts، mentalInbox، focusSessions، focusTimer، focusSettings، notifications.
المصفوفة الفارغة تعني لا سجلات. غياب مجموعة مطلوبة أو وجود null بدلاً منها يرفض. لا يملأ المصدر مجموعة مفقودة ببيانات الجهاز الحالي.

### Field mapping
- الخريطة التفصيلية لكل حقل ومصدره ونوعه وحدوده وmissing/null وlegacy/V2 وportable/native موجودة في [BACKUP-RESTORE-FIELD-MAP-2.9.1.md](BACKUP-RESTORE-FIELD-MAP-2.9.1.md).
- خريطة المصدر تشمل constructors وvalidators والـstorage keys في baseline SHA المسجل. لا opaque pass-through؛ unknown fields أو _healed markers توقف التصدير وتحافظ على المصدر.
- الاختبارات fixture IDs موصوفة في الخريطة، لكنها لم تنفذ بعد (Gate 1B).
- لا تنقل Android notification IDs أو permissions. mapping مرجعه buildBackupObject عند baseline SHA المسجل، وليس إذناً بقراءة بيانات إنتاج.

### السماح والرفض
- تحفظ الحقول التاريخية opaque الموثقة التي تنتمي إلى سجل محمول؛ لا تسقط بصمت.
- لا تقبل مفاتيح Native/internal أو tokens أو platform IDs أو journal/control markers أو حقول unknown خارج مخطط الإصدار. يحدّد كل إصدار allowlist صريحاً لكل سجل.
- أي توسعة للحقول تتطلب تحديثاً إصدارياً وfixture. لا تستخدم pass-through مفتوحاً يسمح بتمرير أسرار أو حقول منصة.
- taskId في focusTimer: الحقل مطلوب. null يعني صراحةً أن المؤقت غير مرتبط بمهمة. غياب الحقل أو undefined أو النوع الخاطئ يرفض. إذا كان عدداً صحيحاً موجباً فيجب أن يوجد task.id نفسه داخل النسخة؛ وإلا ترفض النسخة. لا تحويل تلقائي إلى null.
- pendingNotificationFinish يجب أن يكون null في نسخة محمولة؛ إذا كان غير null يرفض التصدير حتى تسوية الإجراء المعلق والتحقق من الحالة.
- pendingStopwatchTransaction وpendingFocusCommit ومعاملات import/reset/migration/rolling-restore الداخلية لا تُصدّر مطلقاً؛ وجود أي معاملة غير محسومة يمنع التصدير.
- nativeSessionToken وhandledNotificationActionIds وnative clock anchors وnotification handles لا تنتقل.

## 6. Credit Ledger — اعتمادات زمنية

الوحدة هي الثانية الصحيحة، لا عملة ولا minor units. الحقول الحالية التي يستند إليها العقد: actualSeconds وcreditedSeconds وcreditRevision وcreditSchemaVersion وlastCreditOperationId.

- كل قيمة ثوانٍ وكل revision وtask ID وعدادات Ledger عدد صحيح غير سالب/موجب وفق المجال، ولا يتجاوز Number.MAX_SAFE_INTEGER (9,007,199,254,740,991). Kotlin يستخدم Long مع رفض أي قيمة فوق الحد نفسه.
- لا floating point للرصيد أو المدد المجمعة. actual (بالدقائق للعرض القديم) يساوي floor(actualSeconds / 60).
- سجل العملية يتضمن recordVersion، operationId UUID، kind، taskId، revision، previousSeconds، targetSeconds، source، sessionId، createdAt. سجل session يتضمن measuredSeconds وcreditedSeconds؛ sessionId يساوي operationId. سجل manual_adjustment يكون sessionId=null وsource=manual_adjustment.
- ترتيب الحسم لكل مهمة بواسطة revision تصاعدياً. createdAt بيانات تدقيق فقط، ولا يستخدم للترتيب أو فض التعادل.
- ترتيب المصفوفة canonical: taskId تصاعدياً ثم revision تصاعدياً؛ لا يوجد عمليتان للمهمة نفسها على revision واحد، ولا فجوات revisions.
- أول revision يساوي 1. إذا كان للمهمة رصيد افتتاحي تاريخي بلا Ledger، يبقى كما هو بلا اختراع عملية؛ تسجل حالة المهمة creditRevision=0 وlastCreditOperationId=null. أول عملية فعلية revision=1 وpreviousSeconds يساوي الرصيد الافتتاحي (أو null إذا لم يوجد رصيد).
- لا تخترع عمليات تاريخية لأرصدة legacy. لا تعيد حساب التاريخ بما يغيّر الرصيد.
- exact replay: operationId/sessionId والحقول كلها متطابقة => duplicate/no-op. نفس الهوية مع أي اختلاف، أو هوية موجودة مربوطة بمهمة/جلسة أخرى => conflict/refuse.
- العملية الجديدة تقبل فقط إذا كانت revision التالية وpreviousSeconds يساوي آخر targetSeconds. overflow أو negative أو mismatch يرفض.
- يطابق آخر targetSeconds مع task.actualSeconds، وcreditRevision مع عدد العمليات، وlastCreditOperationId مع آخر عملية.
- حد التخزين 10,000 عملية في v1. لا حذف أو قص أو ضغط مع فقد أو تقسيم صامت. عند 10,000 exact replay يظل no-op؛ عملية جديدة ترفض مع سبب واضح. 10,001 ledger غير صالح.
- السجلات التاريخية تبقى حتى عند حذف المهمة؛ task IDs التاريخية لا يعاد تخصيصها. لا تمسح أو تختصر هوية عملية قبل expiry policy مستقلة (غير موجودة في v1).

## 7. حدود الحجم والضغط

- حد المنتج الحالي في المسودة 1,887,436 بايت (floor 1.8 MiB) شاملاً JSON وBase64 والـmetadata والـciphertext والـtag؛ هذا ليس حصة Android.
- قياس fixtures الاصطناعية موثق في [BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md](BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md). سجل 10,000 عملية وحده ينتج 4,144,398 بايت ويجاوز الحد بمقدار 2,256,962 بايت؛ لذلك لا يتوافق ضمان 10,000 عملية قابلة للتصدير مع السقف الحالي.
- لا ضغط في Cloud Envelope v1. لا حذف أو قص أو split أو truncate. تجاوز الحد يرفض التصدير ويحافظ على آخر ملف سليم.
- مسألة التوافق بين حد Ledger وحد الحجم، واختيار الحد الدقيق القابل للتمثيل في JCS+Base64، مانع Gate 1A مفتوح؛ لا يغيّر هذا المستند الحد أو الاحتفاظ بالسجل بصمت.
- حد مستورد JSON اليدوي الحالي 10 MiB مستقل ولا يرفع سقف Cloud Backup.

## 8. مفاتيح النسخة

- مفتاح النسخة المحمولة يشتق من عبارة مرور المستخدم عبر KDF في ADR-001؛ لا يحفظ في LocalStorage أو SharedPreferences أو ملف أو log.
- مفتاح Journal المحلي ينشأ في Android Keystore ولا يغادر الجهاز ولا يدخل النسخة المحمولة.
- فقدان عبارة المرور يعني تعذر فك النسخة. فقدان مفتاح Keystore المحلي لا يبرر تخمين Snapshot؛ يوقف الاستعادة المحلية ويعرض Recovery Required.
- لا يرسل Native file bridge عبارة المرور أو plaintext؛ يستقبل/يعيد ciphertext فقط.
- لا نقل لمفتاح Keystore من A إلى B. يجب أن تنجح استعادة B باستخدام العبارة/الآلية المحمولة وحدها.

## 9. التوافق والرفض

- v1 يقبل envelopeVersion=1 وpayloadSchemaVersion=1 وschemaVersion=2 فقط.
- unsupported future version، KDF profile غير معروف، duplicate JSON keys، missing required field، unknown field، corrupted hashes، GCM failure، invalid IDs/refs، Ledger conflict، pending internal transaction، malformed timer أو oversized data => رفض قبل أي كتابة.
- migration يعمل على staged immutable copy فقط، وبـfixtures مستقلة. لا تكميل من بيانات الجهاز ولا repair صامت.
- لا يبدأ التنفيذ قبل اعتماد المنسق Gate 1A على SHA كامل لهذا العقد وخريطة الحقول وADR والـvectors وقياس الحجم وتصميم Journal معاً.

## 10. الحالة

هذه مواصفة Gate 1A للمراجعة فقط. لا توجد ادعاءات عن تنفيذ payload أو Native bridge أو Ledger 10,000 round-trip أو Android Restore. جميع اختبارات الأجهزة والنقل بين جهازين وCloud transport: NOT RUN.


## 11. Revision notes — user review 2026-12-07

- تمت إضافة المرجع التفصيلي Field-to-Source Map. أي حقل غير معروف أو سجل موسوم _healed يوقف التصدير بدلاً من إسقاط تاريخ غير مفهوم.
- توحيد ملف Argon2id في الغلاف وAAD على الاسم passes=2؛ واجهة Bouncy Castle المسماة withIterations تستقبل عدد passes فقط، ولا تغيّر تسمية wire contract.
- تعارض 10,000 Ledger مع حد الملف مثبت حسابياً؛ قرار السقف/سعة التصدير ما زال OPEN ولا يوجد تعديل صامت.
- Gate 1A غير معتمد، Gate 1B لم يبدأ، ولا تعديل في source/tests/production config.
