# طابور الدمج — لقطة 10 ديسمبر 2026

**الحالة:** لقطة تشغيلية مؤرخة، وليست بديلاً عن إعادة فحص GitHub قبل أي قرار.  
**المنطقة الزمنية:** Asia/Aden (UTC+03:00).  
**قاعدة البيانات:** بحث GitHub المباشر عن PRs المفتوحة، وفحص الفروع وRulesets في التاريخ أعلاه.

## 1. ملخص تنفيذي

بعد إنشاء فرع PR #78 المحدّث، أصبح عدد الفروع المرصود **94 فرعاً**. يوجد حالياً **15 PR مفتوحاً**؛ كان العدد 13 قبل #77، ثم 14 قبل فتح #78.n` |
| موافقات مستقلة مطلوبة حالياً على main | 0 |
| فحوص main المطلوبة حالياً | `build`, `verify` |
| فرع الاستقرار `codex/v2.9.1-stability` | غير محمي وفق Branch API |
| فرع الحوكمة الحالي | `codex/integration-governance-2026-12`، منشأ من `main` |

**النتيجة:** يوجد مسار إصدار متسلسل واضح، لكن يوجد أيضاً تراكم PRs أقدم لم يُحسم. لا يجوز دمج كل الفروع بالتتابع الزمني؛ يجب أولاً فرز التبعيات والتكرار والبوابات المفتوحة.

## 2. مسار الدمج الأساسي لـ2.9.1

```text
PR #73  Capacitor 8 + إصلاح Dependency Audit
   |
   v
PR #74  معالجة Android Exact Alarm فوق PR #73
   |
   v
PR #78  التحسين البصري الموحّد (قاعدة محدثة) فوق PR #74
```

| PR | الحالة المرصودة | القاعدة | الرأس | نتيجة التحقق المرصودة | الخطوة التالية |
|---|---|---|---|---|---|
| [#73](https://github.com/abac332211-droid/time-tasks-app1/pull/73) | OPEN / Ready / not merged | `codex/v2.9.1-stability` | `fb062506a26f72090ade1f9de78f98a73aff7103` | Verify 565/565؛ Audit صفر؛ APK Build نجاح على الرأس نفسه | مراجعة بشرية مستقلة؛ ثم تفويض دمج مستقل |
| [#74](https://github.com/abac332211-droid/time-tasks-app1/pull/74) | OPEN / Ready / not merged | `codex/2.9.1-cap8-dependency-audit-fix` | `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4` | Verify 574/574؛ Audit نجاح؛ Build نجاح وفحص Manifest | ينتظر #73؛ بعد دمج #73 حدّث القاعدة وأعد فحوص الرأس الجديد |
| [#78](https://github.com/abac332211-droid/time-tasks-app1/pull/78) | OPEN / Ready / not merged | `codex/2.9.1-cap8-exact-alarm-fix` | `0e6287df14343fced1b64c6dadbf44cd0c434e96` | Verify قيد التنفيذ؛ Audit نجاح؛ Build قيد التنفيذ على الرأس الدقيق | **FRESH_BASE**: #78 مبني مباشرة على رأس #74 الحالي `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`؛ compare ahead 6 / behind 0؛ CI الجديد قيد التنفيذ |

### معالجة تباعد PR #76 واستبداله بـ#78

أظهرت مقارنة GitHub:
- القاعدة السابقة المسجلة لـ#76: `af5d587199e5947ecd81740d2aa2e12a055c98cc`.
- رأس قاعدة #74 الحالي: `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`.
- تقدمت القاعدة 3 commits، وكلها تغييرات Workflow في `.github/workflows/`.
- مقارنة الرأسين الحالية تُظهر تفرعاً (`ahead_by=6`, `behind_by=3`).

لذلك لم نعد نستخدم #76 مرشحاً للدمج. أُنشئ PR #78 فوق رأس #74 الحالي، وأعيد نقل طبقة التصميم فقط. المقارنة الجديدة: ahead 3 / behind 0، والفرق الحالي 5 ملفات (`index.html`, `package.json`, `tests/ui-visual-refresh.test.cjs`, `tests/focus-timer-clock.test.cjs`, `tests/multi-window-browser.test.cjs`) بعد إضافة إصلاح PWA البارد. نتائج #76 تظل تاريخية ولا تُنسب إلى #78.

## 3. طلبات مفتوحة تحتاج قراراً

| PR | الحالة / التصنيف | العلاقة أو الملاحظة | القرار المطلوب |
|---|---|---|---|
| [#76](https://github.com/abac332211-droid/time-tasks-app1/pull/76) | OPEN / Ready؛ **SUPERSEDED_PENDING_CLOSURE** | `codex/2.9.1-cap8-integrated-visual-refresh` | `131df22306a648747352a53942c1abc3095223d4` | نتائج CI تاريخية على قاعدة قديمة؛ لا تُنسب للمرشح الجديد | لا يدمج؛ يُغلق غير مدمج بعد اكتمال تحقق #78، مع بقاء فرعه محفوظاً |
| [#72](https://github.com/abac332211-droid/time-tasks-app1/pull/72) | OPEN / Ready؛ **SUPERSEDED** | إصلاح Backup XML أُعيد تضمينه في #73 مع التبعيات؛ تعليق PR يصرح بعدم الدمج المنفرد | إغلاقه غير مدمج بعد تأكيد المالك وحفظ الرابط |
| [#62](https://github.com/abac332211-droid/time-tasks-app1/pull/62) | OPEN / Draft؛ **SUPERSEDED** | ترقية التبعيات أُعيد تطبيقها على #72 داخل #73؛ تعليق PR يصرح بأن #73 هو المسار الموحد | إغلاقه غير مدمج بعد تأكيد المالك وحفظ الرابط |
| [#64](https://github.com/abac332211-droid/time-tasks-app1/pull/64) | OPEN / Draft؛ **BLOCKED** | Restore Lab Gate 1A design؛ عناصر A-OPEN لا تزال غير محسومة، وGate 1B متوقفة | إبقاؤه مساراً مستقلاً؛ لا دمج تنفيذي حتى حسم سجل القرارات |
| [#63](https://github.com/abac332211-droid/time-tasks-app1/pull/63) | OPEN / Draft؛ **TRIAGE** | توثيق فجوة Backup/Restore؛ يجب مقارنته بوثائق #64 وIssues #65–#70 | تحديد ما إذا كان محتواه مدمجاً في السجل الحالي أو لا يزال مطلوباً |
| [#61](https://github.com/abac332211-droid/time-tasks-app1/pull/61) | OPEN / Draft؛ **LEGACY STACK** | مبني على سلسلة #59؛ اختبار cross-spawn على قاعدة قديمة، والتبعيات الآمنة لاحقاً في #73 | مقارنة diff مع #73 وتحديد الجزء الذي لم يُستوعب |
| [#59](https://github.com/abac332211-droid/time-tasks-app1/pull/59) | OPEN / Draft؛ **LEGACY CANDIDATE** | Backup XML attrs + recursive test؛ أعيد بناء إصلاح Backup XML لاحقاً في #72/#73 | التأكد من عدم وجود تغيير فريد قبل الإغلاق |
| [#48](https://github.com/abac332211-droid/time-tasks-app1/pull/48) | OPEN / Draft؛ **DOCS REVIEW** | خطة إغلاق وPR disposition؛ لقطة قديمة بتاريخ نوفمبر/ديسمبر 6 | تحديثها أو استبدالها بهذا الطابور بعد مقارنة المحتوى |
| [#45](https://github.com/abac332211-droid/time-tasks-app1/pull/45) | OPEN / Draft؛ **PARKED** | خارطة أفكار مستقبلية؛ تعليقها يقول إنها خارج نطاق 2.9.1 | إبقاؤها خارج طابور الإصدار أو حفظها كمرجع |
| [#41](https://github.com/abac332211-droid/time-tasks-app1/pull/41) | OPEN / Draft؛ **GOVERNANCE REVIEW** | اقتراحات حماية main وCI؛ التعليقات تصرح أن المقترحات لم تُطبق، وقاعدته أقدم من main الحالي | المقارنة مع هذا الميثاق، ثم قرار دمج/استبدال؛ لا تفترض تطبيق أي RuleSet |
| [#4](https://github.com/abac332211-droid/time-tasks-app1/pull/4) | OPEN / Draft؛ **VISUAL ARCHIVE** | تعليق PR يصرح بأنه مرجع بصري فقط ولا يُدمج؛ اتجاه بصري أحدث موجود في #78 | إبقاؤه أرشيفاً مرجعياً ثم إغلاقه بقرار موثق |

## 4. طلب مغلق غير مدمج

| PR | الحالة | السبب |
|---|---|---|
| [#75](https://github.com/abac332211-droid/time-tasks-app1/pull/75) | CLOSED / NOT MERGED | استُبدل أولاً بـ#76 ثم بالمرشح المحدّث #78؛ لا يعاد فتحه أو دمجه منفرداً |

## 5. قرارات لا تُنفذ آلياً

- لا يغلق #72 أو #62 أو #59 أو #61 أو #63 أو #4 تلقائياً.
- لا يحذف أي فرع بسبب عدم وجود PR مفتوح.
- لا يدمج #73 أو #74 أو #78 بسبب نجاح CI وحده.
- لا يُدمج #76؛ ينتظر إغلاقه بوصفه فرعاً مستبدلاً بعد نجاح #78.
- لا يبدأ Gate 1B قبل حسم Gate 1A وفق سجلات Restore Lab.
- لا يغيّر حماية main أو stability ضمن هذا الطابور دون تفويض صريح ومراجعة.
- لا تُنسب نتائج CI إلى رأس جديد بعد تعديل الفرع أو تغير القاعدة.

## 6. ترتيب العمل المقترح

1. مراجعة مستقلة لـ#73 على الرأس الدقيق.
2. بعد موافقة المالك ودمج #73، تحديث #74 إلى قاعدة الاستقرار الجديدة وإعادة CI.
3. بعد دمج #74، مراجعة #78 الذي بُني على رأس #74 الحالي ثم دمجه بتفويض مستقل.
4. حسم PRs المستبدلة (#72/#62) وحفظ الدليل قبل إغلاقها.
5. فرز PRs القديمة (#59/#61/#63/#48/#41/#4) بنداً بنداً؛ لا دمج جماعياً.
6. إبقاء الأفكار المستقبلية (#45) خارج الإصدار الحالي.
7. إجراء مراجعة أسبوعية لجرد الفروع الـ92 والفروع غير المرتبطة بـPR مفتوح.

## 7. ما تم التحقق منه لحظة إعداد اللقطة

- `main`: `960d5286c70f8590feddfcf5cbd107de695970d5`.
- `codex/v2.9.1-stability`: `b8df8c4740b375fb1424b2820868304f64d9502d`.
- RuleSet `Protect-main`, ID `27728312`, enforcement `active`.
- Required approvals على main: 0؛ Required checks: build وverify؛ merge method: squash.
- `codex/v2.9.1-stability` غير محمي في فحص الفروع.
- فرع الحوكمة أُنشئ من SHA الرئيسي المذكور أعلاه.

أعد جلب هذه القيم قبل أي دمج؛ فهذه الوثيقة لقطة وليست تدفقاً مباشراً.

## 8. طلب الحوكمة ومرشح التصميم المحدث

| PR | الحالة | القاعدة | الفرع | المطلوب |
|---|---|---|---|---|
| [#77](https://github.com/abac332211-droid/time-tasks-app1/pull/77) | OPEN / Ready / not merged؛ حوكمة مقترحة | `main` | `codex/integration-governance-2026-12` | مراجعة الميثاق والجرد والقالب. لا يصبح نافذاً إلا بعد الاعتماد والدمج؛ ولا يتضمن تفويضاً بدمج أي PR آخر. |

رأس PR #77 يتغير مع تحديث هذا السجل؛ يجب الرجوع إلى PR نفسه قبل المراجعة أو القرار.


## 9. تحديث الطابور — PR #78

- أُعيد بناء طبقة التصميم من PR #76 فوق الرأس الحالي لـPR #74: `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`.
- PR #78: [رابط الطلب](https://github.com/abac332211-droid/time-tasks-app1/pull/78)، Head `7975dfe6c40021d80ac9ef27d9f0818984d877a5`.
- GitHub compare: ahead 3 / behind 0؛ merge-base يطابق رأس #74 الحالي.
- ثلاثة ملفات فقط: `index.html`, `package.json`, `tests/ui-visual-refresh.test.cjs`.
- PR #76 أصبح مرشحاً مستبدلاً بسبب قاعدة قديمة؛ لا يدمج. يبقى مفتوحاً إلى أن تكتمل فحوص #78 ثم يُحسم إغلاقه غير مدمج مع حفظ السجل.
- العدد الحالي في هذه اللقطة: 94 فرعاً و15 PR مفتوحاً.


## 9. حالة CI لطلب #78 — الرأس الحالي

الرأس: `0e6287df14343fced1b64c6dadbf44cd0c434e96`.
- Dependency Audit: SUCCESS — run [48523668944](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668944).
- Verify: IN_PROGRESS — run [48523668952](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668952).
- Build: IN_PROGRESS — run [48523668877](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668877).
- لا تنقل نتائج #76 السابقة إلى #78؛ انتظر النتائج النهائية المرتبطة بهذا الرأس.


---

## 10. إعادة جرد الفروع وتحديد مصير غير المرتبط منها — 10 ديسمبر 2026

### مصدر الأرقام والمرجع

أعيد هذا الجرد مباشرة من GitHub: قائمة الفروع، وكل PR مفتوح أو مغلق، ثم مقارنة الفروع غير المرتبطة بفرع `codex/v2.9.1-stability` عند SHA `b8df8c4740b375fb1424b2820868304f64d9502d`. سجل CSV المرافق أُعيد بناؤه من رؤوس الفروع الحالية، لا من لقطة الجرد السابقة.

| التصنيف | العدد |
|---|---:|
| الفروع الحالية | **94** |
| PRs مفتوحة | **15** |
| رؤوس فروع لها PR مدمج | **19** |
| رؤوس فروع لها PR مغلق دون دمج | **36** |
| فروع بلا PR كرأس | **24** |
| منها `main` المحمي، وليس فرع عمل يتيم | **1** |
| فروع عمل بلا أي PR كرأس | **23** |

هذه الأرقام تصف ارتباط **رأس الفرع** بطلبات GitHub، ولا تعني أن الفروع الـ36 المغلقة غير مدمجة يمكن حذفها أو أن الـ23 غير المرتبطة بلا قيمة. بعض الفروع المغلقة تحمل عملاً تاريخياً، وبعض الفروع غير المرتبطة لها تغييرات فريدة. لذلك تم إبقاؤها جميعاً.

### تصحيح مهم في تصنيف `main`

- `main` عند `960d5286c70f8590feddfcf5cbd107de695970d5` و`protected=true`.
- عدم وجود PR يكون رأسه `main` أمر طبيعي؛ هو قاعدة دمج وليس فرع عمل يتطلب PR كرأس.
- `codex/v2.9.1-stability` عند `b8df8c4740b375fb1424b2820868304f64d9502d`، ويظهر `protected=false` في Branch API.
- لم تُغيّر أي إعدادات حماية أو RuleSet في هذا الجرد.

### تصنيف الفروع الـ23 التي لا تملك PR كرأس

**أ. لا يوجد فرق فريد مقابل فرع الاستقرار — 4 فروع**

`codex/p2-focus-clock-guard`، `codex/pending-focus-commit-integrated-v1`، `codex/pending-focus-commit-v1`، `codex/pomodoro-integrity-phase1-locking`.

مقارنة GitHub أعادت `ahead_by=0` وملفات متغيرة فارغة لكل منها. التصنيف: `ANCESTOR_OF_STABILITY_NO_UNIQUE_DIFF`. لا يلزم نقل كود جديد من هذه الفروع؛ تُحفظ كرؤوس تاريخية ولا تُحذف تلقائياً.

**ب. فرع مصدر أصبح جزءاً من سلسلة PR #64 — فرع واحد**

`codex/tmp-source-archive-2026-12-07` عند `1df93acfce9404f76af16bd182476eab1de12270`. المقارنة المباشرة تجعل رأس PR #64 الحالي سليلاً لهذا الرأس (104 commits ahead / 0 behind). التصنيف: `SOURCE_ANCESTOR_FOR_PR64_PRESERVE`. يبقى مرجع أصل/منشأ لمواد Restore Lab؛ لا يُفتح له دمج مستقل.

**ج. محاولة Restore Lab غير معتمدة وفاشلة — فرع واحد**

`codex/2026-12-07-restore-lab-isolated` عند `7f141ef25dd99aac3eed79c593b0b4044470c431`. يحتوي workflow وملف ZIP وأدلة المحاولة؛ سجل PR #64 يثبت فشل فحص ZIP SHA-256 preflight. التصنيف: `FAILED_UNAPPROVED_RESTORE_LAB_ATTEMPT_PRESERVE`. لا يُعتمد كدليل Gate 1B، ولا يُدمج، ويُحفظ كتاريخ فشل.

**د. وثائق ومراجعات منفردة — 6 فروع**

- `@Thinking`: سجل مراجعة مستقل تاريخي متعلق بـPR #27.
- `codex/daily-2026-12-08-progress` و`codex/daily-2026-12-09-gate1a-history`: إضافات توثيقية لسجل التقدم.
- `codex/future-product-ideas`: وثيقة أفكار؛ مرتبطة موضوعياً بـPR #45 لكنها متباعدة عنه، فلا تُعد سلفاً مطابقاً أو نسخة يمكن استبدالها تلقائياً.
- `docs/open-mind-task-management-spec`: مواصفة منتج مستقلة.
- `docs/project-governance`: ميثاق وحالة مشروع قديمان، مختلفان عن ميثاق تكامل الفروع في PR #77.

التصنيف لهذه المجموعة: حفظ/إيقاف مؤقت للمراجعة، وليس دمجاً في 2.9.1. يجب نقل أي معلومة لازمة إلى وثيقتها المرجعية قبل قرار الأرشفة.

**هـ. اختبار انحدار صغير يحتاج مراجعة — فرع واحد**

`codex/daily-2026-11-28-reset-harness-fix`: 2 commits ahead / 66 behind؛ الفرق مقابل الاستقرار محصور في `docs/DAILY-PROGRESS.md` و`tests/regression.test.cjs`، مع تغيير اختباري موضعي. هذا أصغر مرشح تالٍ لفحص المحتوى سطراً بسطر، ثم نقله فقط إذا أثبت أنه يغطي حالة غير موجودة في الاختبارات الحالية.

**و. فروع كود/تصميم تاريخية ذات فرق فريد — 8 فروع**

`codex/green-islamic-identity-plan`، `codex/pending-focus-v2-cross-path-fix`، `codex/v2.9.1-integrity-execution`، `codex/v2.9.1-release-hardening`، `codex/2.9.1-android-p1-remediation-2026-12-02`، `codex/2.9.1-integrity-followup`، `codex/2.9.1-premium-design-refinement`، `codex/2.9.1-sbom-release-manifest-hardening`.

تحتوي هذه الفروع فروقاً واسعة في التطبيق أو التخزين أو Android أو التبعيات أو الواجهة أو ملفات CI. وهي متباعدة بوضوح عن الاستقرار (من 8 إلى 164 commits ahead في المقارنات المسجلة، وبمئات commits behind في بعضها). التصنيف: حفظ كمرشحات تاريخية/تجريبية؛ لا دمج كامل. إذا عاد أي تغيير منها، فيكون cherry-pick محدوداً بعد مراجعة الوظيفة واختبارها على القاعدة الحالية.

**ز. ملف معالجة تبعيات قديم — فرع واحد**

`codex/2026-12-06-dependency-audit-remediation`: 13 ahead / 3 behind، ويضم وثيقتي تدقيق منفصلتين إلى جانب مولّد Backup واختباراته وملف Checklist متعدد النوافذ. هناك تداخل مع مسار #72/#73، لكن لا تُعد كل محتوياته مستوعبة لمجرد وجود هذا التداخل. يُحفظ سبب التدقيق ووثائقه؛ تُقارن التغييرات التنفيذية مع #73 قبل وصف الفرع بأنه مستبدل.

**ح. تقرير تحقق عام — فرع واحد**

`public/pr35-verification-report-2026-11-29`: 61 ahead / 24 behind ويضم تقرير PR #35 إضافة إلى فرق مصدر متعدد الملفات. التصنيف: حفظ كمرجع عام/تاريخي، لا كمصدر دمج للتطبيق.

### حالة طابور PRs بعد إعادة الفحص

- **PR #73 → PR #74 → PR #78** هو المسار النشط الحالي. لا يُدمج تابع قبل أصله.
- **PR #78** مبني على رأس #74 الحالي `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`، ومقارنته معه ahead 3 / behind 0، بثلاثة ملفات فقط.
- **PR #78 CI:** Dependency Audit SUCCESS، وBuild APK SUCCESS على run [48523668877](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668877). Verify فشل في المحاولة الأولى: 577/578، بسبب اختبار Chromium `closing a real Chromium page never resumes or credits a PWA timer on the next cold start` عند `tests/multi-window-browser.test.cjs:2568`. المحاولة الثانية `run 48523668952` بدأت من جديد وهي IN_PROGRESS عند آخر فحص؛ لا تُعامل كنجاح قبل اكتمالها.
- **PR #76** أصبح بديلاً قديماً لـ#78 بسبب تغير القاعدة؛ لا يُدمج. يبقى مفتوحاً حتى قرار المالك بإغلاقه دون دمج بعد حفظ المرجع.
- **PR #72** رأسه أصل مباشر لـ#73: مقارنة #72 إلى #73 هي ahead 1 / behind 0. إصلاح XML والاختبار موجودان في سلسلة #73؛ لا حاجة لدمج #72 منفرداً. يبقى إغلاقه بقرار المالك.
- **PR #62** متباعد عن #73 (7 ahead / 18 behind في الاتجاه المقارن)، لذا لا نسجل أن كل مضمونه مستوعب. تبقى وثائقه/فروقه الفريدة محفوظة حتى المقارنة التفصيلية.
- **PR #77** رأسه بعد تحديث سجل الفروع `4fdad682668970fd63ee8baf0d353b1f45187c83`. Verify وBuild أعيدا التشغيل على الرأس الجديد وهما IN_PROGRESS عند آخر فحص. لا توجد Review مستقلة مسجلة، ولا يوجد Dependency Audit workflow ضمن تشغيل #77؛ والميثاق مقترح لا نافذ قبل اعتماده ودمجه.

### ما تغيّر في سجل الجرد

تم تحديث `docs/BRANCH-REGISTER-2026-12-10.csv` ليحتوي 94 صفاً برؤوس GitHub الحالية، وحقول مقارنة الفروع غير المرتبطة مع SHA فرع الاستقرار، وقرار/دليل/إجراء لكل صف. حالات الفروع ذات PR مدمج أو مغلق دون دمج أصبحت منفصلة عن حالة الفرع الذي لا يملك PR أصلاً. لا توجد عمليات حذف فروع أو إغلاق PRs أو دمج.

### الخطوة التالية ذات الأولوية

فحص التغيير الاختباري الوحيد في `codex/daily-2026-11-28-reset-harness-fix` مقابل `tests/regression.test.cjs` الحالي، ثم قرار الاحتفاظ به أو أرشفته بناءً على فرق ملموس. لا يُنقل أي كود قبل إثبات أن الحالة غير مغطاة حالياً.


## 11. إغلاق متابعة CI بعد إعادة المحاولة — 10 ديسمبر 2026

### PR #78 — الرأس `7975dfe6c40021d80ac9ef27d9f0818984d877a5`

- Dependency Audit: **SUCCESS** — run [48523668944](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668944).
- Build APK: **SUCCESS** — run [48523668877](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668877).
- Verify: المحاولة الأولى أخفقت في اختبار إغلاق صفحة Chromium والبدء البارد للمؤقت (577/578). أُعيد تشغيل الوظيفة؛ **المحاولة الثانية SUCCESS: 578/578، 0 failed، 0 skipped** — run [48523668952](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668952)، attempt 2.
- هذه النتيجة تخص الرأس #78 الدقيق فقط. لا تُغلق بوابات اختبار الجهاز الفعلي أو مراجعة التصميم أو الدمج.

### PR #77 — رأس الحوكمة `8ee191ee5bed2d968176643c8271c8cc38d24f91` قبل هذا التحديث

- Verify: **SUCCESS** — run [48524532962](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48524532962).
- Build APK: **IN_PROGRESS** عند آخر فحص — run [48524532975](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48524532975).
- لا توجد GitHub Review مستقلة على PR #77. ولم يظهر Dependency Audit ضمن مجموعة workflows لهذا الطلب.
- PR #77 ما زال حوكمة مقترحة، Ready for review وغير مدمج. أي commit توثيقي جديد على هذا الفرع يغيّر الرأس ويستلزم إعادة ربط CI بالرأس الجديد.

### القرار

لا دمج ولا إغلاق ولا حذف في هذا التحديث. يبقى PR #78 ضمن سلسلة #73 → #74 → #78، ويبقى PR #76 مستبدلاً بانتظار قرار مالك المستودع بإغلاقه دون دمج. وتبقى نتائج #77 منفصلة عن نتائج مرشح التطبيق.


## 12. حسم فحص فرع Reset Harness وتحديث رأس الحوكمة — 10 ديسمبر 2026

### نتيجة فحص أصغر فرع غير مرتبط

الفرع: `codex/daily-2026-11-28-reset-harness-fix`، الرأس `03891defb52c8aefd52d5417de7eb6c77d8c83ef`.

- المقارنة مع فرع الاستقرار: 2 ahead / 66 behind؛ التغييرات ملف سجل تقدم و**سطر واحد** داخل `tests/regression.test.cjs`.
- السطر المختلف يضيف `extractFunction('_resetSecondaryStorageTracking')` إلى قائمة وظائف الإنتاج التي يحملها `resetAllHarness`.
- Blob الاختبار على الاستقرار وPR #73 متطابق: `9f33d9cb476533b474c784b75f0f11b48ea86e00`.
- PR #73 على الرأس `fb062506a26f72090ade1f9de78f98a73aff7103` نجح في Verify **565/565** — run [48499025403](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48499025403)، كما نجح Dependency Audit [48499025364](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48499025364) وBuild APK [48499025369](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48499025369).
- هذا الفرع لا يضيف اختباراً جديداً؛ بل يغير تركيب harness. لم يظهر فشل لهذا المسار في مجموعة التحقق الحالية، لذلك **لم أنقل السطر**. التصنيف في CSV: `PARKED_RESET_HARNESS_DELTA_NOT_REQUIRED_BY_CURRENT_CI`.
- يعاد فتح هذا المسار فقط عند إعادة إنتاج ReferenceError أو فشل Reset موثق على الرأس الحالي، لا لمجرد وجود فرع قديم.

### تحديث حالات PRs بعد آخر إعادة تحقق

- PR #78، Head `7975dfe6c40021d80ac9ef27d9f0818984d877a5`: Audit SUCCESS، Build SUCCESS، وVerify نجح في attempt 2 بنتيجة **578/578، 0 failed، 0 skipped** — run [48523668952](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668952). أخفقت المحاولة الأولى 577/578، لكن لا تنسب نتيجة المحاولة الأولى إلى الوضع النهائي بعد نجاح الثانية.
- PR #73، Head `fb062506a26f72090ade1f9de78f98a73aff7103`: Verify وAudit وBuild جميعها SUCCESS على هذا الرأس، وVerify 565/565. لا تزال المراجعة البشرية المستقلة وتفويض الدمج مطلوبين.
- PR #77 بعد تحديث سجل الفروع: Head `5b3fad93d9efde7f85a48fd42e8b8161b81a3a39`، OPEN / Ready / NOT MERGED. لا توجد مراجعة مستقلة؛ ولم تظهر Runs أو Status checks على SHA هذا عند آخر فحص. نتائج Verify السابقة على رأس أقدم لا تُنسب إليه. أي نتيجة جديدة يجب ربطها بهذا الرأس أو رأس أحدث صراحةً.

### النتيجة النهائية لخطوة الفرز

- أعيد بناء سجل الجرد لجميع الفروع الـ94 وربط كل رأس بحالة PR دقيقة: مفتوح، مدمج، مغلق دون دمج، أو بلا PR.
- الفروع الـ23 التي لا تملك PR كرأس صنفت بأدلة compare مع الاستقرار؛ 4 منها بلا فرق فريد، والبقية محفوظة كأدلة/وثائق/تجارب أو مرشحات كود تحتاج مراجعة منفصلة.
- لا دمج، ولا إغلاق PR، ولا حذف فرع، ولا تغيير حماية أو إصدار خلال هذه الخطوة.
- الخطوة التالية: إذا أريد استكمال تنظيف الطابور، فابدأ بمراجعة الفروق الفريدة لفروع الكود التاريخية واحداً واحداً، مع تقديم فروع سلامة البيانات والتخزين على التصميم والوثائق الثانوية.


### إصلاح سلامة مؤقت PWA المضاف إلى #78

اكتُشف أن cold-start كان يوقف السجل الذي يقول `running=true` لكنه قد لا يرفع `clockAdjusted` إذا لم تُنفذ `pagehide`. أصلح المرشح #78 ذلك: يسجل الفاصل غير الموثوق كـ`clockAdjusted=true`، مع استثناء `nativeRestorePending` حتى يتحقق Android من boot identity والمرساة. أضيف اختبار وحدة واختبار متعدد النوافذ لتثبيت القاعدة. نتائج CI على الرأس الجديد ما زالت قيد التنفيذ، ولا تنسب نتائج الرؤوس السابقة إليه.


## 13. تحديث PR #78 بعد إضافة تعديل سلوك المؤقت — 10 ديسمبر 2026

### هوية الرأس الحالية

- PR #78 لا يزال OPEN / Ready / NOT MERGED.
- الرأس الحالي: `0e6287df14343fced1b64c6dadbf44cd0c434e96`.
- القاعدة: PR #74 عند `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`.
- المقارنة: ahead 6 / behind 0، والملفات المتغيرة خمسة: `index.html`, `package.json`, `tests/focus-timer-clock.test.cjs`, `tests/multi-window-browser.test.cjs`, `tests/ui-visual-refresh.test.cjs`.

### الفرق عن رأس PR #78 السابق

أضيف إلى `index.html` منطق يضبط `clockAdjusted` على cold start لجزء PWA غير المغلق، مع استثناء جلسة Android الأصلية حتى إتمام التحقق من مرساة الإقلاع. أضيفت اختبارات مقابلة في ملفات الساعة ومتصفح النوافذ. هذا تغيير سلوكي لمسار موثوقية المؤقت، وليس CSS فقط؛ لذلك يجب أن يخضع لمراجعة سلامة البيانات والمؤقت.

الرأس السابق `7975dfe6c40021d80ac9ef27d9f0818984d877a5` كان قد نجح لاحقاً في attempt 2: Verify 578/578، Audit SUCCESS، Build SUCCESS. تلك النتائج **لا تنطبق** على الرأس الجديد بعد إضافة منطق المؤقت والاختبارات.

### CI على الرأس الحالي `0e6287d...`

- Dependency Audit: **SUCCESS** — run [48524757102](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48524757102).
- Verify: **FAIL**, 577/579، 2 failed، 0 skipped — run [48524756284](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48524756284).
  1. اختبار `PWA visibility, pagehide, pageshow and failed pagehide persistence never resume or credit an untrusted interval` فشل عند `tests/multi-window-browser.test.cjs:2432`: كانت `clockAdjusted=false` بينما التوقع `true` بعد cold start عندما فشل حفظ `pagehide`.
  2. اختبار `a real second Chromium window waits for a pending V2 journal and recovers it once after owner release` انتهى بمهلة 10 ثوانٍ عند `tests/multi-window-browser.test.cjs:3074`.
- Build APK: **FAIL** — run [48524756295](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48524756295). توقفت الوظيفة عند خطوة Run regression tests، ولم تصل إلى Gradle؛ لا يُسجل هذا كفشل Gradle مستقل.

### القرار

`BLOCKED`: لا تُخفف assertions ولا تحذف اختبار النوافذ، ولا تعتبر PR #78 جاهزاً للمراجعة/الدمج بعد هذا الدفع. يجب أولاً تصحيح مسار cold-start trust على نحو يحافظ على استثناء native clock، والتحقق من انتظار واسترداد Web Lock في الاختبار متعدد النوافذ، ثم إعادة Verify/Audit/Build على SHA نهائي واحد. لا دمج ولا إغلاق PR #76 ولا إصدار في هذه الخطوة.
