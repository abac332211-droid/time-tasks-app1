# سجل العمل التشغيلي — TimeTasks — 10 ديسمبر 2026

**الغرض:** استكمال بيانات الحوكمة التشغيلية التي لا يحتويها جرد الفروع الثابت. هذا الملف متمم لـ[ميثاق الحوكمة](INTEGRATION-GOVERNANCE.md) و[جرد الفروع](BRANCH-REGISTER-2026-12-10.csv) و[طابور الدمج](INTEGRATION-QUEUE-2026-12-10.md)، وليس بديلاً عن GitHub كمصدر حقيقة.

**لقطة GitHub:** 10 ديسمبر 2026، Asia/Aden. تُعاد قراءة refs وPRs وActions قبل أي دمج أو إغلاق أو حذف. SHA المعروض هنا لقطة تحقق، وليس تصريحاً باستمرار صلاحية الفحوص بعد تغيّر الرأس أو القاعدة.

## 1. طريقة قراءة السجل

- **جرد CSV:** سجل حقائق لكل ref وقت الجرد: اسم الفرع، SHA اللقطة، الحماية، تاريخ الارتباط بطلبات الدمج كرأس/قاعدة، أعداد المقارنة، disposition والإجراء التالي. لا يدعي أنه يحمل بيانات المالك أو التفويض أو CI أو المراجعة.
- **هذا السجل:** بيانات تشغيلية لكل PR مفتوح، ويصرّح صراحةً بـ`UNASSIGNED` أو `NOT VERIFIED` عند غياب دليل. مالك PR (كاتب الطلب) ليس بالضرورة مالكاً تشغيلياً مخولاً.
- **الفروع الـ22 غير المرتبطة:** مسارات `PARKED` قيد الفرز عبر Issue #80. لا تُعد أعمالاً نشطة ولا يعاد استخدامها قبل تعيين مالك ونطاق وقاعدة واعتماديات.
- **الحالة المنشورة:** حالة GitHub (OPEN/DRAFT) مستقلة عن حالة الحوكمة المقترحة. لا تعني READY أو خضراء CI وجود `APPROVED` أو تفويض دمج.

### قواعد حالات البيانات

`NOT VERIFIED` تعني أن الدليل غير موجود في اللقطة الحالية، لا أن القيمة سلبية.  
`NOT RUN` تعني عدم وجود تشغيل مثبت على الرأس المعني.  
`UNASSIGNED` تعني أنه لم يُسند مالك تشغيلي صريح.  
`PROVISIONAL` تعني تقدير فرز أولي لا يصبح تصنيف مخاطر معتمداً إلا بعد تأكيد المالك.

## 2. المسارات المفتوحة — سجلات تشغيل فردية

كل العناصر التالية من حساب PR author `abac332211-droid`. لم يُثبت تعيين مالك تشغيلي منفصل لأي منها. المراجعات المسجلة من الحساب نفسه لا تحقق شرط المراجعة المستقلة.

### PR #73 — ترقية Capacitor 8 ومعالجة التدقيق

- **Work ID / PR:** `PR-73`; الفرع `codex/2.9.1-cap8-dependency-audit-fix`.
- **Purpose:** ترقية Capacitor/CLI إلى 8.6.3 وLocal Notifications إلى 8.3.1 وإغلاق نتائج npm audit.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `codex/v2.9.1-stability`; PR base SHA `b8df8c4740b375fb1424b2820868304f64d9502d`; live base SHA في اللقطة يطابقه.
- **Head:** `fb062506a26f72090ade1f9de78f98a73aff7103`.
- **Dependencies:** جذر مسار الإصدار؛ #72 سلف تاريخي مغلق غير مدموج، وليس PR مفتوحاً مطلوب الدمج.
- **Risk:** P1 PROVISIONAL — major dependency/runtime upgrade.
- **GitHub:** OPEN / READY FOR REVIEW / NOT MERGED.
- **CI على الرأس نفسه:** Verify 565/565, 0 fail, 0 skipped — [48499025403](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48499025403); Audit exit 0 — [48499025364](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48499025364); Build SUCCESS — [48499025369](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48499025369). APK Debug فقط؛ سجل البناء يقول payload bridge not installed.
- **Review:** COMMENTED من PR author؛ لا independent APPROVED على هذا الرأس.
- **State:** READY_FOR_REVIEW تقنياً فقط.
- **Next action:** مراجع بشري مستقل يراجع ترقية Capacitor وتوافق الإضافات على SHA الحالي، ثم قرار المالك المنفصل. لا يدمج قبل ذلك.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN — release stack root.

### PR #74 — إذن Exact Alarm وجدولة Android

- **Work ID / PR:** `PR-74`; الفرع `codex/2.9.1-cap8-exact-alarm-fix`.
- **Purpose:** فصل إذن عرض الإشعارات عن Exact Alarm، وإضافة جدولة تقريبية عند الرفض، ومزامنة الحالة عند عودة التطبيق.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `codex/2.9.1-cap8-dependency-audit-fix`; Base SHA `fb062506a26f72090ade1f9de78f98a73aff7103`.
- **Head:** `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`.
- **Dependencies:** PR #73 أولاً.
- **Risk:** P1 PROVISIONAL — Android notification delivery and permission lifecycle.
- **GitHub:** OPEN / READY FOR REVIEW / NOT MERGED.
- **CI على الرأس نفسه:** Verify 574/574, 0 fail, 0 skipped — [48510274616](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48510274616); Audit exit 0 — [48510274436](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48510274436); Build SUCCESS and merged manifest checks — [48510274366](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48510274366).
- **Review:** COMMENTED من PR author؛ لا independent APPROVED.
- **State:** READY_FOR_REVIEW تقنياً فقط؛ اختبارات lifecycle على Android الفعلي غير منجزة.
- **Next action:** إضافة اختبار آلي لـ`appStateChange` والعودة من Settings مع grant/revoke، ثم جهاز Android لاختبار Doze/reboot/settings-return.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN — تابع #73.

### PR #78 — التصميم وتغطية PWA cold-start

- **Work ID / PR:** `PR-78`; الفرع `codex/2.9.1-cap8-integrated-visual-refresh-current`.
- **Purpose:** طبقة تصميم مرئي فوق قاعدة #74 وتثبيت سلوك مؤقت PWA الموجود باختبارات إضافية.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `codex/2.9.1-cap8-exact-alarm-fix`; Base SHA `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`.
- **Head:** `7b6b8de6737f184ed67489e7158c4fda0d7bf0b9`.
- **Dependencies:** PR #74 بعد #73.
- **Risk:** P2 PROVISIONAL — UI and timer regression.
- **GitHub:** OPEN / READY FOR REVIEW / NOT MERGED.
- **CI على الرأس نفسه:** Verify 579/579, 0 fail, 0 skipped — [48525538580](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48525538580); Audit exit 0 — [48525538500](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48525538500); Build SUCCESS — [48525538464](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48525538464). Artifact Debug `16395371221`; SHA-256 للأرشيف `d4c24959c9c943e60ad37b84ace57e5856209a5ec4e9295efaa016b057a276e9`.
- **Review:** COMMENTED من PR author؛ لا independent APPROVED.
- **State:** READY_FOR_REVIEW تقنياً فقط.
- **Next action:** تحديث وصف PR ليفصل السلوك الموجود في القاعدة عن assertions الجديدة، واختبار مرئي على هاتف صغير قبل اعتماد التصميم.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN — تابع #74؛ لا دمج قبل تحديث القاعدة والفحوص بعد دمج الأصل.

### PR #77 — ميثاق الحوكمة وطابور الدمج

- **Work ID / PR:** `PR-77`; الفرع `codex/integration-governance-2026-12`.
- **Purpose:** فصل جرد refs عن سجل العمل التشغيلي، وتوثيق طابور الدمج ودورة حياة الفروع.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `main`; Base SHA `960d5286c70f8590feddfcf5cbd107de695970d5`.
- **Head في بداية هذه اللقطة:** `455acab8b76adb3f53ebee909fb633c621b6e004`.
- **Dependencies:** لا اعتماد على PR آخر.
- **Risk:** P2 PROVISIONAL — governance/documentation.
- **GitHub:** OPEN / READY FOR REVIEW / NOT MERGED.
- **CI:** Verify [48553146528](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48553146528), 19/19; Build [48553146673](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48553146673), Gradle SUCCESS. كلاهما اختبر synthetic merge commit `d122f7a` الناتج عن دمج `455acab8...` في `960d5286...`، وليس branch head منفرداً. لا Dependency Audit run؛ PR توثيقي بلا تعديل package.
- **Review:** COMMENTED من PR author؛ لا independent APPROVED.
- **State:** REVIEW_REQUIRED — يجب إغلاق ملاحظة schema قبل اعتماد الميثاق.
- **Next action:** مراجعة سجل العمل التشغيلي الجديد والتأكد من اتساق §3، ثم مراجع مستقل. لا تغيير RuleSet ضمن هذا PR.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN — governance proposal.

### PR #64 — Capacitor 8 وGate 1A Restore Lab

- **Work ID / PR:** `PR-64`; الفرع `codex/2026-12-07-backup-restore-design-review`.
- **Purpose:** حزمة تصميم Gate 1A ومقترح استقرار واسع؛ ليست تنفيذ Backup/Restore إنتاجياً.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `codex/v2.9.1-stability`; Base SHA المخزن في PR `291630d00b3a9f601d5a14698c6636a2646efd04`; live base SHA `b8df8c4740b375fb1424b2820868304f64d9502d` — **BASE MISMATCH / freshness check required**.
- **Head:** `70872c5ff7337d642e34630b0c932739c4e92bfd`.
- **Dependencies:** Gate 1A coordinator disposition؛ لا يبدأ Gate 1B قبلها.
- **Risk:** P1 PROVISIONAL — backup/restore and data integrity.
- **GitHub:** OPEN / DRAFT / NOT MERGED.
- **CI على الرأس الحالي:** NOT RUN — لم تظهر أي Actions runs على `70872c5...` في الفحص.
- **Review:** عدة COMMENTED من PR author؛ لا independent APPROVED.
- **State:** BLOCKED — base freshness and Gate 1A decisions unresolved.
- **Next action:** تحديث القاعدة بعد قرار المالك، إعادة مقارنة الفرق وإعادة CI على رأس واحد؛ إغلاق قرارات Gate 1A صراحةً دون بدء Lab implementation.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN / GATE 1A ONLY.

### PR #63 — توثيق فجوة Backup/Restore

- **Work ID / PR:** `PR-63`; الفرع `codex/2026-12-06-backup-restore-gap-documentation`.
- **Purpose:** توثيق غياب payload producer وnative bridge وstartup restore.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `codex/v2.9.1-stability`; Base SHA المخزن `3f9d76c62f83721883db5f893691b4447e43f626`; live base SHA `b8df8c4740b375fb1424b2820868304f64d9502d` — **BASE MISMATCH / freshness check required**.
- **Head:** `ee679e218c032ec510b868a639203f4efd54fd63`.
- **Dependencies:** يرتبط موضوعياً بحزمة #64 لكنه PR توثيقي مستقل؛ لا دمج تلقائي.
- **Risk:** P1 PROVISIONAL — documents a data-integrity implementation gap.
- **GitHub:** OPEN / DRAFT / NOT MERGED.
- **CI على الرأس الحالي:** Verify FAILURE [47680027986](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47680027986); Build FAILURE [47680027959](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47680027959); Audit FAILURE [47680027886](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47680027886).
- **Review:** لا توجد مراجعة GitHub مسجلة.
- **State:** BLOCKED — failing CI and stale base metadata.
- **Next action:** مقارنة الفرق الفريد مع #64/الخطة الحالية، تحديث قاعدة PR، ثم إعادة CI؛ أو إغلاقه دون دمج إذا ثبت استيعاب وثيقته كاملة في مرجع أحدث.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN PENDING DIFF REVIEW; no auto-close.

### PR #48 — سجل إغلاق وخارطة قديمة

- **Work ID / PR:** `PR-48`; الفرع `docs/update-2.9.1-pr-stack-audit-2026-11-30`.
- **Purpose:** توثيق تاريخ الإغلاق ومسار 2.9.1؛ وصفه يحتوي حالات تاريخية متقادمة.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `main`; Base SHA `960d5286c70f8590feddfcf5cbd107de695970d5`، مطابق للرأس الحي في اللقطة.
- **Head:** `ec231a7f6741bd90da857733b0ec3de18cc1a68b`.
- **Dependencies:** لا اعتماد برمجي؛ يلزم reconciliation مع PRs الحالية.
- **Risk:** P2 PROVISIONAL — stale release/closure documentation.
- **GitHub:** OPEN / DRAFT / NOT MERGED.
- **CI على الرأس الحالي:** Verify SUCCESS [46701916435](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46701916435); Build SUCCESS [46701917053](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46701917053); لا Audit run مثبت.
- **Review:** COMMENTED قديمة من PR author؛ لا independent APPROVED.
- **State:** PARKED — source content must be reconciled before it can become current guidance.
- **Next action:** مقارنة الوثيقة مع PR inventory الحالي؛ نقل أي تاريخ فريد إلى سجل تاريخي فقط، ثم تحديث الوصف/الوثيقة أو إغلاق PR دون دمج إذا استُوعب المحتوى.
- **Due / review date:** UNASSIGNED.
- **Disposition:** PARKED PENDING DOCUMENT RECONCILIATION.

### PR #41 — مراجعة مستقلة وتعديل CI على main

- **Work ID / PR:** `PR-41`; الفرع `docs/independent-review-2.9.1`.
- **Purpose:** نشر مراجعة هندسية مستقلة مقترحة وتعديل مسار فحوص PR إلى main.
- **Owner:** PR author account؛ operational owner UNASSIGNED.
- **Base:** `main`; Base SHA المخزن في PR `0a4dcd13af4fd3bb1779550907234cfc64b05523`; live base SHA `960d5286c70f8590feddfcf5cbd107de695970d5` — **BASE MISMATCH / freshness check required**.
- **Head:** `2b0f1a4c682ca8ae0674a823871c2b19d88619d7`.
- **Dependencies:** لا اعتماد برمجي مباشر؛ يتقاطع مع الحوكمة في #77، ولا يغير RuleSet مباشرة.
- **Risk:** P1 PROVISIONAL — CI gate and review-process changes.
- **GitHub:** OPEN / DRAFT / NOT MERGED.
- **CI على الرأس الحالي:** Verify SUCCESS [46367856372](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46367856372); Build SUCCESS [46367856401](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46367856401); Dependency Audit FAILURE [46367856373](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46367856373).
- **Review:** لا توجد مراجعة GitHub مسجلة.
- **State:** BLOCKED — audit failure and stale base metadata.
- **Next action:** تحديث base/rebase بعد فحص الفرق، وفهم سبب Dependency Audit failure وإعادة تشغيله على SHA حديث؛ مقارنة قواعد CI مع #77 قبل أي نقل أو إغلاق.
- **Due / review date:** UNASSIGNED.
- **Disposition:** KEEP_OPEN PENDING AUDIT AND OVERLAP REVIEW.

## 3. الفروع الـ22 غير المرتبطة بطلب PR مفتوح

هذه الفروع PARKED لغرض الفرز وليست تفويضاً لعمل جديد. Work ID اصطلاحي `ISSUE-80/<branch>` يربط كل صف بالقضية الجامعة #80؛ لا ينشئ قضية جديدة ولا يثبت وجود مالك.

**قاعدة الحقول:** المالك UNASSIGNED؛ القاعدة الأصلية غير معلنة/غير متحققة؛ الاعتماديات NOT VERIFIED؛ المخاطر UNASSESSED؛ CI الحالي NOT RUN؛ المراجعة المستقلة NOT RECORDED؛ موعد المراجعة TBD. لا يجوز تنشيط فرع قبل استكمال هذه الحقول وموافقة النطاق.

| Work ID | Branch | Head SHA at snapshot | Disposition / purpose | Owner | Base | Dependencies | Risk | State | CI / Review | Next action / date |
|---|---|---|---|---|---|---|---|---|---|---|
| `ISSUE-80/@Thinking` | `@Thinking` | `e4f138459f21aa8815dbe7f5445907ea06a40d02` | UNLINKED REVIEW EVIDENCE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/daily-2026-11-28-reset-harness-fix` | `codex/daily-2026-11-28-reset-harness-fix` | `03891defb52c8aefd52d5417de7eb6c77d8c83ef` | UNLINKED OBSOLETE TEST HARNESS ATTEMPT | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/daily-2026-12-08-progress` | `codex/daily-2026-12-08-progress` | `533f6ca408de1bafb385c1b67d14f61970099327` | UNLINKED PROGRESS NOTE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/daily-2026-12-09-gate1a-history` | `codex/daily-2026-12-09-gate1a-history` | `ff05211126da94d8b90ff2658d71ec465bdb2ab1` | UNLINKED GATE1A HISTORY NOTE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/future-product-ideas` | `codex/future-product-ideas` | `e6977e7b8a21b4169e31861374031950f9164df6` | UNLINKED FUTURE IDEAS DOC | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/green-islamic-identity-plan` | `codex/green-islamic-identity-plan` | `faf8dbbfaf1191cbd5a9070e5d6c1f0cff7f7040` | UNLINKED VISUAL IDENTITY PROPOSAL | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/p2-focus-clock-guard` | `codex/p2-focus-clock-guard` | `5c31d729e22c08903f7a9798edd641cafde8917d` | ANCESTOR NO UNIQUE DIFF | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/pending-focus-commit-integrated-v1` | `codex/pending-focus-commit-integrated-v1` | `a6a9a21dd6f3566ebc545e9330b1f8ab5d436a59` | ANCESTOR NO UNIQUE DIFF | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/pending-focus-commit-v1` | `codex/pending-focus-commit-v1` | `24813a157ae622778bc5e8dfb1c7e55fe4250298` | ANCESTOR NO UNIQUE DIFF | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/pending-focus-v2-cross-path-fix` | `codex/pending-focus-v2-cross-path-fix` | `6a61f932ce46a89f0ff42d9ed2f50364965bd388` | RETAINED HISTORICAL V2 CLOCK TRUST POLICY DIFFERS FROM PR78 | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/pomodoro-integrity-phase1-locking` | `codex/pomodoro-integrity-phase1-locking` | `5ebf3b256ec6a52a8c3a69917c5e4772393df479` | ANCESTOR NO UNIQUE DIFF | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/tmp-source-archive-2026-12-07` | `codex/tmp-source-archive-2026-12-07` | `1df93acfce9404f76af16bd182476eab1de12270` | RESTORE LAB SOURCE ANCESTOR | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/v2.9.1-integrity-execution` | `codex/v2.9.1-integrity-execution` | `98e0c663a66a8e9f7a7ce97dcf9ff3c66a706312` | RETAINED LEGACY REFERENCE OLDER V2 INTEGRITY LAYER | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/2.9.1-android-p1-remediation-2026-12-02` | `codex/2.9.1-android-p1-remediation-2026-12-02` | `aa7f16d4b6dfef0f2d9942fa5feaf6a303ec6f45` | UNLINKED OLD ANDROID HARDENING CANDIDATE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/2.9.1-integrity-followup` | `codex/2.9.1-integrity-followup` | `40ed2b04508b1db4768afeedcf33dac0a43b3286` | RETAINED HISTORICAL CORE FUNCTIONS NOW MATCH PR78 CAP6 PATCH OBSOLETE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/2.9.1-premium-design-refinement` | `codex/2.9.1-premium-design-refinement` | `841ad06a57be752c249ee1dfa6752e4e807a9e15` | UNLINKED VISUAL DESIGN ARCHIVE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/2.9.1-sbom-release-manifest-hardening` | `codex/2.9.1-sbom-release-manifest-hardening` | `70f4b25eeced180b24f613f2abc9956825b06989` | RETAINED P1 SECURITY CANDIDATE SBOM MANIFEST VALIDATOR RELEASE WORKFLOW | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUES_79_AND_80; ISSUE_79_FOR_P1_SALVAGE; ISSUE_80_FOR_BRANCH_DISPOSITION; NO_SIGNING_SECRETS; review date TBD |
| `ISSUE-80/codex/2026-12-06-dependency-audit-remediation` | `codex/2026-12-06-dependency-audit-remediation` | `85e468aed0ffc46558f118fa8c1efd90b35cbb1b` | HISTORICAL AUDIT REPORTS SOURCE FIXES SUPERSEDED BY PR73 | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/codex/2026-12-07-restore-lab-isolated` | `codex/2026-12-07-restore-lab-isolated` | `7f141ef25dd99aac3eed79c593b0b4044470c431` | FAILED UNAPPROVED RESTORE LAB ATTEMPT | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/docs/open-mind-task-management-spec` | `docs/open-mind-task-management-spec` | `02635ee778cc805a1e8c23fb20e72a329b637ae5` | UNLINKED FUTURE PRODUCT SPEC | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/docs/project-governance` | `docs/project-governance` | `9897b97cceba9b4a77069b8cb9ece52229c91697` | UNLINKED PRIOR PROJECT GOVERNANCE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |
| `ISSUE-80/public/pr35-verification-report-2026-11-29` | `public/pr35-verification-report-2026-11-29` | `166708c59635e71d37b61a62bb11f441087cb378` | UNLINKED PR35 VERIFICATION ARCHIVE | UNASSIGNED | NOT DECLARED | NOT VERIFIED | UNASSESSED | PARKED | No current-head CI confirmed; no active PR APPROVED review (archived review files remain historical evidence only) | TRACKED_BY_ISSUE_80; UPDATE_LIVE_SHA_AND_DEPENDENCIES; NO_AUTO_DELETE; review date TBD |

- كل SHA أعلاه مأخوذ من CSV snapshot، وقد أعيدت مطابقة 22/22 مع GitHub في التعليق [7588372771](https://github.com/abac332211-droid/time-tasks-app1/issues/80#issuecomment-7588372771).
- مقارنة الفرع مع `codex/v2.9.1-stability@b8df8c4740b375fb1424b2820868304f64d9502d` كانت baseline للمقارنة فقط، وليست إثباتاً أن هذا هو base الأصلي لكل فرع.
- لا حذف أو cherry-pick أو دمج جماعي. كل قرار يتطلب مقارنة diff حديثة وتحديد downstream consumers وقراراً صريحاً من المالك على الفرع وSHA المحددين.

## 4. التزامات قبل تنشيط أو دمج أي مسار

1. تعيين مالك تشغيلي بشري وموعد مراجعة؛ لا يكفي اسم PR author تلقائياً.
2. التحقق من base ref وbase SHA الحيين ومقارنتهما مع بيانات PR؛ أي mismatch يعيد العمل إلى BLOCKED حتى تحديثه.
3. تسجيل الاعتماديات كأرقام PRs، وتحديد ترتيبها، ومنع دورات الاعتماد.
4. تسجيل جميع Actions على الرأس نفسه مع checkout SHA ونتائج tests/audit/build؛ ووسم synthetic merge checks على أنها كذلك.
5. تسجيل مراجعة APPROVED من حساب مستقل على الرأس الحالي؛ تعليق COMMENTED من كاتب PR لا يحقق ذلك.
6. طلب موافقة دمج منفصلة من المالك على PR وHead SHA وBase وmerge method.
7. لا تعدّل RuleSet أو branch protection كجزء من هذا السجل. يتطلب ذلك قراراً وصلاحية منفصلين.

## 5. حالة السجل

هذا الملف يوثق ما أمكن إثباته مباشرةً من GitHub في 10 ديسمبر 2026. القيم غير المتحققة بقيت ظاهرة بدلاً من ملئها بالتخمين. لا يجيز هذا الملف merge أو branch deletion أو إصداراً أو Gate 1A/1B أو Production approval.
