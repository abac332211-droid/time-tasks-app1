# Cloud Envelope v1 — Synthetic Size Budget and Limit Conflict

- الحالة: قياس تصميمي مستقل على fixtures اصطناعية؛ ليس قياساً من تطبيق Android أو Node Restore Lab.
- baseline: 38cf30d97056f667ebc2e9d7b64fb2934ad74044.
- القياس: JCS/UTF-8 bytes للحمولة، ثم حد AES-GCM المعروف (ciphertext bytes = plaintext bytes، tag = 16 bytes)، ثم standard Base64 لـciphertext||tag، ثم حجم JCS للغلاف الخارجي مع salt/nonce/metadata/hash بطولها الثابت.
- لا ضغط. لا اقتطاع أو تقسيم أو حذف Ledger. لا بيانات مستخدم حقيقية.

## 1. القاعدة الحسابية القابلة لإعادة الإنتاج

For plaintext length P:
- ciphertext byte length = P.
- GCM tag length = 16 bytes.
- Base64 character/byte length = 4 × ceil((P + 16) / 3).
- outer envelope size = JCS(envelope) byte count; the envelope contains fixed-length salt/nonce/hash fields and the Base64 field above.
- The final file size includes the outer JSON metadata, Base64 text, tag representation inside Base64, and ciphertext. It does not include an external transport wrapper.

The size computation used canonical UTF-8 JSON with sorted keys and no insignificant whitespace. All strings were ASCII or valid Unicode; numeric values in these fixtures were finite integers or simple finite decimals. Payload SHA-256 was calculated from JCS(payload before adding its own payloadSha256 member). The encryption step itself was not run for these size fixtures; AES-GCM preserves plaintext/ciphertext length and the measured envelope field lengths are exact, but this remains a sizing calculation rather than an implementation test.

## 2. Three synthetic scenarios

| Scenario | Synthetic data | JCS plaintext | Ciphertext | GCM tag | Base64(ciphertext||tag) | Final JCS envelope | Over current cap |
|---|---|---:|---:|---:|---:|---:|---:|
| A — Ledger ceiling only | 1 task; 10,000 sequential session operations on that task; all other required collections empty | 3,107,996 B | 3,107,996 B | 16 B | 4,144,016 B | 4,144,398 B | +2,256,962 B |
| B — Representative history | 10,000 operations; 365 daily logs; 500 V2 focus sessions; 30 projects; 50 thoughts; 50 mental-inbox records; 1 task | 3,588,447 B | 3,588,447 B | 16 B | 4,784,620 B | 4,785,002 B | +2,897,566 B |
| C — Large history | 10,000 operations; 500 tasks; 365 daily logs; 500 V2 sessions; 100 projects; 200 thoughts; 200 mental-inbox records | 4,249,679 B | 4,249,679 B | 16 B | 5,666,260 B | 5,666,642 B | +3,779,206 B |

The operations were sequential revisions for taskId 7, with a deterministic UUID per operation, exact previous/target chain, one-second synthetic credit, and ISO timestamps. Other tasks and records use synthetic values only. Scenario C includes additional legacy tasks without credit history; the 10,000 operations remain append-only on task 7. These are modelled data shapes, not output from a production dataset or execution of the application's validator.

**Measured conclusion:** even Scenario A, with every collection except the single task and its 10,000-operation Ledger empty, is 4,144,398 bytes. That is 2,256,962 bytes above the current 1,887,436-byte product limit. The 10,000-operation Ledger ceiling and the 1.8 MiB envelope ceiling are therefore incompatible under this schema/encoding. The specification cannot claim both guarantees.

## 3. How many operations fit this exact synthetic operation shape?

A second calculation held the operation schema and the minimal envelope fixed and varied only the number of sequential operations:

| Operation count | Final envelope size | Current cap result |
|---:|---:|---|
| 4,557 | 1,887,362 B | under cap by 74 B |
| 4,558 | 1,887,778 B | over cap by 342 B |
| 10,000 | 4,144,398 B | over cap by 2,256,962 B |

For this one compact operation shape, 4,557 is the largest count under the current cap. This is **not** a general Ledger capacity promise: record size varies with UUIDs, timestamps, sources, integer digit counts and optional data. It demonstrates that 10,000 cannot fit.

## 4. Exact limit and +1-byte testability

The current cap is 1,887,436 bytes (decimal bytes), which is a product decision, not an Android quota.

Under this v1 envelope with JCS outer JSON and standard padded Base64 ciphertext, the Base64 field length changes in 4-byte increments. With the remaining v1 metadata lengths fixed, valid canonical envelope lengths occupy one residue class modulo 4. For this metadata profile, the measured residue is 2 modulo 4. Therefore a canonical v1 envelope of exactly 1,887,436 bytes (0 modulo 4) is not representable.

A separate structural boundary fixture was sized at 1,887,434 bytes (681 synthetic thoughts: 680 text values of 2,000 ASCII characters and one of 1,665 characters, with all other required groups minimal). This is the largest reachable canonical size below the current limit for that fixture layout. It is a length fixture, not an encrypted artifact and not a passed import test.

This reveals an additional Gate 1A decision:
- Option A: retain 1,887,436 as a raw byte ceiling and test the byte-count guard on a raw byte array of exactly that size and one byte above; document that no valid canonical envelope can occupy the exact ceiling.
- Option B: align the product cap to 1,887,434 bytes, the greatest reachable canonical size under the current v1 envelope encoding, so an actual canonical fixture can be exactly at the cap and a raw +1 byte is rejected before parse.
- Option C: change the envelope representation/encoding in a versioned protocol change.

No option is silently applied in this document. The coordinator must select one before Gate 1A is frozen. In Gate 1B the real Node and Kotlin builders must test size exactly at the chosen boundary and at boundary+1; the over-limit case must reject before replacing/deleting the prior good backup.

## 5. Why no silent data reduction is permitted

- At 10,000 operations the smallest scenario already exceeds the current cap by more than 2.25 MB.
- Removing old entries, compressing without a versioned design, splitting across files, trimming UUIDs/timestamps, or silently changing operation records would violate the append-only contract or alter data.
- The application must refuse export with a specific size-cap reason and leave the prior good cloud file unchanged until a revised product decision is approved.
- The coordinator must choose an explicit product policy before freeze: raise the file cap enough for the supported 10,000-operation guarantee, lower and formally bound the guaranteed operation count while retaining old local history, or revise the envelope/versioning strategy. Do not represent a 10,000-operation storage cap as 10,000 exportable operations while the 1.8 MiB file cap remains.

## 6. Gate evidence classification

| Item | Status | Gate |
|---|---|---|
| Synthetic byte accounting for A/B/C above | CALCULATED independently from the schema and fixed-length crypto rules | Gate 1A design evidence |
| Source-level app export byte measurement | NOT RUN | Gate 1B |
| Real AES-GCM encrypt and final serialized file at maximum | NOT RUN | Gate 1B |
| Exact chosen limit and +1 test in Node and Kotlin | NOT RUN | Gate 1B |
| 10,000-operation end-to-end round-trip | NOT RUN | Gate 1B |
| Android filesystem/cloud transport overhead | NOT RUN; not included in product cap calculation | Gate 1B |

## 7. Recalculation recipe

A reviewer can independently regenerate the same fixture structure and byte counts with any JCS implementation:

1. Construct the Scenario A/B/C objects from the table; use the deterministic task and operation data described above.
2. Compute payloadSha256 = SHA-256(JCS(payload without payloadSha256)).
3. Insert the 64-character lowercase hash; serialize the complete plaintext payload with JCS and UTF-8.
4. Set ciphertext length to plaintext length and tag length to 16 bytes.
5. Set the ciphertext field length to 4 × ceil((plaintext length + 16)/3); fill the field with any Base64 alphabet characters solely for length accounting.
6. Use 24 Base64 characters for the fixed 16-byte salt, 16 for the fixed 12-byte nonce, 64 lowercase hex characters for ciphertextSha256, and serialize the envelope using JCS.
7. Compare the final serialized byte length to 1,887,436. A sizing script must assert every intermediate length and print all counts; it must not invoke app code or write production data.

Example arithmetic for Scenario A:
- P = 3,107,996
- GCM tag = 16
- Base64 length = 4 × ceil(3,108,012 / 3) = 4,144,016
- final JCS envelope = 4,144,398 bytes

**Decision status:** the current size/operation pair is a confirmed Gate 1A blocker. The numerical evidence is complete for these synthetic cases; selecting a corrected product limit/export guarantee remains OPEN. No limit or Ledger-retention rule was changed silently.
