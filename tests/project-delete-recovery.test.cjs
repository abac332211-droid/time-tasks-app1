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

function createStorage(initialValues) {
  const values = new Map(Object.entries(initialValues));
  const events = [];
  const localStorage = {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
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
  return { values, events, localStorage };
}

function createDeleteSandbox(options = {}) {
  const values = options.values || new Map([
    [MAIN_KEY, initialMain()],
    [PROJECTS_KEY, initialProjects()]
  ]);
  const events = options.events || [];
  const tasks = JSON.parse(values.get(MAIN_KEY)).tasks;
  const storage = {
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
    _completeRollingRecoveryCheckpoint(reason) {
      events.push({ operation: 'checkpoint', reason });
      if (options.interruptAt === 'after-project-write') {
        while (true) {}
      }
      return true;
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

  const prelude = String.raw