# Workstream A — CI base/head comparison (2026-12-08)

**Scope:** attribution of general repository CI failures. These checks are not protocol conformance tests for Restore Lab.

- PR #64 base: `291630d00b3a9f601d5a14698c6636a2646efd04`.
- PR #64 head reviewed: `a518a7fa273095f46e5ba617e6b54cf58cdae761`.
- Compare: 14 changed paths, all under `docs/`; no app source, tests, package manifest or lockfile changed in this PR.

| Workflow | Base run | Base result | PR-head run | PR-head result |
|---|---:|---|---:|---|
| Verify PWA and regression cases | 47757263653 | FAILURE | 48108650883 | FAILURE |
| Build APK | 47757263659 | FAILURE | 48108650867 | FAILURE |
| Dependency audit report | 47757263810 | FAILURE | 48108650885 | FAILURE |

## Verify and Build

Both Base and PR-head regression jobs ran 563 tests: 562 passed and 1 failed. The same failing subtest in both logs:

`generates API 24-27 deny-all, API 28-30 encrypted-cloud-only and API 31+ extraction rules`

Both failed at `tests/android-backup-policy.test.cjs:62:31` with:

`TypeError: Cannot read properties of undefined (reading 'filter')`

Build APK also failed at that regression-test step on both revisions. On both, Setup Java, Android/Gradle preparation, Build APK and Upload APK were skipped. Neither run produced an APK. Therefore the build is NOT PASS and Android execution evidence is NOT RUN.

## Dependency audit

Both audit jobs checked out their exact source revision, installed the lockfile tree, generated and uploaded an audit JSON, then failed at Enforce audit result because `npm audit` exited 1.

| Metric | Base artifact | PR-head artifact |
|---|---:|---:|
| Artifact ID | 16033110006 | 16189671846 |
| Vulnerabilities | 6 | 6 |
| Moderate / High / Critical | 3 / 1 / 2 | 3 / 1 / 2 |
| Dependency nodes | 100 | 100 |
| Production / Development | 5 / 96 | 5 / 96 |

The same six package keys are affected on both: `@capacitor/cli` (direct), `cross-spawn`, `glob`, `minimatch`, `rimraf` and `tar`. The `tar` entry lists 23 advisory IDs in the Base report and 25 in the later PR-head report; two advisory IDs were added between the audit timestamps. This is an audit-database/time difference, not evidence of package/lockfile change in the docs-only PR.

Audit artifact SHA-256:
- Base: `2f71924dcc7abce02d34411bd5ebc58fd667e97aaae21afad83c7f309eaa5b85`.
- PR head: `e689752d7ad0ea66d360077d1814be916a87a11542ead27187075b761020d0a4`.

## Attribution

The identical failing regression test and audit summary exist on the Base snapshot. These current CI failures are therefore demonstrably present at Base and should not be attributed to the documentation-only PR. They are still genuine repository blockers: regression failure prevents Build APK from reaching Gradle; audit gate remains failing. No dependency remediation or app/test changes were attempted in Workstream A.

No CI workflow here validates Node v24.23 Cloud Envelope code, parser rejection, KDF/GCM interoperability, Kotlin, Android, device restore or transport. Those remain separate Gate 1B NOT RUN evidence.
