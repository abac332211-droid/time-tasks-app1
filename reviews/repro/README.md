# Batch 1 — reproducible fault-injection package

This package accompanies the supplemental Batch 1 audit dated 2026-12-14.
It is intentionally separate from application source and application tests.

## Immutable input

The harness refuses to run unless `index.html` has Git blob SHA:

`358bada875b2c2d18cc349ebfd05b41689d2d076`

That is the `index.html` blob at source commit:

`ce49b77da0e82f4b9c515f62314e9c744c6e62af`

The script calculates the Git blob SHA itself before loading any function. It does not trust a branch name or a filename alone. The review branch's own `index.html` has a different blob and must not be used as the test input; pass the separately extracted pinned file as shown below.

## Requirements

- Node.js 18 or later.
- A local clone of `abac332211-droid/time-tasks-app1` containing the review branch and pinned source commit.
- No npm packages are required; the script uses Node built-ins only.

## Run

From the repository root:

```sh
git show ce49b77da0e82f4b9c515f62314e9c744c6e62af:index.html > /tmp/tt-index-ce49b77.html
node reviews/repro/batch-1-fault-injection.cjs --source=/tmp/tt-index-ce49b77.html
```

The source may also be supplied through `TT_SOURCE`. The script defaults to the repository-root `index.html` if no path is supplied, but it still enforces the exact blob SHA; on the review branch this default is expected to fail because its `index.html` is not the pinned source.

## What is executed

The harness extracts the production function bodies from their pinned line ranges and evaluates them in isolated Node VM contexts. Browser storage, Web Lock ownership, UI rendering, and selected collaborators are deterministic test doubles. The primary `saveData`, `convertMentalItemToTask`, `deleteProject`, `_loadMentalInbox`, `_saveMentalInbox`, `_loadProjects`, `_saveProjects`, and `_writeSecondaryStorageVerified` function bodies are taken from the pinned source. For the crash tests, one `process.exit` guard is injected into an in-memory copy of the production function; the checked-out source file is never edited. The Web Lock, localStorage host, recovery-checkpoint publisher, and UI collaborators are test doubles. `validateV2` is also reduced to a minimal schema/tasks-shape check because this harness targets transaction ordering and process-death recovery, not the full schema validator. The task fixtures contain no credit-ledger fields, so credit-ledger validation paths are not exercised.

- **TT-DB-001:** child process exits with code `77` after the primary task record is committed and verified, before the mental-inbox item is marked converted. A second child process retries conversion and the harness asserts that two same-name tasks now exist for one source idea.
- **TT-DB-002:** child process exits with code `78` after the task record is committed with `projectId: null`, before the project collection is saved. A second process retries deletion; the harness asserts that the project is removed while the task remains present.
- **TT-DB-003:** runs the production `_saveProjects` and verified secondary writer, while injecting a `false` return from `_storeRollingRecoveryBackup`. This reproduces the ignored-return behavior at the caller boundary. It does **not** simulate a real browser quota failure; the existing regression test at `tests/regression.test.cjs:2609–2623` is the separate evidence for an actual quota-write failure preserving the prior good slot.
- **TT-DB-004:** runs the production Focus Settings and Notifications loaders/savers against syntactically valid but semantically invalid JSON, then verifies the silent defaults/interpretation and the subsequent overwrite on explicit save.

The crash scenarios use a file-backed `localStorage` test double so that each child process sees durable values written by the previous process. Temporary files are created under the operating system temporary directory and removed after a successful or failed run.

## Expected output

A successful run prints four `PASS` lines, the injected process exit codes (`77` and `78`), the before/after counts, the Node version, and the verified source blob SHA. Any source mismatch, unexpected process exit, or failed assertion terminates with a non-zero exit code.

## Evidence limits

These are repeatable **isolated Node/VM reproductions** of the relevant code paths. They are not Chromium/PWA integration tests, Android instrumentation tests, physical-device tests, nor a simulation of every browser storage implementation. The stubs are listed above so an independent reviewer can distinguish the production code under test from the environment being modelled. The overall Batch 1 and release status remain `NOT CLOSED` / `HOLD` until the defects are fixed and the broader acceptance gates are passed.

## Validation status of the attached harness

The script passed a local syntax check with Node.js `v22.16.0` (`node --check`). The full four-scenario execution was **not** run in the authoring environment because the exact pinned source file was not mounted there. Therefore this attachment provides a guarded, repeatable third-party harness; it does not claim that this newly published script has already emitted four passing runtime results.


## Project key correction (14 Dec 2026)

The harness now uses `PROJECTS_KEY = 'timeTasksApp_projects_v1'`, matching the constant in the pinned `index.html` at `ce49b77`. The previous harness revision used `timeTasksApp_projects` and must not be used for TT-DB-002. The corrected script passed `node --check` under Node.js v22.16.0. Full four-scenario execution and raw runtime logs remain pending until the exact pinned `index.html` is available in the execution filesystem; the script rejects any source whose Git blob SHA differs from `358bada875b2c2d18cc349ebfd05b41689d2d076`.
