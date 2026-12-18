# Third-party attribution and modification notice

Escape is licensed under the GNU General Public License, version 3.0
(see `LICENSE`). The whole app is distributed under GPLv3.

## Phony

The native fake-call engine in Escape is adapted from **Phony**:

- Project: Phony - https://github.com/DDOneApps/Phony
- Author / copyright: DDOneApps and Phony contributors
- Licence: GNU General Public License, version 3.0

Escape is not affiliated with or endorsed by DDOneApps. The name "Phony" and
its branding do not appear in the Escape app UI. This notice is for licence
compliance and credit only.

### Adapted files

These files in Escape are derived from Phony source files:

| Escape file | Phony source file |
| --- | --- |
| `app/src/main/java/io/github/monkey453qw/escape/call/EscapeConnectionService.kt` | `app/src/main/java/com/upnp/fakeCall/FakeCallConnectionService.kt` |
| `app/src/main/java/io/github/monkey453qw/escape/call/EscapeConnection.kt` | `app/src/main/java/com/upnp/fakeCall/FakeConnection.kt` |
| `app/src/main/java/io/github/monkey453qw/escape/call/EscapeCallManager.kt` | `app/src/main/java/com/upnp/fakeCall/TelecomHelper.kt` |
| `app/src/main/java/io/github/monkey453qw/escape/call/EscapeCallDelayService.kt` | `app/src/main/java/com/upnp/fakeCall/FakeCallSchedulerService.kt` |
| `app/src/main/java/io/github/monkey453qw/escape/call/EscapeCallStateStore.kt` | New file; replaces Phony's ad hoc call state reporting |

### Modifications for Escape (Milestone 1)

- New package `io.github.monkey453qw.escape`, new account id `escape_calls`,
  new label "Escape calls", new notification channel, strings and icon.
- Kept the system-managed Telecom approach: `PhoneAccount.CAPABILITY_CALL_PROVIDER`,
  `addNewIncomingCall()`, ringing/answer/reject/disconnect handling, the
  short foreground countdown service with the `shortService` type, and a
  bounded partial wake lock.
- Removed Phony's Compose UI, MainActivity, theme, custom audio playback, IVR
  engine, TTS, microphone recording, contact features, accessibility service,
  Quick Settings tiles, alarm mode, exact-alarm scheduling, update checker and
  external trigger receivers. None of those files are included in Escape.
- `EscapeConnection` is reduced to the call states Escape needs. Answering sets
  the call active with no sound and no audio routing changes. Unanswered calls
  disconnect as missed after a bounded timeout (30 seconds in Escape).
- `EscapeCallDelayService` checks the request id so a cancelled or stale
  countdown can never trigger a call, and only runs for the Escape delay.
- All external input now passes through `BridgeValidation` before it reaches
  the engine.
- State and error reporting use Escape's own `EscapeCallStateStore` and the
  versioned WebView bridge.

## Everything else

The WebView page (`app/src/main/assets/www/`), bridge, storage, validation
tests and icon artwork are original Escape code and design.
