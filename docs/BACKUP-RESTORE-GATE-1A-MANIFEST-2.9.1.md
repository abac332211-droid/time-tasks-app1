# Gate 1A Revised Package Manifest

Status: documentation/specification bundle only; Gate 1A NOT APPROVED. Lab source baseline: `38cf30d97056f667ebc2e9d7b64fb2934ad74044`. PR #64 base and lab baseline are distinct; do not substitute main or imply direct ancestry.

## Package contents at this revision
- `docs/BACKUP-RESTORE-CURRENT-STATE-REVIEW-2.9.1.md` (existing review record, unchanged in this revision)
- `docs/BACKUP-RESTORE-KDF-ADR-2.9.1.md`
- `docs/BACKUP-RESTORE-GOLDEN-VECTORS-1.md`
- `docs/BACKUP-RESTORE-DATA-CONTRACT-2.9.1.md`
- `docs/BACKUP-RESTORE-FIELD-MAP-2.9.1.md`
- `docs/BACKUP-RESTORE-RESTORE-DESIGN-2.9.1.md`
- `docs/BACKUP-RESTORE-ANDROID-ROUNDTRIP-PLAN-2.9.1.md`
- `docs/BACKUP-RESTORE-GATE-1A-DECISION-REGISTER-2.9.1.md`
- `docs/BACKUP-RESTORE-SIZE-BUDGET-2.9.1.md`
- `docs/BACKUP-RESTORE-GATE-1A-REPRODUCIBILITY-2.9.1.md`
- `docs/restore-lab/gate1a_reference.py`

## Verification recipe (run from a checkout)
```sh
set -eu
EXPECTED_BASE=291630d00b3a9f601d5a14698c6636a2646efd04
HEAD_SHA=$(git rev-parse HEAD)
printf 'PACKAGE_SHA=%s\n' "$HEAD_SHA"
git diff --check "$EXPECTED_BASE..$HEAD_SHA"
NON_DOC_FILES="$(git diff --name-only "$EXPECTED_BASE..$HEAD_SHA" | grep -v '^docs/' || true)"
if [ -n "$NON_DOC_FILES" ]; then
  printf '%s\n' "Unexpected non-doc files:" "$NON_DOC_FILES" >&2
  exit 1
fi
git diff --name-status "$EXPECTED_BASE..$HEAD_SHA"
git ls-tree -r "$HEAD_SHA" docs/ | awk '{print $3, $4}'
python -m pip install argon2-cffi==25.1.0 cryptography==46.0.4
python docs/restore-lab/gate1a_reference.py
```

This check confirms whitespace and documentation-only diff scope in a checkout; it does not prove source lineage to the isolated lab baseline. The Python script reproduces the independent KAT/size values only. Node/Kotlin, build, Android and transport tests are separate NOT RUN evidence.

## Gate state
Gate 1A awaits coordinator review on the final full PR head SHA; no APPROVE is recorded here. Gate 1B BLOCKED / NOT STARTED. Production HOLD. This manifest does not authorize branches, implementation, merge or production modification.
