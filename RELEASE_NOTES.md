# Escape v1.0.5

Escape is an offline Android app for fake chat screens and fake incoming phone calls. Everything stays on the phone. No account, no cloud, no analytics and no internet permission.

## Upgrade note

v1.0.5 uses a new, private signing key kept out of the source code. Phones running v1.0.4 or older must uninstall Escape once before installing v1.0.5. After that, future versions install over it normally.

## New in v1.0.5

- The release signing key is no longer stored in the repository; GitHub Actions supplies it at build time.
- Fixed the back button on Android 13 and newer, so in-app back works again on Android 16.
- Bundled ringtones now set their audio attributes before loading, so they follow ringtone volume and silent mode.
- Photos keep their correct orientation from EXIF data.
- Transparent PNG images keep transparency instead of turning black.
- Deleting a chat now deletes its saved images too.
- App lock no longer asks again after the camera, gallery, backup picker or share sheet closes.
- Settings are cached in memory, so the app no longer waits on storage on the UI thread.
- Chats and media now share one database instance, and backup import streams files to disk and replaces the data in one step.
- The Settings version row now shows the real app version.
- Added the Gradle wrapper so the repo builds as cloned.

## Install

1. Download `Escape-v1.0.5-arm64-v8a.apk` from this release.
2. Open it on an arm64-v8a phone with Android 10 (API 29) or newer.
3. Allow "Install unknown apps" for your browser or file manager when Android asks.
4. Open Escape.

## Quick use

- Chats: Tap Create, pick one of 15 chat styles, then tap a bubble or Add message to edit. Details, look, background, avatars, replies, stickers, reactions, system messages, call records, group chats and text styles are in the editor. Undo and redo are in the editor header.
- Save: Chats save automatically on the phone.
- Export: Open a chat, tap Export, pick PNG, JPEG or WebP, then Save image (goes to Pictures/Escape in the gallery) or Share. Android's status and navigation bars are never in the export.
- Incoming call: Open Call setup, enable Escape calls in phone settings once, choose a caller, optional photo, delay, vibrate, ringtone and auto-end, then tap Start incoming call.
