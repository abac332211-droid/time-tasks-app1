# خطة إثبات Android/Cloud Round-trip — Gate 1B

- الحالة: PLAN ONLY / NOT RUN
- baseline candidate للمختبر: 38cf30d97056f667ebc2e9d7b64fb2934ad74044
- لا تنفيذ قبل موافقة المنسق الصريحة على Gate 1A وSHA كامل موحد.

## ترتيب العمل
1. بعد Gate 1A فقط: branch lab مستقل وDebug package منفصل، لا main أو stability.
2. بيانات synthetic فقط، وعدم قراءة أو كتابة أي بيانات إنتاج أو storage keys حقيقية.
3. Node/JVM KAT وGolden Vectors، ثم Node↔Kotlin byte-for-byte، ثم APK/Emulator.
4. بعد ذلك physical device KDF benchmark وJournal lifecycle وcloud transport.
5. اختبار A→B يتطلب Keystore مستقل على B ويثبت أن portable passphrase وحدها تكفي؛ لا تنقل Keystore A أو Journal.

## الاختبارات الإلزامية
- Node and Kotlin consume GV-JCS-001, GV-AEAD-001, GV-ARGON2ID-RFC9106-001, GV-LEDGER-001.
- Node→Kotlin and Kotlin→Node compare canonical plaintext bytes, AAD bytes, KDF output, nonce/tag/ciphertext/hash and exact validation results.
- Wrong passphrase, tampered/truncated nonce/tag/ciphertext/AAD, bad hashes, unsupported version, invalid KDF bounds, duplicate JSON keys, malformed UTF-8, oversized file and decompression bombs (compression is disabled in v1).
- Ledger: 10,000 operations, tie timestamps, stable task revisions, exact retry/no-op, conflicting duplicate reject, missing/duplicated/reordered rows, opening balances, safe integer and overflow. Report serialized and encrypted size; never trim.
- Timer: pendingNotificationFinish nonnull refuses export; pendingStopwatchTransaction/pendingFocusCommit refuse export; invalid taskId rejects; null taskId is explicit unlinked state; missing taskId rejects.
- Journal fault injection: fail every key write/readback, ENOSPC before/during apply, corrupt/truncated Journal, Keystore unavailable/invalidated, process death after PREPARED/each write/VERIFYING/COMMITTED, rollback failure, repeated recovery.
- lifecycle split: same-install process death, reboot, uninstall/reinstall, device A→B, and Android Cloud transport. Do not conflate them.
- file size cap 1,887,436 bytes; boundary and +1 test. v1 compression disabled.

## Evidence format
Each record gives test type (UNIT/JVM/INSTRUMENTED/EMULATOR/DEVICE/CLOUD-TRANSPORT), command, pinned tool versions, source SHA, fixture/vector SHA, machine-readable output, counts, pass/fail and exact blocker. Failure logs remain intact.
- Android physical KDF benchmark: NOT RUN.
- physical process-death/reboot tests: NOT RUN.
- Device A→B restore: NOT RUN.
- Android Cloud Backup transport round-trip: NOT RUN.
