'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'configure-android-test-toolchain.py');

function fixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-android-toolchain-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const android = path.join(temp, 'android');
  const app = path.join(android, 'app');
  fs.mkdirSync(app, { recursive: true });
  fs.writeFileSync(path.join(android, 'build.gradle'),
    'allprojects { repositories { google(); mavenCentral() } }\\n');
  fs.writeFileSync(path.join(app, 'build.gradle'),
    'plugins { id \\\"com.android.application\\\" }\\n');
  return { temp, gradle: path.join(android, 'build.gradle') };
}

function run(temp) {
  return spawnSync('python3', [script, '--root', temp], { encoding: 'utf8' });
}

test('toolchain alignment is limited to Gradle test/UTP configurations and patched modules', (t) => {
  const f = fixture(t);
  const result = run(f.temp);
  assert.equal(result.status, 0, result.stderr);
  const gradle = fs.readFileSync(f.gradle, 'utf8');
  assert.equal((gradle.match(/BEGIN TIMETASKS BUILD\\/TEST TOOLCHAIN SECURITY ALIGNMENT/g) || []).length, 1);
  assert.match(gradle, /normalized\\.contains\\(\\\"test\\\"\\) \\|\\| normalized\\.contains\\(\\\"utp\\\"\\)/);
  assert.match(gradle, /candidateConfiguration\\.resolutionStrategy\\.eachDependency/);
  assert.match(gradle, /group == \\\"io\\.netty\\\" && module\\.startsWith\\(\\\"netty-\\\"\\) && !module\\.startsWith\\(\\\"netty-tcnative\\\"\\)/);
  assert.match(gradle, /details\\.useVersion\\(\\\"4\\.1\\.141\\.Final\\\"\\)/);
  assert.match(gradle, /details\\.useVersion\\(\\\"33\\.8\\.0-jre\\\"\\)/);
  assert.match(gradle, /details\\.useVersion\\(\\\"3\\.25\\.5\\\"\\)/);
  assert.match(gradle, /protobuf-kotlin-lite/);
  assert.match(gradle, /!timeTasksIsTestOrUtpConfiguration\\(candidateConfiguration\\.name\\)/);
  assert.doesNotMatch(gradle, /resolutionStrategy\\.force/);
});

test('toolchain alignment is idempotent and refuses a drifted injected block', (t) => {
  const f = fixture(t);
  assert.equal(run(f.temp).status, 0);
  const before = fs.readFileSync(f.gradle, 'utf8');
  const second = run(f.temp);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(fs.readFileSync(f.gradle, 'utf8'), before);
  fs.writeFileSync(f.gradle, before.replace('4.1.141.Final', '4.1.140.Final'));
  const drifted = run(f.temp);
  assert.notEqual(drifted.status, 0);
  assert.match(drifted.stderr, /differs from the reviewed version/);
});

test('all Android build and SBOM workflows install the reviewed test-tool alignment before Capacitor sync', () => {
  const workflows = [
    '.github/workflows/build-apk.yml',
    '.github/workflows/android-supply-chain.yml',
    '.github/workflows/build-release-apk.yml'
  ];
  for (const relative of workflows) {
    const workflow = fs.readFileSync(path.join(root, relative), 'utf8');
    const add = workflow.indexOf('npx cap add android');
    const configure = workflow.indexOf('python3 scripts/configure-android-test-toolchain.py');
    const sync = workflow.indexOf('npx cap sync android');
    assert.ok(add >= 0 && add < configure && configure < sync,
      relative + ' must configure generated Android Gradle before Capacitor sync and build');
  }
});
