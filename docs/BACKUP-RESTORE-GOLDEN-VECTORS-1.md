# Golden Vectors — Cloud Envelope v1 / Gate 1A Revised Draft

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

## GV-LEDGER-10000-SIZE-001
Reference: `docs/restore-lab/gate1a_reference.py`. 10,000 contiguous session-operation rows, one task, unique UUID and revision 1..10000, no synthetic opening operation; all required groups included; unused arrays empty; all 10,000 rows retained.
- Payload JCS incl payloadSha256: 3,107,886 bytes.
- payloadSha256 before adding itself: `f2fae196f2c57d80f7a3764c027c3d9076117e295b37a95267a5651233068ec3`.
- GZIP level6: 187,756 bytes; SHA-256 `bf5fa378d348b3cd64af55039667d15f76b1fcb78d033e31382e3d46de4b356f`.
- Ciphertext+tag: 187,772 bytes; Base64 chars 250,364.
- Full canonical encrypted envelope: 250,869 bytes; SHA-256 `bbbe910ed139064579f49824f1445f40a12fe1a3756f0fc5ab6a8ce6f12b0f02`.
This measurement is Python reference, not app/Node/Kotlin/Cloud roundtrip. No truncation/drop/split.
