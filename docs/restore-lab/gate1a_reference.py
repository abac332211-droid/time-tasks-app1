#!/usr/bin/env python3
"""Deterministic synthetic Gate 1A reference for GZIP -> AES-256-GCM -> Base64.

This is documentation/reference-fixture code only. It is not application code,
not the Node or Kotlin codec, and not an Android/Cloud transport test.
All values, IDs, salts, nonces and timestamps are synthetic and deterministic.
The fixture canonicalizer intentionally supports ASCII object keys and integer
JSON numbers only; general JCS behavior is covered by separate golden vectors.
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import gzip
import hashlib
import json
import sys
import unicodedata
import zlib
from importlib.metadata import version

from argon2.low_level import Type, hash_secret_raw
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

PROJECT_CAP_BYTES = 1_900_000
MAX_INFLATED_BYTES = 10_485_760
MAX_EXPANSION_RATIO = 64
BASE_TIME = dt.datetime(2026, 12, 7, tzinfo=dt.timezone.utc)
PASSWORD_INPUT = "RestoreLab-Cafe\u0301-2026"
PASSWORD_NFC = unicodedata.normalize("NFC", PASSWORD_INPUT).encode("utf-8")
SALT = bytes(range(16))
KEY = hash_secret_raw(
    PASSWORD_NFC, SALT, time_cost=2, memory_cost=19_456,
    parallelism=1, hash_len=32, type=Type.ID, version=19,
)


def canonical(value: object) -> str:
    """Fixture-only JCS subset: ASCII property names and integer numbers."""
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        raise TypeError("reference fixtures intentionally use integer JSON numbers")
    if isinstance(value, list):
        return "[" + ",".join(canonical(item) for item in value) + "]"
    if isinstance(value, dict):
        keys = sorted(value.keys(), key=lambda key: key.encode("utf-16-be"))
        return "{" + ",".join(
            canonical(key) + ":" + canonical(value[key]) for key in keys
        ) + "}"
    raise TypeError(type(value).__name__)


def iso(value: dt.datetime) -> str:
    return value.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def timestamp(sequence: int) -> str:
    return iso(BASE_TIME + dt.timedelta(seconds=sequence))


def operation_uuid(sequence: int) -> str:
    return f"00000000-0000-4000-8000-{sequence:012x}"


def utf16_units(value: str) -> int:
    return len(value.encode("utf-16-le")) // 2


def fit_utf16(value: str, limit: int) -> str:
    output = []
    used = 0
    for char in value:
        units = 2 if ord(char) > 0xFFFF else 1
        if used + units > limit:
            break
        output.append(char)
        used += units
    return "".join(output) + ("م" * (limit - used))


ARABIC_WORDS = [
    "تركيز", "إنجاز", "مراجعة", "تخطيط", "معرفة",
    "مهمة", "مشروع", "تقدم", "ملاحظة", "زمن",
]
ENGLISH_WORDS = [
    "focus", "review", "planning", "delivery", "archive",
    "session", "ledger", "restore", "checkpoint", "quality",
]


def varied_text(seed: int, limit: int, prefix: str) -> str:
    chunks = [prefix]
    used = utf16_units(prefix)
    index = 0
    while used < limit:
        arabic = ARABIC_WORDS[(seed + index * 3) % len(ARABIC_WORDS)]
        english = ENGLISH_WORDS[(seed * 7 + index * 5) % len(ENGLISH_WORDS)]
        token = f" {arabic}-{english}-{(seed * 101 + index * 17) % 997:03d} "
        chunks.append(token)
        used += utf16_units(token)
        index += 1
    return fit_utf16("".join(chunks), limit)


def make_payload(
    operation_count: int,
    task_count: int,
    session_count: int,
    daily_count: int,
    project_count: int,
    thought_count: int,
    mental_count: int,
) -> tuple[dict, dict]:
    projects = []
    for project_id in range(1, project_count + 1):
        projects.append({
            "id": project_id,
            "name": varied_text(
                project_id, min(200, 190 + (project_id % 11)),
                f"مشروع {project_id} — Restore Lab / ",
            ),
            "description": varied_text(
                project_id + 20, [120, 480, 850, 1000][project_id % 4],
                f"وصف اصطناعي للمشروع {project_id}. ",
            ),
            "status": ["active", "paused", "completed"][project_id % 3],
            "targetDate": (BASE_TIME.date() + dt.timedelta(days=30 + project_id)).isoformat(),
            "createdAt": timestamp(100_000 + project_id),
            "updatedAt": None if project_id % 2 else timestamp(110_000 + project_id),
            "completedAt": timestamp(120_000 + project_id) if project_id % 3 == 2 else None,
        })

    balances = {
        task_id: (None if task_id % 3 else 45 * task_id)
        for task_id in range(1, task_count + 1)
    }
    revisions = {task_id: 0 for task_id in range(1, task_count + 1)}
    last_operation_ids = {task_id: None for task_id in range(1, task_count + 1)}
    operations = []
    session_operations = []
    kind_counts = {"session": 0, "manual_adjustment": 0}
    source_counts = {
        "measured": 0, "user_adjusted": 0, "manual_adjustment": 0,
    }

    # Assign timestamps in strict one-second sequence before canonical Ledger
    # sorting. The final array is sorted by taskId/revision, not createdAt.
    for sequence in range(1, operation_count + 1):
        task_id = ((sequence - 1) % task_count) + 1
        revisions[task_id] += 1
        operation_id = operation_uuid(sequence)
        previous_seconds = balances[task_id]

        if sequence % 17 == 0 and revisions[task_id] > 1:
            source = "manual_adjustment"
            target_seconds = (0 if previous_seconds is None else previous_seconds) + 30 + sequence % 41
            operation = {
                "recordVersion": 1,
                "operationId": operation_id,
                "kind": "manual_adjustment",
                "taskId": task_id,
                "revision": revisions[task_id],
                "previousSeconds": previous_seconds,
                "targetSeconds": target_seconds,
                "source": source,
                "sessionId": None,
                "createdAt": timestamp(sequence),
            }
            kind_counts["manual_adjustment"] += 1
            source_counts[source] += 1
        else:
            source = "user_adjusted" if sequence % 7 == 0 else "measured"
            measured_seconds = 90 + (sequence * 13) % 1800
            credited_seconds = measured_seconds + (
                37 + sequence % 61 if source == "user_adjusted" else 0
            )
            target_seconds = (0 if previous_seconds is None else previous_seconds) + credited_seconds
            operation = {
                "recordVersion": 1,
                "operationId": operation_id,
                "kind": "session",
                "taskId": task_id,
                "revision": revisions[task_id],
                "previousSeconds": previous_seconds,
                "targetSeconds": target_seconds,
                "source": source,
                "sessionId": operation_id,
                "createdAt": timestamp(sequence),
                "measuredSeconds": measured_seconds,
                "creditedSeconds": credited_seconds,
            }
            kind_counts["session"] += 1
            source_counts[source] += 1
            session_operations.append((operation, measured_seconds, credited_seconds))

        balances[task_id] = target_seconds
        last_operation_ids[task_id] = operation_id
        operations.append(operation)

    operations.sort(key=lambda row: (row["taskId"], row["revision"]))

    tasks = []
    for task_id in range(1, task_count + 1):
        status = ["pending", "done", "cancelled"][task_id % 3]
        completed_at = "2026-12-06T12:00:00" if status == "done" else None
        actual_seconds = balances[task_id]
        project_id = (
            None if task_id % 4 == 0
            else ((task_id - 1) % project_count) + 1
        )
        tasks.append({
            "id": task_id,
            "name": varied_text(
                task_id, min(180, 35 + (task_id % 3) * 35),
                f"مهمة {task_id} / task-{task_id} — ",
            ),
            "type": ["معرفية", "إدارية", "إبداعية", "اجتماعية"][task_id % 4],
            "status": status,
            "expected": 30 + (task_id % 9) * 15,
            "actual": None if actual_seconds is None else actual_seconds // 60,
            "plannedDate": (
                BASE_TIME.date() + dt.timedelta(days=task_id % 30)
            ).isoformat(),
            "plannedTime": f"{(task_id * 3) % 24:02d}:{(task_id * 7) % 60:02d}",
            "completedAt": completed_at,
            "createdAt": int(
                (BASE_TIME + dt.timedelta(days=task_id)).timestamp() * 1000
            ),
            "projectId": project_id,
            "priority": [None, "urgent", "high", "low"][task_id % 4],
            "recurrence": [None, "daily", "weekdays", "weekly", "monthly"][task_id % 5],
            "checklist": [
                {"text": f"عنصر تحقق {task_id}-أ — verify", "done": bool(task_id % 2)},
                {"text": f"عنصر تحقق {task_id}-ب — preserve history", "done": bool(task_id % 3 == 0)},
            ],
            "actualSeconds": actual_seconds,
            "creditRevision": revisions[task_id],
            "creditSchemaVersion": 1,
            "lastCreditOperationId": last_operation_ids[task_id],
            "_recurringGenerated": bool(task_id % 5 == 0),
            "_sourceTaskId": (
                task_id - 1 if task_id > 1 else None
            ) if task_id % 5 == 0 else None,
        })

    # Up to 497 linked V2 sessions plus three explicit unlinked interrupted
    # sessions; the source maximum is 500 and the fixture never exceeds it.
    if session_count > len(session_operations) + 3:
        raise ValueError("session_count exceeds available synthetic operations")
    sessions = []
    linked_session_count = max(0, session_count - 3)
    for index, (operation, measured, credited) in enumerate(
        session_operations[:linked_session_count], start=1
    ):
        ended = BASE_TIME + dt.timedelta(seconds=operation_count + index)
        started = ended - dt.timedelta(seconds=measured)
        sessions.append({
            "recordVersion": 2,
            "id": index,
            "sessionId": operation["operationId"],
            "transactionId": operation["operationId"],
            "mode": "stopwatch",
            "phase": "work",
            "taskId": operation["taskId"],
            "taskName": tasks[operation["taskId"] - 1]["name"],
            "activeDurationMs": measured * 1000,
            "plannedDurationMs": None,
            "durationSec": measured,
            "creditedSeconds": credited,
            "creditSource": operation["source"],
            "outcome": "stopped",
            "clockSource": [
                "android_elapsed_realtime", "performance_now", "mixed",
            ][index % 3],
            "clockTrust": "trusted",
            "clockAdjusted": False,
            "startedAt": iso(started),
            "endedAt": iso(ended),
            "completed": False,
        })

    for index in range(min(3, session_count)):
        sessions.append({
            "recordVersion": 2,
            "id": len(sessions) + 1,
            "sessionId": operation_uuid(20_000 + index),
            "mode": "pomodoro",
            "phase": "short-break",
            "taskId": None,
            "activeDurationMs": 0,
            "plannedDurationMs": 300_000,
            "durationSec": 0,
            "creditedSeconds": 0,
            "creditSource": "none",
            "outcome": "interrupted",
            "clockSource": "mixed",
            "clockTrust": "partial",
            "clockAdjusted": False,
            "startedAt": None,
            "endedAt": None,
            "completed": False,
        })

    daily_logs = []
    for index in range(daily_count):
        day = (BASE_TIME.date() - dt.timedelta(days=index)).isoformat()
        midnight = BASE_TIME - dt.timedelta(days=index)
        daily_logs.append({
            "date": day,
            "control": index % 5 + 1,
            "execution": (index + 2) % 5 + 1,
            "wellbeing": (index + 3) % 5 + 1,
            "energy": ["منخفض", "متوسط", "مرتفع"][index % 3],
            "distractions": index % 8,
            "bufferUsed": f"{index % 30} دقيقة — focus buffer",
            "mentalTask": varied_text(
                index + 3, 160 + (index % 5) * 20, f"مراجعة يومية {index} — "
            ),
            "mentalNext": varied_text(
                index + 7, 120 + (index % 4) * 17, f"الخطوة التالية {index} — "
            ),
            "createdAt": int(midnight.timestamp() * 1000),
            "updatedAt": int((midnight + dt.timedelta(hours=8)).timestamp() * 1000),
        })

    thoughts = []
    for index in range(thought_count):
        thoughts.append({
            "id": index + 1,
            "text": varied_text(
                index + 41, [340, 1200, 2000][index % 3],
                f"خاطرة {index + 1} — OpenAI-independent synthetic Arabic/English note. ",
            ),
            "createdAt": timestamp(200_000 + index),
            "updatedAt": None if index % 2 else timestamp(210_000 + index),
        })

    mental_inbox = []
    for index in range(mental_count):
        mental_inbox.append({
            "id": index + 1,
            "text": varied_text(
                index + 73, [250, 450, 500][index % 3], f"فكرة {index + 1} — "
            ),
            "next": varied_text(
                index + 93, [130, 390, 500][index % 3], f"خطوة {index + 1} — "
            ),
            "createdAt": timestamp(300_000 + index),
            "resolvedAt": None if index % 3 else timestamp(310_000 + index),
            "convertedTaskId": None if index % 2 else (index % task_count) + 1,
        })

    payload = {
        "payloadSchemaVersion": 1,
        "backupId": "123e4567-e89b-42d3-a456-426614174000",
        "createdAt": "2026-12-07T12:00:00.000Z",
        "appVersion": "2.9.1",
        "storageSchemaVersion": 2,
        "source": "android-cloud-backup",
        "backup": {
            "backupFormatVersion": 2,
            "exportedAt": "2026-12-07T00:00:00",
            "appVersion": "2.9.1",
            "schemaVersion": 2,
            "data": {
                "settings": {
                    "operationalDayStart": 4,
                    "firstUseDate": "2026-01-01",
                    "darkMode": False,
                    "themeMode": "system",
                    "lastTaskId": task_count,
                    "lastRecurringDates": {
                        "weekly": "2026-12-07", "daily": "2026-12-06",
                    },
                },
                "tasks": tasks,
                "dailyLogs": daily_logs,
                "creditOperations": operations,
                "projects": projects,
                "thoughts": thoughts,
                "mentalInbox": mental_inbox,
                "focusSessions": sessions,
                "focusTimer": {
                    "mode": "stopwatch",
                    "phase": "work",
                    "running": False,
                    "baseElapsed": 0,
                    "elapsedRemainderMs": 0,
                    "startedAt": None,
                    "cyclePosition": 0,
                    "taskId": None,
                    "sessionStartAt": None,
                    "awaitingConfirmation": False,
                    "pendingPhaseEndedAt": None,
                    "clockAdjusted": False,
                },
                "focusSettings": {
                    "workMin": 25, "shortMin": 5, "longMin": 15,
                },
                "notifications": {"enabled": False},
            },
        },
    }

    ordered_timestamps = [
        timestamp(sequence) for sequence in range(1, operation_count + 1)
    ]
    task_operation_counts = list(revisions.values())
    metadata = {
        "tasks": task_count,
        "operations": operation_count,
        "sessions": len(sessions),
        "dailyLogs": daily_count,
        "projects": project_count,
        "thoughts": thought_count,
        "mentalInbox": mental_count,
        "operationKinds": kind_counts,
        "operationSources": source_counts,
        "minOperationsPerTask": min(task_operation_counts),
        "maxOperationsPerTask": max(task_operation_counts),
        "uniqueOperationTimestamps": len(set(row["createdAt"] for row in operations)),
        "operationTimestampCount": len(operations),
        "operationTimestampsStrictlySequential": (
            all(
                dt.datetime.fromisoformat(ordered_timestamps[i].replace("Z", "+00:00"))
                < dt.datetime.fromisoformat(ordered_timestamps[i + 1].replace("Z", "+00:00"))
                for i in range(len(ordered_timestamps) - 1)
            )
        ),
        "maxThoughtUtf16Units": max(
            (utf16_units(row["text"]) for row in thoughts), default=0
        ),
        "maxMentalTextUtf16Units": max(
            (utf16_units(row["text"]) for row in mental_inbox), default=0
        ),
        "maxMentalNextUtf16Units": max(
            (utf16_units(row["next"]) for row in mental_inbox), default=0
        ),
        "maxProjectDescriptionUtf16Units": max(
            (utf16_units(row["description"]) for row in projects), default=0
        ),
        "maxProjectNameUtf16Units": max(
            (utf16_units(row["name"]) for row in projects), default=0
        ),
    }

    # Structural assertions for this reference fixture (not app-validator tests).
    data = payload["backup"]["data"]
    assert len(operations) == operation_count
    assert len({row["operationId"] for row in operations}) == operation_count
    assert metadata["uniqueOperationTimestamps"] == operation_count
    assert metadata["operationTimestampsStrictlySequential"]
    assert len(sessions) <= 500
    assert all(data[group] for group in (
        "tasks", "dailyLogs", "creditOperations", "projects", "thoughts",
        "mentalInbox", "focusSessions",
    ))
    assert set(data) == {
        "settings", "tasks", "dailyLogs", "creditOperations", "projects",
        "thoughts", "mentalInbox", "focusSessions", "focusTimer",
        "focusSettings", "notifications",
    }
    for task in tasks:
        assert task["creditRevision"] == revisions[task["id"]]
        assert task["lastCreditOperationId"] == last_operation_ids[task["id"]]
        assert task["actualSeconds"] == balances[task["id"]]
        assert task["actual"] == task["actualSeconds"] // 60
    return payload, metadata


def canonical_gzip(plaintext: bytes) -> bytes:
    # RFC1952 single member, level 6, fixed MTIME=0. Normalize OS=255 to avoid
    # host-specific header output; the trailer CRC32 and ISIZE remain intact.
    member = bytearray(gzip.compress(plaintext, compresslevel=6, mtime=0))
    if len(member) < 18 or member[:3] != b"\x1f\x8b\x08":
        raise AssertionError("unexpected GZIP member header")
    member[9] = 255
    return bytes(member)


def run_scenario(name: str, sizes: tuple[int, ...]) -> dict:
    payload, metadata = make_payload(*sizes)
    payload_hash = hashlib.sha256(canonical(payload).encode("utf-8")).hexdigest()
    payload["payloadSha256"] = payload_hash
    plaintext = canonical(payload).encode("utf-8")

    compressed = canonical_gzip(plaintext)
    inflater = zlib.decompressobj(wbits=31)
    inflated = inflater.decompress(compressed) + inflater.flush()
    if not inflater.eof or inflater.unused_data:
        raise AssertionError("reference must emit exactly one complete GZIP member")
    if inflated != plaintext:
        raise AssertionError("GZIP roundtrip mismatch")
    expansion_ratio = len(inflated) / len(compressed)
    if len(inflated) > MAX_INFLATED_BYTES:
        raise AssertionError("fixture exceeds the 10 MiB inflated-data limit")
    if expansion_ratio > MAX_EXPANSION_RATIO:
        raise AssertionError("fixture exceeds the 64:1 expansion-ratio limit")

    compression = {
        "algorithm": "GZIP",
        "level": 6,
        "maxExpansionRatio": MAX_EXPANSION_RATIO,
        "maxUncompressedBytes": MAX_INFLATED_BYTES,
    }
    kdf = {
        "algorithm": "ARGON2ID",
        "memoryKiB": 19_456,
        "parallelism": 1,
        "saltLengthBytes": 16,
        "timeCost": 2,
        "version": 19,
    }
    cipher = {"name": "AES-256-GCM", "tagLengthBits": 128}
    aad_object = {
        "cipher": cipher,
        "compression": compression,
        "envelopeVersion": 1,
        "format": "com.abac332211.timetasks.android-cloud-backup",
        "kdf": kdf,
    }
    aad = canonical(aad_object).encode("utf-8")
    nonce = SCENARIO_NONCES[name]
    if len(nonce) != 12:
        raise AssertionError(f"{name}: AES-GCM nonce must be exactly 12 bytes")
    ciphertext_and_tag = AESGCM(KEY).encrypt(nonce, compressed, aad)

    envelope = {
        "format": "com.abac332211.timetasks.android-cloud-backup",
        "envelopeVersion": 1,
        "kdf": kdf,
        "salt": base64.b64encode(SALT).decode("ascii"),
        "compression": compression,
        "cipher": cipher,
        "nonce": base64.b64encode(nonce).decode("ascii"),
        "ciphertext": base64.b64encode(ciphertext_and_tag).decode("ascii"),
        "ciphertextSha256": hashlib.sha256(ciphertext_and_tag).hexdigest(),
    }
    final_file = canonical(envelope).encode("utf-8")
    if len(final_file) > PROJECT_CAP_BYTES:
        raise AssertionError("synthetic scenario exceeds the 1,900,000-byte product cap")

    metadata.update({
        "nonceHex": nonce.hex(),
        "payloadJcsBytes": len(plaintext),
        "payloadSha256": payload_hash,
        "gzipBytes": len(compressed),
        "gzipSha256": hashlib.sha256(compressed).hexdigest(),
        "gzipExpansionRatio": round(expansion_ratio, 6),
        "ciphertextPlusTagBytes": len(ciphertext_and_tag),
        "ciphertextPlusTagSha256": hashlib.sha256(ciphertext_and_tag).hexdigest(),
        "ciphertextBase64Chars": len(envelope["ciphertext"]),
        "finalEnvelopeBytes": len(final_file),
        "finalEnvelopeSha256": hashlib.sha256(final_file).hexdigest(),
        "projectCapBytes": PROJECT_CAP_BYTES,
        "capHeadroomBytes": PROJECT_CAP_BYTES - len(final_file),
    })
    return metadata


SCENARIOS = {
    "small": (120, 3, 30, 14, 2, 3, 4),
    "representative": (2_500, 12, 240, 180, 12, 25, 25),
    "large": (10_000, 40, 500, 365, 30, 50, 50),
}

# Deterministic 96-bit IVs for reference sizing only. The same derived key is
# used by all three fixtures, so every scenario must have a distinct nonce.
SCENARIO_NONCES = {
    "small": bytes.fromhex("a0a1a2a3a4a5a6a7a8a9aaab"),
    "representative": bytes.fromhex("b0b1b2b3b4b5b6b7b8b9babb"),
    "large": bytes.fromhex("c0c1c2c3c4c5c6c7c8c9cacb"),
}
if set(SCENARIO_NONCES) != set(SCENARIOS):
    raise AssertionError("every and only defined size scenario must have one nonce")
if any(len(nonce) != 12 for nonce in SCENARIO_NONCES.values()):
    raise AssertionError("every scenario nonce must be exactly 96 bits")
if len({(KEY, nonce) for nonce in SCENARIO_NONCES.values()}) != len(SCENARIO_NONCES):
    raise AssertionError("AES-GCM (key, nonce) pair reused across size scenarios")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--scenario", choices=("small", "representative", "large", "all"),
        default="all",
    )
    args = parser.parse_args()
    selected = SCENARIOS if args.scenario == "all" else {args.scenario: SCENARIOS[args.scenario]}
    output = {
        "python": sys.version.split()[0],
        "argon2_cffi": version("argon2-cffi"),
        "cryptography": version("cryptography"),
        "zlib": zlib.ZLIB_VERSION,
        "argon2id_key_hex": KEY.hex(),
        "password_nfc_utf8_hex": PASSWORD_NFC.hex(),
        "salt_hex": SALT.hex(),
        "scenario_nonces_hex": {
            name: SCENARIO_NONCES[name].hex() for name in selected
        },
        "key_nonce_pairs_unique": (
            len({(KEY, nonce) for nonce in SCENARIO_NONCES.values()})
            == len(SCENARIO_NONCES)
        ),
        "compression_order": "JCS -> GZIP RFC1952 level6, single member -> AES-256-GCM -> Base64/JCS envelope",
        "scenarios": {
            name: run_scenario(name, sizes) for name, sizes in selected.items()
        },
    }
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
