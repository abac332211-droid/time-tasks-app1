'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const styleStart = html.indexOf('<style>');
const styleEnd = html.indexOf('</style>', styleStart);
assert.ok(styleStart >= 0 && styleEnd > styleStart, 'the application stylesheet exists');
const css = html.slice(styleStart, styleEnd);
const refreshStart = css.indexOf('2.9.1 VISUAL REFRESH');
assert.ok(refreshStart >= 0, 'the current visual refresh stylesheet is present');
const refresh = css.slice(refreshStart);

test('visual refresh defines complete light and dark semantic color systems', () => {
  for (const token of [
    '--bg:', '--text:', '--card-bg:', '--surface-subtle:', '--border:',
    '--primary:', '--primary-hover:', '--primary-soft:', '--primary-text:',
    '--success-soft:', '--warning-soft:', '--danger-soft:', '--info-soft:',
    '--purple-soft:', '--nav-bg:', '--header-start:', '--toast-bg:'
  ]) {
    assert.ok(refresh.includes(token), 'visual token ' + token + ' exists');
  }
  assert.match(refresh, /body\.dark-mode\s*\{/);
  assert.match(refresh, /--bg:\s*#101a17/);
  assert.match(refresh, /--primary-text:\s*#a8d8bf/);
});

test('visual refresh applies visible surfaces, navigation, timer, and control geometry', () => {
  for (const selector of [
    'header::before', '.card {', '.task, .project-card {', '.stat-box, .weekly-stat {',
    '.timer-display {', 'nav {', 'nav button.active {', '.modal-card {', '.toast {'
  ]) assert.ok(refresh.includes(selector), 'visual selector ' + selector + ' exists');
  assert.match(refresh, /backdrop-filter:\s*blur\(18px\)/);
  assert.match(refresh, /border-radius:\s*22px/);
  assert.match(refresh, /font-size:\s*clamp\(52px,\s*14vw,\s*70px\)/);
});

test('visual refresh retains narrow-screen and wide-screen layout tuning', () => {
  assert.match(refresh, /@media\s*\(max-width:\s*420px\)/);
  assert.match(refresh, /@media\s*\(min-width:\s*760px\)/);
});

test('pre-existing keyboard focus and reduced-motion safeguards remain in the stylesheet', () => {
  assert.match(css, /button:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
