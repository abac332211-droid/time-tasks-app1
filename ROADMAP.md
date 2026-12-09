# TimeTasks — Public Delivery Roadmap

**Last verified:** 2026-12-09  
**Repository:** [abac332211-droid/time-tasks-app1](https://github.com/abac332211-droid/time-tasks-app1)  
**Tracking PR:** [#64 — stabilization and Restore Lab design](https://github.com/abac332211-droid/time-tasks-app1/pull/64)  
**Latest exact PR CI checkout:** `414081d86283b9cd029f644a7ff033d84a5b4158`  
**Application-source predecessor:** `47a72eb3bc240068802c1ef8740c949e8a20ef8f` (direct parent; `414081d` changed only `ROADMAP.md`).  
**Current PR base:** `codex/v2.9.1-stability` at `291630d00b3a9f601d5a14698c6636a2646efd04`  
**Production status:** **HOLD** — no production release is approved.

This is the public entry point for contributors. It states what is finished, what is blocking the next stage, what must happen next, and what evidence is required to close each stage. A green app build is not Restore Lab approval, and Restore Lab approval is not production approval. This roadmap is the public delivery sequence. The live PR page remains authoritative for the current branch HEAD. The app/CI evidence below is tied to the exact tested application source SHA; later documentation-only commits do not change that tested application source.

## 1. Read the current status first

| Area | Status | What the status means |
|---|---|---|
| Existing-app stabilization in PR #64 | **DONE — source CI verified** | The application source at `47a72eb` is unchanged in the exact CI checkout `414081d`; Verify, Dependency Audit and Android Debug Build all passed on that checkout. |
| Debug APK | **AVAILABLE — TEST ONLY** | A debug package was built and its artifact downloaded/hashed. It is not a signed release and does not include Restore Lab. |
| Restore Lab Gate 1A | **OPEN — NOT APPROVED** | The design package still has unresolved protocol and Journal decisions. Only documentary/review work is allowed. |
| Restore Lab Gate 1B | **BLOCKED — NOT STARTED** | No approved or verified Gate 1B implementation/evidence exists. A separate historical, unapproved attempt at `7f141ef` failed ZIP SHA-256 preflight before unpack/tests/compile; it is not Gate 1B evidence. |
| Production Backup/Restore integration | **HOLD — NOT APPROVED** | The production Android payload, native bridge and startup restore coordinator are not proven implemented. |
| Production release | **HOLD — NOT APPROVED** | No release signing, release APK verification or production approval has occurred. |

### Latest exact-head CI evidence — checkout SHA `414081d86283b9cd029f644a7ff033d84a5b4158`

All three GitHub Actions runs below checked out and verified the same full PR source SHA `414081d86283b9cd029f644a7ff033d84a5b4158`. Its direct parent is application-source SHA `47a72eb3bc240068802c1ef8740c949e8a20ef8f`; the parent-to-checkout comparison confirms the only changed path was this roadmap (`ROADMAP.md`, 13 additions / 17 deletions). No application, Android, dependency or workflow source changed in that one-commit difference.

- [Verify PWA / regression — run 48275545464](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48275545464): **SUCCESS**, **565/565 passed**, 0 failed, 0 skipped.
- The dedicated clean-checkout job in that same Verify run replayed the synthetic `GV-SIZE-SCENARIOS-002` Python reference from source commit `a518a7fa273095f46e5ba617e6b54cf58cdae761`, source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`, clean Git status and **24/24** stage byte/SHA comparisons. This is Python fixture reproducibility only; it does not establish Node/Kotlin parity or coordinator approval of the candidate values. [Evidence artifact 16268802010](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48275545464/artifacts/16268802010).
- [Dependency Audit — run 48275545515](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48275545515): **SUCCESS**, `npm audit exit code: 0`. The conditional `Enforce audit result` step was skipped because it runs only for a non-zero audit result.
- [Android Build APK — run 48275545611](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48275545611): **SUCCESS**, Gradle `BUILD SUCCESSFUL`; AAPT identity and permission checks passed.

### Debug APK built from the exact CI checkout

- [Actions artifact 16270396641](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48275545611/artifacts/16270396641), artifact ZIP: **5,961,255 bytes**, SHA-256 `a6cb02f269c4faf436b3ca13f1faa76262bb2c6109478afd956e08bae9d538e9`.
- AAPT confirms `com.abac332211.timetasks.debug`, version `2.9.0-debug`, versionCode `2009000`, compileSdk 36, and `POST_NOTIFICATIONS`.
- The build log explicitly records: `payload bridge not installed`. This is an existing-app Debug test APK only—not a Restore Lab APK, production Release, Android Backup/Restore bridge test, device restore or Cloud round-trip.

**Interpretation:** the current verified application-source snapshot passes these stated CI checks. It does not close the unresolved Gate 1A protocol/Journal decisions or provide the Node/Kotlin, Android durability, process-death/reboot, device A→B or Cloud-transport evidence required by later gates.

## 2. The delivery sequence — do not skip gates

```text
Existing app stabilization
        │
        ▼
Gate 1A — freeze the Backup/Restore design
        │  explicit coordinator: APPROVE GATE 1A + exact full SHA
        ▼
Gate 1B — isolated Node + Kotlin/Android Lab implementation
        │  complete reproducible tests and field evidence
        │  explicit coordinator Gate 1B decision + exact full SHA
        ▼
Production integration — separately authorized
        │  production payload + native bridge + startup recovery
        │  supported-device and real transport evidence
        │  separate Production Approval
        ▼
Signed release — separately verified and approved
```

A stage cannot inherit approval from an earlier stage. In particular: **PR CI success ≠ Gate 1A approval ≠ Gate 1B approval ≠ Production Approval ≠ release approval.**

## 3. Phase 0 — existing-app stabilization

**Status: DONE on tested application source SHA `47a72eb3bc240068802c1ef8740c949e8a20ef8f`.**

Delivered in PR #64:

- Capacitor Android/Core/CLI 8.6.3 and Local Notifications 8.3.1; Node engine requirement >=22; scoped `tar` override and lockfile update.
- Android Gradle namespace detection updated for `namespace = "…"` in the backup-policy and stopwatch generators.
- Android backup-rule XML attributes corrected to use the expected unqualified rule-attribute names.
- Regression fixtures added/updated for the modern Gradle namespace format and nested backup-rule XML.
- Async checklist regression test now awaits the asynchronous add operation.
- Build workflow checks out and verifies the exact PR head and uses JDK 21.

**Exit evidence:** the three Actions runs above are SUCCESS on exact application source SHA `47a72eb3bc240068802c1ef8740c949e8a20ef8f`. The build produced a Debug APK artifact whose archive and extracted APK hashes were verified. This phase has not merged PR #64 and has not changed `main`.

## 4. Phase 1A — design and contract freeze

**Status: OPEN — Gate 1A NOT APPROVED.**  
**Coordinator:** repository/project coordinator.  
**Technical input:** Workstream A (Node/protocol) and Workstream B (Kotlin/Android/Journal), explicitly AI-assisted. Their reviews are not human sign-off and do not make gate decisions.

### 1A.1 — Close Workstream A protocol questions

Resolve each item in the Data Contract, KDF ADR, Golden Vectors, Field Map and Decision Register. A decision may accept, revise or explicitly defer a proposal, but it must be recorded; silent assumptions are not closure.

| ID | Required decision | Current evidence / open condition |
|---|---|---|
| A-OPEN-01 | Passphrase entropy and user experience | Input length is not entropy. Decide generated random phrase, user-entered phrase policy, or both; define entropy, encoding, display and confirmation. |
| A-OPEN-02 | Unicode NFC stability | Freeze the supported repertoire and normalization-version policy across Node/ICU and Android, or define fail-closed behavior for unstable/unassigned code points. |
| A-OPEN-03 | GZIP output equivalence | Decide whether compressor bytes must be identical across platforms or only the authenticated canonical plaintext/decompressed content must match. Python and Node v22 reference runs were not byte-identical. Node v24.23 and Kotlin remain untested. |
| A-OPEN-04 | Strict GZIP input consumption | Require one member and consumption of every input byte; test concatenated members, trailing ASCII/zero, truncated member, CRC/ISIZE and inflate/ratio bounds on the pinned runtime. |
| A-OPEN-05 | Strict JSON and Base64 | Reject duplicate decoded JSON property names before object creation. Enforce canonical Base64 alphabet, padding, length and pad bits. |
| A-OPEN-06 | Credit Ledger ordering | Validator must enforce canonical global `taskId ASC, revision ASC` order and reject noncanonical order rather than silently sorting. |
| A-OPEN-07 | Parser resource limits | Coordinator must approve, revise or remove each proposed bound. The 64-row matrix currently has 64 unique test IDs and **all 64 are NOT RUN**. Proposed memory budgets are analytical, not measured. |

### 1A.2 — Close Workstream B Journal and Field Map questions

Decision Register entries D-16 through D-26 are **proposals**, not accepted contract decisions. The coordinator must accept, revise or reject them explicitly.

The decisions cover:

- first install versus missing/lost Journal, including the limits of detecting total erasure;
- primary Journal versus orphan staging Temp precedence;
- exact local Journal AEAD profile, Keystore key alias, IV generation and authenticated header/AAD;
- durable write order: temp write, file sync, readback, atomic replacement, parent-directory sync and primary readback;
- COMMITTED/ROLLED_BACK receipt semantics and durable writer-gate disposition BLOCKED → cleanup-complete → RELEASED;
- startup barrier, process mutex and file lock across every mutation path, including WebView/background/multi-window writers;
- raw storage-state distinctions: ABSENT, EMPTY, JSON NULL, VALUE, INVALID and READ_ERROR;
- source-backed Field Map corrections for task status/createdAt/plannedTime/orphan recurrence references and strict FocusTimer validation;
- explicit Journal replay/anti-rollback threat-model boundary.

**Required output:** one synchronized, revised design package. No Kotlin code or Android Lab implementation is authorized in this phase.

### 1A.3 — Resolve size and provenance discrepancies

- Historical size figures **12,925 / 141,069 / 419,585 bytes** remain **LEGACY HISTORICAL / NOT REPRODUCED**. Do not treat them as normative expected outputs.
- `GV-SIZE-SCENARIOS-002` figures **12,921 / 141,073 / 419,589 bytes** remain **CANDIDATE ONLY / NOT COORDINATOR-APPROVED**.
- The clean-checkout replay is **PASS** and has been repeated in the latest Verify workflow: [run 48273153137](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48273153137), job `Reproduce 24 size-fixture stages from clean checkout`. It checked out exact source HEAD `a518a7fa273095f46e5ba617e6b54cf58cdae761`, verified source blob `e7dc903875ad7a95be1753aeac2cd6724087321d` and clean Git status, then matched **24/24** stage byte counts and SHA-256 values. Evidence artifact: [16268770349](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48273153137/artifacts/16268770349). The earlier run [48272405710](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48272405710) remains available as corroborating evidence.
- This closes reproducibility for the synthetic Python candidate fixture only. The candidate remains **NOT COORDINATOR-APPROVED**; the historical payload SHA discrepancy remains unexplained. Node/Kotlin parity and Android/Cloud evidence are separate Gate 1B work.

### 1A.4 — Synchronize and approve the package

The Restore Lab design Manifest has 19 sibling blob rows; the package verification is rerun against the exact synchronized package SHA after each manifest update. The manifest-managed design package is 20 paths (Manifest + 19 siblings). Other app-stabilization paths and the root roadmap/CI workflow are outside that package by design.

Before Gate 1A can close:

1. Update the design documents and decision register with accepted dispositions for all material open items.
2. Run spelling/link/consistency checks and reconcile every Golden Vector, size table, Field Map and Decision Register statement.
3. Rebuild the Manifest and verify every sibling Git blob against one exact full commit SHA.
4. Retain the successful clean-checkout replay for `GV-SIZE-SCENARIOS-002`; rerun it if its source/helper/expected manifest changes. Keep every other unavailable test explicitly NOT RUN, not PASS.
5. Ensure PR #64 and Issues #65–#69 all cite the same package SHA and Manifest blob.
6. The coordinator records the exact phrase **`APPROVE GATE 1A`** against the exact full SHA.

**Gate 1A exit condition:** one coherent, reproducible design package plus explicit coordinator approval. AI-assisted review findings alone do not satisfy this condition.

## 5. Phase 1B — isolated Restore Lab implementation and evidence

**Status: BLOCKED / NOT STARTED until Gate 1A is approved.**

After approval, create only the isolated Lab execution workspaces. Do not use production source, production sandbox, real user records, production keys, signing secrets or release configuration.

### Workstream A — Node.js / protocol

Ownership after approval: `restore-lab/node/**`, `restore-lab/fixtures/**` (synthetic only), `restore-lab/spec/crypto-vectors/**` and Node-only tests/instructions.

Required evidence:

- exact Node v24.23.0 runtime;
- independent fixed KATs for Argon2id, JCS, AES-256-GCM/AAD and the full envelope;
- strict raw JSON, duplicate-key, UTF-8, Unicode and canonical Base64 validation;
- GZIP single-member parsing, full input consumption, CRC/ISIZE, truncation, concatenation, trailing bytes, 10 MiB inflate and 64:1 ratio boundary tests;
- exact Field Map and domain Validator behavior;
- complete 10,000-operation Ledger invariants, replay/conflict, revision chain, canonical order, safe-integer and 10,001-row rejection;
- small/representative/large size-stage outputs, over-cap rejection and proof that a rejected export preserves the previous good file.

### Workstream B — Kotlin / Android / Journal

Ownership after approval: `restore-lab/android-lab/**`, Lab-only Gradle/Manifest/resources, Kotlin storage/Journal/Keystore and tests.

Required evidence:

- verify Bouncy Castle 1.87 official JAR SHA-256, official checksum match and detached signature before dependency adoption; then verify Gradle resolution, Argon2 API, minSdk, D8/R8, desugaring and DEX compatibility;
- Lab applicationId `com.abac332211.timetasks.restorelab.debug`, package sandbox and `noBackupFilesDir` isolation proven from built APK/manifest;
- Journal encryption/AEAD, AAD, nonce handling, key loss/invalidation and fail-closed recovery;
- file fsync, atomic replacement, parent-directory sync where supported, authenticated readback and evidence retention;
- PREPARED/APPLYING/VERIFYING/COMMITTED/ROLLED_BACK failure injection, rollback idempotency, ENOSPC, corrupt Journal, temp/primary disagreement and cleanup;
- startup writer barrier and coverage of all write paths, not only UI controls;
- separate evidence for same-install, process death, reboot and uninstall/reinstall.

### Cross-workstream and field evidence

- Node → Kotlin and Kotlin → Node must each authenticate/decrypt the peer envelope and compare exact canonical plaintext bytes and payload hash against independent expected values.
- Fixed deterministic KATs compare exact bytes; normal exports with fresh random salt/nonce do not need ciphertext equality.
- Run the parser 64-case matrix and all protocol/Journal negative cases on the implementation.
- Physical-device KDF performance, Keystore behavior and lifecycle evidence require real device logs. Emulator/CI does not replace physical device evidence.
- Device A → B restore and actual Android GMS/Cloud transport require real end-to-end logs on supported configurations.

**Gate 1B exit condition:** reproducible implementation evidence on one exact SHA, no unresolved critical integrity/recovery finding, complete failure-path and cross-runtime evidence, Lab package isolation proven, and explicit coordinator Gate 1B decision on that SHA.

## 6. Phase 2 — production integration (separate authorization)

**Status: HOLD — not authorized by Gate 1A/1B design work or by PR #64 app CI.**

Only after Gate 1B acceptance and a separate production scope decision:

1. Define the production payload file contract at `files/timetasks/cloud-backup-v1.json`.
2. Implement/review the production Native bridge and payload writer/reader under an explicitly approved production PR.
3. Implement the startup restore coordinator and writer barrier; prove startup ordering before timers, recurrence, notifications and background writers can mutate state.
4. Integrate Android backup policy with the actual payload and verify inclusion/exclusion semantics; XML-only validation is insufficient.
5. Run supported-device backup/restore, same-device recovery, process death, reboot, uninstall/reinstall, device A → B and actual Cloud/GMS transport with synthetic or specifically authorized test data.
6. Verify the existing manual JSON export/import remains distinct and compatible; do not represent it as proof of Android Auto Backup.

**Production exit condition:** source review, application regression tests, native/payload integration, actual transport/device evidence, security review and explicit Production Approval. No production user data or secrets are to be accessed during Lab work.

## 7. Phase 3 — signed release and publication

**Status: HOLD.**

Required before calling the project release-ready:

- approved production commit and versioning decision;
- production Release build, not Debug;
- verified signing certificate/fingerprint and secure signing process;
- APK/AAB manifest/package/version/permissions inspection;
- install/upgrade and backup/restore validation on the supported-device matrix;
- release CI and dependency audit tied to the exact release SHA;
- release notes, known limitations and rollback plan;
- explicit release approval and publication decision.

## 8. Ownership and evidence rules

| Role | Responsibility |
|---|---|
| Project coordinator | Owns contract freeze, exact SHA selection, Gate 1A, Gate 1B and Production/Release decisions. |
| Workstream A | Node/protocol design and, after Gate 1A only, isolated Node implementation and evidence. |
| Workstream B | Journal/Keystore/Android design and, after Gate 1A only, isolated Kotlin/Android implementation and evidence. |
| Device/transport tester | Provides supported physical-device, lifecycle, A→B and actual Cloud/GMS records where this environment cannot. |

Workstream A/B contributions are explicitly **AI-assisted**. The administrative waiver removes the unavailable independent-human-review prerequisite for Lab gates only; it does not waive tests, supply-chain checks, device evidence or coordinator decisions. AI review is not human professional sign-off.

Every reported result must include: exact commit SHA, file/path, exact command, toolchain/runtime version, expected result, actual result, pass/fail/NOT RUN state and a log/artifact link. A test without execution evidence stays **NOT RUN**.

## 9. Repository links and current control points

- [PR #64 — stabilization and Gate 1A design package](https://github.com/abac332211-droid/time-tasks-app1/pull/64)
- [Issue #65 — execution plan and ownership boundaries](https://github.com/abac332211-droid/time-tasks-app1/issues/65)
- [Issue #66 — source baseline and Gate 1 protocol freeze](https://github.com/abac332211-droid/time-tasks-app1/issues/66)
- [Issue #67 — Workstream A / Node protocol](https://github.com/abac332211-droid/time-tasks-app1/issues/67)
- [Issue #68 — Workstream B / Kotlin, Android and Journal](https://github.com/abac332211-droid/time-tasks-app1/issues/68)
- [Issue #69 — AI-assisted cross-review and residual risks](https://github.com/abac332211-droid/time-tasks-app1/issues/69)
- [Gate 1A Manifest](docs/BACKUP-RESTORE-GATE-1A-MANIFEST-2.9.1.md)
- [Gate 1A / Gate 1B Decision Register](docs/BACKUP-RESTORE-GATE-1A-DECISION-REGISTER-2.9.1.md)
- [Android / Cloud round-trip plan](docs/BACKUP-RESTORE-ANDROID-ROUNDTRIP-PLAN-2.9.1.md)
- [Daily progress log](docs/DAILY-PROGRESS.md)

## 10. Current coordinator decision required

The next legitimate gate is **Gate 1A design disposition and freeze**. Do not start Lab implementation, merge PR #64 or announce production readiness while Gate 1A is NOT APPROVED.

When the coordinator is satisfied with the synchronized final package, the decision must state:

```text
APPROVE GATE 1A
SHA: <exact 40-character commit SHA>
```

Any SHA change after that decision requires a fresh scope check and a new explicit decision. Gate 1B and Production Approval remain separate decisions.
