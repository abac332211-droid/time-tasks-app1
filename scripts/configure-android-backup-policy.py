#!/usr/bin/env python3
"""Generate a fail-closed Android Auto Backup policy for the generated Capacitor app.

API 24-27: no automatic backup.
API 28-30: cloud backup only when client-side encryption is available.
API 31+: cloud backup only; device-to-device and cross-platform transfer denied.
The payload file is intentionally provisioned by a later native-plugin change.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path
import xml.etree.ElementTree as ET

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)
BACKUP_PATH = "timetasks/cloud-backup-v1.json"
DOMAINS = (
    "root", "file", "database", "sharedpref", "external",
    "device_root", "device_file", "device_database", "device_sharedpref",
)

def tag(name: str) -> str:
    return f"{{{ANDROID_NS}}}{name}"

def deny_all(parent: ET.Element) -> None:
    for domain in DOMAINS:
        ET.SubElement(parent, "exclude", {tag("domain"): domain, tag("path"): "."})

def build_legacy_rules(encrypted_cloud_only: bool) -> str:
    root = ET.Element("full-backup-content")
    if encrypted_cloud_only:
        ET.SubElement(root, "include", {
            tag("domain"): "file",
            tag("path"): BACKUP_PATH,
            tag("requireFlags"): "clientSideEncryption",
        })
    else:
        deny_all(root)
    return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"

def build_extraction_rules() -> str:
    root = ET.Element("data-extraction-rules")
    cloud = ET.SubElement(root, "cloud-backup", {tag("disableIfNoEncryptionCapabilities"): "true"})
    ET.SubElement(cloud, "include", {tag("domain"): "file", tag("path"): BACKUP_PATH})
    device = ET.SubElement(root, "device-transfer")
    deny_all(device)
    cross = ET.SubElement(root, "cross-platform-transfer", {"platform": "ios"})
    deny_all(cross)
    return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"

def configure(root: Path) -> None:
    app = root / "android" / "app"
    manifest_path = app / "src" / "main" / "AndroidManifest.xml"
    gradle_path = app / "build.gradle"
    if not manifest_path.is_file() or not gradle_path.is_file():
        raise ValueError("Generated Android app files are missing; run npx cap add android first.")
    gradle = gradle_path.read_text(encoding="utf-8")
    ns = re.findall(r'(?m)^\s*namespace\s+["\']([^"\']+)["\']', gradle)
    if len(ns) != 1 or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+", ns[0]):
        raise ValueError("Expected exactly one valid Android namespace in app/build.gradle")

    manifest = manifest_path.read_text(encoding="utf-8")
    app_match = re.search(r"<application\b[^>]*>", manifest)
    if not app_match:
        raise ValueError("Could not find Android application element")
    opening = app_match.group(0)
    attrs = {
        "android:fullBackupContent": "@xml/backup_rules",
        "android:dataExtractionRules": "@xml/data_extraction_rules",
    }
    for name, value in attrs.items():
        pattern = rf'\b{re.escape(name)}\s*=\s*"[^"]*"'
        if re.search(pattern, opening):
            opening = re.sub(pattern, f'{name}="{value}"', opening)
        else:
            opening = opening[:-1] + f' {name}="{value}">'
    manifest = manifest[:app_match.start()] + opening + manifest[app_match.end():]

    res = app / "src" / "main" / "res"
    xml_dir = res / "xml"
    xml_v28_dir = res / "xml-v28"
    xml_dir.mkdir(parents=True, exist_ok=True)
    xml_v28_dir.mkdir(parents=True, exist_ok=True)
    (xml_dir / "backup_rules.xml").write_text(build_legacy_rules(False), encoding="utf-8")
    (xml_v28_dir / "backup_rules.xml").write_text(build_legacy_rules(True), encoding="utf-8")
    (xml_dir / "data_extraction_rules.xml").write_text(build_extraction_rules(), encoding="utf-8")
    manifest_path.write_text(manifest, encoding="utf-8")

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path.cwd())
    args = parser.parse_args()
    try:
        configure(args.root.resolve())
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print("Configured fail-closed cloud-only Android backup rules (payload bridge not installed)")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
