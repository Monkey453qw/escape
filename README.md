<p align="center"><img src="assets/hero-brand.webp" alt="Escape icon and wordmark."></p>

# Escape

Escape is a local-first Android 10+ app for getting out of awkward situations.
It makes realistic fake chat screens and fake incoming calls that show up in
the phone's real dialer. Chats and call data stay on the phone. No account, no
cloud, no analytics. Internet access is used only when you check for an update
and download it from GitHub Releases.

<p align="center"><img src="assets/hero-ui.webp" alt="Escape UI: incoming call setup and new chat screens."></p>

- App name: **Escape**
- Version: **2.0** (`versionCode` 20)
- Package id: `io.github.monkey453qw.escape`
- Licence: GNU GPL v3.0 (see [LICENSE](LICENSE))
- Phone engine credit: adapted from [DDOneApps/Phony](https://github.com/DDOneApps/Phony), see [NOTICE.md](NOTICE.md)

## What is in v1.0

- **Chats and editor:** 15 chat skins (WhatsApp, Instagram DM, Messenger,
  Reddit chat, Telegram, iMessage, Android SMS, iPhone SMS, Discord, Snapchat,
  ChatGPT, Claude, Gemini, Grok, Perplexity). Private and group chats, contact
  name/photo/status/verified/unread, group members, text, sent/received images,
  replies, stickers, emoji reactions, system messages, call records, rich text
  (bold, italic, strike, code, links), per-message sender/time/hide time/edited.
- **Editing:** add, edit, delete, duplicate, move up/down, change look, change
  details and backgrounds. Undo/redo covers add/edit/delete/reorder and chat
  details; the undo session ends when you leave the editor.
- **Persistence:** SQLite (schema v2: projects, messages, media, presets,
  automation history), DataStore settings and session, private image storage,
  continuous debounced autosave, forced flush on leaving the editor,
  transactional saves, migration from schema v1 and recovery from interrupted
  saves. Escape opens on Home after launch.
- **Media:** Android photo picker or camera, 10 MB limit, EXIF-aware sampling,
  resize to 1600 px long side with aspect ratio kept, JPEG stored privately.
- **Export:** PNG, JPEG 95% or WebP (WebP needs Android 11+). No watermark by
  default. The export captures the real WebView content viewport at device
  pixels, excluding Android status and navigation bars. The chat's own status
  bar is off by default. Save goes to `Pictures/Escape` via MediaStore; share
  uses FileProvider.
- **Backup:** local ZIP (JSON + media) export/import through the Android file
  picker (SAF), validated before replacing data.
- **Call engine:** system-managed Telecom flow, first-use calling-account
  onboarding, caller name/number/optional photo (best effort), delay
  5/10/20/30 seconds, vibrate, ringtone choices, start/cancel countdown,
  30-second unanswered timeout, silent answered call, honest auto-end setting,
  persistent call presets.
- **Quick triggers:** launcher shortcut, Quick Settings tile, external intent
  action `io.github.monkey453qw.escape.action.TRIGGER_FAKE_CALL` (ADB, Tasker,
  MacroDroid), confirmation on by default, automation history.
- **Settings:** 15 sections, persisted and wired to real behavior.
- **App lock:** platform BiometricPrompt with device-credential/keyguard
  fallback, neutral recents via `FLAG_SECURE`.
- **About and updates:** version, build, target SDK, architecture and developer
  details, plus Check for updates with in-app APK download and install.
- **Quick tour:** six-scene onboarding tour, replayable from Settings > About.

## Download and install

Get the APK from [GitHub Releases](../../releases/tag/v2.0):

```
Escape-v2.0-arm64-v8a.apk
```

It is debug-signed for sideloading. It supports arm64-v8a phones on Android 10
(API 29) or newer. Android asks you to allow "Install unknown apps" for the
browser or file app you use to open it.

### First-run steps on a phone

1. Open **Escape**. The logo animates, then Home opens. New users see the
   quick tour once. You can replay it from Settings > About.
2. Open **Call setup** and tap **Enable Escape calls**. Turn on **Escape calls**
   in phone settings, then return to Escape. Escape does not need to be your
   default dialer.
3. Choose a caller, delay and options, then tap **Start incoming call**. A
   notification countdown appears with **Cancel**.
4. When Android's dialer shows the call: answer (silent call, end it in the
   phone UI), decline, or leave it to end as missed after 30 seconds.
5. For exports: open a chat, tap **Export**, pick a format, then **Save image**
   or **Share**.
6. For backups: Settings > Data & storage > **Export backup** / **Import backup**.

### External trigger

```bash
adb shell am start -a io.github.monkey453qw.escape.action.TRIGGER_FAKE_CALL
```

Tasker, MacroDroid and ADB can send this activity intent. In Settings > Quick
triggers, confirmation is on by default and attempts are listed in Automation
history. The launcher shortcut and the **Fake call** Quick Settings tile use
the same path.

## Build

All official builds run on GitHub Actions. Workflow:
[`.github/workflows/android.yml`](.github/workflows/android.yml)

- Installs Pillow, runs `tools/make_icons.py` to regenerate launcher icons from
  `assets/icon-latest.webp`.
- Runs `testDebugUnitTest`, `lintDebug` (non-blocking) and `assembleRelease`, signed with the stable key in `keystore/escape-release.jks.b64` (decoded to `keystore/escape-release.jks` during the build).
- Uploads the APK as a workflow artifact.
- Publishes `dist/Escape-v<version>-arm64-v8a.apk` to the GitHub Release for
  `main`, a `v*` tag or `release_tag`.

### Build on a computer (optional)

```bash
# Needs JDK 17, Gradle 8.13 and Android SDK platform 36 + build-tools 36.0.0.
python3 -m pip install pillow
python3 tools/make_icons.py      # generates legacy, round and adaptive icons
gradle testDebugUnitTest
gradle lintDebug
gradle assembleRelease
# APK: app/build/outputs/apk/release/app-release.apk
```

Pinned versions: JDK 17 (Temurin), Gradle 8.13, Android Gradle Plugin 8.13.2,
Kotlin 2.4.21, compileSdk/targetSdk 36, minSdk 29, build-tools 36.0.0,
AndroidX Core KTX 1.16.0, DataStore Preferences 1.1.7, coroutines 1.10.2.

## APK signing and updates

Escape releases are signed with the stable key in `keystore/escape-release.jks.b64` (decoded to `keystore/escape-release.jks` during the build).
The key is intentionally published with this open-source project, so anyone can
build compatible APKs. It gives update compatibility for the app on your phone,
not exclusive publisher authentication. Install updates from the GitHub Releases
page. v1.0.2 and older were signed with a throwaway debug key, so moving to
v1.0.3 needs one uninstall; updates after that install over the old app.

## Icon

`assets/icon-latest.webp` is the locked icon source. It is packed in the repo
and copied into the APK as a source reference; `tools/make_icons.py` uses its
exact pixels to make legacy, round and adaptive foreground icons. It does not
redraw the icon. A preview is written to `artwork/icon-preview.png`.

## Permissions

| Permission | Why |
| --- | --- |
| `INTERNET` | Optional update check and APK download from GitHub Releases |
| `REQUEST_INSTALL_PACKAGES` | Install an update after the user asks |
| `FOREGROUND_SERVICE` | Short countdown service before the call rings |
| `WAKE_LOCK` | Keeps the CPU awake for the short countdown |
| `POST_NOTIFICATIONS` | Countdown notification on Android 13+ |
| `VIBRATE` | Haptics and fake-call vibration |
| `USE_BIOMETRIC` | Optional app lock (normal permission, no prompt) |
| `BIND_TELECOM_CONNECTION_SERVICE` (service only) | Lets Android Telecom bind to Escape |
| `BIND_QUICK_SETTINGS_TILE` (service only) | Quick Settings tile |

WebView network loads are still blocked, and local media is served through an
intercepted local URL. Native code uses the `INTERNET` permission only for
GitHub release update checks and APK downloads. There are no contacts, call
log, microphone, camera, SMS or default-dialer permissions.
Escape does not use `MANAGE_OWN_CALLS`. The countdown service keeps the safe
`shortService` foreground type, not `phoneCall`.

## Project layout

```
app/src/main/java/io/github/monkey453qw/escape/
  MainActivity.kt            Offline WebView shell, insets, pickers, lock, export/share, triggers
  EscapeApp.kt               Registers the Telecom phone account at startup
  bridge/
    BridgeValidation.kt      Pure-Kotlin validation for all bridge input
    EscapeBridge.kt          Versioned JS bridge (EscapeNative, version 2)
    EscapeHost.kt            Native host interface used by the bridge
  storage/
    EscapeDatabase.kt        SQLiteOpenHelper schema v2, transactions, migration
    EscapePreferences.kt     DataStore settings, session and flags
  call/
    CallStateMachine.kt      Pure call state machine
    EscapeCallManager.kt     PhoneAccount, account state, addNewIncomingCall
    EscapeConnectionService.kt / EscapeConnection.kt   Telecom connection
    EscapeCallDelayService.kt, EscapeCallStateStore.kt, EscapeRingtonePlayer.kt, CallVibration.kt
  media/EscapeMediaManager.kt      Import, resize, private storage, gallery save
  export/EscapeExportManager.kt    Viewport capture, PNG/JPEG/WebP encoding
  backup/EscapeBackupManager.kt    SAF ZIP backup export/import
  diagnostics/EscapeLog.kt         In-memory diagnostic ring
  triggers/EscapeTileService.kt    Quick Settings tile
app/src/main/assets/www/     Offline prototype UI, 15 skins, bridge.js
app/src/main/assets/icon-latest.webp   Locked icon source
app/src/test/...             JVM unit tests (bridge validation, call state machine, settings)
tools/make_icons.py          Generates launcher icons from assets/icon-latest.webp
```

### JavaScript bridge (version 2, object `EscapeNative`)

Every method is allowlisted and validated in Kotlin. The page cannot pass file
paths, intents, components or arbitrary Android APIs.

- Settings/session: `getBridgeInfo`, `settingsLoad`, `settingsSave`, `sessionSet`
- Chats/messages: `projectsList`, `projectGet`, `projectSave`, `projectDelete`,
  `messageAdd`, `messageUpdate`, `messageDelete`, `messageReorder`
- Presets/triggers: `presetsLoad`, `presetsSave`, `historyList`, `historyClear`,
  `syncQuickTriggers`
- Media: `mediaPick`, `importMedia`, `captureMedia`
- Export/backup: `exportRender`, `exportSave`, `exportShare`, `backupExport`, `backupImport`
- Calls: `getCallEngineStatus`, `openCallAccountSettings`, `markOnboardingDone`,
  `scheduleIncomingCall`, `cancelScheduledCall`
- Utility: `getStorageUsage`, `getDiagnostics`, `exportDiagnostics`, `clearLogs`,
  `clearTemp`, `getPermissionStatus`, `appLockCheck`, `clearAllData`

Native-to-page events (delivered to `window.EscapeEvents.emit`):
`countdownStarted`, `countdownCancelled`, `incomingCallRequested`,
`callRinging`, `callAnswered`, `callRejected`, `callMissed`,
`callDisconnected`, `callFailed`, `accountDisabled`, `appUnlocked`,
`mediaPicked`, `mediaPickFailed`, `triggerRequested`, `triggerDenied`,
`backupExported`, `backupExportFailed`, `backupImported`, `backupImportFailed`.

## Tests

- `BridgeValidationTest`: bridge allowlist and validation, project/message
  limits, export dimensions and no Android status bar, call payload rules.
- `CallStateMachineTest`: countdown, cancel, ring timeout, answer, reject,
  auto-end and disconnect transitions.
- `SettingsPersistenceTest`: settings validation and save/load JSON round
  trip (including page-only keys such as recent view and section).

Run: `gradle testDebugUnitTest`.

## Known limits

- Debug-signed sideload APK, not a Play Store or release-key build.
- Real dialer UI, ringtone, vibration, caller photo and lock-screen behavior
  depend on the phone's default Phone app and must be checked on a real phone.
- A simulated call can appear in the phone app's call history, as with Phony.
- WebP export needs Android 11 or newer.
- System default ringtone is played by the phone's dialer; Escape's two bundled
  ringtones are best effort and may be replaced by the dialer's own ringtone on
  some phones.
- App lock uses biometrics or device screen lock when available; if no screen
  lock is set, Escape unlocks with a warning.
- Unit tests run on the JVM. WebView UI, MediaStore, SAF, biometrics, tile and
  Telecom behavior need a real phone.

## Licence and attribution

Escape is free software: you can redistribute it and/or modify it under the
terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).

The native fake-call engine is adapted from DDOneApps/Phony (GPLv3). See
[NOTICE.md](NOTICE.md) for attribution and modifications. The Phony name and
branding do not appear in the Escape UI.

UI fonts: Manrope, Inter, Outfit and Source Serif 4, under the SIL Open Font
License, stored locally in `app/src/main/assets/www/fonts/`.
