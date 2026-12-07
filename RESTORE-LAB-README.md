# Restore Lab — isolated, non-production prototype

Branch: codex/2026-12-07-restore-lab-isolated
Reference base: 291630d00b3a9f601d5a14698c6636a2646efd04
Staged candidate baseline: 6d4286e8c7bf2d3e0eefbeea093ae37eab4e116f
Archive path: restore-lab/time-tasks-restore-lab.zip
Archive SHA-256: b89427d60f4b346235d92e5739a961c9b5e0eea81172918e07e48cc3a779160f

## What this branch is

This is an isolated verification branch. It is based on the current stability reference SHA and carries forward the selected non-document application, dependency, build-workflow, XML-policy, and test paths from the reviewed PR #62 candidate. It does not merge PR #59, PR #62, or PR #64, and it does not change main or codex/v2.9.1-stability.

The lab archive is committed as a binary Git object. The archive includes Node source, tests and fixtures, Android/Kotlin source, XML fixtures, prior test logs, instructions, capacity outputs, a SHA manifest, and the final adjudication.

## Reproduce the local lab

1. Verify the ZIP SHA-256 using restore-lab/time-tasks-restore-lab.zip.sha256.
2. Run unzip -t on the ZIP.
3. Extract the archive and enter the time-tasks-restore-lab directory.
4. Run sha256sum -c SHA256SUMS.txt.
5. Run npm test, npm run capacity, and npm run check:android-xml.

The branch Actions workflow performs the archive checksum, ZIP integrity, unpacked file hashes, Node tests, capacity test, and XML syntax/policy checks. It uploads the original verified ZIP as a run artifact, together with fresh test logs.

## Build and test boundary

- The lab Node tests are isolated and use synthetic data only.
- The lab Kotlin source is a standalone Android storage/Keystore sample. The branch workflow creates a temporary Android library project and runs compileDebugKotlin against that source. This does not wire it into TimeTasks or add a native production bridge.
- Normal application workflows (Verify, Dependency Audit, Debug APK) are triggered on this exact branch head. Their results must be read from this SHA, not copied from earlier PR heads.
- The lab XML check validates source XML structure and expected policy attributes. It is not a substitute for AAPT resource merge or a real device test.
- No Android Backup Manager uninstall/reinstall cloud round-trip is claimed. A real device round-trip and process-death, ENOSPC, and Keystore-loss recovery testing remain mandatory before product integration.

## Strict isolation

The lab must not read, write, or import TimeTasks production LocalStorage keys. Do not copy real user data, Release signing credentials, production Keystore aliases, or production backups into the lab. No production feature flag, app version, Release configuration, or application storage path is changed by this branch.
