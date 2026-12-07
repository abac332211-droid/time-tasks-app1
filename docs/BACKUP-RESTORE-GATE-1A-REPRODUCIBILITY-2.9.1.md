# Gate 1A Independent Reference Reproducibility

This is a deterministic Python reference calculation and synthetic fixture, not product code, not a Node/Kotlin implementation and not an Android roundtrip.

## Exact environment and command
- Python 3.13.5
- argon2-cffi 25.1.0
- cryptography 46.0.4
- zlib 1.3.1

```sh
python -m pip install argon2-cffi==25.1.0 cryptography==46.0.4
python docs/restore-lab/gate1a_reference.py
```

The script prints exact library/runtime versions, NFC password bytes, salt, derived Argon2id key, payload hash, JCS payload length, GZIP size/hash, ciphertext+tag length, Base64 length and final envelope byte length/hash.

## Expected reference output
- Argon2id profile: v19, memoryKiB19456, timeCost2, parallelism1, output32.
- NFC passphrase UTF-8 hex: `526573746f72654c61622d436166c3a92d32303236`.
- 16-byte salt hex: `000102030405060708090a0b0c0d0e0f`.
- Derived key hex: `b95ba8e9b81dd08037d8441ba89e373296f5ebd58be6c6a517c0b2b8258b45d1`.
- Payload SHA-256: `f2fae196f2c57d80f7a3764c027c3d9076117e295b37a95267a5651233068ec3`.
- JCS bytes 3,107,886; GZIP bytes 187,756; GZIP SHA `bf5fa378d348b3cd64af55039667d15f76b1fcb78d033e31382e3d46de4b356f`.
- ciphertext||tag 187,772 bytes; Base64 chars 250,364.
- complete envelope 250,869 bytes; SHA-256 `bbbe910ed139064579f49824f1445f40a12fe1a3756f0fc5ab6a8ce6f12b0f02`.

## Important limits
The script's fixture canonicalizer supports only the fixture's integer numbers and ASCII object keys; it is not a general RFC8785 implementation. JCS number, Unicode, escaping, sort and parser vectors are separately specified in GOLDEN-VECTORS.
All passphrase/salt/nonce/key/UUIDs are deterministic synthetic test values only; never reuse them in a real backup.
This proves an independent Python profile KAT plus the exact synthetic reference fixture sizes. It does not prove Node v24.23.0, BC/Kotlin output, Android compatibility, APK isolation, Ledger behavior in app code, power-loss durability, physical-device performance or Cloud transport.
