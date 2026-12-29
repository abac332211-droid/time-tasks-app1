'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'scripts', 'configure-android-backup-policy.py');
const domains = ['root', 'file', 'database', 'sharedpref', 'external',
  'device_root', 'device_file', 'device_database', 'device_sharedpref'];

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-backup-policy-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const app = path.join(root, 'android', 'app');
  const src = path.join(app, 'src', 'main');
  fs.mkdirSync(src, { recursive: true });
  const javaDir = path.join(src, 'java/com/abac332211/timetasks');
  fs.mkdirSync(javaDir, { recursive: true });
  fs.writeFileSync(path.join(javaDir, 'MainActivity.java'),
    'package com.abac332211.timetasks;\n'
    + 'import android.os.Bundle;\n'
    + 'import com.getcapacitor.BridgeActivity;\n'
    + 'public class MainActivity extends BridgeActivity {\n'
    + '  @Override public void onCreate(Bundle savedInstanceState) { super.onCreate(savedInstanceState); }\n'
    + '}\n');
  fs.writeFileSync(path.join(root, 'android', 'build.gradle'),
    "buildscript { dependencies { classpath 'com.android.tools.build:gradle:8.13.0' } }\n");
  fs.writeFileSync(path.join(app, 'build.gradle'),
    'android {\n namespace "com.abac332211.timetasks"\n compileSdk = rootProject.ext.compileSdkVersion\n}\n');
  fs.writeFileSync(path.join(src, 'AndroidManifest.xml'),
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n'
    + '  <application android:label="TimeTasks"><activity android:name=".MainActivity" /></application>\n'
    + '</manifest>\n');
  return { root, src };
}
function run(root) {
  return spawnSync('python3', [script, '--root', root], { encoding: 'utf8' });
}
function xml(file) {
  const code = [
    'import json,sys',
    'import xml.etree.ElementTree as E',
    'def node(element):',
    '    return {"tag":element.tag,"attrs":element.attrib,"children":[node(child) for child in element]}',
    'root=node(E.parse(sys.argv[1]).getroot())',
    'print(json.dumps({"root":root["tag"],"attrs":root["attrs"],"children":root["children"]}))'
  ].join(String.fromCharCode(10));
  const result = spawnSync('python3', ['-c', code, file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout);
  assertUnqualifiedTree(parsed);
  return parsed;
}
function assertUnqualifiedTree(node) {
  for (const name of Object.keys(node.attrs || {})) {
    assert.equal(name.startsWith('{'), false,
      name + ' must be unqualified in Android backup-rule XML');
  }
  for (const child of node.children || []) assertUnqualifiedTree(child);
}
function attr(node, name) {
  return node.attrs[name];
}

test('generates API 24-27 deny-all, API 28-30 encrypted-cloud-only and API 31+ extraction rules', (t) => {
  const f = fixture(t);
  const result = run(f.root);
  assert.equal(result.status, 0, result.stderr);

  const base = xml(path.join(f.src, 'res/xml/backup_rules.xml'));
  const baseExcludes = base.children.filter(x => x.tag === 'exclude');
  assert.equal(baseExcludes.length, domains.length);
  assert.deepEqual(baseExcludes.map(x => attr(x, 'domain')).sort(), [...domains].sort());

  const v28 = xml(path.join(f.src, 'res/xml-v28/backup_rules.xml'));
  const includes = v28.children.filter(x => x.tag === 'include');
  assert.equal(includes.length, 2);
  assert.deepEqual(includes.map(x => attr(x, 'path')).sort(), [
    'timetasks/cloud-backup-v1.json',
    'timetasks/cloud-backup-v1.json.bak'
  ]);
  for (const include of includes) {
    assert.equal(attr(include, 'domain'), 'file');
    assert.equal(attr(include, 'requireFlags'), 'clientSideEncryption');
  }

  const extraction = xml(path.join(f.src, 'res/xml/data_extraction_rules.xml'));
  const cloud = extraction.children.find(x => x.tag === 'cloud-backup');
  assert.equal(attr(cloud, 'disableIfNoEncryptionCapabilities'), 'true');
  const cloudIncludes = cloud.children.filter(x => x.tag === 'include');
  assert.equal(cloudIncludes.length, 2);
  assert.deepEqual(cloudIncludes.map(x => attr(x, 'path')).sort(), [
    'timetasks/cloud-backup-v1.json',
    'timetasks/cloud-backup-v1.json.bak'
  ]);
  const device = extraction.children.find(x => x.tag === 'device-transfer');
  assert.ok(device, 'missing device-transfer deny section');
  const excluded = device.children.filter(x => x.tag === 'exclude');
  assert.equal(excluded.length, domains.length);
  assert.deepEqual(excluded.map(x => attr(x, 'domain')).sort(), [...domains].sort());
  assert.equal(extraction.children.some(x => x.tag === 'cross-platform-transfer'), false,
    'do not emit an iOS transfer block without real platform identifiers');

  const manifest = fs.readFileSync(path.join(f.src, 'AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:allowBackup="true"/);
  assert.match(manifest, /android:backupAgent="com\.abac332211\.timetasks\.TimeTasksBackupAgent"/);
  assert.match(manifest, /android:fullBackupOnly="true"/);
  assert.match(manifest, /android:fullBackupContent="@xml\/backup_rules"/);
  assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);

  const moduleGradle = fs.readFileSync(path.join(f.root, 'android/app/build.gradle'), 'utf8');
  assert.match(moduleGradle, /compileSdk\s*\{[\s\S]*minorApiLevel\s*=\s*1/);
  const rootGradle = fs.readFileSync(path.join(f.root, 'android/build.gradle'), 'utf8');
  assert.match(rootGradle, /TimeTasks Kotlin stdlib alignment/);
  assert.match(rootGradle, /details\.useVersion\("1\.8\.22"\)/);
  assert.match(rootGradle, /kotlin-stdlib-jdk7/);
  assert.match(rootGradle, /kotlin-stdlib-jdk8/);
  const agent = fs.readFileSync(path.join(f.src, 'java/com/abac332211/timetasks/TimeTasksBackupAgent.java'), 'utf8');
  assert.match(agent, /onFullBackup\(FullBackupDataOutput data\)/);
  assert.match(agent, /BackupAgent\.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS/);
  assert.equal((agent.match(/isAndroid16Qpr2OrLater\(\)/g) || []).length, 3,
    'use one minor-SDK helper for both export and restore callbacks');
  assert.equal((agent.match(/SDK_INT_FULL >= VERSION_CODES_FULL\.BAKLAVA_1/g) || []).length, 1,
    'check API 36.1 in the helper, after short-circuiting older major SDKs');
  assert.match(agent, /onRestoreFile\(FullRestoreDataInput data\)/);
  assert.match(agent, /dispatchFullBackupForTransport\(data\.getTransportFlags\(\)/);
  assert.match(agent, /dispatchRestoreFileForTransport\(data\.getTransportFlags\(\)/);
  assert.match(agent, /super\.onFullBackup\(data\)/);
  assert.match(agent, /super\.onRestoreFile\(data\)/);
  assert.match(agent, /Build\.VERSION\.SDK_INT >= 36/);
  assert.match(agent, /SDK_INT_FULL >= VERSION_CODES_FULL\.BAKLAVA_1/);
  assert.match(agent, /isIosCrossPlatformTransfer\(transportFlags\)/);
  const qpr2Test = fs.readFileSync(path.join(f.src,
    '../androidTest/java/com/abac332211/timetasks/TimeTasksBackupAgentQpr2Test.java'), 'utf8');
  assert.ok(qpr2Test.includes('FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS'));
  assert.ok(qpr2Test.includes('BAKLAVA_1'));
  assert.ok(qpr2Test.includes('FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED'));
  const runtimeTest = fs.readFileSync(path.join(f.src,
    '../androidTest/java/com/abac332211/timetasks/TimeTasksBackupAgentCompatibilityTest.java'), 'utf8');
  assert.match(runtimeTest, /Class\.forName/);
  assert.match(runtimeTest, /isAssignableFrom/);
  assert.doesNotMatch(runtimeTest, /getDeclaredMethods|getParameterTypes|FullRestoreDataInput/,
    'API 35 must load the class without resolving API 36.1 callback parameter types');
  assert.match(qpr2Test, /FullRestoreDataInput/);
  assert.match(qpr2Test, /fullBackupCallbackRejectsIosExportAndDelegatesEncryptedCloud/);
  assert.match(qpr2Test, /restoreFileCallbackRejectsIosImportAndDelegatesEncryptedCloud/);
  assert.match(qpr2Test, /api361RestoreCallbackUsesFullRestoreDataInput/);
  assert.match(qpr2Test, /backupQuotaGuardIncludesAtomicFileSidecar/);

  const payloadStore = fs.readFileSync(path.join(f.src,
    'java/com/abac332211/timetasks/TimeTasksBackupPayloadStore.java'), 'utf8');
  assert.match(payloadStore, /new AtomicFile\(payloadFile\)/);
  assert.match(payloadStore, /atomicFile\.startWrite\(\)/);
  assert.match(payloadStore, /atomicFile\.finishWrite\(output\)/);
  assert.match(payloadStore, /atomicFile\.failWrite\(output\)/);
  assert.match(payloadStore, /MAX_PAYLOAD_BYTES = 10 \* 1024 \* 1024/);
  const backupAgent = fs.readFileSync(path.join(f.src,
    'java/com/abac332211/timetasks/TimeTasksBackupAgent.java'), 'utf8');
  assert.match(backupAgent, /MAX_BACKUP_SET_BYTES = 20L \* 1024 \* 1024/);
  assert.match(backupAgent, /isBackupPayloadWithinQuota\(getFilesDir\(\)\)/);
  assert.match(backupAgent, /cloud-backup-v1\.json\.bak/);
  assert.match(backupAgent, /size > TimeTasksBackupPayloadStore\.MAX_PAYLOAD_BYTES/);
  assert.match(backupAgent, /totalBytes > MAX_BACKUP_SET_BYTES/);
  assert.match(payloadStore, /total == 0/);
  assert.match(payloadStore, /synchronized \(payloadStore\)/);
  assert.doesNotMatch(payloadStore, /long size = payloadFile\.length\(\)/);
  assert.match(payloadStore, /payloadDirectory\.renameTo\(rejectedDirectory\)/);
  assert.match(payloadStore, /timetasks-rejected/);
  assert.doesNotMatch(payloadStore, /payloadFile\.renameTo\(rejected|backup\.renameTo\(rejected/);
  const payloadPlugin = fs.readFileSync(path.join(f.src,
    'java/com/abac332211/timetasks/TimeTasksBackupPlugin.java'), 'utf8');
  assert.match(payloadPlugin, /BackupManager\.dataChanged/);
  assert.match(payloadPlugin, /writePayloadSafely/);
  assert.match(payloadPlugin, /PayloadInitializationState/);
  assert.match(payloadPlugin, /needsRestore/);
  assert.match(payloadPlugin, /requiresUserRestore/);
  assert.match(payloadPlugin, /confirmPayloadRestored/);
  assert.match(payloadPlugin, /rejectPayloadRestore/);
  assert.match(payloadPlugin, /if \(!payloadStore\.exists\(\)\)/,
    'an explicit rejection must also release a corrupt local payload when it was not restored from cloud');
  assert.match(payloadStore, /quarantineAndDelete/);
  assert.match(payloadStore, /return payloadFile\.isFile\(\) \|\| backup\.isFile\(\);/);
  assert.ok(payloadStore.includes('new File(payloadDirectory.getParentFile(), "timetasks-rejected")'));
  const payloadRuntimeTest = fs.readFileSync(path.join(f.src,
    '../androidTest/java/com/abac332211/timetasks/TimeTasksBackupPayloadStoreInstrumentationTest.java'), 'utf8');
  assert.match(payloadRuntimeTest, /writesAndReadsTheExactPayload/);
  assert.match(payloadRuntimeTest, /WithoutReplacingExistingBackup/);
  assert.match(payloadRuntimeTest, /rejectedCorruptPayloadAndBakAreMovedTogetherWithoutLosingBytes/);
  assert.match(payloadRuntimeTest, /quarantineSetupFailureLeavesBothOriginalAtomicFilesUntouched/);
  assert.match(payloadRuntimeTest, /zeroBytePayloadIsDetectedAndCanBeQuarantined/);
  assert.match(payloadRuntimeTest, /writeFailureInvokesAtomicFileFailWriteAndPreservesPreviousPayload/);
  assert.match(payloadRuntimeTest, /initializationMarkerIsCommittedOnlyAfterPayloadWriteAndCanRetry/);
  assert.match(payloadRuntimeTest, /failedInitializationMarkerDoesNotLeaveAnUnmarkedPayloadThatBlocksRetry/);
  const activity = fs.readFileSync(path.join(f.src,
    'java/com/abac332211/timetasks/MainActivity.java'), 'utf8');
  assert.match(activity, /import com\.abac332211\.timetasks\.TimeTasksBackupPlugin;/);
  assert.match(activity, /registerPlugin\(TimeTasksBackupPlugin\.class\)/);
});

test('configuration is idempotent and replaces conflicting manifest attributes', (t) => {
  const f = fixture(t);
  const manifestPath = path.join(f.src, 'AndroidManifest.xml');
  const manifest = fs.readFileSync(manifestPath, 'utf8').replace(
    'android:label="TimeTasks"',
    'android:label="TimeTasks" android:fullBackupContent="@xml/old" android:dataExtractionRules="@xml/old"');
  fs.writeFileSync(manifestPath, manifest);
  assert.equal(run(f.root).status, 0);
  const once = fs.readFileSync(manifestPath, 'utf8');
  assert.equal(run(f.root).status, 0);
  assert.equal(fs.readFileSync(manifestPath, 'utf8'), once);
  assert.equal((once.match(/android:backupAgent=/g) || []).length, 1);
  assert.equal((once.match(/android:fullBackupOnly=/g) || []).length, 1);
  assert.equal((once.match(/android:fullBackupContent=/g) || []).length, 1);
  assert.equal((once.match(/android:dataExtractionRules=/g) || []).length, 1);
  const activityOnce = fs.readFileSync(path.join(f.src,
    'java/com/abac332211/timetasks/MainActivity.java'), 'utf8');
  assert.equal((activityOnce.match(/registerPlugin\(TimeTasksBackupPlugin.class\)/g) || []).length, 1);
  assert.equal((activityOnce.match(/TimeTasksBackupPlugin/g) || []).length, 2);
});

test('rejects missing or ambiguous Android namespace without changing manifest', (t) => {
  const f = fixture(t);
  const gradle = path.join(f.root, 'android/app/build.gradle');
  fs.writeFileSync(gradle, 'android {\n compileSdk = rootProject.ext.compileSdkVersion\n}\n');
  const manifest = path.join(f.src, 'AndroidManifest.xml');
  const before = fs.readFileSync(manifest, 'utf8');
  const result = run(f.root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /exactly one valid Android namespace/);
  assert.equal(fs.readFileSync(manifest, 'utf8'), before);
});

test('supports Capacitor 8 namespace assignment syntax', (t) => {
  const f = fixture(t);
  fs.writeFileSync(
    path.join(f.root, 'android', 'app', 'build.gradle'),
    'android {\n namespace = "com.abac332211.timetasks"\n compileSdk = rootProject.ext.compileSdkVersion\n}\n'
  );
  const result = run(f.root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(f.root, 'android/app/src/main/res/xml/backup_rules.xml')), true);
  assert.equal(fs.existsSync(path.join(f.root, 'android/app/src/main/res/xml/data_extraction_rules.xml')), true);
});
