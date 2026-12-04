'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'scripts', 'verify-android-merged-manifest.py');
const workflow = path.join(__dirname, '..', '.github', 'workflows', 'build-apk.yml');

const PACKAGE = 'com.abac332211.timetasks.debug';
const VERSION = '2.9.1-debug';
const PERMISSIONS = [
  'POST_NOTIFICATIONS',
  'SCHEDULE_EXACT_ALARM',
  'RECEIVE_BOOT_COMPLETED',
  'WAKE_LOCK',
  'FOREGROUND_SERVICE',
  'FOREGROUND_SERVICE_SPECIAL_USE'
];

function manifest({
  packageName = PACKAGE,
  versionName = VERSION,
  versionCode = '2009001',
  minSdk = '24',
  targetSdk = '36',
  extraPermissions = [],
  serviceExported = 'false',
  receiverExported = 'false',
  serviceType = 'specialUse',
  propertyValue = 'User-started focus and stopwatch timing with ongoing notification controls.',
  allowBackup = 'true',
  debuggable = 'true',
  providerAuthority = PACKAGE + '.fileprovider',
  providerExported = 'false',
  providerGrantUriPermissions = 'true',
  activityExported = 'true'
} = {}) {
  const permissionXml = [...PERMISSIONS, ...extraPermissions]
    .map(name => '<uses-permission android:name="android.permission.' + name + '" />').join('\n');
  return '<?xml version="1.0" encoding="utf-8"?>\n'
    + '<manifest xmlns:android="http://schemas.android.com/apk/res/android"'
    + ' package="' + packageName + '" android:versionCode="' + versionCode
    + '" android:versionName="' + versionName + '">\n'
    + '  <uses-sdk android:minSdkVersion="' + minSdk + '" android:targetSdkVersion="' + targetSdk + '" />\n'
    + permissionXml + '\n'
    + '  <application' + (allowBackup === null ? '' : ' android:allowBackup="' + allowBackup + '"')
    + (debuggable === null ? '' : ' android:debuggable="' + debuggable + '"')
    + ' android:backupAgent=".TimeTasksBackupAgent" android:fullBackupContent="@xml/backup_rules"'
    + ' android:dataExtractionRules="@xml/data_extraction_rules">' + '\n'
    + '    <activity android:name=".MainActivity"'
    + (activityExported === null ? '' : ' android:exported="' + activityExported + '"') + '>'
    + '<intent-filter><action android:name="android.intent.action.MAIN" /></intent-filter></activity>\n'
    + '    <provider android:name="androidx.core.content.FileProvider" android:authorities="' + providerAuthority + '"'
    + ' android:exported="' + providerExported + '" android:grantUriPermissions="' + providerGrantUriPermissions + '" />\n'
    + '    <service android:name=".StopwatchForegroundService" android:enabled="true"'
    + ' android:exported="' + serviceExported + '" android:foregroundServiceType="' + serviceType + '">\n'
    + '      <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"'
    + ' android:value="' + propertyValue + '" />\n'
    + '    </service>\n'
    + '    <receiver android:name=".StopwatchNotificationActionReceiver" android:enabled="true"'
    + ' android:exported="' + receiverExported + '" />\n'
    + '  </application>\n'
    + '</manifest>\n';
}

function runValidator(t, xml, expected = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-merged-manifest-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const xmlPath = path.join(dir, 'AndroidManifest.xml');
  const reportPath = path.join(dir, 'report.md');
  fs.writeFileSync(xmlPath, xml, 'utf8');
  const result = spawnSync('python3', [
    script, '--manifest', xmlPath, '--expected-package', expected.packageName || PACKAGE,
    '--expected-version-name', expected.versionName || VERSION,
    '--expected-version-code', String(expected.versionCode || '2009001'),
    '--expected-min-sdk', String(expected.minSdk || '24'), '--expected-target-sdk', String(expected.targetSdk || '36'),
    '--expected-allow-backup', expected.allowBackup || 'true',
    '--expected-debuggable', expected.debuggable || 'true',
    '--expected-file-provider-authority', expected.fileProviderAuthority || (PACKAGE + '.fileprovider'),
    '--report', reportPath
  ], { encoding: 'utf8' });
  return { result, report: fs.existsSync(reportPath) ? fs.readFileSync(reportPath, 'utf8') : '' };
}

test('merged-manifest validator accepts the expected Debug identity and restricted component exposure', (t) => {
  const { result, report } = runValidator(t, manifest());
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(report, /Result: \*\*PASS\*\*/);
  assert.match(report, /com\.abac332211\.timetasks\.debug/);
  assert.match(report, /specialUse/);
});

test('merged-manifest validator rejects missing required permissions', (t) => {
  const xml = manifest().replace('<uses-permission android:name="android.permission.WAKE_LOCK" />', '');
  const { result } = runValidator(t, xml);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /WAKE_LOCK/);
});

test('merged-manifest validator rejects restricted USE_EXACT_ALARM permission', (t) => {
  const { result } = runValidator(t, manifest({ extraPermissions: ['USE_EXACT_ALARM'] }));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /USE_EXACT_ALARM/);
});

test('merged-manifest validator requires non-exported service and receiver', (t) => {
  const service = runValidator(t, manifest({ serviceExported: 'true' }));
  assert.equal(service.result.status, 1);
  assert.match(service.result.stderr, /StopwatchForegroundService.*exported/);
  const receiver = runValidator(t, manifest({ receiverExported: 'true' }));
  assert.equal(receiver.result.status, 1);
  assert.match(receiver.result.stderr, /StopwatchNotificationActionReceiver.*exported/);
});

test('merged-manifest validator requires specialUse type and a specific subtype property', (t) => {
  const wrongType = runValidator(t, manifest({ serviceType: 'dataSync' }));
  assert.equal(wrongType.result.status, 1);
  assert.match(wrongType.result.stderr, /foregroundServiceType=specialUse/);
  const numericSpecialUse = runValidator(t, manifest({ serviceType: '0x40000000' }));
  assert.equal(numericSpecialUse.result.status, 0,
    numericSpecialUse.result.stderr + numericSpecialUse.result.stdout);
  const emptySubtype = runValidator(t, manifest({ propertyValue: '' }));
  assert.equal(emptySubtype.result.status, 1);
  assert.match(emptySubtype.result.stderr, /justification/);
});

test('merged-manifest validator rejects package and version drift', (t) => {
  const { result } = runValidator(t, manifest({
    packageName: 'com.abac332211.timetasks', versionName: '2.9.1', versionCode: '2009000'
  }));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /package must/);
  assert.match(result.stderr, /versionName must/);
  assert.match(result.stderr, /versionCode must/);
});

test('merged-manifest validator rejects Android versions outside the approved support matrix', (t) => {
  const oldMin = runValidator(t, manifest({ minSdk: '23' }));
  assert.equal(oldMin.result.status, 1);
  assert.match(oldMin.result.stderr, /minSdkVersion must be 24/);

  const wrongTarget = runValidator(t, manifest({ targetSdk: '35' }));
  assert.equal(wrongTarget.result.status, 1);
  assert.match(wrongTarget.result.stderr, /targetSdkVersion must be 36/);
});

test('merged-manifest validator enforces explicit backup and debuggable policy', (t) => {
  const missingBackup = runValidator(t, manifest({ allowBackup: null }));
  assert.equal(missingBackup.result.status, 1);
  assert.match(missingBackup.result.stderr, /allowBackup/);
  const unexpectedBackup = runValidator(t, manifest({ allowBackup: 'false' }));
  assert.equal(unexpectedBackup.result.status, 1);
  assert.match(unexpectedBackup.result.stderr, /allowBackup must be true/);
  const debuggableRelease = runValidator(t, manifest({ debuggable: 'true' }), { debuggable: 'false' });
  assert.equal(debuggableRelease.result.status, 1);
  assert.match(debuggableRelease.result.stderr, /effective android:debuggable must be false/);
});

test('merged-manifest validator treats an omitted Release debuggable attribute as Android default false', (t) => {
  const release = runValidator(t, manifest({ packageName: 'com.abac332211.timetasks', versionName: '2.9.1', debuggable: null, providerAuthority: 'com.abac332211.timetasks.fileprovider' }), {
    packageName: 'com.abac332211.timetasks',
    versionName: '2.9.1',
    versionCode: '2009001',
    allowBackup: 'true',
    debuggable: 'false',
    fileProviderAuthority: 'com.abac332211.timetasks.fileprovider'
  });
  assert.equal(release.result.status, 0, release.result.stderr + release.result.stdout);
  assert.ok(release.report.includes('Debuggable (effective): false (explicit=false)'));

  const explicitlyDebuggable = runValidator(t, manifest({
    packageName: 'com.abac332211.timetasks',
    versionName: '2.9.1',
    debuggable: 'true',
    providerAuthority: 'com.abac332211.timetasks.fileprovider'
  }), {
    packageName: 'com.abac332211.timetasks',
    versionName: '2.9.1',
    versionCode: '2009001',
    allowBackup: 'true',
    debuggable: 'false',
    fileProviderAuthority: 'com.abac332211.timetasks.fileprovider'
  });
  assert.equal(explicitlyDebuggable.result.status, 1);
  assert.match(explicitlyDebuggable.result.stderr, /effective android:debuggable must be false/);
});

test('merged-manifest validator requires a private FileProvider with the expected authority', (t) => {
  const exported = runValidator(t, manifest({ providerExported: 'true' }));
  assert.equal(exported.result.status, 1);
  assert.match(exported.result.stderr, /FileProvider.*exported/);
  const grants = runValidator(t, manifest({ providerGrantUriPermissions: 'false' }));
  assert.equal(grants.result.status, 1);
  assert.match(grants.result.stderr, /grantUriPermissions/);
  const wrongAuthority = runValidator(t, manifest({ providerAuthority: 'wrong.fileprovider' }));
  assert.equal(wrongAuthority.result.status, 1);
  assert.match(wrongAuthority.result.stderr, /FileProvider authority/);
});

test('merged-manifest validator requires every intent-filter component to declare exported explicitly', (t) => {
  const missing = runValidator(t, manifest({ activityExported: null }));
  assert.equal(missing.result.status, 1);
  assert.match(missing.result.stderr, /MainActivity has an intent-filter but no explicit android:exported/);
});

test('merged-manifest validator accepts production Release identity and rejects debuggable Release output', (t) => {
  const releasePackage = 'com.abac332211.timetasks';
  const releaseAuthority = releasePackage + '.fileprovider';
  const release = manifest({
    packageName: releasePackage,
    versionName: '2.9.1',
    debuggable: 'false',
    providerAuthority: releaseAuthority
  });
  const { result, report } = runValidator(t, release, {
    packageName: releasePackage,
    versionName: '2.9.1',
    versionCode: '2009001',
    allowBackup: 'true',
    debuggable: 'false',
    fileProviderAuthority: releaseAuthority
  });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.ok(report.includes('Package: com.abac332211.timetasks'));
  assert.ok(report.includes('Debuggable (effective): false'));
  assert.ok(report.includes('FileProvider: authority=com.abac332211.timetasks.fileprovider'));
});

test('Build APK workflow builds and validates the unsigned Release APK manifest', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.match(source, /assembleDebug assembleRelease/);
  assert.ok(source.includes('app-release-unsigned.apk'));
  assert.ok(source.includes('android-release-merged-manifest.xml'));
  assert.ok(source.includes('--expected-package "com.abac332211.timetasks"'));
  assert.ok(source.includes('--expected-debuggable "false"'));
  assert.ok(source.includes('--expected-file-provider-authority'));
});

test('Build APK workflow decodes and validates the merged manifest from the built APK', () => {
  const source = fs.readFileSync(workflow, 'utf8');
  assert.match(source, /manifest print/);
  assert.match(source, /APK_ANALYZER/);
  assert.match(source, /verify-android-merged-manifest\.py/);
  assert.match(source, /android-merged-manifest\.xml/);
  assert.match(source, /android-merged-manifest-validation\.txt/);
});
