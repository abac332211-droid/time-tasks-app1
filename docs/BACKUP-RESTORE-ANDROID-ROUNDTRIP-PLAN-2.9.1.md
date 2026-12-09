# Android / Cloud Round-trip Plan — Gate 1B

State: PLAN ONLY / NOT RUN. Source baseline: 38cf30d97056f667ebc2e9d7b64fb2934ad74044. Exact proposed Lab applicationId: **com.abac332211.timetasks.restorelab.debug**. No implementation before coordinator APPROVE GATE 1A on one exact full SHA.

## Package isolation
- Production `capacitor.config.json` appId at baseline: `com.abac332211.timetasks`.
- Existing `tests/android-debug-variant.test.cjs` asserts Gradle applicationIdSuffix `.debug`, implying `com.abac332211.timetasks.debug`; actual APK/Manifest was not available at baseline, so this ID is not build-verified.
- Lab ID `com.abac332211.timetasks.restorelab.debug` is literally distinct from both. Android package sandbox and noBackupFilesDir are Lab-owned.
- The baseline contains no `android/app/build.gradle`, `build.gradle.kts` or generated AndroidManifest.xml. No APK exists to inspect in Gate 1A.
- Synthetic fixtures only. Lab must not read/import production app sandbox, real LocalStorage, SharedPreferences, databases, files, providers, content URIs, secrets or tokens. No shared files or cross-package URI access.

## Toolchain/dependency pins
- Node lab exactly v24.23.0 (production engine untouched).
- Record exact Kotlin/JDK/Gradle/AGP/compileSdk/targetSdk/minSdk before build.
- Candidate BC `org.bouncycastle:bcprov-jdk18on:1.87`; official jar SHA/signature, license text and dependency resolution must be verified before adoption. D8/R8, duplicate classes, minSdk, desugaring, DEX, memory and Argon2 APIs need actual checks.
- Independent Argon2 profile KAT is Gate 1A reference evidence; Node↔Kotlin exact byte matching belongs in Gate 1B.

## Required JVM and vector tests
- Every JCS numeric/scientific/UTF16/Unicode/escape/nested vector and raw duplicate/UTF8/surrogate/BOM case.
- GV-ARGON2ID-PROFILE-001 in Node v24.23.0 and Kotlin/BC 1.87, exact 32-byte match and both-direction KAT.
- GZIP RFC1952 single member; corrupt/truncated header, DEFLATE and trailer; CRC32/ISIZE mismatch; trailing bytes; concatenated/empty second member; invalid DEFLATE; output exactly 10 MiB and +1; ratio exactly 64:1 and >64:1. All malformed/over-limit cases reject without partial plaintext or fallback.
- AES-AAD primitive and tamper tests for ciphertext/tag/nonce/AAD/key.
- Full Argon→GZIP→AES-GCM→Base64 envelope roundtrip.
- All FM-* source mapping fixtures.
- Ledger 10,000 rows distributed across multiple tasks with mixed session/manual_adjustment kinds and measured/user_adjusted sources; full chain/roundtrip; exact replay; conflict; 10,001 reject; overflow; no row loss. Run small/representative/large synthetic size scenarios from gate1a_reference.py, compare JCS/GZIP/AES-GCM/Base64/envelope byte lengths and hashes, cap/next-representable-over-cap behavior, and prove prior-file preservation on reject.
- **Weak-compressibility / over-cap export:** generate a schema-valid synthetic payload with deterministic high-entropy text/data (seeded generator; every field still within its Field Map bound) so GZIP yields a complete outer envelope above 1,900,000 bytes. Assert the entire export is rejected before replacement; the previously good file's bytes and SHA-256 remain identical and readable; no partial/new file, truncation, dropped Ledger rows, summary or split is produced. Record payload, GZIP and final-envelope sizes/hashes for reproducibility.

## Android / Journal
- Build Lab APK and inspect exact applicationId, manifest, sandbox, noBackupFilesDir and references; prove no production provider/data access.
- Journal file + parent directory fsync, atomic rename/readback, orphan/corruption tests.
- Failure injection after every Journal state and each storage write; ENOSPC; process kill.
- Rollback idempotency for absent/previous/target/third-party values; interruption during rollback and cleanup; terminal Journal retention.
- Startup writer gate blocks timer/recurrence/notifications/UI writes until transaction is terminal.
- Prove WebView localStorage persistence after force-stop/process kill/reboot. If not established, add a Lab-only native storage adapter or block restore reliability claim. Do not treat STORAGE_KEY-last as physical atomicity.

## Cloud and lifecycle
Select and record actual GMS/Auto Backup transport and version. Keep the Android test-backup guidance 2 MB Cloud/2 GB D2D (Android 12+) distinct from the general Auto Backup 25 MB quota. Test actual transport; docs do not establish target transport quota.
Test same install, process death, reboot, uninstall/reinstall, device A→B and Cloud transport as distinct evidence. B needs only portable passphrase/backup, not A's Journal or Keystore.

## Physical performance method
Per supported physical profile/device: 5 warmups, 10 measured runs. Record model, API/security patch, SoC, RAM, library and runtime versions; median/p95 time, peak heap/RSS, GC, thermal throttling, OOM/ANR. Emulator != physical device. Do not automatically weaken KDF on slow devices.

## Current results / NOT RUN
- Independent Argon2id profile KAT calculation: PASS as a Python independent calculation only.
- Historical published Python size outputs 12,925 / 141,069 / 419,585 bytes are **LEGACY HISTORICAL / NOT REPRODUCED**. The candidate replacement `GV-SIZE-SCENARIOS-002` outputs are 12,921 / 141,073 / 419,589 bytes (small / representative / large; 10,000 Ledger operations across 40 tasks and populated groups). The candidate passed 24/24 clean-checkout Python stage byte/SHA comparisons in [Verify run 48391652175](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175), artifact [16328122183](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48391652175/artifacts/16328122183). Candidate only; **NOT COORDINATOR-APPROVED / NON-NORMATIVE**. This does not constitute Node/Kotlin, Android or application roundtrip evidence. The earlier sparse one-task 10k control remains 250,869 bytes and is not representative.
- Node v24.23.0 execution: NOT RUN (available environment Node 22.16.0).
- JCS test suite Node/JVM: NOT RUN.
- BC1.87 JAR checksum/signature/Gradle dependency graph: NOT RUN.
- Kotlin/Android compile, Lab APK/applicationId/sandbox inspection: NOT RUN.
- D8/R8/minSdk compatibility: NOT RUN.
- Journal fsync/parent-directory fsync/localStorage durable write: NOT RUN.
- Android Emulator / physical device / KDF benchmark: NOT RUN.
- process death/reboot/rollback/cleanup: NOT RUN.
- A→B restore: NOT RUN.
- GMS Android Cloud backup/restore transport: NOT RUN.
- Production approval: HOLD.


## Updated synthetic size evidence

The new three-scenario reference is documented in BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md and emitted by the deterministic fixture script. GZIP negative tests remain implementation tests for Gate 1B and have not been run:
- reject multiple/concatenated GZIP members and any trailing bytes;
- reject truncated/invalid header, DEFLATE body or trailer, CRC32 mismatch and ISIZE mismatch;
- reject output above 10,485,760 bytes and expansion ratio above 64:1;
- do not attempt decompression before GCM authentication;
- reject an envelope over 1,900,000 bytes as a whole and preserve the previous good file.

Canonical outer-envelope sizes vary by four bytes with the Base64 field. Since measured canonical sizes in this envelope profile are 1 mod 4, an exact canonical envelope at 1,900,000 (0 mod 4) is not representable. Gate 1B should test the raw byte-count guard at 1,900,000/1,900,001 and actual canonical boundary fixtures at 1,899,997/1,900,001. These are separate assertions and neither permits a malformed or oversized file to be accepted.


## Full pipeline vector

`docs/BACKUP-RESTORE-GV-FULL-PIPELINE-001.md` freezes one deterministic synthetic end-to-end vector across NFC, Argon2id, GZIP, AES-256-GCM, Base64 and canonical envelope. Node/Kotlin implementations must independently reproduce it in Gate 1B. Cross-direction tests compare the authenticated canonical payload bytes/hash after decrypting the peer-produced envelope; they do not compare random ciphertext values from different exports.
