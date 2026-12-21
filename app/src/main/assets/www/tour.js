/* ==========================================================================
   ESCAPE 2.0 — FLAGSHIP QUICK TOUR CONTROLLER
   Drop-in replacement for app/src/main/assets/www/tour.js
   Preserves window.EscapeTour & window.EscapeSplash public contracts.
   ========================================================================== */

(function () {
  'use strict';

  if (window.EscapeTour) return;

  var KEY = 'escape_v2_tour_seen';
  var device = document.querySelector('.device');
  if (!device) return;

  var overlay = null;
  var current = 0;
  var previousFocus = null;
  var sceneTimer = null;
  var swipeUsed = false;

  /* ---------- Subtle haptic tick (respects device support) ---------- */
  function tick(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms || 8);
    } catch (_) {}
  }

  function isReducedMotion() {
    try {
      return document.documentElement.classList.contains('reduce-motion') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  }

  /* ---------- Interactive skin preview data (real Escape skins) ---------- */
  var SKIN_DEMOS = {
    wa:  { av: 'A', name: 'Aarav',   tag: 'WhatsApp',     inTxt: 'Are you still stuck there?',   outTxt: 'Heading out in 2 mins.' },
    im:  { av: 'M', name: 'Maya',    tag: 'iMessage',     inTxt: 'Need an excuse to leave?',     outTxt: 'Yes, call me in 10s.' },
    ig:  { av: 'R', name: 'Riya',    tag: 'Instagram DM', inTxt: 'Wait is that screenshot real?', outTxt: 'Cleanest setup ever.' },
    gpt: { av: 'G', name: 'ChatGPT', tag: 'AI Chat',      inTxt: 'Drafting a polite exit note.', outTxt: 'Keep it brief and natural.' },
    tg:  { av: 'K', name: 'Kabir',   tag: 'Telegram',     inTxt: 'Outside the main gate now.',   outTxt: 'Coming down right now.' }
  };

  var SKIN_KEYS = ['wa', 'im', 'ig', 'gpt', 'tg'];

  var EXPORT_META = {
    png:  'Lossless · Pictures/Escape',
    jpeg: '95% quality · Pictures/Escape',
    webp: 'Compact · Android 11+'
  };

  /* ---------- Six Choreographed Scenes (100% real Escape features) ---------- */
  var scenes = [
    {
      eyebrow: 'ESCAPE 2.0',
      title: 'Your exit,\n<em>crafted</em> to detail.',
      body: 'Build realistic conversations and native incoming calls directly on your phone. Offline, private, and ready in seconds.',
      cta: 'Take the tour',
      visual: function () {
        return (
          '<div class="et-card et-s1">' +
            '<svg class="et-s1-wordmark" viewBox="0 0 152 44" role="img" aria-label="Escape">' +
              '<g fill="none" stroke="#F4F1E9" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<path pathLength="1" d="M21 26 C20 20 14.5 17.4 10.2 19.6 C5 22.3 4.8 30 10 32.6 C14 34.4 18.4 33.2 20.4 30.8"/>' +
                '<path pathLength="1" d="M43.5 20.4 C40 16.4 31 16.8 30.6 21.6 C30.2 26.8 43.8 24.6 43.4 30.8 C43 36 32.4 36 27.4 31.8"/>' +
                '<path pathLength="1" d="M66.6 21.4 C63 16.6 53.2 17.2 52 24.8 C51 32.6 60 35.6 66.6 31.2"/>' +
                '<path pathLength="1" d="M88.4 22.2 C84.6 16.8 73.8 17.8 73.2 25.6 C72.6 33.6 82.8 35 88.2 29.4"/>' +
                '<path pathLength="1" d="M88.4 18.6 L88.8 34"/>' +
                '<path pathLength="1" d="M96.5 19 L96.5 42.5"/>' +
                '<path pathLength="1" d="M96.6 23.4 C101.6 17.2 112.4 19.2 112.4 26.6 C112.4 34 102 35 96.6 31"/>' +
                '<path pathLength="1" d="M132.6 26 C131.6 20 126 17.4 121.8 19.6 C116.6 22.3 116.4 30 121.6 32.6 C125.6 34.4 130 33.2 132 30.8"/>' +
              '</g>' +
              '<circle class="et-s1-dot" cx="145" cy="33.5" r="4.6" fill="#80AFFF"/>' +
            '</svg>' +
            '<div class="et-s1-deck">' +
              '<div class="et-s1-tile et-s1-tile-chat">' +
                '<span class="et-s1-kicker">Chat Studio</span>' +
                '<div class="et-s1-mini-msg in">Still in the meeting?</div>' +
                '<div class="et-s1-mini-msg out">Walking out now.</div>' +
              '</div>' +
              '<div class="et-s1-tile et-s1-tile-call">' +
                '<span class="et-s1-kicker">Telecom Call</span>' +
                '<div class="et-s1-caller">' +
                  '<span class="et-s1-av">M</span>' +
                  '<div><strong>Mum</strong><span>Ringing…</span></div>' +
                '</div>' +
                '<div class="et-s1-call-pills">' +
                  '<span class="et-s1-pill dec">✕</span>' +
                  '<span class="et-s1-pill ans">✓</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }
    },
    {
      eyebrow: '15 CHAT SKINS',
      title: 'Fifteen real apps.\n<em>One</em> studio.',
      body: 'Switch seamlessly between WhatsApp, iMessage, Instagram DM, Telegram, Discord, and AI chats like ChatGPT, Claude, or Gemini.',
      cta: 'Continue',
      visual: function () {
        var d = SKIN_DEMOS.wa;
        return (
          '<div class="et-card et-s2">' +
            '<div class="et-skin-preview" data-skin="wa">' +
              '<div class="et-skin-bar">' +
                '<div class="et-skin-contact">' +
                  '<span class="et-skin-dot" data-skin-av>' + d.av + '</span>' +
                  '<span class="et-skin-name" data-skin-name>' + d.name + '</span>' +
                '</div>' +
                '<span class="et-skin-tag" data-skin-tag>' + d.tag + '</span>' +
              '</div>' +
              '<div class="et-skin-bubbles">' +
                '<div class="et-sb in" data-skin-in>' + d.inTxt + '</div>' +
                '<div class="et-sb out" data-skin-out>' + d.outTxt + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="et-skin-chips" role="group" aria-label="Preview chat styles">' +
              '<button type="button" class="et-skin-chip is-on" data-pick-skin="wa">WhatsApp</button>' +
              '<button type="button" class="et-skin-chip" data-pick-skin="im">iMessage</button>' +
              '<button type="button" class="et-skin-chip" data-pick-skin="ig">Instagram</button>' +
              '<button type="button" class="et-skin-chip" data-pick-skin="gpt">ChatGPT</button>' +
              '<button type="button" class="et-skin-chip" data-pick-skin="tg">Telegram</button>' +
              '<span class="et-skin-chip is-more">+10 more</span>' +
            '</div>' +
          '</div>'
        );
      },
      mount: function (root) {
        var idx = 0;
        var applySkin = function (key) {
          var d = SKIN_DEMOS[key];
          if (!d) return;
          var box = root.querySelector('.et-skin-preview');
          if (!box) return;
          box.setAttribute('data-skin', key);
          root.querySelector('[data-skin-av]').textContent = d.av;
          root.querySelector('[data-skin-name]').textContent = d.name;
          root.querySelector('[data-skin-tag]').textContent = d.tag;
          root.querySelector('[data-skin-in]').textContent = d.inTxt;
          root.querySelector('[data-skin-out]').textContent = d.outTxt;
          var chips = root.querySelectorAll('[data-pick-skin]');
          for (var i = 0; i < chips.length; i++) {
            chips[i].classList.toggle('is-on', chips[i].getAttribute('data-pick-skin') === key);
          }
        };

        root.addEventListener('click', function (e) {
          var btn = e.target.closest('[data-pick-skin]');
          if (!btn) return;
          tick(6);
          if (sceneTimer) { clearInterval(sceneTimer); sceneTimer = null; }
          applySkin(btn.getAttribute('data-pick-skin'));
        });

        if (!isReducedMotion()) {
          sceneTimer = setInterval(function () {
            idx = (idx + 1) % SKIN_KEYS.length;
            applySkin(SKIN_KEYS[idx]);
          }, 2400);
        }
      }
    },
    {
      eyebrow: 'LIVE EDITOR',
      title: 'Direct every line,\n<em>beat</em> by beat.',
      body: 'Tap any bubble to edit text, add photos, reactions, or replies, reorder messages, and undo or redo cleanly as you go.',
      cta: 'Continue',
      visual: function () {
        return (
          '<div class="et-card et-s3">' +
            '<div class="et-ed-head">' +
              '<strong>Editor · WhatsApp</strong>' +
              '<div class="et-ed-head-tools">' +
                '<span class="et-ed-mini-btn">Undo</span>' +
                '<span class="et-ed-mini-btn">Redo</span>' +
                '<span class="et-ed-mini-btn accent">Export</span>' +
              '</div>' +
            '</div>' +
            '<div class="et-ed-thread">' +
              '<div class="et-ed-msg in m1">Are you still stuck in that meeting?</div>' +
              '<div class="et-ed-msg out m2">Calling you in 10 seconds.</div>' +
              '<div class="et-ed-msg in m3">Lifesaver, thank you.<span class="et-ed-react">✓</span></div>' +
            '</div>' +
            '<div class="et-ed-dock">' +
              '<div class="et-ed-dock-item is-lit" data-dock-idx="0">' +
                '<svg viewBox="0 0 24 24"><path d="M12 5.5v13M5.5 12h13"/></svg>' +
                '<span>Add message</span>' +
              '</div>' +
              '<div class="et-ed-dock-item" data-dock-idx="1">' +
                '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="8.6" cy="9.8" r="1.5"/><path d="m4 16.5 4.6-4.3 3.2 3 3-2.6 4.7 4.1"/></svg>' +
                '<span>Add image</span>' +
              '</div>' +
              '<div class="et-ed-dock-item" data-dock-idx="2">' +
                '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.2" r="3.4"/><path d="M5.2 19.5c.9-3.5 3.5-5.2 6.8-5.2s5.9 1.7 6.8 5.2"/></svg>' +
                '<span>Chat details</span>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      },
      mount: function (root) {
        if (isReducedMotion()) return;
        var step = 0;
        var items = root.querySelectorAll('[data-dock-idx]');
        sceneTimer = setInterval(function () {
          step = (step + 1) % items.length;
          for (var i = 0; i < items.length; i++) {
            items[i].classList.toggle('is-lit', i === step);
          }
        }, 1600);
      }
    },
    {
      eyebrow: 'TELECOM CALLS',
      title: 'Rings in your real\n<em>phone</em> dialer.',
      body: 'Set a caller, pick a 5 to 30 second delay, and save one-tap presets or trigger calls from Quick Settings and Tasker.',
      cta: 'Continue',
      visual: function () {
        return (
          '<div class="et-card et-s4">' +
            '<div class="et-call-top">' +
              '<span class="et-call-badge"><i></i>Telecom ready</span>' +
              '<div class="et-call-delays">' +
                '<span>5s</span><span class="is-on">10s</span><span>20s</span><span>30s</span>' +
              '</div>' +
            '</div>' +
            '<div class="et-call-ring-box">' +
              '<span class="et-call-ripple"></span>' +
              '<span class="et-call-ripple r2"></span>' +
              '<svg class="et-call-svg" viewBox="0 0 92 92" aria-hidden="true">' +
                '<circle class="track" cx="46" cy="46" r="40"/>' +
                '<circle class="prog" cx="46" cy="46" r="40"/>' +
              '</svg>' +
              '<div class="et-call-core">M</div>' +
            '</div>' +
            '<div class="et-call-id">' +
              '<strong>Mum</strong>' +
              '<span>Incoming call · Silent on answer</span>' +
            '</div>' +
            '<div class="et-call-foot-strip">' +
              '<span>Call Presets</span>' +
              '<span>Quick Tile</span>' +
              '<span>Tasker Intent</span>' +
            '</div>' +
          '</div>'
        );
      }
    },
    {
      eyebrow: 'CLEAN EXPORT',
      title: 'Crisp full frames.\n<em>Zero</em> watermarks.',
      body: 'Capture at native device pixels in PNG, JPEG, or WebP. Save straight to Pictures/Escape or share immediately.',
      cta: 'Continue',
      visual: function () {
        return (
          '<div class="et-card et-s5">' +
            '<div class="et-exp-viewport">' +
              '<div class="et-exp-scan" aria-hidden="true"></div>' +
              '<div class="et-exp-top">' +
                '<span>DEVICE PIXEL CAPTURE</span>' +
                '<strong>NO WATERMARK</strong>' +
              '</div>' +
              '<div class="et-exp-bubbles">' +
                '<div class="et-exp-b in">Looks completely authentic.</div>' +
                '<div class="et-exp-b out">No bars, no badges, just the chat.</div>' +
              '</div>' +
            '</div>' +
            '<div class="et-exp-bar">' +
              '<div class="et-exp-fmts" role="group" aria-label="Export format">' +
                '<button type="button" class="et-fmt-btn is-on" data-pick-fmt="png">PNG</button>' +
                '<button type="button" class="et-fmt-btn" data-pick-fmt="jpeg">JPEG</button>' +
                '<button type="button" class="et-fmt-btn" data-pick-fmt="webp">WebP</button>' +
              '</div>' +
              '<span class="et-exp-dest" data-exp-dest>' + EXPORT_META.png + '</span>' +
            '</div>' +
          '</div>'
        );
      },
      mount: function (root) {
        root.addEventListener('click', function (e) {
          var btn = e.target.closest('[data-pick-fmt]');
          if (!btn) return;
          tick(6);
          var fmt = btn.getAttribute('data-pick-fmt');
          var all = root.querySelectorAll('[data-pick-fmt]');
          for (var i = 0; i < all.length; i++) {
            all[i].classList.toggle('is-on', all[i] === btn);
          }
          var dest = root.querySelector('[data-exp-dest]');
          if (dest && EXPORT_META[fmt]) dest.textContent = EXPORT_META[fmt];
        });
      }
    },
    {
      eyebrow: 'LOCAL-FIRST',
      title: 'On your phone.\n<em>Nowhere</em> else.',
      body: 'No accounts, no cloud sync, and no tracking. Protect Escape with biometric lock and back up anytime as a local ZIP.',
      cta: 'Start using Escape',
      visual: function () {
        return (
          '<div class="et-card et-s6">' +
            '<div class="et-priv-head">' +
              '<div class="et-priv-shield" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24">' +
                  '<path pathLength="1" d="M12 3.5 5 6v5.4c0 4.3 2.9 7.6 7 9.1 4.1-1.5 7-4.8 7-9.1V6l-7-2.5Z"/>' +
                  '<path pathLength="1" d="m9 12 2.2 2.2L15 10.4"/>' +
                '</svg>' +
              '</div>' +
              '<div>' +
                '<strong>Private by architecture</strong>' +
                '<span>Replay this tour anytime in Settings</span>' +
              '</div>' +
            '</div>' +
            '<div class="et-priv-list">' +
              '<div class="et-priv-row"><b>100% Offline storage</b><span>SQLite + private media</span></div>' +
              '<div class="et-priv-row"><b>Biometric app lock</b><span>Neutral recents preview</span></div>' +
              '<div class="et-priv-row"><b>Portable ZIP backup</b><span>Export &amp; restore locally</span></div>' +
            '</div>' +
          '</div>'
        );
      }
    }
  ];

  var TOTAL = scenes.length;

  function clearSceneTimer() {
    if (sceneTimer) {
      clearInterval(sceneTimer);
      sceneTimer = null;
    }
  }

  /* ---------- Build Overlay DOM ---------- */
  function build() {
    overlay = document.createElement('section');
    overlay.className = 'et-tour';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Escape quick tour');

    var railHtml = '';
    for (var i = 0; i < TOTAL; i++) {
      railHtml += '<button type="button" class="et-seg" data-et-jump="' + i + '" aria-label="Go to step ' + (i + 1) + ' of ' + TOTAL + '"></button>';
    }

    overlay.innerHTML =
      '<div class="et-frame">' +
        '<header class="et-header">' +
          '<div class="et-rail" role="tablist" aria-label="Tour steps">' + railHtml + '</div>' +
          '<button class="et-skip" type="button" data-et="skip">Skip</button>' +
        '</header>' +
        '<main class="et-main" aria-live="polite">' +
          '<div class="et-stage-wrap">' +
            '<div class="et-visual"></div>' +
          '</div>' +
          '<div class="et-copy">' +
            '<div class="et-meta-row">' +
              '<span class="et-eyebrow"></span>' +
              '<span class="et-step-num"></span>' +
            '</div>' +
            '<h2 class="et-title"></h2>' +
            '<p class="et-body"></p>' +
          '</div>' +
        '</main>' +
        '<footer class="et-footer">' +
          '<div class="et-controls">' +
            '<button class="et-back is-collapsed" type="button" data-et="back" aria-label="Previous step">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6 9 12l6 6"/></svg>' +
            '</button>' +
            '<button class="et-next" type="button" data-et="next">' +
              '<span class="et-next-label"></span>' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="et-swipe-hint">Swipe or tap to explore</div>' +
        '</footer>' +
      '</div>';

    device.appendChild(overlay);

    /* Click delegation */
    overlay.addEventListener('click', function (e) {
      var jump = e.target.closest('[data-et-jump]');
      if (jump) {
        var idx = parseInt(jump.getAttribute('data-et-jump'), 10);
        if (!isNaN(idx) && idx !== current) {
          tick(6);
          show(idx, idx > current ? 'next' : 'prev');
        }
        return;
      }

      var action = e.target.closest('[data-et]');
      if (!action) return;
      var act = action.getAttribute('data-et');
      if (act === 'skip') {
        tick(6);
        finish();
      } else if (act === 'back') {
        tick(6);
        show(current - 1, 'prev');
      } else if (act === 'next') {
        tick(10);
        if (current === TOTAL - 1) finish();
        else show(current + 1, 'next');
      }
    });

    /* Native-feel horizontal touch swipe with rubber-banding */
    bindSwipe(overlay.querySelector('.et-main'));

    show(0, 'next');
  }

  function bindSwipe(mainEl) {
    var startX = 0;
    var startY = 0;
    var deltaX = 0;
    var tracking = false;
    var lockedAxis = null;

    mainEl.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      if (e.target.closest('button')) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      deltaX = 0;
      tracking = true;
      lockedAxis = null;
      mainEl.style.transition = 'none';
    }, { passive: true });

    mainEl.addEventListener('touchmove', function (e) {
      if (!tracking || !e.touches || e.touches.length !== 1) return;
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;

      if (!lockedAxis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      }
      if (lockedAxis !== 'x') return;

      /* Rubber-band resistance on boundary slides */
      var atEdge = (current === 0 && dx > 0) || (current === TOTAL - 1 && dx < 0);
      deltaX = atEdge ? dx * 0.24 : dx * 0.65;
      mainEl.style.transform = 'translate3d(' + deltaX.toFixed(1) + 'px, 0, 0)';
    }, { passive: true });

    var endSwipe = function () {
      if (!tracking) return;
      tracking = false;
      mainEl.style.transition = 'transform .26s cubic-bezier(.22, 1, .36, 1)';
      mainEl.style.transform = 'translate3d(0, 0, 0)';

      if (lockedAxis === 'x' && Math.abs(deltaX) > 42) {
        swipeUsed = true;
        if (deltaX < 0 && current < TOTAL - 1) {
          tick(8);
          show(current + 1, 'next');
        } else if (deltaX > 0 && current > 0) {
          tick(8);
          show(current - 1, 'prev');
        }
      }
      lockedAxis = null;
      deltaX = 0;
    };

    mainEl.addEventListener('touchend', endSwipe, { passive: true });
    mainEl.addEventListener('touchcancel', endSwipe, { passive: true });
  }

  /* ---------- Render Active Scene ---------- */
  function show(index, direction) {
    clearSceneTimer();
    current = Math.max(0, Math.min(TOTAL - 1, index));
    var scene = scenes[current];
    var main = overlay.querySelector('.et-main');
    var visual = overlay.querySelector('.et-visual');

    main.classList.remove('anim-next', 'anim-prev');
    main.style.transition = '';
    main.style.transform = '';
    void main.offsetWidth;

    overlay.querySelector('.et-eyebrow').textContent = scene.eyebrow;
    overlay.querySelector('.et-step-num').textContent = '0' + (current + 1) + ' / 0' + TOTAL;
    overlay.querySelector('.et-title').innerHTML = scene.title;
    overlay.querySelector('.et-body').textContent = scene.body;
    visual.innerHTML = scene.visual();

    if (typeof scene.mount === 'function') {
      scene.mount(visual);
    }

    /* Update segmented rail */
    var segs = overlay.querySelectorAll('.et-seg');
    for (var i = 0; i < segs.length; i++) {
      segs[i].classList.toggle('is-done', i < current);
      segs[i].classList.toggle('is-active', i === current);
      segs[i].setAttribute('aria-selected', i === current ? 'true' : 'false');
    }

    /* Update top Skip + bottom Back/Next ergonomics */
    var isFirst = current === 0;
    var isLast = current === TOTAL - 1;

    var skipBtn = overlay.querySelector('[data-et="skip"]');
    skipBtn.classList.toggle('is-hidden', isLast);

    var backBtn = overlay.querySelector('[data-et="back"]');
    backBtn.classList.toggle('is-collapsed', isFirst);
    backBtn.disabled = isFirst;
    backBtn.setAttribute('aria-hidden', isFirst ? 'true' : 'false');

    var nextBtn = overlay.querySelector('[data-et="next"]');
    nextBtn.querySelector('.et-next-label').textContent = scene.cta;
    nextBtn.classList.toggle('et-finish', isLast);

    var hint = overlay.querySelector('.et-swipe-hint');
    if (hint) hint.classList.toggle('is-faded', current > 0 || swipeUsed);

    main.classList.add(direction === 'prev' ? 'anim-prev' : 'anim-next');
  }

  function close() {
    if (!overlay) return;
    clearSceneTimer();
    var node = overlay;
    overlay = null;
    document.removeEventListener('keydown', onKey);

    var cleanup = function () {
      if (node && node.parentNode) node.remove();
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
      previousFocus = null;
    };

    if (isReducedMotion()) {
      cleanup();
    } else {
      node.classList.add('is-leaving');
      setTimeout(cleanup, 240);
    }
  }

  function finish() {
    try { localStorage.setItem(KEY, '1'); } catch (_) {}
    close();
  }

  function onKey(e) {
    if (!overlay) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      finish();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (current === TOTAL - 1) finish();
      else show(current + 1, 'next');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (current > 0) show(current - 1, 'prev');
    }
  }

  function start() {
    if (overlay) return;
    previousFocus = document.activeElement;
    swipeUsed = false;
    build();
    document.addEventListener('keydown', onKey);
    var next = overlay.querySelector('[data-et="next"]');
    if (next) next.focus({ preventScroll: true });
  }

  function hasSeen() {
    try { return localStorage.getItem(KEY) === '1'; } catch (_) { return true; }
  }

  function afterSplash() {
    if (!hasSeen()) start();
  }

  window.EscapeTour = Object.freeze({
    start: start,
    afterSplash: afterSplash,
    close: close,
    skip: finish,
    isOpen: function () { return !!overlay; }
  });

  /* ---------- Startup Splash Handoff (preserved from Escape 2.0) ---------- */
  var splash = document.getElementById('splash');
  if (splash) {
    var finished = false;
    var reduce = isReducedMotion();

    var finishSplash = function (startTour) {
      if (finished) return;
      finished = true;
      splash.classList.add('is-leaving');
      var done = function () {
        splash.hidden = true;
        if (startTour !== false) afterSplash();
      };
      if (reduce) done();
      else setTimeout(done, 480);
    };

    window.EscapeSplash = { hide: function () { finishSplash(false); } };
    if (window.EscapeEvents) {
      window.EscapeEvents.on('triggerRequested', function () { finishSplash(false); });
      window.EscapeEvents.on('openChatPicker', function () { finishSplash(false); });
    }
    setTimeout(function () { finishSplash(true); }, reduce ? 500 : 2200);
  }
})();