# دليل اختبار TimeTasks 2.9.1 — مرشح الاستقرار

> هذه حزمة اختبار للفرع التجريبي. رقم التطبيق ما زال 2.9.0 حتى تجميد المرشح النهائي. لا تُعاملها كإصدار نهائي للتوزيع.

## قبل الاختبار

1. افتح نسخة التطبيق التي تحتوي بياناتك الحالية.
2. صدّر نسخة JSON احتياطية كاملة واحفظها خارج مساحة التطبيق.
3. لا تستخدم بياناتك المهمة لاختبارات الفشل المتعمدة؛ أنشئ بيانات اختبار منفصلة.
4. احتفظ باسم الفرع والالتزام الذي اختبرته، خصوصًا عند مقارنة APK مع نسخة Web.
5. APK Debug يستخدم معرّف الحزمة `com.abac332211.timetasks.debug` والاسم الملحق `-debug` ليُثبت بجانب تطبيق الإنتاج دون استبداله. لا تحذف تطبيق الإنتاج ولا تستعد فوق بياناته.

## 1. المهام ولوحة اليوم والبحث

- أضف مهمة بتاريخ اليوم، ومهمة بتاريخ سابق، ومهمة بتاريخ لاحق.
- تحقق من ظهورها في أقسام «اليوم» و«متأخرة» و«قادمة» دون تكرار.
- أنجز إحدى المهام وتحقق من اختفائها من مجموعات المهام المفتوحة.
- جرّب مرشح «اليوم» في صفحة المهام، ثم مرشحات المنجزة والمتأخرة والعاجلة.
- ابحث بجزء من اسم المهمة، ثم بالنوع، والأولوية، والتكرار، والوسوم، ونص عنصر في قائمة التحقق، واسم المشروع.
- تحقق من استمرار البحث دون أخطاء عند وجود وسوم أو عناصر checklist اختيارية غير مكتملة.

## 2. التكرار

استخدم مهمة اختبار أصلية وحدد تاريخ بدايتها:

- يومي: افتح التطبيق أو أعد تحميله أكثر من مرة في اليوم نفسه، وتأكد من عدم إنشاء نسخة ثانية.
- أيام العمل: تحقق من الأحد إلى الخميس، ومن عدم الإنشاء يوم الجمعة أو السبت.
- أسبوعي: تحقق من ثبات يوم الأسبوع المرتبط بتاريخ المهمة الأصلية.
- شهري: اختبر نهاية الشهر، مثل مهمة بدأت في اليوم 31، وشاهد سلوكها في شهر أقصر.
- احذف المهمة الأصلية وتأكد من أن النسخ التابعة لا تتحول إلى أصل سلسلة جديد.

## 3. المؤقت والنسخ الاحتياطي

- شغّل Stopwatch، صدّر نسخة، ثم استعدها؛ يجب أن يعود المؤقت متوقفًا مع الاحتفاظ بالوقت المتراكم.
- شغّل Pomodoro في مرحلة العمل، صدّر نسخة واستعدها؛ يجب ألا يُحتسب وقت غياب التطبيق.
- ابدأ Stopwatch وPomodoro، ثم أغلق التطبيق إغلاقًا قسريًا وافتحه مجددًا؛ يجب أن يعود كل مؤقت متوقفًا عند آخر نقطة حفظ، لا عند الوقت الحالي.
- اترك التطبيق مفتوحًا في الخلفية ثم عُد إليه دون قتل العملية؛ ينبغي أن يستمر حساب الجلسة الحية وفق سلوك المؤقت، وألا يتغير ذلك إلى استئناف تلقائي بعد تشغيل جديد.
- نقطة حفظ المؤقت الدورية كل 5 ثوانٍ؛ قد تُفقد ثوانٍ قليلة فقط بين آخر نقطة حفظ والإيقاف القسري، ولا يُضاف زمن الانقطاع بعد إعادة التشغيل.
- اختبر نسخة من Pomodoro كانت مرحلتها قد انتهت وتنتظر تأكيدًا؛ يجب أن يظهر التأكيد دون تسجيل المرحلة مرتين.
- استعد نسخة V1 قديمة لا تحتوي حقل `focusTimer` وتأكد من استمرار قبولها مع الاحتفاظ بقيمة المؤقت الموجودة على الجهاز، لا حذفها.
- لا تختبر ملفًا تالفًا على بياناتك الأساسية. استخدم نسخة اختبار منفصلة.

## 4. الاستعادة والتراجع

- أنشئ بيانات اختبار مميزة قبل الاستيراد.
- استعد نسخة صحيحة وتحقق من المهام والسجلات والإعدادات والمؤقت، بما في ذلك تفضيل المظهر «حسب النظام» وعدم تحويله إلى وضع ثابت.
- استخدم «التراجع عن آخر استعادة» وتحقق من رجوع كل البيانات السابقة بما فيها حالة المؤقت.
- لا تُعلن نجاح الاستعادة إذا لم تتطابق البيانات بعد الكتابة والقراءة اللاحقة.
- اختبارات فشل التخزين وانقطاع الاستيراد في CI لا تغني عن اختبار التخزين الحقيقي على جهاز.

## 5. إشعارات Android المحلية

هذا الجزء يعمل في تطبيق Android الأصلي الذي يحتوي Capacitor Local Notifications، وليس في Web/PWA:

1. فعّل الإشعارات من إعدادات التطبيق ووافق على إذن Android.
2. أنشئ مهمة معلقة بموعد بعد عدة دقائق.
3. غيّر وقت المهمة وتأكد من تحديث التذكير بدل إنشاء تذكير مكرر.
4. أكمل المهمة أو احذفها وتأكد من إلغاء تذكيرها.
5. أوقف الإشعارات وتأكد من إلغاء تذكيرات المهام.
6. ارفض الإذن أو اسحبه من إعدادات Android وتحقق من أن التطبيق لا يدعي نجاح الجدولة.
7. اختبر بعد إعادة تشغيل الجهاز، ومع وضع توفير البطارية وDoze.

**حد دقة التوقيت:** المرشح لا يطلب `SCHEDULE_EXACT_ALARM` أو `USE_EXACT_ALARM`. قد يؤخر Android تذكيرات المهام أثناء Doze أو قيود الطاقة؛ لا تعتمد على وصول التنبيه في الدقيقة نفسها.

## 6. العمل دون اتصال

- افتح التطبيق مرة واحدة باتصال، ثم افصل الشبكة.
- أغلقه وافتحه مجددًا من أيقونة الشاشة الرئيسية.
- تحقق من ظهور الواجهة والمهام المحفوظة وإمكانية تعديلها.
- أعد الاتصال وتأكد من عدم تغير البيانات المحلية.

## 7. ما الذي لا تثبته CI؟

اختبارات GitHub Actions تغطي قواعد JavaScript وسيناريوهات محاكاة للتخزين والإشعارات. لا تثبت وحدها:
- نجاح تجربة Chrome/PWA على هاتف فعلي.
- وصول إشعار Android في وقت محدد أثناء Doze.
- سلامة التثبيت فوق نسخة مثبتة مسبقًا باستخدام مفتاح توزيع التطبيق.
- نجاح APK Release موقّع.

## بيانات الاختبار

سجّل عند الإبلاغ عن مشكلة:
- الفرع والالتزام (commit SHA).
- Web/PWA أو Android APK.
- إصدار Android أو المتصفح.
- الخطوات الدقيقة والنتيجة المتوقعة والنتيجة الفعلية.
- هل حدثت المشكلة بعد استعادة نسخة احتياطية أم في استخدام جديد.

لا ترفق نسخة احتياطية تحتوي بيانات شخصية عند الإبلاغ عن خطأ؛ أنشئ عينة اختبار خالية من المعلومات الخاصة.

## 8. Android cloud Backup/Restore — isolated Debug test only

> **Safety boundary:** run these steps only against **com.abac332211.timetasks.debug** and synthetic test data. Do not uninstall, clear storage, overwrite, or restore over **com.abac332211.timetasks** or any production installation. Keep the exact Debug APK artifact used for the backup so the same APK/signing identity is used for reinstall.

### Prepare the isolated test dataset

Create only synthetic records and note their IDs/counts:
- at least two tasks, one project, a distinct setting value, and two focus-session records;
- one Stopwatch session and one Pomodoro session with known elapsed values;
- one pending Pomodoro phase confirmation, if the fixture supports it.

Record task/project/session counts and timer state before backup. Do not import real user records into this Debug package.

### Request and verify the Android backup

1. Install the Debug APK and confirm the package is **com.abac332211.timetasks.debug**.
2. In Android Settings, enable device backup and confirm the account/transport reports client-side encryption capability. Do not assume the app's local JSON file is separately password-encrypted: Android's Auto Backup transport supplies the cloud client-side encryption gate; the payload file stays in the app-private files directory and is protected at rest by Android's device storage encryption.
3. In TimeTasks Debug, use **«إنشاء أو تحديث نسخة Android السحابية»**. The app should confirm only that it wrote the payload file locally and notified BackupManager; that message is not proof that the remote cloud backup has completed.
4. On a test device with ADB, run and save the output:
       adb shell bmgr list transports
       adb shell bmgr backupnow com.abac332211.timetasks.debug
       adb shell dumpsys backup
5. Also capture the Android Settings backup status/time. The selected transport must be the intended cloud transport; a local/test transport is not evidence of a Google cloud backup.

### Restore round-trip

1. Keep the exact same Debug APK artifact and the synthetic dataset. Confirm the cloud backup has completed before proceeding.
2. Uninstall **only** com.abac332211.timetasks.debug; never uninstall the production package.
3. Reinstall the same Debug APK artifact. Allow Android's restore flow to complete.
4. Open TimeTasks Debug and select **«استعادة النسخة السحابية على Android»**. Review the import preview before confirming.
5. Verify tasks, projects, settings, focus sessions, and all counts/IDs against the recorded fixture. Verify that repeating the same restore does not append duplicate focus sessions.
6. Verify Stopwatch and Pomodoro return paused at the saved elapsed value. No time spent while the app was absent may be added. A pending Pomodoro phase must remain pending for one confirmation only.
7. Capture dumpsys backup, Android Settings backup status, application logs, package name, Android build fingerprint, APK SHA-256, and the tested source SHA.

### Failure and rollback cases

- Corrupt JSON and unsupported schema must be rejected before the local import transaction starts. CI fixtures cover those inputs; never corrupt a payload containing real user information.
- Import write/readback failure must roll back to the pre-import snapshot. Use only disposable Debug fixtures and automated fault-injection tests for intentional failure.
- AtomicFile recovery must restore the previous .bak after an interrupted write, including the case where the base file is absent or zero bytes. Instrumentation also forces a closed-stream write failure and verifies AtomicFile.failWrite restores the previous committed bytes.
- A restored cloud payload must not be silently overwritten by an automatic save before the user reviews and confirms the restore.
- For a corrupt JSON/UTF-8 payload or unsupported schema, first cancel the rejection prompt and verify the original payload and local task data are unchanged. Retry with synthetic data and explicitly accept rejection: the complete `files/timetasks/` directory is moved in one same-filesystem rename to `files/timetasks-rejected/rejected-<id>/timetasks/`. Verify both `cloud-backup-v1.json` and `cloud-backup-v1.json.bak` (when present) retain their exact bytes; no records from the rejected payload may be imported. A fresh `files/timetasks/` allowlisted directory must then exist before a replacement snapshot is written.
- After rejection, verify the app can write a fresh snapshot of the existing local test dataset. The quarantined file is local recovery material, not a cloud backup and not separately encrypted by the app. Never run these destructive/rejection cases against production data.

### Android lifecycle and notifications

On the same isolated Debug installation:
- grant and deny notification permission, then verify the UI and scheduling result match the permission state;
- set a reminder for a synthetic task and verify create/update/complete/delete do not leave duplicate pending notifications;
- test Doze and battery saver, and record actual delivery time rather than assuming exact-minute delivery;
- reboot and verify the documented reminder recovery behavior;
- force-stop, then reopen manually and verify recovery; do not interpret a force-stopped package as a normally running background app;
- exercise Stopwatch/Pomodoro through backgrounding, process death, and reboot, checking pause/recovery behavior.

### Evidence record

Fill this record for every physical-device run:

| Field | Value |
|---|---|
| Source branch and full SHA | |
| Debug APK SHA-256 | |
| Package ID | com.abac332211.timetasks.debug |
| Device model / Android build fingerprint | |
| Android SDK / full minor API version | |
| Backup transport and encryption state | |
| Backup request result and system backup status | |
| Restore result and counts/IDs comparison | |
| Stopwatch / Pomodoro state before and after | |
| Doze / reboot / Force Stop observations | |
| Logs and evidence locations | |

**Not yet executed by CI or this document:** an actual physical-device cloud Backup/Restore round-trip. The API 36.1 emulator flag test checks the iOS-transfer decision logic, but does not simulate the platform's real iOS hand-off transport. Since TimeTasks has no iOS companion app, that real hand-off cannot be produced from the current product configuration.

## Android notification timing policy — API 31 and later

TimeTasks deliberately uses **inexact notifications**. Do not grant or request the Android **Alarms & reminders** special access for this app.

- Confirm the merged Debug and Release APKs include `POST_NOTIFICATIONS` as expected and exclude both `SCHEDULE_EXACT_ALARM` and `USE_EXACT_ALARM`.
- Confirm every Capacitor Local Notifications scheduling call explicitly sets `isExactNotification: false`, including task reminders, restoration of a previous reminder after a failed update, Pomodoro transitions, and immediate focus notifications.
- On Android 13+, test notification permission separately: deny it, enable the app's notification preference, and verify that the app reports the permission problem without claiming delivery or destroying an existing valid reminder. Grant notification permission and verify scheduling succeeds.
- Test Doze and battery saver separately. `allowWhileIdle: true` improves the chance of delivery during idle but does not provide exact timing and remains subject to Android's per-app idle-alarm rate limit. Record actual delivery delay; do not fail the app merely because an inexact reminder is deferred.
- If either exact-alarm permission appears in the merged APK, treat the build as a policy regression and fail the release gate.


## CI dependency and Android 16 QPR2 evidence

The Android Build APK workflow records Gradle `dependencyInsight` reports for the app's Debug, AndroidTest, and Release compile/runtime classpaths. Reports cover `kotlin-stdlib`, both legacy JDK stdlib modules, and `kotlinx-coroutines-core-jvm`; CI fails if JDK7/JDK8 stdlib 1.6.21 remains selected rather than being aligned to 1.8.22. The dependency reports are uploaded with the Debug APK even when the API 36.1 emulator step fails after APK assembly.

The API 36.1 instrumentation suite exercises the same package-private dispatch methods called by production `BackupAgent.onFullBackup` and `onRestoreFile` callbacks. It verifies that iOS export/import flags do not delegate to the platform, while client-side-encrypted cloud flags do. This verifies the callback decision branch; it does **not** simulate a real Android Auto Backup cloud transfer or an iOS hand-off. A physical-device round trip remains mandatory.
