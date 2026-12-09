# Cloud Envelope v1 — representative GZIP size budget

> **Status correction:** the three scenario measurements below are legacy published values and have NOT been reproduced from the declared current reference script. Retain them for historical traceability only; do not use them as active expected values. See the candidate GV-SIZE-SCENARIOS-002 section below, pending coordinator approval.

- Status: deterministic, synthetic Python reference fixture; NOT an app or Android/Cloud transport result.
- Source-mapping baseline: 38cf30d97056f667ebc2e9d7b64fb2934ad74044.
- Project cap: **1,900,000 bytes** for the complete canonical outer envelope. This is product policy, not an Android quota.
- Transform: payloadSha256 → JCS/UTF-8 → GZIP RFC1952 level 6 (one member, mtime=0, deterministic OS byte) → AES-256-GCM → Base64(ciphertext||tag) → outer JCS/UTF-8.
- All records, credentials, identifiers, salt and nonces in the fixture are deterministic synthetic values. Each size scenario receives a distinct 96-bit AES-GCM nonce under the same derived key; no (key, nonce) pair is reused.

## 1. Fixture design

The previous confirmed 250,869-byte fixture was a sparse control: one task, 10,000 similar session operations, and mostly empty secondary groups. It is retained as a historical cross-check, not treated as representative application data. The revised fixture expands the workload without changing or weakening the append-only Ledger guarantee.

| Group | Small | Representative | Large |
|---|---:|---:|---:|
| Tasks | 3 | 12 | 40 |
| Credit operations | 120 | 2,500 | 10,000 |
| Focus sessions | 30 | 240 | 500 (source maximum) |
| Daily logs | 14 | 180 | 365 |
| Projects | 2 | 12 | 30 |
| Thoughts | 3 | 25 | 50 |
| Mental inbox | 4 | 25 | 50 |
| Settings / focusTimer / focusSettings / notifications | populated | populated | populated |

All eleven required data groups are present. The collection groups above are non-empty in every scenario. Focus timer is a valid paused and explicitly unlinked synthetic timer.

### Ledger diversity and timestamp sequence

Operations are distributed round-robin among all tasks, then serialized in the required canonical order taskId ASC, revision ASC. Their audit timestamps are assigned before sorting as unique UTC ISO instants, one second apart, beginning 2026-12-07T00:00:01.000Z. createdAt does not determine Ledger order.

| Scenario | session kind | manual_adjustment kind | measured source | user_adjusted source | manual_adjustment source | Unique Ledger times |
|---|---:|---:|---:|---:|---:|---:|
| Small | 113 | 7 | 97 | 16 | 7 | 120 / 120 |
| Representative | 2,353 | 147 | 2,017 | 336 | 147 | 2,500 / 2,500 |
| Large | 9,414 | 586 | 8,070 | 1,344 | 586 | 10,000 / 10,000 |

For session operations, sessionId=operationId; measuredSeconds and creditedSeconds are explicit. user_adjusted records intentionally distinguish measured and credited seconds. Manual adjustments use sessionId=null, kind=manual_adjustment, and source=manual_adjustment, without session-only fields. Revisions are contiguous per task, prior/target balances chain, and every task's final seconds/revision/last operation ID reconcile with its ledger. No historical operation is synthesized or removed.

### Multilingual text and near-boundary values

- Arabic and English are mixed in task, project, daily-log, thought, mental-inbox and checklist content.
- thoughts[].text includes records at 2,000 UTF-16 code units.
- mentalInbox[].text and next include records at 500 UTF-16 code units.
- Project names range near the 200 UTF-16-unit UI bound; project descriptions include 1,000-unit records.
- These are valid UI/constructor-sized synthetic strings; no text is truncated during serialization.
- focusSessions contains linked V2 stopwatch rows with both measured and user-adjusted credit sources, plus explicit unlinked interrupted rows. It never exceeds 500.

## 2. Full reference size results

Environment: Python 3.13.5, argon2-cffi 25.1.0, cryptography 46.0.4, zlib 1.3.1. Argon2id is v19, 19,456 KiB, timeCost=2, parallelism=1, output=32 bytes. One fixed synthetic salt is shared by the size scenarios; the deterministic scenario-specific nonces are printed by the reference script.

| Measurement | Small | Representative | Large |
|---|---:|---:|---:|
| Canonical JCS payload bytes (including payloadSha256) | 77,988 | 1,139,226 | 3,895,014 |
| payloadSha256 (before adding itself) | 8035336f0e7d76962a05667f34a53b14e7fbf24a215773e74477680d3e2f1be4 | 7c3af4cede018113073953283ed1520145b5ff1c065804e1704356863c5aed5d | 6c1c26d93ca9ad8bcf020f0bd95c4bdd78425160a7ace990b96a17a65cf80e99 |
| AES-GCM nonce (96-bit, hex) | a0a1a2a3a4a5a6a7a8a9aaab | b0b1b2b3b4b5b6b7b8b9babb | c0c1c2c3c4c5c6c7c8c9cacb |
| GZIP bytes | 9,297 | 105,407 | 314,292 |
| GZIP SHA-256 | 5accdb4bfe516ee871012243e701bc57fe4dc7292ff151e22b404a006ecc2456 | 4de37d13d312ce891d8f06b614b50423036c7812dcc3c8c0b6b5fa28b4c431c7 | bce166b43612e0d262f3e05e71bb812af2080d59fa8d6eb409909c72c648b263 |
| Expansion ratio (JCS bytes / GZIP bytes) | 8.388512:1 | 10.807878:1 | 12.392979:1 |
| AAD bytes | 342 | 342 | 342 |
| AES-GCM ciphertext + 16-byte tag | 9,313 | 105,423 | 314,308 |
| SHA-256(ciphertext||tag) | f92d1cf07ad289dcac7345bba5debcbf8ee13799d2e69b58df75c2af51742eae | 9fa37587d5309eec15cd1667c40c344591b5bffd7754979457ad579cdecd5eef | e7120789388d64742bb4bc0964faf9e9dafd819f735aca4863ef7643e325ced5 |
| Base64 chars (ciphertext||tag) | 12,420 | 140,564 | 419,080 |
| **Complete outer envelope bytes** | **12,925** | **141,069** | **419,585** |
| Final envelope SHA-256 | 23ba9b38bef248ef55a805923f4a76c3d4083191d18adf4bb20a721425bd2f6c | 04f45278ea2e838d0d95bba6670d05bbff454a7cf8911936c9f46167411d9b0b | db905d71e024ef3d6005866d372c91a482e4be3a7bf78eb10ef0a248827dc4bc |
| Headroom below 1,900,000-byte cap | 1,887,075 | 1,758,931 | 1,480,415 |

All three complete synthetic files are below the proposed product cap. The large scenario retains all 10,000 operations distributed across 40 tasks and has all required collections populated. The largest observed expansion ratio is 12.392979:1, below the 64:1 limit; all inflated JCS payloads are below 10 MiB. Payload and GZIP lengths/hashes are unchanged by the nonce correction; ciphertext||tag and final-envelope digests were recalculated with the three distinct nonces above. The derived key and salt remain common to these size fixtures, and the script asserts uniqueness of every (key, nonce) pair.

The previously confirmed sparse control result remains **250,869 bytes**, SHA-256 bbbe910ed139064579f49824f1445f40a12fe1a3756f0fc5ab6a8ce6f12b0f02. It is smaller because its secondary collections were empty and all Ledger rows had one repeated compact shape. Do not substitute it for the representative or large fixture above.

## 3. Reproduction command and byte rules

From a clean checkout of the exact package SHA:

~~~sh
python -m pip install argon2-cffi==25.1.0 cryptography==46.0.4
python docs/restore-lab/gate1a_reference.py --scenario all
# Individual scenario examples:
python docs/restore-lab/gate1a_reference.py --scenario small
python docs/restore-lab/gate1a_reference.py --scenario representative
python docs/restore-lab/gate1a_reference.py --scenario large
~~~

The script reports exact Python/package/zlib versions, NFC passphrase bytes, KDF output, salt and each scenario's nonce, payload JCS length and hash, GZIP length and hash, expansion ratio, ciphertext+tag length/hash, Base64 character count, final complete envelope byte count and SHA-256.

Reproduction rules:
1. Compute payloadSha256 = SHA-256(JCS(payload without payloadSha256)); add that member; JCS-encode UTF-8 without BOM.
2. GZIP the JCS bytes using RFC1952, compression level 6, a single member and MTIME=0. The fixture normalizes the RFC1952 OS header byte to 255 for stable cross-host output; verify CRC32/ISIZE and one-member stream.
3. Check inflated size ≤10,485,760 bytes and expansion ratio ≤64:1.
4. Derive the 32-byte key using Argon2id v19, memoryKiB=19456, timeCost=2, parallelism=1, salt exactly 16 bytes.
5. AES-256-GCM encrypt the GZIP member using that scenario's dedicated 12-byte nonce, a 128-bit tag and the exact AAD in the Data Contract/Golden Vectors. Assert that the set of (derived key, nonce) pairs is unique across all three scenarios.
6. Compute ciphertextSha256 = SHA-256(ciphertextBytes || tagBytes), Base64-encode the combined bytes, and JCS-encode the outer envelope.
7. Compare the final canonical UTF-8 byte count against 1,900,000.

The fixed GV-FULL-PIPELINE-001 vector remains independent and unchanged; its fixed nonce belongs to its own independent key/vector parameters and is not reused as a size-scenario nonce.

The script's canonicalizer is explicitly a fixture subset (ASCII property names and integer JSON numbers), not a general RFC 8785 implementation. General JCS Unicode, numeric, sorting, escaping, duplicate-key and parser rejection behavior remains covered by the independent Golden Vectors. The reference script confirms the synthetic fixture math and its own GZIP roundtrip; it is not a cross-language/application test.

## 4. GZIP protocol rules

- Compression is mandatory in Cloud Envelope v1: GZIP per RFC 1952, compression level 6, one member only. No uncompressed/NONE fallback.
- Compress after JCS and before AES-GCM encryption.
- Receiver verifies ciphertext SHA, then performs AES-GCM authentication. Do not expose or decompress plaintext before the GCM tag and AAD authenticate.
- After successful GCM authentication, inflate with a hard output cap of 10,485,760 bytes (10 MiB) and expansion ratio cap of 64:1.
- Reject concatenated or multiple GZIP members, trailing bytes, truncated headers/bodies/trailers, CRC32 mismatch, ISIZE mismatch, invalid DEFLATE data, output above 10 MiB, or ratio above 64:1.
- No nested or recursive GZIP. No best-effort partial inflate.
- If the complete outer envelope exceeds 1,900,000 bytes, refuse the whole export and preserve the prior good file unchanged. Never delete, trim, summarize, rewrite, reorder semantically, or split Ledger/history to force a fit.

## 5. Gate evidence classification

| Requirement | Status | Gate |
|---|---|---|
| Small / representative / large synthetic fixture generation | Calculated with deterministic reference logic | Gate 1A design evidence |
| 10,000 operations across 40 tasks, mixed operation kinds/sources | Calculated; revisions and task balances reconciled in fixture assertions | Gate 1A design evidence |
| Unique one-second operation timestamps | Calculated; 10,000 distinct UTC timestamps in large scenario | Gate 1A design evidence |
| JCS → GZIP → AES-GCM → Base64 → final envelope byte counts/hashes | Calculated by Python reference | Gate 1A design evidence |
| Reference GZIP single-member/decompression roundtrip | Checked in Python reference with zlib.decompressobj, CRC/ISIZE and exact plaintext equality | Gate 1A fixture self-check only |
| GZIP malformed/truncated/CRC/ISIZE/trailing/concatenated-member rejection | NOT RUN | Gate 1B |
| 10 MiB and 64:1 hostile inflate rejection tests | NOT RUN | Gate 1B |
| Node v24.23.0 and Kotlin/BC1.87 reproduce all three outputs | NOT RUN | Gate 1B |
| Application export/import, Android storage and actual transport | NOT RUN | Gate 1B / field evidence |
| Device A→B restore | NOT RUN | Gate 1B / field evidence |

The cap and GZIP parameters are design policy for this draft. Physical Android quota, application storage behavior, Android Cloud Backup/GMS transport and device-to-device restore have not been inferred from these Python measurements.


## 6. Exact cap boundary in this Base64 envelope profile

The outer envelope includes a single standard padded Base64 string for ciphertext||tag. Increasing its encoded content by one 3-byte quantum adds four ASCII characters; all other fields in the fixed v1 wrapper remain fixed-length for this boundary fixture. The measured canonical outer-envelope lengths therefore occupy the residue class 1 modulo 4.

- Project byte cap: 1,900,000 (0 modulo 4).
- Exactly 1,900,000 bytes can be exercised as a raw byte-count guard input, but is not representable as a valid canonical envelope with this fixed v1 metadata/Base64 field layout.
- Largest representable canonical v1 envelope at or below the cap: 1,899,997 bytes.
- Next representable canonical envelope length: 1,900,001 bytes, which is over cap and must reject.
- Gate 1B should test the raw guard at 1,900,000 and 1,900,001 bytes, then test a valid canonical fixture at 1,899,997 bytes (accept) and the next canonical length 1,900,001 (reject, preserving the previous good file).

These are distinct assertions: the raw guard tests byte comparison before parse; the canonical fixtures test the full encoder. Do not fabricate a malformed envelope and report it as a valid exact-cap pass.


## Candidate GV-SIZE-SCENARIOS-002 — not yet normative

The replacement candidate values, input profile, per-stage digests and deterministic regeneration helper are maintained in [GV-SIZE-SCENARIOS-002](BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md) and `docs/restore-lab/gv-size-scenarios-002-stage-manifest.json`. The candidate uses the unchanged Cloud Envelope v1 KDF/AAD/GZIP/AES-GCM parameters and fixed synthetic-only inputs. Candidate envelopes are 12,921 / 141,073 / 419,589 bytes (small / representative / large). They must not become acceptance vectors until the coordinator approves the exact package SHA and a clean-checkout replay is completed.
