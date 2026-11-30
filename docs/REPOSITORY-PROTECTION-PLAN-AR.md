# خطة حماية الفرع الرئيسي — TimeTasks

**الغرض:** تحويل Rule Set Protect-main من حماية شكلية إلى بوابة دمج تتطلب مراجعة مستقلة وفحوصاً مرتبطة برأس الفرع الحالي.

**الحالة:** توصية مبنية على قراءة القاعدة الفعلية بتاريخ 2026-11-30. لم تُطبّق التغييرات؛ يلزم مسؤول مستودع يملك صلاحية Administration.

## الحالة المقروءة

- Rule Set: Protect-main، ID 27728312، enforcement = active.
- نطاق التطبيق: الفرع الافتراضي.
- عدد الموافقات المطلوبة: صفر.
- رفض الموافقات القديمة بعد دفعة جديدة: معطل.
- اشتراط موافقة شخص غير صاحب آخر دفعة: معطل.
- Required checks: build وverify فقط.
- Strict status checks: معطل.
- Bypass actors: لا يوجد.

## المرحلة الأولى — تطبق بعد اعتماد مالك المستودع

1. ارفع required_approving_review_count إلى 1.
2. فعّل dismiss_stale_reviews_on_push.
3. فعّل require_last_push_approval حتى لا يعتمد صاحب آخر دفعة تغييره بنفسه.
4. فعّل strict_required_status_checks_policy.
5. أبقِ build وverify كفحوص إلزامية.
6. أبقِ required_review_thread_resolution مفعلاً، ولا تضف bypass actor.

الملف: docs/repository-rulesets/Protect-main-stage-1.json.

## المرحلة الثانية — بعد وصول Dependency Audit إلى main

ملف dependency-audit.yml موجود في مرشح PR #40 لكنه ليس ضمن الفرع الأساسي main في لقطة التدقيق. GitHub لا يضمن تشغيل Workflow أُضيف في فرع PR على نفس PR قبل وجود تعريفه في الفرع الأساسي.

التسلسل الآمن:
1. أضف ملف Workflow إلى تغيير CI الذي سيصل إلى main، وضمّنه في PR #41 أو طلب سحب موثق مناسب.
2. بعد دمجه ووصوله إلى main، تحقق من أن PR جديداً ينشر Check context باسم audit.
3. أضف audit إلى required status checks، إلى جانب build وverify.

الملف النهائي المقترح: docs/repository-rulesets/Protect-main-stage-2-after-audit-on-main.json.

لا تطبق المرحلة الثانية قبل ظهور audit على طلب سحب يستهدف main؛ وإلا قد يصبح الدمج محجوباً بفحص لم ينشره GitHub بعد.

## تحقق بعد التطبيق

- اقرأ Rule Set من جديد وتأكد أن القيم أعلاه محفوظة.
- أنشئ PR تجريبياً صغيراً وتأكد من ظهور الفحوص الثلاثة.
- جرّب أن دفع commit جديد يبطل الموافقة السابقة.
- تحقق أن مؤلف آخر دفعة لا يستطيع استيفاء شرط المراجعة بنفسه.
- لا تعتبر حماية branch مكتملة حتى تتحقق أيضاً من حماية Environment android-release ومراجعي النشر.

## حدود التنفيذ في هذه الجلسة

يمكن لاتصال GitHub المتاح قراءة قواعد Rulesets وبياناتها، لكنه لا يوفر عملية تعديل Ruleset أو branch protection بصلاحية Administration. لذلك أُرفقت ملفات السياسة المقترحة ولم تتغير الإعدادات الحية.


### نتيجة تدقيق الشجرة القديمة على main بتاريخ 2026-11-30

على رأس PR #41 `4f403376...` أنتجت خطوة التدقيق تقريراً فعلياً بعد توليد lock مؤقت:
- 5 ثغرات: 1 حرجة، 1 عالية، 3 متوسطة.
- أبرز الحزم: `@capacitor/cli 6.2.4`، و`tar 6.2.1`، و`glob 9.3.5`، و`minimatch 8.0.7`، و`rimraf 4.4.1`.
- Artifact التقرير والقفل والبصمة: [15352910594](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/46365833220/artifacts/15352910594)، digest `sha256:ecefc63a144bba8e8cc58328e8d2be040dead354d2a73dd94a6696e8b37c22f1`.

أنشئ PR #43 لترقية حزمة Capacitor معاً إلى 8.6.3 وتثبيت الحزم الانتقالية التي ظهر فيها الخطر. تدقيقه على الشجرة المرشحة عاد بصفر ثغرات، لكنه يجب أن يظل منفصلاً حتى نجاح build على JDK 21 ومراجعة القفل وتثبيته في المستودع. لذلك لا تطبق المرحلة الثانية من حماية `main` قبل دمج علاج الاعتماديات المعتمد ثم نجاح تدقيق `main` نفسه.
