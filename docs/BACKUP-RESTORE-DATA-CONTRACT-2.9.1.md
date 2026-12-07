# عقد بيانات Backup / Restore المقترح — TimeTasks 2.9.1

- الحالة: **PROPOSAL / NOT APPROVED / NOT IMPLEMENTED**
- المرجع المصدري: الفرع codex/v2.9.1-stability عند SHA 291630d00b3a9f601d5a14698c6636a2646efd04.
- الغرض: عقد صريح لنسخة Android السحابية المشفرة؛ لا يستبدل صيغة JSON اليدوية الحالية قبل اعتماد ترحيل منفصل.

## 1. مبادئ العقد

1. ملف النسخة يمثل الحالة المنطقية الكاملة القابلة للاستعادة، وليس لقطة عشوائية لمفاتيح التخزين الداخلية.
2. لا توجد كتابة إلى بيانات المستخدم قبل قراءة الملف كاملاً وفك تشفيره والتحقق من مخططه ومعرفاته وعلاقاته.
3. لا يعاد توليد أي معرّف عند التحقق أو الاستعادة. النسخة غير السليمة ترفض، ولا تصلح بصمت.
4. تبقى مجموعات السجل وسجل عمليات الرصيد والجلسات كما هي؛ لا يجوز إسقاط الحقول الاختيارية غير المعروفة أو إعادة حساب التاريخ بصمت.
5. كل قسم مطلوب في نسخة السحابة الجديدة حاضر صراحةً. المصفوفة الفارغة تعني «لا توجد سجلات»، أما غياب حقل مطلوب أو null فيرفض.
6. الاستعادة استبدال كامل بعد موافقة المستخدم، لا دمج تلقائي؛ الاحتفاظ بالحالة السابقة للتراجع إلزامي.
7. النسخة السحابية مشفرة على مستوى التطبيق. سياسة تشفير Android الإضافية لا تحل محل هذا التشفير.

## 2. مسار الملف وإصدارات المخطط

- المسار النسبي داخل Android app-private files: timetasks/cloud-backup-v1.json.
- المسار المطلق المنطقي: Context.getFilesDir()/timetasks/cloud-backup-v1.json، ضمن نطاق file الذي تشير إليه سياسة XML الحالية.
- الاسم ثابت لأن سياسة Android تسمح بالملف المحدد فقط؛ لا ينشأ مسار آخر غير مشمول.
- اسم الملف لا يحوي اسم المستخدم أو المهمة أو التاريخ أو معلومة شخصية.
- envelopeVersion=1 يصف غلاف التشفير.
- payloadSchemaVersion=1 يصف عقد الحمولة السحابية.
- backupFormatVersion=2 يبقى رقم صيغة JSON الحالية المضمّنة.
- schemaVersion=2 يبقى إصدار مخطط التخزين الحالي عند رأس المراجعة.
- appVersion داخل الملف يعكس قيمة المصدر الفعلية 2.9.0، وليس اسم الفرع 2.9.1.

هذه أرقام مستقلة ولا يجوز دمجها في رقم واحد أو رفع إصدار التطبيق ضمن تنفيذ العقد.

## 3. شكل الغلاف الخارجي

الغلاف الخارجي JSON واضح البنية، لكنه لا يحتوي بيانات المهام أو الأسماء أو الإعدادات أو السجلات. الحقول المقترحة:

~~~json
{
  "format": "com.abac332211.timetasks.android-cloud-backup",
  "envelopeVersion": 1,
  "kdf": {
    "name": "PBKDF2-HMAC-SHA-256",
    "iterations": 600000,
    "salt": "BASE64_16_RANDOM_BYTES"
  },
  "cipher": {
    "name": "AES-256-GCM",
    "nonce": "BASE64_12_RANDOM_BYTES",
    "tagLengthBits": 128
  },
  "ciphertext": "BASE64_CIPHERTEXT_AND_GCM_TAG",
  "ciphertextSha256": "64_LOWERCASE_HEX_CHARACTERS"
}
~~~

قواعد الغلاف:

- يرفض أي حقل خوارزمية أو معلمة خارج القائمة المدعومة. الإصدار 1 يثبت iterations على 600000 حتى لا يتحكم ملف غير موثوق في كلفة الاشتقاق.
- Salt عشوائي مستقل بطول 16 بايت على الأقل، والـnonce عشوائي بطول 12 بايت ولا يعاد استخدامه مع المفتاح نفسه.
- AES-GCM يستخدم وسم مصادقة 128-bit. SHA-256 للـciphertext فحص سريع للفساد؛ لا يحل محل مصادقة GCM.
- تمرر بيانات تعريف الغلاف الثابتة كـAdditional Authenticated Data حتى لا يمكن تبديل الخوارزمية أو الإصدار أو الملح دون كشف.
- أي خطأ Base64 أو طول أو hash أو tag أو JSON يؤدي إلى الرفض قبل لمس تخزين التطبيق.
- لأن سياسة هذا المشروع تستهدف cloud backup فقط وتستبعد device-to-device transfer، يفرض عقد cloud v1 حداً تطبيقياً أقصى قدره **1.8 MiB للملف المشفر كاملاً** (بما في ذلك JSON envelope وBase64 والـmetadata)، بهامش أدنى من سقف Android cloud backup البالغ 2 MiB على Android 12+ وفق وثائق Android. هذا القيد مستقل عن حد 10 MiB لمسار استيراد JSON اليدوي في WebView، ولا يعني أن هذا الحد اليدوي صالح لملف Android Auto Backup. يجب قياس الحجم النهائي بالبايت قبل الكتابة، ورفض النسخة التي تتجاوز 1.8 MiB مع إظهار سبب واضح؛ لا قص ولا تقسيم ولا إسقاط سجلات بصمت. أي قرار لتغيير المسار/التقسيم أو دعم D2D يتطلب مراجعة سياسة XML وعقداً جديداً واختباراً مستقلاً.

مرجع الحد: https://developer.android.com/identity/data/testingbackup (تمييز حد cloud backup عن D2D في Android 12+) وhttps://developer.android.com/identity/data/autobackup.

## 4. التشفير وإدارة المفاتيح

### 4.1 تشفير النسخة المحمولة

- الخوارزمية: AES-256-GCM.
- اشتقاق المفتاح من عبارة مرور يضعها المستخدم بواسطة PBKDF2-HMAC-SHA-256 مع 600000 تكرار وSalt عشوائي.
- واجهة Android تطلب عبارة مرور قوية عند تفعيل النسخ، ثم تطلبها عند الاستعادة. حد أدنى مقترح 16 محرفاً مع إرشاد إلى عبارة مرور طويلة وفريدة.
- توحّد عبارة المرور Unicode إلى NFC وتحوّل إلى UTF-8 قبل الاشتقاق؛ تستخدم عملية التصدير والاستعادة قاعدة التطبيع نفسها.
- تقع عملية اشتقاق المفتاح والتشفير وفك التشفير داخل سياق التطبيق الآمن باستخدام Web Crypto بعد إثبات توفر crypto.subtle على WebView المستهدف. لا يرسل نص البيانات أو عبارة المرور إلى Native file bridge؛ لا يتلقى الجسر إلا الغلاف المشفر.
- إذا لم تتوفر خدمة التشفير أو فشلت أو تعذر التحقق من بيئة آمنة، يفشل المسار مغلقاً؛ لا ينشأ ملف نصي غير مشفر كبديل صامت.
- لا تحفظ عبارة المرور أو المفتاح المشتق في LocalStorage أو SharedPreferences أو ملف أو log أو crash report. يبقى المفتاح في الذاكرة لأقصر زمن ممكن.
- فقدان عبارة المرور يعني تعذر فك النسخة؛ لا يوجد مفتاح خلفي ولا تجاوز استرداد. يجب إظهار هذا التحذير قبل تفعيل الميزة.

توصية PBKDF2-HMAC-SHA-256 بـ600000 تكرار متسقة مع OWASP Password Storage Cheat Sheet. يلزم اختبار زمن فك التشفير على الجهاز الأضعف قبل الاعتماد، ولا تخفّض المعلمة تلقائياً بناءً على ملف وارد.

### 4.2 حماية سجل التراجع المحلي

- نسخة التراجع عن الاستعادة ليست نسخة سحابية محمولة.
- يحفظ Native bridge journal مؤقتاً في noBackupFilesDir، ويشفّر بمفتاح محلي ينشأ ويحفظ داخل Android Keystore.
- لا يصدر مفتاح Keystore ولا يضمّن في cloud payload؛ اختلاف الجهاز يعني أن مفتاح Journal القديم لا ينتقل معه، وهذا مقصود.
- يحذف Journal فقط بعد حسم commit أو rollback والتحقق منه. إذا تعذر الحسم يبقى التطبيق في وضع استرداد مغلق.

### 4.3 حدود Android Auto Backup

قواعد clientSideEncryption وdisableIfNoEncryptionCapabilities شروط قبول/استبعاد لدى خدمة النسخ الاحتياطي في Android. وهي لا تثبت أن التطبيق أنتج ملفاً مشفراً بكلمة مرور أو أن الاستعادة نجحت. لذلك يجمع التصميم بين تشفير الحمولة على مستوى التطبيق وقواعد النقل في Android، مع اختبار كل منهما على جهاز فعلي.

## 5. الحمولة الداخلية بعد فك التشفير

~~~json
{
  "payloadSchemaVersion": 1,
  "backupId": "UUID",
  "createdAt": "2026-12-07T00:00:00.000Z",
  "appVersion": "2.9.0",
  "storageSchemaVersion": 2,
  "source": "android-cloud-backup",
  "payloadSha256": "SHA256_OF_CANONICAL_PAYLOAD_WITHOUT_THIS_FIELD",
  "backup": {
    "backupFormatVersion": 2,
    "exportedAt": "EXISTING_EXPORT_TIMESTAMP",
    "appVersion": "2.9.0",
    "schemaVersion": 2,
    "data": {}
  }
}
~~~

- backupId معرف UUID عشوائي فريد لهذه اللقطة؛ لا يستخدم معرف الجهاز.
- createdAt وقت UTC ISO-8601 بدقة millisecond.
- payloadSha256 يحسب على تمثيل JSON canonical محدد الإصدار، بعد استبعاد هذا الحقل؛ تثبّت قواعد canonicalization وتختبر عبر المنصات.
- backup يحافظ على كائن النسخة الحالي لتقليل تغيير مخطط البيانات، مع رفع أخطاء التحقق ومعالجة الحقول المطلوبة في عقد السحابة.
- لا يرفع appVersion إلى 2.9.1 لمجرد أن اسم المشروع أو الفرع يحمل هذا الرقم.

## 6. بيانات المستخدم التي تحفظ

المجموعات التالية مطلوبة في عقد السحابة. يجب أن يقابلها mapping صريح قابل للاختبار إلى مفاتيح التخزين الثمانية؛ المصفوفات التي لا تحوي سجلات تكون []:

| المجموعة | المحتوى الذي يجب حفظه |
|---|---|
| settings | إعدادات التطبيق كاملة: بداية اليوم التشغيلي، تاريخ أول استخدام، المظهر، وضع الثيم، عداد المهمة، تواريخ آخر توليد للتكرار، والحقول الإضافية |
| tasks | سجل المهمة كاملاً: ID، الاسم، الحالة، النوع، المتوقع والفعلي، ثواني الاعتماد ومراجعها وإصدارها، التواريخ، الأولوية، التكرار، checklist، المشروع، علاقة النسخة المتكررة بالأصل، والحقول الاختيارية |
| dailyLogs | سجلات الأيام مع التاريخ الفريد والتقييمات والطاقة والمشتتات والملاحظات وأوقات الإنشاء والتحديث |
| creditOperations | دفتر عمليات اعتماد الرصيد كاملاً: operationId/sessionId وrevision وprevious/target seconds والمصدر والتاريخ |
| projects | جميع المشاريع ومعرفاتها وحقولها وخصائصها الإضافية |
| thoughts | جميع الخواطر ومعرفاتها ومحتواها وطوابعها وخصائصها |
| mentalInbox | الأفكار المفتوحة ومعرفاتها ونصوصها وتواريخها ومراجع المهمة المحوّلة |
| focusSessions | سجلات Stopwatch وPomodoro القديمة وV2: الهوية والمرحلة والمدة والأوقات وربط المهمة وبيانات الاعتماد ومصدر الساعة وموثوقيتها والنتيجة |
| focusTimer | لقطة مؤقت كاملة ومتوقفة: mode/phase/elapsed/remainder/cycle/task/session start/confirmation/pending phase end/clockAdjusted |
| focusSettings | مدد العمل والاستراحة القصيرة والطويلة |
| notifications | تفضيل تفعيل الإشعارات فقط؛ لا معرفات جدولة النظام |

### 6.1 قواعد المعرفات والعلاقات

- IDs المهام والمشاريع والخواطر وmentalInbox أعداد صحيحة موجبة وفريدة داخل نوعها.
- لا تدمج فضاءات المعرفات المختلفة؛ task.id=7 لا يتصادم مع project.id=7 بذاته.
- إذا وجدت مجموعة projects، يجب أن يشير كل task.projectId غير null إلى مشروع داخل النسخة. لا تترك مهمة متصلة بمشروع غير موجود.
- _sourceTaskId يصف منشأ مهمة متكررة؛ قد يكون الأصل محذوفاً تاريخياً، لذلك لا يفرض العقد وجود الأصل الحالي، لكنه يرفض قيمة معرف غير سليمة.
- سجلات focus sessions قد تحتفظ بمرجع مهمة حذفت لاحقاً. لا تسقط التاريخ؛ احفظ الاسم التاريخي عند توفره وميّز المرجع التاريخي عن المرجع النشط.
- مرجع taskId في focusTimer يجب أن يطابق مهمة في النسخة؛ وإلا ترفض اللقطة أو تزال العلاقة في عملية تصدير واعية ومختبرة قبل إنشاء النسخة، ولا يصلح الملف الوارد بصمت.
- dailyLogs.date فريد.
- focusSessions.id وsessionId وtransactionId (عند وجودها) فريدة بحسب نوع الهوية.
- creditOperations.operationId فريد ولا يحذف من الدفتر. تتسلسل revisions لكل مهمة، ويطابق آخر target رصيد المهمة الحالي وlastCreditOperationId.
- يحتفظ المستورد بالخصائص الإضافية غير المعروفة في حقول السجلات المعروفة. لا يزيلها لمجرد أن الواجهة الحالية لا تعرضها.

## 6.2 الحقول الإلزامية والاختيارية بالتفصيل

هذا الجدول يميز بين ما يتحقق منه validator الحالي وما يجب أن يفرضه عقد cloud v1 عند تنفيذه. لا يعني وجود حقل اختياري أنه يجوز حذفه من نسخة cloud منشأة حديثاً؛ يجب أن ينتج المصدر الجديد كل المجموعات المطلوبة صراحةً. خصائص السجلات الإضافية تحفظ كما هي إذا لم تتعارض مع قواعد المخطط.

### A. الغلاف والحمولة

| الحقل | الحالة | القاعدة |
|---|---|---|
| format | إلزامي | القيمة الثابتة الواردة في مثال الغلاف |
| envelopeVersion | إلزامي | العدد 1 فقط في هذا التنفيذ |
| kdf.name / iterations / salt | إلزامية | PBKDF2-HMAC-SHA-256، 600000، Salt صالح بطول 16 بايت على الأقل |
| cipher.name / nonce / tagLengthBits | إلزامية | AES-256-GCM، nonce 12 بايت، tag 128-bit |
| ciphertext / ciphertextSha256 | إلزاميان | Base64 صالح وبصمة hex بطول 64 |
| payloadSchemaVersion | إلزامي | العدد 1 فقط |
| backupId | إلزامي | UUID عشوائي صالح وفريد للنسخة |
| createdAt | إلزامي | UTC ISO-8601 |
| appVersion / storageSchemaVersion / source | إلزامية | نص إصدار التطبيق الحقيقي، schema معروف، والمصدر android-cloud-backup |
| payloadSha256 | إلزامي | SHA-256 على canonical payload وفق القاعدة المثبتة |
| backup.backupFormatVersion | إلزامي | 2 لنسخة cloud المنشأة حالياً |
| backup.schemaVersion | إلزامي | 2 لنسخة cloud المنشأة عند خط الأساس الحالي |
| backup.exportedAt / backup.appVersion | إلزاميان في cloud v1 | وقت التصدير وقيمة APP_VERSION الفعلية |

### B. settings

- مجموعة settings إلزامية في Cloud v1 ككائن JSON؛ في النسخ اليدوية القديمة يتسامح المصدر مع غيابها أو null.
- operationalDayStart اختياري في السجل التاريخي؛ إن وجد فهو عدد صحيح 0–23.
- firstUseDate اختياري أو null؛ إن وجد كنص فيجب أن يكون تاريخاً تقويمياً صالحاً.
- darkMode اختياري؛ إن وجد boolean.
- themeMode اختياري؛ إن وجد إحدى system/light/dark.
- lastTaskId اختياري؛ إن وجد عدد صحيح غير سالب ولا يقل عن أعلى ID مستخدم.
- lastRecurringDates اختياري؛ إن وجد كائن محدود العدد، مفاتيحه ليست __proto__/constructor/prototype وقيمه تواريخ تقويمية صالحة.
- أي خصائص إعدادات أخرى يستخدمها التطبيق تحفظ دون حذف، ويجب جردها من منشئات/مستهلكات الإعدادات قبل تثبيت عقد مغلق.

### C. tasks

كل عنصر مهمة إلزامي أن يكون كائناً، والحقول التي يفرضها validator الحالي:

| الحقل | القاعدة |
|---|---|
| id | عدد صحيح موجب وفريد داخل tasks |
| name | نص غير فارغ |
| status | partial أو قيمة ضمن VALID_STATUS في المصدر |
| type | نص ضمن VALID_TYPES في المصدر |
| expected | رقم finite غير سالب |
| actual | null أو رقم finite غير سالب |
| plannedDate | تاريخ تقويمي صالح |
| plannedTime | وقت محلي صالح |
| completedAt | null أو تاريخ/وقت محلي صالح؛ ويكون غير null فقط عندما status=done |
| projectId | اختياري؛ null أو عدد صحيح موجب، ويجب أن يوجد في projects عندما تكون المجموعة حاضرة |
| priority | اختياري؛ urgent/high/low |
| recurrence | اختياري؛ daily/weekdays/weekly/monthly |
| checklist | اختياري؛ مصفوفة عناصر، كل عنصر له text نص وdone boolean |
| lastStopwatchTransactionId | اختياري؛ نص بطول 8–160 |
| _recurringGenerated | اختياري؛ boolean |
| _sourceTaskId | اختياري؛ null أو عدد صحيح موجب؛ قد يكون أصل المهمة محذوفاً تاريخياً |

مجموعة حقول الاعتماد إما غائبة كلها في سجل قديم قبل migration، أو حاضرة كلها:
- actualSeconds: null إذا actual=null، أو عدد صحيح آمن غير سالب، مع actual=floor(actualSeconds/60).
- creditRevision: عدد صحيح آمن غير سالب.
- creditSchemaVersion: القيمة 1.
- lastCreditOperationId: null أو UUID صالح.
- creditRevision=0 إذا وفقط إذا كان lastCreditOperationId=null.

أي سجل يملك واحداً من حقول الاعتماد دون الثلاثة الأخرى يرفض. تحفظ خصائص المهمة الأخرى غير المعروفة كما هي؛ يجب ألا يستخدم restore whitelist تمحو حقولاً لم تعرضها الواجهة الحالية.

### D. dailyLogs

- dailyLogs مجموعة إلزامية كمصفوفة؛ كل عنصر كائن، date إلزامي وصالح وفريد.
- control وexecution وwellbeing اختيارية أو null؛ عند وجودها أعداد صحيحة من 1 إلى 5.
- energy اختياري أو null؛ إن وجد نص ضمن VALID_ENERGY.
- distractions اختياري أو null؛ إن وجد عدد صحيح غير سالب.
- bufferUsed اختياري أو null بنص.
- mentalTask وmentalNext اختياريان كنص.
- createdAt وupdatedAt اختياريان كأرقام finite.
- أي خصائص أخرى تحفظ ولا تسقط.

### E. creditOperations

المصفوفة إلزامية في Cloud v1، وحتى 10000 سجل وفق حد validator الحالي. كل سجل لا يسمح بمفاتيح خارج قائمة المفاتيح المحددة لنوع العملية:

- الحقول الأساسية الإلزامية: recordVersion=1، operationId UUID، kind، taskId عدد صحيح آمن موجب، revision عدد صحيح موجب، previousSeconds وtargetSeconds null أو أعداد صحيحة آمنة غير سالبة، source، sessionId، createdAt بصيغة UTC ISO-8601.
- kind=session: يضاف measuredSeconds وcreditedSeconds كأعداد صحيحة آمنة غير سالبة؛ sessionId UUID ويساوي operationId؛ source measured أو user_adjusted؛ إن كان measured فيجب أن يساوي creditedSeconds measuredSeconds؛ targetSeconds يساوي previousSeconds أو الصفر الابتدائي زائد creditedSeconds وفق قاعدة الدفتر.
- kind=manual_adjustment: sessionId=null، source=manual_adjustment، ويجب أن تختلف قيمة previousSeconds عن targetSeconds.
- لا operationId مكرر؛ revisions متسلسلة لكل taskId؛ previousSeconds في كل عملية لاحقة يساوي targetSeconds للعملية السابقة.
- يجب أن يساوي creditRevision في المهمة عدد عملياتها، وأن يطابق lastCreditOperationId وactualSeconds آخر سجل. لا يختصر الدفتر ولا يحذف تاريخه عند بلوغ السقف؛ يرفض إنشاء أرصدة جديدة قبل إسقاط أي هوية.

### F. focusSessions

المصفوفة إلزامية، بحد FOCUS_MAX_SESSIONS الحالي. يدعم العقد نوعين مختلفين؛ لا يخلط بين حقول legacy وV2:

**Legacy session**
- durationSec إلزامي: finite وغير سالب.
- startedAt وendedAt إلزاميان بطابعين زمنيين يمكن تحليلهما؛ end لا يسبق start، والفارق يتفق مع durationSec ضمن tolerance الحالي 2000 ms.
- mode إلزامي: pomodoro أو stopwatch.
- phase إلزامي: work أو short-break أو long-break.
- id اختياري إذا وجد فهو عدد صحيح آمن موجب وفريد.
- transactionId اختياري إذا وجد نص 8–160 وفريد.
- taskId اختياري؛ null أو عدد صحيح آمن موجب. قد يشير إلى مهمة تاريخية حذفت لاحقاً.
- taskName اختياري أو null كنص، وcompleted وclockAdjusted اختياريان كـboolean.

**V2 session**
- recordVersion=2 وid عدد صحيح آمن موجب وsessionId UUID كلها إلزامية.
- mode وphase إلزاميان؛ Stopwatch لا يقبل إلا phase=work.
- taskId حقل إلزامي، null أو عدد صحيح آمن موجب؛ taskName اختياري أو null.
- activeDurationMs عدد صحيح آمن غير سالب؛ plannedDurationMs حقل إلزامي null أو عدد صحيح آمن موجب.
- Pomodoro يتطلب plannedDurationMs غير null؛ Stopwatch يتطلبه null.
- durationSec عدد صحيح آمن ويساوي floor(activeDurationMs/1000).
- creditedSeconds عدد صحيح آمن غير سالب؛ creditSource إحدى measured/user_adjusted/none.
- outcome إحدى completed/ended_early/stopped/skipped/discarded/interrupted.
- clockSource إحدى android_elapsed_realtime/performance_now/mixed؛ clockTrust إحدى trusted/partial/untrusted.
- clockAdjusted وcompleted boolean إلزاميان.
- startedAt وendedAt خاصيتان إلزاميتان، كل منهما null أو timestamp صارم صالح.
- transactionId اختياري إذا وجد نص 8–160 وفريد.
- كل القيود الدلالية بين mode/outcome/clockTrust/creditedSeconds تطبق كما في validator الحالي. sessionId وtransactionId وid لا تتكرر.

### G. focusTimer

في Cloud v1 يجب وجود كائن focusTimer صالح. الحقول التالية إلزامية لأن اللقطة تصدرها الدالة الحالية:

- mode: pomodoro أو stopwatch.
- phase: work أو short-break أو long-break.
- running=false وstartedAt=null دائماً في الملف.
- baseElapsed عدد صحيح غير سالب.
- cyclePosition عدد صحيح من 0 إلى 3.
- taskId: null أو معرف مهمة موجود فعلاً في النسخة.
- sessionStartAt: null أو رقم finite.
- awaitingConfirmation: boolean.
- pendingPhaseEndedAt: null أو رقم finite.
- elapsedRemainderMs اختياري في validator الحالي، وإذا وجد عدد صحيح 0–999.
- clockAdjusted اختياري؛ إذا وجد boolean.
- عند awaitingConfirmation=true يجب أن يكون المؤقت Pomodoro وsessionStartAt وpendingPhaseEndedAt غير null، ووقت النهاية لا يسبق بدء الجلسة.
- لا يسمح بوجود pendingFocusCommit أو pendingStopwatchTransaction أو أي تفاصيل معاملة داخلية في الحمولة.

### H. projects / thoughts / mentalInbox

- projects مجموعة إلزامية كمصفوفة؛ كل عنصر كائن وله id عدد صحيح موجب وفريد. Validator الحالي لا يفرض أسماء/وصفاً بعينهما؛ لذلك تحفظ كل الحقول الأخرى كما هي ويجب جردها من منشئات المشاريع قبل تثبيت schema business rules إضافية.
- thoughts مجموعة إلزامية كمصفوفة؛ كل عنصر كائن وله id عدد صحيح موجب وفريد. الحقول الأخرى تبقى opaque/pass-through حتى يثبت جرد المصدر حقولها الإلزامية.
- mentalInbox مجموعة إلزامية كمصفوفة؛ كل عنصر كائن وله id عدد صحيح موجب وفريد، text نص غير فارغ، createdAt نص. convertedTaskId اختياري أو null، وإذا وجد عدد صحيح آمن موجب؛ قد يشير إلى مهمة محذوفة تاريخياً، لذلك لا يفرض وجودها في tasks.
- لا يعاد توليد IDs ولا يعاد ربط convertedTaskId تلقائياً.

### I. focusSettings / notifications

- focusSettings كائن إلزامي: workMin عدد صحيح 1–180، shortMin عدد صحيح 1–60، longMin عدد صحيح 1–120.
- notifications كائن إلزامي؛ enabled boolean إلزامي. أي platform notification IDs أو أذونات نظام خارج العقد.

## 6.3 قواعد الرفض بدلاً من الإصلاح الصامت

يجب رفض النسخة قبل أي تعديل إذا وجد: عنصر ليس كائناً، ID مكرر، تاريخ غير صالح، قيمة خارج مجالها، سجل credit ledger غير متسلسل، task.projectId يتيم، focusTimer مربوط بمهمة غير موجودة، معاملة داخلية معلقة، نسخة مستقبلية، مجموعة cloud إلزامية مفقودة، أو حقل معروف متعارض مع مخططه.

لا يحوّل التنفيذ null إلى [] ولا يعيد تعيين معرفات ولا يقص سجل العمليات ولا يبدل حالة المهمة أو المؤقت بصمت. أي migration موثق ينفذ على نسخة staged فقط ويختبر قبل commit.

## 7. بيانات مستبعدة وسبب الاستبعاد

| المستبعد | السبب |
|---|---|
| preImportBackup ومفاتيح recovery A/B وgeneration وmarkers | نقاط تحكم وتراجع محلية لجهاز/معاملة؛ نقلها قد يعيد تشغيل استرداد قديم |
| timeTasksApp_backup_v1 / BACKUP_KEY | أرشيف ترحيل V1 وليس بيانات النسخة المحمولة |
| importInProgress وresetInProgress وmigrationInProgress وrollingRestoreInProgress | علامات عمليات داخلية لا تنقل إلى جهاز آخر |
| testBackup وtestInjected | بيانات اختبار لا تخص المستخدم |
| Web Locks وruntime globals والمؤقتات الحية وIntervals | حالة تنفيذ مؤقتة؛ تصدر لقطة مؤقت متوقفة فقط |
| Android notification handles وPermission grants وAlarm IDs | تخص نظاماً وجهازاً وتثبيتاً بعينه؛ يعاد بناء الجدولة بعد الاستعادة |
| Service Worker/cache وملفات APK وGradle وبيانات البناء | ليست بيانات مستخدم |
| مفاتيح توقيع التطبيق وأسرار GitHub وبيانات CI | أسرار تشغيل/نشر لا تنتمي للنسخة |
| session tokens وكلمات مرور وحسابات طرف ثالث وبيانات اعتماد | بيانات اعتماد حساسة لا تدخل عقد النسخة |
| device identifiers وAndroid ID وبيانات تتبع/تشخيص خام | غير لازمة للاستعادة وتزيد مخاطر الخصوصية |
| سجلات crash أو stack traces | لا تلزم للاستعادة وقد تحمل تفاصيل حساسة |

يحفظ تفضيل notifications.enabled، لكن بعد الاستعادة يعيد التطبيق فحص صلاحية Android ويعيد جدولة الإشعارات من بيانات المهام. لا يستعيد أذن النظام ولا معرفات إشعارات جهاز سابق.

## 8. التوافق والترحيل

- يقبل الإصدار 1 من عقد السحابة فقط envelopeVersion=1 وpayloadSchemaVersion=1.
- أي إصدار أعلى غير مدعوم يرفض برسالة تحديث واضحة؛ لا يحاول التطبيق تفسيره كإصدار قديم.
- تقبل صيغ JSON اليدوية القديمة فقط عبر محوّل مستقل يعلن قائمة الإصدارات التي اختُبرت. لا يفترض أن قبول backupFormatVersion=1 وحده يثبت كل حالات V1.
- validator الحالي يقبل غياب schemaVersion، ويرفض قيمة صريحة لا تساوي schema الحالي 2. لذلك يجب أن يوثق المحوّل حالات V1 المقبولة بfixtures حقيقية؛ ولا يدعي قبول schemaVersion=1 الحالي قبل إضافة migration واختباره.
- يجرى migration في staging فقط، ثم تحقق كامل، ولا يكتب أثناء التحويل.
- الحقول الاختيارية القديمة تملأ وفق قواعد المحمّل التي اختبرها الفريق. لا تستخدم بيانات الجهاز الحالي لتكميل سجلات النسخة دون قاعدة معلنة وموافقة المستخدم.
- النسخ التي لا تتضمن projects في صيغة تاريخية تتطلب قواعد توافق منفصلة؛ السلوك اليدوي الحالي يبقي مشاريع الجهاز ويزيل projectId من المهام المستوردة لتجنب إسناد خاطئ. لا يجوز افتراض أن هذا سلوك عقد السحابة الجديدة، التي تشترط جميع المجموعات.

## 9. الخصوصية والاحتفاظ

- الملف الوحيد المدرج في Android cloud policy هو الحمولة المشفرة المذكورة.
- يكتب Native bridge الملف تحت app-private files بصلاحيات التطبيق؛ لا إلى Shared Storage أو Downloads.
- لا ترفع واجهة التطبيق الملف مباشرة إلى خادم تابع للتطبيق. النقل يتم عبر Android Backup transport وفق إعدادات المستخدم/الجهاز.
- يمنع تسجيل كلمة المرور أو plaintext أو محتويات المهام في logs أو Analytics.
- لا يحفظ التطبيق عبارة المرور؛ على المستخدم حفظها خارج التطبيق.
- النسخة السحابية تحتفظ بملف حالي واحد بهذا المسار. لا يعد التطبيق المستخدم بسياسة احتفاظ تاريخية لدى مزود Android؛ إدارة النسخ البعيدة تخضع للـtransport والنظام.
- يحتفظ Native bridge بنسخة سابقة مشفرة محلياً واحدة كحد أقصى في noBackupFilesDir أثناء الاستبدال/التحقق، مع Journal مؤقت. هذه ليست نسخة cloud مستقلة.
- لا يحذف الملف السحابي الصحيح قبل التحقق من الملف الجديد وإتمام تبديل موثوق.

## 10. قرارات مطلوبة قبل التنفيذ

1. اعتماد أن النسخ السحابي اختياري ويتطلب عبارة مرور من المستخدم.
2. اعتماد AES-256-GCM/PBKDF2-HMAC-SHA-256 parameters واختبار زمنها على أضعف جهاز.
3. اعتماد سقف حجم الملف بعد قياس أكبر Dataset واقعي.
4. اعتماد سياسة توافق V1/V2 fixtures بدقة.
5. اعتماد الفصل بين الملف المشفر وJSON اليدوي غير المشفر حالياً.
6. مراجعة بشرية مستقلة لهذا العقد قبل إضافة Native plugin أو تغيير XML.

## 11. المراجع الفنية

- Android Auto Backup: https://developer.android.com/identity/data/autobackup
- Android testing backup/restore: https://developer.android.com/identity/data/testingbackup
- Android Keystore: https://developer.android.com/privacy-and-security/keystore
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

**الحالة النهائية: اقتراح هندسي قابل للمراجعة، لا عقد معتمد ولا تنفيذ منتج.**
