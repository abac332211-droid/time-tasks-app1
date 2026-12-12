# Android Backup/Restore implementation gap

Review date: 2026-12-06  
Reviewed source baseline: `codex/v2.9.1-stability` at `3f9d76c62f83721883db5f893691b4447e43f626`  
Related dependency candidate: PR #62 (separate scope)

## Decision

**Backup/Restore is not implemented or accepted end-to-end.** The checked-in Android XML policy is configuration only. It does not create the backup payload, expose a restore operation, validate restored content, or prove a successful round trip.

This document is intentionally documentation-only. It does not change application behavior, add a Capacitor/Android plugin, create a backup file, or claim a successful restore.

## What currently exists

- `scripts/configure-android-backup-policy.py` generates Android backup-rule XML and attaches the XML resources to the generated manifest.
- The policy reserves the relative file path `timetasks/cloud-backup-v1.json`.
- The script's own module documentation says that the payload file is intentionally provisioned by a later native-plugin change.
- `tests/android-backup-policy.test.cjs` verifies the generated XML rules, manifest attributes, namespace handling, idempotence, and fail-closed behavior when the Android namespace is missing/ambiguous.
- Those tests do not create a JSON payload, call an Android bridge, read an OS-restored payload, restore application storage, or verify a restored application state.
- No native restore bridge / startup restore coordinator was present in the reviewed source baseline.

## Existing Android transfer policy

The current policy is intentionally conservative:

| Android version | Existing configured behavior |
|---|---|
| API 24–27 | Deny automatic backup for all listed domains |
| API 28–30 | Include only `files/timetasks/cloud-backup-v1.json` when client-side encryption is available |
| API 31+ cloud backup | Include only that file and disable cloud backup when encryption capability is unavailable |
| API 31+ device transfer | Deny all listed domains |
| Cross-platform transfer | Deny all listed domains |

This is a policy for a file that does not yet have a proven producer or consumer. It must not be described as working backup/restore.

## Data contract that must be agreed before implementation

The product owner must approve an explicit allowlist, not a blind dump of WebView storage.

At minimum, the payload contract needs:

1. `backupFormatVersion` — version of the backup envelope, independent of the app release.
2. `schemaVersion` — version of the serialized application data schema.
3. `createdAt` and an app/build compatibility marker for diagnostics and migration decisions.
4. An explicit whitelist of durable application data. The implementation must inventory the authoritative stores and decide whether to include tasks, daily logs, settings, credit-operation ledger/history, and completed focus-session history. Each field needs validation and a defined migration rule.
5. Explicit exclusions for transient runtime state: an active/running stopwatch or Pomodoro, in-flight/pending transactions, window locks, notification action queues, native clock anchors, and service/session tokens. These must not be replayed as if they were a live session after restore.
6. A documented policy for user identity/account-specific data, secrets, encryption keys, attachments, and any data that must never leave the device. No credentials or platform secrets belong in the payload.
7. A bounded maximum payload size and strict type/range validation for every field.

The final field list and schema must be derived from the current application data model and approved before coding. The XML path alone does not establish a payload schema.

## Required create-backup mechanism

A separately authorized native/application change should:

1. Take a consistent snapshot of the approved durable data after pending writes have settled.
2. Reject or safely pause backup while a timer/session or data mutation is in an unsafe transitional state.
3. Serialize the approved schema to the exact file path referenced by the XML policy:
   `android/app/files/timetasks/cloud-backup-v1.json` (runtime location: the app's Android `filesDir/timetasks/cloud-backup-v1.json`).
4. Write atomically (for example, via Android `AtomicFile` semantics), verify the completed write, and never overwrite a verified previous snapshot with a partial file.
5. Include integrity metadata (for example, a SHA-256 digest) and validate the size and schema before making the snapshot eligible for Android Auto Backup.
6. Rely on the configured Android client-side-encryption requirement for cloud eligibility; do not silently broaden the policy to device-to-device or cross-platform transfer.

The OS backup scheduler decides when eligible app files are backed up. Merely generating XML or creating the path string does not create a backup.

## Required restore mechanism

Restore needs its own explicit path and startup safety barrier:

1. Detect whether Android has restored the reserved snapshot before normal application data initialization.
2. Read the file with a strict byte limit; reject missing, truncated, malformed, oversized, hash-mismatched, unknown-format, or unsupported-schema content.
3. Validate the complete payload against the approved allowlist before mutating live storage.
4. Apply the payload transactionally. Keep the pre-restore state until the new state has been written and read back successfully; on any failure preserve the old state and expose a recoverable error.
5. Run version migrations in a deterministic order and record which backup format/schema was consumed.
6. Complete restore before startup recovery, timer reconciliation, notifications, and normal UI actions can treat the new data as authoritative.
7. Restore only completed historical session information. Never restart an old timer, reapply a pending focus transaction, or replay a stale notification action.
8. Make restore idempotent so a process restart cannot apply the same snapshot twice or partially merge it into already restored data.
9. Define conflict behavior when the device already contains newer local data: explicit replace/keep/merge policy, user confirmation, and an auditable result.

A Capacitor bridge may be needed for native file access and lifecycle coordination. Its API, ownership of serialization/validation, and JavaScript/native trust boundary must be designed before implementation; this document does not authorize adding that plugin.

## Required verification before calling Backup/Restore complete

- Unit tests for serialization, allowlist enforcement, size limits, hashes, schema validation, and every migration path.
- Native tests for atomic file creation/read, missing/corrupted/oversized file handling, and restore idempotence.
- Integration tests for create snapshot → verify file at the exact path → restore snapshot into a clean app → compare all approved durable fields.
- Failure tests proving the prior local state survives invalid payloads or interrupted writes.
- Startup-order test proving restore completes before timer recovery, notification scheduling, or UI writes.
- Android backup-policy tests for the supported API ranges and encryption requirement.
- A real Android cloud-backup/restore round trip on a physical device (with device model, Android version, app SHA, backup source, restore steps, and observed result recorded).

XML policy tests and APK compilation alone are not evidence of a successful backup or restore.

## Separate implementation proposal and approval gate

Once the product owner approves the payload allowlist, conflict behavior, encryption expectation, and supported Android API range, open a separate implementation PR for:

- the versioned snapshot serializer/validator,
- native atomic file writer and restore reader/bridge,
- startup restore gate and rollback path,
- deterministic schema migrations,
- end-to-end tests and device-test plan.

That PR must not be combined with dependency remediation, UI changes, or release signing. Until its scope is explicitly approved and all tests above pass, Backup/Restore remains **NOT IMPLEMENTED / HOLD** and physical-phone testing for the release candidate remains blocked.
