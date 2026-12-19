/* Escape native bridge helper. Bridge version 2. All calls are synchronous JSON
   except pickers, backups and call events, which arrive through EscapeEvents. */
(function () {
  'use strict';
  var listeners = {};
  var pending = [];
  window.EscapeEvents = {
    on: function (type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
      for (var i = pending.length - 1; i >= 0; i--) {
        if (pending[i].type === type) {
          var ev = pending.splice(i, 1)[0];
          try { fn(ev); } catch (e) {}
        }
      }
    },
    off: function (type, fn) {
      var list = listeners[type];
      if (!list) return;
      listeners[type] = list.filter(function (x) { return x !== fn; });
    },
    emit: function (json) {
      var ev;
      try { ev = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return; }
      if (!ev || !ev.type) return;
      var list = listeners[ev.type];
      if (list && list.length) {
        list.slice().forEach(function (fn) { try { fn(ev); } catch (e) {} });
      } else {
        pending.push(ev);
        if (pending.length > 50) pending.shift();
      }
    }
  };

  function parse(raw) {
    if (typeof raw !== 'string') return raw && typeof raw === 'object' ? raw : { ok: raw !== false };
    try { return JSON.parse(raw); } catch (e) { return { ok: false, error: 'bad_bridge_reply', message: 'Native reply was not valid JSON.' }; }
  }

  window.EN = {
    available: function () { return !!(window.EscapeNative && typeof window.EscapeNative.getBridgeInfo === 'function'); },
    req: function (method, payload) {
      try {
        if (!window.EscapeNative) throw new Error('Native bridge is not available.');
        var raw = payload === undefined ? window.EscapeNative[method]('') : window.EscapeNative[method](typeof payload === 'string' ? payload : JSON.stringify(payload));
        return parse(raw);
      } catch (e) {
        return { ok: false, error: 'bridge_error', message: String(e && e.message ? e.message : e) };
      }
    },
    raw: function (method) {
      try {
        if (!window.EscapeNative) throw new Error('Native bridge is not available.');
        var args = Array.prototype.slice.call(arguments, 1);
        return parse(window.EscapeNative[method].apply(window.EscapeNative, args));
      } catch (e) {
        return { ok: false, error: 'bridge_error', message: String(e && e.message ? e.message : e) };
      }
    }
  };
})();

/* One-shot native image picker / camera capture. Returns a private media ref. */
window.EscMedia = {
  pick: function (purpose, source, cb, errCb) {
    var done = false;
    function finish(ev) {
      if (done) return;
      done = true;
      window.EscapeEvents.off('mediaPicked', onOk);
      window.EscapeEvents.off('mediaPickFailed', onFail);
      if (ev && ev.ok) cb(ev);
      else if (errCb) errCb(ev || { ok: false, error: 'failed', message: 'Could not import the image.' });
    }
    function onOk(ev) { if (ev.purpose === purpose) finish(ev); }
    function onFail(ev) { if (ev.purpose === purpose) finish(ev); }
    window.EscapeEvents.on('mediaPicked', onOk);
    window.EscapeEvents.on('mediaPickFailed', onFail);
    var r = source === 'camera'
      ? window.EN.req('captureMedia', { purpose: purpose })
      : window.EN.req('mediaPick', { purpose: purpose, source: 'gallery' });
    if (!r.ok) finish({ ok: false, error: r.error, message: r.message });
  }
};
