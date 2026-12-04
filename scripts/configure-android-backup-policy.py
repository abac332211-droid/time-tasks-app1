#!/usr/bin/env python3
"""Generate the explicit, transport-aware TimeTasks Android backup policy."""
from __future__ import annotations
import re
from pathlib import Path

SNAPSHOT = "timetasks/cloud-backup-v1.json"
DOMAINS = ("root", "file", "database", "sharedpref", "external", "device_root", "device_file", "device_database", "device_sharedpref")

def write_exact(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        if path.read_text(encoding="utf-8") != content:
            raise ValueError("Refusing to overwrite non-identical generated file: {}".format(path))
        return
    path.write_text(content, encoding="utf-8")

def configure(root: Path) -> None:
    gradle = root / "android/app/build.gradle"
    manifest = root / "android/app/src/main/AndroidManifest.xml"
    if not gradle.is_file() or not manifest.is_file():
        raise ValueError("Generated Android project is missing; run npx cap add android first.")
    namespaces = re.findall(r'(?m)^\s*namespace\s*=?\s*["\']([^"\']+)["\']', gradle.read_text(encoding="utf-8"))
    if len(namespaces) != 1:
        raise ValueError("Expected exactly one Android namespace; found {}".format(len(namespaces)))
    package = namespaces[0]
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+", package):
        raise ValueError("Invalid Android namespace: {!r}".format(package))

    legacy = '<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n'
    legacy += "\n".join('    <exclude domain="{}" path="." />'.format(d) for d in DOMAINS)
    legacy += "\n</full-backup-content>\n"
    api28 = ('<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n'
             '    <include domain="file" path="{}" />\n</full-backup-content>\n'.format(SNAPSHOT))
    modern = ('<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n'
              '  <cloud-backup disableIfNoEncryptionCapabilities="true">\n'
              '    <include domain="file" path="{}" />\n'.format(SNAPSHOT)
              + '  </cloud-backup>\n  <device-transfer>\n'
              + '    <include domain="file" path="{}" />\n'.format(SNAPSHOT)
              + '  </device-transfer>\n  <cross-platform-transfer platform="ios">\n'
              + "\n".join('    <exclude domain="{}" path="." />'.format(d) for d in DOMAINS)
              + '\n  </cross-platform-transfer>\n</data-extraction-rules>\n')
    write_exact(root / "android/app/src/main/res/xml/backup_rules.xml", legacy)
    write_exact(root / "android/app/src/main/res/xml-v28/backup_rules.xml", api28)
    write_exact(root / "android/app/src/main/res/xml/data_extraction_rules.xml", modern)

    java_dir = root / "android/app/src/main/java" / Path(*package.split("."))
    agent = """package __TIME_TASKS_ANDROID_PACKAGE__;

import android.app.backup.BackupAgent;
import android.app.backup.BackupDataInput;
import android.app.backup.BackupDataOutput;
import android.app.backup.FullBackupDataOutput;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.IOException;

public final class TimeTasksBackupAgent extends BackupAgent {{
    private static final long MAX_SNAPSHOT_BYTES = 10L * 1024L * 1024L;
    private static final String SNAPSHOT_PATH = "__TIME_TASKS_BACKUP_SNAPSHOT__";

    @Override
    public void onBackup(ParcelFileDescriptor oldState, BackupDataOutput data,
                         ParcelFileDescriptor newState) throws IOException {{
        // Key/value backup is intentionally unsupported.
    }}

    @Override
    public void onRestore(BackupDataInput data, int appVersionCode,
                          ParcelFileDescriptor newState) throws IOException {{
        // Key/value restore is intentionally unsupported.
    }}

    @Override
    public void onFullBackup(FullBackupDataOutput data) throws IOException {{
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {{
            // API 24-27: fail closed for both automatic transports.
            return;
        }}
        final int flags = data.getTransportFlags();
        final boolean encryptedCloud =
            (flags & BackupAgent.FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED) != 0;
        final boolean localTransfer =
            (flags & BackupAgent.FLAG_DEVICE_TO_DEVICE_TRANSFER) != 0;
        if (!encryptedCloud && !localTransfer) return;

        final File snapshot = new File(getFilesDir(), SNAPSHOT_PATH);
        if (!snapshot.isFile() || !snapshot.canRead()) {
            // Abort this pass instead of replacing a previously good remote snapshot with an empty one.
            throw new IOException("TimeTasks backup snapshot is not ready");
        }
        final long size = snapshot.length();
        if (size <= 0L || size > MAX_SNAPSHOT_BYTES) {{
            throw new IOException("TimeTasks backup snapshot is empty or exceeds 10 MiB");
        }}
        fullBackupFile(snapshot, data);
    }}
}}
"""
    # Normalize template braces without Python format(), which interprets Java blocks as fields.
    agent = (agent.replace("{{", "{").replace("}}", "}")
             .replace("__TIME_TASKS_ANDROID_PACKAGE__", package)
             .replace("__TIME_TASKS_BACKUP_SNAPSHOT__", SNAPSHOT))
    write_exact(java_dir / "TimeTasksBackupAgent.java", agent)

    text = manifest.read_text(encoding="utf-8")
    match = re.search(r"<application\b[^>]*>", text)
    if not match:
        raise ValueError("Could not find generated <application> element")
    tag = match.group(0)
    attrs = {"allowBackup": "true", "fullBackupContent": "@xml/backup_rules",
             "dataExtractionRules": "@xml/data_extraction_rules", "backupAgent": ".TimeTasksBackupAgent"}
    for name, value in attrs.items():
        pattern = r'android:{}="[^"]*"'.format(name)
        replacement = 'android:{}="{}"'.format(name, value)
        tag = re.sub(pattern, replacement, tag, count=1) if re.search(pattern, tag) else tag[:-1] + " " + replacement + ">"
    manifest.write_text(text[:match.start()] + tag + text[match.end():], encoding="utf-8")

if __name__ == "__main__":
    configure(Path.cwd())
    print("Configured transport-aware Android backup policy.")
