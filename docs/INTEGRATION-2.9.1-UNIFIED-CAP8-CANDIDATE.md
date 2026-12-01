# TimeTasks 2.9.1 — unified Cap8 integration candidate

**Status:** draft integration candidate; not a production release.  
**Branch:** `codex/2.9.1-unified-cap8-candidate`  
**Starting source:** `f2f7d1102bcb6104f260dabdf4331bda89e01964` (PR #35 head, including the PR #6 stability base and PR #32/#34 stack).

## Integration decision

Use one coherent Android toolchain: Capacitor 8.6.3, Local Notifications 8.3.1, App plugin 8.1.2, and JDK 21. Do not combine Capacitor 6, 7, and 8 dependency trees in one branch.

The Cap8 source stack contributes:
- PR #6 stability and data-integrity foundation.
- PR #32 dependency remediation on the Cap8 line.
- PR #34 durable Task–Focus link mutation journal, startup recovery, storage-writer protections, and the associated tests.
- PR #35 notification lifecycle hardening, separate task/focus channels, exact-alarm permission checks with inexact fallback, and notification tests.

The PWA work from PR #38 is carried over selectively:
- Atomic install of required offline shell files; the new service worker does not replace the active worker when a required file cannot be cached.
- Optional icons do not block an update; cleanup is limited to TimeTasks caches.
- Focused version-consistency and service-worker lifecycle tests.
- No Capacitor 7 packages or Cap7-only notification logic are copied.

Application version sources are aligned to 2.9.1 in `package.json`, `package-lock.json`, the HTML title, `APP_VERSION`, the service-worker cache name, and the downloadable PWA artifact name.

## Branches not merged wholesale

- PR #37 and PR #38 are the alternative Capacitor 7 line. Only the independent PWA cache-safety work and its tests are reused; their Cap7 dependency tree is not mixed with Cap8.
- PR #30 is a Capacitor 8 compatibility spike; the later tested PR #32/#34/#35 stack is used instead.
- PR #28 and PR #31 are older/divergent Task–Focus implementation paths. The integrated PR #34 path is selected rather than combining competing edits to `index.html` and storage writers.
- PR #13 and PR #22 contain earlier Pomodoro/credit-contract prototypes. The later credit ledger, recovery guards, and Task–Focus transaction path in the selected stack are retained instead of adding a second contract implementation.
- PR #11's multi-window browser coverage is represented in the later integrated test set; PR #25's reset-harness fix is not reapplied over the newer stability base.
- PR #4 and PR #7 are visual/CSS-only paths with overlapping edits to `index.html`. They remain separate until contrast and layout are reviewed on the unified Android and PWA candidate.
- PR #8, PR #9, and PR #14 are historical planning/handoff documents; their older branch snapshots are not used to replace newer release and audit documentation.

These are integration choices, not deletion of the original branches. The source PRs remain available for traceability until the unified candidate is accepted.

## Verification status

The source PR #35 head `f2f7d1102bcb6104f260dabdf4331bda89e01964` had successful GitHub Actions runs for PWA regression, dependency audit, and Android Debug build. Those results do **not** automatically certify this new integration head after the PWA and version changes. The unified branch must pass fresh CI on its exact final SHA.

## Release gates still required

1. Independent review of the exact unified SHA.
2. Fresh PWA, npm audit, Android Debug, merged-manifest, and package-resource checks.
3. Real-device tests for Android notification permission grant/revoke, exact-alarm grant/deny and fallback, channel sound/vibration, screen-off/Doze, reboot, backgrounding, and Force Stop limitations.
4. PWA install/update/offline/reconnect checks and upgrade verification over the already-installed app, proving that tasks, projects, focus sessions, preferences, and backups remain intact.
5. A signed Release built only with the existing protected production keystore and verified certificate fingerprint. No replacement signing key is acceptable.

No production signing, release publication, deployment, or direct modification of `main` is performed by this candidate branch.
