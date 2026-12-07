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
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"passes":2,"version":19}}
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

## GV-ARGON2ID-RFC9106-001 — independent algorithm KAT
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


## GV-JCS-UNICODE-002 — Unicode, ordering, numeric representation and escaping

Input JSON bytes (the two forms of e-acute are intentionally distinct; no Unicode normalization is applied by JCS):
~~~json
{"z":"é|é|😀","n":1000,"ratio":1.5,"s":"line\nquote\"slash/","a":"العربية"}
~~~

Expected JCS UTF-8 text:
~~~json
{"a":"العربية","n":1000,"ratio":1.5,"s":"line\nquote\"slash/","z":"é|é|😀"}
~~~
Expected UTF-8 hex:
~~~text
7b2261223a22d8a7d984d8b9d8b1d8a8d98ad8a9222c226e223a313030302c22726174696f223a312e352c2273223a226c696e655c6e71756f74655c22736c6173682f222c227a223a2265cc817cc3a97cf09f9880227d
~~~
Expected SHA-256:
~~~text
193f551b433f597f417671f0c287923be4ee11e312a314375941a25396e4e436
~~~

## GV-JCS-REJECT-001 — raw parser rejection bytes

| Case | Exact raw bytes / token | Expected |
|---|---|---|
| Duplicate property | UTF-8 bytes of {"a":1,"a":2} | reject before map/object materialization; never first-wins or last-wins |
| UTF-8 BOM | EF BB BF 7B 7D | reject before JSON parse |
| Invalid UTF-8 | 7b2278223a22c328227d | reject strict UTF-8 decoder |
| Lone surrogate escape | UTF-8 bytes of {"x":"\uD800"} | reject invalid Unicode scalar sequence before JCS |
| Non-JSON numeric token | {"x":NaN}, {"x":Infinity}, {"x":-Infinity} | reject JSON syntax |
| Integer above JS safe range | {"actualSeconds":9007199254740992} | reject schema integer |
| Negative zero in integer domain | {"actualSeconds":-0} | reject domain value before accepting canonicalized 0 |
| Unknown object property | valid record + unlisted property | reject closed-schema allowlist |
| null in required collection | {"tasks":null} | reject; empty [] is distinct and valid only when genuinely empty |

The duplicate-key fixture must use raw JSON bytes; constructing a JavaScript/Kotlin map first loses the evidence that a key was duplicated. Invalid UTF-8 fixture bytes are not a String and must be tested at the byte decoder boundary.

## Argon2id parameter naming lock

For Argon2id the protocol and wire/AAD property name is **passes**. Do not use iterations as the protocol field name.
- Argon2id v1.3 / version=19; memoryKiB=19456; passes=2; parallelism=1; outputBytes=32.
- Node's native Argon2 API parameter is passes.
- Bouncy Castle's historical method name is withIterations(int), whose documented meaning is time cost / number of passes; pass the protocol value 2 to that method only after confirming the exact 1.87 API.
- PBKDF2-HMAC-SHA-256 continues to use iterations because that is its standard parameter name. The PBKDF2 vector below is unchanged.
- AAD uses passes=2, not iterations=2:
~~~text
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"passes":2,"version":19}}
~~~

## GV-ARGON2ID-PROFILE-001 — protocol-profile independent KAT

Independent input calculation with argon2-cffi 25.1.0:
- Raw passphrase before normalization: Unicode string TimeTasks Café 🔐 (the e is followed by U+0301).
- NFC passphrase: TimeTasks Café 🔐.
- UTF-8 password bytes hex: 54696d655461736b7320436166c3a920f09f9490
- Salt bytes hex: 000102030405060708090a0b0c0d0e0f
- Argon2id version=19, memoryKiB=19456, passes=2, parallelism=1, outputBytes=32.
- Expected derived key hex:
~~~text
f5b1291656fe7bdc81735fc7de7435c07364b4acad9fc430275bb11dd10abf08
~~~
- This KAT is calculated independently of the Node app and Kotlin/Android library. Both implementation workstreams must reproduce these exact input bytes and 32 output bytes; the implementations must not generate their own expected value.
- RFC 9106 section 5.3 vector GV-ARGON2ID-RFC9106-001 remains as a separate algorithm sanity KAT; its low-cost parameters are not the Cloud v1 profile.

## GV-E2E-ARGON2ID-GCM-001 — NFC passphrase through final authenticated ciphertext

This fixed vector connects the passphrase, NFC, salt, Argon2id key, AAD, AES-GCM ciphertext, tag and hashes. Expected bytes were independently calculated using argon2-cffi 25.1.0 and Python cryptography 46.0.4, not by either app implementation.

### KDF inputs and key
- Raw password: TimeTasks Café 🔐
- NFC password: TimeTasks Café 🔐
- Password UTF-8 hex: 54696d655461736b7320436166c3a920f09f9490
- Salt hex: 000102030405060708090a0b0c0d0e0f
- Argon2id: version=19, memoryKiB=19456, passes=2, parallelism=1, outputBytes=32
- Expected key hex:
~~~text
f5b1291656fe7bdc81735fc7de7435c07364b4acad9fc430275bb11dd10abf08
~~~

### AAD and nonce
Exact AAD UTF-8 text (JCS):
~~~text
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"passes":2,"version":19}}
~~~
- AAD length: 219 UTF-8 bytes.
- Nonce / GCM IV hex: 101112131415161718191a1b (12 bytes).
- Tag length: 128 bits (16 bytes).

### Payload input and expected plaintext

The payload object is the following compact JCS object after payloadSha256 has been computed over the same object without that member:
~~~json
{"appVersion":"2.9.1","backup":{"appVersion":"2.9.1","backupFormatVersion":2,"data":{"creditOperations":[],"dailyLogs":[],"focusSessions":[],"focusSettings":{"longMin":15,"shortMin":5,"workMin":25},"focusTimer":{"awaitingConfirmation":false,"baseElapsed":0,"clockAdjusted":false,"cyclePosition":0,"elapsedRemainderMs":0,"mode":"pomodoro","pendingPhaseEndedAt":null,"phase":"work","running":false,"sessionStartAt":null,"startedAt":null,"taskId":null},"mentalInbox":[],"notifications":{"enabled":true},"projects":[],"settings":{"darkMode":false,"firstUseDate":"2026-12-07","lastRecurringDates":{},"operationalDayStart":4,"themeMode":"system"},"tasks":[{"actual":null,"actualSeconds":null,"completedAt":null,"createdAt":1796644800000,"creditRevision":0,"creditSchemaVersion":1,"expected":30,"id":7,"lastCreditOperationId":null,"name":"Synthetic study","plannedDate":"2026-12-07","plannedTime":"","status":"pending","type":"معرفية"}],"thoughts":[]},"exportedAt":"2026-12-07T12:00:00.000Z","schemaVersion":2},"backupId":"123e4567-e89b-42d3-a456-426614174000","createdAt":"2026-12-07T12:00:00.000Z","payloadSchemaVersion":1,"payloadSha256":"fdc856d76014e346dd2d48845e3ce1e6cac67bf5ca709978958bbb3260983ccf","source":"android-cloud-backup","storageSchemaVersion":2}
~~~
- payload JCS bytes: 1,264.
- payloadSha256 (JCS payload before adding payloadSha256): fdc856d76014e346dd2d48845e3ce1e6cac67bf5ca709978958bbb3260983ccf.
- Plaintext passed to AES-GCM is exactly those 1,264 UTF-8 bytes.

### Expected AEAD output
- Ciphertext length: 1,264 bytes.
- Ciphertext SHA-256 (ciphertext bytes only): d6b89b6fba171341fcadb55785adc13b076db607f7e7edfec2deff2ab86c4cac
- Ciphertext Base64 (without tag):
~~~text
Bj873nbm5GvJ085hhAY3YtoN2mhVfzE8YhSyEVlwy15Ham8pX8DmfDAJ50iCymEcfDPT/5SlK0PUz73dgnz3b8w38LQk2PWma0AJJhTaQTNd+VL+lhZnY6SJxFPYr+PA4x6Sma3jIliXgDbI2Sq+J6ljQTJmPOHs2t6eW2NEnQOe45plUCzerSlayd2XNeJSZMu5mU0QrttCYS8sg1L4VvKJymMgxl3NTk/mCpRQ7HUnQqa7MZgBI2dfQMACV/NczoPnMLASWmblZfQ7oVhBKPgeP93rjCAL2e8g53ooT6rdrs0TDxSaB10JLhL2P3ZPW+U8YtiT7cy6rpfB8+p6ip2+MrHmy6MJ0kbMa9IpJFoGZewrkXzjQj+kZVzO4hoGxqB22gRWeHIYaaOGccNpmGigMUGOnfp2r8q6jWawh7pGIosIZoAH+YKhx6aZfdo7EWTofnLeVSgh9YeNmcapx+NqNuRoUgSfS11DlzH7NBnE47CIgHzhQIqi0iKcMCganu5MjBPQWuc5Ej2l8T9SC29uaqFXlyO1u7YN+XyEuFVvkKVdlrPStYNi7P4+i3FenGfWmNenizdc0xLd6UEH4aeB4YnXnAIB0J0bkDed5J4Erth5gM1Lxi24Vg3Orarkpnh8l4pxR0zImQUrgeyPFj6CmqOsv1REdmq/EO0AL+/riz+Qiex67MwUWkmYuIYUSusIZub/S8rvOYo3CBlRNaeOy0nmhB9nU9A0GsbRsuvqQjTWYsuCl2F+6y1K7HMeUvWUJOAj4LxOpgp550py1FJ5a0cwShn+0d26Q6odm1ZsrrIR5S4rQ1a4hj0ugUoVC65GzDa5ddU0/JfVYEJAGhve7KjyY7t+uWpRk+I5q2H8DuzXfS/lAasyrQs/drD+Cm7HuQSrQLCcYxa3u4wbOjeEr24J2GDAiig9i89tCyt9p2LDuEFv8eZ1Tbpz7la6ziyt5+FkO9wh2npFbiOWer23OZt21gzNrEklMH2GT5yczjRxvZ0+vq8nF+7jtvbf/h04VC7Qu9+vQLFkxIJbXXV5Q2OgP9szF6LHgLBU53fZc31rIbDY/RIM63BkGPdkWPg5FYl877yie9CdSWp0Zlk4501SHGPHdTVSw64Syql9qYUrVPt5SIhspOW5B88CYV/WuRgfvlsSydE3qKEgbLP2Ogqhv3x4GY3mNEUfb19fsTJvqw38yvmGAaWfhzSV/DJuHcypI9XGq0246980OFUY4QxBHOKqXQGmlUpZsbjHWhz4lYJL2JfFMAKPYNMpFshrotIg2Kb69MOHHSUyUOt2RsiKOcYHgDbpEgCZ/BkRKhs/ZDDocPXgxX+REGzMjoRZcOHWACX822d3vX9B54T6rX3a8wa19mai6q4cSm/tJm64P9lzp27+cufdQbzmSgIS9JQuW2VJgY76K9pQwml4WKMMKqQwIDahbmOavLAksaghpprv2LtkL290jsLXrHu7UECe0+AxEI6JE9I19HX/VjIKsrMrWUx2gOJiqFDzSisxTtdj0UmRrxOR+sxsBwRSxkgJ1tYcbS66nDvYrU0/PXZlVcLCjUh78mWGedYK9127Hq5kzwvCJcL7RUD7v/ucZzXrXQ+9Ddb0wveIqe9c/m7FYsDrdeLvF3jZkKPfLd8mESmX9AKJjirXNrN10CF2kU2RZ0/ngLDv/bWX+Q==
~~~
- GCM tag hex: f91d97a58adb0bd9ddbcaa4006c7384b
- GCM tag Base64: +R2XpYrbC9ndvKpABsc4Sw==
- SHA-256(ciphertextBytes || tagBytes), which is envelope.ciphertextSha256:
~~~text
a4b4ca97e1f3f1b0f2df09f26f9e18e9fb7917b207cc02d823f5eccd7d08bb30
~~~

An implementation must reproduce the exact 32-byte key, payload hash, ciphertext bytes, tag and combined hash. Changing the normalization, passphrase bytes, salt, profile, AAD, nonce, plaintext bytes or tag length must not be accepted as this vector. No Node or Kotlin implementation has run this test in Gate 1A.

## Reverification metadata

- JCS and size values above were independently calculated in Python with exact UTF-8 byte inputs. Argon2 profile key: argon2-cffi 25.1.0; AES-GCM: cryptography 46.0.4.
- GV-AEAD-001 primitive vector was previously recomputed independently using Node crypto and Python cryptography. That vector is a primitive cross-check only, not an application interoperability test.
- Node 24.7+ profile KAT, Bouncy Castle 1.87 KAT, Kotlin/Android KAT, end-to-end round-trip and Node↔Kotlin cross-verification remain NOT RUN.
