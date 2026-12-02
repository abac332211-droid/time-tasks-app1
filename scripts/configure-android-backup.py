#!/usr/bin/env python3
"""Apply an explicit deny-all Android cloud-backup and device-transfer policy."""
from __future__ import annotations

import argparse
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ANDROID = "{" + ANDROID_NS + "}"
DOMAINS = (
    "root", "file", "database", "sharedpref", "external",
    "device_root", "device_file", "device_database", "device_sharedpref",
)

FULL_RULES = """<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
""" + "".join(f'    <exclude domain="{domain}" path="." />\n' for domain in DOMAINS) + """</full-backup-content>
"""

EXTRACTION_RULES = """<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
""" + "".join(f'        <exclude domain="{domain}" path="." />\n' for domain in DOMAINS) + """    </cloud-backup>
    <device-transfer>
""" + "".join(f'        <exclude domain="{domain}" path="." />\n' for domain in DOMAINS) + """    </device-transfer>
</data-extraction-rules>
"""


def write_exact(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        if path.read_text(encoding="utf-8") != content:
            raise ValueError(f"Refusing to overwrite non-identical backup policy resource: {path}")
        return
    path.write_text(content, encoding="utf-8")


def set_android_attribute(opening_tag: str, name: str, value: str) -> str:
    pattern = re.compile(r'(?<![A-Za-z0-9_:.-])android:' + re.escape(name) + r'\s*=\s*("[^"]*"|\'[^\']*\')')
    replacement = f'android:{name}="{value}"'
    if pattern.search(opening_tag):
        return pattern.sub(replacement, opening_tag, count=1)
    return opening_tag[:-1].rstrip() + " " + replacement + ">"


def configure(root: Path) -> None:
    manifest_path = root / "android/app/src/main/AndroidManifest.xml"
    resources = root / "android/app/src/main/res/xml"
    if not manifest_path.is_file():
        raise ValueError("Generated AndroidManifest.xml is missing; run npx cap sync android first.")

    original = manifest_path.read_text(encoding="utf-8")
    match = re.search(r"<application\b[^>]*>", original, flags=re.DOTALL)
    if not match:
        raise ValueError("Could not locate the generated application start tag.")

    opening_tag = match.group(0)
    for name, value in (
        ("allowBackup", "false"),
        ("fullBackupContent", "@xml/backup_rules"),
        ("dataExtractionRules", "@xml/data_extraction_rules"),
    ):
        opening_tag = set_android_attribute(opening_tag, name, value)
    updated = original[:match.start()] + opening_tag + original[match.end():]

    # Parse before writing: never commit a malformed generated manifest.
    parsed = ET.fromstring(updated)
    applications = [node for node in parsed if node.tag.rsplit("}", 1)[-1] == "application"]
    if len(applications) != 1:
        raise ValueError(f"Expected exactly one application element, found {len(applications)}")
    app = applications[0]
    expected = {
        "allowBackup": "false",
        "fullBackupContent": "@xml/backup_rules",
        "dataExtractionRules": "@xml/data_extraction_rules",
    }
    for name, value in expected.items():
        if app.get(ANDROID + name) != value:
            raise ValueError(f"Could not enforce android:{name}={value!r}")

    write_exact(resources / "backup_rules.xml", FULL_RULES)
    write_exact(resources / "data_extraction_rules.xml", EXTRACTION_RULES)
    manifest_path.write_text(updated, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd())
    args = parser.parse_args()
    try:
        configure(args.root.resolve())
    except (OSError, ValueError, ET.ParseError) as exc:
        parser.error(str(exc))
    print("Android cloud backup and device-transfer data explicitly excluded; use the app's export/import flow.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
