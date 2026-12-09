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


## Workstream B closure proposal — 2026-12-08
**Normative design proposal for coordinator decision; NOT IMPLEMENTED, NOT TESTED on Android, and NOT APPROVED.** This section supersedes any conflicting earlier startup, terminal-hash or durability wording in this draft. Journal remains the sole transaction-state authority; the Temp file is staging only and no separate Marker is introduced.

### 1. Installation discovery and the fresh-install boundary

Read the eight raw storage keys before any app initializer, migration, timer, recurrence, notification callback or UI writer can run:
- timeTasksApp_v1
- timeTasksApp_projects_v1
- timeTasksApp_thoughts_v1
- timeTasksApp_mentalInbox
- timeTasksApp_focusSessions
- timeTasksApp_focusTimer
- timeTasksApp_focusSettings
- timeTasksApp_notifications

Record each as ABSENT (getItem returns null), PRESENT_EMPTY (zero-length string), PRESENT_VALUE, or READ_ERROR. Never infer ABSENT from a falsy value. A present empty string, the text "null", malformed JSON or a wrong root type is evidence of existing storage and is not a clean-install signal.

Inspect the primary Journal, fixed Temp sibling, and exact Android Keystore alias/key status. The only fresh-install candidate is the conjunction:
1. primary Journal absent;
2. Temp absent;
3. Journal KeyStore alias absent;
4. all eight raw storage keys ABSENT;
5. every file and KeyStore query succeeded (no permission, I/O or service error).

This is a candidate, not cryptographic proof of a first-ever install. Under the startup lock, create the v1 key, then durably create and read back an authenticated IDLE / RELEASED Journal. Only after that readback may ordinary writers be enabled. No data writer is permitted during bootstrap.

**Fundamental indistinguishability:** if an uninstall, manual deletion, privileged rollback or other event erases the primary Journal, Temp, Keystore alias and all eight storage keys together, the observed state is identical to a pristine installation. This design cannot distinguish those histories. No claim of detecting total evidence erasure is made. If any surviving evidence exists, the fresh-install conjunction fails closed.

### 2. Journal / Temp / KeyStore startup decision table

Definitions: P=primary Journal; T=Temp sibling; K=alias/key; D=eight raw data keys. A valid P means complete framing, known version/state, successful AEAD authentication and schema validation. A valid T is never authoritative by itself.

| P at startup | T at startup | K at startup | D at startup | Expected Journal / startup result | Writer Gate | Recovery classification and permitted action |
|---|---|---|---|---|---|---|
| absent | absent | absent | all ABSENT | Fresh-install candidate; create key then IDLE/RELEASED receipt | CLOSED until initial Journal durable/read back; then OPEN | Bootstrap allowed. If interrupted after key creation, next boot is not fresh |
| absent | absent | absent | any key not ABSENT | No authenticated Journal despite data evidence | CLOSED | RECOVERY_REQUIRED; preserve data, do not generate a replacement key or empty Journal |
| absent | absent | present and usable | all ABSENT | Key-only state, including interrupted bootstrap after key generation | CLOSED | RECOVERY_REQUIRED; never assume the old Journal was pristine or recreate it silently |
| absent | absent | present and usable | any key not ABSENT | Missing primary with both key and data evidence | CLOSED | RECOVERY_REQUIRED; preserve all evidence |
| absent | present (any bytes, even valid AEAD) | present and usable | any | Temp-only; no committed primary exists | CLOSED | RECOVERY_REQUIRED; never promote Temp, compare sequence or select the “newest” file |
| absent | present | absent | any | Temp-only and unavailable authentication key | CLOSED | RECOVERY_REQUIRED; preserve Temp and data; no key replacement |
| absent | any | temporarily unavailable / service error | any | KeyStore state unknown | CLOSED | KEYSTORE_TEMPORARILY_UNAVAILABLE; retry/read-only after service or device-unlock recovery; do not label as missing, rotate or create a key |
| valid P | absent | present and usable | any | Trust authenticated P; resolve its recorded state | Per P state | Continue the state-specific recovery/startup procedure below |
| valid P | present (valid, invalid or newer sequence) | present and usable | any | P remains authoritative; T is an uncommitted staging remnant | CLOSED while locked cleanup runs | Validate P; discard T idempotently, sync parent directory, re-read P; then resolve P. Never choose T |
| valid P | any | alias/key absent | any | Authenticated bytes cannot be authenticated now | CLOSED | RECOVERY_REQUIRED; do not create a same-named replacement key |
| valid P | any | permanently invalidated / unusable key | any | Journal cannot be decrypted/authenticated | CLOSED | RECOVERY_REQUIRED; preserve P/T; no replacement key |
| valid P | any | temporarily unavailable / service error | any | Key usability cannot yet be determined | CLOSED | KEYSTORE_TEMPORARILY_UNAVAILABLE; bounded retry/manual device-unlock path, no destructive action |
| corrupt, truncated, unknown version/state or failed AEAD | any | present and usable | any | Primary exists but is not a valid authority | CLOSED | RECOVERY_REQUIRED; preserve exact P and T bytes for diagnosis; do not fall back to T |
| unreadable due transient filesystem/provider error | any | any | any | File state is unknown, not absent | CLOSED | STORAGE_TEMPORARILY_UNAVAILABLE; retry read-only; do not initialize or clean evidence |
| valid P: IDLE / RELEASED | absent or removable T | present and usable | storage reads succeeded | No active transaction | OPEN only after P authentication, T cleanup (if present), and final readback | Normal startup. Verify receipt structure, not historical data hashes |
| valid P: PREPARED | absent or removable T | present and usable | raw data exactly equals previous snapshot | No target write was authorized | CLOSED during comparison | Cancel without applying; durably record ROLLED_BACK / BLOCKED, complete cleanup, then RELEASED |
| valid P: PREPARED | any | present and usable | any raw key differs from previous snapshot | Unexpected side effect or external writer | CLOSED | RECOVERY_REQUIRED; do not infer APPLYING or overwrite the third value |
| valid P: APPLYING or VERIFYING | absent or removable T | present and usable | any | Partial transaction possible | CLOSED | Resume idempotent rollback using previous/target comparisons; any third value or failed readback -> RECOVERY_REQUIRED |
| valid P: ROLLING_BACK | absent or removable T | present and usable | values match previous/target snapshots | Rollback progress recorded | CLOSED | Resume per-key compare/restore; verify all previous hashes, then ROLLED_BACK / BLOCKED and cleanup |
| valid P: COMMITTED / BLOCKED | absent or removable T | present and usable | all eight target hashes match | Commit receipt not yet released | CLOSED | Verify target/schema/relations, finish cleanup, persist cleanupComplete=true, persist RELEASED, read back; only then open writers |
| valid P: COMMITTED / BLOCKED | any | present and usable | any target hash mismatch | Commit not safely releasable | CLOSED | RECOVERY_REQUIRED; preserve receipt and values |
| valid P: COMMITTED / RELEASED | absent or removable T | present and usable | data may contain later ordinary writes | Commit was already released durably | OPEN after receipt AEAD/schema validation | Do not compare live data to historical commit-time target hashes |
| valid P: ROLLED_BACK / BLOCKED | any | present and usable | all previous hashes match | Rollback receipt not yet released | CLOSED | Finish idempotent cleanup, set cleanupComplete, persist RELEASED and read back |
| valid P: ROLLED_BACK / RELEASED | absent or removable T | present and usable | data may contain later ordinary writes | Rollback already released durably | OPEN after receipt authentication | Do not compare live data to historical previous hashes |
| valid P: RECOVERY_REQUIRED or unknown enum | any | any | any | Explicit fail-closed state | CLOSED | Preserve evidence; manual/coordinator-directed recovery only |
| valid P + T but T deletion or parent sync fails | T remains | present and usable | any | Primary is valid, cleanup incomplete | CLOSED | STORAGE/RECOVERY_REQUIRED; keep evidence and retry cleanup; no normal writes until the required startup procedure completes |

An alias which exists but cannot be retrieved is not automatically “temporarily unavailable”: classify only documented/provider-specific transient errors as temporary. A confirmed absent alias, permanently invalidated key or invalid key is a recovery condition when a Journal or data evidence remains. Never call KeyGenerator as a repair path for an existing Journal.

### 3. Journal states and transition rules

The state enum is closed: IDLE=0, PREPARED=1, APPLYING=2, VERIFYING=3, ROLLING_BACK=4, COMMITTED=5, ROLLED_BACK=6, RECOVERY_REQUIRED=7. Unknown values fail closed. Every non-IDLE transaction state is writer-blocking. A new transaction must durably replace IDLE/RELEASED with PREPARED/BLOCKED, including the complete previous and target snapshots and hashes, before any target-key write. No key write is permitted before APPLYING/BLOCKED itself is durably replaced and read back.

PREPARED crash rule: if all eight raw values still equal the captured previous snapshot, the transaction had no authorized target write and may cancel safely to ROLLED_BACK/BLOCKED. If any value differs, do not assume APPLYING; enter RECOVERY_REQUIRED.

APPLYING and VERIFYING crashes conservatively roll back. Rollback compares each raw key with previous and target bytes: current==previous is a no-op; current==target restores the exact previous raw bytes or removes the key for previous=ABSENT; a third value, failed write or failed readback enters RECOVERY_REQUIRED. After all keys are restored, re-read all eight and verify every previous hash/absence before ROLLED_BACK/BLOCKED.

### 4. Durable Journal replacement protocol

The Journal writer runs under one exclusive restore transaction lock. The primary and Temp must be in the same private directory and filesystem. For every state/progress transition:

1. Validate the new in-memory record against the strict Journal schema and calculate sequence = prior sequence + 1 without overflow.
2. Serialize canonical plaintext; encrypt with a fresh nonce and the fixed authenticated header/AAD below.
3. Create or safely truncate the fixed Temp file in the same directory. Write the complete byte array using a loop that handles short writes. Do not treat write() success or OutputStream.flush() as durability.
4. Flush all application buffers, call FileDescriptor.sync() or FileChannel.force(true), and close the Temp descriptor. Any error aborts the transition.
5. Re-open and read Temp. Verify exact framing, authenticated decryption, schema, transaction ID, sequence, state and plaintext digest. No following storage side effect is authorized by a Temp-only validation.
6. Atomically replace the primary by same-filesystem rename (Android native Os.rename or an equally proven atomic-replace primitive). Do not fall back to File.renameTo or copy/delete when atomic replacement is unsupported.
7. Open the containing directory and call directory fsync (Android Os.fsync on the directory descriptor). If directory sync is unsupported or fails, do not claim power-loss durability and do not authorize the next storage side effect.
8. Re-open the primary path, read the complete contents and verify framing, AEAD, transaction ID, sequence, state, schema and exact plaintext digest.
9. Only after successful primary readback may the caller perform the next storage-key side effect or state transition. Keep the exclusive lock until this decision is complete.

Initial directory creation is also ordered: create the private directory, sync the containing parent directory, sync the new directory where supported, then begin the initial Journal write. The Temp sibling has no independent transaction meaning. No code may select the file with the larger sequence.

#### Interruption matrix for one Journal replacement

| Interruption point | Primary after Process Death | Temp after Process Death | Expected recovery after Reboot | May the next data write have occurred? |
|---|---|---|---|---|
| Before Temp creation | Previous valid primary (or absent during bootstrap) | Absent | Resolve previous primary; bootstrap with no primary plus a created key is recovery, not fresh | No |
| After Temp creation, before content write | Previous primary | Empty/partial Temp | Primary authoritative; validate primary, remove Temp and sync directory | No |
| During Temp write / write() returns | Previous primary | Partial or uncertain Temp | Same as above; ignore Temp; if primary invalid, RECOVERY_REQUIRED | No |
| After flush, before file sync/force | Previous primary | Bytes may be only cached | Same as above; do not infer Temp durability | No |
| After file sync/force, before Temp readback | Previous primary | Expected complete Temp, still uncommitted | Primary authoritative; remove Temp after primary validation | No |
| After Temp authenticated readback, before rename | Previous primary | Complete valid Temp | Primary authoritative; do not promote Temp | No |
| During atomic rename, before parent-directory fsync | Old or new namespace entry may be observed; power-loss persistence is not established | May be absent or remain depending on filesystem outcome | Authenticate whatever primary exists. Old means prior state; new means new state. Missing/corrupt primary -> RECOVERY_REQUIRED. No next write was authorized | No |
| After rename, before parent-directory fsync returns | New primary may be visible but directory entry is not yet confirmed durable | Usually absent | Fail closed. After process death inspect primary; after Reboot durability is unproven; valid old/new state may be observed; missing/corrupt -> RECOVERY_REQUIRED | No |
| After parent-directory fsync succeeds, before primary readback | New primary is expected durable under filesystem/device flush semantics | Absent | Re-authenticate new primary and resume its recorded state. Device/controller power-cut behaviour still requires real-device evidence | No |
| After primary readback succeeds, before associated storage side effect | New primary verified | Absent | New state is authoritative; perform only the action that this state explicitly authorizes | No side effect yet |
| After durable APPLYING readback, during one of eight storage writes | APPLYING primary | Absent or unrelated orphan | Compare all raw keys and roll back idempotently; third value -> RECOVERY_REQUIRED | Yes, the authorized key write may have partly or fully occurred |
| After a target-key write but before progress Journal replacement | Previous durable APPLYING/progress state | New progress may be Temp only | Reconcile from actual raw value against previous/target; do not trust uncommitted Temp | Yes |
| After terminal COMMITTED/BLOCKED is durable but before RELEASED | COMMITTED/BLOCKED | Absent or orphan | Keep gate closed; verify all target hashes and finish cleanup/release protocol | No ordinary app writes |
| During persistence of RELEASED | Either old BLOCKED or new RELEASED primary if replacement is atomic and validates | Possibly partial Temp | Old BLOCKED: finish cleanup and retry RELEASED. New RELEASED: authenticate receipt and open gate. Invalid/missing primary: RECOVERY_REQUIRED | No ordinary write before startup reads a valid RELEASED |
| After RELEASED primary readback but before in-memory gate opens | COMMITTED/RELEASED durable | Absent | Authenticate RELEASED at startup, then open in-memory gate; no recovery merely because process died | No, before memory gate actually opens |
| After normal writer gate opens and new task is written | COMMITTED/RELEASED durable historical receipt | Absent | Normal startup; accept later live data and do not compare it with the old commit-time hashes | Yes |

Process Death is not Reboot or sudden power loss. Killing the app process leaves the operating-system page cache and storage stack running; it cannot prove persistence across reboot or power removal. For a crash before parent-directory fsync, the design deliberately makes no power-loss durability claim. If directory fsync cannot be made to work on the supported filesystem/device set, block the restore feature until a separately proven native durability mechanism exists.

### 5. COMMITTED, ROLLED_BACK and Writer Gate disposition

The Journal schema v2 carries writerGateDisposition with exact values BLOCKED or RELEASED. IDLE is RELEASED. PREPARED, APPLYING, VERIFYING, ROLLING_BACK and RECOVERY_REQUIRED are BLOCKED. Terminal receipts first persist BLOCKED; RELEASED is a later durable transition.

COMMITTED release sequence:
1. With writers blocked, re-read all eight target raw values and verify target hashes, schema, references, Ledger consistency and paused FocusTimer projection.
2. Durably persist COMMITTED / BLOCKED. No normal writer is permitted.
3. Cleanup is complete only when: no Temp staging file remains; deletion of any orphan Temp has been followed by parent-directory fsync; no restore-specific pending write/notification/session commit remains; native file handles and restore buffers are closed/cleared; all caches are invalidated and rebuilt from the verified target snapshot while writers are still blocked; and the final eight-key target readback still matches. The terminal Journal and its previous/target snapshots are intentionally retained; they are not cleanup artifacts.
4. Persist cleanupComplete=true while still COMMITTED / BLOCKED and read it back durably.
5. Persist the same COMMITTED receipt as COMMITTED / RELEASED using the complete Temp→file-sync→atomic-replace→directory-sync→primary-readback protocol.
6. Only after step 5 succeeds, flip the in-memory gate to open and dispatch normal startup. Keep the exclusive restore lock until the in-memory gate transition is complete.

If RELEASED is durable but the process dies before opening the in-memory gate, the next startup authenticates COMMITTED / RELEASED, checks cleanupComplete=true and opens normally. If the process dies while persisting RELEASED, the primary is either the old BLOCKED receipt or new RELEASED receipt: old means repeat step 3–5; new means normal startup. If readback, AEAD or filesystem outcome is uncertain, keep the gate closed. Never infer release from RAM, a successful write() or an unverified rename().

ROLLED_BACK follows the same terminal cleanup/release sequence, but hashes are verified against the previous snapshot while BLOCKED. Once ROLLED_BACK / RELEASED is durable, previous hashes become historical evidence and are not compared with later ordinary writes.

Normal startup with COMMITTED / RELEASED or ROLLED_BACK / RELEASED authenticates and structurally validates the receipt, but does not compare live storage against old commit-time hashes. This prevents a legitimate later task edit from producing a false RECOVERY_REQUIRED.

#### Old Journal versions without writerGateDisposition

- Authenticated legacy IDLE with no active transaction may be migrated under the startup lock to v2 IDLE / RELEASED; no data writer runs until the new receipt is durable and read back.
- Authenticated legacy PREPARED/APPLYING/VERIFYING/ROLLING_BACK remains BLOCKED and is migrated only through its explicit state recovery path; do not default the disposition to RELEASED.
- Legacy COMMITTED or ROLLED_BACK without the field is ambiguous. If its recorded terminal hashes and cleanup evidence are complete and current bytes still match, it may be migrated through BLOCKED cleanup to RELEASED. If hashes differ, cleanup evidence is missing, the key is unavailable or any metadata is ambiguous, enter RECOVERY_REQUIRED. Do not assume that mismatch is a legitimate post-commit write and do not assume it is corruption that may be overwritten.
- Unknown future fields/versions or unrecognized dispositions fail closed.

### 6. Preventing concurrent and premature writers

One process-wide RestoreCoordinator mutex and one exclusive OS file lock serialize startup and every Journal transition. A dedicated lock file may be used only as an OS lock inode; it contains no state and is not a Marker or recovery authority. All eight storage-key writes/removes, schema migrations, task edits, timer/session commits, recurrence generation, notification scheduling/handlers, background services and multi-window WebViews must pass through one gated storage API. A UI-only disabled state is insufficient.

The gate starts CLOSED before app code and services initialize. There is no localStorage write, saveData call, migration, recurring-task generation, timer start, notification scheduling, or queued callback until authenticated startup has set startupReady=true. Every writer re-checks the gate while holding the shared lock immediately before mutating storage. Any direct writer that can bypass that gate is a release blocker. On inability to guarantee a single gate across WebView windows and native/background components, use an isolated native storage adapter covering all eight keys or do not claim concurrency safety. STORAGE_KEY-last remains logical publication order, not physical atomicity.

### 7. Local Journal AEAD v1 profile and key lifecycle

This is separate from portable Cloud Envelope AEAD/KDF. The recommended fixed local profile is:
- Cipher: AES-256-GCM / NoPadding.
- Key: 256-bit AES AndroidKeyStore SecretKey; non-exportable; PURPOSE_ENCRYPT | PURPOSE_DECRYPT; GCM mode; NoPadding; randomized encryption required; user authentication not required so startup recovery is possible without an interactive prompt.
- Nonce: exactly 12 bytes (96 bits), fresh CSPRNG output for every encryption. Initialize Android Keystore Cipher in ENCRYPT_MODE without supplying a caller-selected IV; read the generated IV, require exactly 12 bytes, and store it in the header. Never reuse a stored IV. Do not use a fixed KAT nonce at runtime.
- Authentication tag: exactly 16 bytes (128 bits), appended after ciphertext; reject absent, truncated or non-16-byte tag.
- Alias v1: restore_lab_journal_aes256gcm_v1. keyVersion=1 maps only to this alias. No silent alias fallback.
- No password, portable backup key or device-A portable key is used for local Journal encryption.

Exact file framing (all integer fields unsigned, big-endian): magic bytes RLJ1 (4); formatVersion (u16=1); keyVersion (u32=1); transactionId as 16 UUID bytes; sequence (u64, starting at 1, no wrap); stateId (u8 using the enum above); nonce (12 bytes); ciphertextLength (u32); ciphertext bytes; tag (16 bytes). Reject overlong/truncated framing, unsupported version/algorithm/keyVersion, invalid UUID, zero/overflow sequence, unknown state, length mismatch and trailing bytes.

AAD is the exact header bytes from magic through ciphertextLength, followed by UTF-8 applicationId length (u16 big-endian) and the exact applicationId bytes. ApplicationId is fixed to com.abac332211.timetasks.restorelab.debug. All these header values are therefore authenticated; a changed appId, format/key version, transaction ID, sequence, state, nonce or length fails GCM authentication. Header parsing is only for framing/key selection; no state action is taken until tag verification succeeds.

Plaintext is strict UTF-8 canonical JSON (RFC 8785 JCS) with duplicate JSON keys rejected; UTF-8 BOM, malformed UTF-8, unpaired surrogate in decoded JSON strings, trailing bytes and unknown schema fields reject. All raw localStorage values in previousSnapshot/targetSnapshot are represented as a tagged ABSENT or PRESENT value. For PRESENT, store Base64 of the exact sequence of UTF-16 code units encoded as 2-byte big-endian units, plus a code-unit count; do not use TextEncoder or String.getBytes as they may replace lone surrogates. This preserves the original JavaScript string exactly and makes Kotlin/Java hashing reproducible. A raw empty string and the textual JSON value null are PRESENT values, never ABSENT. Domain-separated value hash is SHA-256(UTF8("restore-lab:value:utf16be:v1\0") || uint64be(codeUnitCount) || UTF16BE code units); ABSENT hash is SHA-256(UTF8("restore-lab:absent:v1")). AEAD, not SHA alone, authenticates the Journal.

Nonce uniqueness is probabilistic for random 96-bit nonces, not a mathematical guarantee. Never supply an old IV; generate via the Keystore provider for every rewrite and reject an IV equal to either currently retained primary/Temp IV. Keep transaction sequence monotonic as an additional audit check, not as an anti-replay anchor. If the provider cannot produce/return a 12-byte randomized IV, fail closed and block Journal writes.

Key lifecycle:
- Generate alias only when the complete fresh-install conjunction holds.
- If alias exists, retrieve and use it; never replace it just because decryption or authentication failed.
- Confirmed missing alias, permanent invalidation, wrong key size/algorithm or authentication failure with a known key -> RECOVERY_REQUIRED.
- A documented transient Keystore service/device-unlock error -> KEYSTORE_TEMPORARILY_UNAVAILABLE; remain read-only and retry. Do not create a replacement key during retry.
- v1 has no automatic rotation. A future v2 migration requires a new versioned alias, decrypt/authenticate old receipt, create the new key, write and durably verify a new-format Temp and primary, then retire the old alias only after the new primary is read back. A crash before replacement leaves the old key and Journal authoritative; a failed migration is read-only.
- Android documents KeyPermanentlyInvalidatedException for authentication-bound keys that have become unusable. This v1 key does not request user authentication; nevertheless any provider-reported permanent invalidation is treated as unrecoverable and is not silently repaired.

### 8. Replay / rollback threat boundary

AES-GCM detects modifications and forged Journal contents without the key. It does not prove freshness. An attacker or restore mechanism able to replace the primary file with an older, still-valid encrypted Journal can replay its old sequence, state and snapshots; the AEAD tag will still verify. A monotonic sequence stored only inside that same replaceable Journal does not detect the replay. v1 therefore does NOT prevent privileged rollback/replay of a previously valid Journal file and makes no such claim. This threat must either be explicitly out of scope (attacker cannot restore or replace app-private Journal files while retaining the app Keystore key) or be addressed later with a genuinely independent trusted monotonic anchor. No second Marker is introduced in this design to pretend that this protection exists.

### 9. Workstream B fixtures and expected outcomes

| Fixture ID | Synthetic setup / fault | Expected outcome |
|---|---|---|
| JRN-BOOT-001 | P/T/K absent and all eight storage keys ABSENT | Bootstrap key + initial IDLE/RELEASED; writers open only after durable readback |
| JRN-BOOT-002 | alias exists, P/T absent | RECOVERY_REQUIRED; no key replacement |
| JRN-BOOT-003 | one or more data keys present, P/T/K absent | RECOVERY_REQUIRED; no empty Journal |
| JRN-BOOT-004 | T only, including a valid higher-sequence AEAD record | RECOVERY_REQUIRED; never promote T |
| JRN-BOOT-005 | valid P plus any orphan T; usable key | P authoritative; cleanup T and directory-sync; resume P state |
| JRN-BOOT-006 | valid P, missing alias | RECOVERY_REQUIRED |
| JRN-BOOT-007 | valid P, permanently invalidated key | RECOVERY_REQUIRED |
| JRN-BOOT-008 | valid P, transient Keystore service/unlock failure | KEYSTORE_TEMPORARILY_UNAVAILABLE; read-only retry; no re-key |
| JRN-BOOT-009 | corrupt/truncated P plus valid T | RECOVERY_REQUIRED; no Temp fallback |
| JRN-BOOT-010 | all files, alias and eight data keys erased | Indistinguishable from fresh; limitation documented, not “detected” |
| JRN-DUR-001 | terminate after each Temp creation/write/flush/file-sync/readback/rename/dir-sync/primary-readback step | State and allowed side effect follow interruption matrix |
| JRN-DUR-002 | abrupt device reboot/power interruption at every replacement step | Requires emulator reboot plus physical abrupt-power test; Process Death alone is insufficient |
| JRN-COMMIT-001 | COMMITTED/BLOCKED → cleanupComplete → RELEASED | No writer before durable RELEASED readback |
| JRN-COMMIT-002 | process death after RELEASED durable but before memory-gate open | Startup reads RELEASED and opens normally |
| JRN-COMMIT-003 | failure while persisting RELEASED | Old BLOCKED retries; new RELEASED opens; uncertain/corrupt remains closed |
| JRN-NORMAL-001 | COMMIT → RELEASED → NORMAL_START → WRITE_NEW_TASK → PROCESS_DEATH → REBOOT | New task persists; normal start; no false recovery from historical hash mismatch |
| JRN-LEGACY-001 | old COMMITTED/ROLLED_BACK without disposition and mismatching hashes | RECOVERY_REQUIRED; no guessed release |
| JRN-AEAD-001 | mutate each header field, nonce, ciphertext, tag, truncate/append bytes | Authentication/framing rejection; preserve evidence |
| JRN-NONCE-001 | repeated Journal rewrites under v1 key | Fresh 12-byte generated IV each time; no observed duplicate; runtime implementation test required |
| JRN-REPLAY-001 | replace current primary with an older valid Journal blob | AEAD alone accepts authentic old blob; replay limitation confirmed by threat analysis; requires independent anchor if in scope |

All Workstream B fixtures above are designed only. All Android execution, including Process Death, reboot, Keystore invalidation/service failure, filesystem interruption, normal task write after release and replay, is NOT RUN.

### 10. Workstream B implementation acceptance boundary

No Kotlin implementation, native storage adapter, Gradle project or Android test is created by this design revision. Acceptance requires an isolated Lab only, exact appId verification, strict writer interception, Android Emulator process-death/reboot tests, and physical-device evidence for Keystore/filesystem behaviour. If the supported platform cannot supply directory fsync and all eight data keys cannot be gated by one adapter, the durability/concurrency claim must remain blocked rather than weakened in prose.

Status: AI-assisted design proposal only; requires coordinator acceptance. Gate 1A NOT APPROVED; Gate 1B BLOCKED / NOT STARTED; Production HOLD.
