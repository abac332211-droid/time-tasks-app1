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
| [#78](https://github.com/abac332211-droid/time-tasks-app1/pull/78) | OPEN / Ready / not merged | `codex/2.9.1-cap8-exact-alarm-fix` | `7975dfe6c40021d80ac9ef27d9f0818984d877a5` | Verify قيد التنفيذ؛ Audit نجاح؛ Build قيد التنفيذ على الرأس الدقيق | **FRESH_BASE**: #78 مبني مباشرة على رأس #74 الحالي `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`؛ compare ahead 3 / behind 0؛ CI الجديد قيد التنفيذ |

### معالجة تباعد PR #76 واستبداله بـ#78

أظهرت مقارنة GitHub:
- القاعدة السابقة المسجلة لـ#76: `af5d587199e5947ecd81740d2aa2e12a055c98cc`.
- رأس قاعدة #74 الحالي: `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4`.
- تقدمت القاعدة 3 commits، وكلها تغييرات Workflow في `.github/workflows/`.
- مقارنة الرأسين الحالية تُظهر تفرعاً (`ahead_by=6`, `behind_by=3`).

لذلك لم نعد نستخدم #76 مرشحاً للدمج. أُنشئ PR #78 فوق رأس #74 الحالي، وأعيد نقل طبقة التصميم فقط. المقارنة الجديدة: ahead 3 / behind 0، والفرق 3 ملفات فقط (`index.html`, `package.json`, `tests/ui-visual-refresh.test.cjs`). نتائج #76 تظل تاريخية ولا تُنسب إلى #78.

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

الرأس: `7975dfe6c40021d80ac9ef27d9f0818984d877a5`.
- Dependency Audit: SUCCESS — run [48523668944](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668944).
- Verify: IN_PROGRESS — run [48523668952](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668952).
- Build: IN_PROGRESS — run [48523668877](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48523668877).
- لا تنقل نتائج #76 السابقة إلى #78؛ انتظر النتائج النهائية المرتبطة بهذا الرأس.
