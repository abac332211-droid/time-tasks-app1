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
  fs.writeFileSync(path.join(app, 'build.gradle'),
    'android {\n namespace "com.abac332211.timetasks"\n}\n');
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
  assert.equal(includes.length, 1);
  assert.equal(attr(includes[0], 'domain'), 'file');
  assert.equal(attr(includes[0], 'path'), 'timetasks/cloud-backup-v1.json');
  assert.equal(attr(includes[0], 'requireFlags'), 'clientSideEncryption');

  const extraction = xml(path.join(f.src, 'res/xml/data_extraction_rules.xml'));
  const cloud = extraction.children.find(x => x.tag === 'cloud-backup');
  assert.equal(attr(cloud, 'disableIfNoEncryptionCapabilities'), 'true');
  assert.equal(cloud.children.filter(x => x.tag === 'include').length, 1);
  assert.equal(attr(cloud.children.find(x => x.tag === 'include'), 'path'),
    'timetasks/cloud-backup-v1.json');
  for (const mode of ['device-transfer', 'cross-platform-transfer']) {
    const section = extraction.children.find(x => x.tag === mode);
    assert.ok(section, 'missing ' + mode + ' deny section');
    if (mode === 'cross-platform-transfer') assert.equal(section.attrs.platform, 'ios');
    const excluded = section.children.filter(x => x.tag === 'exclude');
    assert.equal(excluded.length, domains.length);
    assert.deepEqual(excluded.map(x => attr(x, 'domain')).sort(), [...domains].sort());
  }
  const manifest = fs.readFileSync(path.join(f.src, 'AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:fullBackupContent="@xml\/backup_rules"/);
  assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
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
  assert.equal((once.match(/android:fullBackupContent=/g) || []).length, 1);
  assert.equal((once.match(/android:dataExtractionRules=/g) || []).length, 1);
});

test('rejects missing or ambiguous Android namespace without changing manifest', (t) => {
  const f = fixture(t);
  const gradle = path.join(f.root, 'android/app/build.gradle');
  fs.writeFileSync(gradle, 'android { }\n');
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
    'android {\\n namespace = "com.abac332211.timetasks"\\n}\\n'
  );
  const result = run(f.root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(f.root, 'android/app/src/main/res/xml/backup_rules.xml')), true);
  assert.equal(fs.existsSync(path.join(f.root, 'android/app/src/main/res/xml/data_extraction_rules.xml')), true);
});
