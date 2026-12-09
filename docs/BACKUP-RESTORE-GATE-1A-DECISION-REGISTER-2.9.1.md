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
| D-10 | Preserve the full synthetic 10,000-op Ledger; no pruning/truncation/splitting. The earlier 12,925 / 141,069 / 419,585-byte figures are LEGACY HISTORICAL / NOT REPRODUCED. The separate GV-SIZE-SCENARIOS-002 figures (12,921 / 141,073 / 419,589 bytes) remain CANDIDATE / NOT COORDINATOR-APPROVED; no normative size set until clean-checkout replay and explicit coordinator approval. |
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


## GZIP size fixture closure — 2026-12-07 (historical publication; superseded by provenance review)

- The sparse 250,869-byte one-task/10,000-session-operation control was independently rechecked by the coordinator. It is now explicitly classified as a sparse control rather than representative data.
- At the time of this 2026-12-07 record, the three populated scenarios were published as 12,925 / 141,069 / 419,585 bytes. Subsequent source/provenance review did not reproduce those outputs; they are now **LEGACY HISTORICAL / NOT REPRODUCED**, not active expected values. The replacement candidate family `GV-SIZE-SCENARIOS-002` reports 12,921 / 141,073 / 419,589 bytes (small / representative / large) and remains **CANDIDATE ONLY / NOT COORDINATOR-APPROVED**.
- Large includes 365 daily logs, 30 projects, 50 thoughts and 50 mental inbox records. Session/manual adjustment operation types and measured/user-adjusted sources are mixed; all 10,000 Ledger timestamps are unique and assigned in one-second sequence before taskId/revision canonical sort.
- The historical report's final envelope sizes included JCS, payload hash, GZIP RFC1952 single member, AES-GCM ciphertext+tag, Base64 and the canonical outer envelope. The replacement candidate family is also below the 1,900,000-byte project cap; its large envelope (419,589 bytes) has 1,480,411 bytes of arithmetic headroom. These candidate values remain non-normative until coordinator approval.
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


## Workstream B design closure — AI-assisted proposal — 2026-12-08

The following are technical design recommendations for coordinator acceptance. They are not a Gate decision, implementation result or Android test PASS.

| ID | Proposed decision |
|---|---|
| D-16 | Fresh install is only a candidate when primary Journal absent, Temp absent, Journal alias absent, all eight raw storage keys ABSENT and all probes succeeded. Alias-only, data-only, Temp-only or partial evidence -> RECOVERY_REQUIRED. Total erasure of all evidence is indistinguishable from pristine install. |
| D-17 | Primary Journal is always authoritative over an orphan Temp. A Temp-only file is never promoted, even if its AEAD and sequence validate. |
| D-18 | Journal local AEAD is AES-256-GCM/NoPadding, 256-bit non-exportable AndroidKeyStore key, 96-bit provider-generated fresh nonce, 128-bit tag; fixed alias restore_lab_journal_aes256gcm_v1; exact authenticated binary header/AAD bound to Lab appId, version, keyVersion, transactionId, sequence and state. This is separate from portable envelope AEAD/KDF. |
| D-19 | Journal replacement requires Temp write loop, flush, file sync, Temp readback/authentication, same-filesystem atomic replacement, parent-directory fsync and primary readback. No next storage side effect before all steps pass. Any unsupported directory fsync blocks power-loss durability claims. |
| D-20 | writerGateDisposition is required for Journal v2: IDLE=RELEASED; all active/recovery states=BLOCKED; COMMITTED/ROLLED_BACK first persist BLOCKED, cleanupComplete=true, then persist RELEASED and read back before ordinary writers open. Terminal hashes become historical only after RELEASED. |
| D-21 | Legacy terminal Journal without disposition is ambiguous when terminal hashes mismatch; fail closed to RECOVERY_REQUIRED. Do not infer legitimate post-commit writes or silently upgrade to RELEASED. |
| D-22 | One startup barrier, process mutex and exclusive OS file lock protect all eight keys and all mutating paths. A UI-only block is insufficient; direct WebView/background/multi-window writers must be intercepted or replaced by a Lab-only native storage adapter. |
| D-23 | Raw Field Map differentiates ABSENT, EMPTY, JSON NULL, VALUE, INVALID and READ_ERROR for every storage key. Only documented ABSENT defaults are allowed. Present malformed or healed values are never silently exported. |
| D-24 | Correct Field Map: createdAt is required finite positive number; current Cloud status is pending/done/cancelled only; legacy manual partial is normalized to pending before persistence; plannedTime allows ""; positive orphan _sourceTaskId is historical lineage and need not resolve. |
| D-25 | FocusTimer raw validation precedes portable projection. Missing/dangling taskId, missing booleans/timestamps/remainder, invalid elapsed values or non-null pendingNotificationFinish reject export. Only after validation may a running timer be intentionally paused (running=false, startedAt=null) with exact elapsed capture. |
| D-26 | GCM authenticity does not prevent replay of an older valid Journal. Sequence inside the replaceable Journal is not an anti-rollback anchor. v1 explicitly excludes privileged local-file replay from the threat model or requires a future independent trusted monotonic anchor; no fake Marker is added. |

### Workstream B evidence register

| Evidence | Classification |
|---|---|
| Source code at baseline SHA and source blob identifiers inspected for task fields, timer projection, raw exporter and loaders | Source review performed; not an Android runtime test |
| Current PR #64 Manifest sibling blob verification at prior HEAD 1795f16d6d05a36f0a97ff680cbd3edef2f9bc68 | Previously verified; must be repeated after this documentation update |
| Journal file write/rename/fsync, AEAD, Keystore, replay, process death and reboot fixtures | Designed / NOT RUN |
| Kotlin or Android implementation and APK/package identity | NOT RUN; no implementation branch |
| Android Emulator process-death/reboot suite | NOT RUN |
| Physical Keystore, filesystem/power-cut and device lifecycle evidence | NOT RUN; physical devices unavailable in this review |
| KDF physical-device benchmarks, A→B and actual Cloud transport | NOT RUN |
| CI at prior PR head | Three workflows failed; these are observations, not PASS and not attributed to this documentation change without base comparison |

Workstream B residual risks: no Android device/emulator execution; filesystem directory fsync semantics not empirically verified across the support matrix; WebView LocalStorage physical durability unproven; no independent anti-rollback anchor; exact old-Journal migration may require manual recovery; JavaScript and native/background write paths have not been exhaustively inventoried under an implementation gate; Keystore vendor/service transient errors need classification tests; nonce/provider behaviour needs device verification.

Gate authority and status are unchanged: Gate 1A NOT APPROVED; Gate 1B BLOCKED / NOT STARTED; Production HOLD. These design changes do not authorize implementation.


## Workstream A closure proposals — 2026-12-08 (NOT coordinator-approved)

| Proposal ID | Candidate disposition | Evidence boundary |
|---|---|---|
| A-CANDIDATE-01 | Introduce `GV-SIZE-SCENARIOS-002` as the replacement synthetic size-fixture family; retain prior three-scenario values as LEGACY HISTORICAL / NOT REPRODUCED. Do not change Cloud Envelope v1 cryptographic parameters. | **Latest completed clean-checkout reproduction PASS:** Verify run [48391652175](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175), pinned source commit `a518a7fa273095f46e5ba617e6b54cf58cdae761`, source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`, clean Git status and 24/24 stage byte/SHA matches. Artifact [16328122183](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175/artifacts/16328122183), ZIP SHA-256 `92e07e8ae852bc6155b816c75e21f5992af574d683813d1a8bebdba4eb316bc3`. This reproduces only the synthetic Python candidate; it does not make the sizes normative or resolve the historical payload provenance discrepancy. |
| A-CANDIDATE-02 | Add the proposed parser limits in `RESTORE-LAB-PARSER-RESOURCE-LIMITS-PROPOSAL-2026-12-08.md`. | Proposal only. Memory arithmetic is analytical; Node heap/RSS and Android device measurements NOT RUN. |
| A-CANDIDATE-03 | Track all 64 limit/limit+1 tests in `RESTORE-LAB-PARSER-BOUNDARY-MATRIX-2026-12-08.csv`. | All 64 NOT RUN; no parser implementation tests are claimed. |
| A-CANDIDATE-04 | Register Base-versus-PR CI failures as pre-existing on the Base snapshot; keep them visible as repository blockers. | Same 562/563 Verify failure and same skipped APK build on Base and PR head; audit had 6 findings on both snapshots. |

These are requests for coordinator decision, not resolved protocol decisions. The historical published payload SHA discrepancy remains unexplained: source comparison shows only nonce/reporting changes plus removal of a duplicate metadata statistic, which does not affect payload bytes. No original JCS bytes or verified historical generation artifact has been recovered. The replacement candidate's latest completed clean-checkout replay is PASS (run 48391652175, 24/24), but its values remain non-normative until coordinator approval. Gate 1A remains NOT APPROVED; Gate 1B BLOCKED / NOT STARTED; Production HOLD.


## Additional Workstream A pre-freeze questions — 2026-12-09 (OPEN / NOT DECIDED)

The following findings are design-review blockers, not accepted protocol decisions or implementation evidence. The coordinator must accept a disposition, require further evidence, or explicitly defer/remove each item before declaring the contract frozen.

| ID | Open question / evidence | Required disposition before freeze |
|---|---|---|
| A-OPEN-01 — passphrase entropy | The current ADR's 16–1,024 Unicode-scalar input-length bounds do not establish entropy. An offline attacker can test guesses against a copied encrypted backup without the app's online rate limit. | Decide whether the product generates a CSPRNG passphrase (and define its entropy/encoding/display/confirmation policy), permits user-entered phrases with explicit guidance, or supports both. Never label length alone as password strength. |
| A-OPEN-02 — Unicode normalization | NFC is required, but the Unicode normalization database/version and handling of code points unassigned on one platform are not frozen. Node/ICU and Android platform Normalizer may differ by platform release. | Freeze a cross-platform normalization policy, including the accepted Unicode repertoire and version-stability rule (or an explicit fail-closed rule for unstable/unassigned code points). The same input must produce identical UTF-8 KDF bytes. |
| A-OPEN-03 — GZIP cross-runtime bytes | The recorded Python/zlib fixed-vector compression produced 1,065 bytes; Node v22.16.0 level-6 compression of the same plaintext produced 1,070 bytes after the documented header normalization. Node v24.23.0 and Kotlin/JVM compression have not been run. | Decide whether v1 requires byte-identical compression output or only interoperable decompression plus equality of authenticated canonical plaintext. If byte identity is required, freeze a byte-identical compressor strategy and prove it on target runtimes; otherwise separate compressor-specific bytes from the cross-runtime payload KAT. |
| A-OPEN-04 — strict GZIP input consumption | A Node v22.16.0 probe showed the default gunzip API accepts concatenated members and can ignore a trailing zero byte. Node v24's rejectGarbageAfterEnd option is documented in the prior review record but has not been exercised on the pinned v24.23.0 runtime; Kotlin/JVM behavior is also untested. | Require exact single-member parsing and consumption of every input byte on both runtimes. Verify all malformed/trailing/concatenated cases on the pinned runtime; a successful generic gunzip call alone is insufficient. |
| A-OPEN-05 — raw JSON and canonical Base64 | Default JSON.parse accepts duplicate names and keeps the last value. Node Buffer Base64 decoding accepts URL alphabet, missing padding, whitespace and noncanonical pad-bit aliases. | Define and test a strict raw JSON tokenizer/parser that rejects duplicate decoded property names before object creation, plus canonical Base64 alphabet/padding/length/pad-bit validation and decode/re-encode equality. |
| A-OPEN-06 — Ledger canonical order | Source review found the baseline Ledger validator verifies per-task chains/revisions but does not itself enforce the contract's global (taskId ASC, revision ASC) array order. Array order changes canonical JCS bytes. | Make the import validator reject noncanonical order explicitly; do not silently sort malformed input and then claim preservation. Test cross-task swaps and within-task revision reordering. |
| A-OPEN-07 — parser resource limits | The 64-row boundary matrix has 64 unique IDs and all 64 statuses are NOT RUN. The generic parser limits and memory targets are proposals; the memory calculation is analytical, not a measured Node or Android working set. | Coordinator must approve, revise or remove each proposed cap before it becomes normative. Preserve all 64 tests as NOT RUN until an implementation runs them on the exact target runtimes; measure memory separately on Android. |

Supporting AI-assisted review records (not independent human review or Gate approval): Workstream A comments [7521710255](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7521710255), [7521723096](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7521723096), [7521833844](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7521833844), [7521841587](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7521841587), [7521882976](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7521882976), [7521905766](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7521905766) and [7522167052](https://github.com/abac332211-droid/time-tasks-app1/issues/67#issuecomment-7522167052).

These are design clarifications and test requirements only. They do not authorize Node/Kotlin implementation. Gate 1A remains NOT APPROVED; Gate 1B remains BLOCKED / NOT STARTED; Production remains HOLD.
