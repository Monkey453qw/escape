# Escape

Escape is an offline Android 10+ app for getting out of awkward situations.
It makes fake chat screens and fake incoming calls that show up in the phone's
real dialer. Everything stays on the phone. No account, no cloud, no analytics.

- App name: **Escape**
- Package id: `io.github.monkey453qw.escape`
- Licence: GNU GPL v3.0 (see [LICENSE](LICENSE))
- Phone engine credit: adapted from [DDOneApps/Phony](https://github.com/DDOneApps/Phony), see [NOTICE.md](NOTICE.md)

## Current status: Milestone 1 (test build v0.1)

Milestone 1 is the Android foundation plus a proof of the real phone-call flow.
It is **not** the full Escape app. The 15 chat skins and the 84 settings rows
are not built yet.

What the test APK does:

1. Opens directly on a local offline page inside a WebView. No onboarding.
2. Registers a Telecom phone account called **Escape calls**.
3. Opens Android's calling-account settings so you can enable that account.
   Escape does not need to be your default dialer.
4. Saves and loads one test chat on the phone (SQLite + DataStore). It is
   still there after the app is force-stopped and reopened.
5. Runs a 5, 10 or 20 second countdown with a notification and a **Cancel**
   action. The countdown is a user-started foreground service with the
   `shortService` type and a bounded wake lock.
6. Calls `TelecomManager.addNewIncomingCall()` when the countdown ends.
7. Shows the call in the phone's own dialer, with the caller name and number.
   - Answering connects the call with no sound. It stays active until you end
     it from the phone's call screen.
   - Declining rejects the call.
   - Leaving it unanswered ends it automatically after 30 seconds.

The WebView page is only a test panel for the call engine and storage. The full
Escape look (dark navy `#0B1725` / `#102440`, warm off-white `#F4EBDD`,
restrained blue accent) is used, but the full app UI comes later.

## Download and install

Get the APK from [GitHub Releases](../../releases). Each release has one APK:

```
Escape-v0.1-arm64-v8a.apk
```

It is debug-signed for testing. It supports arm64-v8a phones on Android 10
(API 29) or newer. Android will ask you to allow "Install unknown apps" for
the browser or file app you use to open it.

### Test steps on a real phone

1. Open Escape.
2. Tap **Enable calling account**.
3. Turn on **Escape calls** in the list, then go back to Escape.
   The status line changes to "Escape calls account is enabled".
4. Type a caller name and number. Pick 5, 10 or 20 seconds.
5. Tap **Test incoming call**. A countdown notification with **Cancel** shows.
   Lock the phone to test the background case.
6. When the phone's dialer shows the call:
   - **Answer**: the call connects with no sound. End it from the phone UI.
   - **Decline**: the call is rejected.
   - **Wait 30 seconds**: the call ends by itself as missed.
7. For storage: edit the title or text under **Local storage test**, tap
   **Save test chat**, force-stop Escape, open it again. The saved chat loads
   back from the phone.

Real dialer behavior depends on the phone's default Phone app (Pixel, Samsung,
Xiaomi, etc.). It must be checked on a real phone.

## Build

All builds run on GitHub Actions. You do not need a PC.

Workflow: [`.github/workflows/android.yml`](.github/workflows/android.yml)

- Every push to `main` runs unit tests, lint (non-blocking) and
  `assembleDebug`.
- The APK is uploaded as a workflow artifact.
- The APK is also published to the GitHub Release `v<versionName>`
  (`v0.1` now). A later successful push to `main` replaces the APK asset in
  that release, so only the latest good build is kept.
- Pushing a tag like `v0.2` or running the workflow manually with a
  `release_tag` publishes that tag instead.
- To release a new version, change `versionName` and `versionCode` in
  `app/build.gradle.kts`.

### Pinned versions

| Tool | Version |
| --- | --- |
| JDK | 17 (Temurin) |
| Gradle | 8.13 |
| Android Gradle Plugin | 8.13.2 |
| Kotlin Gradle Plugin | 2.4.21 |
| compileSdk / targetSdk | 36 |
| minSdk | 29 (Android 10) |
| Build tools | 36.0.0 |
| Android SDK platform | `platforms;android-36` |
| AndroidX Core KTX | 1.16.0 |
| DataStore Preferences | 1.1.7 |
| Kotlin coroutines | 1.10.2 |

The workflow installs exactly `platforms;android-36`, `build-tools;36.0.0`
and `platform-tools` with `android-actions/setup-android@v3` before Gradle
runs. If `android-36` is ever missing on the runner, pin the newest available
platform in `app/build.gradle.kts` and the workflow.

### Build on a computer (optional)

```bash
# Needs JDK 17, Gradle 8.13 and Android SDK platform 36 + build-tools 36.0.0.
python3 tools/make_icons.py      # renders launcher + adaptive icons
gradle testDebugUnitTest
gradle lintDebug
gradle assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
```

The launcher icons are generated, not stored in git. `tools/make_icons.py`
renders them from the locked Escape Frame artwork using only the Python
standard library. The CI workflow runs it before Gradle.

## Permissions

Milestone 1 declares only:

| Permission | Why |
| --- | --- |
| `FOREGROUND_SERVICE` | Short countdown service before the call rings |
| `WAKE_LOCK` | Keeps the CPU awake for the short countdown |
| `POST_NOTIFICATIONS` | Countdown notification on Android 13+ (asked on first test call) |
| `BIND_TELECOM_CONNECTION_SERVICE` (on the service only) | Lets Android Telecom bind to Escape's connection service |

There is **no** `INTERNET` permission. The UI loads only local assets.
There are no contacts, call log, microphone, phone state or default-dialer
permissions. Escape does not use `MANAGE_OWN_CALLS`.

## Project layout

```
app/src/main/java/io/github/monkey453qw/escape/
  MainActivity.kt            Native shell, offline WebView, event forwarding
  EscapeApp.kt               Registers the Telecom phone account at startup
  bridge/
    BridgeValidation.kt      Pure-Kotlin validation for all bridge input
    EscapeBridge.kt          Versioned JS bridge (EscapeNative, version 1)
  call/
    EscapeCallManager.kt     PhoneAccount, account state, addNewIncomingCall
    EscapeConnectionService.kt  System-managed Telecom ConnectionService
    EscapeConnection.kt      Ringing / answered / rejected / missed state
    EscapeCallDelayService.kt   Short foreground countdown + wake lock
    EscapeCallStateStore.kt  Call state machine and native-to-page events
  storage/
    EscapeDatabase.kt        SQLiteOpenHelper (test document table)
    EscapePreferences.kt     DataStore preferences (save count, last save)
app/src/main/assets/www/     Offline test page (HTML, CSS, JS)
app/src/test/...             JVM unit tests for bridge validation
tools/make_icons.py          Renders launcher + adaptive icons from the locked artwork (run by CI)
artwork/                     Not in git; icons are generated during the build
```

### JavaScript bridge (version 1, object `EscapeNative`)

Every method returns a JSON string with `bridgeVersion: 1`. Every argument is
validated in Kotlin. The page cannot pass intents, components or services.

| Method | Purpose |
| --- | --- |
| `getCallEngineStatus()` | Account registered/enabled, call phase, pending request |
| `openCallAccountSettings()` | Opens `TelecomManager.ACTION_CHANGE_PHONE_ACCOUNTS` |
| `scheduleIncomingCall(payload)` | Validates caller name, number, delay (5/10/20) and request id; starts the countdown service |
| `cancelScheduledCall(requestId)` | Cancels the matching pending countdown |
| `saveTestDocument(payload)` | Saves the storage-test chat (title 1..120, text 1..10000) |
| `loadTestDocument()` | Loads the saved test chat |

Ring timeout is fixed at 30 seconds in Kotlin and is not taken from the page.
Emergency numbers are rejected.

Native-to-page events (delivered to `window.EscapeEvents.emit`):
`countdownStarted`, `countdownCancelled`, `incomingCallRequested`,
`callRinging`, `callAnswered`, `callRejected`, `callMissed`,
`callDisconnected`, `callFailed`, `accountDisabled`.

## Known limits of v0.1

- Debug-signed, pre-release test APK, not a production-signed release.
- Only one countdown or call can be pending at a time.
- The dialer screen, ringtone, lock-screen behavior and vibration come from
  the phone's default Phone app and can differ by manufacturer.
- Caller photo in the dialer is not implemented (best-effort in a later version).
- A simulated call may appear in the phone app's call history, as with Phony.
- Notification permission is asked when you first trigger a test call. If it is
  denied, the countdown still works but its notification may be hidden.
- Unit tests cover bridge validation only. Telecom behavior needs a real phone.
- The launcher icons are rendered by `tools/make_icons.py` from the locked
  Escape Frame geometry. They are not cut from a source PNG file.

## Licence and attribution

Escape is free software: you can redistribute it and/or modify it under the
terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).

The native fake-call engine is adapted from DDOneApps/Phony (GPLv3). See
[NOTICE.md](NOTICE.md) for the attribution and the list of modifications.
The Phony name and branding do not appear in the Escape UI.
