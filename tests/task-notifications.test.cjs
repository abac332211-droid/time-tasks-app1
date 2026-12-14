'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const inlineScripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
  .map((match) => match[1])
  .filter((source) => source.trim());
const appScript = inlineScripts.find((source) => source.includes('APP_VERSION'));
assert.ok(appScript, 'application script is available');

function extractFunction(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp('(?:async\\s+)?function\\s+' + escaped + '\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}');
  const match = appScript.match(pattern);
  assert.ok(match, 'function ' + name + ' exists in index.html');
  return match[0];
}

function loadFunctions(names, context = {}) {
  const dependencies = new Set(names);
  if (names.some((name) => [
    '_syncTaskNotification',
    '_setCapacitorNotificationsEnabled',
    '_toggleCapacitorNotifications'
  ].includes(name))) dependencies.add('_checkExactAlarmPermission');
  if (names.some((name) => [
    '_syncTaskNotification',
    '_scheduleFocusPhaseNotification',
    '_sendCapacitorNotification'
  ].includes(name))) dependencies.add('_scheduleExactCapacitorNotification');
  const source = Array.from(dependencies).map(extractFunction).join('\n')
    + '\n({ ' + names.map((name) => name + ': ' + name).join(', ') + ' })';
  return vm.runInNewContext(source, context);
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function validTime(value) {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return false;
  const [hour, minute] = value.split(':').map(Number);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function makeNotificationHarness({ enabled = true, permission = 'granted', exactAlarm = 'granted', tasks = [], pending = [], failCancelAll = false, failScheduleTimes = 0 } = {}) {
  const calls = { cancel: [], schedule: [], checkPermissions: 0, requestPermissions: 0, checkExactNotificationSetting: 0, changeExactNotificationSetting: 0, cancelAll: 0 };
  let currentPending = pending.map((item) => ({ ...item }));
  let enabledState = enabled;
  let scheduleAttempts = 0;
  const LN = {
    async getPending() {
      return { notifications: currentPending.map((item) => ({ ...item })) };
    },
    async cancel(options) {
      const ids = (options.notifications || []).map((item) => item.id);
      calls.cancel.push(ids);
      if (failCancelAll) throw new Error('simulated pending cancellation failure');
      currentPending = currentPending.filter((item) => !ids.includes(item.id));
    },
    async checkPermissions() {
      calls.checkPermissions++;
      return { display: permission };
    },
    async requestPermissions() {
      calls.requestPermissions++;
      return { display: permission === 'prompt' ? 'granted' : permission };
    },
    async checkExactNotificationSetting() {
      calls.checkExactNotificationSetting++;
      return { exact_alarm: exactAlarm };
    },
    async changeExactNotificationSetting() {
      calls.changeExactNotificationSetting++;
      return { exact_alarm: exactAlarm };
    },
    async schedule(options) {
      scheduleAttempts++;
      calls.schedule.push(...options.notifications);
      if (scheduleAttempts <= failScheduleTimes) throw new Error('simulated schedule failure');
      const ids = options.notifications.map((item) => item.id);
      currentPending = currentPending.filter((item) => !ids.includes(item.id));
      currentPending.push(...options.notifications);
      return { notifications: options.notifications.map(({ id }) => ({ id })) };
    },
    async cancelAll() {
      calls.cancelAll++;
      if (failCancelAll) throw new Error('simulated cancel-all failure');
      currentPending = [];
    }
  };
  const context = {
    console,
    tasks,
    _getNotificationsPref: () => ({ enabled: enabledState }),
    _isTaskStorageLockHeld: () => true,
    _withTaskStorageLock(callback) { return Promise.resolve(callback()); },
    _hasCapacitorLocalNotifications: () => true,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: LN } } },
    isValidCalendarDate: validDate,
    isValidLocalTime: validTime,
    _setNotificationsPref: (value) => { enabledState = !!value; context.preference = enabledState; return true; },
    _queueAllTaskReminderSync: async () => true,
    _taskReminderSyncQueue: Promise.resolve(true),
    storageRecoveryRequired: false,
    preference: enabled
  };
  return { context, calls, pending: () => currentPending };
}

const reminderFunctions = [
  '_checkExactAlarmPermission',
  '_scheduleExactCapacitorNotification',
  '_taskNotificationId',
  '_taskReminderAt',
  '_cancelTaskNotification',
  '_syncTaskNotification',
  '_syncAllTaskNotifications',
  '_recordTaskReminderSyncResult'
];

test('task reminder IDs are stable and stay separate from the reserved focus notification ID', () => {
  const { _taskNotificationId } = loadFunctions(['_taskNotificationId']);
  const id = _taskNotificationId(123456789);
  assert.equal(id, _taskNotificationId(123456789));
  assert.ok(Number.isInteger(id));
  assert.ok(id >= 1 && id <= 1900000000);
  assert.notEqual(id, 2000000000);
  assert.equal(_taskNotificationId(0), null);
  assert.equal(_taskNotificationId(-1), null);
  assert.equal(_taskNotificationId(Number.MAX_SAFE_INTEGER + 1), null);
});

test('only pending tasks with a valid future local date and time have reminders', () => {
  const { _taskReminderAt } = loadFunctions(
    ['_taskReminderAt'],
    { isValidCalendarDate: validDate, isValidLocalTime: validTime }
  );
  const future = { id: 1, status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  assert.ok(_taskReminderAt(future).getTime() > Date.now());
  assert.equal(_taskReminderAt({ ...future, status: 'done' }), null);
  assert.equal(_taskReminderAt({ ...future, plannedTime: '' }), null);
  assert.equal(_taskReminderAt({ ...future, plannedDate: '2099-02-30' }), null);
  assert.equal(_taskReminderAt({ ...future, plannedTime: '25:00' }), null);
  assert.equal(_taskReminderAt({ ...future, plannedDate: '2000-01-01' }), null);
});

test('startup reconciliation schedules pending tasks and removes stale task reminders only', async () => {
  const task = { id: 15, name: 'مراجعة المشروع', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({
    tasks: [
      task,
      { id: 16, name: 'مكتملة', status: 'done', plannedDate: '2099-12-31', plannedTime: '23:59' },
      { id: 17, name: 'بلا وقت', status: 'pending', plannedDate: '2099-12-31', plannedTime: '' },
      { id: 18, name: 'قديمة', status: 'pending', plannedDate: '2000-01-01', plannedTime: '09:00' }
    ],
    pending: [
      { id: 999, extra: { kind: 'task-reminder', taskId: 'deleted-task' } },
      { id: 2000000000, extra: { kind: 'focus-transition' } }
    ]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);
  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.deepEqual(harness.calls.schedule.map((item) => item.id), [fns._taskNotificationId(task.id)]);
  assert.equal(harness.calls.schedule[0].title, 'تذكير بمهمة');
  assert.equal(harness.calls.schedule[0].schedule.allowWhileIdle, true);
  assert.equal(harness.calls.schedule[0].isExactNotification, true);
  assert.equal(harness.calls.schedule[0].isExactMandatory, true);
  const cancelled = harness.calls.cancel.flat();
  assert.ok(cancelled.includes(999));
  assert.ok(cancelled.includes(fns._taskNotificationId(task.id)));
  assert.ok(!cancelled.includes(2000000000));
  assert.equal(harness.calls.schedule.length, 1);
});

test('missing exact-alarm access preserves the previous task reminder and reports failed sync', async () => {
  const task = { id: 73, name: 'تذكير دقيق', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const { _taskNotificationId } = loadFunctions(['_taskNotificationId']);
  const reminderId = _taskNotificationId(73);
  const previous = {
    id: reminderId,
    title: 'تذكير بمهمة',
    body: 'التذكير القائم',
    schedule: { at: new Date(2099, 11, 31, 22, 30) },
    extra: { kind: 'task-reminder', taskId: '73' }
  };
  const harness = makeNotificationHarness({ tasks: [task], pending: [previous], exactAlarm: 'denied' });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(harness.calls.schedule.length, 0);
  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.equal(harness.calls.checkExactNotificationSetting, 1);
  assert.equal(harness.calls.cancel.length, 0, 'do not cancel the existing reminder without exact-alarm access');
  assert.equal(harness.calls.schedule.length, 0);
  assert.equal(harness.pending().length, 1);
  assert.equal(harness.pending()[0].body, 'التذكير القائم');
});

test('matching existing task reminders still report failed sync after exact-alarm access is revoked', async () => {
  const task = { id: 74, name: 'تذكير قائم', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({ tasks: [task], exactAlarm: 'denied' });
  const fns = loadFunctions(reminderFunctions, harness.context);
  const id = fns._taskNotificationId(task.id);
  const at = fns._taskReminderAt(task);
  harness.pending().push({
    id,
    title: 'تذكير بمهمة',
    body: 'تذكير قائم',
    schedule: { at },
    isExactNotification: true,
    isExactMandatory: true,
    extra: { kind: 'task-reminder', taskId: String(task.id), deliveryMode: 'allowWhileIdle' }
  });

  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.equal(harness.calls.checkExactNotificationSetting, 1);
  assert.equal(harness.calls.cancel.length, 0);
  assert.equal(harness.calls.schedule.length, 0);
  assert.equal(harness.pending().length, 1);
});

test('time-critical reminders require exact alarms and never accept an inexact fallback', async () => {
  const { _scheduleExactCapacitorNotification } = loadFunctions(['_scheduleExactCapacitorNotification']);
  const calls = { scheduled: [], cancelled: [] };
  const exact = await _scheduleExactCapacitorNotification({
    async schedule(options) {
      calls.scheduled.push(options);
      return { notifications: [{ id: 44 }] };
    },
    async cancel(options) { calls.cancelled.push(options.notifications); }
  }, { notifications: [{ id: 44, isExactNotification: true, isExactMandatory: true }] });
  assert.deepEqual(JSON.parse(JSON.stringify(exact)), { notifications: [{ id: 44 }] });
  assert.equal(calls.cancelled.length, 0);

  await assert.rejects(() => _scheduleExactCapacitorNotification({
    async schedule(options) {
      calls.scheduled.push(options);
      return { notifications: [{ id: 45 }], warning: {
        code: 'OS-PLUG-LNOT-0017',
        message: 'scheduled as inexact'
      } };
    },
    async cancel(options) { calls.cancelled.push(options.notifications); }
  }, { notifications: [{ id: 45, isExactNotification: true, isExactMandatory: true }] }),
  /downgraded an exact alarm/);
  assert.equal(calls.cancelled[0].length, 1);
  assert.equal(calls.cancelled[0][0].id, 45);
  assert.equal(calls.scheduled[0].notifications[0].isExactMandatory, true);
  assert.equal(calls.scheduled[1].notifications[0].isExactMandatory, true);
});

test('notification enabling opens exact-alarm settings and does not enable on denial', async () => {
  const harness = makeNotificationHarness({ enabled: false, permission: 'granted', exactAlarm: 'denied' });
  const alerts = [];
  harness.context.showAlertModal = (title, message) => alerts.push({ title, message });
  harness.context._updateNotifToggleUI = () => {};
  harness.context._queueAllTaskReminderSync = async () => true;
  const fns = loadFunctions(['_setNotificationsPrefWithLock', '_checkExactAlarmPermission', '_setCapacitorNotificationsEnabled'], harness.context);

  assert.equal(await fns._setCapacitorNotificationsEnabled(true), false);
  assert.equal(harness.calls.changeExactNotificationSetting, 1);
  assert.equal(harness.context.preference, false);
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].title, /المنبهات الدقيقة/);
});

test('Pomodoro and immediate focus notification paths require exact alarm delivery', () => {
  for (const name of ['_scheduleFocusPhaseNotification', '_sendCapacitorNotification']) {
    const source = extractFunction(name);
    assert.match(source, /_scheduleExactCapacitorNotification/);
    assert.match(source, /isExactNotification:\s*true/);
    assert.match(source, /isExactMandatory:\s*true/);
  }
  const source = extractFunction('_syncTaskNotification');
  assert.match(source, /_scheduleExactCapacitorNotification/);
  assert.ok((source.match(/isExactMandatory:\s*true/g) || []).length >= 2,
    'task reminder scheduling and rollback must both require exact alarms');
});

test('disabling notifications removes task reminders without cancelling unrelated focus notifications', async () => {
  const harness = makeNotificationHarness({
    enabled: false,
    tasks: [{ id: 3, status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' }],
    pending: [
      { id: 123, extra: { kind: 'task-reminder', taskId: '3' } },
      { id: 2000000000, extra: { kind: 'focus-transition' } }
    ]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);
  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.deepEqual(harness.calls.cancel, [[123]]);
  assert.equal(harness.calls.checkPermissions, 0);
  assert.equal(harness.calls.schedule.length, 0);
  assert.deepEqual(harness.pending().map((item) => item.id), [2000000000]);
});

test('revoked permission cancels task reminders instead of leaving stale alarms queued', async () => {
  const harness = makeNotificationHarness({
    permission: 'denied',
    tasks: [{ id: 4, status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' }],
    pending: [
      { id: 321, extra: { kind: 'task-reminder', taskId: '4' } },
      { id: 2000000000, extra: { kind: 'focus-transition' } }
    ]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);
  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.deepEqual(harness.calls.cancel, [[321]]);
  assert.equal(harness.calls.schedule.length, 0);
  assert.deepEqual(harness.pending().map((item) => item.id), [2000000000]);
});

test('native focus transition does not prompt for permission when a timer phase ends', async () => {
  const calls = { requests: 0, schedules: 0 };
  const context = {
    console,
    _hasCapacitorLocalNotifications: () => true,
    window: { Capacitor: { Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: 'denied' }),
      requestPermissions: async () => { calls.requests++; return { display: 'granted' }; },
      schedule: async () => { calls.schedules++; }
    } } } }
  };
  const send = vm.runInNewContext('(' + extractFunction('_sendCapacitorNotification') + ')', context);
  assert.equal(send('انتهت الجلسة', 'حان وقت الراحة'), true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(calls.requests, 0);
  assert.equal(calls.schedules, 0);
});

test('first native toggle requests permission instead of silently switching off the default preference', async () => {
  const harness = makeNotificationHarness({ enabled: true, permission: 'prompt' });
  const fns = loadFunctions(['_setNotificationsPrefWithLock', '_setCapacitorNotificationsEnabled', '_toggleCapacitorNotifications'], harness.context);
  const result = await fns._toggleCapacitorNotifications();
  assert.equal(result.enabled, true);
  assert.equal(result.ok, true);
  assert.equal(harness.calls.requestPermissions, 1);
  assert.equal(harness.context.preference, true);
});

test('revoked exact-alarm access reopens settings instead of toggling an enabled preference off', async () => {
  const harness = makeNotificationHarness({ enabled: true, permission: 'granted', exactAlarm: 'denied' });
  const alerts = [];
  harness.context.showAlertModal = (title, message) => alerts.push({ title, message });
  harness.context._updateNotifToggleUI = () => {};
  const fns = loadFunctions([
    '_setNotificationsPrefWithLock',
    '_checkExactAlarmPermission',
    '_setCapacitorNotificationsEnabled',
    '_toggleCapacitorNotifications'
  ], harness.context);
  const result = await fns._toggleCapacitorNotifications();

  assert.equal(result.enabled, false);
  assert.equal(result.ok, false);
  assert.equal(harness.calls.changeExactNotificationSetting, 1);
  assert.equal(harness.context.preference, false);
  assert.equal(alerts.length, 1);
});

test('enabling notifications reports a failed reminder reconciliation instead of false success', async () => {
  const harness = makeNotificationHarness({ enabled: false, permission: 'granted' });
  harness.context._queueAllTaskReminderSync = async () => false;
  const { _setCapacitorNotificationsEnabled } = loadFunctions(
    ['_setNotificationsPrefWithLock', '_setCapacitorNotificationsEnabled'],
    harness.context
  );

  const result = await _setCapacitorNotificationsEnabled(true);
  assert.equal(result, false);
  assert.equal(harness.context.preference, true);
});

test('re-enabling notifications reschedules an active Pomodoro phase alarm', async () => {
  const harness = makeNotificationHarness({ enabled: false, permission: 'granted' });
  let focusAlarmSchedules = 0;
  harness.context._focusTimer = { running: true, mode: 'pomodoro' };
  harness.context._scheduleFocusPhaseNotification = async () => {
    focusAlarmSchedules++;
    return true;
  };
  harness.context._queueAllTaskReminderSync = async () => true;
  const { _setNotificationsPrefWithLock, _setCapacitorNotificationsEnabled } = loadFunctions(
    ['_setNotificationsPrefWithLock', '_setCapacitorNotificationsEnabled'],
    harness.context
  );

  assert.equal(await _setCapacitorNotificationsEnabled(true), true);
  assert.equal(focusAlarmSchedules, 1);
  assert.equal(harness.context.preference, true);
});

test('cold startup reconciles the active Pomodoro alarm after elapsed-phase catch-up', () => {
  const start = appScript.indexOf('function _completeNormalStartupInit(');
  const end = appScript.indexOf('_setupMainStorageConflictListener();', start);
  assert.ok(start >= 0 && end > start, 'normal startup initializer is present');
  const startup = appScript.slice(start, end);
  assert.match(startup, /_catchUp\(true\);[\s\S]*?_scheduleFocusPhaseNotification\(\)/);
});

test('native timer restoration reconciles the active Pomodoro alarm after clock recovery', () => {
  const start = appScript.indexOf('function _restoreNativeStopwatchSessionAfterStartup(');
  const end = appScript.indexOf('function _scheduleNativeStopwatchRestore(', start);
  assert.ok(start >= 0 && end > start, 'native startup restoration function is present');
  const restore = appScript.slice(start, end);
  assert.match(restore, /_catchUp\(true\);[\s\S]*?_scheduleFocusPhaseNotification\(\)/);
});

test('saving tasks and app startup both queue reminder reconciliation', () => {
  const saveData = extractFunction('saveData');
  assert.match(saveData, /_queueAllTaskReminderSync\(\)/);
  const init = appScript.slice(appScript.indexOf('loadData();'));
  assert.match(init, /_queueAllTaskReminderSync\(\)/);
});



test('queued task reminder updates and cancellations run sequentially', async () => {
  const task = { id: 31, name: 'مهمة مجدولة', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({ tasks: [task], permission: 'granted' });
  const names = [
    '_taskNotificationId',
    '_taskReminderAt',
    '_cancelTaskNotification',
    '_syncTaskNotification',
    '_syncAllTaskNotifications',
    '_recordTaskReminderSyncResult',
    '_queueTaskReminderSync',
    '_queueTaskReminderCancellation'
  ];
  const fns = loadFunctions(names, harness.context);

  const update = fns._queueTaskReminderSync(task);
  const cancel = fns._queueTaskReminderCancellation(task.id);
  await Promise.all([update, cancel]);

  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].extra.taskId, '31');
  assert.equal(harness.calls.cancel.length, 2);
  assert.deepEqual(harness.pending(), []);
});

test('failed Capacitor 6 pending-notification cancellation restores the prior enabled preference', async () => {
  const harness = makeNotificationHarness({
    enabled: true,
    failCancelAll: true,
    pending: [
      { id: 777, extra: { kind: 'task-reminder', taskId: '42' } },
      { id: 2000000000, extra: { kind: 'focus-transition' } }
    ]
  });
  const { _setCapacitorNotificationsEnabled } = loadFunctions(
    ['_setNotificationsPrefWithLock', '_setCapacitorNotificationsEnabled'],
    harness.context
  );

  assert.equal(await _setCapacitorNotificationsEnabled(false), false);
  assert.equal(harness.context.preference, true);
  assert.deepEqual(harness.pending().map((item) => item.id), [777, 2000000000]);
  assert.equal(harness.calls.cancelAll, 0);
  assert.deepEqual(harness.calls.cancel, [[777, 2000000000]]);
});


test('startup reconciliation leaves an unchanged pending reminder untouched', async () => {
  const task = { id: 41, name: 'مهمة ثابتة', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const { _taskNotificationId, _taskReminderAt } = loadFunctions(
    ['_taskNotificationId', '_taskReminderAt'],
    { isValidCalendarDate: validDate, isValidLocalTime: validTime }
  );
  const id = _taskNotificationId(task.id);
  const at = _taskReminderAt(task);
  const harness = makeNotificationHarness({
    tasks: [task],
    pending: [{
      id,
      title: 'تذكير بمهمة',
      body: task.name,
      schedule: { at, allowWhileIdle: true },
      extra: { kind: 'task-reminder', taskId: String(task.id), deliveryMode: 'allowWhileIdle' }
    }]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.schedule.length, 0);
  assert.equal(harness.calls.cancel.length, 0);
});

test('startup reconciliation replaces a pending reminder when task title or due time changes', async () => {
  const task = { id: 42, name: 'العنوان الجديد', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const { _taskNotificationId, _taskReminderAt } = loadFunctions(
    ['_taskNotificationId', '_taskReminderAt'],
    { isValidCalendarDate: validDate, isValidLocalTime: validTime }
  );
  const id = _taskNotificationId(task.id);
  const oldAt = new Date(2099, 11, 31, 22, 59, 0, 0);
  const at = _taskReminderAt(task);
  const harness = makeNotificationHarness({
    tasks: [task],
    pending: [{
      id,
      title: 'تذكير بمهمة',
      body: 'العنوان السابق',
      schedule: { at: oldAt },
      extra: { kind: 'task-reminder', taskId: String(task.id) }
    }]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.cancel.length, 1);
  assert.equal(harness.calls.cancel[0][0], id);
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].body, task.name);
  assert.equal(new Date(harness.calls.schedule[0].schedule.at).getTime(), at.getTime());
});

test('failed replacement restores the previous reminder instead of leaving no reminder', async () => {
  const task = { id: 43, name: 'العنوان الجديد', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const { _taskNotificationId } = loadFunctions(['_taskNotificationId']);
  const id = _taskNotificationId(task.id);
  const previous = {
    id,
    title: 'تذكير بمهمة',
    body: 'العنوان السابق',
    schedule: { at: new Date(2099, 11, 31, 21, 30, 0, 0) },
    extra: { kind: 'task-reminder', taskId: String(task.id) }
  };
  const harness = makeNotificationHarness({
    tasks: [task],
    pending: [previous],
    failScheduleTimes: 1
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.equal(harness.calls.cancel.length, 1);
  assert.equal(harness.calls.schedule.length, 2, 'new schedule attempt followed by previous reminder restoration');
  assert.equal(harness.pending().length, 1);
  assert.equal(harness.pending()[0].body, 'العنوان السابق');
  assert.equal(new Date(harness.pending()[0].schedule.at).getTime(), new Date(previous.schedule.at).getTime());
  assert.equal(harness.pending()[0].schedule.allowWhileIdle, false);
});


test('native notification UI shows an enabled preference with failed reminder reconciliation', async () => {
  const harness = makeNotificationHarness({ enabled: true, permission: 'granted' });
  const button = { textContent: '', className: '', disabled: false };
  harness.context.document = { getElementById: () => button };
  harness.context._isCapacitor = () => true;
  harness.context._taskReminderSyncStatus = null;
  const fns = loadFunctions(
    ['_recordTaskReminderSyncResult', '_updateNotifToggleUI'],
    harness.context
  );

  assert.equal(fns._recordTaskReminderSyncResult(false), false);
  await Promise.resolve();
  assert.match(button.textContent, /المزامنة متعثرة/);
  assert.equal(button.className, 'btn-ghost');
});


test('successful single-reminder cancellation does not mask a prior full-sync failure', async () => {
  const task = { id: 51, name: 'مهمة', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({ tasks: [task], permission: 'granted' });
  harness.context._taskReminderSyncStatus = false;
  harness.context._taskReminderSyncQueue = Promise.resolve(true);
  const fns = loadFunctions([
    '_taskNotificationId',
    '_cancelTaskNotification',
    '_queueTaskReminderCancellation',
    '_recordTaskReminderSyncResult'
  ], harness.context);

  assert.equal(await fns._queueTaskReminderCancellation(task.id), true);
  assert.equal(harness.context._taskReminderSyncStatus, false);
});


test('invalid task reminder identifiers mark full reconciliation as incomplete', async () => {
  const task = { id: 0, name: 'معرّف غير صالح', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({ tasks: [task], permission: 'granted' });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.equal(harness.calls.schedule.length, 0);
});

test('colliding task reminder identifiers mark full reconciliation as incomplete', async () => {
  const tasks = [
    { id: 31, name: 'المهمة الأولى', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' },
    { id: 32, name: 'المهمة الثانية', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' }
  ];
  const harness = makeNotificationHarness({ tasks, permission: 'granted' });
  const context = Object.assign({}, harness.context, {
    _taskNotificationId: () => 501,
    _taskReminderAt: () => new Date(2099, 11, 31, 23, 59, 0, 0)
  });
  const fns = loadFunctions(['_syncTaskNotification', '_syncAllTaskNotifications'], context);

  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].id, 501);
});

test('full reconciliation after deleting a colliding task transfers the shared ID to the remaining task', async () => {
  const tasks = [
    { id: 31, name: 'المهمة الأولى', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' },
    { id: 32, name: 'المهمة الثانية', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' }
  ];
  const harness = makeNotificationHarness({
    tasks,
    permission: 'granted',
    pending: [{
      id: 501,
      title: 'تذكير بمهمة',
      body: 'المهمة الأولى',
      schedule: { at: new Date(2099, 11, 31, 23, 59, 0, 0) },
      extra: { kind: 'task-reminder', taskId: '31' }
    }]
  });
  const context = Object.assign({}, harness.context, {
    _taskNotificationId: () => 501,
    _taskReminderAt: () => new Date(2099, 11, 31, 23, 59, 0, 0)
  });
  const fns = loadFunctions(['_syncTaskNotification', '_syncAllTaskNotifications'], context);

  tasks.splice(0, 1);
  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.pending().length, 1);
  assert.equal(harness.pending()[0].id, 501);
  assert.equal(harness.pending()[0].extra.taskId, '32');
  assert.equal(harness.pending()[0].body, 'المهمة الثانية');
});

test('legacy pending reminders are upgraded to allow delivery during device idle', async () => {
  const task = { id: 19, name: 'تذكير قديم', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const { _taskNotificationId, _taskReminderAt } = loadFunctions(
    ['_taskNotificationId', '_taskReminderAt'],
    { isValidCalendarDate: validDate, isValidLocalTime: validTime }
  );
  const id = _taskNotificationId(task.id);
  const at = _taskReminderAt(task);
  const harness = makeNotificationHarness({
    tasks: [task],
    pending: [{
      id,
      title: 'تذكير بمهمة',
      body: task.name,
      schedule: { at },
      extra: { kind: 'task-reminder', taskId: String(task.id) }
    }]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.cancel.length, 1);
  assert.equal(harness.calls.cancel[0][0], id);
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].schedule.allowWhileIdle, true);
  assert.equal(harness.calls.schedule[0].extra.deliveryMode, 'allowWhileIdle');
  assert.equal(harness.pending()[0].extra.deliveryMode, 'allowWhileIdle');
});

test('task reminder tap navigates to its task only after startup is ready', () => {
  const task = { id: 15, name: 'مهمة التذكير', status: 'pending' };
  const calls = { page: null, render: 0, scroll: 0, focus: 0, toast: [] };
  const allButton = {
    getAttribute: (name) => name === 'onclick' ? "setFilter('all', this)" : null,
    classList: { add() { allButton.active = true; }, remove() { allButton.active = false; } },
    setAttribute(name, value) { allButton[name] = value; }
  };
  const urgentButton = {
    getAttribute: (name) => name === 'onclick' ? "setFilter('urgent', this)" : null,
    classList: { add() { urgentButton.active = true; }, remove() { urgentButton.active = false; } },
    setAttribute(name, value) { urgentButton[name] = value; }
  };
  const card = {
    setAttribute() {},
    focus() { calls.focus++; },
    scrollIntoView() { calls.scroll++; }
  };
  const searchInput = { value: 'بحث سابق' };
  const typeFilter = { value: 'معرفية' };
  const navButton = {};
  const document = {
    getElementById(id) {
      if (id === 'searchInput') return searchInput;
      if (id === 'typeFilter') return typeFilter;
      if (id === 'task-card-15') return card;
      return null;
    },
    querySelectorAll() { return [allButton, urgentButton]; },
    querySelector() { return navButton; }
  };
  const context = {
    console,
    tasks: [task],
    currentFilter: 'urgent',
    _appInitCompleted: false,
    storageRecoveryRequired: false,
    document,
    setTimeout(callback) { callback(); },
    showPage(name, button) { calls.page = { name, button }; },
    renderTasks() { calls.render++; },
    showToast(message) { calls.toast.push(message); }
  };
  const fns = loadFunctions([
    '_openTaskFromNotification',
    '_flushPendingTaskNotificationOpen',
    '_handleTaskNotificationActionPerformed'
  ], context);

  assert.equal(fns._handleTaskNotificationActionPerformed({
    actionId: 'tap',
    notification: { extra: { kind: 'task-reminder', taskId: '15' } }
  }), true);
  assert.equal(calls.page, null, 'navigation waits for startup');

  context._appInitCompleted = true;
  assert.equal(fns._flushPendingTaskNotificationOpen(), true);
  assert.equal(context.currentFilter, 'all');
  assert.equal(searchInput.value, '');
  assert.equal(typeFilter.value, '');
  assert.equal(calls.page.name, 'tasks');
  assert.equal(calls.page.button, navButton);
  assert.equal(calls.render, 1);
  assert.equal(allButton.active, true);
  assert.equal(urgentButton.active, false);
  assert.equal(calls.scroll, 1);
  assert.equal(calls.focus, 1);
  assert.deepEqual(calls.toast, []);
});

test('task reminder action handler ignores focus notifications and dismissal actions', () => {
  const context = {
    tasks: [],
    _appInitCompleted: true,
    storageRecoveryRequired: false,
    document: {},
    currentFilter: 'all'
  };
  const fns = loadFunctions(['_handleTaskNotificationActionPerformed'], context);
  assert.equal(fns._handleTaskNotificationActionPerformed({
    actionId: 'tap',
    notification: { extra: { kind: 'focus-transition', taskId: '15' } }
  }), false);
  assert.equal(fns._handleTaskNotificationActionPerformed({
    actionId: 'dismiss',
    notification: { extra: { kind: 'task-reminder', taskId: '15' } }
  }), false);
});

test('focus phase notification is scheduled ahead with system sound defaults and Doze allowance', async () => {
  const calls = { scheduled: null };
  const context = {
    console, Date,
    _focusTimer: { running: true, mode: 'pomodoro', phase: 'work', taskId: 7, sessionStartAt: 123 },
    tasks: [{ id: 7, name: 'اختبار' }],
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _phaseTargetSec: () => 1500,
    _getElapsedSec: () => 300,
    window: { Capacitor: { Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: 'granted' }),
      schedule: async value => { calls.scheduled = value.notifications[0]; }
    } } } }
  };
  const fns = loadFunctions(['_scheduleFocusPhaseNotification'], context);
  assert.equal(await fns._scheduleFocusPhaseNotification(), true);
  assert.equal(calls.scheduled.id, 2000000000);
  assert.equal(calls.scheduled.schedule.allowWhileIdle, true);
  assert.ok(new Date(calls.scheduled.schedule.at).getTime() > Date.now());
  assert.equal(Object.prototype.hasOwnProperty.call(calls.scheduled, 'sound'), false);
  assert.equal(calls.scheduled.extra.kind, 'focus-transition');
});

test('focus phase notification cancellation uses Capacitor 6 getPending and cancel APIs', async () => {
  const calls = [];
  const context = {
    console,
    _hasCapacitorLocalNotifications: () => true,
    window: { Capacitor: { Plugins: { LocalNotifications: {
      getPending: async () => ({ notifications: [
        { id: 2000000000, extra: { kind: 'focus-transition' } },
        { id: 44, extra: { kind: 'task-reminder' } }
      ] }),
      cancel: async value => calls.push(value.notifications.map(item => item.id))
    } } } }
  };
  const fns = loadFunctions(['_cancelFocusPhaseNotification'], context);
  assert.equal(await fns._cancelFocusPhaseNotification(), true);
  assert.deepEqual(calls, [[2000000000]]);
});
