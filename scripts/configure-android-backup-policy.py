#!/usr/bin/env python3
"""Generate the Android Auto Backup policy and API 36.1 iOS-transfer guard.

API 24-27: no automatic backup.
API 28-30: encrypted-cloud-only file backup.
API 31+: encrypted cloud backup only; Android D2D is denied by XML rules.
Android 16 QPR2+: the BackupAgent rejects all iOS cross-platform export/restore
callbacks. No iOS companion identifiers are required or fabricated.
A native Capacitor plugin maintains the allowlisted payload using atomic app-private file writes.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path
import xml.etree.ElementTree as ET

BACKUP_PATH = "timetasks/cloud-backup-v1.json"
BACKUP_ATOMIC_SIDECAR_PATH = BACKUP_PATH + ".bak"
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
        for path in (BACKUP_PATH, BACKUP_ATOMIC_SIDECAR_PATH):
            ET.SubElement(root, "include", {
                "domain": "file",
                "path": path,
                "requireFlags": "clientSideEncryption",
            })
    else:
        deny_all(root)
    return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"


def build_extraction_rules() -> str:
    root = ET.Element("data-extraction-rules")
    cloud = ET.SubElement(root, "cloud-backup", {"disableIfNoEncryptionCapabilities": "true"})
    for path in (BACKUP_PATH, BACKUP_ATOMIC_SIDECAR_PATH):
        ET.SubElement(cloud, "include", {"domain": "file", "path": path})
    device = ET.SubElement(root, "device-transfer")
    deny_all(device)
    # Do not emit <cross-platform-transfer>: Android requires real iOS app
    # identifiers there. Android 16 QPR2's BackupAgent transport callbacks
    # fail closed instead, before export or restore data is handled.
    return ET.tostring(root, encoding="unicode", xml_declaration=True) + "\n"



def _payload_store_source(package: str) -> str:
    return f'''package {package};

import android.content.Context;
import android.util.AtomicFile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;

final class TimeTasksBackupPayloadStore {{
    // Android Auto Backup has a 25 MiB per-app quota. Both this file and the
    // AtomicFile .bak sidecar are allowlisted, so cap each at 10 MiB.
    static final int MAX_PAYLOAD_BYTES = 10 * 1024 * 1024;

    interface AtomicFileOperations {{
        FileOutputStream startWrite() throws IOException;
        void finishWrite(FileOutputStream output);
        void failWrite(FileOutputStream output);
        FileInputStream openRead() throws IOException;
        void delete();
    }}

    interface PayloadInitializationState {{
        boolean isInitialized();
        boolean markInitialized() throws IOException;
    }}

    private final File payloadDirectory;
    private final File payloadFile;
    private final AtomicFileOperations atomicFile;

    TimeTasksBackupPayloadStore(Context context) {{
        this(context, null);
    }}

    TimeTasksBackupPayloadStore(Context context, AtomicFileOperations injectedAtomicFile) {{
        File directory = new File(context.getFilesDir(), "timetasks");
        if (!directory.isDirectory() && !directory.mkdirs() && !directory.isDirectory()) {{
            throw new IllegalStateException("Could not create private backup directory");
        }}
        payloadDirectory = directory;
        payloadFile = new File(directory, "cloud-backup-v1.json");
        final AtomicFile delegate = new AtomicFile(payloadFile);
        atomicFile = injectedAtomicFile != null ? injectedAtomicFile : new AtomicFileOperations() {{
            @Override public FileOutputStream startWrite() throws IOException {{ return delegate.startWrite(); }}
            @Override public void finishWrite(FileOutputStream output) {{ delegate.finishWrite(output); }}
            @Override public void failWrite(FileOutputStream output) {{ delegate.failWrite(output); }}
            @Override public FileInputStream openRead() throws IOException {{ return delegate.openRead(); }}
            @Override public void delete() {{ delegate.delete(); }}
        }};
    }}

    private void ensurePayloadDirectory() throws IOException {{
        if (!payloadDirectory.isDirectory()
                && !payloadDirectory.mkdirs()
                && !payloadDirectory.isDirectory()) {{
            throw new IOException("Could not recreate the private backup directory");
        }}
    }}

    static void writePayloadSafely(
            TimeTasksBackupPayloadStore payloadStore,
            String json,
            PayloadInitializationState initialization) throws IOException {{
        // Serialize the durable file write and its preference marker as one critical section.
        synchronized (payloadStore) {{
            boolean alreadyInitialized = initialization.isInitialized();
            payloadStore.write(json);
            if (!alreadyInitialized) {{
                final boolean initialized;
                try {{
                    initialized = initialization.markInitialized();
                }} catch (IOException markerError) {{
                    payloadStore.delete();
                    if (payloadStore.exists()) {{
                        throw new IOException("Initialization marker failed and the new payload could not be cleared",
                            markerError);
                    }}
                    throw markerError;
                }}
                if (!initialized) {{
                    payloadStore.delete();
                    if (payloadStore.exists()) {{
                        throw new IOException("Payload was written but its initialization marker failed; "
                            + "the file remains protected from automatic replacement");
                    }}
                    throw new IOException("Payload write completed but the initialization marker could not be committed");
                }}
            }}
        }}
    }}

    static byte[] validateAndEncode(String json) throws IOException {{
        if (json == null || json.trim().isEmpty()) {{
            throw new IOException("Backup payload is empty");
        }}
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_PAYLOAD_BYTES) {{
            throw new IOException("Backup payload exceeds the 10 MiB limit");
        }}
        try {{
            JSONObject root = new JSONObject(json);
            if (!root.has("backupFormatVersion") || root.optJSONObject("data") == null) {{
                throw new IOException("Backup payload has no supported root/data object");
            }}
        }} catch (JSONException error) {{
            throw new IOException("Backup payload is not valid UTF-8 JSON object data", error);
        }}
        return bytes;
    }}

    synchronized void write(String json) throws IOException {{
        byte[] bytes = validateAndEncode(json);
        ensurePayloadDirectory();
        FileOutputStream output = null;
        try {{
            output = atomicFile.startWrite();
            output.write(bytes);
            output.flush();
            output.getFD().sync();
            atomicFile.finishWrite(output);
            output = null;
        }} catch (IOException error) {{
            if (output != null) atomicFile.failWrite(output);
            throw error;
        }} catch (RuntimeException error) {{
            if (output != null) atomicFile.failWrite(output);
            throw error;
        }}
    }}

    synchronized String read() throws IOException {{
        final FileInputStream opened;
        try {{
            // AtomicFile.openRead() recovers a valid .bak after an interrupted write.
            // Measure bytes from the stream it returns: the base path may be absent/empty.
            opened = atomicFile.openRead();
        }} catch (FileNotFoundException missing) {{
            return null;
        }}
        byte[] bytes;
        try (FileInputStream input = opened;
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {{
            byte[] buffer = new byte[8192];
            int count;
            int total = 0;
            while ((count = input.read(buffer)) != -1) {{
                total += count;
                if (total > MAX_PAYLOAD_BYTES) {{
                    throw new IOException("Backup payload exceeds the 10 MiB limit");
                }}
                output.write(buffer, 0, count);
            }}
            if (total == 0) {{
                throw new IOException("Backup payload file is empty");
            }}
            bytes = output.toByteArray();
        }}
        final String json;
        try {{
            json = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes)).toString();
        }} catch (CharacterCodingException error) {{
            throw new IOException("Backup payload contains invalid UTF-8", error);
        }}
        validateAndEncode(json);
        return json;
    }}

    private File backupFile() {{
        return new File(payloadFile.getPath() + ".bak");
    }}

    synchronized boolean exists() {{
        File backup = backupFile();
        return payloadFile.isFile() || backup.isFile();
    }}

    synchronized long sizeBytes() {{
        File backup = backupFile();
        if (payloadFile.isFile() && payloadFile.length() > 0L) return payloadFile.length();
        return backup.isFile() ? backup.length() : 0L;
    }}

    synchronized long lastModified() {{
        File backup = backupFile();
        if (payloadFile.isFile() && payloadFile.length() > 0L) return payloadFile.lastModified();
        return backup.isFile() ? backup.lastModified() : 0L;
    }}

    synchronized File quarantineAndDelete() throws IOException {{
        // Move the entire AtomicFile directory in one same-filesystem rename so base
        // and .bak cannot be left in a half-quarantined state.
        boolean hadPayload = payloadFile.isFile();
        boolean hadBackup = backupFile().isFile();
        if (!hadPayload && !hadBackup) {{
            throw new IOException("There is no restored backup payload to reject");
        }}
        File quarantineRoot = new File(payloadDirectory.getParentFile(), "timetasks-rejected");
        if (!quarantineRoot.isDirectory()
                && !quarantineRoot.mkdirs()
                && !quarantineRoot.isDirectory()) {{
            throw new IOException("Could not create the local rejected-backup quarantine");
        }}
        File transaction = new File(quarantineRoot, "rejected-" + System.nanoTime());
        if (!transaction.mkdir()) {{
            throw new IOException("Could not create a unique rejected-backup transaction");
        }}
        File rejectedDirectory = new File(transaction, "timetasks");
        if (!payloadDirectory.renameTo(rejectedDirectory)) {{
            transaction.delete();
            throw new IOException("Could not atomically quarantine the payload directory; "
                + "the original base and .bak files were left in place");
        }}
        File rejectedPayload = new File(rejectedDirectory, payloadFile.getName());
        File rejectedBackup = new File(rejectedPayload.getPath() + ".bak");
        if ((hadPayload && !rejectedPayload.isFile())
                || (hadBackup && !rejectedBackup.isFile())) {{
            throw new IOException("Quarantine directory moved but original payload files could not be verified");
        }}
        ensurePayloadDirectory();
        return rejectedDirectory;
    }}

    synchronized void delete() {{
        atomicFile.delete();
    }}

    File payloadFileForTest() {{
        return payloadFile;
    }}

    File payloadDirectoryForTest() {{
        return payloadDirectory;
    }}
}}
'''


def _payload_plugin_source(package: str) -> str:
    return f'''package {package};

import android.app.backup.BackupManager;
import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.IOException;

@CapacitorPlugin(name = "TimeTasksBackup")
public final class TimeTasksBackupPlugin extends Plugin {{
    private static final String PREFS = "time_tasks_cloud_backup";
    private static final String PAYLOAD_INITIALIZED = "payload_initialized";
    private TimeTasksBackupPayloadStore payloadStore;

    private synchronized TimeTasksBackupPayloadStore store() {{
        if (payloadStore == null) {{
            payloadStore = new TimeTasksBackupPayloadStore(getContext());
        }}
        return payloadStore;
    }}

    private SharedPreferences preferences() {{
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }}

    static boolean requiresUserRestore(
            TimeTasksBackupPayloadStore payloadStore, SharedPreferences prefs) {{
        return payloadStore.exists()
            && !prefs.getBoolean(PAYLOAD_INITIALIZED, false);
    }}

    private boolean needsRestore(TimeTasksBackupPayloadStore payloadStore) {{
        return requiresUserRestore(payloadStore, preferences());
    }}

    @PluginMethod
    public void getPayloadStatus(PluginCall call) {{
        try {{
            TimeTasksBackupPayloadStore payloadStore = store();
            JSObject result = new JSObject();
            result.put("available", payloadStore.exists());
            result.put("sizeBytes", payloadStore.sizeBytes());
            result.put("lastModified", payloadStore.lastModified());
            result.put("needsRestore", needsRestore(payloadStore));
            call.resolve(result);
        }} catch (RuntimeException error) {{
            call.reject("تعذر فحص ملف النسخة السحابية: " + error.getMessage());
        }}
    }}

    @PluginMethod
    public void writePayload(PluginCall call) {{
        String json = call.getString("json");
        if (json == null) {{
            call.reject("بيانات النسخة الاحتياطية غير موجودة");
            return;
        }}
        TimeTasksBackupPayloadStore payloadStore;
        try {{
            payloadStore = store();
            if (needsRestore(payloadStore)) {{
                call.reject("توجد نسخة سحابية مستعادة لم تُراجع بعد؛ استعدها أولًا قبل استبدالها");
                return;
            }}
            final SharedPreferences prefs = preferences();
            TimeTasksBackupPayloadStore.writePayloadSafely(
                payloadStore, json,
                new TimeTasksBackupPayloadStore.PayloadInitializationState() {{
                    @Override public boolean isInitialized() {{
                        return prefs.getBoolean(PAYLOAD_INITIALIZED, false);
                    }}
                    @Override public boolean markInitialized() throws java.io.IOException {{
                        return prefs.edit().putBoolean(PAYLOAD_INITIALIZED, true).commit();
                    }}
                }});
            BackupManager.dataChanged(getContext().getPackageName());
            JSObject result = new JSObject();
            result.put("saved", true);
            result.put("sizeBytes", payloadStore.sizeBytes());
            result.put("lastModified", payloadStore.lastModified());
            call.resolve(result);
        }} catch (IOException | RuntimeException error) {{
            call.reject("تعذر حفظ ملف النسخة السحابية ذريًا: " + error.getMessage());
        }}
    }}

    @PluginMethod
    public void readPayload(PluginCall call) {{
        try {{
            TimeTasksBackupPayloadStore payloadStore = store();
            String json = payloadStore.read();
            if (json == null) {{
                call.reject("لا توجد نسخة سحابية مستعادة على هذا الجهاز");
                return;
            }}
            JSObject result = new JSObject();
            result.put("available", true);
            result.put("json", json);
            result.put("sizeBytes", payloadStore.sizeBytes());
            result.put("needsRestore", needsRestore(payloadStore));
            call.resolve(result);
        }} catch (IOException | RuntimeException error) {{
            call.reject("ملف النسخة السحابية تالف أو تعذرت قراءته: " + error.getMessage());
        }}
    }}

    @PluginMethod
    public void confirmPayloadRestored(PluginCall call) {{
        try {{
            TimeTasksBackupPayloadStore payloadStore = store();
            if (payloadStore.read() == null) {{
                call.reject("لا يمكن تأكيد استعادة ملف غير موجود");
                return;
            }}
            boolean committed = preferences().edit()
                .putBoolean(PAYLOAD_INITIALIZED, true).commit();
            if (!committed) {{
                call.reject("تم استيراد البيانات محليًا لكن تعذر تثبيت علامة اكتمال استعادة النسخة السحابية");
                return;
            }}
            JSObject result = new JSObject();
            result.put("confirmed", true);
            call.resolve(result);
        }} catch (IOException | RuntimeException error) {{
            call.reject("تعذر تأكيد استعادة النسخة السحابية: " + error.getMessage());
        }}
    }}

    @PluginMethod
    public void rejectPayloadRestore(PluginCall call) {{
        try {{
            TimeTasksBackupPayloadStore payloadStore = store();
            if (!payloadStore.exists()) {{
                call.reject("لا يوجد ملف نسخة سحابية لعزله");
                return;
            }}
            // The UI invokes this only after explicit user confirmation. Permit
            // rejection of a damaged local payload as well as a cloud-restored one.
            payloadStore.quarantineAndDelete();
            boolean committed = preferences().edit()
                .putBoolean(PAYLOAD_INITIALIZED, true).commit();
            if (!committed) {{
                call.reject("حُفظت النسخة المرفوضة في الحجر المحلي، لكن تعذر تثبيت قرار الرفض");
                return;
            }}
            BackupManager.dataChanged(getContext().getPackageName());
            JSObject result = new JSObject();
            result.put("rejected", true);
            result.put("quarantined", true);
            call.resolve(result);
        }} catch (IOException | RuntimeException error) {{
            call.reject("تعذر حفظ النسخة المرفوضة في الحجر المحلي: " + error.getMessage());
        }}
    }}
}}
'''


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

    # Kotlin 1.8+ merged JDK7/JDK8 extension classes into kotlin-stdlib.
    # Align legacy split artifacts requested by AndroidX instrumentation dependencies.
    kotlin_alignment_marker = "// TimeTasks Kotlin stdlib alignment"
    if kotlin_alignment_marker not in root_gradle:
        root_gradle += """
        
        // TimeTasks Kotlin stdlib alignment
        allprojects {
            configurations.configureEach {
                resolutionStrategy.eachDependency { details ->
                    if (details.requested.group == "org.jetbrains.kotlin" &&
                        details.requested.name in ["kotlin-stdlib", "kotlin-stdlib-jdk7", "kotlin-stdlib-jdk8"]) {
                        details.useVersion("1.8.22")
                        details.because("Align merged Kotlin stdlib/JDK extension artifacts for Android instrumentation")
                    }
                }
            }
        }
        """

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
import android.util.Log;

import java.io.File;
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
    private static final String TAG = "TimeTasksBackupAgent";
    static final long MAX_BACKUP_SET_BYTES = 20L * 1024 * 1024;

    static boolean isBackupPayloadWithinQuota(File filesDir) {{
        File directory = new File(filesDir, "timetasks");
        File[] payloadFiles = {{
            new File(directory, "cloud-backup-v1.json"),
            new File(directory, "cloud-backup-v1.json.bak")
        }};
        long totalBytes = 0L;
        for (File file : payloadFiles) {{
            if (!file.exists()) continue;
            if (!file.isFile()) return false;
            long size = file.length();
            if (size > TimeTasksBackupPayloadStore.MAX_PAYLOAD_BYTES) return false;
            totalBytes += size;
            if (totalBytes > MAX_BACKUP_SET_BYTES) return false;
        }}
        return true;
    }}

    private static boolean isAndroid16Qpr2OrLater() {{
        // SDK_INT_FULL was added in API 36; short-circuit older Android versions.
        return Build.VERSION.SDK_INT >= 36
                && Build.VERSION.SDK_INT_FULL >= VERSION_CODES_FULL.BAKLAVA_1;
    }}

    static boolean isIosCrossPlatformTransfer(int transportFlags) {{
        return (transportFlags & BackupAgent.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS) != 0;
    }}

    interface BackupPlatformCallback {{
        void run() throws IOException;
    }}

    void dispatchFullBackupForTransport(int transportFlags, BackupPlatformCallback callback) throws IOException {{
        if (isAndroid16Qpr2OrLater() && isIosCrossPlatformTransfer(transportFlags)) return;
        callback.run();
    }}

    void dispatchRestoreFileForTransport(int transportFlags, BackupPlatformCallback callback) throws IOException {{
        if (isAndroid16Qpr2OrLater() && isIosCrossPlatformTransfer(transportFlags)) return;
        callback.run();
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
        dispatchFullBackupForTransport(data.getTransportFlags(), () -> {{
            if (!isBackupPayloadWithinQuota(getFilesDir())) {{
                Log.w(TAG, "Skipping cloud backup: payload and AtomicFile sidecar exceed safe quota");
                return;
            }}
            super.onFullBackup(data);
        }});
    }}

    @Override
    public void onRestoreFile(FullRestoreDataInput data) throws IOException {{
        dispatchRestoreFileForTransport(data.getTransportFlags(), () -> super.onRestoreFile(data));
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

import static org.junit.Assert.assertTrue;

/** Verifies API 36.1 agent class loading without resolving newer callback types on API 35. */
@RunWith(AndroidJUnit4.class)
public final class TimeTasksBackupAgentCompatibilityTest {{
    @Test
    public void backupAgentClassLoadsOnAndroid15WithoutReflectingOnQpr2Types() throws Exception {{
        Class<?> agent = Class.forName("{ns[0]}.TimeTasksBackupAgent");
        assertTrue(BackupAgent.class.isAssignableFrom(agent));
    }}
}}
"""
    (android_test_dir / "TimeTasksBackupAgentCompatibilityTest.java").write_text(
        compatibility_test, encoding="utf-8"
    )

    qpr2_test = f"""package {ns[0]};

import android.app.backup.BackupAgent;
import android.app.backup.FullRestoreDataInput;
import android.os.Build;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.lang.reflect.Method;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

/** Exercises the API 36.1 dispatch branch used by production BackupAgent callbacks. */
@RunWith(AndroidJUnit4.class)
public final class TimeTasksBackupAgentQpr2Test {{
    @Test
    public void rejectsIosExportAndImportFlagsButAllowsEncryptedCloudBackup() {{
        assertTrue("test must run on Android 16 QPR2 / API 36.1",
            Build.VERSION.SDK_INT >= 36
                && Build.VERSION.SDK_INT_FULL >= Build.VERSION_CODES_FULL.BAKLAVA_1);

        int ios = BackupAgent.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS;
        int cloudEncryption = BackupAgent.FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED;
        int deviceTransfer = BackupAgent.FLAG_DEVICE_TO_DEVICE_TRANSFER;

        assertTrue(TimeTasksBackupAgent.isIosCrossPlatformTransfer(ios));
        assertTrue(TimeTasksBackupAgent.isIosCrossPlatformTransfer(ios | cloudEncryption));
        assertFalse(TimeTasksBackupAgent.isIosCrossPlatformTransfer(0));
        assertFalse(TimeTasksBackupAgent.isIosCrossPlatformTransfer(cloudEncryption));
        assertFalse(TimeTasksBackupAgent.isIosCrossPlatformTransfer(deviceTransfer));
    }}

    @Test
    public void fullBackupCallbackRejectsIosExportAndDelegatesEncryptedCloud() throws IOException {{
        TimeTasksBackupAgent agent = new TimeTasksBackupAgent();
        int ios = BackupAgent.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS;
        int cloud = BackupAgent.FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED;
        final int[] delegated = new int[] {{ 0 }};
        agent.dispatchFullBackupForTransport(ios, () -> delegated[0]++);
        assertEquals(0, delegated[0]);
        agent.dispatchFullBackupForTransport(ios | cloud, () -> delegated[0]++);
        assertEquals(0, delegated[0]);
        agent.dispatchFullBackupForTransport(cloud, () -> delegated[0]++);
        assertEquals(1, delegated[0]);
    }}

    @Test
    public void restoreFileCallbackRejectsIosImportAndDelegatesEncryptedCloud() throws IOException {{
        TimeTasksBackupAgent agent = new TimeTasksBackupAgent();
        int ios = BackupAgent.FLAG_CROSS_PLATFORM_DATA_TRANSFER_IOS;
        int cloud = BackupAgent.FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED;
        final int[] delegated = new int[] {{ 0 }};
        agent.dispatchRestoreFileForTransport(ios, () -> delegated[0]++);
        assertEquals(0, delegated[0]);
        agent.dispatchRestoreFileForTransport(ios | cloud, () -> delegated[0]++);
        assertEquals(0, delegated[0]);
        agent.dispatchRestoreFileForTransport(cloud, () -> delegated[0]++);
        assertEquals(1, delegated[0]);
    }}

    @Test
    public void api361RestoreCallbackUsesFullRestoreDataInput() throws Exception {{
        Method restoreHook = null;
        for (Method method : TimeTasksBackupAgent.class.getDeclaredMethods()) {{
            if ("onRestoreFile".equals(method.getName())
                    && method.getParameterTypes().length == 1
                    && method.getParameterTypes()[0] == FullRestoreDataInput.class) {{
                restoreHook = method;
                break;
            }}
        }}
        assertTrue("API 36.1 restore callback must be present", restoreHook != null);
    }}

    @Test
    public void backupQuotaGuardIncludesAtomicFileSidecar() throws Exception {{
        File filesDir = new File(
            InstrumentationRegistry.getInstrumentation().getTargetContext().getCacheDir(),
            "tt-backup-quota-" + System.nanoTime());
        File directory = new File(filesDir, "timetasks");
        assertTrue(directory.mkdirs());
        File payload = new File(directory, "cloud-backup-v1.json");
        File sidecar = new File(directory, "cloud-backup-v1.json.bak");
        try {{
            try (RandomAccessFile file = new RandomAccessFile(payload, "rw")) {{
                file.setLength(10L * 1024 * 1024);
            }}
            try (RandomAccessFile file = new RandomAccessFile(sidecar, "rw")) {{
                file.setLength(10L * 1024 * 1024);
            }}
            assertTrue("two 10 MiB files fit the 20 MiB app payload budget",
                TimeTasksBackupAgent.isBackupPayloadWithinQuota(filesDir));
            try (RandomAccessFile file = new RandomAccessFile(sidecar, "rw")) {{
                file.setLength(10L * 1024 * 1024 + 1);
            }}
            assertFalse("the combined payload must not exceed the safe backup budget",
                TimeTasksBackupAgent.isBackupPayloadWithinQuota(filesDir));
        }} finally {{
            sidecar.delete();
            payload.delete();
            directory.delete();
            filesDir.delete();
        }}
    }}
}}
"""
    (android_test_dir / "TimeTasksBackupAgentQpr2Test.java").write_text(
        qpr2_test, encoding="utf-8"
    )
    # Register the file-backed cloud payload bridge beside the existing native
    # stopwatch plugin. The payload lives under files/, the only allowlisted
    # backup domain/path; SharedPreferences marker is intentionally not backed up.
    payload_store = java_dir / "TimeTasksBackupPayloadStore.java"
    payload_plugin = java_dir / "TimeTasksBackupPlugin.java"
    payload_store.write_text(_payload_store_source(ns[0]), encoding="utf-8")
    payload_plugin.write_text(_payload_plugin_source(ns[0]), encoding="utf-8")

    activity_path = app / "src" / "main" / "java" / Path(*ns[0].split(".")) / "MainActivity.java"
    if not activity_path.is_file():
        raise ValueError("Generated Android MainActivity is missing; cannot register TimeTasksBackupPlugin")
    activity = activity_path.read_text(encoding="utf-8")
    package_decl = f"package {ns[0]};"
    if package_decl not in activity:
        raise ValueError("Could not find MainActivity package declaration for backup plugin")
    plugin_import = f"import {ns[0]}.TimeTasksBackupPlugin;"
    if plugin_import not in activity:
        activity = activity.replace(package_decl, package_decl + "\n" + plugin_import, 1)
    registration = "registerPlugin(TimeTasksBackupPlugin.class);"
    if registration not in activity:
        super_call = "super.onCreate(savedInstanceState);"
        if super_call not in activity:
            raise ValueError("Could not find MainActivity.onCreate super call for backup plugin registration")
        activity = activity.replace(super_call, registration + "\n        " + super_call, 1)
    activity_path.write_text(activity, encoding="utf-8")

    android_test_dir = app / "src" / "androidTest" / "java" / Path(*ns[0].split("."))
    payload_test = f"""package {ns[0]};

import android.content.Context;
import android.content.SharedPreferences;

import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

/** Exercises the real app-private AtomicFile payload store on an Android device/emulator. */
@RunWith(AndroidJUnit4.class)
public final class TimeTasksBackupPayloadStoreInstrumentationTest {{
    private static final String VALID = "{{\\\"backupFormatVersion\\\":2,\\\"schemaVersion\\\":2,\\\"data\\\":{{\\\"tasks\\\":[],\\\"dailyLogs\\\":[]}}}}";

    private TimeTasksBackupPayloadStore store() {{
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        return new TimeTasksBackupPayloadStore(context);
    }}

    @Test
    public void writesAndReadsTheExactPayloadAndDeletesIt() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        try {{
            payloadStore.write(VALID);
            assertEquals(VALID, payloadStore.read());
            assertEquals(true, payloadStore.exists());
        }} finally {{
            payloadStore.delete();
        }}
        assertEquals(null, payloadStore.read());
    }}

    @Test
    public void restoredPayloadRequiresExplicitResolutionBeforeAutomaticReplacement() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        SharedPreferences prefs = context.getSharedPreferences(
            "time_tasks_cloud_backup", Context.MODE_PRIVATE);
        payloadStore.delete();
        prefs.edit().clear().commit();
        try {{
            payloadStore.write(VALID);
            assertEquals(true, TimeTasksBackupPlugin.requiresUserRestore(payloadStore, prefs));
            assertEquals(true, prefs.edit().putBoolean("payload_initialized", true).commit());
            assertEquals(false, TimeTasksBackupPlugin.requiresUserRestore(payloadStore, prefs));
        }} finally {{
            payloadStore.delete();
            prefs.edit().clear().commit();
        }}
    }}

    @Test
    public void writeFailureInvokesAtomicFileFailWriteAndPreservesPreviousPayload() throws Exception {{
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        payloadStore.write(VALID);
        final boolean[] failWriteCalled = new boolean[] {{ false }};
        final boolean[] markerCalled = new boolean[] {{ false }};
        android.util.AtomicFile delegate = new android.util.AtomicFile(payloadStore.payloadFileForTest());
        TimeTasksBackupPayloadStore.AtomicFileOperations failingOperations =
            new TimeTasksBackupPayloadStore.AtomicFileOperations() {{
                @Override public java.io.FileOutputStream startWrite() throws java.io.IOException {{
                    java.io.FileOutputStream output = delegate.startWrite();
                    output.close();
                    return output;
                }}
                @Override public void finishWrite(java.io.FileOutputStream output) {{ delegate.finishWrite(output); }}
                @Override public void failWrite(java.io.FileOutputStream output) {{
                    failWriteCalled[0] = true;
                    delegate.failWrite(output);
                }}
                @Override public java.io.FileInputStream openRead() throws java.io.IOException {{ return delegate.openRead(); }}
                @Override public void delete() {{ delegate.delete(); }}
            }};
        TimeTasksBackupPayloadStore failingStore = new TimeTasksBackupPayloadStore(context, failingOperations);
        try {{
            TimeTasksBackupPayloadStore.writePayloadSafely(
                failingStore, VALID,
                new TimeTasksBackupPayloadStore.PayloadInitializationState() {{
                    @Override public boolean isInitialized() {{ return true; }}
                    @Override public boolean markInitialized() throws java.io.IOException {{ markerCalled[0] = true; return true; }}
                }});
            fail("closed output stream must fail the AtomicFile write");
        }} catch (java.io.IOException expected) {{
            // AtomicFile.failWrite restores the previous committed payload.
        }}
        assertTrue(failWriteCalled[0]);
        assertFalse(markerCalled[0]);
        assertEquals(VALID, payloadStore.read());
        payloadStore.delete();
    }}

    @Test
    public void initializationMarkerIsCommittedOnlyAfterPayloadWriteAndCanRetry() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        final boolean[] initialized = new boolean[] {{ false }};
        try {{
            TimeTasksBackupPayloadStore.writePayloadSafely(
                payloadStore, VALID,
                new TimeTasksBackupPayloadStore.PayloadInitializationState() {{
                    @Override public boolean isInitialized() {{ return initialized[0]; }}
                    @Override public boolean markInitialized() throws java.io.IOException {{
                        assertEquals(VALID, payloadStore.read());
                        initialized[0] = true;
                        return true;
                    }}
                }});
            assertTrue(initialized[0]);
            assertEquals(VALID, payloadStore.read());
        }} finally {{
            payloadStore.delete();
        }}
    }}

    @Test
    public void failedInitializationMarkerDoesNotLeaveAnUnmarkedPayloadThatBlocksRetry() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        try {{
            try {{
                TimeTasksBackupPayloadStore.writePayloadSafely(
                    payloadStore, VALID,
                    new TimeTasksBackupPayloadStore.PayloadInitializationState() {{
                        @Override public boolean isInitialized() {{ return false; }}
                        @Override public boolean markInitialized() throws java.io.IOException {{
                            assertEquals(VALID, payloadStore.read());
                            return false;
                        }}
                    }});
                fail("failed marker commit must be reported");
            }} catch (java.io.IOException expected) {{
                // Newly written snapshot is cleared rather than mislabeled.
            }}
            assertFalse(payloadStore.exists());
            TimeTasksBackupPayloadStore.writePayloadSafely(
                payloadStore, VALID,
                new TimeTasksBackupPayloadStore.PayloadInitializationState() {{
                    @Override public boolean isInitialized() {{ return false; }}
                    @Override public boolean markInitialized() throws java.io.IOException {{ return true; }}
                }});
            assertEquals(VALID, payloadStore.read());
        }} finally {{
            payloadStore.delete();
        }}
    }}

    @Test
    public void interruptedAtomicWriteRecoversThePreviousBackupFile() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        java.io.File base = payloadStore.payloadFileForTest();
        java.io.File backup = new java.io.File(base.getPath() + ".bak");
        try {{
            try (java.io.FileOutputStream emptyBase = new java.io.FileOutputStream(base)) {{
                emptyBase.getFD().sync();
            }}
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(backup)) {{
                output.write(VALID.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                output.getFD().sync();
            }}
            assertTrue("backup sidecar must be discoverable after interrupted write", payloadStore.exists());
            assertEquals(VALID, payloadStore.read());
            assertTrue("AtomicFile must restore the prior base file", base.isFile());
            assertFalse("AtomicFile must remove the consumed backup sidecar", backup.exists());
        }} finally {{
            payloadStore.delete();
            backup.delete();
        }}
    }}

    private void deleteTree(java.io.File file) {{
        if (file == null || !file.exists()) return;
        java.io.File[] children = file.listFiles();
        if (children != null) for (java.io.File child : children) deleteTree(child);
        file.delete();
    }}

    @Test
    public void zeroBytePayloadIsDetectedAndCanBeQuarantined() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        java.io.File original = payloadStore.payloadFileForTest();
        java.io.File quarantine = null;
        try {{
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(original)) {{ output.getFD().sync(); }}
            assertTrue(payloadStore.exists());
            try {{ payloadStore.read(); fail("empty payload must not be accepted"); }}
            catch (java.io.IOException expected) {{ }}
            quarantine = payloadStore.quarantineAndDelete();
            java.io.File quarantined = new java.io.File(quarantine, original.getName());
            assertTrue(quarantined.isFile());
            assertEquals(0L, quarantined.length());
            assertFalse(payloadStore.exists());
        }} finally {{
            payloadStore.delete();
            deleteTree(quarantine == null ? null : quarantine.getParentFile());
        }}
    }}

    @Test
    public void rejectedCorruptPayloadAndBakAreMovedTogetherWithoutLosingBytes() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        java.io.File original = payloadStore.payloadFileForTest();
        java.io.File originalBackup = new java.io.File(original.getPath() + ".bak");
        byte[] corrupt = new byte[] {{ (byte) 0xc3, (byte) 0x28, 0x00, 0x7f }};
        byte[] interrupted = new byte[] {{ 0x01, 0x02, 0x03 }};
        java.io.File quarantine = null;
        try {{
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(original)) {{ output.write(corrupt); output.getFD().sync(); }}
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(originalBackup)) {{ output.write(interrupted); output.getFD().sync(); }}
            quarantine = payloadStore.quarantineAndDelete();
            java.io.File rejected = new java.io.File(quarantine, original.getName());
            java.io.File rejectedBackup = new java.io.File(rejected.getPath() + ".bak");
            assertFalse(payloadStore.exists());
            assertTrue(rejected.isFile() && rejectedBackup.isFile());
            assertEquals("timetasks-rejected", quarantine.getParentFile().getParentFile().getName());
            assertEquals(java.util.Arrays.toString(corrupt), java.util.Arrays.toString(java.nio.file.Files.readAllBytes(rejected.toPath())));
            assertEquals(java.util.Arrays.toString(interrupted), java.util.Arrays.toString(java.nio.file.Files.readAllBytes(rejectedBackup.toPath())));
            assertTrue(payloadStore.payloadDirectoryForTest().isDirectory());
        }} finally {{
            payloadStore.delete();
            deleteTree(quarantine == null ? null : quarantine.getParentFile());
        }}
    }}

    @Test
    public void quarantineSetupFailureLeavesBothOriginalAtomicFilesUntouched() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        java.io.File original = payloadStore.payloadFileForTest();
        java.io.File originalBackup = new java.io.File(original.getPath() + ".bak");
        java.io.File quarantineRoot = new java.io.File(payloadStore.payloadDirectoryForTest().getParentFile(), "timetasks-rejected");
        byte[] baseBytes = new byte[] {{ 0x01, 0x02, 0x03 }};
        byte[] backupBytes = new byte[] {{ 0x04, 0x05, 0x06 }};
        try {{
            deleteTree(quarantineRoot);
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(original)) {{ output.write(baseBytes); output.getFD().sync(); }}
            try (java.io.FileOutputStream output = new java.io.FileOutputStream(originalBackup)) {{ output.write(backupBytes); output.getFD().sync(); }}
            try (java.io.FileOutputStream blocker = new java.io.FileOutputStream(quarantineRoot)) {{ blocker.write(0x7f); blocker.getFD().sync(); }}
            try {{ payloadStore.quarantineAndDelete(); fail("blocked quarantine root must fail before moving data"); }}
            catch (java.io.IOException expected) {{ }}
            assertEquals(java.util.Arrays.toString(baseBytes), java.util.Arrays.toString(java.nio.file.Files.readAllBytes(original.toPath())));
            assertEquals(java.util.Arrays.toString(backupBytes), java.util.Arrays.toString(java.nio.file.Files.readAllBytes(originalBackup.toPath())));
        }} finally {{
            payloadStore.delete();
            originalBackup.delete();
            deleteTree(quarantineRoot);
        }}
    }}

    @Test
    public void rejectsInvalidOrOversizedPayloadWithoutReplacingExistingBackup() throws Exception {{
        TimeTasksBackupPayloadStore payloadStore = store();
        payloadStore.delete();
        try {{
            payloadStore.write(VALID);
            try {{
                payloadStore.write("{{\\\"backupFormatVersion\\\":2,\\\"data\\\":[]}}");
                fail("invalid backup data object must be rejected");
            }} catch (java.io.IOException expected) {{
                // Expected: reject before starting the atomic replacement.
            }}
            assertEquals(VALID, payloadStore.read());

            StringBuilder oversized = new StringBuilder(VALID);
            while (oversized.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length
                    <= TimeTasksBackupPayloadStore.MAX_PAYLOAD_BYTES) {{
                oversized.append(' ');
            }}
            try {{
                payloadStore.write(oversized.toString());
                fail("oversized backup must be rejected");
            }} catch (java.io.IOException expected) {{
                // Expected: the previous atomic payload must remain intact.
            }}
            assertEquals(VALID, payloadStore.read());
        }} finally {{
            payloadStore.delete();
        }}
    }}
}}
"""
    (android_test_dir / "TimeTasksBackupPayloadStoreInstrumentationTest.java").write_text(
        payload_test, encoding="utf-8"
    )

    root_gradle_path.write_text(root_gradle, encoding="utf-8")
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
    print("Configured encrypted-cloud-only Android payload bridge and API 36.1 transfer guard")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
