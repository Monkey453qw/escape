# Escape v2.1.1

Escape is a complete offline Android app for fake chat screens and fake
incoming phone calls. Everything stays on the phone. No account, no cloud, no
analytics and no internet permission.

## Install

1. Download `Escape-v2.1.1-arm64-v8a.apk` from this release.
2. Open it on an arm64-v8a phone with Android 10 (API 29) or newer.
3. Allow "Install unknown apps" for your browser or file manager when Android
   asks. The APK is debug-signed.
4. Open **Escape**. The app opens on **Escape Call** ready for your first call or chat.

## What is new in 2.1.1

- Call status is now accurate on Escape Call: red **Setup** until the calling
  account is enabled, then green **Ready**. It no longer stays on Checking.
- Brighter secondary text, section labels, hints, placeholders and metadata on
  dark screens for easier reading.
- **Custom incoming call** now comes first on Escape Call, with **Saved call
  presets** below it.
- A clearer call service status. The account-checking message is gone.
- Chats now start completely empty: no sample chats, no example messages, no
  demo contacts and no sample call presets. New chats open blank so you add
  your own messages and content.
- Existing sample data from earlier builds is removed automatically on update.
- Chat cards, empty states and bottom navigation spacing are improved.

## What is new in 2.1

- New three-tab shell: **Escape Call**, **Chats** and **Settings**. The old
  marketing Home screen and five-tab bar are gone.
- **Escape Call** brings one-tap presets and the custom call form together,
  with the same real saved presets, caller name, number and photo, delay,
  ringtone, vibrate, auto-end, countdown, Telecom call flow and trigger
  history. No demo callers.
- **Chats Studio**: search, Messaging and AI filters, grid or list view, new
  chat, duplicate, rename and delete, all backed by your real saved chats.
  Every one of the 15 chat templates and its brand icon is unchanged.
- **15-skin picker** in two groups, Messaging Apps (10) and AI Assistants (5),
  with the same real icons. You can also switch a chat style from the editor.
- **Settings** now has five clean groups: General & Display, Call Engine,
  Chats & Export, Privacy & Data and About. Every setting, default and native
  action is kept, and there is a new **Theme** setting: System, Dark or Light.
- The editor and export flow are unchanged: edit bubbles, media, replies,
  stickers, reactions, members, appearance, undo and redo, then export PNG,
  JPEG or WebP and save or share.

## Quick use

- **Escape Call:** pick a preset and tap **Start call**, or fill in a caller
  and tap **Start incoming call**. Enable **Escape calls** in phone settings
  once (default dialer is not required).
- **Chats:** tap **New chat**, pick one of 15 styles, then tap a bubble or
  **Add message** to edit. Details, look, background, avatars, replies,
  stickers, reactions, system messages, call records, group chats and text
  styles are all in the editor. Undo and redo are in the editor header.
- **Save:** Chats save automatically on the phone.
- **Export:** Open a chat, tap **Export**, pick PNG, JPEG or WebP, then
  **Save to gallery** or **Share**. No watermark by default. Android's status
  and navigation bars are never in the export.
- **Presets and triggers:** Save call presets from Escape Call. Use the
  **Fake call** Quick Settings tile, the launcher shortcut, or send the
  external intent:
  `adb shell am start -a io.github.monkey453qw.escape.action.TRIGGER_FAKE_CALL`
  Tasker and MacroDroid can send the same activity intent.
- **Settings:** Every section saves on the phone. App lock uses biometrics or
  the device screen lock. Backup export/import uses the Android file picker
  and a local ZIP with JSON and images.
- **Backup:** Settings > Privacy & Data > **Export project backup** /
  **Import project backup**.

## What needs a real phone check

- Android Telecom incoming call display, answer, decline, missed timeout,
  ringtone, vibration and caller photo best effort vary by phone maker and
  default Phone app.
- Gallery saving, Android share sheet, SAF backup pickers, biometric app lock,
  notifications, Quick Settings tile, launcher shortcut and external intents.
- The light and dark themes on a real phone, and the new 3-tab layout at
  different screen sizes and font scales.
- The app is debug-signed, not release-signed with a private key.

Source code for this APK: https://github.com/Monkey453qw/escape (GPLv3).
