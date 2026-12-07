# خطة إثبات Android/Cloud Round-trip — Gate 1B

- الحالة: PLAN ONLY / NOT RUN
- baseline candidate للمختبر: 38cf30d97056f667ebc2e9d7b64fb2934ad74044
- لا تنفيذ قبل موافقة المنسق الصريحة على Gate 1A وSHA كامل موحد.

## ترتيب العمل
1. بعد موافقة المستخدم الصريحة على Gate 1A فقط: إنشاء branch lab مستقل من baseline candidate المحدد أدناه؛ لم يُنشأ أي branch تنفيذ في Gate 1A.
2. بيانات synthetic فقط، وعدم قراءة أو كتابة أي بيانات إنتاج أو storage keys حقيقية. لا تُنسخ بيانات LocalStorage من جهاز مستخدم ولا تُستورد نسخ احتياطية حقيقية.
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


## هوية Restore Lab المستقلة — package ID مثبت للمختبر

- التطبيق الحالي في baseline يعرّف appId في capacitor.config.json على أنه com.abac332211.timetasks.
- قيمة applicationId النهائية المخصصة للمختبر في Gate 1B هي:
~~~text
com.abac332211.timetasks.restorelab
~~~
- هذه هوية مستقلة وليست مجرد debug suffix؛ لا تستخدم applicationId الحالي مع .debug ولا تعتمد على configure-android-debug.py وحده.
- على فرع المختبر فقط، يجب أن يكون Gradle applicationId النهائي مطابقاً حرفياً لهذه القيمة. يمكن أن يختلف namespace الداخلي إذا لزم، لكنه لا يغيّر applicationId الفعلي في APK.
- لا يجري Gate 1A أي تغيير على capacitor.config.json أو Gradle أو AndroidManifest أو production config أو app source.
- قبل تثبيت أي APK، تحقق من الحزمة من artifact نفسه:
~~~sh
apkanalyzer manifest application-id path/to/restore-lab.apk
aapt dump badging path/to/restore-lab.apk | grep '^package:'
apksigner verify --print-certs path/to/restore-lab.apk
~~~
Pass شرطه أن يعرض أول أمر وثاني أمر applicationId = com.abac332211.timetasks.restorelab. يجب كذلك إثبات أن توقيع المختبر منفصل عن مفتاح الإنتاج، وأن التثبيت لا يحدث فوق com.abac332211.timetasks. تحفظ نتائج هذه الأوامر مع SHA-256 للـAPK، source commit، build variant، Gradle/AGP/JDK/SDK versions وminSdk/targetSdk.
- applicationId decision: محدد توثيقياً؛ APK verification: NOT RUN؛ لا APK للمختبر مبني في هذه البوابة.

## حدود إنشاء المختبر والعمل
- لا يبدأ إنشاء branch أو مجلد Android أو ملفات build أو test fixtures executable إلا بعد قرار Gate 1A صريح من المستخدم والمنسق.
- بعد الإذن، يكون أول commit للمختبر من baseline candidate SHA 38cf30d97056f667ebc2e9d7b64fb2934ad74044 فقط، لا من PR base ولا main ولا stability.
- يمنع إدخال app source أو production configuration أو storage من تثبيت حقيقي. يثبت ملف synthetic dataset generator وfixture hashes في سجل المختبر.
- يجب أن يكون كل test key وpassphrase وsalt وnonce وtask/session/project ID اصطناعياً. لا تستورد سجلاً حقيقياً حتى لو طُمست أسماءه.

## بوابة حجم الملف
- الحد الوارد في الخطة 1,887,436 بايت غير معتمد على أنه متوافق مع حد 10,000 عملية.
- راجع BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md: 10,000 عملية Ledger وحدها تعطي غلافاً مقداره 4,144,398 بايت في القياس الاصطناعي؛ لذلك يظل حد الملف/ضمان التصدير OPEN ومانع Gate 1A.
- لا تعدّل الرقم أو Ledger limit ولا تقص/تضغط البيانات قبل قرار المنتج الصريح. عند اختيار السقف، اختبر الحجم المختار و+1 في Node وKotlin وأثبت عدم استبدال آخر ملف سليم عند الرفض.

## الحالة الحالية
- Restore Lab applicationId: محدد أعلاه توثيقياً.
- Restore Lab branch: NOT CREATED (لم يؤذن به).
- APK/package ID check: NOT RUN (لا APK).
- Synthetic test dataset: NOT CREATED في ملفات التطبيق؛ fixtures الوثائقية فقط.
- App source, tests, production config, main and stability: لم تُعدّل في Gate 1A.
- Gate 1B: BLOCKED حتى يصدر قرار موافقة منفصل على Gate 1A.
