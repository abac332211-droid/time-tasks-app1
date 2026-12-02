'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'scripts', 'verify-android-merged-manifest.py');
const PACKAGE = 'com.abac332211.timetasks';
const VERSION = '2.9.1';

function manifest({debuggable='false', backup='false', fileProviderExported='false', extraExported=false}={}) {
  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
 package="${PACKAGE}" android:versionName="${VERSION}" android:versionCode="2009001" android:compileSdkVersion="36">
 <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="36"/>
 <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
 <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM"/>
 <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>
 <uses-permission android:name="android.permission.WAKE_LOCK"/>
 <uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>
 <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE"/>
 <application android:debuggable="${debuggable}" android:allowBackup="${backup}"
  android:fullBackupContent="@xml/backup_rules" android:dataExtractionRules="@xml/data_extraction_rules">
  <activity android:name="com.abac332211.timetasks.MainActivity" android:exported="true">
   <intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>
  </activity>
  <provider android:name="androidx.core.content.FileProvider" android:exported="${fileProviderExported}"
   android:authorities="${PACKAGE}.fileprovider" android:grantUriPermissions="true">
   <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths"/>
  </provider>
  <provider android:name="com.capacitorjs.plugins.localnotifications.LocalNotificationsAssetProvider" android:exported="false"
   android:authorities="${PACKAGE}.localnotifications.fileprovider" android:grantUriPermissions="true">
   <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/local_notification_file_paths"/>
  </provider>
  <service android:name="com.abac332211.timetasks.StopwatchForegroundService" android:exported="false" android:foregroundServiceType="0x40000000">
   <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="User-started focus and stopwatch timing with ongoing controls."/>
  </service>
  <receiver android:name="com.abac332211.timetasks.StopwatchNotificationActionReceiver" android:exported="false"/>
  ${extraExported ? '<receiver android:name="example.ExternalReceiver" android:exported="true"/>' : ''}
  <receiver android:name="androidx.profileinstaller.ProfileInstallReceiver" android:permission="android.permission.DUMP" android:exported="true">
   <intent-filter><action android:name="androidx.profileinstaller.action.INSTALL_PROFILE"/></intent-filter>
  </receiver>
 </application>
</manifest>`;
}

function run(t, xml) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-release-manifest-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const file = path.join(dir,'manifest.xml');
  fs.writeFileSync(file,xml);
  return spawnSync('python3',[script,'--manifest',file,
    '--expected-package',PACKAGE,'--expected-version-name',VERSION,'--expected-version-code','2009001',
    '--expected-min-sdk','24','--expected-target-sdk','36','--expected-compile-sdk','36',
    '--expected-debuggable','false','--strict-release-contract'],{encoding:'utf8'});
}

test('Release merged manifest accepts expected identity, backup policy and private providers',t=>{
  const result=run(t,manifest());
  assert.equal(result.status,0,result.stderr+result.stdout);
  assert.match(result.stdout,/Result: \*\*PASS\*\*/);
  assert.match(result.stdout,/allowBackup=false/);
});

test('Release merged manifest rejects debug, automatic backup, and exported provider',t=>{
  for(const xml of [
    manifest({debuggable:'true'}),
    manifest({backup:'true'}),
    manifest({fileProviderExported:'true'})
  ]){
    const result=run(t,xml);
    assert.equal(result.status,1,result.stderr+result.stdout);
  }
});

test('Release merged manifest rejects unexpected exported app components',t=>{
  const result=run(t,manifest({extraExported:true}));
  assert.equal(result.status,1);
  assert.match(result.stderr,/unexpected exported Android component/);
});

test('Release manifest test is wired into package test command',()=>{
  const packageJson=JSON.parse(fs.readFileSync(path.join(__dirname,'..','package.json'),'utf8'));
  assert.match(packageJson.scripts.test,/android-release-manifest\.test\.cjs/);
});
