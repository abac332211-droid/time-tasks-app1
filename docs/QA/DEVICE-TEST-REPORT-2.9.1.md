# TimeTasks 2.9.1 — QA and Android Device Test Report

**Status:** Partial validation; not a release sign-off  
**Target PR:** [#31](https://github.com/abac332211-droid/time-tasks-app1/pull/31)  
**Tested branch:** `codex/task-focus-transaction-journal`  
**Tested commit before this report:** `4bab3b6f783d869f875694c23de88b111d8809ef`  
**Report date:** 2026-11-28

## 1. Automated checks recorded for the candidate

The following results were recorded during validation of the candidate branch:

| Check | Result | Notes |
|---|---:|---|
| PWA / Chromium test suite | **578 passed, 0 failed, 0 skipped** | Automated test run |
| `npm audit` | **0 vulnerabilities** | On the candidate branch at the time of the run |
| Android debug build | **BUILD SUCCESSFUL** | Debug build only; not a production/release build |
| APK artifact | [GitHub Actions artifact 15264184421](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/15264184421) | APK integrity and package contents were inspected |

### Android debug APK identification

- Package: `com.abac332211.timetasks.debug`
- Version: `2.9.0-debug`
- Version code: `2009000`
- Size: `6,551,882 bytes`
- SHA-256: `13e6a3bd2fd640dd77c52a3c4af3308751c3349906af08573c412edbd33c3b17`

**Important:** This is a debug APK. These results do not establish that a production-signed release APK has been built or validated.

## 2. Manual Android device checks reported by the tester

These are observations supplied by the person testing the installed APK. Device model, Android version, and exact test timestamps were not provided, so they are intentionally not inferred.

| Test | Observed result | Assessment |
|---|---|---|
| Create a task, edit it, remove the app from the Recents screen, then reopen it | The edited task was still present | **Passed as reported** — persistence across removal from Recents and relaunch |
| Delete a task | The task no longer appeared; the app showed “لا توجد مهام مطابقة” | **Passed as reported** |
| Task reminder notification | A reminder containing the task title and due time arrived with sound | **Passed as reported** — task reminder sound observed |
| Start Pomodoro / focus timer | The app requested notification permission when the timer was activated | **Observed** |
| Focus phase ends while app is away | On returning to the app, an in-app confirmation dialog appeared: “انتهت المرحلة أثناء غيابك”، offering Cancel / Confirm to record one session | **Partial** — return-time reconciliation UI observed; this does not prove a native audible completion notification was delivered while away |
| Sound at Pomodoro completion | The tester reported that the completion alert/dialog appeared without sound | **Not passed / requires fix and retest** |
| Notification disable / cancellation flow | The app surfaced: “تم إيقاف الإشعارات، لكن تعذر إلغاء جميع التنبيهات السابقة.” The settings view also showed notifications as enabled | **Inconsistent behavior reported; requires investigation and retest** |

### Scope clarification

“Removed from Recents” means the app was dismissed from the Android Recents screen. It is **not** the same as Android **Force stop** from system app settings, and the test above must not be described as proof of behavior after Force stop, process-kill under all conditions, reboot, or device shutdown.

## 3. Code-review observations relevant to notifications

The Android stopwatch foreground-service notification uses a low-importance channel configured without sound or vibration. That is appropriate for a persistent/ongoing timer status notification, but it is not a completion alarm.

The in-app “phase ended while you were away” confirmation is a return-to-app UI flow. By itself, it is not evidence that Android delivered a separate native notification with sound at the moment the phase ended.

The reported notification cancellation message is emitted by the notification-toggle error path when cancellation of previously scheduled notifications is not fully successful. It should be investigated independently from timer-duration settings.

## 4. Outstanding work before release approval

1. Implement and validate a distinct native Android focus-phase completion notification/alarm with the intended sound and vibration behavior. Do not make the ongoing foreground-service notification noisy.
2. Fix the notification enable/disable state and stale-notification cancellation behavior; verify the displayed state matches the actual permission and scheduling state.
3. Repeat device tests for focus completion in foreground, background, after dismissal from Recents, and after Android Force stop. Record device model, Android version, app build, timestamps, and notification settings. Force-stop behavior must be reported separately because Android restricts background execution after Force stop.
4. Update Capacitor Core and Android from 6.2.3 to the available 6.2.4 patch, regenerate the lockfile, and rerun tests, audit, and Android build. Keep this within the existing platform major version for the stability candidate.
5. Obtain an independent human review and complete release signing/versioning checks before calling this a production release.

## 5. Overall assessment

The candidate has encouraging automated test, dependency-audit, build, task-persistence, task-deletion, and task-reminder evidence. However, Pomodoro completion sound and notification cancellation/state consistency remain open issues based on the reported device test. Therefore this report records **partial QA validation only**; it does not approve PR #31 for production release or claim that all Android notification scenarios pass.
