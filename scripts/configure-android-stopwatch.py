#!/usr/bin/env python3
"""Install the native monotonic stopwatch clock and notification service."""
from __future__ import annotations

import argparse
import io
import math
import re
import struct
import wave
from pathlib import Path


PLUGIN = "StopwatchClockPlugin"
SERVICE = "StopwatchForegroundService"
RECEIVER = "StopwatchNotificationActionReceiver"


def _write_generated(path: Path, source: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        if path.read_text(encoding="utf-8") == source:
            return
        raise ValueError(f"Refusing to overwrite non-identical custom source: {path}")
    path.write_text(source, encoding="utf-8")


def _notification_sound_wav() -> bytes:
    """Create a short, soft two-tone notification sound without external tools."""
    sample_rate = 16000
    segments = ((880.0, 0.14), (0.0, 0.045), (1174.66, 0.20))
    frames = bytearray()
    for frequency, duration in segments:
        frame_count = int(sample_rate * duration)
        for index in range(frame_count):
            if frequency == 0.0:
                sample = 0
            else:
                attack = min(1.0, index / max(1.0, sample_rate * 0.008))
                release = min(1.0, (frame_count - index) / max(1.0, sample_rate * 0.018))
                envelope = min(attack, release)
                amplitude = 0.22 * envelope
                sample = int(32767 * amplitude * math.sin(2.0 * math.pi * frequency * index / sample_rate))
            frames.extend(struct.pack("<h", sample))

    output = io.BytesIO()
    with wave.open(output, "wb") as sound:
        sound.setnchannels(1)
        sound.setsampwidth(2)
        sound.setframerate(sample_rate)
        sound.writeframes(bytes(frames))
    return output.getvalue()


def _write_generated_binary(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        if path.read_bytes() == content:
            return
        raise ValueError(f"Refusing to overwrite non-identical generated resource: {path}")
    path.write_bytes(content)


def _plugin_source(package: str) -> str:
    return f'''package {package};

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.app.NotificationManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@CapacitorPlugin(name = "NativeStopwatchClock")
public final class {PLUGIN} extends Plugin {{
    static final String PREFS = "time_tasks_native_stopwatch";
    static final String TITLE_KEY = "notificationTitle";
    static final String TASK_KEY = "notificationTask";
    static final String START_WALL_KEY = "notificationStartWall";
    static final String ACTIVE_SESSION_TOKEN_KEY = "activeSessionToken";
    static final String SERVICE_STARTED_SESSION_TOKEN_KEY = "serviceStartedSessionToken";
    static final String ANCHOR_ELAPSED_KEY = "anchorElapsedRealtimeMs";
    static final String ANCHOR_BASE_KEY = "anchorBaseMs";
    static final String ANCHOR_BOOT_KEY = "anchorBootCount";
    static final String ACTION_QUEUE_KEY = "notificationActionQueue";
    static final String ACKED_ACTION_IDS_KEY = "handledNotificationActionIds";
    static final int MAX_PENDING_ACTIONS = 20;
    static final int MAX_ACKED_ACTION_IDS = 10;
    static final Object ACTION_LOCK = new Object();

    static boolean isUuidV4(String value) {{
        if (value == null) return false;
        try {{
            UUID uuid = UUID.fromString(value);
            return uuid.version() == 4 && uuid.variant() == 2
                && uuid.toString().equalsIgnoreCase(value);
        }} catch (IllegalArgumentException ignored) {{
            return false;
        }}
    }}

    static int readBootCount(Context context) {{
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return -1;
        try {{
            return Settings.Global.getInt(
                context.getContentResolver(), Settings.Global.BOOT_COUNT
            );
        }} catch (Settings.SettingNotFoundException | RuntimeException ignored) {{
            return -1;
        }}
    }}

    static JSONArray readActionQueue(SharedPreferences prefs) throws JSONException {{
        String raw = prefs.getString(ACTION_QUEUE_KEY, "[]");
        JSONArray queue = raw == null || raw.trim().isEmpty() ? new JSONArray() : new JSONArray(raw);
        if (queue.length() > MAX_PENDING_ACTIONS) throw new JSONException("action queue exceeds limit");
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < queue.length(); i++) {{
            JSONObject item = queue.optJSONObject(i);
            if (item == null || !isUuidV4(item.optString("actionId", null))
                || !isUuidV4(item.optString("sessionToken", null))
                || !("pause".equals(item.optString("action")) || "finish".equals(item.optString("action")))
                || !ids.add(item.optString("actionId"))) {{
                throw new JSONException("invalid notification action queue entry");
            }}
        }}
        return queue;
    }}

    static JSONArray readAckedIds(SharedPreferences prefs) throws JSONException {{
        String raw = prefs.getString(ACKED_ACTION_IDS_KEY, "[]");
        JSONArray ids = raw == null || raw.trim().isEmpty() ? new JSONArray() : new JSONArray(raw);
        if (ids.length() > MAX_ACKED_ACTION_IDS) throw new JSONException("acked action id list exceeds limit");
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < ids.length(); i++) {{
            String id = ids.optString(i, null);
            if (!isUuidV4(id) || !seen.add(id)) throw new JSONException("invalid acknowledged action id");
        }}
        return ids;
    }}

    static boolean contains(JSONArray values, String value) {{
        for (int i = 0; i < values.length(); i++) {{
            if (value.equals(values.optString(i))) return true;
        }}
        return false;
    }}

    @PluginMethod
    public void getClock(PluginCall call) {{
        int bootCount = readBootCount(getContext());
        JSObject result = new JSObject();
        result.put("elapsedRealtimeMs", SystemClock.elapsedRealtime());
        result.put("wallTimeMs", System.currentTimeMillis());
        result.put("bootCount", bootCount);
        result.put("bootCountAvailable", bootCount >= 0);
        call.resolve(result);
    }}

    static final int MAX_AUTO_BACKUP_BYTES = 10 * 1024 * 1024;
    static final String AUTO_BACKUP_RELATIVE_PATH = "timetasks/cloud-backup-v1.json";
    static final String BACKUP_HANDLED_PREFS = "timetasks_auto_backup";
    static final String BACKUP_HANDLED_HASH_KEY = "handledSnapshotSha256";

    private AtomicFile autoBackupSnapshotFile() {{
        File directory = new File(getContext().getFilesDir(), "timetasks");
        return new AtomicFile(new File(directory, "cloud-backup-v1.json"));
    }}

    private static byte[] readAutoBackupSnapshotBytes(AtomicFile snapshot) throws java.io.IOException {{
        try (InputStream input = snapshot.openRead(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {{
            byte[] buffer = new byte[8192]; int total = 0; int count;
            while ((count = input.read(buffer)) != -1) {{
                total += count;
                if (total > MAX_AUTO_BACKUP_BYTES) throw new java.io.IOException("TimeTasks backup snapshot exceeds 10 MiB");
                output.write(buffer, 0, count);
            }}
            return output.toByteArray();
        }}
    }}

    private static String autoBackupSha256(byte[] bytes) throws Exception {{
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder value = new StringBuilder(64);
        for (byte item : digest) value.append(String.format("%02x", item & 0xff));
        return value.toString();
    }}

    private static void validateAutoBackupSnapshot(String json) throws JSONException {{
        JSONObject root = new JSONObject(json); JSONObject data = root.optJSONObject("data");
        JSONObject timer = data == null ? null : data.optJSONObject("focusTimer");
        if (root.optInt("backupFormatVersion", -1) != 2 || root.optInt("schemaVersion", -1) != 2
            || data == null || data.optJSONArray("tasks") == null || data.optJSONArray("dailyLogs") == null
            || timer == null || timer.optBoolean("running", true) || !timer.has("startedAt") || !timer.isNull("startedAt")) {{
            throw new JSONException("TimeTasks backup snapshot does not match the paused V2 data contract");
        }}
        String[] forbiddenTimerFields = {{
            "pendingStopwatchTransaction", "pendingFocusCommit", "nativeClockActive", "nativeSessionToken",
            "nativeAnchorElapsedRealtimeMs", "nativeAnchorBootCount", "nativeAnchorBaseMs", "nativeAnchorWallMs",
            "nativeRestorePending", "nativeBootMismatch", "pendingNotificationFinish", "handledNotificationActionIds"
        }};
        for (String field : forbiddenTimerFields) {{
            if (timer.has(field)) throw new JSONException("Internal timer state is not allowed in Android backup: " + field);
        }}
        if (data.has("notificationQueue") || data.has("pendingTransactions") || data.has("pendingTaskFocusLinkMutation")) {{
            throw new JSONException("Device queues and pending transactions are not allowed in Android backup");
        }}
    }}

    @PluginMethod
    public void writeBackupSnapshot(PluginCall call) {{
        String json = call.getString("json");
        if (json == null || json.isEmpty()) {{ call.reject("لا توجد بيانات صالحة لنسخة Android الاحتياطية"); return; }}
        byte[] payload = json.getBytes(StandardCharsets.UTF_8);
        if (payload.length == 0 || payload.length > MAX_AUTO_BACKUP_BYTES) {{
            call.reject("حجم نسخة Android الاحتياطية غير صالح أو يتجاوز 10 ميغابايت"); return;
        }}
        AtomicFile snapshot = autoBackupSnapshotFile(); File parent = snapshot.getBaseFile().getParentFile();
        if (parent == null || (!parent.isDirectory() && !parent.mkdirs())) {{
            call.reject("تعذر إنشاء مجلد نسخة Android الاحتياطية"); return;
        }}
        FileOutputStream output = null;
        try {{
            validateAutoBackupSnapshot(json); output = snapshot.startWrite();
            output.write(payload); output.flush(); output.getFD().sync();
            snapshot.finishWrite(output); output = null;
            byte[] verified = readAutoBackupSnapshotBytes(snapshot);
            if (!MessageDigest.isEqual(payload, verified)) throw new java.io.IOException("Android backup snapshot read-back mismatch");
            JSObject result = new JSObject(); result.put("written", true);
            result.put("sizeBytes", verified.length); result.put("sha256", autoBackupSha256(verified));
            call.resolve(result);
        }} catch (Exception error) {{
            if (output != null) snapshot.failWrite(output);
            call.reject("تعذر حفظ نسخة Android الاحتياطية والتحقق منها", error);
        }}
    }}

    @PluginMethod
    public void readBackupSnapshot(PluginCall call) {{
        AtomicFile snapshot = autoBackupSnapshotFile();
        if (!snapshot.getBaseFile().isFile()) {{ JSObject result = new JSObject(); result.put("exists", false); call.resolve(result); return; }}
        try {{
            byte[] bytes = readAutoBackupSnapshotBytes(snapshot); String json = new String(bytes, StandardCharsets.UTF_8);
            validateAutoBackupSnapshot(json);
            JSObject result = new JSObject(); result.put("exists", true); result.put("json", json);
            result.put("sizeBytes", bytes.length); result.put("sha256", autoBackupSha256(bytes));
            SharedPreferences backupPrefs = getContext().getSharedPreferences(BACKUP_HANDLED_PREFS, Context.MODE_PRIVATE);
            result.put("handledSha256", backupPrefs.getString(BACKUP_HANDLED_HASH_KEY, ""));
            call.resolve(result);
        }} catch (Exception error) {{
            call.reject("نسخة Android الاحتياطية مفقودة جزئيًا أو تالفة؛ لم تُعدّل", error);
        }}
    }}

    @PluginMethod
    public void markBackupSnapshotHandled(PluginCall call) {{
        String requestedHash = call.getString("sha256");
        if (requestedHash == null || !requestedHash.matches("(?i)[0-9a-f]{{64}}")) {{
            call.reject("بصمة نسخة Android الاحتياطية غير صالحة"); return;
        }}
        AtomicFile snapshot = autoBackupSnapshotFile();
        try {{
            byte[] bytes = readAutoBackupSnapshotBytes(snapshot);
            String actualHash = autoBackupSha256(bytes);
            if (!actualHash.equalsIgnoreCase(requestedHash)) {{
                call.reject("تغيرت نسخة Android الاحتياطية منذ عرض المعاينة؛ لم نسجلها كمُعالجة"); return;
            }}
            SharedPreferences backupPrefs = getContext().getSharedPreferences(BACKUP_HANDLED_PREFS, Context.MODE_PRIVATE);
            boolean committed = backupPrefs.edit().putString(BACKUP_HANDLED_HASH_KEY, actualHash).commit();
            if (!committed) {{ call.reject("تعذر تثبيت علامة معالجة نسخة Android الاحتياطية"); return; }}
            JSObject result = new JSObject(); result.put("marked", true); result.put("sha256", actualHash);
            call.resolve(result);
        }} catch (Exception error) {{
            call.reject("تعذر التحقق من نسخة Android قبل تسجيل قرار الاستعادة", error);
        }}
    }}

    @PluginMethod
    public void startForegroundTimer(PluginCall call) {{
        String title = call.getData().optString("title", "مؤقت التركيز يعمل");
        String taskName = call.getData().optString("taskName", "");
        String sessionToken = call.getData().optString("sessionToken", "");
        long anchorElapsed = call.getData().optLong("anchorElapsedRealtimeMs", -1L);
        long anchorBase = call.getData().optLong("anchorBaseMs", -1L);
        int anchorBoot = call.getData().optInt("anchorBootCount", -1);
        if (!isUuidV4(sessionToken) || anchorElapsed < 0L || anchorBase < 0L || anchorBoot < 0) {{
            call.reject("هوية جلسة المؤقت أو مرساة Android غير صالحة");
            return;
        }}
        int currentBoot = readBootCount(getContext());
        if (currentBoot < 0 || currentBoot != anchorBoot) {{
            call.reject("تعذر التحقق من هوية إقلاع Android؛ لم تبدأ الخدمة");
            return;
        }}
        long elapsedMs = Math.max(0L, call.getData().optLong("elapsedMs", 0L));
        long startWall = System.currentTimeMillis() - elapsedMs;
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        synchronized (ACTION_LOCK) {{
            try {{
                JSONArray queue = readActionQueue(prefs);
                if (queue.length() != 0) {{
                    call.reject("هناك إجراءات إشعار غير محسومة؛ يجب معالجتها قبل بدء جلسة جديدة");
                    return;
                }}
                String currentToken = prefs.getString(ACTIVE_SESSION_TOKEN_KEY, null);
                if (currentToken != null && !currentToken.equals(sessionToken)) {{
                    call.reject("توجد خدمة مؤقت مرتبطة بجلسة أخرى");
                    return;
                }}
                boolean committed = prefs.edit()
                    .putString(TITLE_KEY, title)
                    .putString(TASK_KEY, taskName)
                    .putLong(START_WALL_KEY, startWall)
                    .putString(ACTIVE_SESSION_TOKEN_KEY, sessionToken)
                    .remove(SERVICE_STARTED_SESSION_TOKEN_KEY)
                    .putLong(ANCHOR_ELAPSED_KEY, anchorElapsed)
                    .putLong(ANCHOR_BASE_KEY, anchorBase)
                    .putInt(ANCHOR_BOOT_KEY, anchorBoot)
                    .commit();
                if (!committed) {{
                    call.reject("تعذر تثبيت هوية جلسة المؤقت في تخزين Android");
                    return;
                }}
            }} catch (JSONException error) {{
                call.reject("طابور إجراءات الإشعار تالف؛ لم تبدأ جلسة جديدة", error);
                return;
            }}
        }}
        Intent intent = new Intent(getContext(), {SERVICE}.class);
        intent.setAction({SERVICE}.ACTION_START_OR_UPDATE);
        intent.putExtra(TITLE_KEY, title);
        intent.putExtra(TASK_KEY, taskName);
        intent.putExtra(START_WALL_KEY, startWall);
        intent.putExtra(ACTIVE_SESSION_TOKEN_KEY, sessionToken);
        try {{
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {{
                getContext().startForegroundService(intent);
            }} else {{
                getContext().startService(intent);
            }}
            waitForForegroundServiceStart(call, prefs, sessionToken, 0);
        }} catch (RuntimeException error) {{
            synchronized (ACTION_LOCK) {{
                SharedPreferences current = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                if (sessionToken.equals(current.getString(ACTIVE_SESSION_TOKEN_KEY, null))) {{
                    current.edit().remove(TITLE_KEY).remove(TASK_KEY).remove(START_WALL_KEY)
                        .remove(ACTIVE_SESSION_TOKEN_KEY).remove(SERVICE_STARTED_SESSION_TOKEN_KEY)
                        .remove(ANCHOR_ELAPSED_KEY).remove(ANCHOR_BASE_KEY).remove(ANCHOR_BOOT_KEY).commit();
                }}
            }}
            call.reject("تعذر تشغيل خدمة المؤقت الأمامية", error);
        }}
    }}

    private void waitForForegroundServiceStart(
        PluginCall call, SharedPreferences prefs, String sessionToken, int attempt
    ) {{
        new Handler(Looper.getMainLooper()).postDelayed(() -> {{
            String activeToken = prefs.getString(ACTIVE_SESSION_TOKEN_KEY, null);
            String startedToken = prefs.getString(SERVICE_STARTED_SESSION_TOKEN_KEY, null);
            if (sessionToken.equals(activeToken) && sessionToken.equals(startedToken)) {{
                JSObject result = new JSObject();
                result.put("started", true);
                result.put("sessionToken", sessionToken);
                call.resolve(result);
                return;
            }}
            if (attempt >= 13) {{
                call.reject("لم يؤكد Android بدء الخدمة الأمامية وإظهار إشعار الجلسة خلال المهلة.");
                return;
            }}
            waitForForegroundServiceStart(call, prefs, sessionToken, attempt + 1);
        }}, 250L);
    }}

    @PluginMethod
    public void stopForegroundTimer(PluginCall call) {{
        String sessionToken = call.getData().optString("sessionToken", "");
        if (!isUuidV4(sessionToken)) {{
            call.reject("هوية جلسة المؤقت غير صالحة عند الإيقاف");
            return;
        }}
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean stopped = false;
        synchronized (ACTION_LOCK) {{
            try {{
                String activeToken = prefs.getString(ACTIVE_SESSION_TOKEN_KEY, null);
                if (!sessionToken.equals(activeToken)) {{
                    JSObject unchanged = new JSObject();
                    unchanged.put("stopped", false);
                    unchanged.put("reason", "session_mismatch");
                    call.resolve(unchanged);
                    return;
                }}
                if (readActionQueue(prefs).length() != 0) {{
                    call.reject("توجد إجراءات إشعار لم تُقر بعد؛ لا يمكن إيقاف الخدمة");
                    return;
                }}
                boolean committed = prefs.edit().remove(TITLE_KEY).remove(TASK_KEY)
                    .remove(START_WALL_KEY).remove(ACTIVE_SESSION_TOKEN_KEY)
                    .remove(SERVICE_STARTED_SESSION_TOKEN_KEY)
                    .remove(ANCHOR_ELAPSED_KEY).remove(ANCHOR_BASE_KEY).remove(ANCHOR_BOOT_KEY)
                    .commit();
                if (!committed) {{
                    call.reject("تعذر حفظ إيقاف خدمة المؤقت");
                    return;
                }}
                // Complete the actual component stop before allowing a new token
                // to commit and start the same Android Service component.
                stopped = getContext().stopService(new Intent(getContext(), {SERVICE}.class));
                NotificationManager manager = getContext().getSystemService(NotificationManager.class);
                if (manager != null) manager.cancel({SERVICE}.NOTIFICATION_ID);
            }} catch (JSONException error) {{
                call.reject("تعذر التحقق من طابور إجراءات الإشعار؛ لم توقف الخدمة", error);
                return;
            }}
        }}
        JSObject result = new JSObject();
        result.put("stopped", true);
        result.put("serviceWasRunning", stopped);
        call.resolve(result);
    }}

    @PluginMethod
    public void peekNotificationAction(PluginCall call) {{
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        synchronized (ACTION_LOCK) {{
            try {{
                JSONArray queue = readActionQueue(prefs);
                JSObject result = new JSObject();
                if (queue.length() == 0) {{
                    result.put("hasAction", false);
                    call.resolve(result);
                    return;
                }}
                JSONObject item = queue.getJSONObject(0);
                result.put("hasAction", true);
                result.put("actionId", item.optString("actionId"));
                result.put("sessionToken", item.optString("sessionToken"));
                result.put("action", item.optString("action"));
                result.put("elapsedRealtimeMs", item.optLong("elapsedRealtimeMs", -1L));
                result.put("wallTimeMs", item.optLong("wallTimeMs", -1L));
                result.put("bootCount", item.optInt("bootCount", -1));
                result.put("bootCountAvailable", item.optBoolean("bootCountAvailable", false));
                result.put("anchorElapsedRealtimeMs", item.optLong("anchorElapsedRealtimeMs", -1L));
                result.put("anchorBaseMs", item.optLong("anchorBaseMs", -1L));
                result.put("anchorBootCount", item.optInt("anchorBootCount", -1));
                Object elapsed = item.opt("elapsedMs");
                result.put("elapsedMs", elapsed == null || elapsed == JSONObject.NULL ? JSONObject.NULL : elapsed);
                call.resolve(result);
            }} catch (JSONException error) {{
                call.reject("تعذر قراءة طابور إجراءات الإشعار؛ بقي محفوظاً دون تعديل", error);
            }}
        }}
    }}

    @PluginMethod
    public void acknowledgeNotificationAction(PluginCall call) {{
        String actionId = call.getData().optString("actionId", "");
        String sessionToken = call.getData().optString("sessionToken", "");
        boolean stopMatching = call.getData().optBoolean("stopMatchingService", false);
        if (!isUuidV4(actionId) || !isUuidV4(sessionToken)) {{
            call.reject("معرف الإجراء أو الجلسة غير صالح");
            return;
        }}
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean stopService = false;
        synchronized (ACTION_LOCK) {{
            try {{
                JSONArray queue = readActionQueue(prefs);
                JSONArray acked = readAckedIds(prefs);
                boolean alreadyAcked = contains(acked, actionId);
                boolean queuedAction = false;
                for (int i = 0; i < queue.length(); i++) {{
                    JSONObject queued = queue.optJSONObject(i);
                    if (queued != null && actionId.equals(queued.optString("actionId"))) {{
                        queuedAction = true;
                        break;
                    }}
                }}
                if (queuedAction) {{
                    JSONObject oldest = queue.optJSONObject(0);
                    if (oldest == null
                        || !actionId.equals(oldest.optString("actionId"))
                        || !sessionToken.equals(oldest.optString("sessionToken"))) {{
                        call.reject("يجب إقرار أقدم إجراء في الطابور؛ لم يُحذف أي إجراء");
                        return;
                    }}
                }}
                JSONArray nextQueue = new JSONArray();
                boolean found = false;
                for (int i = 0; i < queue.length(); i++) {{
                    JSONObject item = queue.getJSONObject(i);
                    if (actionId.equals(item.optString("actionId"))) {{
                        if (!sessionToken.equals(item.optString("sessionToken"))) {{
                            call.reject("هوية الجلسة لا تطابق الإجراء؛ لم يُحذف");
                            return;
                        }}
                        found = true;
                    }} else {{
                        nextQueue.put(item);
                    }}
                }}
                if (!found && !alreadyAcked) {{
                    call.reject("الإجراء غير موجود في الطابور ولم يسبق إقراره");
                    return;
                }}
                JSONArray nextAcked = new JSONArray();
                for (int i = 0; i < acked.length(); i++) {{
                    String oldId = acked.optString(i);
                    if (!actionId.equals(oldId)) nextAcked.put(oldId);
                }}
                nextAcked.put(actionId);
                while (nextAcked.length() > MAX_ACKED_ACTION_IDS) {{
                    JSONArray trimmed = new JSONArray();
                    for (int i = nextAcked.length() - MAX_ACKED_ACTION_IDS + 1; i < nextAcked.length(); i++)
                        trimmed.put(nextAcked.opt(i));
                    nextAcked = trimmed;
                }}
                String activeToken = prefs.getString(ACTIVE_SESSION_TOKEN_KEY, null);
                // Only the first ACK that actually removes this queued action may
                // stop a service. A duplicate historical ACK has no authority to stop
                // a later service, even if a caller supplies a different session token.
                stopService = found && stopMatching && sessionToken.equals(activeToken)
                    && nextQueue.length() == 0;
                SharedPreferences.Editor editor = prefs.edit()
                    .putString(ACTION_QUEUE_KEY, nextQueue.toString())
                    .putString(ACKED_ACTION_IDS_KEY, nextAcked.toString());
                if (stopService) {{
                    editor.remove(TITLE_KEY).remove(TASK_KEY).remove(START_WALL_KEY)
                        .remove(ACTIVE_SESSION_TOKEN_KEY).remove(SERVICE_STARTED_SESSION_TOKEN_KEY)
                        .remove(ANCHOR_ELAPSED_KEY).remove(ANCHOR_BASE_KEY).remove(ANCHOR_BOOT_KEY);
                }}
                if (!editor.commit()) {{
                    call.reject("تعذر حفظ ACK؛ بقي الإجراء في طابور Android");
                    return;
                }}
                if (stopService) {{
                    // Stop under the same lock as new starts; an old stop must not
                    // run after a new session has committed its token.
                    getContext().stopService(new Intent(getContext(), {SERVICE}.class));
                    NotificationManager manager = getContext().getSystemService(NotificationManager.class);
                    if (manager != null) manager.cancel({SERVICE}.NOTIFICATION_ID);
                }}
            }} catch (JSONException error) {{
                call.reject("تعذر إقرار الإجراء؛ بقي الطابور دون تغيير", error);
                return;
            }}
        }}
        JSObject result = new JSObject();
        result.put("acknowledged", true);
        result.put("serviceStopped", stopService);
        call.resolve(result);
    }}
}}
'''

def _service_source(package: str) -> str:
    return f'''package {package};

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;

public final class {SERVICE} extends Service {{
    static final String ACTION_START_OR_UPDATE = "{package}.STOPWATCH_START_OR_UPDATE";
    static final int NOTIFICATION_ID = 0x5357;
    static final String CHANNEL_ID = "focus_stopwatch_running";

    @Override
    public void onCreate() {{
        super.onCreate();
        createNotificationChannel();
    }}

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {{
        SharedPreferences prefs = getSharedPreferences({PLUGIN}.PREFS, Context.MODE_PRIVATE);
        synchronized ({PLUGIN}.ACTION_LOCK) {{
        String title = prefs.getString({PLUGIN}.TITLE_KEY, "");
        String task = prefs.getString({PLUGIN}.TASK_KEY, "");
        String token = prefs.getString({PLUGIN}.ACTIVE_SESSION_TOKEN_KEY, null);
        long startWall = prefs.getLong({PLUGIN}.START_WALL_KEY, 0L);
        String requestedToken = intent == null ? token
            : intent.getStringExtra({PLUGIN}.ACTIVE_SESSION_TOKEN_KEY);
        int persistedBoot = prefs.getInt({PLUGIN}.ANCHOR_BOOT_KEY, -1);
        int currentBoot = {PLUGIN}.readBootCount(this);
        if (token == null || !token.equals(requestedToken) || startWall <= 0L
            || persistedBoot < 0 || currentBoot < 0 || persistedBoot != currentBoot) {{
            stopSelf(startId);
            return START_NOT_STICKY;
        }}
        if (title == null || title.trim().isEmpty()) title = "مؤقت التركيز يعمل";
        if (task == null) task = "";
        Notification notification = buildNotification(title, task, startWall, token);
        if (Build.VERSION.SDK_INT >= 34) {{
            startForeground(NOTIFICATION_ID, notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        }} else {{
            startForeground(NOTIFICATION_ID, notification);
        }}
        boolean acknowledged = prefs.edit()
            .putString({PLUGIN}.SERVICE_STARTED_SESSION_TOKEN_KEY, token)
            .commit();
        if (!acknowledged) {{
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
            stopSelf(startId);
            return START_NOT_STICKY;
        }}
        return START_STICKY;
        }}
    }}

    private void createNotificationChannel() {{
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID, "مؤقت التركيز", NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("إشعار مستمر أثناء تشغيل مؤقت التركيز أو ساعة التوقيت.");
        channel.enableVibration(false);
        channel.setSound(null, null);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }}

    private PendingIntent contentIntent() {{
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (launch == null) return null;
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP
            | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(this, 100, launch, flags);
    }}

    private PendingIntent actionIntent(String action, String token, int requestCode) {{
        Intent intent = new Intent(this, StopwatchNotificationActionReceiver.class);
        intent.setAction("{package}.STOPWATCH_NOTIFICATION_" + action.toUpperCase(java.util.Locale.ROOT));
        intent.setData(Uri.parse("timetasks://stopwatch/" + token + "/" + action));
        intent.putExtra("sessionToken", token);
        intent.putExtra("notificationAction", action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(this, requestCode, intent, flags);
    }}

    private Notification buildNotification(String title, String task, long startWall, String token) {{
        int icon = getApplicationInfo().icon != 0
            ? getApplicationInfo().icon : android.R.drawable.ic_lock_idle_alarm;
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);
        builder.setSmallIcon(icon)
            .setContentTitle(title)
            .setContentText(task.trim().isEmpty() ? "الوقت مستمر في الاحتساب" : "المهمة: " + task)
            .setSubText("مؤقت التركيز يعمل في الخلفية")
            .setCategory(Notification.CATEGORY_SERVICE)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false);
        PendingIntent content = contentIntent();
        if (content != null) builder.setContentIntent(content);
        builder.addAction(new Notification.Action.Builder(
            android.R.drawable.ic_media_pause, "إيقاف مؤقت",
            actionIntent("pause", token, 101)).build());
        builder.addAction(new Notification.Action.Builder(
            android.R.drawable.ic_menu_close_clear_cancel, "إنهاء الجلسة",
            actionIntent("finish", token, 102)).build());
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {{
            builder.setPriority(Notification.PRIORITY_LOW);
        }}
        return builder.build();
    }}

    @Override
    public void onTaskRemoved(Intent rootIntent) {{
        // A running timer remains user-requested when its Activity leaves Recents.
        super.onTaskRemoved(rootIntent);
    }}

    @Override
    public void onDestroy() {{
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
        super.onDestroy();
    }}

    @Override
    public IBinder onBind(Intent intent) {{
        return null;
    }}
}}
'''

def _receiver_source(package: str) -> str:
    return f'''package {package};

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class StopwatchNotificationActionReceiver extends BroadcastReceiver {{
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final int MAX_PENDING_ACTIONS = {PLUGIN}.MAX_PENDING_ACTIONS;
    private static final String TAG = "StopwatchAction";

    @Override
    public void onReceive(Context context, Intent intent) {{
        final String action = intent == null ? null : intent.getStringExtra("notificationAction");
        final String sessionToken = intent == null ? null : intent.getStringExtra("sessionToken");
        if (!"pause".equals(action) && !"finish".equals(action)) return;
        if (!{PLUGIN}.isUuidV4(sessionToken)) return;

        // Capture clocks at receiver entry, before executor scheduling or disk I/O.
        final long eventElapsedRealtimeMs = SystemClock.elapsedRealtime();
        final long eventWallTimeMs = System.currentTimeMillis();
        final int eventBootCount = {PLUGIN}.readBootCount(context);
        final PendingResult pending = goAsync();
        final Context appContext = context.getApplicationContext();

        EXECUTOR.execute(() -> {{
            try {{
                SharedPreferences prefs = appContext.getSharedPreferences({PLUGIN}.PREFS, Context.MODE_PRIVATE);
                synchronized ({PLUGIN}.ACTION_LOCK) {{
                    String raw = prefs.getString({PLUGIN}.ACTION_QUEUE_KEY, "[]");
                    JSONArray queue = raw == null || raw.trim().isEmpty() ? new JSONArray() : new JSONArray(raw);
                    if (queue.length() >= MAX_PENDING_ACTIONS) {{
                        Log.e(TAG, "Action queue is full; preserving all pending actions.");
                        return;
                    }}
                    java.util.HashSet<String> knownIds = new java.util.HashSet<>();
                    for (int i = 0; i < queue.length(); i++) {{
                        JSONObject existing = queue.optJSONObject(i);
                        if (existing == null
                            || !{PLUGIN}.isUuidV4(existing.optString("actionId", null))
                            || !{PLUGIN}.isUuidV4(existing.optString("sessionToken", null))
                            || !("pause".equals(existing.optString("action"))
                                || "finish".equals(existing.optString("action")))
                            || !knownIds.add(existing.optString("actionId"))) {{
                            Log.e(TAG, "Corrupt action queue; refusing to replace it.");
                            return;
                        }}
                    }}
                    long anchorElapsed = prefs.getLong({PLUGIN}.ANCHOR_ELAPSED_KEY, -1L);
                    long anchorBase = prefs.getLong({PLUGIN}.ANCHOR_BASE_KEY, -1L);
                    int anchorBoot = prefs.getInt({PLUGIN}.ANCHOR_BOOT_KEY, -1);
                    long eventElapsedMs = -1L;
                    boolean elapsedValid = eventBootCount >= 0 && eventBootCount == anchorBoot
                        && anchorElapsed >= 0L && anchorBase >= 0L
                        && eventElapsedRealtimeMs >= anchorElapsed;
                    if (elapsedValid) {{
                        eventElapsedMs = anchorBase + eventElapsedRealtimeMs - anchorElapsed;
                        elapsedValid = eventElapsedMs >= anchorBase;
                    }}
                    JSONObject entry = new JSONObject();
                    entry.put("actionId", UUID.randomUUID().toString());
                    entry.put("sessionToken", sessionToken);
                    entry.put("action", action);
                    entry.put("elapsedRealtimeMs", eventElapsedRealtimeMs);
                    entry.put("wallTimeMs", eventWallTimeMs);
                    entry.put("bootCount", eventBootCount);
                    entry.put("bootCountAvailable", eventBootCount >= 0);
                    entry.put("anchorElapsedRealtimeMs", anchorElapsed);
                    entry.put("anchorBaseMs", anchorBase);
                    entry.put("anchorBootCount", anchorBoot);
                    entry.put("elapsedMs", elapsedValid ? eventElapsedMs : JSONObject.NULL);
                    JSONArray next = new JSONArray();
                    for (int i = 0; i < queue.length(); i++) next.put(queue.get(i));
                    next.put(entry);
                    if (!prefs.edit().putString({PLUGIN}.ACTION_QUEUE_KEY, next.toString()).commit()) {{
                        Log.e(TAG, "Could not persist notification action; service and notification remain active.");
                    }}
                }}
            }} catch (JSONException | RuntimeException error) {{
                Log.e(TAG, "Could not persist notification action; preserving existing queue.", error);
            }} finally {{
                pending.finish();
            }}
        }});
    }}
}}
'''


def configure(root: Path) -> None:
    gradle_path = root / "android" / "app" / "build.gradle"
    manifest_path = root / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
    if not gradle_path.is_file() or not manifest_path.is_file():
        raise ValueError("Generated Android platform files are missing; add the Capacitor Android platform first.")

    gradle = gradle_path.read_text(encoding="utf-8")
    namespaces = re.findall(r'(?m)^\s*namespace\s*=?\s*["\']([^"\']+)["\']', gradle)
    if len(namespaces) != 1:
        raise ValueError(f"Expected exactly one Android namespace; found {len(namespaces)}")
    package = namespaces[0]
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+", package):
        raise ValueError(f"Invalid Android namespace: {package!r}")

    source_dir = root / "android" / "app" / "src" / "main" / "java" / Path(*package.split("."))
    _write_generated(source_dir / f"{PLUGIN}.java", _plugin_source(package))
    _write_generated(source_dir / f"{SERVICE}.java", _service_source(package))
    _write_generated(source_dir / f"{RECEIVER}.java", _receiver_source(package))
    _write_generated_binary(
        root / "android" / "app" / "src" / "main" / "res" / "raw" / "timetasks_notification_v1.wav",
        _notification_sound_wav(),
    )

    activity_path = source_dir / "MainActivity.java"
    if not activity_path.is_file():
        raise ValueError(f"Generated Capacitor MainActivity is missing: {activity_path}")
    activity = activity_path.read_text(encoding="utf-8")
    package_line = re.search(r"(?m)^package\s+[^;]+;\s*$", activity)
    if not package_line:
        raise ValueError("Could not find the MainActivity package declaration")
    import_lines = [f"import {package}.{PLUGIN};", "import android.content.Intent;"]
    for import_line in import_lines:
        if import_line not in activity:
            package_line = re.search(r"(?m)^package\s+[^;]+;\s*$", activity)
            activity = activity[:package_line.end()] + "\n\n" + import_line + activity[package_line.end():]

    registration = f"registerPlugin({PLUGIN}.class);"
    if registration not in activity:
        super_call = re.search(r"(?m)^\s*super\.onCreate\(savedInstanceState\);\s*$", activity)
        if super_call:
            indent = re.match(r"\s*", super_call.group(0)).group(0)
            activity = activity[:super_call.start()] + indent + registration + "\n" + activity[super_call.start():]
        else:
            class_match = re.search(r"\bclass\s+MainActivity\s+extends\s+BridgeActivity\s*\{", activity)
            if not class_match or not activity.rstrip().endswith("}"):
                raise ValueError("Could not safely add plugin registration to MainActivity")
            if "import android.os.Bundle;" not in activity:
                package_line = re.search(r"(?m)^package\s+[^;]+;\s*$", activity)
                activity = activity[:package_line.end()] + "\nimport android.os.Bundle;" + activity[package_line.end():]
            last_brace = activity.rfind("}")
            method = (
                "\n    @Override\n"
                "    public void onCreate(Bundle savedInstanceState) {\n"
                f"        {registration}\n"
                "        super.onCreate(savedInstanceState);\n"
                "    }\n"
            )
            activity = activity[:last_brace] + method + activity[last_brace:]

    if "onNewIntent(Intent intent)" not in activity:
        last_brace = activity.rfind("}")
        method = (
            "\n    @Override\n"
            "    public void onNewIntent(Intent intent) {\n"
            "        super.onNewIntent(intent);\n"
            "        setIntent(intent);\n"
            "    }\n"
        )
        activity = activity[:last_brace] + method + activity[last_brace:]
    activity_path.write_text(activity, encoding="utf-8")

    manifest = manifest_path.read_text(encoding="utf-8")
    manifest_root = re.search(r"<manifest\b[^>]*>", manifest)
    if not manifest_root:
        raise ValueError("Could not find the Android manifest root")
    permissions = [
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
        "android.permission.POST_NOTIFICATIONS",
    ]
    missing = [p for p in permissions if f'android:name="{p}"' not in manifest]
    if missing:
        block = "".join(f'\n    <uses-permission android:name="{p}" />' for p in missing)
        manifest = manifest[:manifest_root.end()] + block + manifest[manifest_root.end():]

    service_name = f'android:name=".{SERVICE}"'
    if service_name not in manifest:
        app_close = manifest.find("</application>")
        if app_close < 0:
            raise ValueError("Could not find the application closing tag")
        service = (
            f'    <service android:name=".{SERVICE}" android:enabled="true" '
            'android:exported="false" android:foregroundServiceType="specialUse">\n'
            '        <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" '
            'android:value="User-started focus and stopwatch timing with an ongoing notification and pause/finish controls." />\n'
            '    </service>\n'
        )
        manifest = manifest[:app_close] + service + manifest[app_close:]
    receiver_name = f'android:name=".{RECEIVER}"'
    if receiver_name not in manifest:
        app_close = manifest.find("</application>")
        if app_close < 0:
            raise ValueError("Could not find the application closing tag")
        receiver = (
            f'    <receiver android:name=".{RECEIVER}" android:enabled="true" '
            'android:exported="false" />\n'
        )
        manifest = manifest[:app_close] + receiver + manifest[app_close:]

    manifest_path.write_text(manifest, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path.cwd())
    args = parser.parse_args()
    try:
        configure(args.root.resolve())
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print("Configured native elapsedRealtime clock, specialUse service, and task/focus notification sound")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
