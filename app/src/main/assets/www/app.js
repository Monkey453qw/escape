(function () {
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ================= Settings schema ================= */
  var SETTINGS_KEY = 'escape.settings.v1';
  var CHAT_STYLES = ['WhatsApp', 'Instagram DM', 'Messenger', 'Reddit chat', 'Telegram', 'iMessage', 'Android SMS', 'iPhone SMS', 'Discord', 'Snapchat', 'ChatGPT', 'Claude', 'Gemini', 'Grok', 'Perplexity'];
  var SECTIONS = [
    { title: 'Appearance', items: [
      { key: 'appTheme', title: 'Theme', desc: 'Dark, light or your phone theme.', type: 'chips', options: ['System', 'Dark', 'Light'], def: 'Dark' },
      { key: 'density', title: 'Interface density', desc: 'Spacing for lists and rows.', type: 'chips', options: ['Comfortable', 'Compact'], def: 'Comfortable' },
      { key: 'motion', title: 'Animation', desc: 'Fades and pulses in the app.', type: 'chips', options: ['Full', 'Reduced'], def: 'Full' },
      { key: 'contrast', title: 'High contrast text', desc: 'Stronger secondary text on screens.', type: 'toggle', def: false }
    ]},
    { title: 'Chat defaults', items: [
      { key: 'chatStyle', title: 'Default chat style', desc: 'Starting look for a new chat.', type: 'picker', options: CHAT_STYLES, def: 'WhatsApp' },
      { key: 'newChatStyle', title: 'New chat uses', desc: 'Start from your default or last style.', type: 'chips', options: ['Default style', 'Last used style'], def: 'Default style' },
      { key: 'msgStatus', title: 'Default message status', desc: 'Tick state for new messages.', type: 'chips', options: ['Sent', 'Delivered', 'Read'], def: 'Read' },
      { key: 'online', title: 'Show online indicator', desc: 'Start chats with an online dot.', type: 'toggle', def: false },
      { key: 'typing', title: 'Show typing indicator', desc: 'Start chats with a typing row.', type: 'toggle', def: false }
    ]},
    { title: 'Editor behavior', items: [
      { key: 'autosave', title: 'Autosave', desc: 'Save changes while you edit.', type: 'toggle', def: true },
      { key: 'confirmMsgDelete', title: 'Confirm message delete', desc: 'Ask before removing a message.', type: 'toggle', def: true },
      { key: 'confirmProjectDelete', title: 'Confirm project delete', desc: 'Ask before removing a saved chat.', type: 'toggle', def: true },
      { key: 'enterKey', title: 'Enter key', desc: 'What Enter does in the message box.', type: 'chips', options: ['New line', 'Send message'], def: 'New line' },
      { key: 'autoScroll', title: 'Auto-scroll to newest', desc: 'Keep the latest message in view.', type: 'toggle', def: true },
      { key: 'addPosition', title: 'New messages go', desc: 'Where an added message lands.', type: 'chips', options: ['Bottom', 'Top'], def: 'Bottom' },
      { key: 'warnUnsaved', title: 'Warn before leaving unsaved edits', desc: 'Stop accidental loss of work.', type: 'toggle', def: true }
    ]},
    { title: 'Export & sharing', items: [
      { key: 'imgFormat', title: 'Image format', desc: 'File type for new exports.', type: 'chips', options: ['PNG', 'JPEG', 'WebP'], def: 'PNG' },
      { key: 'resolution', title: 'Export resolution', desc: 'Size of the exported image.', type: 'chips', options: ['Standard', 'High'], def: 'High' },
      { key: 'quality', title: 'Export quality', desc: 'Compression quality for exports.', type: 'stepper', min: 70, max: 100, step: 5, unit: '%', def: 95 },
      { key: 'statusBar', title: 'Include status bar', desc: 'Show the phone status bar in exports.', type: 'toggle', def: false },
      { key: 'watermark', title: 'Include watermark', desc: 'Add a small Escape mark to exports.', type: 'toggle', def: false },
      { key: 'saveCopy', title: 'Save a copy in project', desc: 'Keep the last export with the chat.', type: 'toggle', def: true },
      { key: 'shareAfter', title: 'Share after export', desc: 'Open the share sheet when done.', type: 'toggle', def: false },
      { key: 'filePrefix', title: 'Filename prefix', desc: 'Start of every exported file name.', type: 'text', def: 'escape_' }
    ]},
    { title: 'Call engine', items: [
      { key: 'callEngine', title: 'Call engine', desc: 'Allow fake incoming calls through Telecom.', type: 'toggle', def: true },
      { key: 'defaultCaller', title: 'Default caller name', desc: 'Used when the name field is empty.', type: 'text', def: 'Unknown caller' },
      { key: 'defaultDelay', title: 'Default delay', desc: 'Wait before the call starts ringing.', type: 'chips', options: ['5 sec', '10 sec', '20 sec', '30 sec'], def: '10 sec' },
      { key: 'callVibrate', title: 'Vibrate on incoming call', desc: 'Vibrate while the call rings.', type: 'toggle', def: true },
      { key: 'autoEnd', title: 'Auto end call', desc: 'End a connected call after the auto-end time.', type: 'toggle', def: false },
      { key: 'autoEndAfter', title: 'Auto-end time', desc: 'Wait before a connected call ends by itself.', type: 'chips', options: ['30 sec', '60 sec', '2 min'], def: '60 sec' },
      { key: 'callStatus', title: 'Call engine status', desc: 'Check Android Telecom readiness.', type: 'action', label: 'Check', action: 'callStatus' }
    ]},
    { title: 'Quick triggers & automation', items: [
      { key: 'quickTriggers', title: 'Quick triggers', desc: 'Allow shortcuts and external starts.', type: 'toggle', def: true },
      { key: 'quickAction', title: 'Default quick action', desc: 'What a blank trigger opens.', type: 'chips', options: ['Call', 'Chat'], def: 'Call' },
      { key: 'tasker', title: 'Tasker integration', desc: 'Accept Tasker trigger intents.', type: 'toggle', def: false },
      { key: 'macrodroid', title: 'MacroDroid integration', desc: 'Accept MacroDroid trigger intents.', type: 'toggle', def: false },
      { key: 'intents', title: 'External intents', desc: 'Accept supported app intents.', type: 'toggle', def: true },
      { key: 'triggerConfirm', title: 'Require trigger confirmation', desc: 'Ask before an external call starts.', type: 'toggle', def: true },
      { key: 'autoHistory', title: 'Show automation history', desc: 'List recent trigger attempts.', type: 'toggle', def: true },
      { key: 'adb', title: 'ADB trigger support', desc: 'Allow ADB commands to start calls.', type: 'toggle', def: true }
    ]},
    { title: 'Ringtone & audio', items: [
      { key: 'ringtone', title: 'Default ringtone', desc: 'Sound for incoming fake calls.', type: 'picker', options: ['System default', 'Classic ring', 'Soft pulse', 'Silent'], def: 'System default' },
      { key: 'ringVolume', title: 'Ringtone volume', desc: 'Playback level for the ringtone.', type: 'stepper', min: 0, max: 100, step: 10, unit: '%', def: 80 },
      { key: 'loopRingtone', title: 'Loop ringtone', desc: 'Repeat the ringtone while ringing.', type: 'toggle', def: true },
      { key: 'respectVolume', title: 'Respect system volume', desc: 'Follow the phone volume buttons.', type: 'toggle', def: true }
    ]},
    { title: 'Haptics & feedback', items: [
      { key: 'haptics', title: 'Haptic feedback', desc: 'Vibrate on taps and actions.', type: 'toggle', def: true },
      { key: 'btnFeedback', title: 'Button feedback', desc: 'Small buzz on main buttons.', type: 'toggle', def: true },
      { key: 'exportFeedback', title: 'Export feedback', desc: 'Buzz when an export finishes.', type: 'toggle', def: true },
      { key: 'errorFeedback', title: 'Error feedback', desc: 'Buzz on a failed action.', type: 'toggle', def: true },
      { key: 'vibratePattern', title: 'Vibration pattern', desc: 'Feel of the buzz.', type: 'picker', options: ['Default', 'Short', 'Long'], def: 'Default' }
    ]},
    { title: 'Privacy & security', items: [
      { key: 'appLock', title: 'App lock', desc: 'Use device biometric or PIN to open.', type: 'toggle', def: false },
      { key: 'lockBackground', title: 'Lock on background', desc: 'Lock when Escape leaves the screen.', type: 'toggle', def: true },
      { key: 'neutralPreview', title: 'Neutral recent-app preview', desc: 'Hide content in the app switcher.', type: 'toggle', def: true },
      { key: 'hideNotif', title: 'Hide sensitive notifications', desc: 'Keep chat text out of alerts.', type: 'toggle', def: true },
      { key: 'clearTemp', title: 'Clear temporary files', desc: 'Remove cached renders.', type: 'action', label: 'Clear', action: 'clearTemp' },
      { key: 'clearRecent', title: 'Clear recent edits', desc: 'Empty the Recent edits list on Home.', type: 'action', label: 'Clear', action: 'clearRecent' },
      { key: 'privacyInfo', title: 'Privacy details', desc: 'How Escape handles your data.', type: 'action', label: 'Read', action: 'privacyInfo' }
    ]},
    { title: 'Notifications', items: [
      { key: 'notifications', title: 'Notifications', desc: 'Master switch for app alerts.', type: 'toggle', def: true },
      { key: 'notifExportOk', title: 'Export completion', desc: 'Alert when an export is ready.', type: 'toggle', def: true },
      { key: 'notifExportFail', title: 'Export failure', desc: 'Alert when an export fails.', type: 'toggle', def: true },
      { key: 'notifCallStatus', title: 'Call trigger status', desc: 'Alert when a call starts or fails.', type: 'toggle', def: true },
      { key: 'notifAuto', title: 'Automation events', desc: 'Alert for external trigger results.', type: 'toggle', def: true },
      { key: 'notifSound', title: 'Notification sound', desc: 'Play a sound for alerts.', type: 'toggle', def: false },
      { key: 'notifVibrate', title: 'Notification vibration', desc: 'Vibrate for alerts.', type: 'toggle', def: false }
    ]},
    { title: 'Accessibility', items: [
      { key: 'sysFont', title: 'Follow system font scaling', desc: 'Use your phone text size.', type: 'toggle', def: true },
      { key: 'touchSize', title: 'Touch target size', desc: 'Comfortable or large tap areas.', type: 'chips', options: ['Comfortable', 'Large'], def: 'Comfortable' },
      { key: 'colorCues', title: 'Color-independent status cues', desc: 'Use icons and text with colors.', type: 'toggle', def: true },
      { key: 'keyboardNav', title: 'Keyboard navigation', desc: 'Support external keyboards.', type: 'toggle', def: true }
    ]},
    { title: 'Language & region', items: [
      { key: 'appLang', title: 'App language', desc: 'Language of the Escape interface.', type: 'picker', options: ['System default', 'English (India)'], def: 'System default' },
      { key: 'timeFormat', title: 'Time format', desc: 'Clock style in chats and calls.', type: 'chips', options: ['Device default', '12-hour', '24-hour'], def: 'Device default' },
      { key: 'dateFormat', title: 'Date format', desc: 'Date style inside chat headers.', type: 'chips', options: ['Device default', 'DD-MM-YYYY', 'MM-DD-YYYY'], def: 'Device default' }
    ]},
    { title: 'Data & storage', items: [
      { key: 'storageUsage', title: 'Storage usage', desc: 'Space used by edits and media.', type: 'action', label: 'View', action: 'storageUsage' },
      { key: 'exportBackup', title: 'Export project backup', desc: 'Save a portable backup archive.', type: 'action', label: 'Export', action: 'exportBackup' },
      { key: 'importBackup', title: 'Import project backup', desc: 'Restore from a backup archive.', type: 'action', label: 'Import', action: 'importBackup' },
      { key: 'resetSettings', title: 'Reset settings', desc: 'Keep projects, restore defaults.', type: 'action', label: 'Reset', action: 'resetSettings' },
      { key: 'deleteAll', title: 'Erase all data', desc: 'Remove every project and setting.', type: 'action', label: 'Erase', action: 'deleteAll' }
    ]},
    { title: 'Advanced & diagnostics', items: [
      { key: 'debugLog', title: 'Debug logging', desc: 'Keep extra technical logs.', type: 'toggle', def: false },
      { key: 'engineHealth', title: 'Call engine health', desc: 'Check Telecom and dialer state.', type: 'action', label: 'View', action: 'engineHealth' },
      { key: 'permissions', title: 'Permission status', desc: 'See which permissions are needed.', type: 'action', label: 'View', action: 'permissions' },
      { key: 'exportDiag', title: 'Export diagnostic report', desc: 'Create a report for troubleshooting.', type: 'action', label: 'Create', action: 'exportDiag' },
      { key: 'clearLogs', title: 'Clear diagnostic logs', desc: 'Remove local diagnostic data.', type: 'action', label: 'Clear', action: 'clearLogs' }
    ]},
    { title: 'About Escape', items: [
      { key: 'version', title: 'Version', desc: 'Current app version.', type: 'info', value: '2.1.1' },
      { key: 'build', title: 'Build', desc: 'Installed build number.', type: 'info', value: '23' },
      { key: 'targetSdk', title: 'Target SDK', desc: 'Android API level of this build.', type: 'info', value: '36' },
      { key: 'architecture', title: 'Architecture', desc: 'CPU architecture of this APK.', type: 'info', value: 'arm64-v8a' },
      { key: 'developer', title: 'Developer', desc: 'Who made Escape.', type: 'info', value: 'Vishesh Jha' },
      { key: 'checkUpdate', title: 'Check for updates', desc: 'Find and install the latest release.', type: 'action', label: 'Check', action: 'checkUpdate' },
      { key: 'replayTour', title: 'Replay quick tour', desc: 'Watch the feature tour again.', type: 'action', label: 'Play', action: 'replayTour' },
      { key: 'whatsNew', title: "What's new", desc: 'Changes in this version.', type: 'action', label: 'View', action: 'whatsNew' },
      { key: 'licences', title: 'Open-source licences', desc: 'GPLv3 and Phony credit.', type: 'action', label: 'View', action: 'licences' },
      { key: 'privacyInfo2', title: 'Privacy policy', desc: 'Short local-first privacy note.', type: 'action', label: 'Read', action: 'privacyInfo' }
    ]}
  ];

  function defaults() {
    var d = {};
    SECTIONS.forEach(function (sec) { sec.items.forEach(function (it) { if (it.def !== undefined) d[it.key] = it.def; }); });
    return d;
  }
  var EN = window.EN || { available: function () { return false; }, req: function () { return { ok: false }; }, raw: function () { return { ok: false }; } };
  var settingsState;
  var nativeBoot = null;
  if (EN.available()) nativeBoot = EN.raw('settingsLoad');
  if (nativeBoot && nativeBoot.ok && nativeBoot.settings) {
    settingsState = nativeBoot.settings;
  } else {
    try { settingsState = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { settingsState = {}; }
  }
  window.__escapeBoot = nativeBoot && nativeBoot.ok ? nativeBoot : null;
  var defs = defaults();
  Object.keys(defs).forEach(function (k) { if (settingsState[k] === undefined) settingsState[k] = defs[k]; });

  var ITEMS = {};
  SECTIONS.forEach(function (sec) { sec.items.forEach(function (it) { ITEMS[it.key] = it; }); });

  function getVal(key) { return settingsState[key]; }
  function setVal(key, value) { settingsState[key] = value; saveSettings(); }
  function saveSettings() {
    if (EN.available()) {
      var r = EN.req('settingsSave', settingsState);
      if (!r.ok && window.console) console.warn('Escape settings:', r.message || r.error);
      return;
    }
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsState)); } catch (e) {}
  }

  var state = {
    delay: 10,
    countTimer: null,
    callTimer: null,
    callSecs: 0,
    countLeft: 0,
    countTotal: 0,
    scheduledAt: 0,
    ringingFallback: null,
    countdownCaller: null
  };

  var screens = { call: $('screen-call'), settings: $('screen-settings'), chats: $('screen-chats'), picker: $('screen-picker'), editor: $('screen-editor'), export: $('screen-export') };
  var device = $('device');
  var bottomNav = $('bottomNav');
  var sheet = $('sheet');
  var sheetBackdrop = $('sheetBackdrop');
  var sheetTitle = $('sheetTitle');
  var sheetBody = $('sheetBody');
  var toastEl = $('toast');
  var toastTimer = null;
  var toastQueue = [];
  var toastBusy = false;
  var toastExitTimer = null;

  var HAPTIC = { selection: 6, button: 8, error: 20 };

  function buzz(kind) {
    if (!getVal('haptics')) return;
    var ms = HAPTIC[kind] || 0;
    if (!ms) return;
    if (kind === 'button' && getVal('btnFeedback') === false) return;
    if (kind === 'error' && getVal('errorFeedback') === false) return;
    var pat = getVal('vibratePattern');
    if (pat === 'Short') ms = Math.min(ms, 5);
    else if (pat === 'Long') ms = ms * 2;
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  }

  function toast(msg, kind) {
    toastQueue.push({ message: String(msg), kind: kind === 'error' ? 'error' : 'info' });
    processToastQueue();
  }

  function processToastQueue() {
    if (toastBusy || !toastQueue.length) return;
    toastBusy = true;
    var item = toastQueue.shift();
    toastEl.textContent = item.message;
    toastEl.dataset.kind = item.kind;
    toastEl.hidden = false;
    toastEl.classList.remove('is-exiting');
    toastEl.classList.add('is-visible');
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-visible');
      toastEl.classList.add('is-exiting');
      toastExitTimer = setTimeout(function () {
        toastEl.hidden = true;
        toastEl.classList.remove('is-exiting');
        delete toastEl.dataset.kind;
        toastBusy = false;
        processToastQueue();
      }, 140);
    }, item.kind === 'error' ? 3500 : 1900);
  }

  function applySettings() {
    var theme = getVal('appTheme') || 'Dark';
    var dark = theme === 'Dark' || (theme === 'System' && !(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches));
    var root = document.documentElement;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    root.setAttribute('data-density', getVal('density') === 'Compact' ? 'compact' : 'comfortable');
    root.setAttribute('data-contrast', getVal('contrast') ? 'high' : 'normal');
    root.setAttribute('data-touch', getVal('touchSize') === 'Large' ? 'large' : 'standard');
    root.setAttribute('data-motion', getVal('motion') === 'Reduced' ? 'reduced' : 'full');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#000000' : '#F8F8FA');
    if (getVal('motion') === 'Reduced') root.classList.add('reduce-motion');
    else root.classList.remove('reduce-motion');
    device.classList.toggle('density-compact', getVal('density') === 'Compact');
    device.classList.toggle('hc', !!getVal('contrast'));
    device.classList.toggle('large-targets', getVal('touchSize') === 'Large');
    device.classList.toggle('color-cues', getVal('colorCues') !== false);
    document.documentElement.classList.toggle('keyboard-nav-on', getVal('keyboardNav') !== false);
    document.documentElement.lang = getVal('appLang') === 'English (India)' ? 'en-IN' : 'en';
    document.documentElement.style.webkitTextSizeAdjust = getVal('sysFont') === false ? 'none' : '100%';
    syncPreviewCallButton();
  }

  var previousScreenFocus = {};

  function showScreen(name) {
    var oldScreen = Object.keys(screens).filter(function (k) {
      return screens[k] && screens[k].classList.contains('active');
    })[0];
    if (oldScreen) previousScreenFocus[oldScreen] = document.activeElement;
    Object.keys(screens).forEach(function (k) { if (screens[k]) screens[k].classList.toggle('active', k === name); });
    var tabRoots = ['call', 'chats', 'settings'];
    bottomNav.classList.toggle('is-hidden', tabRoots.indexOf(name) === -1);
    $('navCall').classList.toggle('is-on', name === 'call');
    $('navChats').classList.toggle('is-on', name === 'chats');
    $('navSettings').classList.toggle('is-on', name === 'settings');
    document.querySelectorAll('#bottomNav .nav-tab').forEach(function (t) {
      if (t.dataset.nav === name) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    var active = screens[name];
    if (active) {
      active.scrollTop = 0;
      resetDeviceScroll();
      var heading = active.querySelector('h1, h2, [data-screen-heading]');
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus();
      }
    }
  }

  /* ---------- Sheets ---------- */
  var sheetPreviousFocus = null;

  function setScreensInert(on) {
    Object.keys(screens).forEach(function (k) { if (screens[k]) screens[k].inert = on; });
  }

  function resetDeviceScroll() {
    var device = $('device');
    if (device) device.scrollTop = 0;
  }

  function closeSheet() {
    resetSheetDrag();
    sheet.hidden = true;
    sheetBackdrop.hidden = true;
    sheet.setAttribute('aria-hidden', 'true');
    setScreensInert(false);
    resetDeviceScroll();
    var previous = sheetPreviousFocus;
    sheetPreviousFocus = null;
    if (previous && previous.isConnected && !previous.disabled) previous.focus({ preventScroll: true });
    resetDeviceScroll();
  }

  function openSheet(title, html) {
    if (sheet.hidden) sheetPreviousFocus = document.activeElement;
    sheetTitle.textContent = title;
    sheetBody.innerHTML = html;
    resetSheetDrag();
    sheet.hidden = false;
    sheetBackdrop.hidden = false;
    sheet.setAttribute('aria-hidden', 'false');
    setScreensInert(true);
    resetDeviceScroll();
    var closeBtn = sheetBody.querySelector('.sheet-close:not([data-confirm]):not([data-recent-action])');
    if (closeBtn) closeBtn.addEventListener('click', closeSheet);
    var first = sheet.querySelector('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]');
    if (first) first.focus({ preventScroll: true });
    else sheet.focus({ preventScroll: true });
    resetDeviceScroll();
  }

  /* ---------- Sheet drag to minimise ---------- */
  var sheetDrag = { active: false, moved: false, startY: 0, lastY: 0, startT: 0, dy: 0, suppressClick: false };

  function resetSheetDrag() {
    sheetDrag.active = false;
    sheetDrag.moved = false;
    sheetDrag.dy = 0;
    sheetDrag.suppressClick = false;
    sheet.style.transition = '';
    sheet.style.transform = '';
  }

  function sheetCanStartDrag(target) {
    if (!sheet || sheet.hidden) return false;
    if (target && target.closest && target.closest('.sheet-grip, #sheetTitle')) return true;
    return sheet.scrollTop <= 0;
  }

  function sheetDragMove(clientY, ev) {
    var dy = clientY - sheetDrag.startY;
    if (dy > 6) sheetDrag.moved = true;
    if (!sheetDrag.moved) return;
    if (ev && ev.cancelable) ev.preventDefault();
    sheetDrag.dy = Math.max(0, dy);
    sheet.style.transform = 'translate3d(0,' + sheetDrag.dy + 'px,0)';
  }

  function sheetDragEnd(clientY, cancelled) {
    if (!sheetDrag.active) return;
    var elapsed = Math.max(1, performance.now() - sheetDrag.startT);
    var velocity = (clientY - sheetDrag.startY) / elapsed;
    var shouldClose = !cancelled && sheetDrag.moved && (sheetDrag.dy >= 84 || velocity >= 0.6);
    sheetDrag.active = false;
    if (sheetDrag.moved) {
      sheetDrag.suppressClick = true;
      setTimeout(function () { sheetDrag.suppressClick = false; }, 300);
    } else {
      sheet.style.transition = '';
      sheet.style.transform = '';
    }
    if (shouldClose) { closeSheet(); return; }
    sheet.style.transition = 'transform .22s cubic-bezier(.2,0,0,1)';
    sheet.style.transform = 'translate3d(0,0,0)';
    setTimeout(function () {
      if (!sheetDrag.active && !sheet.hidden) {
        sheet.style.transition = '';
        sheet.style.transform = '';
      }
    }, 240);
  }

  sheet.addEventListener('touchstart', function (e) {
    if (sheet.hidden || e.touches.length !== 1) return;
    if (!sheetCanStartDrag(e.target)) return;
    sheetDrag.active = true;
    sheetDrag.moved = false;
    sheetDrag.dy = 0;
    sheetDrag.startY = sheetDrag.lastY = e.touches[0].clientY;
    sheetDrag.startT = performance.now();
    sheet.style.transition = 'none';
  }, { passive: true });

  sheet.addEventListener('touchmove', function (e) {
    if (!sheetDrag.active || e.touches.length !== 1) return;
    var y = e.touches[0].clientY;
    if (y < sheetDrag.lastY && !sheetDrag.moved) {
      sheetDrag.active = false;
      sheet.style.transition = '';
      sheet.style.transform = '';
      return;
    }
    sheetDrag.lastY = y;
    sheetDragMove(y, e);
  }, { passive: false });

  sheet.addEventListener('touchend', function () {
    if (sheetDrag.active) sheetDragEnd(sheetDrag.lastY, false);
  }, { passive: true });

  sheet.addEventListener('touchcancel', function () {
    if (sheetDrag.active) sheetDragEnd(sheetDrag.lastY, true);
  }, { passive: true });

  sheet.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    if (!sheetCanStartDrag(e.target)) return;
    sheetDrag.active = true;
    sheetDrag.moved = false;
    sheetDrag.dy = 0;
    sheetDrag.startY = sheetDrag.lastY = e.clientY;
    sheetDrag.startT = performance.now();
    sheet.style.transition = 'none';
    if (sheet.setPointerCapture) { try { sheet.setPointerCapture(e.pointerId); } catch (err) {} }
  });

  sheet.addEventListener('pointermove', function (e) {
    if (!sheetDrag.active || e.pointerType === 'touch') return;
    var y = e.clientY;
    if (y < sheetDrag.lastY && !sheetDrag.moved) {
      sheetDrag.active = false;
      sheet.style.transition = '';
      sheet.style.transform = '';
      return;
    }
    sheetDrag.lastY = y;
    sheetDragMove(y, e);
  });

  sheet.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'touch' || !sheetDrag.active) return;
    sheetDragEnd(e.clientY, false);
  });

  sheet.addEventListener('pointercancel', function (e) {
    if (e.pointerType === 'touch' || !sheetDrag.active) return;
    sheetDragEnd(sheetDrag.lastY, true);
  });

  sheet.addEventListener('click', function (e) {
    if (!sheetDrag.suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    sheetDrag.suppressClick = false;
  }, true);

  sheet.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var controls = Array.prototype.slice.call(
      sheet.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')
    ).filter(function (el) { return !el.hidden && el.getClientRects().length; });
    if (!controls.length) { e.preventDefault(); sheet.focus(); return; }
    var first = controls[0];
    var last = controls[controls.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  function confirmAction(title, message, confirmLabel, cb) {
    openSheet(title, '<p class="sheet-note">' + message + '</p><div class="sheet-actions"><button class="sheet-close" data-confirm="no">Cancel</button><button class="sheet-close danger-btn" data-confirm="yes">' + confirmLabel + '</button></div>');
    sheetBody.querySelectorAll('[data-confirm]').forEach(function (b) {
      b.addEventListener('click', function () {
        var yes = b.dataset.confirm === 'yes';
        closeSheet();
        if (yes) cb();
      });
    });
  }

  /* ---------- Settings screen ---------- */
  var settingsList = $('settingsList');
  var settingsSearch = $('settingsSearch');

  function controlHTML(it) {
    var val = getVal(it.key);
    if (it.type === 'toggle') {
      return '<button class="switch" role="switch" data-toggle="' + it.key + '" aria-checked="' + (val ? 'true' : 'false') + '" aria-label="' + esc(it.title) + '"></button>';
    }
    if (it.type === 'chips') {
      return '<div class="mini-chips">' + it.options.map(function (o) {
        return '<button type="button" class="mini-chip ' + (val === o ? 'is-on' : '') + '" aria-pressed="' + (val === o ? 'true' : 'false') + '" data-chip="' + it.key + '" data-val="' + esc(o) + '">' + esc(o) + '</button>';
      }).join('') + '</div>';
    }
    if (it.type === 'stepper') {
      return '<div class="stepper"><button data-step="' + it.key + '" data-dir="-1" aria-label="Decrease ' + esc(it.title) + '"' + (val <= it.min ? ' disabled' : '') + '>−</button><span>' + val + it.unit + '</span><button data-step="' + it.key + '" data-dir="1" aria-label="Increase ' + esc(it.title) + '"' + (val >= it.max ? ' disabled' : '') + '>+</button></div>';
    }
    if (it.type === 'picker') {
      return '<button class="picker-btn" data-picker="' + it.key + '">' + esc(val) + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>';
    }
    if (it.type === 'text') {
      return '<input class="set-input" data-text="' + it.key + '" type="text" value="' + esc(val) + '" maxlength="30" aria-label="' + esc(it.title) + '">';
    }
    if (it.type === 'action') {
      return '<button class="action-btn" data-action="' + it.action + '">' + esc(it.label) + '</button>';
    }
    if (it.type === 'info') {
      var infoVal = it.value;
      var vst = EN.raw('getBridgeInfo');
      if (vst && vst.ok) {
        var values = {
          version: vst.appVersion,
          build: vst.appVersionCode != null ? String(vst.appVersionCode) : '',
          targetSdk: vst.targetSdk != null ? String(vst.targetSdk) : '',
          architecture: vst.architecture || '',
          developer: vst.developer || ''
        };
        if (values[it.key]) infoVal = values[it.key];
      }
      return '<span class="info-val">' + esc(infoVal) + '</span>';
    }
    return '<span class="info-val">' + esc(it.value) + '</span>';
  }

  var segmentWrap = $('segmentWrap');
  var segmentRail = $('segmentRail');
  var sectionMeta = $('sectionMeta');
  var SETTINGS_GROUPS = [
    { title: 'General & Display', desc: 'Theme, reading, language and feedback.', secs: [0, 10, 11, 9, 7] },
    { title: 'Call Engine', desc: 'Calls, sound and automation.', secs: [4, 6, 5] },
    { title: 'Chats & Export', desc: 'New chats, editing and image export.', secs: [1, 2, 3] },
    { title: 'Privacy & Data', desc: 'Lock, storage, backups and diagnostics.', secs: [8, 12, 13] },
    { title: 'About', desc: 'Version, updates and credits.', secs: [14] }
  ];
  var activeGroup = 0;
  var savedGroup = parseInt(getVal('_settingsGroup') || '0', 10);
  if (savedGroup >= 0 && savedGroup < SETTINGS_GROUPS.length) activeGroup = savedGroup;

  function itemHTML(it) {
    return '<div class="set-item"><div class="set-text"><strong>' + esc(it.title) + '</strong><span>' + esc(it.desc) + '</span></div>' + controlHTML(it) + '</div>';
  }

  function renderSegments() {
    segmentRail.innerHTML = SETTINGS_GROUPS.map(function (g, i) {
      return '<button class="segment-chip ' + (i === activeGroup ? 'is-on' : '') + '" role="tab" aria-selected="' + (i === activeGroup ? 'true' : 'false') + '" data-group="' + i + '">' + esc(g.title) + '</button>';
    }).join('');
    segmentRail.querySelectorAll('.segment-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        activeGroup = parseInt(chip.dataset.group, 10);
        setVal('_settingsGroup', String(activeGroup));
        segmentRail.querySelectorAll('.segment-chip').forEach(function (c) { c.classList.toggle('is-on', c === chip); c.setAttribute('aria-selected', c === chip ? 'true' : 'false'); });
        renderSettings(settingsSearch.value);
        screens.settings.scrollTop = 0;
        centerActiveChip(getVal('motion') === 'Reduced' ? 'auto' : 'smooth');
        buzz('selection');
      });
    });
    centerActiveChip('auto');
  }

  function centerActiveChip(behavior) {
    var on = segmentRail.querySelector('.segment-chip.is-on');
    if (!on) return;
    var left = on.offsetLeft - (segmentRail.clientWidth - on.offsetWidth) / 2;
    left = Math.max(0, left);
    if (behavior === 'auto' || typeof segmentRail.scrollTo !== 'function') segmentRail.scrollLeft = left;
    else segmentRail.scrollTo({ left: left, behavior: behavior });
  }

  function groupSectionsHTML(group) {
    return group.secs.map(function (i) {
      var sec = SECTIONS[i];
      return '<section class="set-section"><h3 class="set-section-title">' + esc(sec.title) + '</h3>' + sec.items.map(itemHTML).join('') + '</section>';
    }).join('');
  }

  function renderSettings(filter) {
    var q = (filter || '').trim().toLowerCase();
    var html = '';
    segmentWrap.hidden = !!q;
    if (q) {
      sectionMeta.hidden = true;
      SECTIONS.forEach(function (sec) {
        var items = sec.items.filter(function (it) {
          return it.title.toLowerCase().indexOf(q) !== -1 || (it.desc || '').toLowerCase().indexOf(q) !== -1 || sec.title.toLowerCase().indexOf(q) !== -1;
        });
        if (!items.length) return;
        html += '<section class="set-section"><h3 class="set-section-title">' + esc(sec.title) + '</h3>' + items.map(itemHTML).join('') + '</section>';
      });
      if (!html) html = '<p class="set-empty">No setting matches "' + esc(filter) + '".</p>';
    } else {
      var group = SETTINGS_GROUPS[activeGroup];
      sectionMeta.hidden = false;
      sectionMeta.innerHTML = '<div class="set-page-head"><h2 class="section-title" tabindex="-1">' + esc(group.title) + '</h2><p class="section-desc">' + esc(group.desc) + '</p></div>';
      html = groupSectionsHTML(group);
      if (group.secs.indexOf(5) !== -1 && getVal('autoHistory') !== false) {
        html += '<section class="set-section"><h3 class="set-section-title">Recent trigger attempts</h3><div id="autoHistoryPanel" class="auto-history"></div></section>';
      }
    }
    settingsList.innerHTML = html;
    if (!q && SETTINGS_GROUPS[activeGroup].secs.indexOf(5) !== -1) renderAutoHistory();
  }
  renderSegments();

  function historyRows(list) {
    if (!list || !list.length) return '<p class="set-empty">No trigger attempts yet.</p>';
    return list.map(function (h) {
      var when = new Date(h.createdAt);
      var ts = when.toLocaleString();
      return '<div class="history-row"><strong>' + esc(h.callerName || 'Unknown caller') + ' · ' + h.delaySeconds + ' sec</strong><span>' + esc(h.source) + ' · ' + esc(h.outcome) + ' · ' + esc(ts) + '</span>' + (h.detail ? '<span>' + esc(h.detail) + '</span>' : '') + '</div>';
    }).join('');
  }

  function renderAutoHistory() {
    var panel = $('autoHistoryPanel');
    if (!panel) return;
    var r = EN.raw('historyList');
    var list = r.ok && r.history ? r.history.slice(0, 5) : [];
    panel.innerHTML = historyRows(list) + (list.length ? '<button class="msoft" type="button" id="historyClearInline">Clear history</button>' : '');
    var b = $('historyClearInline');
    if (b) b.addEventListener('click', function () {
      var c = EN.raw('historyClear');
      if (c.ok) { renderAutoHistory(); refreshSettings(); toast('Automation history cleared'); }
    });
  }

  function openHistorySheet() {
    var r = EN.raw('historyList');
    var list = r.ok && r.history ? r.history : [];
    var html = '<div class="history-list">' + historyRows(list) + '</div>' +
      (list.length ? '<button class="ghost-btn danger" type="button" id="historyClearBtn">Clear history</button>' : '') +
      '<button class="sheet-close">Close</button>';
    openSheet('Automation history', html);
    var b = $('historyClearBtn');
    if (b) b.addEventListener('click', function () {
      EN.raw('historyClear'); closeSheet(); refreshSettings(); toast('Automation history cleared');
    });
    var c = sheetBody.querySelector('.sheet-close');
    if (c) c.addEventListener('click', closeSheet);
  }

  function refreshSettings() {
    var y = screens.settings.scrollTop;
    renderSettings(settingsSearch.value);
    screens.settings.scrollTop = y;
  }

  settingsList.addEventListener('click', function (e) {
    var t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.toggle) {
      var k = t.dataset.toggle;
      settingsState[k] = !settingsState[k];
      saveSettings(); applySettings();
      t.setAttribute('aria-checked', settingsState[k] ? 'true' : 'false');
      buzz('button');
      return;
    }
    if (t.dataset.chip) {
      settingsState[t.dataset.chip] = t.dataset.val;
      saveSettings(); applySettings(); refreshSettings(); buzz('button');
      return;
    }
    if (t.dataset.step) {
      var it = ITEMS[t.dataset.step];
      var dir = parseInt(t.dataset.dir, 10);
      var next = Math.min(it.max, Math.max(it.min, Number(settingsState[it.key]) + dir * it.step));
      settingsState[it.key] = next;
      saveSettings();
      var wrap = t.closest('.stepper');
      wrap.querySelector('span').textContent = next + it.unit;
      wrap.querySelectorAll('button')[0].disabled = next <= it.min;
      wrap.querySelectorAll('button')[1].disabled = next >= it.max;
      buzz('selection');
      return;
    }
    if (t.dataset.picker) { openPicker(t.dataset.picker); return; }
    if (t.dataset.action) { doAction(t.dataset.action); return; }
  });

  settingsList.addEventListener('input', function (e) {
    var inp = e.target;
    if (inp.dataset && inp.dataset.text) {
      settingsState[inp.dataset.text] = inp.value;
      saveSettings();
    }
  });

  settingsSearch.addEventListener('input', function () { refreshSettings(); });

  function openPicker(key) {
    var it = ITEMS[key];
    var cur = getVal(key);
    var html = it.options.map(function (o) {
      var on = o === cur;
      return '<button class="pick-row ' + (on ? 'is-on' : '') + '" data-pick="' + esc(o) + '">' + esc(o) +
        (on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>' : '') + '</button>';
    }).join('');
    openSheet(it.title, html + '<button class="sheet-close">Close</button>');
    sheetBody.querySelectorAll('[data-pick]').forEach(function (b) {
      b.addEventListener('click', function () {
        settingsState[key] = b.dataset.pick;
        saveSettings(); applySettings(); closeSheet(); refreshSettings(); buzz('button');
      });
    });
  }

  function bytesText(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  function reloadAllFromNative() {
    if (EN.available()) {
      var boot = EN.raw('settingsLoad');
      if (boot.ok && boot.settings) settingsState = boot.settings;
    }
    var d = defaults();
    Object.keys(d).forEach(function (k) { if (settingsState[k] === undefined) settingsState[k] = d[k]; });
    if (window.EscapeUI && window.EscapeUI.reloadFromNative) window.EscapeUI.reloadFromNative();
    applySettings();
    if (window.EscapeUI && window.EscapeUI.renderPresets) window.EscapeUI.renderPresets();
    refreshSettings();
  }

  function doAction(name) {
    if (name === 'callStatus') {
      var st = EN.raw('getCallEngineStatus');
      var msg = st.ok
        ? 'Calling account: ' + (st.accountStatus === 'enabled' ? 'enabled' : (st.accountStatus === 'disabled' ? 'not enabled' : 'status hidden by Android')) + '.<br>Call state: ' + esc(st.call.phase) + '.<br>Unanswered timeout: ' + st.ringTimeoutSeconds + ' seconds.<br>Delays: ' + st.allowedDelays.join(', ') + ' seconds.'
        : esc(st.message || 'Could not read call engine status.');
      openSheet('Call engine', '<p class="sheet-note">' + msg + '</p>' + (st.ok && st.accountStatus === 'disabled' ? '<button class="primary-btn" id="callStatusEnable">Enable Escape calls</button>' : '') + '<button class="sheet-close">Done</button>');
      var eb = $('callStatusEnable');
      if (eb) eb.addEventListener('click', function () { EN.raw('openCallAccountSettings'); closeSheet(); });
      var cb = sheetBody.querySelector('.sheet-close'); if (cb) cb.addEventListener('click', closeSheet);
    } else if (name === 'clearTemp') {
      var r = EN.raw('clearTemp');
      toast(r.ok ? 'Temporary files cleared (' + bytesText(r.freedBytes) + ')' : (r.message || 'Could not clear temporary files'));
    } else if (name === 'clearRecent') {
      confirmAction('Clear recent edits', 'This hides older chats from the recent list. Saved chats are not removed.', 'Clear', function () {
        setVal('_recentClearedAt', Date.now());
        if (window.EscapeUI && window.EscapeUI.clearRecent) window.EscapeUI.clearRecent();
        toast('Recent edits cleared');
      });
    } else if (name === 'clearAllData') {
      confirmAction('Clear all local data', 'This removes all chats, images, presets, trigger history and resets every setting on this phone.', 'Clear all', function () {
        var r = EN.req('clearAllData', { resetSettings: true });
        if (!r.ok) { toast(r.message || 'Could not clear local data'); return; }
        settingsState = defaults(); applySettings();
        reloadAllFromNative(); toast('All local data cleared');
      });
    } else if (name === 'privacyInfo') {
      openSheet('Privacy', '<p class="sheet-note">Escape keeps everything on this phone. No account, no cloud sync and no analytics. Internet access is used only when you check for updates and download an update from GitHub Releases. Chats, images and call presets stay in private app storage until you export, share or back them up. Trigger history stays on this phone.</p><button class="sheet-close">Done</button>');
      var cb2 = sheetBody.querySelector('.sheet-close'); if (cb2) cb2.addEventListener('click', closeSheet);
    } else if (name === 'storageUsage') {
      var u = EN.raw('getStorageUsage');
      var text = u.ok
        ? 'Stored on this phone: <b>' + bytesText(u.totalBytes) + '</b>.<br>Chats: ' + u.projects + ' · Presets: ' + u.presets + ' · Images: ' + u.mediaFiles + '<br>Database: ' + bytesText(u.databaseBytes) + ' · Media: ' + bytesText(u.mediaBytes) + ' · Cache: ' + bytesText(u.cacheBytes)
        : esc(u.message || 'Could not read storage usage.');
      openSheet('Storage usage', '<p class="sheet-note">' + text + '</p><button class="sheet-close">Done</button>');
      var cb3 = sheetBody.querySelector('.sheet-close'); if (cb3) cb3.addEventListener('click', closeSheet);
    } else if (name === 'exportBackup') {
      var ex = EN.raw('backupExport');
      if (!ex.ok) toast(ex.message || 'Could not start backup export');
      else toast('Choose where to save the backup');
    } else if (name === 'importBackup') {
      confirmAction('Import backup?', 'This replaces all current chats, images, presets and settings with the backup you pick.', 'Choose backup', function () {
        var im = EN.raw('backupImport');
        if (!im.ok) toast(im.message || 'Could not start backup import');
      });
    } else if (name === 'resetSettings') {
      confirmAction('Reset default settings', 'Every setting goes back to its default. Chats, presets and images stay as they are.', 'Reset', function () {
        settingsState = defaults();
        saveSettings(); applySettings(); refreshSettings(); toast('Settings reset to defaults');
      });
    } else if (name === 'deleteAll') {
      confirmAction('Delete all data', 'This removes every chat, image, preset, trigger history and resets all settings. This cannot be undone.', 'Delete all', function () {
        var r2 = EN.req('clearAllData', { resetSettings: true });
        if (!r2.ok) { toast(r2.message || 'Could not delete data'); return; }
        settingsState = defaults(); applySettings();
        reloadAllFromNative(); toast('All data deleted');
      });
    } else if (name === 'engineHealth') {
      var dg = EN.raw('getDiagnostics');
      var st2 = EN.raw('getCallEngineStatus');
      var health = 'Telecom account: ' + (st2.ok ? (st2.accountStatus === 'enabled' ? 'enabled' : (st2.accountStatus === 'disabled' ? 'not enabled' : 'status hidden by Android')) : 'unknown') + '.<br>Ringtone: ' + esc(getVal('ringtone')) + ' · Volume: ' + getVal('ringVolume') + '% · Auto-end: ' + (getVal('autoEnd') ? esc(getVal('autoEndAfter') || '60 sec') : 'off') + '.<br>Call state: ' + (st2.ok ? esc(st2.call.phase) : 'unknown') + '.<br>Diagnostics: ' + (dg.ok ? 'report ready' : 'not available') + '.';
      openSheet('Call engine health', '<p class="sheet-note">' + health + '</p>' + (st2.ok && st2.accountStatus === 'disabled' ? '<button class="primary-btn" id="healthEnable">Enable Escape calls</button>' : '') + '<button class="sheet-close">Done</button>');
      var he = $('healthEnable'); if (he) he.addEventListener('click', function () { EN.raw('openCallAccountSettings'); closeSheet(); });
      var hc = sheetBody.querySelector('.sheet-close'); if (hc) hc.addEventListener('click', closeSheet);
    } else if (name === 'permissions') {
      var p = EN.raw('getPermissionStatus');
      var ph = p.ok
        ? 'Notifications: ' + (p.notifications ? 'allowed' : (p.notificationsRequired ? 'not allowed yet' : 'not needed on this Android version')) + '.<br>Calling account: ' + (p.callingAccount === 'enabled' ? 'enabled' : (p.callingAccount === 'disabled' ? 'not enabled' : 'could not check')) + '.<br>Biometric hardware: ' + (p.biometricHardware ? 'available' : 'not found') + '.<br>Device screen lock: ' + (p.deviceSecure ? 'set' : 'not set') + '.<br>Internet, contacts, call log, microphone and default dialer permissions: not requested.'
        : esc(p.message || 'Could not read permission status.');
      openSheet('Permission status', '<p class="sheet-note">' + ph + '</p><button class="sheet-close">Done</button>');
      var pc = sheetBody.querySelector('.sheet-close'); if (pc) pc.addEventListener('click', closeSheet);
    } else if (name === 'exportDiag') {
      var d = EN.raw('exportDiagnostics');
      toast(d.ok ? 'Diagnostic report ready to share' : (d.message || 'Could not export diagnostic report'));
    } else if (name === 'clearLogs') {
      var c = EN.raw('clearLogs');
      toast(c.ok ? 'Diagnostic logs cleared' : (c.message || 'Could not clear logs'));
    } else if (name === 'checkUpdate') {
      if (!EN.available()) { toast('Update check needs the Android app'); return; }
      var up = EN.raw('checkForUpdate');
      if (!up.ok) { toast(up.message || 'Could not check for updates', 'error'); return; }
      toast('Checking for updates...');
    } else if (name === 'replayTour') {
      if (window.EscapeTour) window.EscapeTour.start();
      else toast('Tour is not ready');
    } else if (name === 'whatsNew') {
      openSheet("What's new", '<p class="sheet-note"><b>Escape 2.1.1</b><br>Brighter secondary text on dark screens.<br>Custom incoming call now comes before saved call presets.<br>Chats start empty: no sample chats, messages or presets.<br>New chats open blank with a clean app style. User content starts from scratch.<br><br><b>Escape 2.1</b><br>New three-tab shell: Escape Call, Chats and Settings.<br>Escape Call now combines one-tap presets with the custom call form.<br>Chats Studio with search, Messaging and AI filters, grid or list, duplicate and delete.<br>15-skin picker in two groups, with the same real brand icons.<br>Settings grouped into five clean sections, with a new dark, light or system theme.<br><br><b>Escape 2.0</b><br>Quick tour for new users, replayable from About.<br>Fresh Reddit, ChatGPT, Claude, Gemini, Grok and Perplexity icons.<br><br><b>Escape 1.0</b><br>Full chat editor with 15 chat styles, images, replies, stickers, reactions, system messages, call records, group chats and undo/redo.<br>Local autosave, backups, gallery export with PNG, JPEG and WebP, and real incoming calls through Android Telecom.</p><button class="sheet-close">Done</button>');
      var wc = sheetBody.querySelector('.sheet-close'); if (wc) wc.addEventListener('click', closeSheet);
    } else if (name === 'licences') {
      openSheet('Open-source licences', '<p class="sheet-note">Escape is licensed under GPLv3. The fake call engine adapts DDOneApps/Phony, licensed under GPLv3. Copyright and licence notices stay with the source.<br><br>Typefaces: Manrope, Inter, Outfit and Source Serif 4, under the SIL Open Font License.</p><button class="sheet-close">Done</button>');
      var lc = sheetBody.querySelector('.sheet-close'); if (lc) lc.addEventListener('click', closeSheet);
    }
    buzz('button');
  }

  /* ---------- Navigation ---------- */
  $('navCall').addEventListener('click', function () {
    buzz('button');
    showScreen('call');
    if (window.EscapeUI && window.EscapeUI.renderPresets) window.EscapeUI.renderPresets();
    refreshCallAccount();
  });
  $('navChats').addEventListener('click', function () { buzz('button'); if (window.EscapeUI) window.EscapeUI.openChats(); });
  $('navSettings').addEventListener('click', function () {
    buzz('button');
    if (settingsSearch.value) settingsSearch.value = '';
    refreshSettings();
    showScreen('settings');
  });
  $('callHistoryBtn').addEventListener('click', function () { buzz('button'); openHistorySheet(); });
  $('savePresetBtn').addEventListener('click', function () {
    if (!window.EscapeUI) return;
    var nm = nameInput.value.trim() || 'Preset';
    window.EscapeUI.openPresetForm(null, { name: nm, number: numberInput.value.trim(), sec: state.delay });
  });
  function settingsBack() {
    if (settingsSearch.value) { settingsSearch.value = ''; renderSettings(''); screens.settings.scrollTop = 0; return true; }
    return false;
  }
  sheetBackdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!sheet.hidden) closeSheet();
    else if (screens.settings.classList.contains('active') || screens.chats.classList.contains('active')) showScreen('call');
  });

  /* ---------- Call setup (real Android Telecom flow) ---------- */
  var nameInput = $('callerName');
  var numberInput = $('callerNumber');
  var nameField = nameInput.closest('.field');
  var nameError = $('callerError');
  var numberError = $('numberError');
  var callPhoto = '';
  var callRequestId = null;
  var accountStatus = { enabled: false, registered: false, accountLabel: 'Escape calls' };

  function mediaUrl(ref) {
    if (!ref) return '';
    if (ref.indexOf('media:') === 0) return 'https://escape.local/media/' + ref.slice(6);
    if (ref.indexOf('asset:') === 0) return (window.ESCAPE_ASSETS || {})[ref.slice(6)] || '';
    return '';
  }

  function updateCallPhotoPrev() {
    var el = $('callPhotoPrev');
    var clearBtn = $('callPhotoClear');
    if (!el) return;
    var url = mediaUrl(callPhoto);
    if (url) el.innerHTML = '<img src="' + esc(url) + '" alt="">';
    else el.textContent = ((nameInput.value || '?').trim().charAt(0) || '?').toUpperCase();
    if (clearBtn) { clearBtn.hidden = !callPhoto; clearBtn.disabled = !callPhoto; }
  }

  function syncCallOptionUI() {
    Array.prototype.forEach.call(document.querySelectorAll('#callVibrateChips .chip'), function (c) {
      var on = (c.dataset.callVib === 'true') === (getVal('callVibrate') !== false);
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('#callRingtoneChips .chip'), function (c) {
      var on = c.dataset.callRingtone === getVal('ringtone');
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var ae = $('callAutoEnd');
    if (ae) {
      ae.classList.toggle('is-on', !!getVal('autoEnd'));
      ae.textContent = 'Auto-end after ' + (getVal('autoEndAfter') || '60 sec') + ': ' + (getVal('autoEnd') ? 'on' : 'off');
    }
  }

  var countdown = $('countdown');
  var countNum = $('countNum');
  var countProgress = $('countProgress');
  var countLabel = $('countLabel');
  var countAvatar = $('countAvatar');
  var countAvatarFallback = $('countAvatarFallback');
  var countName = $('countName');
  var countNumber = $('countNumber');
  var countError = $('countError');
  var previewCallBtn = $('previewCallBtn');
  var previewCallOriginalLabel = previewCallBtn ? previewCallBtn.textContent : 'Start incoming call';

  function syncPreviewCallButton() {
    if (!previewCallBtn) return;
    var engineOff = getVal('callEngine') === false;
    var scheduled = !countdown.hidden;
    previewCallBtn.disabled = engineOff || scheduled;
    previewCallBtn.textContent = scheduled ? 'Call scheduled' : (previewCallOriginalLabel || 'Start incoming call');
    var hint = $('callEngineHint');
    if (!hint && previewCallBtn.parentNode) {
      hint = document.createElement('p');
      hint.id = 'callEngineHint';
      hint.className = 'field-hint';
      previewCallBtn.parentNode.insertBefore(hint, previewCallBtn.nextSibling);
    }
    if (hint) {
      hint.textContent = engineOff ? 'Call engine is off in Settings.' : '';
      hint.hidden = !engineOff;
    }
  }

  function updateCountdownRing(left, total) {
    if (!countProgress) return;
    var C = 515.2;
    var progress = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
    countProgress.style.strokeDasharray = String(C);
    countProgress.style.strokeDashoffset = String(C * (1 - progress));
  }

  function fillCountdownCaller(name, number, photo) {
    state.countdownCaller = { name: name || 'Unknown caller', number: number || '', photo: photo || '' };
    countName.textContent = state.countdownCaller.name;
    countNumber.textContent = number || '';
    countNumber.hidden = !number;
    var url = mediaUrl(photo);
    countAvatar.hidden = !url;
    countAvatarFallback.hidden = !!url;
    countAvatarFallback.textContent = (state.countdownCaller.name.charAt(0) || '?').toUpperCase();
    if (url) {
      countAvatar.src = url;
      countAvatar.onerror = function () { countAvatar.hidden = true; countAvatarFallback.hidden = false; };
    } else {
      countAvatar.removeAttribute('src');
    }
  }

  function hideCountdown() {
    if (state.countTimer) { clearInterval(state.countTimer); state.countTimer = null; }
    if (state.ringingFallback) { clearTimeout(state.ringingFallback); state.ringingFallback = null; }
    state.countLeft = 0;
    state.countTotal = 0;
    state.scheduledAt = 0;
    countdown.hidden = true;
    countdown.classList.remove('is-ringing');
    if (countError) { countError.hidden = true; countError.textContent = ''; }
    syncPreviewCallButton();
  }

  function updateCountdown() {
    if (!state.scheduledAt || countdown.hidden) return;
    var remaining = Math.max(0, Math.ceil((state.scheduledAt - Date.now()) / 1000));
    state.countLeft = remaining;
    countNum.textContent = String(remaining);
    updateCountdownRing(remaining, state.countTotal);
    if (remaining <= 0) {
      clearInterval(state.countTimer);
      state.countTimer = null;
      countdown.classList.add('is-ringing');
      countLabel.textContent = 'Ringing now';
      if (state.ringingFallback) clearTimeout(state.ringingFallback);
      state.ringingFallback = setTimeout(function () {
        state.ringingFallback = null;
        if (countdown.hidden || !countdown.classList.contains('is-ringing')) return;
        if (countError) { countError.textContent = 'The call did not ring. Try again.'; countError.hidden = false; }
        toast('Call did not start', 'error');
      }, 3000);
    }
  }

  function startCountdown(secs, requestId, caller) {
    secs = Math.max(0, Number(secs) || 0);
    state.delay = secs;
    state.countTotal = secs;
    state.countLeft = secs;
    state.scheduledAt = Date.now() + secs * 1000;
    callRequestId = requestId;
    if (state.countTimer) clearInterval(state.countTimer);
    if (state.ringingFallback) { clearTimeout(state.ringingFallback); state.ringingFallback = null; }
    if (caller) fillCountdownCaller(caller.name, caller.number, caller.photo);
    countLabel.textContent = 'Ringing in';
    countNum.textContent = String(secs);
    countdown.classList.remove('is-ringing');
    if (countError) { countError.hidden = true; countError.textContent = ''; }
    updateCountdownRing(secs, secs);
    countdown.hidden = false;
    syncPreviewCallButton();
    updateCountdown();
    if (!countdown.classList.contains('is-ringing')) state.countTimer = setInterval(updateCountdown, 200);
  }

  function cancelCountdown() {
    var rid = callRequestId;
    hideCountdown();
    callRequestId = null;
    if (rid && EN.available()) EN.raw('cancelScheduledCall', rid);
    syncPreviewCallButton();
  }

  $('cancelCount').addEventListener('click', function () {
    buzz('button');
    cancelCountdown();
    toast('Countdown cancelled');
  });

  function autoEndSeconds() {
    var raw = String(getVal('autoEndAfter') || '60 sec');
    var m = raw.match(/(\d+)/);
    var secs = m ? parseInt(m[1], 10) : 60;
    if (raw.indexOf('min') >= 0) secs *= 60;
    return Math.max(10, Math.min(600, secs));
  }

  function buildCallPayload(rid, name, number, sec, photo, source) {
    return {
      requestId: rid,
      callerName: name,
      callerNumber: number || '',
      delaySeconds: sec,
      photo: photo || '',
      vibrate: getVal('callVibrate') !== false,
      ringtone: getVal('ringtone') || 'System default',
      loopRingtone: getVal('loopRingtone') !== false,
      respectVolume: getVal('respectVolume') !== false,
      ringVolume: parseInt(getVal('ringVolume'), 10) || 80,
      autoEnd: !!getVal('autoEnd'),
      autoEndSeconds: autoEndSeconds(),
      source: source || 'app'
    };
  }

  function openEnableAccountSheet(message) {
    openSheet('Enable Escape calls', '<p class="sheet-note">' + esc(message || 'Enable the Escape calls account in phone settings first. You do not need to make Escape your default dialer.') + '</p><button class="primary-btn" id="sheetEnableCalls">Enable Escape calls</button><button class="sheet-close">Close</button>');
    $('sheetEnableCalls').addEventListener('click', function () { EN.raw('openCallAccountSettings'); closeSheet(); });
    var cb = sheetBody.querySelector('.sheet-close');
    if (cb) cb.addEventListener('click', closeSheet);
  }

  function submitCall(name, number, sec, photo, source) {
    if (!EN.available()) { toast('Open this screen in the app.'); return; }
    if (getVal('callEngine') === false) { toast('Call engine is off in Settings'); buzz('error'); return; }
    if ([5, 10, 20, 30].indexOf(sec) === -1) sec = 10;
    var rid = 'req' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var r = EN.req('scheduleIncomingCall', buildCallPayload(rid, name, number, sec, photo, source));
    if (!r.ok) {
      buzz('error');
      if (r.error === 'account_disabled') {
        refreshCallAccount();
        openEnableAccountSheet(r.message);
      } else {
        toast(r.message || 'Could not start the call');
      }
      return;
    }
    startCountdown(r.delaySeconds, r.requestId, { name: r.callerName || name, number: number, photo: photo });
  }

  function syncCallStatus(text) {
    var el = $('callAccountStatus');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
  }
  function syncTelecomPill(state) {
    var text = $('telecomText');
    var dot = $('telecomDot');
    if (!text || !dot) return;
    dot.classList.remove('is-warn', 'is-off');
    if (state === 'ready') { text.textContent = 'Ready'; }
    else if (state === 'setup') { text.textContent = 'Setup'; dot.classList.add('is-warn'); }
    else if (state === 'off') { text.textContent = 'Calls off'; dot.classList.add('is-off'); }
    else if (state === 'checking') { text.textContent = 'Checking'; dot.classList.add('is-warn'); }
    else { text.textContent = 'App only'; dot.classList.add('is-off'); }
  }
  function refreshCallAccount() {
    if (!EN.available()) {
      $('callAccountBox').hidden = true;
      syncCallStatus('Open this screen in the app.');
      if ($('callForm')) $('callForm').hidden = true;
      syncTelecomPill('off');
      syncPreviewCallButton();
      return;
    }
    if (getVal('callEngine') === false) {
      $('callAccountBox').hidden = true;
      syncCallStatus('Call engine is off in Settings. Turn it on to start a call.');
      syncTelecomPill('off');
      syncPreviewCallButton();
      return;
    }
    syncTelecomPill('checking');
    var st = EN.raw('getCallEngineStatus');
    if (!st.ok) { syncCallStatus(st.message || 'Call service unavailable. Try again.'); syncTelecomPill('off'); return; }
    accountStatus = st;
    var status = st.accountStatus || (st.accountEnabled ? 'enabled' : 'unknown');
    var enabled = status === 'enabled';
    syncTelecomPill(enabled ? 'ready' : (status === 'disabled' ? 'setup' : 'checking'));
    $('callAccountBox').hidden = status !== 'disabled';
    if (enabled) syncCallStatus('Call service is ready.');
    else if (status === 'disabled') syncCallStatus('Escape calls account is registered but not enabled yet. Turn it on in phone settings.');
    else syncCallStatus('Checking call service…');
    if (enabled && st.onboardingDone !== true) {
      EN.raw('markOnboardingDone');
      if (window.__escapeBoot) window.__escapeBoot.onboardingDone = true;
    }
    if (st.call && st.call.phase === 'scheduled' && st.call.scheduledRequestId && countdown.hidden) {
      var remaining = Number(st.call.remainingSeconds);
      if (!Number.isFinite(remaining)) remaining = Number(st.call.delaySeconds) || state.delay;
      startCountdown(Math.max(0, remaining), st.call.scheduledRequestId, {
        name: st.call.callerName || (state.countdownCaller && state.countdownCaller.name) || 'Unknown caller',
        number: st.call.callerNumber || (state.countdownCaller && state.countdownCaller.number) || '',
        photo: st.call.callerPhoto || st.call.photo || (state.countdownCaller && state.countdownCaller.photo) || ''
      });
    }
    syncPreviewCallButton();
  }
  window.EscapeCallRefresh = refreshCallAccount;

  $('enableCallsBtn').addEventListener('click', function () { buzz('button'); EN.raw('openCallAccountSettings'); });
  $('callPhotoBtn').addEventListener('click', function () {
    window.EscMedia.pick('caller_photo', 'gallery', function (ev) {
      callPhoto = ev.ref;
      updateCallPhotoPrev();
      toast('Caller photo added');
    }, function (ev) {
      if (ev.error !== 'cancelled') toast(ev.message || 'Could not import the photo');
    });
  });
  $('callPhotoClear').addEventListener('click', function () {
    if (!callPhoto) return;
    callPhoto = '';
    updateCallPhotoPrev();
    buzz('button');
    toast('Photo removed');
  });
  Array.prototype.forEach.call(document.querySelectorAll('#callVibrateChips .chip'), function (c) {
    c.addEventListener('click', function () {
      window.__esc.setVal('callVibrate', c.dataset.callVib === 'true');
      syncCallOptionUI(); refreshSettings(); buzz('selection');
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('#callRingtoneChips .chip'), function (c) {
    c.addEventListener('click', function () {
      window.__esc.setVal('ringtone', c.dataset.callRingtone);
      syncCallOptionUI(); refreshSettings(); buzz('selection');
    });
  });
  $('callAutoEnd').addEventListener('click', function () {
    window.__esc.setVal('autoEnd', !getVal('autoEnd'));
    syncCallOptionUI(); refreshSettings(); buzz('selection');
  });

  Array.prototype.forEach.call(document.querySelectorAll('#delayChips .chip'), function (chip) {
    chip.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('#delayChips .chip'), function (c) { c.classList.remove('is-on'); c.setAttribute('aria-pressed', 'false'); });
      chip.classList.add('is-on');
      chip.setAttribute('aria-pressed', 'true');
      state.delay = parseInt(chip.dataset.sec, 10) || 10;
      buzz('selection');
    });
  });

  nameInput.addEventListener('input', function () {
    if (nameInput.value.trim()) {
      nameField.classList.remove('has-error');
      nameError.hidden = true;
    }
    updateCallPhotoPrev();
  });
  numberInput.addEventListener('input', function () {
    numberError.hidden = true;
    numberInput.closest('.field').classList.remove('has-error');
  });

  $('callForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = nameInput.value.trim();
    if (!name) {
      nameField.classList.add('has-error');
      nameError.hidden = false;
      nameInput.focus();
      buzz('error');
      return;
    }
    var num = numberInput.value.trim();
    var compact = num.replace(/[\s\-().]/g, '');
    if (num && !/^\+?\d{2,19}$/.test(compact)) {
      numberInput.closest('.field').classList.add('has-error');
      numberError.hidden = false;
      numberInput.focus();
      buzz('error');
      return;
    }
    submitCall(name, num, state.delay, callPhoto, state.source || 'app');
  });

  /* ---------- Native call and backup events ---------- */
  window.EscapeEvents.on('countdownCancelled', function (ev) {
    if (ev.requestId && callRequestId && ev.requestId !== callRequestId) return;
    hideCountdown();
    callRequestId = null;
  });
  window.EscapeEvents.on('incomingCallRequested', function () {});
  window.EscapeEvents.on('callRinging', function () {
    if (state.ringingFallback) { clearTimeout(state.ringingFallback); state.ringingFallback = null; }
    countdown.classList.add('is-ringing');
    countLabel.textContent = 'Ringing now';
    if (countError) countError.hidden = true;
    refreshCallAccount();
  });
  window.EscapeEvents.on('callAnswered', function () { toast('Call answered. It stays silent until you end it.'); });
  window.EscapeEvents.on('callRejected', function () {
    hideCountdown();
    callRequestId = null;
    toast('Incoming call declined');
    refreshCallAccount();
  });
  window.EscapeEvents.on('callMissed', function () {
    var timeout = Number(accountStatus.ringTimeoutSeconds);
    hideCountdown();
    callRequestId = null;
    toast(Number.isFinite(timeout) && timeout > 0 ? 'Missed call after ' + timeout + ' seconds' : 'Missed call');
    refreshCallAccount();
  });
  window.EscapeEvents.on('callDisconnected', function (ev) {
    hideCountdown();
    callRequestId = null;
    toast(ev.error === 'auto_ended' ? 'Incoming call ended automatically' : 'Incoming call ended');
    refreshCallAccount();
  });
  window.EscapeEvents.on('callFailed', function (ev) {
    hideCountdown();
    callRequestId = null;
    refreshCallAccount();
    if (ev.error === 'account_disabled') {
      openEnableAccountSheet(ev.message);
    } else {
      toast(ev.message || 'Incoming call failed', 'error');
    }
  });
  window.EscapeEvents.on('accountDisabled', function () { refreshCallAccount(); });
  window.EscapeEvents.on('appUnlocked', function () { refreshCallAccount(); });
  window.EscapeEvents.on('triggerDenied', function (ev) { toast(ev.message || 'This trigger is off in Settings'); });
  window.EscapeEvents.on('openChatPicker', function () {
    showScreen('chats');
    if (window.EscapeUI) window.EscapeUI.openPicker('new', 'chats');
  });
  window.EscapeEvents.on('triggerRequested', function (ev) {
    if (getVal('callEngine') === false) { toast('Call engine is off in Settings'); return; }
    var nm = ev.callerName || getVal('defaultCaller') || 'Unknown caller';
    var sec = [5, 10, 20, 30].indexOf(ev.delaySeconds) >= 0 ? ev.delaySeconds : 10;
    if (ev.confirm) {
      openSheet('Start incoming call?', '<p class="sheet-note">Incoming call from ' + esc(nm) + ' in ' + sec + ' seconds.<br>Trigger: ' + esc(ev.source || 'external') + '</p><div class="sheet-actions"><button class="sheet-close" id="triggerCancel">Cancel</button><button class="primary-btn" id="triggerGo">Start call</button></div>');
      $('triggerCancel').addEventListener('click', closeSheet);
      $('triggerGo').addEventListener('click', function () {
        closeSheet();
        showScreen('call');
        refreshCallAccount();
        window.__esc.startCall(nm, ev.callerNumber || '', sec, '', ev.source || 'intent');
      });
    } else {
      showScreen('call');
      refreshCallAccount();
      window.__esc.startCall(nm, ev.callerNumber || '', sec, '', ev.source || 'intent');
    }
  });
  window.EscapeEvents.on('backupExported', function (ev) {
    var r = ev.result || {};
    toast('Backup saved · ' + (r.projects || 0) + ' chats, ' + (r.media || 0) + ' images');
  });
  window.EscapeEvents.on('backupExportFailed', function (ev) {
    if (ev.error !== 'cancelled') toast(ev.message || 'Backup export failed');
  });
  window.EscapeEvents.on('backupImported', function (ev) {
    var r = ev.result || {};
    reloadAllFromNative();
    toast('Backup restored · ' + (r.projects || 0) + ' chats, ' + (r.media || 0) + ' images');
  });
  window.EscapeEvents.on('backupImportFailed', function (ev) {
    if (ev.error !== 'cancelled') toast(ev.message || 'Backup import failed');
  });

  window.EscapeEvents.on('updateCheckResult', function (ev) {
    if (!ev || !ev.ok) { toast((ev && ev.message) || 'Could not check for updates', 'error'); return; }
    if (!ev.hasUpdate) {
      openSheet('Escape is up to date', '<p class="sheet-note">You have Escape ' + esc(ev.currentVersion) + '.<br>The latest release is ' + esc(ev.latestVersion) + '.</p><button class="sheet-close">Done</button>');
      return;
    }
    var notes = ev.notes ? '<p class="sheet-note">' + esc(ev.notes).replace(/\n/g, '<br>') + '</p>' : '';
    openSheet('Update available', '<p class="sheet-note"><b>Escape ' + esc(ev.latestVersion) + '</b> is ready to install.<br>Installed version: ' + esc(ev.currentVersion) + '.</p>' + notes + '<button class="primary-btn" id="updateNowBtn">Download and update</button><button class="sheet-close">Later</button>');
    var ub = $('updateNowBtn');
    if (ub) ub.addEventListener('click', function () {
      ub.disabled = true;
      ub.textContent = 'Downloading...';
      var r = EN.req('downloadAndInstallUpdate', { url: ev.assetUrl, version: ev.latestVersion, fileName: ev.assetName });
      if (!r.ok) { toast(r.message || 'Could not start update', 'error'); ub.disabled = false; ub.textContent = 'Download and update'; }
    });
  });
  window.EscapeEvents.on('updateDownloadProgress', function (ev) {
    var b = $('updateNowBtn');
    if (!b || !ev || ev.percent == null || ev.percent < 0) return;
    b.textContent = 'Downloading... ' + ev.percent + '%';
  });
  window.EscapeEvents.on('updateInstallStarted', function () {
    if (!sheet.hidden && sheetTitle.textContent === 'Update available') closeSheet();
    toast('Opening installer...');
  });
  window.EscapeEvents.on('updateInstallNeedsPermission', function (ev) {
    var b = $('updateNowBtn');
    if (b) { b.disabled = false; b.textContent = 'Finish install'; }
    toast((ev && ev.message) || 'Allow Escape to install updates, then return to finish.');
  });
  window.EscapeEvents.on('updateInstallFailed', function (ev) {
    var b = $('updateNowBtn');
    if (b) { b.disabled = false; b.textContent = 'Download and update'; }
    toast((ev && ev.message) || 'Update failed', 'error');
  });

  /* ---------- Hooks for chat screens ---------- */
  window.__esc = {
    showScreen: showScreen,
    openSheet: openSheet,
    closeSheet: closeSheet,
    confirmAction: confirmAction,
    toast: toast,
    buzz: buzz,
    getVal: getVal,
    setVal: function (k, v) { settingsState[k] = v; saveSettings(); applySettings(); },
    refreshRecent: function () {},
    startCall: function (name, number, sec, photo, source) {
      nameInput.value = name || '';
      numberInput.value = number || '';
      state.delay = [5, 10, 20, 30].indexOf(sec) >= 0 ? sec : 10;
      state.source = source || 'app';
      callPhoto = photo || '';
      Array.prototype.forEach.call(document.querySelectorAll('#delayChips .chip'), function (c) {
        c.classList.toggle('is-on', parseInt(c.dataset.sec, 10) === state.delay);
      });
      nameField.classList.remove('has-error'); nameError.hidden = true;
      numberError.hidden = true;
      updateCallPhotoPrev();
      showScreen('call');
      $('callForm').requestSubmit();
    }
  };
  window.EscapeBack = function () {
    if (window.EscapeTour && window.EscapeTour.isOpen && window.EscapeTour.isOpen()) { window.EscapeTour.skip(); return true; }
    if (!sheet.hidden) { closeSheet(); return true; }
    if (!countdown.hidden) { cancelCountdown(); toast('Countdown cancelled'); return true; }
    if (screens.settings.classList.contains('active')) {
      if (settingsBack()) return true;
      showScreen('call'); return true;
    }
    if (screens.chats.classList.contains('active')) {
      showScreen('call'); return true;
    }
    if (screens.picker.classList.contains('active')) {
      if (window.EscapeUI && window.EscapeUI.pickerMode === 'switch') { window.EscapeUI.openEditor(window.EscapeUI.currentId); }
      else { showScreen(window.EscapeUI ? (window.EscapeUI.pickerReturn || 'chats') : 'chats'); }
      return true;
    }
    if (screens.export.classList.contains('active')) { if (window.EscapeUI) window.EscapeUI.openEditor(window.EscapeUI.currentId); return true; }
    if (screens.editor.classList.contains('active')) { if (window.EscapeUI) window.EscapeUI.leaveEditor(); return true; }
    return false;
  };

  /* ---------- Init ---------- */
  window.addEventListener('focus', function () { refreshCallAccount(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshCallAccount(); });
  applySettings();
  if (window.matchMedia) {
    var scheme = window.matchMedia('(prefers-color-scheme: light)');
    var onScheme = function () { applySettings(); };
    if (scheme.addEventListener) scheme.addEventListener('change', onScheme);
    else if (scheme.addListener) scheme.addListener(onScheme);
  }
  if (window.EscapeUI && window.EscapeUI.init) window.EscapeUI.init();
  renderSettings('');
  if (window.EscapeUI && window.EscapeUI.renderPresets) window.EscapeUI.renderPresets();
  syncCallOptionUI();
  syncPreviewCallButton();
  updateCountdownRing(0, 1);
  updateCallPhotoPrev();
  var defDelay = parseInt(getVal('defaultDelay'), 10) || 10;
  if ([5, 10, 20, 30].indexOf(defDelay) === -1) defDelay = 10;
  state.delay = defDelay;
  Array.prototype.forEach.call(document.querySelectorAll('#delayChips .chip'), function (c) {
    c.classList.toggle('is-on', parseInt(c.dataset.sec, 10) === defDelay);
  });
  refreshCallAccount();
})();
