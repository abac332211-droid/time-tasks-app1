# 10,000-operation Ledger Size Budget — Cloud v1

Status: independent synthetic reference measurement; not an app or Android cloud roundtrip. Source baseline: `38cf30d97056f667ebc2e9d7b64fb2934ad74044`.

## Decision
Cloud Envelope v1 uses GZIP RFC1952 level 6 before AES-GCM. This replaces the earlier no-compression draft and removes the old 1,887,436-byte 1.8MiB cap. New full-file project cap: **1,900,000 bytes**. This is a project policy, not a universal Android quota. No Ledger operation may ever be trimmed, deleted, summarized or split silently.

## Fixture
`docs/restore-lab/gate1a_reference.py` builds all eleven required data groups and 10,000 synthetic session operations:
- One task, taskId=1; operation revision 1..10,000.
- Unique stable UUID per operation; sessionId=operationId.
- measuredSeconds=creditedSeconds=1; previousSeconds is null for first entry then prior target; targetSeconds equals revision.
- Final task actualSeconds=10000, actual=166, creditRevision=10000, lastCreditOperationId is final operation.
- Empty groups remain explicit empty arrays; valid stopped focusTimer. All 10,000 rows remain present.

## Reproducible Python reference result
Environment: Python 3.13.5, argon2-cffi 25.1.0, cryptography 46.0.4, zlib 1.3.1.
Command:
```sh
python -m pip install argon2-cffi==25.1.0 cryptography==46.0.4
python docs/restore-lab/gate1a_reference.py
```

| Stage | Bytes / result |
|---|---:|
| Canonical JCS payload including payloadSha256 | 3,107,886 |
| payloadSha256 computed before self-member | `f2fae196f2c57d80f7a3764c027c3d9076117e295b37a95267a5651233068ec3` |
| GZIP level6 | 187,756 |
| GZIP SHA-256 | `bf5fa378d348b3cd64af55039667d15f76b1fcb78d033e31382e3d46de4b356f` |
| AES-GCM ciphertext + tag | 187,772 |
| Base64(ciphertext||tag) characters | 250,364 |
| Complete canonical outer envelope (including fields/Base64) | **250,869** |
| Complete envelope SHA-256 | `bbbe910ed139064579f49824f1445f40a12fe1a3756f0fc5ab6a8ce6f12b0f02` |
| Headroom below 1,900,000-byte project cap | 1,649,131 |

The Python fixture-specific canonicalizer only handles this fixture's ASCII property names and integer JSON values; it is not a general JCS implementation. Golden JCS vectors separately define the broader RFC8785 cases. The recorded calculation was run from the checked-in reference script.

## Android quota context
- Android testing backup documentation describes 2 MB Cloud and 2 GB D2D for Android 12+.
- General Auto Backup documentation describes a 25 MB quota.
These statements apply to different documented contexts and are not combined into one assumption. The actual GMS/Auto Backup transport and its supported OS/version must be selected and exercised in Gate 1B. 1,900,000 bytes is only a conservative project cap for this proposed envelope.

## NOT RUN
Node 24.23.0 size reproduction; Kotlin/BC1.87 size reproduction; application-level 10k export/import; Android storage; quota/transport; device A→B; Cloud restore are all NOT RUN. A Python fixture size is not evidence that Android transport accepts the file.
