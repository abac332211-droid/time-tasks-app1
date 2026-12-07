# Gate 1A — package manifest and re-verification record

- Package: TimeTasks Backup/Restore — Gate 1A specification review.
- Status: DRAFT / NOT APPROVED. This is not authority to begin Gate 1B.
- Repository: abac332211-droid/time-tasks-app1.
- PR: #64, remains open and Draft.
- Documentation branch: codex/2026-12-07-backup-restore-design-review.
- Lab baseline candidate (not PR base): 38cf30d97056f667ebc2e9d7b64fb2934ad74044.
- PR base: codex/v2.9.1-stability at 291630d00b3a9f601d5a14698c6636a2646efd04.
- The final package SHA is the exact final PR #64 head commit. It is intentionally recorded in the PR body and review handoff rather than embedded in this file, because this manifest itself is part of that commit and embedding its own parent SHA would be stale/self-referential.
- The GitHub SHA column below is the Git blob object SHA-1 returned by the repository Contents API; it is not represented as a raw-file SHA-256 checksum.

## 1. File manifest

| File | Git blob SHA-1 |
|---|---|
| docs/BACKUP-RESTORE-CURRENT-STATE-REVIEW-2.9.1.md | 1d6168658d6c17bfabcec4052cc093e72ffb7993 |
| docs/BACKUP-RESTORE-DATA-CONTRACT-2.9.1.md | e6007dc3ace6a7de9df02dc2be3202294cc93137 |
| docs/BACKUP-RESTORE-RESTORE-DESIGN-2.9.1.md | 9785a23af6d977c69b997545683f71a6b8f35643 |
| docs/BACKUP-RESTORE-ANDROID-ROUNDTRIP-PLAN-2.9.1.md | 9b328352d4ed3ae719052423a074a31208f1adda |
| docs/BACKUP-RESTORE-KDF-ADR-2.9.1.md | 17ab09475cecd2f5408fead65a1884b8c06698f0 |
| docs/BACKUP-RESTORE-GOLDEN-VECTORS-1.md | 7ff1578af1fdf80be213d88bb043556b909799ce |
| docs/BACKUP-RESTORE-GATE-1A-DECISION-REGISTER-2.9.1.md | f83f05887cb27a1753b89d78b751ab6110cf7e46 |
| docs/BACKUP-RESTORE-FIELD-MAP-2.9.1.md | 5c8d5414e3a2f1f47e2e187fc7fe9d3cd99fb671 |
| docs/BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md | faa5b03814240bd80d1ff0a184000de62dce2310 |

This manifest's own Git blob SHA and the final aggregate commit SHA are available from the final PR head/Contents API response. Check them after fetching the final head.

## 2. Reproducible verification commands

Run in a clean clone after the documentation package has been pushed:

~~~sh
set -eu
REPO=abac332211-droid/time-tasks-app1
BRANCH=codex/2026-12-07-backup-restore-design-review
EXPECTED_BASE=291630d00b3a9f601d5a14698c6636a2646efd04
git fetch origin "$BRANCH"
HEAD_SHA="$(git rev-parse "origin/$BRANCH")"
printf 'PACKAGE_SHA=%s\n' "$HEAD_SHA"
git show --no-patch --format=fuller "$HEAD_SHA"
git diff --check "$EXPECTED_BASE..$HEAD_SHA"
git diff --name-status "$EXPECTED_BASE..$HEAD_SHA"
NON_DOC_FILES="$(git diff --name-only "$EXPECTED_BASE..$HEAD_SHA" | grep -v '^docs/' || true)"
if [ -n "$NON_DOC_FILES" ]; then
  echo "Unexpected non-doc file(s) in Gate 1A PR diff:" >&2
  printf '%s\n' "$NON_DOC_FILES" >&2
  exit 1
fi
git ls-tree -r "$HEAD_SHA" docs/ | awk '{print $3, $4}'
~~~

Verify the GitHub PR state and changed-file list:

~~~sh
gh api "repos/$REPO/pulls/64" \
  --jq '{state: .state, draft: .draft, merged: .merged, base: .base.sha, head: .head.sha}'
gh api "repos/$REPO/pulls/64/files?per_page=100" --paginate \
  --jq '.[].filename'
~~~

Verify file blob SHAs (replace PACKAGE_SHA with the final PR head SHA):

~~~sh
PACKAGE_SHA=REPLACE_WITH_FINAL_PR_HEAD_SHA
for FILE in \
  BACKUP-RESTORE-CURRENT-STATE-REVIEW-2.9.1.md \
  BACKUP-RESTORE-DATA-CONTRACT-2.9.1.md \
  BACKUP-RESTORE-RESTORE-DESIGN-2.9.1.md \
  BACKUP-RESTORE-ANDROID-ROUNDTRIP-PLAN-2.9.1.md \
  BACKUP-RESTORE-KDF-ADR-2.9.1.md \
  BACKUP-RESTORE-GOLDEN-VECTORS-1.md \
  BACKUP-RESTORE-GATE-1A-DECISION-REGISTER-2.9.1.md \
  BACKUP-RESTORE-FIELD-MAP-2.9.1.md \
  BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md \
  BACKUP-RESTORE-GATE-1A-MANIFEST-2.9.1.md
do
  gh api "repos/$REPO/contents/docs/$FILE?ref=$PACKAGE_SHA" --jq '"\(.path) \(.sha)"'
done
~~~

The command output must be retained with the review. Whitespace checks, Node/Kotlin builds, KAT execution and Android lifecycle tests are not claimed as run by this documentation-only review unless a reviewer executes them and records output.

## 3. Checks actually completed in this review

| Check | Observed result | Evidence boundary |
|---|---|---|
| PR metadata | PR #64 open, Draft=true, merged=false | GitHub PR API |
| Base relation | PR base 291630d00b3a9f601d5a14698c6636a2646efd04; baseline candidate is separate 38cf30d97056f667ebc2e9d7b64fb2934ad74044 | GitHub PR/compare API |
| Diff scope | 9 changed files at final pre-manifest compare; all paths are under docs/ | GitHub compare API |
| Field source inspection | Baseline index.html and package/Android configuration inspected read-only | GitHub repository file reads |
| JCS Unicode vector | Fixed expected canonical UTF-8 bytes and SHA-256 calculated independently for the stated synthetic input | Python calculation; not app code |
| Argon2id profile KAT | NFC bytes, salt and 32-byte expected output calculated independently with argon2-cffi 25.1.0 | Python calculation; not Node/Kotlin |
| E2E KDF + AES-GCM vector | Expected key, payload hash, ciphertext, tag and ciphertext||tag hash calculated independently with argon2-cffi 25.1.0 and cryptography 46.0.4 | Python calculation; not app code |
| Existing AES-GCM primitive | Prior exact primitive vector independently recalculated with Node crypto and Python cryptography | Primitive only; not app interoperability |
| Size analysis | Three synthetic payload shapes and the 4,557/4,558 operation threshold calculated from canonical UTF-8 field layout and GCM/Base64 expansion | Sizing analysis only; not app encoder |
| Bouncy Castle provenance | Official release listing, Maven coordinate, published POM/license, official checksum/signing-key locations checked | Does not verify downloaded binary/signature |
| Journal design | Durability, hash-based process-death recovery, writer exclusion and rollback invariants documented | Design only; no journal implementation test |
| Restore Lab identity | Exact applicationId specified as com.abac332211.timetasks.restorelab | Documentation decision only; no APK to inspect |

## 4. Current blockers and explicit decisions required

1. **10,000-operation versus file-size conflict:** the smallest synthetic 10,000-operation Ledger envelope is 4,144,398 bytes, 2,256,962 bytes above the current 1,887,436-byte product cap. The pair of guarantees cannot both hold. The coordinator must choose whether to raise the cap, lower the export guarantee while retaining local history, or version the envelope/representation. Nothing is silently trimmed.
2. **Exact file boundary:** with fixed JCS outer JSON and padded Base64 fields, canonical sizes in this profile occupy a residue class 2 modulo 4; the proposed 1,887,436-byte exact cap cannot be attained by a canonical envelope. Review the alternatives in the size-budget document.
3. **Remaining source-bound/legacy schema decisions:** approve the explicit allowlist policy and any historical optional-field cases that cannot yet be proven. Unknown fields, loader-healed records and unexplained source properties must fail closed and preserve raw source bytes.
4. **Bouncy Castle 1.87:** exact artifact SHA-256, detached PGP signature/key fingerprint, and compatibility against the actual Android toolchain have not been verified. The exact 1.87 JavaDoc JAR was listed by the official download page but not retrieved/inspected here. Keep the dependency as candidate only; perform checksum/signature and exact API inspection before introducing it in Gate 1B.
5. **Performance envelope and target Android device matrix:** not supplied/approved; do not lower Argon2id parameters automatically.

These are not silently resolved by a commit or by the fact that the documents have been updated.

## 5. Gate classification

| Requirement | Status | Gate |
|---|---|---|
| Source-backed Field Map and fixture catalogue | Added to draft; historical gaps explicitly listed | Gate 1A review; executable fixtures Gate 1B |
| JCS Unicode and raw-input rejection vectors | Expected bytes fixed | Gate 1A review; two-language execution Gate 1B |
| Argon2id RFC and profile KAT | Expected bytes fixed independently | Gate 1A review; Node/Kotlin KAT Gate 1B |
| End-to-end NFC → Argon2id → AAD → AES-GCM → hashes | Expected values fixed independently | Gate 1A review; app execution/interoperability Gate 1B |
| Bouncy Castle dependency record | Coordinate/POM/license/source links documented; binary hash and signature not verified | Gate 1B prerequisite before adoption |
| Ledger/file-size compatibility | Confirmed conflict | Must be resolved for Gate 1A approval |
| Journal process-death/rollback guarantees | Design invariants documented | Gate 1A review; implementation/fault injection Gate 1B |
| Restore Lab applicationId | com.abac332211.timetasks.restorelab specified | Gate 1A review; verify APK in Gate 1B |
| Node implementation and test suite | NOT RUN | Gate 1B |
| Kotlin implementation and test suite | NOT RUN | Gate 1B |
| Node↔Kotlin bidirectional interoperability | NOT RUN | Gate 1B |
| 10,000 Ledger application round-trip | NOT RUN | Gate 1B |
| Size boundary and +1 in both implementations | NOT RUN | Gate 1B |
| Journal process death, reboot, ENOSPC, rollback failure | NOT RUN | Gate 1B |
| Android build/APK package ID verification | NOT RUN | Gate 1B |
| Physical-device KDF benchmark | NOT RUN | Gate 1B |
| Device A→B restore / Android Cloud transport | NOT RUN | Gate 1B / field evidence |
| Production approval | HOLD | Separate production gate |

## 6. Non-negotiable scope statement

This manifest records a documentation/specification-only revision on PR #64. No app source, executable tests, Android/Gradle production configuration, package manifest or production storage were changed. No branch for Gate 1B was created. No main/stability branch or release was changed. No real user data was read or written. PR #64 remains Draft; Gate 1A and Gate 1B remain unapproved/not started, respectively.
