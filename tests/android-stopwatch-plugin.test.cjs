'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const script = path.join(__dirname, '..', 'scripts', 'configure-android-stopwatch.py');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-native-clock-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const app = path.join(root, 'android', 'app');
  const src = path.join(app, 'src', 'main');
  const java = path.join(src, 'java', 'com', 'abac332211', 'timetasks');
  fs.mkdirSync(java, { recursive: true });
  fs.writeFileSync(path.join(app, 'build.gradle'), 'android {\n namespace "com.abac332211.timetasks"\n}\n');
  fs.writeFileSync(path.join(src, 'AndroidManifest.xml'),
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n'
    + '<application><activity android:name=".MainActivity" /></application>\n</manifest>\n');
  fs.writeFileSync(path.join(java, 'MainActivity.java'),
    'package com.abac332211.timetasks;\nimport com.getcapacitor.BridgeActivity;\n'
    + 'public class MainActivity extends BridgeActivity {\n}\n');
  return { root, java, src };
}
function run(root) { return spawnSync('python3', [script, '--root', root], { encoding: 'utf8' }); }

test('installs native elapsedRealtime clock plugin and specialUse foreground service', (t) => {
  const f = fixture(t), result = run(f.root);
  assert.equal(result.status, 0, result.stderr);
  const soundPath = path.join(f.root, 'android', 'app', 'src', 'main', 'res', 'raw', 'timetasks_notification_v1.wav');
  const sound = fs.readFileSync(soundPath);
  assert.equal(sound.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(sound.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(sound.readUInt16LE(22), 1, 'notification sound is mono');
  assert.equal(sound.readUInt32LE(24), 16000, 'notification sound is 16 kHz');
  assert.equal(sound.readUInt16LE(34), 16, 'notification sound uses 16-bit PCM');
  assert.ok(sound.length > 5000 && sound.length < 20000);

  const activity = fs.readFileSync(path.join(f.java, 'MainActivity.java'), 'utf8');
  assert.match(activity, /registerPlugin\(StopwatchClockPlugin\.class\)/);
  assert.match(activity, /super\.onCreate\(savedInstanceState\)/);
  assert.match(activity, /onNewIntent\(Intent intent\)/);
  assert.match(activity, /setIntent\(intent\)/);
  assert.match(activity, /import android\.content\.Intent;/);
  const plugin = fs.readFileSync(path.join(f.java, 'StopwatchClockPlugin.java'), 'utf8');
  assert.match(plugin, /SystemClock\.elapsedRealtime\(\)/);
  assert.match(plugin, /public void writeBackupSnapshot\(PluginCall call\)/);
  assert.match(plugin, /public void readBackupSnapshot\(PluginCall call\)/);
  assert.match(plugin, /public void markBackupSnapshotHandled\(PluginCall call\)/);
  assert.match(plugin, /BACKUP_HANDLED_PREFS = "timetasks_auto_backup"/);
  assert.match(plugin, /SharedPreferences backupPrefs/);
  assert.match(plugin, /new AtomicFile\(/);
  assert.match(plugin, /MAX_AUTO_BACKUP_BYTES = 10 \* 1024 \* 1024/);
  assert.match(plugin, /MessageDigest\.isEqual\(payload, verified\)/);
  assert.match(plugin, /nativeAnchorElapsedRealtimeMs/);
  assert.match(plugin, /Settings\.Global\.BOOT_COUNT/);
  assert.match(plugin, /peekNotificationAction/);
  assert.match(plugin, /waitForForegroundServiceStart\(call, prefs, sessionToken, 0\)/);
  assert.match(plugin, /SERVICE_STARTED_SESSION_TOKEN_KEY/);
  assert.match(plugin, /لم يؤكد Android بدء الخدمة الأمامية/);
  assert.match(plugin, /acknowledgeNotificationAction/);
  assert.match(plugin, /ACTION_QUEUE_KEY/);
  assert.match(plugin, /MAX_PENDING_ACTIONS = 20/);
  assert.match(plugin, /\.commit\(\)/);
  assert.match(plugin, /stopMatching && sessionToken\.equals\(activeToken\)/);
  assert.match(plugin, /boolean queuedAction = false/);
  assert.match(plugin, /if \(queuedAction\)/);
  assert.match(plugin, /queue\.optJSONObject\(0\)/);
  assert.match(plugin, /يجب إقرار أقدم إجراء في الطابور/);
  const ackStart = plugin.indexOf('public void acknowledgeNotificationAction');
  const ackEnd = plugin.indexOf('@PluginMethod', ackStart + 10);
  const ackMethod = plugin.slice(ackStart, ackEnd < 0 ? plugin.length : ackEnd);
  assert.ok(ackMethod.includes('synchronized (ACTION_LOCK)'));
  assert.ok(ackMethod.includes('if (stopService)'));
  assert.ok(ackMethod.includes('stopService(new Intent'));
  const stopMethodStart = plugin.indexOf('public void stopForegroundTimer');
  const stopMethodEnd = plugin.indexOf('@PluginMethod', stopMethodStart + 10);
  const stopMethod = plugin.slice(stopMethodStart, stopMethodEnd);
  assert.ok(stopMethod.includes('synchronized (ACTION_LOCK)'));
  assert.ok(stopMethod.includes('stopService(new Intent'));
  const service = fs.readFileSync(path.join(f.java, 'StopwatchForegroundService.java'), 'utf8');
  assert.match(service, /FOREGROUND_SERVICE_TYPE_SPECIAL_USE/);
  assert.match(service, /PendingIntent\.getBroadcast/);
  assert.match(service, /إيقاف مؤقت/);
  assert.match(service, /إنهاء الجلسة/);
  assert.match(service, /startForeground\(NOTIFICATION_ID/);
  assert.match(service, /\.putString\(StopwatchClockPlugin\.SERVICE_STARTED_SESSION_TOKEN_KEY, token\)/);
  assert.match(service, /stopSelf\(startId\)/);
  assert.match(service, /persistedBoot != currentBoot/);
  assert.ok(service.includes('synchronized (StopwatchClockPlugin.ACTION_LOCK)'));
  assert.ok(service.indexOf('startForeground(NOTIFICATION_ID')
    < service.indexOf('SERVICE_STARTED_SESSION_TOKEN_KEY, token'),
    'service acknowledges only after foreground start succeeds');
  const receiver = fs.readFileSync(path.join(f.java, 'StopwatchNotificationActionReceiver.java'), 'utf8');
  assert.match(receiver, /goAsync\(\)/);
  assert.match(receiver, /SystemClock\.elapsedRealtime\(\)/);
  assert.match(receiver, /UUID\.randomUUID\(\)/);
  assert.match(receiver, /\.commit\(\)/);
  assert.match(receiver, /MAX_PENDING_ACTIONS/);
  assert.match(receiver, /bootCountAvailable/);
  assert.match(receiver, /elapsedMs/);
  const manifest = fs.readFileSync(path.join(f.src, 'AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android\.permission\.FOREGROUND_SERVICE_SPECIAL_USE/);
  assert.match(manifest, /android:foregroundServiceType="specialUse"/);
  assert.match(manifest, /PROPERTY_SPECIAL_USE_FGS_SUBTYPE/);
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  assert.match(manifest, /android:name="\.StopwatchNotificationActionReceiver"[^>]*android:exported="false"/);
});

test('configuration is idempotent', (t) => {
  const f = fixture(t);
  assert.equal(run(f.root).status, 0);
  const activityPath = path.join(f.java, 'MainActivity.java');
  const manifestPath = path.join(f.src, 'AndroidManifest.xml');
  const beforeActivity = fs.readFileSync(activityPath, 'utf8');
  const beforeManifest = fs.readFileSync(manifestPath, 'utf8');
  const receiverPath = path.join(f.java, 'StopwatchNotificationActionReceiver.java');
  const beforeReceiver = fs.readFileSync(receiverPath, 'utf8');
  const soundPath = path.join(f.root, 'android', 'app', 'src', 'main', 'res', 'raw', 'timetasks_notification_v1.wav');
  const beforeSound = fs.readFileSync(soundPath);
  const second = run(f.root);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(fs.readFileSync(activityPath, 'utf8'), beforeActivity);
  assert.equal(fs.readFileSync(manifestPath, 'utf8'), beforeManifest);
  assert.equal(fs.readFileSync(receiverPath, 'utf8'), beforeReceiver);
  assert.deepEqual(fs.readFileSync(soundPath), beforeSound,
    'the generated notification sound must be stable across repeated configuration');
});

test('rejects ambiguous Android namespace', (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.root, 'android', 'app', 'build.gradle'), 'android { }\n');
  const result = run(f.root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Expected exactly one Android namespace/);
  assert.equal(fs.existsSync(path.join(f.java, 'StopwatchClockPlugin.java')), false);
});


test('supports Capacitor 8 namespace assignment syntax', (t) => {
  const f = fixture(t);
  fs.writeFileSync(
    path.join(f.root, 'android', 'app', 'build.gradle'),
    'android {\n namespace = "com.abac332211.timetasks"\n}\n'
  );
  const result = run(f.root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(f.java, 'StopwatchClockPlugin.java')), true);
  assert.equal(fs.existsSync(path.join(f.java, 'StopwatchForegroundService.java')), true);
});


test('Android build exports merged binary manifest and APK metadata with the artifact', () => {
  const workflow = fs.readFileSync(
    path.join(__dirname, '..', '.github', 'workflows', 'build-apk.yml'),
    'utf8'
  );
  assert.ok(workflow.includes('"$AAPT" dump xmltree "$APK" AndroidManifest.xml > android-merged-manifest.xmltree.txt'));
  assert.ok(workflow.includes('"$AAPT" dump badging "$APK" > android-apk-badging.txt'));
  assert.ok(workflow.includes('"$AAPT" dump permissions "$APK" > android-apk-permissions.txt'));
  assert.ok(workflow.includes('grep -F "StopwatchForegroundService" android-merged-manifest.xmltree.txt'));
  assert.ok(workflow.includes('grep -F "StopwatchNotificationActionReceiver" android-merged-manifest.xmltree.txt'));
  assert.match(workflow, /android-merged-manifest\.xmltree\.txt[\s\S]*build-provenance\.json/);
});;
