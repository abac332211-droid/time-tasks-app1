#!/usr/bin/env python3
"""Materialize the deterministic GV-SIZE-SCENARIOS-002 reference stages.

Documentation-only fixture tool. Never use its embedded test key/passphrase/salt/
nonces for real data. It emits synthetic bytes only; it is not application code.
"""
from __future__ import annotations
import argparse, base64, hashlib, importlib.util, json, pathlib, subprocess, sys, zlib
from importlib.metadata import version

# Do not leave __pycache__ files in a clean-checkout evidence tree.
sys.dont_write_bytecode = True

EXPECTED_BLOB = "e7dc903875ad7a95be1753aeac2cd6724087321d"
SOURCE_HEAD_EVIDENCE = "a518a7fa273095f46e5ba617e6b54cf58cdae761"
HERE = pathlib.Path(__file__).resolve().parent
SOURCE = HERE / "gate1a_reference.py"

def git(*args: str) -> str:
    try:
        return subprocess.check_output(["git", *args], cwd=HERE, text=True, stderr=subprocess.DEVNULL).strip()
    except Exception:
        return "NOT_AVAILABLE_NO_GIT_CHECKOUT"

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default="build/gv-size-scenarios-002")
    parser.add_argument("--source-head-evidence", default=SOURCE_HEAD_EVIDENCE)
    args = parser.parse_args()
    if not SOURCE.is_file():
        raise SystemExit(f"missing pinned source: {SOURCE}")
    local_blob = git("hash-object", str(SOURCE))
    if local_blob != "NOT_AVAILABLE_NO_GIT_CHECKOUT" and local_blob != EXPECTED_BLOB:
        raise SystemExit(f"source blob mismatch: expected {EXPECTED_BLOB}, got {local_blob}")
    spec = importlib.util.spec_from_file_location("gate1a_reference", SOURCE)
    if spec is None or spec.loader is None:
        raise SystemExit("cannot load the pinned reference source")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)

    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    out = pathlib.Path(args.output_dir).resolve()
    out.mkdir(parents=True, exist_ok=True)
    kdf = {"algorithm":"ARGON2ID","memoryKiB":19456,"parallelism":1,"saltLengthBytes":16,"timeCost":2,"version":19}
    compression = {"algorithm":"GZIP","level":6,"maxExpansionRatio":64,"maxUncompressedBytes":10485760}
    cipher = {"name":"AES-256-GCM","tagLengthBits":128}
    aad_obj = {"cipher":cipher,"compression":compression,"envelopeVersion":1,"format":"com.abac332211.timetasks.android-cloud-backup","kdf":kdf}
    aad = mod.canonical(aad_obj).encode("utf-8")

    manifest = {
        "vector_family":"GV-SIZE-SCENARIOS-002",
        "status":"CANDIDATE_NOT_COORDINATOR_APPROVED",
        "source_head_evidence":args.source_head_evidence,
        "source_path":"docs/restore-lab/gate1a_reference.py",
        "source_blob_sha1_expected":EXPECTED_BLOB,
        "source_blob_sha1_local":local_blob,
        "git_head_at_execution":git("rev-parse","HEAD"),
        "git_status_at_execution":git("status","--short"),
        "python":sys.version.split()[0],
        "argon2_cffi":version("argon2-cffi"),
        "cryptography":version("cryptography"),
        "zlib_compile":zlib.ZLIB_VERSION,
        "zlib_runtime":zlib.ZLIB_RUNTIME_VERSION,
        "password_nfc_utf8_hex":mod.PASSWORD_NFC.hex(),
        "salt_hex":mod.SALT.hex(),
        "argon2id_key_hex":mod.KEY.hex(),
        "kdf":kdf,"compression":compression,"cipher":cipher,
        "aad":{"bytes":len(aad),"sha256":hashlib.sha256(aad).hexdigest()},
        "scenarios":{},
    }
    for name, sizes in mod.SCENARIOS.items():
        payload, meta = mod.make_payload(*sizes)
        payload_hash = hashlib.sha256(mod.canonical(payload).encode("utf-8")).hexdigest()
        payload["payloadSha256"] = payload_hash
        jcs = mod.canonical(payload).encode("utf-8")
        gz = mod.canonical_gzip(jcs)
        inflater = zlib.decompressobj(wbits=31)
        inflated = inflater.decompress(gz) + inflater.flush()
        if not inflater.eof or inflater.unused_data or inflated != jcs:
            raise SystemExit(f"{name}: GZIP one-member round-trip failed")
        if len(jcs) > 10485760 or len(jcs)/len(gz) > 64:
            raise SystemExit(f"{name}: inflated resource policy failed")
        nonce = mod.SCENARIO_NONCES[name]
        combined = AESGCM(mod.KEY).encrypt(nonce, gz, aad)
        ciphertext, tag = combined[:-16], combined[-16:]
        encoded = base64.b64encode(combined)
        envelope = {
            "format":"com.abac332211.timetasks.android-cloud-backup",
            "envelopeVersion":1,"kdf":kdf,
            "salt":base64.b64encode(mod.SALT).decode("ascii"),
            "compression":compression,"cipher":cipher,
            "nonce":base64.b64encode(nonce).decode("ascii"),
            "ciphertext":encoded.decode("ascii"),
            "ciphertextSha256":hashlib.sha256(combined).hexdigest(),
        }
        env = mod.canonical(envelope).encode("utf-8")
        if len(env) > 1900000:
            raise SystemExit(f"{name}: envelope exceeds 1,900,000 bytes")
        stages = {
            "payload.jcs.json":jcs,"gzip.member.gz":gz,
            "ciphertext.bin":ciphertext,"tag.bin":tag,
            "ciphertext-and-tag.bin":combined,
            "ciphertext-and-tag.base64.txt":encoded,
            "envelope.canonical.json":env,"aad.canonical.json":aad,
        }
        stage_manifest = {}
        target = out/name
        target.mkdir(parents=True, exist_ok=True)
        for filename, raw in stages.items():
            (target/filename).write_bytes(raw)
            stage_manifest[filename] = {"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest()}
        manifest["scenarios"][name] = {
            "counts":{k:meta[k] for k in ("tasks","operations","sessions","dailyLogs","projects","thoughts","mentalInbox")},
            "operationKinds":meta["operationKinds"],"operationSources":meta["operationSources"],
            "uniqueLedgerTimestamps":meta["uniqueOperationTimestamps"],
            "payloadBytes":len(jcs),"payloadSha256WithoutSelfMember":payload_hash,
            "gzipBytes":len(gz),"gzipSha256":hashlib.sha256(gz).hexdigest(),
            "gzipExpansionRatio":round(len(jcs)/len(gz),6),
            "kdfKeyHex":mod.KEY.hex(),"nonceHex":nonce.hex(),
            "ciphertextBytes":len(ciphertext),"tagHex":tag.hex(),
            "ciphertextPlusTagBytes":len(combined),
            "ciphertextPlusTagSha256":hashlib.sha256(combined).hexdigest(),
            "base64Characters":len(encoded),"finalEnvelopeBytes":len(env),
            "finalEnvelopeSha256":hashlib.sha256(env).hexdigest(),
            "capHeadroomBytes":1900000-len(env),"stages":stage_manifest,
        }
    manifest["archive_notice"] = "Raw stage files can be materialized by rerunning this helper; stage-manifest contains per-stage SHA-256. Deterministic cryptographic material is test-only."
    (out/"stage-manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(manifest,ensure_ascii=False,indent=2))

if __name__ == "__main__":
    main()
