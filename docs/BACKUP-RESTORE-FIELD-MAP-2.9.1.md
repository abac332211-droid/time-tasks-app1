# Field-to-Source Map — Restore Lab / Cloud Envelope v1

- الحالة: Gate 1A specification draft؛ ليس allowlist تنفيذية معتمدة.
- مصدر الجرد: SHA 38cf30d97056f667ebc2e9d7b64fb2934ad74044، وبالأساس index.html عند هذا الـSHA.
- لا تُقرأ أو تُكتب بيانات مستخدم حقيقية. الأمثلة fixtures اصطناعية.
- قاعدة السلامة: لا يوجد opaque pass-through. لا يُسقط أي حقل مجهول أو legacy بصمت. أي حقل غير مدرج هنا يجعل السجل/التصدير REJECT + PRESERVE SOURCE؛ يضاف فقط بعد مراجعة مصدره وfixture مستقل.

## 1. حدود المجموعات ومفاتيح المصدر

| Cloud data path | Storage key في baseline | منشئ Snapshot / القراءة | شرط Cloud v1 |
|---|---|---|---|
| settings، tasks، dailyLogs، creditOperations | timeTasksApp_v1 (STORAGE_KEY) | buildBackupObject() line 8002؛ buildEmptyV2() line 3346؛ validateBackup() line 8240 | الكائن/المصفوفات المطلوبة موجودة صراحةً؛ لا fallback لبيانات الجهاز المستورد إليه |
| projects | timeTasksApp_projects_v1 (PROJECTS_KEY) | _loadProjects() line 16708؛ saveProject() line 16780؛ _saveProjects() line 16757 | مصفوفة؛ السجلات المعروفة فقط |
| thoughts | timeTasksApp_thoughts_v1 (THOUGHTS_KEY) | _loadThoughts() line 16498؛ addThought() line 16559 | مصفوفة؛ السجلات المعروفة فقط |
| mentalInbox | timeTasksApp_mentalInbox (MENTAL_INBOX_KEY) | _loadMentalInbox() line 6043؛ addMentalItem() line 6111؛ archiveMentalItem() line 6134 | مصفوفة؛ السجلات المعروفة فقط |
| focusSessions | timeTasksApp_focusSessions (FOCUS_SESSIONS_KEY) | _loadSessions()؛ _logSession() line 12875؛ _validateFocusSessionRecord() line 7792 وما بعدها | مصفوفة؛ تحفظ V1 التاريخية وV2 |
| focusTimer | timeTasksApp_focusTimer (FOCUS_TIMER_KEY) | _saveFocusTimer() line 11537؛ _buildFocusTimerBackupSnapshot() line 7900؛ _validateFocusTimerBackupSnapshot() line 7959 | كائن مطلوب؛ projection محمول ضيق فقط |
| focusSettings | timeTasksApp_focusSettings (FOCUS_SETTINGS_KEY) | _getFocusSettingsSnapshot() line 8107 | كائن مطلوب؛ ثلاث قيم مدة فقط |
| notifications | timeTasksApp_notifications (NOTIFICATIONS_KEY) | _getNotificationsPref() line 12057 | كائن مطلوب؛ enabled فقط |

في baseline، buildBackupObject() يحوّل غياب مفتاح قائمة ثانوية إلى [] لأغراض JSON backup القديم. هذا السلوك ليس قاعدة Cloud v1: الغياب أو null لأي مجموعة مطلوبة أدناه يرفض؛ [] تعني أن المصدر أكد عدم وجود سجلات فقط. لا تُملأ المجموعة من الجهاز B.

## 2. غلاف النسخة والحمولة

هذه حقول بروتوكول Cloud، وليست حقول تخزين مستخدم في STORAGE_KEY:

| المسار | النوع / الحدود | الوجود وnull | مصدر / قرار |
|---|---|---|---|
| envelope.format | string ثابت com.abac332211.timetasks.android-cloud-backup | required؛ null يرفض | Cloud contract |
| envelope.envelopeVersion | integer = 1 | required | Cloud contract |
| envelope.kdf | object allowlist محددة في ADR | required؛ unknown key يرفض | لا تُقبل معلمات KDF من اختيار الملف |
| envelope.cipher | object AES-256-GCM؛ nonce=12 bytes؛ tagLengthBits=128 | required | لا unknown fields |
| envelope.ciphertext | standard Base64 لـciphertext||tag | required؛ empty يرفض | النص لا يُعامل على أنه plaintext |
| envelope.ciphertextSha256 | lowercase hex، 64 chars | required | integrity precheck فقط |
| payload.payloadSchemaVersion | integer = 1 | required | protocol |
| payload.backupId | UUID | required | protocol identity |
| payload.createdAt | UTC ISO-8601 milliseconds | required | protocol audit |
| payload.appVersion | string محدد الطول في schema | required | source app version |
| payload.storageSchemaVersion | integer = 2 | required | V2 source schema |
| payload.source | string ثابت android-cloud-backup | required | protocol |
| payload.payloadSha256 | lowercase hex، 64 chars | required | SHA-256 لـJCS(payload دون هذا العضو) |
| payload.backup | object | required | projection محددة من backup الحالي |
| backup.backupFormatVersion | integer = 2 في Cloud v1 | required | BACKUP_FORMAT_VERSION |
| backup.exportedAt | local date-time string حسب المصدر الحالي؛ Cloud v1 يثبّت تمثيلاً واحداً | required | localDateTimeString() |
| backup.appVersion | string | required | APP_VERSION |
| backup.schemaVersion | integer = 2 | required | CURRENT_SCHEMA_VERSION |
| backup.data | object بالمجموعات أدناه | required | buildBackupObject() |

createdByVersion داخل main storage ليس من حقول backup.data الحالية؛ لا تنقله تلقائياً. حقول import/restore في التخزين المحلي لا تصبح حقولاً في payload.

## 3. Main record: settings

المصدر: buildEmptyV2() line 3346؛ validateV2() line 3197؛ validateBackup() line 8240؛ _validateLastRecurringDates() line 2825 تقريباً.

| field | type / rule | required/optional؛ missing vs null | class / fixture |
|---|---|---|---|
| settings | object غير مصفوفة | required في Cloud v1؛ null/missing يرفض | portable؛ FM-SET-01 |
| operationalDayStart | integer 0..23 | optional legacy؛ missing يبقى missing؛ null يرفض | legacy + V2؛ FM-SET-02 |
| firstUseDate | calendar date YYYY-MM-DD | optional؛ missing يبقى missing؛ null مسموح | legacy + V2؛ FM-SET-03 |
| darkMode | boolean | optional؛ missing محفوظ؛ null يرفض | legacy؛ FM-SET-04 |
| themeMode | system / light / dark | optional؛ missing محفوظ؛ null يرفض | V2؛ FM-SET-05 |
| lastTaskId | integer ≥0؛ Cloud v1 يفرض safe integer | optional؛ missing محفوظ؛ null يرفض | portable allocation watermark؛ FM-SET-06 |
| lastRecurringDates | object map ≤500 entries؛ كل value calendar date؛ المفاتيح لا تكون __proto__ أو constructor أو prototype | optional؛ missing محفوظ؛ null مقبول كمكافئ legacy غير المهيأ؛ object فارغ صالح | portable recurrence history؛ FM-SET-07 |

أي مفتاح إضافي داخل settings يرفض إلى أن يضاف إلى خريطة versioned وfixture. لا ينقل createdByVersion على أنه settings.

## 4. Task record

المصدر: constructors عند tasks.push في index.html lines 7190 و7432 و17069؛ recurring constructor line 2714 تقريباً؛ validateV2() line 3197؛ validateBackup() line 8240؛ _validateTaskCreditFields() line 2840 تقريباً.

| field | type / range | required/optional؛ missing vs null | legacy / portable / fixture |
|---|---|---|---|
| id | safe integer >0؛ unique within tasks | required؛ null/missing يرفض | portable identity؛ FM-TASK-01 |
| name | non-empty string | required؛ null/missing يرفض | portable content؛ لا يوجد حد موحد مؤكد في validator؛ حد كل constructor غير موحد، لذلك الحد العام قرار مفتوح؛ FM-TASK-02 |
| type | string member of VALID_TYPES = [معرفية، إدارية، إبداعية، اجتماعية] | required | portable enum؛ FM-TASK-03 |
| status | member of VALID_STATUS، مع legacy partial المقبول في validateBackup | required | preserve raw historical value; تحويل partial إلى pending migration منفصل لا تعديل أثناء parse؛ FM-TASK-04 |
| expected | finite number ≥0؛ ليس بالضرورة integer | required | planned duration in legacy unit (minutes)؛ FM-TASK-05 |
| actual | finite number ≥0 أو null | required في backup V2 الحالي؛ null يعني لا رصيد دقائق قديم | legacy display value; مع V2 يجب أن يطابق floor(actualSeconds/60)؛ FM-TASK-06 |
| plannedDate | valid calendar date string | required | portable schedule؛ FM-TASK-07 |
| plannedTime | valid local time string | required؛ empty string صالح في constructors للمهام السريعة | portable schedule؛ FM-TASK-08 |
| completedAt | valid local datetime string أو null | required؛ null صريح لمهمة غير منجزة؛ missing يرفض في strict v1 | portable audit؛ non-done + non-null يرفض؛ FM-TASK-09 |
| createdAt | positive finite epoch milliseconds number | optional for historical records in backup validator; if absent, preserve absence; null/type mismatch rejects | portable audit؛ constructors use Date.now()؛ FM-TASK-10 |
| projectId | positive safe integer or null | optional؛ missing = historical field not present؛ null = explicitly unassigned | portable relation؛ if numeric, project must exist in included projects؛ FM-TASK-11 |
| priority | urgent / high / low or null | optional؛ missing differs from null | portable user preference؛ FM-TASK-12 |
| recurrence | daily / weekdays / weekly / monthly or null | optional؛ missing differs from null | portable scheduling rule؛ FM-TASK-13 |
| checklist | array of {text:string, done:boolean} or null | optional؛ missing differs from null؛ array order preserved | portable task subrecords؛ لا يوجد source count/text limit في validator؛ strict v1 bounds ما زالت قراراً مفتوحاً؛ FM-TASK-14 |
| checklist[].text | string | required when checklist item exists؛ null/missing يرفض | portable؛ no source maximum found؛ FM-TASK-14A |
| checklist[].done | boolean | required؛ null/missing يرفض | portable؛ FM-TASK-14B |
| _recurringGenerated | boolean | optional؛ missing != false؛ null يرفض | portable historical recurrence provenance؛ whitelist صريح؛ FM-TASK-15 |
| _sourceTaskId | positive safe integer or null | optional؛ missing != null؛ null means no source task | portable recurrence provenance؛ لا يشترط وجود المهمة الأصلية لأنها قد حذفت؛ FM-TASK-16 |
| lastStopwatchTransactionId | string length 8..160 | optional؛ missing != null؛ null means no legacy transaction marker | portable historical de-dup marker؛ ليس Android/native session token؛ FM-TASK-17 |
| actualSeconds | null or safe integer 0..MAX_SAFE_INTEGER | V2-only؛ absent with all other credit metadata = legacy task؛ if any credit metadata exists, all four metadata fields required | portable seconds ledger projection؛ FM-TASK-18 |
| creditRevision | safe integer 0..MAX_SAFE_INTEGER | V2-only؛ required together with the other credit fields | 0 means no Ledger operation؛ FM-TASK-18 |
| creditSchemaVersion | integer =1 | V2-only؛ required together | FM-TASK-18 |
| lastCreditOperationId | valid UUID or null | V2-only؛ required together؛ revision 0 iff null | V2 identity؛ FM-TASK-18 |

Legacy/V2 rule: a task with all four Ledger metadata members absent is legacy. Do not synthesize operation records or force an opening balance into creditOperations. A V2 task with any one of these members must have all four and pass _validateTaskCreditFields(). actualSeconds=null is valid only when actual=null. For non-null seconds, actual=floor(actualSeconds/60).

lastStopwatchTransactionId and focusSessions[].transactionId are persistent legacy transaction identity. They must not be confused with nativeSessionToken or notification action IDs, which are excluded.

## 5. Daily log record

المصدر: getOrCreateTodayLog() line 5802؛ validateDailyLog() line 2788؛ persistDailyLog() line 5837 تقريباً.

| field | type / range | presence / null | fixture |
|---|---|---|---|
| date | valid YYYY-MM-DD | required؛ null/missing rejects | FM-DAY-01 |
| control | integer 1..5 or null | optional؛ missing or null means unrecorded؛ preserve distinction | FM-DAY-02 |
| execution | integer 1..5 or null | optional؛ missing/null distinct | FM-DAY-03 |
| wellbeing | integer 1..5 or null | optional؛ missing/null distinct | FM-DAY-04 |
| energy | string member of VALID_ENERGY = [منخفض، متوسط، مرتفع] or null | optional؛ missing/null distinct | FM-DAY-05 |
| distractions | non-negative integer or null | optional؛ missing/null distinct؛ Cloud v1 safe integer cap | FM-DAY-06 |
| bufferUsed | string or null | optional؛ missing/null distinct | FM-DAY-07 |
| mentalTask | string | optional؛ missing differs from empty string | FM-DAY-08 |
| mentalNext | string | optional؛ missing differs from empty string | FM-DAY-09 |
| createdAt | finite epoch milliseconds number | optional legacy؛ null rejects | FM-DAY-10 |
| updatedAt | finite epoch milliseconds number | optional legacy؛ null rejects | FM-DAY-11 |

Unknown daily-log keys reject. Ratings outside 1..5, negative/fractional distractions, invalid date, and non-finite timestamps reject.

## 6. Credit operation record (append-only)

المصدر: _validateCreditOperationRecord() line 2868؛ _validateCreditOperationLedger() line 3060؛ _validateTaskCreditFields().

| field | type / range | required/null | fixture |
|---|---|---|---|
| recordVersion | integer =1 | required؛ null rejects | FM-LEDGER-01 |
| operationId | UUID | required؛ null rejects | FM-LEDGER-02 |
| kind | session or manual_adjustment | required | FM-LEDGER-03 |
| taskId | safe integer >0 | required؛ may refer to deleted task because history remains append-only | FM-LEDGER-04 |
| revision | safe integer 1..MAX_SAFE_INTEGER | required؛ contiguous per task | FM-LEDGER-05 |
| previousSeconds | null or safe integer ≥0 | required؛ null only for absent opening balance on first revision؛ zero is distinct | FM-LEDGER-06 |
| targetSeconds | null or safe integer ≥0 | required؛ exact after-state, no inference | FM-LEDGER-07 |
| source | measured, user_adjusted, or manual_adjustment with kind-specific restriction | required | FM-LEDGER-08 |
| sessionId | UUID for session (must equal operationId); null for manual_adjustment | required؛ null only for manual adjustment | FM-LEDGER-09 |
| createdAt | strict UTC ISO string with millisecond canonical round-trip | required | FM-LEDGER-10 |
| measuredSeconds | safe integer ≥0 | required only for kind=session؛ forbidden otherwise | FM-LEDGER-11 |
| creditedSeconds | safe integer ≥0 | required only for kind=session؛ forbidden otherwise | FM-LEDGER-12 |

Array-level invariants: ≤10,000 records; no duplicate operationId/session ID; per-task revisions start at 1 with no gaps and no duplicates; after revision 1, previousSeconds equals prior targetSeconds; deterministic array order taskId ASC, revision ASC; createdAt never resolves order. Exact replay with every field identical is a no-op; same identity with any changed field is conflict. No truncation or pruning. A task deleted after its Ledger history does not erase that history.

## 7. Focus session history — Legacy V1 and V2

المصدر: _logSession() line 12875؛ _validateFocusSessionRecordV2() line 7792؛ _validateFocusSessionRecord() immediately following it؛ FOCUS_MAX_SESSIONS=500. The storage loader detects more than 500 rows, preserves the original raw storage snapshot and sets recovery-required; its in-memory display list is clipped to the most recent 500 only under that corruption/read-only path. Cloud v1 must refuse more than 500 without trimming the export.

### V1 / legacy (no recordVersion)

| field | type / range | presence / null | fixture |
|---|---|---|---|
| recordVersion | absent | must remain absent for legacy V1؛ any present value other than 2 rejects | FM-SESSION-V1-01 |
| id | safe integer >0 | optional in validator؛ if present unique | FM-SESSION-V1-02 |
| transactionId | string length 8..160 | optional؛ missing differs from null؛ preserve historical dedupe marker | FM-SESSION-V1-03 |
| durationSec | finite number ≥0 | required | FM-SESSION-V1-04 |
| startedAt, endedAt | strict ISO timestamps with timezone | required, non-null؛ end≥start؛ delta within 2s of durationSec | FM-SESSION-V1-05 |
| mode | pomodoro or stopwatch | required | FM-SESSION-V1-06 |
| phase | work, short-break, long-break | required | FM-SESSION-V1-07 |
| taskId | positive safe integer or null | optional in legacy؛ missing and null remain distinct؛ dangling historical task reference is not rewritten | FM-SESSION-V1-08 |
| taskName | string or null | optional | FM-SESSION-V1-09 |
| completed | boolean | optional | FM-SESSION-V1-10 |
| clockAdjusted | boolean | optional | FM-SESSION-V1-11 |

### V2

| field | type / range | presence / null | fixture |
|---|---|---|---|
| recordVersion | integer =2 | required | FM-SESSION-V2-01 |
| id | safe integer >0؛ unique | required | FM-SESSION-V2-02 |
| sessionId | UUID؛ unique | required | FM-SESSION-V2-03 |
| transactionId | string length 8..160 | optional؛ historical identity, not platform ID | FM-SESSION-V2-04 |
| mode | pomodoro/stopwatch | required | FM-SESSION-V2-05 |
| phase | work/short-break/long-break؛ Stopwatch requires work | required | FM-SESSION-V2-06 |
| taskId | null or safe integer >0 | required؛ null = intentionally unlinked؛ missing/undefined invalid | FM-SESSION-V2-07 |
| taskName | string or null | optional | FM-SESSION-V2-08 |
| activeDurationMs | safe integer ≥0 | required | FM-SESSION-V2-09 |
| plannedDurationMs | null or safe integer >0؛ pomodoro non-null, stopwatch null | required | FM-SESSION-V2-10 |
| durationSec | safe integer ≥0 and floor(activeDurationMs/1000) | required | FM-SESSION-V2-11 |
| creditedSeconds | safe integer ≥0 | required | FM-SESSION-V2-12 |
| creditSource | measured/user_adjusted/none | required | FM-SESSION-V2-13 |
| outcome | completed/ended_early/stopped/skipped/discarded/interrupted | required | FM-SESSION-V2-14 |
| clockSource | android_elapsed_realtime/performance_now/mixed | required | FM-SESSION-V2-15 |
| clockTrust | trusted/partial/untrusted | required | FM-SESSION-V2-16 |
| clockAdjusted | boolean | required | FM-SESSION-V2-17 |
| startedAt, endedAt | valid strict ISO timestamp or null | both required؛ null retains explicitly uncertain time | FM-SESSION-V2-18 |
| completed | boolean؛ equals outcome==completed | required | FM-SESSION-V2-19 |

Additional cross-field invariants from _validateFocusSessionRecordV2() are normative: measured credit equals floor(activeDurationMs/1000) and requires trusted clock; none means zero credited seconds; skipped/discarded/interrupted means zero and source none; completed/ended_early Pomodoro duration must match its outcome and trusted clock; untrusted clock only represents zero-duration interrupted sessions; user_adjusted requires trusted, non-adjusted clock and eligible work session. The fixture suite must cover each branch.

## 8. Mental inbox, thoughts and projects

The current source validators for these groups do not fully constrain all legacy fields. Their constructors and repair loaders below identify the fields presently mapped. Cloud v1 must validate an explicit allowlist; any historical unknown field or _healed repair marker blocks export and must be preserved locally until a reviewed migration exists.

### mentalInbox

Source: _loadMentalInbox() line 6043؛ addMentalItem() line 6111؛ archiveMentalItem() line 6134؛ convertMentalItemToTask() line 6315.

| field | source shape / range | presence / null | fixture |
|---|---|---|---|
| id | safe integer >0؛ unique | required | FM-MENTAL-01 |
| text | non-empty string؛ constructor slices to 500 JS code units | required | FM-MENTAL-02 |
| next | string؛ constructor slices to 500 JS code units | optional in historical record؛ if present, null rejects | FM-MENTAL-03 |
| createdAt | UTC ISO string from new Date().toISOString() | required for constructor؛ legacy repair loader fills missing/invalid value, so do not repair in export: preserve raw and refuse | FM-MENTAL-04 |
| resolvedAt | null or UTC ISO string؛ set by archive/convert | optional legacy؛ null explicitly unresolved | FM-MENTAL-05 |
| convertedTaskId | null or safe integer >0 | optional legacy؛ null means not converted؛ positive reference may outlive/delete target task and is kept as historical link | FM-MENTAL-06 |

### thoughts

Source: _loadThoughts() line 16498؛ addThought() line 16559.

| field | source shape / range | presence / null | fixture |
|---|---|---|---|
| id | safe integer >0؛ unique | required | FM-THOUGHT-01 |
| text | non-empty string؛ constructor slices to 2,000 JS code units | required | FM-THOUGHT-02 |
| createdAt | UTC ISO string | required for constructor؛ historical missing/invalid records are loader-healed, so refuse until reviewed rather than normalizing at export | FM-THOUGHT-03 |
| updatedAt | null or UTC ISO string | optional legacy؛ constructor initializes null | FM-THOUGHT-04 |

### projects

Source: _loadProjects() line 16708؛ _saveProjects() line 16757؛ saveProject() line 16780 تقريباً.

| field | source shape / range | presence / null | fixture |
|---|---|---|---|
| id | safe integer >0؛ unique | required؛ loader currently heals missing/invalid ID, Cloud v1 must refuse such raw record | FM-PROJECT-01 |
| name | non-empty string؛ constructor slices to 200 JS code units | required؛ loader heals missing/blank, Cloud v1 refuses | FM-PROJECT-02 |
| description | string؛ constructor slices to 1,000 JS code units | optional legacy؛ absent preserved؛ if present null rejects | FM-PROJECT-03 |
| status | active/completed/paused (VALID_PROJECT_STATUS) | required for Cloud v1؛ loader currently defaults/heals invalid; do not heal during export | FM-PROJECT-04 |
| targetDate | empty string or valid calendar date | optional legacy؛ empty string means no target؛ null not emitted by constructor and remains open legacy question | FM-PROJECT-05 |
| createdAt | UTC ISO string | required for Cloud v1؛ loader currently repairs missing/invalid so refuse rather than fabricate | FM-PROJECT-06 |
| updatedAt | null or UTC ISO string | optional legacy؛ constructor initializes null | FM-PROJECT-07 |
| completedAt | null or UTC ISO string | optional legacy؛ constructor initializes null | FM-PROJECT-08 |

Do not export _healed. If a raw record includes _healed or an unknown field, refuse export, preserve original LocalStorage bytes, and report the exact collection and record index. Never silently delete the marker/property.

## 9. Focus timer portable projection

Source: _saveFocusTimer() line 11537 writes portable and device/internal state; _buildFocusTimerBackupSnapshot() line 7900 builds the portable projection; _validateFocusTimerBackupSnapshot() line 7959 validates it; buildBackupObject() line 8002 creates the backup.

| field | type / range | presence / null | portable rule / fixture |
|---|---|---|---|
| mode | pomodoro/stopwatch | required | carry؛ FM-TIMER-01 |
| phase | work/short-break/long-break | required | carry؛ FM-TIMER-02 |
| running | boolean | required in source snapshot but always false in exported snapshot | export paused projection only؛ FM-TIMER-03 |
| baseElapsed | safe integer seconds ≥0 | required | carry؛ FM-TIMER-04 |
| elapsedRemainderMs | integer 0..999 | required by v1; source builder produces it | carry remainder؛ FM-TIMER-05 |
| startedAt | null | required؛ export snapshot deliberately sets null | never export live running anchor؛ FM-TIMER-06 |
| cyclePosition | integer 0..3 | required | carry؛ FM-TIMER-07 |
| taskId | null or safe integer >0 | required؛ null explicitly unlinked؛ absent, undefined, wrong type or dangling reference rejects | baseline builder currently normalizes missing/dangling to null; known source gap for Gate 1B؛ FM-TIMER-08 |
| sessionStartAt | finite epoch milliseconds or null | required by Cloud v1؛ preserve explicit null | carry only if valid؛ FM-TIMER-09 |
| awaitingConfirmation | boolean | required | carry؛ FM-TIMER-10 |
| pendingPhaseEndedAt | finite epoch milliseconds or null | required by Cloud v1؛ cross-field consistency with awaitingConfirmation | carry only coherent pending phase؛ FM-TIMER-11 |
| clockAdjusted | boolean | required by Cloud v1؛ baseline allows optional | carry؛ FM-TIMER-12 |

Not portable and must be refused as an unresolved condition if pending:
- pendingNotificationFinish (persisted by _saveFocusTimer, but omitted by _buildFocusTimerBackupSnapshot currently; non-null must block export).
- pendingStopwatchTransaction and pendingFocusCommit: internal write-ahead transactions, never serialize into user cloud backup; unresolved values block export.
- nativeSessionToken, handledNotificationActionIds, nativeClockActive, nativeAnchorElapsedRealtimeMs, nativeAnchorBootCount, nativeAnchorBaseMs, nativeAnchorWallMs, nativeRestorePending, nativeBootMismatch, savedAt, notification IDs/handles/action tokens: device-, process-, or platform-specific; never portable and never pass through.
- internal transaction objects and LocalStorage recovery keys are not user data fields; they are not exported as generic JSON.

Known gap is not closed by this document: source builder currently omits pendingNotificationFinish and coerces missing/dangling taskId to null. No source/test change is permitted in Gate 1A. Gate 1B implementation must fail closed before creating a file.

## 10. focusSettings and notifications

| group/field | source | type / range / presence | fixture |
|---|---|---|---|
| focusSettings | _getFocusSettingsSnapshot() line 8107 | required object؛ workMin integer 1..180, shortMin 1..60, longMin 1..120؛ all three required؛ null/missing rejects | FM-FOCUS-SET-01 |
| notifications.enabled | _getNotificationsPref() line 12057 | required boolean؛ current helper defaults true if key/value missing or unparsable; Cloud v1 must not use that fallback for export snapshot if stored value is corrupt | FM-NOTIFY-01 |

Only logical notification preference enabled crosses devices. Android notification permission state, channel IDs, scheduled notification IDs, alarm handles, exact-alarm settings, pending native actions and platform tokens remain device-local and are not included.

## 11. Internal / Native / platform keys — prohibited from payload

| baseline key / field | meaning | decision |
|---|---|---|
| timeTasksApp_preImportBackup, timeTasksApp_importInProgress, timeTasksApp_migrationInProgress, timeTasksApp_resetInProgress, timeTasksApp_rollingRestoreInProgress, timeTasksApp_recoveryBackupA, timeTasksApp_recoveryBackupB, timeTasksApp_recoveryBackupGeneration | migration/import/reset/recovery control and snapshots | never portable؛ pending/unresolved operation blocks export |
| timeTasksApp_backup_v1 / MIGRATION_ARCHIVE_KEY | legacy migration archive | not part of current cloud projection؛ do not import onto B؛ do not delete/overwrite during cloud export؛ retain locally until separately governed |
| timeTasksApp_testInjected, timeTasksApp_testBackup | test-only source controls | never portable؛ never use real data |
| pendingStopwatchTransaction, pendingFocusCommit, pendingNotificationFinish | transaction / notification finish journals | never portable؛ non-null unresolved state blocks export |
| native timer tokens, monotonic anchors, boot count, notification IDs/action IDs/handles, Android permission states | Android/plugin/platform state | never portable |
| noBackupFilesDir Journal and Android Keystore key | local restore recovery evidence and local key | local device only؛ never transfer to device B |
| createdByVersion, transient UI state, caches, locks, promises, intervals, DOM references | runtime/internal state | never portable |

## 12. Required synthetic fixture catalogue

These are fixture specifications only؛ they are not existing executed test results. Gate 1B must implement them in both Node and Kotlin from the same immutable byte files.

| fixture IDs | synthetic positive case | negative twin / refusal expectation |
|---|---|---|
| FM-SET-01..07 | default settings؛ absent legacy optional members؛ firstUseDate null؛ valid recurring date map | unknown setting key؛ invalid map؛ invalid null |
| FM-TASK-01..18 | legacy task with no credit metadata؛ V2 task with all four fields؛ every optional historical property represented | partial credit metadata؛ unknown key؛ unsafe integer؛ wrong null؛ invalid recurrence/project ref |
| FM-DAY-01..11 | full daily row and legacy row with optional members absent | duplicate date؛ invalid rating؛ negative/noninteger distractions |
| FM-LEDGER-01..12 | one session operation، one manual adjustment، opening balance with no synthetic row | duplicated ID؛ conflicting replay؛ revision gap؛ over-cap count |
| FM-SESSION-V1-01..11 | legacy V1 row with optional IDs absent and row with transactionId | unknown recordVersion؛ bad timestamps؛ mismatched duration |
| FM-SESSION-V2-01..19 | valid linked V2 and explicit-null unlinked V2 | missing taskId؛ dangling taskId where relation is required؛ invalid clock/outcome |
| FM-MENTAL-01..06 | created، archived and converted synthetic mental items | _healed؛ unknown field؛ missing text or wrong resolvedAt |
| FM-THOUGHT-01..04 | historical thought with absent updatedAt and new thought with updatedAt null | _healed؛ unknown field؛ fabricated timestamp |
| FM-PROJECT-01..08 | old project with optional fields absent، current new project | _healed؛ invalid status؛ fabricated createdAt |
| FM-TIMER-01..12 | paused linked and paused explicitly-unlinked timer | missing/dangling taskId؛ non-null pendingNotificationFinish؛ internal pending transaction |
| FM-FOCUS-SET-01 | lower/upper inclusive settings boundaries | value one below/above each configured range |
| FM-NOTIFY-01 | enabled true and false | null/nonboolean enabled؛ corrupt stored source |

## 13. Source completeness / approval gates

The table is a source-backed mapping of fields seen in baseline constructors and validators; it is not evidence that source validators already enforce strict Cloud allowlists. In particular:
1. thoughts and projects baseline backup validation checks identity more strongly than complete record schema.
2. mentalInbox.next and resolvedAt، thoughts.updatedAt، projects.description/targetDate/updatedAt/completedAt، task name/checklist limits and some historical unknown fields are not comprehensively constrained by existing validators.
3. Legacy loader repair logic can synthesize missing IDs/text/timestamps and add _healed; cloud export must not invoke these repairs to silently normalize source history.
4. Baseline focusTimer builder currently drops pending notification finish and converts missing/dangling task link to null.
5. Source validateBackup() is not the final strict Cloud v1 allowlist implementation.

**Gate 1A blocker:** approve proposed explicit field schema and unresolved source-bound/legacy decisions, especially limits for task/checklist values and historical optional fields. If a field's valid historical domain cannot be proved, safe behavior is reject that record and preserve original local bytes, not erase the field. Fixtures are defined here, but executable tests are Gate 1B and remain NOT RUN.

**Gate 1B only:** implement strict field allowlists, raw unknown-key detection before conversion, both language fixture runners, legacy preservation, and negative coverage. No source, test, app configuration or data change is made by this Gate 1A document.


### Additional source observations (baseline, not an implementation claim)
- Exact enum literals are VALID_TYPES = ["معرفية","إدارية","إبداعية","اجتماعية"], VALID_STATUS = ["pending","done","cancelled"] (with legacy "partial" admitted by validateBackup()), VALID_ENERGY = ["منخفض","متوسط","مرتفع"], and VALID_PROJECT_STATUS = ["active","completed","paused"].
- Constructors confirmed the text limits: addMentalItem() truncates text and next to 500 JS code units; addThought() truncates text to 2,000; saveProject() truncates name to 200 and description to 1,000 JS code units. These are constructor/UI bounds, not an authorization to silently truncate on export or import.
- _loadSessions() detects a raw focus-session list longer than FOCUS_MAX_SESSIONS=500, preserves the original raw value as a corruption snapshot and sets storageRecoveryRequired; Cloud v1 rejects an over-cap list. It must not silently export only the last 500.
