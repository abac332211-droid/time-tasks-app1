#!/usr/bin/env python3
"""Validate security- and identity-critical values in an APK's decoded manifest."""
from __future__ import annotations
import argparse
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ANDROID_NS = "{http://schemas.android.com/apk/res/android}"
REQUIRED_PERMISSIONS = {
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.SCHEDULE_EXACT_ALARM",
    "android.permission.RECEIVE_BOOT_COMPLETED",
    "android.permission.WAKE_LOCK",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
}
FORBIDDEN_PERMISSIONS = {"android.permission.USE_EXACT_ALARM"}
SERVICE_NAME = "StopwatchForegroundService"
RECEIVER_NAME = "StopwatchNotificationActionReceiver"
SPECIAL_USE_PROPERTY = "android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"


def android_attr(element: ET.Element, name: str) -> str | None:
    return element.get(ANDROID_NS + name)


def component_matches(name: str | None, expected_leaf: str) -> bool:
    """Match generated component names across namespace/applicationId suffixes."""
    return bool(name) and (name == expected_leaf or name.endswith("." + expected_leaf))


def is_special_use(value: str | None) -> bool:
    if not value:
        return False
    for part in value.split("|"):
        token = part.strip()
        if token == "specialUse":
            return True
        try:
            if int(token, 0) & 0x40000000:
                return True
        except ValueError:
            pass
    return False


def validate_manifest(manifest_path: Path, expected_package: str,
                      expected_version_name: str, expected_version_code: int):
    errors: list[str] = []
    root = ET.parse(manifest_path).getroot()
    package = root.get("package", "")
    version_name = android_attr(root, "versionName") or ""
    version_code_raw = android_attr(root, "versionCode") or ""

    if package != expected_package:
        errors.append(f"package must be {expected_package!r}, got {package!r}")
    if version_name != expected_version_name:
        errors.append(f"versionName must be {expected_version_name!r}, got {version_name!r}")
    try:
        version_code = int(version_code_raw, 0)
    except ValueError:
        try:
            version_code = int(version_code_raw)
        except ValueError:
            version_code = -1
    if version_code != expected_version_code:
        errors.append(f"versionCode must be {expected_version_code}, got {version_code_raw!r}")

    permissions = {
        android_attr(element, "name")
        for element in root.iter()
        if element.tag.rsplit("}", 1)[-1].startswith("uses-permission")
    }
    missing = sorted(REQUIRED_PERMISSIONS - permissions)
    forbidden = sorted(FORBIDDEN_PERMISSIONS & permissions)
    if missing:
        errors.append("missing required permissions: " + ", ".join(missing))
    if forbidden:
        errors.append("forbidden restricted permission(s): " + ", ".join(forbidden))

    applications = [element for element in root
                    if element.tag.rsplit("}", 1)[-1] == "application"]
    if len(applications) != 1:
        errors.append(f"expected exactly one application element, found {len(applications)}")
        application = applications[0] if applications else ET.Element("application")
    else:
        application = applications[0]

    service_matches = [
        element for element in application
        if element.tag.rsplit("}", 1)[-1] == "service"
        and component_matches(android_attr(element, "name"), SERVICE_NAME)
    ]
    if len(service_matches) != 1:
        errors.append(f"expected exactly one {SERVICE_NAME}, found {len(service_matches)}")
        service = service_matches[0] if service_matches else None
    else:
        service = service_matches[0]

    if service is not None:
        if android_attr(service, "exported") != "false":
            errors.append(f"{SERVICE_NAME} must explicitly set android:exported=\"false\"")
        if not is_special_use(android_attr(service, "foregroundServiceType")):
            errors.append(f"{SERVICE_NAME} must declare foregroundServiceType=specialUse")
        properties = [
            child for child in service
            if child.tag.rsplit("}", 1)[-1] == "property"
            and android_attr(child, "name") == SPECIAL_USE_PROPERTY
        ]
        if len(properties) != 1:
            errors.append(f"{SERVICE_NAME} must contain exactly one {SPECIAL_USE_PROPERTY} property")
        else:
            justification = (android_attr(properties[0], "value") or "").strip()
            if len(justification) < 20 or not any(
                term in justification.casefold() for term in ("focus", "stopwatch", "timer")
            ):
                errors.append("special-use foreground-service justification is missing or not specific")

    receiver_matches = [
        element for element in application
        if element.tag.rsplit("}", 1)[-1] == "receiver"
        and component_matches(android_attr(element, "name"), RECEIVER_NAME)
    ]
    if len(receiver_matches) != 1:
        errors.append(f"expected exactly one {RECEIVER_NAME}, found {len(receiver_matches)}")
    elif android_attr(receiver_matches[0], "exported") != "false":
        errors.append(f"{RECEIVER_NAME} must explicitly set android:exported=\"false\"")

    report = {
        "package": package,
        "versionName": version_name,
        "versionCode": version_code_raw,
        "permissions": sorted(p for p in permissions if p),
        "foregroundService": SERVICE_NAME,
        "foregroundServiceType": android_attr(service, "foregroundServiceType") if service is not None else None,
        "foregroundServiceExported": android_attr(service, "exported") if service is not None else None,
        "notificationActionReceiver": RECEIVER_NAME,
        "notificationActionReceiverExported": android_attr(receiver_matches[0], "exported") if len(receiver_matches) == 1 else None,
        "missingPermissions": missing,
        "forbiddenPermissions": forbidden,
        "result": "PASS" if not errors else "FAIL",
    }
    return errors, report


def render_report(report: dict[str, object]) -> str:
    permissions = report["permissions"]
    lines = [
        "## Merged Android manifest validation",
        "",
        f"- Result: **{report['result']}**",
        f"- Package: {report['package']}",
        f"- Version: {report['versionName']} (versionCode {report['versionCode']})",
        f"- Foreground service: {report['foregroundService']} / {report['foregroundServiceType']} / exported={report['foregroundServiceExported']}",
        f"- Notification action receiver: {report['notificationActionReceiver']} / exported={report['notificationActionReceiverExported']}",
        f"- Missing required permissions: {report['missingPermissions']}",
        f"- Restricted permissions found: {report['forbiddenPermissions']}",
        "- Merged permissions:",
    ]
    lines.extend(f"  - {permission}" for permission in permissions)
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--expected-package", required=True)
    parser.add_argument("--expected-version-name", required=True)
    parser.add_argument("--expected-version-code", required=True, type=int)
    parser.add_argument("--github-summary", type=Path)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        errors, report = validate_manifest(args.manifest, args.expected_package,
                                           args.expected_version_name, args.expected_version_code)
    except (OSError, ET.ParseError) as exc:
        print(f"Manifest validation could not read a valid XML manifest: {exc}", file=sys.stderr)
        return 2
    output = render_report(report)
    print(output)
    if args.report:
        args.report.write_text(output, encoding="utf-8")
    if args.github_summary:
        with args.github_summary.open("a", encoding="utf-8") as summary:
            summary.write(output + "\n")
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
