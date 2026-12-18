/*
 * Jeleniowo Slash — hack'n'slash dla 1-4 graczy na jednym ekranie, sterowanie padem.
 * Celowo napisane w "starym" JavaScripcie (ES5: var, function, bez klas i strzałek),
 * żeby działało w przeglądarce PS4, która ma stary silnik WebKit.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Ustawienia
  // ---------------------------------------------------------------------------
  var W = 960, H = 540;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var ARENA = { x0: 34, y0: 80, x1: W - 34, y1: H - 22 };
  var MAXHP = 5;
  var MAXAMMO = 5, AMMO_PICK = 3; // strzały/rzuty bohatera; kołczan od hien-strzelców daje +3
  var SP_TIME = 0.45, SP_CD = 3.0, SP_REACH = 72;
  var DASH_TIME = 0.16, DASH_CD = 0.7, DASH_SPEED = 520;
  var REVIVE_TIME = 1.5;
  var FONT = 'Arial, Helvetica, sans-serif';

  var COLORS = [
    { main: '#e74c3c', dark: '#8e2a20', light: '#f5a097' },
    { main: '#3498db', dark: '#1c5a85', light: '#9fd0f2' },
    { main: '#2ecc71', dark: '#1a7a43', light: '#a3ecc2' },
    { main: '#f1c40f', dark: '#9a7c06', light: '#f9e48a' }
  ];

  // Postacie graczy. reach = zasięg broni, arc = szerokość cięcia (w radianach),
  // atkTime/atkCd = czas trwania ciosu i przerwa między ciosami, top = wysokość postaci nad środkiem.
  var HEROES = [
    { name: 'Kotek Witek', short: 'Witek', desc: 'miecz, tarcza i kusza', kind: 'cat', r: 15, top: 30, speed: 175,
      atkTime: 0.2, atkCd: 0.32, reach: 54, arc: 2.1, dmg: 1, kb: 190, style: 'swing', shield: true, shot: { charge: 1.1, kind: 'bolt', spd: 560, dmg: 2, cd: 0.9, kb: 200 },
      fur: '#f0a04b', dark: '#9a5718', light: '#fde3c0', whisk: 'rgba(60,30,10,0.7)' },
    { name: 'Myszoskoczek Leon', short: 'Leon', desc: 'dwie szable i łuk', kind: 'gerbil', r: 13, top: 25, speed: 195,
      atkTime: 0.15, atkCd: 0.21, reach: 48, arc: 2.0, dmg: 1, kb: 150, style: 'dual', shot: { charge: 0.75, kind: 'arrow', spd: 480, dmg: 1, cd: 0.45, kb: 90 },
      fur: '#d9a066', dark: '#8a5a2b', light: '#fbecd4', whisk: 'rgba(60,35,15,0.7)' },
    { name: 'Jeleń', short: 'Jeleń', desc: 'wielki miecz i oszczepy', kind: 'deer', r: 19, top: 46, speed: 160,
      atkTime: 0.3, atkCd: 0.5, reach: 74, arc: 2.5, dmg: 2, kb: 300, style: 'big', shot: { charge: 1.0, kind: 'javelin', spd: 400, dmg: 2, cd: 0.9, kb: 260, pierce: 3 },
      fur: '#a8693a', dark: '#5e3518', light: '#f1dcc0', whisk: '#2b1a10' },
    { name: 'Żabka Rzekotka', short: 'Rzekotka', desc: 'szpada i shurikeny', kind: 'frog', r: 14, top: 22, speed: 180,
      atkTime: 0.17, atkCd: 0.26, reach: 76, arc: 0.6, dmg: 1, kb: 170, style: 'thrust', shot: { charge: 0.65, kind: 'shuriken', spd: 430, dmg: 1, cd: 0.38, kb: 80 },
      fur: '#5cc84a', dark: '#2e7a24', light: '#c9f29a', whisk: '#1d4d17' },
    { name: 'Kotka Łatka', short: 'Łatka', desc: 'dwa sztylety i noże', kind: 'cat', rogue: true, r: 14, top: 28, speed: 205,
      atkTime: 0.2, atkCd: 0.24, reach: 54, arc: 1.2, dmg: 1, kb: 120, style: 'dual', shot: { charge: 0.8, kind: 'dagger', spd: 450, dmg: 1, cd: 0.55, kb: 100, n: 2, spread: 0.16 },
      fur: '#2a2a31', dark: '#0b0b0f', light: '#eeeef2', whisk: 'rgba(235,235,240,0.85)', eye: '#ffd23a' }
  ];

  var ETYPES = {
    grey:   { hp: 1,  speed: 140, r: 11, mass: 0.7, dmg: 1, score: 10,  col: '#a3a7ad', contact: true },  // szara grzywa: słaba, szybka, w stadzie
    blue:   { hp: 3,  speed: 75,  r: 14, mass: 1,   dmg: 1, score: 20,  col: '#2f7fe0', contact: false }, // niebieska grzywa: szabla, skórzana zbroja
    yellow: { hp: 3,  speed: 70,  r: 14, mass: 1,   dmg: 1, score: 25,  col: '#f2c230', contact: true },  // żółta grzywa: oszczepy, skórzana zbroja
    red:    { hp: 12, speed: 52,  r: 20, mass: 3,   dmg: 2, score: 70,  col: '#e03030', contact: false }, // czerwona grzywa: pełna zbroja, młot
    boss:   { hp: 40, speed: 45,  r: 36, mass: 12,  dmg: 2, score: 500, col: '#c0392b', contact: true }   // Sęp Czarnoksiężnik
  };

  // ---------------------------------------------------------------------------
  // Narzędzia
  // ---------------------------------------------------------------------------
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function angDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  // ---------------------------------------------------------------------------
  // Dźwięk (prosty syntezator, bez plików)
  // ---------------------------------------------------------------------------
  var actx = null;
  function unlockAudio() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { actx = new AC(); } catch (e) { actx = null; } }
    }
    if (actx && actx.state === 'suspended' && actx.resume) { try { actx.resume(); } catch (e2) {} }
  }
  function sfx(freq, dur, type, vol, freq2, delay) {
    if (!actx) return;
    try {
      var t = actx.currentTime + (delay || 0);
      var o = actx.createOscillator();
      var g = actx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
      g.gain.setValueAtTime(vol || 0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  var SND = {
    swing: function () { sfx(600, 0.07, 'triangle', 0.05, 250); },
    spin: function () { sfx(300, 0.3, 'sawtooth', 0.04, 900); },
    dash: function () { sfx(200, 0.12, 'triangle', 0.05, 500); },
    hit: function () { sfx(180, 0.08, 'square', 0.05, 90); },
    kill: function () { sfx(500, 0.12, 'square', 0.05, 1000); },
    hurt: function () { sfx(160, 0.25, 'sawtooth', 0.07, 60); },
    coin: function () { sfx(990, 0.06, 'square', 0.04); sfx(1320, 0.1, 'square', 0.04, null, 0.06); },
    heart: function () { sfx(520, 0.1, 'triangle', 0.07); sfx(780, 0.15, 'triangle', 0.07, null, 0.1); },
    join: function () { sfx(440, 0.08, 'square', 0.05); sfx(660, 0.12, 'square', 0.05, null, 0.08); },
    down: function () { sfx(400, 0.5, 'triangle', 0.08, 80); },
    revive: function () { sfx(400, 0.1, 'triangle', 0.07); sfx(600, 0.1, 'triangle', 0.07, null, 0.1); sfx(800, 0.2, 'triangle', 0.07, null, 0.2); },
    wave: function () { sfx(330, 0.15, 'square', 0.05); sfx(440, 0.15, 'square', 0.05, null, 0.15); sfx(550, 0.3, 'square', 0.05, null, 0.3); },
    clear: function () { sfx(523, 0.12, 'square', 0.05); sfx(659, 0.12, 'square', 0.05, null, 0.12); sfx(784, 0.12, 'square', 0.05, null, 0.24); sfx(1046, 0.4, 'square', 0.05, null, 0.36); },
    block: function () { sfx(1200, 0.08, 'square', 0.04, 600); sfx(1800, 0.06, 'triangle', 0.03); },
    enemySwing: function () { sfx(350, 0.1, 'sawtooth', 0.04, 150); },
    slam: function () { sfx(90, 0.35, 'square', 0.09, 40); },
    select: function () { sfx(700, 0.05, 'square', 0.04); },
    bow: function () { sfx(900, 0.08, 'triangle', 0.04, 300); },
    wood: function () { sfx(160, 0.08, 'square', 0.05, 110); },
    shoot: function () { sfx(700, 0.1, 'triangle', 0.03, 300); },
    empty: function () { sfx(180, 0.06, 'square', 0.04, 140); },
    ammo: function () { sfx(500, 0.12, 'triangle', 0.06, 900); },
    toss: function () { sfx(620, 0.07, 'triangle', 0.05, 240); },
    magic: function () { sfx(260, 0.6, 'sine', 0.07, 1100); },
    spell: function () { sfx(1200, 0.35, 'sawtooth', 0.04, 150); },
    roar: function () { sfx(120, 0.5, 'sawtooth', 0.08, 50); },
    over: function () { sfx(392, 0.3, 'triangle', 0.08); sfx(330, 0.3, 'triangle', 0.08, null, 0.3); sfx(262, 0.7, 'triangle', 0.08, null, 0.6); }
  };

  // ---------------------------------------------------------------------------
  // Muzyka w tle (grana na bieżąco przez syntezator, bez plików)
  // ---------------------------------------------------------------------------
  var music = { on: true, track: null, step: 0, nextT: 0, gain: null, noise: null };
  try { music.on = window.localStorage.getItem('jeleniowo_music') !== '0'; } catch (e) {}

  // Melodia: 8 ósemek na takt. Liczba = nuta (MIDI), '-' = przedłużenie, '.' = pauza.
  var BATTLE_MEL = [
    [69, 72, 76, 81, 79, 76, 72, 74],
    [77, 76, 72, 69, 72, '-', 77, 76],
    [76, 79, 84, 79, 76, 79, 81, 79],
    [74, 79, 83, 79, 74, '-', 71, 74],
    [81, '-', 79, 76, 77, 76, 74, 72],
    [77, '-', 76, 72, 69, 72, 74, 76],
    [79, '-', 84, 83, 81, 79, 76, 79],
    [76, '-', '-', 80, 83, '-', 76, '-']
  ];
  var TRACKS = {
    menu: {
      bpm: 96, lead: 'triangle', leadVol: 0.055, drums: false,
      roots: [48, 43, 45, 41], bassPat: [0, '.', 7, '.', 12, '.', 7, '.'],
      mel: [
        [72, 76, 79, 84, 79, 76, 72, 76],
        [67, 71, 74, 79, 74, 71, 67, 71],
        [69, 72, 76, 81, 76, 72, 69, 72],
        [65, 69, 72, 77, 76, '-', 74, '-']
      ]
    },
    battle: {
      bpm: 140, lead: 'square', leadVol: 0.022, drums: true,
      roots: [45, 41, 48, 43, 45, 41, 48, 40], bassPat: [0, 12, 0, 12, 0, 12, 0, 12], mel: BATTLE_MEL
    },
    boss: {
      bpm: 156, lead: 'sawtooth', leadVol: 0.02, drums: true, transpose: -12,
      roots: [45, 41, 48, 43, 45, 41, 48, 40], bassPat: [0, 0, 12, 0, 0, 12, 0, 12], mel: BATTLE_MEL
    }
  };

  function mFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function mNote(midi, t, dur, type, vol) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(mFreq(midi), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(music.gain);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function mNoise(t, dur, vol, hp) {
    if (!music.noise) {
      var len = Math.floor(actx.sampleRate * 0.3), buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      music.noise = buf;
    }
    var src = actx.createBufferSource(); src.buffer = music.noise;
    var g = actx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    var node = src;
    if (actx.createBiquadFilter) { var f = actx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; src.connect(f); node = f; }
    node.connect(g); g.connect(music.gain);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function mKick(t) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g); g.connect(music.gain);
    o.start(t); o.stop(t + 0.17);
  }
  function playStep(T, step, t, sd) {
    var bar = Math.floor(step / 8) % T.mel.length, i = step % 8, tr = T.transpose || 0;
    var m = T.mel[bar][i];
    if (typeof m === 'number') {
      var len = 1;
      while (i + len < 8 && T.mel[bar][i + len] === '-') len++;
      mNote(m + tr, t, sd * len * 0.95, T.lead, T.leadVol);
    }
    var bp = T.bassPat[i];
    if (typeof bp === 'number') mNote(T.roots[bar % T.roots.length] + bp, t, sd * 0.9, 'triangle', 0.07);
    if (T.drums) {
      if (i === 0 || i === 4) mKick(t);
      if (i === 2 || i === 6) mNoise(t, 0.12, 0.05, 1200);
      if (i % 2 === 1) mNoise(t, 0.03, 0.02, 6000);
    }
  }
  function musicSetTrack(name) {
    if (music.track === name) return;
    music.track = name; music.step = 0; music.nextT = 0;
  }
  function musicUpdate() {
    if (!actx || !music.track) return;
    try {
      if (!music.gain) { music.gain = actx.createGain(); music.gain.connect(actx.destination); }
      music.gain.gain.value = !music.on ? 0 : (state === 'pause' ? 0.3 : 0.8);
      if (!music.on) { music.nextT = 0; return; }
      var T = TRACKS[music.track], sd = 60 / T.bpm / 2;
      if (music.nextT < actx.currentTime - 0.3) music.nextT = actx.currentTime + 0.05;
      while (music.nextT < actx.currentTime + 0.25) {
        playStep(T, music.step, music.nextT, sd);
        music.nextT += sd;
        music.step = (music.step + 1) % (T.mel.length * 8);
      }
    } catch (e) { music.on = false; }
  }
  function toggleMusic() {
    music.on = !music.on;
    try { window.localStorage.setItem('jeleniowo_music', music.on ? '1' : '0'); } catch (e) {}
    SND.select();
  }

  // ---------------------------------------------------------------------------
  // Sterowanie: pady (Gamepad API) + klawiatura do testów na PC
  // ---------------------------------------------------------------------------
  // Standardowy układ pada: 0=X 1=Kółko 2=Kwadrat 3=Trójkąt 4=L1 5=R1 6=L2 7=R2
  // 8=SHARE 9=OPTIONS 10=L3 11=R3 12-15=krzyżak (góra, dół, lewo, prawo)
  var keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.keyCode] = true;
    if ([8, 9, 32, 37, 38, 39, 40].indexOf(e.keyCode) >= 0) e.preventDefault();
    unlockAudio();
  });
  window.addEventListener('keyup', function (e) { keys[e.keyCode] = false; });
  window.addEventListener('blur', function () { keys = {}; });
  window.addEventListener('mousedown', unlockAudio);
  window.addEventListener('touchstart', unlockAudio);

  var KB_LAYOUTS = [
    { id: 'kb1', up: [87], down: [83], left: [65], right: [68], atk: [74, 32], sp: [75], dash: [76, 16], opt: [13, 27, 80], tri: [81], shot: [73], test: [84] },
    { id: 'kb2', up: [38], down: [40], left: [37], right: [39], atk: [97, 190], sp: [98, 188], dash: [99, 191], opt: [13, 27, 80], tri: [8], shot: [101, 12], test: [84] }
  ];
  var BTN_KEYS = ['atk', 'sp', 'dash', 'opt', 'tri', 'shot', 'test', 'left', 'right', 'any'];
  var sources = {};
  var NULL_SRC = { mx: 0, my: 0, ax: 0, ay: 0, connected: false, prev: {} };

  function anyKey(list) { for (var i = 0; i < list.length; i++) if (keys[list[i]]) return true; return false; }

  function getPads() {
    try {
      if (navigator.getGamepads) return navigator.getGamepads() || [];
      if (navigator.webkitGetGamepads) return navigator.webkitGetGamepads() || [];
    } catch (e) {}
    return [];
  }
  function padBtn(p, n) {
    var b = p.buttons[n];
    if (b === undefined || b === null) return false;
    if (typeof b === 'object') return !!(b.pressed || b.value > 0.5);
    return b > 0.5;
  }
  function padAxis(p, n) {
    var v = p.axes[n];
    return (typeof v === 'number' && !isNaN(v)) ? v : 0;
  }
  function stick(x, y, dead) {
    var m = Math.sqrt(x * x + y * y);
    if (m < dead) return [0, 0];
    var k = Math.min(1, (m - dead) / (1 - dead)) / m;
    return [x * k, y * k];
  }
  function getSource(id, isPad) {
    var s = sources[id];
    if (!s) {
      s = sources[id] = { id: id, isPad: isPad, prev: {}, mx: 0, my: 0, ax: 0, ay: 0, connected: true };
      for (var i = 0; i < BTN_KEYS.length; i++) s[BTN_KEYS[i]] = false;
    }
    return s;
  }

  function pollInput() {
    var k, s, i, j;
    for (k in sources) {
      if (!sources.hasOwnProperty(k)) continue;
      s = sources[k];
      for (i = 0; i < BTN_KEYS.length; i++) s.prev[BTN_KEYS[i]] = s[BTN_KEYS[i]];
      s.seen = false;
    }

    var pads = getPads();
    for (i = 0; i < pads.length; i++) {
      var p = pads[i];
      if (!p || p.connected === false) continue;
      s = getSource('pad' + p.index, true);
      s.seen = true;
      s.pad = p;
      var L = stick(padAxis(p, 0), padAxis(p, 1), 0.25);
      var R = stick(padAxis(p, 2), padAxis(p, 3), 0.35);
      var dx = (padBtn(p, 15) ? 1 : 0) - (padBtn(p, 14) ? 1 : 0);
      var dy = (padBtn(p, 13) ? 1 : 0) - (padBtn(p, 12) ? 1 : 0);
      if (dx || dy) { var m = Math.sqrt(dx * dx + dy * dy); L = [dx / m, dy / m]; }
      s.mx = L[0]; s.my = L[1]; s.ax = R[0]; s.ay = R[1];
      s.atk = padBtn(p, 0);
      s.sp = padBtn(p, 2);
      s.dash = padBtn(p, 1) || padBtn(p, 5) || padBtn(p, 7);
      s.opt = padBtn(p, 9);
      s.tri = padBtn(p, 3);
      s.shot = padBtn(p, 3) || padBtn(p, 4) || padBtn(p, 6);
      s.test = padBtn(p, 4) && padBtn(p, 5);
      s.left = s.mx < -0.6; s.right = s.mx > 0.6;
      s.any = false;
      for (j = 0; j < p.buttons.length; j++) if (padBtn(p, j)) { s.any = true; break; }
    }

    for (i = 0; i < KB_LAYOUTS.length; i++) {
      var K = KB_LAYOUTS[i];
      s = getSource(K.id, false);
      s.seen = true;
      var kx = (anyKey(K.right) ? 1 : 0) - (anyKey(K.left) ? 1 : 0);
      var ky = (anyKey(K.down) ? 1 : 0) - (anyKey(K.up) ? 1 : 0);
      var km = Math.sqrt(kx * kx + ky * ky) || 1;
      s.mx = kx / km; s.my = ky / km; s.ax = 0; s.ay = 0;
      s.atk = anyKey(K.atk); s.sp = anyKey(K.sp); s.dash = anyKey(K.dash);
      s.opt = anyKey(K.opt); s.tri = anyKey(K.tri); s.shot = anyKey(K.shot); s.test = anyKey(K.test);
      s.left = s.mx < -0.6; s.right = s.mx > 0.6;
      s.any = s.atk || s.sp || s.dash || s.opt || s.tri || s.shot;
    }

    for (k in sources) {
      if (!sources.hasOwnProperty(k)) continue;
      s = sources[k];
      s.connected = s.seen;
      if (s.any && !s.prev.any) unlockAudio();
    }
  }
  function pressed(s, k) { return !!(s && s.connected && s[k] && !s.prev[k]); }
  function eachSource(fn) { for (var k in sources) if (sources.hasOwnProperty(k) && sources[k].connected) fn(sources[k]); }

  // Kółko w przeglądarce PS4 może działać jak "wstecz" — trzymamy gracza na stronie.
  try {
    if (window.history && history.pushState) {
      history.pushState({ game: 1 }, '');
      window.addEventListener('popstate', function () { try { history.pushState({ game: 1 }, ''); } catch (e) {} });
    }
  } catch (e) {}

  // ---------------------------------------------------------------------------
  // Stan gry
  // ---------------------------------------------------------------------------
  var state = 'lobby'; // lobby | test | play | pause | gameover
  var time = 0;
  var players = [];
  var enemies = [], projectiles = [], particles = [], pickups = [], texts = [], marks = [];
  var wave = 0, waveState = '', waveTimer = 0, spawnQueue = [], spawnTimer = 0;
  var banner = { text: '', sub: '', t: 0 };
  var shake = 0, swingCounter = 0, overTimer = 0;
  var best = 0;
  try { best = parseInt(window.localStorage.getItem('jeleniowo_best') || '0', 10) || 0; } catch (e) {}

  function playerBySrc(id) { for (var i = 0; i < players.length; i++) if (players[i].src === id) return players[i]; return null; }
  function playerBySlot(slot) { for (var i = 0; i < players.length; i++) if (players[i].slot === slot) return players[i]; return null; }
  function freeSlot() { for (var i = 0; i < 4; i++) if (!playerBySlot(i)) return i; return -1; }

  function newPlayer(srcId, slot) {
    var p = { src: srcId, slot: slot, col: COLORS[slot], swingSide: 1 };
    setHero(p, slot);
    resetPlayer(p);
    return p;
  }
  function setHero(p, idx) {
    p.heroIdx = (idx + HEROES.length) % HEROES.length;
    p.hero = HEROES[p.heroIdx];
    p.r = p.hero.r;
  }
  function resetPlayer(p) {
    placeAtEntry(p);
    p.hp = MAXHP; p.down = false; p.revive = 0;
    p.atkT = 0; p.atkCd = 0; p.spT = 0; p.spCd = 0; p.dashT = 0; p.dashCd = 0;
    p.dx = 0; p.dy = 0; p.kx = 0; p.ky = 0; p.inv = 0; p.walk = 0; p.swing = 0;
    p.score = 0; p.kills = 0; p.shotCd = 0; p.shotT = 0; p.charge = 0; p.ammo = MAXAMMO;
  }
  function addPlayer(srcId) {
    var slot = freeSlot();
    if (slot < 0) return null;
    var p = newPlayer(srcId, slot);
    players.push(p);
    players.sort(function (a, b) { return a.slot - b.slot; });
    SND.join();
    return p;
  }

  function showBanner(text, sub, tip) { banner.text = text; banner.sub = sub || ''; banner.tip = tip || ''; banner.t = 2.6; }
  function addText(x, y, text, col, size) { texts.push({ x: x, y: y, text: text, col: col || '#fff', t: 0, life: 1.0, size: size || 16 }); }
  function burst(x, y, n, col, spd, size) {
    for (var i = 0; i < n && particles.length < 400; i++) {
      var a = Math.random() * Math.PI * 2, v = rand(0.3, 1) * (spd || 150);
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), max: 0.6, col: col, size: size || rand(2, 4) });
    }
  }

  function startGame() {
    enemies = []; projectiles = []; particles = []; pickups = []; texts = []; marks = []; heroShots = [];
    for (var i = 0; i < players.length; i++) resetPlayer(players[i]);
    wave = 0;
    setLand(1);
    state = 'play';
    nextWave();
  }
  function isBoss(w) { return w > 0 && w % 4 === 0; }
  function nextWave() {
    wave++;
    spawnQueue = buildWave(wave);
    waveState = 'intro';
    waveTimer = 2.0;
    spawnTimer = 0;
    if (isBoss(wave)) showBanner('BOSS!', land.name, 'Sęp Czarnoksiężnik nadchodzi!');
    else showBanner('FALA ' + wave, land.name, land.tip);
    SND.wave();
  }
  function pickWeighted(pool) {
    var sum = 0, i;
    for (i = 0; i < pool.length; i++) sum += pool[i][1];
    var r = Math.random() * sum;
    for (i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) return pool[i][0]; }
    return pool[0][0];
  }
  function buildWave(n) {
    var np = Math.max(1, players.length), q = [], i;
    if (isBoss(n)) {
      q.push('boss');
      for (i = 0; i < 2 + np; i++) q.push(n >= 8 ? 'blue' : 'grey');
      return q;
    }
    var count = 2 + n * 2 + (np - 1) * 2;
    for (i = 0; i < count; i++) {
      var pool = [['blue', 3], ['grey', 2]];
      if (n >= 2) pool.push(['yellow', 1.5]);
      if (n >= 4) pool.push(['red', 0.6 + n * 0.05]);
      var t = pickWeighted(pool);
      if (t === 'grey') { q.push('grey'); q.push('grey'); if (n >= 3) q.push('grey'); } // szare chodzą stadami
      else q.push(t);
    }
    return q;
  }

  function makeEnemy(type, x, y) {
    var d = ETYPES[type];
    var hp = Math.ceil(d.hp * (1 + (wave - 1) * 0.07));
    if (type === 'boss') hp = 30 + players.length * 15 + wave * 3;
    var en = {
      type: type, x: x, y: y, r: d.r, hp: hp, maxhp: hp, mass: d.mass, dmg: d.dmg, score: d.score,
      speed: d.speed * (1 + Math.min(0.4, (wave - 1) * 0.02)),
      kx: 0, ky: 0, flash: 0, t: rand(0, 10), cd: rand(1, 3), mode: 'walk', modeT: 0, cx: 0, cy: 0,
      hits: {}, spawnT: 0.3, atkN: 0, dead: false, contact: d.contact, face: rand(0, Math.PI * 2),
      hasSpear: type === 'grey', cover: null, blockT: 0, slideDir: 1
    };
    if (type === 'yellow') en.cover = pickCover();
    return en;
  }
  function tooClose(x, y, d) {
    for (var i = 0; i < players.length; i++) if (!players[i].down && dist2(x, y, players[i].x, players[i].y) < d * d) return true;
    return false;
  }
  function spawnPoint() {
    var x = 0, y = 0, tries = 0;
    do {
      var side = Math.floor(Math.random() * 4);
      if (side === 0) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y0 + 18; }
      else if (side === 1) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y1 - 18; }
      else if (side === 2) { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 20, ARENA.y1 - 20); }
      else { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 20, ARENA.y1 - 20); }
      tries++;
    } while (tries < 25 && (tooClose(x, y, 170) || blockedAt(x, y, 22)));
    return [x, y];
  }
  function spawnFromQueue() {
    var type = spawnQueue.shift();
    var pt = type === 'boss' ? [W / 2, ARENA.y0 + 70] : spawnPoint();
    marks.push({ x: pt[0], y: pt[1], type: type, t: type === 'boss' ? 1.5 : 0.9, max: type === 'boss' ? 1.5 : 0.9 });
    if (type === 'boss') SND.roar();
  }
  function nearestNeedy(x, y) { // najbliższy gracz, któremu brakuje strzał
    var bestP = null, bd = 1e12;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.down || p.ammo >= MAXAMMO) continue;
      var d = dist2(x, y, p.x, p.y);
      if (d < bd) { bd = d; bestP = p; }
    }
    return bestP;
  }
  function nearestPlayer(x, y) {
    var bestP = null, bd = 1e12;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.down) continue;
      var d = dist2(x, y, p.x, p.y);
      if (d < bd) { bd = d; bestP = p; }
    }
    return bestP;
  }
  function shoot(x, y, ux, uy, spd, kind, dmg) {
    projectiles.push({ x: x, y: y, vx: ux * spd, vy: uy * spd, r: kind === 'arrow' ? 4 : (kind === 'magic' ? 7 : 6), kind: kind, dmg: dmg, life: 5 });
  }

  // ---------------------------------------------------------------------------
  // Gracze
  // ---------------------------------------------------------------------------
  function hurtPlayer(p, dmg, fx, fy) {
    if (p.down || p.inv > 0 || p.dashT > 0) return;
    p.hp -= dmg;
    p.inv = 1.0;
    var a = Math.atan2(p.y - fy, p.x - fx);
    p.kx = Math.cos(a) * 260; p.ky = Math.sin(a) * 260;
    shake = Math.max(shake, 6);
    burst(p.x, p.y, 8, p.col.main, 160);
    SND.hurt();
    if (p.hp <= 0) {
      p.hp = 0; p.down = true; p.revive = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
      addText(p.x, p.y - 30, 'POMOCY!', '#ff6b6b', 18);
      SND.down();
    }
  }

  function autoAim(p, range, cone) {
    range = range || 120; cone = cone || 1.2;
    var bestA = null, bd = range * range;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      var d = dist2(p.x, p.y, e.x, e.y);
      if (d < bd) {
        var a = Math.atan2(e.y - p.y, e.x - p.x);
        if (!e.dead && e.spawnT <= 0 && Math.abs(angDiff(a, p.face)) < cone) { bd = d; bestA = a; }
      }
    }
    if (bestA !== null) p.face = bestA;
  }

  function updatePlayer(p, dt) {
    var s = sources[p.src];
    var inp = (s && s.connected) ? s : NULL_SRC;
    p.atkT = Math.max(0, p.atkT - dt); p.atkCd = Math.max(0, p.atkCd - dt);
    p.spT = Math.max(0, p.spT - dt); p.spCd = Math.max(0, p.spCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt); p.inv = Math.max(0, p.inv - dt);
    p.shotCd = Math.max(0, (p.shotCd || 0) - dt); p.shotT = Math.max(0, (p.shotT || 0) - dt);

    var mx = inp.mx, my = inp.my;
    var moving = (mx * mx + my * my) > 0.04;

    if (p.down) {
      // Powalony gracz może się powoli czołgać w stronę przyjaciół
      p.x += mx * 45 * dt; p.y += my * 45 * dt;
      clampToArena(p);
      pushOut(p);
      return;
    }

    if (p.dashT > 0) {
      p.dashT -= dt;
      var dsp = DASH_SPEED * (inWater(p.x, p.y) ? 0.6 : 1);
      p.x += p.dx * dsp * dt; p.y += p.dy * dsp * dt;
      if (particles.length < 400) particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.col.light, size: 6 });
    } else {
      var sp = p.hero.speed * (p.atkT > 0 ? 0.6 : 1) * (p.spT > 0 ? 0.75 : 1) * (p.charge > 0 ? 0.6 : 1);
      if (inWater(p.x, p.y)) { sp *= 0.5; if (moving && Math.random() < dt * 10) burst(p.x, p.y + p.r * 0.6, 2, '#bfe3ff', 60, 3); }
      p.x += (mx * sp + p.kx) * dt; p.y += (my * sp + p.ky) * dt;
    }
    p.kx -= p.kx * Math.min(1, dt * 10); p.ky -= p.ky * Math.min(1, dt * 10);
    if (moving) p.walk += dt * 14;

    // Kierunek patrzenia: prawa gałka, a jak nie — kierunek ruchu
    var aiming = (inp.ax * inp.ax + inp.ay * inp.ay) > 0.25;
    if (aiming) p.face = Math.atan2(inp.ay, inp.ax);
    else if (moving && p.atkT <= 0) p.face = Math.atan2(my, mx);

    // Atak (można trzymać przycisk)
    if (inp.atk && p.atkCd <= 0 && p.spT <= 0 && p.dashT <= 0) {
      if (!aiming) autoAim(p);
      p.atkT = p.hero.atkTime; p.atkCd = p.hero.atkCd; p.swing = ++swingCounter;
      p.swingSide = -p.swingSide; // Leon tnie na zmianę lewą i prawą szablą
      SND.swing();
    }
    // Strzał albo rzut: trzeba trzymać trójkąt / L1, aż broń się naładuje
    if (inp.shot && p.ammo > 0 && p.spT <= 0 && p.dashT <= 0 && p.atkT <= 0) {
      p.charge = (p.charge || 0) + dt / p.hero.shot.charge;
      if (p.charge >= 1) {
        if (!aiming) autoAim(p, 420, 0.6);
        p.shotT = 0.25; p.charge = 0;
        p.ammo--;
        heroShoot(p);
        SND.toss();
      }
    } else {
      p.charge = 0;
      if (inp.shot && p.ammo <= 0 && pressed(inp, 'shot')) { // pusto: trzeba zebrać kołczan od hien-strzelców
        addText(p.x, p.y - p.hero.top - 14, 'brak strzał!', '#ffb0b0', 14);
        SND.empty();
      }
    }
    // Obrót z mieczem
    if (pressed(inp, 'sp') && p.spCd <= 0 && p.dashT <= 0) {
      p.spT = SP_TIME; p.spCd = SP_CD; p.atkT = 0; p.swing = ++swingCounter;
      SND.spin();
    }
    // Unik
    if (pressed(inp, 'dash') && p.dashCd <= 0) {
      var ddx = moving ? mx : Math.cos(p.face), ddy = moving ? my : Math.sin(p.face);
      var dm = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      p.dx = ddx / dm; p.dy = ddy / dm;
      p.dashT = DASH_TIME; p.dashCd = DASH_CD;
      SND.dash();
    }
    clampToArena(p);
    pushOut(p);
    playerHits(p);
  }

  var heroShots = [];
  function heroShoot(p) {
    var sh = p.hero.shot, n = sh.n || 1;
    for (var k = 0; k < n; k++) {
      var a = p.face + (n > 1 ? (k - (n - 1) / 2) * (sh.spread || 0.15) : 0), c = Math.cos(a), sn = Math.sin(a);
      heroShots.push({ x: p.x + c * (p.r + 4), y: p.y - 4 + sn * (p.r + 4), vx: c * sh.spd, vy: sn * sh.spd, r: sh.kind === 'javelin' ? 6 : 5,
        kind: sh.kind, dmg: sh.dmg, kb: sh.kb || 120, pierce: sh.pierce || 1, life: 1.5, p: p, hit: [], rot: 0 });
    }
  }
  function damageBarricade(idx, dmg, p, x, y) {
    var bb = obstacles[idx];
    bb.hp -= dmg;
    burst(x, y, 6, '#a3703c', 120);
    SND.wood();
    if (bb.hp <= 0) {
      burst(bb.x, bb.y, 24, '#a3703c', 200, 5);
      obstacles.splice(idx, 1);
      if (p) { p.score += 15; addText(bb.x, bb.y - 20, '+15', p.col.light); }
      shake = Math.max(shake, 4);
    }
  }
  function updateHeroShots(dt) {
    for (var i = heroShots.length - 1; i >= 0; i--) {
      var hs = heroShots[i], j;
      hs.x += hs.vx * dt; hs.y += hs.vy * dt; hs.life -= dt; hs.rot += dt * 22;
      var gone = hs.life <= 0 || hs.x < ARENA.x0 || hs.x > ARENA.x1 || hs.y < ARENA.y0 || hs.y > ARENA.y1;
      if (!gone && projectileBlocked(hs)) { gone = true; burst(hs.x, hs.y, 4, '#9b6b3a', 80); }
      if (!gone) {
        for (j = obstacles.length - 1; j >= 0; j--) {
          var bb = obstacles[j];
          if (bb.kind !== 'barricade') continue;
          if (Math.abs(hs.x - bb.x) < bb.w / 2 + hs.r && Math.abs(hs.y - bb.y) < bb.h / 2 + hs.r) { damageBarricade(j, hs.dmg, hs.p, hs.x, hs.y); gone = true; break; }
        }
      }
      if (!gone) {
        for (j = 0; j < enemies.length; j++) {
          var e = enemies[j];
          if (e.dead || e.spawnT > 0 || hs.hit.indexOf(e) >= 0) continue;
          var rr = hs.r + e.r;
          if (dist2(hs.x, hs.y, e.x, e.y) < rr * rr) {
            hs.hit.push(e);
            damageEnemy(e, hs.dmg, hs.x - hs.vx * 0.05, hs.y - hs.vy * 0.05, hs.kb, hs.p);
            hs.pierce--;
            if (hs.pierce <= 0) { gone = true; break; }
          }
        }
      }
      if (gone) heroShots.splice(i, 1);
    }
  }

  function clampToArena(o) {
    o.x = clamp(o.x, ARENA.x0 + o.r, ARENA.x1 - o.r);
    o.y = clamp(o.y, ARENA.y0 + o.r, ARENA.y1 - o.r);
  }

  function playerHits(p) {
    var reach, full;
    if (p.spT > 0) { reach = SP_REACH; full = true; }
    else if (p.atkT > 0) { reach = p.hero.reach; full = false; }
    else return;
    var arc = p.hero.arc;
    var dmg = full ? 2 : p.hero.dmg, kb = full ? 280 : p.hero.kb;
    var i;
    for (i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead || e.spawnT > 0 || e.hits[p.slot] === p.swing) continue;
      var dx = e.x - p.x, dy = e.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > reach + e.r) continue;
      if (!full && d > p.r + e.r + 2 && Math.abs(angDiff(Math.atan2(dy, dx), p.face)) > arc / 2 + 0.25) continue;
      e.hits[p.slot] = p.swing;
      damageEnemy(e, dmg, p.x, p.y, kb, p);
    }
    // Barykady da się rozwalić
    for (i = obstacles.length - 1; i >= 0; i--) {
      var bb = obstacles[i];
      if (bb.kind !== 'barricade' || bb.hits[p.slot] === p.swing) continue;
      var qx = clamp(p.x, bb.x - bb.w / 2, bb.x + bb.w / 2), qy = clamp(p.y, bb.y - bb.h / 2, bb.y + bb.h / 2);
      var bdx = qx - p.x, bdy = qy - p.y, bd = Math.sqrt(bdx * bdx + bdy * bdy);
      if (bd > reach) continue;
      if (!full && bd > p.r + 4 && Math.abs(angDiff(Math.atan2(bdy, bdx), p.face)) > arc / 2 + 0.25) continue;
      bb.hits[p.slot] = p.swing;
      damageBarricade(i, dmg, p, qx, qy);
    }
    // Broń niszczy pociski wrogów
    for (i = projectiles.length - 1; i >= 0; i--) {
      var pr = projectiles[i];
      var pdx = pr.x - p.x, pdy = pr.y - p.y, pd = Math.sqrt(pdx * pdx + pdy * pdy);
      if (pd > reach + pr.r) continue;
      if (!full && Math.abs(angDiff(Math.atan2(pdy, pdx), p.face)) > arc / 2 + 0.25) continue;
      burst(pr.x, pr.y, 6, '#fff', 120);
      projectiles.splice(i, 1);
      p.score += 5;
    }
  }

  function damageEnemy(e, dmg, fx, fy, kb, p) {
    e.hp -= dmg;
    e.flash = 0.12;
    var a = Math.atan2(e.y - fy, e.x - fx);
    e.kx += Math.cos(a) * kb / e.mass; e.ky += Math.sin(a) * kb / e.mass;
    burst(e.x, e.y, 5, '#ffffff', 130);
    SND.hit();
    if (e.hp <= 0) killEnemy(e, p);
  }

  function dropPickup(x, y, type) {
    var a = Math.random() * Math.PI * 2, v = rand(40, 120);
    pickups.push({ x: x, y: y, r: 8, type: type, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 12 });
  }

  function killEnemy(e, p) {
    if (e.dead) return;
    e.dead = true;
    burst(e.x, e.y, e.type === 'boss' ? 60 : 14, ETYPES[e.type].col, e.type === 'boss' ? 320 : 200);
    if (p) { p.score += e.score; p.kills++; addText(e.x, e.y - e.r, '+' + e.score, p.col.light); }
    shake = Math.max(shake, e.type === 'boss' ? 14 : 3);
    SND.kill();
    var i;
    if (e.type === 'boss') {
      for (i = 0; i < 10; i++) dropPickup(e.x, e.y, 'coin');
      for (i = 0; i < players.length + 1; i++) dropPickup(e.x, e.y, 'heart');
      // boss znika razem ze swoimi sługami
      for (i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i] !== e) killEnemy(enemies[i], null);
      marks = [];
      projectiles = [];
    } else {
      if (e.type === 'yellow' || (e.type === 'grey' && Math.random() < 0.35)) dropPickup(e.x, e.y, 'ammo');
      var r = Math.random();
      if (r < 0.10) dropPickup(e.x, e.y, 'heart');
      else if (r < 0.45) dropPickup(e.x, e.y, 'coin');
    }
  }

  // ---------------------------------------------------------------------------
  // Wrogowie
  // ---------------------------------------------------------------------------
  var SLAM_OFF = 30, SLAM_R = 50; // uderzenie młotem czerwonej hieny: punkt przed nią i promień

  function turnTo(e, a, dt, spd) { e.face += angDiff(a, e.face) * Math.min(1, dt * spd); }

  // Cios bronią w kierunku, w który patrzy hiena
  function enemyStrike(e, reach, arc) {
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.down) continue;
      var dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > reach + p.r) continue;
      if (d > e.r + p.r && Math.abs(angDiff(Math.atan2(dy, dx), e.face)) > arc / 2) continue;
      hurtPlayer(p, e.dmg, e.x, e.y);
    }
  }

  // Uderzenie młotem w ziemię
  function enemySlam(e) {
    var sx = e.x + Math.cos(e.face) * SLAM_OFF, sy = e.y + Math.sin(e.face) * SLAM_OFF;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.down) continue;
      var rr = SLAM_R + p.r;
      if (dist2(sx, sy, p.x, p.y) < rr * rr) hurtPlayer(p, e.dmg, sx, sy);
    }
    burst(sx, sy, 18, '#a08060', 230, 5);
    shake = Math.max(shake, 8);
    SND.slam();
  }

  function pickCover() {
    var bestB = null;
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.kind === 'barricade' && (!bestB || b.archers < bestB.archers)) bestB = b;
    }
    if (bestB) bestB.archers++;
    return bestB;
  }
  // Miejsce za barykadą, po drugiej stronie niż gracz
  function archerSpot(e, tgt) {
    var b = e.cover;
    if (!b || b.hp <= 0) { e.cover = null; return null; }
    if (b.h > b.w) {
      var side = tgt.x < b.x ? 1 : -1;
      return [b.x + side * (b.w / 2 + e.r + 6), clamp(tgt.y, b.y - b.h / 2 + e.r, b.y + b.h / 2 - e.r)];
    }
    var sideY = tgt.y < b.y ? 1 : -1;
    return [clamp(tgt.x, b.x - b.w / 2 + e.r, b.x + b.w / 2 - e.r), b.y + sideY * (b.h / 2 + e.r + 6)];
  }

  function updateEnemy(e, dt) {
    e.t += dt;
    e.flash -= dt;
    if (e.spawnT > 0) { e.spawnT -= dt; return; }
    var tgt = nearestPlayer(e.x, e.y);
    var mvx = 0, mvy = 0;
    if (tgt) {
      var dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d, ta = Math.atan2(dy, dx);
      switch (e.type) {
        case 'grey': // szybka, w stadzie: najpierw rzuca oszczepem, potem gryzie
          if (e.mode === 'wind') {
            turnTo(e, ta, dt, 8);
            e.modeT -= dt;
            if (e.modeT <= 0) {
              shoot(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, Math.cos(e.face), Math.sin(e.face), 200, 'spear', 1);
              SND.shoot(); e.hasSpear = false; e.mode = 'walk';
            }
          } else {
            var w = Math.sin(e.t * 5) * 0.5;
            mvx = (ux - uy * w) * e.speed; mvy = (uy + ux * w) * e.speed;
            turnTo(e, Math.atan2(mvy, mvx), dt, 10);
            e.cd -= dt;
            if (e.hasSpear && e.cd <= 0 && d > 110 && d < 300) { e.mode = 'wind'; e.modeT = 0.4; }
          }
          break;

        case 'blue': // szabla: zamach, potem cięcie
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 8);
            if (d > e.r + tgt.r + 14) { mvx = ux * e.speed; mvy = uy * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0 && d < e.r + tgt.r + 30) { e.mode = 'wind'; e.modeT = 0.45; }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, 4);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.18; enemyStrike(e, e.r + 32, 1.9); SND.enemySwing(); }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.5); }
          }
          break;

        case 'yellow': // łucznik: chowa się za barykadą (jeśli jest) i strzela
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 8);
            var spot = archerSpot(e, tgt);
            if (d < 90) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
            else if (spot) {
              var sdx = spot[0] - e.x, sdy = spot[1] - e.y, sdd = Math.sqrt(sdx * sdx + sdy * sdy);
              if (sdd > 6) { mvx = sdx / sdd * e.speed; mvy = sdy / sdd * e.speed; }
            }
            else if (d > 250) { mvx = ux * e.speed; mvy = uy * e.speed; }
            else if (d < 160) { mvx = -ux * e.speed * 0.7; mvy = -uy * e.speed * 0.7; }
            else { mvx = -uy * e.speed * 0.4; mvy = ux * e.speed * 0.4; }
            e.cd -= dt;
            if (e.cd <= 0 && d < 460) { e.mode = 'wind'; e.modeT = 0.6; }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, 6);
            e.modeT -= dt;
            if (e.modeT <= 0) {
              shoot(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, Math.cos(e.face), Math.sin(e.face), 270, 'arrow', 1);
              SND.bow();
              e.mode = 'throw'; e.modeT = 0.4;
            }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.6, 2.6); }
          }
          break;

        case 'red': // pełna zbroja i młot: zamach, potem uderzenie w ziemię
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 5);
            if (d > e.r + tgt.r + 10) { mvx = ux * e.speed; mvy = uy * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0 && d < 85) { e.mode = 'wind'; e.modeT = 0.8; }
          } else if (e.mode === 'wind') {
            if (e.modeT > 0.3) turnTo(e, ta, dt, 3);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'slam'; e.modeT = 0.35; enemySlam(e); }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
          }
          break;

        case 'boss': // Sęp Czarnoksiężnik: czary z kryształu, przywołuje hieny, nurkuje w locie
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 4);
            if (d > 230) { mvx = ux * e.speed; mvy = uy * e.speed; }
            else if (d < 150) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
            else { mvx = -uy * e.speed * 0.6; mvy = ux * e.speed * 0.6; }
            e.cd -= dt;
            if (e.cd <= 0) {
              e.atkN++;
              var ph = e.atkN % 4;
              if (ph === 0) { e.mode = 'wind'; e.modeT = 0.9; }
              else { e.mode = 'cast'; e.modeT = 0.75; e.spell = ph; SND.magic(); }
            }
          } else if (e.mode === 'cast') {
            turnTo(e, ta, dt, 6);
            e.modeT -= dt;
            var ccx = e.x + Math.cos(e.face) * e.r * 0.85 + Math.cos(e.face) * e.r * 0.45, ccy = e.y - e.r * 1.75 - 9;
            if (particles.length < 400 && Math.random() < dt * 40) particles.push({ x: ccx + rand(-14, 14), y: ccy + rand(-14, 14), vx: 0, vy: -30, life: 0.4, max: 0.4, col: '#ff5a5a', size: 4 });
            if (e.modeT <= 0) {
              var bk, bn;
              if (e.spell === 1) { // pierścień czerwonych kul
                bn = 10 + Math.floor(wave / 4) * 2;
                for (bk = 0; bk < bn; bk++) { var ba2 = bk / bn * Math.PI * 2 + e.t; shoot(e.x, e.y, Math.cos(ba2), Math.sin(ba2), 140, 'magic', 1); }
              } else if (e.spell === 2) { // seria kul w stronę bohatera
                bn = 3 + Math.floor(wave / 8) * 2;
                var aim = Math.atan2(tgt.y - ccy, tgt.x - ccx);
                for (bk = 0; bk < bn; bk++) { var ab = aim + (bk - (bn - 1) / 2) * 0.22; shoot(ccx, ccy, Math.cos(ab), Math.sin(ab), 210, 'magic', 1); }
              } else { // przywołanie szarych hien
                var cnt = 2 + Math.floor(players.length / 2);
                for (bk = 0; bk < cnt; bk++) {
                  var sa = Math.random() * Math.PI * 2;
                  marks.push({ x: clamp(e.x + Math.cos(sa) * 90, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(sa) * 90, ARENA.y0 + 20, ARENA.y1 - 20), type: 'grey', t: 0.8, max: 0.8 });
                }
                burst(ccx, ccy, 20, '#ff5a5a', 200);
              }
              SND.spell();
              e.mode = 'walk'; e.cd = rand(1.6, 2.6);
            }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, 6);
            e.modeT -= dt; e.cx = ux; e.cy = uy;
            if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = 0.7; SND.roar(); }
          } else if (e.mode === 'charge') { // nurkuje w locie
            mvx = e.cx * 330; mvy = e.cy * 330;
            e.face = Math.atan2(e.cy, e.cx);
            e.modeT -= dt;
            if (particles.length < 400 && Math.random() < dt * 25) particles.push({ x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, 0), vx: rand(-30, 30), vy: 40, life: 0.6, max: 0.6, col: '#3b2a22', size: 5 });
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.5, 2.5); }
          }
          break;
      }
    }
    if (e.blockT > 0) { // obchodzenie przeszkody bokiem
      e.blockT -= dt;
      var rc = Math.cos(e.slideDir * 1.2), rs = Math.sin(e.slideDir * 1.2), nmx = mvx * rc - mvy * rs;
      mvy = mvx * rs + mvy * rc; mvx = nmx;
    }
    if (inWater(e.x, e.y)) { mvx *= 0.5; mvy *= 0.5; }
    e.x += (mvx + e.kx) * dt; e.y += (mvy + e.ky) * dt;
    e.kx -= e.kx * Math.min(1, dt * 8); e.ky -= e.ky * Math.min(1, dt * 8);
    clampToArena(e);
    if (pushOut(e) && (mvx || mvy)) {
      if (e.blockT <= 0) e.slideDir = Math.random() < 0.5 ? -1 : 1;
      e.blockT = 0.5;
    }

    if (e.contact) {
      for (var i = 0; i < players.length; i++) {
        var p = players[i];
        if (p.down) continue;
        var rr = e.r + p.r - 3;
        if (dist2(e.x, e.y, p.x, p.y) < rr * rr) hurtPlayer(p, e.dmg, e.x, e.y);
      }
    }
  }

  function separateEnemies() {
    for (var i = 0; i < enemies.length; i++) {
      var a = enemies[i];
      for (var j = i + 1; j < enemies.length; j++) {
        var b = enemies[j];
        var dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
        var d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        var d = Math.sqrt(d2), push = (rr - d) / d;
        var wa = b.mass / (a.mass + b.mass), wb = a.mass / (a.mass + b.mass);
        a.x -= dx * push * wa; a.y -= dy * push * wa;
        b.x += dx * push * wb; b.y += dy * push * wb;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Aktualizacja stanów
  // ---------------------------------------------------------------------------
  function updateLobby() {
    // Gracz, którego pad się rozłączył, zwalnia miejsce
    for (var i = players.length - 1; i >= 0; i--) {
      var ps = sources[players[i].src];
      if (!ps || !ps.connected) players.splice(i, 1);
    }
    eachSource(function (s) {
      if (state !== 'lobby') return;
      if (pressed(s, 'test')) { state = 'test'; return; }
      if (pressed(s, 'atk') && !playerBySrc(s.id) && players.length < 4) addPlayer(s.id);
      var lp = playerBySrc(s.id);
      if (lp && pressed(s, 'left')) { setHero(lp, lp.heroIdx - 1); SND.select(); }
      if (lp && pressed(s, 'right')) { setHero(lp, lp.heroIdx + 1); SND.select(); }
      if (pressed(s, 'sp')) toggleMusic();
      if ((pressed(s, 'opt') || pressed(s, 'tri')) && players.length > 0) startGame();
    });
  }

  function updateTest() {
    eachSource(function (s) {
      if (state === 'test' && (pressed(s, 'test') || (!s.isPad && pressed(s, 'opt')))) state = 'lobby';
    });
  }

  function updatePause() {
    eachSource(function (s) {
      if (state !== 'pause') return;
      if (pressed(s, 'opt') || pressed(s, 'atk')) state = 'play';
      else if (pressed(s, 'tri')) state = 'lobby';
      else if (pressed(s, 'sp')) toggleMusic();
    });
  }

  function updateGameOver(dt) {
    overTimer += dt;
    updateParticles(dt);
    if (overTimer < 1.2) return;
    eachSource(function (s) {
      if (state !== 'gameover') return;
      if (pressed(s, 'atk')) startGame();
      else if (pressed(s, 'opt') || pressed(s, 'tri')) state = 'lobby';
    });
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var q = particles[i];
      q.life -= dt;
      if (q.life <= 0) { particles.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vx *= 0.92; q.vy *= 0.92;
    }
    for (i = texts.length - 1; i >= 0; i--) {
      var t = texts[i];
      t.t += dt; t.y -= 30 * dt;
      if (t.t >= t.life) texts.splice(i, 1);
    }
  }

  function updatePlay(dt) {
    var i, j;
    // Dołączanie w trakcie gry i pauza
    eachSource(function (s) {
      if (state !== 'play') return;
      if (pressed(s, 'atk') && !playerBySrc(s.id) && players.length < 4) {
        var np = addPlayer(s.id);
        if (np) { np.inv = 2; addText(np.x, np.y - 30, np.hero.short + ' dołącza!', np.col.light); }
      }
      if (pressed(s, 'opt') && (!s.isPad || playerBySrc(s.id))) state = 'pause';
    });
    if (state !== 'play') return;

    // Wyprawa do następnej krainy
    if (waveState === 'travel') {
      travelT += dt;
      if (!travelBuilt && travelT >= 0.5) {
        for (i = 0; i < pickups.length; i++) { // niepodniesione znajdźki trafiają do drużyny
          var lucky = players[i % players.length];
          if (pickups[i].type === 'ammo') {
            for (j = 0; j < players.length; j++) if (players[j].ammo < lucky.ammo) lucky = players[j];
            lucky.ammo = Math.min(MAXAMMO, lucky.ammo + AMMO_PICK);
          } else if (pickups[i].type === 'heart') lucky.hp = Math.min(MAXHP, lucky.hp + 1); else lucky.score += 10;
        }
        pickups = []; projectiles = []; particles = []; texts = []; marks = []; heroShots = [];
        setLand(wave + 1);
        for (i = 0; i < players.length; i++) { placeAtEntry(players[i]); players[i].inv = 1.5; }
        travelBuilt = true;
      }
      if (travelT >= 3.8) nextWave();
      return;
    }

    for (i = 0; i < players.length; i++) updatePlayer(players[i], dt);

    // Podnoszenie powalonych kolegów
    for (i = 0; i < players.length; i++) {
      var p = players[i];
      if (!p.down) continue;
      var helper = null;
      for (j = 0; j < players.length; j++) {
        var q = players[j];
        if (q === p || q.down) continue;
        var rr = p.r + q.r + 24;
        if (dist2(p.x, p.y, q.x, q.y) < rr * rr) { helper = q; break; }
      }
      if (helper) {
        p.revive += dt;
        if (p.revive >= REVIVE_TIME) {
          p.down = false; p.hp = 3; p.inv = 2; p.revive = 0;
          helper.score += 50;
          addText(p.x, p.y - 30, 'URATOWANY!', '#7dffb0', 18);
          burst(p.x, p.y, 20, p.col.light, 180);
          SND.revive();
        }
      } else p.revive = Math.max(0, p.revive - dt);
    }

    for (i = 0; i < enemies.length; i++) updateEnemy(enemies[i], dt);
    separateEnemies();
    for (i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);

    // Znaczniki pojawiania się wrogów
    for (i = marks.length - 1; i >= 0; i--) {
      marks[i].t -= dt;
      if (marks[i].t <= 0) { enemies.push(makeEnemy(marks[i].type, marks[i].x, marks[i].y)); marks.splice(i, 1); }
    }

    // Pociski
    for (i = projectiles.length - 1; i >= 0; i--) {
      var pr = projectiles[i];
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      var gone = pr.life <= 0 || pr.x < ARENA.x0 || pr.x > ARENA.x1 || pr.y < ARENA.y0 || pr.y > ARENA.y1;
      if (!gone && projectileBlocked(pr)) { gone = true; burst(pr.x, pr.y, 4, '#9b6b3a', 80); } // drzewa i kamienie zatrzymują pociski
      if (!gone) {
        for (j = 0; j < players.length; j++) {
          var pl = players[j];
          if (pl.down || pl.inv > 0 || pl.dashT > 0) continue;
          var r2 = pr.r + pl.r + (pl.hero.shield ? 5 : 0);
          if (dist2(pr.x, pr.y, pl.x, pl.y) < r2 * r2) {
            // Tarcza Witka blokuje pociski lecące z przodu
            if (pl.hero.shield && Math.abs(angDiff(Math.atan2(pr.y - pl.y, pr.x - pl.x), pl.face)) < 1.1) {
              burst(pr.x, pr.y, 8, '#ffe9a0', 140);
              addText(pl.x, pl.y - 30, 'BLOK!', '#ffe066', 15);
              SND.block();
              pl.score += 5;
            } else hurtPlayer(pl, pr.dmg, pr.x, pr.y);
            gone = true; break;
          }
        }
      }
      if (gone) projectiles.splice(i, 1);
    }

    updateHeroShots(dt);

    // Znajdźki
    for (i = pickups.length - 1; i >= 0; i--) {
      var pk = pickups[i];
      pk.t += dt; pk.life -= dt;
      pk.x += pk.vx * dt; pk.y += pk.vy * dt;
      pk.vx *= 0.9; pk.vy *= 0.9;
      clampToArena(pk);
      pushOut(pk);
      if (pk.life <= 0) { pickups.splice(i, 1); continue; }
      var who = pk.type === 'ammo' ? nearestNeedy(pk.x, pk.y) : nearestPlayer(pk.x, pk.y);
      if (!who) continue;
      var dd = Math.sqrt(dist2(pk.x, pk.y, who.x, who.y));
      if (dd < 80 && dd > 0) { pk.x += (who.x - pk.x) / dd * 260 * dt; pk.y += (who.y - pk.y) / dd * 260 * dt; }
      if (dd < who.r + pk.r + 4) {
        if (pk.type === 'ammo') {
          who.ammo = Math.min(MAXAMMO, who.ammo + AMMO_PICK);
          addText(who.x, who.y - 28, '+' + AMMO_PICK + ' strzały', '#ffe9a8');
          SND.ammo();
        } else if (pk.type === 'heart') {
          if (who.hp < MAXHP) { who.hp++; addText(who.x, who.y - 28, '+1 serce', '#ff7a8a'); }
          else { who.score += 20; addText(who.x, who.y - 28, '+20', '#ffd34d'); }
          SND.heart();
        } else {
          who.score += 10; addText(who.x, who.y - 28, '+10', '#ffd34d');
          SND.coin();
        }
        pickups.splice(i, 1);
      }
    }

    updateParticles(dt);

    // Fale
    if (waveState === 'intro') {
      waveTimer -= dt;
      if (waveTimer <= 0) waveState = 'fight';
    } else if (waveState === 'fight') {
      spawnTimer -= dt;
      var cap = 10 + players.length * 3;
      if (spawnQueue.length && spawnTimer <= 0 && enemies.length + marks.length < cap) {
        spawnFromQueue();
        spawnTimer = Math.max(0.3, 1.0 - wave * 0.04);
      }
      if (!spawnQueue.length && !marks.length && !enemies.length) {
        waveState = 'clear'; waveTimer = 2.5;
        showBanner('FALA POKONANA!', 'Ruszamy dalej!');
        SND.clear();
        for (i = 0; i < players.length; i++) {
          var pp = players[i];
          if (pp.down) { pp.down = false; pp.hp = 2; pp.inv = 2; pp.revive = 0; }
          else pp.hp = Math.min(MAXHP, pp.hp + 1);
        }
      }
    } else if (waveState === 'clear') {
      waveTimer -= dt;
      if (waveTimer <= 0) { waveState = 'travel'; travelT = 0; travelBuilt = false; }
    }

    // Koniec gry, gdy wszyscy leżą
    var allDown = players.length > 0;
    for (i = 0; i < players.length; i++) if (!players[i].down) allDown = false;
    if (allDown) {
      state = 'gameover'; overTimer = 0;
      if (wave > best) { best = wave; try { window.localStorage.setItem('jeleniowo_best', String(best)); } catch (e) {} }
      SND.over();
    }
  }

  // ---------------------------------------------------------------------------
  // Krainy: teren, przeszkody, tło i mapa wyprawy
  // ---------------------------------------------------------------------------
  // Każda fala to nowa kraina; co 4. fala Sęp Czarnoksiężnik czeka w Obozie Hien.
  var LANDS = [
    { name: 'Królewskie Łąki', ground: [96, 165, 70], rocks: 3, trees: 2, icon: 'flower', tip: 'Brońcie Jeleniowa!' },
    { name: 'Rzeczka Jeleniówka', ground: [92, 160, 72], stream: true, trees: 3, icon: 'water', tip: 'Woda spowalnia — szukajcie mostu!' },
    { name: 'Hienowy Las', ground: [80, 145, 58], trees: 10, rocks: 1, icon: 'tree', tip: 'Drzewa zatrzymują strzały — chowajcie się za nimi!' },
    { name: 'Obóz Hien', ground: [138, 150, 82], barricades: 4, camp: true, icon: 'camp', tip: 'Hieny strzelają zza barykad — rozwalcie je!' }
  ];
  function landDef(n) { return LANDS[(Math.max(1, n) - 1) % LANDS.length]; }

  var bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  var lobbyBg = document.createElement('canvas'); lobbyBg.width = W; lobbyBg.height = H;
  var obstacles = [], stream = null, land = LANDS[0];
  var travelT = 0, travelBuilt = false;

  function streamX(y) { return stream.cx + stream.amp * Math.sin((y - ARENA.y0) * stream.freq + stream.ph); }
  function inWater(x, y) {
    if (!stream) return false;
    if (Math.abs(y - stream.by) < stream.bh / 2) return false; // most
    return Math.abs(x - streamX(y)) < stream.w / 2;
  }

  // Wypycha postać (o.x, o.y, o.r) z drzew, kamieni i barykad. Zwraca true, gdy było zderzenie.
  function pushOut(o) {
    var hit = false;
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.kind === 'barricade') {
        var hw = b.w / 2, hh = b.h / 2;
        var cx = clamp(o.x, b.x - hw, b.x + hw), cy = clamp(o.y, b.y - hh, b.y + hh);
        var dx = o.x - cx, dy = o.y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= o.r * o.r) continue;
        hit = true;
        if (d2 > 0.0001) { var d = Math.sqrt(d2); o.x += dx / d * (o.r - d); o.y += dy / d * (o.r - d); }
        else {
          var px = hw - Math.abs(o.x - b.x), py = hh - Math.abs(o.y - b.y);
          if (px < py) o.x += (o.x < b.x ? -1 : 1) * (px + o.r); else o.y += (o.y < b.y ? -1 : 1) * (py + o.r);
        }
      } else {
        var ex = o.x - b.x, ey = o.y - b.y, rr = b.r + o.r, e2 = ex * ex + ey * ey;
        if (e2 >= rr * rr) continue;
        hit = true;
        var ed = Math.sqrt(e2);
        if (ed < 0.01) { ex = 1; ey = 0; ed = 1; }
        o.x = b.x + ex / ed * rr; o.y = b.y + ey / ed * rr;
      }
    }
    return hit;
  }
  function blockedAt(x, y, r) {
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.kind === 'barricade') {
        var cx = clamp(x, b.x - b.w / 2, b.x + b.w / 2), cy = clamp(y, b.y - b.h / 2, b.y + b.h / 2);
        if (dist2(x, y, cx, cy) < (r + 4) * (r + 4)) return true;
      } else if (dist2(x, y, b.x, b.y) < (b.r + r + 4) * (b.r + r + 4)) return true;
    }
    return false;
  }
  // Drzewa i kamienie zatrzymują pociski (barykady nie — hieny strzelają nad nimi)
  function projectileBlocked(pr) {
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.kind === 'barricade') continue;
      if (dist2(pr.x, pr.y, b.x, b.y) < (b.r + pr.r) * (b.r + pr.r)) return true;
    }
    return false;
  }

  function buildLand(n, target) {
    var L = landDef(n), seed = 1000 + n * 7919;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var obs = [], st = null, i, x, y, tries;
    var X0 = ARENA.x0, X1 = ARENA.x1, Y0 = ARENA.y0, Y1 = ARENA.y1, ENTRY = X0 + 170;
    if (L.stream) {
      st = { cx: 430 + sr() * 200, amp: 25 + sr() * 30, freq: 0.012 + sr() * 0.01, ph: sr() * 6, w: 58, bh: 46, by: 0 };
      st.by = Y0 + 80 + sr() * (Y1 - Y0 - 160);
    }
    function sx(yy) { return st.cx + st.amp * Math.sin((yy - Y0) * st.freq + st.ph); }
    function free(px, py, rad) {
      if (px - rad < ENTRY) return false;
      if (st && Math.abs(px - sx(py)) < st.w / 2 + rad + 14) return false;
      if (st && Math.abs(py - st.by) < st.bh / 2 + rad + 20 && Math.abs(px - sx(st.by)) < 120) return false; // dojście do mostu
      for (var k = 0; k < obs.length; k++) {
        var o = obs[k], m = (o.kind === 'barricade' ? Math.max(o.w, o.h) / 2 : o.r) + rad + 40;
        if (dist2(px, py, o.x, o.y) < m * m) return false;
      }
      return true;
    }
    for (i = 0; i < (L.barricades || 0); i++) {
      for (tries = 0; tries < 50; tries++) {
        var vert = sr() < 0.7;
        var bw = vert ? 18 : 70 + sr() * 30, bh = vert ? 70 + sr() * 30 : 18;
        x = X0 + 380 + sr() * (X1 - X0 - 450); y = Y0 + 60 + sr() * (Y1 - Y0 - 120);
        if (free(x, y, Math.max(bw, bh) / 2)) { obs.push({ kind: 'barricade', x: x, y: y, w: bw, h: bh, hp: 8, maxhp: 8, hits: {}, archers: 0 }); break; }
      }
    }
    for (i = 0; i < (L.trees || 0); i++) {
      for (tries = 0; tries < 50; tries++) {
        x = ENTRY + 20 + sr() * (X1 - ENTRY - 50); y = Y0 + 35 + sr() * (Y1 - Y0 - 60);
        if (free(x, y, 14)) { obs.push({ kind: 'tree', x: x, y: y, r: 13, v: sr() }); break; }
      }
    }
    for (i = 0; i < (L.rocks || 0); i++) {
      for (tries = 0; tries < 50; tries++) {
        var rr = 10 + sr() * 7;
        x = ENTRY + 20 + sr() * (X1 - ENTRY - 50); y = Y0 + 35 + sr() * (Y1 - Y0 - 60);
        if (free(x, y, rr)) { obs.push({ kind: 'rock', x: x, y: y, r: rr }); break; }
      }
    }

    // --- tło krainy
    var b = target.getContext('2d'), G = L.ground, T = 32;
    b.fillStyle = '#24401c'; b.fillRect(0, 0, W, H);
    for (y = Y0; y < Y1; y += T) {
      for (x = X0; x < X1; x += T) {
        var even = ((x - X0) / T + (y - Y0) / T) % 2 === 0;
        var v = Math.floor(sr() * 8) + (even ? 4 : -4);
        b.fillStyle = 'rgb(' + (G[0] + v) + ',' + (G[1] + v) + ',' + (G[2] + v) + ')';
        b.fillRect(x, y, Math.min(T, X1 - x), Math.min(T, Y1 - y));
      }
    }
    if (L.camp) {
      for (i = 0; i < 9; i++) {
        x = X0 + 250 + sr() * (X1 - X0 - 280); y = Y0 + 30 + sr() * (Y1 - Y0 - 60);
        b.save(); b.translate(x, y); b.scale(40 + sr() * 40, 18 + sr() * 16);
        b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore();
        b.fillStyle = 'rgba(125,90,50,0.35)'; b.fill();
      }
      b.strokeStyle = '#efe6d0'; b.lineWidth = 3; b.lineCap = 'round';
      for (i = 0; i < 5; i++) { // kości
        x = X0 + 220 + sr() * (X1 - X0 - 260); y = Y0 + 30 + sr() * (Y1 - Y0 - 60);
        var ba = sr() * 3;
        b.beginPath(); b.moveTo(x - Math.cos(ba) * 7, y - Math.sin(ba) * 7); b.lineTo(x + Math.cos(ba) * 7, y + Math.sin(ba) * 7); b.stroke();
      }
      b.lineCap = 'butt';
    }
    b.strokeStyle = 'rgba(30,70,25,0.5)'; b.lineWidth = 1.5;
    for (i = 0; i < 240; i++) {
      x = X0 + sr() * (X1 - X0); y = Y0 + sr() * (Y1 - Y0);
      b.beginPath(); b.moveTo(x - 3, y - 4); b.lineTo(x, y); b.lineTo(x + 3, y - 5); b.stroke();
    }
    var fl = L.camp ? ['#e8dcc0', '#c9b98f'] : ['#ffffff', '#ffe066', '#ff99cc', '#b3a6ff'];
    for (i = 0; i < (L.camp ? 25 : 70); i++) {
      x = X0 + sr() * (X1 - X0); y = Y0 + sr() * (Y1 - Y0);
      b.fillStyle = fl[Math.floor(sr() * fl.length)];
      b.beginPath(); b.arc(x, y, 2.2, 0, Math.PI * 2); b.fill();
    }
    if ((L.trees || 0) >= 5) { // liście w lesie
      for (i = 0; i < 60; i++) {
        x = X0 + sr() * (X1 - X0); y = Y0 + sr() * (Y1 - Y0);
        b.fillStyle = sr() < 0.5 ? 'rgba(160,120,40,0.6)' : 'rgba(60,110,40,0.7)';
        b.save(); b.translate(x, y); b.rotate(sr() * 3); b.fillRect(-3, -1.5, 6, 3); b.restore();
      }
    }
    if (st) {
      var yy;
      for (yy = Y0 - 4; yy < Y1 + 4; yy += 3) { var c1 = sx(yy); b.fillStyle = '#7a6a45'; b.fillRect(c1 - st.w / 2 - 6, yy, st.w + 12, 3); }
      for (yy = Y0 - 4; yy < Y1 + 4; yy += 3) { var c2 = sx(yy); b.fillStyle = '#3d86c8'; b.fillRect(c2 - st.w / 2, yy, st.w, 3); }
      for (yy = Y0 - 4; yy < Y1 + 4; yy += 3) { var c3 = sx(yy); b.fillStyle = '#5aa6e6'; b.fillRect(c3 - st.w / 4, yy, st.w / 2, 3); }
      // trzciny
      b.strokeStyle = '#3c6b2a'; b.lineWidth = 2;
      for (i = 0; i < 26; i++) {
        yy = Y0 + sr() * (Y1 - Y0);
        if (Math.abs(yy - st.by) < st.bh) continue;
        var side = sr() < 0.5 ? -1 : 1, rx = sx(yy) + side * (st.w / 2 + 4);
        b.beginPath(); b.moveTo(rx, yy); b.lineTo(rx - 2, yy - 12); b.moveTo(rx + 3, yy); b.lineTo(rx + 4, yy - 10); b.stroke();
        b.fillStyle = '#6b4a2b'; b.fillRect(rx - 3.5, yy - 16, 3, 6);
      }
      // most
      var bxm = sx(st.by), bl = st.w + st.amp * 0.6 + 34;
      b.fillStyle = '#9b6b3a'; b.fillRect(bxm - bl / 2, st.by - st.bh / 2, bl, st.bh);
      b.strokeStyle = '#6b4423'; b.lineWidth = 1.5;
      for (x = bxm - bl / 2 + 7; x < bxm + bl / 2; x += 8) { b.beginPath(); b.moveTo(x, st.by - st.bh / 2); b.lineTo(x, st.by + st.bh / 2); b.stroke(); }
      b.fillStyle = '#5a3a1e';
      b.fillRect(bxm - bl / 2, st.by - st.bh / 2 - 3, bl, 4); b.fillRect(bxm - bl / 2, st.by + st.bh / 2 - 1, bl, 4);
    }
    // Las dookoła areny
    var dark = (L.trees || 0) >= 5 ? 0.8 : 1;
    function btree(tx, ty, tr) {
      b.fillStyle = 'rgb(' + Math.floor(27 * dark) + ',' + Math.floor(51 * dark) + ',' + Math.floor(21 * dark) + ')';
      b.beginPath(); b.arc(tx, ty, tr, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#2f5a24'; b.beginPath(); b.arc(tx - tr * 0.25, ty - tr * 0.25, tr * 0.7, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#3f7230'; b.beginPath(); b.arc(tx - tr * 0.4, ty - tr * 0.4, tr * 0.35, 0, Math.PI * 2); b.fill();
    }
    for (x = 10; x < W + 20; x += 30) { btree(x, Y0 - 6 + sr() * 6, 20 + sr() * 6); btree(x + 12, H - 6 + sr() * 6, 18 + sr() * 6); }
    for (y = Y0; y < H; y += 30) { btree(8 + sr() * 8, y, 20 + sr() * 6); btree(W - 8 - sr() * 8, y, 20 + sr() * 6); }
    return { obstacles: obs, stream: st, land: L };
  }

  function setLand(n) {
    var res = buildLand(n, bg);
    obstacles = res.obstacles; stream = res.stream; land = res.land;
  }
  buildLand(1, lobbyBg);
  setLand(1);

  // Gracze wchodzą do krainy z lewej strony
  function placeAtEntry(p) {
    p.x = ARENA.x0 + 55 + (p.slot % 2) * 45;
    p.y = (ARENA.y0 + ARENA.y1) / 2 + (p.slot < 2 ? -40 : 40);
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
  }

  // --- przeszkody w świecie
  function drawTree(t) {
    shadow(t.x, t.y + 6, t.r + 10);
    ctx.fillStyle = '#6b4423'; ctx.fillRect(t.x - 5, t.y - 14, 10, 18);
    ctx.strokeStyle = '#3d2612'; ctx.lineWidth = 1.5; ctx.strokeRect(t.x - 5, t.y - 14, 10, 18);
    var cy = t.y - 28, cr = t.r + 12 + t.v * 4;
    circle(t.x, cy, cr, '#2f6b2a', '#1d4419', 2);
    circle(t.x - cr * 0.3, cy - cr * 0.3, cr * 0.62, '#3f8a35');
    circle(t.x + cr * 0.35, cy - cr * 0.05, cr * 0.45, '#367c2f');
    circle(t.x - cr * 0.45, cy - cr * 0.45, cr * 0.26, '#5aa64a');
  }
  function drawRock(o) {
    shadow(o.x, o.y + o.r * 0.6, o.r + 2);
    circle(o.x, o.y, o.r, '#8a9088', '#5d625b', 2);
    circle(o.x - o.r * 0.3, o.y - o.r * 0.35, o.r * 0.45, '#a9afa6');
  }
  function drawBarricade(b) {
    var dmg = 1 - b.hp / b.maxhp, vert = b.h > b.w;
    if (vert) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(b.x - b.w / 2 + 3, b.y - b.h / 2 + 4, b.w, b.h);
      var nl = Math.max(3, Math.round(b.h / 10)), lh = b.h / nl, j;
      for (j = 0; j < nl; j++) { // zaostrzone paliki na obie strony
        var ly = b.y - b.h / 2 + (j + 0.5) * lh;
        for (var sd = -1; sd <= 1; sd += 2) {
          if (dmg > 0.5 && (j + sd) % 3 === 0) continue;
          ctx.beginPath(); ctx.moveTo(b.x + sd * b.w * 0.3, ly - 3); ctx.lineTo(b.x + sd * (b.w / 2 + 11), ly - 6); ctx.lineTo(b.x + sd * b.w * 0.3, ly + 3); ctx.closePath();
          ctx.fillStyle = '#c99a62'; ctx.fill(); ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 1.2; ctx.stroke();
        }
      }
      for (j = 0; j < nl; j++) { // bale
        var ty = b.y - b.h / 2 + j * lh;
        ctx.fillStyle = dmg > 0.6 ? '#7a5532' : (j % 2 ? '#9b6b3a' : '#a3703c');
        ctx.fillRect(b.x - b.w / 2, ty, b.w, lh); ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 1.5; ctx.strokeRect(b.x - b.w / 2, ty, b.w, lh);
        circle(b.x - b.w / 2 + 3, ty + lh / 2, 2.2, '#d9b27a');
        if (dmg > 0.3 && j % 2 === 0) { ctx.beginPath(); ctx.moveTo(b.x - 3, ty + 2); ctx.lineTo(b.x + 2, ty + lh - 2); ctx.stroke(); }
      }
      if (b.hp < b.maxhp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(b.x - 17, b.y - b.h / 2 - 10, 34, 4);
        ctx.fillStyle = '#e0a050'; ctx.fillRect(b.x - 17, b.y - b.h / 2 - 10, 34 * b.hp / b.maxhp, 4);
      }
      return;
    }
    var n = Math.max(3, Math.round((vert ? b.h : b.w) / 11));
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(b.x - b.w / 2 - 2, b.y - b.h / 2 + 3, b.w + 4, b.h + 2);
    ctx.fillStyle = '#5a3a1e';
    if (vert) ctx.fillRect(b.x - 3, b.y - b.h / 2, 6, b.h); else ctx.fillRect(b.x - b.w / 2, b.y - 7, b.w, 6);
    for (var i = 0; i < n; i++) {
      var k = (i + 0.5) / n;
      var px = vert ? b.x : b.x - b.w / 2 + k * b.w, py = vert ? b.y - b.h / 2 + k * b.h : b.y;
      var hgt = 22 - (dmg > 0.5 && i % 3 === 1 ? 8 : 0), pw = 9;
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, py + 4); ctx.lineTo(px - pw / 2, py - hgt + 6); ctx.lineTo(px, py - hgt); ctx.lineTo(px + pw / 2, py - hgt + 6); ctx.lineTo(px + pw / 2, py + 4);
      ctx.closePath();
      ctx.fillStyle = dmg > 0.6 ? '#7a5532' : '#a3703c'; ctx.fill();
      ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 1.5; ctx.stroke();
      if (dmg > 0.3 && i % 2 === 0) {
        ctx.beginPath(); ctx.moveTo(px - 2, py - hgt + 8); ctx.lineTo(px + 1, py - hgt + 13); ctx.lineTo(px - 1, py - 4); ctx.stroke();
      }
    }
    // sznur
    ctx.strokeStyle = '#d9c38f'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (vert) { ctx.moveTo(b.x - 5, b.y - b.h / 2 - 8); ctx.lineTo(b.x + 5, b.y + b.h / 2 - 8); }
    else { ctx.moveTo(b.x - b.w / 2, b.y - 12); ctx.lineTo(b.x + b.w / 2, b.y - 12); }
    ctx.stroke();
    if (b.hp < b.maxhp) {
      var bw = 34, top = b.y - b.h / 2 - 30;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(b.x - bw / 2, top, bw, 4);
      ctx.fillStyle = '#e0a050'; ctx.fillRect(b.x - bw / 2, top, bw * b.hp / b.maxhp, 4);
    }
  }
  function drawRipples() {
    if (!stream) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
    var span = ARENA.y1 - ARENA.y0;
    for (var k = 0; k < 10; k++) {
      var ry = ARENA.y0 + ((time * 35 + k * 53) % span);
      if (Math.abs(ry - stream.by) < stream.bh / 2 + 4) continue;
      var rx = streamX(ry) + Math.sin(k * 2.1) * stream.w * 0.25;
      ctx.beginPath(); ctx.moveTo(rx - 5, ry); ctx.quadraticCurveTo(rx, ry + 3, rx + 5, ry); ctx.stroke();
    }
  }

  // --- mapa wyprawy między krainami
  function landIcon(L, x, y) {
    var bgc = { flower: '#9ad07a', tree: '#4f9a45', water: '#7fc3f0', camp: '#d9b27a', crown: '#e9c45a' }[L.icon];
    circle(x, y, 30, bgc, '#5a3a1e', 3);
    var i;
    if (L.icon === 'flower') {
      for (i = 0; i < 5; i++) { var a = i / 5 * Math.PI * 2; circle(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 5, '#fff'); }
      circle(x, y, 5, '#ffd34d');
    } else if (L.icon === 'tree') {
      ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 3, y + 2, 6, 14);
      circle(x, y - 4, 14, '#2f6b2a', '#1d4419', 2); circle(x - 4, y - 8, 7, '#4f9a45');
    } else if (L.icon === 'water') {
      ctx.strokeStyle = '#1f5f9e'; ctx.lineWidth = 3;
      for (i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(x - 16, y + i * 9);
        ctx.quadraticCurveTo(x - 8, y + i * 9 - 6, x, y + i * 9); ctx.quadraticCurveTo(x + 8, y + i * 9 + 6, x + 16, y + i * 9); ctx.stroke();
      }
    } else if (L.icon === 'camp') {
      for (i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 10 - 4, y + 14); ctx.lineTo(x + i * 10 - 4, y - 6); ctx.lineTo(x + i * 10, y - 14); ctx.lineTo(x + i * 10 + 4, y - 6); ctx.lineTo(x + i * 10 + 4, y + 14); ctx.closePath();
        ctx.fillStyle = '#a3703c'; ctx.fill(); ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#f7c948'; ctx.strokeStyle = '#9a7c06'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 16, y + 10); ctx.lineTo(x - 16, y - 10); ctx.lineTo(x - 8, y - 2); ctx.lineTo(x, y - 14);
      ctx.lineTo(x + 8, y - 2); ctx.lineTo(x + 16, y - 10); ctx.lineTo(x + 16, y + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      circle(x, y + 2, 3, '#e74c3c');
    }
  }

  function renderTravel(k) {
    ctx.fillStyle = '#ead7a4'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 8; ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.strokeStyle = '#b8955a'; ctx.lineWidth = 2; ctx.strokeRect(24, 24, W - 48, H - 48);
    text('WYPRAWA', W / 2, 62, 40, '#6b4423', 'center', false);
    var from = wave, to = wave + 1, first = Math.max(1, from - 1), i;
    function nodePos(n) { var j = n - first; return [140 + j * 170, 270 + Math.sin(n * 1.7) * 50]; }
    // ścieżka z kropek
    for (i = first; i < first + 4; i++) {
      var a = nodePos(i), b2 = nodePos(i + 1);
      var len = Math.sqrt(dist2(a[0], a[1], b2[0], b2[1])), steps = Math.floor(len / 14);
      for (var s = 1; s < steps; s++) {
        var t = s / steps;
        circle(a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, 3, i < from ? '#6b4423' : '#a8865a');
      }
    }
    for (i = first; i < first + 5; i++) {
      var np = nodePos(i), L = landDef(i);
      landIcon(L, np[0], np[1]);
      if (isBoss(i)) { // czerwony kryształ: tu czeka boss
        ctx.beginPath(); ctx.moveTo(np[0] - 24, np[1] - 40); ctx.lineTo(np[0] - 17, np[1] - 29); ctx.lineTo(np[0] - 24, np[1] - 18); ctx.lineTo(np[0] - 31, np[1] - 29); ctx.closePath();
        ctx.fillStyle = '#e3262b'; ctx.fill(); ctx.strokeStyle = '#6e0a0d'; ctx.lineWidth = 2; ctx.stroke();
      }
      text(L.name, np[0], np[1] + 48, 13, i === to ? '#8a2a10' : '#5a3a1e', 'center', false);
      if (i <= from) {
        ctx.strokeStyle = '#2e8b3a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(np[0] + 14, np[1] - 26); ctx.lineTo(np[0] + 20, np[1] - 20); ctx.lineTo(np[0] + 30, np[1] - 34); ctx.stroke();
      }
    }
    // bohaterowie idą do następnej krainy
    var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    var p0 = nodePos(from), p1 = nodePos(to);
    var gx = p0[0] + (p1[0] - p0[0]) * e, gy = p0[1] + (p1[1] - p0[1]) * e - 34;
    var dir = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    for (i = 0; i < players.length; i++) {
      var pl = players[i];
      var fake = { x: 0, y: 0, r: pl.r, hero: pl.hero, col: pl.col, slot: pl.slot, inv: 0, down: false, spT: 0, spCd: 0,
        face: dir, walk: k < 1 ? time * 12 + i : 0, atkT: 0, swingSide: 1, noLabel: true };
      ctx.save(); ctx.translate(gx + (i - (players.length - 1) / 2) * 30, gy + (i % 2) * 8); ctx.scale(0.8, 0.8);
      drawPlayer(fake); ctx.restore();
    }
    var nl = landDef(to);
    text('Kraina ' + to + ': ' + nl.name, W / 2, 420, 30, '#5a2a10', 'center', false);
    text(isBoss(to) ? 'Tu czeka Sęp Czarnoksiężnik!' : nl.tip, W / 2, 458, 18, isBoss(to) ? '#a01010' : '#6b4423', 'center', false);
  }

  // ---------------------------------------------------------------------------
  // Rysowanie — pomocnicze
  // ---------------------------------------------------------------------------
  function ellipsePath(x, y, rx, ry) {
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.restore();
  }
  function circle(x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function shadow(x, y, r) {
    ellipsePath(x, y, r, r * 0.38);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
  }
  function text(str, x, y, size, col, align, stroke) {
    ctx.font = 'bold ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    if (stroke !== false) { ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = col || '#fff';
    ctx.fillText(str, x, y);
  }
  function heartShape(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.arc(x - s / 2, y, s / 2, Math.PI, 0, false);
    ctx.arc(x + s / 2, y, s / 2, Math.PI, 0, false);
    ctx.lineTo(x, y + s);
    ctx.closePath();
  }
  function drawHeart(x, y, s, full) {
    heartShape(x, y, s);
    ctx.fillStyle = full ? '#ff4d6a' : 'rgba(255,255,255,0.15)';
    ctx.fill();
    ctx.strokeStyle = full ? '#7a1426' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5; ctx.stroke();
  }

  // Ikony przycisków PS rysowane ręcznie (przeglądarka PS4 może nie mieć symboli w czcionce)
  var BTN_COL = { x: '#8fb8ff', o: '#ff7070', sq: '#ff9ad5', tri: '#5ee0b5' };
  function btnWidth(b) {
    if (BTN_COL[b]) return 24;
    ctx.font = 'bold 12px ' + FONT;
    return ctx.measureText(b).width + 14;
  }
  function drawBtn(b, x, y) {
    var r = 11;
    if (BTN_COL[b]) {
      circle(x + r, y, r, '#1d1d24', '#555', 1.5);
      ctx.strokeStyle = BTN_COL[b]; ctx.lineWidth = 2.2;
      ctx.beginPath();
      var cx = x + r;
      if (b === 'x') { ctx.moveTo(cx - 5, y - 5); ctx.lineTo(cx + 5, y + 5); ctx.moveTo(cx + 5, y - 5); ctx.lineTo(cx - 5, y + 5); }
      else if (b === 'o') { ctx.arc(cx, y, 5.5, 0, Math.PI * 2); }
      else if (b === 'sq') { ctx.rect(cx - 5, y - 5, 10, 10); }
      else if (b === 'tri') { ctx.moveTo(cx, y - 6); ctx.lineTo(cx + 6, y + 4.5); ctx.lineTo(cx - 6, y + 4.5); ctx.closePath(); }
      ctx.stroke();
    } else {
      var w = btnWidth(b);
      ctx.fillStyle = '#1d1d24'; ctx.strokeStyle = '#777'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.rect(x, y - 10, w, 20); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px ' + FONT; ctx.fillStyle = '#ddd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b, x + w / 2, y + 1);
    }
  }
  // items: tekst albo {b:'x'|'o'|'sq'|'tri'|'L1'|...}
  function hint(items, cx, y, size, col) {
    size = size || 16;
    var gap = 6, total = 0, i, ws = [];
    ctx.font = 'bold ' + size + 'px ' + FONT;
    for (i = 0; i < items.length; i++) {
      var w = typeof items[i] === 'string' ? ctx.measureText(items[i]).width : btnWidth(items[i].b);
      ctx.font = 'bold ' + size + 'px ' + FONT;
      ws.push(w); total += w + (i ? gap : 0);
    }
    var x = cx - total / 2;
    for (i = 0; i < items.length; i++) {
      if (typeof items[i] === 'string') {
        ctx.font = 'bold ' + size + 'px ' + FONT;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(items[i], x, y);
        ctx.fillStyle = col || '#fff'; ctx.fillText(items[i], x, y);
      } else drawBtn(items[i].b, x, y);
      x += ws[i] + gap;
    }
  }

  // ---------------------------------------------------------------------------
  // Rysowanie — postacie
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // Bronie
  // ---------------------------------------------------------------------------
  // Położenie broni w danej chwili. side: 0 = jedna broń, -1/1 = lewa/prawa szabla Leona.
  function weaponPose(p, h, restOffset, restLen, side) {
    var o = { ang: p.face + restOffset, len: restLen, active: false, k: 0, a0: 0, dir: 1 };
    if (p.spT > 0) {
      o.k = 1 - p.spT / SP_TIME;
      o.ang = p.face + o.k * Math.PI * 4 + (side < 0 ? Math.PI : 0);
      o.len = SP_REACH - 8; o.active = true;
    } else if (p.atkT > 0 && (!side || side === p.swingSide)) {
      o.k = 1 - p.atkT / h.atkTime;
      o.active = true;
      if (h.style === 'thrust') {
        o.ang = p.face;
        o.len = restLen + (h.reach - restLen) * Math.sin(o.k * Math.PI);
      } else {
        o.dir = side < 0 ? -1 : 1; // lewa szabla tnie w drugą stronę
        o.a0 = p.face - o.dir * h.arc / 2;
        o.ang = o.a0 + o.dir * h.arc * o.k;
        o.len = h.reach - 4;
      }
    }
    return o;
  }

  function drawSwoosh(p, h, x, y, o) {
    if (!o.active) return;
    if (p.spT > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(x, y, SP_REACH - 14, o.ang - 2.6, o.ang, false); ctx.stroke();
    } else if (h.style === 'thrust') {
      var c = Math.cos(o.ang), s = Math.sin(o.ang);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + c * p.r, y + s * p.r); ctx.lineTo(x + c * o.len, y + s * o.len); ctx.stroke();
      ctx.lineCap = 'butt';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, h.reach, o.a0, o.ang, o.dir < 0); ctx.closePath(); ctx.fill();
    }
  }

  // guard: 'cross' (miecz), 'small' (szabla), 'big' (dwuręczny), 'bell' (szpada)
  function drawBlade(x, y, ang, from, len, w, edge, blade, curve, guard) {
    var c = Math.cos(ang), s = Math.sin(ang);
    var hx = x + c * from, hy = y + s * from, tx = x + c * len, ty = y + s * len;
    var mx = (hx + tx) / 2 - s * curve, my = (hy + ty) / 2 + c * curve;
    var grip = guard === 'big' ? 9 : 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = guard === 'big' ? 4.5 : 3.5;
    ctx.beginPath(); ctx.moveTo(hx - c * grip, hy - s * grip); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, tx, ty);
    ctx.strokeStyle = edge; ctx.lineWidth = w + 2.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, tx, ty);
    ctx.strokeStyle = blade; ctx.lineWidth = w; ctx.stroke();
    if (guard === 'bell') {
      circle(hx, hy, 4.2, '#f7c948', '#9a7c06', 1.2);
    } else {
      var gw = guard === 'big' ? 9 : (guard === 'small' ? 4.5 : 6);
      ctx.strokeStyle = guard === 'cross' ? '#a0682f' : '#d4a72c';
      ctx.lineWidth = guard === 'big' ? 4.5 : 3.5;
      ctx.beginPath(); ctx.moveTo(hx - s * gw, hy + c * gw); ctx.lineTo(hx + s * gw, hy - c * gw); ctx.stroke();
      if (guard === 'big') circle(hx - c * 10, hy - s * 10, 3, '#d4a72c', '#8a6a10', 1);
    }
    ctx.lineCap = 'butt';
  }

  // Okrągła tarcza Witka w kolorze gracza, z łapką
  function drawShield(p, x, by, r) {
    var sa = p.face - 1.3;
    var sx = x + Math.cos(sa) * r * 0.95, sy = by + 3 + Math.sin(sa) * r * 0.75;
    circle(sx, sy, 8.5, p.col.main, STEEL_DARK, 2.5);
    ctx.strokeStyle = STEEL; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, Math.PI * 2); ctx.stroke();
    circle(sx, sy + 1.5, 2.4, '#fff');
    circle(sx - 2.8, sy - 2, 1.2, '#fff'); circle(sx, sy - 3.2, 1.2, '#fff'); circle(sx + 2.8, sy - 2, 1.2, '#fff');
  }

  var STEEL = '#c3ccd4', STEEL_DARK = '#4f5a64';

  function catEar(hx, hy, side, f, inner) {
    ctx.beginPath();
    ctx.moveTo(hx + side * 2, hy - 8);
    ctx.lineTo(hx + side * 11, hy - 3);
    ctx.lineTo(hx + side * 10, hy - 18);
    ctx.closePath();
    ctx.fillStyle = f.fur; ctx.fill();
    ctx.strokeStyle = f.dark; ctx.lineWidth = 1.8; ctx.stroke();
    if (inner) {
      ctx.beginPath();
      ctx.moveTo(hx + side * 5, hy - 8);
      ctx.lineTo(hx + side * 9.5, hy - 6);
      ctx.lineTo(hx + side * 9, hy - 14);
      ctx.closePath();
      ctx.fillStyle = '#f7a1b5'; ctx.fill();
    }
  }

  function catTail(p, x, by, fx, fy, f) {
    var back = Math.atan2(-fy, -fx);
    var sway = Math.sin(time * 4 + p.slot * 1.7) * 0.45 + Math.sin(p.walk) * 0.25;
    var bx = x - fx * 9, byy = by + 8 - fy * 5;
    var a1 = back + sway, a2 = back + sway * 1.8 - 0.7;
    var mx = bx + Math.cos(a1) * 14, my = byy + Math.sin(a1) * 9 - 5;
    var ex = mx + Math.cos(a2) * 11, ey = my + Math.sin(a2) * 8 - 7;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, byy); ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.strokeStyle = f.rogue ? '#000' : f.dark; ctx.lineWidth = 8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, byy); ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.strokeStyle = f.fur; ctx.lineWidth = 5; ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function catCape(p, x, by, fx, fy, r) {
    var back = Math.atan2(-fy, -fx);
    var flut = Math.sin(time * 6 + p.walk) * 0.18;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(back + 1.35) * r * 0.8, by - 4 + Math.sin(back + 1.35) * r * 0.5);
    ctx.quadraticCurveTo(x + Math.cos(back + flut) * (r + 16), by + 4 + Math.sin(back + flut) * (r + 8),
      x + Math.cos(back - 1.35) * r * 0.8, by - 4 + Math.sin(back - 1.35) * r * 0.5);
    ctx.closePath();
    ctx.fillStyle = p.col.main; ctx.fill();
    ctx.strokeStyle = p.col.dark; ctx.lineWidth = 2; ctx.stroke();
  }

  function catBody(p, x, by, r, f) {
    var c = p.col;
    // łapki
    var step = Math.sin(p.walk) * 2.5;
    ellipsePath(x - 6, by + r - 1 + step, 4, 3); ctx.fillStyle = f.fur; ctx.fill(); ctx.strokeStyle = f.rogue ? '#555' : f.dark; ctx.lineWidth = 1.5; ctx.stroke();
    ellipsePath(x + 6, by + r - 1 - step, 4, 3); ctx.fill(); ctx.stroke();
    if (f.rogue) { // skórzany pancerz
      circle(x, by + 3, r - 1, '#7a4a22', '#2e1a08', 2.2);
      ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - r + 4, by + 1); ctx.lineTo(x + r - 4, by + 1); ctx.moveTo(x - r + 3, by + 8); ctx.lineTo(x + r - 3, by + 8); ctx.stroke();
      ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 3.5; // pas z nożami
      ctx.beginPath(); ctx.moveTo(x - r * 0.7, by - 5); ctx.lineTo(x + r * 0.7, by + r * 0.6); ctx.stroke();
      for (var kk = 0; kk < 3; kk++) circle(x - r * 0.35 + kk * r * 0.35, by - 2 + kk * r * 0.28, 1.6, '#d0d7dd');
      ellipsePath(x, by - 6, r * 0.55, 3.2); ctx.fillStyle = c.main; ctx.fill(); ctx.strokeStyle = c.dark; ctx.lineWidth = 1.2; ctx.stroke(); // chusta
      circle(x - r + 2, by - 1, 4.8, '#8b5a2b', '#2e1a08', 1.5);
      circle(x + r - 2, by - 1, 4.8, '#8b5a2b', '#2e1a08', 1.5);
      return;
    }
    // zbroja
    circle(x, by + 3, r - 1, STEEL, STEEL_DARK, 2.5);
    // tunika w kolorze gracza
    ctx.fillStyle = c.main; ctx.fillRect(x - 5, by - 6, 10, 20);
    ctx.strokeStyle = c.dark; ctx.lineWidth = 1.5; ctx.strokeRect(x - 5, by - 6, 10, 20);
    // pas
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - r + 3, by + 6, 2 * r - 6, 3);
    ctx.fillStyle = '#f7c948'; ctx.fillRect(x - 2, by + 5.5, 4, 4);
    // naramienniki
    circle(x - r + 2, by - 1, 5.5, '#dde4ea', STEEL_DARK, 1.5);
    circle(x + r - 2, by - 1, 5.5, '#dde4ea', STEEL_DARK, 1.5);
    circle(x - r + 1, by - 3, 1.8, 'rgba(255,255,255,0.8)');
    circle(x + r - 3, by - 3, 1.8, 'rgba(255,255,255,0.8)');
  }

  function catHead(p, x, by, fx, fy, f) {
    var hx = x + fx * 3, hy = by - 11 + fy * 2, hr = 11;
    var away = fy < -0.55;
    catEar(hx, hy, -1, f, !away);
    catEar(hx, hy, 1, f, !away);
    circle(hx, hy, hr, f.fur, f.rogue ? '#000' : f.dark, 2);
    if (f.rogue) { // opaska w kolorze gracza zamiast hełmu
      ctx.strokeStyle = p.col.main; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(hx, hy + 1, hr - 1, Math.PI * 1.12, Math.PI * 1.88, false); ctx.stroke();
      if (fy < 0.6) { // supełek z tyłu głowy
        var kx = hx - fx * (hr - 1), ky = hy - 4;
        ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx - fx * 7 - 2, ky + 6); ctx.moveTo(kx, ky); ctx.lineTo(kx - fx * 6 + 2, ky + 8); ctx.stroke();
      }
    } else {
    // hełm z wycięciami na uszy
    ctx.beginPath(); ctx.arc(hx, hy - 1, hr + 1.5, Math.PI * 1.1, Math.PI * 1.9, false); ctx.closePath();
    ctx.fillStyle = STEEL; ctx.fill();
    ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#e8edf1'; ctx.fillRect(hx - 1.5, hy - hr - 2, 3, 7);
    // pióropusz w kolorze gracza
    ellipsePath(hx, hy - hr - 4, 3.5, 5);
    ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.2; ctx.stroke();
    }
    if (away) return;
    // pyszczek
    var ox = fx * 4, oy = fy * 2 + 2;
    if (f.rogue) { ellipsePath(hx + ox + 4.5, hy + oy - 1.5, 4.6, 4.2); ctx.fillStyle = '#f4f4f6'; ctx.fill(); } // biała łatka przy oku
    ellipsePath(hx + ox, hy + oy + 3.5, 6, 4); ctx.fillStyle = f.light; ctx.fill();
    for (var side = -1; side <= 1; side += 2) {
      var ex = hx + ox + side * 4.5, ey = hy + oy - 1.5;
      ellipsePath(ex, ey, 2.8, 3.3); ctx.fillStyle = f.eye || '#9be36b'; ctx.fill();
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.8; ctx.stroke();
      ellipsePath(ex + fx * 0.7, ey, 0.9, 2.6); ctx.fillStyle = '#111'; ctx.fill();
      circle(ex - 0.9, ey - 1.3, 0.8, '#fff');
    }
    ctx.fillStyle = '#f37a9a';
    ctx.beginPath(); ctx.moveTo(hx + ox - 2, hy + oy + 1.5); ctx.lineTo(hx + ox + 2, hy + oy + 1.5); ctx.lineTo(hx + ox, hy + oy + 3.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = f.whisk; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var s2 = -1; s2 <= 1; s2 += 2) {
      ctx.moveTo(hx + ox + s2 * 4, hy + oy + 4); ctx.lineTo(hx + ox + s2 * 14, hy + oy + 2);
      ctx.moveTo(hx + ox + s2 * 4, hy + oy + 5); ctx.lineTo(hx + ox + s2 * 14, hy + oy + 6);
    }
    ctx.stroke();
  }

  // ---------------------------------------------------------------------------
  // Myszoskoczek Leon
  // ---------------------------------------------------------------------------
  function gerbilTail(p, x, by, fx, fy, h) {
    var back = Math.atan2(-fy, -fx);
    var sway = Math.sin(time * 5 + 1) * 0.5 + Math.sin(p.walk) * 0.3;
    var bx = x - fx * 8, byy = by + 8 - fy * 4;
    var a1 = back + sway, a2 = back - sway * 1.5 + 0.5;
    var mx = bx + Math.cos(a1) * 16, my = byy + Math.sin(a1) * 10;
    var ex = mx + Math.cos(a2) * 14, ey = my + Math.sin(a2) * 9 - 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, byy); ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.strokeStyle = h.dark; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineCap = 'butt';
    ellipsePath(ex, ey, 4, 3.2); ctx.fillStyle = h.dark; ctx.fill();
  }

  function gerbilBody(p, x, by, r, h, away) {
    var step = Math.sin(p.walk) * 2;
    ellipsePath(x - 5, by + r - 1 + step, 3.5, 2.5); ctx.fillStyle = '#f2a7a7'; ctx.fill();
    ellipsePath(x + 5, by + r - 1 - step, 3.5, 2.5); ctx.fill();
    // zbroja
    circle(x, by + 3, r - 1, STEEL, STEEL_DARK, 2.2);
    // tunika w kolorze gracza
    ctx.fillStyle = p.col.main; ctx.fillRect(x - 4, by - 5, 8, 17);
    ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.2; ctx.strokeRect(x - 4, by - 5, 8, 17);
    // pas
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - r + 3, by + 6, 2 * r - 6, 3);
    ctx.fillStyle = '#f7c948'; ctx.fillRect(x - 1.5, by + 5.5, 3, 4);
    // naramienniki
    circle(x - r + 2, by - 1, 4.5, '#dde4ea', STEEL_DARK, 1.5);
    circle(x + r - 2, by - 1, 4.5, '#dde4ea', STEEL_DARK, 1.5);
  }

  function gerbilHead(p, x, by, fx, fy, h, away) {
    var hx = x + fx * 3, hy = by - 9 + fy * 2, hr = 10, sd;
    for (sd = -1; sd <= 1; sd += 2) {
      circle(hx + sd * 8, hy - 8, 5.5, h.fur, h.dark, 1.8);
      if (!away) circle(hx + sd * 8, hy - 8, 3.2, '#f7b3c2');
    }
    circle(hx, hy, hr, h.fur, h.dark, 2);
    // hełm z pióropuszem w kolorze gracza
    ctx.beginPath(); ctx.arc(hx, hy - 0.5, hr + 1.5, Math.PI * 1.12, Math.PI * 1.88, false); ctx.closePath();
    ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#e8edf1'; ctx.fillRect(hx - 1.2, hy - hr - 1, 2.4, 6);
    ellipsePath(hx, hy - hr - 3, 3, 4.5);
    ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.2; ctx.stroke();
    if (away) return;
    var ox = fx * 4, oy = fy * 2 + 2;
    ellipsePath(hx + ox * 1.2, hy + oy + 3.5, 5, 3.6); ctx.fillStyle = h.light; ctx.fill();
    for (sd = -1; sd <= 1; sd += 2) {
      var ex = hx + ox + sd * 4.2, ey = hy + oy - 1.5;
      circle(ex, ey, 2.7, '#141418');
      circle(ex - 0.8, ey - 1, 0.9, '#fff');
    }
    circle(hx + ox * 1.5, hy + oy + 2.5, 1.6, '#f37a9a');
    ctx.strokeStyle = h.whisk; ctx.lineWidth = 1;
    ctx.beginPath();
    for (sd = -1; sd <= 1; sd += 2) {
      ctx.moveTo(hx + ox * 1.4 + sd * 3, hy + oy + 4); ctx.lineTo(hx + ox * 1.4 + sd * 13, hy + oy + 2);
      ctx.moveTo(hx + ox * 1.4 + sd * 3, hy + oy + 5); ctx.lineTo(hx + ox * 1.4 + sd * 13, hy + oy + 6);
    }
    ctx.stroke();
  }

  function drawGerbilHero(p, h, x, by, fx, fy, away, r) {
    var oR = weaponPose(p, h, 1.0, r + 12, 1);
    var oL = weaponPose(p, h, -1.0, r + 12, -1);
    var sabers = function () {
      drawSwoosh(p, h, x, by, (p.spT > 0 || p.swingSide > 0) ? oR : oL);
      drawBlade(x, by, oL.ang, r * 0.6, oL.len, 3, '#000000', '#34343c', -4, 'small');
      drawBlade(x, by, oR.ang, r * 0.6, oR.len, 3, '#000000', '#34343c', 4, 'small');
    };
    if (away) {
      sabers(); gerbilBody(p, x, by, r, h, true); gerbilTail(p, x, by, fx, fy, h); gerbilHead(p, x, by, fx, fy, h, true);
    } else {
      gerbilTail(p, x, by, fx, fy, h); gerbilBody(p, x, by, r, h, false); sabers(); gerbilHead(p, x, by, fx, fy, h, false);
    }
  }

  // ---------------------------------------------------------------------------
  // Jeleń
  // ---------------------------------------------------------------------------
  function deerAntlers(hx, hy) {
    ctx.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? '#efe2c4' : '#8c7a55';
      ctx.lineWidth = pass ? 2.5 : 4.5;
      ctx.beginPath();
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.moveTo(hx + sd * 5, hy - 8); ctx.lineTo(hx + sd * 10, hy - 18); ctx.lineTo(hx + sd * 13, hy - 29);
        ctx.moveTo(hx + sd * 10, hy - 18); ctx.lineTo(hx + sd * 18, hy - 22);
        ctx.moveTo(hx + sd * 11.5, hy - 24); ctx.lineTo(hx + sd * 6, hy - 30);
        ctx.moveTo(hx + sd * 7.5, hy - 13); ctx.lineTo(hx + sd * 15, hy - 13);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function deerTail(x, by, fx, fy, r) {
    circle(x - fx * r * 0.85, by + 4 - fy * r * 0.5, 4.5, '#fffaf0', '#c9b79a', 1.2);
  }

  function deerBody(p, x, by, r, h, fx, away) {
    var step = Math.sin(p.walk) * 2.5;
    ellipsePath(x - 8, by + r - 1 + step, 4, 3); ctx.fillStyle = '#3b2412'; ctx.fill();
    ellipsePath(x + 8, by + r - 1 - step, 4, 3); ctx.fill();
    circle(x, by + 3, r - 1, h.fur, h.dark, 2.5);
    // cętki
    circle(x - 9, by - 2, 1.8, '#f7ead6'); circle(x + 10, by, 1.8, '#f7ead6');
    circle(x - 11, by + 8, 1.5, '#f7ead6'); circle(x + 8, by + 11, 1.5, '#f7ead6');
    if (!away) {
      // napierśnik z herbem w kolorze gracza
      ellipsePath(x + fx * 2, by + 4, r * 0.62, r * 0.6);
      ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 2; ctx.stroke();
      circle(x + fx * 2, by + 4, 4, p.col.main, p.col.dark, 1.5);
      circle(x + fx * 2 - 5, by - 1, 1.5, 'rgba(255,255,255,0.8)');
    }
    circle(x - r + 3, by - 2, 6, '#dde4ea', STEEL_DARK, 1.5);
    circle(x + r - 3, by - 2, 6, '#dde4ea', STEEL_DARK, 1.5);
  }

  function deerHead(p, x, by, fx, fy, h, away) {
    var hx = x + fx * 4, hy = by - 14 + fy * 3, hr = 11, sd;
    for (sd = -1; sd <= 1; sd += 2) {
      ellipsePath(hx + sd * 12, hy - 4, 6.5, 3.2);
      ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke();
      if (!away) { ellipsePath(hx + sd * 12, hy - 4, 4, 1.6); ctx.fillStyle = '#e8b0a0'; ctx.fill(); }
    }
    circle(hx, hy, hr, h.fur, h.dark, 2);
    if (away) {
      ctx.beginPath(); ctx.arc(hx, hy - 0.5, hr + 1.5, Math.PI * 1.1, Math.PI * 1.9, false); ctx.closePath();
      ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 2; ctx.stroke();
    }
    deerAntlers(hx, hy);
    if (away) return;
    // stalowy czołownik z klejnotem w kolorze gracza
    ctx.beginPath(); ctx.moveTo(hx - 6, hy - hr + 1); ctx.lineTo(hx + 6, hy - hr + 1); ctx.lineTo(hx + 3, hy + 1); ctx.lineTo(hx - 3, hy + 1); ctx.closePath();
    ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.5; ctx.stroke();
    circle(hx, hy - 5, 2, p.col.main, p.col.dark, 1);
    var ox = fx * 4, oy = fy * 2 + 2;
    ellipsePath(hx + ox * 1.2, hy + oy + 4, 6.5, 5); ctx.fillStyle = h.light; ctx.fill();
    ellipsePath(hx + ox * 1.5, hy + oy + 2.5, 2.8, 2); ctx.fillStyle = '#2b1a10'; ctx.fill();
    for (sd = -1; sd <= 1; sd += 2) {
      var ex = hx + ox + sd * 4.8, ey = hy + oy - 2.5;
      circle(ex, ey, 2.6, '#1a0f08');
      circle(ex - 0.8, ey - 1, 0.9, '#fff');
    }
  }

  function drawDeerHero(p, h, x, by, fx, fy, away, r) {
    var o = weaponPose(p, h, 0.75, r + 30, 0);
    var sword = function () {
      drawSwoosh(p, h, x, by, o);
      drawBlade(x, by, o.ang, r * 0.55, o.len, 6, '#4a5560', '#e6ecf1', 0, 'big');
    };
    if (away) {
      sword(); deerBody(p, x, by, r, h, fx, true); catCape(p, x, by, fx, fy, r); deerTail(x, by, fx, fy, r); deerHead(p, x, by, fx, fy, h, true);
    } else {
      deerTail(x, by, fx, fy, r); catCape(p, x, by, fx, fy, r); deerBody(p, x, by, r, h, fx, false); sword(); deerHead(p, x, by, fx, fy, h, false);
    }
  }

  // ---------------------------------------------------------------------------
  // Żabka Rzekotka
  // ---------------------------------------------------------------------------
  function frogBody(p, x, by, r, h, fx, away) {
    var step = Math.sin(p.walk) * 2;
    for (var sd = -1; sd <= 1; sd += 2) {
      var ly = by + r - 5 + (sd > 0 ? step : -step);
      ellipsePath(x + sd * (r - 1), ly, 6.5, 4.5);
      ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke();
      circle(x + sd * (r + 5), ly + 1, 1.6, h.dark);
      circle(x + sd * (r + 3), ly + 4, 1.6, h.dark);
    }
    ellipsePath(x, by + 3, r + 1, r - 1);
    ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 2.2; ctx.stroke();
    // napierśnik (z przodu) albo naplecznik (z tyłu)
    ellipsePath(x + (away ? 0 : fx * 1.5), by + 4, r * 0.72, r * 0.58);
    ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.8; ctx.stroke();
    if (!away) {
      circle(x + fx * 1.5, by + 5, 3, p.col.main, p.col.dark, 1.2);
      circle(x + fx * 1.5 - 4, by + 1, 1.3, 'rgba(255,255,255,0.8)');
    }
    // naramienniki
    circle(x - r + 2, by - 1, 4.5, '#dde4ea', STEEL_DARK, 1.5);
    circle(x + r - 2, by - 1, 4.5, '#dde4ea', STEEL_DARK, 1.5);
    // kołnierz w kolorze gracza
    ellipsePath(x, by - 3, 9, 3.5);
    ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.2; ctx.stroke();
  }

  function frogHead(p, x, by, fx, fy, h, away) {
    var hx = x + fx * 3, hy = by - 8 + fy * 2, sd;
    ellipsePath(hx, hy, 12, 8.5);
    ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 2; ctx.stroke();
    // mały hełm między oczami, z pióropuszem
    ctx.beginPath(); ctx.arc(hx, hy - 3, 6.5, Math.PI, 0, false); ctx.closePath();
    ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.6; ctx.stroke();
    ellipsePath(hx, hy - 11, 2.5, 4);
    ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1; ctx.stroke();
    for (sd = -1; sd <= 1; sd += 2) {
      var ex = hx + sd * 7.5 + fx * 1.5, ey = hy - 6;
      circle(ex, ey, 5, h.fur, h.dark, 1.8);
      if (!away) {
        // pomarańczowe oczy z poziomą źrenicą
        circle(ex + fx * 0.8, ey + fy * 0.5 + 0.3, 3.6, '#ff8c1a', '#a34d00', 0.8);
        ellipsePath(ex + fx * 1.2, ey + fy * 0.6 + 0.3, 2.4, 1.1); ctx.fillStyle = '#111'; ctx.fill();
        circle(ex - 1, ey - 1.2, 0.9, '#fff');
      }
    }
    if (away) return;
    var ox = fx * 4, oy = fy * 2 + 1;
    ctx.strokeStyle = h.dark; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(hx + ox, hy + oy - 2, 6.5, Math.PI * 0.2, Math.PI * 0.8, false); ctx.stroke();
    circle(hx + ox - 8, hy + oy + 1, 2, 'rgba(255,130,160,0.6)');
    circle(hx + ox + 8, hy + oy + 1, 2, 'rgba(255,130,160,0.6)');
    circle(hx + ox - 1.5, hy + oy - 1.5, 0.7, h.dark);
    circle(hx + ox + 1.5, hy + oy - 1.5, 0.7, h.dark);
  }

  function drawFrogHero(p, h, x, by, fx, fy, away, r) {
    var o = weaponPose(p, h, 0.8, r + 20, 0);
    var rapier = function () {
      drawSwoosh(p, h, x, by, o);
      drawBlade(x, by, o.ang, r * 0.7, o.len, 1.8, '#6d7780', '#f4f8fb', 0, 'bell');
    };
    if (away) {
      rapier(); frogBody(p, x, by, r, h, fx, true); catCape(p, x, by, fx, fy, r); frogHead(p, x, by, fx, fy, h, true);
    } else {
      catCape(p, x, by, fx, fy, r); frogBody(p, x, by, r, h, fx, false); rapier(); frogHead(p, x, by, fx, fy, h, false);
    }
  }

  // ---------------------------------------------------------------------------
  // Kotek Witek
  // ---------------------------------------------------------------------------
  function drawCatHero(p, h, x, by, fx, fy, away, r) {
    if (h.rogue) { // Kotka Łatka z dwoma sztyletami
      var daggers = function () {
        var n, a, d, px, py;
        if (p.spT > 0) { // sztylety krążą dookoła Łatki
          var kk = 1 - p.spT / SP_TIME, rad = (SP_REACH - 10) * Math.min(1, Math.sin(kk * Math.PI) * 1.8);
          ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(x, by, rad, 0, Math.PI * 2); ctx.stroke();
          for (n = 0; n < 6; n++) {
            a = p.face + n * Math.PI / 3 + kk * Math.PI * 4;
            drawHeroShot({ x: x + Math.cos(a) * rad, y: by + Math.sin(a) * rad, vx: 1, vy: 0, kind: 'dagger', rot: a + Math.PI / 2 + kk * 20, p: p });
          }
        }
        var tossSide = p.atkT > 0 && p.spT <= 0 ? p.swingSide : 0;
        for (var side = -1; side <= 1; side += 2) {
          if (side === tossSide) { // podrzucony sztylet leci i wraca do łapki
            var tk = 1 - p.atkT / h.atkTime;
            a = p.face + side * 0.35 * (1 - Math.sin(tk * Math.PI));
            d = r * 0.7 + (h.reach - 6) * Math.sin(tk * Math.PI);
            px = x + Math.cos(a) * d; py = by + Math.sin(a) * d;
            ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.setLineDash ? ctx.setLineDash([3, 4]) : 0;
            ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.7, by + Math.sin(a) * r * 0.7); ctx.lineTo(px, py); ctx.stroke();
            if (ctx.setLineDash) ctx.setLineDash([]);
            drawHeroShot({ x: px, y: py, vx: 1, vy: 0, kind: 'dagger', rot: a + tk * Math.PI * 4, p: p });
          } else {
            drawBlade(x, by, p.face + side * 1.0, r * 0.6, r + 8, 2.5, '#3a3f45', '#e6ebef', 0, 'small');
          }
        }
      };
      if (away) { daggers(); catBody(p, x, by, r, h); catTail(p, x, by, fx, fy, h); catHead(p, x, by, fx, fy, h); }
      else { catTail(p, x, by, fx, fy, h); catBody(p, x, by, r, h); daggers(); catHead(p, x, by, fx, fy, h); }
      return;
    }
    var o = weaponPose(p, h, 1.2, r + 14, 0);
    var shFront = Math.sin(p.face - 1.3) >= -0.1;
    var sword = function () {
      drawSwoosh(p, h, x, by, o);
      drawBlade(x, by, o.ang, r * 0.7, o.len, 3.5, '#5a6470', '#eef3f7', 0, 'cross');
    };
    if (away) {
      sword();
      if (!shFront) drawShield(p, x, by, r);
      catBody(p, x, by, r, h); catCape(p, x, by, fx, fy, r); catTail(p, x, by, fx, fy, h); catHead(p, x, by, fx, fy, h);
      if (shFront) drawShield(p, x, by, r);
    } else {
      catTail(p, x, by, fx, fy, h); catCape(p, x, by, fx, fy, r);
      if (!shFront) drawShield(p, x, by, r);
      catBody(p, x, by, r, h); sword(); catHead(p, x, by, fx, fy, h);
      if (shFront) drawShield(p, x, by, r);
    }
  }

  // ---------------------------------------------------------------------------
  // Gracz — wspólne
  // ---------------------------------------------------------------------------
  function drawDownHero(p, h, x, y, r) {
    ellipsePath(x, y + 4, r + 3, r * 0.7);
    ctx.fillStyle = h.fur; ctx.fill();
    ctx.strokeStyle = p.col.dark; ctx.lineWidth = 3; ctx.stroke();
    if (h.kind === 'cat') { catEar(x, y + 4, -1, h, true); catEar(x, y + 4, 1, h, true); }
    else if (h.kind === 'gerbil') { circle(x - 8, y - 4, 4.5, h.fur, h.dark, 1.5); circle(x + 8, y - 4, 4.5, h.fur, h.dark, 1.5); }
    else if (h.kind === 'deer') { ctx.save(); ctx.translate(x, y + 2); ctx.scale(0.6, 0.6); deerAntlers(0, 0); ctx.restore(); }
    else { circle(x - 6, y - 3, 4, h.fur, h.dark, 1.5); circle(x + 6, y - 3, 4, h.fur, h.dark, 1.5); }
    ctx.strokeStyle = h.whisk; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y); ctx.lineTo(x - 3, y + 5); ctx.moveTo(x - 3, y); ctx.lineTo(x - 8, y + 5);
    ctx.moveTo(x + 3, y); ctx.lineTo(x + 8, y + 5); ctx.moveTo(x + 8, y); ctx.lineTo(x + 3, y + 5);
    ctx.stroke();
  }

  function drawPlayer(p) {
    var h = p.hero, x = p.x, y = p.y, c = p.col, r = p.r;
    shadow(x, y + r - 2, r);
    if (p.down) {
      drawDownHero(p, h, x, y, r);
      if (p.revive > 0) {
        ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.revive / REVIVE_TIME), false); ctx.stroke();
      } else if (Math.floor(time * 3) % 2 === 0) {
        text('!', x, y - r - 14, 20, '#ff6b6b');
      }
      text(h.short, x, y - r - 30, 12, c.light);
      return;
    }
    var blink = p.inv > 0 && Math.floor(time * 16) % 2 === 0;
    var baseAlpha = ctx.globalAlpha;
    if (blink) ctx.globalAlpha = baseAlpha * 0.4;
    var bob = Math.abs(Math.sin(p.walk)) * 2.5;
    var by = y - bob;
    var fx = Math.cos(p.face), fy = Math.sin(p.face);
    var away = fy < -0.3; // postać odwrócona tyłem
    if (h.kind === 'cat') drawCatHero(p, h, x, by, fx, fy, away, r);
    else if (h.kind === 'gerbil') drawGerbilHero(p, h, x, by, fx, fy, away, r);
    else if (h.kind === 'deer') drawDeerHero(p, h, x, by, fx, fy, away, r);
    else drawFrogHero(p, h, x, by, fx, fy, away, r);
    if ((p.shotT > 0 || p.charge > 0) && h.shot) drawHeroRanged(p, h, x, by, r);
    if (p.charge > 0) { // kółko ładowania strzału
      var full = p.charge > 0.85;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = full && Math.floor(time * 20) % 2 ? '#fff' : c.light; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.charge, false); ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
    if (state !== 'lobby' && !p.noLabel) text(h.short, x, y - h.top - 8, 12, c.light);
    // kółko gotowości obrotu
    if (p.spCd > 0 && state === 'play') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y + r + 6, 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.spCd / SP_CD), false); ctx.stroke();
    }
  }

  // ---------------------------------------------------------------------------
  // Hieny
  // ---------------------------------------------------------------------------
  var HYENA = {
    grey:   { mane: '#c3c7cc', maneDark: '#5d6166', armor: 'none' },
    blue:   { mane: '#2f7fe0', maneDark: '#174a8c', armor: 'leather' },
    yellow: { mane: '#f2c230', maneDark: '#9c7a0c', armor: 'leather' },
    red:    { mane: '#e03030', maneDark: '#7c1010', armor: 'plate' },
    boss:   { mane: '#a050d0', maneDark: '#4a1f5e', armor: 'gold' }
  };
  var HY_FUR = '#c8a978', HY_FUR_DARK = '#5e4426', HY_SPOT = '#5a3f22', HY_MUZZLE = '#4a3420';
  var LEATHER = '#8b5a2b', LEATHER_DARK = '#4a2e12';

  function hyenaWeaponAngle(e) {
    var f = e.face;
    if (e.type === 'blue') {
      if (e.mode === 'wind') return f - 1.7;
      if (e.mode === 'strike') return f - 1.7 + 3.4 * (1 - e.modeT / 0.18);
      return f + 1.0;
    }
    if (e.type === 'red' || e.type === 'boss') {
      if (e.mode === 'wind') return f + Math.PI;
      if (e.mode === 'slam') return f;
      return f + 1.0;
    }
    return f + 0.6;
  }

  function drawHyBlade(x, y, ang, r) {
    drawBlade(x, y, ang, r * 0.6, r + 20, 3, '#3a3f45', '#cfd6dc', 3, 'small');
  }

  function drawHySpear(x, y, ang, r, back) {
    var c = Math.cos(ang), s = Math.sin(ang);
    var bx = x - c * (r * 0.9 + back), by = y - s * (r * 0.9 + back);
    var tx = x + c * (r + 18 - back), ty = y + s * (r + 18 - back);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(tx + c * 8, ty + s * 8);
    ctx.lineTo(tx - s * 3.5, ty + c * 3.5);
    ctx.lineTo(tx + s * 3.5, ty - c * 3.5);
    ctx.closePath();
    ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#59626a'; ctx.lineWidth = 1.2; ctx.stroke();
  }

  function drawHyBow(x, y, face, r, pull, arrow) {
    var c = Math.cos(face), s = Math.sin(face);
    var gx = x + c * (r + 4), gy = y + s * (r + 4);
    var R = 12, ccx = gx - c * 7, ccy = gy - s * 7;
    var e1x = ccx + Math.cos(face - 1.1) * R, e1y = ccy + Math.sin(face - 1.1) * R;
    var e2x = ccx + Math.cos(face + 1.1) * R, e2y = ccy + Math.sin(face + 1.1) * R;
    var nx = (e1x + e2x) / 2 - c * pull * 9, ny = (e1y + e2y) / 2 - s * pull * 9;
    ctx.strokeStyle = '#eeeeee'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(e1x, e1y); ctx.lineTo(nx, ny); ctx.lineTo(e2x, e2y); ctx.stroke();
    if (arrow) {
      ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + c * 22, ny + s * 22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(nx + c * 27, ny + s * 27); ctx.lineTo(nx + c * 21 - s * 3, ny + s * 21 + c * 3); ctx.lineTo(nx + c * 21 + s * 3, ny + s * 21 - c * 3); ctx.closePath();
      ctx.fillStyle = '#d8dee3'; ctx.fill();
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(ccx, ccy, R, face - 1.1, face + 1.1, false); ctx.stroke();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ccx, ccy, R, face - 1.1, face + 1.1, false); ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function drawHyHammer(x, y, ang, r, big) {
    var c = Math.cos(ang), s = Math.sin(ang);
    var len = r + (big ? 26 : 18);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2412'; ctx.lineWidth = big ? 7 : 5.5;
    ctx.beginPath(); ctx.moveTo(x + c * r * 0.3, y + s * r * 0.3); ctx.lineTo(x + c * len, y + s * len); ctx.stroke();
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = big ? 4.5 : 3.5;
    ctx.beginPath(); ctx.moveTo(x + c * r * 0.3, y + s * r * 0.3); ctx.lineTo(x + c * len, y + s * len); ctx.stroke();
    ctx.lineCap = 'butt';
    var hw = big ? 9 : 6.5, hh = big ? 15 : 11;
    ctx.save();
    ctx.translate(x + c * len, y + s * len); ctx.rotate(ang);
    ctx.fillStyle = big ? '#c9a23a' : '#5f6870'; ctx.strokeStyle = big ? '#6e5310' : '#2c3238'; ctx.lineWidth = 2;
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2); ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-hw + 2, -hh + 2, 3, hh * 2 - 4);
    ctx.restore();
  }

  function drawHyenaWeapon(e, x, by, r) {
    var ang = hyenaWeaponAngle(e);
    if (e.type === 'blue') {
      if (e.mode === 'strike') {
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, r + 32, e.face - 0.95, ang, false); ctx.closePath(); ctx.fill();
      }
      drawHyBlade(x, by, ang, r);
    } else if (e.type === 'grey') {
      if (!e.hasSpear) return;
      if (e.mode === 'wind') drawHySpear(x, by, e.face, r, 10 * (1 - e.modeT / 0.4));
      else drawHySpear(x, by, ang, r, 0);
    } else if (e.type === 'yellow') {
      if (e.mode === 'wind') drawHyBow(x, by, e.face, r, 1 - e.modeT / 0.6, true);
      else drawHyBow(x, by, e.mode === 'throw' ? e.face : e.face + 0.9, r, 0, false);
    } else {
      drawHyHammer(x, by, ang, r, e.type === 'boss');
    }
  }

  // Gdzie są łapy hieny (jedna trzyma broń, druga z boku albo też na broni)
  function hyHandPoints(e, x, by, r) {
    var f = e.face, ang = hyenaWeaponAngle(e), h1, h2;
    function at(a, d) { return [x + Math.cos(a) * d, by + Math.sin(a) * d]; }
    if (e.type === 'yellow') {
      var bowA = (e.mode === 'wind' || e.mode === 'throw') ? f : f + 0.9;
      h1 = at(bowA, r + 2);
      h2 = e.mode === 'wind' ? at(f, r * 0.55 - (1 - e.modeT / 0.6) * 6) : at(f - 1.3, r * 0.85);
    } else if (e.type === 'grey') {
      if (e.hasSpear) { h1 = at(e.mode === 'wind' ? f : ang, r * 0.75); h2 = at(f - 1.2, r * 0.85); }
      else { h1 = at(f + 0.6, r * 0.95); h2 = at(f - 0.6, r * 0.95); } // pazury do przodu
    } else if (e.type === 'red' || e.type === 'boss') {
      h1 = at(ang, r * 0.85); h2 = at(ang, r * 0.5); // młot w obu łapach
    } else {
      h1 = at(ang, r * 0.8); h2 = at(f - 1.3, r * 0.85);
    }
    return [h1, h2];
  }

  function drawHyArms(e, x, by, r, armCol, armDark) {
    var hs = hyHandPoints(e, x, by, r);
    var px = -Math.sin(e.face), py = Math.cos(e.face), sides = [];
    for (var i = 0; i < 2; i++) sides.push((hs[i][0] - x) * px + (hs[i][1] - by) * py >= 0 ? 1 : -1);
    if (sides[0] === sides[1]) sides[1] = -sides[0]; // obie łapy na broni: druga z drugiego barku
    for (i = 0; i < 2; i++) {
      var hx = hs[i][0], hy = hs[i][1];
      var sx = x + px * sides[i] * r * 0.72, sy = by + py * sides[i] * r * 0.45 - r * 0.05;
      ctx.lineCap = 'round';
      ctx.strokeStyle = armDark; ctx.lineWidth = r * 0.36;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = armCol; ctx.lineWidth = r * 0.25;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.lineCap = 'butt';
      circle(hx, hy, r * 0.18, HY_MUZZLE);
    }
  }

  function drawEnemy(e) {
    if (e.type === 'boss') { drawVulture(e); return; }
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, H = HYENA[e.type], k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    shadow(x, y + r - 2, r);
    if (e.mode === 'wind' && (e.type === 'red' || e.type === 'boss')) x += rand(-1.5, 1.5);
    var by = y - Math.abs(Math.sin(e.t * (e.type === 'grey' ? 16 : 9))) * 2;
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.3;
    var fur = fl ? '#ffffff' : HY_FUR, mane = fl ? '#ffffff' : H.mane;
    var plate = H.armor === 'plate' || H.armor === 'gold', gold = H.armor === 'gold', leather = H.armor === 'leather';
    var met = fl ? '#ffffff' : (gold ? '#e0b23a' : '#a3acb4'), metD = gold ? '#7a5a10' : '#3e464e', metL = gold ? '#f7dc8a' : '#d0d7dd';
    var armCol = plate ? met : (leather ? (fl ? '#fff' : LEATHER) : fur);
    var armDark = plate ? metD : (leather ? LEATHER_DARK : HY_FUR_DARK);

    var weaponAndArms = function () { drawHyenaWeapon(e, x, by, r); drawHyArms(e, x, by, r, armCol, armDark); };
    var tail = function () { // krótki ogonek z ciemnym pędzelkiem
      var sw = Math.sin(e.t * 6) * 3;
      var tx = x - fx * r * 0.95 + sw, ty = by + r * 0.45 - fy * r * 0.35;
      ctx.strokeStyle = HY_FUR_DARK; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - fx * r * 0.5, by + r * 0.4); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.lineCap = 'butt';
      circle(tx, ty, r * 0.18, HY_MUZZLE);
    };

    if (away) weaponAndArms(); else tail();
    // dwie nogi
    var st = Math.sin(e.t * 12) * 2.5;
    ctx.fillStyle = HY_MUZZLE;
    ellipsePath(x - r * 0.42, by + r - 1 + st, r * 0.3, r * 0.2); ctx.fill();
    ellipsePath(x + r * 0.42, by + r - 1 - st, r * 0.3, r * 0.2); ctx.fill();
    // tułów
    circle(x, by + 3, r - 1, plate ? met : fur, plate ? metD : HY_FUR_DARK, 2);
    if (!plate && !fl) {
      circle(x - r * 0.5, by + r * 0.05, r * 0.11, HY_SPOT); circle(x + r * 0.45, by + r * 0.4, r * 0.11, HY_SPOT);
      circle(x + r * 0.2, by - r * 0.3, r * 0.1, HY_SPOT); circle(x - r * 0.2, by + r * 0.62, r * 0.1, HY_SPOT);
    }
    if (leather) {
      ellipsePath(x + fx * 1.5, by + 4, r * 0.66, r * 0.6);
      ctx.fillStyle = fl ? '#fff' : LEATHER; ctx.fill(); ctx.strokeStyle = LEATHER_DARK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = '#5a3818'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x - r * 0.55, by - 2); ctx.lineTo(x + r * 0.55, by + r * 0.6); ctx.stroke();
      circle(x - r * 0.28, by + 1.5, 1.4, '#e0c070'); circle(x + r * 0.22, by + r * 0.45, 1.4, '#e0c070');
      ctx.fillStyle = '#5a3818'; ctx.fillRect(x - r * 0.62, by + r * 0.55, r * 1.24, r * 0.16);
    } else if (plate) {
      circle(x - r * 0.3, by - r * 0.05, r * 0.14, 'rgba(255,255,255,0.6)');
      ctx.fillStyle = H.maneDark; ctx.fillRect(x - r + 3, by + r * 0.4, 2 * r - 6, r * 0.2);
    }
    if (away) tail(); else weaponAndArms();
    // naramienniki
    if (leather) {
      circle(x - r + 2, by - 1, r * 0.3, fl ? '#fff' : LEATHER, LEATHER_DARK, 1.5);
      circle(x + r - 2, by - 1, r * 0.3, fl ? '#fff' : LEATHER, LEATHER_DARK, 1.5);
    } else if (plate) {
      for (var sd = -1; sd <= 1; sd += 2) {
        var px = x + sd * (r - 3), py = by - 2;
        ctx.beginPath(); ctx.moveTo(px - 3, py - r * 0.25); ctx.lineTo(px + sd * 2, py - r * 0.65); ctx.lineTo(px + 3, py - r * 0.25); ctx.closePath();
        ctx.fillStyle = metL; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 1.2; ctx.stroke();
        circle(px, py, r * 0.32, metL, metD, 1.5);
      }
    }

    // głowa na tułowiu, jak u bohaterów
    var hr = r * 0.66, hx = x + fx * 3, hy = by - r * 0.72 + fy * 2;
    for (k = -1; k <= 1; k += 2) { // duże, zaokrąglone uszy
      var ux = hx + k * hr * 0.62, uy = hy - hr * 0.85;
      ellipsePath(ux, uy, hr * 0.3, hr * 0.42); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = HY_FUR_DARK; ctx.lineWidth = 1.5; ctx.stroke();
      if (!away) { ellipsePath(ux, uy + hr * 0.05, hr * 0.15, hr * 0.25); ctx.fillStyle = HY_MUZZLE; ctx.fill(); }
    }
    circle(hx, hy, hr, fur, HY_FUR_DARK, 2);
    if (plate) {
      ctx.beginPath(); ctx.arc(hx, hy - 0.5, hr + 1.5, Math.PI * 1.08, Math.PI * 1.92, false); ctx.closePath();
      ctx.fillStyle = met; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 2; ctx.stroke();
    }
    // grzywa — irokez w kolorze hieny
    if (away) {
      for (k = 0; k < 4; k++) { // od czubka głowy w dół karku
        var cy0 = hy - hr * 0.85 + k * hr * 0.5;
        ctx.beginPath(); ctx.moveTo(hx - r * 0.15, cy0 + 3); ctx.lineTo(hx, cy0 - r * 0.32); ctx.lineTo(hx + r * 0.15, cy0 + 3); ctx.closePath();
        ctx.fillStyle = mane; ctx.fill(); ctx.strokeStyle = H.maneDark; ctx.lineWidth = 1; ctx.stroke();
      }
    } else {
      // irokez na czubku głowy; z boku przesuwa się na tył głowy, nie na brwi
      for (k = -1; k <= 1; k++) {
        var ma2 = -Math.PI / 2 - fx * 0.8 + k * 0.42;
        var mbx = hx + Math.cos(ma2) * hr * 0.78, mby = hy + Math.sin(ma2) * hr * 0.78;
        var mtx = hx + Math.cos(ma2) * (hr + r * 0.42), mty = hy + Math.sin(ma2) * (hr + r * 0.42);
        var mpx = -Math.sin(ma2) * r * 0.15, mpy = Math.cos(ma2) * r * 0.15;
        ctx.beginPath(); ctx.moveTo(mbx + mpx, mby + mpy); ctx.lineTo(mtx, mty); ctx.lineTo(mbx - mpx, mby - mpy); ctx.closePath();
        ctx.fillStyle = mane; ctx.fill(); ctx.strokeStyle = H.maneDark; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    if (!away) {
      if (!plate && !fl) circle(hx - hr * 0.55, hy - hr * 0.05, hr * 0.1, HY_SPOT);
      // długi, ciemny pysk
      var mx = hx + fx * hr * 0.75, my = hy + hr * 0.38 + Math.max(0, fy) * hr * 0.25;
      ellipsePath(mx, my, hr * 0.42 + Math.abs(fx) * hr * 0.36, hr * 0.42 + Math.max(0, fy) * hr * 0.15); ctx.fillStyle = fl ? '#ddd' : HY_MUZZLE; ctx.fill();
      circle(mx + fx * hr * 0.4, my - hr * 0.12, hr * 0.17, '#111');
      ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(mx + fx * hr * 0.1, my + hr * 0.02, hr * 0.3, Math.PI * 0.15, Math.PI * 0.85, false); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (k = -1; k <= 1; k += 2) {
        var tx2 = mx + fx * hr * 0.1 + k * hr * 0.16, ty2 = my + hr * 0.25;
        ctx.beginPath(); ctx.moveTo(tx2 - hr * 0.07, ty2); ctx.lineTo(tx2 + hr * 0.07, ty2); ctx.lineTo(tx2, ty2 + hr * 0.17); ctx.closePath(); ctx.fill();
      }
      var ox = fx * hr * 0.3;
      for (k = -1; k <= 1; k += 2) {
        var ex = hx + ox + k * hr * 0.4, ey = hy - hr * 0.22;
        circle(ex, ey, hr * 0.16, '#f0c040');
        circle(ex + fx * hr * 0.05, ey, hr * 0.08, '#111');
      }
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = Math.max(1.2, hr * 0.12);
      ctx.beginPath();
      ctx.moveTo(hx + ox - hr * 0.65, hy - hr * 0.55); ctx.lineTo(hx + ox - hr * 0.2, hy - hr * 0.38);
      ctx.moveTo(hx + ox + hr * 0.65, hy - hr * 0.55); ctx.lineTo(hx + ox + hr * 0.2, hy - hr * 0.38);
      ctx.stroke();
    }
    if (e.type === 'boss') { // korona Króla Hien
      var cy = hy - hr - 2, cw = hr * 0.7;
      ctx.fillStyle = '#f7c948'; ctx.strokeStyle = '#9a7c06'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - cw, cy + 4); ctx.lineTo(hx - cw, cy - 10); ctx.lineTo(hx - cw / 2, cy - 3); ctx.lineTo(hx, cy - 14);
      ctx.lineTo(hx + cw / 2, cy - 3); ctx.lineTo(hx + cw, cy - 10); ctx.lineTo(hx + cw, cy + 4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      circle(hx, cy - 2, 2.5, '#e74c3c');
    }
    if (e.mode === 'wind') text('!', x, hy - hr - r * 0.5 - 8, e.type === 'boss' ? 24 : 18, '#ff4040');
    if (e.type !== 'boss' && e.hp < e.maxhp && e.maxhp > 1) {
      var bw = r * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2, y + r + 4, bw, 4);
      ctx.fillStyle = '#ff5252'; ctx.fillRect(x - bw / 2, y + r + 4, bw * Math.max(0, e.hp) / e.maxhp, 4);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Sęp Czarnoksiężnik (boss)
  // ---------------------------------------------------------------------------
  function vultureWing(x, by, r, side, spread, flap, fe, feD, feL) {
    var sx = x + side * r * 0.65, sy = by - r * 0.15;
    var tx = x + side * (r * 1.0 + spread * r * 1.35), ty = by + r * 0.85 - spread * (r * 1.35 + flap * r);
    var bx = x + side * r * 0.5, byy = by + r * 0.55;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(x + side * (r * 0.9 + spread * r * 0.6), by - r * 0.4 - spread * r * 0.9, tx, ty);
    for (var k = 1; k <= 5; k++) { // lotki: postrzępiony brzeg skrzydła
      var t = k / 5;
      var px = tx + (bx - tx) * t, py = ty + (byy - ty) * t;
      var nx = (byy - ty), ny = -(bx - tx), nl = Math.sqrt(nx * nx + ny * ny) || 1;
      ctx.lineTo(px + side * nx / nl * 9 * (k % 2 ? 1 : 0.2), py + side * ny / nl * 9 * (k % 2 ? 1 : 0.2));
    }
    ctx.closePath();
    ctx.fillStyle = fe; ctx.fill(); ctx.strokeStyle = feD; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(x + side * (r * 0.85 + spread * r * 0.5), by - r * 0.3 - spread * r * 0.7, sx + (tx - sx) * 0.55, sy + (ty - sy) * 0.55);
    ctx.lineTo(bx + (sx - bx) * 0.2, byy + (sy - byy) * 0.5);
    ctx.closePath();
    ctx.fillStyle = feL; ctx.fill();
  }

  function drawVulture(e) {
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    var flying = e.mode === 'charge', casting = e.mode === 'cast';
    shadow(x, y + r - 2, flying ? r * 0.75 : r);
    var by = y - (flying ? 12 : 0) - Math.abs(Math.sin(e.t * 5)) * 2;
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.3;
    var FE = fl ? '#fff' : '#3b2a22', FE_D = '#160e09', FE_L = fl ? '#fff' : '#5e4537';
    var ROBE = fl ? '#fff' : '#5b2a86', ROBE_D = '#2a1040', GOLD = '#e8c14a';
    var spread = (e.mode === 'wind' || flying) ? 1 : (casting ? 0.35 : 0);
    var flap = flying ? Math.sin(e.t * 18) * 0.35 : (e.mode === 'wind' ? Math.sin(e.t * 10) * 0.15 : 0);

    // laska z czerwonym kryształem
    var sang = casting ? e.face : e.face + 1.9;
    var hxs = x + Math.cos(sang) * r * 0.85, hys = by + Math.sin(sang) * r * 0.5 + 4;
    var topx = hxs + fx * r * (casting ? 0.45 : 0.12), topy = hys - r * (casting ? 1.75 : 1.5);
    var staff = function () {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3a240f'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hxs - fx * 3, hys + r * 0.8); ctx.lineTo(topx, topy); ctx.stroke();
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(hxs - fx * 3, hys + r * 0.8); ctx.lineTo(topx, topy); ctx.stroke();
      ctx.lineCap = 'butt';
      var cx = topx, cy = topy - 9;
      var gr = (casting ? 26 + Math.sin(time * 30) * 5 : 15 + Math.sin(time * 4) * 3);
      var g = ctx.createRadialGradient(cx, cy, 1, cx, cy, gr);
      g.addColorStop(0, 'rgba(255,90,90,0.75)'); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, gr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; // złote szpony trzymające kryształ
      ctx.beginPath(); ctx.moveTo(topx - 6, topy - 6); ctx.quadraticCurveTo(topx - 6, topy + 2, topx, topy + 2); ctx.quadraticCurveTo(topx + 6, topy + 2, topx + 6, topy - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 7, cy); ctx.closePath();
      ctx.fillStyle = '#e3262b'; ctx.fill(); ctx.strokeStyle = '#6e0a0d'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 1, cy - 9); ctx.lineTo(cx + 3, cy - 2); ctx.lineTo(cx - 3, cy - 1); ctx.closePath();
      ctx.fillStyle = '#ff9f9f'; ctx.fill();
      circle(hxs, hys, r * 0.16, '#c9a46a', '#6b5030', 1.5); // szponiasta łapa
    };

    if (away) staff();
    vultureWing(x, by, r, -1, spread, flap, FE, FE_D, FE_L);
    vultureWing(x, by, r, 1, spread, flap, FE, FE_D, FE_L);
    // nogi
    if (!flying) {
      var st = Math.sin(e.t * 8) * 2;
      ellipsePath(x - r * 0.35, by + r - 1 + st, r * 0.22, r * 0.12); ctx.fillStyle = '#c9a46a'; ctx.fill();
      ellipsePath(x + r * 0.35, by + r - 1 - st, r * 0.22, r * 0.12); ctx.fill();
    }
    // tułów w piórach i fioletowej szacie czarnoksiężnika
    circle(x, by + 3, r * 0.82, FE, FE_D, 2.5);
    for (k = 0; k < 5; k++) circle(x - r * 0.4 + k * r * 0.2, by - r * 0.12 + (k % 2) * 4, r * 0.13, FE_L);
    ellipsePath(x, by + r * 0.38, r * 0.75, r * 0.5);
    ctx.fillStyle = ROBE; ctx.fill(); ctx.strokeStyle = ROBE_D; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, by + r * 0.38, r * 0.66, Math.PI * 1.08, Math.PI * 1.92, false); ctx.stroke();
    if (!away) {
      ctx.beginPath(); ctx.moveTo(x + fx * 3, by + r * 0.0); ctx.lineTo(x + fx * 3, by + r * 0.85); ctx.stroke();
      for (k = 0; k < 3; k++) { // gwiazdki na szacie
        var sxx = x + (k - 1) * r * 0.38, syy = by + r * 0.45 + (k % 2) * 6;
        ctx.fillStyle = GOLD; ctx.beginPath();
        ctx.moveTo(sxx, syy - 4); ctx.lineTo(sxx + 1.3, syy - 1.3); ctx.lineTo(sxx + 4, syy); ctx.lineTo(sxx + 1.3, syy + 1.3);
        ctx.lineTo(sxx, syy + 4); ctx.lineTo(sxx - 1.3, syy + 1.3); ctx.lineTo(sxx - 4, syy); ctx.lineTo(sxx - 1.3, syy - 1.3); ctx.closePath(); ctx.fill();
      }
    }
    // biała kryza z puchu wokół szyi
    var hx = x + fx * 5, hy = by - r * 0.78 + fy * 2, hr = r * 0.34;
    for (k = 0; k < 11; k++) {
      var ka = k / 11 * Math.PI * 2;
      circle(x + fx * 2 + Math.cos(ka) * r * 0.42, by - r * 0.42 + Math.sin(ka) * r * 0.16, r * 0.15, fl ? '#fff' : '#f1ece2', '#b8ae9c', 1);
    }
    // łysa, czerwona głowa
    ctx.fillStyle = fl ? '#fff' : '#d97a62';
    ctx.fillRect(hx - hr * 0.35, hy, hr * 0.7, r * 0.3);
    circle(hx, hy, hr, fl ? '#fff' : '#d97a62', '#7a3324', 2);
    if (!away) {
      // zakrzywiony dziób
      var dlen = Math.sqrt(fx * fx + Math.pow(0.55 + Math.max(0, fy) * 0.5, 2));
      var dx = fx / dlen, dy = (0.55 + Math.max(0, fy) * 0.5) / dlen, nx = -dy, ny = dx;
      var bcx = hx + fx * hr * 0.5, bcy = hy + hr * 0.15, L = hr * 1.05;
      ctx.beginPath();
      ctx.moveTo(bcx + nx * hr * 0.33, bcy + ny * hr * 0.33);
      ctx.lineTo(bcx + dx * L, bcy + dy * L);
      ctx.lineTo(bcx - nx * hr * 0.33, bcy - ny * hr * 0.33);
      ctx.closePath();
      ctx.fillStyle = '#efe3b0'; ctx.fill(); ctx.strokeStyle = '#6b5f3a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bcx + dx * L * 0.6 + nx * hr * 0.13, bcy + dy * L * 0.6 + ny * hr * 0.13);
      ctx.lineTo(bcx + dx * L + 0, bcy + dy * L + hr * 0.25);
      ctx.lineTo(bcx + dx * L * 0.6 - nx * hr * 0.13, bcy + dy * L * 0.6 - ny * hr * 0.13);
      ctx.closePath(); ctx.fillStyle = '#4a4038'; ctx.fill();
      // groźne żółte oczy
      var ox = fx * hr * 0.25;
      for (k = -1; k <= 1; k += 2) {
        if (Math.abs(fx) > 0.7 && k === (fx > 0 ? -1 : 1)) continue;
        var ex = hx + ox + k * hr * 0.42, ey = hy - hr * 0.2;
        circle(ex, ey, hr * 0.21, '#ffcf3a', '#3a1a10', 1);
        circle(ex + fx * hr * 0.06, ey, hr * 0.1, '#111');
        ctx.strokeStyle = '#3a1a10'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(ex - k * hr * 0.3, ey - hr * 0.42); ctx.lineTo(ex + k * hr * 0.25, ey - hr * 0.22); ctx.stroke();
      }
    }
    if (!away) staff();
    if (e.mode === 'wind' || casting) text('!', x, hy - hr - 30, 24, '#ff4040');
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Pociski bohaterów: bełt, strzała, oszczep, shuriken, nóż
  // ---------------------------------------------------------------------------
  function drawHeroShot(s) {
    var a = Math.atan2(s.vy, s.vx), k;
    var fc = s.p && s.p.col ? s.p.col.main : '#fff';
    ctx.save(); ctx.translate(s.x, s.y);
    if (s.kind === 'shuriken') {
      ctx.rotate(s.rot);
      ctx.beginPath();
      for (k = 0; k < 8; k++) { var rr = k % 2 ? 2.8 : 9, ang = k / 8 * Math.PI * 2; ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
      ctx.closePath(); ctx.fillStyle = '#d0d7dd'; ctx.fill(); ctx.strokeStyle = '#3e464e'; ctx.lineWidth = 1.3; ctx.stroke();
      circle(0, 0, 1.8, fc);
    } else if (s.kind === 'dagger') {
      ctx.rotate(s.rot);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3e464e'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.strokeStyle = '#e6ebef'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-5, 0); ctx.stroke();
      ctx.strokeStyle = fc; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(-5, 4); ctx.stroke();
      ctx.lineCap = 'butt';
    } else {
      ctx.rotate(a);
      var back = s.kind === 'javelin' ? -26 : (s.kind === 'bolt' ? -12 : -17), tip = s.kind === 'javelin' ? 10 : 5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3a240f'; ctx.lineWidth = s.kind === 'arrow' ? 3 : 4.5;
      ctx.beginPath(); ctx.moveTo(back, 0); ctx.lineTo(tip, 0); ctx.stroke();
      ctx.strokeStyle = s.kind === 'arrow' ? '#d9c9a0' : '#9a6a3a'; ctx.lineWidth = s.kind === 'arrow' ? 1.6 : 2.5;
      ctx.beginPath(); ctx.moveTo(back, 0); ctx.lineTo(tip, 0); ctx.stroke();
      ctx.lineCap = 'butt';
      if (s.kind !== 'javelin') { // lotki w kolorze gracza
        ctx.fillStyle = fc;
        ctx.beginPath(); ctx.moveTo(back + 6, 0); ctx.lineTo(back - 1, -4); ctx.lineTo(back + 1, 0); ctx.lineTo(back - 1, 4); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = fc; ctx.fillRect(back + 8, -2.5, 5, 5);
      }
      var hl = s.kind === 'javelin' ? 10 : 7;
      ctx.beginPath(); ctx.moveTo(tip + hl, 0); ctx.lineTo(tip, -3.8); ctx.lineTo(tip, 3.8); ctx.closePath();
      ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#59626a'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
  }

  // Broń dystansowa w łapach przez chwilę po strzale
  function drawHeroRanged(p, h, x, by, r) {
    var k = p.shotT / 0.25, c = Math.cos(p.face), s = Math.sin(p.face), kind = h.shot.kind, ch = p.charge || 0;
    if (ch > 0 && kind !== 'bolt') {
      if (kind === 'arrow') { drawHyBow(x, by + 2, p.face, r - 3, ch, true); return; }
      var back = 3 + ch * 7; // ręka cofa się do rzutu
      drawHeroShot({ x: x - c * back - s * r * 0.7, y: by - r * 0.45 - s * back * 0.5 + c * r * 0.4, vx: c, vy: s, kind: kind, rot: kind === 'javelin' ? 0 : time * (kind === 'shuriken' ? 6 : 0) + p.face, p: p });
      return;
    }
    if (kind === 'bolt') { // kusza Witka
      var cx = x + c * (r + 4), cy = by + 3 + s * (r + 4) * 0.8;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3a240f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx - c * 9, cy - s * 9); ctx.lineTo(cx + c * 9, cy + s * 9); ctx.stroke();
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - c * 9, cy - s * 9); ctx.lineTo(cx + c * 9, cy + s * 9); ctx.stroke();
      var ax = cx + c * 7, ay = cy + s * 7;
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax - s * 11 - c * 3, ay + c * 11 - s * 3); ctx.lineTo(cx - c * 2, cy - s * 2); ctx.lineTo(ax + s * 11 - c * 3, ay - c * 11 - s * 3); ctx.stroke();
      ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ax - s * 11 - c * 3, ay + c * 11 - s * 3); ctx.quadraticCurveTo(ax + c * 4, ay + s * 4, ax + s * 11 - c * 3, ay - c * 11 - s * 3); ctx.stroke();
      ctx.lineCap = 'butt';
    } else if (kind === 'arrow') { // łuk Leona
      drawHyBow(x, by + 2, p.face, r - 3, 0, false);
    } else { // rzut: smuga za ręką
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * k) + ')'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, by, r + 9, p.face - 1.4, p.face, false); ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  function drawAmmoIcon(x, y, full) {
    var col = full ? '#f3e3b0' : 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 7); ctx.lineTo(x, y - 4); ctx.stroke();
    ctx.fillStyle = full ? '#d8dee3' : col;
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x - 3.5, y - 3); ctx.lineTo(x + 3.5, y - 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = full ? '#e05a3a' : col;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x - 3, y + 8); ctx.lineTo(x + 3, y + 8); ctx.closePath(); ctx.fill();
  }
  function drawQuiver(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
    for (var k = -1; k <= 1; k++) { // strzały wystające z kołczanu
      ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(k * 3, -2); ctx.lineTo(k * 3, -13); ctx.stroke();
      ctx.fillStyle = '#e05a3a'; ctx.beginPath(); ctx.moveTo(k * 3, -11); ctx.lineTo(k * 3 - 2.5, -16); ctx.lineTo(k * 3 + 2.5, -16); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#8b5a2b'; ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.lineTo(5, 10); ctx.lineTo(-5, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f7c948'; ctx.fillRect(-6, 1, 12, 2.5);
    ctx.restore();
  }
  function drawPickup(pk) {
    if (pk.life < 3 && Math.floor(time * 10) % 2 === 0) return;
    var bob = Math.abs(Math.sin(pk.t * 4)) * 4;
    shadow(pk.x, pk.y + 7, 6);
    if (pk.type === 'heart') drawHeart(pk.x, pk.y - 4 - bob, 8, true);
    else if (pk.type === 'ammo') drawQuiver(pk.x, pk.y - 4 - bob);
    else {
      var sq = Math.abs(Math.cos(pk.t * 5));
      ellipsePath(pk.x, pk.y - 2 - bob, 7 * Math.max(0.25, sq), 7);
      ctx.fillStyle = '#ffd34d'; ctx.fill();
      ctx.strokeStyle = '#a67c00'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function drawProjectile(pr) {
    if (pr.kind === 'magic') { // czerwona kula czaru
      var mg = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, 14);
      mg.addColorStop(0, 'rgba(255,235,235,1)'); mg.addColorStop(0.35, 'rgba(255,50,50,0.95)'); mg.addColorStop(1, 'rgba(180,0,0,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(pr.x, pr.y, 14, 0, Math.PI * 2); ctx.fill();
      return;
    }
    var a = Math.atan2(pr.vy, pr.vx), c = Math.cos(a), s = Math.sin(a);
    ctx.lineCap = 'round';
    if (pr.kind === 'arrow') {
      // strzała z łuku żółtej hieny
      ctx.strokeStyle = '#5a4020'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(pr.x - c * 13, pr.y - s * 13); ctx.lineTo(pr.x + c * 6, pr.y + s * 6); ctx.stroke();
      ctx.strokeStyle = '#e0d0a8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pr.x - c * 13, pr.y - s * 13); ctx.lineTo(pr.x + c * 6, pr.y + s * 6); ctx.stroke();
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pr.x - c * 10, pr.y - s * 10); ctx.lineTo(pr.x - c * 15 - s * 4, pr.y - s * 15 + c * 4);
      ctx.moveTo(pr.x - c * 10, pr.y - s * 10); ctx.lineTo(pr.x - c * 15 + s * 4, pr.y - s * 15 - c * 4);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(pr.x + c * 11, pr.y + s * 11); ctx.lineTo(pr.x + c * 5 - s * 3, pr.y + s * 5 + c * 3); ctx.lineTo(pr.x + c * 5 + s * 3, pr.y + s * 5 - c * 3);
      ctx.closePath(); ctx.fillStyle = '#d8dee3'; ctx.fill();
      return;
    }
    // oszczep szarej hieny (i Króla Hien)
    ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(pr.x - c * 18, pr.y - s * 18); ctx.lineTo(pr.x + c * 6, pr.y + s * 6); ctx.stroke();
    ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pr.x - c * 18, pr.y - s * 18); ctx.lineTo(pr.x + c * 6, pr.y + s * 6); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(pr.x + c * 14, pr.y + s * 14); ctx.lineTo(pr.x + c * 5 - s * 3.5, pr.y + s * 5 + c * 3.5); ctx.lineTo(pr.x + c * 5 + s * 3.5, pr.y + s * 5 - c * 3.5);
    ctx.closePath();
    ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#59626a'; ctx.lineWidth = 1.2; ctx.stroke();
  }

  // ---------------------------------------------------------------------------
  // Rysowanie — sceny
  // ---------------------------------------------------------------------------
  function renderWorld() {
    var i;
    drawRipples();
    for (i = 0; i < marks.length; i++) {
      var mk = marks[i], k = 1 - mk.t / mk.max, rr = (mk.type === 'boss' ? 46 : 16) * (0.5 + k * 0.6);
      ctx.strokeStyle = 'rgba(255,60,60,' + (0.4 + 0.5 * Math.abs(Math.sin(time * 12))) + ')';
      ctx.lineWidth = 3;
      ellipsePath(mk.x, mk.y + 6, rr, rr * 0.45); ctx.stroke();
    }
    for (i = 0; i < enemies.length; i++) {
      var te = enemies[i];
      if (te.type !== 'red' || te.mode !== 'wind') continue;
      var tsx = te.x + Math.cos(te.face) * SLAM_OFF, tsy = te.y + Math.sin(te.face) * SLAM_OFF;
      ctx.beginPath(); ctx.arc(tsx, tsy, SLAM_R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,40,40,' + (0.12 + 0.12 * Math.abs(Math.sin(time * 10))) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    }
    var list = [];
    for (i = 0; i < pickups.length; i++) list.push({ y: pickups[i].y - 20, k: 0, o: pickups[i] });
    for (i = 0; i < players.length; i++) list.push({ y: players[i].down ? players[i].y - 30 : players[i].y, k: 1, o: players[i] });
    for (i = 0; i < enemies.length; i++) list.push({ y: enemies[i].y, k: 2, o: enemies[i] });
    for (i = 0; i < obstacles.length; i++) { var ob0 = obstacles[i]; list.push({ y: ob0.kind === 'barricade' ? ob0.y + ob0.h / 2 : ob0.y, k: 3, o: ob0 }); }
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      if (list[i].k === 0) drawPickup(list[i].o);
      else if (list[i].k === 1) drawPlayer(list[i].o);
      else if (list[i].k === 2) drawEnemy(list[i].o);
      else if (list[i].o.kind === 'tree') drawTree(list[i].o);
      else if (list[i].o.kind === 'rock') drawRock(list[i].o);
      else drawBarricade(list[i].o);
    }
    for (i = 0; i < projectiles.length; i++) drawProjectile(projectiles[i]);
    for (i = 0; i < heroShots.length; i++) drawHeroShot(heroShots[i]);
    for (i = 0; i < particles.length; i++) {
      var q = particles[i];
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.col;
      ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;
    for (i = 0; i < texts.length; i++) {
      var t = texts[i];
      ctx.globalAlpha = Math.max(0, 1 - t.t / t.life);
      text(t.text, t.x, t.y, t.size, t.col);
    }
    ctx.globalAlpha = 1;
  }

  function renderHUD() {
    ctx.fillStyle = 'rgba(10,14,10,0.82)';
    ctx.fillRect(0, 0, W, 56);
    for (var slot = 0; slot < 4; slot++) {
      var x = 10 + slot * 192, p = playerBySlot(slot);
      if (p) {
        ctx.fillStyle = p.col.main; ctx.fillRect(x, 6, 5, 44);
        text(p.hero.short, x + 13, 17, 16, p.col.light, 'left');
        text(String(p.score), x + 182, 17, 15, '#ffd34d', 'right');
        for (var h = 0; h < MAXHP; h++) drawHeart(x + 22 + h * 19, 36, 7, h < p.hp);
        if (!p.down) for (var am = 0; am < MAXAMMO; am++) drawAmmoIcon(x + 124 + am * 12, 36, am < p.ammo);
        if (p.down && Math.floor(time * 3) % 2 === 0) text('POMOCY!', x + 182, 39, 13, '#ff6b6b', 'right');
      } else {
        hint(['Gracz ' + (slot + 1) + ':', { b: 'x' }, 'dołącz'], x + 80, 28, 13, 'rgba(255,255,255,0.45)');
      }
    }
    text('FALA ' + wave, W - 18, 28, 22, '#fff', 'right');
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.type !== 'boss') continue;
      var bw = 420, bx = W / 2 - bw / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx - 3, 60, bw + 6, 14);
      ctx.fillStyle = '#e53935'; ctx.fillRect(bx, 63, bw * Math.max(0, e.hp) / e.maxhp, 8);
      text('SĘP CZARNOKSIĘŻNIK', W / 2, 67, 11, '#fff');
    }
  }

  function renderBanner() {
    if (banner.t <= 0) return;
    var a = Math.min(1, banner.t / 0.4, (2.6 - banner.t) / 0.2 + 0.2);
    ctx.globalAlpha = clamp(a, 0, 1);
    var sc = 1 + Math.max(0, banner.t - 2.3) * 1.5;
    ctx.save(); ctx.translate(W / 2, H / 2 - 30); ctx.scale(sc, sc);
    text(banner.text, 0, 0, 56, '#ffe066');
    if (banner.sub) text(banner.sub, 0, 44, 22, '#fff');
    if (banner.tip) text(banner.tip, 0, 74, 17, '#ffe9a8');
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function countPads() {
    var pads = getPads(), n = 0;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected !== false) n++;
    return n;
  }

  function drawArrow(x, y, dir, col, dark) {
    ctx.beginPath(); ctx.moveTo(x + dir * 9, y); ctx.lineTo(x - dir * 7, y - 12); ctx.lineTo(x - dir * 7, y + 12); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
  }

  function renderLobby() {
    ctx.fillStyle = 'rgba(8,16,8,0.6)'; ctx.fillRect(0, 0, W, H);
    var ty = 70 + Math.sin(time * 2) * 3;
    text('JELENIOWO SLASH', W / 2, ty, 60, '#ffe066');
    text('Witek, Leon, Jeleń, Rzekotka i Łatka bronią Jeleniowa przed hienami!', W / 2, 118, 18, '#dfe');
    for (var slot = 0; slot < 4; slot++) {
      var cx = 135 + slot * 230, cy = 255, p = playerBySlot(slot);
      ctx.fillStyle = p ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.25)';
      ctx.fillRect(cx - 100, cy - 95, 200, 190);
      ctx.strokeStyle = p ? p.col.main : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = p ? 4 : 2;
      ctx.strokeRect(cx - 100, cy - 95, 200, 190);
      var hero = p ? p.hero : HEROES[slot];
      var sc = Math.min(2, 122 / (hero.r + hero.top));
      var fake = { x: 0, y: 0, r: hero.r, hero: hero, col: COLORS[slot], slot: slot, inv: 0, down: false, spT: 0, spCd: 0,
        face: Math.PI / 2, walk: 0, atkT: 0, swingSide: 1 };
      if (p) {
        var ph = (time + slot * 0.7) % 2.2;
        fake.face = Math.PI / 2 + Math.sin(time * 1.5 + slot) * 0.6;
        fake.walk = time * 6;
        fake.atkT = ph < hero.atkTime ? hero.atkTime - ph : 0;
        fake.swingSide = Math.floor((time + slot * 0.7) / 2.2) % 2 ? 1 : -1;
      } else ctx.globalAlpha = 0.35;
      ctx.save(); ctx.translate(cx, cy + 30 - hero.r * sc); ctx.scale(sc, sc); drawPlayer(fake); ctx.restore();
      ctx.globalAlpha = 1;
      if (p) {
        var pulse = Math.abs(Math.sin(time * 5)) * 3;
        drawArrow(cx - 84 - pulse, cy - 20, -1, p.col.light, p.col.dark);
        drawArrow(cx + 84 + pulse, cy - 20, 1, p.col.light, p.col.dark);
        text(hero.name, cx, cy + 52, 18, p.col.light);
        text(hero.desc, cx, cy + 73, 13, '#e6e6e6');
      } else {
        text('Gracz ' + (slot + 1), cx, cy + 52, 18, 'rgba(255,255,255,0.45)');
        hint(['Naciśnij', { b: 'x' }, 'aby dołączyć'], cx, cy + 76, 13, 'rgba(255,255,255,0.75)');
      }
    }
    if (players.length) {
      text('Gałka albo krzyżak w lewo / w prawo — wybór postaci', W / 2, 372, 15, '#fff');
      if (Math.floor(time * 2.5) % 3 !== 0) hint([{ b: 'OPTIONS' }, 'albo', { b: 'tri' }, '— START!'], W / 2, 402, 22, '#ffe066');
    } else {
      text('Każdy gracz naciska X na swoim padzie', W / 2, 385, 20, '#fff');
    }
    hint(['Gałka: ruch', '  ', { b: 'x' }, 'atak', '  ', { b: 'sq' }, 'obrót', '  ', { b: 'tri' }, '/', { b: 'L1' }, 'strzał', '  ', { b: 'o' }, '/', { b: 'R1' }, 'unik', '  ', 'prawa gałka: celowanie'], W / 2, 430, 14, '#e8f0e8');
    hint(['Powalonego kolegę podnosisz, stojąc obok niego.'], W / 2, 458, 15, '#cfe');
    var np = countPads();
    hint(['Wykryte pady: ' + np, '   ', { b: 'L1' }, '+', { b: 'R1' }, 'test pada'], W / 2, 496, 14, np ? '#9f9' : '#f99');
    text('Klawiatura: WASD + J (atak) K (obrót) I (strzał) L (unik), Enter = start  |  strzałki + numeryczne 1/2/5/3', W / 2, 522, 12, 'rgba(255,255,255,0.5)');
    hint([{ b: 'sq' }, 'muzyka: ' + (music.on ? 'wł.' : 'wył.')], 90, 20, 13, '#ddd');
    if (best > 0) text('Rekord: fala ' + best, W - 16, 20, 14, '#ffd34d', 'right');
  }

  function renderTest() {
    ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, W, H);
    text('TEST PADA', W / 2, 28, 28, '#ffe066');
    var pads = getPads();
    var names = ['X', 'Kółko', 'Kwadr.', 'Trójk.', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPT', 'L3', 'R3', 'Góra', 'Dół', 'Lewo', 'Prawo', 'PS'];
    for (var i = 0; i < 4; i++) {
      var y = 70 + i * 108;
      var p = pads[i];
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(16, y - 14, W - 32, 100);
      if (!p) { text('Gniazdo ' + i + ': brak pada (naciśnij na nim dowolny przycisk)', 30, y + 10, 15, '#888', 'left'); continue; }
      text('Gniazdo ' + i + ': ' + String(p.id).substring(0, 70), 30, y, 14, '#fff', 'left');
      text('mapping: ' + (p.mapping || '(brak — przyciski mogą być pomieszane)'), 30, y + 18, 12, p.mapping === 'standard' ? '#9f9' : '#fc6', 'left');
      for (var b = 0; b < p.buttons.length && b < 20; b++) {
        var bx = 30 + b * 45, on = padBtn(p, b);
        ctx.fillStyle = on ? '#ffe066' : '#2a3038'; ctx.fillRect(bx, y + 32, 41, 22);
        text(String(b), bx + 20, y + 39, 10, on ? '#000' : '#aaa', 'center', false);
        text(names[b] || '', bx + 20, y + 49, 8, on ? '#000' : '#777', 'center', false);
      }
      for (var a = 0; a < p.axes.length && a < 6; a++) {
        var ax = 30 + a * 150, v = padAxis(p, a);
        ctx.fillStyle = '#2a3038'; ctx.fillRect(ax, y + 62, 130, 12);
        ctx.fillStyle = '#5ee0b5'; ctx.fillRect(ax + 65, y + 62, v * 65, 12);
        text('oś ' + a + ': ' + v.toFixed(2), ax + 65, y + 81, 10, '#ccc', 'center', false);
      }
    }
    hint([{ b: 'L1' }, '+', { b: 'R1' }, 'albo Esc — powrót'], W / 2, 518, 15, '#fff');
  }

  function renderPause() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    text('PAUZA', W / 2, H / 2 - 50, 56, '#ffe066');
    hint([{ b: 'x' }, 'albo', { b: 'OPTIONS' }, 'graj dalej'], W / 2, H / 2 + 20, 20);
    hint([{ b: 'tri' }, 'wyjdź do menu'], W / 2, H / 2 + 55, 18, '#ccc');
    hint([{ b: 'sq' }, 'muzyka: ' + (music.on ? 'włączona' : 'wyłączona')], W / 2, H / 2 + 88, 16, '#ccc');
  }

  function renderGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.7, overTimer) + ')'; ctx.fillRect(0, 0, W, H);
    text('KONIEC GRY', W / 2, 140, 56, '#ff6b6b');
    text('Dotarliście do fali ' + wave + (wave >= best ? '  — REKORD!' : '  (rekord: ' + best + ')'), W / 2, 195, 22, '#fff');
    var total = 0;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      total += p.score;
      text(p.hero.name + ':  ' + p.score + ' pkt,  ' + p.kills + ' potworów', W / 2, 245 + i * 30, 20, p.col.light);
    }
    text('Razem: ' + total + ' pkt', W / 2, 250 + players.length * 30 + 10, 22, '#ffd34d');
    if (overTimer > 1.2) {
      hint([{ b: 'x' }, 'jeszcze raz!'], W / 2, 440, 22, '#fff');
      hint([{ b: 'tri' }, 'menu (zmiana graczy)'], W / 2, 475, 16, '#ccc');
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    var inGame = state === 'play' || state === 'pause' || state === 'gameover';
    ctx.save();
    if (shake > 0.5 && state === 'play') ctx.translate(rand(-shake, shake), rand(-shake, shake));
    ctx.drawImage(inGame ? bg : lobbyBg, 0, 0);
    if (inGame) renderWorld();
    ctx.restore();
    if (inGame) { renderHUD(); renderBanner(); }
    if (inGame && waveState === 'travel') {
      var tt = travelT;
      if (tt >= 0.5 && tt < 3.3) renderTravel(clamp((tt - 0.8) / 2.1, 0, 1));
      var fade = tt < 0.5 ? tt / 0.5 : tt < 0.8 ? 1 - (tt - 0.5) / 0.3 : tt < 3.0 ? 0 : tt < 3.3 ? (tt - 3.0) / 0.3 : 1 - (tt - 3.3) / 0.5;
      fade = clamp(fade, 0, 1);
      if (fade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fade + ')'; ctx.fillRect(0, 0, W, H); }
    }
    if (state === 'lobby') renderLobby();
    else if (state === 'test') renderTest();
    else if (state === 'pause') renderPause();
    else if (state === 'gameover') renderGameOver();
  }

  // ---------------------------------------------------------------------------
  // Pętla gry i skalowanie do ekranu
  // ---------------------------------------------------------------------------
  function resize() {
    var ww = window.innerWidth || document.documentElement.clientWidth;
    var wh = window.innerHeight || document.documentElement.clientHeight;
    var s = Math.min(ww / W, wh / H);
    var cw = Math.floor(W * s), ch = Math.floor(H * s);
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    canvas.style.left = Math.floor((ww - cw) / 2) + 'px';
    canvas.style.top = Math.floor((wh - ch) / 2) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  // Kliknięcie (na PS4: X przy kursorze) próbuje włączyć pełny ekran
  canvas.addEventListener('click', function () {
    unlockAudio();
    var el = document.documentElement;
    var fs = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    try { if (fs) fs.call(el); } catch (e) {}
  });

  var raf = window.requestAnimationFrame || window.webkitRequestAnimationFrame || function (f) { return setTimeout(f, 16); };
  var last = now();
  function frame() {
    raf(frame);
    var t = now();
    var dt = (t - last) / 1000;
    last = t;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    time += dt;
    shake = Math.max(0, shake - dt * 30);
    if (banner.t > 0) banner.t -= dt;
    try {
      pollInput();
      if (state === 'lobby') updateLobby();
      else if (state === 'test') updateTest();
      else if (state === 'play') updatePlay(dt);
      else if (state === 'pause') updatePause();
      else if (state === 'gameover') updateGameOver(dt);
      musicSetTrack(state === 'play' || state === 'pause' ? (isBoss(wave) && waveState !== 'travel' ? 'boss' : 'battle') : 'menu');
      musicUpdate();
      render();
    } catch (err) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#400'; ctx.fillRect(0, H - 30, W, 30);
      ctx.fillStyle = '#fff'; ctx.font = '12px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText('Błąd: ' + (err && err.message ? err.message : err), 10, H - 12);
    }
  }
  raf(frame);
})();
