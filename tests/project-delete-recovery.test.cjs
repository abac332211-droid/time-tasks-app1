'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const inlineScripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
  .map((match) => match[1])
  .filter((source) => source.trim());
const appScript = inlineScripts.find((source) => source.includes('APP_VERSION'));
assert.ok(appScript, 'application inline script exists');

function extractFunction(name) {
  const pattern = new RegExp(
    'function\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}'
  );
  const match = appScript.match(pattern);
  assert.ok(match, 'function ' + name + ' exists in index.html');
  return match[0];
}

const JOURNAL_KEY = 'timeTasksApp_projectDeleteTransaction_v1';
const MAIN_KEY = 'timeTasksApp_v1';
const PROJECTS_KEY = 'timeTasksApp_projects_v1';
const PROJECT_ID = 5;
const TASK_ID = 17;

function initialMain() {
  return JSON.stringify({
    schemaVersion: 2,
    settings: {},
    tasks: [{
      id: TASK_ID,
      name: 'مهمة مرتبطة بالمشروع',
      type: 'معرفية',
      status: 'pending',
      expected: 30,
      actual: null,
      plannedDate: '2026-12-14',
      plannedTime: '',
      completedAt: null,
      createdAt: 1,
      projectId: PROJECT_ID
    }],
    dailyLogs: []
  });
}

function initialProjects() {
  return JSON.stringify([{
    id: PROJECT_ID,
    name: 'مشروع قابل للحذف',
    description: '',
    status: 'active',
    createdAt: '2026-12-14T00:00:00.000Z'
  }]);
}

function makeStorage(values, events) {
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      const raw = String(value);
      events.push({ operation: 'set', key, value: raw });
      values.set(key, raw);
    },
    removeItem(key) {
      events.push({ operation: 'remove', key });
      values.delete(key);
    }
  };
}

function createDeleteSandbox(options = {}) {
  const values = options.values || new Map([
    [MAIN_KEY, initialMain()],
    [PROJECTS_KEY, initialProjects()]
  ]);
  const events = options.events || [];
  const tasks = JSON.parse(values.get(MAIN_KEY)).tasks;
  const storage = makeStorage(values, events);
  const sandbox = {
    values,
    events,
    localStorage: storage,
    tasks,
    STORAGE_KEY: MAIN_KEY,
    PROJECTS_KEY,
    PROJECT_DELETE_TRANSACTION_KEY: JOURNAL_KEY,
    VALID_PROJECT_STATUS: ['active', 'completed', 'paused'],
    _stopwatchTransactionLockDepth: 1,
    _projectDeleteTransactionWriteDepth: 0,
    _editingProjectId: null,
    storageRecoveryRequired: false,
    _rollingRecoveryCheckpointHold: 0,
    _secondaryStorageBaselines: Object.create(null),
    _secondaryStorageConflicts: Object.create(null),
    _isTaskStorageLockHeld: () => true,
    _withTaskStorageLock: (callback) => callback(),
    _isTaskWriteBlocked: () => false,
    _isFocusCommitBlocked: () => false,
    _storageWriteAllowed: () => true,
    _newPendingFocusCommitUuid: () => 'a2d1c4e7-9b63-4f20-8a15-6c7d8e9f0123',
    _isNativeStopwatchUuid(value) {
      return typeof value === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    },
    validateV2(record) {
      return !!record && record.schemaVersion === 2
        && Array.isArray(record.tasks) && Array.isArray(record.dailyLogs);
    },
    _loadProjects() {
      const raw = storage.getItem(PROJECTS_KEY);
      return raw === null ? [] : JSON.parse(raw);
    },
    _invalidateProjectsCache() {},
    _setMainStorageBaseline() {},
    _acquireRollingRecoveryCheckpointHold(enabled) {
      if (enabled) sandbox._rollingRecoveryCheckpointHold++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        if (enabled) sandbox._rollingRecoveryCheckpointHold =
          Math.max(0, sandbox._rollingRecoveryCheckpointHold - 1);
      };
    },
    _storeRollingRecoveryBackup: () => true,
    _restoreStorageValueIfUnchanged(key, expected, previous) {
      if (storage.getItem(key) !== expected) return false;
      if (previous === null) storage.removeItem(key);
      else storage.setItem(key, previous);
      return storage.getItem(key) === previous;
    },
    _secondaryStorageWriteAllowed: () => true,
    _isOptionalRollingRecoveryBackupFailure: () => false,
    _rollingRecoveryBackupLastFailure: null,
    showConfirmModal(_title, _message, accept) { accept(); },
    showToast() {},
    showAlertModal() {},
    renderProjects() {},
    renderTasks() {},
    _renderProjectSelect() {},
    cancelProjectEdit() {},
    console: { error() {}, warn() {}, log() {} }
  };

  const prelude = [
    'function _writeSecondaryStorageVerified(key, serialized) {',
    '  localStorage.setItem(key, serialized);',
    "  if (key === PROJECT_DELETE_TRANSACTION_KEY && interruptAt === 'after-journal-write') { while (true) {} }",
    '  return localStorage.getItem(key) === serialized;',
    '}',
    'function saveData() {',
    '  var currentRaw = localStorage.getItem(STORAGE_KEY);',
    '  if (currentRaw === null) return false;',
    '  var record = JSON.parse(currentRaw);',
    '  record.tasks = JSON.parse(JSON.stringify(tasks));',
    '  var nextRaw = JSON.stringify(record);',
    '  localStorage.setItem(STORAGE_KEY, nextRaw);',
    "  if (interruptAt === 'after-main-write') { while (true) {} }",
    '  return localStorage.getItem(STORAGE_KEY) === nextRaw;',
    '}',
    'function _completeRollingRecoveryCheckpoint(reason) {',
    '  events.push({ operation: "checkpoint", reason: reason });',
    "  if (interruptAt === 'after-project-write') { while (true) {} }",
    '  return true;',
    '}'
  ].join('\n');
  const transactionHelpers = [
    '_projectDeleteTransactionWriteOwned',
    '_validateProjectDeleteTransaction',
    '_writeProjectDeleteTransaction',
    '_clearProjectDeleteTransaction'
  ].map(extractFunction).join('\n');
  const program = prelude + '\n' + transactionHelpers + '\n'
    + extractFunction('_saveProjects') + '\n'
    + extractFunction('deleteProject') + '\n'
    + 'deleteProject(' + PROJECT_ID + ');';
  sandbox.interruptAt = options.interruptAt || null;

  try {
    vm.runInNewContext(program, sandbox, { timeout: options.timeoutMs || 80 });
    return { values, events, sandbox, crashed: false };
  } catch (error) {
    if (error && error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') {
      return { values, events, sandbox, crashed: true, crashCode: error.code };
    }
    throw error;
  }
}

function createRecoverySandbox(values) {
  const events = [];
  const errors = [];
  const storage = makeStorage(values, events);
  const main = JSON.parse(values.get(MAIN_KEY));
  const sandbox = {
    values,
    events,
    localStorage: storage,
    tasks: main.tasks,
    STORAGE_KEY: MAIN_KEY,
    PROJECTS_KEY,
    PROJECT_DELETE_TRANSACTION_KEY: JOURNAL_KEY,
    CURRENT_SCHEMA_VERSION: 2,
    VALID_PROJECT_STATUS: ['active', 'completed', 'paused'],
    _stopwatchTransactionLockDepth: 1,
    _projectDeleteTransactionWriteDepth: 0,
    storageRecoveryRequired: false,
    _rollingRecoveryCheckpointHold: 0,
    _secondaryStorageBaselines: Object.create(null),
    _secondaryStorageConflicts: Object.create(null),
    _isTaskStorageLockHeld: () => true,
    _isTaskWriteBlocked: () => false,
    _isFocusCommitBlocked: () => false,
    _storageWriteAllowed: () => true,
    _loadProjects() {
      const raw = storage.getItem(PROJECTS_KEY);
      return raw === null ? [] : JSON.parse(raw);
    },
    _writeSecondaryStorageVerified(key, serialized) {
      storage.setItem(key, serialized);
      return storage.getItem(key) === serialized;
    },
    _invalidateProjectsCache() {},
    _setMainStorageBaseline() {},
    _completeRollingRecoveryCheckpoint: () => true,
    _restoreStorageValueIfUnchanged(key, expected, previous) {
      if (storage.getItem(key) !== expected) return false;
      if (previous === null) storage.removeItem(key);
      else storage.setItem(key, previous);
      return storage.getItem(key) === previous;
    },
    _acquireRollingRecoveryCheckpointHold() {
      let released = false;
      return () => { released = true; };
    },
    _storeRollingRecoveryBackup: () => true,
    _isOptionalRollingRecoveryBackupFailure: () => false,
    _rollingRecoveryBackupLastFailure: null,
    validateV2(record) {
      return !!record && record.schemaVersion === 2
        && Array.isArray(record.tasks) && Array.isArray(record.dailyLogs);
    },
    _newPendingFocusCommitUuid: () => 'a2d1c4e7-9b63-4f20-8a15-6c7d8e9f0123',
    _isNativeStopwatchUuid(value) {
      return typeof value === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    },
    showAlertModal() {},
    showToast() {},
    console: { error(...args) { errors.push(args.map(arg => arg && typeof arg.message === 'string' ? arg.message : arg)); }, warn() {}, log() {} }
  };
  const prelude = [
    'function saveData() {',
    '  var current = JSON.parse(localStorage.getItem(STORAGE_KEY));',
    '  current.tasks = JSON.parse(JSON.stringify(tasks));',
    '  var raw = JSON.stringify(current);',
    '  localStorage.setItem(STORAGE_KEY, raw);',
    '  return localStorage.getItem(STORAGE_KEY) === raw;',
    '}'
  ].join('\n');
  return { sandbox, events, storage, prelude, errors };
}

function runProjectDeleteRecovery(values) {
  const harness = createRecoverySandbox(values);
  const names = [
    '_projectDeleteTransactionWriteOwned',
    '_validateProjectDeleteTransaction',
    '_writeProjectDeleteTransaction',
    '_clearProjectDeleteTransaction',
    '_saveProjects',
    '_recoverPendingProjectDeletionInsideLock'
  ];
  const functions = names.map(extractFunction).join('\n');
  const program = harness.prelude + '\n' + functions
    + '\nvar projectDeleteRecoveryResult = _recoverPendingProjectDeletionInsideLock();';
  vm.runInNewContext(program, harness.sandbox, { timeout: 200 });
  return {
    result: harness.sandbox.projectDeleteRecoveryResult,
    context: harness.sandbox,
    events: harness.events,
    errors: harness.errors
  };
}

test('startup recovery completes a delete interrupted immediately after its durable intent', () => {
  const interrupted = createDeleteSandbox({ interruptAt: 'after-journal-write' });
  assert.equal(interrupted.crashed, true);
  assert.ok(interrupted.values.has(JOURNAL_KEY),
    'the durable intent must survive before either collection is changed');
  assert.equal(interrupted.values.get(MAIN_KEY), initialMain(),
    'the main task record must remain untouched at this crash point');
  assert.equal(interrupted.values.get(PROJECTS_KEY), initialProjects(),
    'the project collection must remain untouched at this crash point');

  const recovered = runProjectDeleteRecovery(interrupted.values);
  assert.equal(recovered.result, true);
  assert.equal(interrupted.values.has(JOURNAL_KEY), false);
  const main = JSON.parse(interrupted.values.get(MAIN_KEY));
  assert.equal(main.tasks.length, 1);
  assert.equal(main.tasks[0].projectId, null);
  assert.deepEqual(JSON.parse(interrupted.values.get(PROJECTS_KEY)), []);
});

test('a forced stop after the main commit leaves project data and detached tasks intact', () => {
  const run = createDeleteSandbox({ interruptAt: 'after-main-write' });
  assert.equal(run.crashed, true,
    'the VM timeout simulates process termination without running catch/finally');

  const main = JSON.parse(run.values.get(MAIN_KEY));
  const projects = JSON.parse(run.values.get(PROJECTS_KEY));
  assert.equal(main.tasks.length, 1);
  assert.equal(main.tasks[0].id, TASK_ID);
  assert.equal(main.tasks[0].projectId, null);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].id, PROJECT_ID);
});

test('a user retry after the partial commit eventually deletes the project without losing tasks', () => {
  const first = createDeleteSandbox({ interruptAt: 'after-main-write' });
  assert.equal(first.crashed, true);

  if (first.values.has(JOURNAL_KEY)) {
    const recovered = runProjectDeleteRecovery(first.values);
    assert.equal(recovered.result, true, JSON.stringify(recovered.errors || []));
  } else {
    const second = createDeleteSandbox({
      values: first.values,
      events: first.events
    });
    assert.equal(second.crashed, false);
  }

  const main = JSON.parse(first.values.get(MAIN_KEY));
  const projects = JSON.parse(first.values.get(PROJECTS_KEY));
  assert.equal(main.tasks.length, 1);
  assert.equal(main.tasks[0].id, TASK_ID);
  assert.equal(main.tasks[0].projectId, null);
  assert.deepEqual(projects, []);
});

test('project deletion persists a durable intent journal before changing the main task record', () => {
  const run = createDeleteSandbox();
  const firstDataWriteIndex = run.events.findIndex(event => event.operation === 'set'
    && (event.key === MAIN_KEY || event.key === PROJECTS_KEY));
  const journalWriteIndex = run.events.findIndex(event =>
    event.operation === 'set' && event.key === JOURNAL_KEY);

  assert.ok(journalWriteIndex >= 0, 'project deletion must persist its journal');
  assert.ok(firstDataWriteIndex >= 0, 'project deletion must write the project or task record');
  assert.ok(journalWriteIndex < firstDataWriteIndex,
    'the durable intent must be verified before either collection is changed');
  const journalEvent = run.events[journalWriteIndex];
  const journal = JSON.parse(journalEvent.value);
  assert.equal(journal.version, 1);
  assert.equal(journal.projectId, PROJECT_ID);
  assert.deepEqual(Array.from(journal.taskIds), [TASK_ID]);
});

test('startup recovery completes an interrupted delete after the main task commit', () => {
  const interrupted = createDeleteSandbox({ interruptAt: 'after-main-write' });
  assert.equal(interrupted.crashed, true);
  assert.ok(interrupted.values.has(JOURNAL_KEY),
    'the pending intent must survive the interruption');

  const recovered = runProjectDeleteRecovery(interrupted.values);
  assert.equal(recovered.result, true);
  const main = JSON.parse(interrupted.values.get(MAIN_KEY));
  const projects = JSON.parse(interrupted.values.get(PROJECTS_KEY));
  assert.equal(main.tasks.length, 1);
  assert.equal(main.tasks[0].projectId, null);
  assert.deepEqual(projects, []);
  assert.equal(interrupted.values.has(JOURNAL_KEY), false);
});

test('startup recovery clears a journal if the project collection was already committed before interruption', () => {
  const interrupted = createDeleteSandbox({ interruptAt: 'after-project-write' });
  assert.equal(interrupted.crashed, true);
  assert.ok(interrupted.values.has(JOURNAL_KEY),
    'the journal must remain until the final project and task state is verified');

  const recovered = runProjectDeleteRecovery(interrupted.values);
  assert.equal(recovered.result, true);
  assert.equal(interrupted.values.has(JOURNAL_KEY), false);
  assert.deepEqual(JSON.parse(interrupted.values.get(PROJECTS_KEY)), []);
  const main = JSON.parse(interrupted.values.get(MAIN_KEY));
  assert.equal(main.tasks.length, 1);
  assert.equal(main.tasks[0].projectId, null);
});

test('malformed project-delete journal fails closed without changing either collection', () => {
  const values = new Map([
    [MAIN_KEY, initialMain()],
    [PROJECTS_KEY, initialProjects()],
    [JOURNAL_KEY, '{"version":1,']
  ]);
  const beforeMain = values.get(MAIN_KEY);
  const beforeProjects = values.get(PROJECTS_KEY);

  const recovered = runProjectDeleteRecovery(values);
  assert.equal(recovered.result, false);
  assert.equal(recovered.context.storageRecoveryRequired, true);
  assert.equal(values.get(MAIN_KEY), beforeMain);
  assert.equal(values.get(PROJECTS_KEY), beforeProjects);
  assert.equal(values.get(JOURNAL_KEY), '{"version":1,');
});

test('recovery refuses to detach a task that now belongs to a different project', () => {
  const main = JSON.parse(initialMain());
  main.tasks[0].projectId = 9;
  const journal = {
    version: 1,
    operationId: 'a2d1c4e7-9b63-4f20-8a15-6c7d8e9f0123',
    projectId: PROJECT_ID,
    taskIds: [TASK_ID],
    stage: 'tasks_detached',
    createdAt: 1
  };
  const values = new Map([
    [MAIN_KEY, JSON.stringify(main)],
    [PROJECTS_KEY, initialProjects()],
    [JOURNAL_KEY, JSON.stringify(journal)]
  ]);
  const beforeMain = values.get(MAIN_KEY);
  const beforeProjects = values.get(PROJECTS_KEY);

  const recovered = runProjectDeleteRecovery(values);
  assert.equal(recovered.result, false);
  assert.equal(recovered.context.storageRecoveryRequired, true);
  assert.equal(values.get(MAIN_KEY), beforeMain);
  assert.equal(values.get(PROJECTS_KEY), beforeProjects);
  assert.equal(values.get(JOURNAL_KEY), JSON.stringify(journal));
});


test('post-recovery startup invokes project deletion replay before ordinary persisted writes', () => {
  const startupInit = extractFunction('_runPostRecoveryPersistedInitInsideLock');
  const replayIndex = startupInit.indexOf('_recoverPendingProjectDeletionInsideLock');
  const taskHealIndex = startupInit.indexOf('_healTaskFieldsAfterLoad');
  const recurringIndex = startupInit.indexOf('_generateAndPersistRecurringTasks');
  assert.ok(replayIndex >= 0, 'startup must call the project-delete recovery helper');
  assert.ok(taskHealIndex < 0 || replayIndex < taskHealIndex,
    'project recovery must run before task-heal writes');
  assert.ok(recurringIndex < 0 || replayIndex < recurringIndex,
    'project recovery must run before recurring-task writes');
});

test('ordinary storage gates reject writes while a project deletion journal is pending', () => {
  const storageGate = extractFunction('_storageWriteAllowed');
  const taskSave = extractFunction('saveData');
  assert.match(storageGate, /PROJECT_DELETE_TRANSACTION_KEY/);
  assert.match(storageGate, /_projectDeleteTransactionWriteOwned/);
  assert.match(taskSave, /PROJECT_DELETE_TRANSACTION_KEY/);
  assert.match(taskSave, /_projectDeleteTransactionWriteOwned/);
});
