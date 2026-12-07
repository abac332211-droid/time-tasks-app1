# Gate 1A — سجل القرارات المفتوحة والتوصيات

- الحالة: DRAFT / NOT APPROVED؛ بانتظار مراجعة المستخدم والمنسق على SHA واحد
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
| KDF | Argon2id v19، 19456 KiB، passes=2، p=1، output 32B كتوصية أولى غير معتمدة حتى إغلاق تحقق المكتبة | أداء الأجهزة والتوافق الفعلي NOT RUN؛ لا fallback آلي |
| Cipher | AES-256-GCM، nonce 12B، tag 128-bit | تغيير المفتاح/الغلاف يتطلب إصداراً جديداً |
| Canonicalization | RFC 8785 JCS، UTF-8 بلا BOM، رفض duplicate keys | يحسم byte-for-byte |
| AAD/Hashes | بايتات JCS ثابتة؛ ciphertextSha256 على ciphertext||tag؛ payloadSha256 على JCS دون حقل البصمة | SHA فحص سلامة لا مصادقة |
| ضغط | معطل في v1 | يقلل التعقيد ومخاطر decompression bomb |
| الحجم | 1,887,436 bytes حد منتج مقترح، لكن ثبت أنه يتعارض مع 10,000 عملية Ledger | مانع Gate 1A مفتوح؛ لا حذف/قص/تقسيم |
| Timer | pendingNotificationFinish غير null يرفض؛ taskId null صريح؛ missing/invalid taskId يرفض | يمنع إسقاط الحالة الصامت |
| Journal | Keystore محلي + Journal دائم + target hashes + startup gate + rollback موثق | لا ادعاء ذرية مادية لـlocalStorage |

## قرارات ما زالت تحتاج إغلاقاً قبل Gate 1A

1. **Field-to-Source Mapping:** أضيفت الوثيقة docs/BACKUP-RESTORE-FIELD-MAP-2.9.1.md، وفيها جرد من index.html عند baseline مع الأنواع وmissing/null وlegacy/V2 وportable/native وfixture IDs. هذا يغلق إعداد خريطة المصدر كوثيقة، لكنه لا يثبت أن validators الحالية كاملة. حدود task.name/checklist وبعض الحقول القديمة، والسجلات ذات unknown fields أو _healed، تبقى مراجعة Gate 1A مفتوحة. السياسة الآمنة: reject + preserve raw source، لا opaque pass-through ولا إسقاط.
2. **Golden Vectors:** أضيف JCS Unicode/escaping، حالات رفض raw bytes، profile KAT لـArgon2id، ومتجه E2E من NFC إلى AES-GCM/hash مع قيم متوقعة ثابتة من Python argon2-cffi 25.1.0 وcryptography 46.0.4. تسميات Argon wire/AAD موحدة على passes. التحقق في Node/Kotlin لم يجر بعد.
3. **Bouncy Castle 1.87:** التوثيق يثبت coordinate/POM/license ومصدر التوزيع ومرجع checksum/signing key، لكنه لا يدّعي تحقق الباينري. SHA-256 وPGP fingerprint/signature وAPI الدقيقة لإصدار 1.87 وAndroid API/minSdk dependency compatibility غير متحققة. يظل candidate فقط؛ التحقق من المصدر والـAPI شرط سابق لإضافته فعلياً في Gate 1B.
4. **حجم 10,000 Ledger مقابل السقف:** قياس اصطناعي موثق في BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md. 10,000 عملية وحدها = 4,144,398 bytes، أكبر من 1,887,436 بمقدار 2,256,962 bytes. الحد الحالي يدعم 4,557 عملية فقط في نموذج السجل الاصطناعي نفسه قبل أن تتجاوز العملية 4,558 السقف. لا يمكن إبقاء الوعدين معاً. **هذا مانع Gate 1A حاسم**: يجب أن يختار المنسق سياسة منتج صريحة (رفع الحد، أو خفض ضمان export count دون حذف history، أو تعديل إصدار/تمثيل الغلاف). لا نغير أي رقم هنا نيابة عن المنسق.
5. **حد byte-exact:** مع JCS outer JSON وBase64 padded، أطوال الغلاف canonical تتقدم بمضاعفات 4. الطول 1,887,436 (mod 4 = 0) غير قابل للتمثيل في هذه الصيغة المحددة؛ أعلى طول canonical تحت الحد 1,887,434. القرار في size-budget doc: الإبقاء كحد bytes خام واختبار raw byte guard، أو محاذاة cap إلى 1,887,434، أو تغيير encoding بإصدار جديد. هذا يحتاج قراراً قبل تجميد العقد.
6. **Journal:** توسعت وثيقة Restore Design لتحدد الدوام قبل أول كتابة، التحقق بعد process-death بالـprevious/target hashes، gate قبل hydrating UI/writers/timers/notifications، تراجعاً شاملاً، وRECOVERY_REQUIRED مع بقاء الدليل عند الفشل. لم نضف Marker مستقلاً. التصميم قابل للمراجعة؛ جميع process-death/fault proof يبقى Gate 1B.
7. **هوية المختبر:** حدد Android round-trip plan القيمة المستقلة applicationId = com.abac332211.timetasks.restorelab. لم تُنشأ فروع أو مشروع Android ولم يُبن APK. التحقق من applicationId والتوقيع والـmanifest يتم على APK في Gate 1B.
8. **Node lab runtime:** baseline package.json يبقى Node >=22. واجهة Node crypto.argon2 تبدأ من v24.7.0؛ pin المختبر فقط >=24.7.0 ولا يغير runtime المنتج.
9. **معيار الأداء وقائمة الأجهزة:** ما زالا OPEN لاعتماد المنسق. لا نضع target latency أو minSdk افتراضياً، ولا نخفض KDF تلقائياً.
10. **فقد Journal/Keystore:** القرار التصميمي: RECOVERY_REQUIRED ولا salvage تلقائي فوق حالة محلية غير محسومة. يبقى مسار الدعم/الاسترداد خارج نطاق Gate 1A ويحتاج موافقة مستقلة قبل المنتج.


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
| Baseline CI عند 38cf30d… | PASS سابقاً فقط: Verify run 47680135423؛ Audit 47680135442؛ Android Debug Build 47680135435. لم تُعد على SHA docs ولا تثبت المتطلبات الجديدة |
| Golden vectors الحالية | ثُبتت JCS Unicode وArgon profile KAT وE2E expected bytes مستقلة؛ AES-GCM primitive سبق إعادة حسابه بـNode وPython. جميعها لم تختبر داخل تطبيق Node/Kotlin بعد |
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
يتطلب SHA واحداً يضم ADR، العقد، Field Map، Golden Vectors، Size Budget، Journal، وهوية Restore Lab. يجب حسم تعارض Ledger/الحجم قبل الموافقة. قرار المنسق يجب أن يقول صراحةً APPROVE GATE 1A ويذكر SHA كاملاً. لا تبدأ فروع #67/#68 ولا التنفيذ قبل ذلك.

### Gate 1B — Implementation Evidence
بعد Gate 1A فقط: إنشاء branch مستقل من baseline المتفق عليه، تنفيذ Node/Kotlin، تحقق BC 1.87 وختم الباينري، KATs، interoperability ثنائي الاتجاه، قياس حجم فعلي، اختبارات الحد و+1، adversarial/fault tests، builds والتحقق من APK package ID، وإجراء AI-assisted adversarial cross-review. الأدلة الميدانية غير المنفذة تسجل NOT RUN.

### Production Approval
تبقى HOLD حتى وجود أدلة أجهزة فعلية، واستعادة A→B/Cloud transport المطلوبة، ومراجعة كل قيود الإنتاج لاحقاً. لا يسمح هذا المستند بتغيير main/stability أو بيانات المستخدم.

## قيد التغيير
أي تغيير في KDF أو canonicalization أو AAD أو schema أو Ledger أو Journal أو Golden Vectors يغيّر الإصدار/الـSHA ويعيد فتح Gate 1A. لا fallback أو parameter downgrade تلقائي.


## مراجعة المستخدم الثانية — 2026-12-07

| طلب المراجعة | ما سُلّم توثيقياً | قرار Gate |
|---|---|---|
| خريطة الحقول | FIELD-MAP موجودة مع المصدر والحقول والقيود وfixtures | الاستكمال النصي منجز؛ موافقة حدود legacy/unknown fields ما زالت Gate 1A review |
| Golden Vectors | JCS Unicode/rejections، Argon profile KAT، E2E KDF+GCM+hash | expected values ثابتة؛ التنفيذ الثنائي Gate 1B |
| المكتبة | سجل تحقق BC 1.87 مع POM/license/coordinate وروابط checksum/signature وأوامر التحقق | library adoption غير معتمد؛ artifact hash/signature/API/Android ما زالت غير متحققة |
| Ledger/file-size | قياسات 10k + representative + large | تعارض مثبت؛ **BLOCKER قبل APPROVE GATE 1A** |
| Journal | durability/process-death/rollback/startup gate/STORAGE_KEY-last موثق | تصميم للمراجعة؛ إثبات التنفيذ Gate 1B |
| lab identity | applicationId مستقل مثبت في الوثيقة | APK validation Gate 1B؛ branch NOT CREATED |
| حدود العمل | لا source/test/config/main/stability/real data changes | مستمرة؛ لا Gate 1B ولا branch قبل قرار صريح |

## بوابة الحالة الحالية

- Gate 1A: **NOT APPROVED**.
- Gate 1B: **BLOCKED / NOT STARTED**.
- Production: **HOLD**.
- Restore Lab branch: **NOT CREATED**.
- No app source/tests/production config/main/stability changes were made in this review.
- Open blockers before coordinator's approval: (a) resolve the incompatible 10,000-operation and 1,887,436-byte promises; (b) settle the remaining field bounds/legacy unknown-property policy; (c) review the BC candidate record including the explicit unverified checks.
- Gate 1B evidence remains separate and must be clearly marked NOT RUN until actually executed.
