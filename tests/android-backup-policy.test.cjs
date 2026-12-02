'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts/configure-android-backup.py');
const ns = 'http://schemas.android.com/apk/res/android';
const domains = [
  'root', 'file', 'database', 'sharedpref', 'external',
  'device_root', 'device_file', 'device_database', 'device_sharedpref'
];

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timetasks-backup-policy-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const manifest = path.join(dir, 'android/app/src/main/AndroidManifest.xml');
  fs.mkdirSync(path.dirname(manifest), { recursive: true });
  fs.writeFileSync(manifest,
    '<?xml version="1.0" encoding="utf-8"?>\n'
    + '<manifest xmlns:android="' + ns + '">\n'
    + '  <!-- Keep generated manifest comments intact. -->\n'
    + '  <application android:allowBackup="true"><activity android:name=".MainActivity" /></application>\n'
    + '</manifest>\n', 'utf8');
  return { dir, manifest };
}

function run(dir) {
  return spawnSync('python3', [script, '--root', dir], { encoding: 'utf8' });
}

test('backup configuration explicitly excludes cloud and D2D data on modern Android', (t) => {
  const { dir, manifest } = fixture(t);
  const result = run(dir);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const xml = fs.readFileSync(manifest, 'utf8');
  assert.match(xml, /android:allowBackup="false"/);
  assert.match(xml, /android:fullBackupContent="@xml\/backup_rules"/);
  assert.match(xml, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
  assert.match(xml, /Keep generated manifest comments intact/);
  const legacy = fs.readFileSync(path.join(dir, 'android/app/src/main/res/xml/backup_rules.xml'), 'utf8');
  const modern = fs.readFileSync(path.join(dir, 'android/app/src/main/res/xml/data_extraction_rules.xml'), 'utf8');
  for (const domain of domains) {
    assert.match(legacy, new RegExp('domain="' + domain + '"'));
    assert.match(modern, new RegExp('domain="' + domain + '"'));
  }
  assert.match(modern, /<cloud-backup>/);
  assert.match(modern, /<device-transfer>/);
});

test('backup configuration is idempotent and preserves non-policy manifest attributes', (t) => {
  const { dir, manifest } = fixture(t);
  assert.equal(run(dir).status, 0);
  const first = fs.readFileSync(manifest, 'utf8');
  assert.equal(run(dir).status, 0);
  assert.equal(fs.readFileSync(manifest, 'utf8'), first);
  assert.match(first, /android:name="\.MainActivity"/);
});

test('backup configuration refuses to overwrite a hand-authored policy resource', (t) => {
  const { dir } = fixture(t);
  const resource = path.join(dir, 'android/app/src/main/res/xml/backup_rules.xml');
  fs.mkdirSync(path.dirname(resource), { recursive: true });
  fs.writeFileSync(resource, '<full-backup-content />\n');
  const result = run(dir);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Refusing to overwrite non-identical/);
});
