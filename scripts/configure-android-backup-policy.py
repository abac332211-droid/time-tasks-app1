#!/usr/bin/env python3
"""Generate the Android Auto Backup policy and API 36.1 iOS-transfer guard.

API 24-27: no automatic backup.
API 28-30: encrypted-cloud-only file backup.
API 31+: encrypted cloud backup only; Android D2D is denied by XML rules.
Android 16 QPR2+: the BackupAgent rejects all iOS cross-platform export/restore
callbacks. No iOS companion identifiers are required or fabricated.
The payload file is intentionally provisioned by a later native-plugin change.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path
import xml.etree.ElementTree as ET

BACKUP_PATH = "timetasks/cloud-backup-v1.json"
DOMAINS = (
    "root", "file", "database", "sharedpref", "external",
    "device_root", "device_file", "device_database", "device_sharedpref",
)


def deny_all(parent: ET.Element) -> None:
    # Android backup-rule XML uses unqualified attributes. The android: prefix
    # belongs to AndroidManifest.xml attributes that reference these resources.
    for domain in DOMAINS:
        ET.SubElement(parent, "exclude", {"domain": domain, "path": "."})


def build_legacy_rules(encrypted_cloud_only: bool) -> str:
    root = ET.Element("full-backup-content")
    if encrypted_cloud_only:
        ET.SubElement(root, "include", {
            "domain": "file",
            "path": BACKUP_PATH,
            "requireFlags": "clientSideEncryption",
        })
    else:
        deny_all(root)
    return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"


def build_extraction_rules() -> str:
    root = ET.Element("data-extraction-rules")
    cloud = ET.SubElement(root, "cloud-backup", {"disableIfNoEncryptionCapabilities": "true"})
    ET.SubElement(cloud, "include", {"domain": "file", "path": BACKUP_PATH})
    device = ET.SubElement(root, "device-transfer")
    deny_all(device)
    # Do not emit <cross-platform-transfer>: Android requires real iOS app
    # identifiers there. Android 16 QPR2's BackupAgent transport callbacks
    # fail closed instead, before export or restore data is handled.
    return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"


def configure(root: Path) -> None:
    app = root / "android" / "app"
    manifest_path = app / "src" / "main" / "AndroidManifest.xml"
    gradle_path = app / "build.gradle"
    if not manifest_path.is_file() or not gradle_path.is_file():
        raise ValueError("Generated Android app files are missing; run npx cap add android first.")
    gradle = gradle_path.read_text(encoding="utf-8")
    root_gradle_path = root / "android" / "build.gradle"
    if not root_gradle_path.is_file():
        raise ValueError("Generated Android root build.gradle is missing")
    root_gradle = root_gradle_path.read_text(encoding="utf-8")
    agp_versions = re.findall(
        r"com\.android\.tools\.build:gradle:([0-9]+\.[0-9]+\.[0-9]+)", root_gradle
    )
    if len(agp_versions) != 1 or tuple(map(int, agp_versions[0].split("."))) < (8, 13, 0):
        raise ValueError("Android 16 QPR2 requires exactly one Android Gradle Plugin version >= 8.13.0")

    compile_sdk_36_1 = """compileSdk {
        version = release(36) {
            it.minorApiLevel = 1
        }
    }"""
    compile_sdk_default = "compileSdk = rootProject.ext.compileSdkVersion"
    if compile_sdk_default in gradle:
        gradle = gradle.replace(compile_sdk_default, compile_sdk_36_1, 1)
    elif not re.search(
        r"(?s)compileSdk\s*\{\s*version\s*=\s*release\(36\)\s*\{\s*it\.minorApiLevel\s*=\s*1\s*\}\s*\}",
        gradle,
    ):
        raise ValueError("Could not find the expected compileSdk setting or an existing API 36.1 setting")

    ns = re.findall(r'(?m)^\s*namespace\s*(?:=\s*)?["\']([^"\']+)["\']', gradle)
    if len(ns) != 1 or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+", ns[0]):
        raise ValueError("Expected exactly one valid Android namespace in app/build.gradle")

    manifest = manifest_path.read_text(encoding="utf-8")
    app_match = re.search(r"<application\b[^>]*>", manifest)
    if not app_match:
        raise ValueError("Could not find Android application element")
    opening = app_match.group(0)
    attrs = {
        "android:allowBackup": "true",
        "android:backupAgent": f"{ns[0]}.TimeTasksBackupAgent",
        "android:fullBackupOnly": "true",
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

    java_dir = app / "src" / "main" / "java" / Path(*ns[0].split("."))
    java_dir.mkdir(parents=True, exist_ok=True)
    agent = f"""package {ns[0]};

import android.app.backup.BackupAgent;
import android.app.backup.BackupDataInput;
import android.app.backup.BackupDataOutput;
import android.app.backup.FullBackupDataOutput;
import android.app.backup.FullRestoreDataInput;
import android.os.Build;
import android.os.Build.VERSION_CODES_FULL;
import android.os.ParcelFileDescriptor;

import java.io.IOException;

/**
 * Enforces the Android-only backup policy.
 *
 * Android 16 QPR2 marks iOS cross-platform exports/restores with a dedicated
 * transport flag. We intentionally emit no files for that transport and ignore
 * every incoming file from it. Other full-backup transports continue through
 * the platform implementation and the generated XML allowlist.
 */
public final class TimeTasksBackupAgent extends BackupAgent {{
    private static boolean isAndroid16Qpr2OrLater() {{
        // SDK_INT_FULL was added in API 36; short-circuit older Android versions.
        return Build.VERSION.SDK_INT >= 36
                && Build.VERSION.SDK_INT_FULL >= VERSION_CODES_FULL.BAKLAVA_1;
    }}

    @Override
    public void onBackup(
            ParcelFileDescriptor oldState,
            BackupDataOutput data,
            ParcelFileDescriptor newState) {{
        // Key/value backup is disabled by android:fullBackupOnly="true".
    }}

    @Override
    public void onRestore(
            BackupDataInput data,
            int appVersionCode,
            ParcelFileDescriptor newState) {{
        // Key/value restore is disabled by android:fullBackupOnly="true".
    }}

    @Override
    public void onFullBackup(FullBackupDataOutput data) throws IOException {{
        // The iOS transport flag is defined in API 36.1. Check only on Android 16+;
        // on older versions this feature and its transport flag do not exist.
        if (isAndroid16Qpr2OrLater()
                && (data.getTransportFlags()
                & BackupAgent.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS) != 0) {{
            return;
        }}
        super.onFullBackup(data);
    }}

    @Override
    public void onRestoreFile(FullRestoreDataInput data) throws IOException {{
        if (isAndroid16Qpr2OrLater()
                && (data.getTransportFlags()
                & BackupAgent.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS) != 0) {{
            return;
        }}
        super.onRestoreFile(data);
    }}
}}
"""
    (java_dir / "TimeTasksBackupAgent.java").write_text(agent, encoding="utf-8")

    android_test_dir = app / "src" / "androidTest" / "java" / Path(*ns[0].split("."))
    android_test_dir.mkdir(parents=True, exist_ok=True)
    compatibility_test = f"""package {ns[0]};

import android.app.backup.BackupAgent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.lang.reflect.Method;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

/** Verifies that the API 36.1 agent class remains loadable on older Android releases. */
@RunWith(AndroidJUnit4.class)
public final class TimeTasksBackupAgentCompatibilityTest {{
    @Test
    public void backupAgentClassLoadsAndExposesQpr2RestoreHook() throws Exception {{
        Class<?> agent = Class.forName("{ns[0]}.TimeTasksBackupAgent");
        assertTrue(BackupAgent.class.isAssignableFrom(agent));

        Method restoreHook = null;
        for (Method method : agent.getDeclaredMethods()) {{
            if ("onRestoreFile".equals(method.getName())
                    && method.getParameterTypes().length == 1
                    && "android.app.backup.FullRestoreDataInput".equals(
                            method.getParameterTypes()[0].getName())) {{
                restoreHook = method;
                break;
            }}
        }}
        assertNotNull("API 36.1 FullRestoreDataInput callback must be present", restoreHook);
    }}
}}
"""
    (android_test_dir / "TimeTasksBackupAgentCompatibilityTest.java").write_text(
        compatibility_test, encoding="utf-8"
    )
    gradle_path.write_text(gradle, encoding="utf-8")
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
