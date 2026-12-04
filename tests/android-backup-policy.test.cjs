'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const repo = path.join(__dirname, '..');
const script = path.join(repo, 'scripts', 'configure-android-backup-policy.py');
const domains = ['root','file','database','sharedpref','external','device_root','device_file','device_database','device_sharedpref'];

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-backup-policy-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  fs.mkdirSync(path.join(root,'android/app/src/main'), {recursive:true});
  fs.writeFileSync(path.join(root,'android/app/build.gradle'), 'android {\n namespace "com.abac332211.timetasks"\n}\n');
  fs.writeFileSync(path.join(root,'android/app/src/main/AndroidManifest.xml'),
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:allowBackup="false"></application></manifest>\n');
  return root;
}
function run(root) { return spawnSync('python3',[script],{cwd:root,encoding:'utf8'}); }
function readXml(root, relative) {
  const p=path.join(root,relative);
  const r=spawnSync('python3',['-c','import sys,xml.etree.ElementTree as E; E.parse(sys.argv[1])',p],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  return fs.readFileSync(p,'utf8');
}

test('policy generates deny-all legacy rules and only the snapshot for API 28+', t => {
  const root=fixture(t);
  const result=run(root);
  assert.equal(result.status,0,result.stderr+result.stdout);
  const legacy=readXml(root,'android/app/src/main/res/xml/backup_rules.xml');
  for(const d of domains) assert.ok(legacy.includes('<exclude domain="'+d+'" path="." />'));
  assert.ok(!legacy.includes('<include'));
  const api28=readXml(root,'android/app/src/main/res/xml-v28/backup_rules.xml');
  assert.ok(api28.includes('domain="file" path="timetasks/cloud-backup-v1.json"'));
  assert.ok(!api28.includes('requireFlags'));
  const modern=readXml(root,'android/app/src/main/res/xml/data_extraction_rules.xml');
  assert.ok(modern.includes('<cloud-backup disableIfNoEncryptionCapabilities="true">'));
  assert.ok(modern.includes('<device-transfer>'));
  assert.equal((modern.match(/cloud-backup-v1\.json/g)||[]).length,2);
  assert.ok(modern.includes('<cross-platform-transfer platform="ios">'));
  for(const d of domains) assert.ok(modern.includes('<exclude domain="'+d+'" path="." />'));
  const manifest=fs.readFileSync(path.join(root,'android/app/src/main/AndroidManifest.xml'),'utf8');
  assert.ok(manifest.includes('android:allowBackup="true"'));
  assert.ok(manifest.includes('android:fullBackupContent="@xml/backup_rules"'));
  assert.ok(manifest.includes('android:dataExtractionRules="@xml/data_extraction_rules"'));
  assert.ok(manifest.includes('android:backupAgent=".TimeTasksBackupAgent"'));
  const agent=fs.readFileSync(path.join(root,'android/app/src/main/java/com/abac332211/timetasks/TimeTasksBackupAgent.java'),'utf8');
  assert.ok(agent.includes('Build.VERSION.SDK_INT < Build.VERSION_CODES.P'));
  assert.ok(agent.includes('FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED'));
  assert.ok(agent.includes('FLAG_DEVICE_TO_DEVICE_TRANSFER'));
  assert.ok(agent.includes('!encryptedCloud && !localTransfer'));
  assert.ok(agent.includes('MAX_SNAPSHOT_BYTES'));
  assert.ok(agent.includes('fullBackupFile(snapshot, data)'));
  assert.ok(agent.includes('TimeTasks backup snapshot is not ready'));
  assert.ok(agent.includes('if (!snapshot.isFile() || !snapshot.canRead()) {'));
  assert.ok(!agent.includes('{{') && !agent.includes('}}'), 'generated Java must use normal braces');
});

test('policy generation is idempotent and refuses to overwrite a modified generated agent', t => {
  const root=fixture(t);
  assert.equal(run(root).status,0);
  assert.equal(run(root).status,0);
  const agent=path.join(root,'android/app/src/main/java/com/abac332211/timetasks/TimeTasksBackupAgent.java');
  fs.writeFileSync(agent,'// local change\n');
  const result=run(root);
  assert.notEqual(result.status,0);
  assert.ok(result.stderr.includes('Refusing to overwrite non-identical generated file'));
});

test('policy generation rejects ambiguous Android namespace', t => {
  const root=fixture(t);
  fs.writeFileSync(path.join(root,'android/app/build.gradle'),'android { namespace "a.b" }\nandroid { namespace "c.d" }\n');
  const result=run(root);
  assert.notEqual(result.status,0);
  assert.ok(result.stderr.includes('Expected exactly one Android namespace'));
});

test('both Android workflows generate backup policy after Capacitor sync', () => {
  for(const name of ['build-apk.yml','build-release-apk.yml']) {
    const source=fs.readFileSync(path.join(repo,'.github/workflows',name),'utf8');
    const sync=source.indexOf('run: npx cap sync android');
    const policy=source.indexOf('python3 scripts/configure-android-backup-policy.py');
    assert.ok(sync>=0 && policy>sync,name+' must configure backup after Capacitor sync');
  }
});
