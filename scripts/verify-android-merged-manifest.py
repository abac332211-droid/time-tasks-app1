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


def parse_sdk_value(raw: str | None) -> int:
    if raw is None or not raw.strip():
        return -1
    value = raw.strip()
    try:
        return int(value, 0)
    except ValueError:
        try:
            return int(value)
        except ValueError:
            return -1


def validate_manifest(manifest_path: Path, expected_package: str,
                      expected_version_name: str, expected_version_code: int,
                      expected_min_sdk: int, expected_target_sdk: int,
                      expected_allow_backup: bool, expected_debuggable: bool,
                      expected_file_provider_authority: str):
    errors: list[str] = []
    root = ET.parse(manifest_path).getroot()
    package = root.get("package", "")
    version_name = android_attr(root, "versionName") or ""
    version_code_raw = android_attr(root, "versionCode") or ""

    sdk_elements = [element for element in root
                    if element.tag.rsplit("}", 1)[-1] == "uses-sdk"]
    if len(sdk_elements) != 1:
        errors.append(f"expected exactly one uses-sdk element, found {len(sdk_elements)}")
        sdk_element = sdk_elements[0] if sdk_elements else None
    else:
        sdk_element = sdk_elements[0]
    min_sdk_raw = android_attr(sdk_element, "minSdkVersion") if sdk_element is not None else None
    target_sdk_raw = android_attr(sdk_element, "targetSdkVersion") if sdk_element is not None else None
    min_sdk = parse_sdk_value(min_sdk_raw)
    target_sdk = parse_sdk_value(target_sdk_raw)
    if min_sdk != expected_min_sdk:
        errors.append(f"minSdkVersion must be {expected_min_sdk}, got {min_sdk_raw!r}")
    if target_sdk != expected_target_sdk:
        errors.append(f"targetSdkVersion must be {expected_target_sdk}, got {target_sdk_raw!r}")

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

    allow_backup_raw = android_attr(application, "allowBackup")
    allow_backup = {"true": True, "false": False}.get(allow_backup_raw)
    if allow_backup is None:
        errors.append("application must explicitly set android:allowBackup to true or false")
    elif allow_backup != expected_allow_backup:
        errors.append(f"android:allowBackup must be {str(expected_allow_backup).lower()}, got {allow_backup_raw!r}")

    debuggable_raw = android_attr(application, "debuggable")
    # Android's documented default is false when android:debuggable is omitted.
    # Keep the raw attribute separately to distinguish explicit and implicit false.
    debuggable = {"true": True, "false": False}.get(
        debuggable_raw, False if debuggable_raw is None else None
    )
    if debuggable is None:
        errors.append(f"android:debuggable has an invalid value: {debuggable_raw!r}")
    elif debuggable != expected_debuggable:
        errors.append(f"effective android:debuggable must be {str(expected_debuggable).lower()}, got {debuggable_raw!r}")

    full_backup_content = android_attr(application, "fullBackupContent")
    data_extraction_rules = android_attr(application, "dataExtractionRules")

    backup_agent = android_attr(application, "backupAgent")
    if not backup_agent or not backup_agent.endswith(".TimeTasksBackupAgent"):
        errors.append(f"android:backupAgent must reference TimeTasksBackupAgent, got {backup_agent!r}")
    if full_backup_content != "@xml/backup_rules":
        errors.append(f"android:fullBackupContent must be @xml/backup_rules, got {full_backup_content!r}")
    if data_extraction_rules != "@xml/data_extraction_rules":
        errors.append(f"android:dataExtractionRules must be @xml/data_extraction_rules, got {data_extraction_rules!r}")
    for attribute, value in (("fullBackupContent", full_backup_content),
                             ("dataExtractionRules", data_extraction_rules)):
        if value and value != "false" and not value.startswith("@xml/"):
            errors.append(f"android:{attribute} must reference an @xml resource or be false, got {value!r}")

    file_providers = [
        element for element in application
        if element.tag.rsplit("}", 1)[-1] == "provider"
        and android_attr(element, "name") == "androidx.core.content.FileProvider"
    ]
    if len(file_providers) != 1:
        errors.append(f"expected exactly one androidx.core.content.FileProvider, found {len(file_providers)}")
        file_provider = file_providers[0] if file_providers else None
    else:
        file_provider = file_providers[0]
    if file_provider is not None:
        if android_attr(file_provider, "exported") != "false":
            errors.append("androidx.core.content.FileProvider must explicitly set android:exported=\"false\"")
        if android_attr(file_provider, "grantUriPermissions") != "true":
            errors.append("androidx.core.content.FileProvider must explicitly set android:grantUriPermissions=\"true\"")
        if android_attr(file_provider, "authorities") != expected_file_provider_authority:
            errors.append(f"FileProvider authority must be {expected_file_provider_authority!r}, got {android_attr(file_provider, 'authorities')!r}")

    for component in application:
        component_type = component.tag.rsplit("}", 1)[-1]
        if component_type not in {"activity", "activity-alias", "service", "receiver", "provider"}:
            continue
        intent_filters = [child for child in component
                          if child.tag.rsplit("}", 1)[-1] == "intent-filter"]
        if intent_filters and android_attr(component, "exported") not in {"true", "false"}:
            component_name = android_attr(component, "name") or "<unnamed>"
            errors.append(f"{component_type} {component_name} has an intent-filter but no explicit android:exported value")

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
        "minSdkVersion": min_sdk_raw,
        "targetSdkVersion": target_sdk_raw,
        "permissions": sorted(p for p in permissions if p),
        "foregroundService": SERVICE_NAME,
        "foregroundServiceType": android_attr(service, "foregroundServiceType") if service is not None else None,
        "foregroundServiceExported": android_attr(service, "exported") if service is not None else None,
        "notificationActionReceiver": RECEIVER_NAME,
        "notificationActionReceiverExported": android_attr(receiver_matches[0], "exported") if len(receiver_matches) == 1 else None,
        "allowBackup": allow_backup_raw,
        "fullBackupContent": full_backup_content,
        "dataExtractionRules": data_extraction_rules,
        "debuggable": str(debuggable).lower() if debuggable is not None else "invalid",
        "debuggableExplicit": str(debuggable_raw is not None).lower(),
        "fileProviderAuthority": android_attr(file_provider, "authorities") if file_provider is not None else None,
        "fileProviderExported": android_attr(file_provider, "exported") if file_provider is not None else None,
        "fileProviderGrantUriPermissions": android_attr(file_provider, "grantUriPermissions") if file_provider is not None else None,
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
        f"- Android SDK: minSdk={report['minSdkVersion']}, targetSdk={report['targetSdkVersion']}",
        f"- Foreground service: {report['foregroundService']} / {report['foregroundServiceType']} / exported={report['foregroundServiceExported']}",
        f"- Notification action receiver: {report['notificationActionReceiver']} / exported={report['notificationActionReceiverExported']}",
        f"- Backup policy: allowBackup={report['allowBackup']}, fullBackupContent={report['fullBackupContent'] or 'not set'}, dataExtractionRules={report['dataExtractionRules'] or 'not set'}",
        f"- Debuggable (effective): {report['debuggable']} (explicit={report['debuggableExplicit']})",
        f"- FileProvider: authority={report['fileProviderAuthority']}, exported={report['fileProviderExported']}, grantUriPermissions={report['fileProviderGrantUriPermissions']}",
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
    parser.add_argument("--expected-min-sdk", required=True, type=int)
    parser.add_argument("--expected-target-sdk", required=True, type=int)
    parser.add_argument("--expected-allow-backup", required=True, choices=("true", "false"))
    parser.add_argument("--expected-debuggable", required=True, choices=("true", "false"))
    parser.add_argument("--expected-file-provider-authority", required=True)
    parser.add_argument("--github-summary", type=Path)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        errors, report = validate_manifest(args.manifest, args.expected_package,
                                           args.expected_version_name, args.expected_version_code,
                                           args.expected_min_sdk, args.expected_target_sdk,
                                           args.expected_allow_backup == "true",
                                           args.expected_debuggable == "true",
                                           args.expected_file_provider_authority)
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
