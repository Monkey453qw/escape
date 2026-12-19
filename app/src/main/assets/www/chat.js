(function () {
  'use strict';
  var A = window.ESCAPE_ASSETS || {};
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(id) { return document.getElementById(id); }
  function uid(p) { return (p || 'm') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function asset(ref) {
    if (!ref) return '';
    if (ref.indexOf('asset:') === 0) return A[ref.slice(6)] || '';
    if (ref.indexOf('media:') === 0) return 'https://escape.local/media/' + ref.slice(6);
    return '';
  }
  function mediaUrl(ref) { return asset(ref); }
  var EN = window.EN || { available: function () { return false; }, req: function () { return { ok: false }; }, raw: function () { return { ok: false }; } };
  function E() { return window.__esc || {}; }
  var editState = null;

  var SKINS = {
    whatsapp: { name: 'WhatsApp', group: 'apps', tint: '#25D366', dark: '#075E54' },
    instagram: { name: 'Instagram DM', group: 'apps', tint: '#E1306C', dark: '#833AB4' },
    messenger: { name: 'Messenger', group: 'apps', tint: '#0084FF', dark: '#006AFF' },
    reddit: { name: 'Reddit chat', group: 'apps', tint: '#FF4500', dark: '#D93A00' },
    telegram: { name: 'Telegram', group: 'apps', tint: '#2AABEE', dark: '#229ED9' },
    imessage: { name: 'iMessage', group: 'apps', tint: '#34C759', dark: '#0B84FE' },
    android_sms: { name: 'Android SMS', group: 'apps', tint: '#3B7DFF', dark: '#1B5FD1' },
    iphone_sms: { name: 'iPhone SMS', group: 'apps', tint: '#34C759', dark: '#1E9E45' },
    discord: { name: 'Discord', group: 'apps', tint: '#5865F2', dark: '#4752C4' },
    snapchat: { name: 'Snapchat', group: 'apps', tint: '#FFD400', dark: '#E9B500' },
    chatgpt: { name: 'ChatGPT', group: 'ai', tint: '#10A37F', dark: '#0E8A6C' },
    claude: { name: 'Claude', group: 'ai', tint: '#D97757', dark: '#C4633F' },
    gemini: { name: 'Gemini', group: 'ai', tint: '#4A8CFF', dark: '#8E6BF5' },
    grok: { name: 'Grok', group: 'ai', tint: '#111111', dark: '#333333' },
    perplexity: { name: 'Perplexity', group: 'ai', tint: '#1FB8CD', dark: '#128A9B' }
  };
  var SKIN_ORDER = ['whatsapp', 'instagram', 'messenger', 'reddit', 'telegram', 'imessage', 'android_sms', 'iphone_sms', 'discord', 'snapchat', 'chatgpt', 'claude', 'gemini', 'grok', 'perplexity'];
  var AI_TEXT = 'Here are three diplomatic options depending on how bold you are feeling:\n\n1. **Async-first:** "To save everyone 30 minutes, I put the decisions in a quick doc — reply if anything looks off."\n2. **Calendar-friendly:** "Looks like we can wrap this up in Slack and give everyone their afternoon back."\n3. **Short & direct:** "Happy to handle this over email unless we need a live call."';
  var AI_PROMPT = "Give me 3 polite ways to say 'this meeting could have been an email.'";
  var COVER_CONVO = [
    { from: 'them', kind: 'text', text: 'be honest, does this work as the cover shot?', time: '9:41' },
    { from: 'me', kind: 'image', image: 'asset:cover', time: '9:41' },
    { from: 'them', kind: 'text', text: "100% that one. don't overthink it.", time: '9:41', reactions: [{ e: '❤️', n: 1 }] },
    { from: 'me', kind: 'text', text: 'posting before I change my mind', time: '9:41' }
  ];
  function withIds(list) { return list.map(function (m) { m.id = m.id || uid(); return m; }); }
  function defaultPlatform(skin) { return (skin === 'android_sms') ? 'android' : 'ios'; }
  var MONTHS_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var WEEK_LONG = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var WEEK_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  function todayISO() { var n = new Date(); return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); }
  function chatDate(p) {
    var s = p && p.chatDate;
    if (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)) {
      var a = s.split('-');
      var d = new Date(+a[0], +a[1] - 1, +a[2]);
      if (!isNaN(d.getTime())) return d;
    }
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function dateFmtSetting() { return (window.__esc && E().getVal) ? E().getVal('dateFormat') : 'Device default'; }
  function numericDate(d, fmt) {
    var dd = ('0' + d.getDate()).slice(-2), mm = ('0' + (d.getMonth() + 1)).slice(-2);
    if (fmt === 'DD-MM-YYYY') return dd + '-' + mm + '-' + d.getFullYear();
    if (fmt === 'MM-DD-YYYY') return mm + '-' + dd + '-' + d.getFullYear();
    return '';
  }
  function dayText(p, mode) {
    var d = chatDate(p);
    var isToday = sameDay(d, new Date());
    if (isToday) {
      if (mode === 'ig' || mode === 'ms') return '9:41 AM';
      if (mode === 'iph') return 'TODAY 9:38 AM';
      if (mode === 'im') return 'Today 9:41 AM';
    }
    var num = numericDate(d, dateFmtSetting());
    if (num) {
      if (mode === 'iph') return num + ' 9:38 AM';
      if (mode === 'im') return num + ' 9:41 AM';
      return num;
    }
    if (isToday) return 'Today';
    var long = MONTHS_LONG[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    if (mode === 'wa' || mode === 'tg') return long;
    if (mode === 'rd') return WEEK_LONG[d.getDay()] + ', ' + long;
    if (mode === 'dc' || mode === 'sc') return long.toUpperCase();
    if (mode === 'and') return WEEK_SHORT[d.getDay()] + ', ' + MONTHS_SHORT[d.getMonth()] + ' ' + d.getDate();
    if (mode === 'ig' || mode === 'ms') return long;
    if (mode === 'iph') return long.toUpperCase() + ' 9:38 AM';
    if (mode === 'im') return long + ' 9:41 AM';
    return long;
  }
  function backD(p) { return (p && p.platform === 'android') ? 'M19 12H5m6-6-6 6 6 6' : 'm14.5 6-6 6 6 6'; }

  var SB_AND = '<div class="cs-status cs-status-and"><span class="cs-clock">9:41</span><span class="cs-stat">' +
    '<svg viewBox="0 0 14 12" aria-hidden="true"><path d="M1 11V8h2v3H1Zm4 0V5.5h2V11H5Zm4 0V3h2v8H9Z" fill="currentColor"/></svg>' +
    '<svg viewBox="0 0 16 12" aria-hidden="true"><path d="M8 11.2 5.9 9a3 3 0 0 1 4.2 0L8 11.2Zm0-4a5.6 5.6 0 0 0-4 1.6L2.6 7.4a8 8 0 0 1 10.8 0L12 8.8a5.6 5.6 0 0 0-4-1.6Zm0-4a8.6 8.6 0 0 0-6.1 2.5L.4 4.3a11 11 0 0 1 15.2 0l-1.5 1.4A8.6 8.6 0 0 0 8 3.2Z" fill="currentColor"/></svg>' +
    '<svg viewBox="0 0 10 14" aria-hidden="true"><rect x="1" y="1" width="8" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2.8" y="5" width="4.4" height="6.2" rx="1" fill="currentColor"/></svg>' +
    '</span></div>';
  function defaultChat(skin) {
    var p = { id: uid('p'), kind: 'chat', skin: skin, title: 'New chat', meName: 'Me', messages: [], updatedAt: Date.now(), created: true, appearance: { theme: 'light', bg: 'default', bgImage: '', bgDim: 25, bgBlur: 0 }, platform: defaultPlatform(skin) };
    if (skin === 'whatsapp') {
      p.title = 'Late night chat';
      p.contact = { name: 'Maya Rivera', sub: '', avatar: 'asset:maya' };
      p.messages = [
        { from: 'them', kind: 'text', text: 'Did it work?', time: '9:41' },
        { from: 'me', kind: 'text', text: 'Wait it actually worked!', time: '9:41' },
        { from: 'me', kind: 'image', image: 'asset:cover', time: '9:41' }
      ];
    } else if (skin === 'iphone_sms') {
      p.title = 'Dinner tonight';
      p.contact = { name: 'Mom', sub: '', avatar: '' };
      p.messages = [
        { from: 'them', kind: 'text', text: 'Hey, are you free tonight?', time: '9:38' },
        { from: 'me', kind: 'text', text: 'Yeah! What time?', time: '9:42' },
        { from: 'them', kind: 'text', text: 'Around 8? I made reservations at that ramen place.', time: '9:43' }
      ];
    } else if (skin === 'messenger') {
      p.title = 'Brunch plan';
      p.contact = { name: 'Mom', sub: 'Active now', avatar: 'asset:mom' };
      p.messages = [
        { from: 'them', kind: 'text', text: 'Your aunt thinks brunch is at 10. It is 11.', time: '9:41' },
        { from: 'me', kind: 'text', text: 'Please intercept before she leaves.', time: '9:41' },
        { from: 'me', kind: 'image', image: 'asset:cover', time: '9:41' },
        { from: 'them', kind: 'text', text: 'Too late. She already set the table.', time: '9:41' },
        { from: 'me', kind: 'text', text: 'Emergency upgraded.', time: '9:41', reactions: [{ e: '😂', n: 1 }] }
      ];
    } else if (skin === 'discord') {
      p.title = 'Server talk';
      p.contact = { name: 'Noa', sub: '', avatar: 'asset:noa' };
      p.messages = withIds(JSON.parse(JSON.stringify(COVER_CONVO)));
    } else if (skin === 'telegram') {
      p.title = 'Cover shot';
      p.contact = { name: 'Noa', sub: 'Active now', avatar: 'asset:noa' };
      p.messages = withIds([
        { from: 'them', kind: 'text', text: 'did you pick the one from the cafe?', time: '9:38' },
        { from: 'me', kind: 'text', text: 'the light was so good in that corner', time: '9:39' },
        { from: 'them', kind: 'text', text: 'be honest, does this work as the cover shot?', time: '9:40' },
        { from: 'me', kind: 'image', image: 'asset:cover', time: '9:41' },
        { from: 'them', kind: 'text', text: '100% that one. don\'t overthink it.', time: '9:41', reactions: [{ e: '\u2764\ufe0f', n: 1 }] },
        { from: 'me', kind: 'text', text: 'posting before I change my mind', time: '9:41' }
      ]);
    } else if (skin === 'chatgpt' || skin === 'claude' || skin === 'gemini' || skin === 'grok' || skin === 'perplexity') {
      p.title = 'Meeting email';
      var names = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini 3.5 Flash', grok: 'Grok 4.5', perplexity: 'Sonar' };
      p.contact = { name: names[skin], sub: '', avatar: '' };
      p.messages = [
        { from: 'me', kind: 'text', text: AI_PROMPT, time: '9:41' },
        { from: 'them', kind: 'text', text: (skin === 'perplexity' ? 'Here are three diplomatic options depending on how bold you are feeling [1]:\n\n1. **Async-first:** "To save everyone 30 minutes, I put the decisions in a quick doc. Reply if anything looks off." [2]\n2. **Calendar-friendly:** "Looks like we can wrap this up in Slack and give everyone their afternoon back."\n3. **Short & direct:** "Happy to handle this over email unless we need a live call."' : AI_TEXT), time: '9:41' }
      ];
    } else {
      p.title = (skin === 'instagram' || skin === 'snapchat' || skin === 'telegram' || skin === 'imessage' || skin === 'reddit' || skin === 'android_sms') ? 'Cover shot' : 'New chat';
      p.contact = { name: 'Noa', sub: 'Active now', avatar: 'asset:noa' };
      p.messages = withIds(JSON.parse(JSON.stringify(COVER_CONVO)));
    }
    p.messages.forEach(function (m) { if (!m.id) m.id = uid(); });
    return p;
  }

  function seedProjects() {
    var now = Date.now();
    var defs = [
      ['instagram', 'Cover shot', 12 * 60 * 1000],
      ['whatsapp', 'Late night chat', 2 * 3600 * 1000],
      ['discord', 'Server talk', 26 * 3600 * 1000],
      ['chatgpt', 'Homework help', 2 * 86400 * 1000]
    ];
    return defs.map(function (d) {
      var p = defaultChat(d[0]);
      p.title = d[1];
      if (d[0] === 'chatgpt') {
        p.title = 'Homework help';
        p.messages[0].text = 'Explain step 3 in my homework.';
        p.messages[1].text = 'Step 3: divide both sides by 2.\n\nYou get **x = 9**. Check it by putting 9 back into the first line.';
      }
      p.updatedAt = now - d[2];
      p.seed = true;
      return p;
    });
  }

  var PROJ_KEY = 'escape.projects.v2';
  var PRESET_KEY = 'escape.presets.v2';
  var isNative = EN.available();

  function normalizeProject(p) {
    if (!p || typeof p !== 'object') return null;
    if (!p.appearance) p.appearance = { theme: 'light', bg: 'default', bgImage: '', bgDim: 25, bgBlur: 0 };
    if (!p.chatDate) p.chatDate = todayISO();
    if (!p.platform) p.platform = defaultPlatform(p.skin);
    if (!p.contact) p.contact = { name: 'Chat', sub: '', avatar: '' };
    if (!Array.isArray(p.messages)) p.messages = [];
    p.messages.forEach(function (m) { if (!m.id) m.id = uid(); m.reactions = m.reactions || []; });
    if (!Array.isArray(p.members)) p.members = Array.isArray(p.groupMembers) ? p.groupMembers.slice() : [];
    p.groupMembers = p.members.slice();
    p.isGroup = !!p.isGroup || p.members.length > 0;
    return p;
  }

  var projects = [];
  if (isNative) {
    var listRes = EN.raw('projectsList');
    if (listRes.ok && Array.isArray(listRes.projects)) projects = listRes.projects.map(normalizeProject).filter(Boolean);
  } else {
    try { projects = JSON.parse(localStorage.getItem(PROJ_KEY) || 'null'); } catch (e) { projects = null; }
    if (!Array.isArray(projects)) projects = [];
    projects = projects.map(normalizeProject).filter(Boolean);
  }
  var seededNow = false;
  if (!projects.length) {
    projects = seedProjects().map(normalizeProject);
    seededNow = true;
  }

  var saveTimer = null;
  var dirtyIds = {};

  function saveProjectNow(p) {
    if (!p) return true;
    if (isNative) {
      var r = EN.req('projectSave', p);
      if (!r.ok) {
        if (window.console) console.warn('Escape save:', r.message || r.error);
        return false;
      }
      if (r.updatedAt) p.updatedAt = r.updatedAt;
      delete dirtyIds[p.id];
      return true;
    }
    return true;
  }

  function flushProjects() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (!isNative) {
      try { localStorage.setItem(PROJ_KEY, JSON.stringify(projects)); } catch (e) {}
      return;
    }
    Object.keys(dirtyIds).forEach(function (id) {
      var p = getProject(id);
      if (p) saveProjectNow(p); else delete dirtyIds[id];
    });
  }

  function saveProjects(force) {
    if (!force && E().getVal && E().getVal('autosave') === false) { editorDirty = true; return; }
    if (isNative) {
      projects.forEach(function (p) { dirtyIds[p.id] = true; });
      if (force) flushProjects();
      else {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(flushProjects, 250);
      }
      return;
    }
    try { localStorage.setItem(PROJ_KEY, JSON.stringify(projects)); } catch (e) {
      try { localStorage.setItem(PROJ_KEY, JSON.stringify(projects.map(function (p) { p.seed = false; return p; }))); } catch (e2) {}
    }
  }

  function getProject(id) { return projects.filter(function (p) { return p.id === id; })[0]; }
  function touch(p) { p.updatedAt = Date.now(); }

  function loadPresets() {
    var raw = null;
    if (isNative) {
      var r = EN.raw('presetsLoad');
      if (r.ok && Array.isArray(r.presets)) raw = r.presets;
      if (!raw || !raw.length) {
        raw = [
          { id: 'c1', name: 'Mom', number: '+919800000210', sec: 10, photo: '' },
          { id: 'c2', name: 'Boss', number: '+919000000418', sec: 20, photo: '' },
          { id: 'c3', name: 'Friend', number: '+919900000037', sec: 5, photo: '' }
        ];
        EN.req('presetsSave', raw);
      }
    } else {
      try { raw = JSON.parse(localStorage.getItem(PRESET_KEY) || 'null'); } catch (e) { raw = null; }
      if (!Array.isArray(raw) || !raw.length) {
        raw = [
          { id: 'c1', name: 'Mom', number: '+919800000210', sec: 10, photo: '' },
          { id: 'c2', name: 'Boss', number: '+919000000418', sec: 20, photo: '' },
          { id: 'c3', name: 'Friend', number: '+919900000037', sec: 5, photo: '' }
        ];
      }
    }
    return raw.map(function (pr) { pr.photo = pr.photo || ''; if (!pr.number) pr.number = ''; return pr; });
  }
  var presets = loadPresets();
  function savePresets() {
    if (isNative) {
      var r = EN.req('presetsSave', presets);
      if (!r.ok) { if (E().toast) E().toast(r.message || 'Could not save presets'); return false; }
      return true;
    }
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(presets)); } catch (e) {}
    return true;
  }

  function reloadProjectsFromNative() {
    if (!isNative) return;
    var r = EN.raw('projectsList');
    if (r.ok && Array.isArray(r.projects)) {
      projects = r.projects.map(normalizeProject).filter(Boolean);
      dirtyIds = {};
    }
    presets = loadPresets();
  }

  /* ---------- Undo / redo (editor session only) ---------- */
  var undoStack = [];
  var redoStack = [];
  var editorDirty = false;
  var HISTORY_LIMIT = 50;
  function snapshotProject(p) {
    var copy = JSON.parse(JSON.stringify(p));
    delete copy.__dirty;
    return copy;
  }
  function pushUndoSnapshot(snap) {
    if (!snap) return;
    undoStack.push({ id: snap.id, data: JSON.stringify(snap) });
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    redoStack = [];
    if (window.EscapeUI) window.EscapeUI.updateUndoButtons();
  }
  function pushUndo(p) { pushUndoSnapshot(snapshotProject(p)); }
  function clearHistory() {
    undoStack = []; redoStack = [];
    if (window.EscapeUI) window.EscapeUI.updateUndoButtons();
  }
  function restoreSnapshot(snap) {
    var p = getProject(snap.id);
    if (!p) return false;
    var restored = normalizeProject(JSON.parse(snap.data));
    Object.keys(p).forEach(function (k) { if (!(k in restored)) delete p[k]; });
    Object.keys(restored).forEach(function (k) { p[k] = restored[k]; });
    touch(p);
    saveProjects(true);
    return true;
  }
  function undoAction() {
    if (editState && window.EscapeUI && window.EscapeUI.cancelInlineEdit) window.EscapeUI.cancelInlineEdit(true);
    if (!undoStack.length) { if (E().toast) E().toast('Nothing to undo'); return; }
    var cur = getProject(window.EscapeUI && window.EscapeUI.currentId);
    var snap = undoStack.pop();
    var target = getProject(snap.id);
    if (!target) { if (E().toast) E().toast('Nothing to undo'); return; }
    if (cur) redoStack.push({ id: cur.id, data: JSON.stringify(snapshotProject(cur)) });
    restoreSnapshot(snap);
    if (window.EscapeUI) {
      if (window.EscapeUI.currentId !== snap.id) window.EscapeUI.openEditor(snap.id);
      else { window.EscapeUI.renderEditor(); window.EscapeUI.renderRecent(); window.EscapeUI.renderChats(); }
      window.EscapeUI.updateUndoButtons();
    }
    if (E().toast) E().toast('Undone');
  }
  function redoAction() {
    if (editState && window.EscapeUI && window.EscapeUI.cancelInlineEdit) window.EscapeUI.cancelInlineEdit(true);
    if (!redoStack.length) { if (E().toast) E().toast('Nothing to redo'); return; }
    var cur = getProject(window.EscapeUI && window.EscapeUI.currentId);
    var snap = redoStack.pop();
    var target = getProject(snap.id);
    if (!target) { if (E().toast) E().toast('Nothing to redo'); return; }
    if (cur) undoStack.push({ id: cur.id, data: JSON.stringify(snapshotProject(cur)) });
    restoreSnapshot(snap);
    if (window.EscapeUI) {
      if (window.EscapeUI.currentId !== snap.id) window.EscapeUI.openEditor(snap.id);
      else { window.EscapeUI.renderEditor(); window.EscapeUI.renderRecent(); window.EscapeUI.renderChats(); }
      window.EscapeUI.updateUndoButtons();
    }
    if (E().toast) E().toast('Redone');
  }

  function relTime(ts) {
    var diff = Date.now() - ts;
    if (diff < 60000) return 'Just now';
    var mins = Math.floor(diff / 60000);
    if (mins < 60) return mins + ' min ago';
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? ' hour ago' : ' hours ago');
    var days = Math.floor(hrs / 24);
    if (days === 1) return 'Yesterday';
    return days + ' days ago';
  }

  var IC = {
    mic: '<svg class="ic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    cam: '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="6.5" width="12" height="11" rx="3"/><path d="m15 10.5 5-3v9l-5-3"/></svg>',
    phone: '<svg class="ic" viewBox="0 0 24 24"><path d="M6.6 3.8 9 3.4c.7-.1 1.3.3 1.5 1l1 3.1c.2.6 0 1.2-.5 1.6L9.6 10c1 2 2.4 3.4 4.4 4.4l.9-1.4c.4-.5 1-.7 1.6-.5l3.1 1c.7.2 1.1.8 1 1.5l-.4 2.4c-.1.7-.7 1.2-1.4 1.2C10.4 18.6 4.4 12.6 4.4 4.2c0-.2.1-.4.2-.4Z"/></svg>',
    search: '<svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.2"/><path d="m16 16 4 4"/></svg>',
    dots: '<svg class="ic fill" viewBox="0 0 24 24"><circle cx="12" cy="5.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/></svg>',
    plus: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    image: '<svg class="ic" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="8.6" cy="9.8" r="1.4"/><path d="m4 16.5 4.6-4.3 3.2 3 3-2.6 4.7 4.1"/></svg>',
    smile: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/><path d="M8.5 14.2c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3"/></svg>',
    send: '<svg class="ic fill" viewBox="0 0 24 24"><path d="M3.5 11.6 20 4.5l-4.2 15-4.4-5.6-7.9-2.3Zm7.9 2.4 4-6.6"/></svg>',
    info: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 10.6v6M12 7.4v.5"/></svg>',
    lock: '<svg class="ic" viewBox="0 0 24 24"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
    edit: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20h4l11-11-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
    menu: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
    share: '<svg class="ic" viewBox="0 0 24 24"><circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="6" r="2.4"/><circle cx="17.5" cy="18" r="2.4"/><path d="m8.2 10.9 7.2-3.8M8.2 13.1l7.2 3.8"/></svg>',
    copy: '<svg class="ic" viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4H6.5A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
    up: '<svg class="ic" viewBox="0 0 24 24"><path d="M7 11v9H4.5v-9H7Zm0 0 4-7c1.5 0 2.3 1 2 2.6L12.5 10h5.2c1.4 0 2.4 1.3 2 2.7l-1.4 5.4c-.3 1.1-1.3 1.9-2.4 1.9H7"/></svg>',
    down: '<svg class="ic" viewBox="0 0 24 24"><path d="M17 13V4h2.5v9H17Zm0 0-4 7c-1.5 0-2.3-1-2-2.6l.5-3.4H6.3c-1.4 0-2.4-1.3-2-2.7l1.4-5.4C6 4.8 7 4 8.1 4H17"/></svg>',
    regen: '<svg class="ic" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>',
    speaker: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/></svg>',
    bulb: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2h5c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5Z"/></svg>',
    gift: '<svg class="ic" viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="4"/><path d="M6 13v7h12v-7M12 9v11M12 9c-3 0-4.5-1-4.5-2.5S9 4.5 10 5.4c1.3 1 2 3.6 2 3.6Zm0 0c3 0 4.5-1 4.5-2.5S15 4.5 14 5.4c-1.3 1-2 3.6-2 3.6Z"/></svg>',
    clip: '<svg class="ic" viewBox="0 0 24 24"><path d="m19 11-7.8 7.8a5 5 0 0 1-7-7L12.4 3.6a3.4 3.4 0 0 1 4.8 4.8l-8 8a1.8 1.8 0 0 1-2.6-2.6l7.2-7.2"/></svg>',
    globe: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6"/><path d="M3.6 12h16.8M12 3.4c2.6 2.5 3.9 5.4 3.9 8.6s-1.3 6.1-3.9 8.6c-2.6-2.5-3.9-5.4-3.9-8.6S9.4 5.9 12 3.4Z"/></svg>',
    gear: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/></svg>',
    gif: '<svg class="ic" viewBox="0 0 34 22"><rect x="3" y="3" width="28" height="16" rx="8"/><text x="17" y="14.7" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" stroke="none" font-family="Arial, sans-serif">GIF</text></svg>',
    voice: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 10v4M8.5 7v10M12 4.5v15M15.5 7v10M19 10v4"/></svg>',
    arrowOpen: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 5.5 20 12 4 18.5l2.4-6.5L4 5.5Z"/></svg>',
    lockSmall: '<svg class="ic" viewBox="0 0 24 24"><rect x="6" y="10.5" width="12" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
    sticker: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 4.5h14a2 2 0 0 1 2 2v7.5l-5.5 5.5H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"/><path d="M15.5 19.5v-4a1.5 1.5 0 0 1 1.5-1.5h4"/><circle cx="8.6" cy="10" r=".8" fill="currentColor" stroke="none"/><circle cx="14.4" cy="10" r=".8" fill="currentColor" stroke="none"/><path d="M8.3 13.1c.8 1.2 1.8 1.8 2.9 1.8s2.1-.6 2.9-1.8"/></svg>',
    camFilled: '<svg class="ic" viewBox="0 0 24 24" fill="#fff" stroke="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M9.1 4.6a2 2 0 0 1 1.6-.8h2.6a2 2 0 0 1 1.6.8l.9 1.2h1.9A3.3 3.3 0 0 1 21 9.1v7.6a3.3 3.3 0 0 1-3.3 3.3H6.3A3.3 3.3 0 0 1 3 16.7V9.1a3.3 3.3 0 0 1 3.3-3.3h1.9l.9-1.2Zm2.9 4.1a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 0 0 0-8.2Zm0 2a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2Z"/></svg>',
  };
  var SB = '<div class="cs-status"><span class="cs-clock">9:41</span><span class="cs-stat">' +
    '<svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3.5" width="3" height="8.5" rx="1"/><rect x="15" y="1" width="3" height="11" rx="1"/></svg>' +
    '<svg viewBox="0 0 16 12" aria-hidden="true"><path d="M8 10.8 6.3 9.1a2.4 2.4 0 0 1 3.4 0L8 10.8Zm0-3.4a5 5 0 0 0-3.5 1.4L3.1 7.4a7 7 0 0 1 9.8 0l-1.4 1.4A5 5 0 0 0 8 7.4Zm0-3.6a8.5 8.5 0 0 0-6 2.5L.6 4.9a10.5 10.5 0 0 1 14.8 0L14 6.3a8.5 8.5 0 0 0-6-2.5Z"/></svg>' +
    '<svg viewBox="0 0 25 12" aria-hidden="true"><rect x=".5" y=".5" width="21" height="11" rx="3.2" fill="none" stroke="currentColor" stroke-opacity=".45"/><rect x="2" y="2" width="18" height="8" rx="2"/><rect x="23" y="4" width="1.6" height="4" rx=".8"/></svg>' +
    '</span></div>';

  function tm(m) {
    var t = m.time || '9:41';
    var f = (window.__esc && E().getVal) ? E().getVal('timeFormat') : 'Device default';
    if (f === '24-hour' || f === '12-hour') {
      var mt = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(t);
      if (mt) {
        var h = parseInt(mt[1], 10), min = mt[2], ap = mt[3] ? mt[3].toUpperCase() : '';
        if (h >= 1 && h <= 12) {
          if (f === '24-hour') {
            if (ap === 'PM' && h !== 12) h += 12;
            if (ap === 'AM' && h === 12) h = 0;
            t = (h < 10 ? '0' : '') + h + ':' + min;
          } else {
            var h12 = h % 12 || 12;
            var suffix = ap || (h >= 12 ? 'PM' : 'AM');
            t = h12 + ':' + min + ' ' + suffix;
          }
        }
      }
    }
    return t;
  }
  function nl(t) { return esc(t).replace(/\n/g, '<br>'); }
  /* Escape message styles: **bold**, *italic*, ~~strike~~, `code` and [label](https://link). */
  function fmtText(t) {
    var out = esc(t == null ? '' : t);
    out = out.replace(/`([^`\n]+)`/g, '<code class="msg-code">$1</code>');
    out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    out = out.replace(/~~(.+?)~~/g, '<del>$1</del>');
    out = out.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<span class="msg-link">$1</span>');
    return out.replace(/\n/g, '<br>');
  }
  function tickMark() {
    var st = (window.__esc && E().getVal) ? E().getVal('msgStatus') : 'Read';
    return st === 'Sent' ? '✓' : '✓✓';
  }
  function ticksHtml(m) {
    if (m.from !== 'me') return '';
    var st = m.ticks || ((window.__esc && E().getVal) ? E().getVal('msgStatus') : 'Read');
    if (st === 'Sent') return ' <i class="ticks">✓</i>';
    return ' <i class="ticks' + (st === 'Read' ? ' read' : '') + '">✓✓</i>';
  }
  function nameHtml(p) {
    var n = esc(p.contact.name);
    if (p.contact && p.contact.verified) n += ' <span class="verified-badge" aria-label="Verified"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2 14.6 4l3.2-.3 1 3.1 2.7 1.8-1.2 3 1.2 3-2.7 1.8-1 3.1-3.2-.3L12 21.8 9.4 20l-3.2.3-1-3.1-2.7-1.8 1.2-3-1.2-3 2.7-1.8 1-3.1 3.2.3L12 2.2Z" fill="#1d9bf0"/><path d="m8.2 12.2 2.5 2.5 5-5.2" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
    return n;
  }
  function inlineMd(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
  function inlineRich(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<span class="ai-link">$1</span>')
      .replace(/\[(\d+)\]/g, '<sup class="ai-cite">[$1]</sup>');
  }
  function aiHtml(text) {
    return String(text || '').split(/\n{2,}/).map(function (block) {
      var lines = block.split('\n');
      if (lines.length && lines.every(function (l) { return /^\d+\.\s/.test(l); })) {
        return '<ol class="ai-list">' + lines.map(function (l) { return '<li>' + inlineRich(l.replace(/^\d+\.\s+/, '')) + '</li>'; }).join('') + '</ol>';
      }
      if (lines.length && lines.every(function (l) { return /^[-*]\s/.test(l); })) {
        return '<ul class="ai-list">' + lines.map(function (l) { return '<li>' + inlineRich(l.replace(/^[-*]\s+/, '')) + '</li>'; }).join('') + '</ul>';
      }
      if (/^#{1,3}\s/.test(lines[0])) {
        var lvl = lines[0].match(/^#+/)[0].length;
        return '<p class="ai-h ai-h' + lvl + '">' + inlineRich(lines[0].replace(/^#+\s+/, '')) + '</p>' + (lines.length > 1 ? '<p>' + lines.slice(1).map(inlineRich).join('<br>') + '</p>' : '');
      }
      return '<p>' + lines.map(inlineRich).join('<br>') + '</p>';
    }).join('');
  }
  var GM_SPARK = '<svg class="gm-spark" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="gmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4285F4"/><stop offset=".5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs><path fill="url(#gmg)" d="M12 2.6c.9 5.3 3.2 7.6 8.5 8.5-5.3.9-7.6 3.2-8.5 8.5-.9-5.3-3.2-7.6-8.5-8.5 5.3-.9 7.6-3.2 8.5-8.5Z"/></svg>';
  var GM_G = '<span class="ai-g"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9Z"/></svg></span>';
  function avatar(c, cls) {
    var src = asset(c && c.avatar);
    var init = ((c && c.name) || '?').trim().charAt(0).toUpperCase() || '?';
    if (src) return '<span class="cs-av ' + (cls || '') + '"><img src="' + src + '" alt=""></span>';
    return '<span class="cs-av av-initials ' + (cls || '') + '">' + esc(init) + '</span>';
  }
  function react(m, cls) {
    if (!m.reactions || !m.reactions.length) return '';
    return '<span class="' + cls + '">' + m.reactions.map(function (r) { return esc(r.e) + (r.n > 1 ? ' ' + r.n : ''); }).join(' ') + '</span>';
  }

  function waHeader(p) {
    return '<div class="cs-head wa-head"><span class="wa-hbtn wa-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      avatar(p.contact, 'wa-av') +
      '<div class="wa-id"><strong>' + nameHtml(p) + '</strong><span>' + esc(p.contact.sub || '') + '</span></div>' +
      '<div class="wa-hacts">' + IC.cam + IC.phone + '</div></div>';
  }
  function waBody(p) {
    var h = '<div class="cs-body wa-body"><div class="wa-day">' + esc(dayText(p, 'wa')) + '</div>';
    p.messages.forEach(function (m, i) {
      if (m.from === 'system') { h += '<div class="wa-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      var prev = p.messages[i - 1], next = p.messages[i + 1];
      var prevSame = prev && prev.from === m.from && prev.kind !== 'system' && prev.kind !== 'sticker';
      var nextSame = next && next.from === m.from && next.kind !== 'system' && next.kind !== 'sticker';
      var grp = (prevSame ? ' has-prev' : '') + (nextSame ? ' has-next' : '');
      if (m.kind === 'image' && m.image) {
        h += '<div class="wa-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="wa-img"><img src="' + asset(m.image) + '" alt=""><span class="wa-img-t">' + esc(tm(m)) + ticksHtml(m) + '</span></div>' + react(m, 'wa-react') + '</div>';
        return;
      }
      if (m.kind === 'sticker') {
        h += '<div class="wa-row ' + m.from + ' wa-sticker-row" data-msg="' + m.id + '" role="button" tabindex="0"><span class="wa-sticker">' + esc(m.text || '😂') + '</span>' + react(m, 'wa-react') + '</div>';
        return;
      }
      var quote = (m.kind === 'reply' && m.replyText) ? '<div class="wa-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
      var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
      h += '<div class="wa-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="wa-bubble ' + m.from + grp + '">' + quote + glyph + fmtText(m.text) + '<span class="wa-t">' + esc(tm(m)) + ticksHtml(m) + '</span></div>' + react(m, 'wa-react') + '</div>';
    });
    return h + '</div>';
  }
  function waComposer(p) {
    if (p && p.platform === 'android') {
      return '<div class="cs-composer wa-comp wa-and"><div class="wa-input wa-and-input"><span class="wa-emoji">' + IC.smile + '</span><span class="wa-ph">Message</span><span class="wa-and-tools">' + IC.clip + IC.camFilled + '</span></div><span class="wa-icbtn wa-and-mic">' + IC.mic + '</span></div>';
    }
    return '<div class="cs-composer wa-comp wa-ios"><div class="wa-iosbar"><span class="wa-plus">' + IC.plus + '</span><span class="wa-ph">Message</span><span class="wa-tool">' + IC.sticker + '</span><span class="wa-tool">' + IC.cam + '</span></div><span class="wa-iosmic">' + IC.mic + '</span></div>';
  }

  function igHeader(p) {
    return '<div class="cs-head ig-head"><span class="ig-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      avatar(p.contact, 'ig-av') +
      '<div class="ig-id"><strong>' + nameHtml(p) + ' <svg class="ic ig-chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></strong><span>' + esc(p.contact.sub || 'Active now') + '</span></div>' +
      '<div class="ig-acts">' + IC.phone + IC.cam + '</div></div>' +
      '<div class="ig-intro"><strong>' + nameHtml(p) + '</strong><span>Instagram</span><button class="ig-profile">View Profile</button></div>';
  }
  function igBody(p) {
    var h = '<div class="cs-body ig-body"><div class="ig-date">' + esc(dayText(p, 'ig')) + '</div>';
    var lastMine = -1;
    p.messages.forEach(function (m, i) { if (m.from === 'me') lastMine = i; });
    p.messages.forEach(function (m, i) {
      if (m.from === 'system') { h += '<div class="ig-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      if (m.kind === 'image' && m.image) {
        h += '<div class="ig-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ig-img"><img src="' + asset(m.image) + '" alt=""></div>' + react(m, 'ig-react') + '</div>';
      } else if (m.kind === 'sticker') {
        h += '<div class="ig-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><span class="ig-sticker">' + esc(m.text || '😂') + '</span>' + react(m, 'ig-react') + '</div>';
      } else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="ig-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        h += '<div class="ig-row ' + m.from + (m.reactions && m.reactions.length ? ' has-react' : '') + '" data-msg="' + m.id + '" role="button" tabindex="0">' + (m.from === 'them' ? avatar(p.contact, 'ig-mini') : '') + '<div class="ig-bubble ' + m.from + '">' + quote + glyph + fmtText(m.text) + '</div>' + react(m, 'ig-react') + '</div>';
      }
      if (i === lastMine) h += '<div class="ig-seen">Seen</div>';
    });
    return h + '</div>';
  }
  function igComposer() {
    return '<div class="cs-composer ig-comp"><span class="ig-cam">' + IC.camFilled + '</span><div class="ig-input"><span>Message...</span><span class="ig-in-ic">' + IC.mic + IC.image + IC.sticker + '</span><span class="ig-addbtn">' + IC.plus + '</span></div></div>';
  }

  function msHeader(p) {
    return '<div class="cs-head ms-head"><span class="ms-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      avatar(p.contact, 'ms-av') +
      '<div class="ms-id"><strong>' + nameHtml(p) + '</strong><span>' + esc(p.contact.sub || 'Active now') + '</span></div>' +
      '<div class="ms-acts">' + IC.phone + IC.cam + IC.info + '</div></div>';
  }
  function msBody(p) {
    var h = '<div class="cs-body ms-body"><div class="ms-date">' + esc(dayText(p, 'ms')) + '</div>';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="ms-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      if (m.kind === 'image' && m.image) {
        h += '<div class="ms-row ' + m.from + ' ms-imgrow" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ms-img"><img src="' + asset(m.image) + '" alt=""></div>' + react(m, 'ms-react') + '</div>';
      } else if (m.kind === 'sticker') {
        h += '<div class="ms-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><span class="ms-sticker">' + esc(m.text || '😂') + '</span>' + react(m, 'ms-react') + '</div>';
      } else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="ms-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        h += '<div class="ms-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0">' + (m.from === 'them' ? avatar(p.contact, 'ms-mini') : '') + '<div class="ms-bwrap"><div class="ms-bubble ' + m.from + '">' + quote + glyph + fmtText(m.text) + '</div>' + react(m, 'ms-react') + '</div></div>';
      }
    });
    h += '<div class="ms-seenav">' + avatar(p.contact, 'ms-seen-av') + '</div>';
    return h + '</div>';
  }
  function msComposer() {
    return '<div class="cs-composer ms-comp"><span class="ms-cbtn ms-big">' + IC.plus + '</span><span class="ms-cbtn">' + IC.cam + '</span><span class="ms-cbtn">' + IC.image + '</span><span class="ms-cbtn">' + IC.mic + '</span><div class="ms-input"><span>Aa</span><span class="ms-in-smile">' + IC.smile + '</span></div><span class="ms-like">' + IC.up + '</span></div>';
  }

  function rdHeader(p) {
    return '<div class="cs-head rd-head"><span class="rd-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      '<span class="rd-avwrap">' + avatar(p.contact, 'rd-hav') + '<i class="rd-dot"></i></span>' +
      '<div class="rd-id"><strong>' + nameHtml(p) + '</strong><span>' + esc(p.contact.sub || 'Active now') + '</span></div>' +
      '<div class="rd-acts">' + IC.gear + '</div></div>';
  }
  function rdBody(p) {
    var h = '<div class="cs-body rd-body"><div class="rd-date"><i></i><span>' + esc(dayText(p, 'rd')) + '</span><i></i></div>';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="rd-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      var who = m.from === 'me' ? (p.meName || 'Me') : p.contact.name;
      var av = m.from === 'me' ? '<span class="cs-av rd-meav">' + esc((p.meName || 'Me').charAt(0).toUpperCase()) + '</span>' : '<span class="rd-avwrap">' + avatar(p.contact, 'rd-av') + '<i class="rd-dot"></i></span>';
      var content;
      if (m.kind === 'image' && m.image) content = '<div class="rd-img"><img src="' + asset(m.image) + '" alt=""></div>';
      else if (m.kind === 'sticker') content = '<div class="rd-sticker">' + esc(m.text || '😂') + '</div>';
      else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="rd-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        content = '<div class="rd-text">' + quote + glyph + fmtText(m.text) + '</div>';
      }
      h += '<div class="rd-row" data-msg="' + m.id + '" role="button" tabindex="0">' + av + '<div class="rd-main"><div class="rd-meta"><strong>' + esc(who) + '</strong><span>' + esc(tm(m)) + '</span></div>' + content + react(m, 'rd-react') + '</div></div>';
    });
    return h + '</div>';
  }
  function rdComposer() {
    return '<div class="cs-composer rd-comp"><div class="rd-input"><span>Message</span><span class="rd-in-ic">' + IC.image + IC.smile + IC.gif + '</span></div><span class="rd-send">' + IC.send + '</span></div>';
  }

  function tgHeader(p) {
    return '<div class="tg-top"><div class="cs-head tg-head">' +
      '<span class="tg-glass tg-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      '<div class="tg-title"><strong>' + nameHtml(p) + '</strong><span>' + esc(p.contact.sub || 'Active now') + '</span></div>' +
      '<span class="tg-avwrap">' + avatar(p.contact, 'tg-av') + '</span></div></div>';
  }
  function tgTime(m) { var t = tm(m); return /^\d:/.test(t) ? '0' + t : t; }
  function tgBody(p) {
    var h = '<div class="cs-body tg-body"><div class="tg-day">' + esc(dayText(p, 'tg')) + '</div>';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="tg-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      if (m.kind === 'image' && m.image) {
        h += '<div class="tg-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="tg-img"><img src="' + asset(m.image) + '" alt=""><span class="tg-img-t">' + esc(tgTime(m)) + ticksHtml(m) + '</span></div>' + react(m, 'tg-react') + '</div>';
      } else if (m.kind === 'sticker') {
        h += '<div class="tg-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><span class="tg-sticker">' + esc(m.text || '😂') + '</span>' + react(m, 'tg-react') + '</div>';
      } else {
        var prevT = p.messages[p.messages.indexOf(m) - 1], nextT = p.messages[p.messages.indexOf(m) + 1];
        var pSame = prevT && prevT.from === m.from && prevT.kind !== 'system' && prevT.kind !== 'image' && prevT.kind !== 'sticker';
        var nSame = nextT && nextT.from === m.from && nextT.kind !== 'system' && nextT.kind !== 'image' && nextT.kind !== 'sticker';
        var grpT = (pSame ? ' has-prev' : '') + (nSame ? ' has-next' : '');
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="tg-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        var foot = '<div class="tg-foot">' + react(m, 'tg-react') + '<span class="tg-t">' + esc(tgTime(m)) + ticksHtml(m) + '</span></div>';
        h += '<div class="tg-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="tg-bubble ' + m.from + grpT + (m.reactions && m.reactions.length ? ' has-react' : '') + '">' + quote + glyph + fmtText(m.text) + foot + '</div></div>';
      }
    });
    return h + '</div>';
  }
  function tgComposer() {
    return '<div class="cs-composer tg-comp"><span class="tg-glass tg-cbtn tg-clipbtn">' + IC.clip + '</span><div class="tg-input"><span>Message</span><span class="tg-in-ic">' + IC.sticker + '</span></div><span class="tg-glass tg-cbtn tg-mic">' + IC.mic + '</span></div>';
  }

  function imHeader(p) {
    return '<div class="cs-head im-head"><span class="im-round im-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      '<div class="im-center"><span class="im-avatar">' + avatar(p.contact, 'im-av') + '</span><span class="im-namepill">' + nameHtml(p) + ' <svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></span><span class="im-lock">' + IC.lock + '</span></div>' +
      '<span class="im-round im-video">' + IC.cam + '</span></div>';
  }
  function imBody(p) {
    var h = '<div class="cs-body im-body"><div class="im-date">' + esc(dayText(p, 'im')) + '</div>';
    var lastMine = -1;
    p.messages.forEach(function (m, i) { if (m.from === 'me') lastMine = i; });
    p.messages.forEach(function (m, i) {
      if (m.from === 'system') { h += '<div class="im-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      var nextM = p.messages[i + 1];
      var isLast = !nextM || nextM.from !== m.from;
      var rowCls = 'im-row ' + m.from + (isLast ? ' is-last' : '');
      var tap = (m.reactions && m.reactions.length) ? '<span class="im-tapback">' + m.reactions.map(function (r) { return esc(r.e) + (r.n > 1 ? ' ' + r.n : ''); }).join(' ') + '</span>' : '';
      if (m.kind === 'image' && m.image) {
        h += '<div class="' + rowCls + '" data-msg="' + m.id + '" role="button" tabindex="0">' + tap + '<div class="im-img"><img src="' + asset(m.image) + '" alt=""></div></div>';
      } else if (m.kind === 'sticker') {
        h += '<div class="' + rowCls + '" data-msg="' + m.id + '" role="button" tabindex="0">' + tap + '<span class="im-sticker">' + esc(m.text || '😂') + '</span></div>';
      } else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="im-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        h += '<div class="' + rowCls + '" data-msg="' + m.id + '" role="button" tabindex="0">' + tap + '<div class="im-bubble ' + m.from + '">' + quote + glyph + fmtText(m.text) + '</div></div>';
      }
      if (i === lastMine) h += '<div class="im-read">Read 9:41 AM</div>';
    });
    return h + '</div>';
  }
  function imComposer() {
    return '<div class="cs-composer im-comp"><span class="im-plus">' + IC.plus + '</span><div class="im-input"><span>iMessage</span><span class="im-in-mic">' + IC.mic + '</span></div></div>';
  }

  function andHeader(p) {
    return '<div class="cs-head and-head"><span class="and-back"><svg class="ic" viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg></span>' +
      avatar(p.contact, 'and-av') +
      '<div class="and-id"><strong>' + nameHtml(p) + '</strong><span>RCS chat</span></div>' +
      '<div class="and-acts">' + IC.phone + IC.cam + IC.dots + '</div></div>';
  }
  function andBody(p) {
    var h = '<div class="cs-body and-body"><div class="and-date">' + IC.lockSmall + '<span>' + esc(dayText(p, 'and')) + '</span></div>';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="and-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      if (m.kind === 'image' && m.image) {
        h += '<div class="and-row ' + m.from + ' and-imgrow" data-msg="' + m.id + '" role="button" tabindex="0"><div class="and-stack"><div class="and-img"><img src="' + asset(m.image) + '" alt=""></div>' + react(m, 'and-react') + '<span class="and-time">' + esc(tm(m)) + '</span></div>' + (m.from === 'me' ? avatar(p.contact, 'and-meav') : '') + '</div>';
      } else if (m.kind === 'sticker') {
        h += '<div class="and-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="and-stack"><span class="and-sticker">' + esc(m.text || '😂') + '</span>' + react(m, 'and-react') + '</div></div>';
      } else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="and-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        h += '<div class="and-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="and-stack"><div class="and-bubble ' + m.from + '">' + quote + glyph + fmtText(m.text) + '</div>' + react(m, 'and-react') + '<span class="and-time">' + esc(tm(m)) + '</span></div>' + (m.from === 'me' ? avatar(p.contact, 'and-meav') : '') + '</div>';
      }
    });
    return h + '</div>';
  }
  function andComposer() {
    return '<div class="cs-composer and-comp"><span class="and-cbtn and-plus">' + IC.plus + '</span><div class="and-input"><span>Message</span><span class="and-in-ic">' + IC.smile + IC.image + '</span></div><span class="and-cbtn and-mic">' + IC.mic + '</span></div>';
  }

  function iphHeader(p) {
    return '<div class="cs-head iph-head"><span class="iph-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      '<div class="iph-center">' + avatar(p.contact, 'iph-av') + '<span class="iph-name">' + nameHtml(p) + ' <svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></span></div>' +
      '<span class="iph-video">' + IC.cam + '</span></div>';
  }
  function iphBody(p) {
    var h = '<div class="cs-body iph-body"><div class="iph-date">' + esc(dayText(p, 'iph')) + '</div>';
    var lastMine = -1;
    p.messages.forEach(function (m, i) { if (m.from === 'me') lastMine = i; });
    p.messages.forEach(function (m, i) {
      if (m.from === 'system') { h += '<div class="iph-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      if (m.kind === 'image' && m.image) {
        h += '<div class="iph-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="iph-img"><img src="' + asset(m.image) + '" alt=""></div></div>';
      } else if (m.kind === 'sticker') {
        h += '<div class="iph-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><span class="iph-sticker">' + esc(m.text || '😂') + '</span></div>';
      } else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="iph-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        h += '<div class="iph-row ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><div class="iph-bubble ' + m.from + '">' + quote + glyph + fmtText(m.text) + '</div>' + (m.reactions && m.reactions.length ? '<span class="iph-reaction">' + m.reactions.map(function (r) { return esc(r.e) + (r.n > 1 ? ' ' + r.n : ''); }).join(' ') + '</span>' : '') + '</div>';
      }
      if (i === lastMine) h += '<div class="iph-read">Read 9:42 AM</div>';
    });
    return h + '</div>';
  }
  function iphComposer() {
    return '<div class="cs-composer iph-comp"><span class="iph-plus">' + IC.plus + '</span><div class="iph-input"><span>Text Message</span><span class="iph-in-mic">' + IC.mic + '</span></div></div>';
  }

  function dcHeader(p) {
    return '<div class="cs-head dc-head"><span class="dc-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      avatar(p.contact, 'dc-hav') +
      '<div class="dc-id"><strong>' + nameHtml(p) + ' <svg class="ic dc-chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></strong></div>' +
      '<div class="dc-acts">' + IC.phone + IC.cam + IC.search + '</div></div>';
  }
  function dcBody(p) {
    var h = '<div class="cs-body dc-body"><div class="dc-date"><i></i><span>' + esc(dayText(p, 'dc')) + '</span><i></i></div>';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="dc-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      var who = m.from === 'me' ? (p.meName || 'Me') : p.contact.name;
      var av = m.from === 'me' ? '<span class="cs-av dc-meav">' + esc((p.meName || 'Me').charAt(0).toUpperCase()) + '</span>' : '<span class="dc-avwrap">' + avatar(p.contact, 'dc-av') + '</span>';
      var content;
      if (m.kind === 'image' && m.image) content = '<div class="dc-img"><img src="' + asset(m.image) + '" alt=""></div>';
      else if (m.kind === 'sticker') content = '<div class="dc-sticker">' + esc(m.text || '😂') + '</div>';
      else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="dc-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        content = '<div class="dc-text">' + quote + glyph + fmtText(m.text) + '</div>';
      }
      h += '<div class="dc-row" data-msg="' + m.id + '" role="button" tabindex="0">' + av + '<div class="dc-main"><div class="dc-meta"><strong class="' + m.from + '">' + esc(who) + '</strong><span>' + esc(tm(m)) + '</span></div>' + content + react(m, 'dc-react') + '</div></div>';
    });
    return h + '</div>';
  }
  function dcComposer(p) {
    return '<div class="cs-composer dc-comp"><span class="dc-cbtn">' + IC.plus + '</span><span class="dc-cbtn">' + IC.gift + '</span><div class="dc-input"><span>Message @' + esc(p.contact.name) + '</span><span class="dc-in-smile">' + IC.smile + '</span></div><span class="dc-cbtn">' + IC.mic + '</span></div>';
  }

  function scHeader(p) {
    return '<div class="cs-head sc-head"><span class="sc-back"><svg class="ic" viewBox="0 0 24 24"><path d="' + backD(p) + '"/></svg></span>' +
      avatar(p.contact, 'sc-av') +
      '<div class="sc-id"><strong>' + nameHtml(p) + '</strong></div>' +
      '<div class="sc-acts">' + IC.phone + '<i></i>' + IC.cam + '</div></div>';
  }
  function scBody(p) {
    var h = '<div class="cs-body sc-body"><div class="sc-date">' + esc(dayText(p, 'sc')) + '</div>';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="sc-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      var who = m.from === 'me' ? (p.meName || 'Me').toUpperCase() : p.contact.name.toUpperCase();
      var content;
      if (m.kind === 'image' && m.image) content = '<div class="sc-imgwrap"><div class="sc-img"><img src="' + asset(m.image) + '" alt=""></div>' + react(m, 'sc-react') + '</div>';
      else if (m.kind === 'sticker') content = '<span class="sc-sticker">' + esc(m.text || '😂') + '</span>';
      else {
        var quote = (m.kind === 'reply' && m.replyText) ? '<div class="sc-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
        var glyph = m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '';
        content = '<div class="sc-text">' + quote + glyph + fmtText(m.text) + '</div>' + react(m, 'sc-react');
      }
      h += '<div class="sc-block ' + m.from + '" data-msg="' + m.id + '" role="button" tabindex="0"><strong class="sc-who ' + m.from + '">' + esc(who) + '</strong><div class="sc-bar ' + m.from + '">' + content + '<div class="sc-meta">' + (m.from === 'me' ? '<span class="sc-open">' + IC.arrowOpen + 'Opened</span><i>·</i>' : '') + '<span>' + esc(tm(m)) + '</span></div></div></div>';
    });
    return h + '</div>';
  }
  function scComposer() {
    return '<div class="cs-composer sc-comp"><span class="sc-cam">' + IC.cam + '</span><div class="sc-input"><span>Send a chat</span><span class="sc-in-ic">' + IC.mic + '</span></div><span class="sc-cbtn">' + IC.smile + '</span><span class="sc-cbtn">' + IC.image + '</span><span class="sc-cbtn">' + IC.plus + '</span></div>';
  }

  function aiHead(p, skin) {
    var title = nameHtml(p);
    var caret = '<svg class="ic ai-caret" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg>';
    if (skin === 'grok') caret = '<svg class="ic ai-caret" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>';
    var right = '<span class="ai-editbtn">' + (skin === 'gemini' ? IC.plus : IC.edit) + '</span>';
    if (skin === 'gemini') title = '<svg class="gm-title-ic" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="gmt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4285F4"/><stop offset=".55" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs><path fill="url(#gmt)" d="M12 2.6c.9 5.3 3.2 7.6 8.5 8.5-5.3.9-7.6 3.2-8.5 8.5-.9-5.3-3.2-7.6-8.5-8.5 5.3-.9 7.6-3.2 8.5-8.5Z"/></svg><span class="gm-word">' + title + '</span>';
    return '<div class="cs-head ai-head"><span class="ai-menu">' + IC.menu + '</span><span class="ai-title">' + title + caret + '</span>' + right + '</div>';
  }
  function aiActions(skin, p) {
    if (skin === 'chatgpt') return '<div class="ai-actions">' + IC.copy + IC.speaker + IC.up + IC.down + IC.regen + '<span class="ai-model">' + esc(p.aiModel || 'GPT-6') + '</span></div>';
    if (skin === 'claude') return '<div class="ai-actions">' + IC.copy + IC.up + IC.down + IC.regen + '</div>';
    if (skin === 'gemini') return '<div class="ai-actions">' + IC.up + IC.down + GM_G + IC.share + IC.copy + IC.dots + '</div>';
    if (skin === 'grok') return '<div class="ai-actions">' + IC.regen + IC.copy + IC.up + IC.down + IC.bulb + '</div>';
    return '<div class="ai-actions">' + IC.share + IC.regen + IC.copy + IC.speaker + IC.dots + '</div>';
  }
  function aiBody(p, skin) {
    var h = '<div class="cs-body ai-body">';
    p.messages.forEach(function (m) {
      if (m.from === 'system') { h += '<div class="ai-sys" data-msg="' + m.id + '" role="button" tabindex="0">' + esc(m.text) + '</div>'; return; }
      if (m.from === 'me') {
        if (m.kind === 'image' && m.image) {
          h += '<div class="ai-row me" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ai-user ai-user-img"><img src="' + asset(m.image) + '" alt=""></div>' + react(m, 'ai-react') + '</div>';
        } else if (m.kind === 'sticker') {
          h += '<div class="ai-row me" data-msg="' + m.id + '" role="button" tabindex="0"><span class="ai-sticker-me">' + esc(m.text || '😂') + '</span>' + react(m, 'ai-react') + '</div>';
        } else {
          var quote = (m.kind === 'reply' && m.replyText) ? '<div class="ai-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
          h += '<div class="ai-row me" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ai-user">' + quote + (m.kind === 'call' ? '<span class="call-glyph">' + IC.phone + '</span> ' : '') + fmtText(m.text) + '</div>' + react(m, 'ai-react') + '</div>';
        }
      } else {
        if (m.kind === 'image' && m.image) {
          h += '<div class="ai-row them" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ai-answer"><div class="ai-answer-img"><img src="' + asset(m.image) + '" alt=""></div>' + aiActions(skin, p) + '</div>' + react(m, 'ai-react') + '</div>';
        } else if (m.kind === 'sticker') {
          h += '<div class="ai-row them" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ai-answer"><span class="ai-sticker">' + esc(m.text || '😂') + '</span>' + aiActions(skin, p) + '</div>' + react(m, 'ai-react') + '</div>';
        } else {
          var q2 = (m.kind === 'reply' && m.replyText) ? '<div class="ai-quote"><strong>' + esc(m.replyName || p.contact.name) + '</strong><span>' + esc(m.replyText) + '</span></div>' : '';
          h += '<div class="ai-row them" data-msg="' + m.id + '" role="button" tabindex="0"><div class="ai-answer' + (skin === 'gemini' ? ' gm-answer' : '') + '">' + (skin === 'gemini' ? GM_SPARK + '<span class="gm-speak">' + IC.speaker + '</span>' : '') + q2 + aiHtml(m.text) + aiActions(skin, p) + '</div>' + react(m, 'ai-react') + '</div>';
        }
      }
    });
    return h + '</div>';
  }
  function aiComposer(skin, p) {
    if (skin === 'chatgpt') return '<div class="cs-composer ai-comp cg-comp"><div class="ai-inputpill"><span class="ai-plus">' + IC.plus + '</span><span class="ai-ph">Ask anything</span><span class="ai-in-mic">' + IC.mic + '</span><span class="ai-voice cg-voice">' + IC.voice + '</span></div></div>';
    if (skin === 'claude') return '<div class="cs-composer ai-comp cl-comp"><div class="cl-box"><div class="cl-reply">Reply to Claude</div><div class="cl-bottom"><span class="cl-plus">' + IC.plus + '</span><span class="cl-model">Fable 5 <svg class="ic" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></span><span class="ai-voice cl-voice">' + IC.voice + '</span></div></div></div>';
    if (skin === 'gemini') return '<div class="cs-composer ai-comp gm-comp"><div class="ai-inputpill gm-pill"><span class="ai-plus">' + IC.plus + '</span><span class="ai-ph">Ask Gemini</span><span class="gm-model">2.5 Flash<svg class="ic" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></span><span class="ai-voice gm-voice">' + IC.voice + '</span></div></div>';
    if (skin === 'grok') return '<div class="cs-composer ai-comp gk-comp"><div class="ai-inputpill gk-pill"><span class="ai-ph">Ask anything</span></div><div class="gk-row"><span class="gk-clip">' + IC.clip + '</span><span class="gk-auto">Auto <svg class="ic" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></span><span class="ai-voice gk-voice">' + IC.voice + '</span></div></div>';
    return '<div class="cs-composer ai-comp px-comp"><div class="ai-inputpill px-pill"><span class="px-globe">' + IC.globe + '</span><span class="ai-plus">' + IC.plus + '</span><span class="ai-ph">Ask anything</span><span class="ai-voice px-voice">' + IC.voice + '</span></div></div>';
  }

  function decorateChatDom(cs, p) {
    if (!cs) return;
    var byId = {};
    p.messages.forEach(function (m) { byId[m.id] = m; });
    Array.prototype.forEach.call(cs.querySelectorAll('[data-msg]'), function (row) {
      var m = byId[row.getAttribute('data-msg')];
      if (!m) return;
      if (m.hideTime) row.classList.add('hide-time');
      var host = row.querySelector('[class*="bubble"],[class*="text"],[class*="answer"],[class*="user"],[class*="img"],[class*="sticker"]') || row;
      if (m.sender && p.isGroup && m.from === 'them') {
        var sn = document.createElement('span');
        sn.className = 'msg-sender';
        sn.textContent = m.sender;
        host.insertBefore(sn, host.firstChild);
      }
      if (m.edited) {
        var ed = document.createElement('span');
        ed.className = 'msg-edited';
        ed.textContent = 'edited';
        host.appendChild(ed);
      }
    });
    if (p.typing) {
      var body = cs.querySelector('.cs-body');
      if (body) {
        var tp = document.createElement('div');
        tp.className = 'msg-typing';
        tp.textContent = 'typing…';
        body.appendChild(tp);
      }
    }
    var head = cs.querySelector('.cs-head');
    if (head) {
      if (p.online) {
        var dot = document.createElement('span');
        dot.className = 'online-dot';
        dot.setAttribute('aria-label', 'online');
        head.insertBefore(dot, head.firstChild);
      }
      if (p.contact && p.contact.unread > 0) {
        var b = document.createElement('span');
        b.className = 'unread-badge';
        b.textContent = String(p.contact.unread);
        head.appendChild(b);
      }
    }
  }

  function renderChat(p, opts) {
    opts = opts || {};
    var ap = p.appearance || {};
    var dark = ap.theme === 'dark';
    var bgUrl = (ap.bg === 'gallery' && ap.bgImage) ? asset(ap.bgImage) : '';
    var bg = bgUrl ? '<div class="cs-bg" style="background-image:url(\'' + esc(bgUrl) + '\')"></div>' : '';
    var skin = SKINS[p.skin] ? p.skin : 'whatsapp';
    var platform = p.platform || defaultPlatform(skin);
    var html = '';
    if (opts.statusBar !== false) html += (platform === 'android' ? SB_AND : SB);
    if (skin === 'whatsapp') { html += waHeader(p) + waBody(p) + waComposer(p); }
    else if (skin === 'instagram') { html += igHeader(p) + igBody(p) + igComposer(); }
    else if (skin === 'messenger') { html += msHeader(p) + msBody(p) + msComposer(); }
    else if (skin === 'reddit') { html += rdHeader(p) + rdBody(p) + rdComposer(); }
    else if (skin === 'telegram') { html += tgHeader(p) + tgBody(p) + tgComposer(); }
    else if (skin === 'imessage') { html += imHeader(p) + imBody(p) + imComposer(); }
    else if (skin === 'android_sms') { html += andHeader(p) + andBody(p) + andComposer(); }
    else if (skin === 'iphone_sms') { html += iphHeader(p) + iphBody(p) + iphComposer(); }
    else if (skin === 'discord') { html += dcHeader(p) + dcBody(p) + dcComposer(p); }
    else if (skin === 'snapchat') { html += scHeader(p) + scBody(p) + scComposer(); }
    else { html += aiHead(p, skin) + aiBody(p, skin) + aiComposer(skin, p); }
    var amSkins = ['instagram', 'messenger', 'discord', 'snapchat', 'chatgpt', 'claude', 'gemini', 'grok', 'perplexity'];
    if (opts.statusBar !== false && platform === 'ios' && amSkins.indexOf(skin) >= 0) html = html.replace('<span class="cs-clock">9:41</span>', '<span class="cs-clock">9:41 AM</span>');
    if (bg) html = html.replace(/<div class="cs-body([^"]*)">/, '<div class="cs-body$1">' + bg);
    if (opts.watermark) html += '<div class="cs-wm">escape.</div>';
    var shell = document.createElement('div');
    shell.innerHTML = '<div class="cs skin-' + skin + ' cs-' + platform + (dark ? ' cs-dark' : '') + (bg ? ' has-gallery' : '') + '" style="--bg-blur:' + (ap.bgBlur || 0) + 'px;--bg-dim:' + ((ap.bgDim == null ? 25 : ap.bgDim) / 100) + ';" data-cs="' + skin + '">' + html + '</div>';
    var csEl = shell.firstElementChild;
    if (csEl) decorateChatDom(csEl, p);
    return csEl ? csEl.outerHTML : '';
  }
  function renderThumbChat(p) { return renderChat(p, { statusBar: true }); }

  function scaleThumbs(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll('.thumb-live'), function (th) {
      var cs = th.querySelector('.cs');
      if (!cs) return;
      var w = th.clientWidth;
      if (!w) return;
      cs.style.transform = 'scale(' + (w / 390) + ')';
      cs.style.transformOrigin = 'top left';
    });
  }
  function scaleFrame(stage, frame, fixedH) {
    if (!stage || !frame) return;
    var cs = frame.querySelector('.cs');
    if (!cs) return;
    var w = stage.clientWidth - 8;
    var h = (fixedH || stage.clientHeight) - 8;
    if (w < 10 || h < 10) return;
    var s = Math.min(w / 390, h / 844);
    frame.style.width = (390 * s) + 'px';
    frame.style.height = (844 * s) + 'px';
    cs.style.transform = 'scale(' + s + ')';
    cs.style.transformOrigin = 'top left';
  }

  function stripPreviewA11y(html) {
    return html
      .replace(/<(\/?)button/gi, '<$1span')
      .replace(/\sdata-msg(?:="[^"]*")?/gi, '')
      .replace(/\srole="[^"]*"/gi, '')
      .replace(/\stabindex="[^"]*"/gi, '')
      .replace(/\saria-[a-z-]+(?:="[^"]*")?/gi, '');
  }

  function fmtPhone(n) {
    if (!n) return 'No number';
    var s = String(n).trim();
    var d = s.replace(/[^\d+]/g, '');
    if (/^\+91\d{10}$/.test(d)) return '+91 ' + d.slice(3, 8) + ' ' + d.slice(8);
    if (/^\+\d{7,}$/.test(d)) {
      var m = d.match(/^(\+\d{1,3})(\d+)$/);
      var out = m[1];
      var rest = m[2];
      var g = rest.length % 5 || 5;
      out += ' ' + rest.slice(0, g);
      rest = rest.slice(g);
      while (rest.length) { out += ' ' + rest.slice(0, 5); rest = rest.slice(5); }
      return out;
    }
    return s;
  }
  function projectRow(p) {
    return '<div class="chat-item">' +
      '<button type="button" class="chat-row" data-open="' + esc(p.id) + '">' +
      '<span class="thumb thumb-live chat-thumb" aria-hidden="true" inert>' + stripPreviewA11y(renderThumbChat(p)) + '</span>' +
      '<span class="chat-row-txt"><strong title="' + esc(p.title) + '">' + esc(p.title) + '</strong><span>' + esc(SKINS[p.skin] ? SKINS[p.skin].name : p.skin) + ' · ' + esc(relTime(p.updatedAt)) + '</span></span>' +
      '</button>' +
      '<button class="rc-more" type="button" data-menu="' + esc(p.id) + '" aria-label="Options for ' + esc(p.title) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="18.5" r="1.5"/></svg></button>' +
      '</div>';
  }

  function skinGlyph(skin) {
    var icons = {
      whatsapp:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#25D366"/>' +
        '<path d="M24 8.5a15 15 0 0 0-12.8 22.8L9.5 39l8-2.1A15 15 0 1 0 24 8.5Z" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/>' +
        '<path d="M18.2 17.3c.5-.7 1.1-.7 1.6-.2l2.1 3c.4.6.2 1.1-.2 1.6l-1.1 1.1c1.1 2.2 2.7 3.8 5 4.9l1.1-1.1c.5-.5 1-.6 1.6-.2l3 2.1c.6.4.5 1.1-.1 1.7-1 1-2.2 1.4-3.7 1-6.2-1.7-10.4-5.9-12.1-12.1-.4-1.5 0-2.7 1-3.7Z" fill="#fff"/>',
      instagram:
        '<defs><linearGradient id="esc-ig-grad" x1="4" y1="44" x2="44" y2="4" gradientUnits="userSpaceOnUse"><stop stop-color="#FFDC80"/><stop offset=".34" stop-color="#F56040"/><stop offset=".68" stop-color="#C13584"/><stop offset="1" stop-color="#833AB4"/></linearGradient></defs>' +
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="url(#esc-ig-grad)"/>' +
        '<rect x="10" y="10" width="28" height="28" rx="8" fill="none" stroke="#fff" stroke-width="3.2"/><circle cx="24" cy="24" r="6.4" fill="none" stroke="#fff" stroke-width="3.2"/><circle cx="33" cy="15.5" r="2.1" fill="#fff"/>',
      messenger:
        '<defs><linearGradient id="esc-ms-grad" x1="4" y1="3" x2="43" y2="45"><stop stop-color="#00B2FF"/><stop offset="1" stop-color="#006AFF"/></linearGradient></defs>' +
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="url(#esc-ms-grad)"/>' +
        '<path d="M24 8C14.8 8 8 14.5 8 23.1c0 4.3 1.8 8 5 10.6V40l6.2-3.4c1.5.4 3.1.6 4.8.6 9.2 0 16-6.4 16-15.1S33.2 8 24 8Z" fill="#fff"/>' +
        '<path d="m14.5 27.8 7.2-7.7 5.2 4.1 7.1-4.1-7.2 7.7-5.1-4.1-7.2 4.1Z" fill="#087BEE"/>',
      reddit:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#FF4500"/>' +
        '<path d="M24 14.1c-5.4 0-9.8 3.1-9.8 7.2 0 1.8.9 3.4 2.5 4.6-.3.6-.5 1.3-.5 2 0 3.5 3.5 6.1 7.8 6.1s7.8-2.6 7.8-6.1c0-.7-.2-1.4-.5-2 1.6-1.2 2.5-2.8 2.5-4.6 0-4.1-4.4-7.2-9.8-7.2Z" fill="#fff"/>' +
        '<path d="m24 14 2-5.2 5 1.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="32.1" cy="10.3" r="2.4" fill="#fff"/>' +
        '<circle cx="20.3" cy="21.7" r="1.5" fill="#FF4500"/><circle cx="27.7" cy="21.7" r="1.5" fill="#FF4500"/><path d="M20.5 27c2.1 1.8 5 1.8 7 0" fill="none" stroke="#FF4500" stroke-width="1.8" stroke-linecap="round"/>' +
        '<circle cx="13.2" cy="22.2" r="2.6" fill="#fff"/><circle cx="34.8" cy="22.2" r="2.6" fill="#fff"/>',
      telegram:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#24A1DE"/>' +
        '<path d="m8 22.4 30.2-12.1-5.1 27.1-9.3-7.3-5.1 5.1.8-8.4L35 14.1 15.1 26.2 8 23.4Z" fill="#fff"/>' +
        '<path d="m19.5 26.8 13.1-12.7-10.8 15.8-.3 5.3-3.2-3.4" fill="#D7F1FF"/>',
      imessage:
        '<defs><linearGradient id="esc-im-grad" x1="5" y1="3" x2="42" y2="46"><stop stop-color="#57D66B"/><stop offset="1" stop-color="#19A94B"/></linearGradient></defs>' +
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="url(#esc-im-grad)"/>' +
        '<path d="M11 14.2c0-3 2.3-5.2 5.3-5.2h15.4c3 0 5.3 2.2 5.3 5.2v11.2c0 3-2.3 5.2-5.3 5.2H22l-7.4 5v-5.2c-2.2-.8-3.6-2.7-3.6-5Z" fill="#fff"/>' +
        '<circle cx="19" cy="20" r="1.6" fill="#35B95A"/><circle cx="24" cy="20" r="1.6" fill="#35B95A"/><circle cx="29" cy="20" r="1.6" fill="#35B95A"/>',
      android_sms:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#fff" stroke="#DCE3ED" stroke-width="1.2"/>' +
        '<path d="M10 14.5c0-2.1 1.7-3.8 3.8-3.8h18.4c2.1 0 3.8 1.7 3.8 3.8v10.1c0 2.1-1.7 3.8-3.8 3.8H21l-7.2 5v-5.1c-2.2-.1-3.8-1.7-3.8-3.8Z" fill="#4285F4"/>' +
        '<path d="M15.5 19.3h17M15.5 23.7h10" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M29 31h5.4c1.5 0 2.6 1.1 2.6 2.5v2.1l-3-1.5H29c-1.5 0-2.6-1.1-2.6-2.5S27.5 31 29 31Z" fill="#AECBFA"/>',
      iphone_sms:
        '<defs><linearGradient id="esc-iph-grad" x1="4" y1="4" x2="44" y2="44"><stop stop-color="#69D879"/><stop offset="1" stop-color="#20A84A"/></linearGradient></defs>' +
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="url(#esc-iph-grad)"/>' +
        '<path d="M10 15c0-3 2.3-5.2 5.3-5.2h17.4c3 0 5.3 2.2 5.3 5.2v10.2c0 3-2.3 5.2-5.3 5.2H22l-7.2 5v-5.2c-2.9-.6-4.8-2.5-4.8-5Z" fill="#fff"/>',
      discord:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#5865F2"/>' +
        '<path d="M15.3 13.2c2.7-1.3 5.5-1.8 8.7-1.8s6 .5 8.7 1.8c2.1 3.1 3.5 7.1 3.8 12.4-2.1 2.5-4.8 4.2-7.8 5.1l-1.8-2.4c1-.4 1.8-.9 2.6-1.5-3.6 1.7-8.1 1.7-11.7 0 .8.6 1.6 1.1 2.6 1.5l-1.8 2.4c-3-.9-5.7-2.6-7.8-5.1.3-5.3 1.7-9.3 3.8-12.4Z" fill="#fff"/>' +
        '<ellipse cx="19.5" cy="22.2" rx="2.1" ry="2.8" fill="#5865F2"/><ellipse cx="28.5" cy="22.2" rx="2.1" ry="2.8" fill="#5865F2"/>',
      snapchat:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#FFFC00"/>' +
        '<path d="M24 8.2c-4.8 0-7.3 3.7-7.3 8.2 0 2.2.2 3.3-.5 4.1-.6.7-2 .4-2.8 1.1-.7.6-.3 1.7.8 2.4 1.1.7 2.1 1 2 2-.1 1.4-2.2 3.2-4.5 4.1-.9.3-.8 1.3.1 1.7 1.5.6 3.1.5 3.7 1.3.5.6.3 1.5 1.2 1.5 1 0 2.1-.7 3.8-.2 1.5.4 2.2 1.4 3.5 1.4s2-.9 3.5-1.4c1.7-.5 2.8.2 3.8.2.9 0 .7-.9 1.2-1.5.6-.8 2.2-.7 3.7-1.3.9-.4 1-1.4.1-1.7-2.3-.9-4.4-2.7-4.5-4.1-.1-1 1-1.3 2-2 1.1-.7 1.5-1.8.8-2.4-.8-.7-2.2-.4-2.8-1.1-.7-.8-.5-1.9-.5-4.1 0-4.5-2.5-8.2-7.3-8.2Z" fill="#fff" stroke="#111" stroke-width="1.8" stroke-linejoin="round"/>',
      chatgpt:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#fff" stroke="#E6E8EB" stroke-width="1.2"/>' +
        '<g fill="none" stroke="#111820" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M24 10.2a7 7 0 0 1 6.1 3.6l3.1 1.8a6.9 6.9 0 0 1 2.6 9.4 7 7 0 0 1-6.1 3.5v3.6a6.9 6.9 0 0 1-12.2 4.5 6.9 6.9 0 0 1-9.1-9.5 6.9 6.9 0 0 1 0-12.2 6.9 6.9 0 0 1 9.1-9.5A6.9 6.9 0 0 1 24 10.2Z"/>' +
        '<path d="m18 13.8 12 6.9v13.1M12 17.3l12 6.9 12-6.9M12 31.1l12-6.9"/>' +
        '</g>',
      claude:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#F7F1E8" stroke="#E9DFD1" stroke-width="1"/>' +
        '<g stroke="#D97757" stroke-width="2.5" stroke-linecap="round"><path d="M24 8v7M24 33v7M8 24h7M33 24h7M12.7 12.7l5 5M30.3 30.3l5 5M35.3 12.7l-5 5M17.7 30.3l-5 5"/><path d="M24 17.5v13M17.5 24h13" stroke-width="1.7"/></g>',
      gemini:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#fff" stroke="#E6E8EF" stroke-width="1.2"/>' +
        '<defs><linearGradient id="esc-gem-grad" x1="8" y1="40" x2="40" y2="8"><stop stop-color="#4285F4"/><stop offset=".38" stop-color="#9B72CB"/><stop offset=".72" stop-color="#D96570"/><stop offset="1" stop-color="#F4B400"/></linearGradient></defs>' +
        '<path d="M24 6.5c2.2 10.5 7 15.3 17.5 17.5C31 26.2 26.2 31 24 41.5 21.8 31 17 26.2 6.5 24 17 21.8 21.8 17 24 6.5Z" fill="url(#esc-gem-grad)"/>',
      grok:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#111"/>' +
        '<path d="M12 11c8.1 8.7 15.8 15.4 24 26M36 10C28 18 20 27 12 37" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M14 8c6 2 13 8 20 15M34 40c-6-2-13-8-20-15" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>',
      perplexity:
        '<rect x="1" y="1" width="46" height="46" rx="12" fill="#fff" stroke="#DCE4EA" stroke-width="1.2"/>' +
        '<g fill="none" stroke="#183B56" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M24 7.5v33M12 13h24v22H12zM12 24h24M24 13l-12 11 12 11 12-11-12-11Z"/>' +
        '</g>'
    };
    var tileIcons = { reddit: 1, chatgpt: 1, claude: 1, gemini: 1, grok: 1, perplexity: 1 };
    if (tileIcons[skin]) return '<span class="skin-glyph brand-icon-v2 brand-icon-' + skin + '" aria-hidden="true"><img class="brand-img" src="icons/' + skin + '.png" alt=""></span>';
    return '<span class="skin-glyph brand-icon-v2 brand-icon-' + skin + '" aria-hidden="true"><svg viewBox="0 0 48 48" role="presentation" focusable="false">' + (icons[skin] || '') + '</svg></span>';
  }
  function compressImg(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 1200;
        var s = Math.min(1, max / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        try { cb(c.toDataURL('image/jpeg', 0.82)); } catch (e) { cb(fr.result); }
      };
      im.onerror = function () { cb(fr.result); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  function applyChatDefaults(p) {
    var get = E().getVal;
    if (get && get('online')) {
      p.online = true;
      if (!p.contact.sub) p.contact.sub = 'online';
    }
    if (get && get('typing')) {
      p.typing = true;
      p.contact.sub = 'typing…';
    }
    if (get && get('msgStatus') && get('msgStatus') !== 'Read') {
      p.messages.forEach(function (m) { if (m.from === 'me') m.ticks = get('msgStatus'); });
    }
    return p;
  }
  function preferredNewSkin() {
    if (E().getVal('newChatStyle') === 'Last used style') {
      var last = E().getVal('_lastSkin');
      if (last && SKINS[last]) return last;
    }
    var name = E().getVal('chatStyle') || 'WhatsApp';
    for (var i = 0; i < SKIN_ORDER.length; i++) if (SKINS[SKIN_ORDER[i]].name === name) return SKIN_ORDER[i];
    return 'whatsapp';
  }

  function wireInlineEdit(self) {
    var ta = $('msgEditText');
    var timer = null;
    if (ta) ta.addEventListener('input', function () {
      if (!editState) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!editState) return;
        var p = getProject(self.currentId);
        if (!p || !p.messages[editState.idx]) return;
        p.messages[editState.idx].text = ta.value;
        self.renderEditor();
      }, 80);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#msgEditPanel [data-efmt]'), function (b) {
      b.addEventListener('click', function () {
        if (!editState) return;
        var box = $('msgEditText');
        if (!box) return;
        var kind = b.getAttribute('data-efmt');
        var start = box.selectionStart == null ? box.value.length : box.selectionStart;
        var end = box.selectionEnd == null ? box.value.length : box.selectionEnd;
        var v = box.value, sel = v.slice(start, end), out;
        if (kind === 'link') out = '[' + (sel || 'link') + '](https://example.com)';
        else {
          var marks = { bold: ['**', '**'], italic: ['*', '*'], strike: ['~~', '~~'], code: ['`', '`'] };
          var mk = marks[kind]; out = mk[0] + (sel || 'text') + mk[1];
        }
        box.value = v.slice(0, start) + out + v.slice(end);
        var pos = start + out.length;
        try { box.focus(); box.setSelectionRange(pos, pos); } catch (e) {}
        box.dispatchEvent(new Event('input'));
      });
    });
    var more = $('msgEditMore');
    if (more) more.addEventListener('click', function () {
      if (!editState) return;
      var id = editState.id;
      self.cancelInlineEdit(true);
      self.openMessageSheet(id);
    });
    var cancel = $('msgEditCancel');
    if (cancel) cancel.addEventListener('click', function () {
      self.cancelInlineEdit(true);
      if (E().toast) E().toast('Changes discarded');
    });
    var save = $('msgEditSave');
    if (save) save.addEventListener('click', function () { self.saveInlineEdit(); });
  }

  var UI = {
    currentId: null,
    pickerMode: 'new',
    pickerReturn: 'home',
    editorReturn: 'home',
    chatsFilter: 'all',
    exportFmt: 'png',
    inited: false,

    init: function () {
      if (this.inited) return;
      this.inited = true;
      var self = this;
      $('pickerBack').addEventListener('click', function () {
        if (self.pickerMode === 'switch') { self.openEditor(self.currentId); }
        else { E().showScreen(self.pickerReturn || 'home'); self.renderRecent(); }
      });
      $('editorBack').addEventListener('click', function () { self.leaveEditor(); });
      $('editorUndoBtn').addEventListener('click', function () { if (E().buzz) E().buzz(8); undoAction(); });
      $('editorRedoBtn').addEventListener('click', function () { if (E().buzz) E().buzz(8); redoAction(); });
      $('editorExportBtn').addEventListener('click', function () { self.openExport(); });
      $('edAddMsg').addEventListener('click', function () { self.openMessageSheet(null, { from: 'them', kind: 'text', time: '9:41' }); });
      $('edAddImg').addEventListener('click', function () { self.openMessageSheet(null, { from: 'me', kind: 'image', image: 'asset:cover', time: '9:41' }); });
      $('edDetails').addEventListener('click', function () { self.openDetailsSheet(); });
      $('editorStage').addEventListener('click', function (e) {
        var t = e.target.closest('[data-msg]');
        if (!t) return;
        self.tapMessage(t.getAttribute('data-msg'));
      });
      $('editorStage').addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var t = e.target.closest('[data-msg]');
        if (!t) return;
        e.preventDefault();
        self.tapMessage(t.getAttribute('data-msg'));
      });
      wireInlineEdit(self);
      $('chatsNewBtn').addEventListener('click', function () { self.openPicker('new', 'chats'); });
      $('chatsSearch').addEventListener('input', function () { self.renderChats(); });
      Array.prototype.forEach.call(document.querySelectorAll('#screen-chats .f-chip'), function (c) {
        c.addEventListener('click', function () {
          Array.prototype.forEach.call(document.querySelectorAll('#screen-chats .f-chip'), function (x) { x.classList.remove('is-on'); });
          c.classList.add('is-on');
          self.chatsFilter = c.dataset.filter;
          self.renderChats();
        });
      });
      $('exportBack').addEventListener('click', function () { self.openEditor(self.currentId); });
      Array.prototype.forEach.call(document.querySelectorAll('#screen-export .f-chip'), function (c) {
        c.addEventListener('click', function () {
          Array.prototype.forEach.call(document.querySelectorAll('#screen-export .f-chip'), function (x) { x.classList.remove('is-on'); });
          c.classList.add('is-on');
          self.exportFmt = c.dataset.fmt;
          self.renderExport();
        });
      });
      $('exportSaveBtn').addEventListener('click', function () { self.doExport(false); });
      $('exportShareBtn').addEventListener('click', function () { self.doExport(true); });
      $('newPresetBtn').addEventListener('click', function () { self.openPresetForm(null, { name: '', number: '', sec: 10 }); });
      function resetEditorScroll() {
        var ed = $('screen-editor');
        if (ed) { try { ed.scrollTop = 0; } catch (e) {} }
        try { window.scrollTo(0, 0); } catch (e) {}
      }
      document.addEventListener('focusout', function () { setTimeout(resetEditorScroll, 60); });
      function onViewportChange() {
        resetEditorScroll();
        if ($('screen-editor').classList.contains('active')) self.scaleEditor();
        if ($('screen-export').classList.contains('active')) self.scaleExport();
        scaleThumbs($('screen-home'));
        scaleThumbs($('screen-chats'));
      }
      window.addEventListener('resize', onViewportChange);
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', onViewportChange);
        window.visualViewport.addEventListener('scroll', function () {
          if (window.visualViewport.offsetTop || window.visualViewport.pageTop) onViewportChange();
        });
      }
      self.renderRecent();
      self.updateUndoButtons();
      if ((!E().getVal || E().getVal('restoreSession') !== false) && window.__escapeBoot && window.__escapeBoot.lastProjectId) {
        var last = getProject(window.__escapeBoot.lastProjectId);
        if (last) self.openEditor(last.id, 'home');
      }
    },

    updateUndoButtons: function () {
      var u = $('editorUndoBtn'), r = $('editorRedoBtn');
      if (u) { u.disabled = !undoStack.length; u.classList.toggle('is-off', !undoStack.length); }
      if (r) { r.disabled = !redoStack.length; r.classList.toggle('is-off', !redoStack.length); }
    },

    clearRecent: function () { if (E().setVal) E().setVal('_recentClearedAt', Date.now()); },

    clearAllData: function () {
      flushProjects();
      if (isNative) {
        EN.req('clearAllData', { resetSettings: false });
        reloadProjectsFromNative();
      } else {
        projects = []; presets = loadPresets(); savePresets();
        saveProjects(true);
      }
      this.currentId = null;
      clearHistory();
      this.renderRecent();
      this.renderChats();
      this.renderPresets();
    },

    reloadFromNative: function () {
      flushProjects();
      reloadProjectsFromNative();
      this.currentId = null;
      clearHistory();
      this.renderRecent();
      this.renderChats();
      if ($('screen-presets').classList.contains('active')) this.renderPresets();
      if ($('screen-editor').classList.contains('active')) E().showScreen('home');
    },

    renderRecent: function () {
      var grid = $('recentGrid');
      if (!grid) return;
      var view = E().getVal('_recentView') === 'list' ? 'list' : 'grid';
      grid.classList.toggle('is-list', view === 'list');
      $('viewGrid').classList.toggle('is-on', view === 'grid');
      $('viewList').classList.toggle('is-on', view === 'list');
      var clearedAt = parseInt(E().getVal('_recentClearedAt') || '0', 10) || 0;
      var list = projects.filter(function (p) { return p.updatedAt > clearedAt; }).sort(function (a, b) { return b.updatedAt - a.updatedAt; }).slice(0, 4);
      if (!list.length) {
        grid.innerHTML = '<div class="recent-empty"><strong>No chats yet.</strong><button class="empty-cta" id="emptyCreate">Start a chat</button></div>';
        var eb = $('emptyCreate');
        if (eb) eb.addEventListener('click', function () { UI.openPicker('new', 'home'); });
        return;
      }
      grid.innerHTML = list.map(function (p) {
        return '<div class="recent-item">' +
          '<button type="button" class="recent-card" data-recent="' + esc(p.id) + '">' +
          '<span class="thumb thumb-live" aria-hidden="true" inert>' + stripPreviewA11y(renderThumbChat(p)) + '</span>' +
          '<span class="rc-text"><strong title="' + esc(p.title) + '">' + esc(p.title) + '</strong><span>' + esc(SKINS[p.skin] ? SKINS[p.skin].name : p.skin) + ' · ' + esc(relTime(p.updatedAt)) + '</span></span>' +
          '</button>' +
          '<button class="rc-more" type="button" data-more="' + esc(p.id) + '" aria-label="Options for ' + esc(p.title) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="18.5" r="1.5"/></svg></button>' +
          '</div>';
      }).join('');
      Array.prototype.forEach.call(grid.querySelectorAll('.recent-card'), function (card) {
        card.addEventListener('click', function () {
          UI.openEditor(card.dataset.recent, 'home');
        });
      });
      Array.prototype.forEach.call(grid.querySelectorAll('[data-more]'), function (btn) {
        btn.addEventListener('click', function (e) { e.stopPropagation(); UI.openChatMenu(btn.dataset.more, 'home'); });
      });
      requestAnimationFrame(function () { scaleThumbs(grid); });
    },

    openChatMenu: function (id, origin) {
      var p = getProject(id);
      if (!p) return;
      var html = '<p class="sheet-note">' + esc(SKINS[p.skin].name) + ' · ' + esc(relTime(p.updatedAt)) + '</p>' +
        '<div class="menu-list">' +
        '<button class="menu-row" data-mact="open"><span>Open editor</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
        '<button class="menu-row" data-mact="rename"><span>Rename</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
        '<button class="menu-row" data-mact="duplicate"><span>Duplicate</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
        '<button class="menu-row danger" data-mact="delete"><span>Delete</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
        '</div><button class="sheet-close">Close</button>';
      E().openSheet(p.title, html);
      var body = $('sheetBody');
      Array.prototype.forEach.call(body.querySelectorAll('[data-mact]'), function (b) {
        b.addEventListener('click', function () {
          var act = b.dataset.mact;
          if (act === 'open') { E().closeSheet(); UI.openEditor(id, origin); return; }
          if (act === 'rename') { UI.openRenameSheet(id); return; }
          if (act === 'duplicate') {
            E().closeSheet();
            var copy = JSON.parse(JSON.stringify(p));
            copy.id = uid('p'); copy.title = ('Copy of ' + p.title).slice(0, 80); copy.updatedAt = Date.now();
            copy.messages.forEach(function (m) { m.id = uid(); });
            copy = normalizeProject(copy);
            projects.unshift(copy); saveProjects(true);
            UI.afterProjectChange();
            E().toast('Duplicated');
            return;
          }
          if (act === 'delete') {
            E().closeSheet();
            var run = function () {
              flushProjects();
              projects = projects.filter(function (x) { return x.id !== id; });
              delete dirtyIds[id];
              if (isNative) EN.req('projectDelete', { id: id });
              if (UI.currentId === id) { UI.currentId = null; clearHistory(); E().raw('sessionSet', { projectId: '' }); }
              UI.afterProjectChange();
              E().toast('Deleted');
            };
            if (E().getVal('confirmProjectDelete') === false) run();
            else E().confirmAction('Delete chat?', '"' + esc(p.title) + '" will be removed from this phone. This cannot be undone.', 'Delete', run);
          }
        });
      });
      var cb = body.querySelector('.sheet-close');
      if (cb) cb.addEventListener('click', function () { E().closeSheet(); });
    },

    openRenameSheet: function (id) {
      var p = getProject(id);
      if (!p) return;
      E().openSheet('Rename chat', '<div class="field"><span class="field-label">Name</span><input id="renameInput" type="text" value="' + esc(p.title) + '" maxlength="40"></div><button class="primary-btn" id="renameSave">Save name</button>');
      var inp = $('renameInput');
      if (inp) { inp.focus(); inp.select(); }
      var save = $('renameSave');
      if (save) save.addEventListener('click', function () {
        var v = (inp.value || '').trim();
        if (!v) { E().toast('Enter a name'); return; }
        pushUndo(p);
        p.title = v; touch(p); saveProjects(true);
        E().closeSheet(); E().toast('Renamed');
        UI.afterProjectChange();
        if (UI.currentId === id && $('screen-editor').classList.contains('active')) UI.renderEditor();
      });
    },

    afterProjectChange: function () {
      this.renderRecent();
      if ($('screen-chats').classList.contains('active')) this.renderChats();
      if (this.currentId && $('screen-editor').classList.contains('active')) this.renderEditor();
    },

    openChats: function () {
      flushProjects();
      this.currentId = null;
      if (isNative) EN.req('sessionSet', { projectId: '' });
      clearHistory();
      this.renderChats();
      E().showScreen('chats');
      requestAnimationFrame(function () { scaleThumbs($('screen-chats')); });
    },
    renderChats: function () {
      var wrap = $('chatsList');
      if (!wrap) return;
      var q = ($('chatsSearch').value || '').trim().toLowerCase();
      var f = this.chatsFilter || 'all';
      var list = projects.slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; }).filter(function (p) {
        if (f === 'apps' && SKINS[p.skin].group !== 'apps') return false;
        if (f === 'ai' && SKINS[p.skin].group !== 'ai') return false;
        if (!q) return true;
        return (p.title + ' ' + SKINS[p.skin].name + ' ' + ((p.contact && p.contact.name) || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (!list.length) {
        wrap.innerHTML = '<div class="chats-empty">' +
          (q
            ? 'No chats match "' + esc(q) + '". <button type="button" class="empty-clear" id="chatsEmptyClear">Clear search</button>'
            : 'No chats yet.') +
          '</div>';
        var clear = $('chatsEmptyClear');
        if (clear) clear.addEventListener('click', function () {
          $('chatsSearch').value = '';
          UI.renderChats();
        });
        return;
      }
      wrap.innerHTML = list.map(function (p) { return projectRow(p); }).join('');
      Array.prototype.forEach.call(wrap.querySelectorAll('.chat-row'), function (row) {
        row.addEventListener('click', function () {
          UI.openEditor(row.dataset.open, 'chats');
        });
      });
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-menu]'), function (btn) {
        btn.addEventListener('click', function (e) { e.stopPropagation(); UI.openChatMenu(btn.dataset.menu, 'chats'); });
      });
      requestAnimationFrame(function () { scaleThumbs(wrap); });
    },

    openPicker: function (mode, from) {
      clearHistory();
      this.pickerMode = mode === 'switch' ? 'switch' : 'new';
      this.pickerReturn = from || 'home';
      this.renderPicker();
      E().showScreen('picker');
    },
    renderPicker: function () {
      var self = this;
      $('pickerLabel').textContent = this.pickerMode === 'switch' ? 'Change style' : 'New chat';
      $('pickerTitle').textContent = 'Chat style';
      $('pickerSub').textContent = this.pickerMode === 'switch' ? 'The same messages, in another chat style.' : 'Pick the app this chat should look like. You can change it later.';
      var cur = this.currentId ? getProject(this.currentId) : null;
      function card(id) {
        var s = SKINS[id];
        var on = !!(cur && cur.skin === id);
        var isDefault = self.pickerMode === 'new' && id === preferredNewSkin();
        var badge = on ? 'Current' : (isDefault ? 'Default' : '');
        return '<button type="button" class="skin-card ' + (on ? 'is-on' : '') + '" data-skin="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          skinGlyph(id) +
          '<span class="skin-card-txt"><strong>' + esc(s.name) + '</strong></span>' +
          (badge ? '<span class="skin-on">' + badge + '</span>' : '') +
          '</button>';
      }
      var apps = SKIN_ORDER.filter(function (k) { return SKINS[k].group === 'apps'; });
      var ais = SKIN_ORDER.filter(function (k) { return SKINS[k].group === 'ai'; });
      var pref = preferredNewSkin();
      $('pickerGrid').innerHTML =
        '<p class="picker-group">Chat apps</p><div class="skin-grid">' + apps.map(card).join('') + '</div>' +
        '<p class="picker-group">AI chats</p><div class="skin-grid">' + ais.map(card).join('') + '</div>';
      Array.prototype.forEach.call($('pickerGrid').querySelectorAll('.skin-card'), function (b) {
        b.addEventListener('click', function () {
          if (E().buzz) E().buzz(8);
          var skin = b.dataset.skin;
          if (self.pickerMode === 'switch' && cur) {
            pushUndo(cur);
            cur.skin = skin; cur.platform = defaultPlatform(skin); touch(cur); saveProjects(true); if (E().setVal) E().setVal('_lastSkin', skin);
            E().toast('Chat style changed to ' + SKINS[skin].name);
            self.openEditor(cur.id);
            return;
          }
          if (E().setVal) E().setVal('_lastSkin', skin);
          var p = normalizeProject(applyChatDefaults(defaultChat(skin)));
          projects.unshift(p); saveProjects(true);
          self.openEditor(p.id, 'picker');
        });
      });
    },

    openEditor: function (id, returnTo) {
      var p = typeof id === 'string' ? getProject(id) : id;
      if (!p) return;
      if (this.currentId !== p.id) clearHistory();
      this.currentId = p.id;
      editorDirty = false;
      if (returnTo) this.editorReturn = returnTo;
      if (isNative) EN.req('sessionSet', { projectId: p.id });
      E().showScreen('editor');
      var edEl = $('screen-editor'); if (edEl) { try { edEl.scrollTop = 0; } catch (e) {} }
      try { window.scrollTo(0, 0); } catch (e) {}
      this.renderEditor();
      var self = this;
      requestAnimationFrame(function () { self.scaleEditor(); });
    },
    scaleEditor: function () { scaleFrame($('editorStage'), $('chatFrame')); },
    renderEditor: function () {
      var p = getProject(this.currentId);
      if (!p) return;
      $('editorTitle').textContent = p.title;
      $('editorSkin').textContent = SKINS[p.skin].name;
      $('chatFrame').innerHTML = renderChat(p, { statusBar: true });
      if (editState) {
        this.applyEditClasses();
        $('editorHint').textContent = 'Editing message. Tap Save or Cancel when done.';
      } else {
        $('editorHint').textContent = 'Tap a bubble in the preview to edit it. · ' + p.messages.length + (p.messages.length === 1 ? ' message' : ' messages');
        if (!E().getVal || E().getVal('autoScroll') !== false) { var bodyEl = $('chatFrame').querySelector('.cs-body'); if (bodyEl) { try { bodyEl.scrollTop = bodyEl.scrollHeight; } catch (e) {} } }
      }
      var self = this;
      this.updateUndoButtons();
      requestAnimationFrame(function () { self.scaleEditor(); });
    },
    leaveEditor: function () {
      var self = this;
      if (editState) self.dropInlineEdit();
      var finish = function () {
        saveProjects(true);
        editorDirty = false;
        flushProjects();
        var back = self.editorReturn || 'home';
        self.currentId = null;
        if (isNative) EN.req('sessionSet', { projectId: '' });
        clearHistory();
        if (back === 'picker') self.renderPicker();
        E().showScreen(back);
        self.afterProjectChange();
      };
      if (editorDirty && E().getVal('autosave') === false && E().getVal('warnUnsaved') !== false) {
        E().confirmAction('Leave editor?', 'Autosave is off. Your changes since the last save will be saved now if you leave.', 'Save and leave', finish);
        return;
      }
      finish();
    },

    tapMessage: function (id) {
      var p = getProject(this.currentId);
      if (!p) return;
      var m = null;
      p.messages.forEach(function (x) { if (x.id === id) m = x; });
      if (!m) return;
      if (m.from === 'system' || m.kind === 'system' || m.kind === 'image' || m.kind === 'sticker') { this.openMessageSheet(id); return; }
      this.startInlineEdit(id);
    },
    startInlineEdit: function (id) {
      var p = getProject(this.currentId);
      if (!p) return;
      var idx = -1;
      p.messages.forEach(function (m, i) { if (m.id === id) idx = i; });
      if (idx === -1) return;
      var orig = JSON.parse(JSON.stringify(p.messages[idx]));
      editState = { id: id, idx: idx, original: orig };
      var panel = $('msgEditPanel');
      if (panel) panel.hidden = false;
      var se = $('screen-editor');
      if (se) se.classList.add('is-msg-editing');
      var ta = $('msgEditText');
      if (ta) ta.value = orig.text || '';
      this.renderEditor();
      if (ta) { try { ta.focus(); } catch (e) {} }
    },
    applyEditClasses: function () {
      if (!editState) return;
      var frame = $('chatFrame');
      var cs = frame ? frame.querySelector('.cs') : null;
      if (!cs) return;
      cs.classList.add('is-edit-mode');
      var row = null;
      Array.prototype.forEach.call(cs.querySelectorAll('[data-msg]'), function (r) {
        if (r.getAttribute('data-msg') === editState.id) row = r;
      });
      if (!row) return;
      row.classList.add('is-edit-selected');
      var body = cs.querySelector('.cs-body');
      if (!body) return;
      var scale = cs.getBoundingClientRect().width / 390 || 1;
      var br = body.getBoundingClientRect();
      var rr = row.getBoundingClientRect();
      var top = (rr.top - br.top) / scale;
      if (top < 70 || top > body.clientHeight - 130) {
        body.scrollTop = Math.max(0, body.scrollTop + top - body.clientHeight * 0.3);
      }
    },
    dropInlineEdit: function () {
      if (!editState) return;
      var p = getProject(this.currentId);
      if (p && p.messages[editState.idx]) p.messages[editState.idx] = editState.original;
      editState = null;
      var panel = $('msgEditPanel');
      if (panel) panel.hidden = true;
      var se = $('screen-editor');
      if (se) se.classList.remove('is-msg-editing');
    },
    cancelInlineEdit: function (keepCurrent) {
      if (!editState) return;
      if (!keepCurrent) {
        editState = null;
        var panel = $('msgEditPanel');
        if (panel) panel.hidden = true;
        var se = $('screen-editor');
        if (se) se.classList.remove('is-msg-editing');
        this.renderEditor();
        return;
      }
      this.dropInlineEdit();
      this.renderEditor();
    },
    saveInlineEdit: function () {
      if (!editState) return;
      var p = getProject(this.currentId);
      if (!p) return;
      var text = ($('msgEditText') && $('msgEditText').value) || '';
      if (!text.trim()) { if (E().toast) E().toast(editState.original.kind === 'call' ? 'Add a call label' : 'Write a message first'); return; }
      var item = JSON.parse(JSON.stringify(editState.original));
      item.text = text;
      p.messages[editState.idx] = editState.original;
      pushUndo(p);
      p.messages[editState.idx] = item;
      touch(p);
      saveProjects();
      editState = null;
      var panel = $('msgEditPanel');
      if (panel) panel.hidden = true;
      var se = $('screen-editor');
      if (se) se.classList.remove('is-msg-editing');
      this.renderEditor();
      this.renderRecent();
      this.renderChats();
      if (E().toast) E().toast('Message saved');
    },

    openMessageSheet: function (msgId, preset) {
      var p = getProject(this.currentId);
      if (!p) return;
      if (editState) this.dropInlineEdit();
      var isAI = SKINS[p.skin].group === 'ai';
      var ids = p.messages.map(function (m) { return m.id; });
      var idx = msgId ? ids.indexOf(msgId) : -1;
      var isNew = idx === -1;
      var d = isNew ? JSON.parse(JSON.stringify(preset || { from: 'them', kind: 'text', time: '9:41' })) : JSON.parse(JSON.stringify(p.messages[idx]));
      d.reactions = d.reactions || [];
      d.sender = d.sender || '';
      d.hideTime = !!d.hideTime;
      d.edited = !!d.edited;
      var members = (p.members || []).slice();

      function readInputs() {
        var t = $('msgText'); if (t) d.text = t.value;
        var r = $('msgReplyText'); if (r) d.replyText = r.value;
        var tmEl = $('msgTime'); if (tmEl) d.time = tmEl.value.trim() || '9:41';
        var snd = $('msgSender'); if (snd) d.sender = snd.value;
      }

      function applyFormat(kind) {
        var ta = $('msgText');
        if (!ta) return;
        var start = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
        var end = ta.selectionEnd == null ? ta.value.length : ta.selectionEnd;
        var v = ta.value;
        var sel = v.slice(start, end);
        var out;
        if (kind === 'link') {
          out = '[' + (sel || 'link') + '](https://example.com)';
        } else {
          var marks = { bold: ['**', '**'], italic: ['*', '*'], strike: ['~~', '~~'], code: ['`', '`'] };
          var mk = marks[kind];
          out = mk[0] + (sel || 'text') + mk[1];
        }
        ta.value = v.slice(0, start) + out + v.slice(end);
        var pos = start + out.length;
        try { ta.focus(); ta.setSelectionRange(pos, pos); } catch (e) {}
        readInputs();
      }

      function draw() {
        var title = isNew ? 'Add message' : 'Edit message';
        if (d.from === 'system') d.kind = 'system';
        var senders = isAI ? [['me', 'Your prompt'], ['them', 'AI reply']] : [['them', 'They send'], ['me', 'You send'], ['system', 'System']];
        var types = isAI
          ? (d.from === 'me' ? [['text', 'Text'], ['image', 'Image']] : [['text', 'Text'], ['sticker', 'Sticker']])
          : (d.from === 'system' ? [] : [['text', 'Text'], ['image', 'Image'], ['sticker', 'Sticker'], ['reply', 'Reply'], ['call', 'Call record']]);
        if (d.from === 'system') d.kind = 'system';
        else if (types.map(function (t) { return t[0]; }).indexOf(d.kind) === -1) d.kind = 'text';
        var h = '<div class="msheet">';
        h += '<p class="msheet-label">Sender</p><div class="msheet-chips">' + senders.map(function (s) {
          return '<button class="mchip ' + (d.from === s[0] ? 'is-on' : '') + '" data-sender="' + s[0] + '" type="button">' + s[1] + '</button>';
        }).join('') + '</div>';
        if (p.isGroup && !isAI && d.from === 'them') {
          h += '<label class="msheet-field"><span>Sender name in group</span><input id="msgSender" type="text" value="' + esc(d.sender || '') + '" maxlength="40" placeholder="Who sent this?"></label>';
          if (members.length) {
            h += '<div class="msheet-chips group-members">' + members.map(function (mem) {
              return '<button type="button" class="mchip ' + (d.sender === mem ? 'is-on' : '') + '" data-member="' + esc(mem) + '">' + esc(mem) + '</button>';
            }).join('') + '</div>';
          }
        }
        if (types.length) {
          h += '<p class="msheet-label">Type</p><div class="msheet-chips">' + types.map(function (t) {
            return '<button class="mchip ' + (d.kind === t[0] ? 'is-on' : '') + '" data-kind="' + t[0] + '" type="button">' + t[1] + '</button>';
          }).join('') + '</div>';
        }
        if (d.kind === 'image') {
          h += '<p class="msheet-label">Image</p><div class="msheet-imgprev">' + (d.image ? '<img src="' + esc(asset(d.image)) + '" alt="">' : '<span>No image picked yet</span>') + '</div>' +
            '<div class="msheet-imgrow"><button class="msoft" id="msgImgPick" type="button">Choose image</button><button class="msoft" id="msgImgCam" type="button">Take photo</button><button class="msoft" id="msgSampleImg" type="button">Use sample photo</button></div>';
        } else if (d.kind === 'sticker') {
          h += '<p class="msheet-label">Sticker</p><div class="msheet-stickers">' + ['😂', '❤️', '🔥', '🥲', '👍', '😭', '🙏', '😍', '🤯', '😌'].map(function (e) {
            return '<button class="msticker ' + (d.text === e ? 'is-on' : '') + '" data-sticker="' + e + '" type="button">' + e + '</button>';
          }).join('') + '</div>';
        }
        if (d.kind === 'reply') {
          h += '<label class="msheet-field"><span>Quoted message</span><input id="msgReplyText" type="text" value="' + esc(d.replyText || '') + '" placeholder="What are you replying to?"></label>';
        }
        if (d.kind === 'text' || d.kind === 'reply' || d.kind === 'call') {
          var ph = d.kind === 'call' ? 'Missed voice call' : 'Message text';
          h += '<div class="fmt-tools" role="group" aria-label="Text styles">' +
            '<button type="button" class="msoft fmt-btn" data-mfmt="bold" aria-label="Bold"><b>B</b></button>' +
            '<button type="button" class="msoft fmt-btn" data-mfmt="italic" aria-label="Italic"><i>I</i></button>' +
            '<button type="button" class="msoft fmt-btn" data-mfmt="strike" aria-label="Strikethrough"><s>S</s></button>' +
            '<button type="button" class="msoft fmt-btn" data-mfmt="code" aria-label="Code">Code</button>' +
            '<button type="button" class="msoft fmt-btn" data-mfmt="link" aria-label="Link">Link</button>' +
            '</div>' +
            '<label class="msheet-field"><span>' + (d.kind === 'call' ? 'Call label' : 'Text') + '</span><textarea id="msgText" rows="3" placeholder="' + ph + '">' + esc(d.text || '') + '</textarea></label>';
        }
        if (!isAI && d.kind !== 'system' && d.from !== 'system') {
          h += '<p class="msheet-label">Reactions</p><div class="msheet-chips"><button class="mchip ' + (!d.reactions.length ? 'is-on' : '') + '" data-react="" type="button">None</button>' + ['❤️', '😂', '🔥', '👍', '😮', '😢'].map(function (e) {
            var on = d.reactions.some(function (r) { return r.e === e; });
            return '<button class="mchip ' + (on ? 'is-on' : '') + '" data-react="' + e + '" type="button">' + e + '</button>';
          }).join('') + '</div>';
          h += '<p class="msheet-label">Message options</p><div class="msheet-chips">' +
            '<button class="mchip ' + (d.hideTime ? 'is-on' : '') + '" data-hidetime="1" type="button">Hide time</button>' +
            '<button class="mchip ' + (d.edited ? 'is-on' : '') + '" data-edited="1" type="button">Edited</button></div>';
          h += '<label class="msheet-field msheet-time"><span>Time</span><input id="msgTime" type="text" value="' + esc(d.time || '9:41') + '" maxlength="8"></label>';
        }
        h += '<button class="primary-btn" id="msgSaveBtn" type="button">' + (isNew ? 'Add to chat' : 'Save message') + '</button>';
        if (!isNew) {
          h += '<div class="msheet-actions"><button class="msoft" type="button" data-move="-1">Move up</button><button class="msoft" type="button" data-move="1">Move down</button><button class="msoft" type="button" data-dupe="1">Duplicate</button></div>';
          h += '<button class="ghost-btn danger" type="button" id="msgDeleteBtn">Delete message</button>';
        }
        h += '</div>';
        E().openSheet(title, h);
        wire();
      }
      function wire() {
        var body = $('sheetBody');
        Array.prototype.forEach.call(body.querySelectorAll('[data-sender]'), function (b) {
          b.addEventListener('click', function () {
            readInputs();
            d.from = b.dataset.sender;
            if (d.from === 'system') d.kind = 'system'; else if (d.kind === 'system') d.kind = 'text';
            if (d.from === 'me') d.sender = '';
            draw();
          });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-member]'), function (b) {
          b.addEventListener('click', function () { readInputs(); d.sender = b.dataset.member; draw(); });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-kind]'), function (b) {
          b.addEventListener('click', function () {
            readInputs(); d.kind = b.dataset.kind;
            if (d.kind === 'image' && !d.image) d.image = 'asset:cover';
            if (d.kind === 'sticker' && !d.text) d.text = '😂';
            if (d.kind === 'call' && (!d.text || d.text === 'be honest, does this work as the cover shot?')) d.text = 'Missed voice call';
            draw();
          });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-mfmt]'), function (b) {
          b.addEventListener('click', function () { applyFormat(b.dataset.mfmt); });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-sticker]'), function (b) {
          b.addEventListener('click', function () { readInputs(); d.text = b.dataset.sticker; draw(); });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-react]'), function (b) {
          b.addEventListener('click', function () {
            readInputs();
            var e = b.dataset.react;
            if (!e) { d.reactions = []; }
            else {
              var has = d.reactions.some(function (r) { return r.e === e; });
              if (has) d.reactions = d.reactions.filter(function (r) { return r.e !== e; });
              else d.reactions.push({ e: e, n: 1 });
            }
            draw();
          });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-hidetime]'), function (b) {
          b.addEventListener('click', function () { readInputs(); d.hideTime = !d.hideTime; draw(); });
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-edited]'), function (b) {
          b.addEventListener('click', function () { readInputs(); d.edited = !d.edited; draw(); });
        });
        var pick = $('msgImgPick');
        if (pick) pick.addEventListener('click', function () {
          readInputs();
          if (!window.EscMedia) { E().toast('Image picker is not available'); return; }
          window.EscMedia.pick('message_image', 'gallery', function (ev) { d.image = ev.ref; draw(); E().toast('Image added'); }, function (ev) {
            if (ev.error !== 'cancelled') E().toast(ev.message || 'Could not import the image');
          });
        });
        var cam = $('msgImgCam');
        if (cam) cam.addEventListener('click', function () {
          readInputs();
          if (!window.EscMedia) { E().toast('Camera is not available'); return; }
          window.EscMedia.pick('message_image', 'camera', function (ev) { d.image = ev.ref; draw(); E().toast('Photo added'); }, function (ev) {
            if (ev.error !== 'cancelled') E().toast(ev.message || 'Could not take the photo');
          });
        });
        var textArea = $('msgText');
        if (textArea) textArea.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && !e.shiftKey && E().getVal('enterKey') === 'Send message') {
            e.preventDefault();
            var sb = $('msgSaveBtn');
            if (sb) sb.click();
          }
        });
        var sample = $('msgSampleImg');
        if (sample) sample.addEventListener('click', function () { readInputs(); d.image = 'asset:cover'; draw(); });
        var save = $('msgSaveBtn');
        if (save) save.addEventListener('click', function () {
          readInputs();
          if (d.from === 'system') d.kind = 'system';
          if (d.kind === 'text' || d.kind === 'reply' || d.kind === 'call') {
            if (!(d.text || '').trim()) { E().toast(d.kind === 'call' ? 'Add a call label' : 'Write a message first'); return; }
          }
          if (d.kind === 'reply' && !(d.replyText || '').trim()) { E().toast('Add the quoted message'); return; }
          if (d.kind === 'image' && !d.image) { E().toast('Pick an image first'); return; }
          if (d.kind === 'sticker' && !d.text) { E().toast('Pick a sticker'); return; }
          if ((d.text || '').length > 10000) { E().toast('Message is too long'); return; }
          var item = {
            id: d.id || uid(), from: d.from, kind: d.kind, text: d.text || '', image: d.image || '',
            time: d.time || '9:41', reactions: d.reactions || [], replyText: d.replyText || '',
            replyName: d.replyName || p.contact.name,
            sender: (p.isGroup && !isAI && d.from === 'them') ? (d.sender || '').trim() : '',
            hideTime: !!d.hideTime, edited: !!d.edited
          };
          pushUndo(p);
          if (isNew) {
            if (item.from === 'system') item.kind = 'system';
            if (E().getVal('addPosition') === 'Top') p.messages.unshift(item); else p.messages.push(item);
          } else {
            p.messages[idx] = item;
          }
          touch(p); saveProjects();
          E().closeSheet();
          UI.renderEditor(); UI.renderRecent(); UI.renderChats();
          E().toast(isNew ? 'Message added' : 'Message saved');
        });
        Array.prototype.forEach.call(body.querySelectorAll('[data-move]'), function (b) {
          b.addEventListener('click', function () {
            readInputs();
            var dir = parseInt(b.dataset.move, 10);
            var j = idx + dir;
            if (j < 0 || j >= p.messages.length) { E().toast(dir < 0 ? 'Already first' : 'Already last'); return; }
            pushUndo(p);
            var curMsg = JSON.parse(JSON.stringify(d));
            var other = JSON.parse(JSON.stringify(p.messages[j]));
            p.messages[j] = curMsg;
            p.messages[idx] = other;
            touch(p); saveProjects(); E().closeSheet(); UI.renderEditor(); UI.renderRecent(); UI.renderChats(); E().toast('Moved');
          });
        });
        var dupe = body.querySelector('[data-dupe]');
        if (dupe) dupe.addEventListener('click', function () {
          readInputs();
          pushUndo(p);
          var copy = JSON.parse(JSON.stringify(d)); copy.id = uid(); copy.reactions = copy.reactions || [];
          p.messages.splice(idx + 1, 0, copy);
          touch(p); saveProjects(); E().closeSheet(); UI.renderEditor(); UI.renderRecent(); UI.renderChats(); E().toast('Duplicated');
        });
        var del = $('msgDeleteBtn');
        if (del) del.addEventListener('click', function () {
          var run = function () {
            pushUndo(p);
            p.messages.splice(idx, 1);
            touch(p); saveProjects(); E().closeSheet(); UI.renderEditor(); UI.renderRecent(); UI.renderChats(); E().toast('Message deleted');
          };
          if (E().getVal('confirmMsgDelete') === false) run();
          else E().confirmAction('Delete message?', 'This removes the message from this chat.', 'Delete', run);
        });
      }
      draw();
    },

    openDetailsSheet: function () {
      var self = this;
      var p = getProject(this.currentId);
      if (!p) return;
      var isAI = SKINS[p.skin].group === 'ai';
      var c = p.contact;
      var pBefore = snapshotProject(p);
      var appPushed = false;
      var temp = { avatar: c.avatar || '' };
      var app0 = p.appearance || {};
      var tempApp = { theme: app0.theme === 'dark' ? 'dark' : 'light', bg: app0.bg === 'gallery' ? 'gallery' : 'default', bgImage: app0.bgImage || '', bgDim: app0.bgDim == null ? 25 : app0.bgDim, bgBlur: app0.bgBlur || 0 };
      var tempDate = p.chatDate || todayISO();
      var tempPlat = p.platform || defaultPlatform(p.skin);
      var tempGroup = !!p.isGroup;
      var tempMembers = (p.members || p.groupMembers || []).slice();
      var tempVerified = !!c.verified;
      var tempUnread = c.unread ? 1 : 0;
      var appHtml = '<p class="msheet-label">Appearance</p>' +
        '<div class="msheet-chips" id="dtTheme" role="group" aria-label="Appearance">' +
        '<button type="button" class="mchip ' + (tempApp.theme === 'light' ? 'is-on' : '') + '" data-dttheme="light">Light</button>' +
        '<button type="button" class="mchip ' + (tempApp.theme === 'dark' ? 'is-on' : '') + '" data-dttheme="dark">Dark</button></div>' +
        '<p class="msheet-label">Interface</p>' + '<div class="msheet-chips" id="dtPlatform" role="group" aria-label="Interface">' +
        ((p.skin === 'android_sms') ? '' : '<button type="button" class="mchip ' + ((p.platform || defaultPlatform(p.skin)) === 'ios' ? 'is-on' : '') + '" data-dtplat="ios">iPhone</button>') +
        ((p.skin === 'imessage' || p.skin === 'iphone_sms') ? '' : '<button type="button" class="mchip ' + ((p.platform || defaultPlatform(p.skin)) === 'android' ? 'is-on' : '') + '" data-dtplat="android">Android</button>') +
        ((p.skin === 'imessage' || p.skin === 'iphone_sms') ? '<span class="mchip mchip-note">iPhone only</span>' : '') + ((p.skin === 'android_sms') ? '<span class="mchip mchip-note">Android only</span>' : '') + '</div>' +
        '<p class="msheet-label">Chat background</p>' +
        '<div class="msheet-chips" id="dtBg" role="group" aria-label="Chat background">' +
        '<button type="button" class="mchip ' + (tempApp.bg === 'default' ? 'is-on' : '') + '" data-dtbg="default">Default</button>' +
        '<button type="button" class="mchip ' + (tempApp.bg === 'gallery' ? 'is-on' : '') + '" data-dtbg="gallery">Gallery</button></div>' +
        '<div class="dt-bgpanel" id="dtBgPanel"' + (tempApp.bg === 'gallery' || tempApp.bgImage ? '' : ' hidden') + '>' +
        '<div class="msheet-imgrow dt-bgrow"><button type="button" class="msoft" id="dtBgPick">Choose photo</button>' +
        '<button type="button" class="msoft" id="dtBgClear">Remove photo</button><span class="dt-bghint" id="dtBgHint">' + (tempApp.bgImage ? 'Photo added' : 'No photo yet') + '</span></div>' +
        '<label class="msheet-field dt-slider"><span>Dim · <b id="dtDimVal">' + tempApp.bgDim + '%</b></span><input id="dtDim" type="range" min="0" max="65" value="' + tempApp.bgDim + '"></label>' +
        '<label class="msheet-field dt-slider"><span>Blur · <b id="dtBlurVal">' + tempApp.bgBlur + ' px</b></span><input id="dtBlur" type="range" min="0" max="12" value="' + tempApp.bgBlur + '"></label>' +
        '</div>';
      var h = '<div class="msheet">' +
        appHtml +
        '<label class="msheet-field"><span>Chat title (shown on Home)</span><input id="dtTitle" type="text" value="' + esc(p.title) + '" maxlength="40"></label>' +
        '<label class="msheet-field"><span>Conversation date</span><input id="dtDate" type="date" value="' + esc(p.chatDate || todayISO()) + '"></label>' +
        '<label class="msheet-field"><span>' + (isAI ? 'Assistant name' : (tempGroup ? 'Group name' : 'Contact name')) + '</span><input id="dtName" type="text" value="' + esc(c.name) + '" maxlength="32"></label>' +
        (isAI ? '' : '<label class="msheet-field"><span>Status line</span><input id="dtSub" type="text" value="' + esc(c.sub || '') + '" maxlength="28" placeholder="Active now"></label>' +
          '<label class="msheet-field"><span>Your name (shown as Me / You)</span><input id="dtMe" type="text" value="' + esc(p.meName || 'Me') + '" maxlength="20"></label>') +
        '<p class="msheet-label">' + (isAI ? 'Assistant photo' : (p.skin === 'iphone_sms' ? 'Contact photo (optional)' : 'Profile picture')) + '</p>' +
        '<div class="msheet-photo"><span class="dt-av" id="dtAvatarPrev">' + avatar({ name: c.name, avatar: temp.avatar }, '') + '</span><div class="msheet-imgrow"><button class="msoft" id="dtAvatarPick" type="button">' + (temp.avatar ? 'Change photo' : 'Choose photo') + '</button><button class="msoft" id="dtAvatarClear" type="button">Remove photo</button></div></div>' +
        '<p class="msheet-label">Contact badges</p><div class="msheet-chips">' +
        '<button type="button" class="mchip ' + (tempVerified ? 'is-on' : '') + '" id="dtVerified">Verified badge</button>' +
        '<button type="button" class="mchip ' + (tempUnread ? 'is-on' : '') + '" id="dtUnread">Unread badge</button></div>' +
        (isAI ? '' : '<p class="msheet-label">Group chat</p><div class="msheet-chips">' +
          '<button type="button" class="mchip ' + (tempGroup ? 'is-on' : '') + '" id="dtGroup">Group chat</button></div>' +
          '<div class="dt-group-panel" id="dtGroupPanel"' + (tempGroup ? '' : ' hidden') + '>' +
          '<div class="msheet-chips" id="dtMemberList"></div>' +
          '<div class="msheet-imgrow"><input id="dtMemberName" type="text" maxlength="40" placeholder="Add group member"><button type="button" class="msoft" id="dtMemberAdd">Add</button></div>' +
          '<p class="dt-bghint">Group messages can show a sender name for each member.</p></div>') +
        '<button class="msoft msheet-skin" type="button" id="dtChangeLook">' + skinGlyph(p.skin) + '<span>Look: ' + esc(SKINS[p.skin].name) + '</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
        '<button class="primary-btn" id="dtSave" type="button">Save details</button>' +
        '<button class="ghost-btn danger" id="dtDelete" type="button">Delete chat</button>' +
        '</div>';
      E().openSheet('Chat details', h);
      var body = $('sheetBody');
      function refreshPrev() {
        var prev = $('dtAvatarPrev');
        if (prev) prev.innerHTML = avatar({ name: ($('dtName') && $('dtName').value) || c.name, avatar: temp.avatar }, '');
        var pickBtn = $('dtAvatarPick');
        if (pickBtn) pickBtn.textContent = temp.avatar ? 'Change photo' : 'Choose photo';
      }
      function renderMembers() {
        var list = $('dtMemberList');
        if (!list) return;
        list.innerHTML = tempMembers.map(function (mem, i) {
          return '<button type="button" class="mchip is-on" data-dtmember="' + i + '" aria-label="Remove ' + esc(mem) + '">' + esc(mem) + ' ×</button>';
        }).join('');
        Array.prototype.forEach.call(list.querySelectorAll('[data-dtmember]'), function (b) {
          b.addEventListener('click', function () {
            tempMembers.splice(parseInt(b.dataset.dtmember, 10), 1);
            renderMembers();
          });
        });
      }
      function syncGroupUI() {
        var panel = $('dtGroupPanel');
        if (panel) panel.hidden = !tempGroup;
        var gb = $('dtGroup');
        if (gb) gb.classList.toggle('is-on', tempGroup);
        renderMembers();
      }
      renderMembers();
      var nm = $('dtName'); if (nm) nm.addEventListener('input', refreshPrev);
      $('dtAvatarPick').addEventListener('click', function () {
        if (!window.EscMedia) { E().toast('Image picker is not available'); return; }
        window.EscMedia.pick('avatar', 'gallery', function (ev) { temp.avatar = ev.ref; refreshPrev(); }, function (ev) {
          if (ev.error !== 'cancelled') E().toast(ev.message || 'Could not import the photo');
        });
      });
      var clr = $('dtAvatarClear');
      if (clr) clr.addEventListener('click', function () { temp.avatar = ''; refreshPrev(); });
      var ver = $('dtVerified');
      if (ver) ver.addEventListener('click', function () { tempVerified = !tempVerified; ver.classList.toggle('is-on', tempVerified); });
      var unr = $('dtUnread');
      if (unr) unr.addEventListener('click', function () { tempUnread = tempUnread ? 0 : 1; unr.classList.toggle('is-on', !!tempUnread); });
      var gb = $('dtGroup');
      if (gb) gb.addEventListener('click', function () { tempGroup = !tempGroup; syncGroupUI(); });
      var addMem = $('dtMemberAdd');
      if (addMem) addMem.addEventListener('click', function () {
        var inp = $('dtMemberName');
        var v = (inp && inp.value || '').trim();
        if (!v) { E().toast('Add a member name'); return; }
        if (tempMembers.length >= 100) { E().toast('A group can have at most 100 members'); return; }
        tempMembers.push(v.slice(0, 40));
        if (inp) inp.value = '';
        renderMembers();
      });
      var memInp = $('dtMemberName');
      if (memInp) memInp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); if (addMem) addMem.click(); }
      });
      function applyApp() {
        if (!appPushed) { pushUndoSnapshot(pBefore); appPushed = true; }
        var dateEl = $('dtDate'); if (dateEl && dateEl.value) tempDate = dateEl.value;
        p.appearance = { theme: tempApp.theme, bg: tempApp.bg, bgImage: tempApp.bgImage, bgDim: tempApp.bgDim, bgBlur: tempApp.bgBlur };
        p.chatDate = tempDate;
        p.platform = tempPlat;
        touch(p); saveProjects(); UI.renderEditor();
        if (UI.currentId) { UI.renderRecent(); UI.renderChats(); }
      }
      function syncAppUI() {
        Array.prototype.forEach.call(body.querySelectorAll('[data-dttheme]'), function (b) { b.classList.toggle('is-on', b.dataset.dttheme === tempApp.theme); });
        Array.prototype.forEach.call(body.querySelectorAll('[data-dtbg]'), function (b) { b.classList.toggle('is-on', b.dataset.dtbg === tempApp.bg); });
        Array.prototype.forEach.call(body.querySelectorAll('[data-dtplat]'), function (b) { b.classList.toggle('is-on', b.dataset.dtplat === tempPlat); });
        var panel = $('dtBgPanel'); if (panel) panel.hidden = !(tempApp.bg === 'gallery' || tempApp.bgImage);
        var hint = $('dtBgHint'); if (hint) hint.textContent = tempApp.bgImage ? 'Photo added' : 'No photo yet';
        var dim = $('dtDim'); if (dim) dim.value = tempApp.bgDim;
        var blur = $('dtBlur'); if (blur) blur.value = tempApp.bgBlur;
        var dv = $('dtDimVal'); if (dv) dv.textContent = tempApp.bgDim + '%';
        var bv = $('dtBlurVal'); if (bv) bv.textContent = tempApp.bgBlur + ' px';
      }
      var dtDateEl = $('dtDate');
      if (dtDateEl) dtDateEl.addEventListener('change', function () { if (dtDateEl.value) { tempDate = dtDateEl.value; applyApp(); } });
      Array.prototype.forEach.call(body.querySelectorAll('[data-dttheme]'), function (b) {
        b.addEventListener('click', function () { tempApp.theme = b.dataset.dttheme; syncAppUI(); applyApp(); });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-dtbg]'), function (b) {
        b.addEventListener('click', function () { tempApp.bg = b.dataset.dtbg; syncAppUI(); applyApp(); });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-dtplat]'), function (b) {
        b.addEventListener('click', function () { tempPlat = b.dataset.dtplat; syncAppUI(); applyApp(); E().toast('Interface: ' + (tempPlat === 'android' ? 'Android' : 'iPhone')); });
      });
      var bgPick = $('dtBgPick');
      if (bgPick) bgPick.addEventListener('click', function () {
        if (!window.EscMedia) { E().toast('Image picker is not available'); return; }
        window.EscMedia.pick('background', 'gallery', function (ev) {
          tempApp.bgImage = ev.ref; tempApp.bg = 'gallery'; syncAppUI(); applyApp(); E().toast('Background set');
        }, function (ev) { if (ev.error !== 'cancelled') E().toast(ev.message || 'Could not import the photo'); });
      });
      var bgClr = $('dtBgClear');
      if (bgClr) bgClr.addEventListener('click', function () { tempApp.bgImage = ''; tempApp.bg = 'default'; syncAppUI(); applyApp(); E().toast('Background removed'); });
      var dimS = $('dtDim');
      if (dimS) dimS.addEventListener('input', function () { tempApp.bgDim = parseInt(dimS.value, 10) || 0; var dv = $('dtDimVal'); if (dv) dv.textContent = tempApp.bgDim + '%'; applyApp(); });
      var blurS = $('dtBlur');
      if (blurS) blurS.addEventListener('input', function () { tempApp.bgBlur = parseInt(blurS.value, 10) || 0; var bv = $('dtBlurVal'); if (bv) bv.textContent = tempApp.bgBlur + ' px'; applyApp(); });
      var look = $('dtChangeLook');
      if (look) look.addEventListener('click', function () { E().closeSheet(); self.openPicker('switch', 'editor'); });
      $('dtSave').addEventListener('click', function () {
        var title = ($('dtTitle').value || '').trim();
        var name = ($('dtName').value || '').trim();
        if (!title) { E().toast('Add a chat title'); return; }
        if (!name) { E().toast(isAI ? 'Add an assistant name' : (tempGroup ? 'Add a group name' : 'Add a contact name')); return; }
        if (tempGroup && tempMembers.length > 100) { E().toast('A group can have at most 100 members'); return; }
        if (!appPushed) pushUndoSnapshot(pBefore);
        p.title = title.slice(0, 80);
        c.name = name.slice(0, 40);
        c.verified = !!tempVerified;
        if (tempUnread) c.unread = 1; else delete c.unread;
        if (!isAI) {
          c.sub = ($('dtSub').value || '').trim();
          if (tempGroup && !c.sub) c.sub = tempMembers.length + (tempMembers.length === 1 ? ' member' : ' members');
          if (tempGroup && !c.sub) c.sub = 'Group';
          p.meName = ($('dtMe').value || '').trim() || 'Me';
          p.isGroup = !!tempGroup;
          p.members = tempGroup ? tempMembers.slice() : [];
          p.groupMembers = p.members.slice();
          c.avatar = temp.avatar || '';
        } else {
          c.avatar = temp.avatar || '';
        }
        var dateSaveEl = $('dtDate'); if (dateSaveEl && dateSaveEl.value) tempDate = dateSaveEl.value;
        p.appearance = { theme: tempApp.theme, bg: tempApp.bg, bgImage: tempApp.bgImage, bgDim: tempApp.bgDim, bgBlur: tempApp.bgBlur };
        p.chatDate = tempDate;
        p.platform = tempPlat;
        touch(p); saveProjects(true);
        E().closeSheet(); E().toast('Details saved');
        UI.renderEditor(); UI.renderRecent(); UI.renderChats();
      });
      $('dtDelete').addEventListener('click', function () {
        E().closeSheet();
        var run = function () {
          flushProjects();
          projects = projects.filter(function (x) { return x.id !== p.id; });
          delete dirtyIds[p.id];
          if (isNative) EN.req('projectDelete', { id: p.id });
          UI.currentId = null;
          if (isNative) EN.req('sessionSet', { projectId: '' });
          clearHistory();
          E().showScreen('home'); UI.renderRecent(); UI.renderChats(); E().toast('Chat deleted');
        };
        if (E().getVal('confirmProjectDelete') === false) run();
        else E().confirmAction('Delete chat?', '"' + esc(p.title) + '" will be removed from this phone. This cannot be undone.', 'Delete', run);
      });
    },

    openExport: function () {
      if (!this.currentId) return;
      flushProjects();
      var fmt = E().getVal('imgFormat');
      this.exportFmt = fmt === 'JPEG' ? 'jpeg' : (fmt === 'WebP' ? 'webp' : 'png');
      E().showScreen('export');
      this.renderExport();
      var self = this;
      requestAnimationFrame(function () { self.scaleExport(); });
    },
    scaleExport: function () { scaleFrame($('exportStage'), $('exportFrame'), 470); },
    exportScalePercent: function () { return E().getVal('resolution') === 'Standard' ? 75 : 100; },
    renderExport: function () {
      var p = getProject(this.currentId);
      if (!p) return;
      var sb = E().getVal('statusBar') === true;
      var wm = E().getVal('watermark') === true;
      $('exportFrame').innerHTML = renderChat(p, { statusBar: sb, watermark: wm });
      Array.prototype.forEach.call(document.querySelectorAll('#screen-export .f-chip'), function (c) {
        c.classList.toggle('is-on', c.dataset.fmt === UI.exportFmt);
      });
      var ext = this.exportFmt === 'png' ? '.png' : (this.exportFmt === 'webp' ? '.webp' : '.jpg');
      var prefix = E().getVal('filePrefix') || 'escape_';
      var slug = (p.title || 'chat').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'chat';
      var dpr = window.devicePixelRatio || 1;
      var pct = this.exportScalePercent();
      var w = Math.round((window.innerWidth || 390) * dpr * pct / 100);
      var h = Math.round((window.innerHeight || 844) * dpr * pct / 100);
      var fmtLabel = this.exportFmt === 'png' ? 'PNG' : (this.exportFmt === 'webp' ? 'WebP' : 'JPEG ' + (E().getVal('quality') || 95) + '%');
      $('exportMeta').textContent = w + ' × ' + h + ' px · ' + fmtLabel + ' · ' + (sb ? 'chat status bar on' : 'no status bar') + ' · ' + (wm ? 'watermark on' : 'no watermark') + ' · ' + prefix + slug + ext + (p.lastExport ? ' · last export: ' + p.lastExport.fileName : '');
      var self = this;
      requestAnimationFrame(function () { self.scaleExport(); });
    },
    buildExportLayer: function (p) {
      var sb = E().getVal('statusBar') === true;
      var wm = E().getVal('watermark') === true;
      var layer = $('exportCaptureLayer');
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'exportCaptureLayer';
        layer.setAttribute('aria-hidden', 'true');
        document.body.appendChild(layer);
      }
      layer.innerHTML = renderChat(p, { statusBar: sb, watermark: wm });
      layer.classList.add('is-on');
      return layer;
    },
    hideExportLayer: function () {
      var layer = $('exportCaptureLayer');
      if (layer) { layer.classList.remove('is-on'); layer.innerHTML = ''; }
    },
    doExport: function (share) {
      var self = this;
      var p = getProject(this.currentId);
      if (!p) return;
      if (!isNative) { E().toast('Native export is not available'); return; }
      E().toast('Rendering image...');
      this.buildExportLayer(p);
      var spec = {
        requestId: 'exp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        format: this.exportFmt,
        quality: parseInt(E().getVal('quality'), 10) || 95,
        statusBar: E().getVal('statusBar') === true,
        watermark: E().getVal('watermark') === true,
        scalePercent: this.exportScalePercent(),
        filePrefix: E().getVal('filePrefix') || 'escape_',
        title: p.title || 'chat'
      };
      var finish = function (r) {
        self.hideExportLayer();
        if (!r.ok) {
          E().toast(r.message || 'Export failed');
          if (E().buzz) E().buzz(20);
          return;
        }
        var rec = r.export || {};
        var keepCopy = function () {
          if (E().getVal('saveCopy') === false) return;
          p.lastExport = { fileName: rec.fileName, format: rec.format, width: rec.width, height: rec.height, createdAt: Date.now() };
          touch(p); saveProjects(true);
        };
        if (share) {
          var sh = EN.req('exportShare', { exportId: rec.exportId });
          if (!sh.ok) { E().toast(sh.message || 'Could not share the image'); return; }
          keepCopy();
          E().toast('Shared ' + rec.fileName);
        } else {
          var sv = EN.req('exportSave', { exportId: rec.exportId });
          if (!sv.ok) { E().toast(sv.message || 'Could not save the image'); return; }
          keepCopy();
          if (E().getVal('shareAfter') === true) {
            var sh2 = EN.req('exportShare', { exportId: rec.exportId });
            E().toast(sh2.ok ? 'Saved and opened share sheet: ' + rec.fileName : 'Saved to Pictures/Escape: ' + rec.fileName);
          } else {
            E().toast('Saved to Pictures/Escape: ' + rec.fileName);
          }
        }
        if (E().getVal('exportFeedback') !== false && E().buzz) E().buzz(12);
      };
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          setTimeout(function () {
            var r = EN.req('exportRender', spec);
            finish(r);
          }, 90);
        });
      });
    },

    openPresets: function () {
      this.renderPresets();
      E().showScreen('presets');
    },
    renderPresets: function () {
      var wrap = $('presetsList');
      if (!wrap) return;
      if (!presets.length) {
        wrap.innerHTML = '<div class="chats-empty">No presets yet.<button class="empty-cta" id="presetEmptyNew">New preset</button></div>';
        var b = $('presetEmptyNew');
        if (b) b.addEventListener('click', function () { UI.openPresetForm(null, { name: '', number: '', sec: 10 }); });
        return;
      }
      wrap.innerHTML = presets.map(function (pr) {
        return '<div class="preset-card">' +
          '<div class="preset-main"><span class="preset-av">' + (pr.photo ? '<img src="' + esc(asset(pr.photo)) + '" alt="">' : esc((pr.name || '?').charAt(0).toUpperCase())) + '</span>' +
          '<div class="preset-txt"><strong>' + esc(pr.name) + '</strong><span>' + esc(fmtPhone(pr.number)) + ' · ' + pr.sec + ' sec</span></div>' +
          '<button class="preset-more" data-pmenu="' + pr.id + '" aria-label="Preset options"><svg viewBox="0 0 24 24"><circle cx="12" cy="5.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="18.5" r="1.5"/></svg></button></div>' +
          '<div class="preset-actions"><button type="button" class="preset-start" data-pstart="' + pr.id + '">' + IC.phone + '<span>Start call in ' + pr.sec + ' sec</span></button></div>' +
          '</div>';
      }).join('');
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-pstart]'), function (b) {
        b.addEventListener('click', function () {
          if (b.dataset.busy) return;
          var pr = presets.filter(function (x) { return x.id === b.dataset.pstart; })[0];
          if (!pr) return;
          if (E().buzz) E().buzz(10);
          var lbl = b.querySelector('span');
          var orig = lbl ? lbl.textContent : '';
          b.dataset.busy = '1';
          b.disabled = true;
          if (lbl) lbl.textContent = 'Starting...';
          setTimeout(function () {
            E().startCall(pr.name, pr.number, pr.sec, pr.photo || '', 'preset');
            setTimeout(function () {
              if (lbl) lbl.textContent = orig;
              b.disabled = false;
              delete b.dataset.busy;
            }, 260);
          }, 200);
        });
      });
      Array.prototype.forEach.call(wrap.querySelectorAll('[data-pmenu]'), function (b) {
        b.addEventListener('click', function () {
          var pr = presets.filter(function (x) { return x.id === b.dataset.pmenu; })[0];
          if (!pr) return;
          var h = '<div class="menu-list">' +
            '<button class="menu-row" data-pm="edit"><span>Edit preset</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
            '<button class="menu-row" data-pm="dupe"><span>Duplicate</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
            '<button class="menu-row danger" data-pm="del"><span>Delete</span><svg class="ic" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' +
            '</div><button class="sheet-close">Close</button>';
          E().openSheet(pr.name, h);
          var sbody = $('sheetBody');
          Array.prototype.forEach.call(sbody.querySelectorAll('[data-pm]'), function (mb) {
            mb.addEventListener('click', function () {
              var act = mb.dataset.pm;
              if (act === 'edit') { UI.openPresetForm(pr.id, { name: pr.name, number: pr.number, sec: pr.sec, photo: pr.photo || '' }); return; }
              if (act === 'dupe') {
                E().closeSheet();
                presets.push({ id: uid('c'), name: (pr.name + ' copy').slice(0, 40), number: pr.number, sec: pr.sec, photo: pr.photo || '' });
                savePresets(); UI.renderPresets(); E().toast('Preset duplicated');
                return;
              }
              if (act === 'del') {
                E().closeSheet();
                var run = function () { presets = presets.filter(function (x) { return x.id !== pr.id; }); savePresets(); UI.renderPresets(); E().toast('Preset deleted'); };
                if (E().getVal('confirmProjectDelete') === false) run();
                else E().confirmAction('Delete preset?', '"' + esc(pr.name) + '" will be removed.', 'Delete', run);
              }
            });
          });
          var cb = sbody.querySelector('.sheet-close');
          if (cb) cb.addEventListener('click', function () { E().closeSheet(); });
        });
      });
    },
    openPresetForm: function (id, prefill) {
      var pr = id ? presets.filter(function (x) { return x.id === id; })[0] : null;
      var d = { name: prefill.name || '', number: prefill.number || '', sec: prefill.sec || 10, photo: prefill.photo || '' };
      function photoPrevHtml() {
        return d.photo ? '<img src="' + esc(asset(d.photo)) + '" alt="">' : '<span>' + esc((d.name || '?').charAt(0).toUpperCase()) + '</span>';
      }
      var h = '<div class="msheet">' +
        '<p class="msheet-label">Caller photo · optional</p><div class="msheet-photo"><span class="dt-av preset-av-prev" id="prPhotoPrev">' + photoPrevHtml() + '</span><div class="msheet-imgrow"><button class="msoft" id="prPhotoPick" type="button">Choose photo</button><button class="msoft" id="prPhotoClear" type="button">Remove photo</button></div></div>' +
        '<label class="msheet-field"><span>Caller name</span><input id="prName" type="text" value="' + esc(d.name) + '" placeholder="e.g. Mom" maxlength="40"></label>' +
        '<label class="msheet-field"><span>Caller number · optional</span><input id="prNumber" type="tel" value="' + esc(d.number) + '" placeholder="+91 98••• ••210" maxlength="20"></label>' +
        '<p class="msheet-label">When should it ring?</p><div class="msheet-chips" id="prDelay">' + [5, 10, 20, 30].map(function (s) {
          return '<button type="button" class="mchip ' + (d.sec === s ? 'is-on' : '') + '" data-psec="' + s + '">' + s + ' sec</button>';
        }).join('') + '</div>' +
        '<button class="primary-btn" id="prSave" type="button">' + (id ? 'Save preset' : 'Create preset') + '</button>' +
        (id ? '<button class="ghost-btn danger" id="prDelete" type="button">Delete preset</button>' : '') +
        '</div>';
      E().openSheet(id ? 'Edit preset' : 'New preset', h);
      var body = $('sheetBody');
      Array.prototype.forEach.call(body.querySelectorAll('[data-psec]'), function (b) {
        b.addEventListener('click', function () {
          d.sec = parseInt(b.dataset.psec, 10);
          Array.prototype.forEach.call(body.querySelectorAll('[data-psec]'), function (x) { x.classList.toggle('is-on', x === b); });
        });
      });
      function refreshPhoto() {
        var el = $('prPhotoPrev');
        if (el) el.innerHTML = photoPrevHtml();
      }
      $('prPhotoPick').addEventListener('click', function () {
        if (!window.EscMedia) { E().toast('Image picker is not available'); return; }
        var nm = $('prName');
        if (nm) d.name = nm.value;
        window.EscMedia.pick('caller_photo', 'gallery', function (ev) {
          d.photo = ev.ref; refreshPhoto(); E().toast('Caller photo added');
        }, function (ev) { if (ev.error !== 'cancelled') E().toast(ev.message || 'Could not import the photo'); });
      });
      $('prPhotoClear').addEventListener('click', function () { d.photo = ''; refreshPhoto(); });
      $('prSave').addEventListener('click', function () {
        var name = ($('prName').value || '').trim();
        if (!name) { E().toast('Add a caller name'); return; }
        if (name.length > 40) { E().toast('Caller name is too long'); return; }
        var number = ($('prNumber').value || '').trim();
        if (number) {
          var compact = number.replace(/[\s\-().]/g, '');
          if (!/^\+?\d{2,19}$/.test(compact)) { E().toast('Enter 2 to 19 digits, or leave the number blank'); return; }
        }
        if (presets.length >= 100 && !id) { E().toast('You can keep up to 100 presets'); return; }
        if (id) { pr.name = name; pr.number = number; pr.sec = d.sec; pr.photo = d.photo || ''; }
        else presets.push({ id: uid('c'), name: name, number: number, sec: d.sec, photo: d.photo || '' });
        if (!savePresets()) return;
        E().closeSheet(); E().toast(id ? 'Preset saved' : 'Preset created');
        if ($('screen-presets').classList.contains('active')) UI.renderPresets();
      });
      var pd = $('prDelete');
      if (pd) pd.addEventListener('click', function () {
        E().closeSheet();
        var run = function () { presets = presets.filter(function (x) { return x.id !== id; }); savePresets(); UI.renderPresets(); E().toast('Preset deleted'); };
        if (E().getVal('confirmProjectDelete') === false) run();
        else E().confirmAction('Delete preset?', '"' + esc(pr.name) + '" will be removed.', 'Delete', run);
      });
    }
  };

  if (seededNow) {
    projects.forEach(function (p) { saveProjectNow(p); });
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  }

  window.EscapeUI = UI;
})();
