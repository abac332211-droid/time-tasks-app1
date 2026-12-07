# Gate 1A — سجل القرارات المفتوحة والتوصيات

- الحالة: DRAFT / بانتظار مراجعة المنسق
- لا يمثل هذا الملف موافقة Gate 1A أو إذناً بإنشاء فروع تنفيذ.
- مختبر المصدر المرشح: 38cf30d97056f667ebc2e9d7b64fb2934ad74044.
- فرع PR #64 توثيقي فقط؛ لا يعد فرع تنفيذ.

## القرارات التي حُسمت في المسودة

| المجال | القرار المسودة | المبرر / القيد |
|---|---|---|
| Ledger | اعتمادات زمنية بالثواني الصحيحة | يطابق actualSeconds وcreditedSeconds، لا عملة |
| الأعداد | حد Number.MAX_SAFE_INTEGER في Node وKotlin | Kotlin Long مع رفض القيمة الأعلى |
| الترتيب | taskId ثم revision تصاعدياً | createdAt للتدقيق لا للترتيب |
| التاريخ القديم | أرصدة opening بلا عمليات مصطنعة | أول revision=1 يبدأ من الرصيد الافتتاحي |
| replay | التطابق الكامل للهوية والحقول = no-op؛ اختلافها = conflict | يمنع تكرار الاعتماد أو إعادة استعمال ID |
| retention | append-only، حد 10,000؛ لا trim | عملية جديدة عند الامتلاء ترفض |
| KDF | Argon2id v19، 19456 KiB، t=2، p=1، output 32B كتوصية مفضلة | أداء الأجهزة والتوافق الفعلي NOT RUN؛ لا fallback آلي |
| Cipher | AES-256-GCM، nonce 12B، tag 128-bit | تغيير المفتاح/الغلاف يتطلب إصداراً جديداً |
| Canonicalization | RFC 8785 JCS، UTF-8 بلا BOM، رفض duplicate keys | يحسم byte-for-byte |
| AAD/Hashes | بايتات JCS ثابتة؛ ciphertextSha256 على ciphertext||tag؛ payloadSha256 على JCS دون حقل البصمة | SHA فحص سلامة لا مصادقة |
| ضغط | معطل في v1 | يقلل التعقيد ومخاطر decompression bomb |
| الحجم | 1,887,436 bytes للملف كاملاً | لا حذف/قص/تقسيم |
| Timer | pendingNotificationFinish غير null يرفض؛ taskId null صريح؛ missing/invalid taskId يرفض | يمنع إسقاط الحالة الصامت |
| Journal | Keystore محلي + Journal دائم + target hashes + startup gate + rollback موثق | لا ادعاء ذرية مادية لـlocalStorage |

## قرارات ما زالت تحتاج تحققاً قبل Gate 1A

1. **Field-to-source mapping التفصيلي:** استكمال جدول الحقول الإلزامية/الاختيارية والأنواع والقيود لكل سجل (settings/tasks/dailyLogs/focusSessions/mentalInbox/projects/thoughts/focusTimer) من المصدر عند baseline، مع allowlist كاملة تمنع التسرب دون إسقاط تاريخي.
   - التوصية: استكماله قبل الموافقة، لا استخدام allowlist عامة أو opaque pass-through مفتوح.
2. **Bouncy Castle 1.87 على Android:** التحقق من artifact checksum/signature والترخيص وdependency tree وAPI compatibility واختبار KAT بنفس bytes.
   - التوصية: اعتباره مرشحاً لا اعتماداً مثبتاً؛ لا تغيّر package.gradle أو التطبيق في Gate 1A.
3. **Node lab runtime:** المشروع الحالي يذكر Node >=22، بينما crypto.argon2 متاح بدءاً من v24.7.0.
   - التوصية: pin Node >=24.7.0 لأداة المختبر فقط، وتسجيل الإصدار الدقيق؛ لا تغيير لملفات تشغيل المنتج.
4. **معيار الأداء المستهدف:** لا توجد قياسات Android فعلية أو حد زمن تفاعلي معتمد.
   - التوصية: اعتماد معيار تجربة/حد زمن من المنسق قبل تقييم benchmark، وعدم تخفيض KDF تلقائياً إذا كان بطيئاً.
5. **نطاق أجهزة Android المدعومة:** لا توجد قائمة طرازات/API دنيا مكتملة في هذه المواصفة.
   - التوصية: تثبيت قائمة الاختبار مع product owner؛ Emulator لا يثبت أداء جهاز فعلي.
6. **Schema allowlists الدقيقة:** توجد حقول legacy وV2 وخصائص تاريخية؛ يجب حصرها كلّها دون السماح بمرور tokens أو platform data.
   - التوصية: unknown fields ترفض في v1 إلا إذا أُدرجت صراحةً في allowlist versioned.
7. **حالة فقد Journal/Keystore:** v1 يختار RECOVERY_REQUIRED عند فقد الدليل المحلي غير المحسوم.
   - التوصية: لا محاولة salvage تلقائية من النسخة المحمولة فوق حالة محلية غير محسومة؛ يتطلب مسار دعم/استرداد موثقاً.
8. **حد الحجم:** السقف 1.8 MiB مسودة محافظة؛ يجب اختبار 1,887,436 bytes والبايت الزائد في Gate 1B.
   - التوصية: إبقاء no-compression ورفض الحجم الزائد مع الحفاظ على الملف السابق.



## فجوات معروفة بين العقد والمصدر/الاختبارات عند خط الأساس

هذه ملاحظات على المصدر عند 38cf30d97056f667ebc2e9d7b64fb2934ad74044، وليست تغييرات منفذة:

1. التصدير الحالي يمنع pendingStopwatchTransaction وpendingFocusCommit، لكنه لا يرفض pendingNotificationFinish صراحةً. بناء Snapshot الحالي يختار مجموعة حقول محددة، ولذلك قد يسقط pendingNotificationFinish من غير رفض.
2. دالة إنشاء Snapshot الحالية تحول taskId الذي لا يشير إلى مهمة موجودة إلى null. هذا يتعارض مع عقد Cloud v1 الجديد الذي يطلب رفض المرجع dangling بدلاً من تطبيعه.
3. اختبار focus-timer-backup الحالي يتوقع غياب pendingNotificationFinish/native fields من JSON الناتج. هذا يختبر سلوك الإسقاط القديم، وليس شرط الرفض الجديد.
4. هذه الفجوات لم تُعدّل في Gate 1A لأن هذه المرحلة توثيق وعقد فقط. يجب في Gate 1B تعديل builder والـvalidator والاختبارات بحيث:
   - تصدير نسخة مع pendingNotificationFinish غير null يفشل قبل إنتاج الملف.
   - missing/undefined/dangling taskId يرفض قبل التصدير؛ null الصريح فقط يعني unlinked.
   - internal pending transactions تبقى مستبعدة، وتمنع التصدير إن كانت غير محسومة.
   - يبقى الاختبار السالب مستقلاً عن Android runtime ويستخدم synthetic fixtures.
5. إلى أن ينفذ هذا الإصلاح، لا يجوز الادعاء بأن المصدر الحالي مطابق للعقد الجديد. Existing baseline tests لم تُعدّل أو تُشغّل لهذا التغيير، ونتيجة الاختبار المطلوبة في Gate 1B NOT RUN.


## مصفوفة الأدلة الحالية

| الدليل | الحالة |
|---|---|
| Baseline CI عند 38cf30d… | PASS سابقاً: Verify 565/565، Audit، Android Debug Build |
| Golden vectors primitives في هذه الحزمة | Expected values authored/fixed; AES-GCM recalculated independently by Node and Python |
| Argon2id Node↔Kotlin KAT على profile الإنتاج | NOT RUN |
| Kotlin compile / isolated APK للمختبر | NOT RUN |
| Node↔Kotlin protocol interoperability | NOT RUN |
| 10,000 Ledger end-to-end round-trip | NOT RUN |
| Android Emulator Journal tests | NOT RUN |
| Physical Android KDF benchmark | NOT RUN |
| Physical process-death/reboot | NOT RUN |
| Device A→B restore | NOT RUN |
| Android Cloud transport round-trip | NOT RUN |
| Human independent review | لا يُدعى؛ مراجعة المسارين ستكون AI-assisted cross-review |

## بوابتا العمل

### Gate 1A — Design/Contract Approval
يتطلب SHA واحداً يضم ADR، العقد، Golden Vectors، Journal، field mapping وقيود الملف/الضغط. قرار المنسق يجب أن يقول صراحةً APPROVE GATE 1A ويذكر SHA كاملاً. لا تبدأ فروع #67/#68 ولا التنفيذ قبل ذلك.

### Gate 1B — Implementation Evidence
بعد Gate 1A فقط: إنشاء فروع المختبر، تنفيذ Node/Kotlin، KATs، interoperability ثنائي الاتجاه، adversarial/fault tests، builds، وإجراء AI-assisted adversarial cross-review. الأدلة الميدانية غير المنفذة تسجل NOT RUN.

### Production Approval
تبقى HOLD حتى وجود أدلة أجهزة فعلية، واستعادة A→B/Cloud transport المطلوبة، ومراجعة كل قيود الإنتاج لاحقاً. لا يسمح هذا المستند بتغيير main/stability أو بيانات المستخدم.

## قيد التغيير
أي تغيير في KDF أو canonicalization أو AAD أو schema أو Ledger أو Journal أو Golden Vectors يغيّر الإصدار/الـSHA ويعيد فتح Gate 1A. لا fallback أو parameter downgrade تلقائي.
