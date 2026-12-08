# Gate 1A / Gate 1B Decision Register — Restore Lab 2.9.1

Status: REVISED DRAFT / NOT APPROVED. Exact baseline for source mapping: `38cf30d97056f667ebc2e9d7b64fb2934ad74044`. Coordinator alone owns Gate decisions.

## Resolved in this revision (design decisions, not implementation evidence)

| ID | Decision |
|---|---|
| D-01 | Argon2id v19, memoryKiB=19456, timeCost=2, parallelism=1, output32 |
| D-02 | Salt exactly 16 bytes |
| D-03 | Only wire/AAD name is timeCost; Node passes and BC withIterations are adapter method names |
| D-04 | Restore Lab Node pin v24.23.0 exactly; production engine unchanged |
| D-05 | Independent profile KAT calculated separately using Python argon2-cffi 25.1.0 |
| D-06 | AES-256-GCM; nonce12; tag128; exact JCS AAD includes KDF and compression parameters |
| D-07 | JCS vectors cover numeric/scientific form, safe-integer/-0 boundaries, UTF-16 ordering, Unicode non-normalization, escaping and nested objects/arrays |
| D-08 | Raw parser rejects duplicate keys, malformed UTF-8, lone surrogate and BOM; JCS rules are distinguished from schema Validator rules |
| D-09 | GZIP RFC1952 level6 required; one member; inflate <=10MiB and ratio<=64:1; project envelope cap=1,900,000 bytes |
| D-10 | Full synthetic 10,000-op Ledger kept; revised large reference envelope=419,585 bytes across 40 tasks with populated groups; small=12,925, representative=141,069; no pruning/truncation/splitting |
| D-11 | Journal is sole transaction truth; no Marker |
| D-12 | Lab package literal is com.abac332211.timetasks.restorelab.debug in this decision register, package plan, contract and all tracking issues; production ID remains separate |
| D-13 | Closed Field-to-Source allowlist; unknowns reject; missing and null are distinct |
| D-14 | STORAGE_KEY-last is logical order only, not physical multi-key atomicity |
| D-15 | AI-assisted cross-review permitted, disclosed as AI-assisted, never represented as independent human review |

## Open items and gate placement

1. **BC 1.87 artifact integrity:** coordinate and official POM/metadata, Bouncy Castle Licence and official 1.87 distribution/Javadoc listing are identified. The exact JAR SHA-256/checksum row and detached PGP signature/key fingerprint were not downloaded or verified in this revision. Do not invent values. Before dependency adoption, capture official JAR SHA-256, checksum match and trusted signature result. Gate 1A coordinator may keep BC as a *candidate only*; Gate 1B cannot lock/use it until this supply-chain check succeeds.
2. **BC Android compatibility:** exact 1.87 Argon2 class/member compile, Gradle resolution, dependency graph, minSdk, D8/R8, dex/method count, desugaring and runtime memory behaviour are NOT RUN; Gate 1B.
3. **Lab application identity:** literal package ID is fixed in design; no Android Gradle project/APK was built at source baseline. APK manifest and sandbox inspection are NOT RUN; Gate 1B.
4. **Durability boundary:** WebView localStorage has no documented JS fsync. Journal fsync/rename is specified, but power-loss durability of app data is unproven; prove on device or add isolated native storage adapter before claiming recovery reliability; Gate 1B.
5. **Unknown legacy fields:** mapping is the known closed-field set from the inspected baseline. Any field found during final source review that is not listed must remain a fail-closed blocker and be explicitly mapped before freeze; never discard silently.
6. **Transport cap:** 1,900,000 is project policy, not an Android universal quota. Android test-backup and Auto Backup docs describe different transport contexts; choose and test exact transport/version in Gate 1B.
7. **Performance and lifecycle:** Node24.23 KAT, Kotlin KAT, physical KDF benchmark, rollback/process-death/reboot, A→B and real GMS Cloud transport are NOT RUN.

## Gate 1A deliverables (design only)
The exact package SHA must contain:
- KDF ADR and fixed independent Argon2id profile KAT;
- Golden Vectors and exact AAD;
- unified contract and Field-to-Source map including source location, type/bounds, required/optional, missing/null, legacy/V2 and test ID;
- Journal-only state machine and rollback/cleanup/durability design;
- exact Lab applicationId;
- GZIP/size rule and quota-context distinction;
- reproducibility record and Gate 1B plan.

If coordinator records `APPROVE GATE 1A` against the exact new full SHA, only isolated-lab execution branches and lab implementation may begin. That approval is not Production Approval.

## Gate 1B evidence only after Gate 1A
Verify BC artifact and Android compatibility; Node/Kotlin byte KAT and cross-direction envelope; JCS/parser/schema/FieldMap tests; 10k application Ledger roundtrip and boundary; APK package sandbox; Journal fsync/rollback/cleanup and process-kill/reboot; startup writer gate; physical-device KDF performance; A→B and actual Cloud transport. All records identify command, version, SHA, expected/actual and logs.

## Production
Production Approval remains HOLD and separate. No production source/index.html/real storage/keys/secrets/signing/release changes.

## Current state
- Gate 1A: revised package awaiting coordinator review; NOT APPROVED.
- Gate 1B: BLOCKED / NOT STARTED.
- Production: HOLD.
- No execution branches or implementations are authorized or started.


## GZIP size fixture closure — 2026-12-07

- The sparse 250,869-byte one-task/10,000-session-operation control was independently rechecked by the coordinator. It is now explicitly classified as a sparse control rather than representative data.
- New deterministic reference scenarios are small (120 operations / 3 tasks / 30 sessions, final 12,925 bytes), representative (2,500 / 12 / 240, final 141,069 bytes), and large (10,000 / 40 / 500, final 419,585 bytes).
- Large includes 365 daily logs, 30 projects, 50 thoughts and 50 mental inbox records. Session/manual adjustment operation types and measured/user-adjusted sources are mixed; all 10,000 Ledger timestamps are unique and assigned in one-second sequence before taskId/revision canonical sort.
- Final file sizes include JCS, payload hash, GZIP RFC1952 single member, AES-GCM ciphertext+tag, Base64 and the canonical outer envelope. All three are below the 1,900,000-byte project cap; the large case has 1,480,415 bytes of headroom.
- GZIP policy remains mandatory, pre-encryption, one member, 10 MiB decompressed output, 64:1 expansion cap. No decompression before successful GCM authentication; malformed streams reject as a whole and prior good file remains intact.
- Executable GZIP corruption/hostile inflate tests, Node/Kotlin reproduction and application transport remain Gate 1B / NOT RUN.
- Gate 1A review does not reopen the agreed Ledger units/revision/idempotency, Argon2id profile/no downgrade, AES-GCM/JCS, Journal-only truth/no Marker or Gate separation.


## Administrative reviewer waiver and workstream tasking — 2026-12-08

- The coordinator has recorded that a qualified independent human reviewer is unavailable. The separate human-review/sign-off requirement is **waived and excluded for Restore Lab Gate 1A and Gate 1B only**. No AI-assisted review is described as human review, independent human expertise or professional certification.
- ChatGPT is assigned as an AI-assisted technical contributor/cross-review assistant in both Workstream A (#67, Node.js/protocol) and Workstream B (#68, Kotlin/Android/Journal), with the ownership boundaries in the workstream issues and in `docs/RESTORE-LAB-REVIEWER-WAIVER-AND-AI-TASKING-2026-12-08.md`.
- The connected GitHub identity belongs to the repository owner and is not a separate reviewer account. The two scoped roles are not two independent people; cross-review between them is not independent human review.
- Documentary review, protocol analysis, deterministic reference reproduction, test design and issue/evidence triage may proceed immediately. Implementation branches and Node/Kotlin lab implementation remain prohibited until the coordinator explicitly approves Gate 1A against the exact final full package SHA.
- This administrative waiver does **not** waive fixed independent KATs, reproducibility, CI investigation, both-direction Node/Kotlin interoperability, Journal failure recovery, physical-device evidence, or any other technical acceptance criterion. Missing physical-device/cloud evidence remains NOT RUN and blocks the corresponding reliability claim.
- Gate authority remains with the coordinator. Gate 1A is still NOT APPROVED; Gate 1B remains BLOCKED / NOT STARTED; Production remains HOLD.
