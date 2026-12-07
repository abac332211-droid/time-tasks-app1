# تصميم Journal والاستعادة المشترك — Gate 1A

- الحالة: DRAFT / NOT IMPLEMENTED
- مالك العقد: مشترك بين Node specification وKotlin/Android harness؛ Journal الفعلي Android-only.
- لا يثبت هذا المستند وجود Native bridge أو transaction مادي متعدد المفاتيح.

## 1. الضمان والحدود
الهدف منع عرض أو تعديل حالة جزئية بعد استعادة فاشلة. localStorage متعدد المفاتيح ليس معاملة ذرية فيزيائية. الضمان المقترح logical all-or-recover عبر startup gate + durable journal + write/read-back + verified rollback. إذا تعذر إثبات rollback، يبقى التطبيق Recovery Required read-only.

لا يبدأ التطبيق، المؤقت، recurring generation، notification sync أو أي writer قبل حسم Journal.

## 2. مكان وأمن Journal
- ملف واحد app-private في noBackupFilesDir، خارج Android Auto Backup.
- مفتاح تشفير Journal ينشأ في Android Keystore، device-bound ولا يصدر.
- payload portable يبقى مشفراً بكلمة مرور/KDF مستقلة؛ Journal لا يستخدم مفتاح النسخة المحمولة.
- لا تنقل Journal أو Keystore key من الجهاز A إلى B. لا تفترض بقاءهما بعد uninstall/reinstall.
- كتابة Journal: temp file في نفس filesystem، flush/fsync ثم atomic rename؛ read-back/parse/authentication قبل تأكيد durable.
- لا يسجل plaintext أو passwords أو بيانات المهام في logs. diagnostics = transactionId/backupId/version/state/counts/hashes/error codes فقط.

## 3. سجل Journal المطلوب
- journalVersion، transactionId UUID، protocolVersion، backupId، createdAt، updatedAt.
- state، orderedStorageKeys، nextWriteIndex، perKeyWriteOutcomes.
- previousSnapshot: القيم الخام الثماني بما فيها null للمفتاح الغائب، محفوظة مشفرة؛ previousHashes.
- targetHashes لكل مفتاح؛ يكتب target evidence durable قبل أول write.
- sourceEnvelopeHash، stagedPayloadHash، app/schema version.
- outcome/errorCode، rollbackAttempt/outcomes، recoveryAttempts.
- لا يحتوي كلمة مرور النسخة أو portable key أو native notification handles.

## 4. ترتيب الكتابة
تحت القفل الحصري المشترك، snapshot ثم Journal durable، ثم كتابة المجموعات الثانوية بهذا الترتيب:
projects → thoughts → mentalInbox → focusSessions → focusTimer → focusSettings → notifications → main/STORAGE_KEY أخيراً.
تكون main آخر مفتاح لأنه يحوي settings/tasks/dailyLogs/creditOperations والـledger marker المنطقي. لا يبدأ التنفيذ حتى يتأكد الخبير من أن هذا الترتيب متوافق مع bootstrap/writers عند baseline؛ أي تغيير يجب أن يظهر في العقد والاختبارات قبل freeze.

بعد كل key: write outcome durable أو قابل لإعادة الاستنتاج، ثم read-back ومقارنة hash. لا تعتبر AtomicFile لمفتاح واحد ضمان multi-key transaction.

## 5. الحالات والانتقالات
STARTUP_GATE → CHECK_JOURNAL
- لا journal: CHECK_BACKUP.
- journal موجود: RECOVER_JOURNAL قبل تحميل الواجهة.

PREPARED: snapshot + target hashes محفوظة durable؛ لم يبدأ apply.
APPLYING: الكتابة بالتتابع.
VERIFYING: اكتملت الكتابات؛ validator يعاد على القراءة الراجعة لجميع المفاتيح ويعاد حساب العلاقات والـLedger والـtimer.
COMMITTED: كل target hashes والتحقق صحيح، وCOMMITTED durable.
ROLLING_BACK: إعادة القيم السابقة الثماني، بما فيها remove للمفتاح الذي كان absent.
ROLLED_BACK: كل القيم السابقة مقروءة ومطابقة.
RECOVERY_REQUIRED: لا يمكن إثبات commit أو rollback؛ يمنع كل writers والمؤقتات.

الانتقالات المسموحة:
PREPARED → APPLYING أو ROLLED_BACK
APPLYING → VERIFYING أو ROLLING_BACK
VERIFYING → COMMITTED أو ROLLING_BACK
ROLLING_BACK → ROLLED_BACK أو RECOVERY_REQUIRED
COMMITTED/ROLLED_BACK → CLEANUP فقط بعد read-back durable.
أي حالة/انتقال مجهول أو Journal تالف => RECOVERY_REQUIRED.

## 6. معيار commit/rollback
- اكتب target evidence durable قبل أول key write.
- بعد جميع writes، اقرأ الثمانية مجدداً، طابق targetHashes، ثم validator كامل للمجموعات والعلاقات وLedger.
- اكتب VERIFYING durable، وبعد نجاح كامل اكتب COMMITTED durable.
- لا تحذف Journal قبل read-back من الحالة النهائية وكتابة سجل نتيجة مختصر durable.
- أي write/read/hash/schema/relationship/ledger failure يؤدي rollback.
- rollback يعيد جميع القيم السابقة byte-for-byte، ويعيد قراءة الثمانية. لا يحذف Journal إذا فشل أي مفتاح.
- بعد process death في APPLYING أو VERIFYING، الخيار المحافظ في v1 هو rollback إلى snapshot السابقة، لا محاولة استنتاج commit من حالة جزئية.
- بعد COMMITTED، تحقق targetHashes؛ إن لم تطابق => RECOVERY_REQUIRED، لا تعِد apply بصورة تخمينية.

## 7. idempotency ومرات التشغيل
- transactionId ثابت للعملية نفسها؛ recovery لا ينشئ transaction جديدة.
- backupId يمنع auto-apply المتكرر؛ إعادة restore صريحة تتطلب موافقة.
- retries لا تضيف أوامر Ledger. exact replay = no-op، conflict = رفض.
- cleanup قابل للتكرار بعد COMMITTED/ROLLED_BACK فقط.

## 8. سيناريوهات lifecycle المنفصلة
1. process death ثم relaunch داخل نفس installation: DEVICE/INSTRUMENTED لاحقاً؛ Journal/Keystore قد يظلان موجودين.
2. reboot ثم relaunch: سيناريو مستقل مع تحقق fsync/Keystore.
3. uninstall/reinstall وAndroid Cloud transport: Journal المحلي وKeystore لا يفترض بقاؤهما؛ الاستعادة عبر portable envelope وكلمة المرور فقط.
4. جهاز B: Keystore مستقل؛ يجب أن تنجح portable decrypt/validate/apply دون Keystore A.
5. فقدان Keystore أثناء وجود Journal غير محسوم: Recovery Required، لا تخمين snapshot.
6. rollback failure/ENOSPC/corrupt journal/partial write: احتفظ بكل الأدلة والـJournal.

## 9. اختبارات لاحقة
UNIT وJVM وINSTRUMENTED وEMULATOR وDEVICE وCLOUD-TRANSPORT تصنف كل واحدة باسـمها. لا يسمى simulation process-death حقيقياً؛ لا يسمى file copy Cloud Round-trip. حتى الآن: جميع اختبارات Journal Android/device/cloud لهذه المواصفة NOT RUN.
