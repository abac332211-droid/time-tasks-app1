# Field-to-Source Map — Cloud Envelope v1

Status: Gate 1A revised draft, not approved. Baseline: `38cf30d97056f667ebc2e9d7b64fb2934ad74044`; source blob `index.html` = `358bada875b2c2d18cc349ebfd05b41689d2d076`. This is a versioned Lab allowlist; unknown fields reject. `missing` means no member; `null` is a present JSON null. They are never conflated.

## 1. Storage groups / exact source map

| Portable group | Source key and source-code locations at baseline | Cloud rule |
|---|---|---|
| settings | member of Main `timeTasksApp_v1`; `buildEmptyV2` 3346–3361, `buildBackupObject` 8052–8090, `validateBackup` 8257–8276 | object required in Cloud v1 |
| tasks | Main `timeTasksApp_v1`; builder 8052–8082, validator 8278–8335 | array required; [] valid |
| dailyLogs | Main `timeTasksApp_v1`; `validateDailyLog` 2788–2823, overall validator 8357–8366 | array required; [] valid |
| creditOperations | array member within Main, **not a ninth/separate storage key**; builder 8056–8060/8080–8083; validators 2866–2917, 8337–8345 | array required; legacy missing allowed only where no task history/revision requires operations |
| projects | `timeTasksApp_projects_v1`; builder 8014–8022/8061–8068/8088; loader 16708–16755 | array required; truly absent key => []; raw present null/invalid/non-array => reject |
| thoughts | `timeTasksApp_thoughts_v1`; builder 8014–8022/8061–8068/8087; loader 16498–16541 | same absent vs present-null distinction |
| mentalInbox | `timeTasksApp_mentalInbox`; builder 8014–8022/8061–8068/8086; loader 6043–6085 | same absent vs present-null distinction |
| focusSessions | `timeTasksApp_focusSessions`; builder 8014–8022/8061–8068/8083; V1/V2 validators 7792–7898; loader 12757–12807 | array required; validate raw records; never export a filtered valid subset |
| focusTimer | `timeTasksApp_focusTimer` / `_focusTimer`; builder `_buildFocusTimerBackupSnapshot` 7900–7957; validator 7959–8000; export 8040–8050/8084–8085 | object required for Cloud backupFormatVersion 2 |
| focusSettings | `timeTasksApp_focusSettings`; loader 10545–10558, getter 8107–8113, builder 8089 | object required; three fields below |
| notifications | `timeTasksApp_notifications`; getter 12057–12065, setter 12067–12075, builder 8089 | only enabled:boolean portable |

The exact eight existing keys are: `timeTasksApp_v1`, `timeTasksApp_projects_v1`, `timeTasksApp_thoughts_v1`, `timeTasksApp_mentalInbox`, `timeTasksApp_focusSessions`, `timeTasksApp_focusTimer`, `timeTasksApp_focusSettings`, `timeTasksApp_notifications`. Credit operations are inside Main. Internal migration/recovery/test keys are not portable.

## 2. Main settings

Source: `buildEmptyV2` 3346–3361 and `validateBackup` 8257–8276.

| Field | Type / bound | Presence / null | Legacy/V2 and disposition | Gate 1B fixture |
|---|---|---|---|---|
| settings | object | required in Cloud; null/missing reject | required Cloud object; legacy source can be converted only from a genuinely absent legacy member using documented defaults | FM-SETTINGS-001 |
| operationalDayStart | integer 0..23 | optional; null reject | preserve if present | FM-SETTINGS-001 |
| firstUseDate | valid YYYY-MM-DD or null | optional; null allowed | preserve | FM-SETTINGS-001 |
| darkMode | boolean | optional; null reject | preserve | FM-SETTINGS-001 |
| themeMode | system/light/dark | optional; null reject | preserve | FM-SETTINGS-001 |
| lastTaskId | safe integer >=0 | optional; null reject | preserve high-water mark | FM-SETTINGS-001 |
| lastRecurringDates | object <=500 keys, values valid dates | optional; source accepts null | preserve explicit null if compatibility rule allows; reject prototype-sensitive keys | FM-SETTINGS-001 |
| unknown settings member | — | forbidden | reject, not pass-through | FM-UNKNOWN-001 |

## 3. Task record

Source validator 8278–8335; credit metadata validator 2838–2864; credit operation validator 2868–2917; constructors 6352–6355 and 2700–2716; recurring root resolution 2570–2577.

| Field | Type / bound | Required, missing and null | Compatibility / transport decision | Fixture |
|---|---|---|---|---|
| id | positive safe integer | required; null/missing reject | legacy and V2; preserve | FM-TASK-ID-001 |
| name | non-empty UTF-8 string; Lab cap 4096 bytes | required; null reject | both; preserve exact text | FM-TASK-BASE-001 |
| type | one of معرفية/إدارية/إبداعية/اجتماعية | required; null reject | both; preserve | FM-TASK-BASE-001 |
| status | pending/done/cancelled | required; null reject | Cloud v1 current storage only; legacy manual partial is import-only and is normalized to pending before persistence | FM-TASK-STATUS-001 |
| expected | finite nonnegative number | required; null reject | both; preserve numeric value; domain-specific integer policy only where specified | FM-TASK-BASE-001 |
| actual | finite nonnegative number or null | required; null explicitly allowed | both; preserve | FM-TASK-BASE-001 |
| plannedDate | valid YYYY-MM-DD | required; null reject | both; preserve | FM-TASK-BASE-001 |
| plannedTime | empty string or valid HH:mm | required; null/missing reject | Source isValidLocalTime explicitly accepts \"\" for unscheduled tasks; allow it and preserve it | FM-TASK-TIME-001 |
| completedAt | valid source datetime or null | required; null allowed; missing reject | both; non-done task with non-null value rejects | FM-TASK-BASE-001 |
| createdAt | finite positive number timestamp milliseconds | required; null/missing reject | validateV2 requires numeric finite >0; Cloud v1 current storage requires it | FM-TASK-CREATED-001 |
| actualSeconds | safe integer >=0 or null; null requires actual=null | legacy may omit entire four-field credit set; if one appears all four required | V2/credit-bearing task; preserve | FM-TASK-CREDIT-001 |
| creditRevision | safe integer >=0 | optional only as part of four-field set; null reject | credit-bearing/V2 task; preserve | FM-TASK-CREDIT-001 |
| creditSchemaVersion | literal 1 | optional only as part of four-field set; null reject | credit-bearing/V2 task; preserve | FM-TASK-CREDIT-001 |
| lastCreditOperationId | UUID or null | optional only as part of four-field set; null only when revision=0 | preserve | FM-TASK-CREDIT-001 |
| lastStopwatchTransactionId | string length 8..160 | optional; null rejected by source validator | historical transaction identity; preserve | FM-TASK-HISTORY-001 |
| projectId | positive safe integer or null | optional; null allowed | if numeric must resolve to a project in this backup | FM-REL-001 |
| priority | urgent/high/low or null | optional; null allowed | source-supported value preserved | FM-TASK-OPTIONAL-001 |
| recurrence | daily/weekdays/weekly/monthly or null | optional; null allowed | source-supported value preserved | FM-TASK-OPTIONAL-001 |
| checklist | array of {text:string, done:boolean} or null | optional; null allowed | nested allowlist; unknown members reject | FM-TASK-CHECKLIST-001 |
| _recurringGenerated | boolean | optional; null reject | historical recurrence marker; preserve | FM-TASK-RECURRENCE-001 |
| _sourceTaskId | positive integer or null | optional; null allowed | Source validator does not require root resolution; preserve positive orphan lineage after root deletion; recurrence root resolver safely stops on missing/cyclic root | FM-TASK-SOURCE-001 |
| tags | array <=64 strings, <=128 UTF-8 bytes per tag | optional; null reject | explicit Lab v1 allowlist because source search/filter reads tags at 9595–9604; bounds are new Lab policy, not a claim about old validator | FM-TASK-TAGS-001 |

Unknown task or checklist fields reject with JSON path. Derived analytics such as `gap` and test-only `_test` are not portable.

### Credit operation exact mapping
- Task credit validator 2838–2864: all four credit fields absent (legacy opening balance) or all present; partial set rejects. `actualSeconds` null only if `actual` null; otherwise nonnegative safe integer and `actual=floor(actualSeconds/60)`. `creditRevision` safe integer >=0; schema version=1; last operation UUID/null; revision0 iff last ID null.
- Operation base allowlist from 2868–2917: `recordVersion=1, operationId(UUID), kind, taskId(positive safe int), revision(positive safe int), previousSeconds(null/safe int), targetSeconds(null/safe int), source, sessionId(null/UUID), createdAt(canonical UTC ISO timestamp)`.
- `kind=session` adds `measuredSeconds` and `creditedSeconds` safe integers >=0; sessionId=operationId; source=measured or user_adjusted; measured source requires credited=measured.
- `kind=manual_adjustment` has no extra fields; sessionId=null; source=manual_adjustment; previous and target differ.
- Exact operation key set, no unknown members. Max 10,000; 10,001 rejects. No synthetic operation for legacy opening balance. Sort taskId ASC then revision ASC. No gaps/duplicate revisions/broken previous→target chain. Exact replay of every field is no-op; same identity with any difference conflicts.
- Fixtures: FM-LEDGER-CHAIN-001, FM-LEDGER-REPLAY-001, FM-LEDGER-LIMIT-001.

## 4. Daily log

Source `validateDailyLog` 2788–2823; array validation 8357–8366.

| Field | Type / bound | Required/null | Disposition / fixture |
|---|---|---|---|
| date | valid YYYY-MM-DD | required; null/missing reject | unique per array; FM-DAILY-001 |
| control/execution/wellbeing | integer 1..5 | optional; null allowed | preserve; FM-DAILY-002 |
| energy | منخفض/متوسط/مرتفع | optional; null allowed | preserve; FM-DAILY-002 |
| distractions | integer >=0 | optional; null allowed | preserve; FM-DAILY-002 |
| bufferUsed | string | optional; null allowed by schema policy | preserve; FM-DAILY-002 |
| mentalTask/mentalNext | string | optional; null reject | preserve; FM-DAILY-002 |
| createdAt/updatedAt | finite numeric timestamp milliseconds | optional; null reject | preserve; FM-DAILY-002 |
| unknown member | — | forbidden | reject; FM-UNKNOWN-001 |

## 5. Focus session records: legacy V1 and V2

Source: `_validateFocusSessionRecordV2` 7792–7876, wrapper 7878–7898, raw loader 12757–12807.

**Legacy V1** (`recordVersion` absent):
- Required: durationSec finite >=0; startedAt and endedAt valid timestamps; mode pomodoro/stopwatch; phase work/short-break/long-break.
- Optional: id positive safe int; transactionId string length 8..160; taskId null or positive safe int; taskName null/string; completed boolean; clockAdjusted boolean.
- Time delta equals durationSec within baseline 2-second tolerance.
- Missing optional remains missing; do not create a synthetic V2 marker. Unknown fields reject.
- Fixture FM-SESSION-V1-001.

**V2** (`recordVersion=2`):
- Required: recordVersion, id, sessionId UUID, mode, phase, taskId, activeDurationMs safe int >=0, plannedDurationMs null or safe int >0 with mode constraints, durationSec=floor(activeDurationMs/1000), creditedSeconds safe int >=0, creditSource, outcome, clockSource, clockTrust, clockAdjusted boolean, startedAt, endedAt, completed boolean.
- Optional: transactionId string length 8..160; taskName null/string.
- Enums, timestamp ordering and cross-field requirements follow exact V2 validator lines 7792–7876. V2 IDs and sessionIds unique; unknown fields reject.
- Fixture FM-SESSION-V2-001.
- Do not use loader behavior that can return only valid subset while marking raw storage corrupt; invalid row rejects the staged backup.

## 6. Focus timer

Source builder 7900–7957, validator 7959–8000, outer export 8040–8050/8084–8085.

| Field | Type / bound | Presence and null rule |
|---|---|---|
| mode | pomodoro/stopwatch | required |
| phase | work/short-break/long-break | required |
| running | false | required; restore never auto-resumes |
| baseElapsed | safe integer >=0 | required |
| elapsedRemainderMs | integer 0..999 | required in Cloud v1 raw Lab schema; stricter than baseline validator, which permits absence |
| startedAt | null | required; no running anchor is carried |
| cyclePosition | integer 0..3 | required |
| taskId | null or positive safe int | key required; null alone means unlinked; positive must resolve to task ID |
| sessionStartAt | null or valid finite timestamp | required |
| awaitingConfirmation | boolean | required |
| pendingPhaseEndedAt | null or valid finite timestamp | required; awaitingConfirmation relationships validated |
| clockAdjusted | boolean | required in Cloud v1 raw Lab schema; stricter than baseline validator, which permits absence |
| pendingNotificationFinish | not portable | if non-null in live source, reject export; never silently omit |
| pendingStopwatchTransaction / pendingFocusCommit | internal pending writes | if unresolved, reject export; never serialize |
| nativeSessionToken / handledNotificationActionIds / native clock anchors / notification handles | platform-only | not portable; unresolved internal state still blocks export |

**Known baseline mismatch:** builder presently converts missing and dangling taskId to null and omits pendingNotificationFinish; old test expects omission. Gate 1B must reverse this behavior in Lab-only code and fixtures. No production source/test is changed here. Explicit null is the only valid unlinked value.

Cloud v1 inner backupFormatVersion 2 requires the timer object. Manual legacy JSON backupFormatVersion 1 missing the timer preserves the receiving device's current timer; this manual-import compatibility exception does not apply to Cloud v1.
Tests FM-TIMER-TASK-001, FM-TIMER-PENDING-001, FM-TIMER-LEGACY-001.

## 7. Projects, thoughts and mental inbox

**Projects** — `_loadProjects` 16708–16755, save 16777–16805; baseline validator only checks object shape and unique positive IDs at 8415–8427. The loader silently heals malformed/missing id, name, status and createdAt (16720–16741), so the Lab raw exporter must not treat these as optional:
- Required in the portable Lab record: id positive safe integer; name non-empty string; status one of the exact baseline `VALID_PROJECT_STATUS` values `active/completed/paused`; createdAt non-empty timestamp string. Missing or invalid values reject; no fallback/default is synthesized.
- Optional: description string; targetDate valid YYYY-MM-DD or empty string; updatedAt and completedAt timestamp string or null. Preserve missing/null exactly where permitted; reject wrong types. Do not invent a historical field that is not present.
- Any `_healed` member or record that needs the baseline loader's repair is rejected and surfaced for recovery; the recovered in-memory projection is never exported as if it were original data.
- Unknown project members reject. IDs unique; each task.projectId must resolve to an included project. Fixture FM-PROJECT-001.

**Thoughts** — `_loadThoughts` 16498–16541, `addThought` 16559–16567; the loader repairs bad/missing id, blank/non-string text and bad/missing createdAt (16523–16529):
- Required in the portable Lab record: id positive safe integer; text non-empty string; createdAt non-empty timestamp string. Missing or invalid values reject; do not synthesize identifiers, text or timestamps.
- Optional: updatedAt timestamp string or null. Preserve missing/null as represented; reject wrong types.
- Any `_healed` member or record requiring a loader repair rejects; never export reconstructed in-memory records.
- Unknown thought members reject; IDs unique. Fixture FM-THOUGHT-001.

**Mental inbox** — `_loadMentalInbox` 6043–6085; creation `addMentalItem` 6111–6124; validation 8369–8390.
- Required: id positive safe integer and unique; text non-empty string; createdAt string. Missing/invalid id, blank text or missing/invalid createdAt is repaired by the source loader, so the Lab raw exporter must reject instead of exporting a generated replacement.
- Optional: next string (creation path stores empty string when omitted); resolvedAt timestamp string or null; convertedTaskId positive safe integer or null. Preserve exact historical value and missing/null distinction.
- convertedTaskId may refer to a task deleted later; it is retained as historical audit reference, not required to resolve against the present task set.
- Any `_healed` marker, corrupt row or unknown member rejects export; do not repair/drop. Fixture FM-MENTAL-001.

## 8. Focus settings and notifications

**Focus settings** — `_loadFocusSettings` 10545–10558; getter 8107–8113.
- workMin integer 1..180, shortMin 1..60, longMin 1..120.
- Cloud object requires all three fields.
- Truly absent storage key may use initialized source defaults; present malformed JSON/object/field rejects. Do not reproduce old loader's silent ignore behavior in Lab.
- FM-FOCUS-SETTINGS-001.

**Notifications** — `_getNotificationsPref` 12057–12065.
- Portable projection exactly `{enabled:boolean}`; object and member required.
- Truly absent raw key may materialize baseline default enabled=true. Present malformed raw JSON or unknown member rejects; do not default a malformed present key.
- Notification IDs, permissions, alarms and native handles never portable.
- FM-NOTIFICATIONS-001.

## 9. Closed-schema and compatibility policy
- No unknown-field pass-through at any object depth. Unknown historical field => reject staged export/import with JSON path; preserve original bytes for diagnosis; never drop or auto-heal.
- Missing optional properties stay missing. Missing required rejects. Null is accepted only in table rows that explicitly permit it. [] differs from missing/null.
- Manual JSON legacy behavior is not modified by this design-only PR. Cloud v1 is the stricter versioned envelope.
- Every new allowed field requires source mapping, version decision and fixture before freeze.

## 10. Gate 1B test matrix (design only; all NOT RUN)
FM-ROOT-001; FM-SETTINGS-001; FM-TASK-ID-001; FM-TASK-BASE-001; FM-TASK-CREATED-001; FM-TASK-CREDIT-001; FM-TASK-HISTORY-001; FM-TASK-OPTIONAL-001; FM-TASK-CHECKLIST-001; FM-TASK-RECURRENCE-001; FM-TASK-TAGS-001; FM-REL-001; FM-DAILY-001/002; FM-LEDGER-CHAIN/REPLAY/LIMIT-001; FM-SESSION-V1/V2-001; FM-TIMER-TASK/PENDING/LEGACY-001; FM-PROJECT-001; FM-THOUGHT-001; FM-MENTAL-001; FM-FOCUS-SETTINGS-001; FM-NOTIFICATIONS-001; FM-UNKNOWN-001; FM-UTF8-001.
No test results are claimed in Gate 1A.


## Workstream B raw-storage audit — 2026-12-08
**Source baseline:** 38cf30d97056f667ebc2e9d7b64fb2934ad74044; source blob index.html 358bada875b2c2d18cc349ebfd05b41689d2d076. This section distinguishes observed source behaviour from stricter Cloud v1 Lab rules. It does not assert that the source application's existing exporter is already strict enough.

### 1. Raw presence vocabulary

| State | Exact meaning | Cloud v1 Lab handling |
|---|---|---|
| ABSENT | localStorage.getItem(key) returns null; the key is not present | May use a documented first-install/source-version default only for keys explicitly marked below; otherwise preserve ABSENT or reject if required |
| EMPTY | The key exists and its raw value is the zero-length string | Present data, not ABSENT; reject unless the specific field schema explicitly accepts empty string |
| NULL | The raw key exists and contains JSON text that parses to JSON null, or an object member exists with JSON null | Distinct from ABSENT and EMPTY; accept only where the specific field explicitly allows null; otherwise reject |
| VALUE | A present raw string parses to the expected root type and passes every field and relationship rule | Preserve exact raw value / exact parsed semantics as specified |
| INVALID | Malformed JSON, wrong root type, duplicate keys, unsupported encoding, unknown field, bad type/range, broken reference or invalid cross-field relation | Reject the staged export; preserve raw source bytes and do not heal, filter or default |
| READ_ERROR | The raw key could not be read (security/I/O/provider error) | No snapshot; keep writer gate closed and retry or recover. Never convert to ABSENT |

Within an object, missing property, explicit null, empty string and invalid value remain separate as well. A missing optional property stays missing. A present empty string is accepted only where explicitly stated (notably tasks.plannedTime, project.targetDate and mentalInbox.next). A JSON text value "null" is not an absent localStorage key.

### 2. Exact eight-key raw storage matrix

| # | Actual storage key | Raw source / type | ABSENT | EMPTY / JSON NULL | VALUE and validation | Export rule / fixture |
|---|---|---|---|---|---|---|
| 1 | timeTasksApp_v1 | Main application JSON object; contains settings, tasks, dailyLogs and creditOperations | May use buildEmptyV2 only for a clean first-install case with no other storage evidence; in all other cases, required source missing -> reject/recovery | EMPTY must reject even though current exporter treats a falsy Main string as buildEmptyV2. Raw JSON null, array, primitive or malformed JSON rejects | Root object; tasks array and dailyLogs array required; settings is an object for Cloud v1; task/date/credit rules below; creditOperations is a member of this object, not a ninth key | Read raw Main once, preserve exact raw snapshot, parse strict, validate all rows and cross-references. Never use data.settings || {} for a present invalid value. FM-ROOT-001, FM-MAIN-PRESENCE-001 |
| 2 | timeTasksApp_projects_v1 | JSON array of project records | ABSENT may project to [] | EMPTY is not ABSENT and rejects in Lab; JSON null or non-array rejects | [] or array of strict project objects; id positive safe integer, name non-empty string, status active/completed/paused, createdAt non-empty timestamp string; optional description string, targetDate date or "", updatedAt/completedAt timestamp or null | Validate raw before loader/cache healing; any record requiring loader repair or carrying _healed rejects. projectId on a task must resolve here because deleteProject explicitly detaches linked tasks before deletion. FM-PROJECT-001, FM-PRESENCE-001 |
| 3 | timeTasksApp_thoughts_v1 | JSON array of thought records | ABSENT may project to [] | EMPTY rejects in Lab; JSON null or non-array rejects | [] or strict records: positive safe unique id, non-empty text, non-empty createdAt timestamp string; optional updatedAt timestamp or null | Do not export _loadThoughts repaired projection. Invalid row rejects whole export. FM-THOUGHT-001, FM-PRESENCE-001 |
| 4 | timeTasksApp_mentalInbox | JSON array of inbox records | ABSENT may project to [] | EMPTY rejects in Lab; JSON null or non-array rejects | [] or strict records: positive safe unique id, non-empty text, createdAt string; optional next string (empty allowed), resolvedAt timestamp/null, convertedTaskId positive safe integer/null | Do not export _loadMentalInbox repaired projection. convertedTaskId may remain a historical reference to a task later deleted. FM-MENTAL-001, FM-PRESENCE-001 |
| 5 | timeTasksApp_focusSessions | JSON array of legacy V1 / V2 session records | ABSENT may project to [] | EMPTY is invalid JSON and rejects; JSON null/non-array rejects | [] or array where every row passes its versioned record validator, uniqueness checks and 500-record bound | Validate raw array, never only the valid subset returned by _loadSessions. Existing loader can preserve corrupt raw bytes but returns a filtered valid projection; Lab exporter must reject if any row is invalid. FM-SESSION-V1-001, FM-SESSION-V2-001, FM-PRESENCE-001 |
| 6 | timeTasksApp_focusTimer | JSON timer object; if key is truly ABSENT, source export currently falls back to in-memory _focusTimer | ABSENT may use only the exact initialized source default timer object, after validating every required member; record this as an explicit source-default projection, never use defaults for present bad raw data | EMPTY rejects; textual JSON null, array, primitive or malformed JSON rejects | Full raw timer schema: mode/phase enums; running boolean; baseElapsed safe integer >=0; elapsedRemainderMs integer 0..999; cyclePosition 0..3; explicit taskId null or positive safe integer resolving to a task; explicit sessionStartAt null/finite timestamp; awaitingConfirmation boolean; pendingPhaseEndedAt null/finite timestamp; clockAdjusted boolean; validate running/confirmation cross-fields | Validate raw object before calling _buildFocusTimerBackupSnapshot. A missing/dangling taskId or absent/malformed required field is not silently replaced by null/false/0. Reject non-null pendingNotificationFinish, pendingStopwatchTransaction or pendingFocusCommit. Only then create paused portable projection. FM-TIMER-RAW-001, FM-TIMER-PORTABLE-001 |
| 7 | timeTasksApp_focusSettings | JSON object of workMin/shortMin/longMin | ABSENT may materialize exact source defaults 25/5/15 and must label this default projection | EMPTY rejects; JSON null, primitive, malformed JSON or partial/invalid present object rejects in Lab | Object with all three fields required: workMin integer 1..180, shortMin 1..60, longMin 1..120 | Current _loadFocusSettings catches malformed JSON and applies each valid field independently while retaining defaults for others. Lab reads raw and must not silently reproduce this partial/fallback behaviour. FM-FOCUS-SETTINGS-001, FM-PRESENCE-001 |
| 8 | timeTasksApp_notifications | JSON object | ABSENT may materialize documented source default {enabled:true} | EMPTY rejects; JSON null, primitive or malformed JSON rejects | Cloud projection exactly {enabled:boolean}; unknown members reject | Current _getNotificationsPref defaults to enabled=true for missing, malformed, non-object and values other than false. Lab accepts default only for genuine ABSENT, and requires present enabled to be boolean. FM-NOTIFICATIONS-001, FM-PRESENCE-001 |

All eight raw keys must be read successfully before Fresh Install or export classification. Any READ_ERROR prevents the fresh-install conjunction. The current source loader uses truthiness for some secondary keys; the Cloud v1 raw exporter must not.

### 3. Main / task corrections against source

These source rules supersede the conflicting rows above:
- tasks.createdAt: required in current validateV2 task records; numeric, finite and >0 (source index.html validateV2 around 3225–3240). It is not optional for this Cloud v1 current-storage map. FM-TASK-CREATED-001 must accept a valid positive finite timestamp and reject absent, null, zero, negative, NaN/Infinity or wrong type.
- tasks.status: current stored V2 statuses are pending/done/cancelled (VALID_STATUS near source line 1493). validateV2 rejects partial. The older manual backup validator admits partial, and the import path calls _healTaskArray before persisting newData; partial is converted to pending. Therefore Cloud v1 from current raw storage allows only pending/done/cancelled. A legacy manual-import fixture may feed partial, but must assert the explicit pre-persistence normalization to pending; never store partial as a current-state value. FM-TASK-STATUS-001.
- tasks.plannedTime: isValidLocalTime explicitly accepts exactly the empty string, which is used by quickAdd for an unscheduled task. Allow "" or a valid HH:mm value. Reject null, missing, malformed or non-empty out-of-range times. FM-TASK-TIME-001.
- tasks._sourceTaskId: source validation requires a positive integer when non-null but does not require the source task to exist. deleteTask removes a task without cascading deletion to generated children; recurring root resolution detects a missing/cyclic source and stops further generation. Preserve a positive orphan source ID as historical, non-runnable recurrence lineage; do not reject solely because the root no longer exists. Explicit null remains distinct. FM-TASK-SOURCE-001.
- tasks.projectId: keep the resolution requirement. deleteProject explicitly detaches linked tasks by setting projectId=null before deleting the project, so a present numeric projectId in a valid export should resolve to a project in that same export. This is a source-backed “no change”. FM-REL-001.

### 4. FocusTimer raw validation versus portable projection

The source _buildFocusTimerBackupSnapshot currently performs these transformations:
- converts a dangling or missing taskId to null;
- converts missing sessionStartAt and pendingPhaseEndedAt to null;
- coerces running, awaitingConfirmation and clockAdjusted to true only when the source value is exactly true (otherwise false);
- substitutes 0 for an invalid/missing elapsedRemainderMs (and invalid anchor remainder);
- sets running=false and startedAt=null in the portable snapshot, and calculates portable elapsed when a validated running timer is captured;
- does not copy pendingNotificationFinish into the portable snapshot. buildBackupObject rejects pendingStopwatchTransaction and pendingFocusCommit, but does not explicitly reject a non-null pendingNotificationFinish before projection.

Cloud v1 Lab must therefore use two distinct phases:

**Phase A — raw-source validation (no defaults, filtering or mutation):**
1. Read the exact raw value for timeTasksApp_focusTimer. If present, parse strict JSON and retain the raw string for evidence.
2. Require exact primitive types and required-field presence: running, awaitingConfirmation and clockAdjusted must be booleans; baseElapsed a safe nonnegative integer; elapsedRemainderMs integer 0..999; cyclePosition integer 0..3; taskId explicitly null or positive safe task ID that resolves; sessionStartAt explicitly null or valid finite timestamp; pendingPhaseEndedAt explicitly null or valid finite timestamp; mode and phase allowed; enforce relationships such as awaitingConfirmation requiring Pomodoro and valid ordered session/phase timestamps.
3. If a required field is absent, null where not allowed, malformed or out of range, reject the entire export and preserve the original raw bytes. Do not call _buildFocusTimerBackupSnapshot first.
4. Reject unresolved pendingStopwatchTransaction and pendingFocusCommit. Reject non-null pendingNotificationFinish. Reject unknown transient fields that could represent a pending action until explicitly mapped.
5. Truly ABSENT storage may use only the exact initialized source default object, version-tagged as a source default and validated with the same strict schema. This is not permission to default an existing malformed or empty key.

**Phase B — intentional portable transformation (only after Phase A passes):**
- Calculate elapsed time from the validated source state using the same defined capture time and validated remainder.
- Set portable running=false and startedAt=null so restore never auto-resumes the previous stopwatch/pomodoro anchor.
- Preserve validated mode, phase, elapsed seconds/remainder, cyclePosition, taskId, sessionStartAt, awaitingConfirmation, pendingPhaseEndedAt and clockAdjusted. Any pause/phase-boundary adjustment must be explicit and covered by a versioned rule.
- Do not turn a dangling task reference into an unlinked timer. Do not replace missing required fields with null/false/zero. Do not discard non-null pendingNotificationFinish.
- Validate the resulting portable record again before envelope creation.

Strict Cloud v1 requirements for elapsedRemainderMs and clockAdjusted are intentionally stricter than the baseline validator, which currently permits them to be absent. Label this as a new Lab version policy, not as a claim that the old validator already requires them.

### 5. Source/default compatibility matrix

| Key / member | Current source behaviour observed | Cloud v1 Lab rule |
|---|---|---|
| Main raw key absent | builder substitutes buildEmptyV2 | Allow only when clean install is independently established or a versioned empty-install migration is recorded |
| Main raw key empty | falsy raw value also selects buildEmptyV2 | Reject EMPTY as distinct present data |
| settings member absent/null | builder uses data.settings || {} | Require object in Cloud v1; only source-version migration may materialize defaults for true absence |
| projects/thoughts/mentalInbox empty raw string | source loaders use if (!raw) return [] | Reject EMPTY; only getItem()==null means ABSENT |
| focusSessions absent | _loadSessions returns [] | Allow [] only for true ABSENT |
| focusSessions corrupt row | loader preserves raw and returns only valid rows while setting recovery flag | Reject entire Cloud export; never export filtered subset |
| focusTimer absent | builder uses initialized in-memory _focusTimer | Permit only exact versioned default projection; validate it |
| focusTimer present malformed | builder JSON parse rejects malformed raw | Reject, preserve raw |
| focusSettings malformed / partial | source silently catches/keeps defaults and applies valid fields independently | Reject present invalid/partial object |
| notifications malformed / non-object | source returns {enabled:true} | Reject present invalid; default only for ABSENT |

### 6. New Workstream B / Field Map synthetic fixtures

| Fixture ID | Input | Expected result |
|---|---|---|
| FM-PRESENCE-001 | For each of the eight keys: ABSENT, EMPTY, raw JSON null, valid empty array/object, malformed JSON and read error | Exact state distinction; only documented ABSENT defaults allowed; all invalid present values reject |
| FM-MAIN-PRESENCE-001 | Main absent vs empty string vs JSON null vs object missing tasks/dailyLogs vs valid empty arrays | Only clean-install/recorded legacy absence may default; other cases reject |
| FM-TASK-CREATED-001 | createdAt absent, null, "", 0, -1, string, finite positive number, Infinity/NaN | Only finite positive number passes current-storage Cloud v1 |
| FM-TASK-STATUS-001 | pending, done, cancelled, partial in current raw; partial in legacy manual import | Three current values pass; partial raw fails; legacy input normalized to pending before storage and explicitly recorded |
| FM-TASK-TIME-001 | plannedTime "", 09:05, 24:00, 12:60, null, absent | "" and valid HH:mm pass; other cases reject |
| FM-TASK-SOURCE-001 | _sourceTaskId null, valid root, positive orphan, 0, negative, float, cycle | Null/positive IDs including orphan preserved; invalid scalar rejected; cycle/missing root never generates a new series |
| FM-TIMER-RAW-001 | Every timer required field absent/null/wrong type/out of range; dangling taskId; pendingNotificationFinish non-null | Export rejected before projection; original raw preserved; no defaults/filtering |
| FM-TIMER-PORTABLE-001 | Fully valid running and paused timers | Running becomes paused with elapsed captured and startedAt=null; other validated fields retained; no unexpected null/false/zero substitution |
| FM-FOCUS-SETTINGS-001 | Absent, empty, JSON null, malformed, partial, fully valid boundary values | Only true absence may use documented 25/5/15 defaults; invalid present data rejects |
| FM-NOTIFICATIONS-001 | Absent, empty, null, malformed, enabled true/false, enabled missing/string | Only absent defaults true; present requires boolean enabled |

Fixtures above are test designs, NOT RUN. No Gate 1B implementation or execution result is claimed.


## Workstream A parser resource limits — proposed, not normative or tested

The following values are a **candidate resource policy only**. They are not current source-validator behaviour, are not implemented in Node/Kotlin, and must not be treated as required Cloud Envelope v1 limits until coordinator approval of an exact package SHA.

| Raw parser resource | Proposed maximum | Boundary |
|---|---:|---|
| JSON nesting depth (root = 1) | 16 | 16 accept / 17 reject |
| Members per ordinary object | 64 | 64 accept / 65 reject; `settings.lastRecurringDates` exception: 500 keys |
| Property-name UTF-8 bytes | 64 | 64 accept / 65 reject |
| Generic string-value UTF-8 bytes | 8,192 | 8,192 accept / 8,193 reject; smaller path cap overrides |
| Aggregate UTF-8 bytes of keys and string values | 6 MiB | exact accept / +1 reject |
| Object instances | 40,000 | exact accept / +1 reject |
| Total object members | 250,000 | exact accept / +1 reject |
| Total array elements | 70,000 | exact accept / +1 reject |
| String values | 100,000 | exact accept / +1 reject |
| JSON number-token ASCII bytes | 64 | 64 accept / 65 reject before conversion |

| Payload path / collection | Proposed maximum | Encoding / classification |
|---|---:|---|
| tasks | 10,000 | New collection policy |
| dailyLogs | 3,650 | New retention policy; requires product approval |
| creditOperations | 10,000 | Existing contract maximum |
| focusSessions | 500 | Source maximum already recorded above |
| projects / thoughts / mentalInbox | 10,000 each | New collection policy |
| tasks.checklist | 32 items per task | New policy |
| tasks.checklist[*].text | 1,024 | UTF-8 bytes; new policy |
| projects.name | 200 | UTF-16 code units; candidate UI bound |
| projects.description | 1,000 | UTF-16 code units; new policy |
| thoughts.text | 2,000 | UTF-16 code units; fixture boundary |
| mentalInbox.text / next | 500 each | UTF-16 code units; fixture boundary |
| dailyLogs.bufferUsed / mentalTask / mentalNext | 4,096 each | UTF-8 bytes; new policy |
| focusSessions[*].taskName | 4,096 | UTF-8 bytes; new policy |

Existing source-backed/previously specified limits remain distinct: creditOperations 10,000; focusSessions 500; lastRecurringDates 500 keys; tasks.name 4,096 UTF-8 bytes; tags 64 per task and 128 UTF-8 bytes per tag. The complete proposal, global budget interactions and analytical memory estimate are in `RESTORE-LAB-PARSER-RESOURCE-LIMITS-PROPOSAL-2026-12-08.md`.

The boundary matrix has exactly 64 limit / limit+1 cases. **All 64 are NOT RUN**; the parser implementation, Node heap/RSS and Android memory measurements are also NOT RUN. UTF-8 byte limits and UTF-16 code-unit limits are not interchangeable. No proposal in this section is an implementation or measured performance claim.
