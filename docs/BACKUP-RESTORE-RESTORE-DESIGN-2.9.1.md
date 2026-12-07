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


## 9. Journal durability and process-death invariants (Gate 1A contract)

This section clarifies the existing Journal design. It adds no separate marker file or marker preference. The encrypted Journal itself is the single source of transaction identity, phase and recovery evidence.

### Durable PREPARED boundary before the first data write
Before changing any of the eight LocalStorage keys:
1. Acquire the exclusive restore/storage gate and capture the eight previous raw values exactly, distinguishing absent key from present empty string and from JSON null.
2. Build the complete target raw values from the fully validated staged payload. Compute previousHashes and targetHashes over the exact UTF-8 raw value bytes; represent an absent key with a distinct absence sentinel, not the hash of an empty string.
3. Write the encrypted Journal containing transactionId, backupId, protocol/schema versions, exact orderedStorageKeys, previousSnapshot, previousHashes, targetHashes, nextWriteIndex=0, perKeyWriteOutcomes initialized to NOT_STARTED, and state=PREPARED.
4. Flush the temporary Journal file, fsync it, atomically rename it over the prior Journal in the same filesystem, fsync the parent directory, reopen/read back, decrypt/authenticate, strictly parse, and compare all identity, snapshot/hash and state fields.
5. Only after this read-back succeeds may the Journal transition to APPLYING and the first LocalStorage key write begin.

A successful AtomicFile for one key is only a durable single-file write. It does not make the eight-key LocalStorage replacement physically atomic.

### Journal transition/write protocol
- A state transition is not considered complete until the replacement Journal record is encrypted, flushed, atomically renamed, directory-synced, reopened and authenticated.
- Before each individual storage write, persist the intended nextWriteIndex and key identity in Journal. Write one key, read it back immediately, compare exact target hash/absence, then persist that key's APPLIED outcome before advancing.
- After process death between a key write and its outcome update, recovery compares the current raw value against both the recorded previousHash and targetHash for that key. Exact target match means the write completed; exact previous match means it did not; neither match means unrecognized mutation and RECOVERY_REQUIRED. The remaining keys are not written until this is resolved.
- The key order is the exact order already specified: projects, thoughts, mentalInbox, focusSessions, focusTimer, focusSettings, notifications, then main/STORAGE_KEY last.
- Before main/STORAGE_KEY is written, all seven secondary keys must have durable APPLIED outcomes and target read-back hashes. After main is written, verify all eight target hashes and run the complete schema, relation, Ledger and timer validator before VERIFYING/COMMITTED.
- Main/STORAGE_KEY-last is a design decision, not yet proven compatible with every bootstrap reader/writer. Gate 1B must instrument startup and all storage writers at the baseline and demonstrate that no writer can observe or modify the interim seven-key state.

### Startup and UI writer exclusion
The startup gate runs before data hydration, ordinary UI interaction, recurring-task generation, timer resume, notification synchronization, background callbacks or any storage writer. While Journal state is PREPARED, APPLYING, VERIFYING, ROLLING_BACK or RECOVERY_REQUIRED:
- The ordinary application UI stays blocked behind a recovery-only screen.
- All task, settings, project, thought, mental-inbox, session and notification writers fail closed.
- Timers stay paused; no notification rescheduling, recurring generation, auto-save, cache persistence or background mutation is allowed.
- Only the recovery controller may read/restore the exact raw snapshots and update the Journal.
- COMMITTED and ROLLED_BACK are visible to the ordinary app only after their final Journal record is durable and read-back verified.

The restore transaction must use the same exclusive lock as ordinary writers; a UI-disabled button alone is not a write barrier. Re-entry and repeated recovery must be idempotent on the same transactionId.

### Rollback and evidence preservation
- Any target write/read-back/hash/schema/relation/Ledger failure moves to durable ROLLING_BACK.
- Roll back every one of the eight keys to its exact previous state, including removing keys that were absent.
- Verify all eight previous values/hashes. Only after complete verification may Journal become durable ROLLED_BACK.
- If any rollback write, read-back, hash check, Journal update or Journal authentication fails, persist RECOVERY_REQUIRED where possible, keep the encrypted Journal and all recovery evidence, preserve current raw values and never delete the prior snapshot. If even the RECOVERY_REQUIRED Journal update cannot be proven durable, retain the last authenticated Journal and force recovery-only mode because its recorded state is unresolved.
- A failed rollback never triggers cleanup or a fresh restore attempt. No automatic repair, re-import or overwrite may destroy the evidence.
- COMMITTED/ROLLED_BACK cleanup is permitted only after final read-back and writing the concise durable outcome record. A cleanup crash is repeatable and must not replay the restore.

### What this does not guarantee
- Multi-key LocalStorage is not a physical transaction and no cross-key atomicity is claimed.
- Android AtomicFile semantics apply to one Journal/key file only; they do not commit the LocalStorage keys as a group.
- Journal and its Keystore key are device-local. Do not assume they survive uninstall/reinstall or are transported A→B.
- No extra Marker file/key is required: Journal transactionId, backupId, state, ordered keys, snapshots, hashes and outcomes are the authoritative recovery evidence.

## 10. Required crash-point evidence (Gate 1B, NOT RUN)

The Node/Kotlin and Android test plan must kill the process at each boundary below and relaunch with startup gate active:
1. Before PREPARED rename; during temp write; after rename but before Journal read-back.
2. After durable PREPARED; after durable APPLYING; before and after each secondary-key write.
3. After key write but before read-back; after read-back but before APPLIED outcome is durable.
4. Between each secondary key and before main/STORAGE_KEY; during/after main write.
5. During VERIFYING; after all target hashes but before COMMITTED durability; after COMMITTED but before cleanup.
6. At every rollback key and after a rollback failure; verify Journal and prior evidence remain readable and RECOVERY_REQUIRED blocks writers.
7. Corrupt or truncate the Journal, corrupt its authenticated bytes, alter a hash, change transactionId/backupId/order/index/outcome, remove the Keystore key, and simulate an unknown current storage value.

Pass criteria: no ordinary writer/UI/timer/notification executes while a transaction is partial; recovery outcome is either a fully verified COMMITTED target or fully verified ROLLED_BACK previous snapshot; otherwise RECOVERY_REQUIRED with evidence intact. These are future executable tests, not completed results.

## 11. Current evidence status
- Durable previousSnapshot/targetHashes before first LocalStorage write: design specified; implementation NOT RUN.
- Journal transition authentication/read-back after process death: design specified; test NOT RUN.
- Startup writer/UI gate across every app writer: design specified; source proof NOT RUN.
- Rollback failure persistence and Recovery Required: design specified; fault injection NOT RUN.
- Multi-key AtomicFile interpretation: documented as non-atomic; no physical atomicity claim.
- No extra Marker file/key is introduced.
