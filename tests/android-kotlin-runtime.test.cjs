'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'scripts', 'configure-android-kotlin-runtime.py');
const BEGIN = '// TIME-TASKS-KOTLIN-JDK-STDLIB-ALIGNMENT:BEGIN';
const END = '// TIME-TASKS-KOTLIN-JDK-STDLIB-ALIGNMENT:END';

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'timetasks-kotlin-runtime-'));
  fs.mkdirSync(path.join(root, 'android'), { recursive: true });
  const gradlePath = path.join(root, 'android', 'build.gradle');
  const original = [
    'buildscript { dependencies { classpath "com.android.tools.build:gradle:8.13.0" } }',
    'allprojects { repositories { google(); mavenCentral() } }',
    ''
  ].join('\n');
  fs.writeFileSync(gradlePath, original);
  return { root, gradlePath, original };
}

function run(root) {
  return spawnSync('python3', [script, '--root', root], { encoding: 'utf8' });
}

test('aligns only legacy Kotlin JDK7/JDK8 stdlib artifacts to the resolved stdlib version', (t) => {
  const f = fixture();
  t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));

  const result = run(f.root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1\.6\.21 -> 1\.8\.22/);

  const gradle = fs.readFileSync(f.gradlePath, 'utf8');
  assert.ok(gradle.startsWith(f.original));
  assert.equal((gradle.match(new RegExp(BEGIN, 'g')) || []).length, 1);
  assert.equal((gradle.match(new RegExp(END, 'g')) || []).length, 1);
  assert.match(gradle, /details\.requested\.name == 'kotlin-stdlib-jdk7'/);
  assert.match(gradle, /details\.requested\.name == 'kotlin-stdlib-jdk8'/);
  assert.match(gradle, /details\.requested\.version == '1\.6\.21'/);
  assert.match(gradle, /details\.useVersion '1\.8\.22'/);
  assert.doesNotMatch(gradle, /useVersion '1\.9\.25'/);
  assert.doesNotMatch(gradle, /androidxAppCompatVersion\s*=\s*'1\.6\.1'/);
});

test('is idempotent and does not duplicate the managed alignment block', (t) => {
  const f = fixture();
  t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));

  const first = run(f.root);
  assert.equal(first.status, 0, first.stderr);
  const once = fs.readFileSync(f.gradlePath, 'utf8');

  const second = run(f.root);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /already configured/);
  assert.equal(fs.readFileSync(f.gradlePath, 'utf8'), once);
});

test('refuses an incomplete or modified managed block without changing Gradle', (t) => {
  const f = fixture();
  t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const malformed = f.original + '\n' + BEGIN + '\n// truncated\n';
  fs.writeFileSync(f.gradlePath, malformed);

  const result = run(f.root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /managed block is incomplete or modified/);
  assert.equal(fs.readFileSync(f.gradlePath, 'utf8'), malformed);
});

test('fails closed when the generated Android root Gradle file is absent', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'timetasks-kotlin-runtime-missing-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const result = run(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /root build\.gradle is missing/);
});
