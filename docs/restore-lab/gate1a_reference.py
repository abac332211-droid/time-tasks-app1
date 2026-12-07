#!/usr/bin/env python3
"""Independent Restore Lab Gate 1A reference calculation.

Specification/fixture calculator only: not product code, Node/Kotlin code or
an application round-trip. The canonicalizer is deliberately limited to this
fixture's ASCII object keys and integer JSON numbers.
"""
from __future__ import annotations
import base64, gzip, hashlib, json, unicodedata
from importlib.metadata import version
from argon2.low_level import Type, hash_secret_raw
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def canonical(value: object) -> str:
    if value is None: return "null"
    if value is True: return "true"
    if value is False: return "false"
    if isinstance(value, str): return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, int): return str(value)
    if isinstance(value, float): raise TypeError("fixture uses integer numbers only")
    if isinstance(value, list): return "[" + ",".join(canonical(v) for v in value) + "]"
    if isinstance(value, dict):
        keys = sorted(value.keys(), key=lambda k: k.encode("utf-16-be"))
        return "{" + ",".join(canonical(k) + ":" + canonical(value[k]) for k in keys) + "}"
    raise TypeError(type(value).__name__)


def operation_uuid(n: int) -> str:
    return f"00000000-0000-4000-8000-{n:012x}"


def make_payload() -> dict:
    operations = []
    for rev in range(1, 10_001):
        oid = operation_uuid(rev)
        operations.append({
            "recordVersion": 1, "operationId": oid, "kind": "session",
            "taskId": 1, "revision": rev,
            "previousSeconds": None if rev == 1 else rev - 1,
            "targetSeconds": rev, "source": "measured", "sessionId": oid,
            "createdAt": f"2026-12-07T00:{(rev // 60) % 60:02d}:{rev % 60:02d}.000Z",
            "measuredSeconds": 1, "creditedSeconds": 1,
        })
    last = operation_uuid(10_000)
    task = {
        "id": 1, "name": "Synthetic 10k Ledger task", "status": "done",
        "type": "معرفية", "expected": 10_000, "actual": 166,
        "actualSeconds": 10_000, "creditRevision": 10_000,
        "creditSchemaVersion": 1, "lastCreditOperationId": last,
        "plannedDate": "2026-12-07", "plannedTime": "00:00",
        "completedAt": "2026-12-07T00:00:00",
    }
    backup = {
        "backupFormatVersion": 2, "exportedAt": "2026-12-07T00:00:00",
        "appVersion": "2.9.0", "schemaVersion": 2,
        "data": {
            "settings": {"lastTaskId": 1}, "tasks": [task], "dailyLogs": [],
            "creditOperations": operations, "focusSessions": [],
            "focusTimer": {
                "mode": "stopwatch", "phase": "work", "running": False,
                "baseElapsed": 0, "elapsedRemainderMs": 0, "startedAt": None,
                "cyclePosition": 0, "taskId": None, "sessionStartAt": None,
                "awaitingConfirmation": False, "pendingPhaseEndedAt": None,
                "clockAdjusted": False,
            },
            "mentalInbox": [], "thoughts": [], "projects": [],
            "focusSettings": {"workMin": 25, "shortMin": 5, "longMin": 15},
            "notifications": {"enabled": False},
        },
    }
    return {
        "payloadSchemaVersion": 1,
        "backupId": "123e4567-e89b-42d3-a456-426614174000",
        "createdAt": "2026-12-07T00:00:00.000Z", "appVersion": "2.9.0",
        "storageSchemaVersion": 2, "source": "android-cloud-backup", "backup": backup,
    }


def main() -> None:
    password_input = "RestoreLab-Cafe\u0301-2026"
    password = unicodedata.normalize("NFC", password_input).encode("utf-8")
    salt = bytes(range(16))
    key = hash_secret_raw(secret=password, salt=salt, time_cost=2, memory_cost=19_456,
                          parallelism=1, hash_len=32, type=Type.ID, version=19)
    payload = make_payload()
    payload_hash = hashlib.sha256(canonical(payload).encode("utf-8")).hexdigest()
    payload["payloadSha256"] = payload_hash
    plaintext = canonical(payload).encode("utf-8")
    aad_object = {
        "cipher": {"name": "AES-256-GCM", "tagLengthBits": 128},
        "compression": {"algorithm": "GZIP", "level": 6, "maxExpansionRatio": 64,
                        "maxUncompressedBytes": 10_485_760},
        "envelopeVersion": 1,
        "format": "com.abac332211.timetasks.android-cloud-backup",
        "kdf": {"algorithm": "ARGON2ID", "memoryKiB": 19_456, "parallelism": 1,
                "saltLengthBytes": 16, "timeCost": 2, "version": 19},
    }
    aad = canonical(aad_object).encode("utf-8")
    compressed = gzip.compress(plaintext, compresslevel=6, mtime=0)
    nonce = bytes.fromhex("101112131415161718191a1b")
    cttag = AESGCM(key).encrypt(nonce, compressed, aad)
    envelope = {
        "format": "com.abac332211.timetasks.android-cloud-backup", "envelopeVersion": 1,
        "kdf": aad_object["kdf"], "salt": base64.b64encode(salt).decode("ascii"),
        "compression": aad_object["compression"], "cipher": aad_object["cipher"],
        "nonce": base64.b64encode(nonce).decode("ascii"),
        "ciphertext": base64.b64encode(cttag).decode("ascii"),
        "ciphertextSha256": hashlib.sha256(cttag).hexdigest(),
    }
    file_bytes = canonical(envelope).encode("utf-8")
    print(json.dumps({
        "python": __import__("sys").version.split()[0], "argon2_cffi": version("argon2-cffi"),
        "cryptography": version("cryptography"), "argon2id_key_hex": key.hex(),
        "password_nfc_utf8_hex": password.hex(), "salt_hex": salt.hex(),
        "payload_sha256": payload_hash, "payload_jcs_bytes": len(plaintext),
        "gzip_bytes": len(compressed), "gzip_sha256": hashlib.sha256(compressed).hexdigest(),
        "ciphertext_plus_tag_bytes": len(cttag), "ciphertext_base64_chars": len(envelope["ciphertext"]),
        "final_envelope_bytes": len(file_bytes),
        "final_envelope_sha256": hashlib.sha256(file_bytes).hexdigest(),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__": main()
