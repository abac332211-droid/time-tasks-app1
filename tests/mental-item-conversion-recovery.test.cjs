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
  const pattern = new RegExp('function\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}');
  const match = appScript.match(pattern);
  assert.ok(match, 'function ' + name + ' exists in index.html');
  return match[0];
}

const convertSource = extractFunction('convertMentalItemToTask');
const validateSource = extractFunction('validateV2');

const MENTAL_ID = 9;
const TOKEN = 'c9e5b4a1-8d2f-4b7c-9a6e-1f3d5c7b9a21';
const MAIN_KEY = 'timeTasksApp_v1';
const MENTAL_KEY = 'timeTasksApp_mentalInbox';

function makeMentalItem(overrides = {}) {
  return {
    id: MENTAL_ID,
    text: 'فكرة تحتاج إلى تحويل',
    next: 'الخطوة التالية',
    createdAt: '2026-12-14T03:00:00.000Z',
    resolvedAt: null,
    convertedTaskId: null,
    ...overrides
  };
}

function makeTask(overrides = {}) {
  return {
    id: 1,
    name: 'مهمة سابقة',
    type: 'معرفية',
    status: 'pending',
    expected: 30,
    actual: null,
    plannedDate: '2026-12-14',
    plannedTime: '',
    completedAt: null,
    createdAt: 1,
    ...overrides
  };
}

function createHarness(options = {}) {
  const main = options.main || {
    schemaVersion: 2,
    settings: { lastTaskId: 0 },
    tasks: [],
    dailyLogs: []
  };
  const initialInbox = options.inbox || [makeMentalItem()];
  const values = new Map([
    [MAIN_KEY, typeof main === 'string' ? main : JSON.stringify(main)],
    [MENTAL_KEY, typeof initialInbox === 'string' ? initialInbox : JSON.stringify(initialInbox)]
  ]);
  const calls = {
    saveData: 0,
    mentalWrites: 0,
    rollingComplete: 0,
    alerts: [],
    toasts: [],
    writes: []
  };
  let failNextMainRead = false;
  let failPostCommitMainRead = options.failPostCommitMainRead === true;
  let failMentalWrites = options.failMentalWrites || 0;
  const localStorage = {
    getItem(key) {
      if (key === MAIN_KEY && failNextMainRead) {
        failNextMainRead = false;
        throw new Error('simulated interruption after durable main commit');
      }
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      const raw = String(value);
      values.set(key, raw);
      calls.writes.push({ key, value: raw });
    },
    removeItem(key) {
      values.delete(key);
      calls.writes.push({ key, removed: true });
    }
  };

  const storedMain = JSON.parse(values.get(MAIN_KEY));
  const sandbox = {
    STORAGE_KEY: MAIN_KEY,
    MENTAL_INBOX_KEY: MENTAL_KEY,
    tasks: Array.isArray(storedMain.tasks) ? storedMain.tasks : [],
    appSettings: {
      lastTaskId: storedMain.settings && Number.isInteger(storedMain.settings.lastTaskId)
        ? storedMain.settings.lastTaskId : 0
    },
    storageRecoveryRequired: false,
    localStorage,
    _isTaskStorageLockHeld: () => true,
    _withTaskStorageLock: (callback) => callback(),
    _isTaskWriteBlocked: () => false,
    _isFocusCommitBlocked: () => false,
    _loadMentalInbox() {
      const raw = localStorage.getItem(MENTAL_KEY);
      return raw === null ? [] : JSON.parse(raw);
    },
    _saveMentalInbox(items) {
      calls.mentalWrites++;
      if (failMentalWrites > 0) {
        failMentalWrites--;
        return false;
      }
      localStorage.setItem(MENTAL_KEY, JSON.stringify(items));
      return true;
    },
    _newPendingFocusCommitUuid: () => TOKEN,
    _isNativeStopwatchUuid(value) {
      return typeof value === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    },
    _acquireRollingRecoveryCheckpointHold() {
      let released = false;
      return () => { released = true; };
    },
    _completeRollingRecoveryCheckpoint() {
      calls.rollingComplete++;
      return true;
    },
    _restoreStorageValueIfUnchanged(key, expected, previous) {
      if (localStorage.getItem(key) !== expected) return false;
      if (previous === null) localStorage.removeItem(key);
      else localStorage.setItem(key, previous);
      return localStorage.getItem(key) === previous;
    },
    getNextTaskId() {
      let max = Number.isInteger(sandbox.appSettings.lastTaskId) ? sandbox.appSettings.lastTaskId : 0;
      for (const task of sandbox.tasks) max = Math.max(max, task.id);
      sandbox.appSettings.lastTaskId = max + 1;
      return sandbox.appSettings.lastTaskId;
    },
    todayStr: () => '2026-12-14',
    showAlertModal: (...args) => calls.alerts.push(args),
    showToast: (message) => calls.toasts.push(message),
    renderAll: () => {},
    console: { error() {}, warn() {}, log() {} }
  };

  sandbox.saveData = () => {
    calls.saveData++;
    const payload = {
      schemaVersion: 2,
      settings: { lastTaskId: sandbox.appSettings.lastTaskId },
      tasks: JSON.parse(JSON.stringify(sandbox.tasks)),
      dailyLogs: []
    };
    localStorage.setItem(MAIN_KEY, JSON.stringify(payload));
    if (failPostCommitMainRead) {
      failPostCommitMainRead = false;
      failNextMainRead = true;
    }
    return true;
  };

  vm.runInNewContext(convertSource, sandbox);
  return { sandbox, values, calls };
}

test('interruption after the primary commit is reconciled on retry without creating a second task', () => {
  const first = createHarness({ failPostCommitMainRead: true });

  first.sandbox.convertMentalItemToTask(MENTAL_ID);

  const committedMain = JSON.parse(first.values.get(MAIN_KEY));
  const committedInbox = JSON.parse(first.values.get(MENTAL_KEY));
  assert.equal(first.calls.saveData, 1);
  assert.equal(first.sandbox.storageRecoveryRequired, true);
  assert.equal(committedMain.tasks.length, 1);
  assert.equal(committedMain.tasks[0].convertedFromMentalItemToken, TOKEN);
  assert.equal(committedInbox.length, 1);
  assert.equal(committedInbox[0].conversionToken, TOKEN);
  assert.equal(committedInbox[0].convertedTaskId, null);
  assert.equal(committedInbox[0].resolvedAt, null);

  const restarted = createHarness({
    main: first.values.get(MAIN_KEY),
    inbox: first.values.get(MENTAL_KEY)
  });
  restarted.sandbox.convertMentalItemToTask(MENTAL_ID);

  const recoveredInbox = JSON.parse(restarted.values.get(MENTAL_KEY));
  assert.equal(restarted.sandbox.tasks.length, 1);
  assert.equal(restarted.calls.saveData, 0, 'recovery must link the existing task, not create another');
  assert.equal(recoveredInbox[0].convertedTaskId, committedMain.tasks[0].id);
  assert.equal(typeof recoveredInbox[0].resolvedAt, 'string');
  assert.equal(recoveredInbox[0].conversionToken, TOKEN);

  restarted.sandbox.convertMentalItemToTask(MENTAL_ID);
  assert.equal(restarted.sandbox.tasks.length, 1, 'a subsequent retry remains idempotent');
  assert.equal(restarted.calls.saveData, 0);
});

test('conversion does not create a task when its durable idempotency token cannot be saved', () => {
  const harness = createHarness({ failMentalWrites: 1 });

  harness.sandbox.convertMentalItemToTask(MENTAL_ID);

  const main = JSON.parse(harness.values.get(MAIN_KEY));
  const inbox = JSON.parse(harness.values.get(MENTAL_KEY));
  assert.equal(harness.calls.saveData, 0);
  assert.equal(main.tasks.length, 0);
  assert.equal(harness.sandbox.tasks.length, 0);
  assert.equal(inbox[0].conversionToken, undefined);
});

test('recovery fails closed when a conversion token points to a different task ID', () => {
  const task = makeTask({ id: 4, convertedFromMentalItemToken: TOKEN });
  const item = makeMentalItem({ conversionToken: TOKEN, convertedTaskId: 99 });
  const harness = createHarness({
    main: {
      schemaVersion: 2,
      settings: { lastTaskId: 4 },
      tasks: [task],
      dailyLogs: []
    },
    inbox: [item]
  });

  harness.sandbox.convertMentalItemToTask(MENTAL_ID);

  assert.equal(harness.sandbox.storageRecoveryRequired, true);
  assert.equal(harness.sandbox.tasks.length, 1);
  assert.equal(harness.calls.saveData, 0);
  assert.equal(harness.calls.mentalWrites, 0);
  assert.ok(harness.calls.alerts.length > 0);
});

function validateV2WithTasks(tasks) {
  const sandbox = {
    CURRENT_SCHEMA_VERSION: 2,
    VALID_STATUS: ['pending', 'done'],
    VALID_TYPES: ['معرفية'],
    _validateLastRecurringDates: () => true,
    _validateTaskCreditFields: () => true,
    _validateCreditOperationLedger: () => true,
    _isNativeStopwatchUuid(value) {
      return typeof value === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    },
    isValidCalendarDate: () => true,
    isValidLocalTime: () => true,
    isValidLocalDateTime: () => true,
    validateDailyLog: () => true
  };
  const validate = vm.runInNewContext('(' + validateSource + ')', sandbox);
  return validate({ schemaVersion: 2, tasks, dailyLogs: [] });
}

test('recovery refuses a conversion token shared by two mental items', () => {
  const inbox = [
    makeMentalItem({ conversionToken: TOKEN }),
    makeMentalItem({ id: MENTAL_ID + 1, conversionToken: TOKEN })
  ];
  const harness = createHarness({ inbox });

  harness.sandbox.convertMentalItemToTask(MENTAL_ID);

  assert.equal(harness.sandbox.storageRecoveryRequired, true);
  assert.equal(harness.sandbox.tasks.length, 0);
  assert.equal(harness.calls.saveData, 0);
  assert.equal(harness.calls.mentalWrites, 0);
  assert.ok(harness.calls.alerts.length > 0);
});

test('V2 validation accepts one valid conversion token and rejects malformed or duplicate tokens', () => {
  assert.equal(validateV2WithTasks([makeTask({
    convertedFromMentalItemToken: TOKEN
  })]), true);

  assert.equal(validateV2WithTasks([makeTask({
    convertedFromMentalItemToken: 'not-a-uuid'
  })]), false);

  assert.equal(validateV2WithTasks([
    makeTask({ id: 1, convertedFromMentalItemToken: TOKEN }),
    makeTask({ id: 2, convertedFromMentalItemToken: TOKEN })
  ]), false);
});
