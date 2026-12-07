# Golden Vectors — Cloud Envelope v1 (Gate 1A Draft)

- الحالة: ثابتة للمراجعة؛ لم تعتمد بعد.
- مبدأ: expected bytes تكتب مستقلة عن التنفيذين، ولا تستخرج من Node أو Kotlin runtime أثناء الاختبار.
- الأرقام أدناه مواد اختبار اصطناعية فقط وليست مفاتيح إنتاج.

## GV-JCS-001
Input JSON:
{"b":"x","a":1}
Expected JCS UTF-8:
{"a":1,"b":"x"}
Expected hex:
7b2261223a312c2262223a2278227d
Expected SHA-256:
ecf9e98ec0641e23113ff3ce8bdc78d0ddd249886517fd4a7f68cc83d4e65667

Reject vectors:
- {"a":1,"a":2}: duplicate key reject before object materialization.
- UTF-8 BOM: reject.
- invalid UTF-8 / unpaired surrogate: reject.
- NaN, Infinity, -Infinity: reject.
- non-safe ledger integer: reject.

## GV-AEAD-001 — AES-256-GCM primitive
Key hex (00..1f):
000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f
Nonce hex (00..0b):
000102030405060708090a0b
AAD UTF-8 is the exact JSON text below (not pretty-printed):
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","iterations":2,"memoryKiB":19456,"parallelism":1,"version":19}}
Plaintext UTF-8:
TimeTasks Cloud Backup v1
Expected ciphertext hex:
136bbb7e9184b170fe61d4e7de9c1c4dc1b7e45f850b7f0a09
Expected tag hex:
ec4640f081467cefe54675a249a95f4f
Expected Base64(ciphertext || tag):
E2u7fpGEsXD+YdTn3pwcTcG35F+FC38KCexGQPCBRnzv5UZ1okmpX08=
Expected SHA-256(ciphertext || tag):
f282acf8220f94080e5644cfecff0951cd845461be2a34ce503ebfd522be0f01

Negative tests: flip one bit of ciphertext, tag, nonce, or AAD; truncate ciphertext; append bytes; use wrong key. Every case must fail authentication and expose no plaintext.

## GV-ARGON2ID-RFC9106-001 — independent KAT
RFC 9106 section 5.3:
- variant Argon2id, version 19
- memory 32 KiB, passes 3, parallelism 4, output tag 32 bytes
- password: byte 01 repeated 32
- salt: byte 02 repeated 16
- secret: byte 03 repeated 8
- associated data: byte 04 repeated 12
Expected tag:
0d640df58d78676c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659

هذا Known-Answer Test للـalgorithm؛ ليس profile الإنتاج 19 MiB/2/1.

## GV-PBKDF2-001 — comparison KAT
- password UTF-8: "password"
- salt UTF-8: "salt"
- PBKDF2-HMAC-SHA-256, iterations 2, dkLen 32 bytes
Expected hex:
ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43

## GV-LEDGER-001
Synthetic task opening balance:
- taskId=7, actualSeconds=90, creditRevision=0, lastCreditOperationId=null
First session operation:
- operationId/sessionId=123e4567-e89b-42d3-a456-426614174000
- taskId=7, revision=1, previousSeconds=90, measuredSeconds=15, creditedSeconds=15, targetSeconds=105
Expected rebuilt balance=105, revision=1, lastCreditOperationId equals that operationId.
- Repeat exact record => duplicate/no-op.
- Same operationId with creditedSeconds=16 or targetSeconds=106 => conflict.
- Revision 3 before revision 2, gap, duplicated revision, overflow, or previousSeconds != last target => reject.
- createdAt ties or changes do not affect ordering.
- Legacy opening balance produces no synthetic operation.

## Freeze rule
Vectors are versioned immutable artifacts. Any changed byte, KDF profile, AAD, canonicalization rule, schema, or envelope creates a new protocol/vector version and a new exact SHA. Every Node and Kotlin implementation must consume the same frozen bytes.


## Independent calculation note
GV-AEAD-001 was recalculated from the exact AAD, key, nonce and plaintext above using Node.js crypto and Python cryptography; both independently returned the same ciphertext, tag, Base64 and SHA-256 values. This verifies the primitive vector only; it does not test the application implementations or the Argon2 profile.
