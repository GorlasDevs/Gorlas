// ================= GORLAS LOBBY COMPUTER (Stage 2) =================
(function () {
  var KEY = 'gorlas-settings-v1';
  var COLORS = ['#ff4d4d', '#ff9f1a', '#ffd93b', '#58d36a', '#2fbf9b', '#2d9bf0',
                '#4d4dff', '#a855f7', '#ff5ea8', '#8b5a2b', '#ffffff', '#4a4a4a'];

    // ---------- BLOCKED NAMES ----------
  // Add your own words to either list (lowercase, in quotes, with a comma after each).
  // BLOCKED_ANYWHERE: blocked if the word appears anywhere inside a name.
  var BLOCKED_ANYWHERE = ['fuck', 'shit', 'bitch', 'cunt', 'whore', 'slut', 'nazi', 'hitler',
                          'porn', 'dick', 'penis', 'vagina', 'pussy', 'kkk', 'nigga', 'nigger', 'faggot', 'fag'];
  // BLOCKED_EXACT: only blocked when it is the whole name (so CLASS and HELLO are fine).
  var BLOCKED_EXACT = ['ass', 'damn', 'hell', 'sex', 'tit', 'tits', 'boob', 'boobs', 'butt',
                       'poop', 'crap', 'piss', 'anus', 'cock', 'rape'];

  // Turns "5H1T" into "shit" and drops anything that isn't a letter
  function cleanName(name, stripEndDigits) {
    var s = String(name).toLowerCase();
    if (stripEndDigits) s = s.replace(/[0-9]+$/, '');
    var map = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '$': 's', '@': 'a' };
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (map[ch]) out += map[ch];
      else if (ch >= 'a' && ch <= 'z') out += ch;
    }
    return out;
  }
  function squash(s) { return s.replace(/(.)\1+/g, '$1'); }   // "shiiit" -> "shit"

  function isBlocked(name) {
    var full = cleanName(name, false), stripped = cleanName(name, true), i;
    if (!full) return false;
    if (BLOCKED_EXACT.indexOf(full) >= 0 || BLOCKED_EXACT.indexOf(stripped) >= 0) return true;
    var sq = squash(full);
    for (i = 0; i < BLOCKED_ANYWHERE.length; i++) {
      var w = BLOCKED_ANYWHERE[i];
      if (full.indexOf(w) >= 0 || sq.indexOf(squash(w)) >= 0) return true;
    }
    return false;
  }
  function makeCode() {
    var letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ', c = '';
    for (var i = 0; i < 4; i++) c += letters.charAt(Math.floor(Math.random() * letters.length));
    return c;
  }

  var defaults = {
    name: 'Player' + (100 + Math.floor(Math.random() * 900)),
    color: '#ff4d4d',
    turn: 100,
    room: makeCode()
  };

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      return Object.assign({}, defaults, s || {});
    } catch (e) { return Object.assign({}, defaults); }
  }
  var settings = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {}
  }
  save();

  // Later stages read the player's saved choices from here
  window.Gorlas = { settings: settings, save: save };

  // ---------- helpers ----------
  function make(parent, tag, attrs) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }

  function label(parent, value, x, y, w, color) {
    return make(parent, 'a-text', { value: value, align: 'center', width: w,
      color: color || '#ffffff', position: x + ' ' + y + ' 0.01' });
  }

  var audioCtx;
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'square'; o.frequency.value = 660; g.gain.value = 0.05;
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + 0.06);
    } catch (e) {}
  }

  function button(parent, text, x, y, w, h, color, fn) {
    var b = make(parent, 'a-plane', { position: x + ' ' + y + ' 0.01', width: w, height: h,
      color: color, class: 'clickable' });
    var tw = Math.min(w * 0.9 * 40 / Math.max(text.length, 5), h * 12);
    make(b, 'a-text', { value: text, align: 'center', color: '#ffffff', width: tw, position: '0 0 0.01' });
    b.addEventListener('mouseenter', function () { b.setAttribute('scale', '1.08 1.08 1'); });
    b.addEventListener('mouseleave', function () { b.setAttribute('scale', '1 1 1'); });
    b.addEventListener('click', function () { beep(); fn(); });
    return b;
  }

  // On-screen keyboard (letters + numbers)
  function keyboard(p, state, maxLen) {
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    make(p, 'a-plane', { position: '0 0.52 0.005', width: 1.8, height: 0.22, color: '#06182c' });
    var disp = label(p, state.value + '_', 0, 0.52, 3, '#ffffff');
    function upd() { disp.setAttribute('value', state.value + '_'); }
    chars.split('').forEach(function (c, i) {
      var col = i % 12, row = Math.floor(i / 12);
      button(p, c, (col - 5.5) * 0.25, 0.15 - row * 0.25, 0.22, 0.22, '#3a4a66', function () {
        if (state.value.length < maxLen) { state.value += c; upd(); }
      });
    });
    button(p, 'DELETE', -1.0, -0.65, 0.8, 0.28, '#c0392b', function () {
      state.value = state.value.slice(0, -1); upd();
    });
    button(p, 'CLEAR', -0.15, -0.65, 0.8, 0.28, '#7f8c8d', function () {
      state.value = ''; upd();
    });
  }

  // ---------- the computer ----------
  AFRAME.registerComponent('lobby-computer', {
    init: function () {
      this.screen = make(this.el, 'a-entity', { position: '0 1.8 -0.14' });
      make(this.screen, 'a-plane', { width: 3.3, height: 1.9, color: '#0b2a4a' });
      this.page = null;
      this.tinted = [];
      this.nameTag = null;
      this.buildPreview();
      this.refreshLook();
      this.applyTurn();
      this.show('menu');
    },

    // Character standing next to the computer so you can see your color and name
    buildPreview: function () {
      var self = this;
      var g = make(this.el.sceneEl, 'a-entity', { position: '4 0 -6', rotation: '0 -20 0' });
      make(g, 'a-cylinder', { radius: 0.8, height: 0.1, position: '0 0.05 0', color: '#ffd166' });
      function body(tag, attrs) { var e = make(g, tag, attrs); self.tinted.push(e); return e; }
      body('a-sphere', { radius: 0.45, position: '0 0.95 0', scale: '1 1.2 0.8' });
      body('a-sphere', { radius: 0.3, position: '0 1.75 0' });
      body('a-cylinder', { radius: 0.13, height: 0.5, position: '-0.2 0.35 0' });
      body('a-cylinder', { radius: 0.13, height: 0.5, position: '0.2 0.35 0' });
      body('a-cylinder', { radius: 0.1, height: 1.2, position: '-0.65 0.8 0', rotation: '0 0 8' });
      body('a-cylinder', { radius: 0.1, height: 1.2, position: '0.65 0.8 0', rotation: '0 0 -8' });
      body('a-sphere', { radius: 0.15, position: '-0.72 0.2 0' });
      body('a-sphere', { radius: 0.15, position: '0.72 0.2 0' });
      make(g, 'a-sphere', { radius: 0.2, position: '0 1.7 0.17', scale: '1 0.9 0.6', color: '#f2d1b3' });
      make(g, 'a-sphere', { radius: 0.06, position: '-0.1 1.8 0.26', color: '#ffffff' });
      make(g, 'a-sphere', { radius: 0.06, position: '0.1 1.8 0.26', color: '#ffffff' });
      make(g, 'a-sphere', { radius: 0.03, position: '-0.1 1.8 0.31', color: '#111111' });
      make(g, 'a-sphere', { radius: 0.03, position: '0.1 1.8 0.31', color: '#111111' });
      this.nameTag = make(g, 'a-text', { value: settings.name, align: 'center', width: 3,
        position: '0 2.35 0', color: '#ffffff' });
    },

    refreshLook: function () {
      this.tinted.forEach(function (e) { e.setAttribute('color', settings.color); });
      if (this.nameTag) this.nameTag.setAttribute('value', settings.name);
    },

    applyTurn: function () {
      var rig = document.querySelector('#rig');
      if (rig) rig.setAttribute('temp-move', 'turnSpeed', settings.turn);
    },

    show: function (name) {
      if (this.page) this.screen.removeChild(this.page);
      this.page = make(this.screen, 'a-entity', {});
      this[name + 'Page'](this.page);
      setTimeout(function () {
        document.querySelectorAll('[raycaster]').forEach(function (r) {
          if (r.components && r.components.raycaster) r.components.raycaster.refreshObjects();
        });
      }, 50);
    },

    header: function (p, title) {
      var self = this;
      label(p, title, 0, 0.8, 2.2, '#ffe066');
      button(p, 'BACK', -1.3, 0.8, 0.5, 0.22, '#555f73', function () { self.show('menu'); });
    },

    // ---------- MENU ----------
    menuPage: function (p) {
      var self = this;
      label(p, 'GORLAS COMPUTER', 0, 0.78, 3.2, '#7CFFB2');
      label(p, 'Hello, ' + settings.name + '!', 0, 0.55, 2.4, '#ffffff');
      button(p, 'ROOM', -0.85, 0.15, 1.5, 0.4, '#2d7ff9', function () { self.show('room'); });
      button(p, 'NAME', 0.85, 0.15, 1.5, 0.4, '#2fb36b', function () { self.show('name'); });
      button(p, 'COLOR', -0.85, -0.4, 1.5, 0.4, '#e0489a', function () { self.show('color'); });
      button(p, 'TURN', 0.85, -0.4, 1.5, 0.4, '#f08a1c', function () { self.show('turn'); });
      label(p, 'Point at a button and pull the trigger (or click)', 0, -0.8, 2.6, '#9ad0ff');
    },

    // ---------- ROOM ----------
    roomPage: function (p) {
      var self = this;
      this.header(p, 'ROOM');
      label(p, 'YOUR ROOM CODE', 0, 0.5, 2, '#9ad0ff');
      label(p, settings.room, 0, 0.2, 4, '#ffe066');
      label(p, 'Tell your friends this code so they can join you', 0, -0.05, 2.6, '#ffffff');
      button(p, 'NEW ROOM', -0.8, -0.35, 1.4, 0.35, '#2fb36b', function () {
        settings.room = makeCode(); save(); self.show('room');
      });
      button(p, 'JOIN ROOM', 0.8, -0.35, 1.4, 0.35, '#2d7ff9', function () { self.show('join'); });
      label(p, 'Online rooms switch on in Stage 5', 0, -0.75, 2.4, '#ff9f9f');
    },

    joinPage: function (p) {
      var self = this;
      var state = { value: '' };
      this.header(p, 'JOIN A ROOM');
      keyboard(p, state, 4);
      var msg = label(p, 'Type the 4-letter room code', 0, 0.35, 2.2, '#9ad0ff');
      button(p, 'JOIN', 0.95, -0.65, 0.9, 0.28, '#2fb36b', function () {
        if (state.value.length !== 4) { msg.setAttribute('value', 'Room codes have 4 letters'); return; }
        settings.room = state.value; save(); self.show('room');
      });
    },

    // ---------- NAME ----------
    namePage: function (p) {
      var self = this;
      var state = { value: settings.name };
      this.header(p, 'NAME');
      keyboard(p, state, 12);
      var msg = label(p, 'Current name: ' + settings.name, 0, 0.35, 2.2, '#9ad0ff');
      button(p, 'SAVE', 0.95, -0.65, 0.9, 0.28, '#2fb36b', function () {
        if (state.value.length < 1) { msg.setAttribute('value', 'Type a name first'); return; }
        settings.name = state.value; save(); self.refreshLook();
        msg.setAttribute('value', 'Saved! Your name is ' + settings.name);
      });
    },

    // ---------- COLOR ----------
    colorPage: function (p) {
      var self = this;
      this.header(p, 'COLOR');
      label(p, 'Pick a color. Look at your character by the computer!', 0, 0.58, 2.8, '#9ad0ff');
      COLORS.forEach(function (c, i) {
        var x = (i % 6 - 2.5) * 0.45, y = 0.25 - Math.floor(i / 6) * 0.45;
        if (c === settings.color) {
          make(p, 'a-plane', { position: x + ' ' + y + ' 0.005', width: 0.46, height: 0.46, color: '#ffffff' });
        }
        button(p, '', x, y, 0.38, 0.38, c, function () {
          settings.color = c; save(); self.refreshLook(); self.show('color');
        });
      });
      label(p, 'Color saved automatically', 0, -0.7, 2.2, '#7CFFB2');
    },

    // ---------- TURN ----------
    turnPage: function (p) {
      var self = this;
      this.header(p, 'TURN');
      label(p, 'TURN SPEED', 0, 0.55, 2, '#9ad0ff');
      label(p, String(settings.turn), 0, 0.28, 4, '#ffe066');
      function setTurn(v) {
        settings.turn = Math.max(30, Math.min(220, v));
        save(); self.applyTurn(); self.show('turn');
      }
      button(p, '-', -0.9, 0.28, 0.4, 0.3, '#c0392b', function () { setTurn(settings.turn - 10); });
      button(p, '+', 0.9, 0.28, 0.4, 0.3, '#2fb36b', function () { setTurn(settings.turn + 10); });
      var presets = [['SLOW', 50], ['MEDIUM', 100], ['FAST', 160]];
      presets.forEach(function (pr, i) {
        var on = settings.turn === pr[1];
        button(p, pr[0], (i - 1) * 1.05, -0.12, 0.95, 0.35, on ? '#2fb36b' : '#2d7ff9', function () { setTurn(pr[1]); });
      });
      label(p, 'Turn with the RIGHT thumbstick. Try it, then come back!', 0, -0.55, 2.8, '#ffffff');
      label(p, 'Saved automatically', 0, -0.75, 2, '#7CFFB2');
    }
  });
})();
