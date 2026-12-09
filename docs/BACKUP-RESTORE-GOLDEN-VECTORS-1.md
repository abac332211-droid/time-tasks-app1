# Golden Vectors — Cloud Envelope v1 / Gate 1A Revised Draft

> **Historical size-vector notice:** the original three size scenarios in this file are retained as LEGACY HISTORICAL / NOT REPRODUCED. The candidate replacement family is GV-SIZE-SCENARIOS-002; it is not normative until explicit coordinator approval of an exact package SHA. GV-FULL-PIPELINE-001 and the primitive/JCS vectors remain separate vectors.

All fixtures are synthetic. Independent expected bytes do not come from Node/Kotlin implementation runs.

## GV-ARGON2ID-PROFILE-001 — actual v1 profile
Argon2id version=19; memoryKiB=19456; timeCost=2; parallelism=1; output=32 bytes.
Input text: `RestoreLab-Café-2026` (e + U+0301).
NFC: `RestoreLab-Café-2026`; scalar count 21 before / 20 after; UTF-8 length 21.
UTF-8 hex: `526573746f72654c61622d436166c3a92d32303236`.
Salt exactly 16 bytes: `000102030405060708090a0b0c0d0e0f`.
Expected derived key:
`b95ba8e9b81dd08037d8441ba89e373296f5ebd58be6c6a517c0b2b8258b45d1`.
Independent Python 3.13.5 / argon2-cffi 25.1.0 Type.ID, version19. Node/Kotlin match NOT RUN (Gate 1B).

## GV-ARGON2ID-RFC9106-001
RFC 9106 section 5.3: Argon2id v19, m=32 KiB, timeCost=3, p=4, out=32; password=01×32, salt=02×16, secret=03×8, AD=04×12.
Expected tag: `0d640df58d78676c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659`.
RFC algorithm KAT only, not product profile.

## JCS vectors (RFC 8785)

### GV-JCS-BASE-001
Input `{"b":"x","a":1}`; expected `{"a":1,"b":"x"}`.
UTF-8 hex `7b2261223a312c2262223a2278227d`.
SHA-256 `ecf9e98ec0641e23113ff3ce8bdc78d0ddd249886517fd4a7f68cc83d4e65667`.

### GV-JCS-NUM-001 — numeric and scientific notation
Input:
```json
{"a":333333333.33333329,"b":1E30,"c":4.50,"d":2e-3,"e":0.000000000000000000000000001,"f":1e-6,"g":1e-7}
```
Expected:
```json
{"a":333333333.3333333,"b":1e+30,"c":4.5,"d":0.002,"e":1e-27,"f":0.000001,"g":1e-7}
```
SHA-256 `a442fc3e5f32af5af3ff1bd9b5729862d9e1401af6078210ae162131e33b7353`.

### GV-JCS-INT-002 — safe integer and negative zero
Input `{"safe":9007199254740991,"overSafe":9007199254740992,"minusZero":-0}`.
Expected `{"minusZero":0,"overSafe":9007199254740992,"safe":9007199254740991}`.
SHA-256 `f08cb7036ed467952365bc5b6acf318241f8f6c8f9fd6af2161b085e7a7ca0ee`.
JCS canonicalizes -0 to 0 and serializes 9007199254740992. Domain Validator separately rejects negative zero and unsafe integer values in safe-int fields. This is not a JCS rejection.

### GV-JCS-UTF16-001 — non-ASCII key sorting
Input `{"\ue000":"bmp","\ud800\udc00":"astral"}`.
Expected `{"𐀀":"astral","":"bmp"}`.
UTF-8 hex `7b22f0908080223a2261737472616c222c22ee8080223a22626d70227d`.
SHA-256 `5e72745dd500f8b8d997ef851679707b89099da29d2aca4b93dfd85810ebaa20`.
Sorting is UTF-16 code units, not scalar/code-point order.

### GV-JCS-UNICODE-001 — no JSON content normalization
Input `{"nfd":"e\u0301","nfc":"\u00e9"}`.
Expected `{"nfc":"é","nfd":"é"}`.
UTF-8 hex `7b226e6663223a22c3a9222c226e6664223a2265cc81227d`.
SHA-256 `79eae438d105e852f86ea598ffdda91643386fad0b4f336b941528d30fbf1558`.
NFC applies only to passphrase bytes, not JSON strings.

### GV-JCS-ESCAPE-001
Input JSON: `{"s":"quote\" slash\\ newline\n tab\t control\u0001"}`.
Expected same escaped JCS string.
UTF-8 hex `7b2273223a2271756f74655c2220736c6173685c5c206e65776c696e655c6e207461625c7420636f6e74726f6c5c7530303031227d`.
SHA-256 `dfcc6dd17777e1bde04513a51aadfc260336c0a1cc3fb398de328fd6ed7c92e3`.

### GV-JCS-NESTED-001
Input `{"z":[{"b":2,"a":1},[3,{"d":"x","c":true}]],"a":null}`.
Expected `{"a":null,"z":[{"a":1,"b":2},[3,{"c":true,"d":"x"}]]}`.
SHA-256 `908f6758472ed92741846aa5ac7fa395a2c9da6d45e8b1529afdb320ec01887d`.

## Parser and Validator rejection layers
- Duplicate raw JSON keys `{"a":1,"a":2}`: parser rejects before object/map materialization. JCS operates on the object model; it does not resolve duplicate raw members.
- Malformed UTF-8 `7b2261223a22c328227d`: strict UTF-8 decoder rejects.
- Lone surrogate escape `\ud800`: reject invalid Unicode scalar sequence.
- BOM `EF BB BF`: envelope parser policy rejects.
- NaN/Infinity/-Infinity: invalid JSON tokens, parser rejects.
- Unknown nested member: schema Validator rejects allowlist; not a JCS rule.
- -0 and unsafe integers: JCS can canonicalize/serialize; Validator rejects in domain fields with nonnegative safe-integer rule.

## GV-AEAD-001 — AES-256-GCM primitive + exact AAD
Key 32 bytes: `000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f`.
Nonce 12 bytes: `000102030405060708090a0b`.
AAD exact compact JCS UTF-8 (no BOM/whitespace/trailing newline):
```json
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"compression":{"algorithm":"GZIP","level":6,"maxExpansionRatio":64,"maxUncompressedBytes":10485760},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"saltLengthBytes":16,"timeCost":2,"version":19}}
```
AAD length=342 bytes; SHA-256 `d17897ec12a7182649736aa023c909fd4e00b1c0df1728718dd7bcba435afcce`.
Plaintext UTF-8: `TimeTasks Cloud Backup v1`.
Expected ciphertext hex `136bbb7e9184b170fe61d4e7de9c1c4dc1b7e45f850b7f0a09`.
Expected tag hex `a200b606eca9f07e311c964606df966a`.
Base64(ciphertext||tag) `E2u7fpGEsXD+YdTn3pwcTcG35F+FC38KCaIAtgbsqfB+MRyWRgbflmo=`.
SHA-256(ciphertext||tag) `45a9b5fa6c49bb02added7aad0a798b96824e524cd8dba45164fc15aeeb000d7`.
This tests the primitive and fixed AAD, not the app pipeline.

## GV-LEDGER-001
TaskId=7, opening actualSeconds=90, revision=0, last op=null. Operation/sessionId `123e4567-e89b-42d3-a456-426614174000`, revision1, previous=90, measured=credited=15, target=105. Rebuilt balance=105 and last ID equals operation. Exact row replay=no-op; same identity with any differing field=conflict; gaps/duplicate revisions/broken chain/overflow reject. createdAt is audit-only.

## GV-LEDGER-10000-SIZE-001 — large, distributed and populated collections

Reference fixture: docs/restore-lab/gate1a_reference.py, scenario large.
- 10,000 operations distributed across 40 tasks; per-task revisions are contiguous and balances reconcile.
- Mix: 9,414 session operations (8,070 measured; 1,344 user_adjusted) and 586 manual_adjustment operations.
- Every Ledger createdAt is unique and assigned on a one-second UTC sequence from 2026-12-07T00:00:01.000Z through 2026-12-07T02:46:40.000Z; serialization still sorts by taskId then revision.
- Populated collections: 500 focus sessions, 365 daily logs, 30 projects, 50 thoughts and 50 mental-inbox records, plus settings, focusTimer, focusSettings and notifications.
- Arabic/English strings include thought text at 2,000 UTF-16 units, mental inbox text/next at 500, project names near 200 and descriptions at 1,000.
- JCS payload including payloadSha256: 3,895,014 bytes; payloadSha256 before adding itself: 6c1c26d93ca9ad8bcf020f0bd95c4bdd78425160a7ace990b96a17a65cf80e99.
- GZIP RFC1952 level6 one-member output: 314,292 bytes; expansion ratio 12.392979:1; GZIP SHA-256: bce166b43612e0d262f3e05e71bb812af2080d59fa8d6eb409909c72c648b263.
- AES-GCM ciphertext+tag: 314,308 bytes; SHA-256: 493f0f7ce013b5fc2f10baa0ab7b80d7b0678d4621fc553ab5ca2c80d86d28e3.
- Base64(ciphertext||tag): 419,080 characters.
- Complete canonical outer envelope: 419,585 bytes; SHA-256: b9dce721a65ce8d4fa69e3301025515332d744de1f48dfceabab3bbee61f80f9.
- This remains below the project cap of 1,900,000 bytes. No Ledger row is dropped, truncated, summarized or split.

## GV-SIZE-SCENARIOS-001 — small / representative / large

All three outputs include full JCS, payload hash, GZIP, AES-GCM ciphertext+tag, Base64 and canonical outer envelope.

| Scenario | Data profile | JCS bytes | GZIP bytes | Ciphertext+tag bytes | Base64 chars | Final envelope bytes | Final SHA-256 |
|---|---|---:|---:|---:|---:|---:|---|
| Small | 120 ops / 3 tasks / 30 sessions / 14 daily logs / 2 projects / 3 thoughts / 4 inbox | 77,988 | 9,297 | 9,313 | 12,420 | 12,925 | 667c0f74dfb3df8c8d30de57b329fb4325806b5a191c24dc6ff083e8a9bf1a02 |
| Representative | 2,500 ops / 12 tasks / 240 sessions / 180 daily logs / 12 projects / 25 thoughts / 25 inbox | 1,139,226 | 105,407 | 105,423 | 140,564 | 141,069 | 92204a2060fcf11bc7eb8649a0c3b4158ea9a785bf87c6521504fa8fe2889672 |
| Large | 10,000 ops / 40 tasks / 500 sessions / 365 daily logs / 30 projects / 50 thoughts / 50 inbox | 3,895,014 | 314,292 | 314,308 | 419,080 | 419,585 | b9dce721a65ce8d4fa69e3301025515332d744de1f48dfceabab3bbee61f80f9 |

The large case reaches the current 10,000-operation Ledger ceiling and the source 500-session ceiling while all collection groups remain populated. The greatest measured expansion ratio is 12.392979:1 and every inflated fixture remains below 10 MiB.

## GV-LEDGER-SPARSE-CONTROL-001 — previous independently checked fixture

The earlier sparse control had one task, 10,000 similar session operations and mostly empty secondary groups. Its independently checked final envelope was 250,869 bytes, SHA-256 bbbe910ed139064579f49824f1445f40a12fe1a3756f0fc5ab6a8ce6f12b0f02. It is retained as a regression/control reference only; it is not the representative or large scenario.

## GV-GZIP-REJECT-001 — Gate 1B negative cases

Each case must be tested after successful GCM authentication (or with a valid test key/vector that authenticates the altered compressed stream); no decompression is permitted before authentication.
- Truncated RFC1952 header, DEFLATE body or 8-byte trailer.
- Invalid GZIP magic/method/flags, invalid DEFLATE block or corrupt compressed bytes.
- CRC32 mismatch and ISIZE mismatch.
- A second concatenated GZIP member, an empty second member, or arbitrary trailing bytes.
- Inflated output exactly 10,485,760 bytes (boundary pass where otherwise valid); one byte over (reject).
- Expansion ratio exactly 64:1 (boundary pass where otherwise valid); any greater ratio (reject).
- Valid single member whose authenticated compressed bytes contain nested/recursive GZIP payload: reject as invalid application payload if the schema does not define nesting; do not recursively inflate.
- Raw byte-count guard at exactly 1,900,000 bytes and at 1,900,001 bytes (+1). For a valid canonical envelope in this profile, the Base64 field advances in 4-character steps and complete envelope lengths are 1 modulo 4: largest representable canonical length under cap is 1,899,997 bytes; next is 1,900,001 bytes and must reject. Previous good file remains unchanged on reject.

These corruption, truncation, concatenation, ratio and output-limit cases are executable Gate 1B requirements, NOT RUN in this Gate 1A reference calculation.



## GV-FULL-PIPELINE-001 — complete NFC → Argon2id → GZIP → AES-GCM → Base64 → Envelope

See `docs/BACKUP-RESTORE-GV-FULL-PIPELINE-001.md` for the fixed passphrase/NFC bytes, profile, salt, nonce, exact AAD, expected intermediate lengths and SHA-256 values, ciphertext||tag Base64, and canonical envelope bytes. This is one deterministic end-to-end vector; expected values are independent Python calculations, not Node/Kotlin output.

Node→Kotlin and Kotlin→Node interoperability must each decrypt and authenticate the other implementation's envelope, then compare the exact canonical payload bytes and payloadSha256. Do not compare ciphertext/envelope bytes across independent production exports with random salts/nonces. Both directions remain Gate 1B NOT RUN.



## GV-SIZE-SCENARIOS-002 — candidate reference family (not yet normative)

This candidate family was regenerated from `docs/restore-lab/gate1a_reference.py` at source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`, fetched at source evidence head `a518a7fa273095f46e5ba617e6b54cf58cdae761`. It does not replace the v1 cryptographic contract. All passphrase, key, salt and nonce values are synthetic test-only values and MUST NOT be used for real/user data or copied into runtime defaults.

| Scenario | Payload JCS bytes | Payload SHA-256 (without self member) | GZIP bytes | GZIP SHA-256 | Ciphertext+tag bytes | Base64 chars | Envelope bytes | Envelope SHA-256 |
|---|---:|---|---:|---|---:|---:|---:|---|
| Small | 77,988 | `5f17145f9a50c501feacbc41d9a79e423418cfe64b981980538cd7925e8a4d6e` | 9,294 | `890be8a710898bc19836ae7544269aad70bb2c54e06338401848d16c9997bf1f` | 9,310 | 12,416 | 12,921 | `88108b97c63b45a2c84927674ae4bdf85f8c3d2b52d490bd7c440171224c6837` |
| Representative | 1,139,226 | `384a64264593e68167923282bbbb4c0966cd83e7060f92d151b02fbeb3d9dabf` | 105,408 | `15752c3cad7e379bb9dc0411f99c7fec3cf49d3cb46bab67afaeee2d7c6a4b35` | 105,424 | 140,568 | 141,073 | `fffa0b9e8d6a0cc949f38a6342807518f82cefd998e1bb6030340421d262334a` |
| Large | 3,895,014 | `f6cfe38c87c67af05129815312468f204e41da39a2b92cf2f81443fde73a6e75` | 314,296 | `30bd9960ccf13bb3e89b1ee6abc3e4cae14718597824fef0f37297b379d4787d` | 314,312 | 419,084 | 419,589 | `73e766508d4b783951ae0448336009757f38f33b92ba5144ff74d5137738621d` |

Shared synthetic inputs: NFC passphrase UTF-8 hex `526573746f72654c61622d436166c3a92d32303236`; salt `000102030405060708090a0b0c0d0e0f`; Argon2id v19 / 19456 KiB / t=2 / p=1 / out32; derived test key `b95ba8e9b81dd08037d8441ba89e373296f5ebd58be6c6a517c0b2b8258b45d1`; AAD 342 bytes / SHA-256 `d17897ec12a7182649736aa023c909fd4e00b1c0df1728718dd7bcba435afcce`. Nonces: small `a0a1a2a3a4a5a6a7a8a9aaab`, representative `b0b1b2b3b4b5b6b7b8b9babb`, large `c0c1c2c3c4c5c6c7c8c9cacb`. GZIP is RFC1952 level 6, one member, MTIME=0 and OS byte 255; AES-256-GCM tag is 16 bytes.

Exact input counts and deterministic generation rules, all eight per-stage SHA-256 records per scenario, and the rerun helper are in `BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md`, `docs/restore-lab/gv-size-scenarios-002-stage-manifest.json` and `docs/restore-lab/materialize_gv_size_scenarios_002.py`. Execution used Python 3.13.5 / argon2-cffi 25.1.0 / cryptography 46.0.4 / zlib 1.3.1 compile and runtime. This is a downloaded-file run with exact source Git blob verification, NOT a clean checkout and NOT Node/Kotlin/Android evidence.

The historical scenario values elsewhere in this document are retained as **LEGACY HISTORICAL / NOT REPRODUCED**. They are not the expected values for this candidate family. The coordinator must approve the candidate on one exact full package SHA before it becomes normative.


## Proposed parser resource-boundary vectors — NOT NORMATIVE / NOT RUN

The resource caps below are candidate policy, not existing parser behaviour or an approved wire-contract change. They are recorded here so the boundary expectations remain visible beside the independent JCS/parser vectors.

| Resource | Proposed maximum | Required boundary pair |
|---|---:|---|
| JSON nesting depth (root = 1) | 16 | depth 16 accept / 17 reject |
| Ordinary object members | 64 | 64 accept / 65 reject; 500-key exception for `settings.lastRecurringDates` |
| Property-name UTF-8 bytes | 64 | 64 accept / 65 reject |
| Generic string-value UTF-8 bytes | 8,192 | 8,192 accept / 8,193 reject |
| Aggregate UTF-8 bytes of keys and string values | 6 MiB | exact / +1 byte |
| Object instances | 40,000 | exact / +1 |
| Total object members | 250,000 | exact / +1 |
| Total array elements | 70,000 | exact / +1 |
| String values | 100,000 | exact / +1 |
| JSON number-token ASCII bytes | 64 | 64 accept / 65 reject |
| Payload collections | tasks 10,000; dailyLogs 3,650; Ledger 10,000; focusSessions 500; projects/thoughts/mentalInbox 10,000 each | each exact maximum / maximum +1 |
| Per-task checklist | 32 items; text 1,024 UTF-8 bytes | each exact maximum / maximum +1 |

Path-specific proposed text limits: projects.name 200 UTF-16 code units; projects.description 1,000 UTF-16 code units; thoughts.text 2,000 UTF-16 code units; mentalInbox.text/next 500 UTF-16 code units each; dailyLogs.bufferUsed/mentalTask/mentalNext 4,096 UTF-8 bytes each; focusSessions.taskName 4,096 UTF-8 bytes. Existing tasks.name 4,096 UTF-8 bytes and tags 64 × 128 UTF-8 bytes remain separately identified as prior Field Map limits. UTF-8 bytes and UTF-16 code units are different measurement units.

The full 64-case exact-boundary matrix is `RESTORE-LAB-PARSER-BOUNDARY-MATRIX-2026-12-08.csv`. **Every case is NOT RUN**. No parser implementation, Node memory/heap/RSS measurement or Android measurement is claimed. These are candidate acceptance vectors only and become normative only after coordinator approval of the exact package SHA.
