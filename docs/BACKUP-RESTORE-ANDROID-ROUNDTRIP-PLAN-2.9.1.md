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
- GZIP single member, corruption/truncation/CRC/ISIZE/trailing/concatenated member, 10 MiB output and 64:1 ratio bounds.
- AES-AAD primitive and tamper tests for ciphertext/tag/nonce/AAD/key.
- Full Argon→GZIP→AES-GCM→Base64 envelope roundtrip.
- All FM-* source mapping fixtures.
- Ledger 10,000 rows full chain/roundtrip; exact replay; conflict; 10,001 reject; overflow; no row loss; final envelope <=1,900,000 bytes and boundary/+1 previous-file preservation.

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
- Python 10k synthetic Ledger + compressed/encrypted envelope size: PASS at 250,869 bytes; not application roundtrip.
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
