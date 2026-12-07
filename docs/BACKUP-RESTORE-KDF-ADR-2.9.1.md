# ADR-001 — اختيار KDF لنسخة TimeTasks المحمولة

- الحالة: GATE 1A DRAFT / توصية محددة تنتظر اعتماد المنسق على SHA موحد
- القرار الموصى به: Argon2id v=19، profile: m=19,456 KiB، t=2، p=1، output=32 bytes.
- AES-256-GCM ثابت؛ هذا ADR لا يغيّر cipher أو نطاق الملفات أو إصدار التطبيق.
- قياسات Android الفعلية: NOT RUN. لا يصف هذا ADR الأداء بأنه مثبت.

## السياق
كلمة المرور هي سر فك تشفير نسخة محمولة يمكن أن تتعرض لمحاولات offline. يلزم KDF مقاوم لتسريع GPU/ASIC، متاح بشكل متوافق على Node وKotlin، مع معلمات versioned وحدود صارمة. دعم مكتبة على منصة واحدة لا يثبت التوافق الثنائي.

## المرشح A — Argon2id
- Argon2id v1.3 / version=19.
- الملف المقترح: memoryKiB=19456 (19 MiB)، iterations=2، parallelism=1، salt=16 random bytes، output=32 bytes.
- OWASP توصي كحد أدنى 19 MiB و2 iterations وparallelism 1. هذا حد توصية مرجعية، وليس قياس أداء على جهاز TimeTasks المستهدف.
- Node: واجهة node:crypto argon2 غير المتزامنة أضيفت في Node v24.7.0. تستخدم algorithm=argon2id وmessage=passphrase UTF-8 bytes وnonce=salt bytes وparallelism=1 وtagLength=32 وmemory=19456 (بوحدات 1KiB blocks) وpasses=2. يلزم Node >=24.7.0 في مختبر البروتوكول وتسجيل الإصدار الدقيق. لا نخفض متطلب تطبيق TimeTasks الحالي (Node >=22)؛ أداة المختبر لها pin مستقل. لا تستخدم argon2Sync في مسار UI أو خادم مشترك.
- Kotlin/Android: مرشح أولي Bouncy Castle bcprov-jdk18on:1.87 (الإصدار الرسمي المعلن 11 نوفمبر 2026)، باستخدام Argon2BytesGenerator وArgon2Parameters ARGON2_id / ARGON2_VERSION_13 وwithMemoryAsKB(19456). الإصدار 1.87 candidate فقط إلى أن يتحقق artifact checksum/signature، الترخيص، الصيانة، توافق Android API/desugaring وعدم تعارض dependency tree. واجهات إصدار 1.85 المنشورة تثبت وجود هذه الـAPI؛ يجب فحص Javadoc وKAT لنسخة 1.87 المحددة قبل التجميد.
- يجب تثبيت password bytes, salt, version, memory, passes, parallelism, output length والنتيجة عبر RFC 9106 KAT ثم profile KAT مستقل. لا تكفي واجهة تحمل الاسم نفسه لإثبات byte compatibility.

## المرشح B — PBKDF2-HMAC-SHA-256
- الملف المقارن: 600,000 iterations، salt=16 random bytes، output=32 bytes.
- Node: crypto.pbkdf2 متوفر في Node LTS.
- Android: SecretKeyFactory PBKDF2WithHmacSHA256 على API مدعوم، أو مزود مكتبة واحد مثبت. يلزم اختبار التوافق الفعلي والترميز.
- ميزة PBKDF2: انتشار وتنفيذ واسع، ودعم مناسب للبيئات التي تتطلب FIPS عند استخدام الإعداد المناسب.
- العيب: غير memory-hard؛ مقاومة التخمين offline أقل من Argon2id عند مقارنة ميزانية موارد مناسبة. الرقم 600,000 توصية مقارنة من OWASP لحالات PBKDF2 وليس دليلاً على أداء الأجهزة المستهدفة.

## مقارنة القرار

| المحور | Argon2id | PBKDF2-HMAC-SHA-256 |
|---|---|---|
| مقاومة GPU/ASIC | memory-hard؛ الأفضلية الأمنية | CPU-hard فقط |
| Node | built-in بدءاً من v24.7.0 | built-in |
| Kotlin | مكتبة طرف ثالث مرشحة | JCA provider أو مكتبة |
| Android compatibility | يجب فحص API/heap/GC والترخيص | أسهل غالباً؛ API provider يحتاج تثبيت |
| المعلمات | memory, iterations, parallelism | iterations |
| أداء جهاز مستهدف | NOT RUN | NOT RUN |
| وضع fallback | لا fallback تلقائي | إصدار جديد فقط إذا تغير القرار |

## القرار والتبرير
توصية ADR هي Argon2id بالملف أعلاه؛ يحقق التفضيل الأمني memory-hard مع profile معروف من OWASP، ويملك مسارين قابلين للتجربة في Node وKotlin. لا يعتبر هذا دليلاً أن المكتبتين متوافقتان بالفعل. يجب أن يمر KAT المستقل byte-for-byte في الطرفين قبل تجميد الـprotocol vectors، ثم تقاس الاستجابة واستهلاك الذاكرة على أضعف Android فعلي مستهدف في Gate 1B.

إن فشل توافق المكتبة أو تعذر صيانتها/ترخيصها/توافقها مع Android، لا يجوز التبديل تلقائياً إلى PBKDF2. يعاد فتح ADR، توثق المخاطر، يختار المنسق البديل، يرفع protocol/envelope version، وتنتج Golden Vectors جديدة. لا تقبل ملفات بإعداد KDF أخف من profile الإصدار.

## حدود الإدخال والرفض
- عبارة المرور: 16–1024 Unicode scalar values؛ حد UTF-8 بعد NFC = 4096 bytes. لا trim ولا case folding.
- reject empty, invalid Unicode, malformed UTF-8, over-limit before KDF.
- salt: 16 bytes بالضبط في cloud v1؛ random CSPRNG.
- لا تسمح للملف الوارد اختيار memory/iterations/parallelism اعتباطياً. يقبل profile v1 الثابت فقط.
- لا تخزن password أو derived key. امسح buffers المؤقتة قدر ما تسمح به بيئة runtime، ولا تكتبها في logs.

## قياسات Gate 1B المطلوبة
على جهاز Android فعلي مستهدف (وليس Emulator فقط): model/API/JDK/WebView/library versions، 5 warm-up + 10 measured runs لكل profile، cold/warm median وp95، wall time، peak memory/heap/GC، failures/OOM/ANR، حرارة الجهاز إن أمكن، وحالة الشاشة/الطاقة. كرر benchmark على الأقل على أضعف جهاز مدعوم. Node benchmark على pin دقيق. لا تعتمد profile نهائياً إن أدى إلى OOM/ANR أو عجز تجربة الاستعادة؛ افتح ADR بدلاً من خفض المعلمات.
- Physical device benchmark: NOT RUN.
- A→B restore: NOT RUN.
- Production approval: BLOCKED.

## مصادر القرار
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Node crypto (argon2 added v24.7.0; memory is 1KiB blocks): https://nodejs.org/api/crypto.html
- RFC 9106: https://www.rfc-editor.org/rfc/rfc9106.html
- Bouncy Castle 1.87 release, 11 November 2026: https://www.bouncycastle.org/download/bouncy-castle-java/
- Bouncy Castle Argon2 API reference (1.85 Javadoc; re-verify 1.87): https://downloads.bouncycastle.org/java/docs/bcprov-jdk14-javadoc/org/bouncycastle/crypto/params/Argon2Parameters.Builder.html
