# Gate 1A Revised Package Manifest — GZIP size review

Status: documentation/specification and deterministic synthetic reference fixture only. **Gate 1A NOT APPROVED.** This manifest is part of PR #64 and its contents are identified by the authoritative current PR head commit. The aggregate commit SHA and this manifest's own Git blob SHA are published in the PR description and Issues #65–#69 so the manifest does not attempt a self-referential checksum.

## 1. Repository, source and isolated package identity

- Repository: abac332211-droid/time-tasks-app1.
- PR: #64; keep open and Draft.
- Documentation branch: codex/2026-12-07-backup-restore-design-review.
- Lab source baseline for mapping only: 38cf30d97056f667ebc2e9d7b64fb2934ad74044.
- PR base: codex/v2.9.1-stability at 291630d00b3a9f601d5a14698c6636a2646efd04.
- Do not conflate the lab source baseline with the PR documentation base; do not substitute main or stability as the lab source baseline.
- **Restore Lab applicationId:** com.abac332211.timetasks.restorelab.debug.
- Production app ID remains com.abac332211.timetasks. Existing debug variant implication is a separate package identity; none of the APKs/manifest values has been build-verified in Gate 1A.
- **Gate 1B remains BLOCKED / NOT STARTED; no approved or verified Gate 1B implementation or executable evidence exists.** A separate, historical, unapproved attempt branch `codex/2026-12-07-restore-lab-isolated` did exist at `7f141ef25dd99aac3eed79c593b0b4044470c431`. Its Restore Lab workflow run [47809845468](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47809845468) failed the ZIP `sha256sum -c` preflight in both Node and Kotlin jobs before unpacking. All subsequent Node tests, capacity/XML checks, Kotlin setup/compile and artifact-upload steps were skipped. The archive contents therefore remain unverified; this failed preflight is not Gate 1B implementation or acceptance evidence. No verified Lab APK artifact was produced. A separate TimeTasks **2.9.0-debug** application APK was built from the existing app; it does not contain or verify Restore Lab. PR #64 also contains separate app/CI hardening changes outside this Manifest scope. No production user data, secrets, signing material, production storage or `main`/stability branch was accessed or modified.

## 2. Package contents and Git blob manifest

The manifest-controlled Restore Lab design package contains **20 paths**: this Manifest plus the 19 sibling paths listed below. The table lists the exact Git blob SHA-1 for every sibling file; the Manifest's own blob SHA-1 is recorded externally in PR #64 and Issues #65–#69 to avoid a self-referential checksum. These are Git blob SHA-1 object IDs returned by GitHub for the exact file contents on the current package branch, not raw-file SHA-256 values. The complete PR #64 diff contains **32 changed paths** after this documentation synchronization. The Manifest-managed design package remains exactly 20 paths (this Manifest plus 19 siblings). The other 12 PR paths are intentionally outside this Manifest scope: `ROADMAP.md`, `docs/DAILY-PROGRESS.md`, `docs/RELEASE-2.9.1-PLAN.md`, and nine workflow/dependency/Android-generator/regression-test paths.

| Package file | Git blob SHA-1 |
|---|---|
| docs/BACKUP-RESTORE-CURRENT-STATE-REVIEW-2.9.1.md | baa10322f7d91b7dc40a9265f09c0c046182b2f7 |
| docs/BACKUP-RESTORE-DATA-CONTRACT-2.9.1.md | 223d73b4755b79ee27f0267e0e22c6b93007b117 |
| docs/BACKUP-RESTORE-FIELD-MAP-2.9.1.md | 0aec674756d5a564d007a97b39606bfc3a3fdc98 |
| docs/BACKUP-RESTORE-RESTORE-DESIGN-2.9.1.md | b913f211e58ce1c9311e1954292f294a2f8619a2 |
| docs/BACKUP-RESTORE-KDF-ADR-2.9.1.md | 2ea9e8d970fe0d801d5f015064ab5a8f7d0921e0 |
| docs/BACKUP-RESTORE-GOLDEN-VECTORS-1.md | 3a1f8d3f4e94e761347766258b9157b7dac31872 |
| docs/BACKUP-RESTORE-GV-FULL-PIPELINE-001.md | 5d2bfcd9cb1e91a2d2ad1ae3ec2b28f3e067b273 |
| docs/BACKUP-RESTORE-ANDROID-ROUNDTRIP-PLAN-2.9.1.md | fe2e72d3c878db74673bdb7e819349f888ed6f86 |
| docs/BACKUP-RESTORE-GATE-1A-DECISION-REGISTER-2.9.1.md | 993964274b6ce3c83906463c03dfad2496bba913 |
| docs/BACKUP-RESTORE-GATE-1A-REPRODUCIBILITY-2.9.1.md | 4958012037342ae98138a89e9253947a760d187b |
| docs/BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md | a6170026b9f32898dfa0da95d9f2e7a1aa0a19bf |
| docs/restore-lab/gate1a_reference.py | e7dc903875ad7a95be1753aeac2cd6724087321d |
| docs/RESTORE-LAB-REVIEWER-WAIVER-AND-AI-TASKING-2026-12-08.md | 11d3f65e441f1237600f3f6173af90fb461914ff |
| docs/BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md | 9f88fdbd87dc4eff52451fd52fb53cbf3245c941 |
| docs/RESTORE-LAB-PARSER-RESOURCE-LIMITS-PROPOSAL-2026-12-08.md | 28d2e16e95dce944e5fe76e28ca9121c320905d1 |
| docs/RESTORE-LAB-PARSER-BOUNDARY-MATRIX-2026-12-08.csv | 608a22d6a754e21b2c03aa2cc9cdee7a8595ea46 |
| docs/RESTORE-LAB-WORKSTREAM-A-CI-COMPARISON-2026-12-08.md | 0b5769cc7c3b53af06fba49ee5598f9c41fb2a8e |
| docs/restore-lab/gv-size-scenarios-002-stage-manifest.json | 436c1e88a8d29bded9f9a8bf0a123a77ab622710 |
| docs/restore-lab/materialize_gv_size_scenarios_002.py | 0d2bde13a79f89eaf8be8fa5e23b962cc01c9efa |

This manifest's own blob SHA-1 is published alongside the aggregate PR head SHA in the PR description and tracking issues. The aggregate package version is the exact full PR #64 head SHA, repeated identically in Issues #65, #66, #67, #68 and #69.

## 3. GZIP contract version in this package

- GZIP per RFC 1952 is mandatory in Cloud Envelope v1, level 6, one member only.
- Compression order is JCS → GZIP → AES-256-GCM; Base64 and canonical outer-envelope serialization follow encryption.
- Receiver must complete ciphertext hash validation, KDF derivation and AES-GCM authentication before exposing or decompressing plaintext.
- After GCM succeeds, bounded inflate is limited to 10,485,760 bytes (10 MiB) and 64:1 maximum expansion.
- Reject malformed/truncated headers, DEFLATE or trailers; CRC32/ISIZE mismatch; concatenated/multiple members; trailing data; invalid compressed stream; over-limit output or expansion ratio.
- Complete canonical outer-envelope cap is 1,900,000 bytes. Reject the whole export above cap and leave the prior good file unchanged. No trimming, deletion, summary, split or truncation of Ledger/history.
- Executable negative GZIP tests remain Gate 1B / NOT RUN.

## 4. Reference fixture status and size provenance

### Legacy historical values — NOT REPRODUCED / NOT ACTIVE EXPECTED OUTPUTS

The following byte counts appeared in earlier revisions of the reference/size documents:

| Scenario | Historical complete envelope |
|---|---:|
| Small | 12,925 bytes |
| Representative | 141,069 bytes |
| Large | 419,585 bytes |

The exact original JCS payload bytes that produced those values have not been recovered. The source chronology and replay audit did not prove the historical output. Preserve these numbers only as historical record; do not use them as normative expected outputs or call them reproduced.

### GV-SIZE-SCENARIOS-002 — CANDIDATE ONLY / NOT COORDINATOR-APPROVED

The separate candidate family uses populated synthetic collections, a distributed 10,000-operation Ledger, fixed formula-based generation and distinct deterministic nonces:

| Scenario | Workload | Candidate complete outer envelope |
|---|---|---:|
| Small | 120 operations / 3 tasks / 30 sessions / 14 daily logs / 2 projects / 3 thoughts / 4 inbox rows | 12,921 bytes |
| Representative | 2,500 operations / 12 tasks / 240 sessions / 180 daily logs / 12 projects / 25 thoughts / 25 inbox rows | 141,073 bytes |
| Large | 10,000 operations / 40 tasks / 500 sessions / 365 daily logs / 30 projects / 50 thoughts / 50 inbox rows | 419,589 bytes |

These candidate outputs are below the 1,900,000-byte project cap. The full stage counts and SHA-256 values are recorded in `BACKUP-RESTORE-GV-SIZE-SCENARIOS-002.md`, `gv-size-scenarios-002-stage-manifest.json` and the regeneration helper. The source script blob is `e7dc903875ad7a95be1753aeac2cd6724087321d`; the source evidence head recorded by the candidate publication is `a518a7fa273095f46e5ba617e6b54cf58cdae761`. The initial candidate run was performed in a downloaded-file workspace without Git metadata. A subsequent pinned clean-checkout replay is documented below; the initial run itself remains a non-clean historical execution.

A later exact-script replay at PR head `1795f16d6d05a36f0a97ff680cbd3edef2f9bc68` produced the same candidate byte counts and stage hashes from the fetched script blob, but the clone attempt failed at DNS before fetching Git objects. That earlier attempt did not satisfy the clean-checkout requirement. The gap was subsequently closed by GitHub Actions run [48272405710](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48272405710): detached clean checkout at `a518a7fa273095f46e5ba617e6b54cf58cdae761`, clean Git status at start and helper execution, exact source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`, Python 3.13.5, argon2-cffi 25.1.0, cryptography 46.0.4, zlib 1.3 compile/runtime, and **24/24 exact stage byte/SHA comparisons PASS**. Evidence artifact: [16267693071](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48272405710/artifacts/16267693071).

Environment recorded for the candidate workspace: Python 3.13.5, argon2-cffi 25.1.0, cryptography 46.0.4, zlib 1.3.1. The fixture canonicalizer is limited to ASCII object keys and integer numbers; it is not a general RFC 8785 implementation. Separate Golden Vectors cover general JCS behavior. Candidate size results do not constitute Node/Kotlin, app, Android or Cloud-transport evidence.

The clean-checkout replay and all 24 stage reconciliations are now PASS. The candidate family becomes normative only after explicit coordinator approval of the exact package SHA. Until that decision, both the legacy and candidate numbers remain non-normative (legacy values NOT REPRODUCED; candidate values CANDIDATE only).

## 5. Reverification commands

In a clean checkout, verify the manifest-managed design package and reproducible reference. This check does not assert that the full PR is docs-only; PR #64 also contains separately tracked dependency/CI/generator/test hardening and a daily-progress log.

~~~sh
set -eu
REPO=abac332211-droid/time-tasks-app1
BRANCH=codex/2026-12-07-backup-restore-design-review
EXPECTED_BASE=291630d00b3a9f601d5a14698c6636a2646efd04
git fetch origin "$BRANCH"
HEAD_SHA="$(git rev-parse "origin/$BRANCH")"
printf 'PACKAGE_SHA=%s\n' "$HEAD_SHA"
git diff --check "$EXPECTED_BASE..$HEAD_SHA"
git diff --name-status "$EXPECTED_BASE..$HEAD_SHA"
git checkout --detach "$HEAD_SHA"
test -z "$(git status --porcelain)"
python - "$HEAD_SHA" "$EXPECTED_BASE" <<'PY'
import pathlib, re, subprocess, sys
head, base = sys.argv[1:]
manifest_path = "docs/BACKUP-RESTORE-GATE-1A-MANIFEST-2.9.1.md"
manifest = pathlib.Path(manifest_path).read_text(encoding="utf-8")
rows = re.findall(r"^\| (docs/[^|]+) \| ([0-9a-f]{40}) \|$", manifest, re.M)
assert len(rows) == 19, f"expected 19 sibling blob rows, got {len(rows)}"
listed = set()
for path, expected_blob in rows:
    actual_blob = subprocess.check_output(
        ["git", "rev-parse", f"{head}:{path}"], text=True
    ).strip()
    assert actual_blob == expected_blob, (path, expected_blob, actual_blob)
    listed.add(path)
changed = set(subprocess.check_output(
    ["git", "diff", "--name-only", f"{base}..{head}"], text=True
).splitlines())
package_paths = listed | {manifest_path}
missing_from_pr = package_paths - changed
assert not missing_from_pr, f"manifest package paths absent from PR diff: {sorted(missing_from_pr)}"
assert len(package_paths) == 20, f"expected 20 manifest-managed paths, got {len(package_paths)}"
manifest_blob = subprocess.check_output(
    ["git", "rev-parse", f"{head}:{manifest_path}"], text=True
).strip()
print(f"MANIFEST_SIBLING_BLOBS=PASS ({len(rows)})")
print(f"MANIFEST_PACKAGE_FILES=PASS ({len(package_paths)})")
print(f"ADDITIONAL_PR_PATHS_OUTSIDE_MANIFEST={len(changed - package_paths)}")
print(f"MANIFEST_BLOB_SHA1={manifest_blob}")
PY
git ls-tree -r "$HEAD_SHA" docs/ | awk '{print $3, $4}'
python -m pip install argon2-cffi==25.1.0 cryptography==46.0.4
python docs/restore-lab/gate1a_reference.py --scenario all
~~~

Verify one shared package SHA and Lab applicationId across PR/issues:

~~~sh
gh api "repos/$REPO/pulls/64" --jq '.head.sha'
for ISSUE in 65 66 67 68 69; do
  gh api "repos/$REPO/issues/$ISSUE" --jq '.body' | grep -F "$HEAD_SHA"
  gh api "repos/$REPO/issues/$ISSUE" --jq '.body' | grep -F 'com.abac332211.timetasks.restorelab.debug'
done
~~~

The aggregate SHA printed by the PR head and the identical SHA repeated in each of Issues #65–#69 are authoritative. Do not compare a Git blob SHA-1 to an aggregate commit SHA.

## 6. Evidence and gate classification

| Item | Result | Gate |
|---|---|---|
| Source-backed Field Map, legacy/V2/Native separation | Documented | Gate 1A review |
| GZIP RFC1952 one-member/level6 and 10MiB/64:1 policy | Documented | Gate 1A review |
| Small/representative/large synthetic reference sizing | Calculated; all below cap | Gate 1A design evidence |
| 10,000 Ledger rows distributed across 40 tasks | Calculated; mixed operations/sources; unique timestamps | Gate 1A design evidence |
| Reference Python GZIP single-member roundtrip | Self-check specified and represented in deterministic script | Reference fixture only |
| GZIP corruption/truncation/CRC/ISIZE/trailing/concatenated-member tests | NOT RUN | Gate 1B |
| Hostile inflate 10MiB and 64:1 boundary tests | NOT RUN | Gate 1B |
| Node v24.23.0 and Kotlin/BC1.87 reproduction | NOT RUN | Gate 1B |
| Full Node↔Kotlin interoperability and app-level Ledger roundtrip | NOT RUN | Gate 1B |
| APK applicationId/manifest/sandbox verification | NOT RUN | Gate 1B |
| Journal fault/process-death/reboot, physical performance, A→B and Cloud transport | NOT RUN | Gate 1B / field evidence |
| Production approval | HOLD | Separate production gate |

## 7. Scope lock and current status

- Gate 1A: awaiting the user's final review and coordinator decision; NOT APPROVED.
- Gate 1B: BLOCKED / NOT STARTED. The historical, unapproved attempt branch documented in §1 did exist; no coordinator-authorized or accepted Gate 1B execution branch, and no passing Gate 1B execution evidence, exists.
- Production approval: HOLD.
- No Restore Lab implementation or executable Lab tests, production runtime source/index.html, production config, main/stability files, release/signing setup or real user data were changed/accessed. The PR's separate existing-app stabilization work is limited to dependencies, Android XML generator logic, regression fixtures/tests and the build workflow; it does not implement Backup/Restore.
- GZIP, file-cap and synthetic size evidence above does not constitute an Android, Node/Kotlin, physical-device or Cloud transport test.


## Workstream B Journal / COMMITTED / raw Field Map design synchronization — 2026-12-08

- Three documentation files were updated on the existing documentation-only branch:
  - Restore Design: Journal startup decision matrix, fresh-install evidence boundary, Temp/primary precedence, durable replacement ordering and interruption matrix, COMMITTED/ROLLED_BACK BLOCKED→cleanupComplete→RELEASED protocol, legacy terminal migration, startup writer gate/concurrency, local Journal AES-256-GCM/Keystore profile, AAD/framing/UTF-16 raw-storage hashing, replay limitation and synthetic fixtures.
  - Field Map: corrected createdAt/status/plannedTime/_sourceTaskId rules; all-eight-key ABSENT/EMPTY/NULL/VALUE/INVALID/READ_ERROR source matrix; strict raw FocusTimer validation separated from the intentional paused portable projection; synthetic fixtures.
  - Decision Register: proposed decisions D-16 through D-26 and explicit evidence/NOT RUN boundary.
- Manifest sibling blob SHA-1 rows for those three files have been updated above. The other ten sibling rows remain unchanged. The manifest's own blob SHA-1 and the aggregate commit SHA must be published externally in PR #64 and Issues #65–#69 after this Manifest commit; this avoids self-reference.
- This update is a design proposal for coordinator review, not acceptance of the proposed choices, not implementation and not test evidence.
- Local Journal AES-256-GCM/Keystore is a separate protection domain from the portable Cloud Envelope AES-GCM/Argon2id profile.
- Fresh install is only a candidate when the primary Journal, Temp, alias and all eight data keys are absent and every probe succeeds. Total erasure of every evidence source is technically indistinguishable from a pristine install.
- The design does not claim GCM prevents replay of an older valid Journal. A sequence inside the same replaceable Journal is not an independent anti-rollback anchor.
- All Journal durability, crash interruption, Android Keystore, Process Death, reboot, concurrency, FocusTimer exporter and physical-device tests remain NOT RUN. Process Death is not reboot evidence.
- Gate status remains: Gate 1A NOT APPROVED; Gate 1B BLOCKED / NOT STARTED; Production HOLD. PR #64 remains OPEN / DRAFT / NOT MERGED. This Workstream B design update added no coordinator-authorized or accepted Gate 1B Kotlin implementation or execution branch, no validated Lab APK, and no accepted executable Gate 1B evidence. The separate historical, unapproved attempt branch documented in §1 failed its checksum preflight and does not change this status. No app source change, production data access or production modification was made.


## 7. Workstream A candidate closure additions — 2026-12-08

- Added candidate vector family `GV-SIZE-SCENARIOS-002` and its per-stage byte/SHA-256 manifest plus regeneration helper. Candidate only; no coordinator approval is implied.
- Legacy published size values remain in the historical records but are now explicitly labelled LEGACY HISTORICAL / NOT REPRODUCED. No explanation is claimed for the historical payload SHA mismatch.
- Added parser resource-limit proposal and 64-row boundary matrix. Every new parser boundary case remains NOT RUN; limits are not normative until coordinator approval.
- Added Base-versus-PR CI comparison. The same regression failure and audit failure exist at the Base snapshot; Build skips Java/Gradle/APK in both.
- No Cloud Envelope v1 wire field, AAD, Argon2id, GZIP, AES-GCM, app source, app test, dependency file, Android/Gradle file or production data was changed.
- The initial candidate fixture execution used a downloaded-file workspace without Git metadata. A subsequent pinned clean-checkout replay is PASS: Actions run `48272405710`, source HEAD `a518a7fa273095f46e5ba617e6b54cf58cdae761`, source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`, clean Git status and 24/24 stage hash/byte comparisons. Artifact `16267693071` preserves the generated stages.
- Gate authority remains with coordinator: Gate 1A NOT APPROVED; Gate 1B BLOCKED / NOT STARTED; Production HOLD.


- Parser resource limits are now summarized in the Data Contract, Field Map and Golden Vectors as **PROPOSED / NOT NORMATIVE / NOT IMPLEMENTED**. Existing source-backed limits are separated from new policy proposals; all 64 boundary cases and all runtime memory measurements remain NOT RUN.
- The Data Contract no longer presents the unreproduced 12,925 / 141,069 / 419,585-byte values as active fixture results. It identifies them as LEGACY HISTORICAL / NOT REPRODUCED and distinguishes the GV-SIZE-SCENARIOS-002 candidate values 12,921 / 141,073 / 419,589 bytes.
- No protocol wire field, exact AAD, KDF/GZIP/AES-GCM parameter, application source, executable test, dependency, Android/Gradle configuration or production file was changed.

- CSV integrity correction: boundary descriptions containing thousands separators are now correctly quoted. All 64 data rows parse as exactly seven columns, have unique test IDs, and retain the explicit NOT RUN status.


## 8. Clean-checkout reproduction update — 2026-12-09

- The earlier DNS-limited clone attempt is superseded by the successful pinned Actions checkout in run [48272405710](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48272405710).
- Exact source HEAD `a518a7fa273095f46e5ba617e6b54cf58cdae761`; source blob `e7dc903875ad7a95be1753aeac2cd6724087321d`; clean Git status verified before and during helper execution.
- Python 3.13.5, argon2-cffi 25.1.0, cryptography 46.0.4, zlib 1.3 compile/runtime. All 24 stage byte counts and SHA-256 values matched; artifact [16267693071](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48272405710).
- This closes only the candidate Python fixture's clean-checkout reproducibility item. It does not explain the unrecovered historical payload SHA discrepancy, approve candidate values, close A-OPEN-01..07, or provide Node/Kotlin/Android/transport evidence.
