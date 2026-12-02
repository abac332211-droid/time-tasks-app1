'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'build-release-apk.yml');
const workflow = fs.readFileSync(workflowPath, 'utf8');

test('signed Release workflow is restricted to trusted main and protected environment', () => {
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /environment:\s*\n\s+name: android-release/);
  assert.match(workflow, /ref: \$\{\{ github\.sha \}\}/);
});

test('signed Release enforces npm audit before injecting signing secrets', () => {
  const audit = workflow.indexOf('run: npm audit --audit-level=low');
  const keystoreSecrets = workflow.indexOf('ANDROID_KEYSTORE_BASE64: ' + '$' + '{{ secrets.ANDROID_KEYSTORE_BASE64 }}');
  assert.notEqual(audit, -1, 'npm audit must be present');
  assert.notEqual(keystoreSecrets, -1, 'protected keystore secrets must be present only in signing step');
  assert.ok(audit < keystoreSecrets, 'npm audit must run before signing secrets are exposed to a step');
});

test('signed Release enforces the repository versionCode formula', () => {
  assert.ok(workflow.includes('EXPECTED_VERSION_CODE=$((10#$VERSION_MAJOR * 1000000 + 10#$VERSION_MINOR * 1000 + 10#$VERSION_PATCH))'));
  assert.ok(workflow.includes('if [ "$VERSION_CODE" != "$EXPECTED_VERSION_CODE" ]; then'));
  assert.ok(workflow.includes('Release APK versionCode does not match the repository versionCode policy'));
});

test('signed Release verifies production signer and rejects debuggable APKs', () => {
  assert.match(workflow, /verify --verbose --print-certs/);
  assert.match(workflow, /APKSIGNER=/);
  assert.match(workflow, /ANDROID_EXPECTED_CERT_SHA256/);
  assert.match(workflow, /application-debuggable/);
  assert.match(workflow, /com\.abac332211\.timetasks\.debug/);
});


test('PR-safe Build APK produces and validates a Release manifest without signing secrets', () => {
  const build = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.match(build, /assembleDebug assembleRelease/);
  assert.ok(build.includes('app-release-unsigned.apk'));
  assert.ok(build.includes('verify-android-merged-manifest.py'));
  assert.ok(build.includes('--expected-debuggable "false"'));
  assert.ok(build.includes('--expected-package "com.abac332211.timetasks"'));
  assert.ok(build.includes('application-debuggable'));
  assert.ok(build.includes('if grep -Fxq "application-debuggable" <<< "$BADGING"; then'));
  assert.doesNotMatch(build, /ANDROID_KEYSTORE_BASE64/);
});

test('signed Release validates the manifest decoded from the actual signed APK', () => {
  const marker = 'Decode and validate signed Release merged manifest';
  const position = workflow.indexOf(marker);
  assert.notEqual(position, -1, 'signed Release must inspect its built APK manifest');
  const signature = workflow.indexOf('Verify APK signature, application identity, and certificate continuity');
  assert.ok(position < signature, 'manifest validation must run before the signed APK is accepted');
  const section = workflow.slice(position, signature);
  assert.ok(section.includes('app-release.apk'));
  assert.match(section, /manifest print/);
  assert.ok(section.includes('verify-android-merged-manifest.py'));
  assert.ok(section.includes('--expected-debuggable "false"'));
  assert.ok(section.includes('--expected-file-provider-authority'));
  assert.ok(workflow.includes('android-release-merged-manifest-validation.txt'));
});
