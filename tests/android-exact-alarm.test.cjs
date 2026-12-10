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
assert.ok(appScript, 'application script is available');

function extractFunction(name) {
  const escaped = name.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const pattern = new RegExp('(?:async\\s+)?function\\s+' + escaped + '\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}');
  const match = appScript.match(pattern);
  assert.ok(match, 'function ' + name + ' exists in index.html');
  return match[0];
}

function loadFunctions(names, context = {}) {
  const source = names.map(extractFunction).join('\n')
    + '\n({ ' + names.map((name) => name + ': ' + name).join(', ') + ' })';
  return vm.runInNewContext(source, context);
}

function makeNativeHarness({ exactAlarm = 'denied', failProbe = false, warning = false, omitScheduled = false } = {}) {
  const calls = { checkExact: 0, changeExact: 0, schedule: [], cancel: [] };
  const LN = {
    async checkExactNotificationSetting() {
      calls.checkExact++;
      if (failProbe) throw new Error('probe unavailable');
      return { exact_alarm: exactAlarm };
    },
    async changeExactNotificationSetting() {
      calls.changeExact++;
      return { exact_alarm: exactAlarm };
    },
    async schedule(options) {
      calls.schedule.push(options.notifications.map((item) => ({ ...item, extra: item.extra && { ...item.extra } })));
      const notifications = omitScheduled ? [] : options.notifications.map(({ id }) => ({ id }));
      const result = { notifications };
      if (warning && calls.schedule.length === 1) {
        result.warning = { code: 'OS-PLUG-LNOT-0017', message: 'Exact alarm unavailable; scheduled inexactly.' };
      }
      return result;
    },
    async cancel(options) {
      calls.cancel.push((options.notifications || []).map((item) => item.id));
    },
    async getPending() { return { notifications: [] }; },
    async checkPermissions() { return { display: 'granted' }; }
  };
  const context = {
    console,
    window: {
      Capacitor: { getPlatform: () => 'android', Plugins: { LocalNotifications: LN } },
      _nativeExactAlarmAccessState: 'unknown',
      _nativeNotificationPrecisionState: 'unknown',
      _nativeNotificationScheduleWarning: null
    },
    document: { getElementById: () => null },
    _hasCapacitorLocalNotifications: () => true,
    _ensureAndroidNotificationChannels: undefined
  };
  return { calls, LN, context };
}

test('exact-alarm probe treats granted access separately from notification display permission', async () => {
  const granted = makeNativeHarness({ exactAlarm: 'granted' });
  const denied = makeNativeHarness({ exactAlarm: 'denied' });
  const failed = makeNativeHarness({ failProbe: true });
  const names = ['_getLocalNotificationPlatformKind', '_checkAndroidExactAlarmAccess'];
  assert.equal(await loadFunctions(names, granted.context)._checkAndroidExactAlarmAccess(granted.LN), true);
  assert.equal(await loadFunctions(names, denied.context)._checkAndroidExactAlarmAccess(denied.LN), false);
  assert.equal(await loadFunctions(names, failed.context)._checkAndroidExactAlarmAccess(failed.LN), false);
  assert.equal(failed.context.window._nativeNotificationPrecisionState, 'inexact');
  assert.equal(granted.calls.changeExact, 0);
  assert.equal(denied.calls.changeExact, 0);
});

test('Android without exact-alarm access is explicitly scheduled inexactly without opening Settings', async () => {
  const h = makeNativeHarness({ exactAlarm: 'denied' });
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications'
  ];
  const fns = loadFunctions(names, h.context);
  const result = await fns._scheduleNativeLocalNotifications(h.LN, [{
    id: 101, title: 'Task', schedule: { at: new Date('2099-01-01T00:00:00Z') },
    extra: { kind: 'task-reminder', exactAlarmMode: 'inexact' }
  }], false);
  assert.equal(result.ok, true);
  assert.equal(h.calls.schedule.length, 1);
  assert.equal(h.calls.schedule[0][0].isExactNotification, false);
  assert.equal(h.calls.changeExact, 0);
});

test('Android with explicit exact-alarm access may request exact delivery', async () => {
  const h = makeNativeHarness({ exactAlarm: 'granted' });
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications'
  ];
  const fns = loadFunctions(names, h.context);
  const result = await fns._scheduleNativeLocalNotifications(h.LN, [{
    id: 102, title: 'Focus', schedule: { at: new Date('2099-01-01T00:00:00Z') },
    extra: { kind: 'focus-transition' }
  }], true);
  assert.equal(result.ok, true);
  assert.equal(h.calls.schedule[0][0].isExactNotification, true);
  assert.equal(h.calls.changeExact, 0);
});

test('plugin exact-alarm warning is retried as explicit inexact and reported', async () => {
  const h = makeNativeHarness({ exactAlarm: 'granted', warning: true });
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications'
  ];
  const fns = loadFunctions(names, h.context);
  const result = await fns._scheduleNativeLocalNotifications(h.LN, [{
    id: 103, title: 'Focus', schedule: { at: new Date('2099-01-01T00:00:00Z') },
    extra: { kind: 'focus-transition' }
  }], true);
  assert.equal(h.calls.schedule.length, 2);
  assert.equal(h.calls.schedule[0][0].isExactNotification, true);
  assert.equal(h.calls.schedule[1][0].isExactNotification, false);
  assert.equal(result.ok, true);
  assert.equal(result.warning, true);
  assert.equal(h.context.window._nativeNotificationPrecisionState, 'inexact');
});

test('missing scheduled IDs are not treated as success', async () => {
  const h = makeNativeHarness({ exactAlarm: 'denied', omitScheduled: true });
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications'
  ];
  const fns = loadFunctions(names, h.context);
  const result = await fns._scheduleNativeLocalNotifications(h.LN, [{
    id: 104, title: 'Task', schedule: { at: new Date('2099-01-01T00:00:00Z') },
    extra: { kind: 'task-reminder', exactAlarmMode: 'inexact' }
  }], false);
  assert.equal(result.ok, false);
});

test('Pomodoro phase uses the explicit inexact path when special access is denied', async () => {
  const h = makeNativeHarness({ exactAlarm: 'denied' });
  const context = {
    ...h.context,
    _focusTimer: { running: true, mode: 'pomodoro', phase: 'work', taskId: 1, sessionStartAt: 10 },
    _getNotificationsPref: () => ({ enabled: true }),
    _phaseTargetSec: () => 1500,
    _getElapsedSec: () => 5,
    tasks: [{ id: 1, name: 'Read' }]
  };
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications',
    '_scheduleFocusPhaseNotification'
  ];
  const fns = loadFunctions(names, context);
  assert.equal(await fns._scheduleFocusPhaseNotification(), true);
  assert.equal(h.calls.schedule[0][0].isExactNotification, false);
});

test('immediate native focus notification uses explicit inexact scheduling when denied', async () => {
  const h = makeNativeHarness({ exactAlarm: 'denied' });
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications',
    '_sendCapacitorNotification'
  ];
  const fns = loadFunctions(names, h.context);
  assert.equal(await fns._sendCapacitorNotification('Title', 'Body'), true);
  assert.equal(h.calls.schedule[0][0].isExactNotification, false);
});

test('task reminders are reconciled with explicit inexact scheduling when exact access is denied', async () => {
  const h = makeNativeHarness({ exactAlarm: 'denied' });
  const task = {
    id: 22, name: 'Review', status: 'pending',
    plannedDate: '2099-01-01', plannedTime: '12:00'
  };
  const context = {
    ...h.context,
    tasks: [task],
    _getNotificationsPref: () => ({ enabled: true }),
    isValidCalendarDate: () => true,
    isValidLocalTime: () => true
  };
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications',
    '_taskNotificationId',
    '_taskReminderAt',
    '_syncTaskNotification',
    '_syncAllTaskNotifications'
  ];
  const fns = loadFunctions(names, context);
  assert.equal(await fns._syncAllTaskNotifications(), true);
  assert.equal(h.calls.schedule.length, 1);
  assert.equal(h.calls.schedule[0][0].isExactNotification, false);
  assert.equal(h.calls.schedule[0][0].extra.exactAlarmMode, 'inexact');
  assert.equal(h.calls.changeExact, 0);
});

test('exact-alarm settings require explicit user confirmation before opening Android Settings', async () => {
  const h = makeNativeHarness({ exactAlarm: 'granted' });
  let confirmCallback = null;
  let toastCount = 0;
  const context = {
    ...h.context,
    showConfirmModal: (_title, _body, callback) => { confirmCallback = callback; },
    showAlertModal: () => {},
    showToast: () => { toastCount++; },
    _queueAllTaskReminderSync: async () => true,
    _getNotificationsPref: () => ({ enabled: true }),
    _focusTimer: { running: false, mode: 'stopwatch' },
    _scheduleFocusPhaseNotification: async () => true
  };
  const names = [
    '_getLocalNotificationPlatformKind',
    '_isAndroidLocalNotificationPlatform',
    '_checkAndroidExactAlarmAccess',
    '_updateExactAlarmAccessUI',
    '_scheduleNativeLocalNotifications',
    '_refreshExactAlarmAccessUI',
    'configureExactAlarmAccess'
  ];
  const fns = loadFunctions(names, context);
  assert.equal(fns.configureExactAlarmAccess(), true);
  assert.equal(typeof confirmCallback, 'function');
  assert.equal(h.calls.changeExact, 0);
  await confirmCallback();
  assert.equal(h.calls.changeExact, 1);
  assert.equal(toastCount, 1);
});
