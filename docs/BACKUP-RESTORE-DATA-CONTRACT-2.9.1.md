# Data Contract — TimeTasks Cloud Envelope v1

الحالة GATE 1A REVISED DRAFT / NOT APPROVED / NOT IMPLEMENTED. Source baseline: 38cf30d97056f667ebc2e9d7b64fb2934ad74044. Field map: BACKUP-RESTORE-FIELD-MAP-2.9.1.md. No production or user data changes.

## Envelope v1

All outer members required; unknown or duplicate members reject:
- format=com.abac332211.timetasks.android-cloud-backup
- envelopeVersion=1
- kdf, salt(Base64 exactly16 bytes), compression, cipher
- nonce(Base64 exactly12 bytes)
- ciphertext(Base64(ciphertext||16-byte GCM tag))
- ciphertextSha256(lowercase SHA-256 of ciphertext||tag)

KDF: `{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"saltLengthBytes":16,"timeCost":2,"version":19}`.
Compression: `{"algorithm":"GZIP","level":6,"maxExpansionRatio":64,"maxUncompressedBytes":10485760}`.
Cipher: `{"name":"AES-256-GCM","tagLengthBits":128}`.

## Transform and validation order
1. Build all required payload groups.
2. payloadSha256 = SHA-256(JCS UTF-8 payload with its own member omitted).
3. Add hash; canonicalize payload with RFC8785, UTF-8, no BOM.
4. GZIP RFC1952 level6, one member, mtime=0; compression before encryption.
5. Argon2id fixed profile with salt16.
6. AES-256-GCM with exact AAD below.
7. ciphertextSha256=SHA-256(ciphertext||tag); Base64 and JCS outer envelope.
8. Write only if full envelope <=1,900,000 bytes; else preserve previous good file unchanged.

Receiver: strict raw parser/field/size bounds → ciphertext hash → KDF profile checks → derive → GCM authentication → bounded GZIP/CRC/ISIZE → strict UTF-8/JCS/schema/refs/Ledger. Do not expose plaintext before GCM succeeds.

AAD is this exact JCS UTF-8, no BOM/whitespace/trailing newline:
```json
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"compression":{"algorithm":"GZIP","level":6,"maxExpansionRatio":64,"maxUncompressedBytes":10485760},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"saltLengthBytes":16,"timeCost":2,"version":19}}
```
Salt is KDF input; nonce is GCM IV; raw salt/nonce bytes are not members of AAD. Never reuse nonce under the same key.

## GZIP and file-size policy
- GZIP required in v1; no NONE/downgrade.
- Exactly one RFC1952 member only; no concatenated member or trailing bytes. Reject truncated header/deflate/trailer, invalid DEFLATE, CRC32 mismatch and ISIZE mismatch. No nested or recursive compression.
- Bounded inflate only after successful AES-GCM tag/AAD authentication: maximum output 10,485,760 bytes (10 MiB) and maximum uncompressed/compressed ratio 64:1. No plaintext exposure or decompression before GCM authentication.
- Complete envelope cap 1,900,000 bytes, including JSON, metadata, Base64, ciphertext and tag. This is project policy, not a universal Android quota. In this fixed Base64/JCS wrapper, canonical lengths are 1 modulo 4: largest representable canonical envelope below the cap is 1,899,997; next is 1,900,001 and rejects. Test the raw byte guard separately at 1,900,000 and +1.
- Android docs vary by context: test-backup guide cites 2 MB Cloud / 2 GB D2D on Android12+; general Auto Backup guide cites 25 MB. Actual transport test is Gate 1B.
- The previously verified sparse 10k/one-task reference measured 250,869 bytes and remains a historical control only. The formerly published three-scenario sizes (12,925 / 141,069 / 419,585 bytes) are **LEGACY HISTORICAL / NOT REPRODUCED**, not active expected outputs. Candidate `GV-SIZE-SCENARIOS-002` sizes (12,921 / 141,073 / 419,589 bytes) are candidate reference outputs only; they become active expected values only after coordinator approval of the exact package SHA and clean-checkout replay. Full staged bytes/hashes are in BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md and the stage manifest. No Ledger pruning, trimming, summarizing, splitting or truncation. Over-cap rejects the whole export and preserves the prior good file.

## Payload
Required plaintext fields: payloadSchemaVersion=1, backupId UUID, createdAt UTC ISO-8601 milliseconds, appVersion, storageSchemaVersion=2, source=android-cloud-backup, payloadSha256, backup.
Inner backup fields: backupFormatVersion=2, schemaVersion=2, exportedAt, appVersion, data.
Required data groups: settings, tasks, dailyLogs, creditOperations, projects, thoughts, mentalInbox, focusSessions, focusTimer, focusSettings, notifications. [] denotes empty group; missing/null collection rejects. Never fill from receiver-device state.

## JCS vs parser vs Validator
RFC8785 specifies canonical number/string formatting, UTF-16 code-unit property sort and UTF-8. JSON content is not normalized. JCS turns -0 into 0 and can serialize 9007199254740992; domain Validator separately rejects negative zero and values > Number.MAX_SAFE_INTEGER for safe-integer fields. NaN/Infinity are invalid JSON tokens. Duplicate raw keys are parser errors before object materialization. Unknown members are schema allowlist errors, not JCS errors. Each error reports its layer.

## Storage map and Ledger
Eight existing keys:
1 timeTasksApp_v1 (contains settings/tasks/dailyLogs/creditOperations)
2 timeTasksApp_projects_v1
3 timeTasksApp_thoughts_v1
4 timeTasksApp_mentalInbox
5 timeTasksApp_focusSessions
6 timeTasksApp_focusTimer
7 timeTasksApp_focusSettings
8 timeTasksApp_notifications
creditOperations is a member inside main, not a separate key. Native notifications, tokens, Keystore, Journal and recovery/control markers are not portable.

Credit Ledger is time in integer seconds, never money:
- integers <= Number.MAX_SAFE_INTEGER; Kotlin Long must reject greater.
- maximum 10,000 rows; 10,001 rejected; no trimming or dropping.
- order taskId ASC then revision ASC; createdAt audit metadata only.
- Legacy opening balance is not a synthetic operation; revision0 and lastCreditOperationId=null.
- exact replay of all fields=no-op; same identity with any differing fields=conflict.
- contiguous revisions, previous/target balance chain and task final balance must reconcile.

## Compatibility / fail-closed
Cloud v1 only envelopeVersion1/payloadSchemaVersion1/backupFormatVersion2/schemaVersion2. Manual legacy JSON v1 without focusTimer retains its old local-import semantics outside Cloud v1; Cloud v1 always requires timer object. Mapped historic optional fields may remain absent, never silently synthesized/dropped. Unknown/unmapped historic field rejects with path; do not pass-through.
focusTimer.taskId is required: null explicitly means unlinked; missing/undefined/type-invalid/dangling ID rejects. Non-null pendingNotificationFinish and unresolved pending internal transactions reject; never omit silently.
Unsupported version, duplicate key, malformed UTF8, unknown field, missing required, invalid null, bad reference, ledger conflict, pending transaction, authentication/hash failure or size overrun rejects before any storage write.

## Isolation
Portable key derived from passphrase and not stored. Journal key is a separate non-exportable Android Keystore key inside Lab. Exact proposed Lab applicationId: `com.abac332211.timetasks.restorelab.debug`. No production LocalStorage, app sandbox, providers or records are read/written. Synthetic fixtures only. Device B needs neither A's Keystore nor Journal.

No implementation exists in this revision; all Android, Node/Kotlin interop, Journal durability, physical device and Cloud transport tests are NOT RUN.


## Legacy historical size reference — NOT REPRODUCED (2026-12-07)

**LEGACY HISTORICAL / NOT REPRODUCED.** These three size values are preserved for provenance only and are not active expected outputs. Use the proposed GV-SIZE-SCENARIOS-002 values only after coordinator approval of an exact package SHA.

The earlier 250,869-byte result was a sparse one-task control, which the reviewer independently reran and confirmed. It is retained only as a historical control. The more representative reference now includes three scenarios:
- small: 120 operations / 3 tasks / 30 sessions / populated groups — 12,925 bytes.
- representative: 2,500 operations / 12 tasks / 240 sessions / 180 daily logs / 12 projects / 25 thoughts / 25 inbox rows — 141,069 bytes.
- large: 10,000 operations / 40 tasks / 500 sessions / 365 daily logs / 30 projects / 50 thoughts / 50 inbox rows — 419,585 bytes.

All results are complete AES-GCM-encrypted outer envelopes after JCS, GZIP, ciphertext+tag, Base64 and outer metadata. They fit the 1,900,000-byte project cap with full Ledger retention. These remain independent Python fixture results, not Node/Kotlin or Android transport evidence.


## Candidate size fixtures — GV-SIZE-SCENARIOS-002 (proposal only)

The three sizes previously stated in this contract (12,925 / 141,069 / 419,585 bytes) are legacy published values and are NOT REPRODUCED by the declared current-head reference script. They must not be treated as active expected values. A replacement candidate generated from source blob `e7dc903875ad7a95be1753aeac2cd6724087321d` is documented in `BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md`; its candidate envelope sizes are 12,921 / 141,073 / 419,589 bytes. This changes only synthetic fixture inputs/expected digests, not the Cloud Envelope v1 wire schema, Argon2id parameters, exact AAD, GZIP profile or AES-256-GCM parameters. Coordinator approval and clean-checkout replay remain outstanding.


## Parser resource limits — proposed policy, not normative

The following additional bounds are a **Workstream A proposal only**. They are not yet normative Cloud Envelope v1 requirements, have not been implemented, and have not been tested. The existing 1,900,000-byte envelope cap, 10,485,760-byte authenticated inflate cap, 64:1 expansion cap, 10,000-row Ledger cap and 500 FocusSessions cap remain separately documented requirements/source-backed limits.

| Raw parser resource | Proposed maximum | Boundary |
|---|---:|---|
| JSON nesting depth (root = 1) | 16 | 16 accept / 17 reject |
| Members per ordinary object | 64 | 64 accept / 65 reject; explicit 500-key exception for `settings.lastRecurringDates` |
| Property-name UTF-8 bytes | 64 | 64 accept / 65 reject |
| Generic string-value UTF-8 bytes | 8,192 | 8,192 accept / 8,193 reject; smaller path cap overrides |
| Aggregate UTF-8 bytes of keys and string values | 6,291,456 (6 MiB) | exact accept / +1 reject |
| Object instances | 40,000 | exact accept / +1 reject |
| Total object members | 250,000 | exact accept / +1 reject |
| Total array elements | 70,000 | exact accept / +1 reject |
| String values | 100,000 | exact accept / +1 reject |
| JSON number-token ASCII bytes | 64 | 64 accept / 65 reject before conversion |

Proposed payload collection cardinalities: tasks 10,000; dailyLogs 3,650; creditOperations 10,000; focusSessions 500; projects 10,000; thoughts 10,000; mentalInbox 10,000. Proposed per-task limits: 64 tags (existing Field Map cap), 128 UTF-8 bytes per tag (existing Field Map cap), 32 checklist items and 1,024 UTF-8 bytes per checklist item text. Per-array maxima are subordinate to all global parser budgets above; validators must count incrementally rather than build an unbounded object graph first.

Proposed path-specific text caps: tasks.name 4,096 UTF-8 bytes (existing Field Map cap); projects.name 200 UTF-16 code units; projects.description 1,000 UTF-16 code units; thoughts.text 2,000 UTF-16 code units; mentalInbox.text and mentalInbox.next 500 UTF-16 code units each; dailyLogs.bufferUsed, mentalTask and mentalNext 4,096 UTF-8 bytes each; focusSessions.taskName 4,096 UTF-8 bytes. UTF-16 and UTF-8 limits are distinct and must not be substituted for one another.

The full rationale and analytical (not measured) memory budget are in `RESTORE-LAB-PARSER-RESOURCE-LIMITS-PROPOSAL-2026-12-08.md`. The accompanying CSV contains 64 exact-limit / limit+1 cases; **all 64 are NOT RUN**. Proposed working-set/heap/RSS targets are not measured. These values must not be represented as implemented limits, measured device capacity or test passes until separately approved and verified.
