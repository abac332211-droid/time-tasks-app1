# طابور الدمج — لقطة تشغيلية 10 ديسمبر 2026

**المرجع:** GitHub REST مباشرة، وليس سجلاً من الذاكرة.  
**المنطقة الزمنية:** Asia/Aden (UTC+03:00).  
**الحالة:** لقطة مؤرخة؛ أعد التحقق من GitHub قبل أي دمج أو إغلاق أو حذف.  
**السجلات المرتبطة:** [جرد الفروع](BRANCH-REGISTER-2026-12-10.csv) · [سجل العمل التشغيلي](INTEGRATION-WORK-REGISTER-2026-12-10.md) · [الميثاق](INTEGRATION-GOVERNANCE.md)

## 1. الأرقام الفعلية للمستودع

| المقياس | العدد |
|---|---:|
| الفروع الحالية | **94** |
| طلبات الدمج التي فُحص تاريخها | **71** |
| طلبات مفتوحة حالياً | **8** |
| طلبات مدموجة تاريخياً | **19** |
| طلبات مغلقة دون دمج | **44** |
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

- **الرأس الذي فُحص قبل تحديث هذا السجل:** `455acab8b76adb3f53ebee909fb633c621b6e004`؛ والقاعدة `main` عند `960d5286c70f8590feddfcf5cbd107de695970d5`.
- أضيف [سجل العمل التشغيلي](INTEGRATION-WORK-REGISTER-2026-12-10.md) لفصل حقول العمل والمسؤولية والاعتماديات والمراجعة عن جرد refs ذي الأعمدة الـ14. أُعيد تعريف §3 في الميثاق بحيث يصبح CSV جرداً ثابتاً، والسجل التشغيلي مرجع بيانات المسارات المفتوحة والفروع Parked.
- **تحقق تاريخي على الرأس السابق فقط:** Verify [48553146528](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48553146528): 19/19؛ Build [48553146673](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48553146673): Gradle BUILD SUCCESSFUL، artifact `16408611789`.
- سجلا التشغيلين أعلاه نفذا checkout لـ`refs/remotes/pull/77/merge`، وطبعا HEAD اصطناعياً `d122f7a` لدمج `455acab8...` في `960d5286...`. هما دليل synthetic-merge فقط، وليس فحصاً لفرع الرأس منفرداً.
- **بعد إضافة سجل العمل وتعديل §3:** تغير رأس PR #77؛ نتائج 48553146528 و48553146673 لا تُنسب إلى الرأس الجديد. تنتظر فحوص GitHub الجديدة على الرأس/مرشح الدمج المحدث.
- لا يوجد Dependency Audit run مثبت لهذا PR؛ لا يوجد تعديل dependency manifests ضمن النطاق.
- لا توجد مراجعة مستقلة `APPROVED`. المراجعات/التعليقات الحالية من كاتب PR لا تحقق شرط الاستقلال.
- RuleSet `Protect-main` لا يشترط حالياً موافقة مستقلة (`required_approving_review_count=0`)؛ الشرط في الميثاق يظل يدوياً حتى قرار منفصل وتحقق تقني لاحق.
- PR #77 لا يغير RuleSet ولا يدمج أو يغلق أي PR آخر.

### الفروع/الطلبات المستبدلة في مسار الإصدار

| PR | الحالة | السبب | الإجراء |
|---|---|---|---|
| [#76](https://github.com/abac332211-droid/time-tasks-app1/pull/76) | CLOSED / NOT MERGED | استبدله #78 على قاعدة #74 الحالية، مع نقل التصميم وإضافة اختبار cold-start | أُغلق بعد نجاح #78؛ فرعه محفوظ ولا يُحذف |
| [#75](https://github.com/abac332211-droid/time-tasks-app1/pull/75) | CLOSED / NOT MERGED | استبدله #76 ثم المسار الحالي #78 | محفوظ كتاريخ؛ لا يُعاد فتحه |
| [#72](https://github.com/abac332211-droid/time-tasks-app1/pull/72) | CLOSED / NOT MERGED | سلف مباشر لـ#73؛ #73 ahead 1 / behind 0 ويحمل إصلاحه مع علاج التبعيات | أُغلق؛ الفرع محفوظ للتاريخ |
| [#62](https://github.com/abac332211-droid/time-tasks-app1/pull/62) | CLOSED / NOT MERGED | التغييرات التقنية أعيد تطبيقها في #73؛ سجل DAILY-PROGRESS الفريد محفوظ على الفرع التاريخي | أُغلق؛ لا يُحذف الفرع ولا يُدمج مستقلاً |

## 3. بقية الطلبات المفتوحة — القرار التشغيلي

التفاصيل الفردية والـSHA وCI والمراجعة والمالك والقاعدة والاعتماديات والإجراء التالي موجودة في [سجل العمل التشغيلي](INTEGRATION-WORK-REGISTER-2026-12-10.md). الملخص التالي يوضح الحالة التي تستدعي الانتباه:

| PR | الحالة | ملاحظة حية / المعالجة |
|---|---|---|
| [#73](https://github.com/abac332211-droid/time-tasks-app1/pull/73) | OPEN / Ready | CI exact-head ناجح؛ ينتظر مراجعة مستقلة حقيقية. |
| [#74](https://github.com/abac332211-droid/time-tasks-app1/pull/74) | OPEN / Ready | CI exact-head ناجح؛ P2 lifecycle test + Android device evidence. |
| [#78](https://github.com/abac332211-droid/time-tasks-app1/pull/78) | OPEN / Ready | CI exact-head ناجح؛ تصحيح وصف cold-start واختبار بصري فعلي. |
| [#77](https://github.com/abac332211-droid/time-tasks-app1/pull/77) | OPEN / Ready | تحديث سجل الحوكمة؛ يجب انتظار CI جديد بعد تحديث الرأس. |
| [#64](https://github.com/abac332211-droid/time-tasks-app1/pull/64) | OPEN / Draft / BLOCKED | Base SHA المخزن يختلف عن live stability head؛ لا CI على الرأس الحالي. Gate 1A غير معتمدة. |
| [#63](https://github.com/abac332211-droid/time-tasks-app1/pull/63) | OPEN / Draft / BLOCKED | Base قديم؛ Verify/Audit/Build فشلت على الرأس الحالي؛ راجع الفرق الفريد مع #64. |
| [#48](https://github.com/abac332211-droid/time-tasks-app1/pull/48) | OPEN / Draft / PARKED | Verify وBuild نجحا على الرأس الحالي؛ لا Audit run؛ وصف الوثيقة تاريخي ويحتاج reconciliation. |
| [#41](https://github.com/abac332211-droid/time-tasks-app1/pull/41) | OPEN / Draft / BLOCKED | Base SHA المخزن أقدم من main live head؛ Verify/Build ناجحان لكن Dependency Audit فشل. |

**تنبيه:** لا تنقل نتائج CI إلى رأس جديد أو قاعدة جديدة. الفروع #41 و#63 و#64 تحتاج تحديث/مقارنة قاعدة قبل أي قرار. #48 لا يُدمج لمجرد أن Verify وBuild نجحا.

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
- 44 PR مغلقاً دون دمج: لا تفترض أن فروقها انتقلت؛ راجع diff وتاريخ الاستبدال قبل أرشفتها أو حذف الفروع.
- 8 PRs مفتوحة: #73 و#74 و#78 لمسار الإصدار، #77 للحوكمة، و#64 و#63 و#48 و#41 لمسارات مستقلة.

لا يوجد حذف تلقائي. وجود فرع غير محمي ليس مبرراً لحذفه. والفروع التي استُخدمت كقواعد لا تُحذف طالما يعتمد عليها تابع مفتوح.

## 6. أولويات التنفيذ الواقعية

1. الحصول على مراجعة مستقلة `APPROVED` على الرأس الدقيق لـ#73، ثم تفويض مالك منفصل لدمجه في فرع الاستقرار.
2. بعد دمج #73، تحديث قاعدة #74 إلى رأس الاستقرار الجديد وإعادة Verify/Audit/Build؛ لا تُنسب نتائج #74 الحالية إلى رأس بعد التحديث.
3. بعد دمج #74، تحديث قاعدة #78 وإعادة مقارنة الفرق وإعادة كل الفحوص؛ لا تُنسب نتائج #78 الحالية إلى رأس بعد التحديث.
4. اكتمل إغلاق #76 و#72 و#62 و#59 و#61 و#4 و#45 دون دمج؛ فروعها محفوظة ولا تُحذف. لا تعاود فتحها إلا لسبب جديد موثق.
5. فرز #63 و#48 و#41 واستخلاص المحتوى الفريد فقط إلى قواعد حديثة بعد المقارنة، ثم قرار دمج/إغلاق موثق لكل طلب.
6. فرز الفروع الـ22 غير المرتبطة بأي PR أو قاعدة PR على دفعات صغيرة؛ لا حذف قبل فحص آخر commit والفرق والتبعيات.
7. مراجعة الفروع ذات PR مدموج تاريخياً؛ الحذف اختياري بعد التأكد من عدم وجود تابع أو مرجع تشغيلي.
8. إبقاء Restore Lab منفصلاً؛ Gate 1A غير معتمدة وGate 1B BLOCKED.

## 7. ما لم يحدث

- لا دمج لأي PR في هذه اللقطة.
- لم يتغير `main` أو `codex/v2.9.1-stability`.
- أُغلقت #76 و#72 و#62 و#59 و#61 و#4 و#45 دون دمج، مع تعليقات disposition؛ الفروع السبعة محفوظة.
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
| `codex/2.9.1-integrity-followup` | 21 / 74 | index، package/lock، Android plugin، multi-window/startup tests، workflows | فحص الدوال الأساسية أظهر تطابق 4 مسارات مع #78؛ package قديم Cap6.2.4 وtar7 postinstall shim، فلا يُنقل كما هو |
| `codex/2.9.1-premium-design-refinement` | 164 / 57 | UI، service worker، Android، workflows، design docs | أرشيف تصميم وهندسة؛ لا merge كامل |
| `codex/2.9.1-sbom-release-manifest-hardening` | 14 / 1045 | SBOM وRelease workflows، manifest verifier، package/tests | مراجعة supply-chain منفصلة قبل أي اقتباس |
| `codex/2026-12-06-dependency-audit-remediation` | 13 / 36 | audit docs، backup policy generator/tests، multi-window | حفظ تقارير audit؛ مقارنة فريدة backup script/test مع #73 |
| `codex/2026-12-07-restore-lab-isolated` | 2 / 35 | Restore Lab workflow، ZIP/SHA، backup policy، package lock | محاولة preflight فاشلة؛ تحفظ كدليل فشل ولا تعتبر Gate 1B |

**قرار:** لا يُدمج أي من هذه الفروع الثمانية كاملاً. الفروع متباعدة عن #78 من 2 إلى 164 التزاماً فريداً مع behind من 35 إلى 1045؛ النقل المقبول فقط هو اقتباس محدود بعد إثبات غيابه عن #73/#74/#78 وتشغيل اختبارات حديثة على فرع العمل.

## 10. آخر تحقق موثق لـPR #77 قبل تحديث سجل الحوكمة — 10 ديسمبر 2026

- **Head at verification time:** `712bbdc4437f9306583d5675ecf56b1f86bd73d3`. هذا فحص تاريخي مرتبط بهذا الرأس تحديداً؛ المرجع الحي للرأس الأحدث هو صفحة PR #77.
- **Base:** `main` عند `960d5286c70f8590feddfcf5cbd107de695970d5`.
- GitHub PR state: OPEN / READY FOR REVIEW / NOT MERGED / mergeable=true.
- Verify PWA/regression: **19/19 passed, 0 failed, 0 skipped** — [run 48545585357](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48545585357).
- Android Debug build: **BUILD SUCCESSFUL** — [run 48545585444](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48545585444), artifact `16405418373`.
- لا يوجد Dependency Audit run على هذا PR؛ Workflow التدقيق غير مفعّل على PRs المستهدفة إلى `main`.
- لا توجد مراجعة مستقلة `APPROVED` على الرأس الحالي.
- PR #77 لا يدمج أي طلب آخر ولا يغلق أي فرع؛ هدفه اعتماد نظام الحوكمة وطابور الدمج.

## 11. سجل الإغلاق دون دمج — 10 ديسمبر 2026

| PR | السبب | البديل/المصير | الفرع |
|---|---|---|---|
| #76 | قاعدة دمج قديمة وطبقة مرئية مستبدلة | #78 على رأس #74 الحالي، مع تصحيح cold-start إضافي | محفوظ |
| #72 | سلف مباشر للمرشح الموحد | #73 descendants + 1 commit | محفوظ |
| #62 | مسار Cap8 قديم متوازٍ | نقلت التغييرات التقنية إلى #73؛ سجل DAILY-PROGRESS بقي على الفرع | محفوظ |
| #59 | اختبار XML ومولد backup أعيدت في #72/#73 | لا تغيير فريد مطلوب للإصدار؛ السجل التاريخي باقٍ | محفوظ |
| #61 | تحديث cross-spawn على سلسلة Cap6 | #73 lockfile يحتوي cross-spawn 7.1.2 ضمن Cap8 | محفوظ |
| #4 | تصميم بصري تاريخي | مرجع بصري استبدله التصميم المحدث في #78 | محفوظ |
| #45 | خارطة مستقبلية خارج نطاق 2.9.1 | backlog مستقل على الفرع؛ لا يُدمج في الإصدار الحالي | محفوظ |

**حصيلة الإغلاق:** 7 PRs مغلقة دون دمج، 0 فروع محذوفة، 0 PRs مدموجة بهذه العملية. الفروع تبقى متاحة للمراجعة التاريخية أو استخراج تغييرات محددة لاحقاً.


## 12. فرز عميق لفروع النزاهة والتكامل — مقارنة مباشرة مع PR #78

### 12.1 `codex/pending-focus-v2-cross-path-fix`

- SHA: `6a61f932ce46a89f0ff42d9ed2f50364965bd388`.
- مقارنة PR #78: 10 commits ahead / 193 behind، و8 مسارات متأثرة.
- `_persistedTaskCreditStateMatches` موجود في #78 **بنفس النص**؛ لا حاجة لنقله.
- `_applyTimerFinish` و`_buildPendingFocusSessionFields` مختلفان؛ الفرع القديم يفرض V2 لكل جلسة عمل مرتبطة ويمثل clock-adjusted Pomodoro كـpartial-trust مع user-adjusted credit. مسار #78 الحالي يستخدم dispatcher واعياً بالمخطط: V2 للمدخلات المؤهلة، ويحافظ على V1 للمهام القديمة التي لم تدخل V2، ولا يسمح لـV2 task بالرجوع إلى V1. اختبارات #78 تتضمن حالات migration/retry ورفض بعض جلسات clock-adjusted fail-closed.
- الفرع القديم: 32 اختباراً في `pending-focus-commit.test.cjs`؛ PR #78: 43 اختباراً. هناك أسماء اختبارات قديمة لم تعد موجودة حرفياً، لكن اختبارات أحدث تغطي حدود dispatch والمهاجرة والاسترداد.
- **القرار:** `RETAIN_HISTORICAL / DO_NOT_CHERRY_PICK`. لا ننقل سياسة partial-trust القديمة إلى الموزع الحالي قبل قرار معماري صريح واختبارات عقدية جديدة؛ وتظل التغييرات التاريخية متاحة إن أعيد النظر في عقد الجلسات.

### 12.2 `codex/2.9.1-integrity-followup`

- SHA: `40ed2b04508b1db4768afeedcf33dac0a43b3286`.
- مقارنة PR #78: 21 commits ahead / 74 behind، و14 مساراً متغيراً في مقارنة GitHub.
- تمت مطابقة الدوال `_persistedTaskCreditStateMatches` و`_readPersistedCreditOperationsForAnalytics` و`_buildPendingFocusSessionFields` و`_applyStopwatchSave` و`_applyTimerFinish`: الدوال الأربع/الخمسة موجودة في #78 بالمحتوى نفسه الذي فُحص، بما فيها التوافق مع dispatcher الحالي.
- `package.json` في هذا الفرع يستخدم Capacitor **6.2.4** وNode `20 || >=22`، و`postinstall` يشغّل `scripts/patch-capacitor-tar-default.js` لعمل interop shim خاص بـCapacitor CLI 6 مع tar 7. هذا لا يتوافق مع خط #73/#74 الحالي (Capacitor 8.6.3 وtar 8.1.3) ولا ينبغي نقله.
- مولد Android/اختبارات Playwright على هذا الفرع أقدم ومختلفة؛ نسخة #78 تتضمن تغطية أحدث، ومنها اختبارات startup وmulti-window محدثة.
- **القرار:** `RETAIN_HISTORICAL / NO WHOLE-BRANCH SALVAGE`. لا نأخذ lockfile أو postinstall shim أو مولد Android القديم. أي assertion فريد لا يُنقل إلا بعد تحديده بالاسم وإثبات غيابه من #78.

### 12.3 `codex/v2.9.1-integrity-execution`

- SHA: `98e0c663a66a8e9f7a7ce97dcf9ff3c66a706312`.
- مقارنة PR #78: 12 commits ahead / 707 behind.
- الفحص المحدود يبين أنها طبقة أقدم من محرك نزاهة V2؛ بعض الدوال التي ظهرت فيها لاحقاً غير موجودة في ذلك الرأس، ومساراتها لا تتطابق مع dispatcher/schema الحاليين.
- **القرار:** `LEGACY_REFERENCE_ONLY`. لا cherry-pick ولا merge للفرع؛ عند الحاجة يستخرج test case مستقل بعد إعادة كتابته على عقد #78 الحالي.

### 12.4 نتيجة فرز المجموعة

- لا يوجد دليل يبرر دمج أي من هذه الفروع الثلاثة كاملة.
- لا يوجد فرع سيُحذف نتيجة هذا الفحص.
- تم تمييز الكود الذي ثبت وجوده في #78 عن السلوك التاريخي الذي اختلفت سياسته.
- اختبارات PR #78 الحالية على الرأس `7b6b8de6737f184ed67489e7158c4fda0d7bf0b9` تظل المرجع الحالي: **579/579**، Audit success، وAndroid Debug build success. لا تُنسب هذه النتائج إلى الفروع الأقدم.

## 13. فروع توثيق وCI مفتوحة — نقاط الحسم

- **PR #63:** ملف فجوة Android Backup/Restore فريد (104 أسطر)؛ compare مع قاعدة الاستقرار الحالية: ahead 1 / behind 3. لا يُغلق باعتباره نسخة من #64؛ يلزم توحيد حقائقه مع Data Contract وCurrent State في #64، ثم قرار بشأن نقل الوثيقة أو الاحتفاظ بها مرجعاً.
- **PR #41:** 17 commits ahead / 1 behind main، وخمسة ملفات. يتضمن تقرير مراجعة REQUEST CHANGES لمرشح #40 القديم، وWorkflows pinned على Actions SHAs، وفحص source SHA/provenance، وDependency Audit workflow. الـAudit workflow يولّد lockfile مؤقتاً عند غياب `package-lock.json`; هذا يوفر رؤية مؤقتة لكنه ليس قفلاً قابلاً لإعادة الإنتاج مثل lockfile معتمد. لا تنقل workflows كاملة من هذا الفرع القديم إلى main دون تحديثها واختبارها على main الحالي.
- **PR #48:** 14 commits ahead / 0 behind main، ملفان فريدان. بروتوكول Android الفعلي يحدد حالات A01–A17 لكنه يصرح صراحة بأنها **NOT EXECUTED** ويرتبط بمرشح #57 القديم؛ خارطة Release الطويلة تحتوي P0/P1/P2 (Direct Boot، Doze، Release signing، SBOM، FileProvider، Backup). يُحتفظ بالبروتوكول كمصدر لاختبار #78 بعد تحديث SHA/Artifact، وتُستخرج بنود المخاطر الحالية فقط؛ لا يُدمج PR #48 كله في main كما هو.

هذه النتائج قرارات فرز فني وليست موافقة على إغلاق PRs أو حذف فروع. تظل #63 و#41 و#48 مفتوحة Draft حتى قرار مالك المستودع.


## 14. مراجعة فرع Dependency Audit التاريخي — 10 ديسمبر 2026

الفرع `codex/2026-12-06-dependency-audit-remediation` عند `85e468aed0ffc46558f118fa8c1efd90b35cbb1` يحتوي وثيقتين تاريخيتين عن Audit الأصلي عند SHA أقدم، إضافة إلى مولّد واختبار سياسة Android Backup.

المقارنة المباشرة مع PR #73:
- مولّد `scripts/configure-android-backup-policy.py`: الاختلاف البرمجي الوحيد في التقاط Android namespace؛ الفرع القديم يتوقع `namespace "..." ` فقط، بينما #73 يقبل الصيغة القديمة وصيغة Capacitor 8 `namespace = "..." `.
- اختبار `tests/android-backup-policy.test.cjs`: اختبارات الفرع القديم موجودة في #73، وأضيف في #73 اختبار مخصص لصيغة Capacitor 8.
- لذلك لا يوجد إصلاح فريد في المولّد/الاختبارات يتطلب نقلاً من هذا الفرع.
- الوثيقتان `DEPENDENCY-AUDIT-REMEDIATION-2026-12-06.md` و`DEPENDENCY-AUDIT-REMEDIATION.md` تبقيان مرجعاً تاريخياً لنتائج Audit على شجرة Capacitor 6 القديمة؛ لا تُستخدمان كدليل على حالة Audit الحالية في #73.

**Disposition:** `HISTORICAL_AUDIT_REPORTS / SOURCE_FIXES_SUPERSEDED_BY_PR73`. يبقى الفرع محفوظاً؛ لا cherry-pick ولا حذف. أي استخدام لاحق للوثائق يجب أن يذكر SHA والـRun التاريخيين ولا يخلطهما بنتائج Cap8 الحالية.

## 15. مرشح SBOM وRelease Hardening غير المرتبط — قرار حفظ وانتقاء

الفرع `codex/2.9.1-sbom-release-manifest-hardening` عند SHA `70f4b25eeced180b24f613f2abc9956825b06989` ليس PR مفتوحاً، لكنه يحمل مكونات أمنية فريدة تستحق مساراً مستقلاً بعد الإصدار التجريبي الحالي.

### مكونات فريدة مؤكدة في الفرع

1. `.github/workflows/android-supply-chain.yml`: إنشاء CycloneDX SBOM لنطاق جميع إعدادات Gradle ولنطاق `releaseRuntimeClasspath` بشكل منفصل، مع تحقق من اكتمال graph والجذر، ثم OSV scans مفصولة للـruntime ولـbuild/test مع حفظ التقارير حتى عند فشل الفحص.
2. `scripts/verify-android-merged-manifest.py`: مدقق مركزي للـMerged Manifest يتحقق من package/versionCode/minSdk/targetSdk، قائمة الأذونات المطلوبة والممنوعة، وخدمة Stopwatch وReceiver وForeground Service Special Use. PR #78 الحالي يثبت وجود إذني الإشعارات وExact Alarm في Workflow، لكنه لا يضم هذا المدقق الكامل.
3. `tests/android-supply-chain-workflow.test.cjs` و`tests/android-release-workflow.test.cjs`: اختبارات عقد الـSBOM وOSV وRelease Workflow.
4. `.github/workflows/build-release-apk.yml` و`docs/ANDROID-RELEASE-SIGNING.md`: مسار Release مقيد بـ`main` وبيئة `android-release`، مع تحقق من الشهادة والنسخة والتدقيق قبل استخدام أسرار التوقيع.

### قيود تمنع دمج الفرع كما هو

- مقارنة الفرع مع PR #78: `ahead 14 / behind 1045`؛ إنه تفرع قديم واسع الاختلاف وليس فرع متابعة قريباً.
- Workflows تشير إلى فروع مرشحين قديمة (`codex/2.9.1-release-candidate-2026-12-01` وغيرها)، ويجب تحديث شروطها وبياناتها.
- يجب التحقق من توافق Gradle plugin وCycloneDX/OSV مع شجرة Cap8 وJDK 21 الحالية، ثم إعادة توليد SBOM على رأس جديد؛ لا تُنقل نتيجة قديمة أو artifact قديم باعتباره دليلاً للمرشح الحالي.
- Release Workflow يذكر أسرار Keystore في GitHub Environment. وجود الملف لا يعني أن الأسرار موجودة أو صالحة أو أن توقيع الإنتاج مأذون؛ لم ألمس أي أسرار أو بيئة توقيع.
- لا يُسمح بتشغيل مسار التوقيع من branch أو PR غير موثوق، ولا بتوسيع trigger الخاص به إلى فروع التطوير.

### الإجراء المقترح

`P1 / SEPARATE SECURITY WORKSTREAM`: أنشئ PR مستقلاً من الرأس الحالي بعد إكمال #73/#74/#78، وانقل المدقق الكامل واختباراته أولاً، ثم SBOM/OSV مع pinned tools وexact-head provenance. يبقى Release signing مساراً منفصلاً لا يُفعل إلا بعد اعتماد سياسة التوقيع ومراجعة المالك وإعداد البيئة المحمية.

**Disposition:** `RETAIN_SECURITY_CANDIDATE / SELECTIVE_PORT_ONLY`. لا دمج كامل ولا حذف، ولا أسرار أو توقيع في هذا الفرع.
## 16. ربط فرع SBOM التاريخي بعمل متابع

أُنشئت Issue [#79 — P1 Android supply-chain hardening](https://github.com/abac332211-droid/time-tasks-app1/issues/79) وربطت بها متابعة الفرع التاريخي `codex/2.9.1-sbom-release-manifest-hardening`. بذلك لم يعد الفرع بلا Work ID.

- لا يُستكمل التنفيذ على الفرع التاريخي مباشرة؛ يُستخدم كمصدر مرجعي فقط.
- يبدأ أي تنفيذ جديد بفرع حديث من مرشح Cap8 معتمد، بعد تفويض النطاق.
- Stage A: مدقق Merged Manifest واختباراته.
- Stage B: CycloneDX SBOM / OSV / provenance.
- Release signing مستبعد، ويحتاج إذناً منفصلاً وبيئة محمية، ولا تُقرأ أو تعدّل أسرار التوقيع في هذا العمل.

## 17. قضية متابعة الفروع غير المرتبطة

أُنشئت Issue [#80 — Branch disposition audit](https://github.com/abac332211-droid/time-tasks-app1/issues/80) لتتبع الفروع الـ22 التي لا ترتبط حالياً برأس أو قاعدة PR مسترجعة. أضيف رابط Issue #80 إلى عمود الإجراء التالي في صفوف هذه الفروع داخل CSV.

- الأربع ancestors تبقى محفوظة حتى التحقق من التبعيات وقرار التنظيف.
- الفروع الـ18 المتباعدة تُراجع لاستخراج التغييرات الفريدة، لا لدمجها كحزم كاملة.
- أي فرع ثبت احتواؤه على عمل مطلوب ينتقل إلى PR/Issue مستقل على قاعدة حديثة.
- لا حذف جماعياً؛ يتطلب كل حذف موافقة محددة على اسم الفرع وSHA والتبعيات.
- فرع SBOM له متابعة تقنية أدق في Issue #79، وتظل Issue #80 سجل المصير العام للفرع.



## 18. تحديث سجل الحوكمة وسجل العمل — 10 ديسمبر 2026

- فُصلت وظيفة الملفات: CSV = جرد refs وSHA snapshot؛ Work Register = حقول المسارات المفتوحة والـ22 parked branches؛ Queue = ترتيب وأولوية القرارات.
- سجل العمل التشغيلي يحتوي ثمانية سجلات PR مفتوحة، مع إظهار القيم الناقصة بصراحة (`UNASSIGNED`, `NOT VERIFIED`, `NOT RUN`) بدلاً من الافتراض.
- أضيفت ملاحظة أن PR #41 و#63 و#64 تحمل Base SHA مختلفاً عن رأس الفرع الهدف الحي، ويجب إعادة المقارنة/التحديث قبل الدمج.
- PR #41: Dependency Audit failure على SHA `2b0f1a4...`; PR #63: Verify/Audit/Build failures على `ee679e2...`; PR #64: لا تشغيلات CI على `70872c5...`.
- PR #77: بعد تحديث سجل العمل التشغيلي و§3، تحقق CI على رأس الفرع `1c2bda88d13ddea1aaaa68d00fbb3c8015a03793`: Verify [48565589119](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48565589119) نجح **19/19**؛ Build [48565589202](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/48565589202) نجح وGradle BUILD SUCCESSFUL؛ artifact `16415340821`، ZIP SHA-256 `5120f8074feafcbe3ac00ab151c1506db9d5cebd74bba4be250a733bba8f4031`. كلا التشغيلين استخدما synthetic merge commit `9e8ad76` (فرع `1c2bda88...` في `main@960d5286...`) وليس branch-head checkout منفرداً. نتائج هذا الرأس لا تُنقل إلى أي رأس أحدث.
- لا merge، لا حذف فروع، لا تغيير RuleSet أو `main`, ولا Gate/Release approval.
