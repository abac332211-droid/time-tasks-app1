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
  const needsCancellationVerifier = names.some(name =>
    ['_cancelTaskNotification', '_syncTaskNotification', '_syncAllTaskNotifications'].includes(name)
  );
  const sourceNames = needsCancellationVerifier && !names.includes('_cancelTaskNotificationsAndVerify')
    ? ['_cancelTaskNotificationsAndVerify'].concat(names)
    : names;
  const source = sourceNames.map(extractFunction).join('\n')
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

function makeNotificationHarness({ enabled = true, permission = 'granted', tasks = [], pending = [], failCancelAll = false, failCancelTimes = 0, partialCancelFailure = false, failCancelVerification = false, failScheduleTimes = 0, failCreateChannel = false, android = false, exactAlarm = 'granted', scheduleWarning = false, failExactAlarmCheck = false } = {}) {
  const calls = { cancel: [], schedule: [], createChannel: [], getPending: 0, checkPermissions: 0, requestPermissions: 0, cancelAll: 0, checkExactNotificationSetting: 0, changeExactNotificationSetting: 0 };
  const initialPendingSnapshot = pending.map((item) => ({ ...item }));
  let currentPending = pending.map((item) => ({ ...item }));
  let enabledState = enabled;
  let scheduleAttempts = 0;
  let cancelAttempts = 0;
  const LN = {
    async getPending() {
      calls.getPending++;
      if (failCancelVerification && cancelAttempts > 0) {
        return { notifications: initialPendingSnapshot.map((item) => ({ ...item })) };
      }
      return { notifications: currentPending.map((item) => ({ ...item })) };
    },
    async cancel(options) {
      const ids = (options.notifications || []).map((item) => item.id);
      calls.cancel.push(Array.from(ids));
      cancelAttempts++;
      if (failCancelAll || cancelAttempts <= failCancelTimes) {
        if (partialCancelFailure) {
          let removedOne = false;
          currentPending = currentPending.filter((item) => {
            if (!removedOne && ids.includes(item.id)) { removedOne = true; return false; }
            return true;
          });
        }
        throw new Error('simulated pending cancellation failure');
      }
      currentPending = currentPending.filter((item) => !ids.includes(item.id));
    },
    async createChannel(channel) {
      calls.createChannel.push({ ...channel });
      if (failCreateChannel) throw new Error('simulated Android channel creation failure');
    },
    async checkPermissions() {
      calls.checkPermissions++;
      return { display: permission };
    },
    async checkExactNotificationSetting() {
      calls.checkExactNotificationSetting++;
      if (failExactAlarmCheck) throw new Error('simulated exact-alarm probe failure');
      return { exact_alarm: exactAlarm };
    },
    async changeExactNotificationSetting() {
      calls.changeExactNotificationSetting++;
      return { exact_alarm: exactAlarm };
    },
    async requestPermissions() {
      calls.requestPermissions++;
      return { display: permission === 'prompt' ? 'granted' : permission };
    },
    async schedule(options) {
      scheduleAttempts++;
      calls.schedule.push(...options.notifications);
      if (scheduleAttempts <= failScheduleTimes) throw new Error('simulated schedule failure');
      const ids = options.notifications.map((item) => item.id);
      currentPending = currentPending.filter((item) => !ids.includes(item.id));
      currentPending.push(...options.notifications);
      const result = { notifications: options.notifications.map(({ id }) => ({ id })) };
      if (scheduleWarning && options.notifications.some(item => item.isExactNotification !== false))
        result.warning = { code: 'OS-PLUG-LNOT-0017', message: 'Unable to schedule an exact alarm due to lack of permissions. Scheduled as an inexact alarm instead.' };
      return result;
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
    window: { Capacitor: { getPlatform: () => android ? 'android' : 'web', Plugins: { LocalNotifications: LN } } },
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
  '_updateExactAlarmAccessUI',
  '_getLocalNotificationPlatformKind',
  '_isAndroidLocalNotificationPlatform',
  '_checkAndroidExactAlarmAccess',
  '_ensureAndroidNotificationChannels',
  '_scheduleNativeLocalNotifications',
  '_taskNotificationId',
  '_taskReminderAt',
  '_cancelTaskNotificationsAndVerify',
  '_cancelTaskNotification',
  '_syncTaskNotification',
  '_syncAllTaskNotifications',
  '_recordTaskReminderSyncResult'
];

test('only a missing notification preference defaults to enabled; corrupt and unreadable values fail closed', () => {
  function readPreference(raw, shouldThrow) {
    const context = {
      NOTIFICATIONS_KEY: 'timeTasksApp_notifications',
      _secondaryStorageBaselines: Object.create(null),
      localStorage: {
        getItem(key) {
          assert.equal(key, 'timeTasksApp_notifications');
          if (shouldThrow) throw new Error('storage read denied');
          return raw;
        }
      }
    };
    const fns = loadFunctions(['_trackSecondaryStorageRead', '_getNotificationsPref'], context);
    return JSON.parse(JSON.stringify(fns._getNotificationsPref()));
  }

  assert.deepEqual(readPreference(null, false), { enabled: true, valid: true });
  assert.deepEqual(readPreference('{"enabled":false}', false), { enabled: false, valid: true });
  assert.deepEqual(readPreference('{"enabled":true}', false), { enabled: true, valid: true });
  assert.deepEqual(readPreference('{broken-json', false), { enabled: false, valid: false });
  assert.deepEqual(readPreference('{"enabled":"false"}', false), { enabled: false, valid: false });
  assert.deepEqual(readPreference('[]', false), { enabled: false, valid: false });
  assert.deepEqual(readPreference(null, true), { enabled: false, valid: false });
});

test('task reminder IDs are stable and stay separate from the reserved focus notification ID', () => {
  const { _taskNotificationId } = loadFunctions(['_taskNotificationId']);
  const id = _taskNotificationId(123456789);
  assert.equal(id, _taskNotificationId(123456789));
  assert.ok(Number.isInteger(id));
  assert.ok(id >= 1 && id <= 1900000000);
  assert.notEqual(id, 2000000000);
  assert.notEqual(id, 2000000001);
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

test('startup reconciliation migrates previously scheduled task reminders to the versioned sound/vibration channel', async () => {
  const task = { id: 63, name: 'تذكير قديم', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const taskId = loadFunctions(['_taskNotificationId'])._taskNotificationId(task.id);
  const oldAt = new Date(2099, 11, 31, 23, 59);
  const harness = makeNotificationHarness({
    android: true,
    exactAlarm: 'denied',
    tasks: [task],
    pending: [{
      id: taskId,
      title: 'تذكير بمهمة',
      body: task.name,
      schedule: { at: oldAt, allowWhileIdle: true },
      extra: { kind: 'task-reminder', taskId: String(task.id), deliveryMode: 'allowWhileIdle', exactAlarmMode: 'inexact' }
    }]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.schedule.length, 1,
    'an older reminder without channelVersion must be migrated once');
  assert.equal(harness.calls.schedule[0].id, taskId);
  assert.equal(harness.calls.schedule[0].channelId, 'timetasks-task-reminders-v1');
  assert.equal(harness.calls.schedule[0].extra.channelVersion, 'v1');
  assert.equal(harness.pending()[0].extra.channelVersion, 'v1');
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
  const cancelled = harness.calls.cancel.flat();
  assert.ok(cancelled.includes(999));
  assert.ok(cancelled.includes(fns._taskNotificationId(task.id)));
  assert.ok(!cancelled.includes(2000000000));
  assert.equal(harness.calls.schedule.length, 1);
});

test('single task reminder cancellation fails when Android still reports the ID as pending', async () => {
  const id = loadFunctions(['_taskNotificationId'])._taskNotificationId(5);
  const harness = makeNotificationHarness({
    failCancelVerification: true,
    pending: [{ id, extra: { kind: 'task-reminder', taskId: '5' } }]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);
  assert.equal(await fns._cancelTaskNotification(5), false);
  assert.equal(harness.calls.cancel.length, 1);
  assert.equal(harness.calls.getPending, 1);
});

test('full reconciliation fails when a stale task reminder remains after cancellation', async () => {
  const harness = makeNotificationHarness({
    failCancelVerification: true,
    tasks: [],
    pending: [{ id: 556, extra: { kind: 'task-reminder', taskId: '6' } }]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);
  assert.equal(await fns._syncAllTaskNotifications(), false);
  assert.equal(harness.calls.getPending, 2);
  assert.equal(harness.calls.schedule.length, 0);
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
  assert.equal(await send('انتهت الجلسة', 'حان وقت الراحة'), false,
    'the async native sender reports that no notification was scheduled without display permission');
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

test('notification preference cannot change while a focus session is running', async () => {
  const harness = makeNotificationHarness({ enabled: true, permission: 'granted' });
  let toastCalls = 0;
  const context = Object.assign({}, harness.context, {
    _focusTimer: { running: true, mode: 'pomodoro' },
    _unlockAudioContext() {},
    _updateNotifToggleUI() {},
    showToast() { toastCalls++; }
  });
  const fns = loadFunctions([
    '_isNotificationToggleLocked',
    '_setNotificationsPrefWithLock',
    '_setCapacitorNotificationsEnabled',
    'toggleNotifications'
  ], context);

  assert.equal(fns._isNotificationToggleLocked(), true);
  assert.equal(await fns._setCapacitorNotificationsEnabled(false), false,
    'the internal setter must also enforce the active-session lock');
  assert.equal(fns.toggleNotifications(), false,
    'the user-facing action must stop before requesting permission or cancelling alarms');
  assert.equal(toastCalls, 1);
  assert.equal(harness.calls.cancel.length, 0);
  assert.equal(harness.calls.requestPermissions, 0);
  assert.equal(context.preference, true);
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
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_scheduleNativeLocalNotifications',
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

test('notification disable is rejected when the post-cancel pending read-back still shows an owned alarm', async () => {
  const harness = makeNotificationHarness({
    enabled: true,
    failCancelVerification: true,
    pending: [{ id: 777, extra: { kind: 'task-reminder', taskId: '42' } }]
  });
  harness.context._updateNotifToggleUI = () => {};
  harness.context._queueAllTaskReminderSync = async () => true;
  const fns = loadFunctions(
    ['_setNotificationsPrefWithLock', '_setCapacitorNotificationsEnabled'],
    harness.context
  );

  assert.equal(await fns._setCapacitorNotificationsEnabled(false), false);
  assert.equal(harness.context.preference, true,
    'the preference must roll back when Android still reports a scheduled TimeTasks alarm');
  assert.equal(harness.calls.getPending, 2);
  assert.equal(harness.calls.cancel.length, 1);
});

test('disabling notifications cancels only TimeTasks-owned alarms and verifies the remaining list', async () => {
  const harness = makeNotificationHarness({
    enabled: true,
    pending: [
      { id: 701, extra: { kind: 'task-reminder', taskId: '7' } },
      { id: 2000000000, extra: { kind: 'focus-transition' } },
      { id: 2000000001, extra: { kind: 'focus-immediate' } },
      { id: 9901, extra: { kind: 'third-party' } }
    ]
  });
  harness.context._updateNotifToggleUI = () => {};
  const fns = loadFunctions(
    ['_setNotificationsPrefWithLock', '_setCapacitorNotificationsEnabled'],
    harness.context
  );

  assert.equal(await fns._setCapacitorNotificationsEnabled(false), true);
  assert.equal(harness.context.preference, false);
  assert.deepEqual(JSON.parse(JSON.stringify(harness.calls.cancel)), [[701, 2000000000, 2000000001]]);
  assert.deepEqual(harness.pending().map(item => item.id), [9901],
    'unrelated plugin notifications must not be cancelled by TimeTasks preference');
  assert.equal(harness.calls.getPending, 2,
    'the app must verify cancellation using a second native pending-list read');
});

test('failed pending-notification cancellation restores the prior enabled preference', async () => {
  const harness = makeNotificationHarness({
    enabled: true,
    failCancelAll: true,
    pending: [
      { id: 777, extra: { kind: 'task-reminder', taskId: '42' } },
      { id: 2000000000, extra: { kind: 'focus-transition' } }
    ]
  });
  harness.context._updateNotifToggleUI = () => {};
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

test('partial cancellation restores task and active Pomodoro notifications and reports the stored preference', async () => {
  const task = { id: 64, name: 'مهمة تستعاد', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const taskId = loadFunctions(['_taskNotificationId'])._taskNotificationId(task.id);
  const taskAt = new Date(2099, 11, 31, 23, 59);
  const harness = makeNotificationHarness({
    enabled: true,
    android: true,
    exactAlarm: 'denied',
    failCancelTimes: 1,
    partialCancelFailure: true,
    tasks: [task],
    pending: [
      { id: taskId, title: 'تذكير بمهمة', body: task.name, schedule: { at: taskAt, allowWhileIdle: true }, extra: { kind: 'task-reminder', taskId: String(task.id), deliveryMode: 'allowWhileIdle', exactAlarmMode: 'inexact', channelVersion: 'v1' } },
      { id: 2000000000, title: 'انتهاء التركيز', body: 'مرحلة التركيز', schedule: { at: new Date(Date.now() + 120000), allowWhileIdle: true }, extra: { kind: 'focus-transition', channelVersion: 'v1' } }
    ]
  });
  harness.context._focusTimer = { running: false, mode: 'pomodoro', phase: 'work' };
  harness.context._updateNotifToggleUI = () => {};
  let fns;
  harness.context._queueAllTaskReminderSync = () => fns._syncAllTaskNotifications();
  fns = loadFunctions([
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_ensureAndroidNotificationChannels',
    '_scheduleNativeLocalNotifications',
    '_taskNotificationId',
    '_taskReminderAt',
    '_syncTaskNotification',
    '_syncAllTaskNotifications',
    '_recordTaskReminderSyncResult',
    '_scheduleFocusPhaseNotification',
    '_setNotificationsPrefWithLock',
    '_setCapacitorNotificationsEnabled',
    '_toggleCapacitorNotifications'
  ], harness.context);

  const result = await fns._toggleCapacitorNotifications();
  assert.equal(result.ok, false);
  assert.equal(result.requestedEnabled, false);
  assert.equal(result.enabled, true, 'the returned state must be the preference actually persisted after rollback');
  assert.equal(harness.context.preference, true);
  assert.deepEqual(harness.pending().map(item => item.id).sort((a, b) => a - b), [taskId, 2000000000]);
  assert.deepEqual(JSON.parse(JSON.stringify(harness.calls.cancel)), [[taskId, 2000000000], [taskId]]);
  assert.equal(harness.calls.schedule.filter(item => item.id === taskId).length, 1,
    'the partially removed task reminder is restored after rolling back the preference');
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
    ['_recordTaskReminderSyncResult', '_isNotificationToggleLocked', '_updateNotifToggleUI'],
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
  const fns = loadFunctions([
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_scheduleNativeLocalNotifications',
    '_syncTaskNotification',
    '_syncAllTaskNotifications'
  ], context);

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
  const fns = loadFunctions([
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_scheduleNativeLocalNotifications',
    '_syncTaskNotification',
    '_syncAllTaskNotifications'
  ], context);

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
    actionId: 'tap',
    notification: { extra: { kind: 'focus-immediate', taskId: '15' } }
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
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: 'granted' }),
      createChannel: async () => {},
      schedule: async value => {
        calls.scheduled = value.notifications[0];
        return { notifications: value.notifications.map(({ id }) => ({ id })) };
      }
    } } } }
  };
  const fns = loadFunctions([
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_ensureAndroidNotificationChannels',
    '_scheduleNativeLocalNotifications',
    '_scheduleFocusPhaseNotification'
  ], context);
  assert.equal(await fns._scheduleFocusPhaseNotification(), true);
  assert.equal(calls.scheduled.id, 2000000000);
  assert.equal(calls.scheduled.channelId, 'timetasks-focus-alerts-v1');
  assert.equal(calls.scheduled.schedule.allowWhileIdle, true);
  assert.ok(new Date(calls.scheduled.schedule.at).getTime() > Date.now());
  assert.equal(Object.prototype.hasOwnProperty.call(calls.scheduled, 'sound'), false);
  assert.equal(calls.scheduled.extra.kind, 'focus-transition');
});

test('focus phase notification cancellation verifies removal and preserves other pending notifications', async () => {
  const calls = [];
  let pending = [
    { id: 2000000000, extra: { kind: 'focus-transition' } },
    { id: 2000000001, extra: { kind: 'focus-immediate' } },
    { id: 44, extra: { kind: 'task-reminder' } }
  ];
  let reads = 0;
  const context = {
    console,
    _hasCapacitorLocalNotifications: () => true,
    window: { Capacitor: { Plugins: { LocalNotifications: {
      getPending: async () => {
        reads++;
        return { notifications: pending.slice() };
      },
      cancel: async value => {
        const ids = value.notifications.map(item => item.id);
        calls.push(ids);
        pending = pending.filter(item => !ids.includes(item.id));
      }
    } } } }
  };
  const fns = loadFunctions(['_cancelFocusPhaseNotification'], context);
  assert.equal(await fns._cancelFocusPhaseNotification(), true);
  assert.deepEqual(calls, [[2000000000]],
    'cancelling the phase alarm must not cancel a separate immediate focus notification');
  assert.equal(reads, 2, 'the native pending list must be re-read after cancellation');
  assert.deepEqual(pending.map(item => item.id), [2000000001, 44]);
});

test('Android falls back safely when dedicated notification channel creation fails', async () => {
  const harness = makeNotificationHarness({
    android: true,
    failCreateChannel: true,
    exactAlarm: 'denied'
  });
  const fns = loadFunctions(reminderFunctions, harness.context);
  const LN = harness.context.window.Capacitor.Plugins.LocalNotifications;

  const result = await fns._scheduleNativeLocalNotifications(LN, [
    { id: 84, title: 'تذكير احتياطي', schedule: { at: new Date(Date.now() + 60000) }, extra: { kind: 'task-reminder' } }
  ], false);

  assert.equal(result.ok, true,
    'channel failure must use the plugin default channel instead of preventing reminder delivery');
  assert.equal(harness.calls.createChannel.length, 2,
    'both dedicated channels are attempted before Promise.all reports a channel failure');
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].channelId, undefined);
  assert.equal(harness.calls.schedule[0].extra.channelVersion, 'default');
  assert.equal(harness.context.window._nativeNotificationChannelsState, 'fallback');
});

test('Android creates independent task/focus alert channels with sound and vibration before scheduling', async () => {
  const harness = makeNotificationHarness({ android: true, exactAlarm: 'denied' });
  const fns = loadFunctions(reminderFunctions, harness.context);
  const LN = harness.context.window.Capacitor.Plugins.LocalNotifications;
  const result = await fns._scheduleNativeLocalNotifications(LN, [
    { id: 81, title: 'تذكير', schedule: { at: new Date(Date.now() + 60000) }, extra: { kind: 'task-reminder' } },
    { id: 2000000000, title: 'تركيز', schedule: { at: new Date(Date.now() + 60000) }, extra: { kind: 'focus-transition' } }
  ], false);

  assert.equal(result.ok, true);
  assert.equal(harness.calls.createChannel.length, 2);
  assert.deepEqual(harness.calls.createChannel.map(channel => channel.id), [
    'timetasks-task-reminders-v1',
    'timetasks-focus-alerts-v1'
  ]);
  assert.ok(harness.calls.createChannel.every(channel => channel.vibration === true));
  assert.ok(harness.calls.createChannel.every(channel => channel.sound === 'timetasks_notification_v1.wav'));
  assert.equal(harness.calls.schedule[0].channelId, 'timetasks-task-reminders-v1');
  assert.equal(harness.calls.schedule[1].channelId, 'timetasks-focus-alerts-v1');

  await fns._scheduleNativeLocalNotifications(LN, [
    { id: 82, title: 'تذكير آخر', schedule: { at: new Date(Date.now() + 60000) }, extra: { kind: 'task-reminder' } }
  ], false);
  assert.equal(harness.calls.createChannel.length, 2, 'channel creation should be idempotent for the app session');
});


test('Android task reminders explicitly use the inexact fallback when exact-alarm access is denied', async () => {
  const task = { id: 61, name: 'تذكير تقريبي', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({ android: true, exactAlarm: 'denied', tasks: [task] });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.checkExactNotificationSetting, 1);
  assert.equal(harness.calls.changeExactNotificationSetting, 0,
    'startup reconciliation must never open Android Settings');
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].isExactNotification, false);
  assert.equal(harness.calls.schedule[0].extra.exactAlarmMode, 'inexact');
});

test('Android task reminders request exact scheduling only after the special access check grants it', async () => {
  const task = { id: 62, name: 'تذكير دقيق', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({ android: true, exactAlarm: 'granted', tasks: [task] });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.checkExactNotificationSetting, 2,
    'the central scheduler re-checks immediately before the native schedule call');
  assert.equal(harness.calls.changeExactNotificationSetting, 0);
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].isExactNotification, true);
  assert.equal(harness.calls.schedule[0].extra.exactAlarmMode, 'exact');
});

test('an Android ScheduleResult warning is recorded as inexact rather than exact success', async () => {
  const task = { id: 63, name: 'تذكير مع تحذير', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({
    android: true, exactAlarm: 'granted', scheduleWarning: true, tasks: [task]
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true,
    'the notification exists, but its precision must be degraded rather than reported as exact');
  assert.equal(harness.calls.schedule.length, 2,
    'the warning result is re-submitted with an explicit inexact request');
  assert.equal(harness.calls.schedule[0].isExactNotification, true);
  assert.equal(harness.calls.schedule[1].isExactNotification, false);
  assert.equal(harness.calls.schedule[1].extra.exactAlarmMode, 'inexact');
  assert.equal(harness.pending()[0].extra.exactAlarmMode, 'inexact',
    'persisted notification metadata must describe the actual fallback mode');
  assert.equal(harness.context.window._nativeNotificationPrecisionState, 'inexact');
  assert.equal(harness.context.window._nativeNotificationScheduleWarning.code, 'OS-PLUG-LNOT-0017');
});

test('Android Pomodoro scheduling uses inexact fallback without asking for exact-alarm access', async () => {
  const calls = { scheduled: null, exactChecks: 0, exactChanges: 0 };
  const context = {
    console,
    Date,
    _focusTimer: { running: true, mode: 'pomodoro', phase: 'work', taskId: 7, sessionStartAt: 123 },
    tasks: [{ id: 7, name: 'اختبار' }],
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _phaseTargetSec: () => 1500,
    _getElapsedSec: () => 300,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: 'granted' }),
      checkExactNotificationSetting: async () => { calls.exactChecks++; return { exact_alarm: 'denied' }; },
      changeExactNotificationSetting: async () => { calls.exactChanges++; return { exact_alarm: 'granted' }; },
      schedule: async value => {
        calls.scheduled = value.notifications[0];
        return { notifications: [{ id: value.notifications[0].id }] };
      }
    } } } }
  };
  const fns = loadFunctions([
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_scheduleNativeLocalNotifications',
    '_scheduleFocusPhaseNotification'
  ], context);

  assert.equal(await fns._scheduleFocusPhaseNotification(), true);
  assert.equal(calls.exactChecks, 1);
  assert.equal(calls.exactChanges, 0);
  assert.equal(calls.scheduled.isExactNotification, false);
  assert.equal(calls.scheduled.id, 2000000000);
});

test('explicit exact-alarm settings flow waits for Arabic confirmation before opening Android Settings', async () => {
  const calls = { changed: 0, confirmedTitle: '', confirmedBody: '', confirm: null, alerts: [] };
  const context = {
    console,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
      changeExactNotificationSetting: async () => { calls.changed++; return { exact_alarm: 'granted' }; }
    } } } },
    document: { getElementById: () => null },
    showConfirmModal(title, body, onConfirm) {
      calls.confirmedTitle = title;
      calls.confirmedBody = body;
      calls.confirm = onConfirm;
    },
    showAlertModal(...args) { calls.alerts.push(args); },
    showToast() {},
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => true,
    _focusTimer: { running: false, mode: 'pomodoro' }
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications',
    '_refreshExactAlarmAccessUI',
    'configureExactAlarmAccess'
  ], context);

  assert.equal(fns.configureExactAlarmAccess(), true);
  assert.equal(calls.changed, 0, 'the settings screen is not opened before user confirmation');
  assert.match(calls.confirmedBody, /المنبهات والتذكيرات/);
  assert.match(calls.confirmedBody, /وقت تقريبي/);
  assert.equal(typeof calls.confirm, 'function');
  await calls.confirm();
  assert.equal(calls.changed, 1);
  assert.equal(calls.alerts.length, 0);
});


test('Android task reminder preserves an inexact notification when exact-alarm status cannot be read', async () => {
  const task = { id: 64, name: 'تذكير مع فشل فحص الإذن', status: 'pending', plannedDate: '2099-12-31', plannedTime: '23:59' };
  const harness = makeNotificationHarness({
    android: true, tasks: [task], failExactAlarmCheck: true
  });
  const fns = loadFunctions(reminderFunctions, harness.context);

  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(harness.calls.checkExactNotificationSetting, 1);
  assert.equal(harness.calls.changeExactNotificationSetting, 0);
  assert.equal(harness.calls.schedule.length, 1);
  assert.equal(harness.calls.schedule[0].isExactNotification, false);
  assert.equal(harness.context.window._nativeExactAlarmAccessState, 'unavailable');
});

test('explicit exact-alarm settings flow honors denial and keeps the approximate fallback', async () => {
  const calls = { changed: 0, confirm: null, alerts: [], toasts: [] };
  const context = {
    console,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
      changeExactNotificationSetting: async () => { calls.changed++; return { exact_alarm: 'denied' }; }
    } } } },
    document: { getElementById: () => null },
    showConfirmModal(title, body, onConfirm) { calls.confirm = onConfirm; },
    showAlertModal(...args) { calls.alerts.push(args); },
    showToast(message) { calls.toasts.push(message); },
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => true,
    _focusTimer: { running: false, mode: 'pomodoro' }
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications',
    '_refreshExactAlarmAccessUI',
    'configureExactAlarmAccess'
  ], context);

  assert.equal(fns.configureExactAlarmAccess(), true);
  assert.equal(calls.changed, 0);
  await calls.confirm();
  assert.equal(calls.changed, 1);
  assert.equal(calls.alerts.length, 1);
  assert.match(calls.alerts[0][1], /وقت تقريبي/);
  assert.equal(calls.toasts.length, 0);
});
 
test('Android immediate Pomodoro alerts use an explicit inexact fallback without opening Settings', async () => {
  const calls = { scheduled: null, exactChecks: 0, exactChanges: 0 };
  const context = {
    console,
    Date,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkPermissions: async () => ({ display: 'granted' }),
      createChannel: async () => {},
      checkExactNotificationSetting: async () => { calls.exactChecks++; return { exact_alarm: 'denied' }; },
      changeExactNotificationSetting: async () => { calls.exactChanges++; return { exact_alarm: 'granted' }; },
      schedule: async value => {
        calls.scheduled = value.notifications[0];
        return { notifications: value.notifications.map(({ id }) => ({ id })) };
      }
    } } } },
    _hasCapacitorLocalNotifications: () => true
  };
  const fns = loadFunctions([
    '_updateExactAlarmAccessUI',
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_ensureAndroidNotificationChannels',
    '_scheduleNativeLocalNotifications',
    '_sendCapacitorNotification'
  ], context);

  assert.equal(await fns._sendCapacitorNotification('انتهت الجلسة', 'حان وقت الاستراحة'), true);
  assert.equal(calls.exactChecks, 1);
  assert.equal(calls.exactChanges, 0);
  assert.equal(calls.scheduled.isExactNotification, false);
  assert.equal(calls.scheduled.id, 2000000001);
  assert.equal(calls.scheduled.channelId, 'timetasks-focus-alerts-v1');
  assert.equal(calls.scheduled.extra.kind, 'focus-immediate');
});


test('an unknown native platform never uses the plugin exact-by-default behavior', async () => {
  const calls = { scheduled: null, exactChecks: 0 };
  const context = {
    console,
    window: { Capacitor: {
      isNativePlatform: () => true,
      Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => { calls.exactChecks++; return { exact_alarm: 'granted' }; },
        schedule: async options => {
          calls.scheduled = options.notifications[0];
          return { notifications: options.notifications.map(({ id }) => ({ id })) };
        }
      } }
    } }
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_scheduleNativeLocalNotifications'
  ], context);

  assert.equal(fns._getLocalNotificationPlatformKind(), 'unknown-native');
  assert.equal(await fns._checkAndroidExactAlarmAccess(context.window.Capacitor.Plugins.LocalNotifications), false);
  assert.equal(calls.exactChecks, 0);
  const scheduled = await fns._scheduleNativeLocalNotifications(
    context.window.Capacitor.Plugins.LocalNotifications,
    [{ id: 77, title: 'unknown platform', schedule: { at: new Date(Date.now() + 60000) } }],
    false
  );
  assert.equal(scheduled.ok, true);
  assert.equal(scheduled.exact, false);
  assert.equal(calls.scheduled.isExactNotification, false);
});

test('foreground return after exact-alarm grant reconciles task and active Pomodoro reminders once', async () => {
  const calls = { exactChecks: 0, taskSyncs: 0, focusSyncs: 0, ui: 0 };
  const context = {
    console,
    document: { visibilityState: 'visible', getElementById: () => null },
    storageRecoveryRequired: false,
    _startupStopwatchRecoveryInFlight: false,
    _startupResetRecoveryInFlight: false,
    _appInitCompleted: true,
    _focusTimer: { running: true, mode: 'pomodoro' },
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => { calls.taskSyncs++; return true; },
    _scheduleFocusPhaseNotification: async () => { calls.focusSyncs++; return true; },
    _updateNotifToggleUI() { calls.ui++; },
    window: {
      _nativeExactAlarmAccessState: 'denied',
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => { calls.exactChecks++; return { exact_alarm: 'granted' }; },
        checkPermissions: async () => ({ display: 'granted' })
      } } }
    },
    _androidExactAlarmReturnSyncPromise: null
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_syncAndroidNotificationAccessAfterForegroundReturn'
  ], context);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(), true);
  assert.equal(context.window._nativeExactAlarmAccessState, 'granted');
  assert.equal(calls.taskSyncs, 1);
  assert.equal(calls.focusSyncs, 1);
  assert.equal(calls.exactChecks, 1);
  assert.equal(calls.ui, 1);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(), true);
  assert.equal(calls.taskSyncs, 1, 'a repeated focus/pageshow event must not rerun reconciliation');
  assert.equal(calls.focusSyncs, 1);
});

test('foreground return after exact-alarm revocation re-schedules inexact reminders', async () => {
  const calls = { taskSyncs: 0, focusSyncs: 0 };
  const context = {
    console,
    document: { visibilityState: 'visible', getElementById: () => null },
    storageRecoveryRequired: false,
    _startupStopwatchRecoveryInFlight: false,
    _startupResetRecoveryInFlight: false,
    _appInitCompleted: true,
    _focusTimer: { running: true, mode: 'pomodoro' },
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => { calls.taskSyncs++; return true; },
    _scheduleFocusPhaseNotification: async () => { calls.focusSyncs++; return true; },
    _updateNotifToggleUI() {},
    window: {
      _nativeExactAlarmAccessState: 'granted',
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
        checkPermissions: async () => ({ display: 'granted' })
      } } }
    },
    _androidExactAlarmReturnSyncPromise: null
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_syncAndroidNotificationAccessAfterForegroundReturn'
  ], context);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(), true);
  assert.equal(context.window._nativeExactAlarmAccessState, 'denied');
  assert.equal(context.window._nativeNotificationPrecisionState, 'inexact');
  assert.equal(calls.taskSyncs, 1);
  assert.equal(calls.focusSyncs, 1);
});

test('exact-alarm settings flow does not report a Pomodoro sync failure when notifications are disabled', async () => {
  const calls = { changed: 0, focus: 0, alerts: [], toasts: 0 };
  const context = {
    console,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
      changeExactNotificationSetting: async () => { calls.changed++; return { exact_alarm: 'granted' }; }
    } } } },
    document: { getElementById: () => null },
    _getNotificationsPref: () => ({ enabled: false }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => true,
    _focusTimer: { running: true, mode: 'pomodoro' },
    _scheduleFocusPhaseNotification: async () => { calls.focus++; return false; },
    showConfirmModal(title, body, onConfirm) { calls.confirm = onConfirm; },
    showAlertModal(...args) { calls.alerts.push(args); },
    showToast() { calls.toasts++; }
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_refreshExactAlarmAccessUI',
    'configureExactAlarmAccess'
  ], context);

  assert.equal(fns.configureExactAlarmAccess(), true);
  await calls.confirm();
  assert.equal(calls.changed, 1);
  assert.equal(calls.focus, 0, 'a disabled notification preference must not attempt a Pomodoro alarm');
  assert.equal(calls.alerts.length, 0);
  assert.equal(calls.toasts, 1);
});


test('central scheduling re-checks a granted exact alarm and downgrades if access was revoked before schedule', async () => {
  const calls = { exactChecks: 0, scheduled: null, settingChanges: 0 };
  const context = {
    console,
    window: { Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
      checkExactNotificationSetting: async () => {
        calls.exactChecks++;
        return { exact_alarm: calls.exactChecks === 1 ? 'granted' : 'denied' };
      },
      changeExactNotificationSetting: async () => { calls.settingChanges++; },
      schedule: async options => {
        calls.scheduled = options.notifications[0];
        return { notifications: options.notifications.map(({ id }) => ({ id })) };
      }
    } } } }
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications'
  ], context);
  const LN = context.window.Capacitor.Plugins.LocalNotifications;

  assert.equal(await fns._checkAndroidExactAlarmAccess(LN), true);
  const result = await fns._scheduleNativeLocalNotifications(
    LN,
    [{ id: 91, title: 'race', schedule: { at: new Date(Date.now() + 60000) }, extra: { kind: 'task-reminder', exactAlarmMode: 'exact' } }],
    true
  );

  assert.equal(calls.exactChecks, 2);
  assert.equal(calls.settingChanges, 0);
  assert.equal(result.exact, false);
  assert.equal(calls.scheduled.isExactNotification, false);
  assert.equal(calls.scheduled.extra.exactAlarmMode, 'inexact');
});

test('foreground reconciliation defers while the explicit Android settings flow owns the return', async () => {
  const calls = { exactChecks: 0, taskSyncs: 0 };
  const context = {
    console,
    document: { visibilityState: 'visible', getElementById: () => null },
    storageRecoveryRequired: false,
    _startupStopwatchRecoveryInFlight: false,
    _startupResetRecoveryInFlight: false,
    _appInitCompleted: true,
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => { calls.taskSyncs++; return true; },
    _updateNotifToggleUI() {},
    window: {
      _nativeExactAlarmAccessState: 'denied',
      _exactAlarmSettingsFlowInProgress: true,
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => { calls.exactChecks++; return { exact_alarm: 'granted' }; }
      } } }
    },
    _androidExactAlarmReturnSyncPromise: null
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_syncAndroidNotificationAccessAfterForegroundReturn'
  ], context);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(), false);
  assert.equal(calls.exactChecks, 0);
  assert.equal(calls.taskSyncs, 0);
});


test('Capacitor App appStateChange rechecks exact-alarm access on native resume even before WebView visibility updates', async () => {
  const calls = { registrations: 0, syncArgs: [] };
  let appStateListener = null;
  const context = {
    console,
    window: {
      Capacitor: {
        getPlatform: () => 'android',
        Plugins: {
          LocalNotifications: {},
          App: {
            addListener: async (eventName, listener) => {
              calls.registrations++;
              assert.equal(eventName, 'appStateChange');
              appStateListener = listener;
              return { remove: async () => {} };
            }
          }
        }
      },
      _capacitorAppStateListenerRegistered: false,
      _capacitorAppStateListenerRegistrationPending: false
    },
    _hasCapacitorLocalNotifications: () => true,
    _syncAndroidNotificationAccessAfterForegroundReturn: async nativeResume => {
      calls.syncArgs.push(nativeResume);
      return true;
    }
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_setupCapacitorAppStateListener'
  ], context);

  assert.equal(fns._setupCapacitorAppStateListener(), true);
  assert.equal(fns._setupCapacitorAppStateListener(), true,
    'setup should be idempotent while native listener registration is pending');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.registrations, 1);
  assert.equal(context.window._capacitorAppStateListenerRegistered, true);
  assert.equal(typeof appStateListener, 'function');

  appStateListener({ isActive: false });
  assert.deepEqual(calls.syncArgs, []);

  appStateListener({ isActive: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls.syncArgs, [true],
    'the native resume event must be authoritative even while document visibility is still hidden');
});

test('Capacitor App listener is not registered on web or when the App plugin is unavailable', () => {
  const calls = { registrations: 0 };
  const context = {
    console,
    window: { Capacitor: {
      getPlatform: () => 'web',
      Plugins: {
        LocalNotifications: {},
        App: { addListener: async () => { calls.registrations++; } }
      }
    } },
    _hasCapacitorLocalNotifications: () => true
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_setupCapacitorAppStateListener'
  ], context);

  assert.equal(fns._setupCapacitorAppStateListener(), false);
  assert.equal(calls.registrations, 0);
});

test('foreground return after POST_NOTIFICATIONS grant reconciles reminders even when exact-alarm access is unchanged', async () => {
  const calls = { taskSyncs: 0, focusSyncs: 0, exactChecks: 0 };
  const context = {
    console,
    document: { visibilityState: 'visible', getElementById: () => null },
    storageRecoveryRequired: false,
    _startupStopwatchRecoveryInFlight: false,
    _startupResetRecoveryInFlight: false,
    _appInitCompleted: true,
    _focusTimer: { running: true, mode: 'pomodoro' },
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => { calls.taskSyncs++; return true; },
    _scheduleFocusPhaseNotification: async () => { calls.focusSyncs++; return true; },
    _updateNotifToggleUI() {},
    _updateExactAlarmAccessUI() {},
    window: {
      _nativeExactAlarmAccessState: 'denied',
      _nativeDisplayNotificationPermissionState: 'denied',
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => { calls.exactChecks++; return { exact_alarm: 'denied' }; },
        checkPermissions: async () => ({ display: 'granted' })
      } } }
    },
    _androidExactAlarmReturnSyncPromise: null
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_checkAndroidExactAlarmAccess',
    '_syncAndroidNotificationAccessAfterForegroundReturn'
  ], context);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(true), true);
  assert.equal(context.window._nativeDisplayNotificationPermissionState, 'granted');
  assert.equal(context.window._nativeExactAlarmAccessState, 'denied');
  assert.equal(calls.exactChecks, 1);
  assert.equal(calls.taskSyncs, 1);
  assert.equal(calls.focusSyncs, 1);
});

test('foreground return after POST_NOTIFICATIONS revocation cancels scheduled reminders when exact-alarm access is unchanged', async () => {
  const calls = { taskSyncs: 0, focusCancels: 0, focusSchedules: 0 };
  const context = {
    console,
    document: { visibilityState: 'visible', getElementById: () => null },
    storageRecoveryRequired: false,
    _startupStopwatchRecoveryInFlight: false,
    _startupResetRecoveryInFlight: false,
    _appInitCompleted: true,
    _focusTimer: { running: true, mode: 'pomodoro' },
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => { calls.taskSyncs++; return false; },
    _cancelFocusPhaseNotification: async () => { calls.focusCancels++; return true; },
    _scheduleFocusPhaseNotification: async () => { calls.focusSchedules++; return true; },
    _updateNotifToggleUI() {},
    _updateExactAlarmAccessUI() {},
    window: {
      _nativeExactAlarmAccessState: 'granted',
      _nativeDisplayNotificationPermissionState: 'granted',
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
        checkPermissions: async () => ({ display: 'denied' })
      } } }
    },
    _androidExactAlarmReturnSyncPromise: null
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_checkAndroidExactAlarmAccess',
    '_syncAndroidNotificationAccessAfterForegroundReturn'
  ], context);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(true), false);
  assert.equal(context.window._nativeDisplayNotificationPermissionState, 'denied');
  assert.equal(calls.taskSyncs, 1);
  assert.equal(calls.focusCancels, 1);
  assert.equal(calls.focusSchedules, 0);
});

test('foreground return does not reconcile again when both Android notification permissions are unchanged', async () => {
  const calls = { taskSyncs: 0, focusSyncs: 0 };
  const context = {
    console,
    document: { visibilityState: 'visible', getElementById: () => null },
    storageRecoveryRequired: false,
    _startupStopwatchRecoveryInFlight: false,
    _startupResetRecoveryInFlight: false,
    _appInitCompleted: true,
    _getNotificationsPref: () => ({ enabled: true }),
    _hasCapacitorLocalNotifications: () => true,
    _queueAllTaskReminderSync: async () => { calls.taskSyncs++; return true; },
    _scheduleFocusPhaseNotification: async () => { calls.focusSyncs++; return true; },
    _updateNotifToggleUI() {},
    _updateExactAlarmAccessUI() {},
    window: {
      _nativeExactAlarmAccessState: 'denied',
      _nativeDisplayNotificationPermissionState: 'granted',
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: {
        checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
        checkPermissions: async () => ({ display: 'granted' })
      } } }
    },
    _androidExactAlarmReturnSyncPromise: null
  };
  const fns = loadFunctions([
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_hasCapacitorLocalNotifications',
    '_checkAndroidExactAlarmAccess',
    '_syncAndroidNotificationAccessAfterForegroundReturn'
  ], context);

  assert.equal(await fns._syncAndroidNotificationAccessAfterForegroundReturn(true), true);
  assert.equal(calls.taskSyncs, 0);
  assert.equal(calls.focusSyncs, 0);
});

