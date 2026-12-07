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
| status | pending/done/cancelled/partial | required; null reject | both; preserve | FM-TASK-BASE-001 |
| expected | finite nonnegative number | required; null reject | both; preserve numeric value; domain-specific integer policy only where specified | FM-TASK-BASE-001 |
| actual | finite nonnegative number or null | required; null explicitly allowed | both; preserve | FM-TASK-BASE-001 |
| plannedDate | valid YYYY-MM-DD | required; null reject | both; preserve | FM-TASK-BASE-001 |
| plannedTime | valid HH:mm | required; null/missing/empty string reject by baseline validator | both; preserve exact valid time | FM-TASK-BASE-001 |
| completedAt | valid source datetime or null | required; null allowed; missing reject | both; non-done task with non-null value rejects | FM-TASK-BASE-001 |
| createdAt | safe integer timestamp milliseconds | optional; null reject | historical optional, preserve if present | FM-TASK-CREATED-001 |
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
| _sourceTaskId | positive safe integer or null | optional; null allowed | if numeric must resolve to source task; preserve | FM-TASK-RECURRENCE-001 |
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
| elapsedRemainderMs | integer 0..999 | required in Cloud v1 |
| startedAt | null | required; no running anchor is carried |
| cyclePosition | integer 0..3 | required |
| taskId | null or positive safe int | key required; null alone means unlinked; positive must resolve to task ID |
| sessionStartAt | null or valid finite timestamp | required |
| awaitingConfirmation | boolean | required |
| pendingPhaseEndedAt | null or valid finite timestamp | required; awaitingConfirmation relationships validated |
| clockAdjusted | boolean | required |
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
