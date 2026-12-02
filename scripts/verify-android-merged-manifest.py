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



def local_name(element: ET.Element) -> str:
    return element.tag.rsplit("}", 1)[-1]


def resource_reference(value: str | None) -> bool:
    return bool(value) and value.startswith("@") and value not in ("@null", "@empty", "@false", "@true")


def validate_release_contract(application: ET.Element, package: str, errors: list[str]) -> None:
    if android_attr(application, "allowBackup") != "false":
        errors.append("android:allowBackup must be false under the explicit Android backup policy")
    if not resource_reference(android_attr(application, "fullBackupContent")):
        errors.append("android:fullBackupContent must reference the legacy backup rules resource")
    if not resource_reference(android_attr(application, "dataExtractionRules")):
        errors.append("android:dataExtractionRules must reference the modern backup rules resource")

    def find_components(kind: str, expected_name: str) -> list[ET.Element]:
        return [node for node in application if local_name(node) == kind
                and component_matches(android_attr(node, "name"), expected_name)]

    for label, expected_name, authority_suffix in (
        ("AndroidX FileProvider", "androidx.core.content.FileProvider", ".fileprovider"),
        ("LocalNotificationsAssetProvider", "com.capacitorjs.plugins.localnotifications.LocalNotificationsAssetProvider", ".localnotifications.fileprovider"),
    ):
        providers = find_components("provider", expected_name)
        if len(providers) != 1:
            errors.append(f"expected exactly one {label}, found {len(providers)}")
            continue
        provider = providers[0]
        if android_attr(provider, "exported") != "false":
            errors.append(f"{label} must explicitly set android:exported=false")
        if android_attr(provider, "grantUriPermissions") != "true":
            errors.append(f"{label} must explicitly set android:grantUriPermissions=true")
        expected_authority = package + authority_suffix
        if android_attr(provider, "authorities") != expected_authority:
            errors.append(f"{label} authorities must be {expected_authority!r}")
        path_entries = [node for node in provider if local_name(node) == "meta-data"
                        and android_attr(node, "name") == "android.support.FILE_PROVIDER_PATHS"]
        if len(path_entries) != 1 or not resource_reference(android_attr(path_entries[0], "resource") if path_entries else None):
            errors.append(f"{label} must declare exactly one FILE_PROVIDER_PATHS resource")

    activities = [node for node in application if local_name(node) in ("activity", "activity-alias")
                  and component_matches(android_attr(node, "name"), "MainActivity")]
    if len(activities) != 1:
        errors.append(f"expected exactly one MainActivity launcher, found {len(activities)}")
    else:
        activity = activities[0]
        if android_attr(activity, "exported") != "true":
            errors.append("MainActivity must explicitly set android:exported=true")
        has_main = any(local_name(child) == "action" and android_attr(child, "name") == "android.intent.action.MAIN"
                       for intent in activity if local_name(intent) == "intent-filter" for child in intent)
        has_launcher = any(local_name(child) == "category" and android_attr(child, "name") == "android.intent.category.LAUNCHER"
                          for intent in activity if local_name(intent) == "intent-filter" for child in intent)
        if not (has_main and has_launcher):
            errors.append("MainActivity must own the MAIN/LAUNCHER intent filter")

    for component in application:
        kind = local_name(component)
        if kind not in ("activity", "activity-alias", "service", "receiver", "provider"):
            continue
        name = android_attr(component, "name")
        exported = android_attr(component, "exported")
        has_filter = any(local_name(child) == "intent-filter" for child in component)
        if has_filter and exported not in ("true", "false"):
            errors.append(f"{kind} {name!r} has an intent-filter without explicit android:exported")
        if exported == "true":
            is_main = kind in ("activity", "activity-alias") and component_matches(name, "MainActivity")
            is_protected_profile_receiver = (
                kind == "receiver"
                and component_matches(name, "androidx.profileinstaller.ProfileInstallReceiver")
                and android_attr(component, "permission") == "android.permission.DUMP"
            )
            if not (is_main or is_protected_profile_receiver):
                errors.append(f"unexpected exported Android component: {kind} {name!r}")


def validate_manifest(manifest_path: Path, expected_package: str,
                      expected_version_name: str, expected_version_code: int,
                      expected_min_sdk: int, expected_target_sdk: int,
                      expected_compile_sdk: int | None = None,
                      expected_debuggable: bool | None = None,
                      strict_release_contract: bool = False):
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
    compile_sdk_raw = android_attr(root, "compileSdkVersion")
    compile_sdk = parse_sdk_value(compile_sdk_raw)
    if expected_compile_sdk is not None and compile_sdk != expected_compile_sdk:
        errors.append(f"compileSdkVersion must be {expected_compile_sdk}, got {compile_sdk_raw!r}")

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

    if expected_debuggable is True and android_attr(application, "debuggable") != "true":
        errors.append("Debug APK must explicitly set android:debuggable=true")
    if expected_debuggable is False and android_attr(application, "debuggable") == "true":
        errors.append("Release APK must not be debuggable")
    if strict_release_contract:
        validate_release_contract(application, package, errors)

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
        "compileSdkVersion": compile_sdk_raw,
        "debuggable": android_attr(application, "debuggable") or "false (platform default)",
        "allowBackup": android_attr(application, "allowBackup"),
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
        f"- Android SDK: compileSdk={report['compileSdkVersion']}, minSdk={report['minSdkVersion']}, targetSdk={report['targetSdkVersion']}",
        f"- Application: debuggable={report['debuggable']}, allowBackup={report['allowBackup']}",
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
    parser.add_argument("--expected-min-sdk", required=True, type=int)
    parser.add_argument("--expected-target-sdk", required=True, type=int)
    parser.add_argument("--expected-compile-sdk", type=int)
    parser.add_argument("--expected-debuggable", choices=("true", "false"))
    parser.add_argument("--strict-release-contract", action="store_true")
    parser.add_argument("--github-summary", type=Path)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        expected_debuggable = None if args.expected_debuggable is None else args.expected_debuggable == "true"
        errors, report = validate_manifest(args.manifest, args.expected_package,
                                           args.expected_version_name, args.expected_version_code,
                                           args.expected_min_sdk, args.expected_target_sdk,
                                           args.expected_compile_sdk, expected_debuggable,
                                           args.strict_release_contract)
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
