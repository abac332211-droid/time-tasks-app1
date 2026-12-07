# GV-FULL-PIPELINE-001 — deterministic Cloud Envelope v1 vector

Status: Gate 1A independent reference vector; synthetic only. Expected values were calculated with Python 3.13.5, argon2-cffi 25.1.0 and cryptography 46.0.4, independently of Node/Kotlin. No Node or Kotlin result is represented here.

## Fixed input and parameters

Pipeline: passphrase NFC → Argon2id → canonical payload bytes → GZIP → AES-256-GCM → Base64 → canonical envelope.

- Passphrase input (contains e + U+0301): `RestoreLab-Golden-Café-2026`
- NFC passphrase: `RestoreLab-Golden-Café-2026`
- NFC UTF-8 hex: `526573746f72654c61622d476f6c64656e2d436166c3a92d32303236`
- Argon2id: v=19, memoryKiB=19456, timeCost=2, parallelism=1, output=32 bytes
- Salt hex: `000102030405060708090a0b0c0d0e0f` (16 bytes)
- Nonce hex: `303132333435363738393a3b` (12 bytes)
- AES-256-GCM tag: 128 bits
- GZIP: RFC1952 level 6, mtime=0, exactly one member, OS header byte 255
- AAD is exact compact JCS UTF-8, with no BOM, whitespace or trailing newline:

```json
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"compression":{"algorithm":"GZIP","level":6,"maxExpansionRatio":64,"maxUncompressedBytes":10485760},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"saltLengthBytes":16,"timeCost":2,"version":19}}
```

## Synthetic payload

The payload is a small, all-groups fixture: one task, one time-credit session operation (opening balance 0 seconds, target 2 seconds), one daily log, one project, one thought, one mental-inbox item, one legacy focus session, plus settings, stopped focusTimer, focusSettings and notifications. It contains no real user data. All operation IDs and timestamps are fixed. The payload is RFC 8785-style canonical UTF-8 using the fixture's ASCII keys and integer values.

- Payload bytes including `payloadSha256`: **2,536**
- `payloadSha256` (computed over canonical payload before adding the hash member): `9dd74cd45d352ff08ae2405aff6106bba1be35601f05b46bb078184a38fcd010`
- SHA-256 of the final canonical payload bytes including the hash member: `5d87df297e7cfc5388811af84c92d0f63f27ab68b76cf6eeb438b756abed24ab`

## Expected bytes and digests

| Stage | Expected bytes | SHA-256 |
|---|---:|---|
| Argon2id key | 32 | `588ae2abb19699b7d1efffde2452f215349d407f75f656fdf7059ec5912a70dd` |
| Canonical payload | 2,536 | `5d87df297e7cfc5388811af84c92d0f63f27ab68b76cf6eeb438b756abed24ab` |
| GZIP member | 1,065 | `d27133bfdab04f7a537362d52562d55471ed3e432c6c1b54ddb698d0250f6139` |
| AES-GCM ciphertext || tag | 1,081 | `a2f3ec75c6806ac77d32d1a7f472fa241d36a952c21b06639117442df15676c7` |
| Base64(ciphertext || tag) | 1,444 characters | Included in the envelope below |
| Canonical outer envelope | 1,949 | `d855d6e22103d40fe1856b8e0095535db4fa46272c44430f170a7401f5d81657` |

Argon2id output key hex:
`588ae2abb19699b7d1efffde2452f215349d407f75f656fdf7059ec5912a70dd`

Ciphertext||tag Base64:
```
/uo1JMbAYA/j/ZE+bBmHNzC1b0Q/H/GAAiItzwfGngTwhbkrurTToAEjQvdv2PMN92NOq+8a0fkoRfoGH2Y6siL+AbMIdF9rFIHw0ortF4gvzKiuuaXZ3OpqN8WJ8oGOz6spoT5NWpZyd+tveug2lk7Hzh/dWW59b9fwZWe9tA6fwAxlp8v5y+8MW7EVxn4mz1ClLEtdGavPUcTCQTi+nojaK+kHiqIcre1ZM//PCMvVYoxV3A+yZq2SP1jyHh2xpugfKD1S3EsI6X7/nPYtzP3kRZOZ0eSoutKxVG0s1Gt0X+jciKuGRwTZfnjsJoawNOiqlKjLErBofkbJwp/VykNXiwDn1rdRFoMcJ6enxksqT7iJSSL8SSjCBxxBKD1BCBylG0vU1RGTDBHwSSG0GC0PvBhZu/rAuRh2VaCNRV4VCt+MbnQKoLbPsYDlbihpvW3DfypqLu1sneB2Ue2z91VfcOQWFZ7+jZu+EJobxveYeuLgjKkjTv07C7yG3gWidph4rFUwd/dRBivti57UsbTqV6YV91OfVBw7BiXb25GLYq+7IGLgJJy0hNb/j9m6HFVLTPXwo9RfzSJDKPlyZfBhUc9wZ2H/uC09sassk+O9syUz6R88YOWahBYwbFeQGwpTVRrdp0WT3FFOIlWz75MwsmJB3C7pu1nOFd81E1S/ZNSSo3HX3R34Cy9OYqW0bvgp+0g9dYzRCg7q1qsUot9GqtJE9ocKKQf44mX0hjpzVxxSQe3tkPPlg/ntF+7vF3Z0baw/gIryu0auAzC4h7oU7aC8k1ciUr/vuW6sPE0oPPpzdKQlt3DDw+4gr9mb1BndutHrQf21b6NGQiz7OkeFxYHW5936MhWajR2wZ2YFEHIY9b+4bNS9o07H7pFcotLQbvZfX/vIx4bvge1mqV0j0z64pJz4eE58LkGogOgUXku7kBxFTPZCXGHUMRBhKZU5l1/CN1K4FgIooHzYBCuaPW9/YJPoo6N/9yORKJvNO7kFR47xepkpfrNoTRxoCrCXZE+b1kdX2XyfGhLBtW0UzdHRMorrvEHFae0ks5Gehn+jKwZo7u2fBA+et9LznCPJl1Ug4JllE9tGgI1ewh7TbPuJsUoT2DuN7bwI63OvDT6pmLg1XJPi3SQbpb7jvH/V+QqykR7XSRKZZ9VqDSISvJsykw4UxoRK0Ad5l4jnUKRtEs8hMJ065W/qMFbSkmlKmYvKe29C2odvxZTnwlmaaHv8B1YevwBUzBfF9hy13KE5DPdeQhdiLTjCkBOdJ70/rz/nzdTxMZsBTbiOeeJZn22lDp+KRAzqQydu75Jsu2a86Ew3ST57EQViFS8gAZSV9d4KOAwBC19peJSQE6lcXYLM6oo+793Ll7CA6b9LNuiYQ40SkNuPPMMAbrYloHa9H4VYL2HzEzOQJeZ0OeeKrO1+nF55uQ==
```

Canonical envelope UTF-8:
```json
{"cipher":{"name":"AES-256-GCM","tagLengthBits":128},"ciphertext":"/uo1JMbAYA/j/ZE+bBmHNzC1b0Q/H/GAAiItzwfGngTwhbkrurTToAEjQvdv2PMN92NOq+8a0fkoRfoGH2Y6siL+AbMIdF9rFIHw0ortF4gvzKiuuaXZ3OpqN8WJ8oGOz6spoT5NWpZyd+tveug2lk7Hzh/dWW59b9fwZWe9tA6fwAxlp8v5y+8MW7EVxn4mz1ClLEtdGavPUcTCQTi+nojaK+kHiqIcre1ZM//PCMvVYoxV3A+yZq2SP1jyHh2xpugfKD1S3EsI6X7/nPYtzP3kRZOZ0eSoutKxVG0s1Gt0X+jciKuGRwTZfnjsJoawNOiqlKjLErBofkbJwp/VykNXiwDn1rdRFoMcJ6enxksqT7iJSSL8SSjCBxxBKD1BCBylG0vU1RGTDBHwSSG0GC0PvBhZu/rAuRh2VaCNRV4VCt+MbnQKoLbPsYDlbihpvW3DfypqLu1sneB2Ue2z91VfcOQWFZ7+jZu+EJobxveYeuLgjKkjTv07C7yG3gWidph4rFUwd/dRBivti57UsbTqV6YV91OfVBw7BiXb25GLYq+7IGLgJJy0hNb/j9m6HFVLTPXwo9RfzSJDKPlyZfBhUc9wZ2H/uC09sassk+O9syUz6R88YOWahBYwbFeQGwpTVRrdp0WT3FFOIlWz75MwsmJB3C7pu1nOFd81E1S/ZNSSo3HX3R34Cy9OYqW0bvgp+0g9dYzRCg7q1qsUot9GqtJE9ocKKQf44mX0hjpzVxxSQe3tkPPlg/ntF+7vF3Z0baw/gIryu0auAzC4h7oU7aC8k1ciUr/vuW6sPE0oPPpzdKQlt3DDw+4gr9mb1BndutHrQf21b6NGQiz7OkeFxYHW5936MhWajR2wZ2YFEHIY9b+4bNS9o07H7pFcotLQbvZfX/vIx4bvge1mqV0j0z64pJz4eE58LkGogOgUXku7kBxFTPZCXGHUMRBhKZU5l1/CN1K4FgIooHzYBCuaPW9/YJPoo6N/9yORKJvNO7kFR47xepkpfrNoTRxoCrCXZE+b1kdX2XyfGhLBtW0UzdHRMorrvEHFae0ks5Gehn+jKwZo7u2fBA+et9LznCPJl1Ug4JllE9tGgI1ewh7TbPuJsUoT2DuN7bwI63OvDT6pmLg1XJPi3SQbpb7jvH/V+QqykR7XSRKZZ9VqDSISvJsykw4UxoRK0Ad5l4jnUKRtEs8hMJ065W/qMFbSkmlKmYvKe29C2odvxZTnwlmaaHv8B1YevwBUzBfF9hy13KE5DPdeQhdiLTjCkBOdJ70/rz/nzdTxMZsBTbiOeeJZn22lDp+KRAzqQydu75Jsu2a86Ew3ST57EQViFS8gAZSV9d4KOAwBC19peJSQE6lcXYLM6oo+793Ll7CA6b9LNuiYQ40SkNuPPMMAbrYloHa9H4VYL2HzEzOQJeZ0OeeKrO1+nF55uQ==","ciphertextSha256":"a2f3ec75c6806ac77d32d1a7f472fa241d36a952c21b06639117442df15676c7","compression":{"algorithm":"GZIP","level":6,"maxExpansionRatio":64,"maxUncompressedBytes":10485760},"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":{"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"saltLengthBytes":16,"timeCost":2,"version":19},"nonce":"MDEyMzQ1Njc4OTo7","salt":"AAECAwQFBgcICQoLDA0ODw=="}
```

## Reproduction and interpretation

Use Python 3.13.5, `argon2-cffi==25.1.0`, `cryptography==46.0.4`. Derive the key from NFC UTF-8 and the fixed salt; verify the payload hash before adding `payloadSha256`; GZIP with level 6, mtime=0 and OS byte 255; authenticate/encrypt the GZIP member using the fixed AAD and nonce; Base64 encode ciphertext||tag; serialize the outer envelope using compact key-sorted UTF-8.

This vector is a deterministic known-answer test. Production exports use fresh random salt and nonce; two independent exports are **not expected to have identical ciphertext or envelope bytes**. Interoperability compares successful decrypt/verify and exact canonical payload bytes/hash, not ciphertext equality.

Node↔Kotlin tests in both directions remain Gate 1B and are NOT RUN.
