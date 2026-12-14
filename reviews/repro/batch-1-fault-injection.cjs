#!/usr/bin/env node
'use strict';

// Reproducibility harness for the Batch 1 findings at the immutable source SHA.
// The production function bodies are read verbatim from the pinned index.html.
// Only the documented crash hooks are injected into an in-memory copy.

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');

const PINNED_COMMIT = 'ce49b77da0e82f4b9c515f62314e9c744c6e62af';
const EXPECTED_INDEX_BLOB = '358bada875b2c2d18cc349ebfd05b41689d2d076';
const STORAGE_KEY = 'timeTasksApp_v1';
const MENTAL_INBOX_KEY = 'timeTasksApp_mentalInbox';
const PROJECTS_KEY = 'timeTasksApp_projects_v1';
const FOCUS_SETTINGS_KEY = 'timeTasksApp_focusSettings';
const NOTIFICATIONS_KEY = 'timeTasksApp_notifications';

function gitBlobSha(bytes) {
  const header = Buffer.from(`blob ${bytes.length}\0`, 'utf8');
  return crypto.createHash('sha1').update(Buffer.concat([header, bytes])).digest('hex');
}

function parseArgs(argv) {
  const out = {};
  for (const item of argv) {
    if (!item.startsWith('--')) continue;
    const pos = item.indexOf('=');
    if (pos < 0) out[item.slice(2)] = true;
    else out[item.slice(2, pos)] = item.slice(pos + 1);
  }
  return out;
}

function resolveSourcePath(args) {
  return path.resolve(args.source || process.env.TT_SOURCE || path.join(__dirname, '..', '..', 'index.html'));
}

function readPinnedSource(sourcePath) {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`index.html was not found: ${sourcePath}\nPass --source=/path/to/index.html`);
  }
  const bytes = fs.readFileSync(sourcePath);
  const actual = gitBlobSha(bytes);
  if (actual !== EXPECTED_INDEX_BLOB) {
    throw new Error(
      `Source mismatch. Expected index.html blob ${EXPECTED_INDEX_BLOB} at commit ${PINNED_COMMIT}; got ${actual}. ` +
      'Do not run this harness against a moving branch or modified source.'
    );
  }
  return bytes.toString('utf8');
}

function extractLines(sourceText, first, last, signature) {
  const lines = sourceText.split(/\r?\n/);
  const code = lines.slice(first - 1, last).join('\n');
  if (!code.startsWith(signature)) {
    throw new Error(`Pinned source no longer matches expected function at lines ${first}-${last}: ${signature}`);
  }
  if (!code.trimEnd().endsWith('}')) {
    throw new Error(`Function slice ${first}-${last} does not end at a closing brace.`);
  }
  return code;
}

function replaceOnce(source, needle, replacement, label) {
  const first = source.indexOf(needle);
  if (first < 0 || source.indexOf(needle, first + needle.length) >= 0) {
    throw new Error(`Expected exactly one injection marker for ${label}: ${needle}`);
  }
  return source.slice(0, first) + replacement + source.slice(first + needle.length);
}

function makeStorage(statePath) {
  let data = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const persist = () => fs.writeFileSync(statePath, JSON.stringify(data, null, 2));
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
      persist();
    },
    removeItem(key) {
      delete data[key];
      persist();
    },
    key(index) {
      return Object.keys(data)[index] ?? null;
    },
    get length() {
      return Object.keys(data).length;
    }
  };
}

function seedMain(tasks, settings) {
  return JSON.stringify({
    schemaVersion: 2,
    createdByVersion: '2.9.0',
    settings: Object.assign({ firstUseDate: '2026-12-14', lastTaskId: 0 }, settings || {}),
    tasks: tasks || [],
    dailyLogs: [],
    creditOperations: []
  });
}

function makeBaseContext(statePath, sourceText) {
  const localStorage = makeStorage(statePath);
  const main = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  const ctx = {
    console,
    process,
    localStorage,
    STORAGE_KEY,
    MENTAL_INBOX_KEY,
    PROJECTS_KEY,
    FOCUS_SETTINGS_KEY,
    NOTIFICATIONS_KEY,
    CURRENT_SCHEMA_VERSION: 2,
    APP_VERSION: '2.9.0',
    APP_VERSION_CODE: '2.9.0',
    validateV2: value => !!value && value.schemaVersion === 2 && Array.isArray(value.tasks),
    tasks: JSON.parse(JSON.stringify(Array.isArray(main.tasks) ? main.tasks : [])),
    appSettings: Object.assign({}, main.settings || {}),
    storageRecoveryRequired: false,
    _mainStorageBaselineReady: false,
    _mainStorageExternalChangeObserved: false,
    _secondaryStorageBaselines: {},
    _secondaryStorageConflicts: {},
    _projectsCache: null,
    _editingProjectId: null,
    _rollingRecoveryBackupLastFailure: null,
    _rollingRecoveryCheckpointHold: 0,
    _stopwatchTransactionLockDepth: 1,
    VALID_PROJECT_STATUS: ['active', 'completed', 'paused', 'archived'],
    DEFAULT_WORK_MIN: 25,
    DEFAULT_SHORT_MIN: 5,
    DEFAULT_LONG_MIN: 15,
    POMODORO_WORK_SEC: 25 * 60,
    POMODORO_SHORT_BREAK_SEC: 5 * 60,
    POMODORO_LONG_BREAK_SEC: 15 * 60,
    _isTaskStorageLockHeld: () => true,
    _isTaskWriteBlocked: () => false,
    _isFocusCommitBlocked: () => false,
    _withTaskStorageLock: fn => fn(),
    _storageWriteAllowed: () => true,
    _secondaryStorageWriteAllowed: () => true,
    _trackSecondaryStorageRead: (_key, raw) => raw,
    _copyStorageRecord: value => JSON.parse(JSON.stringify(value)),
    _preserveCorruptStorageSnapshot: () => true,
    _invalidateProjectsCache: () => { ctx._projectsCache = null; },
    _acquireRollingRecoveryCheckpointHold: () => () => {},
    _completeRollingRecoveryCheckpoint: () => true,
    _restoreStorageValueIfUnchanged: () => false,
    _queueAllTaskReminderSync: () => {},
    _pruneLastRecurringDates: () => {},
    _pendingStopwatchWriteAllowed: () => true,
    _setMainStorageBaseline: raw => {
      ctx._mainStorageBaselineRaw = raw;
      ctx._mainStorageBaselineReady = true;
      ctx._mainStorageExternalChangeObserved = false;
    },
    _storeRollingRecoveryBackup: () => true,
    showToast: () => {},
    showAlertModal: () => {},
    renderAll: () => {},
    renderProjects: () => {},
    renderTasks: () => {},
    _renderProjectSelect: () => {},
    cancelProjectEdit: () => {},
    todayStr: () => '2026-12-14',
    showConfirmModal: (_title, _message, callback) => { ctx.__confirmCallback = callback; },
    _projectsCache: null
  };
  vm.createContext(ctx);

  const snippets = [
    extractLines(sourceText, 1748, 1779, 'function _writeSecondaryStorageVerified('),
    extractLines(sourceText, 2756, 2766, 'function getNextTaskId('),
    extractLines(sourceText, 4768, 5096, 'function saveData('),
    extractLines(sourceText, 6043, 6085, 'function _loadMentalInbox('),
    extractLines(sourceText, 6087, 6097, 'function _saveMentalInbox('),
    extractLines(sourceText, 16708, 16755, 'function _loadProjects('),
    extractLines(sourceText, 16757, 16769, 'function _saveProjects(')
  ];
  for (const snippet of snippets) vm.runInContext(snippet, ctx, { timeout: 2000 });
  return ctx;
}

function readState(statePath) {
  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
}

function writeState(statePath, value) {
  fs.writeFileSync(statePath, JSON.stringify(value, null, 2));
}

function spawnScenario(scriptPath, sourcePath, scenario, phase, statePath) {
  const env = Object.assign({}, process.env);
  delete env.TT_REPRO_STOP_POINT;
  if (phase === 'crash' && scenario === 'mental') env.TT_REPRO_STOP_POINT = 'mental-after-main-save';
  if (phase === 'crash' && scenario === 'project') env.TT_REPRO_STOP_POINT = 'project-after-main-save';
  const child = spawnSync(process.execPath, [
    scriptPath,
    `--child=${scenario}`,
    `--phase=${phase}`,
    `--state=${statePath}`,
    `--source=${sourcePath}`
  ], { encoding: 'utf8', env });
  if (child.error) throw child.error;
  return child;
}

function runMentalChild(args, sourceText) {
  const ctx = makeBaseContext(args.state, sourceText);
  const convert = extractLines(sourceText, 6315, 6437, 'function convertMentalItemToTask(');
  const injected = replaceOnce(
    convert,
    '    mainSaveCommitted = true;',
    '    if (process.env.TT_REPRO_STOP_POINT === "mental-after-main-save") process.exit(77);\n    mainSaveCommitted = true;',
    'TT-DB-001 post-main-save crash'
  );
  vm.runInContext(injected, ctx, { timeout: 2000 });
  ctx.convertMentalItemToTask(7);
}

function runProjectChild(args, sourceText) {
  const ctx = makeBaseContext(args.state, sourceText);
  const removeProject = extractLines(sourceText, 16847, 16960, 'function deleteProject(');
  const injected = replaceOnce(
    removeProject,
    '      if (!_saveProjects(nextProjects)) {',
    '      if (process.env.TT_REPRO_STOP_POINT === "project-after-main-save") process.exit(78);\n      if (!_saveProjects(nextProjects)) {',
    'TT-DB-002 post-main-save crash'
  );
  vm.runInContext(injected, ctx, { timeout: 2000 });
  ctx.deleteProject(5);
  if (typeof ctx.__confirmCallback !== 'function') throw new Error('deleteProject did not request confirmation');
  ctx.__confirmCallback();
}

function runSecondaryAndSettingsChecks(sourceText) {
  // TT-DB-003: actual _saveProjects + actual verified secondary writer;
  // the backup helper return is fault-injected at the caller boundary.
  const statePath = path.join(os.tmpdir(), `tt-db-003-${process.pid}.json`);
  writeState(statePath, { [PROJECTS_KEY]: '[]' });
  try {
    const ctx = makeBaseContext(statePath, sourceText);
    ctx._storeRollingRecoveryBackup = () => {
      ctx._rollingRecoveryBackupLastFailure = 'backup_write_failed';
      return false;
    };
    const project = { id: 5, name: 'Repro project', status: 'active', createdAt: '2026-12-14T00:00:00.000Z' };
    const result = ctx._saveProjects([project]);
    assert.equal(result, true, 'secondary helper should report primary write success');
    assert.deepEqual(JSON.parse(ctx.localStorage.getItem(PROJECTS_KEY)), [project]);
    assert.equal(ctx._rollingRecoveryBackupLastFailure, 'backup_write_failed');
    assert.equal(ctx.storageRecoveryRequired, false);
  } finally {
    fs.rmSync(statePath, { force: true });
  }

  // TT-DB-004: execute the exact loaders and saver helpers with semantically
  // invalid but syntactically valid JSON. The harness is isolated from startup UI.
  const settingsPath = path.join(os.tmpdir(), `tt-db-004-${process.pid}.json`);
  writeState(settingsPath, {
    [FOCUS_SETTINGS_KEY]: JSON.stringify({ workMin: 0, shortMin: 999, longMin: 'invalid' }),
    [NOTIFICATIONS_KEY]: JSON.stringify({ enabled: 'false' })
  });
  try {
    const ctx = makeBaseContext(settingsPath, sourceText);
    vm.runInContext(extractLines(sourceText, 10545, 10558, 'function _loadFocusSettings('), ctx, { timeout: 2000 });
    vm.runInContext(extractLines(sourceText, 10560, 10568, 'function _saveFocusSettings('), ctx, { timeout: 2000 });
    vm.runInContext(extractLines(sourceText, 12057, 12065, 'function _getNotificationsPref('), ctx, { timeout: 2000 });
    vm.runInContext(extractLines(sourceText, 12067, 12075, 'function _setNotificationsPref('), ctx, { timeout: 2000 });

    ctx._loadFocusSettings();
    assert.equal(ctx.POMODORO_WORK_SEC, 25 * 60);
    assert.equal(ctx.POMODORO_SHORT_BREAK_SEC, 5 * 60);
    assert.equal(ctx.POMODORO_LONG_BREAK_SEC, 15 * 60);
    assert.equal(ctx.storageRecoveryRequired, false);
    const notificationsPref = ctx._getNotificationsPref();
    assert.equal(notificationsPref.enabled, true);
    assert.equal(Object.keys(notificationsPref).length, 1);
    assert.equal(ctx.storageRecoveryRequired, false);

    assert.equal(ctx._saveFocusSettings(40, 8, 20), true);
    assert.deepEqual(JSON.parse(ctx.localStorage.getItem(FOCUS_SETTINGS_KEY)), {
      workMin: 40, shortMin: 8, longMin: 20
    });
    assert.equal(ctx._setNotificationsPref(false), true);
    assert.deepEqual(JSON.parse(ctx.localStorage.getItem(NOTIFICATIONS_KEY)), { enabled: false });
  } finally {
    fs.rmSync(settingsPath, { force: true });
  }
}

function runParent(args, sourceText, sourcePath) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-batch1-repro-'));
  try {
    const mentalState = path.join(tempDir, 'mental-storage.json');
    writeState(mentalState, {
      [STORAGE_KEY]: seedMain([], { lastTaskId: 0 }),
      [MENTAL_INBOX_KEY]: JSON.stringify([{
        id: 7,
        text: 'Repro idea — one source item',
        next: '',
        createdAt: '2026-12-14T00:00:00.000Z',
        resolvedAt: null,
        convertedTaskId: null
      }])
    });

    const mentalCrash = spawnScenario(__filename, sourcePath, 'mental', 'crash', mentalState);
    assert.equal(mentalCrash.status, 77,
      `TT-DB-001 expected injected process exit 77; got ${mentalCrash.status}\n${mentalCrash.stderr || ''}`);
    const afterMentalCrash = readState(mentalState);
    const mainAfterMentalCrash = JSON.parse(afterMentalCrash[STORAGE_KEY]);
    const inboxAfterMentalCrash = JSON.parse(afterMentalCrash[MENTAL_INBOX_KEY]);
    assert.equal(mainAfterMentalCrash.tasks.length, 1);
    assert.equal(inboxAfterMentalCrash[0].resolvedAt, null);

    const mentalRetry = spawnScenario(__filename, sourcePath, 'mental', 'retry', mentalState);
    assert.equal(mentalRetry.status, 0,
      `TT-DB-001 retry failed: ${mentalRetry.status}\n${mentalRetry.stderr || ''}`);
    const afterMentalRetry = readState(mentalState);
    const mainAfterMentalRetry = JSON.parse(afterMentalRetry[STORAGE_KEY]);
    const inboxAfterMentalRetry = JSON.parse(afterMentalRetry[MENTAL_INBOX_KEY]);
    const duplicateCount = mainAfterMentalRetry.tasks.filter(t => t.name === 'Repro idea — one source item').length;
    assert.equal(mainAfterMentalRetry.tasks.length, 2);
    assert.equal(duplicateCount, 2);
    assert.equal(inboxAfterMentalRetry[0].convertedTaskId, 2);
    console.log('PASS TT-DB-001: injected exit after primary commit leaves the idea open; retry creates a second task.');
    console.log(`     crash_exit=77 tasks_after_crash=${mainAfterMentalCrash.tasks.length} tasks_after_retry=${mainAfterMentalRetry.tasks.length} duplicate_name_count=${duplicateCount} convertedTaskId=${inboxAfterMentalRetry[0].convertedTaskId}`);

    const projectState = path.join(tempDir, 'project-storage.json');
    writeState(projectState, {
      [STORAGE_KEY]: seedMain([{
        id: 1,
        name: 'Task linked to project',
        type: 'معرفية',
        status: 'pending',
        expected: 30,
        actual: null,
        plannedDate: '2026-12-14',
        plannedTime: '',
        completedAt: null,
        createdAt: 1,
        projectId: 5
      }], { lastTaskId: 1 }),
      [PROJECTS_KEY]: JSON.stringify([{
        id: 5,
        name: 'Repro project',
        description: '',
        status: 'active',
        targetDate: '',
        createdAt: '2026-12-14T00:00:00.000Z',
        updatedAt: null,
        completedAt: null
      }])
    });
    const projectCrash = spawnScenario(__filename, sourcePath, 'project', 'crash', projectState);
    assert.equal(projectCrash.status, 78,
      `TT-DB-002 expected injected process exit 78; got ${projectCrash.status}\n${projectCrash.stderr || ''}`);
    const afterProjectCrash = readState(projectState);
    const mainAfterProjectCrash = JSON.parse(afterProjectCrash[STORAGE_KEY]);
    const projectsAfterProjectCrash = JSON.parse(afterProjectCrash[PROJECTS_KEY]);
    assert.equal(mainAfterProjectCrash.tasks.length, 1);
    assert.equal(mainAfterProjectCrash.tasks[0].projectId, null);
    assert.equal(projectsAfterProjectCrash.length, 1);

    const projectRetry = spawnScenario(__filename, sourcePath, 'project', 'retry', projectState);
    assert.equal(projectRetry.status, 0,
      `TT-DB-002 retry failed: ${projectRetry.status}\n${projectRetry.stderr || ''}`);
    const afterProjectRetry = readState(projectState);
    const mainAfterProjectRetry = JSON.parse(afterProjectRetry[STORAGE_KEY]);
    const projectsAfterProjectRetry = JSON.parse(afterProjectRetry[PROJECTS_KEY]);
    assert.equal(mainAfterProjectRetry.tasks.length, 1);
    assert.equal(mainAfterProjectRetry.tasks[0].projectId, null);
    assert.equal(projectsAfterProjectRetry.length, 0);
    console.log('PASS TT-DB-002: injected exit leaves project present and task unlinked; explicit retry removes project without losing task.');
    console.log(`     crash_exit=78 task_count=${mainAfterProjectCrash.tasks.length} linked_project_after_crash=${projectsAfterProjectCrash.length} task_count_after_retry=${mainAfterProjectRetry.tasks.length} projects_after_retry=${projectsAfterProjectRetry.length}`);

    runSecondaryAndSettingsChecks(sourceText);
    console.log('PASS TT-DB-003: _saveProjects returns true after verified secondary write even when backup helper returns false.');
    console.log('PASS TT-DB-004: semantic-invalid settings fall back silently; later explicit saves overwrite those raw values.');
    console.log('\nAll four bounded reproductions passed. These are isolated Node/VM tests, not browser or Android device tests.');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const sourcePath = resolveSourcePath(args);
  const sourceText = readPinnedSource(sourcePath);

  if (args.child === 'mental') return runMentalChild(args, sourceText);
  if (args.child === 'project') return runProjectChild(args, sourceText);
  if (args.child) throw new Error(`Unknown child scenario: ${args.child}`);

  console.log(`Node runtime: ${process.version}`);
  console.log(`Pinned source commit: ${PINNED_COMMIT}`);
  console.log(`Verified index.html Git blob: ${EXPECTED_INDEX_BLOB}`);
  console.log(`Source file: ${sourcePath}`);
  runParent(args, sourceText, sourcePath);
}

try {
  main();
} catch (error) {
  console.error(`FAIL: ${error && error.stack ? error.stack : error}`);
  process.exitCode = 1;
}