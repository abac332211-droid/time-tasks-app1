'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/android-supply-chain.yml'), 'utf8');
const initScript = fs.readFileSync(path.join(root, 'scripts/cyclonedx-init.gradle'), 'utf8');
const runtimeInitScript = fs.readFileSync(path.join(root, 'scripts/cyclonedx-runtime-init.gradle'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const packageLock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));

test('npm test registers both Android workflow contract suites', () => {
  assert.match(packageJson.scripts.test, /tests\/android-supply-chain-workflow\.test\.cjs/);
  assert.match(packageJson.scripts.test, /tests\/android-release-workflow\.test\.cjs/);
});

test('Android supply-chain workflow pins CycloneDX and OSV-Scanner', () => {
  assert.match(initScript, /org\.cyclonedx\.bom:org\.cyclonedx\.bom\.gradle\.plugin:3\.6\.1/);
  assert.match(runtimeInitScript, /org\.cyclonedx\.bom:org\.cyclonedx\.bom\.gradle\.plugin:3\.6\.1/);
  assert.match(initScript, /import org\.cyclonedx\.gradle\.CyclonedxPlugin/);
  assert.match(initScript, /apply plugin: CyclonedxPlugin/);
  assert.match(workflow, /google\/osv-scanner-action\/osv-scanner-action@0e457b42d0120153c352875e9b758b1e5c58c7e5/);
});

test('Android SBOM generation is strict and validates CycloneDX output and connected root', () => {
  assert.match(initScript, /failOnUnresolvedDependencies\s*=\s*true/);
  assert.match(initScript, /skipConfigs = \['implementationDependenciesMetadata'\]/);
  assert.match(workflow, /:app:cyclonedxBom --init-script \.\.\/scripts\/cyclonedx-init\.gradle/);
  assert.match(workflow, /bomFormat/);
  assert.match(workflow, /specVersion/);
  assert.match(workflow, /dependency components/);
  assert.match(workflow, /dependency graph does not contain its root component/);
});

test('release-runtime SBOM is scoped to the shipped Android runtime graph', () => {
  assert.match(runtimeInitScript, /includeConfigs = \['releaseRuntimeClasspath'\]/);
  assert.match(runtimeInitScript, /failOnUnresolvedDependencies\s*=\s*true/);
  assert.match(runtimeInitScript, /runtime\.cdx\.json/);
  assert.match(workflow, /:app:cyclonedxBom --init-script \.\.\/scripts\/cyclonedx-runtime-init\.gradle/);
  assert.match(workflow, /all-configurations\.cdx\.json/);
});

test('OSV gates shipped runtime separately and preserves build/test findings', () => {
  assert.match(workflow, /-L android\/app\/build\/reports\/cyclonedx\/runtime\.cdx\.json/);
  assert.match(workflow, /--output-file=android-osv-runtime\.json/);
  assert.match(workflow, /id: osvRuntime/);
  assert.match(workflow, /if: steps\.osvRuntime\.outcome == 'failure'/);
  assert.match(workflow, /android-osv-all-configurations\.json/);
  assert.match(workflow, /Additional build\/test-only records/);
  assert.match(workflow, /Report non-runtime build and test dependency findings/);
});

test('OSV scans both SBOMs and uploads reports even when a scan fails', () => {
  assert.match(workflow, /-L android\/app\/build\/reports\/cyclonedx\/all-configurations\.cdx\.json/);
  assert.match(workflow, /--output-file=android-osv-all-configurations\.json/);
  assert.match(workflow, /continue-on-error: true/);
  assert.match(workflow, /Upload Android SBOM and vulnerability reports/);
  assert.match(workflow, /if: always\(\)/);
  assert.match(workflow, /Enforce OSV result for shipped Android runtime/);
});

test('Android supply-chain workflow checks out the exact source SHA with read-only contents permission', () => {
  assert.match(workflow, /permissions:\s+contents: read/);
  assert.match(workflow, /EXPECTED_SHA:.*github\.event\.pull_request\.head\.sha/);
  assert.match(workflow, /test "\$ACTUAL_SHA" = "\$EXPECTED_SHA"/);
  assert.match(workflow, /npm ci --no-audit --no-fund/);
  assert.match(workflow, /java-version: '21'/);
  assert.match(workflow, /node --test tests\/android-supply-chain-workflow\.test\.cjs/);
});

test('Android supply-chain workflow runs for main and the 2.9.1 release-candidate branch', () => {
  assert.match(workflow, /- main/);
  assert.match(workflow, /- codex\/2\.9\.1-release-candidate-2026-12-01/);
});


test('Capacitor CLI uses the patched tar 8.0.4 with its named extract API', async () => {
  const cli = packageLock.packages['node_modules/@capacitor/cli'];
  const tar = packageLock.packages['node_modules/tar'];

  assert.equal(packageJson.devDependencies['@capacitor/cli'], '8.6.3');
  assert.equal(cli.version, '8.6.3');
  assert.equal(cli.dependencies.tar, '^7.5.3',
    'the root override must be tested against the exact CLI dependency range');
  assert.equal(packageJson.overrides.tar, '8.0.4');
  assert.equal(tar.version, '8.0.4');
  assert.equal(tar.resolved, 'https://registry.npmjs.org/tar/-/tar-8.0.4.tgz');
  assert.equal(tar.integrity,
    'sha512-efl2GHJOnqAV5jVrxbM8T3KrLyCAdcwtqF7tJOEJAe1S8rUJSkGrPu6nSZLJP6/KE7U2hDpMcktnKLx3iPwcZQ==');
  assert.equal(tar.engines.node, '>=22');
  assert.deepEqual(tar.dependencies, undefined,
    'tar 8.0.4 ships without runtime dependencies');

  const tarModule = await import('tar');
  assert.equal(typeof tarModule.extract, 'function',
    'the named extract export used by Capacitor CLI must remain available');
});
