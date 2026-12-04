'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/dependency-audit.yml'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const packageLock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));

test('npm test registers the dependency-audit workflow contract test', () => {
  assert.match(packageJson.scripts.test, /tests\/dependency-audit-workflow\.test\.cjs/);
});

test('dependency audit requires a non-empty lockfile tracked by Git and fails closed when it is missing', () => {
  const guardAt = workflow.indexOf('name: Require committed npm lockfile');
  const installAt = workflow.indexOf('name: Install dependencies from committed lockfile');
  assert.ok(guardAt >= 0 && installAt > guardAt, 'lockfile validation must precede npm ci');
  const guard = workflow.slice(guardAt, installAt);
  assert.match(guard, /test -s package\.json/);
  assert.match(guard, /if ! test -s package-lock\.json/);
  assert.match(guard, /git ls-files --error-unmatch package-lock\.json/);
  assert.match(guard, /git diff --quiet HEAD -- package\.json package-lock\.json/);
  assert.match(workflow.slice(installAt), /npm ci --no-audit --no-fund/);
  assert.match(workflow.slice(installAt), /git diff --exit-code -- package\.json package-lock\.json/);
  assert.doesNotMatch(workflow, /npm install --package-lock-only/);
  assert.doesNotMatch(workflow, /No package-lock\.json exists/);
});

test('committed package-lock root metadata matches package.json dependency declarations', () => {
  const rootPackage = packageLock.packages && packageLock.packages[''];
  assert.ok(rootPackage, 'package-lock.json must contain the root package entry');
  assert.equal(packageLock.lockfileVersion, 3);
  assert.equal(rootPackage.name, packageJson.name);
  assert.equal(rootPackage.version, packageJson.version);
  assert.deepEqual(rootPackage.dependencies || {}, packageJson.dependencies || {});
  assert.deepEqual(rootPackage.devDependencies || {}, packageJson.devDependencies || {});
  assert.deepEqual(rootPackage.optionalDependencies || {}, packageJson.optionalDependencies || {});
  assert.deepEqual(rootPackage.peerDependencies || {}, packageJson.peerDependencies || {});
});
