# Future Product Ideas

> Status: exploratory backlog only. These ideas are not approved scope, delivery commitments, or requirements for the 2.9.1 release.
>
> Created from external product inspiration and internal planning. Reassess each item against user needs, privacy, reliability, maintenance cost, and the current release gates before implementation.

## Candidate ideas

### 1. Optional cloud sync across devices
**Priority:** P3 — future, after the 2.9.1 stability/release gates.

- Let a user securely access their tasks and relevant settings on more than one device.
- Keep the app offline-first; local use must continue when the network is unavailable.
- Treat synchronization and backup/restore as separate capabilities: sync propagates changes, while backup provides recoverable historical copies.
- Before implementation, define account ownership, authentication, authorization, encryption in transit and at rest, conflict handling, deletion behavior, retention, export, and recovery.
- Never silently overwrite conflicting user data. Define and test deterministic conflict resolution and recovery paths.
- Do not select a backend or promise end-to-end encryption until the threat model and key-management design are reviewed.

**Acceptance questions:** Can two devices edit safely? Can a user recover from accidental deletion or a bad sync? Can data be exported and permanently deleted? What happens when an account is lost?

### 2. Safer website publishing / refresh workflow
**Priority:** P3 — developer/operations improvement, not an end-user feature.

- Explore a controlled CI workflow that validates and publishes website changes.
- Provide clear success/failure reporting and retain a traceable deployment history.
- Require tests and an explicit protected deployment path.
- Do not add an in-app button that directly modifies source files, repository contents, or production deployment state.

### 3. In-app update awareness
**Priority:** P2/P3 — evaluate after current release stabilization.

- For the PWA, consider a clear “update available” prompt when a new service-worker version is ready.
- Ensure user work is saved before activating an update or reloading.
- Explain what will happen and allow a safe deferral when appropriate.
- For Android, use the supported distribution channel's update mechanism (for example, Google Play In-App Updates when distributed through Google Play); do not build an unsafe self-updating APK path.
- Test interrupted downloads, offline behavior, stale caches, rollback/recovery, and updates while a timer or edit is active.

### 4. More informative, user-controlled smart notifications
**Priority:** P3 — incremental enhancement only after notification reliability is verified.

- Consider useful status notifications such as update availability, completed backup/sync, or a sync conflict requiring attention.
- Keep notifications actionable, concise, opt-in where appropriate, and configurable.
- Avoid duplicate, noisy, or misleading notifications.
- Do not promise exact delivery during Android Doze, reboot, permission denial, or manufacturer-specific battery restrictions; test on real devices.

## Intake template for future ideas

Add each new proposal using this structure:

- **Idea:** What is being proposed?
- **User problem:** Which real user problem does it solve?
- **Benefit:** What becomes easier, safer, or more reliable?
- **Dependencies:** Accounts, services, permissions, infrastructure, or policy decisions.
- **Privacy/security impact:** What user data is involved and how is it protected?
- **Offline behavior:** What happens without connectivity?
- **Failure and recovery:** How can the user detect and recover from failure?
- **Maintenance cost:** What ongoing operational burden is introduced?
- **Priority:** P1 / P2 / P3, with a reason.
- **Acceptance criteria:** How will completion be tested?

## Guardrails

1. This backlog does not change the approved scope of version 2.9.1.
2. Do not delay data integrity, backup/restore, timer correctness, Android reliability, or release validation for speculative features.
3. Do not introduce cloud storage, analytics, accounts, or third-party services without an explicit privacy/security review and an approved design.
4. An idea is not authorization to implement it. Promote it to the release plan only after impact, dependencies, risks, and acceptance criteria are reviewed.
5. Keep proposals separate from production code until they are prioritized and approved.
