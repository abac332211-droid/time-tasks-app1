# Restore Transaction Design — Journal is the Sole Source of Truth

State: Gate 1A revised design draft; NOT IMPLEMENTED. The one encrypted Journal file is the only transaction-state authority. No separate Marker exists in v1; no demonstrated need justifies a second state source. No claim of physical multi-key atomicity.

## Location and contents
Single file: `noBackupFilesDir/restore-lab/restore-journal-v1.enc`, authenticated with a non-exportable Android Keystore key scoped to Lab applicationId. Not portable and not moved to device B. No SharedPreferences Marker or other sidecar state authority; temp sibling is write staging only.

Fields: journalVersion, transactionId, monotonically increasing sequence, state, backupId, timestamps, protocol version, orderedStorageKeys, nextWriteIndex, per-key apply/rollback outcomes, exact previousSnapshot, targetSnapshot, previous/target hashes, sourceEnvelopeHash, stagedPayloadHash, app/schema versions, error code, rollback/recovery attempts and cleanupComplete. Snapshots cover all eight storage keys. ABSENT is a separate sentinel; present empty string or textual `null` is not ABSENT. Target snapshot lives inside authenticated Journal. No passphrase, portable key, plaintext diagnostics or native notification IDs.

Domain-separated hash:
- present raw value: SHA-256(UTF8(`restore-lab:value:v1\0`) || rawBytes)
- absent: SHA-256(UTF8(`restore-lab:absent:v1`))
SHA alone is not authenticity; Journal AEAD supplies authenticity.

## Durable Journal write protocol
Every progress/state transition:
1. serialize and encrypt/authenticate the new record;
2. write a temp file in the same parent directory/filesystem;
3. flush and FileDescriptor.sync / FileChannel.force(true), then close;
4. atomic rename/replace over the primary Journal in the same filesystem;
5. fsync the parent directory where supported;
6. read back the primary file and verify AEAD, sequence and state;
7. only then allow the associated next storage side effect.

Any failed file fsync, rename, directory fsync or readback stops the transaction before the next storage write, gates all writers and enters RECOVERY_REQUIRED based on the last valid Journal. If parent-directory fsync is unavailable on a target, do not claim power-loss durability; Gate 1B must prove a native alternative or block restore. If primary is absent but an orphan temp exists, do not guess which is latest; RECOVERY_REQUIRED.

## Startup gate and write order
Before app writers, UI mutations, timer, recurrence or notifications:
- acquire startup restore lock;
- locate and authenticate Journal;
- resolve transaction to terminal state or remain read-only;
- never unlock writers while unresolved.

Target order:
`projects → thoughts → mentalInbox → focusSessions → focusTimer → focusSettings → notifications → main/STORAGE_KEY`.

Main-last is logical publication order only, not a physical atomicity guarantee. It does not stop another reader from seeing updated secondary keys. WebView `localStorage.setItem` has no documented JavaScript fsync. Readback verifies WebView value only, not durable media after kill/power loss. Gate 1B must test this; if not provable, use isolated native storage adapter or stop approval. Journal fsync does not fsync localStorage.

## Allowed states and transitions
- Startup: STARTUP_GATE → JOURNAL_LOOKUP → IDLE if no Journal and no orphan temp; JOURNAL_LOOKUP → RECOVER if Journal exists; corruption/unknown state/missing Keystore key → RECOVERY_REQUIRED.
- New transaction: IDLE → PREPARED after full validation and durable persistence of previous+target snapshots and hashes, before any key write.
- PREPARED → APPLYING or ROLLED_BACK (cancel before first write).
- APPLYING → VERIFYING or ROLLING_BACK.
- VERIFYING → COMMITTED or ROLLING_BACK.
- ROLLING_BACK → ROLLED_BACK or RECOVERY_REQUIRED.
- COMMITTED and ROLLED_BACK are terminal. CLEANUP is an idempotent action recorded by cleanupComplete; it does not discard terminal evidence.
- RECOVERY_REQUIRED never automatically resumes applying.
Persist each state before the side effect it authorizes. No storage write before durable APPLYING.

## Rollback idempotency for every key
Compare raw current, previousRaw and targetRaw:
- current==previousRaw (or both absent): mark restored; do not write.
- current==targetRaw: restore exact previous bytes, or removeItem when previous=ABSENT; read back exact bytes/absence; then durably record outcome.
- current matches neither: external change/unknown; do not overwrite; RECOVERY_REQUIRED.
After crash, repeat comparison. Already-restored key is no-op; rollback never creates or reapplies a Ledger operation. After all eight keys, re-read all and verify every previous hash/absence before durably state ROLLED_BACK.

## Apply / verify
After each target write, read back/hash and persist progress. After all eight, re-read all; validate target hashes, schema, references, timer and Ledger. Persist VERIFYING before final check and COMMITTED only after all checks pass. Crash in APPLYING/VERIFYING conservatively rolls back; do not infer partial commit. COMMITTED with mismatched target hashes => RECOVERY_REQUIRED. Keep writers gated until terminal state and final readback.

## Crash during rollback and cleanup
- Crash in ROLLING_BACK: Journal stays ROLLING_BACK with per-key progress. Resume comparison logic. Third-party value or failed write/readback => RECOVERY_REQUIRED; retain Journal and snapshots.
- Crash during cleanup: state stays COMMITTED or ROLLED_BACK with cleanupComplete=false. Re-run cleanup idempotently (remove irrelevant temp remnants, invalidate in-memory caches, clear transient buffers) then durably set cleanupComplete.
- Do not delete the terminal Journal or sole snapshot after successful restore/rollback. It remains a terminal receipt. Only a later transaction may atomically replace it with PREPARED, after prior terminal state is read back. No unlink before final verification.

## Lifecycle/failure matrix
Same-install process death; reboot; uninstall/reinstall (Keystore/noBackupFilesDir not assumed to survive); A→B (B has independent key, no A Journal); ENOSPC; corrupt/truncated Journal; orphan temp; kill after every state/key/rollback/cleanup step; external writer; Keystore invalidated/missing.

Status: design only. Journal fsync, directory fsync, rollback failure, cleanup interruption and all device recovery cases are NOT RUN.
