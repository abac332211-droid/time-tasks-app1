# سجل اختبار Android الميداني — TimeTasks 2.9.1 — رأس e20e744 — 4 ديسمبر 2026

## الحالة والحدود

هذا سجل اختبار ميداني مخصص لبناء PR #57 الحالي. أُعدّ لربط أي تجربة على هاتف فعلي ببناء غير ملتبس الهوية، لا لتسجيل نجاح قبل تنفيذ التجربة.

- PR: [#57](https://github.com/abac332211-droid/time-tasks-app1/pull/57) — Open / Draft / Not merged.
- الفرع: `codex/2.9.1-release-candidate-2026-12-01`.
- رأس PR عند إعداد هذا السجل: `e20e74433ea6f1f95edc423de0b5635124a76147`.
- قاعدة الدمج / main: `960d5286c70f8590feddfcf5cbd107de695970d5`.
- Android Build workflow: [47271278593](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47271278593) — نجاح.
- Artifact: [15810962736](https://github.com/abac332211-droid/time-tasks-app1/actions/runs/47271278593/artifacts/15810962736).
- SHA-256 لأرشيف Artifact ZIP بعد تنزيله: `09b96c10f58e47debd1c25415647d0d659c18554e348bb3b3c7da8d0a6af9d85`.

## هوية ملفات APK التي فُحصت

| الملف | Package / Version | الحجم | SHA-256 الخام |
|---|---|---:|---|
| Debug APK — للاختبار الميداني فقط | `com.abac332211.timetasks.debug` / `2.9.1-debug` | 6,613,895 bytes | `2c70eba268ef8864e24dd645004730311087f01097b7b96b633a699112bf4880` |
| Release APK — غير موقع | `com.abac332211.timetasks` / `2.9.1` | 4,256,388 bytes | `a87696e88ef987ca4ca394dca05a8be1393979389dc03c7ddf7a31314eb85a97` |

الملف الذي يُثبت على جهاز الاختبار هو **Debug APK فقط**. لا تثبّت Release APK غير الموقع ولا توزّعه على المستخدمين.

### نتائج Manifest التي ثبتت من Artifact الحالي

- Debug: `versionCode=2009001`, `minSdk=24`, `targetSdk=36`, `debuggable=true`.
- Release: `versionCode=2009001`, `minSdk=24`, `targetSdk=36`, `debuggable=false`.
- كلا الـManifestين يعرضان `allowBackup=true`.
- لم يُضبط `fullBackupContent` ولا `dataExtractionRules` في أي منهما.
- نجاح Manifest validator الحالي يثبت قواعد التحقق الموجودة فقط؛ **ولا يعني أن سياسة Backup/Restore أُغلقت أو أن النسخ والاستعادة اختُبرا**.

بصمة Debug أعلاه حُسبت من APK الخام بعد استخراج Artifact ZIP. بصمة Release أعلاه تخص APK غير الموقع داخل الأرشيف، وليست بصمة ZIP.

## شروط السلامة قبل الاختبار

1. نفّذ كل الاختبارات على تطبيق Debug وببيانات اصطناعية جديدة فقط.
2. لا تمسح بيانات نسخة الإنتاج ولا تحذف تطبيق الإنتاج ولا تستعد فوق بيانات شخصية.
3. احتفظ بملف APK وبنسخة JSON تصديرية من بيانات الاختبار خارج الهاتف قبل اختبار الإزالة/الاستعادة.
4. سجّل SHA الفرع وArtifact وAPK في تقرير الاختبار؛ لا تستخدم APK من تشغيل آخر.
5. لا تعتبر المحاكي بديلاً عن جهاز فعلي لاختبار WebView/OEM/Doze، ولا تعمم نتيجة هاتف واحد على كل أجهزة Android.

## تعريف الجهاز والبناء

تُملأ هذه الخانات بواسطة منفّذ الاختبار:

| البيان | القيمة |
|---|---|
| تاريخ ووقت الاختبار والمنطقة الزمنية | — |
| طراز الجهاز ورقم الطراز | — |
| إصدار Android / API | — |
| Build fingerprint / Security patch | — |
| WebView provider | — |
| WebView version | — |
| PR head SHA المثبت | `e20e74433ea6f1f95edc423de0b5635124a76147` |
| Artifact ID | `15810962736` |
| SHA-256 للـAPK الخام المثبت | `2c70eba268ef8864e24dd645004730311087f01097b7b96b633a699112bf4880` |
| اسم المنفّذ | — |

أوامر جمع هوية الجهاز عند توفر ADB:

```sh
adb devices
adb shell getprop ro.product.model
adb shell getprop ro.product.device
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk
adb shell getprop ro.build.fingerprint
adb shell getprop ro.build.version.security_patch
adb shell dumpsys webviewupdate
```

## 1. تثبيت Debug والتحقق من WebView

1. انقل Debug APK المطابق للبصمة أعلاه إلى جهاز الاختبار.
2. ثبّته باسم الحزمة المنفصل `com.abac332211.timetasks.debug`؛ لا تستبدل تطبيق الإنتاج.
3. افتح التطبيق واترك التهيئة الأولية تكتمل.
4. افتح WebView عبر `chrome://inspect/#devices` عندما يكون ذلك متاحاً. إذا لم يظهر WebView، سجّل BLOCKED ولا تستنتج نجاح الاختبار.
5. نفّذ في Console:

```js
({
  origin: location.origin,
  secureContext: window.isSecureContext,
  userAgent: navigator.userAgent,
  locksType: typeof navigator.locks,
  requestType: typeof navigator.locks?.request,
  queryType: typeof navigator.locks?.query
})
```

المتوقع: سياق آمن و`navigator.locks.request` من النوع `function`. ثم نفّذ طلب القفل الفعلي:

```js
await navigator.locks.request(
  'timetasks-field-verification',
  { mode: 'exclusive' },
  async lock => ({ acquired: true, name: lock.name })
)
```

المتوقع: `acquired: true` دون استثناء. احفظ الناتج وUser-Agent وإصدار WebView.

## 2. سلامة حفظ المهام والمؤقت

أنشئ بيانات اصطناعية مميزة، ثم اختبر كل حالة منفصلة:

- إنشاء مهمة وربط Stopwatch بها، تشغيله وإيقافه مؤقتاً واستئنافه ثم إنهاء الجلسة من مسار الحفظ.
- تحقق أن رصيد المهمة زاد مرة واحدة فقط، وأن سجل جلسة واحداً فقط يحمل Transaction ID المطابق للمهمة.
- تحقق أن معاملة Stopwatch المعلقة صارت `null` بعد نجاح الحفظ.
- أعد تحميل التطبيق وافتحه مجدداً؛ يجب ألا يتغير الرصيد أو يتكرر سجل الجلسة.
- اختبر Pomodoro المرتبط بمهمة، مع تأكيد نهاية المرحلة، وتحقق من عدم اعتماد المرحلة مرتين.
- اختبر إنشاء/تعديل/حذف مهمة ومشروع وخاطرة وسجل يوم وإعدادات المؤقت والإشعارات.
- اختبر Reset على بيانات Debug الاصطناعية فقط؛ بعد تأكيده، اكتب بيانات جديدة وأعد فتح التطبيق. يجب ألا تظهر بيانات ما قبل Reset وألا تتوقف الكتابات الجديدة بسبب علامة استرداد عالقة.

يمكن استخدام فحص التخزين الموجود في دليل الاختبار الميداني السابق، لكن لا تنشر محتوى بيانات حقيقية أو معرّفات شخصية.

## 3. Force Stop والخلفية وDoze

- بعد اكتمال معاملة محفوظة فقط، نفّذ Force Stop من إعدادات Android ثم أعد فتح Debug.
- تحقق من عدم فقد الرصيد أو تكرار الجلسة أو بقاء Journal مكتمل معلق.
- اختبر وضع الخلفية والشاشة المغلقة وDoze، وسجل وقت بدء الاختبار ووقت العودة وحالة المؤقت والبيانات.
- إذا استُخدم `adb shell dumpsys deviceidle force-idle`، سجّل ذلك ثم نفّذ `adb shell dumpsys deviceidle unforce` بعد الاختبار.
- لا تحاول اصطناع Force Stop في منتصف الكتابة ولا تدّعِ تغطية انقطاع المعاملة إلا إذا وُثقت طريقة fault injection قابلة للتكرار.

## 4. Android Auto Backup / Restore — بوابة مستقلة

### الوضع المرصود قبل الاختبار

الـManifest الفعلي في Artifact هذا يسمح بالنسخ عبر `allowBackup=true`، لكنه لا يحتوي على قواعد صريحة `fullBackupContent` للأجهزة الأقدم ولا `dataExtractionRules` لأجهزة Android 12/API 31 فأحدث. لذلك لا تُعامل الاختبار الحالي بوصفه اعتماداً لسياسة إنتاج مكتملة.

توثيق Android الرسمي يطلب مجموعتي قواعد منفصلتين عندما يستهدف التطبيق API 31 فأحدث: قواعد `dataExtractionRules` للأجهزة الحديثة، وقواعد `fullBackupContent` للأجهزة Android 11/API 30 وما دون. كما يتيح الفصل بين Cloud Backup وDevice-to-Device transfer. راجع:
- [Android Auto Backup configuration](https://developer.android.com/identity/data/autobackup)
- [Android backup/restore testing](https://developer.android.com/identity/data/testingbackup)

### لا تُجرِ اختباراً مدمراً قبل تجهيز بيئة Debug

1. استخدم بيانات اصطناعية تمثل المهام والسجلات والجلسات والمشاريع والخواطر والإعدادات، وسجل عدد العناصر وقيم التحقق غير الشخصية.
2. صدّر نسخة JSON من داخل التطبيق واحفظها خارج الجهاز.
3. سجّل نوع النقل والـBackup Transport الفعلي. لا تخلط اختبار النسخ الداخلي للتطبيق باختبار Android Auto Backup.
4. اختبر Cloud Backup/Restore منفصلاً عن D2D Transfer؛ لكل منهما transport وسلوك مختلف.
5. بعد نجاح النسخ، أزل تطبيق Debug وأعد تثبيت **نفس APK وبنفس التوقيع والهوية**، ثم تحقق من البيانات المستعادة. احتفظ بنسخة APK وبيانات الاختبار خارج الهاتف.
6. في D2D، استخدم جهازاً مستهدفاً مخصصاً أو إرشادات Android الرسمية لوضع الاختبار؛ لا تستخدم هاتفاً يحوي بياناتك الشخصية.
7. كرر ما يلزم على Android 12+ لاختبار قواعد D2D/Cloud الحديثة، وعلى API 30 أو أدنى بعد اعتماد قواعد legacy.
8. بعد الاستعادة، تحقق من عدم استعادة مؤقت يعمل تلقائياً أو معاملة قديمة نصف مكتملة، ومن عدم تكرار جلسات أو أرصدة.

**قرار السياسة ما زال مطلوباً من مالك المنتج/الخصوصية قبل تغيير XML:** هل يسمح Cloud Backup؟ هل يسمح Device-to-Device transfer؟ ما مجموعات البيانات التي يجب الاحتفاظ بها أو استثناؤها؟ لا تضف قواعد افتراضية أو تستنتج هذا القرار من نجاح البناء.

## 5. مصفوفة النتائج — لا تملأ إلا بعد تنفيذ حقيقي

| الاختبار | الحالة (PASS/FAIL/BLOCKED) | الدليل / رابط / ملاحظة |
|---|---|---|
| مطابقة APK الخام للبصمة أعلاه | NOT RUN | — |
| WebView provider / version | NOT RUN | — |
| Secure Context وWeb Locks | NOT RUN | — |
| معاملة Stopwatch مرة واحدة | NOT RUN | — |
| Pomodoro وربطه بمهمة | NOT RUN | — |
| بقاء البيانات بعد إعادة الفتح | NOT RUN | — |
| Reset ثم كتابة جديدة | NOT RUN | — |
| Force Stop بعد اكتمال الحفظ | NOT RUN | — |
| Doze / الخلفية | NOT RUN | — |
| Cloud Backup ثم Restore | BLOCKED — policy not approved | — |
| Device-to-Device transfer | BLOCKED — policy not approved | — |
| Android API 30 أو أدنى | NOT RUN | — |
| Android API 36 | NOT RUN | — |

## القرار

- إعداد هذا السجل وفحص Artifact لا يعني أن الهاتف اختُبر.
- لا توجد في هذا الالتزام نتيجة اختبار جهاز فعلي أو Restore فعلي.
- لا توجد موافقة مستقلة على PR #57.
- ملف Release داخل Artifact غير موقع.
- **HOLD مستمر** حتى إكمال اختبارات الجهاز، وحسم سياسة النسخ، ومراجعة مستقلة، ثم التوقيع والنشر من المسار المحمي فقط.
