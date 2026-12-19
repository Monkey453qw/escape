# Escape v1.0.6

Polish and cleanup release. Installs over v1.0.5. Source: https://github.com/Monkey453qw/escape

## Look and feel
- Cleaner stylesheet setup: 4 files (tokens, base, components, screens). Old override files removed.
- New bottom bar: all five labels on one baseline, no raised centre button.
- Bigger touch targets everywhere (44 px minimum).
- Safe area padding on every screen.
- Selected chips now use a fill instead of a blue outline.
- New countdown screen: progress ring, caller photo, name and number, Cancel call button.
- Discord chat style now always shows the Discord look.
- Settings now has a grouped index: Appearance, Calls, Privacy and data, About.
- Clearer wording across call setup, chats, picker, export and presets.

## Behaviour
- Countdown resumes at the right second after the app restarts.
- Start button is disabled while a call is scheduled.
- Preset start shows "Starting..." before the call starts.
- Missed call toast shows the real ring timeout.
- Toasts queue one at a time, errors stay longer.
- Home has one create action: the centre button in the bottom bar.

## Fixes
- Preview buttons inside chat cards no longer break the Chats list.
- Hidden buttons stay hidden.
- Photo "Remove" hides until a photo is added.
