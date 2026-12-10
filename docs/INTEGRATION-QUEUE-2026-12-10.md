# طابور الدمج — لقطة تشغيلية 10 ديسمبر 2026

**المرجع:** GitHub REST مباشرة، وليس سجلاً من الذاكرة.  
**المنطقة الزمنية:** Asia/Aden (UTC+03:00).  
**الحالة:** لقطة مؤرخة؛ أعد التحقق من GitHub قبل أي دمج أو إغلاق أو حذف.

## 1. الأرقام الفعلية للمستودع

| المقياس | العدد |
|---|---:|
| الفروع الحالية | **94** |
| طلبات الدمج التي فُحص تاريخها | **71** |
| طلبات مفتوحة حالياً | **15** |
| طلبات مدموجة تاريخياً | **19** |
| طلبات مغلقة دون دمج | **37** |
| فروع ظهرت كرأس لطلب دمج واحد على الأقل | **70** |
| فروع استُخدمت كقاعدة فقط ولم تظهر كرأس PR | **2** |
| فروع لا تظهر كرأس أو قاعدة لأي PR مسترجع | **22** |

**قاعدة تصنيف مهمة:** «لا يوجد PR مفتوح» لا يعني أن الفرع مهجور؛ فقد يكون مدموجاً أو مغلقاً دون دمج أو مستخدماً قاعدة لطلب آخر. الـCSV يميز هذه الحالات في أعمدة منفصلة. الفروع غير المشار إليها بأي PR توضع في مراجعة أثر/قضية، ولا تُحذف تلقائياً.

## 2. خط الإصدار الحالي — ترتيب إلزامي

```text
PR #73  ترقية Capacitor 8 + إغلاق Dependency Audit
  |
  v
PR #74  Android Exact Alarm / جدولة الإشعارات
  |
  v
PR #78  التصميم المرئي + حماية مؤقت PWA في cold-start
```

لا يدمج أي تابع قبل أصله. لا تُنقل نتائج CI من رأس إلى رأس آخر، ولا يُقبل تابع بعد تغير قاعدته إلا بعد مقارنة جديدة وفحوص جديدة.

| PR | القاعدة | الرأس الحالي | CI على الرأس | الحالة/الخطوة التالية |
|---|---|---|---|---|
| [#73](https://github.com/abac332211-droid/time-tasks-app1/pull/73) | `codex/v2.9.1-stability` | `fb062506a26f72090ade1f9de78f98a73aff7103` | Verify **565/565**؛ Audit SUCCESS / صفر ثغرات؛ Build SUCCESS — runs 48499025403 / 48499025364 / 48499025369 | جاهز تقنياً للمراجعة؛ لا توجد موافقة مستقلة APPROVED |
| [#74](https://github.com/abac332211-droid/time-tasks-app1/pull/74) | رأس #73 `fb062506...` | `cb502a4c8a5d87a7e0eb1c486098f3f999fc76a4` | Verify **574/574**؛ Audit SUCCESS؛ Build SUCCESS وفحص Manifest — runs 48510274616 / 48510274436 / 48510274366 | ينتظر #73؛ لا توجد موافقة مستقلة APPROVED |
| [#78](https://github.com/abac332211-droid/time-tasks-app1/pull/78) | رأس #74 `cb502a4...` | `7b6b8de6737f184ed67489e7158c4fda0d7bf0b9` | Verify **579/579**؛ Audit SUCCESS؛ Build SUCCESS — runs 48525538580 / 48525538500 / 48525538464 | ahead 8 / behind 0؛ ينتظر #73 ثم #74؛ لا توجد موافقة مستقلة APPROVED |

### تفاصيل PR #78 على رأسه الدقيق

- GitHub compare مع رأس #74: **8 commits ahead / 0 behind**، وmerge-base يطابق قاعدة #74 الحالية.
- التغيير محصور في خمسة ملفات: `index.html`, `package.json`, `tests/focus-timer-clock.test.cjs`, `tests/multi-window-browser.test.cjs`, `tests/ui-visual-refresh.test.cjs`.
- Verify: **579 passed / 0 failed / 0 skipped**.
- Dependency Audit: SUCCESS.
- Gradle: **BUILD SUCCESSFUL in 1m 57s**.
- فحص Manifest المدمج أثبت `POST_NOTIFICATIONS` و`SCHEDULE_EXACT_ALARM`.
- Artifact ID: `16395371221`; size `5,976,143` bytes؛ SHA-256 للأرشيف `d4c24959c9c943e60ad37b84ace57e5856209a5ec4e9295efaa016b057a276e9`.
- Package `com.abac332211.timetasks.debug`; `versionName=2.9.0-debug`; `versionCode=2009000`; compile SDK 36.
- سجل البناء يذكر `payload bridge not installed`: APK تجريبي Debug فقط، ولا يثبت تنفيذ Backup/Restore.

### تفاصيل PR #77 — حوكمة الدمج

- رأسه: `21e4a98c2a65dd65ace135fd9f2426075b73fd7b`؛ قاعدة `main` عند `960d5286c70f8590feddfcf5cbd107de695970d5`.
- Verify **19/19**, 0 failed — run [48525314457](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48525314457).
- Build APK SUCCESS — run [48525314455](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48525314455).
- الطلب توثيقي فقط؛ لا يغيّر RuleSet ولا يغلق طلبات أخرى. لا توجد مراجعة مستقلة APPROVED.

### الفروع/الطلبات المستبدلة في مسار الإصدار

| PR | الحالة | السبب | الإجراء |
|---|---|---|---|
| [#76](https://github.com/abac332211-droid/time-tasks-app1/pull/76) | OPEN؛ مستبدل بقاعدة قديمة | رأسه مبني على قاعدة #74 أقدم؛ أُعيد نقل التصميم إلى #78 على قاعدة #74 الحالية | لا يدمج. يبقى مفتوحاً حتى قرار المالك بإغلاقه دون دمج بعد تثبيت المرجع |
| [#75](https://github.com/abac332211-droid/time-tasks-app1/pull/75) | CLOSED / NOT MERGED | استبدله #76 ثم المسار الحالي #78 | محفوظ كتاريخ؛ لا يُعاد فتحه |
| [#72](https://github.com/abac332211-droid/time-tasks-app1/pull/72) | OPEN؛ مستبدل بـ#73 | إصلاح Backup XML أُعيد تضمينه في #73 مع علاج التبعيات | لا يدمج منفرداً؛ إغلاقه ينتظر قرار المالك |
| [#62](https://github.com/abac332211-droid/time-tasks-app1/pull/62) | OPEN / Draft؛ مستبدل بـ#73 | ترقية التبعيات أعيد تطبيقها على رأس #72 الحالي ضمن #73؛ توجد أجزاء/وثائق قديمة يجب حفظها | لا يدمج منفرداً؛ راجع الفروق الفريدة قبل قرار الإغلاق |

## 3. بقية الطلبات المفتوحة — قرار كل طلب

| PR | الحالة | المعالجة |
|---|---|---|
| [#64](https://github.com/abac332211-droid/time-tasks-app1/pull/64) | OPEN / Draft؛ BLOCKED Gate 1A | قرارات بروتوكول وJournal غير محسومة؛ Gate 1B لا يبدأ قبل اعتماد قرارات Gate 1A |
| [#63](https://github.com/abac332211-droid/time-tasks-app1/pull/63) | OPEN / Draft؛ توثيق | قارن محتواه بمستندات #64 وIssues #65–#70؛ لا دمج تلقائي |
| [#61](https://github.com/abac332211-droid/time-tasks-app1/pull/61) | OPEN / Draft؛ سلسلة قديمة | قارن package-lock والاختبارات مع #73؛ لا تدمج سلسلة قديمة على رأس الاستقرار |
| [#59](https://github.com/abac332211-droid/time-tasks-app1/pull/59) | OPEN / Draft؛ مرشح قديم | تحقق من عدم وجود تغيير فريد خارج إصلاح #72/#73 |
| [#48](https://github.com/abac332211-droid/time-tasks-app1/pull/48) | OPEN / Draft؛ وثائق | حدّثه أو استبدله بهذا الطابور بعد مقارنة محتواه |
| [#45](https://github.com/abac332211-droid/time-tasks-app1/pull/45) | OPEN / Draft؛ مؤجل | خارطة مستقبلية خارج نطاق 2.9.1 |
| [#41](https://github.com/abac332211-droid/time-tasks-app1/pull/41) | OPEN / Draft؛ حوكمة قديمة | لا تفترض أن مقترحات الحماية طبقت؛ قارنها بـ#77 |
| [#4](https://github.com/abac332211-droid/time-tasks-app1/pull/4) | OPEN / Draft؛ مرجع بصري | لا يدمج؛ احفظه كتاريخ تصميمي |

## 4. وضع الحماية الفعلي — ليس المقترح

الفحص المباشر في 10 ديسمبر 2026:
- RuleSet `Protect-main` رقم `27728312` نشط.
- الموافقات المستقلة المطلوبة: **0**.
- الفحوص المطلوبة: `build` و`verify`.
- `strict_required_status_checks_policy=false`.
- `dismiss_stale_reviews_on_push=false`.
- `require_last_push_approval=false`.
- طريقة الدمج: `squash` فقط.
- `main`: `960d5286c70f8590feddfcf5cbd107de695970d5`, protected=true.
- `codex/v2.9.1-stability`: `b8df8c4740b375fb1424b2820868304f64d9502d`, protected=false.

PR #77 يوثق مقترحات تحسين هذه الحماية ولا يطبقها. لا تعتبر أي قاعدة نافذة حتى يُفحص RuleSet بعد التغيير.

## 5. تصنيف جميع الفروع

يعتمد سجل CSV الحالي على واجهة GitHub `pulls?state=all` وعلى قائمة الفروع:
- 70 فرعاً ظهرت كرأس PR.
- 2 فرعان ظهرا كقاعدة PR فقط.
- 22 فرعاً لا يظهر لها ارتباط كرأس أو قاعدة لأي PR مسترجع.
- 19 PR مدموجاً تاريخياً: فروعها ليست مهجورة؛ تُصنف MERGED_HISTORY ويُتحقق من وجود الدمج في الهدف قبل أي تنظيف.
- 37 PR مغلقاً دون دمج: لا تفترض أن فروقها انتقلت؛ راجع diff وتاريخ الاستبدال قبل أرشفتها أو حذف الفروع.
- 15 PR مفتوحاً: لكل منها حالة وقرار في الطابور أو في CSV.

لا يوجد حذف تلقائي. وجود فرع غير محمي ليس مبرراً لحذفه. والفروع التي استُخدمت كقواعد لا تُحذف طالما يعتمد عليها تابع مفتوح.

## 6. أولويات التنفيذ الواقعية

1. الحصول على مراجعة مستقلة `APPROVED` على الرأس الدقيق لـ#73، ثم تفويض مالك منفصل لدمجه في فرع الاستقرار.
2. بعد دمج #73، تحديث قاعدة #74 إلى رأس الاستقرار الجديد وإعادة Verify/Audit/Build؛ لا تُنسب نتائج #74 الحالية إلى رأس بعد التحديث.
3. بعد دمج #74، تحديث قاعدة #78 وإعادة مقارنة الفرق وإعادة كل الفحوص؛ لا تُنسب نتائج #78 الحالية إلى رأس بعد التحديث.
4. بعد اعتماد #78، حسم إغلاق #76 دون دمج، ثم #72/#62 بعد التأكد من حفظ الفروق الفريدة.
5. فرز 22 فرعاً غير مشار إليها بأي PR أو قاعدة PR على دفعات صغيرة. لا حذف قبل فحص آخر commit والفرق والتبعيات.
6. مراجعة الفروع ذات PR مدموج تاريخياً؛ الحذف اختياري بعد التأكد من عدم وجود تابع أو مرجع تشغيلي.
7. إبقاء Restore Lab منفصلاً؛ Gate 1A غير معتمدة وGate 1B BLOCKED.

## 7. ما لم يحدث

- لا دمج لأي PR في هذه اللقطة.
- لم يتغير `main` أو `codex/v2.9.1-stability`.
- لم تُغلق طلبات #72 أو #62 أو #76.
- لم يُحذف أي فرع.
- لم تُغيّر Rulesets أو Branch Protection.
- لا إصدار ولا توقيع إنتاج.


## 8. مراجعة الفروع الـ22 غير المرتبطة بأي PR كرأس أو قاعدة

قورنت هذه الفروع مباشرة مع `codex/v2.9.1-stability` عند SHA `b8df8c4740b375fb1424b2820868304f64d9502d`. النتيجة ليست حكماً بحذف الفرع؛ إنها تصنيف فرق العمل ومصدر التغيير.

| الفرع | Ahead / Behind | الفرق المميز | القرار التشغيلي |
|---|---:|---|---|
| `@Thinking` | 5 / 113 | سجل مراجعة PR #27 | حفظ دليل مراجعة تاريخي |
| `codex/daily-2026-11-28-reset-harness-fix` | 2 / 66 | يوميات + سطر في regression harness يحاول استخراج `_resetSecondaryStorageTracking` غير الموجود في `index.html` | **لا يُنقل**؛ محاولة harness غير صالحة، تحفظ تاريخياً فقط |
| `codex/daily-2026-12-08-progress` | 1 / 2 | سجل تقدم | حفظ تاريخي |
| `codex/daily-2026-12-09-gate1a-history` | 1 / 2 | سجل Gate 1A | حفظ ضمن تاريخ Restore Lab، لا موافقة Gate |
| `codex/future-product-ideas` | 1 / 24 | وثيقة أفكار مستقبلية | backlog منفصل |
| `codex/green-islamic-identity-plan` | 8 / 718 | خطة هوية + index | مرجع تصميم؛ لا نقل فرع كامل |
| `codex/p2-focus-clock-guard` | 0 / 740 | لا فرق | ancestor بلا تغييرات فريدة |
| `codex/pending-focus-commit-integrated-v1` | 0 / 198 | لا فرق | ancestor بلا تغييرات فريدة |
| `codex/pending-focus-commit-v1` | 0 / 221 | لا فرق | ancestor بلا تغييرات فريدة |
| `codex/pending-focus-v2-cross-path-fix` | 10 / 160 | index + 6 ملفات اختبارات + workflows | مراجعة حواجز التكامل واستخلاص ما ينقص فقط |
| `codex/pomodoro-integrity-phase1-locking` | 0 / 412 | لا فرق | ancestor بلا تغييرات فريدة |
| `codex/tmp-source-archive-2026-12-07` | 5 / 2 | أربع وثائق Backup/Restore | حفظ مصدر PR #64؛ لا PR منفصل |
| `codex/v2.9.1-integrity-execution` | 12 / 674 | index/package واختبارات نزاهة وتخزين | مرشح مراجعة انتقائية، لا دمج كامل |
| `codex/2.9.1-android-p1-remediation-2026-12-02` | 18 / 1012 | ملفات Android/CI/Release كثيرة | مرشح Android قديم؛ استخلاص بوابات محددة فقط |
| `codex/2.9.1-integrity-followup` | 21 / 41 | مؤقت/تخزين/اختبارات وCI | مقارنة الفجوات مع #78 قبل أي نقل |
| `codex/2.9.1-premium-design-refinement` | 164 / 24 | UI وCI وAndroid وdocs | أرشيف تصميم واسع؛ لا دمج كامل |
| `codex/2.9.1-sbom-release-manifest-hardening` | 14 / 1012 | SBOM/Release workflows وmanifest | مراجعة SBOM وrelease gates منفصلة |
| `codex/2026-12-06-dependency-audit-remediation` | 13 / 3 | تقارير audit + backup script/tests | حفظ تقارير audit؛ مقارنة التغييرات الفريدة مع #73 |
| `codex/2026-12-07-restore-lab-isolated` | 2 / 2 | workflow وZIP/SHA وlockfile | حفظ محاولة preflight الفاشلة؛ ليست Gate 1B |
| `docs/open-mind-task-management-spec` | 1 / 679 | مواصفات مستقبلية | وثيقة منتج مستقلة |
| `docs/project-governance` | 2 / 1012 | Charter وCurrent State | مقارنة غير مكررة مع #77 قبل أي اعتماد |
| `public/pr35-verification-report-2026-11-29` | 61 / 24 | تقرير PR #35 مع فروق مصدر قديمة | حفظ التقرير كدليل؛ لا دمج فرع التطبيق |

**نتيجة الفرز:** أربعة فروع هي ancestors بلا commits فريدة قياساً إلى فرع الاستقرار، و18 فرعاً متباعدة وتحمل فروقاً فريدة. أحد الفروق الصغيرة (Reset Harness) غير صالح للنقل لأنه يستخرج اسماً غير موجود في المصدر. البقية لا تُحذف ولا تُدمج كاملة؛ تُنقل فقط التغييرات الفريدة التي تثبت مراجعتها أنها ما زالت مطلوبة وتنجح على رأس الاستقرار الحالي. تُنقل فقط التغييرات الفريدة التي تثبت مراجعتها أنها ما زالت مطلوبة وتنجح على رأس الاستقرار الحالي.



## 9. مقارنة مرشحات الفروع المتباعدة مع مرشح الإصدار الحالي #78

أعيدت المقارنة بين رأس PR #78 الحالي `7b6b8de6737f184ed67489e7158c4fda0d7bf0b9` وبين فروع غير مرتبطة ذات تغييرات جوهرية. هذه المقارنة مكملة للمقارنة مع فرع الاستقرار؛ لا تمنح حق دمج أو نقل تلقائي.

| الفرع | Ahead / Behind عن #78 | ملفات/مسارات بارزة | الإجراء |
|---|---:|---|---|
| `codex/pending-focus-v2-cross-path-fix` | 10 / 193 | index + Focus V2 + pending commit + lifecycle/recovery tests + workflows | مراجعة حواجز cross-path على مستوى التغيير؛ اقتباس الاختبارات/الحواجز غير الموجودة فقط |
| `codex/v2.9.1-integrity-execution` | 12 / 707 | index, package, critical-integrity, secondary-storage recovery, multi-window tests | مقارنة السيناريوهات مع الاختبارات الحالية؛ لا دمج للفرع القديم |
| `codex/2.9.1-android-p1-remediation-2026-12-02` | 18 / 1045 | Android/Release/SBOM workflows، manifest، native stopwatch، اختبارات كثيرة | مصدر مرجعي واسع؛ لا نقل جماعي؛ استخرج بوابة Android فريدة بعد مراجعتها |
| `codex/2.9.1-integrity-followup` | 21 / 74 | index، package/lock، Android plugin، multi-window/startup tests، workflows | مرشح salvage للحواجز والاختبارات التي لا يغطيها #78 |
| `codex/2.9.1-premium-design-refinement` | 164 / 57 | UI، service worker، Android، workflows، design docs | أرشيف تصميم وهندسة؛ لا merge كامل |
| `codex/2.9.1-sbom-release-manifest-hardening` | 14 / 1045 | SBOM وRelease workflows، manifest verifier، package/tests | مراجعة supply-chain منفصلة قبل أي اقتباس |
| `codex/2026-12-06-dependency-audit-remediation` | 13 / 36 | audit docs، backup policy generator/tests، multi-window | حفظ تقارير audit؛ مقارنة فريدة backup script/test مع #73 |
| `codex/2026-12-07-restore-lab-isolated` | 2 / 35 | Restore Lab workflow، ZIP/SHA، backup policy، package lock | محاولة preflight فاشلة؛ تحفظ كدليل فشل ولا تعتبر Gate 1B |

**قرار:** لا يُدمج أي من هذه الفروع الثمانية كاملاً. الفروع متباعدة عن #78 من 2 إلى 164 التزاماً فريداً مع behind من 35 إلى 1045؛ النقل المقبول فقط هو اقتباس محدود بعد إثبات غيابه عن #73/#74/#78 وتشغيل اختبارات حديثة على فرع العمل.

## 10. إعادة تحقق PR #77 بعد تحديث الجرد — 10 ديسمبر 2026

- Current head: `3716bc91b3c694502404e049592deef30bb246c1`; base `main` عند `960d5286c70f8590feddfcf5cbd107de695970d5`.
- Verify: **19/19 passed, 0 failed, 0 skipped** — run [48527901990](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48527901990).
- Build APK: **SUCCESS — BUILD SUCCESSFUL in 1m 14s** — run [48527902006](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48527902006).
- PR #77 remains OPEN / Ready / NOT MERGED. No independent APPROVED review is recorded. It remains a proposed documentation/process change; Rulesets were not changed.


### قرار معماري مطلوب — اعتماد جلسات V2 ذات الساعة المعدّلة

- الفرع التاريخي: `codex/pending-focus-v2-cross-path-fix`, head `6a61f932ce46a89f0ff42d9ed2f50364965bd388`; commits مهمة: `f882e775a204c39db94e7f28038ac6f38d4030fc` (توسيع عقد V2)، `f382b12190564f12330850617c11bdfe8edc9df4` (اختبارات partial trust)، `734d7cd9d5f71d5536affeb6e37b3a4fa05e1e8a` (إفصاح UI).
- الفرع يوسّع schema لقبول Stopwatch user-adjusted credit مع measured duration منفصل، وPomodoro interrupted/partial-trust مع manual credit، ويضيف dispatcher يوجه linked task sessions إلى V2 بعد migration.
- المصدر الحالي لا يحتوي `_commitTaskLinkedFocusSessionV2` ولا يقبل `clockAdjusted=true` في `_buildPendingFocusSessionFields`. واختبار `tests/pending-focus-commit.test.cjs` يقرر صراحةً أن clock-adjusted V2 linked sessions تفشل مغلقة ولا تصل لأي writer، بينما legacy tasks تبقى على V1 contract.
- لذلك هذا ليس cherry-pick آلياً. يلزم قرار مالك/ADR يحدد هل يسمح partial-trust credit أصلاً، حدود manual credit، تمثيل interrupted Pomodoro، حماية عدم زيادة الاعتماد عن الموافقة، وكيفية migration/recovery. حتى صدور القرار: **لا تنقل تغييرات الفرع**؛ احتفظ به كاقتراح تاريخي.
