'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

test('release candidate app, HTML, npm lock, and PWA cache all use one version', () => {
  assert.equal(pkg.version, '2.9.1');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.match(html, /<title>إدارة الوقت والمهام — 2\.9\.1<\/title>/);
  assert.match(html, /const APP_VERSION = "2\.9\.1";/);
  assert.match(sw, /const CACHE_SCOPE_KEY = encodeURIComponent\(new URL\(self\.registration\.scope\)\.pathname\);/);
  assert.match(sw, new RegExp("const CACHE_VERSION_PREFIX = CACHE_NAMESPACE \\+ 'v" + pkg.version.replace(/\./g, "\\.") + "-r3';"));
  assert.match(sw, /name\.indexOf\(CACHE_NAMESPACE\)\s*===\s*0/);
  assert.doesNotMatch(sw, /CACHE_INSTANCE_ID|randomUUID|Math\.random/);
  assert.match(sw, /const CACHE_NAME = CACHE_VERSION_PREFIX;/);
  assert.match(sw, /const STAGING_CACHE_NAME = CACHE_NAME \+ '-install';/);
});
