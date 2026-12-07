# ADR-001 — Restore Lab KDF v1

الحالة: GATE 1A REVISED DRAFT / NOT APPROVED / NOT IMPLEMENTED. Source baseline: 38cf30d97056f667ebc2e9d7b64fb2934ad74044. لا يغيّر هذا ADR الإنتاج أو Node الإنتاجي.

## Argon2id profile
| field | exact v1 value |
|---|---:|
| algorithm | ARGON2ID |
| version | 19 (Argon2 v1.3) |
| memoryKiB | 19456 |
| timeCost | 2 |
| parallelism | 1 |
| saltLengthBytes | 16 exactly |
| outputLengthBytes | 32 |

اسم معامل الزمن في wire-format وAAD والمتجهات هو **timeCost فقط**. لا يوجد protocol property باسم passes أو iterations. Node API parameter باسم passes، وBouncy Castle method باسم withIterations؛ كلاهما adapter mapping إلى timeCost=2. لا downgrade أو fallback إلى PBKDF2 تلقائياً.

## Passphrase encoding
- 16–1024 Unicode scalar values قبل NFC.
- NFC مرة واحدة، ثم UTF-8 strict؛ الناتج لا يتجاوز 4096 bytes.
- لا trim أو case folding أو NFKC.
- reject empty, invalid Unicode/unpaired surrogate, malformed UTF-8 and limits before KDF.
- لا تحفظ password أو derived key ولا تكتبها في logs.

## Independent profile KAT — GV-ARGON2ID-PROFILE-001
- Input: `RestoreLab-Café-2026` (e + U+0301).
- NFC: `RestoreLab-Café-2026`.
- Unicode scalar count: 21 قبل NFC، 20 بعدها.
- UTF-8 (21 bytes) hex: `526573746f72654c61622d436166c3a92d32303236`.
- Salt (exactly 16 bytes) hex: `000102030405060708090a0b0c0d0e0f`.
- Argon2id v19, m=19456 KiB, timeCost=2, p=1, out=32.
- Expected output: `b95ba8e9b81dd08037d8441ba89e373296f5ebd58be6c6a517c0b2b8258b45d1`.
- Independent calculator: Python 3.13.5 + argon2-cffi 25.1.0; not derived from Node/Kotlin.
This closes the *independent expected-value* item for Gate 1A. It does not prove Node↔Kotlin compatibility; that is Gate 1B.

## Node lab pin
- Pin Node **v24.23.0 exactly**, lab only. Official release: https://nodejs.org/en/blog/release/v24.23.0
- Node crypto Argon2 API adapter maps `passes=2` to protocol `timeCost=2`, memory=19456 KiB blocks, parallelism=1, tagLength=32.
- Available review runtime is Node v22.16.0; Node v24.23.0 KAT is **NOT RUN**. Do not alter product engines (Node >=22).

## Bouncy Castle candidate
- Coordinate: `org.bouncycastle:bcprov-jdk18on:1.87`.
- POM metadata reports Bouncy Castle Licence and no declared Maven dependencies; resolved Android graph remains unverified.
- Target API: Argon2BytesGenerator / Argon2Parameters; adapter values ARGON2_id, version 19, withMemoryAsKB(19456), withIterations(2), withParallelism(1), salt16, output32.
- Metadata/POM: https://central.sonatype.com/artifact/org.bouncycastle/bcprov-jdk18on/1.87 and https://repo1.maven.org/maven2/org/bouncycastle/bcprov-jdk18on/1.87/bcprov-jdk18on-1.87.pom
- 1.87 Javadocs: https://downloads.bouncycastle.org/java/docs/bcprov-jdk15to18-javadoc/org/bouncycastle/crypto/generators/Argon2BytesGenerator.html and https://downloads.bouncycastle.org/java/docs/bcprov-jdk15to18-javadoc/org/bouncycastle/crypto/params/Argon2Parameters.Builder.html
- Official checksum list: https://downloads.bouncycastle.org/java/docs/CHECKSUMS-1.87.csv ; license: https://www.bouncycastle.org/licence.html
**JAR SHA-256 and detached signature were NOT downloaded or verified.** Do not invent a hash. Exact 1.87 class/member inspection, Gradle resolution, D8/R8, minSdk, desugaring, DEX/method count, heap/GC and Android runtime compatibility remain open/NOT RUN. Javadoc or “Java 8+” metadata alone does not prove Android compatibility.

Reproduction recipe (not evidence of execution):
```sh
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
```
Record the downloaded JAR SHA, checksum match and trusted key fingerprint in Gate 1B before adoption.

## AES-GCM / AAD
AES-256-GCM; nonce 12 bytes; tag 16 bytes (128 bits); random CSPRNG nonce unique under a key. AAD is the exact JCS UTF-8 string in GV-AEAD-001, including KDF and compression parameters. Salt is KDF input; nonce is GCM IV; neither raw byte string is included in AAD. ciphertextSha256=SHA-256(ciphertext||tag), not authentication by itself.

## Compression / size policy
GZIP RFC1952 level6 is required in Cloud v1, one member, no trailing bytes, max inflate 10,485,760 bytes and max expansion 64:1. Project envelope cap is 1,900,000 bytes (policy, not universal Android quota). The earlier sparse one-task 10,000-operation reference was 250,869 bytes; revised populated synthetic scenarios are 12,925 (small), 141,069 (representative) and 419,585 bytes (large 10,000 operations distributed across 40 tasks). All rows retained. See SIZE-BUDGET and reproducibility record. Over cap rejects the whole new backup and preserves prior good file; no trimming/drop/split. Android test-backup docs state 2 MB Cloud vs 2 GB D2D on Android 12+; general Auto Backup docs state 25 MB: https://developer.android.com/identity/data/testingbackup and https://developer.android.com/identity/data/autobackup.

PBKDF2-HMAC-SHA-256 (600,000 iterations, salt16, out32) is comparison only, not a silent fallback. Any algorithm/profile change reopens ADR and vectors.
