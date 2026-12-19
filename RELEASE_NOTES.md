# Escape v1.0.2

Escape is a complete offline Android app for fake chat screens and fake
incoming phone calls. Everything stays on the phone. No account, no cloud, no
analytics and no internet permission.

## New in v1.0.2

- Light and Dark now change the whole chat preview for all 15 skins, including bubbles, backgrounds and inputs.
- Chat details has a new Conversation date field. It changes the date shown in the chat and follows the date format setting.
- The Enable Escape calls box stays hidden unless Android actually rejects a call for a disabled account.
- Tapping a text message opens a compact inline editor under the preview. Other messages blur, the selected message stays sharp, and the bubble updates as you type. More opens the full options, including reactions, time, move, duplicate and delete.

## Fixed in v1.0.1

- Incoming calls now start even when Android hides the Escape calls account status from apps. Before, the app could ask you to enable the account again and again after you had already enabled it. If Android really blocks the call because the account is off, the enable sheet still appears.

## Install

1. Download `Escape-v1.0.2-arm64-v8a.apk` from this release.
2. Open it on an arm64-v8a phone with Android 10 (API 29) or newer.
3. Allow "Install unknown apps" for your browser or file manager when Android
   asks. The APK is debug-signed.
4. Open **Escape**. The app opens on Home with four sample chats.

## Quick use

- **Chats:** Tap **Create**, pick one of 15 chat styles, then tap a bubble or
  **Add message** to edit. Details, look, background, avatars, replies,
  stickers, reactions, system messages, call records, group chats and text
  styles are all in the editor. Undo and redo are in the editor header.
- **Save:** Chats save automatically on the phone. Leaving the editor ends the
  undo session, as specified.
- **Export:** Open a chat, tap **Export**, pick PNG, JPEG or WebP, then
  **Save image** (goes to `Pictures/Escape` in the gallery) or **Share**.
  No watermark by default. Android's status and navigation bars are never in
  the export. The chat's own status bar is off by default.
- **Incoming call:** Open **Call setup**, enable **Escape calls** in phone
  settings once (default dialer is not required), choose a caller, optional
  photo, delay (5/10/20/30 seconds), vibrate, ringtone and auto-end, then tap
  **Start incoming call**. A notification countdown lets you cancel. Android's
  own dialer shows the call. Unanswered calls end after 30 seconds. Answered
  calls stay silent until you end them.
- **Presets and triggers:** Save call presets from Call setup. Use the
  **Fake call** Quick Settings tile, the launcher shortcut, or send the
  external intent:
  `adb shell am start -a io.github.monkey453qw.escape.action.TRIGGER_FAKE_CALL`
  Tasker and MacroDroid can send the same activity intent. Confirmation is on
  by default; attempts appear in Automation history.
- **Settings:** All 15 sections (84 rows) save on the phone. App lock uses
  biometrics or the device screen lock, with a graceful fallback. Backup
  export/import uses the Android file picker and a local ZIP with JSON and
  images.
- **Backup:** Settings > Data & storage > **Export backup** / **Import backup**.

## What needs a real phone check

- Android Telecom incoming call display, answer, decline, missed timeout,
  ringtone, vibration and caller photo best effort vary by phone maker and
  default Phone app.
- Gallery saving, Android share sheet, SAF backup pickers, biometric app lock,
  notifications, Quick Settings tile, launcher shortcut and external intents.
- The app is debug-signed, not release-signed with a private key.

Source code for this APK: https://github.com/Monkey453qw/escape (GPLv3).
