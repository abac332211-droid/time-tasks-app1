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
