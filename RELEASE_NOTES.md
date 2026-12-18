# Escape v0.1 - Milestone 1 test build

This is a test APK for the Android foundation and the real phone-call flow.
It is not the full Escape app yet. The chat skins and settings are not built.

## Install

1. Download `Escape-v0.1-arm64-v8a.apk` from this release.
2. Open it on your phone. Allow "Install unknown apps" for your browser or
   files app when Android asks.
3. Open Escape. The test page opens directly. No onboarding is shown.

This APK is debug-signed. It builds for arm64-v8a phones on Android 10 or newer.

## Test the call flow

1. Tap **Enable calling account**. Android opens the calling-account settings.
2. Turn on **Escape calls**, then go back to Escape.
3. Type a caller name and number. Pick a delay of 5, 10 or 20 seconds.
4. Lock the phone or leave Escape in the background if you want.
5. Tap **Test incoming call**. A countdown notification appears with **Cancel**.
6. The phone's own dialer shows the incoming call.
7. Answer it: the call connects with no sound. End it from the phone's call UI.
8. Trigger again and let it ring. It ends by itself after 30 seconds.
9. Trigger again and decline it from the phone's call UI.

## Test local storage

Type a title and text in **Local storage test**, tap **Save test chat**,
force-stop Escape, then open it again. The saved chat loads from the phone.
