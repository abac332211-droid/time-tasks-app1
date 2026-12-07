# ADR-001 — اختيار KDF لنسخة TimeTasks المحمولة

- الحالة: GATE 1A DRAFT / توصية محددة تنتظر اعتماد المنسق على SHA موحد
- القرار الموصى به: Argon2id v=19، profile: m=19,456 KiB، passes=2، p=1، output=32 bytes.
- AES-256-GCM ثابت؛ هذا ADR لا يغيّر cipher أو نطاق الملفات أو إصدار التطبيق.
- قياسات Android الفعلية: NOT RUN. لا يصف هذا ADR الأداء بأنه مثبت.

## السياق
كلمة المرور هي سر فك تشفير نسخة محمولة يمكن أن تتعرض لمحاولات offline. يلزم KDF مقاوم لتسريع GPU/ASIC، متاح بشكل متوافق على Node وKotlin، مع معلمات versioned وحدود صارمة. دعم مكتبة على منصة واحدة لا يثبت التوافق الثنائي.

## المرشح A — Argon2id
- Argon2id v1.3 / version=19.
- الملف المقترح: memoryKiB=19456 (19 MiB)، passes=2، parallelism=1، salt=16 random bytes، output=32 bytes.
- OWASP توصي كحد أدنى 19 MiB وpasses=2 وparallelism=1. هذا حد توصية مرجعية، وليس قياس أداء على جهاز TimeTasks المستهدف.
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
| المعلمات | memory, passes, parallelism | iterations |
| أداء جهاز مستهدف | NOT RUN | NOT RUN |
| وضع fallback | لا fallback تلقائي | إصدار جديد فقط إذا تغير القرار |

## القرار والتبرير
توصية ADR هي Argon2id بالملف أعلاه؛ يحقق التفضيل الأمني memory-hard مع profile معروف من OWASP، ويملك مسارين قابلين للتجربة في Node وKotlin. لا يعتبر هذا دليلاً أن المكتبتين متوافقتان بالفعل. يجب أن يمر KAT المستقل byte-for-byte في الطرفين قبل تجميد الـprotocol vectors، ثم تقاس الاستجابة واستهلاك الذاكرة على أضعف Android فعلي مستهدف في Gate 1B.

إن فشل توافق المكتبة أو تعذر صيانتها/ترخيصها/توافقها مع Android، لا يجوز التبديل تلقائياً إلى PBKDF2. يعاد فتح ADR، توثق المخاطر، يختار المنسق البديل، يرفع protocol/envelope version، وتنتج Golden Vectors جديدة. لا تقبل ملفات بإعداد KDF أخف من profile الإصدار.

## حدود الإدخال والرفض
- عبارة المرور: 16–1024 Unicode scalar values؛ حد UTF-8 بعد NFC = 4096 bytes. لا trim ولا case folding.
- reject empty, invalid Unicode, malformed UTF-8, over-limit before KDF.
- salt: 16 bytes بالضبط في cloud v1؛ random CSPRNG.
- لا تسمح للملف الوارد اختيار memory/passes/parallelism اعتباطياً. يقبل profile v1 الثابت فقط.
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


## 8. Bouncy Castle 1.87 — dependency verification log (candidate only)

### Coordinates and provenance
- Exact Maven coordinate: org.bouncycastle:bcprov-jdk18on:1.87.
- Official artifact path: https://repo1.maven.org/maven2/org/bouncycastle/bcprov-jdk18on/1.87/bcprov-jdk18on-1.87.jar
- Official Bouncy Castle download page lists the 1.87 JAR, sources and Javadoc for JDK 1.8 and later, and announces release date 11 November 2026.
- Sonatype Central 1.87 POM metadata identifies this artifact as the Bouncy Castle Provider and says it contains the JCA/JCE provider and low-level API for Java 1.8+.
- The published bcprov POM metadata displayed during this review has no <dependencies> block. This means no declared Maven dependencies in that POM; it does not prove the Android app's resolved runtime dependency graph or compatibility.
- License in the bcprov POM: Bouncy Castle Licence. The official download page says the general distribution is under the regular Bouncy Castle license unless otherwise noted. Legal approval of the exact packaged jar remains a separate supply-chain check.

### Integrity and signature
- Official checksum source: https://downloads.bouncycastle.org/java/docs/CHECKSUMS-1.87.csv
- Official Maven Central signing key source: https://downloads.bouncycastle.org/java/bc_maven_public_key.asc
- Maven Central detached-signature candidate: bcprov-jdk18on-1.87.jar.asc next to the artifact.
- The JAR, checksum row and detached signature were not downloaded and cryptographically verified in this Gate 1A review. **Artifact SHA-256 value: NOT VERIFIED; PGP fingerprint/signature: NOT VERIFIED.** No checksum or fingerprint is invented here.
- The exact artifact hash and signature must be captured from the official sources and stored in the Gate 1B dependency lock/provenance record before using the library.

Reverification commands (run in an isolated lab checkout only; these commands are a recipe, not a claim that they ran):
~~~sh
set -eu
BASE=https://repo1.maven.org/maven2/org/bouncycastle/bcprov-jdk18on/1.87
curl -fsSLo bcprov-jdk18on-1.87.jar "$BASE/bcprov-jdk18on-1.87.jar"
curl -fsSLo bcprov-jdk18on-1.87.jar.asc "$BASE/bcprov-jdk18on-1.87.jar.asc"
curl -fsSLo CHECKSUMS-1.87.csv https://downloads.bouncycastle.org/java/docs/CHECKSUMS-1.87.csv
curl -fsSLo bc_maven_public_key.asc https://downloads.bouncycastle.org/java/bc_maven_public_key.asc
grep 'bcprov-jdk18on-1.87.jar' CHECKSUMS-1.87.csv
sha256sum bcprov-jdk18on-1.87.jar
gpg --import bc_maven_public_key.asc
gpg --verify bcprov-jdk18on-1.87.jar.asc bcprov-jdk18on-1.87.jar
~~~

The SHA-256 output must match the algorithm and row for this exact artifact in the official checksum file. Record the key fingerprint printed by GPG and compare it to the official key identity before trusting the signature. Do not accept a successful download alone as integrity verification.

### API surface and Android compatibility
- Official Bouncy Castle download metadata lists the compiled 1.87 jar, sources and JavaDoc artifact for JDK 1.8+; the downloadable 1.87 JavaDoc artifact is the source of truth for method signatures.
- The accessible published 1.85 Argon2 Javadoc confirms the expected low-level API design: Argon2BytesGenerator, Argon2Parameters.Builder, withMemoryAsKB(int), withParallelism(int), withVersion(int), and withIterations(int), whose documentation defines its value as the number of passes/time cost. This is not sufficient evidence that the exact 1.87 class/method signatures are unchanged.
- Exact 1.87 Argon2 class/member inspection: **NOT VERIFIED** in this review; the 1.87 Javadoc artifact link is published but its contents were not retrievable here. Treat 1.87 as a candidate, not a confirmed compile-time dependency.
- Android API/minSdk, D8/R8 processing, multi-release jar handling on the target toolchain, native/JVM memory behavior, desugaring, and compatibility with the app's actual dependency graph: **NOT VERIFIED / NOT RUN**. "Java 8+" in the artifact description is not proof of a particular Android API compatibility.
- Current baseline applicationId is com.abac332211.timetasks. No Android generated project, minSdk proof, dependency graph or APK has been modified or built in Gate 1A.

### Required Argon2 adapter contract
- Protocol/wire names: algorithm=ARGON2ID, version=19, memoryKiB=19456, passes=2, parallelism=1, outputBytes=32.
- Node adapter receives passphrase UTF-8 bytes after NFC, salt bytes, memory=19456 KiB blocks, passes=2, parallelism=1, tagLength=32.
- BC adapter, if API verification succeeds, must receive the exact same password byte array and salt byte array; the parameter method named withIterations(2) maps to protocol passes=2. It must not reinterpret 2 as a PBKDF2 iteration count.
- Both sides must emit the same 32 output bytes from GV-ARGON2ID-PROFILE-001. No char[] conversion, platform charset default, implicit UTF-8 conversion, trimming, or second normalization is permitted within the BC adapter.

### Status
| Check | Result | Gate |
|---|---|---|
| Exact coordinate and version in Maven metadata | VERIFIED from Sonatype metadata | Gate 1A evidence |
| Official 1.87 release date and JDK 1.8+ distribution listing | VERIFIED from Bouncy Castle download page | Gate 1A evidence |
| Published POM license | VERIFIED as Bouncy Castle Licence | Gate 1A evidence |
| Declared bcprov POM dependencies | No dependencies block shown in published POM metadata; Gradle runtime graph not checked | Gate 1A partial |
| Exact jar SHA-256 | NOT VERIFIED | Gate 1B supply-chain prerequisite |
| Detached PGP signature and key fingerprint | NOT VERIFIED | Gate 1B supply-chain prerequisite |
| Exact 1.87 Argon2 APIs | NOT VERIFIED; 1.85 docs are not accepted as 1.87 proof | Gate 1B prerequisite before library adoption |
| Android API/minSdk, D8/R8 and dependency compatibility | NOT RUN | Gate 1B |
| Argon2 KAT using BC 1.87 | NOT RUN | Gate 1B |
| Real-device KDF benchmark | NOT RUN | Gate 1B |

Bouncy Castle 1.87 remains a candidate, not an approved library. If its 1.87 API, artifact integrity, license, Android compatibility or KAT fails review, reopen this ADR. No automatic PBKDF2 fallback or parameter downgrade is allowed.
