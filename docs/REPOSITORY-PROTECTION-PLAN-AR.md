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
