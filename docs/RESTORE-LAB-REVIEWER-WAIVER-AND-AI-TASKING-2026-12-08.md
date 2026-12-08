# Restore Lab — Human Reviewer Availability Waiver and AI-Assisted Workstream Tasking

**Decision date:** 2026-12-08  
**Applies to:** Restore Lab Gate 1A and Gate 1B only  
**Status:** APPROVED ADMINISTRATIVE EXCEPTION / TECHNICAL GATES UNCHANGED

## 1. Administrative decision: human reviewer unavailable

The project coordinator records that an independent human reviewer with the required Node.js cryptographic-protocol and Android/Kotlin storage-recovery expertise is not available for this Restore Lab effort.

Accordingly, the requirement to obtain a separate independent human reviewer/sign-off is **waived and excluded as an availability-based exception** for Restore Lab Gate 1A and Gate 1B. The project must not describe an AI review as human review, independent human expertise, professional certification, or a human sign-off. No human reviewer has been appointed or has approved this work.

This waiver is limited to the missing reviewer role. It does not waive any technical acceptance criterion, test, artifact verification, reproducibility requirement, security control, failure-path test, or evidence obligation.

## 2. AI-assisted workstream appointments

The coordinator appoints ChatGPT as an **AI-assisted technical contributor and cross-review assistant** in the following two separately scoped workstream roles:

### Workstream A — Node.js / cryptographic protocol (#67)

Assigned scope:
- Reconcile the published size-budget results with exact execution results; reproduce from a clean checkout and report each pipeline stage, command, runtime, package version, byte count and hash.
- Resolve the Golden Vector / sizing-fixture discrepancies without silently changing expected values or regenerating expected outputs from the implementation under test.
- Review the Argon2id profile, AES-256-GCM nonce/tag/AAD handling, RFC 8785 canonicalization, strict UTF-8 and duplicate-key rejection, GZIP single-member/inflate limits, envelope validation and integer-only 10,000-operation Credit Ledger rules.
- Produce adversarial test plans and, only after Gate 1A approval, work within the isolated Node lab and synthetic fixtures owned by Workstream A.
- Report all unexecuted runtime tests, Node version gaps, interoperability tests and unsupported assumptions as NOT RUN.

Ownership boundary after Gate 1A: `restore-lab/node/**`, `restore-lab/fixtures/**` (synthetic only), `restore-lab/spec/crypto-vectors/**`, and Node-only tests/run instructions. No Android/Kotlin/Gradle/Manifest/XML or production application files.

### Workstream B — Kotlin / Android / Journal (#68)

Assigned scope:
- Close the Journal-loss versus fresh-install ambiguity without introducing a second transaction-state authority.
- Specify and review authenticated local Journal encryption, AAD, nonce uniqueness, sequence/version binding, Keystore alias and key-loss/invalidation handling.
- Specify fail-closed recovery for missing/corrupt Journal or unavailable Keystore key, including evidence retention and writer gating; never claim rollback when the prior snapshot cannot be authenticated/decrypted.
- Establish the durability proof plan for Journal file and parent-directory sync, atomic replacement, readback, WebView storage or an isolated native adapter.
- Verify the Bouncy Castle 1.87 artifact provenance and compatibility only from actual JAR/checksum/signature and Android/Gradle/D8/R8/minSdk evidence.
- Produce distinct lifecycle and device test plans for same-install, process death, reboot, uninstall/reinstall, A-to-B and actual Android Cloud/GMS transport.
- After Gate 1A approval only, work within the isolated Android Lab package and synthetic data.

Ownership boundary after Gate 1A: `restore-lab/android-lab/**`, lab-only Gradle/Manifest/resources, Kotlin storage/Journal/Keystore and tests. No production app source, production sandbox, user records, secrets, signing or deployment.

## 3. Identity and independence disclosure

This is an AI-assisted appointment, not the appointment of two human experts or two independent GitHub users. The connected GitHub identity belongs to the repository owner; it must not be represented as an independent reviewer account or assigned to itself to simulate independence. ChatGPT may perform both scoped workstream roles, but cross-review between the two roles is not independent human review.

## 4. Work permitted immediately and Gate boundaries

Effective immediately, both workstreams may perform documentary review, protocol analysis, issue triage, deterministic reference calculations/reproduction, test design, evidence requests and cross-challenge of assumptions within their scopes.

Implementation branches, Node/Kotlin application code, executable lab implementation and Android builds remain prohibited until the coordinator explicitly records **`APPROVE GATE 1A`** against the exact final full documentation-package SHA. This approval is a coordinator decision; it is not supplied by the AI assistant and is not inferred from this waiver.

Gate 1B remains blocked until Gate 1A is approved. Any subsequent implementation must remain isolated to the lab-owned paths and synthetic fixtures.

## 5. Compensating controls that remain mandatory

- Every finding and result identifies the exact commit SHA, path, test/command, toolchain version and evidence location.
- Fixed known-answer vectors and expected values remain independent of the implementation being tested.
- Reproduction discrepancies remain openly recorded; no result is called reproduced until exact stage outputs and hashes match.
- Node-to-Kotlin and Kotlin-to-Node interoperability must be tested in both directions using the fixed KAT and the defined authenticated-payload comparisons.
- CI failures must be inspected and compared against the correct base before attribution. Existing failures are not silently waived.
- Physical-device-only claims require physical-device logs. Emulator/CI results do not substitute for process-death, reboot, Keystore, A-to-B, physical KDF benchmark or actual cloud-transport evidence. Where equipment or transport is unavailable, the result remains **NOT RUN** and the corresponding reliability claim remains blocked.
- AI-generated review notes are recommendations and findings, not gate approvals or certification.

## 6. Decisions not changed

- Gate 1A is **NOT APPROVED** until the coordinator explicitly approves the final exact SHA.
- Gate 1B is **BLOCKED / NOT STARTED** until Gate 1A approval.
- Production approval remains **HOLD** and separate from all Restore Lab decisions.
- No production source, real user data, production storage, keys, secrets, signing, release or deployment changes are authorized by this waiver.
- PR #64 remains documentation-only and Draft; this administrative exception does not merge or publish the PR.

---

**Coordinator instruction recorded:** independent human reviewer excluded because no suitable reviewer is available; Workstreams A and B assigned for disclosed AI-assisted technical work under the boundaries above.
