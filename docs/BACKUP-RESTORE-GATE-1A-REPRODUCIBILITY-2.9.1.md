# Gate 1A — synthetic GZIP size reference reproducibility

> **Status correction:** the three historical published size outputs in this record are NOT REPRODUCED by the declared current-head script. They are retained as historical trace data, not active expected values. The candidate rerun is GV-SIZE-SCENARIOS-002 and remains pending coordinator approval and Clean Checkout evidence.

Status: deterministic, synthetic-only reference. It is not application code, not a Node/Kotlin implementation and not an Android/Cloud roundtrip. Package target: com.abac332211.timetasks.restorelab.debug.

## Exact environment and command

- Python 3.13.5
- argon2-cffi 25.1.0
- cryptography 46.0.4
- zlib 1.3.1

~~~sh
python -m pip install argon2-cffi==25.1.0 cryptography==46.0.4
python docs/restore-lab/gate1a_reference.py --scenario all
~~~

Individual runs:

~~~sh
python docs/restore-lab/gate1a_reference.py --scenario small
python docs/restore-lab/gate1a_reference.py --scenario representative
python docs/restore-lab/gate1a_reference.py --scenario large
~~~

The script prints runtime/package versions, Argon2id derived key, NFC passphrase bytes, salt and each scenario's nonce, each scenario's collection counts and operation distributions, sequential/unique Ledger timestamps, payload JCS and hash, GZIP bytes/hash/ratio, ciphertext+tag bytes/hash, Base64 length and complete outer-envelope bytes/hash.

## Synthetic scenarios

| Scenario | Tasks | Ledger operations | Sessions | Daily logs | Projects | Thoughts | Mental inbox |
|---|---:|---:|---:|---:|---:|---:|---:|
| small | 3 | 120 | 30 | 14 | 2 | 3 | 4 |
| representative | 12 | 2,500 | 240 | 180 | 12 | 25 | 25 |
| large | 40 | 10,000 | 500 | 365 | 30 | 50 | 50 |

Every required data group is populated. Ledger entries are distributed over multiple tasks, sorted by taskId/revision, and have globally unique one-second-increment UTC createdAt values assigned before serialization. Operation kinds mix session and manual_adjustment; session sources mix measured and user_adjusted. No history is truncated. Text includes Arabic and English and strings near the field limits (thoughts 2,000 UTF-16 units, mental inbox 500, project names 190–200, descriptions up to 1,000).

## Exact reference output

Common profile:
- Argon2id v19, memoryKiB=19456, timeCost=2, parallelism=1, output=32 bytes.
- NFC password UTF-8 hex: 526573746f72654c61622d436166c3a92d32303236.
- Salt hex: 000102030405060708090a0b0c0d0e0f.
- Scenario nonce hex (96-bit): small `a0a1a2a3a4a5a6a7a8a9aaab`; representative `b0b1b2b3b4b5b6b7b8b9babb`; large `c0c1c2c3c4c5c6c7c8c9cacb`. The same derived key is used across these scenarios, and the script asserts all (key, nonce) pairs are unique.
- AAD bytes: 342; AAD SHA-256: d17897ec12a7182649736aa023c909fd4e00b1c0df1728718dd7bcba435afcce.
- GZIP level 6, RFC1952 one member, mtime=0, OS header byte normalized to 255 for deterministic cross-host output.
- Product cap: 1,900,000 complete-envelope bytes.

| Output | small | representative | large |
|---|---:|---:|---:|
| JCS payload bytes incl. payloadSha256 | 77,988 | 1,139,226 | 3,895,014 |
| payloadSha256 | 8035336f0e7d76962a05667f34a53b14e7fbf24a215773e74477680d3e2f1be4 | 7c3af4cede018113073953283ed1520145b5ff1c065804e1704356863c5aed5d | 6c1c26d93ca9ad8bcf020f0bd95c4bdd78425160a7ace990b96a17a65cf80e99 |
| Scenario nonce hex | a0a1a2a3a4a5a6a7a8a9aaab | b0b1b2b3b4b5b6b7b8b9babb | c0c1c2c3c4c5c6c7c8c9cacb |
| GZIP bytes | 9,297 | 105,407 | 314,292 |
| GZIP SHA-256 | 5accdb4bfe516ee871012243e701bc57fe4dc7292ff151e22b404a006ecc2456 | 4de37d13d312ce891d8f06b614b50423036c7812dcc3c8c0b6b5fa28b4c431c7 | bce166b43612e0d262f3e05e71bb812af2080d59fa8d6eb409909c72c648b263 |
| GZIP expansion ratio | 8.388512:1 | 10.807878:1 | 12.392979:1 |
| ciphertext||tag bytes | 9,313 | 105,423 | 314,308 |
| ciphertext||tag SHA-256 | f92d1cf07ad289dcac7345bba5debcbf8ee13799d2e69b58df75c2af51742eae | 9fa37587d5309eec15cd1667c40c344591b5bffd7754979457ad579cdecd5eef | e7120789388d64742bb4bc0964faf9e9dafd819f735aca4863ef7643e325ced5 |
| Base64 characters | 12,420 | 140,564 | 419,080 |
| Final envelope bytes | **12,925** | **141,069** | **419,585** |
| Final envelope SHA-256 | 23ba9b38bef248ef55a805923f4a76c3d4083191d18adf4bb20a721425bd2f6c | 04f45278ea2e838d0d95bba6670d05bbff454a7cf8911936c9f46167411d9b0b | db905d71e024ef3d6005866d372c91a482e4be3a7bf78eb10ef0a248827dc4bc |

All scenarios remain below 1,900,000 bytes. Large case has 10,000 operations across 40 tasks, 500 sessions and non-empty synthetic records in the other groups; remaining cap headroom is 1,480,415 bytes. The nonce correction leaves payload/GZIP measurements unchanged but refreshes every ciphertext||tag and complete-envelope digest. The fixed GV-FULL-PIPELINE-001 vector remains independent and unchanged.

The earlier sparse one-task fixture remains a historical control: 250,869 bytes, SHA-256 bbbe910ed139064579f49824f1445f40a12fe1a3756f0fc5ab6a8ce6f12b0f02. It is not the representative dataset and is not substituted for the three scenarios above.

## GZIP policy encoded by the reference

- RFC1952, compression level 6, exactly one member.
- Compression after JCS and before AES-256-GCM.
- Output limit after authentication and inflate: 10,485,760 bytes (10 MiB).
- Expansion ratio limit: 64:1.
- Reject multiple/concatenated members, trailing bytes, malformed/truncated stream, invalid DEFLATE, CRC32 or ISIZE mismatch, over-limit output and over-limit ratio.
- Do not decompress before AES-GCM tag/AAD authentication succeeds.
- Complete final envelope over 1,900,000 bytes rejects the whole export and leaves the previous good file unchanged.

The Python reference validates its generated single member by inflating with zlib.decompressobj, requiring EOF, no unused trailing data, and byte-identical recovered plaintext. Corrupt-stream negative cases and hostile inflate limits remain executable Gate 1B tests.

## Important limits / evidence boundary

The script's canonicalizer is a fixture subset: ASCII property names and integer JSON numbers only. It is not a general RFC8785 implementation. JCS Unicode, numeric, escaping, sorting and raw parser-rejection cases remain independent Golden Vectors.

This calculation proves only deterministic synthetic reference bytes and the reference's own GZIP roundtrip. It does not prove:
- Node v24.23.0 or Kotlin/BC1.87 output;
- application export/import or 10,000-operation runtime roundtrip;
- Android file/transport quota or backup-manager behavior;
- GZIP corruption/tamper rejection in app implementations;
- Journal durability, device performance, process-death/reboot, A→B or Cloud transport.

All of those remain NOT RUN and belong to Gate 1B or later evidence.


## File-cap boundary calculation
The fixed v1 outer wrapper includes one padded Base64 field whose length changes in 4-character increments. For the fixed metadata and JCS shape in this profile, complete canonical envelope sizes are 1 modulo 4:
- Raw byte guard: 1,900,000 is the maximum accepted byte count; 1,900,001 is rejected.
- Largest reachable canonical envelope not exceeding that cap: 1,899,997 bytes.
- Next canonical envelope length: 1,900,001 bytes and must be rejected, leaving the previous good file unchanged.
Gate 1B must test both the raw byte guard and actual canonical fixtures; do not treat an arbitrary malformed 1,900,000-byte blob as a valid canonical envelope.


## Candidate GV-SIZE-SCENARIOS-002

The exact current-head source blob `e7dc903875ad7a95be1753aeac2cd6724087321d` produced candidate envelope sizes of 12,921 / 141,073 / 419,589 bytes for small / representative / large. The 24 raw stage files, hashes, stage manifest and regeneration helper are documented in `BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md`. The recorded execution did not have Git metadata and is not a Clean Checkout. Keep all candidate values provisional until coordinator approval and a clean-checkout replay.
