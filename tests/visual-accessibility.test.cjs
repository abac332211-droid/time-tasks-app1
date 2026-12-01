'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

let chromium = null;
try {
  ({ chromium } = require('playwright'));
} catch (_error) {
  // CI installs the pinned Playwright package and Chromium before npm test.
}

const root = path.resolve(__dirname, '..');

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  })[ext] || 'application/octet-stream';
}

function createStaticServer() {
  return http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    } catch (_error) {
      response.writeHead(400).end('Bad request');
      return;
    }
    if (pathname === '/') pathname = '/index.html';
    const resolved = path.resolve(root, '.' + pathname);
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    fs.stat(resolved, (statError, stat) => {
      if (statError || !stat.isFile()) {
        response.writeHead(404).end('Not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': contentType(resolved),
        'Cache-Control': 'no-store'
      });
      fs.createReadStream(resolved).pipe(response);
    });
  });
}

const contrastPairs = [
  ['primary text / app background', '--text', '--bg', 4.5],
  ['primary text / card background', '--text', '--card-bg', 4.5],
  ['muted text / app background', '--muted', '--bg', 4.5],
  ['muted text / card background', '--muted', '--card-bg', 4.5],
  ['empty-state text / card background', '--empty', '--card-bg', 4.5],
  ['brand text / card background', '--primary-text', '--card-bg', 4.5],
  ['solid button text / primary button', '--on-solid', '--primary', 4.5],
  ['solid button text / success button', '--on-solid', '--success', 4.5],
  ['solid button text / warning button', '--on-solid', '--warning', 4.5],
  ['solid button text / danger button', '--on-solid', '--danger', 4.5],
  ['success status text / status surface', '--success-text', '--success-soft', 4.5],
  ['warning status text / status surface', '--warning-text', '--warning-soft', 4.5],
  ['danger status text / status surface', '--danger-text', '--danger-soft', 4.5],
  ['info status text / status surface', '--info-text', '--info-soft', 4.5],
  ['purple status text / status surface', '--purple-text', '--purple-soft', 4.5],
  ['low-priority text / status surface', '--priority-low-text', '--priority-low-soft', 4.5],
  ['input boundary / card surface', '--input-border', '--card-bg', 3],
  ['focus indicator / app background', '--focus-ring', '--bg', 3],
  ['focus indicator / card background', '--focus-ring', '--card-bg', 3]
];

test('visual design tokens meet WCAG AA contrast pairs in light and dark themes', {
  skip: chromium ? false : 'Playwright is installed only in the dedicated CI browser step',
  timeout: 30000
}, async () => {
  const server = createStaticServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto('http://127.0.0.1:' + server.address().port + '/', {
      waitUntil: 'domcontentloaded'
    });
    await page.locator('nav[aria-label="التنقل الرئيسي"]').waitFor({
      state: 'visible',
      timeout: 15000
    });

    for (const theme of ['light', 'dark']) {
      const results = await page.evaluate(async ({ themeName, pairs }) => {
        document.body.classList.toggle('dark-mode', themeName === 'dark');
        document.documentElement.setAttribute('data-theme', themeName);

        const styles = getComputedStyle(document.body);
        const color = (token) => styles.getPropertyValue(token).trim();

        function rgb(value) {
          const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
          if (hex) {
            const raw = hex[1].length === 3
              ? hex[1].split('').map(part => part + part).join('')
              : hex[1];
            return raw.match(/../g).map(part => parseInt(part, 16));
          }
          const match = value.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
          if (match) return match.slice(1, 4).map(Number);
          throw new Error('Unsupported computed CSS color: ' + value);
        }

        function luminance(value) {
          const channels = rgb(value).map(channel => channel / 255).map(channel =>
            channel <= 0.04045
              ? channel / 12.92
              : Math.pow((channel + 0.055) / 1.055, 2.4)
          );
          return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        }

        return pairs.map(([label, foregroundToken, backgroundToken, minimum]) => {
          const foreground = color(foregroundToken);
          const background = color(backgroundToken);
          const a = luminance(foreground);
          const b = luminance(background);
          return {
            label,
            foreground,
            background,
            ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            minimum
          };
        });
      }, { themeName: theme, pairs: contrastPairs });

      const failures = results.filter(item => !Number.isFinite(item.ratio)
        || item.ratio + 0.005 < item.minimum);
      assert.deepEqual(failures, [], theme + ' contrast failures: ' + JSON.stringify(failures));
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});

test('main navigation exposes an accessible name and visible keyboard focus in both themes', {
  skip: chromium ? false : 'Playwright is installed only in the dedicated CI browser step',
  timeout: 30000
}, async () => {
  const server = createStaticServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto('http://127.0.0.1:' + server.address().port + '/', {
      waitUntil: 'domcontentloaded'
    });
    const nav = page.locator('nav[aria-label="التنقل الرئيسي"]');
    await nav.waitFor({ state: 'visible', timeout: 15000 });

    for (const theme of ['light', 'dark']) {
      await page.evaluate((themeName) => {
        document.body.classList.toggle('dark-mode', themeName === 'dark');
        document.documentElement.setAttribute('data-theme', themeName);
        if (document.activeElement && document.activeElement !== document.body) {
          document.activeElement.blur();
        }
        window.scrollTo(0, 0);
      }, theme);

      let firstNavButton = null;
      for (let step = 0; step < 120; step += 1) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
          const element = document.activeElement;
          const navigation = element.closest('nav[aria-label="التنقل الرئيسي"]');
          if (!navigation) return null;
          const style = getComputedStyle(element);
          return {
            tag: element.tagName,
            name: (element.getAttribute('aria-label') || element.innerText || element.title || '').trim(),
            outlineStyle: style.outlineStyle,
            outlineWidth: parseFloat(style.outlineWidth) || 0,
            rect: (() => {
              const box = element.getBoundingClientRect();
              return { width: box.width, height: box.height };
            })()
          };
        });
        if (focused) {
          firstNavButton = focused;
          break;
        }
      }

      assert.ok(firstNavButton, theme + ': keyboard Tab could not reach the main navigation');
      const focusedButtons = [firstNavButton];
      for (let index = 1; index < 5; index += 1) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element.closest('nav[aria-label="التنقل الرئيسي"]')) return null;
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          return {
            tag: element.tagName,
            name: (element.getAttribute('aria-label') || element.innerText || element.title || '').trim(),
            outlineStyle: style.outlineStyle,
            outlineWidth: parseFloat(style.outlineWidth) || 0,
            rect: { width: box.width, height: box.height }
          };
        });
        assert.ok(focused, theme + ': Tab left the main navigation before all five items were reachable');
        focusedButtons.push(focused);
      }

      assert.equal(focusedButtons.length, 5);
      for (const [index, focused] of focusedButtons.entries()) {
        assert.equal(focused.tag, 'BUTTON',
          theme + ': navigation item ' + index + ' is not a native button');
        assert.ok(focused.name.length > 0,
          theme + ': navigation button ' + index + ' has no accessible name');
        assert.ok(focused.rect.width > 0 && focused.rect.height > 0,
          theme + ': navigation button ' + index + ' has no visible target');
        assert.equal(focused.outlineStyle, 'solid',
          theme + ': navigation button ' + index + ' has no visible focus outline');
        assert.ok(focused.outlineWidth >= 2,
          theme + ': navigation button ' + index + ' focus outline is thinner than 2 CSS pixels');
      }
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
