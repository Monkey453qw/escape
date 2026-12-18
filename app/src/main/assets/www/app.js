(function () {
  'use strict';

  var EXPECTED_BRIDGE_VERSION = 1;
  var MAX_LOG_ITEMS = 8;

  var state = {
    delay: 10,
    scheduledRequestId: null,
    scheduledAt: 0,
    scheduledDelayMs: 0,
    countdownTimer: null,
    busy: false
  };

  var PHASE_LABELS = {
    idle: 'idle',
    scheduled: 'scheduled',
    ringing: 'ringing',
    answered: 'answered · silent',
    rejected: 'rejected',
    missed: 'missed after 30s',
    disconnected: 'ended',
    failed: 'failed'
  };

  function el(id) { return document.getElementById(id); }

  function showError(id, message) {
    var node = el(id);
    node.textContent = message;
    node.hidden = false;
  }

  function hideError(id) {
    var node = el(id);
    node.hidden = true;
    node.textContent = '';
  }

  // Calls one allowlisted bridge method. Every reply is checked for version.
  function callNative(method, arg) {
    var nativeObj = window.EscapeNative;
    if (!nativeObj || typeof nativeObj[method] !== 'function') {
      return { ok: false, error: 'bridge_unavailable', message: 'Native bridge is not available.' };
    }
    try {
      var raw = (arguments.length > 1) ? nativeObj[method](arg) : nativeObj[method]();
      var reply = JSON.parse(String(raw));
      if (!reply || typeof reply !== 'object') {
        return { ok: false, error: 'bridge_error', message: 'Native bridge returned an empty reply.' };
      }
      if (reply.bridgeVersion !== undefined) {
        el('bridgeTag').textContent = 'bridge v' + reply.bridgeVersion;
        if (reply.bridgeVersion !== EXPECTED_BRIDGE_VERSION) {
          return {
            ok: false,
            error: 'bridge_version_mismatch',
            message: 'This page does not match the native bridge version.'
          };
        }
      }
      return reply;
    } catch (e) {
      return { ok: false, error: 'bridge_error', message: String(e) };
    }
  }

  // ---------- Account status ----------

  function setAccountUi(registered, enabled, fallbackMessage) {
    var dot = el('accountDot');
    var text = el('accountText');
    var hint = el('accountHint');
    var button = el('enableAccountBtn');

    dot.classList.remove('is-on', 'is-off');

    if (fallbackMessage) {
      text.textContent = fallbackMessage;
      hint.hidden = true;
      button.textContent = 'Enable calling account';
      return;
    }

    if (enabled) {
      dot.classList.add('is-on');
      text.textContent = 'Escape calls account is enabled';
      hint.hidden = true;
      button.textContent = 'Open calling account settings';
    } else if (registered) {
      dot.classList.add('is-off');
      text.textContent = 'Escape calls account is disabled';
      hint.hidden = false;
      button.textContent = 'Enable calling account';
    } else {
      dot.classList.add('is-off');
      text.textContent = 'Escape calls account is not registered yet';
      hint.hidden = false;
      button.textContent = 'Enable calling account';
    }
  }

  function updatePhase(phase) {
    var key = PHASE_LABELS[phase] ? phase : 'idle';
    var badge = el('phaseBadge');
    badge.textContent = PHASE_LABELS[key];
    badge.classList.remove('is-live', 'is-good', 'is-bad');
    if (key === 'scheduled' || key === 'ringing') {
      badge.classList.add('is-live');
    } else if (key === 'answered') {
      badge.classList.add('is-good');
    } else if (key === 'failed' || key === 'missed' || key === 'rejected') {
      badge.classList.add('is-bad');
    }
  }

  function updateButtons() {
    el('triggerBtn').disabled = state.busy || !!state.scheduledRequestId;
    el('cancelBtn').disabled = !state.scheduledRequestId;
  }

  // ---------- Countdown ----------

  function stopCountdownTimer() {
    if (state.countdownTimer) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = null;
    }
    el('countdownLine').hidden = true;
    el('countdownLine').textContent = '';
  }

  function resetLocalCountdown() {
    stopCountdownTimer();
    state.scheduledRequestId = null;
    state.scheduledAt = 0;
    state.scheduledDelayMs = 0;
    updateButtons();
  }

  function startCountdownUi() {
    stopCountdownTimer();
    var line = el('countdownLine');
    line.hidden = false;

    function tick() {
      if (!state.scheduledRequestId) {
        resetLocalCountdown();
        return;
      }
      var elapsed = Date.now() - state.scheduledAt;
      var remainingMs = state.scheduledDelayMs - elapsed;
      var seconds = Math.max(0, Math.ceil(remainingMs / 1000));
      if (seconds > 0) {
        line.textContent = 'Ringing in ' + seconds + 's. You can lock the phone or switch apps.';
      } else {
        line.textContent = 'Starting the call…';
      }
    }

    tick();
    state.countdownTimer = setInterval(tick, 250);
  }

  function refreshStatus() {
    var res = callNative('getCallEngineStatus');
    if (!res.ok) {
      setAccountUi(false, false, res.message || 'Could not read the call engine status.');
      return;
    }

    setAccountUi(!!res.accountRegistered, !!res.accountEnabled, null);

    var call = res.call || {};
    if (call.scheduledRequestId) {
      var delayMs = (Number(call.delaySeconds) || 0) * 1000;
      if (state.scheduledRequestId !== call.scheduledRequestId) {
        state.scheduledRequestId = call.scheduledRequestId;
        state.scheduledDelayMs = delayMs;
        state.scheduledAt = Number(call.lastEventAt) || Date.now();
        startCountdownUi();
      }
    } else if (state.scheduledRequestId) {
      resetLocalCountdown();
    }

    updatePhase(call.phase || 'idle');
    updateButtons();
  }

  // ---------- Call actions ----------

  function triggerCall() {
    hideError('callError');
    if (state.scheduledRequestId || state.busy) return;

    var name = el('callerName').value.trim();
    var number = el('callerNumber').value.trim();
    if (!name) {
      showError('callError', 'Enter a caller name.');
      el('callerName').focus();
      return;
    }
    if (!number) {
      showError('callError', 'Enter a caller number.');
      el('callerNumber').focus();
      return;
    }

    var payload = {
      requestId: 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      callerName: name,
      callerNumber: number,
      delaySeconds: state.delay
    };

    state.busy = true;
    updateButtons();
    var res = callNative('scheduleIncomingCall', JSON.stringify(payload));
    state.busy = false;

    if (!res.ok) {
      showError('callError', res.message || 'Could not schedule the call.');
      if (res.error === 'account_disabled') {
        refreshStatus();
      }
      updateButtons();
      return;
    }

    state.scheduledRequestId = res.requestId;
    state.scheduledAt = Date.now();
    state.scheduledDelayMs = (Number(res.delaySeconds) || state.delay) * 1000;
    startCountdownUi();
    updateButtons();
  }

  function cancelCountdown() {
    hideError('callError');
    var id = state.scheduledRequestId;
    if (!id) return;

    var res = callNative('cancelScheduledCall', id);
    resetLocalCountdown();
    if (!res.ok) {
      showError('callError', res.message || 'Could not cancel the call.');
      refreshStatus();
      return;
    }
    updatePhase('idle');
  }

  // ---------- Storage test ----------

  function renderSaved(doc, saveCount, prefix) {
    var when = new Date(Number(doc.updatedAt) || Date.now());
    var stamp = when.toLocaleString();
    var count = Number(saveCount) || 0;
    var countText = count > 0 ? (' · ' + count + ' save' + (count === 1 ? '' : 's')) : '';
    el('storageStatus').textContent = prefix + ' “' + doc.title + '” · ' + stamp + countText;
  }

  function saveDocument() {
    hideError('storageError');
    var title = el('docTitle').value.trim();
    var body = el('docBody').value;
    if (!title) {
      showError('storageError', 'Enter a title.');
      el('docTitle').focus();
      return;
    }
    if (!body.trim()) {
      showError('storageError', 'Enter some text.');
      el('docBody').focus();
      return;
    }
    var res = callNative('saveTestDocument', JSON.stringify({ title: title, body: body }));
    if (!res.ok) {
      showError('storageError', res.message || 'Could not save the test chat.');
      return;
    }
    renderSaved(res.document, res.saveCount, 'Saved');
  }

  function loadDocument(isButtonPress) {
    hideError('storageError');
    var res = callNative('loadTestDocument');
    if (!res.ok) {
      el('storageStatus').textContent = 'Could not load the saved chat.';
      showError('storageError', res.message || 'Could not load the test chat.');
      return;
    }
    if (!res.document) {
      el('storageStatus').textContent = 'Nothing saved yet. Tap “Save test chat” once.';
      if (!el('docTitle').value) el('docTitle').value = 'Test chat';
      if (!el('docBody').value) {
        el('docBody').value = 'Saved on this device. Still here after Escape restarts.';
      }
      return;
    }
    el('docTitle').value = res.document.title;
    el('docBody').value = res.document.body;
    renderSaved(res.document, res.saveCount, isButtonPress ? 'Loaded from this device' : 'Loaded after restart');
  }

  // ---------- Events from native ----------

  function addLog(type, detail) {
    var list = el('eventLog');
    var item = document.createElement('li');

    var typeNode = document.createElement('span');
    typeNode.className = 'log-type';
    typeNode.textContent = type;

    var detailNode = document.createElement('span');
    detailNode.className = 'log-detail';
    detailNode.textContent = detail || '';

    var timeNode = document.createElement('span');
    timeNode.className = 'log-time';
    timeNode.textContent = new Date().toLocaleTimeString();

    item.appendChild(typeNode);
    item.appendChild(detailNode);
    item.appendChild(timeNode);

    list.insertBefore(item, list.firstChild);
    while (list.children.length > MAX_LOG_ITEMS) {
      list.removeChild(list.lastChild);
    }
  }

  function onNativeEvent(evt) {
    if (!evt || !evt.type) return;
    addLog(evt.type, evt.message || evt.error || '');

    if (evt.type === 'countdownStarted' && evt.requestId) {
      hideError('callError');
      if (state.scheduledRequestId !== evt.requestId) {
        state.scheduledRequestId = evt.requestId;
        state.scheduledAt = Date.now();
        state.scheduledDelayMs = (Number(evt.delaySeconds) || state.delay) * 1000;
        startCountdownUi();
      }
    }

    if (evt.type === 'countdownCancelled') {
      if (!evt.requestId || evt.requestId === state.scheduledRequestId) {
        resetLocalCountdown();
      }
    }

    if (evt.type === 'incomingCallRequested' || evt.type === 'callRinging' ||
        evt.type === 'callAnswered' || evt.type === 'callRejected' ||
        evt.type === 'callMissed' || evt.type === 'callDisconnected' ||
        evt.type === 'callFailed') {
      if (state.scheduledRequestId) {
        resetLocalCountdown();
      }
    }

    if (evt.type === 'callFailed') {
      showError('callError', evt.message || 'The call could not be started.');
    }

    if (evt.type === 'accountDisabled') {
      showError('callError', evt.message || 'Enable the Escape calls account in phone settings first.');
      refreshStatus();
      return;
    }

    if (evt.phase) {
      updatePhase(evt.phase);
    }
    updateButtons();
  }

  // Hooks used by the native side.
  window.EscapeEvents = {
    emit: function (jsonString) {
      var evt;
      try {
        evt = (typeof jsonString === 'string') ? JSON.parse(jsonString) : jsonString;
      } catch (e) {
        return;
      }
      onNativeEvent(evt);
    }
  };

  window.EscapeUI = {
    onEngineStatusChanged: function () {
      refreshStatus();
    }
  };

  // ---------- Wiring ----------

  function selectDelay(seconds) {
    state.delay = seconds;
    var chips = document.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      var chip = chips[i];
      var selected = Number(chip.getAttribute('data-delay')) === seconds;
      chip.classList.toggle('is-selected', selected);
      chip.setAttribute('aria-checked', selected ? 'true' : 'false');
    }
  }

  function bindEvents() {
    el('enableAccountBtn').addEventListener('click', function () {
      hideError('callError');
      var res = callNative('openCallAccountSettings');
      if (!res.ok) {
        showError('callError', res.message || 'Could not open phone settings.');
      } else {
        addLog('accountSettingsOpened', 'Enable “Escape calls”, then return.');
      }
    });

    var chips = document.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function (event) {
        var value = Number(event.currentTarget.getAttribute('data-delay'));
        if (value === 5 || value === 10 || value === 20) {
          selectDelay(value);
        }
      });
    }

    el('triggerBtn').addEventListener('click', triggerCall);
    el('cancelBtn').addEventListener('click', cancelCountdown);
    el('saveDocBtn').addEventListener('click', saveDocument);
    el('loadDocBtn').addEventListener('click', function () { loadDocument(true); });
  }

  function init() {
    bindEvents();
    selectDelay(10);
    refreshStatus();
    loadDocument(false);
    addLog('engineReady', 'Local page loaded. Bridge ' + (window.EscapeNative ? 'attached' : 'missing'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
