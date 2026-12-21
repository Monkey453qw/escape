(function () {
  'use strict';

  if (window.EscapeTour) return;

  var KEY = 'escape_v2_tour_seen';
  var TOTAL = 6;
  var device = document.querySelector('.device');

  if (!device) return;

  var overlay = null;
  var current = 0;
  var previousFocus = null;

  var scenes = [
    {
      eyebrow: 'ESCAPE / VERSION 2.0',
      title: 'Your conversations.\nYour rules.',
      body: 'A little space to make conversations look exactly how you imagined them. No account. No audience. No unnecessary drama.',
      visual: '<div class="et-welcome-art">' +
        '<div class="et-art-orbit et-orbit-one"></div>' +
        '<div class="et-art-orbit et-orbit-two"></div>' +
        '<div class="et-art-core">E<span>*</span></div>' +
        '<div class="et-art-note">MAKE IT<br>YOURS.</div>' +
        '<div class="et-art-index">EST. OFFLINE</div>' +
        '</div>',
      next: 'Show me around'
    },
    {
      eyebrow: '01 / THE LOOK',
      title: 'Fifteen ways\nto say hello.',
      body: 'WhatsApp energy? Something more cinematic? Pick a chat style, change the mood and give every conversation its own personality.',
      visual: '<div class="et-style-grid">' +
        '<div class="skin-card et-style-feature"><div class="skin-glyph">o</div><b>WhatsApp</b><small>Familiar territory</small></div>' +
        '<div class="skin-card"><div class="skin-glyph">+</div><b>Minimal</b></div>' +
        '<div class="skin-card"><div class="skin-glyph">=</div><b>Classic</b></div>' +
        '<div class="skin-card"><div class="skin-glyph">◇</div><b>Modern</b></div>' +
        '<div class="skin-card"><div class="skin-glyph">~</div><b>Retro</b></div>' +
        '<div class="skin-card et-style-more"><b>+ 10</b><small>More personalities</small></div>' +
        '</div>' +
        '<div class="et-mini-caption"><span>15 STYLES</span><span>ONE CONVERSATION</span></div>',
      next: 'Next'
    },
    {
      eyebrow: '02 / THE EDITOR',
      title: 'Direct the whole\nconversation.',
      body: 'Add messages. Drop in images. Adjust chat details. Undo the questionable decisions. Redo the brilliant ones. You are the director here.',
      visual: '<div class="et-editor">' +
        '<div class="et-editor-top"><span>CONVERSATION / EDIT</span><span>...</span></div>' +
        '<div class="et-chat-preview">' +
        '<div class="wa-bubble them">Are we still on?</div>' +
        '<div class="wa-bubble me">Absolutely. Obviously.</div>' +
        '<div class="wa-bubble them">That is suspiciously confident.</div>' +
        '</div>' +
        '<div class="et-editor-actions">' +
        '<div class="et-action"><span>+</span><b>Add message</b></div>' +
        '<div class="et-action"><span>▧</span><b>Add image</b></div>' +
        '<div class="et-action"><span>i</span><b>Chat details</b></div>' +
        '</div>' +
        '<div class="et-editor-bottom"><span>UNDO</span><span>REDO</span><strong>EXPORT</strong></div>' +
        '</div>',
      next: 'Next'
    },
    {
      eyebrow: '03 / CALL TIME',
      title: 'A call worth\nsetting up.',
      body: 'Build an incoming call scene, choose the details and let the countdown do its thing. Call presets keep your favourite setups close.',
      visual: '<div class="et-call-stage">' +
        '<div class="et-call-label">INCOMING CALL</div>' +
        '<div class="et-call-avatar">?</div>' +
        '<div class="et-call-name">Someone Important</div>' +
        '<div class="et-call-sub">is calling...</div>' +
        '<div class="et-call-controls">' +
        '<div class="et-call-control et-call-reject">x</div>' +
        '<div class="et-call-control et-call-accept">✓</div>' +
        '</div>' +
        '<div class="et-call-foot">YOUR SCENE. YOUR TIMING.</div>' +
        '</div>' +
        '<div class="et-preset-line"><span class="chip">CALL PRESETS</span><span class="mini-chip">SAVE A SETUP</span></div>',
      next: 'Next'
    },
    {
      eyebrow: '04 / THE FINISH',
      title: 'Make it.\nTake it. Export it.',
      body: 'When everything looks right, export your creation. Your work should leave the editor looking exactly as good as it did inside it.',
      visual: '<div class="et-export-stage">' +
        '<div class="et-export-paper">' +
        '<div class="et-export-head"><span>ESCAPE</span><span>FINAL / 01</span></div>' +
        '<div class="et-export-chat">' +
        '<div class="wa-bubble them">This looks real.</div>' +
        '<div class="wa-bubble me">That is the idea.</div>' +
        '</div>' +
        '<div class="et-export-foot">CONVERSATION / COMPLETE</div>' +
        '</div>' +
        '<div class="et-export-stamp">READY<br>TO GO</div>' +
        '</div>' +
        '<div class="et-export-options"><span class="f-chip">PNG</span><span class="f-chip">JPEG</span><span class="f-chip">WEBP</span></div>',
      next: 'Next'
    },
    {
      eyebrow: '05 / YOUR SPACE',
      title: 'Private by nature.\nYours by design.',
      body: 'Escape works offline. Your creations stay on your device. No account to create, no server to impress. Just open the app and get making.',
      visual: '<div class="et-private-stage">' +
        '<div class="et-private-mark">e<span>*</span></div>' +
        '<div class="et-private-rule"></div>' +
        '<div class="et-private-stats">' +
        '<div><b>OFFLINE</b><small>Works on your device</small></div>' +
        '<div><b>LOCAL</b><small>Your creations stay here</small></div>' +
        '<div><b>YOURS</b><small>Your creative control</small></div>' +
        '</div>' +
        '<div class="et-private-foot">NO ACCOUNT. NO CLOUD. NO FUSS.</div>' +
        '</div>',
      next: 'Start exploring'
    }
  ];

  function el(tag, className, content) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function build() {
    overlay = el('section', 'et-tour');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Escape quick tour');

    overlay.innerHTML =
      '<div class="et-frame">' +
      '<header class="et-header">' +
      '<div class="et-brand"><span>E</span> ESCAPE <i>02</i></div>' +
      '<button class="et-skip" type="button" data-et="skip">SKIP TOUR <span>↗</span></button>' +
      '</header>' +
      '<main class="et-main" aria-live="polite">' +
      '<div class="et-copy">' +
      '<div class="et-eyebrow"></div>' +
      '<h2 class="et-title"></h2>' +
      '<p class="et-body"></p>' +
      '</div>' +
      '<div class="et-visual"></div>' +
      '</main>' +
      '<footer class="et-footer">' +
      '<div class="et-progress">' +
      '<span class="et-count">01 / 06</span>' +
      '<div class="et-track" role="progressbar" aria-label="Tour progress" aria-valuemin="1" aria-valuemax="6" aria-valuenow="1"><span></span></div>' +
      '<div class="et-dots"></div>' +
      '</div>' +
      '<div class="et-controls">' +
      '<button class="et-back" type="button" data-et="back" aria-label="Previous scene">←</button>' +
      '<button class="et-next" type="button" data-et="next"></button>' +
      '</div>' +
      '</footer>' +
      '</div>';

    device.appendChild(overlay);

    overlay.addEventListener('click', function (e) {
      var action = e.target.closest('[data-et]');
      if (!action) return;
      var act = action.getAttribute('data-et');
      if (act === 'skip') finish();
      else if (act === 'back') show(current - 1);
      else if (act === 'next') {
        if (current === TOTAL - 1) finish();
        else show(current + 1);
      }
    });

    show(0);
  }

  function show(index) {
    current = Math.max(0, Math.min(TOTAL - 1, index));
    var scene = scenes[current];
    var main = overlay.querySelector('.et-main');

    main.classList.remove('et-enter');
    void main.offsetWidth;

    overlay.querySelector('.et-eyebrow').textContent = scene.eyebrow;
    overlay.querySelector('.et-title').textContent = scene.title;
    overlay.querySelector('.et-body').textContent = scene.body;
    overlay.querySelector('.et-visual').innerHTML = scene.visual;

    var count = String(current + 1);
    if (count.length < 2) count = '0' + count;
    overlay.querySelector('.et-count').textContent = count + ' / 06';

    var progress = overlay.querySelector('.et-track');
    progress.setAttribute('aria-valuenow', String(current + 1));
    progress.firstElementChild.style.width = ((current + 1) / TOTAL * 100) + '%';

    overlay.querySelector('.et-dots').innerHTML = scenes.map(function (_, i) {
      return '<span class="' + (i === current ? 'active' : '') + '"></span>';
    }).join('');

    overlay.querySelector('[data-et="back"]').disabled = current === 0;

    var next = overlay.querySelector('[data-et="next"]');
    next.textContent = scene.next;
    next.classList.toggle('et-finish', current === TOTAL - 1);

    main.classList.add('et-enter');
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.removeEventListener('keydown', onKey);
    if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function finish() {
    try { localStorage.setItem(KEY, '1'); } catch (_) {}
    close();
  }

  function onKey(e) {
    if (!overlay) return;
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (current === TOTAL - 1) finish(); else show(current + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
  }

  function start() {
    if (overlay) return;
    previousFocus = document.activeElement;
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

  /* ---------- Startup splash ---------- */
  var splash = document.getElementById('splash');
  if (splash) {
    var finished = false;
    var reduce = false;
    try {
      reduce = document.documentElement.classList.contains('reduce-motion') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {}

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
