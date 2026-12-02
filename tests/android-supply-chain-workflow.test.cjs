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
const os = require('node:os');
const { spawnSync } = require('node:child_process');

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


test('Android SBOM identity normalizer maps pinned Capacitor npm sources and generated Cordova to a source-keyed generic PURL', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'time-tasks-sbom-'));
  try {
    const reportDir = path.join(temp, 'reports');
    fs.mkdirSync(reportDir, { recursive: true });
    const app = {
      name: 'time-tasks-app',
      version: '2.9.1',
      dependencies: {
        '@capacitor/android': '8.6.3',
        '@capacitor/app': '8.1.2',
        '@capacitor/local-notifications': '8.3.1'
      }
    };
    const lock = {
      packages: {
        '': { name: 'time-tasks-app', version: '2.9.1' },
        'node_modules/@capacitor/android': { version: '8.6.3' },
        'node_modules/@capacitor/app': { version: '8.1.2' },
        'node_modules/@capacitor/local-notifications': { version: '8.3.1' }
      }
    };
    const sourceSha = '5c541ed1d645df74665a50cf10c9da4b38cd5171';
    fs.writeFileSync(path.join(temp, 'package.json'), JSON.stringify(app));
    fs.writeFileSync(path.join(temp, 'package-lock.json'), JSON.stringify(lock));
    fs.writeFileSync(path.join(temp, 'provenance.txt'), 'source_sha=' + sourceSha + '\n');

    const modules = [
      'capacitor-android',
      'capacitor-app',
      'capacitor-local-notifications',
      'capacitor-cordova-android-plugins'
    ];
    const oldRefs = modules.map(name =>
      'pkg:maven/android/' + name + '@unspecified?project_path=%3A' + name
    );
    const bom = {
      bomFormat: 'CycloneDX',
      specVersion: '1.6',
      serialNumber: 'urn:uuid:9b7edc25-0c65-41c0-ae90-1b1a5dbf8b11',
      version: 1,
      metadata: {
        component: {
          type: 'application',
          name: 'app',
          version: '2.9.1',
          'bom-ref': 'pkg:generic/time-tasks-app@2.9.1'
        }
      },
      components: modules.map((name, i) => ({
        type: 'library',
        name,
        group: 'android',
        version: 'unspecified',
        purl: oldRefs[i],
        'bom-ref': oldRefs[i],
        properties: [{ name: 'cdx:maven:package:test', value: 'false' }]
      })),
      dependencies: [{
        ref: 'pkg:generic/time-tasks-app@2.9.1',
        dependsOn: oldRefs.slice()
      }]
    };
    fs.writeFileSync(path.join(reportDir, 'all-configurations.cdx.json'), JSON.stringify(bom));
    fs.writeFileSync(path.join(reportDir, 'runtime.cdx.json'), JSON.stringify(bom));
    const xmlComponents = modules.map((name, i) =>
      '<component type="library" bom-ref="' + oldRefs[i] + '">'
      + '<group>android</group><name>' + name + '</name><version>unspecified</version>'
      + '<purl>' + oldRefs[i] + '</purl></component>'
    ).join('');
    const xml = '<?xml version="1.0" encoding="UTF-8"?>'
      + '<bom xmlns="http://cyclonedx.org/schema/bom/1.6">'
      + '<components>' + xmlComponents + '</components>'
      + '<dependencies><dependency ref="pkg:generic/time-tasks-app@2.9.1">'
      + oldRefs.map(ref => '<dependency ref="' + ref + '"/>').join('')
      + '</dependency></dependencies></bom>';
    fs.writeFileSync(path.join(reportDir, 'all-configurations-bom.xml'), xml);
    fs.writeFileSync(path.join(reportDir, 'runtime-bom.xml'), xml);

    const script = path.join(root, 'scripts/normalize-android-sbom.py');
    const result = spawnSync('python3', [
      script,
      '--report-dir', reportDir,
      '--package-json', path.join(temp, 'package.json'),
      '--package-lock', path.join(temp, 'package-lock.json'),
      '--provenance', path.join(temp, 'provenance.txt')
    ], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);

    const normalized = JSON.parse(fs.readFileSync(
      path.join(reportDir, 'runtime.cdx.json'), 'utf8'
    ));
    const byName = new Map(normalized.components.map(component => [component.name, component]));
    assert.equal(byName.get('android').version, '8.6.3');
    assert.equal(byName.get('android').purl, 'pkg:npm/%40capacitor/android@8.6.3');
    assert.equal(byName.get('app').version, '8.1.2');
    assert.equal(byName.get('app').purl, 'pkg:npm/%40capacitor/app@8.1.2');
    assert.equal(byName.get('local-notifications').version, '8.3.1');
    assert.equal(byName.get('local-notifications').purl,
      'pkg:npm/%40capacitor/local-notifications@8.3.1');
    const generated = byName.get('capacitor-cordova-android-plugins');
    assert.equal(generated.version, '2.9.1');
    assert.equal(generated.purl,
      'pkg:generic/time-tasks-app/capacitor-cordova-android-plugins@2.9.1?generated=true&source_sha=' + sourceSha);
    assert.ok(generated.properties.some(property =>
      property.name === 'timeTasks:generated' && property.value === 'true'));
    assert.equal(normalized.components.some(component => component.version === 'unspecified'), false);
    assert.ok(normalized.dependencies[0].dependsOn.includes('pkg:npm/%40capacitor/android@8.6.3'));
    assert.ok(normalized.dependencies[0].dependsOn.includes(generated.purl));

    const normalizedXml = fs.readFileSync(path.join(reportDir, 'runtime-bom.xml'), 'utf8');
    assert.ok(normalizedXml.includes('pkg:npm/%40capacitor/android@8.6.3'));
    assert.ok(normalizedXml.includes(generated.purl.replace(/&/g, '&amp;')));
    assert.equal(normalizedXml.includes('@unspecified'), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('Android supply-chain workflow normalizes local identities and validates a known OSV advisory fixture', () => {
  const normalizeAt = workflow.indexOf('Normalize Capacitor local component identities in CycloneDX SBOMs');
  const validateAt = workflow.indexOf('Validate Android SBOM completeness');
  const fixtureAt = workflow.indexOf('Scan a known vulnerable npm component as an OSV identity regression fixture');
  const actualScanAt = workflow.indexOf('Scan all-configuration Android dependency inventory with pinned OSV-Scanner');
  assert.ok(normalizeAt >= 0 && normalizeAt < validateAt,
    'identity normalization must precede SBOM completeness validation');
  assert.ok(fixtureAt >= 0 && fixtureAt < actualScanAt,
    'the pinned scanner must detect a known advisory before scanning the app BOMs');
  assert.match(workflow, /GHSA-35jh-r3h4-6jhm/);
  assert.match(workflow, /lodash.*4\.17\.20/);
  assert.match(workflow, /SBOM contains unversioned components/);
});
