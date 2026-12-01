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
