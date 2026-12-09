# GV-SIZE-SCENARIOS-002 — deterministic synthetic size fixtures

**Status: CANDIDATE / NOT COORDINATOR-APPROVED / NOT A PROTOCOL CHANGE.** This is the proposed replacement reference family for the three legacy published size scenarios. It is not the normative expected-value set until the coordinator explicitly approves the exact package SHA.

## 1. Source and historical discrepancy

- Source evidence head: `a518a7fa273095f46e5ba617e6b54cf58cdae761`.
- Source path: `docs/restore-lab/gate1a_reference.py`.
- Source Git blob SHA-1: `e7dc903875ad7a95be1753aeac2cd6724087321d`.
- Command: `python3 gate1a_reference.py --scenario all`.
- Captured stdout SHA-256: `9de01ca6a46642d52faad20007095e2af80bf3412741e4a1c6ab26a09b60258f`.
- Runtime: Python 3.13.5; argon2-cffi 25.1.0; cryptography 46.0.4; zlib compile/runtime 1.3.1.

The published size table first appeared at commit `ca20b0c53d100465e17ab480b2b7bcd628f8b0d6`, where the reference script blob was `cd3c1530486f8cab127fec25dcaff018f777993f`. A later current script blob is `e7dc903875ad7a95be1753aeac2cd6724087321d`. Comparing the Git blobs shows changes for nonce selection/reporting and removal of a duplicate metadata-only statistic (`maxProjectNameUtf16Units`). The core payload builder, fixture canonicalizer and GZIP routine are unchanged in the source diff reviewed. The removed value was returned as separate fixture metadata; it is not inserted into the payload. A nonce is also downstream of payload/JCS/GZIP.

**Therefore the payload SHA mismatch is not explained by the observed source changes.** The exact historical JCS bytes were not located in repository artifacts; no exact historical execution artifact has been recovered. A reconstructed pre-nonce variant did not hash to the historical Git blob, so it is not an exact historical script execution. The original producer of the published payload bytes remains **NOT PROVEN**. No field-level root cause is claimed.

## 2. Deterministic inputs

No random seed, real user data, external fixture or runtime clock is used. All data is generated from fixed formulas and arrays embedded in the source.

| Scenario | Tuple: operations, tasks, sessions, dailyLogs, projects, thoughts, mentalInbox |
|---|---|
| small | `120, 3, 30, 14, 2, 3, 4` |
| representative | `2500, 12, 240, 180, 12, 25, 25` |
| large | `10000, 40, 500, 365, 30, 50, 50` |

Generation rules: base UTC instant `2026-12-07T00:00:00Z`; operation ID = fixed UUID prefix `00000000-0000-4000-8000-` plus 12-hex sequence; operations assigned round-robin to tasks; per-task revisions contiguous; timestamps assigned at one-second intervals before final Ledger order `(taskId, revision)`; every 17th eligible operation is a manual adjustment; session source is `user_adjusted` every seventh sequence and `measured` otherwise; Arabic/English text uses fixed word arrays and deterministic modular indexing. The fixture creates up to 497 linked V2 focus sessions plus three unlinked interrupted records. All required groups are populated; no Ledger history is dropped or summarized.

The generator's canonicalizer is intentionally a fixture subset (ASCII property names and integer JSON numbers), not a general RFC 8785 implementation. General JCS behaviour remains covered by distinct Golden Vectors.

## 3. Synthetic cryptographic inputs

All values are **test-only**. Never use this passphrase, derived key, salt or fixed nonces for real/user data or runtime defaults. Real exports must use fresh CSPRNG salt and unpredictable per-key nonces.

- Passphrase input: `RestoreLab-Café-2026` (NFD).
- NFC UTF-8 hex: `526573746f72654c61622d436166c3a92d32303236`.
- Salt hex: `000102030405060708090a0b0c0d0e0f`.
- Argon2id v19; memory 19,456 KiB; timeCost 2; parallelism 1; output 32 bytes.
- Derived test key: `b95ba8e9b81dd08037d8441ba89e373296f5ebd58be6c6a517c0b2b8258b45d1`.
- AAD length 342 bytes; SHA-256 `d17897ec12a7182649736aa023c909fd4e00b1c0df1728718dd7bcba435afcce`.
- GZIP RFC 1952 level 6, one member, MTIME=0, OS header byte 255.
- AES-256-GCM, 96-bit nonce, 128-bit tag.

| Scenario | Nonce |
|---|---|
| small | `a0a1a2a3a4a5a6a7a8a9aaab` |
| representative | `b0b1b2b3b4b5b6b7b8b9babb` |
| large | `c0c1c2c3c4c5c6c7c8c9cacb` |

## 4. Candidate output

| Measurement | Small | Representative | Large |
|---|---:|---:|---:|
| JCS bytes incl. payloadSha256 | 77,988 | 1,139,226 | 3,895,014 |
| payloadSha256 (member omitted) | `5f17145f9a50c501feacbc41d9a79e423418cfe64b981980538cd7925e8a4d6e` | `384a64264593e68167923282bbbb4c0966cd83e7060f92d151b02fbeb3d9dabf` | `f6cfe38c87c67af05129815312468f204e41da39a2b92cf2f81443fde73a6e75` |
| GZIP bytes | 9,294 | 105,408 | 314,296 |
| GZIP SHA-256 | `890be8a710898bc19836ae7544269aad70bb2c54e06338401848d16c9997bf1f` | `15752c3cad7e379bb9dc0411f99c7fec3cf49d3cb46bab67afaeee2d7c6a4b35` | `30bd9960ccf13bb3e89b1ee6abc3e4cae14718597824fef0f37297b379d4787d` |
| Expansion ratio | 8.391220:1 | 10.807776:1 | 12.392821:1 |
| Ciphertext bytes | 9,294 | 105,408 | 314,296 |
| Tag hex | `ad14a8e06471cb2a0be69c2e6ee6675f` | `d58fd02979dad91002bca01e7835efac` | `79d321ddf105ef30294770c976b504d1` |
| Ciphertext+tag bytes | 9,310 | 105,424 | 314,312 |
| Ciphertext+tag SHA-256 | `5ca274e886ac2bdfb822b409a677358f85b2c01ad50e599081588ca151a69516` | `062646f8ea2be54aa35629db1fad27bf93efb7b92f30ff2a3f08f089751f465f` | `94fb874fc342bf3c19c9f71d71acabe6f9342b997132b66c58db7f2f6c95b1a0` |
| Base64 characters | 12,416 | 140,568 | 419,084 |
| Final envelope bytes | **12,921** | **141,073** | **419,589** |
| Final envelope SHA-256 | `88108b97c63b45a2c84927674ae4bdf85f8c3d2b52d490bd7c440171224c6837` | `fffa0b9e8d6a0cc949f38a6342807518f82cefd998e1bb6030340421d262334a` | `73e766508d4b783951ae0448336009757f38f33b92ba5144ff74d5137738621d` |

All are below 1,900,000 bytes. These are independent Python reference calculations only; they are not Node, Kotlin, Android, cross-language or Cloud transport results.

## 5. Stage evidence and regeneration

`gv-size-scenarios-002-stage-manifest.json` records all eight stage byte counts and SHA-256 values for each scenario: JCS payload, GZIP member, ciphertext, tag, ciphertext+tag, Base64, canonical envelope and exact AAD. The executable documentation helper is `materialize_gv_size_scenarios_002.py`.

From a clean repository checkout with this file adjacent to the pinned `gate1a_reference.py`, run:

```sh
python3 docs/restore-lab/materialize_gv_size_scenarios_002.py --output-dir build/gv-size-scenarios-002
```

The helper records `git rev-parse HEAD` and `git status --short`, checks the local reference-source Git blob where Git metadata is available, writes the raw stage bytes and verifies the one-member GZIP roundtrip. It also sets `sys.dont_write_bytecode` to avoid creating `__pycache__` files in the checkout.

The initial candidate run matched the exact current-head source blob and all 24 stage outputs, but used a downloaded-file workspace without Git metadata. Subsequent pinned clean-checkout replays completed in GitHub Actions. The latest completed replay is [Verify run 48391652175](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175): checkout HEAD `a518a7fa273095f46e5ba617e6b54cf58cdae761`, source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`, clean Git status, Python 3.13.5, argon2-cffi 25.1.0, cryptography 46.0.4, zlib compile/runtime 1.3. All **24/24** stage byte counts and SHA-256 values matched the published candidate manifest across small, representative and large scenarios. Evidence artifact [16328122183](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175/artifacts/16328122183), ZIP SHA-256 `92e07e8ae852bc6155b816c75e21f5992af574d683813d1a8bebdba4eb316bc3`. Clean-checkout reproduction is **PASS for this synthetic Python candidate family**. This does not explain the legacy historical payload SHA discrepancy, approve the candidate values as normative, or provide Node/Kotlin, Android, device or Cloud-transport evidence.

## 6. Old values and vector separation

The old three-scenario sizes and hashes in Golden Vectors, Size Budget, Reproducibility and Data Contract are retained as **LEGACY HISTORICAL / NOT REPRODUCED**. If this candidate is approved, those values must be retired as active expected outputs; they should not be erased from the historical record.

`GV-FULL-PIPELINE-001` is a distinct fixed KAT with its own inputs, passphrase, salt, nonce, payload and exact envelope. It is not Small, Representative or Large and is not replaced here.

No Cloud Envelope v1 wire field, AAD byte, Argon2id parameter, GZIP protocol requirement, AES-GCM parameter or storage rule changes. Only synthetic size-fixture generation and expected bytes are proposed to change.

## 7. Decision boundary

This candidate family becomes normative only after coordinator approval of this exact package SHA and a clean-checkout replay. Until then: Gate 1A NOT APPROVED; Gate 1B BLOCKED / NOT STARTED; Production HOLD.
