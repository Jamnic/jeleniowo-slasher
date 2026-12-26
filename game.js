/*
 * Jeleniowo Slash — hack'n'slash dla 1-4 graczy na jednym ekranie, sterowanie padem.
 * Ten plik: rysowanie, dźwięk, sterowanie i sieć. Logika gry jest w logika.js (ładowanym wcześniej).
 * Celowo napisane w "starym" JavaScripcie (ES5: var, function, bez klas i strzałek),
 * żeby działało w przeglądarce PS4, która ma stary silnik WebKit.
 */
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var FONT = 'Arial, Helvetica, sans-serif';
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
  var SOUND = { // prawdziwe dźwięki (FX.snd)
    fireShot: function () { sfx(300, 0.25, 'sawtooth', 0.04, 90); sfx(900, 0.12, 'triangle', 0.03, 400); },
    neigh: function () { sfx(950, 0.35, 'sawtooth', 0.035, 520); sfx(700, 0.25, 'sawtooth', 0.03, 900, 0.18); },
    creak: function () { sfx(300, 0.3, 'triangle', 0.04, 180); },
    pickMouse: function () { sfx(1800, 0.08, 'square', 0.03, 2400); },
    rescue: function () { sfx(1800, 0.08, 'square', 0.03, 2400); sfx(2200, 0.06, 'square', 0.03, 2600, 0.08); },
    buzz: function () { sfx(620, 0.35, 'sawtooth', 0.025, 900); },
    grunt: function () { sfx(180, 0.25, 'sawtooth', 0.05, 60); },
    gaze: function () { sfx(90, 0.9, 'sawtooth', 0.05, 300); },
    ping: function () { sfx(1400, 0.3, 'triangle', 0.05, 300); },
    drip: function () { sfx(700 + Math.random() * 300, 0.12, 'sine', 0.04, 200); },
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
    splash: function () { sfx(900, 0.25, 'sine', 0.06, 200); sfx(400, 0.3, 'triangle', 0.04, 120, 0.05); },
    screech: function () { sfx(1500, 0.18, 'sawtooth', 0.035, 700); },
    surf: function () { sfx(180, 0.9, 'sine', 0.05, 90); },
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
  window.addEventListener('blur', function () { keys = {}; mouse.l = false; mouse.r = false; });
  window.addEventListener('touchstart', function () { mouse.touchT = Date.now(); unlockAudio(); });

  // Myszka (gracz 1 na klawiaturze): lewy klik = atak, prawy klik = strzał, kursor = celowanie
  var mouse = { x: 0, y: 0, l: false, r: false, cl: false, cr: false, moveT: 0, touchT: 0 }; // cl/cr: klik krótszy niż klatka
  function mouseGame(e) { // telefon po dotyku udaje kliknięcie myszką — to pomijamy
    if (Date.now() - mouse.touchT < 1000) return false;
    var rc = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rc.left) * W / (rc.width || 1); mouse.y = (e.clientY - rc.top) * H / (rc.height || 1);
    return true;
  }
  window.addEventListener('mousedown', function (e) {
    unlockAudio();
    if (!mouseGame(e)) return;
    mouse.moveT = Date.now();
    if (e.button === 0) mouse.l = mouse.cl = true; else if (e.button === 2) mouse.r = mouse.cr = true;
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 0) mouse.l = false; else if (e.button === 2) mouse.r = false; });
  window.addEventListener('mousemove', function (e) { if (mouseGame(e)) mouse.moveT = Date.now(); });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // kb1: WASD, lewy klik / J atak, spacja / K atak specjalny (ult broni albo czar), Shift / L unik, prawy klik / I strzał
  var KB_LAYOUTS = [
    { id: 'kb1', up: [87], down: [83], left: [65], right: [68], atk: [74], sp: [32, 75], dash: [16, 76], opt: [13, 27, 80], tri: [81], shot: [73], test: [84], inet: [71], mouse: true },
    { id: 'kb2', up: [38], down: [40], left: [37], right: [39], atk: [97, 190], sp: [98, 188], dash: [99, 191], opt: [13, 27, 80], tri: [8], shot: [101, 12], test: [84], inet: [] }
  ];
  // L2 / R2 (klawiatura: - / =) zmniejszają / zwiększają trudność w każdej chwili gry (też w menu).
  // Wtedy L2 nie strzela, a R2 nie robi uniku (zostają Trójkąt i Kółko). false = stare przypisanie.
  var DIFF_KEYS = true;

  function anyKey(list) { for (var i = 0; i < list.length; i++) if (keys[list[i]]) return true; return false; }

  function getPads() {
    try {
      if (navigator.getGamepads) return navigator.getGamepads() || [];
      if (navigator.webkitGetGamepads) return navigator.webkitGetGamepads() || [];
    } catch (e) {}
    return [];
  }
  // Pady: PlayStation i Xbox (360, One, Series) zgłaszają w Chrome, Edge i Firefoksie na Windows ten sam układ 'standard'.
  // Pad Xbox na Linuksie bywa zgłaszany po swojemu: wtedy tłumaczymy numery przycisków i osi (XBOX_RAW).
  var padStyle = '', padUsed = false; // jakie znaczki pokazywać na ekranie: 'ps' albo 'xbox' (ostatnio używany pad)
  var XBOX_RAW = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 8: 6, 9: 7, 10: 9, 11: 10, 16: 8 };
  function isXbox(p) { return /xbox|xinput|x-box|045e|360 ?(pad|controller)/i.test(String(p.id)); }
  function rawXbox(p) { return p.mapping !== 'standard' && p.axes.length >= 8 && isXbox(p); }
  function padBtn(p, n) {
    if (rawXbox(p)) {
      if (n === 6 || n === 7) return p.axes[n === 6 ? 2 : 5] > 0.2; // spusty LT / RT to osie
      if (n >= 12 && n <= 15) return n === 12 ? p.axes[7] < -0.5 : n === 13 ? p.axes[7] > 0.5 : n === 14 ? p.axes[6] < -0.5 : p.axes[6] > 0.5;
      if (XBOX_RAW[n] === undefined) return false;
      n = XBOX_RAW[n];
    }
    var b = p.buttons[n];
    if (b === undefined || b === null) return false;
    if (typeof b === 'object') return !!(b.pressed || b.value > 0.5);
    return b > 0.5;
  }
  function padAxis(p, n) {
    if ((n === 2 || n === 3) && rawXbox(p)) n++; // prawa gałka: osie 3 i 4
    var v = p.axes[n];
    return (typeof v === 'number' && !isNaN(v)) ? v : 0;
  }
  function stick(x, y, dead) {
    var m = Math.sqrt(x * x + y * y);
    if (m < dead) return [0, 0];
    var k = Math.min(1, (m - dead) / (1 - dead)) / m;
    return [x * k, y * k];
  }

  function pollInput() {
    var k, s, i, j;
    inputBegin();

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
      s.l2 = DIFF_KEYS && padBtn(p, 6); s.r2 = DIFF_KEYS && padBtn(p, 7);
      s.dash = padBtn(p, 1) || padBtn(p, 5) || (!DIFF_KEYS && padBtn(p, 7));
      s.opt = padBtn(p, 9);
      s.tri = padBtn(p, 3);
      s.shot = padBtn(p, 3) || padBtn(p, 4) || (!DIFF_KEYS && padBtn(p, 6));
      s.test = padBtn(p, 4) && padBtn(p, 5);
      s.inet = padBtn(p, 8); // SHARE / BACK: gra przez internet
      s.left = s.mx < -0.6; s.right = s.mx > 0.6;
      s.any = false;
      for (j = 0; j < p.buttons.length; j++) if (padBtn(p, j)) { s.any = true; break; }
      if (s.any || s.mx || s.my) { padStyle = isXbox(p) ? 'xbox' : 'ps'; padUsed = true; } else if (!padUsed) padStyle = isXbox(p) ? 'xbox' : 'ps';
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
      s.opt = anyKey(K.opt); s.tri = anyKey(K.tri); s.shot = anyKey(K.shot); s.test = anyKey(K.test); s.inet = anyKey(K.inet);
      if (K.mouse) {
        if (mouse.l || mouse.cl) s.atk = true;
        if (mouse.r || mouse.cr) s.shot = true;
        mouse.cl = mouse.cr = false;
        var mp = playerBySrc(localSrc(K.id));
        if (mp && Date.now() - mouse.moveT < 2500) { // celowanie kursorem, dopóki myszka jest w użyciu
          var mc = camOf(mp), mdx = mouse.x / VZ + mc.x - mp.x, mdy = mouse.y / VZ + mc.y - mp.y, mdd = Math.sqrt(mdx * mdx + mdy * mdy);
          if (mdd > 8) { s.ax = mdx / mdd; s.ay = mdy / mdd; }
        }
      }
      s.l2 = DIFF_KEYS && anyKey([189, 109, 173]); s.r2 = DIFF_KEYS && anyKey([187, 107, 61]);
      s.left = s.mx < -0.6; s.right = s.mx > 0.6;
      s.any = s.atk || s.sp || s.dash || s.opt || s.tri || s.shot;
    }
    pollTouch();
    pollNet();
    inputEnd();
    eachSource(function (src) { if (src.any && !src.prev.any) unlockAudio(); });
  }

  // ---------------------------------------------------------------------------
  // Telefon / tablet: wirtualna gałka pod lewym kciukiem, przyciski pod prawym.
  // Dotyk to jeszcze jedno źródło sterowania ('touch'), działa jak pad.
  // ---------------------------------------------------------------------------
  var touchOn = false;         // pierwszy dotyk włącza przyciski na ekranie
  var touches = {};            // identifier -> {x, y} (współrzędne gry 960x540)
  var stickT = null;           // {id, bx, by, x, y} — palec na gałce
  var STICK_R = 58;
  // Przyciski: k = klucz wejścia, b = ikona, r = promień; on = tylko w tych stanach gry
  var TBTNS = [
    { k: 'atk', b: 'x', x: W - 92, y: H - 88, r: 50 },
    { k: 'sp', b: 'sq', x: W - 212, y: H - 62, r: 36 },
    { k: 'dash', b: 'o', x: W - 66, y: H - 210, r: 36 },
    { k: 'shot', b: 'tri', x: W - 190, y: H - 180, r: 36 },
    { k: 'opt', b: 'II', x: W - 34, y: 34, r: 24 },
    { k: 'l2', b: '−', x: W - 150, y: 34, r: 22, menu: true },
    { k: 'r2', b: '+', x: W - 96, y: 34, r: 22, menu: true },
    { k: 'inet', b: 'G', x: W - 212, y: 34, r: 22, home: true } // gra przez internet: tylko w Jeleniowie
  ];
  function touchMenu() { return canChangeDiff(); } // przyciski trudności: tylko w menu i na mapie wyprawy
  function touchBtnOn(b) { // na mapie wyprawy zostają X, pauza i trudność
    if (b.home) return state === 'lobby' && !net.guest;
    if (b.menu) return touchMenu();
    return !(state === 'play' && waveState === 'travel' && (b.k === 'sp' || b.k === 'dash' || b.k === 'shot'));
  }
  function touchPos(t) {
    var rc = canvas.getBoundingClientRect();
    return { x: (t.clientX - rc.left) * W / (rc.width || 1), y: (t.clientY - rc.top) * H / (rc.height || 1) };
  }
  function touchBtnAt(x, y) {
    // w grze pauza stoi obok nazwy krainy; trudność (−/+) w menu w rogu, na mapie przy panelu krainy
    var lob = state === 'lobby';
    TBTNS[4].x = lob ? W - 34 : 792; TBTNS[4].y = lob ? 34 : 28;
    TBTNS[5].x = lob ? W - 150 : W / 2 - 150; TBTNS[5].y = lob ? 34 : H - 28;
    TBTNS[6].x = lob ? W - 96 : W / 2 + 150; TBTNS[6].y = TBTNS[5].y;
    for (var i = 0; i < TBTNS.length; i++) {
      var b = TBTNS[i];
      if (!touchBtnOn(b)) continue;
      var rr = b.r * 1.3 + 6;
      if (dist2(x, y, b.x, b.y) < rr * rr) return b;
    }
    return null;
  }
  var wantFull = true;
  function goFullscreen() {
    if (!wantFull) return;
    wantFull = false;
    try {
      var el = document.documentElement;
      var rf = el.requestFullscreen || el.webkitRequestFullscreen;
      if (rf) {
        var pr = rf.call(el);
        var lock = function () { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').then(null, function () {}); } catch (e2) {} };
        if (pr && pr.then) pr.then(lock, function () {}); else lock();
      }
    } catch (e) {}
  }
  function onTouch(e) {
    touchOn = true;
    var i, t, p, ch = e.changedTouches;
    if (e.type === 'touchstart') {
      unlockAudio();
      for (i = 0; i < ch.length; i++) {
        t = ch[i]; p = touchPos(t);
        touches[t.identifier] = p;
        if (!stickT && p.x < W * 0.5 && !touchBtnAt(p.x, p.y)) stickT = { id: t.identifier, bx: p.x, by: p.y, x: p.x, y: p.y };
      }
    } else if (e.type === 'touchmove') {
      for (i = 0; i < ch.length; i++) {
        t = ch[i]; p = touchPos(t);
        touches[t.identifier] = p;
        if (stickT && stickT.id === t.identifier) {
          stickT.x = p.x; stickT.y = p.y;
          var dx = p.x - stickT.bx, dy = p.y - stickT.by, d = Math.sqrt(dx * dx + dy * dy);
          if (d > STICK_R) { stickT.bx = p.x - dx / d * STICK_R; stickT.by = p.y - dy / d * STICK_R; } // gałka jedzie za palcem
        }
      }
    } else { // touchend / touchcancel
      unlockAudio();
      goFullscreen();
      for (i = 0; i < ch.length; i++) {
        t = ch[i];
        delete touches[t.identifier];
        if (stickT && stickT.id === t.identifier) stickT = null;
      }
    }
    if (e.cancelable) e.preventDefault(); // bez przewijania, powiększania i "kliknięć"
  }
  (function () {
    var opts = false;
    try { opts = { passive: false }; } catch (e) {}
    var evs = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
    if (document.addEventListener) for (var i = 0; i < evs.length; i++) document.addEventListener(evs[i], onTouch, opts);
  })();
  function pollTouch() {
    if (!touchOn) return;
    var s = getSource('touch', true), i, k;
    s.seen = true;
    s.mx = 0; s.my = 0; s.ax = 0; s.ay = 0;
    if (stickT) {
      var L = stick((stickT.x - stickT.bx) / STICK_R, (stickT.y - stickT.by) / STICK_R, 0.18);
      s.mx = L[0]; s.my = L[1];
    }
    for (i = 0; i < TBTNS.length; i++) s[TBTNS[i].k] = false;
    for (k in touches) {
      if (!touches.hasOwnProperty(k) || (stickT && String(stickT.id) === k)) continue;
      var b = touchBtnAt(touches[k].x, touches[k].y);
      if (b) s[b.k] = true;
    }
    s.test = false;
    s.left = s.mx < -0.6; s.right = s.mx > 0.6;
    s.any = s.atk || s.sp || s.dash || s.opt || s.shot;
  }
  function drawTouch() {
    if (!touchOn) return;
    var s = sources.touch, i, b;
    touchBtnAt(-999, -999);
    ctx.save();
    // gałka
    if (stickT) {
      circle(stickT.bx, stickT.by, STICK_R, 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0.45)', 3);
      var kx = stickT.bx + (s ? s.mx : 0) * STICK_R, ky = stickT.by + (s ? s.my : 0) * STICK_R;
      circle(kx, ky, 26, 'rgba(255,255,255,0.45)', 'rgba(0,0,0,0.4)', 2);
    } else if (state === 'play' || state === 'lobby') {
      ctx.globalAlpha = 0.35;
      circle(120, H - 110, STICK_R, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.5)', 3);
      circle(120, H - 110, 26, 'rgba(255,255,255,0.3)', null, 0);
      ctx.globalAlpha = 1;
    }
    // przyciski
    for (i = 0; i < TBTNS.length; i++) {
      b = TBTNS[i];
      if (!touchBtnOn(b)) continue;
      var on = s && s[b.k];
      ctx.globalAlpha = on ? 0.85 : 0.5;
      circle(b.x, b.y, b.r, on ? 'rgba(255,255,255,0.35)' : 'rgba(20,20,28,0.55)', 'rgba(255,255,255,0.6)', 2.5);
      var c = BTN_COL[b.b], q = b.r * 0.38;
      ctx.strokeStyle = c || '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = Math.max(3, b.r * 0.12);
      ctx.beginPath();
      if (b.b === 'x') { ctx.moveTo(b.x - q, b.y - q); ctx.lineTo(b.x + q, b.y + q); ctx.moveTo(b.x + q, b.y - q); ctx.lineTo(b.x - q, b.y + q); ctx.stroke(); }
      else if (b.b === 'o') { ctx.arc(b.x, b.y, q * 1.1, 0, Math.PI * 2); ctx.stroke(); }
      else if (b.b === 'sq') { ctx.rect(b.x - q, b.y - q, q * 2, q * 2); ctx.stroke(); }
      else if (b.b === 'tri') { ctx.moveTo(b.x, b.y - q * 1.2); ctx.lineTo(b.x + q * 1.2, b.y + q * 0.9); ctx.lineTo(b.x - q * 1.2, b.y + q * 0.9); ctx.closePath(); ctx.stroke(); }
      else if (b.b === 'II') {
        { ctx.fillRect(b.x - 7, b.y - 8, 5, 16); ctx.fillRect(b.x + 2, b.y - 8, 5, 16); }
      } else text(b.b, b.x, b.y + 1, 24, '#fff', 'center', false);
    }
    ctx.globalAlpha = 1;
    // podpisy przycisków w grze
    if (state === 'play' || state === 'lobby') {
      ctx.globalAlpha = 0.6;
      text('atak', TBTNS[0].x, TBTNS[0].y + 64, 12, '#fff');
      text('ult / czar', TBTNS[1].x, TBTNS[1].y + 48, 11, '#fff');
      text('unik', TBTNS[2].x, TBTNS[2].y + 48, 11, '#fff');
      text('strzał / czar', TBTNS[3].x, TBTNS[3].y + 48, 11, '#fff');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // telefon trzymany pionowo
    var ww = window.innerWidth || 0, wh = window.innerHeight || 0;
    if (wh > ww * 1.1) {
      ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, W, H);
      text('Obróć telefon poziomo', W / 2, H / 2 - 10, 54, '#ffe066');
      text('gałka pod lewym kciukiem, przyciski pod prawym', W / 2, H / 2 + 45, 24, '#fff');
    }
  }

  // ---------------------------------------------------------------------------
  // Gra przez sieć.
  // Gospodarz (zwykłe okno gry) liczy grę. Dwa łącza (oba mogą działać naraz):
  //  - 'l' sieć domowa: serwer.js wstawia do strony window.JELENIOWO_LAN, gra łączy się z /ws?host;
  //    telefony z pad.html są tylko padami (bez obrazu — patrzy się na ekran gry);
  //  - 'i' internet: przekaźnik z config.js (window.JELENIOWO_RELAY), pokój o 4-literowym kodzie.
  //    Włącza się klawiszem G albo L3 w menu; kod i klucz gospodarza są zapamiętane w przeglądarce.
  // Gość: kolega otwiera <adres gry>/KOD (albo #KOD) — ta sama gra, ale w trybie gościa (net.guest):
  // nie liczy gry, tylko wysyła swoje sterowanie i rysuje stan gry od gospodarza (encodeState z logika.js,
  // ok. 30 razy na sekundę, razem z efektami: dźwiękami, iskrami, napisami). Między paczkami postacie
  // są płynnie przesuwane (netInterp).
  // Źródło sterowania gracza z sieci to 'net' + łącze + id, gdzie id to cid urządzenia (pad.html)
  // albo cid + '_' + źródło u gościa (np. 'ab12cd34_kb1', 'ab12cd34_pad0', 'ab12cd34_touch').
  // ---------------------------------------------------------------------------
  var NET_BTNS = ['atk', 'sp', 'dash', 'shot', 'opt', 'tri', 'l2', 'r2'];
  var ROOM_CHARS = 'ABCDEFGHJKLMNPRSTUWXYZ'; // bez I, O, Q, V — łatwo pomylić
  var SYNC_DT = 1 / 30; // co ile sekund gospodarz wysyła stan gry
  DEBUG = !/[?&]debug=0/.test(location.search) && (location.protocol === 'file:' || /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)); // gra z własnego komputera: wszystkie miasteczka otwarte
  function lsGet(k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function randCode(n, chars) { var s = ''; for (var i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * chars.length)); return s; }
  function relayBase() { // ?relay=ws://localhost:8080 — do testów z serwer.js zamiast przekaźnika w internecie
    var m = /[?&]relay=([^&#]+)/.exec(location.search);
    return String(m ? decodeURIComponent(m[1]) : (window.JELENIOWO_RELAY || '')).replace(/\/+$/, '');
  }
  function makeLink(name) { return { name: name, on: false, ws: null, pads: {}, urls: [], view: 0, last: null, retry: null, err: '' }; }
  var net = { links: { l: makeLink('l'), i: makeLink('i') }, infoT: 0, syncT: 0, fxq: [],
    room: lsGet('jeleniowo_room'), hkey: lsGet('jeleniowo_hkey'), guest: null };
  if (!/^[A-Z]{4}$/.test(net.room)) net.room = randCode(4, ROOM_CHARS);
  if (!net.hkey) net.hkey = randCode(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
  lsSet('jeleniowo_hkey', net.hkey);
  // Link z kodem: ta przeglądarka jest gościem w grze kolegi
  (function () {
    var m = /^#([A-Za-z]{4})$/.exec(location.hash) || /\/([A-Za-z]{4})$/.exec(location.pathname); // #ABCD albo /ABCD
    if (!m) return;
    // identyfikator gościa jest osobny dla każdej karty (sessionStorage): dwie karty w jednej przeglądarce to dwaj goście,
    // a nie jeden, który co chwilę wyrzuca sam siebie; odświeżenie karty zostawia ten sam (bohater zostaje)
    var cid = '';
    try { cid = window.sessionStorage.getItem('jeleniowo_cid') || ''; } catch (e) {}
    if (!/^[a-z0-9]{4,16}$/.test(cid)) { cid = randCode(8, 'abcdefghijklmnopqrstuvwxyz0123456789'); try { window.sessionStorage.setItem('jeleniowo_cid', cid); } catch (e2) {} }
    net.guest = { room: m[1].toUpperCase(), cid: cid, ws: null, ok: false, host: false, hidden: false, err: '', lastSt: 0,
      lastIn: '', lastInT: 0, t0: 0, gap: SYNC_DT, interp: [], movers: [] };
  })();
  net.links.l.on = !!window.JELENIOWO_LAN && !net.guest;
  function inetUrl() { return relayBase() + '/ws?host&room=' + net.room + '&key=' + net.hkey; }
  function inetLink() { // adres dla kolegi, np. jamnic.github.io/jeleniowo-slasher/ABCD
    var base = location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '');
    if (base.charAt(base.length - 1) !== '/') base += '/';
    var m = /[?&]relay=[^&#]+/.exec(location.search), extra = m ? '?' + m[0].slice(1) : '';
    var link = (location.protocol === 'https:' && !extra) ? base + net.room : base + extra + '#' + net.room;
    return link.replace(/^https?:\/\//, '');
  }
  function netConnect(L) {
    if (!L.on || !window.WebSocket || L.ws) return;
    var url = L.name === 'l' ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?host' : inetUrl();
    var ws;
    try { ws = new WebSocket(url); }
    catch (e) { L.err = 'Nie umiem połączyć się z przekaźnikiem.'; L.retry = setTimeout(function () { L.retry = null; netConnect(L); }, 3000); return; }
    L.ws = ws;
    ws.onopen = function () { L.err = ''; };
    ws.onmessage = function (ev) {
      if (typeof ev.data !== 'string' || L.ws !== ws) return;
      var m;
      try { m = JSON.parse(ev.data); } catch (e2) { return; }
      if (m.t === 'hello') L.urls = m.urls || [];
      else if (m.t === 'taken') { // ten kod ma już ktoś inny — losujemy nowy
        net.room = randCode(4, ROOM_CHARS);
        lsSet('jeleniowo_room', net.room);
      }
      else if (m.t === 'replaced') { // ta sama gra otwarta w innym oknie przejęła pokój — tu wyłączamy, bez zapisu
        L.on = false; L.err = 'Gra przez internet działa teraz w innym oknie.'; L.errT = 6;
      }
      else if (m.t === 'view') L.view = m.n || 0;
      else if (m.t === 'bye') { // urządzenie rozłączone: znikają wszystkie jego źródła
        for (var b in L.pads) if (L.pads.hasOwnProperty(b) && (b === m.id || b.indexOf(m.id + '_') === 0)) delete L.pads[b];
      }
      else if (m.t === 'in') {
        if (m.s) netPadIn(L, m.id, m.s);
        if (m.ss && typeof m.ss === 'object') { // gość: kilka źródeł naraz (klawiatura, pady, dotyk)
          for (var k in m.ss) if (m.ss.hasOwnProperty(k) && /^[a-z0-9]{1,8}$/.test(k)) netPadIn(L, m.id + '_' + k, m.ss[k]);
          for (var o in L.pads) if (L.pads.hasOwnProperty(o) && o.indexOf(m.id + '_') === 0 && !m.ss[o.slice(m.id.length + 1)]) delete L.pads[o];
        }
      }
    };
    ws.onclose = function () {
      if (L.ws !== ws) return;
      L.ws = null; L.pads = {}; L.view = 0;
      if (L.on) {
        if (L.name === 'i' && !L.err) L.err = 'Brak połączenia z przekaźnikiem — próbuję dalej…';
        L.retry = setTimeout(function () { L.retry = null; netConnect(L); }, 3000);
      }
    };
    ws.onerror = function () {};
  }
  function netPadIn(L, id, s) {
    if (!s || typeof s !== 'object') return;
    var P = L.pads[id];
    if (!P) P = L.pads[id] = { s: {}, latch: {} };
    P.s = s;
    // krótkie stuknięcie (wciśnij i puść między klatkami) też musi zadziałać
    for (var i = 0; i < NET_BTNS.length; i++) if (s[NET_BTNS[i]]) P.latch[NET_BTNS[i]] = true;
  }
  function netSetInet(on) {
    var L = net.links.i;
    if (net.guest) return;
    if (on && !relayBase()) { L.err = 'Gra przez internet nie jest ustawiona (config.js).'; L.on = false; L.errT = 4; return; }
    L.on = on; L.err = ''; L.errT = 0;
    lsSet('jeleniowo_inet', on ? '1' : '0');
    if (on) { lsSet('jeleniowo_room', net.room); netConnect(L); }
    else {
      if (L.retry) { clearTimeout(L.retry); L.retry = null; }
      var ws = L.ws; L.ws = null; L.pads = {}; L.view = 0;
      if (ws) { try { ws.close(); } catch (e) {} }
    }
    SND.select();
  }
  netConnect(net.links.l);
  if (!net.guest && lsGet('jeleniowo_inet') === '1' && relayBase()) { net.links.i.on = true; netConnect(net.links.i); }
  function netEach(fn) { for (var k in net.links) if (net.links.hasOwnProperty(k)) fn(net.links[k]); }
  function netOpen(L) { return L.ws && L.ws.readyState === 1; }
  function netInfo(L, info, hidden) {
    if (!netOpen(L)) return;
    try { L.ws.send(JSON.stringify({ t: 'info', st: state === 'play' && waveState === 'travel' ? 'map' : state, diff: diff, pads: info, hidden: hidden })); } catch (e) {}
  }
  // Schowane okno (zminimalizowane, inna karta) wstrzymuje pętlę gry — wtedy co sekundę mówimy padom i gościom, co się dzieje
  setInterval(function () {
    if (!document.hidden) return;
    netEach(function (L) { netInfo(L, L.last || {}, true); });
  }, 1000);
  function netNum(v, a) { v = +v; return isNaN(v) ? 0 : clamp(v, -a, a); }
  function pollNet() {
    netEach(function (L) {
      for (var id in L.pads) {
        if (!L.pads.hasOwnProperty(id)) continue;
        var P = L.pads[id], q = P.s || {}, s = getSource('net' + L.name + id, true), i;
        s.seen = true;
        var St = stick(netNum(q.mx, 1), netNum(q.my, 1), 0.1);
        s.mx = St[0]; s.my = St[1]; s.ax = netNum(q.ax, 1); s.ay = netNum(q.ay, 1);
        for (i = 0; i < NET_BTNS.length; i++) s[NET_BTNS[i]] = !!q[NET_BTNS[i]] || !!P.latch[NET_BTNS[i]];
        P.latch = {};
        if (!DIFF_KEYS) { s.l2 = false; s.r2 = false; }
        s.test = false; s.inet = false;
        s.left = s.mx < -0.6; s.right = s.mx > 0.6;
        s.any = s.atk || s.sp || s.dash || s.opt || s.tri || s.shot;
      }
    });
  }
  // Gracze z sieci: osobne urządzenia (pad.html) i osobne źródła gości liczą się jak osobni gracze
  function netCount(name) {
    var n = 0;
    netEach(function (L) { if (!name || L.name === name) for (var k in L.pads) if (L.pads.hasOwnProperty(k)) n++; });
    return n;
  }
  function netViewers() { var n = 0; netEach(function (L) { if (netOpen(L)) n += L.view; }); return n; }

  // Efekty dla gości: gospodarz zapisuje je między paczkami stanu i wysyła razem z następną
  function netFx(e) { if (net.fxq.length < 400 && netViewers() > 0) net.fxq.push(e); }
  function r1(v) { return Math.round(v * 10) / 10; }

  // Co chwilę: każdemu padowi jego bohater i życie; gościom stan gry
  function netTick(dt) {
    if (net.guest) { guestTick(dt); return; }
    if (net.links.i.errT > 0) { net.links.i.errT -= dt; if (net.links.i.errT <= 0) net.links.i.err = ''; }
    net.infoT -= dt;
    if (net.infoT <= 0) {
      net.infoT = 0.3;
      netEach(function (L) {
        if (!netOpen(L)) return;
        var info = {};
        for (var i = 0; i < players.length; i++) {
          var p = players[i], src = String(p.src);
          if (src.indexOf('net' + L.name) !== 0) continue;
          info[src.slice(4)] = { name: p.hero.short, col: p.col.main, hp: p.hp, max: p.maxhp, ammo: p.ammo, down: !!p.down };
        }
        L.last = info;
        netInfo(L, info, false);
      });
    }
    if (!netViewers()) { net.fxq = []; return; }
    net.syncT -= dt;
    if (net.syncT > 0) return;
    net.syncT += SYNC_DT;
    if (net.syncT < 0) net.syncT = 0;
    var msg;
    try { msg = JSON.stringify({ t: 'st', v: syncVersion(), d: encodeState(), fx: net.fxq }); }
    catch (e) { net.fxq = []; return; }
    net.fxq = [];
    netEach(function (L) {
      if (L.view > 0 && netOpen(L) && L.ws.bufferedAmount < 200000) { try { L.ws.send(msg); } catch (e2) {} }
    });
  }

  // ---------------------------------------------------------------------------
  // Gość
  // ---------------------------------------------------------------------------
  function guestConnect() {
    var G = net.guest;
    if (!G || G.ws || !window.WebSocket) return;
    if (!relayBase()) { G.err = 'Gra przez internet nie jest ustawiona (config.js).'; return; }
    var ws;
    try { ws = new WebSocket(relayBase() + '/ws?pad&room=' + G.room + '&cid=' + G.cid); }
    catch (e) { setTimeout(guestConnect, 2000); return; }
    G.ws = ws;
    ws.onopen = function () { G.ok = true; G.lastIn = ''; try { ws.send(JSON.stringify({ t: 'view', on: true })); } catch (e2) {} };
    ws.onclose = function () { if (G.ws !== ws) return; G.ws = null; G.ok = false; G.host = false; if (!G.replaced) setTimeout(guestConnect, 1500); };
    ws.onerror = function () {};
    ws.onmessage = function (ev) {
      if (typeof ev.data !== 'string' || G.ws !== ws) return;
      var m;
      try { m = JSON.parse(ev.data); } catch (e3) { return; }
      if (m.t === 'hello') { G.host = !!m.host; G.full = false; }
      else if (m.t === 'full') G.full = true;
      else if (m.t === 'replaced') G.replaced = true; // ta sama karta połączyła się drugi raz (np. skopiowana karta)
      else if (m.t === 'me') { G.host = true; G.hidden = !!m.hidden; }
      else if (m.t === 'st') guestState(m);
    };
  }
  // Paczka stanu od gospodarza: podmień stan gry, ustaw płynne przesuwanie, odtwórz efekty
  function guestState(m) {
    var G = net.guest, t = now(), i;
    if (m.v !== syncVersion()) { G.err = 'Ty i gospodarz macie różne wersje gry — odświeżcie strony (Ctrl+F5).'; return; }
    G.err = ''; G.host = true; G.hidden = false;
    // gdzie obiekty są teraz na ekranie (żeby płynnie dojechały do nowych miejsc)
    var old = {};
    function remember(list, pre) { for (var j = 0; j < list.length; j++) { var o = list[j]; if (o && o.id !== undefined) old[pre + o.id] = o; } }
    if (hamlet) remember(hamlet.folk, 'h'); if (quest && quest.kind === 'ball') remember(quest.guests, 'h');
    remember(enemies, 'e'); remember(allies, 'a'); remember(folk, 'f');
    for (i = 0; i < players.length; i++) old['p' + players[i].slot] = players[i];
    if (king) old.k = king;
    if (ship) remember(ship.boats, 'b');
    var oldRoll = cart || chase, oldCart = oldRoll ? oldRoll.dist : null;
    decodeState(m.d);
    if (landNo !== bgLandNo) { bgLandNo = landNo; paintLand(buildLand(landNo), bg); }
    var gap = G.lastSt ? Math.min(0.2, (t - G.lastSt) / 1000) : SYNC_DT;
    G.gap = G.gap * 0.8 + gap * 0.2;
    G.lastSt = t; G.t0 = t;
    G.interp = [];
    function follow(o, key) {
      var p = old[key];
      if (!p || !o) return;
      var dx = o.x - p.x, dy = o.y - p.y;
      if (dx * dx + dy * dy > 120 * 120) return; // przeskok (np. nowa kraina) — bez przesuwania
      G.interp.push([o, p.x, p.y, o.x, o.y]);
      o.x = p.x; o.y = p.y;
    }
    for (i = 0; i < enemies.length; i++) follow(enemies[i], 'e' + enemies[i].id);
    for (i = 0; i < allies.length; i++) follow(allies[i], 'a' + allies[i].id);
    for (i = 0; i < players.length; i++) follow(players[i], 'p' + players[i].slot);
    for (i = 0; i < folk.length; i++) follow(folk[i], 'f' + folk[i].id);
    if (quest && quest.kind === 'ball') for (i = 0; i < quest.guests.length; i++) follow(quest.guests[i], 'h' + quest.guests[i].id);
    if (hamlet) for (i = 0; i < hamlet.folk.length; i++) follow(hamlet.folk[i], 'h' + hamlet.folk[i].id);
    if (king) follow(king, 'k');
    if (ship) for (i = 0; i < ship.boats.length; i++) follow(ship.boats[i], 'b' + ship.boats[i].id);
    var roll = cart || chase;
    G.rolling = [];
    if (roll && oldCart !== null && Math.abs(roll.dist - oldCart) < 200) {
      if (chase) { // drzewa, kamienie i jeziorka jadą równo z tłem
        G.rollTo = roll.dist;
        chaseItems().forEach(function (o) { if (o.scroll) { G.rolling.push([o, o.x]); o.x += G.rollTo - oldCart; } });
      }
      G.interp.push([roll, oldCart, 0, roll.dist, 0, 'dist']); roll.dist = oldCart;
    }
    G.movers = projectiles.concat(heroShots);
    var fx = m.fx || [];
    for (i = 0; i < fx.length; i++) guestFx(fx[i]);
  }
  function guestFx(e) {
    if (!e || !e.length) return;
    var k = e[0];
    if (k === 's' && SOUND[e[1]]) SOUND[e[1]]();
    else if (k === 'b') fxBurst(e[1], e[2], e[3], e[4], e[5], e[6]);
    else if (k === 'p' && e[1]) fxParticle(e[1]);
    else if (k === 't') fxText(e[1], e[2], e[3], e[4], e[5]);
    else if (k === 'k') shake = Math.max(shake, e[1]);
    else if (k === 'c') FX.scroll(e[1]);
    else if (k === 'x') FX.clear();
  }
  function guestTick(dt) {
    var G = net.guest, i;
    // płynne przesuwanie między paczkami
    var a = Math.min(1, (now() - G.t0) / 1000 / Math.max(0.01, G.gap));
    for (i = 0; i < G.interp.length; i++) {
      var q = G.interp[i];
      if (q[5] === 'dist') q[0].dist = q[1] + (q[3] - q[1]) * a;
      else { q[0].x = q[1] + (q[3] - q[1]) * a; q[0].y = q[2] + (q[4] - q[2]) * a; }
    }
    if (chase && G.rolling) for (i = 0; i < G.rolling.length; i++) G.rolling[i][0].x = G.rolling[i][1] + G.rollTo - chase.dist;
    if (now() - G.lastSt < 150) for (i = 0; i < G.movers.length; i++) { var mv = G.movers[i]; if (mv.vx) { mv.x += mv.vx * dt; mv.y += mv.vy * dt; } }
    if (state === 'play' || state === 'gameover' || state === 'lobby') updateParticles(dt);
    // sterowanie gościa do gospodarza: każde źródło osobno
    if (!G.ws || G.ws.readyState !== 1) return;
    var ss = {}, n = 0;
    eachSource(function (s) {
      if (String(s.id).indexOf('net') === 0) return;
      var q2 = { mx: r1(s.mx), my: r1(s.my), ax: r1(s.ax), ay: r1(s.ay) };
      for (var j = 0; j < NET_BTNS.length; j++) q2[NET_BTNS[j]] = !!s[NET_BTNS[j]];
      ss[String(s.id).replace(/[^a-z0-9]/g, '').slice(0, 8)] = q2;
      n++;
    });
    var js = JSON.stringify(ss), t = now();
    if (js !== G.lastIn || t - G.lastInT > 250) {
      try { G.ws.send(JSON.stringify({ t: 'in', ss: ss })); } catch (e) {}
      G.lastIn = js; G.lastInT = t;
    }
  }
  // Id gracza gościa u gospodarza dla jego źródła (np. kb1 → 'neti' + cid + '_kb1')
  function localSrc(id) { return net.guest ? 'neti' + net.guest.cid + '_' + String(id).replace(/[^a-z0-9]/g, '').slice(0, 8) : id; }
  function guestLine() { // napis u gościa: z kim gra i co się dzieje
    var G = net.guest;
    if (G.err) return [G.err, '#ff9090'];
    if (G.replaced) return ['Ta gra jest otwarta jako gość w innej karcie. Odśwież stronę, żeby grać tutaj.', '#ff9090'];
    if (G.full) return ['W grze ' + G.room + ' jest już komplet graczy.', '#ff9090'];
    if (!G.ok) return ['Łączenie z grą ' + G.room + '…', '#ffe066'];
    if (G.hidden) return ['Gospodarz schował okno gry — gra stoi.', '#ffe066'];
    if (!G.host || now() - G.lastSt > 3000) return ['Nie ma otwartej gry o kodzie ' + G.room + '. Gospodarz włącza grę przez internet klawiszem G (L3 na padzie).', '#ffe066'];
    return null;
  }
  guestConnect();

  // Kółko w przeglądarce PS4 może działać jak "wstecz" — trzymamy gracza na stronie.
  try {
    if (window.history && history.pushState) {
      history.pushState({ game: 1 }, '');
      window.addEventListener('popstate', function () { try { history.pushState({ game: 1 }, ''); } catch (e) {} });
    }
  } catch (e) {}
  var time = 0;
  var particles = [], texts = []; // efekty: tylko w przeglądarce
  var shake = 0; // wstrząs ekranu: tylko w przeglądarce
  try { loadDone(window.localStorage.getItem('jeleniowo_done') || '{}'); } catch (e) {}
  try { var sd0 = parseInt(window.localStorage.getItem('jeleniowo_diff'), 10); if (sd0 >= 0 && sd0 < DIFF.length) diff = sd0; } catch (e) {}
  function renderDiffToast() {
    if (diffToast <= 0 || state !== 'lobby') return; // na mapie trudność widać w panelu krainy
    var D = DIFF[diff], a = Math.min(1, diffToast / 0.4), bx = W / 2 - 170, by = H - 92, i;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx, by, 340, 64);
    ctx.strokeStyle = D.col; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 340, 64);
    text('TRUDNOŚĆ', W / 2, by + 15, 12, '#ccc');
    text(D.name, W / 2, by + 36, 22, D.col);
    for (i = 0; i < DIFF.length; i++) circle(W / 2 - 40 + i * 20, by + 54, 5, i <= diff ? D.col : 'rgba(255,255,255,0.2)');
    text(btnName('L2'), bx + 22, by + 36, 14, '#aaa'); text(btnName('R2'), bx + 318, by + 36, 14, '#aaa');
    ctx.globalAlpha = 1;
  }
  function fxText(x, y, text, col, size) { texts.push({ x: x, y: y, text: text, col: col || '#fff', t: 0, life: 1.0, size: size || 16 }); }
  function fxParticle(q) { if (particles.length < 400) particles.push(q); }
  function fxBurst(x, y, n, col, spd, size) {
    for (var i = 0; i < n && particles.length < 400; i++) {
      var a = Math.random() * Math.PI * 2, v = rand(0.3, 1) * (spd || 150);
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), max: 0.6, col: col, size: size || rand(2, 4) });
    }
  }
  // W Zagórskim Lesie, w Bitwie i w Białym Drzewie walczą świnie i dziki
  var PIG_OF = { grey: 'pig', blue: 'boar', yellow: 'spearpig', red: 'tusker' };
  // --- rysowanie drogi, wozu i koni
  function drawPine(t) { // świerk
    shadow(t.x, t.y + 6, t.r + 8);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(t.x - 4, t.y - 12, 8, 16);
    var hgt = 64 + t.v * 18, wd = t.r + 16 + t.v * 5;
    for (var k = 0; k < 3; k++) {
      var ty = t.y - 8 - k * hgt * 0.24, w2 = wd * (1 - k * 0.24);
      ctx.beginPath(); ctx.moveTo(t.x - w2, ty); ctx.lineTo(t.x, ty - hgt * 0.42); ctx.lineTo(t.x + w2, ty); ctx.closePath();
      ctx.fillStyle = k % 2 ? '#25542b' : '#1d4623'; ctx.fill(); ctx.strokeStyle = '#112c16'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(t.x - w2 * 0.55, ty - 3); ctx.lineTo(t.x, ty - hgt * 0.38); ctx.lineTo(t.x - w2 * 0.1, ty - 3); ctx.closePath();
      ctx.fillStyle = 'rgba(120,180,100,0.3)'; ctx.fill();
      if (land.ice) { // czapa śniegu na każdym piętrze
        ctx.beginPath(); ctx.moveTo(t.x - w2 * 0.6, ty - hgt * 0.16); ctx.lineTo(t.x, ty - hgt * 0.42); ctx.lineTo(t.x + w2 * 0.6, ty - hgt * 0.16);
        ctx.lineTo(t.x + w2 * 0.28, ty - hgt * 0.2); ctx.lineTo(t.x + w2 * 0.05, ty - hgt * 0.1); ctx.lineTo(t.x - w2 * 0.25, ty - hgt * 0.2); ctx.closePath(); ctx.fillStyle = '#f4f9fc'; ctx.fill();
      }
    }
  }
  function drawWagon(c) {
    var x = c.x, y = c.y, fl = c.hurtT > 0, wood = fl ? '#f0d0b0' : '#9b6b3a', woodD = '#5a3a1e', woodL = '#b98a56', k;
    var wa = c.wheel / 17;
    function wheel(wx, wy, r, near) {
      circle(wx, wy, r, near ? '#4a2e12' : '#2e1c0c', '#1e1208', 2);
      circle(wx, wy, r - 4, near ? '#8b5a2b' : '#5e3e1e');
      ctx.strokeStyle = near ? '#4a2e12' : '#2e1c0c'; ctx.lineWidth = 2.5;
      for (var s = 0; s < 6; s++) { var a = wa + s * Math.PI / 3; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * (r - 3), wy + Math.sin(a) * (r - 3)); ctx.stroke(); }
      circle(wx, wy, 4, '#3a3a3a', '#111', 1);
    }
    ellipsePath(x + 60, y + 36, 150, 12); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill(); // cień wozu i zaprzęgu
    ctx.fillStyle = woodD; ctx.fillRect(x + 60, y - 3, 84, 6); ctx.fillRect(x + 128, y - 22, 6, 46); // dyszel i orczyk
    wheel(x - 40, y - 24, 15, false); wheel(x + 40, y - 24, 15, false); // dalsze koła
    ctx.fillStyle = wood; ctx.fillRect(x - 64, y - 28, 128, 42); // dno skrzyni
    ctx.strokeStyle = woodD; ctx.lineWidth = 1.5;
    for (k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 64, y - 28 + k * 10.5); ctx.lineTo(x + 64, y - 28 + k * 10.5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(230,200,90,0.8)'; // trochę siana
    for (k = 0; k < 9; k++) ctx.fillRect(x - 60 + (k * 13) % 30, y - 24 + (k * 7) % 30, 9, 2);
    ctx.fillStyle = woodL; ctx.fillRect(x - 66, y - 34, 132, 6); ctx.strokeRect(x - 66, y - 34, 132, 6); // dalsza burta
    ctx.fillStyle = woodD; ctx.fillRect(x - 68, y - 34, 5, 49); ctx.fillRect(x + 63, y - 34, 5, 49);
    ctx.fillStyle = woodL; ctx.fillRect(x + 44, y - 26, 14, 36); ctx.strokeRect(x + 44, y - 26, 14, 36); // kozioł woźnicy
    ctx.fillStyle = wood; ctx.fillRect(x - 68, y + 14, 136, 14); // bliższa burta
    ctx.strokeStyle = woodD; ctx.lineWidth = 2; ctx.strokeRect(x - 68, y + 14, 136, 14);
    ctx.beginPath(); ctx.moveTo(x - 68, y + 21); ctx.lineTo(x + 68, y + 21); ctx.stroke();
    wheel(x - 40, y + 30, 17, true); wheel(x + 40, y + 30, 17, true); // bliższe koła
  }
  function drawHorse(h) { // zwykły koń, widziany z boku, biegnie w prawo
    var c = h.ride ? null : cart, x = h.x, y = h.y, fl = h.hurtT > 0, spd = h.ride ? h.speed : (c ? c.speed / CART_SPEED : 0), mov = spd > 0.04; // ride: koń pod siodłem (Pościg)
    var col = fl ? '#ffffff' : h.col, dk = h.dark, mane = h.mane;
    var g = h.ride ? h.gait : (c ? c.gait * 0.11 + h.ph : 0), amp = mov ? Math.min(1, spd) : 0;
    var bob = mov ? Math.abs(Math.sin(g)) * 2.5 * amp : Math.sin(time * 1.5 + h.ph) * 0.6;
    var by = y - 34 - bob;
    function leg(lx, phase, far) {
      var sw = mov ? Math.sin(g + phase) * 0.55 * amp : 0;
      var kx = lx + Math.sin(sw) * 9, ky = by + 22;
      var lift = mov ? Math.max(0, Math.sin(g + phase)) : 0;
      var fx = kx + Math.sin(sw + lift * 0.9 * amp) * 9, fy = y - lift * 5 * amp;
      ctx.strokeStyle = far ? dk : col; ctx.lineCap = 'round'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(lx, by + 6); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 3); ctx.stroke();
      ctx.lineCap = 'butt';
      if (!far && h.blaze) { ctx.fillStyle = '#f4f0e8'; ctx.fillRect(fx - 3.5, fy - 10, 7, 6); } // białe skarpetki
      ctx.fillStyle = '#222'; ctx.fillRect(fx - 4, fy - 4, 8, 4); // kopyto
    }
    ellipsePath(x, y + 2, 40, 7); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
    leg(x - 22, Math.PI, true); leg(x + 20, 0, true);
    var tsw = Math.sin(time * 4 + h.ph) * 4 + (mov ? -6 : 0); // ogon
    ctx.strokeStyle = mane; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 32, by - 6); ctx.quadraticCurveTo(x - 46 + tsw, by + 4, x - 42 + tsw, by + 24); ctx.stroke();
    ctx.lineCap = 'butt';
    ellipsePath(x, by, 34, 15); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 2; ctx.stroke(); // tułów
    var nod = mov ? Math.sin(g * 2) * 3 * amp : Math.sin(time * 1.2 + h.ph) * 1.5;
    var hx = x + 46, hy = by - 26 + nod;
    ctx.beginPath(); ctx.moveTo(x + 16, by - 11); ctx.lineTo(hx - 8, hy - 6); ctx.lineTo(hx + 2, hy + 6); ctx.lineTo(x + 30, by + 7); ctx.closePath(); // szyja
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dk; ctx.stroke();
    ctx.save(); ctx.translate(hx + 4, hy + 4); ctx.rotate(0.75); // głowa
    ellipsePath(0, 0, 14, 7.5); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dk; ctx.stroke();
    ellipsePath(9, 0, 5, 6); ctx.fillStyle = fl ? '#fff' : dk; ctx.fill();
    if (h.blaze) { ctx.fillStyle = '#f4f0e8'; ctx.fillRect(-9, -2, 15, 3.5); } // strzałka na czole
    ctx.restore();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(hx - 8, hy - 6); ctx.lineTo(hx - 6, hy - 17); ctx.lineTo(hx - 2, hy - 7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = dk; ctx.lineWidth = 1.5; ctx.stroke();
    circle(hx, hy - 1, 2, '#111');
    ctx.strokeStyle = mane; ctx.lineWidth = 4; ctx.lineCap = 'round'; // grzywa
    ctx.beginPath(); ctx.moveTo(hx - 8, hy - 6); ctx.lineTo(x + 14, by - 12); ctx.stroke();
    for (var m = 0; m < 4; m++) {
      var mx = hx - 8 + (x + 14 - hx + 8) * m / 4, my = hy - 6 + (by - 12 - hy + 6) * m / 4;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 4, my + 7 + Math.sin(time * 6 + m) * 1.5); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    if (h.ride) { // czaprak w kolorze gracza i siodło
      ctx.fillStyle = h.cloth; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 15, by - 14); ctx.lineTo(x + 13, by - 14); ctx.lineTo(x + 11, by + 8); ctx.lineTo(x - 13, by + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ellipsePath(x - 1, by - 14, 15, 4.5); ctx.fillStyle = '#6b3f1c'; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + 6, hy + 6); ctx.quadraticCurveTo(x + 26, by - 14, x + 8, by - 20); ctx.stroke(); // wodze
      leg(x - 16, 0, false); leg(x + 26, Math.PI, false);
      return;
    }
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 4; // chomąto i popręg
    ctx.beginPath(); ctx.arc(x + 24, by - 4, 10, -1.9, 1.2, false); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 2, by - 15); ctx.lineTo(x + 4, by + 15); ctx.stroke();
    circle(x + 24, by - 14, 2.5, '#d8b040');
    if (c) { // lejce do kozła woźnicy
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(hx + 4, hy + 6); ctx.quadraticCurveTo(x - 20, by - 30, c.x + 52, c.y - 16); ctx.stroke();
    }
    leg(x - 16, 0, false); leg(x + 26, Math.PI, false);
  }
  function drawRoadFinish(top) { // meta: biało-czarna linia na drodze, słupy i tablica
    var c = cart, fx = c.x + 230 + (c.goal - c.dist);
    if (fx > W + 90) return;
    var y0 = ROAD_Y - ROAD_HW - 4, y1 = ROAD_Y + ROAD_HW + 4, n = 12, hh = (y1 - y0) / n, k;
    if (!top) {
      for (k = 0; k < n; k++) {
        ctx.fillStyle = k % 2 ? '#ffffff' : '#222222'; ctx.fillRect(fx - 7, y0 + k * hh, 7, hh + 0.5);
        ctx.fillStyle = k % 2 ? '#222222' : '#ffffff'; ctx.fillRect(fx, y0 + k * hh, 7, hh + 0.5);
      }
      return;
    }
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(fx - 4, y0 - 86, 8, 86); ctx.fillRect(fx - 4, y1 - 70, 8, 74);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(fx - 66, y0 - 100, 132, 30);
    ctx.strokeStyle = '#f7c948'; ctx.lineWidth = 3; ctx.strokeRect(fx - 66, y0 - 100, 132, 30);
    text('META: ZAGÓRZE', fx, y0 - 85, 15, '#fff');
  }
  function drawCartHint() {
    if (cart.done || cart.aboard > 0 || (waveState !== 'fight' && waveState !== 'intro')) return;
    if (Math.floor(time * 3) % 3 === 0) return;
    text('WSIĄDŹCIE — POJEDZIE SZYBCIEJ!', cart.x, cart.y - 74, 17, '#ffe066');
  }
  function drawRoadBg(b, L, sr) { // tło da się przesuwać w kółko (lewa krawędź pasuje do prawej)
    var X0 = ARENA.x0, Y0 = ARENA.y0, Y1 = ARENA.y1, G = L.ground, T = 32, i, k, x, y, o;
    function dup(fn) { for (o = -W; o <= W; o += W) fn(o); }
    b.fillStyle = '#16290f'; b.fillRect(0, 0, W, H);
    for (y = Y0; y < Y1; y += T) for (x = 0; x < W; x += T) {
      var v = Math.floor(sr() * 8) + (((x / T) + (y - Y0) / T) % 2 === 0 ? 3 : -3);
      b.fillStyle = 'rgb(' + (G[0] + v) + ',' + (G[1] + v) + ',' + (G[2] + v) + ')';
      b.fillRect(x, y, T, Math.min(T, Y1 - y));
    }
    for (i = 0; i < 70; i++) { // cienie koron drzew na ziemi
      x = sr() * W; y = sr() < 0.5 ? Y0 + sr() * (ROAD_Y - ROAD_HW - Y0) : ROAD_Y + ROAD_HW + sr() * (Y1 - ROAD_Y - ROAD_HW);
      var rr = 14 + sr() * 26;
      dup(function (oo) { b.fillStyle = 'rgba(10,30,8,0.18)'; b.beginPath(); b.arc(x + oo, y, rr, 0, Math.PI * 2); b.fill(); });
    }
    b.lineWidth = 1.5;
    for (i = 0; i < 260; i++) { // trawa, paprocie i liście
      x = sr() * W; y = Y0 + sr() * (Y1 - Y0);
      if (Math.abs(y - ROAD_Y) < ROAD_HW + 4) continue;
      var kind = sr();
      dup(function (oo) {
        if (kind < 0.7) { b.strokeStyle = 'rgba(25,60,20,0.55)'; b.beginPath(); b.moveTo(x + oo - 3, y - 4); b.lineTo(x + oo, y); b.lineTo(x + oo + 3, y - 5); b.stroke(); }
        else if (kind < 0.85) { b.strokeStyle = 'rgba(60,120,45,0.8)'; for (var f = -2; f <= 2; f++) { b.beginPath(); b.moveTo(x + oo, y); b.lineTo(x + oo + f * 4, y - 9 + Math.abs(f) * 2); b.stroke(); } }
        else { b.fillStyle = sr() < 0.5 ? 'rgba(170,120,40,0.7)' : 'rgba(150,70,30,0.6)'; b.fillRect(x + oo - 2.5, y - 1.5, 5, 3); }
      });
    }
    // droga: ubita ziemia, koleiny i trawa pośrodku
    b.fillStyle = '#6f5a36'; b.fillRect(0, ROAD_Y - ROAD_HW - 4, W, ROAD_HW * 2 + 8);
    b.fillStyle = '#9a7a4e'; b.fillRect(0, ROAD_Y - ROAD_HW, W, ROAD_HW * 2);
    b.fillStyle = 'rgba(80,60,30,0.45)'; b.fillRect(0, ROAD_Y - 28, W, 12); b.fillRect(0, ROAD_Y + 16, W, 12);
    b.fillStyle = 'rgba(90,130,50,0.5)'; b.fillRect(0, ROAD_Y - 6, W, 12);
    for (i = 0; i < 90; i++) { // kamyczki i grudki
      x = sr() * W; y = ROAD_Y - ROAD_HW + 3 + sr() * (ROAD_HW * 2 - 6);
      var pr = 1.5 + sr() * 2.5, pc = sr() < 0.5 ? '#7a6644' : '#b9a27a';
      dup(function (oo) { b.fillStyle = pc; b.beginPath(); b.arc(x + oo, y, pr, 0, Math.PI * 2); b.fill(); });
    }
    for (i = 0; i < 80; i++) { // kępki trawy na brzegach drogi
      x = sr() * W; y = ROAD_Y + (sr() < 0.5 ? -1 : 1) * (ROAD_HW + 2 - sr() * 6);
      dup(function (oo) { b.strokeStyle = '#3c6b2a'; b.beginPath(); b.moveTo(x + oo - 3, y); b.lineTo(x + oo - 4, y - 7); b.moveTo(x + oo + 1, y); b.lineTo(x + oo + 2, y - 8); b.stroke(); });
    }
    // gęsty las na górze i na dole
    function btree(tx, ty, tr, pine) {
      dup(function (oo) {
        if (pine) {
          b.fillStyle = '#132a15'; b.beginPath(); b.moveTo(tx + oo - tr, ty + tr * 0.6); b.lineTo(tx + oo, ty - tr * 1.3); b.lineTo(tx + oo + tr, ty + tr * 0.6); b.closePath(); b.fill();
          b.fillStyle = '#1f4423'; b.beginPath(); b.moveTo(tx + oo - tr * 0.6, ty + tr * 0.2); b.lineTo(tx + oo, ty - tr * 1.1); b.lineTo(tx + oo + tr * 0.2, ty + tr * 0.2); b.closePath(); b.fill();
        } else {
          b.fillStyle = '#1b3315'; b.beginPath(); b.arc(tx + oo, ty, tr, 0, Math.PI * 2); b.fill();
          b.fillStyle = '#2f5a24'; b.beginPath(); b.arc(tx + oo - tr * 0.25, ty - tr * 0.25, tr * 0.7, 0, Math.PI * 2); b.fill();
          b.fillStyle = '#3f7230'; b.beginPath(); b.arc(tx + oo - tr * 0.4, ty - tr * 0.4, tr * 0.33, 0, Math.PI * 2); b.fill();
        }
      });
    }
    for (k = 0; k < 2; k++) for (x = 0; x < W; x += 26) {
      btree(x + sr() * 10, Y0 - 10 - k * 18 + sr() * 8, 18 + sr() * 7, sr() < 0.45);
      btree(x + 13 + sr() * 10, H - 4 + k * 0 + sr() * 6 - k * 14, 17 + sr() * 6, sr() < 0.45);
    }
  }
  function drawScutum(x, y, face, front) { // prostokątna, wygięta tarcza legionisty
    var wdt = 7 + 15 * Math.abs(Math.sin(face)), hgt = 26;
    ctx.fillStyle = '#a8241c'; ctx.fillRect(x - wdt / 2, y - hgt / 2, wdt, hgt);
    ctx.strokeStyle = '#e0b23a'; ctx.lineWidth = 2; ctx.strokeRect(x - wdt / 2, y - hgt / 2, wdt, hgt);
    if (wdt > 12 && front) {
      ctx.strokeStyle = '#e0b23a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - wdt / 2 + 3, y - hgt / 2 + 4); ctx.lineTo(x + wdt / 2 - 3, y + hgt / 2 - 4); ctx.moveTo(x + wdt / 2 - 3, y - hgt / 2 + 4); ctx.lineTo(x - wdt / 2 + 3, y + hgt / 2 - 4); ctx.stroke();
      circle(x, y, 3.5, '#f2d060', '#8a6a10', 1);
    }
  }
  function drawLegionary(a) {
    var x = a.x, y = a.y, r = a.r, fl = a.hurtT > 0, k;
    var egl = a.eagle, fur = fl ? '#ffffff' : egl ? '#7a5230' : '#e07b2e', furD = egl ? '#3a2412' : '#8a4310', white = '#fff4e6';
    var own = playerBySlot(a.owner), oc = own ? own.col.main : a.st === 'post' ? '#f2d060' : a.st === 'idle' ? '#e8edf0' : '#c0392b', ol = own ? own.col.light : '#ffb36b'; // kolor bohatera, za którym idzie
    if (a.down) { // ranny: leży, tarcza obok; kółko pokazuje, jak długo trwa podnoszenie
      shadow(x, y + 6, r + 4);
      ellipsePath(x, y + 2, r + 6, r * 0.6); ctx.fillStyle = '#a8241c'; ctx.fill(); ctx.strokeStyle = '#5a120e'; ctx.lineWidth = 1.5; ctx.stroke();
      circle(x + r + 4, y - 2, r * 0.55, fur, furD, 1.5);
      ctx.fillStyle = '#9aa2a8'; ctx.beginPath(); ctx.arc(x + r + 4, y - 4, r * 0.55, Math.PI, 0, false); ctx.fill();
      drawScutum(x - r - 6, y + 4, Math.PI / 2, true);
      if (a.revive > 0) {
        ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y - 4, r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a.revive / REVIVE_TIME, false); ctx.stroke();
      } else if (own) text(own.hero.short + '!', x, y - 26, 13, Math.floor(time * 2) % 2 ? ol : '#fff'); // kto może go podnieść
      return;
    }
    var fx = Math.cos(a.face), fy = Math.sin(a.face), away = fy < -0.3;
    var by = y - Math.abs(Math.sin(a.walk)) * 2;
    shadow(x, y + r - 2, r);
    ellipsePath(x, y + r - 2, r + 4, (r + 4) * 0.45); ctx.strokeStyle = oc; ctx.lineWidth = 2.5; ctx.stroke(); // czyj to legionista
    var sx = x + Math.cos(a.face - 0.9) * r * 0.9, sy = by + 2 + Math.sin(a.face - 0.9) * r * 0.55; // tarcza po lewej
    var swA = a.atkT > 0 ? a.face : a.face + 0.8, swD = a.atkT > 0 ? r * 0.9 + 8 * Math.sin((1 - a.atkT / 0.22) * Math.PI) : r * 0.8;
    var hx2 = x + Math.cos(swA) * swD * 0.6, hy2 = by + Math.sin(swA) * swD * 0.5;
    var sword = function () {
      drawBlade(hx2, hy2, swA, 2, r + 8, 3.5, '#3a3f45', '#e3e8ec', 0, 'small');
      circle(hx2, hy2, r * 0.2, fur, furD, 1);
    };
    var shieldBack = sy < by;
    if (egl) for (k = -1; k <= 1; k += 2) { // złożone skrzydła orła
      shape([x + k * r * 0.5, by - r * 0.6, x + k * r * 1.5, by - r * 0.35 - Math.abs(Math.sin(a.walk)) * 3, x + k * r * 1.45, by + r * 0.8, x + k * r * 0.95, by + r * 0.55, x + k * r * 0.7, by + r * 1.05, x + k * r * 0.3, by + r * 0.4], fl ? '#fff' : '#5e3c20', '#2a180a', 1.6); ln2(x + k * r * 0.8, by - r * 0.2, x + k * r * 1.2, by + r * 0.5, '#8a6238', 1.6);
    }
    else if (!away) { // puszysty ogon z białym końcem
      var tsw = Math.sin(a.t * 5) * 3, tx = x - fx * r * 1.05 + tsw, ty = by + r * 0.5 - fy * r * 0.3;
      ellipsePath(tx, ty, r * 0.45, r * 0.28); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = furD; ctx.lineWidth = 1.2; ctx.stroke();
      circle(tx - fx * r * 0.3, ty, r * 0.16, white);
    }
    var bow = function () { drawHyBow(x, by + 3, a.face, r - 3, a.atkT > 0 ? 0 : 0.5, a.atkT <= 0); };
    if (a.arch && away) bow();
    if (!a.arch && shieldBack) drawScutum(sx, sy, a.face, !away);
    if (!a.arch && (away || sy < by)) sword();
    var st = Math.sin(a.walk) * 2.5; // nogi w sandałach
    ctx.fillStyle = '#5a3a1e';
    ellipsePath(x - r * 0.4, by + r - 1 + st, r * 0.27, r * 0.2); ctx.fill();
    ellipsePath(x + r * 0.4, by + r - 1 - st, r * 0.27, r * 0.2); ctx.fill();
    circle(x, by + 3, r - 1, fl ? '#fff' : egl ? '#2f5f9a' : '#b8322a', egl ? '#12294a' : '#5a120e', 2); // czerwona tunika
    ctx.strokeStyle = '#7e868c'; ctx.lineWidth = 3.2; // lorica: stalowe paski na piersi
    for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x, by + 3, r * (0.45 + k * 0.17), Math.PI * 1.15, Math.PI * 1.85, false); ctx.stroke(); }
    ctx.strokeStyle = '#c8ced3'; ctx.lineWidth = 1.2;
    for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x, by + 3, r * (0.45 + k * 0.17), Math.PI * 1.2, Math.PI * 1.5, false); ctx.stroke(); }
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - r * 0.7, by + r * 0.45, r * 1.4, 3); // pas
    if (!a.arch && !shieldBack) drawScutum(sx, sy, a.face, !away);
    if (!a.arch && !(away || sy < by)) sword();
    if (a.arch && !away) bow();
    // głowa: rude futro, biały pyszczek, uszy spod hełmu, hełm z czerwonym grzebieniem
    var hr = r * 0.66, hx = x + fx * 3, hy = by - r * 0.72 + fy * 2;
    if (egl) { // głowa orła: białe pióra, zakrzywiony dziób, niebieska opaska
      for (k = -2; k <= 2; k++) shape([hx + k * hr * 0.4 - 3, hy - hr * 0.5, hx + k * hr * 0.55 - fx * 5, hy - hr * 1.45 + Math.abs(k) * 2, hx + k * hr * 0.4 + 3, hy - hr * 0.5], '#fffaf0', '#8a8272', 1);
      circle(hx, hy, hr, fl ? '#fff' : '#fffaf0', '#8a8272', 2); ln2(hx - hr * 0.9, hy - hr * 0.42, hx + hr * 0.9, hy - hr * 0.42, '#2f5f9a', 3);
      if (!away) { for (k = -1; k <= 1; k += 2) { circle(hx + fx * hr * 0.3 + k * hr * 0.4, hy - hr * 0.02, hr * 0.2, '#ffc62a', '#3a2410', 1); circle(hx + fx * hr * 0.36 + k * hr * 0.4, hy, hr * 0.09, '#111'); ln2(hx + fx * hr * 0.3 + k * hr * 0.12, hy - hr * 0.12, hx + fx * hr * 0.3 + k * hr * 0.68, hy - hr * 0.3, '#5a4a34', 1.8); } var bkx = hx + fx * hr * 0.9; shape([hx + fx * hr * 0.35 - 3.4, hy + hr * 0.22, hx + fx * hr * 0.35 + 3.4, hy + hr * 0.18, bkx + 1.5, hy + hr * 0.5, bkx, hy + hr * 1.05, hx + fx * hr * 0.4 - 1, hy + hr * 0.7], '#f7b52a', '#7a5008', 1.3); }
    } else {
    for (k = -1; k <= 1; k += 2) {
      ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.35, hy - hr * 0.6); ctx.lineTo(hx + k * hr * 0.95, hy - hr * 1.35); ctx.lineTo(hx + k * hr * 0.85, hy - hr * 0.3); ctx.closePath();
      ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = furD; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.88, hy - hr * 1.2); ctx.lineTo(hx + k * hr * 0.95, hy - hr * 1.35); ctx.lineTo(hx + k * hr * 0.75, hy - hr * 1.15); ctx.closePath(); ctx.fillStyle = '#2a1a0c'; ctx.fill();
    }
    circle(hx, hy, hr, fur, furD, 2);
    if (!away) {
      var mx = hx + fx * hr * 0.55, my = hy + hr * 0.3 + Math.max(0, fy) * hr * 0.15;
      ellipsePath(mx, my, hr * 0.5 + Math.abs(fx) * hr * 0.2, hr * 0.38); ctx.fillStyle = white; ctx.fill();
      circle(mx + fx * hr * 0.42, my - hr * 0.05, hr * 0.13, '#1a1008');
      var ox = fx * hr * 0.3;
      for (k = -1; k <= 1; k += 2) { circle(hx + ox + k * hr * 0.36, hy - hr * 0.12, hr * 0.13, '#ffcf40'); circle(hx + ox + k * hr * 0.36 + fx * hr * 0.04, hy - hr * 0.12, hr * 0.07, '#111'); }
    }
    ctx.beginPath(); ctx.arc(hx, hy - 1, hr + 1.5, Math.PI * 1.05, Math.PI * 1.95, false); ctx.closePath(); // hełm
    ctx.fillStyle = fl ? '#fff' : '#a9b1b7'; ctx.fill(); ctx.strokeStyle = '#4a5258'; ctx.lineWidth = 1.5; ctx.stroke();
    ellipsePath(hx - fx * 2, hy - hr - 3, hr * 0.22 + Math.abs(fx) * hr * 0.55, hr * 0.32); // grzebień
    ctx.fillStyle = '#d0281e'; ctx.fill(); ctx.strokeStyle = '#7a120c'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (a.hp < a.maxhp) {
      var bw = r * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2, y + r + 4, bw, 4);
      ctx.fillStyle = '#ffb36b'; ctx.fillRect(x - bw / 2, y + r + 4, bw * a.hp / a.maxhp, 4);
    }
  }
  var HAMSTER = [['#d9964a', '#7a4a1c'], ['#b98a5e', '#5e4024'], ['#e8c48a', '#8a6636'], ['#a8a09a', '#5a544e']]; // futerko, obrys
  function drawHamster(h, s) { // chomik z Wioski: okrągły, z wypchanymi policzkami i w kamizelce
    var c = HAMSTER[h.v % 4], k, st = Math.sin(h.walk) * 3, vest = ['#3f7ac0', '#c0483a', '#4f9a4a', '#8a5ab0', '#d0a030'][h.v % 5];
    shadow(h.x, h.y + 7, 10 * s);
    ctx.save(); ctx.translate(h.x, h.y - Math.abs(Math.sin(h.walk)) * 2); ctx.scale(s * (h.face < 0 ? -1 : 1), s); ctx.lineWidth = 1.4;
    for (k = -1; k <= 1; k += 2) { ellipsePath(k * 4 + st * k * 0.5, 8, 4, 2.4); ctx.fillStyle = '#f0b8a8'; ctx.fill(); ctx.strokeStyle = c[1]; ctx.stroke(); }
    ellipsePath(0, 0, 9.5, 9); ctx.fillStyle = c[0]; ctx.fill(); ctx.strokeStyle = c[1]; ctx.stroke();
    ellipsePath(0, 1.5, 9, 6.5); ctx.fillStyle = vest; ctx.fill(); ctx.stroke(); ellipsePath(0.5, 2, 3.6, 6); ctx.fillStyle = '#fbf1dc'; ctx.fill();
    for (k = -1; k <= 1; k += 2) { // łapki: porwany macha
      var up = h.by ? -9 + Math.sin(time * 16 + k) * 3 : 2 - st * k * 0.6;
      ctx.strokeStyle = c[1]; ctx.lineCap = 'round'; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(k * 7, -1); ctx.lineTo(k * 11, up); ctx.stroke(); ctx.strokeStyle = c[0]; ctx.lineWidth = 2.8; ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.lineWidth = 1.4;
    for (k = -1; k <= 1; k += 2) { circle(k * 6.5, -17, 3.6, c[0], c[1], 1.3); circle(k * 6.5, -17, 1.8, '#f2b0a8'); }
    ellipsePath(0, -10, 9.5, 8); ctx.fillStyle = c[0]; ctx.fill(); ctx.strokeStyle = c[1]; ctx.stroke();
    for (k = -1; k <= 1; k += 2) { ellipsePath(k * 5 + 0.8, -7, 5, 4.2); ctx.fillStyle = '#fbf1dc'; ctx.fill(); } // policzki
    circle(-3 + 1, -11.5, 1.6, '#1a120c'); circle(3.6 + 1, -11.5, 1.6, '#1a120c'); circle(1.2, -8.4, 1.5, '#e88a90');
    if (h.by) { ellipsePath(1.2, -4.6, 2.2, 2.4); ctx.fillStyle = '#6a2020'; ctx.fill(); } else { ctx.fillStyle = '#fff'; ctx.fillRect(0, -6.6, 2.6, 2.6); }
    ctx.restore();
  }
  function drawCottage(h) { // chatka chomików: okrągłe drzwi i strzecha
    var x = h.x, x0 = x - h.w / 2, y1 = h.y + h.h / 2, top = h.y - h.h / 2 - 2, k;
    shadow(x, y1 + 2, h.w * 0.55);
    ctx.fillStyle = h.v < 0.5 ? '#f0e2c2' : '#e6d2ae'; ctx.fillRect(x0, top, h.w, y1 - top); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3; ctx.strokeRect(x0, top, h.w, y1 - top);
    circle(x - 10, y1 - 15, 14, h.v < 0.5 ? '#4f8a4a' : '#a8503a', '#4a2e14', 2.5); ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 26, y1 - 1, 32, 3); circle(x - 3, y1 - 14, 1.8, '#f2d060');
    circle(x + 25, y1 - 22, 9, '#bfe3f5', '#6b4423', 2.5); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 16, y1 - 22); ctx.lineTo(x + 34, y1 - 22); ctx.moveTo(x + 25, y1 - 31); ctx.lineTo(x + 25, y1 - 13); ctx.stroke();
    for (k = 0; k < 4; k++) circle(x + 17 + k * 5.5, y1 - 9, 2.6, k % 2 ? '#e85a70' : '#f7d04a');
    ctx.beginPath(); ctx.moveTo(x0 - 12, top + 7); ctx.quadraticCurveTo(x0 + 6, top - 42, x, top - 44); ctx.quadraticCurveTo(x + h.w / 2 - 6, top - 42, x + h.w / 2 + 12, top + 7); ctx.quadraticCurveTo(x, top - 5, x0 - 12, top + 7); ctx.closePath();
    ctx.fillStyle = '#d2ab58'; ctx.fill(); ctx.strokeStyle = '#7a5a20'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(122,90,32,0.55)'; ctx.lineWidth = 1.4; for (k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 5, top - 41 + Math.abs(k) * 2); ctx.lineTo(x + k * 15, top - 3 + Math.abs(k) * 2); ctx.stroke(); }
  }
  function drawMouse(x, y, s, waving) { // myszka z Białego Drzewa: duże uszy i czerwona chustka
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = '#c98a8a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(4, 7); ctx.quadraticCurveTo(15, 9, 12, -2); ctx.stroke();
    circle(0, 5, 7, '#9a9aa2', '#55555c', 1.2);
    ctx.fillStyle = '#d0302a'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill();
    if (waving) {
      var wv = Math.sin(time * 10 + x) * 3;
      ctx.strokeStyle = '#8a8a92'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-6, 3); ctx.lineTo(-11, -4 + wv); ctx.moveTo(6, 3); ctx.lineTo(11, -4 - wv); ctx.stroke();
    }
    for (var k = -1; k <= 1; k += 2) { circle(k * 6, -10, 4.8, '#9a9aa2', '#55555c', 1.2); circle(k * 6, -10, 2.7, '#f2b0b8'); }
    circle(0, -4, 6, '#a8a8b0', '#55555c', 1.2);
    circle(-2.2, -5, 1.1, '#111'); circle(2.2, -5, 1.1, '#111'); circle(0, -1.6, 1.3, '#f08a9a');
    ctx.restore();
  }
  function flame(x, y, hgt) {
    ctx.fillStyle = 'rgba(255,90,20,0.85)';
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x - 8, y - hgt * 0.6, x, y - hgt); ctx.quadraticCurveTo(x + 8, y - hgt * 0.6, x + 9, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,80,0.9)';
    ctx.beginPath(); ctx.moveTo(x - 4.5, y); ctx.quadraticCurveTo(x - 4, y - hgt * 0.4, x, y - hgt * 0.6); ctx.quadraticCurveTo(x + 4, y - hgt * 0.4, x + 4.5, y); ctx.closePath(); ctx.fill();
  }
  function drawSheepFace(x, y) { // mała główka owcy (okno, licznik)
    for (var i = 0; i < 7; i++) circle(x + Math.cos(i * 0.9) * 4.6, y + Math.sin(i * 0.9) * 4.2, 2.8, '#fbf7ee', '#a89f90', 0.8);
    circle(x, y, 4.6, '#fbf7ee'); ellipsePath(x, y + 1.5, 3.4, 4.2); ctx.fillStyle = '#5a5048'; ctx.fill(); circle(x - 1.5, y + 0.6, 0.9, '#fff'); circle(x + 1.5, y + 0.6, 0.9, '#fff');
  }
  // hot: w Jagódkowie ile ognia zostało (0..1), w Białym Drzewie undefined
  function drawHouse(h) { // biały domek z szachulcem i strzechą; płonie coraz mocniej
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y1 = h.y + h.h / 2, top = h.y - h.h / 2 - 8, f = h.gone ? 1 : (h.burnT || 0) / (h.maxT || 1), hot = h.fireMax ? h.fire / h.fireMax : undefined, k;
    shadow(h.x, y1 + 2, h.w * 0.55);
    if (h.gone) { // zgliszcza
      ctx.fillStyle = '#2a2622'; ctx.fillRect(x0, top + 20, h.w, y1 - top - 20);
      ctx.fillStyle = '#3d3630';
      for (k = 0; k < 5; k++) ctx.fillRect(x0 + k * h.w / 5 + 3, top + (k % 2) * 14, 9, y1 - top - (k % 2) * 14);
      ctx.fillStyle = 'rgba(255,120,30,' + (0.3 + 0.2 * Math.sin(time * 6 + h.x)) + ')'; ctx.fillRect(x0 + 10, y1 - 12, h.w - 20, 6);
      return;
    }
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x0, top, h.w, y1 - top); // białe ściany
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
    ctx.strokeRect(x0, top, h.w, y1 - top);
    ctx.beginPath();
    ctx.moveTo(x0, (top + y1) / 2); ctx.lineTo(x1, (top + y1) / 2);
    ctx.moveTo(x0 + h.w * 0.27, top); ctx.lineTo(x0 + h.w * 0.27, y1); ctx.moveTo(x1 - h.w * 0.27, top); ctx.lineTo(x1 - h.w * 0.27, y1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(30,25,20,' + (f * 0.55) + ')'; ctx.fillRect(x0, top, h.w, y1 - top); // osmalone
    ctx.fillStyle = '#4a2e12'; // drzwi
    ctx.beginPath(); ctx.moveTo(h.x - 11, y1); ctx.lineTo(h.x - 11, y1 - 22); ctx.arc(h.x, y1 - 22, 11, Math.PI, 0, false); ctx.lineTo(h.x + 11, y1); ctx.closePath(); ctx.fill();
    if (hot !== 0) { ctx.fillStyle = 'rgba(255,140,40,' + (0.25 + 0.3 * Math.abs(Math.sin(time * 7 + h.x))) + ')'; ctx.fillRect(h.x - 8, y1 - 24, 16, 24); }
    for (k = 0; k < 2; k++) { // okna (w jednym woła myszka)
      var wx = k ? x1 - h.w * 0.13 - 16 : x0 + h.w * 0.13, wy = top + 7;
      ctx.fillStyle = hot === 0 ? '#9ac8e0' : '#ffb040'; ctx.fillRect(wx, wy, 16, 14); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, 16, 14);
      if (k === 0 && h.mice > 0) { if (hot === undefined) drawMouse(wx + 8, wy + 10, 0.75, true); else drawSheepFace(wx + 8, wy + 8); }
    }
    ctx.fillStyle = hot === undefined ? (f > 0.6 ? '#5a4a30' : '#c9a24e') : (f > 0.6 ? '#3a3a58' : '#5b66c4'); // strzecha albo jagodowy dach
    ctx.beginPath(); ctx.moveTo(x0 - 10, top + 2); ctx.lineTo(h.x - h.w * 0.3, top - 40); ctx.lineTo(h.x + h.w * 0.3, top - 40); ctx.lineTo(x1 + 10, top + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = hot === undefined ? '#7a5a20' : '#2a2f70'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = hot === undefined ? 'rgba(120,90,30,0.6)' : 'rgba(25,30,90,0.5)'; ctx.lineWidth = 1.2;
    for (k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x0 - 10 + k * 7, top + 2 - k * 10); ctx.lineTo(x1 + 10 - k * 7, top + 2 - k * 10); ctx.stroke(); }
    var n = hot === undefined ? 3 + Math.floor(f * 5) : Math.ceil(hot * 6); // płomienie na dachu
    for (k = 0; k < n; k++) {
      var fxp = x0 + 4 + (k + 0.5) * (h.w - 8) / n, roofY = top - 6 - (1 - Math.abs(fxp - h.x) / (h.w * 0.62)) * 30;
      flame(fxp, roofY, 14 + (hot === undefined ? f : 0.3 + f * 0.6) * 26 + Math.sin(time * 9 + k * 1.7 + h.x) * 6);
    }
    if (h.mice > 0) { // ile myszek czeka w środku
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(h.x - 30, top - 78, 60, 18);
      text('×' + h.mice, h.x + 12, top - 69, 13, '#fff');
      if (hot === undefined) drawMouse(h.x - 10, top - 68, 0.7, false); else drawSheepFace(h.x - 10, top - 69);
    }
    if (hot === 0) return; // ugaszony, już nic mu nie grozi
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x0, y1 + 4, h.w, 5); // ile jeszcze wytrzyma dom
    ctx.fillStyle = f > 0.7 ? '#ff3b2a' : '#ff9a2a'; ctx.fillRect(x0, y1 + 4, h.w * (1 - f), 5);
  }
  function drawWhiteTree(t) { // Białe Drzewo: biały pień i białe kwiaty
    shadow(t.x, t.y + 8, t.r + 30);
    ctx.fillStyle = '#f2f0ea'; ctx.fillRect(t.x - 9, t.y - 48, 18, 52);
    ctx.strokeStyle = '#8a8680'; ctx.lineWidth = 1.5; ctx.strokeRect(t.x - 9, t.y - 48, 18, 52);
    ctx.fillStyle = '#2a2a2a';
    for (var k = 0; k < 5; k++) ctx.fillRect(t.x - 9 + (k % 2) * 9, t.y - 42 + k * 9, 8, 2);
    var cy = t.y - 76;
    circle(t.x, cy, 48, '#dfe9da', '#98a898', 2);
    circle(t.x - 20, cy - 14, 28, '#f3f8ef'); circle(t.x + 22, cy - 4, 25, '#e6eee1'); circle(t.x + 4, cy + 18, 22, '#eef4ea');
    for (k = 0; k < 18; k++) { var a = k * 2.4 + t.v, d = 10 + (k * 7) % 36; circle(t.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 2.6, '#ffffff', '#f2c6d0', 1); }
  }
  function drawVillager(x, y, s, waving, id) { // myszka z Białego Drzewa albo owca z Jagódkowa
    if (!land.bucket) { drawMouse(x, y, s, waving); return; }
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.8, s * 0.8);
    drawFolk({ k: 0, v: (id || 0) * 5 % 6, x: 0, y: 0, r: 12, face: Math.PI / 2, walk: 0, wait: 1, say: waving ? 'a' : '', id: id || 0 });
    ctx.restore();
  }
  function drawLakeHint() { // strzałka nad jeziorkiem, gdy ktoś ma puste wiadro
    var l = village.lake, need = false, i;
    for (i = 0; i < players.length; i++) if (!players[i].down && !players[i].carry && !players[i].water) need = true;
    if (!need || !village.fires || waveState === 'clear') return;
    ctx.save(); ctx.translate(l.x, l.y - 34 + Math.sin(time * 5) * 5); ctx.rotate(Math.PI / 2); drawArrow(0, 0, 1, '#5ab4f0', '#0f3f6a'); ctx.restore();
    text('WODA', l.x, l.y - 62 + Math.sin(time * 5) * 5, 14, '#d8f2ff');
  }
  function drawVillageGround() { // łąka bezpieczeństwa, drzwi do wejścia i myszki czekające na ziemi
    var v = village, s = v.safe, k;
    ctx.fillStyle = 'rgba(150,230,120,0.28)'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(130,255,150,' + (0.5 + 0.3 * Math.sin(time * 3)) + ')'; ctx.lineWidth = 3; ctx.stroke();
    for (k = 0; k < 18; k++) { var pa = k / 18 * Math.PI * 2; ctx.fillStyle = '#8b5a2b'; ctx.fillRect(s.x + Math.cos(pa) * s.r - 2, s.y + Math.sin(pa) * s.r - 8, 4, 10); }
    text('BEZPIECZNIE', s.x, s.y - s.r - 10, 13, '#c8ffc8');
    for (k = 0; k < Math.min(v.saved, 15); k++) { // uratowane myszki skaczą z radości
      var ma = k * 2.4, md = 16 + (k % 3) * 20;
      drawVillager(s.x + Math.cos(ma) * md, s.y + Math.sin(ma) * md * 0.7 - Math.abs(Math.sin(time * 6 + k)) * 4, 0.9, k % 2 === 0, k);
    }
    for (k = 0; k < v.houses.length; k++) {
      var h = v.houses[k];
      if (h.gone || h.mice <= 0) continue;
      var dr = doorOf(h);
      ctx.strokeStyle = 'rgba(255,230,80,' + (0.4 + 0.4 * Math.abs(Math.sin(time * 4))) + ')'; ctx.lineWidth = 3;
      ellipsePath(dr.x, dr.y, 22, 10); ctx.stroke();
    }
    for (k = 0; k < v.ground.length; k++) {
      var g = v.ground[k];
      drawVillager(g.x, g.y - 6 - Math.abs(Math.sin(time * 8 + k)) * 3, 0.95, true, k);
      if (Math.floor(time * 3) % 2 === 0) text('!', g.x, g.y - 30, 14, '#ffe066');
    }
    for (k = 0; k < players.length; k++) { // ile jeszcze do wyniesienia myszki
      var p = players[k];
      if (!p.rescueT || p.carry) continue;
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y - 10, p.r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.rescueT / RESCUE_T, false); ctx.stroke();
    }
  }
  function drawBigClub(x, y, ang, r) { // maczuga nabijana żelaznymi ćwiekami
    var c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c, len = r + 42, k;
    var x0 = x + c * r * 0.2, y0 = y + s * r * 0.2, x1 = x + c * len, y1 = y + s * len;
    ctx.beginPath();
    ctx.moveTo(x0 + px * 4, y0 + py * 4); ctx.lineTo(x1 + px * 12, y1 + py * 12);
    ctx.lineTo(x1 - px * 12, y1 - py * 12); ctx.lineTo(x0 - px * 4, y0 - py * 4); ctx.closePath();
    ctx.fillStyle = '#6e4826'; ctx.fill(); ctx.strokeStyle = '#2e1a0c'; ctx.lineWidth = 2; ctx.stroke();
    circle(x1, y1, 13, '#6e4826', '#2e1a0c', 2);
    for (k = 0; k < 7; k++) { // ćwieki
      var a = ang - 1.6 + k * 0.53, sx = x1 + Math.cos(a) * 12, sy = y1 + Math.sin(a) * 12;
      ctx.beginPath(); ctx.moveTo(sx + Math.cos(a + 1.57) * 3, sy + Math.sin(a + 1.57) * 3); ctx.lineTo(sx + Math.cos(a) * 7, sy + Math.sin(a) * 7); ctx.lineTo(sx - Math.cos(a + 1.57) * 3, sy - Math.sin(a + 1.57) * 3); ctx.closePath();
      ctx.fillStyle = '#c9ced3'; ctx.fill(); ctx.strokeStyle = '#3a3f44'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2; // owinięta rękojeść
    for (k = 0; k < 3; k++) { var hx = x0 + c * (6 + k * 6), hy = y0 + s * (6 + k * 6); ctx.beginPath(); ctx.moveTo(hx + px * 4, hy + py * 4); ctx.lineTo(hx - px * 4 + c * 3, hy - py * 4 + s * 3); ctx.stroke(); }
  }
  function drawRuinWall(b) { // rozwalony mur zamku: niższy, z dziurami i mchem
    var x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2, k;
    wallBody(x0, x1, y0, y1);
    for (k = 0; k < 3; k++) { // wyłamane blanki
      var gx = x0 + 8 + ((b.v * 97 + k * 53) % Math.max(10, b.w - 30));
      ctx.fillStyle = '#6f685b'; ctx.fillRect(gx, y0 - 17, 18, 14);
      circle(gx + 4, y0 - 3, 4, '#8e8676', '#5d564a', 1); circle(gx + 13, y0 - 1, 3, '#a39b8a', '#5d564a', 1);
    }
    ctx.fillStyle = 'rgba(70,120,50,0.75)'; // mech
    for (k = 0; k < 4; k++) { ellipsePath(x0 + (k + 0.5) * b.w / 4 + ((b.v * 31 * (k + 1)) % 14) - 7, y1 + 6, 9, 4); ctx.fill(); }
    ctx.strokeStyle = 'rgba(40,35,30,0.7)'; ctx.lineWidth = 1.5; // pęknięcie
    ctx.beginPath(); ctx.moveTo(b.x - 4, y0 + 12); ctx.lineTo(b.x + 3, y0 + 20); ctx.lineTo(b.x - 2, y1 + 4); ctx.stroke();
  }
  function drawTower(t) { // połowa okrągłej baszty
    var x = t.x, y = t.y, r = t.r, hgt = 46, k;
    shadow(x, y + 4, r + 6);
    ctx.fillStyle = '#8e8676'; ctx.fillRect(x - r, y - hgt, r * 2, hgt);
    ellipsePath(x, y, r, r * 0.4); ctx.fill();
    ctx.strokeStyle = 'rgba(50,45,38,0.55)'; ctx.lineWidth = 1.2;
    for (k = 1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x - r, y - hgt + k * 8); ctx.lineTo(x + r, y - hgt + k * 8); ctx.stroke(); }
    ellipsePath(x, y - hgt, r, r * 0.4); ctx.fillStyle = '#b9b2a3'; ctx.fill(); ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 2; ctx.stroke();
    ellipsePath(x, y - hgt, r * 0.7, r * 0.26); ctx.fillStyle = '#3e3a33'; ctx.fill();
    for (k = 0; k < 8; k++) { // resztki blanek (części brakuje)
      if ((k + Math.floor(t.v * 5)) % 3 === 0) continue;
      var a = Math.PI + k / 8 * Math.PI, bx = x + Math.cos(a) * r * 0.88, byy = y - hgt + Math.sin(a) * r * 0.35;
      ctx.fillStyle = '#a39b8a'; ctx.fillRect(bx - 5, byy - 11, 10, 11); ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 1.2; ctx.strokeRect(bx - 5, byy - 11, 10, 11);
    }
    ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - r, y - hgt); ctx.lineTo(x - r, y); ctx.moveTo(x + r, y - hgt); ctx.lineTo(x + r, y); ctx.stroke();
    ctx.fillStyle = 'rgba(70,120,50,0.7)'; ellipsePath(x - r * 0.5, y - 4, 10, 5); ctx.fill();
  }
  // Twarz bossa na mapie wyprawy (zamiast kryształu)
  var badgeCache = {}, BADGE_HEAD = { // k: gdzie jest głowa nad środkiem postaci (w promieniach; ujemne = poniżej), z: powiększenie, dy: przesunięcie w pikselach
    boss: { k: 0.72, z: 1.3, dy: 0 }, archgull: { k: 0.72, z: 1.2, dy: 5 }, serpent: { k: 0.62, z: 0.95, dy: 2 }, basilisk: { k: -1.12, z: 1.05, dy: 4 }, bonedragon: { k: -1.22, z: 1, dy: 2 }, warthog: { k: 0.85, z: 1, dy: 0 }, icedragon: { k: 0.95, z: 1.05, dy: 2 }, wyvern: { k: 0.98, z: 1.15, dy: 4, dx: -1.3 }, kraken: { k: 0.35, z: 0.72, dy: 2 }, titan: { k: 0.9, z: 1.05, dy: 2 } };
  function drawBossBadge(type, x, y) {
    var e = badgeCache[type];
    if (!e) e = badgeCache[type] = makeEnemy(type, 0, 0);
    e.spawnT = 0; e.mode = 'walk'; e.face = Math.PI / 2; e.flash = 0; e.t = time; e.hp = e.maxhp; e.atk = ''; e.badge = true;
    var R = 22, B = BADGE_HEAD[type] || { k: 1, z: 1, dy: 0 }, s = 34 / e.r * B.z;
    circle(x, y, R + 2, '#fff3d6', '#5a3a1e', 3);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = type === 'bonedragon' ? '#26382a' : type === 'icedragon' ? '#35567c' : type === 'wyvern' ? '#f0dc9a' : type === 'kraken' ? '#7fb4d8' : type === 'titan' ? '#d8c4ee' : type === 'basilisk' || type === 'serpent' ? '#2c3a2c' : (type === 'archgull' ? '#bfe3ff' : (type === 'warthog' ? '#d9c79a' : '#f0c8a0'));
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
    ctx.translate(x + (B.dx || 0) * e.r * s, y + B.k * e.r * s + B.dy); ctx.scale(s, s);
    drawEnemy(e);
    ctx.restore();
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

  var bg = document.createElement('canvas'); bg.width = W; bg.height = H; // tło obecnej krainy
  var bgLandNo = -1; // która kraina jest narysowana w bg
  FX.land = function (res) { paintLand(res, bg); bgLandNo = landNo; };

  // Abordaż: morze, dwa statki burta w burtę (górny nasz, dolny wrogów), liny z hakami i kładki
  function paintShips(b, sr, G) {
    var X0 = ARENA.x0, X1 = ARENA.x1, i, k, x, y, S = SHIPS, SEA = '#2a6aa3';
    var ships = [{ y0: ARENA.y0, y1: S.y0, bow: 1, hull: '#5a3a1e', rail: '#a87238' }, { y0: S.y1, y1: ARENA.y1, bow: -1, hull: '#2e1c18', rail: '#7a2a24' }];
    b.fillStyle = SEA;
    b.fillRect(0, 0, W, ARENA.y0); b.fillRect(0, ARENA.y1, W, H - ARENA.y1); b.fillRect(0, 0, X0, H); b.fillRect(X1, 0, W - X1, H); b.fillRect(0, S.y0, W, S.y1 - S.y0);
    b.fillStyle = 'rgba(50,10,20,0.25)'; b.fillRect(X0, S.y1, X1 - X0, ARENA.y1 - S.y1); // ciemniejszy pokład wrogów
    b.strokeStyle = 'rgba(255,255,255,0.35)'; b.lineWidth = 2;
    for (i = 0; i < 90; i++) {
      x = sr() * W; y = sr() * H;
      if (x > X0 - 8 && x < X1 + 8 && y > ARENA.y0 - 6 && y < ARENA.y1 + 6 && (y < S.y0 + 14 || y > S.y1 - 14)) continue;
      b.beginPath(); b.moveTo(x - 8, y); b.quadraticCurveTo(x - 4, y - 4, x, y); b.quadraticCurveTo(x + 4, y + 4, x + 8, y); b.stroke();
    }
    b.fillStyle = 'rgba(10,30,55,0.35)'; b.fillRect(0, S.y0, W, 22); // cień naszej burty na wodzie
    for (i = 0; i < 2; i++) {
      var s = ships[i], m = (s.y0 + s.y1) / 2, bx = s.bow > 0 ? X1 : X0, sx = s.bow > 0 ? X0 : X1, d = s.bow;
      b.beginPath(); b.moveTo(bx - d, s.y0 - 11); b.quadraticCurveTo(bx + d * 22, s.y0 + 6, bx + d * 32, m); b.quadraticCurveTo(bx + d * 22, s.y1 - 6, bx - d, s.y1 + 11); b.closePath(); // dziób
      b.fillStyle = 'rgb(' + (G[0] - 18 - i * 40) + ',' + (G[1] - 16 - i * 36) + ',' + (G[2] - 12 - i * 20) + ')'; b.fill();
      b.strokeStyle = s.hull; b.lineWidth = 9; b.stroke(); b.strokeStyle = s.rail; b.lineWidth = 3; b.stroke();
      b.fillStyle = s.hull; // burty i rufa
      b.fillRect(X0 - 12, s.y0 - 12, X1 - X0 + 24, 12); b.fillRect(X0 - 12, s.y1, X1 - X0 + 24, 12); b.fillRect(sx - (d > 0 ? 16 : 0), s.y0 - 12, 16, s.y1 - s.y0 + 24);
      b.fillStyle = s.rail;
      b.fillRect(X0 - 9, s.y0 - 8, X1 - X0 + 18, 4); b.fillRect(X0 - 9, s.y1 + 4, X1 - X0 + 18, 4); b.fillRect(sx - (d > 0 ? 11 : -6), s.y0 - 8, 5, s.y1 - s.y0 + 16);
      b.fillStyle = '#23140a';
      for (x = X0; x <= X1; x += 40) { b.fillRect(x - 2, s.y0 - 11, 4, 10); b.fillRect(x - 2, s.y1 + 1, 4, 10); }
    }
    for (k = 0; k < 6; k++) { // lufy armat wycelowane w drugi statek
      x = [150, 384, 640, 330, 580, 860][k]; var up = k < 3, cy = up ? S.y0 + 6 : S.y1 - 20;
      b.fillStyle = '#1d1f24'; b.fillRect(x - 5, cy, 10, 14); b.fillStyle = '#4a4e57'; b.fillRect(x - 3, cy, 3, 14);
      b.fillStyle = '#0c0d10'; b.fillRect(x - 6, up ? cy + 11 : cy, 12, 3);
    }
    for (k = 0; k < 4; k++) { // liny abordażowe z hakami
      x = [190, 440, 700, 830][k]; var x2 = x + (k % 2 ? -22 : 22);
      b.strokeStyle = '#d9c08a'; b.lineWidth = 2; b.beginPath(); b.moveTo(x2, S.y1 + 8); b.quadraticCurveTo((x + x2) / 2 + 6, (S.y0 + S.y1) / 2 + 9, x, S.y0 + 3); b.stroke();
      b.strokeStyle = '#c3ccd4'; b.lineWidth = 2.5; b.beginPath(); b.arc(x, S.y0 - 1, 5, 0, Math.PI, false); b.stroke();
    }
    for (k = 0; k < S.planks.length; k++) { // kładki
      var l = S.planks[k] - S.pw / 2, t0 = S.y0 - 5, len = S.y1 - S.y0 + 10;
      b.fillStyle = 'rgba(10,25,45,0.45)'; b.fillRect(l + 5, S.y0 + 12, S.pw, S.y1 - S.y0 - 24); // cień na wodzie
      for (i = 0; i < 4; i++) {
        var v = Math.floor(sr() * 18); b.fillStyle = 'rgb(' + (176 + v) + ',' + (128 + v) + ',' + (74 + v) + ')';
        b.fillRect(l + i * S.pw / 4, t0 - (i % 2) * 3, S.pw / 4, len + (i % 2) * 5);
        b.fillStyle = 'rgba(70,42,18,0.8)'; b.fillRect(l + i * S.pw / 4, t0, 1.5, len);
      }
      b.fillStyle = '#6b4423'; for (y = S.y0 + 8; y < S.y1; y += 19) b.fillRect(l - 2, y, S.pw + 4, 4); // poprzeczki
      b.strokeStyle = '#4a2c12'; b.lineWidth = 2; b.strokeRect(l, t0, S.pw, len);
    }
  }
  // Drobne fale poruszające się między statkami (co klatkę)
  function drawShipGap() {
    ctx.strokeStyle = 'rgba(210,235,255,0.5)'; ctx.lineWidth = 2;
    for (var i = 0; i < 26; i++) {
      var x = (i * 37 + time * 14) % (W + 20) - 10, y = SHIPS.y0 + 20 + (i % 3) * 8 + Math.sin(time * 2 + i) * 2, skip = false;
      for (var k = 0; k < SHIPS.planks.length; k++) if (Math.abs(x - SHIPS.planks[k]) < SHIPS.pw / 2 + 9) skip = true;
      if (skip) continue;
      ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x, y - 4, x + 6, y); ctx.stroke();
    }
  }

  // Tło krainy (wynik buildLand) na płótnie target
  function paintLand(res, target) {
    var L = res.land, seed = res.seed;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var obs = res.obstacles, sl = res.slows, st = res.stream, cs = res.castle, pl = res.pools, isl = res.islands, i, k, x, y;
    var X0 = ARENA.x0, X1 = ARENA.x1, Y0 = ARENA.y0, Y1 = ARENA.y1, ENTRY = X0 + 170;
    var YMAX = L.coast ? Y1 - 28 - SEA_REACH - 24 : Y1;
    function sx(yy) { return st.cx + st.amp * Math.sin((yy - Y0) * st.freq + st.ph); }
    var tw = L.town ? townMap(L).w : W, th = L.town ? townMap(L).h : H;
    if (target.width !== tw || target.height !== th) { target.width = tw; target.height = th; }
    var b = target.getContext('2d'), G = L.ground, T = 32, deco = L.deco || 'grass';
    if (L.home) { if (L.map === HOME) paintHome(b, res); else paintCity(b, res); return; }
    if (L.castle) { paintCastle(b, res); return; }
    if (L.mine) { paintMine(b, res); return; }
    if (L.port) { paintPort(b, res); return; }
    if (L.uldahar) { paintUldahar(b, res); return; }
    if (L.town) { paintTown(b, res); return; }
    if (L.quest && QDRAW[L.quest][0]) { QDRAW[L.quest][0](b, sr); return; }
    if (L.ship) { paintOcean(b, sr, L); return; }
    if (L.road) { drawRoadBg(b, L, sr); return; }
    if (L.chase) { paintChaseBg(b, L, sr); return; }
    var outside = { rocks: '#4a4842', sea: '#2a6aa3', coast: '#cdb57e', desert: '#c9a466', canyon: '#4a3020', shrooms: '#1c2a2c', birches: '#3c5a24' }[L.border] || '#24401c';
    b.fillStyle = outside; b.fillRect(0, 0, W, H);
    if (deco === 'deck') { // deski pokładu
      for (y = Y0; y < Y1; y += 18) {
        var row = Math.floor((y - Y0) / 18);
        var v0 = Math.floor(sr() * 10) - 5 + (row % 2 ? 6 : 0);
        b.fillStyle = 'rgb(' + (G[0] + v0) + ',' + (G[1] + v0) + ',' + (G[2] + v0) + ')';
        b.fillRect(X0, y, X1 - X0, Math.min(18, Y1 - y));
        b.fillStyle = 'rgba(60,35,15,0.55)'; b.fillRect(X0, y, X1 - X0, 1.5);
        for (x = X0 + (row % 3) * 47; x < X1; x += 140) {
          b.fillRect(x, y, 1.5, 18);
          b.fillStyle = 'rgba(40,25,10,0.7)'; b.fillRect(x + 4, y + 4, 2, 2); b.fillRect(x + 4, y + 12, 2, 2);
          b.fillStyle = 'rgba(60,35,15,0.55)';
        }
      }
    } else {
      for (y = Y0; y < Y1; y += T) {
        for (x = X0; x < X1; x += T) {
          var even = ((x - X0) / T + (y - Y0) / T) % 2 === 0;
          var v = Math.floor(sr() * 8) + (even ? 4 : -4);
          b.fillStyle = 'rgb(' + (G[0] + v) + ',' + (G[1] + v) + ',' + (G[2] + v) + ')';
          b.fillRect(x, y, Math.min(T, X1 - x), Math.min(T, Y1 - y));
        }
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
    function rx0() { return X0 + sr() * (X1 - X0); }
    function ry0() { return Y0 + sr() * (Y1 - Y0); }
    if (deco === 'stone') { // pęknięcia w skale, piórka i gniazda mew
      b.strokeStyle = 'rgba(60,58,52,0.55)'; b.lineWidth = 1.5;
      for (i = 0; i < 26; i++) {
        x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x, y);
        for (k = 0; k < 3; k++) { x += (sr() - 0.5) * 26; y += (sr() - 0.3) * 16; b.lineTo(x, y); }
        b.stroke();
      }
      b.strokeStyle = 'rgba(70,110,50,0.7)';
      for (i = 0; i < 40; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x - 3, y - 4); b.lineTo(x, y); b.lineTo(x + 3, y - 5); b.stroke(); }
      for (i = 0; i < 14; i++) { // piórka
        x = rx0(); y = ry0();
        b.save(); b.translate(x, y); b.rotate(sr() * 6); b.scale(6, 2); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore();
        b.fillStyle = 'rgba(250,250,250,0.85)'; b.fill();
      }
      for (i = 0; i < 3; i++) { // gniazda z jajkami
        x = ENTRY + sr() * (X1 - ENTRY - 30); y = Y0 + 20 + sr() * (Y1 - Y0 - 40);
        b.strokeStyle = '#a3864f'; b.lineWidth = 4; b.beginPath(); b.arc(x, y, 11, 0, Math.PI * 2); b.stroke();
        b.strokeStyle = '#7a6236'; b.lineWidth = 1.5; b.beginPath(); b.arc(x, y, 13, 0, Math.PI * 2); b.stroke();
        for (k = 0; k < 3; k++) {
          b.save(); b.translate(x - 4 + k * 4, y - 1 + (k % 2) * 3); b.scale(3, 4); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore();
          b.fillStyle = '#e8ecd8'; b.fill(); b.strokeStyle = '#9a9a88'; b.lineWidth = 0.8; b.stroke();
        }
      }
    } else if (deco === 'deck') { // zwoje lin i krata luku
      for (i = 0; i < 3; i++) {
        x = ENTRY + 40 + sr() * (X1 - ENTRY - 80); y = Y0 + 30 + sr() * (Y1 - Y0 - 60);
        for (k = 0; k < 4; k++) { b.strokeStyle = k % 2 ? '#b89a62' : '#8c7044'; b.lineWidth = 3; b.beginPath(); b.arc(x, y, 4 + k * 3.2, 0, Math.PI * 2); b.stroke(); }
      }
      for (i = 0; i < 2; i++) { // krata luku na każdym statku
        x = X0 + 475; y = i ? Y1 - 40 : Y0 + 40;
        b.fillStyle = '#5a3a1e'; b.fillRect(x - 30, y - 18, 60, 36);
        b.fillStyle = '#2a1a0c';
        for (k = 0; k < 4; k++) for (var kk = 0; kk < 3; kk++) b.fillRect(x - 25 + k * 13, y - 13 + kk * 10, 9, 7);
      }
    } else if (deco === 'sand') { // zmarszczki piasku, muszelki i rozgwiazdy
      b.strokeStyle = 'rgba(170,140,90,0.45)'; b.lineWidth = 1.5;
      for (i = 0; i < 50; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x - 10, y); b.quadraticCurveTo(x, y - 4, x + 10, y); b.stroke(); }
      for (i = 0; i < 18; i++) {
        x = rx0(); y = ry0();
        b.fillStyle = sr() < 0.5 ? '#f4d9d0' : '#fbf3e4';
        b.beginPath(); b.moveTo(x, y + 3); b.arc(x, y + 3, 5, Math.PI * 1.1, Math.PI * 1.9, false); b.closePath(); b.fill();
        b.strokeStyle = 'rgba(150,110,90,0.7)'; b.lineWidth = 1; b.stroke();
      }
      for (i = 0; i < 3; i++) {
        x = rx0(); y = Y0 + 20 + sr() * (YMAX - Y0 - 20);
        b.fillStyle = '#ee8a3c'; b.beginPath();
        for (k = 0; k < 10; k++) { var sa = k / 10 * Math.PI * 2 - Math.PI / 2, srr = k % 2 ? 3 : 8; b.lineTo(x + Math.cos(sa) * srr, y + Math.sin(sa) * srr); }
        b.closePath(); b.fill();
      }
      // mokry piasek tam, dokąd sięgają fale
      b.fillStyle = 'rgba(150,120,70,0.25)'; b.fillRect(X0, Y1 - 28 - SEA_REACH, X1 - X0, SEA_REACH + 28);
    } else if (deco === 'marsh') { // ciemna, mętna woda i wyspy
      b.fillStyle = '#2c3a30'; b.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      for (i = 0; i < 90; i++) { x = rx0(); y = ry0(); b.fillStyle = sr() < 0.5 ? 'rgba(20,30,22,0.5)' : 'rgba(70,90,60,0.35)'; b.beginPath(); b.arc(x, y, 6 + sr() * 18, 0, Math.PI * 2); b.fill(); }
      b.strokeStyle = 'rgba(160,190,150,0.25)'; b.lineWidth = 1.5;
      for (i = 0; i < 40; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x - 9, y); b.quadraticCurveTo(x, y - 3, x + 9, y); b.stroke(); }
      for (i = 0; i < isl.length; i++) {
        var II = isl[i];
        b.fillStyle = '#4a3f2a'; b.beginPath(); b.arc(II.x, II.y, II.r + 7, 0, Math.PI * 2); b.fill();
        b.fillStyle = '#5b7a3c'; b.beginPath(); b.arc(II.x, II.y, II.r, 0, Math.PI * 2); b.fill();
        b.fillStyle = '#6a8a44'; b.beginPath(); b.arc(II.x - II.r * 0.2, II.y - II.r * 0.2, II.r * 0.6, 0, Math.PI * 2); b.fill();
        b.strokeStyle = '#3a5a26'; b.lineWidth = 2;
        for (k = 0; k < 10; k++) { var ra = sr() * Math.PI * 2, rx2 = II.x + Math.cos(ra) * (II.r + 4), ry2 = II.y + Math.sin(ra) * (II.r + 4); b.beginPath(); b.moveTo(rx2, ry2); b.lineTo(rx2 - 2, ry2 - 13); b.moveTo(rx2 + 3, ry2); b.lineTo(rx2 + 4, ry2 - 10); b.stroke(); b.fillStyle = '#5a3a1e'; b.fillRect(rx2 - 3.5, ry2 - 17, 3, 6); }
      }
    } else if (deco === 'hive') { // ciemna woda, jedna wyspa, na niej popękane plastry i rozlany miód
      b.fillStyle = '#22343c'; b.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      for (i = 0; i < 90; i++) { x = rx0(); y = ry0(); b.fillStyle = sr() < 0.5 ? 'rgba(12,22,30,0.5)' : 'rgba(80,115,125,0.25)'; b.beginPath(); b.arc(x, y, 6 + sr() * 20, 0, Math.PI * 2); b.fill(); }
      [[11, '#17242a'], [6, '#4e4632'], [0, '#6d6a46'], [-10, '#7d7850']].forEach(function (q) { b.fillStyle = q[1]; isl.forEach(function (I) { b.beginPath(); b.arc(I.x, I.y, I.r + q[0], 0, Math.PI * 2); b.fill(); }); });
      b.save(); b.beginPath(); isl.forEach(function (I) { b.moveTo(I.x + I.r - 6, I.y); b.arc(I.x, I.y, I.r - 6, 0, Math.PI * 2); }); b.clip();
      var HC = isl[4]; // plastry miodu wtopione w ziemię, część pusta, część z miodem
      for (y = -9; y <= 9; y++) for (x = -10; x <= 10; x++) { var cx = HC.x + 24 + x * 24 + (y & 1) * 12, cy = HC.y - 10 + y * 20.8, hd = Math.sqrt(dist2(cx, cy, HC.x + 24, HC.y - 10)) / 190 + sr() * 0.5; if (hd > 0.95) continue; b.beginPath(); for (k = 0; k < 6; k++) b.lineTo(cx + Math.cos(k * Math.PI / 3 + Math.PI / 6) * 13, cy + Math.sin(k * Math.PI / 3 + Math.PI / 6) * 13); b.closePath(); b.fillStyle = sr() < 0.25 ? '#c8861e' : sr() < 0.5 ? '#8a6a34' : '#5e4a28'; b.fill(); b.strokeStyle = '#3a2a12'; b.lineWidth = 2.4; b.stroke(); }
      for (i = 0; i < 60; i++) { x = X0 + sr() * (X1 - X0); y = Y0 + sr() * (Y1 - Y0); b.fillStyle = sr() < 0.5 ? 'rgba(40,36,20,0.5)' : 'rgba(150,150,95,0.4)'; b.beginPath(); b.arc(x, y, 2 + sr() * 5, 0, Math.PI * 2); b.fill(); }
      onB(b, HC.x - 98, HC.y + 40, 1, function () { ctx.rotate(-0.4); shape([-24, 0, -8, -13, 16, -9, 30, 2, 12, 9, -10, 9], '#4a3a4e', '#1c1420', 2); for (var i = 0; i < 4; i++) ln2(-14 + i * 11, -9, -10 + i * 11, 8, '#1c1420', 1.6); for (i = 0; i < 3; i++) ln2(-8 + i * 12, 8, -14 + i * 13, 20, '#2c2230', 2.6); }); // pusty pancerz
      onB(b, HC.x + 178, HC.y - 40, 1, function () { ctx.rotate(0.5); for (var i = -1; i <= 1; i += 2) { ellipsePath(0, i * 8, 28, 8); ctx.fillStyle = 'rgba(210,235,240,0.5)'; ctx.fill(); ctx.strokeStyle = 'rgba(60,80,90,0.8)'; ctx.lineWidth = 1.5; ctx.stroke(); } }); // skrzydło
      b.restore();
    } else if (deco === 'ruins') { // kamienna posadzka, pęknięcia i porozrzucane skarby
      for (y = Y0; y < Y1; y += 26) for (x = X0 + ((y - Y0) / 26 % 2) * 20; x < X1; x += 40) {
        var rv = Math.floor(sr() * 14);
        b.fillStyle = 'rgb(' + (64 + rv) + ',' + (59 + rv) + ',' + (52 + rv) + ')'; b.fillRect(Math.max(X0, x - 20), y, 40, Math.min(26, Y1 - y));
        b.strokeStyle = 'rgba(20,18,14,0.6)'; b.lineWidth = 1.5; b.strokeRect(Math.max(X0, x - 20), y, 40, Math.min(26, Y1 - y));
      }
      b.strokeStyle = 'rgba(20,18,14,0.7)'; b.lineWidth = 1.5;
      for (i = 0; i < 20; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x, y); for (k = 0; k < 3; k++) { x += (sr() - 0.5) * 30; y += (sr() - 0.5) * 20; b.lineTo(x, y); } b.stroke(); }
      for (i = 0; i < 14; i++) { // kupki złotych monet
        x = ENTRY + sr() * (X1 - ENTRY - 20); y = Y0 + 15 + sr() * (Y1 - Y0 - 30);
        for (k = 0; k < 7; k++) { b.fillStyle = k % 2 ? '#e8b830' : '#f7d04a'; b.beginPath(); b.arc(x + (sr() - 0.5) * 16, y + (sr() - 0.5) * 8, 3.5, 0, Math.PI * 2); b.fill(); b.strokeStyle = '#8a6a10'; b.lineWidth = 0.8; b.stroke(); }
      }
      for (i = 0; i < 6; i++) { // klejnoty i puchary
        x = ENTRY + sr() * (X1 - ENTRY - 20); y = Y0 + 15 + sr() * (Y1 - Y0 - 30);
        if (i % 2) { b.fillStyle = ['#e0303a', '#30a0e0', '#40c060'][i % 3]; b.beginPath(); b.moveTo(x, y - 5); b.lineTo(x + 4, y); b.lineTo(x, y + 5); b.lineTo(x - 4, y); b.closePath(); b.fill(); }
        else { b.fillStyle = '#d4a52a'; b.fillRect(x - 1.5, y - 2, 3, 8); b.fillRect(x - 5, y + 5, 10, 2.5); b.beginPath(); b.arc(x, y - 4, 5, 0, Math.PI, false); b.fill(); }
      }
      for (i = 0; i < 18; i++) { x = rx0(); y = ry0(); b.fillStyle = '#4e4840'; b.beginPath(); b.arc(x, y, 2 + sr() * 4, 0, Math.PI * 2); b.fill(); } // gruz
    } else if (deco === 'cave') { // jaskinia: skalna podłoga, góry złota, klejnoty i kości
      for (i = 0; i < 50; i++) { x = rx0(); y = ry0(); b.fillStyle = sr() < 0.5 ? 'rgba(50,38,28,0.4)' : 'rgba(140,116,92,0.3)'; b.save(); b.translate(x, y); b.scale(16 + sr() * 34, 8 + sr() * 14); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fill(); }
      b.strokeStyle = 'rgba(40,28,20,0.7)'; b.lineWidth = 1.5;
      for (i = 0; i < 24; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x, y); for (k = 0; k < 3; k++) { x += (sr() - 0.5) * 34; y += (sr() - 0.5) * 20; b.lineTo(x, y); } b.stroke(); }
      for (i = 0; i < 13; i++) { // stosy złota: większe przy ścianach
        var wall = i < 9;
        x = ENTRY + sr() * (X1 - ENTRY - 40); y = wall ? (i % 2 ? Y1 - 14 - sr() * 14 : Y0 + 16 + sr() * 12) : Y0 + 80 + sr() * (Y1 - Y0 - 160);
        var gw = wall ? 46 + sr() * 30 : 18 + sr() * 10, gn = wall ? 90 : 26;
        b.save(); b.translate(x, y + 4); b.scale(gw, gw * 0.4); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = 'rgba(120,80,10,0.6)'; b.fill();
        for (k = 0; k < gn; k++) { var gq = k / gn, gx = x + (sr() - 0.5) * 2 * gw * (1 - gq * 0.75), gy = y + 6 - gq * gw * 0.5 + (sr() - 0.5) * 6; b.fillStyle = k % 3 ? '#f2c63a' : '#ffe68a'; b.beginPath(); b.arc(gx, gy, 3.4, 0, Math.PI * 2); b.fill(); b.strokeStyle = '#8a6410'; b.lineWidth = 0.8; b.stroke(); }
        b.fillStyle = ['#e0303a', '#30a0e0', '#40c060'][i % 3]; b.beginPath(); b.moveTo(x, y - 9); b.lineTo(x + 6, y - 2); b.lineTo(x, y + 5); b.lineTo(x - 6, y - 2); b.closePath(); b.fill(); b.strokeStyle = '#fff'; b.lineWidth = 0.8; b.stroke();
      }
    } else if (deco === 'under') { // podziemia: popękana posadzka, magiczny krąg i kryształy pod ścianami
      for (y = Y0; y < Y1; y += 36) for (x = X0 - (Math.round((y - Y0) / 36) % 2) * 30; x < X1; x += 60) { var uv = Math.floor(sr() * 16); b.fillStyle = sr() < 0.14 ? 'rgba(20,16,30,0.35)' : 'rgb(' + (74 + uv) + ',' + (68 + uv) + ',' + (88 + uv) + ')'; b.fillRect(Math.max(X0, x) + 1, y + 1, Math.min(x + 60, X1) - Math.max(X0, x) - 2, Math.min(34, Y1 - y - 1)); }
      b.strokeStyle = 'rgba(24,18,36,0.7)'; b.lineWidth = 1.6;
      for (i = 0; i < 22; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x, y); for (k = 0; k < 4; k++) { x += (sr() - 0.5) * 40; y += (sr() - 0.5) * 24; b.lineTo(x, y); } b.stroke(); }
      b.strokeStyle = 'rgba(176,106,255,0.5)'; b.lineWidth = 4; b.save(); b.translate((X0 + X1) / 2, (Y0 + Y1) / 2); b.scale(1, 0.62); b.beginPath(); b.arc(0, 0, 150, 0, Math.PI * 2); b.moveTo(126, 0); b.arc(0, 0, 126, 0, Math.PI * 2); for (k = 0; k < 8; k++) { var ua = k * Math.PI * 3 / 4; if (k) b.lineTo(Math.cos(ua) * 126, Math.sin(ua) * 126); else b.moveTo(126, 0); } b.closePath(); b.stroke(); b.restore();
      for (i = 0; i < 26; i++) crag(b, rx0(), ry0(), 3 + sr() * 4, sr(), ROCK_PAL.under, true);
    } else if (deco === 'savanna') paintSavannaDeco(b, rx0, ry0, sr);
    else if (deco === 'desert') paintDesertDeco(b, L, rx0, ry0, sr, X0, X1, Y0, Y1);
    else if (deco === 'canyon') paintCanyonDeco(b, rx0, ry0, sr);
    else if (deco === 'shroom' || deco === 'birch' || deco === 'berrywood') paintWoodDeco(b, deco, rx0, ry0, sr);
    else if (deco === 'snow' || deco === 'icefield') paintSnowDeco(b, deco === 'icefield', rx0, ry0, sr);
    else { // trawa
      b.strokeStyle = deco === 'golden' ? 'rgba(130,110,20,0.55)' : 'rgba(30,70,25,0.5)'; b.lineWidth = 1.5;
      for (i = 0; i < 240; i++) {
        x = rx0(); y = ry0();
        b.beginPath(); b.moveTo(x - 3, y - 4); b.lineTo(x, y); b.lineTo(x + 3, y - 5); b.stroke();
      }
    }
    var fl = L.camp ? ['#e8dcc0', '#c9b98f'] : (deco === 'golden' ? ['#ffffff', '#ffe066', '#ff99cc', '#b3a6ff', '#ff7a4d', '#ffd34d'] : ['#ffffff', '#ffe066', '#ff99cc', '#b3a6ff']);
    var nfl = { grass: 70, golden: 230, stone: 10, deck: 0, sand: 0, bog: 25 }[deco] || 0;
    if (L.camp) nfl = 25;
    for (i = 0; i < nfl; i++) {
      x = rx0(); y = ry0();
      b.fillStyle = fl[Math.floor(sr() * fl.length)];
      if (deco === 'golden' && i % 3 === 0) { // większe kwiaty z płatkami
        for (k = 0; k < 5; k++) { var pa = k / 5 * Math.PI * 2; b.beginPath(); b.arc(x + Math.cos(pa) * 3, y + Math.sin(pa) * 3, 2.2, 0, Math.PI * 2); b.fill(); }
        b.fillStyle = '#e0a020'; b.beginPath(); b.arc(x, y, 1.8, 0, Math.PI * 2); b.fill();
      } else { b.beginPath(); b.arc(x, y, 2.2, 0, Math.PI * 2); b.fill(); }
    }
    if ((L.trees || 0) >= 5) { // liście w lesie
      for (i = 0; i < 60; i++) {
        x = rx0(); y = ry0();
        b.fillStyle = sr() < 0.5 ? 'rgba(160,120,40,0.6)' : 'rgba(60,110,40,0.7)';
        b.save(); b.translate(x, y); b.rotate(sr() * 3); b.fillRect(-3, -1.5, 6, 3); b.restore();
      }
    }
    if (deco === 'battle') { // zdeptane pole: błoto, połamane włócznie i tarcze
      for (i = 0; i < 14; i++) { x = rx0(); y = ry0(); b.save(); b.translate(x, y); b.scale(30 + sr() * 40, 12 + sr() * 14); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = 'rgba(110,80,45,0.35)'; b.fill(); }
      for (i = 0; i < 10; i++) { x = rx0(); y = ry0(); var sa2 = sr() * 3; b.strokeStyle = '#6b4423'; b.lineWidth = 2.5; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(sa2) * 22, y + Math.sin(sa2) * 22); b.stroke(); }
      for (i = 0; i < 4; i++) { x = rx0(); y = ry0(); b.fillStyle = '#a8241c'; b.fillRect(x - 7, y - 9, 14, 18); b.strokeStyle = '#e0b23a'; b.lineWidth = 1.5; b.strokeRect(x - 7, y - 9, 14, 18); }
    }
    if (L.hamlet) { // plac ze studnią i ścieżki do chatek
      b.strokeStyle = 'rgba(190,155,100,0.8)'; b.lineWidth = 22; b.lineCap = 'round';
      for (i = 0; i < obs.length; i++) if (obs[i].kind === 'cottage') { b.beginPath(); b.moveTo(X0 + 470, (Y0 + Y1) / 2 + 6); b.quadraticCurveTo(obs[i].x - 10, (Y0 + Y1) / 2, obs[i].x - 10, obs[i].y + 34); b.stroke(); }
      b.beginPath(); b.moveTo(X0, (Y0 + Y1) / 2 + 6); b.lineTo(X0 + 470, (Y0 + Y1) / 2 + 6); b.stroke(); b.lineCap = 'butt';
      b.save(); b.translate(X0 + 470, (Y0 + Y1) / 2 + 6); b.scale(76, 44); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = '#c9a878'; b.fill();
    }
    if (L.village) { // ścieżki od łąki do drzwi domów
      b.strokeStyle = 'rgba(160,125,80,0.75)'; b.lineWidth = 20; b.lineCap = 'round';
      for (i = 0; i < obs.length; i++) if (obs[i].kind === 'house') { b.beginPath(); b.moveTo(X0 + 100, (Y0 + Y1) / 2); b.quadraticCurveTo(obs[i].x - 60, (Y0 + Y1) / 2, obs[i].x, obs[i].y + obs[i].h / 2 + 12); b.stroke(); }
      b.lineCap = 'butt';
    }
    if (L.ruinCastle) { // resztki kamiennej posadzki w trawie
      for (i = 0; i < 9; i++) {
        var fx0 = X0 + 60 + sr() * (X1 - X0 - 160), fy0 = Y0 + 30 + sr() * (Y1 - Y0 - 90);
        for (k = 0; k < 8; k++) { var fv = Math.floor(sr() * 18); b.fillStyle = 'rgb(' + (140 + fv) + ',' + (134 + fv) + ',' + (118 + fv) + ')'; b.fillRect(fx0 + (k % 4) * 24 + sr() * 4, fy0 + Math.floor(k / 4) * 18, 22, 16); }
      }
      for (i = 0; i < 30; i++) { x = rx0(); y = ry0(); b.fillStyle = sr() < 0.5 ? '#8f8b82' : '#6a675f'; b.beginPath(); b.arc(x, y, 2 + sr() * 4, 0, Math.PI * 2); b.fill(); }
    }
    for (i = 0; i < pl.length; i++) { // sadzawki: błotny brzeg, woda, liście grzybieni (jadowita: zielona)
      var P0 = pl[i];
      if (P0.lake) { if (P0.ice) paintIceLake(b, P0, sr); else paintLake(b, P0, sr); continue; }
      b.save(); b.translate(P0.x, P0.y); b.scale(P0.rx + 7, P0.ry + 6); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = '#5a4a30'; b.fill();
      b.save(); b.translate(P0.x, P0.y); b.scale(P0.rx, P0.ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = P0.poison ? '#6a9a1e' : '#3f7a8a'; b.fill();
      b.save(); b.translate(P0.x - P0.rx * 0.2, P0.y - P0.ry * 0.25); b.scale(P0.rx * 0.6, P0.ry * 0.45); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = P0.poison ? 'rgba(190,255,90,0.35)' : 'rgba(140,200,220,0.35)'; b.fill();
      if (P0.poison) { b.fillStyle = 'rgba(120,40,140,0.35)'; for (k = 0; k < 5; k++) { b.beginPath(); b.arc(P0.x + (sr() - 0.5) * P0.rx, P0.y + (sr() - 0.5) * P0.ry, 4 + sr() * 5, 0, Math.PI * 2); b.fill(); } }
      else for (k = 0; k < 3; k++) { var lx3 = P0.x + (sr() - 0.5) * P0.rx * 1.2, ly3 = P0.y + (sr() - 0.5) * P0.ry; b.fillStyle = '#4f8a3a'; b.beginPath(); b.moveTo(lx3, ly3); b.arc(lx3, ly3, 6, 0.4, Math.PI * 2 - 0.2, false); b.closePath(); b.fill(); }
    }
    for (i = 0; i < sl.length; i++) if (sl[i].kind === 'dune') paintDune(b, sl[i], sr, L.ice, L.red); // wydmy na pustyni, zaspy na północy
    for (i = 0; i < sl.length; i++) { // kamyki (spowalniają)
      var z = sl[i];
      if (z.kind !== 'rubble') continue;
      b.fillStyle = 'rgba(90,86,78,0.35)'; b.beginPath(); b.arc(z.x, z.y, z.r, 0, Math.PI * 2); b.fill();
      for (k = 0; k < 26; k++) {
        var ka = sr() * Math.PI * 2, kd = Math.sqrt(sr()) * (z.r - 4);
        var kx = z.x + Math.cos(ka) * kd, ky = z.y + Math.sin(ka) * kd, ks = 2.5 + sr() * 3.5;
        crag(b, kx, ky, ks * 1.15, sr(), L.canyon ? ROCK_PAL.red : ROCK_PAL.grey, true);
      }
    }
    if (cs) { // dziedziniec zamku wyłożony kamiennymi płytami i droga do bramy
      for (y = Y0; y < cs.y0; y += 22) {
        for (x = X0 + ((y - Y0) / 22 % 2) * 17; x < X1; x += 34) {
          var pv = Math.floor(sr() * 14);
          b.fillStyle = 'rgb(' + (150 + pv) + ',' + (142 + pv) + ',' + (124 + pv) + ')';
          b.fillRect(Math.max(X0, x - 17), y, Math.min(34, X1 - x + 17), Math.min(22, cs.y0 - y));
          b.strokeStyle = 'rgba(80,72,60,0.6)'; b.lineWidth = 1.5; b.strokeRect(Math.max(X0, x - 17), y, Math.min(34, X1 - x + 17), Math.min(22, cs.y0 - y));
        }
      }
      b.fillStyle = 'rgba(140,105,60,0.55)'; // ubita droga do bramy
      b.beginPath(); b.moveTo(W / 2 - 34, cs.y1); b.lineTo(W / 2 + 34, cs.y1); b.lineTo(W / 2 + 70, Y1); b.lineTo(W / 2 - 70, Y1); b.closePath(); b.fill();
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
    // --- brzeg areny
    var dark = (L.trees || 0) >= 5 ? 0.8 : 1;
    function btree(tx, ty, tr) {
      b.fillStyle = 'rgb(' + Math.floor(27 * dark) + ',' + Math.floor(51 * dark) + ',' + Math.floor(21 * dark) + ')';
      b.beginPath(); b.arc(tx, ty, tr, 0, Math.PI * 2); b.fill();
      var dry = deco === 'savanna';
      if (dry) { b.fillStyle = '#4c4d20'; b.beginPath(); b.arc(tx, ty, tr, 0, Math.PI * 2); b.fill(); } // wyschnięte zarośla
      b.fillStyle = dry ? '#77782f' : '#2f5a24'; b.beginPath(); b.arc(tx - tr * 0.25, ty - tr * 0.25, tr * 0.7, 0, Math.PI * 2); b.fill();
      b.fillStyle = dry ? '#9a9640' : '#3f7230'; b.beginPath(); b.arc(tx - tr * 0.4, ty - tr * 0.4, tr * 0.35, 0, Math.PI * 2); b.fill();
      if (deco === 'golden' && sr() < 0.7) { b.fillStyle = sr() < 0.5 ? '#e8452c' : '#f2a62a'; b.beginPath(); b.arc(tx + tr * 0.2, ty + tr * 0.1, 3, 0, Math.PI * 2); b.fill(); }
    }
    function brock(tx, ty, tr) {
      crag(b, tx, ty, tr * 1.1, tx * 0.013 + ty * 0.007, ROCK_PAL.grey);
    }
    if (L.border === 'sea') { paintShips(b, sr, G);
    } else if (L.border === 'ruins') { // podziemie: grube kamienne mury
      b.fillStyle = '#1e1b18'; b.fillRect(0, 0, W, Y0); b.fillRect(0, Y1, W, H - Y1); b.fillRect(0, 0, X0, H); b.fillRect(X1, 0, W - X1, H);
      for (y = 0; y < H; y += 20) for (x = (y / 20 % 2) * 24; x < W; x += 48) {
        if (x > X0 - 40 && x < X1 && y > Y0 - 10 && y < Y1) continue;
        b.fillStyle = 'rgb(' + (40 + Math.floor(sr() * 14)) + ',36,' + (L.under ? 52 : 32) + ')'; b.fillRect(x + 1, y + 1, 46, 18);
      }
      if (L.under) { // głazy i kryształy przy ścianach
        for (x = 10; x < W + 20; x += 34) { crag(b, x, Y0 - 10 + sr() * 8, 18 + sr() * 8, sr(), ROCK_PAL.under); crag(b, x + 14, H - 6 + sr() * 6, 17 + sr() * 7, sr(), ROCK_PAL.under); }
        for (y = Y0 + 10; y < H; y += 34) { crag(b, 8 + sr() * 8, y, 18 + sr() * 7, sr(), ROCK_PAL.under); crag(b, W - 8 - sr() * 8, y, 18 + sr() * 7, sr(), ROCK_PAL.under); }
        var keepC = ctx; ctx = b; L.crystals.forEach(function (c) { for (var ck = -1; ck <= 1; ck++) { ctx.save(); ctx.translate(c[0] + ck * 10, c[1]); ctx.rotate(ck * 0.4); drawGem(0, -10 + Math.abs(ck) * 5, ck ? 13 : 19, ck > 0 ? '#7a5aff' : '#b06aff'); ctx.restore(); } }); ctx = keepC;
      }
    } else if (L.border === 'desert' || L.border === 'canyon') { paintDesertBorder(b, sr, L.border === 'canyon', L.red);
    } else if (L.border === 'snowtrees' || L.border === 'snowrocks') { paintSnowBorder(b, sr, L.border === 'snowtrees', X0, X1, Y0, Y1);
    } else if (L.border === 'rocks') {
      for (x = 10; x < W + 20; x += 28) { brock(x, Y0 - 8 + sr() * 6, 18 + sr() * 7); brock(x + 12, H - 4 + sr() * 6, 16 + sr() * 6); }
      for (y = Y0; y < H; y += 28) { brock(6 + sr() * 8, y, 18 + sr() * 7); brock(W - 6 - sr() * 8, y, 18 + sr() * 7); }
    } else if (L.border === 'shrooms' || L.border === 'birches') { paintWoodBorder(b, sr, L.border === 'birches', X0, X1, Y0, Y1);
    } else if (L.border === 'coast') {
      b.fillStyle = '#2a6aa3'; b.fillRect(0, Y1, W, H - Y1); // morze pod plażą
      for (x = 10; x < W + 20; x += 30) { b.fillStyle = '#b9a36a'; b.beginPath(); b.arc(x, Y0 - 6 + sr() * 6, 20 + sr() * 6, 0, Math.PI * 2); b.fill(); }
      b.strokeStyle = '#6f8a3a'; b.lineWidth = 2;
      for (x = 8; x < W; x += 9) { y = Y0 - 4 - sr() * 14; b.beginPath(); b.moveTo(x, y + 10); b.lineTo(x + (sr() - 0.5) * 6, y - 4); b.stroke(); }
      for (y = Y0; y < Y1; y += 28) { brock(6 + sr() * 8, y, 17 + sr() * 6); brock(W - 6 - sr() * 8, y, 17 + sr() * 6); }
    } else {
      for (x = 10; x < W + 20; x += 30) { btree(x, Y0 - 6 + sr() * 6, 20 + sr() * 6); btree(x + 12, H - 6 + sr() * 6, 18 + sr() * 6); }
      for (y = Y0; y < H; y += 30) { btree(8 + sr() * 8, y, 20 + sr() * 6); btree(W - 8 - sr() * 8, y, 20 + sr() * 6); }
    }
  }

  // ---------------------------------------------------------------------------
  // Pustynia: gekony z siatkami, węże w złotych zbrojach, krokodyle z partyzanami, żółwie z katapultami
  // ---------------------------------------------------------------------------
  var DESERT_FOE = { gecko: 1, snake: 1, snakebow: 1, croc: 1, catapult: 1 };
  var GOLD = '#e0b23a', GOLD_D = '#7a5a10', GOLD_L = '#f7dc8a';

  // Ręce wroga od barków do łapek (hs: dwa punkty), w kolorze skóry
  function foeArms(x, by, r, face, hs, col, dark, hand) {
    var px = -Math.sin(face), py = Math.cos(face), sides = [], i;
    for (i = 0; i < hs.length; i++) sides.push((hs[i][0] - x) * px + (hs[i][1] - by) * py >= 0 ? 1 : -1);
    if (hs.length === 2 && sides[0] === sides[1]) sides[1] = -sides[0];
    for (i = 0; i < hs.length; i++) {
      var sx = x + px * sides[i] * r * 0.72, sy = by + py * sides[i] * r * 0.45 - r * 0.05;
      ctx.lineCap = 'round';
      ctx.strokeStyle = dark; ctx.lineWidth = r * 0.34;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hs[i][0], hs[i][1]); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = r * 0.23;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hs[i][0], hs[i][1]); ctx.stroke();
      ctx.lineCap = 'butt';
      circle(hs[i][0], hs[i][1], r * 0.17, hand || col, dark, 1);
    }
  }
  function foeAt(x, by, a, d) { return [x + Math.cos(a) * d, by + Math.sin(a) * d]; }

  // Zwinięta siatka (gekon trzyma ją w łapce) albo rozłożona w locie (pocisk)
  function drawNet(x, y, rad, rot, open) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (!open) {
      circle(0, 0, rad, '#b89a62', '#5a4220', 1.2);
      ctx.strokeStyle = '#6b5230'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-rad, 0); ctx.lineTo(rad, 0); ctx.moveTo(0, -rad); ctx.lineTo(0, rad);
      ctx.moveTo(-rad * 0.7, -rad * 0.7); ctx.lineTo(rad * 0.7, rad * 0.7); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fillStyle = 'rgba(200,170,110,0.25)'; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 1.1;
      for (var k = -rad; k <= rad; k += rad / 3) {
        ctx.beginPath(); ctx.moveTo(k - rad, -rad); ctx.lineTo(k + rad, rad); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(k + rad, -rad); ctx.lineTo(k - rad, rad); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      for (var w = 0; w < 4; w++) { var wa = w * Math.PI / 2 + 0.4; circle(Math.cos(wa) * rad, Math.sin(wa) * rad, 2, '#6e6a62'); } // ciężarki
    }
    ctx.restore();
  }
  // Bohater złapany w siatkę gekona
  function drawNetOn(p) {
    var a = Math.min(1, p.netT / 0.4);
    ctx.globalAlpha = a;
    drawNet(p.x, p.y - 4, p.r + 7, time * 0.5, true);
    ctx.globalAlpha = 1;
  }

  // Partyzana krokodyla: długie drzewce, grot jak liść i dwa boczne wąsy
  function drawPartisan(x, y, ang, r) {
    var c = Math.cos(ang), s = Math.sin(ang), len = r + 50, back = r * 0.7;
    drawPole(x - c * back, y - s * back, x + c * len, y + s * len, 3.5);
    var tx = x + c * len, ty = y + s * len;
    ctx.beginPath(); // grot
    ctx.moveTo(tx + c * 22, ty + s * 22);
    ctx.quadraticCurveTo(tx + c * 8 - s * 7, ty + s * 8 + c * 7, tx, ty);
    ctx.quadraticCurveTo(tx + c * 8 + s * 7, ty + s * 8 - c * 7, tx + c * 22, ty + s * 22);
    ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1; // grań grotu
    ctx.beginPath(); ctx.moveTo(tx + c * 2, ty + s * 2); ctx.lineTo(tx + c * 20, ty + s * 20); ctx.stroke();
    ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; // boczne wąsy
    for (var k = -1; k <= 1; k += 2) {
      ctx.beginPath(); ctx.moveTo(tx - c * 1, ty - s * 1);
      ctx.quadraticCurveTo(tx - s * k * 9, ty + c * k * 9, tx - s * k * 8 + c * 6, ty + c * k * 8 + s * 6); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    circle(tx - c * 3, ty - s * 3, 2.5, GOLD, GOLD_D, 1);
  }
  function crocWeaponAngle(e) {
    var f = e.face;
    if (e.mode === 'wind') return f - 1.5 - 0.5 * (1 - e.modeT / 0.85);
    if (e.mode === 'strike') return f - HALB_ARC / 2 + HALB_ARC * (1 - e.modeT / 0.3);
    return f + 0.55;
  }
  // Okrągła złota tarcza węża ze słońcem
  function drawSnakeShield(sx, sy, rad, fl) {
    circle(sx, sy, rad, fl ? '#fff' : GOLD, GOLD_D, 2);
    circle(sx, sy, rad * 0.62, fl ? '#fff' : '#c0392b', '#7a1a10', 1.2);
    ctx.strokeStyle = GOLD_L; ctx.lineWidth = 1.2;
    for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * rad * 0.66, sy + Math.sin(a) * rad * 0.66); ctx.lineTo(sx + Math.cos(a) * rad * 0.9, sy + Math.sin(a) * rad * 0.9); ctx.stroke(); }
    circle(sx, sy, rad * 0.25, GOLD_L);
  }

  function drawDesertFoe(e) {
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    if (e.type === 'catapult') { drawCatapult(e, x, y, r, fl); }
    else {
      shadow(x, y + r - 2, r);
      var by = y - Math.abs(Math.sin(e.t * (e.type === 'gecko' ? 16 : 8))) * 2;
      if (e.mode === 'wind' && e.type === 'croc') x += rand(-1.2, 1.2);
      if (e.type === 'gecko') drawGecko(e, x, by, r, fl);
      else if (e.type === 'croc') drawCroc(e, x, by, r, fl);
      else drawSnake(e, x, by, r, fl);
    }
    ctx.globalAlpha = 1;
    enemyHpBar(e, e.x, e.y + r + 2);
  }

  // Gekon: zielona jaszczurka w żółte kropki, wielkie oczy, kręcony ogon; rzuca siatką, potem gryzie
  function drawGecko(e, x, by, r, fl) {
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.3, k;
    var skin = fl ? '#fff' : '#7cc444', dark = '#3f7a22', spot = '#e9e36a';
    var tail = function () {
      var sw = Math.sin(e.t * 7) * 0.5, bx = x - fx * r * 0.7, byy = by + r * 0.35 - fy * r * 0.3;
      var a = Math.atan2(-fy, -fx) + sw;
      ctx.lineCap = 'round'; ctx.strokeStyle = dark; ctx.lineWidth = r * 0.45;
      ctx.beginPath(); ctx.moveTo(bx, byy);
      ctx.quadraticCurveTo(bx + Math.cos(a) * r * 1.1, byy + Math.sin(a) * r * 0.8, bx + Math.cos(a + 1.2) * r * 1.3, byy + Math.sin(a + 1.2) * r * 0.9);
      ctx.stroke(); ctx.strokeStyle = skin; ctx.lineWidth = r * 0.28; ctx.stroke(); ctx.lineCap = 'butt';
    };
    var net = function () {
      if (!e.hasSpear) return;
      var wind = e.mode === 'wind', k2 = wind ? 1 - e.modeT / 0.4 : 0;
      var na = wind ? e.face + Math.PI - k2 * 0.6 : e.face + 0.9, nd = wind ? r * 0.9 : r * 1.0;
      var np = foeAt(x, by - (wind ? r * 0.5 : 0), na, nd);
      drawNet(np[0], np[1], r * 0.5, e.t, false);
    };
    if (!away) tail();
    var st = Math.sin(e.t * 16) * 2;
    for (k = 0; k < 4; k++) { // cztery łapki rozczapierzone
      var la = e.face + [0.8, -0.8, 2.3, -2.3][k], lx = x + Math.cos(la) * r * 0.9, ly = by + r * 0.35 + Math.sin(la) * r * 0.55 + (k % 2 ? st : -st);
      circle(lx, ly, r * 0.24, skin, dark, 1.2);
    }
    if (away) net();
    ellipsePath(x, by + r * 0.25, r * 0.85, r * 0.72); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke();
    if (!fl) { circle(x - r * 0.35, by + r * 0.1, r * 0.13, spot); circle(x + r * 0.3, by + r * 0.45, r * 0.12, spot); circle(x + r * 0.1, by - r * 0.1, r * 0.1, spot); }
    if (away) tail();
    // głowa
    var hx = x + fx * r * 0.45, hy = by - r * 0.45 + fy * r * 0.25;
    circle(hx, hy, r * 0.62, skin, dark, 1.6);
    if (!away) {
      for (k = -1; k <= 1; k += 2) { // wielkie oczy po bokach głowy
        var ex = hx + fx * r * 0.15 + k * r * 0.38, ey = hy - r * 0.08 + fy * r * 0.1;
        circle(ex, ey, r * 0.26, '#f2d23a', dark, 1);
        ctx.fillStyle = '#141414'; ellipsePath(ex + fx * 0.8, ey, r * 0.07, r * 0.2); ctx.fill();
      }
      if (e.mode === 'walk' && !e.hasSpear) { // gryzie: otwarty pyszczek
        ctx.fillStyle = '#c0392b'; ellipsePath(hx + fx * r * 0.35, hy + r * 0.3, r * 0.22, r * 0.12); ctx.fill();
      }
    }
    if (!away) net();
  }

  // Wąż w złotej zbroi: zwinięty ogon, wyprostowany tułów w złotym napierśniku, hełm z grzebieniem;
  // szabla i tarcza (snake) albo łuk (snakebow)
  function drawSnake(e, x, by, r, fl) {
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.3, k;
    var skin = fl ? '#fff' : '#5aa23e', dark = '#2a5a1c', belly = fl ? '#fff' : '#e9e07a';
    var bow = e.type === 'snakebow', f = e.face;
    // zwoje ogona na ziemi
    ctx.lineCap = 'round';
    ellipsePath(x, by + r * 0.55, r * 0.95, r * 0.5); ctx.strokeStyle = dark; ctx.lineWidth = r * 0.55; ctx.stroke();
    ellipsePath(x, by + r * 0.55, r * 0.95, r * 0.5); ctx.strokeStyle = skin; ctx.lineWidth = r * 0.4; ctx.stroke();
    if (!fl) for (k = 0; k < 7; k++) { // łuski w paski
      var ka = k / 7 * Math.PI * 2 + e.t * 0.6;
      circle(x + Math.cos(ka) * r * 0.95, by + r * 0.55 + Math.sin(ka) * r * 0.5, r * 0.1, '#3f7a2a');
    }
    var tx = x - fx * r * 0.9 + Math.sin(e.t * 5) * 2, ty = by + r * 0.75; // koniuszek ogona z grzechotką
    ctx.strokeStyle = skin; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.moveTo(x - fx * r * 0.6, by + r * 0.8); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.lineCap = 'butt';
    // broń i ręce
    var ang, hs;
    if (bow) {
      var bowA = (e.mode === 'wind' || e.mode === 'throw') ? f : f + 0.9;
      hs = [foeAt(x, by, bowA, r + 2), e.mode === 'wind' ? foeAt(x, by, f, r * 0.55 - (1 - e.modeT / 0.6) * 6) : foeAt(x, by, f - 1.3, r * 0.85)];
    } else {
      ang = e.mode === 'wind' ? f - 1.7 : (e.mode === 'strike' ? f - 1.7 + 3.4 * (1 - e.modeT / 0.18) : f + 1.0);
      hs = [foeAt(x, by, ang, r * 0.8), foeAt(x, by, f - 1.25, r * 0.9)];
    }
    var weapon = function () {
      if (bow) {
        if (e.mode === 'wind') drawHyBow(x, by, f, r, 1 - e.modeT / 0.6, true);
        else drawHyBow(x, by, e.mode === 'throw' ? f : f + 0.9, r, 0, false);
      } else {
        if (e.mode === 'strike') {
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, r + 32, f - 0.95, ang, false); ctx.closePath(); ctx.fill();
        }
        drawHyBlade(x, by, ang, r);
      }
      foeArms(x, by, r, f, hs, skin, dark);
    };
    var shield = function () {
      if (bow) return;
      var sp = hs[1], blk = (e.blockFx || 0) > 0 || e.blockT > 0;
      drawSnakeShield(sp[0] + fx * 2, sp[1] + fy * 2, r * (blk ? 0.62 : 0.55), fl);
    };
    var shieldBack = Math.sin(f - 1.25) < -0.1;
    if (away) { weapon(); if (!shieldBack) shield(); }
    else if (shieldBack) shield();
    // tułów w złotym napierśniku
    circle(x, by - r * 0.05, r * 0.68, fl ? '#fff' : GOLD, GOLD_D, 2);
    if (!fl && !away) {
      ellipsePath(x + fx * 2, by + r * 0.05, r * 0.32, r * 0.42); ctx.fillStyle = belly; ctx.fill(); // brzuch w łuskach
      ctx.strokeStyle = GOLD_D; ctx.lineWidth = 1; for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - r * 0.45, by - r * 0.25 + k * r * 0.22); ctx.lineTo(x + r * 0.45, by - r * 0.25 + k * r * 0.22); ctx.stroke(); }
      circle(x - r * 0.3, by - r * 0.3, r * 0.1, 'rgba(255,255,255,0.65)');
    }
    for (k = -1; k <= 1; k += 2) circle(x + k * r * 0.62, by - r * 0.25, r * 0.22, fl ? '#fff' : GOLD, GOLD_D, 1.2); // naramienniki
    if (!away) weapon();
    if (away && shieldBack) shield();
    else if (!away && !shieldBack) shield();
    // głowa w złotym hełmie
    var hx = x + fx * 3, hy = by - r * 0.85 + fy * 2;
    ellipsePath(hx, hy, r * 0.48, r * 0.42); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy - 1, r * 0.5, Math.PI * 1.02, Math.PI * 1.98, false); ctx.closePath();
    ctx.fillStyle = fl ? '#fff' : GOLD; ctx.fill(); ctx.strokeStyle = GOLD_D; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = fl ? '#fff' : '#c0392b'; // grzebień hełmu
    ctx.beginPath(); ctx.moveTo(hx - 2, hy - r * 0.45); ctx.quadraticCurveTo(hx, hy - r * 0.95, hx + 4, hy - r * 0.5); ctx.closePath(); ctx.fill();
    if (!away) {
      for (k = -1; k <= 1; k += 2) { circle(hx + fx * 2 + k * r * 0.2, hy + r * 0.05, r * 0.11, '#f2d23a'); ctx.fillStyle = '#111'; ctx.fillRect(hx + fx * 2 + k * r * 0.2 - 0.6, hy - r * 0.05, 1.2, r * 0.2); }
      if (Math.sin(e.t * 3) > 0.6) { // rozwidlony język
        var lx = hx + fx * r * 0.45, ly = hy + r * 0.3 + fy * r * 0.2;
        ctx.strokeStyle = '#d0303a'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(hx + fx * r * 0.2, hy + r * 0.25); ctx.lineTo(lx, ly); ctx.lineTo(lx + fx * 3 - fy * 2, ly + fy * 3 + fx * 2); ctx.moveTo(lx, ly); ctx.lineTo(lx + fx * 3 + fy * 2, ly + fy * 3 - fx * 2); ctx.stroke();
      }
    }
  }

  // Krokodyl z partyzaną: masywny, długi pysk z zębami, grzebień na grzbiecie, gruby ogon
  function drawCroc(e, x, by, r, fl) {
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.3, k, f = e.face;
    var skin = fl ? '#fff' : '#4f7a3a', dark = '#24401a', belly = fl ? '#fff' : '#c9d48a';
    var ang = crocWeaponAngle(e);
    var hs = [foeAt(x, by, ang, r * 0.8), foeAt(x, by, ang, r * 0.35)];
    var weapon = function () { drawPartisan(x, by, ang, r); foeArms(x, by, r, f, hs, skin, dark); };
    var tail = function () {
      var sw = Math.sin(e.t * 4) * 0.35, a = Math.atan2(-fy, -fx) + sw;
      var bx = x - fx * r * 0.6, byy = by + r * 0.5;
      ctx.beginPath(); ctx.moveTo(bx - fy * r * 0.35, byy + fx * r * 0.2);
      ctx.quadraticCurveTo(bx + Math.cos(a) * r * 0.9, byy + Math.sin(a) * r * 0.6, bx + Math.cos(a) * r * 1.6, byy + Math.sin(a) * r * 0.9);
      ctx.quadraticCurveTo(bx + Math.cos(a) * r * 0.9 + fy * 4, byy + Math.sin(a) * r * 0.6, bx + fy * r * 0.35, byy - fx * r * 0.2);
      ctx.closePath(); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
    };
    if (away) weapon(); else tail();
    var st = Math.sin(e.t * 9) * 2.5; // krótkie łapy
    ctx.fillStyle = dark;
    ellipsePath(x - r * 0.45, by + r - 1 + st, r * 0.3, r * 0.2); ctx.fill();
    ellipsePath(x + r * 0.45, by + r - 1 - st, r * 0.3, r * 0.2); ctx.fill();
    circle(x, by + 3, r - 1, skin, dark, 2.2);
    if (!fl) {
      if (!away) { ellipsePath(x + fx * 2, by + 6, r * 0.55, r * 0.62); ctx.fillStyle = belly; ctx.fill(); ctx.strokeStyle = 'rgba(80,90,40,0.6)'; ctx.lineWidth = 1; for (k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - r * 0.45, by - 4 + k * 6); ctx.lineTo(x + r * 0.45, by - 4 + k * 6); ctx.stroke(); } }
      else for (k = 0; k < 4; k++) circle(x + (k % 2 ? 4 : -4), by - r * 0.4 + k * r * 0.3, r * 0.14, '#36592a', dark, 1); // grzebień na grzbiecie
      ctx.fillStyle = '#8a2a1a'; ctx.fillRect(x - r + 3, by + r * 0.45, 2 * r - 6, r * 0.16); // pas
      circle(x, by + r * 0.53, r * 0.12, GOLD, GOLD_D, 1);
    }
    if (away) tail(); else weapon();
    for (k = -1; k <= 1; k += 2) circle(x + k * (r - 3), by - 2, r * 0.28, fl ? '#fff' : '#8a6a3a', '#3a2a10', 1.5); // skórzane naramienniki
    // głowa: płaska z długim pyskiem w stronę patrzenia
    var hx = x + fx * 4, hy = by - r * 0.7 + fy * 3;
    circle(hx, hy, r * 0.5, skin, dark, 2); // głowa, a na niej pysk
    if (!away) {
      var sx = hx + fx * r * 0.75, sy = hy + r * 0.25 + fy * r * 0.2;
      ctx.lineCap = 'round'; ctx.strokeStyle = dark; ctx.lineWidth = r * 0.62;
      ctx.beginPath(); ctx.moveTo(hx, hy + r * 0.1); ctx.lineTo(sx, sy); ctx.stroke();
      ctx.strokeStyle = skin; ctx.lineWidth = r * 0.5; ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#fff'; // zęby
      for (k = 0; k < 4; k++) {
        var tt = 0.25 + k * 0.22, zx = hx + (sx - hx) * tt, zy = hy + r * 0.1 + (sy - hy - r * 0.1) * tt;
        for (var sd = -1; sd <= 1; sd += 2) { var nx = -fy * sd, ny = fx * sd; ctx.beginPath(); ctx.moveTo(zx + nx * r * 0.22, zy + ny * r * 0.22); ctx.lineTo(zx + nx * r * 0.34 + fx * 1.5, zy + ny * r * 0.34 + fy * 1.5 + 2); ctx.lineTo(zx + nx * r * 0.22 + fx * 3, zy + ny * r * 0.22 + fy * 3); ctx.fill(); }
      }
      circle(sx + fx * 1, sy - 2, 1.4, dark); // nozdrza
    }
    for (k = -1; k <= 1; k += 2) { // oczy na wypukłościach
      var ex = hx + k * r * 0.28, ey = hy - r * 0.3;
      circle(ex, ey, r * 0.17, skin, dark, 1.3);
      if (!away) { circle(ex, ey, r * 0.11, '#f2c23a'); ctx.fillStyle = '#111'; ctx.fillRect(ex - 0.7, ey - r * 0.09, 1.4, r * 0.18); }
    }
  }

  // Żółw z katapultą: drewniany wózek na kołach z ramieniem; żółw w skorupie kręci korbą za nim
  function drawCatapult(e, x, y, r, fl) {
    var fx = Math.cos(e.face), fy = Math.sin(e.face), k;
    shadow(x, y + r * 0.55, r * 1.25);
    var wood = fl ? '#fff' : '#9b6b3a', woodD = '#4a2e12';
    // ramię: w spoczynku odchylone do tyłu, przy nakręcaniu coraz niżej, po rzucie wyrzucone do przodu
    var pull = e.mode === 'wind' ? 1 - e.modeT / 1.2 : 0, thrown = e.mode === 'throw' ? e.modeT / 0.5 : 0;
    var lean = e.mode === 'throw' ? 0.9 - thrown * 0.6 : -0.35 - pull * 0.7; // + do przodu, - do tyłu
    var tx = x - fx * r * 0.95, ty = y - fy * r * 0.5 - 4; // żółw stoi za katapultą
    var turtle = function () {
      var tby = ty - Math.abs(Math.sin(e.t * 6)) * (e.mode === 'wind' ? 2 : 1);
      for (k = 0; k < 4; k++) { var la = [0.7, -0.7, 2.4, -2.4][k]; circle(tx + Math.cos(e.face + la) * r * 0.5, tby + r * 0.3 + Math.sin(e.face + la) * r * 0.3, r * 0.15, fl ? '#fff' : '#9ac46a', '#3f6a22', 1); }
      var hx = tx + fx * r * 0.45, hy = tby - r * 0.15 + fy * r * 0.2; // głowa w stronę katapulty
      circle(hx, hy, r * 0.22, fl ? '#fff' : '#9ac46a', '#3f6a22', 1.3);
      if (fy > -0.3) { circle(hx - 2.5 + fx * 2, hy - 1, 1.3, '#111'); circle(hx + 2.5 + fx * 2, hy - 1, 1.3, '#111'); }
      ctx.fillStyle = fl ? '#fff' : '#c0392b'; ctx.fillRect(hx - r * 0.22, hy - r * 0.2, r * 0.44, 2.2); // opaska
      ellipsePath(tx, tby, r * 0.55, r * 0.45); ctx.fillStyle = fl ? '#fff' : '#6f9a52'; ctx.fill(); ctx.strokeStyle = '#2f4a22'; ctx.lineWidth = 2; ctx.stroke(); // skorupa
      if (!fl) {
        ctx.strokeStyle = '#3f6a2a'; ctx.lineWidth = 1.2;
        for (k = 0; k < 6; k++) { var pa = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(tx + Math.cos(pa) * r * 0.2, tby + Math.sin(pa) * r * 0.16); ctx.lineTo(tx + Math.cos(pa) * r * 0.5, tby + Math.sin(pa) * r * 0.4); ctx.stroke(); }
        ellipsePath(tx, tby, r * 0.22, r * 0.17); ctx.fillStyle = '#8ab866'; ctx.fill(); ctx.stroke();
      }
      if (e.mode === 'wind') { // korba się kręci
        var ca = e.t * 12, cx0 = tx + fx * r * 0.7, cy0 = tby + fy * r * 0.35;
        ctx.strokeStyle = woodD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx0 + Math.cos(ca) * 6, cy0 + Math.sin(ca) * 4); ctx.stroke();
      }
    };
    var frame = function () {
      var w2 = r * 0.95, h2 = r * 0.5;
      for (k = -1; k <= 1; k += 2) for (var j = -1; j <= 1; j += 2) { // koła
        var wx = x + k * w2 * 0.85, wy = y + j * h2 * 0.75 + r * 0.25;
        circle(wx, wy, r * 0.26, fl ? '#fff' : '#6b4423', woodD, 1.6);
        ctx.strokeStyle = woodD; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx - r * 0.2, wy); ctx.lineTo(wx + r * 0.2, wy); ctx.moveTo(wx, wy - r * 0.2); ctx.lineTo(wx, wy + r * 0.2); ctx.stroke();
      }
      ctx.fillStyle = wood; ctx.strokeStyle = woodD; ctx.lineWidth = 1.8; // rama
      ctx.fillRect(x - w2, y - h2 * 0.4, w2 * 2, h2 * 1.1); ctx.strokeRect(x - w2, y - h2 * 0.4, w2 * 2, h2 * 1.1);
      ctx.fillRect(x - 4, y - r * 0.85, 8, r * 0.7); ctx.strokeRect(x - 4, y - r * 0.85, 8, r * 0.7); // słupek z osią
      // ramię z łyżką: kąt w płaszczyźnie patrzenia (z góry: krótsze przy patrzeniu w górę/dół)
      var px = x, py = y - r * 0.75, L = r * 1.25;
      var ax = px + fx * Math.sin(lean) * L, ay = py - Math.cos(lean) * L * 0.75 + fy * Math.sin(lean) * L * 0.5;
      ctx.lineCap = 'round'; ctx.strokeStyle = woodD; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(px - (ax - px) * 0.25, py - (ay - py) * 0.25); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.strokeStyle = wood; ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineCap = 'butt';
      circle(ax, ay, 5.5, fl ? '#fff' : '#7a5230', woodD, 1.4); // łyżka
      if (e.mode !== 'throw') crag(ctx, ax, ay - 2, 5, 0.3, ROCK_PAL.grey, true); // kamień w łyżce
      circle(px, py, 2.6, '#4f5a64');
    };
    if (fy < -0.3) { frame(); turtle(); } else { turtle(); frame(); }
  }

  // --- teren pustyni (w tle)
  function paintSnowDeco(b, field, rx0, ry0, sr) { // śnieg: miękkie garby, iskierki i ślady łapek; lodowe pole: pęknięcia
    var i, k, x, y;
    for (i = 0; i < 26; i++) {
      x = rx0(); y = ry0(); b.save(); b.translate(x, y); b.scale(30 + sr() * 50, 10 + sr() * 16); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore();
      b.fillStyle = i % 2 ? 'rgba(255,255,255,0.4)' : (field ? 'rgba(90,150,200,0.2)' : 'rgba(150,175,205,0.2)'); b.fill();
    }
    if (field) {
      for (i = 0; i < 22; i++) {
        x = rx0(); y = ry0(); b.strokeStyle = i % 2 ? 'rgba(255,255,255,0.75)' : 'rgba(70,120,170,0.45)'; b.lineWidth = 1.6; b.beginPath(); b.moveTo(x, y);
        for (k = 0; k < 4; k++) { x += (sr() - 0.5) * 60; y += (sr() - 0.5) * 34; b.lineTo(x, y); } b.stroke();
      }
    } else for (i = 0; i < 6; i++) { // ślady
      x = rx0(); y = ry0(); var a = sr() * 6.28;
      b.fillStyle = 'rgba(120,145,180,0.4)';
      for (k = 0; k < 7; k++) { var sd = k % 2 ? 4 : -4; b.beginPath(); b.arc(x + Math.cos(a) * k * 13 - Math.sin(a) * sd, y + Math.sin(a) * k * 13 + Math.cos(a) * sd, 2.6, 0, Math.PI * 2); b.fill(); }
    }
    b.fillStyle = '#ffffff'; for (i = 0; i < 90; i++) b.fillRect(rx0(), ry0(), 2, 2);
  }
  function paintIceLake(b, P0, sr) { // zamarznięte jezioro: biały brzeg, niebieski lód z odblaskami i pęknięciami
    function ell(cx, cy, ex, ey, col) { b.save(); b.translate(cx, cy); b.scale(ex, ey); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = col; b.fill(); }
    ell(P0.x, P0.y + 3, P0.rx + 14, P0.ry + 12, '#ffffff'); ell(P0.x, P0.y + 1, P0.rx + 5, P0.ry + 4, '#8fb4d2');
    ell(P0.x, P0.y, P0.rx, P0.ry, '#9fd0ea'); ell(P0.x - 14, P0.y - 10, P0.rx * 0.86, P0.ry * 0.8, '#b4dff2');
    b.save(); b.translate(P0.x, P0.y); b.scale(P0.rx, P0.ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.save(); b.clip();
    var i, k, x, y;
    b.strokeStyle = 'rgba(255,255,255,0.5)';
    for (i = 0; i < 12; i++) { x = P0.x + (sr() - 0.5) * P0.rx * 1.9; y = P0.y + (sr() - 0.5) * P0.ry * 1.7; b.lineWidth = 4 + sr() * 9; b.beginPath(); b.moveTo(x, y); b.lineTo(x + 34 + sr() * 40, y - 24 - sr() * 24); b.stroke(); }
    for (i = 0; i < 9; i++) {
      x = P0.x + (sr() - 0.5) * P0.rx * 1.6; y = P0.y + (sr() - 0.5) * P0.ry * 1.4; b.strokeStyle = i % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(80,140,185,0.55)'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(x, y);
      for (k = 0; k < 5; k++) { x += (sr() - 0.45) * 64; y += (sr() - 0.5) * 38; b.lineTo(x, y); } b.stroke();
    }
    b.strokeStyle = 'rgba(255,255,255,0.65)'; b.lineWidth = 1.2; // ślady łyżew
    for (i = 0; i < 5; i++) { b.beginPath(); b.arc(P0.x + (sr() - 0.5) * P0.rx, P0.y + (sr() - 0.5) * P0.ry, 22 + sr() * 34, sr() * 6, sr() * 6 + 2, false); b.stroke(); }
    b.restore();
  }
  function paintSnowBorder(b, sr, trees, X0, X1, Y0, Y1) { // brzeg: ośnieżone świerki albo skały
    var x, y;
    function one(tx, ty, s) {
      if (trees) {
        b.fillStyle = '#17352b'; b.beginPath(); b.moveTo(tx - s, ty + s * 0.8); b.lineTo(tx, ty - s * 1.5); b.lineTo(tx + s, ty + s * 0.8); b.closePath(); b.fill();
        b.fillStyle = '#eef5fa'; b.beginPath(); b.moveTo(tx - s * 0.62, ty - s * 0.1); b.lineTo(tx, ty - s * 1.5); b.lineTo(tx + s * 0.62, ty - s * 0.1); b.lineTo(tx + s * 0.2, ty - s * 0.35); b.lineTo(tx - s * 0.1, ty); b.lineTo(tx - s * 0.3, ty - s * 0.35); b.closePath(); b.fill();
      } else {
        crag(b, tx, ty, s * 1.1, tx * 0.013 + ty * 0.007, ROCK_PAL.ice);
      }
    }
    b.fillStyle = trees ? '#24453a' : '#39465a'; b.fillRect(0, 0, W, Y0); b.fillRect(0, Y1, W, H); b.fillRect(0, 0, X0, H); b.fillRect(X1, 0, W, H);
    for (y = Y0; y < H; y += 26) { one(8 + sr() * 8, y, 17 + sr() * 6); one(W - 8 - sr() * 8, y, 17 + sr() * 6); }
    for (x = 8; x < W + 20; x += 26) { one(x, Y0 - 8 + sr() * 6, 18 + sr() * 6); one(x + 12, H - 5 + sr() * 5, 16 + sr() * 5); }
  }
  function paintDune(b, z, sr, snow, red) { // wydma: jasny garb z cieniem po jednej stronie i zmarszczkami
    b.save(); b.translate(z.x, z.y); b.scale(z.r, z.r * 0.62);
    b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore();
    b.fillStyle = snow ? 'rgba(110,140,180,0.4)' : red ? 'rgba(130,60,30,0.4)' : 'rgba(160,120,60,0.35)'; b.fill();
    b.save(); b.translate(z.x - z.r * 0.08, z.y - z.r * 0.1); b.scale(z.r * 0.92, z.r * 0.5);
    b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore();
    b.fillStyle = snow ? '#ffffff' : red ? '#e8a878' : '#f0d9a2'; b.fill();
    b.save(); b.translate(z.x + z.r * 0.25, z.y + z.r * 0.08); b.scale(z.r * 0.6, z.r * 0.3);
    b.beginPath(); b.arc(0, 0, 1, -0.3, Math.PI + 0.3, false); b.restore();
    b.fillStyle = snow ? 'rgba(160,190,220,0.45)' : red ? 'rgba(176,92,56,0.5)' : 'rgba(190,150,85,0.45)'; b.fill();
    b.strokeStyle = snow ? 'rgba(150,180,212,0.6)' : 'rgba(180,140,80,0.55)'; b.lineWidth = 1.3;
    for (var k = 0; k < 3; k++) { var yy = z.y - z.r * 0.25 + k * z.r * 0.18; b.beginPath(); b.moveTo(z.x - z.r * 0.6, yy); b.quadraticCurveTo(z.x, yy - 5 - sr() * 3, z.x + z.r * 0.55, yy); b.stroke(); }
  }
  function paintDesertDeco(b, L, rx0, ry0, sr, X0, X1, Y0, Y1) {
    var i, k, x, y;
    b.strokeStyle = 'rgba(175,135,75,0.4)'; b.lineWidth = 1.4; // zmarszczki piasku
    for (i = 0; i < 70; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x - 12, y); b.quadraticCurveTo(x, y - 4, x + 12, y); b.stroke(); }
    for (i = 0; i < 30; i++) { x = rx0(); y = ry0(); b.fillStyle = sr() < 0.5 ? '#b59a6a' : '#c9b080'; b.beginPath(); b.arc(x, y, 1.5 + sr() * 2.5, 0, Math.PI * 2); b.fill(); } // kamyczki
    for (i = 0; i < 7; i++) { // suche kępki
      x = rx0(); y = ry0(); b.strokeStyle = '#9a7a3a'; b.lineWidth = 1.5;
      for (k = 0; k < 5; k++) { var a = -Math.PI / 2 + (k - 2) * 0.35; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); b.stroke(); }
    }
    for (i = 0; i < (L.oasis ? 0 : 3); i++) { // małe kaktusy
      x = X0 + 200 + sr() * (X1 - X0 - 240); y = Y0 + 30 + sr() * (Y1 - Y0 - 60);
      b.fillStyle = '#5a9a4a'; b.strokeStyle = '#2f5a24'; b.lineWidth = 1.5;
      b.fillRect(x - 3, y - 16, 6, 16); b.strokeRect(x - 3, y - 16, 6, 16);
      b.fillRect(x - 9, y - 11, 6, 4); b.fillRect(x - 9, y - 16, 3, 6); b.fillRect(x + 3, y - 9, 6, 4); b.fillRect(x + 6, y - 14, 3, 6);
    }
    x = X0 + 260 + sr() * (X1 - X0 - 320); y = Y0 + 40 + sr() * (Y1 - Y0 - 80); // czaszka bawołu
    b.fillStyle = '#efe6d0'; b.beginPath(); b.arc(x, y, 6, 0, Math.PI * 2); b.fill();
    b.fillRect(x - 3, y + 3, 6, 6); b.fillStyle = '#5a4a3a'; b.beginPath(); b.arc(x - 2.2, y - 1, 1.5, 0, Math.PI * 2); b.arc(x + 2.2, y - 1, 1.5, 0, Math.PI * 2); b.fill();
    b.strokeStyle = '#efe6d0'; b.lineWidth = 2.5; b.beginPath(); b.moveTo(x - 5, y - 3); b.quadraticCurveTo(x - 13, y - 5, x - 12, y - 12); b.moveTo(x + 5, y - 3); b.quadraticCurveTo(x + 13, y - 5, x + 12, y - 12); b.stroke();
  }
  function paintCanyonDeco(b, rx0, ry0, sr) {
    var i, k, x, y;
    b.strokeStyle = 'rgba(90,55,35,0.55)'; b.lineWidth = 1.5; // pęknięcia
    for (i = 0; i < 28; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x, y); for (k = 0; k < 3; k++) { x += (sr() - 0.5) * 28; y += (sr() - 0.3) * 16; b.lineTo(x, y); } b.stroke(); }
    for (i = 0; i < 12; i++) { x = rx0(); y = ry0(); b.save(); b.translate(x, y); b.scale(30 + sr() * 40, 10 + sr() * 10); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = sr() < 0.5 ? 'rgba(200,150,100,0.25)' : 'rgba(120,75,45,0.25)'; b.fill(); } // warstwy skały
    for (i = 0; i < 40; i++) { x = rx0(); y = ry0(); b.fillStyle = sr() < 0.5 ? '#8a5a3a' : '#b98a60'; b.beginPath(); b.arc(x, y, 1.5 + sr() * 3, 0, Math.PI * 2); b.fill(); }
    b.strokeStyle = 'rgba(150,130,60,0.7)'; b.lineWidth = 1.4; // suche trawki
    for (i = 0; i < 26; i++) { x = rx0(); y = ry0(); b.beginPath(); b.moveTo(x - 3, y - 4); b.lineTo(x, y); b.lineTo(x + 3, y - 5); b.stroke(); }
  }
  function paintLake(b, P0, sr) { // jeziorko w oazie: piaszczysty brzeg, mokry piasek, turkusowa woda, trzciny
    function ell(cx, cy, ex, ey, col) { b.save(); b.translate(cx, cy); b.scale(ex, ey); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = col; b.fill(); }
    ell(P0.x, P0.y + 4, P0.rx + 60, P0.ry + 46, '#e9d39a');
    ell(P0.x, P0.y + 2, P0.rx + 22, P0.ry + 16, '#c7aa72');
    ell(P0.x, P0.y, P0.rx, P0.ry, '#2f8fa8');
    ell(P0.x - P0.rx * 0.1, P0.y - P0.ry * 0.12, P0.rx * 0.82, P0.ry * 0.7, '#3aa7bf');
    ell(P0.x - P0.rx * 0.3, P0.y - P0.ry * 0.35, P0.rx * 0.35, P0.ry * 0.18, 'rgba(220,250,255,0.35)');
    var k;
    for (k = 0; k < 4; k++) { var lx = P0.x + (sr() - 0.5) * P0.rx * 1.3, ly = P0.y + (sr() - 0.5) * P0.ry; b.fillStyle = '#4f9a3a'; b.beginPath(); b.moveTo(lx, ly); b.arc(lx, ly, 7, 0.4, Math.PI * 2 - 0.2, false); b.closePath(); b.fill(); if (k % 2) { b.fillStyle = '#ffb3d1'; b.beginPath(); b.arc(lx + 2, ly - 1, 2.5, 0, Math.PI * 2); b.fill(); } }
    b.strokeStyle = '#3c7a2a'; b.lineWidth = 2;
    for (k = 0; k < 30; k++) { // trzciny i trawa przy brzegu
      var a = sr() * Math.PI * 2, rx = P0.x + Math.cos(a) * (P0.rx + 6), ry = P0.y + Math.sin(a) * (P0.ry + 5);
      b.beginPath(); b.moveTo(rx, ry); b.lineTo(rx - 2, ry - 11); b.moveTo(rx + 3, ry); b.lineTo(rx + 4, ry - 9); b.stroke();
      if (k % 3 === 0) { b.fillStyle = '#6b4a2b'; b.fillRect(rx - 3.5, ry - 15, 3, 6); }
    }
    for (k = 0; k < 14; k++) { // zielone kępy na piasku wokół
      var ga = sr() * Math.PI * 2, gd = 1.15 + sr() * 0.45, gx = P0.x + Math.cos(ga) * P0.rx * gd, gy = P0.y + Math.sin(ga) * P0.ry * gd * 1.2;
      b.fillStyle = 'rgba(110,160,70,0.55)'; b.beginPath(); b.arc(gx, gy, 8 + sr() * 10, 0, Math.PI * 2); b.fill();
    }
  }
  function paintDesertBorder(b, sr, canyon, red) { // brzeg: wydmy albo czerwone skały wąwozu
    var x, y;
    function mound(tx, ty, tr) {
      if (canyon) {
        crag(b, tx, ty, tr * 1.1, tx * 0.013 + ty * 0.007, ROCK_PAL.red);
      } else {
        b.fillStyle = red ? '#96502c' : '#b8934e'; b.beginPath(); b.arc(tx, ty, tr, 0, Math.PI * 2); b.fill();
        b.fillStyle = red ? '#c87848' : '#e0c07a'; b.beginPath(); b.arc(tx - tr * 0.2, ty - tr * 0.25, tr * 0.78, 0, Math.PI * 2); b.fill();
        b.fillStyle = red ? '#e6a070' : '#f2dba0'; b.beginPath(); b.arc(tx - tr * 0.4, ty - tr * 0.4, tr * 0.36, 0, Math.PI * 2); b.fill();
      }
    }
    for (x = 10; x < W + 20; x += 28) { mound(x, ARENA.y0 - 8 + sr() * 6, 18 + sr() * 7); mound(x + 12, H - 4 + sr() * 6, 16 + sr() * 6); }
    for (y = ARENA.y0; y < H; y += 28) { mound(6 + sr() * 8, y, 18 + sr() * 7); mound(W - 6 - sr() * 8, y, 18 + sr() * 7); }
  }

  // --- przeszkody pustyni
  function drawPalm(t) {
    shadow(t.x + 8, t.y + 6, t.r + 14);
    var sway = Math.sin(time * 1.3 + t.v * 6) * 2, lean = (t.v - 0.5) * 16;
    var topX = t.x + lean + sway, topY = t.y - 52;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(t.x, t.y + 2); ctx.quadraticCurveTo(t.x + lean * 0.2, t.y - 26, topX, topY); ctx.stroke();
    ctx.strokeStyle = '#a07040'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 1.5; // słoje pnia
    for (var k = 1; k < 6; k++) { var tt = k / 6, sx = t.x + (topX - t.x) * tt * tt * 0.8 + lean * 0.2 * tt, sy = t.y + 2 + (topY - t.y - 2) * tt; ctx.beginPath(); ctx.moveTo(sx - 3.5, sy); ctx.lineTo(sx + 3.5, sy - 1); ctx.stroke(); }
    for (k = 0; k < 7; k++) { // liście
      var a = k / 7 * Math.PI * 2 + t.v * 3 + Math.sin(time * 1.6 + k) * 0.05, len = 30 + (k % 2) * 6;
      var ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * 0.55 + 8;
      var mx = topX + Math.cos(a) * len * 0.5, my = topY + Math.sin(a) * len * 0.28 - 8;
      ctx.strokeStyle = '#1f5a1c'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(topX, topY); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.strokeStyle = k % 2 ? '#3f9a35' : '#4fae3f'; ctx.lineWidth = 4.5; ctx.stroke();
    }
    ctx.lineCap = 'butt';
    circle(topX - 3, topY + 4, 3.5, '#6b4423', '#3a2410', 1); circle(topX + 3, topY + 5, 3.5, '#7a5230', '#3a2410', 1); circle(topX, topY + 1, 3.2, '#6b4423', '#3a2410', 1);
  }
  function drawStoneWall(b) { // kamienny murek: ułożone kamienie, pęka, gdy obrywa
    var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2, top = 14, f = 1 - b.hp / b.maxhp;
    shadow(b.x, b.y + b.h / 2, Math.max(b.w, b.h) * 0.55);
    ctx.fillStyle = '#6e6458'; ctx.fillRect(x0, y0 - top + 4, b.w, b.h + top - 4); // bok
    ctx.fillStyle = '#a89a86'; ctx.fillRect(x0, y0 - top, b.w, b.h); // wierzch
    ctx.strokeStyle = '#4e463c'; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y0 - top, b.w, b.h + top - 4);
    ctx.strokeStyle = 'rgba(70,62,52,0.8)'; ctx.lineWidth = 1.2;
    var sw = 18, sh = 10, row = 0, xx, yy;
    for (yy = y0 - top; yy < y0 - top + b.h; yy += sh, row++) {
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + b.w, yy); ctx.stroke();
      for (xx = x0 + (row % 2 ? sw / 2 : 0); xx < x0 + b.w; xx += sw) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, Math.min(yy + sh, y0 - top + b.h)); ctx.stroke(); }
    }
    for (xx = x0 + 6; xx < x0 + b.w; xx += 16) { ctx.beginPath(); ctx.moveTo(xx, y0 - top + b.h); ctx.lineTo(xx, y0 + b.h - 4); ctx.stroke(); }
    if (f > 0.3) { // pęknięcia
      ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(b.x - b.w * 0.2, y0 - top + 2); ctx.lineTo(b.x, b.y - top / 2); ctx.lineTo(b.x - b.w * 0.1, b.y + b.h / 2 - top + 6); ctx.stroke();
      if (f > 0.6) { ctx.beginPath(); ctx.moveTo(b.x + b.w * 0.3, y0 - top + 4); ctx.lineTo(b.x + b.w * 0.1, b.y); ctx.stroke(); }
    }
  }

  // --- płomienie w Białym Drzewie: osmalona ziemia, potem żywy ogień
  function drawFireGround() {
    for (var i = 0; i < slows.length; i++) {
      var z = slows[i];
      if (z.kind !== 'fire') continue;
      ellipsePath(z.x, z.y + 2, z.r * 1.15, z.r * 0.7); ctx.fillStyle = 'rgba(30,20,10,0.55)'; ctx.fill();
      var g = ctx.createRadialGradient(z.x, z.y, 2, z.x, z.y, z.r * 2.2);
      g.addColorStop(0, 'rgba(255,140,40,' + (0.35 + 0.08 * Math.sin(time * 11 + z.v * 9)) + ')'); g.addColorStop(1, 'rgba(255,100,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawFire(z) {
    var n = 5, k;
    for (k = 0; k < n; k++) {
      var u = (k + 0.5) / n - 0.5, fx = z.x + u * z.r * 1.5, base = z.y + 2 - Math.abs(u) * z.r * 0.4;
      var hgt = z.r * (1.5 - Math.abs(u) * 1.3) + Math.sin(time * (9 + k * 1.7) + z.v * 20 + k) * z.r * 0.28;
      var wid = z.r * 0.42;
      ctx.fillStyle = 'rgba(230,60,20,0.9)';
      ctx.beginPath(); ctx.moveTo(fx - wid, base); ctx.quadraticCurveTo(fx - wid * 0.9, base - hgt * 0.6, fx + Math.sin(time * 7 + k) * 3, base - hgt); ctx.quadraticCurveTo(fx + wid * 0.9, base - hgt * 0.6, fx + wid, base); ctx.closePath(); ctx.fill();
    }
    for (k = 0; k < 3; k++) {
      var u2 = (k + 0.5) / 3 - 0.5, fx2 = z.x + u2 * z.r, h2 = z.r * (1.05 - Math.abs(u2)) + Math.sin(time * (12 + k) + z.v * 13) * z.r * 0.2, w2 = z.r * 0.3;
      ctx.fillStyle = 'rgba(255,170,40,0.95)';
      ctx.beginPath(); ctx.moveTo(fx2 - w2, z.y + 2); ctx.quadraticCurveTo(fx2 - w2 * 0.8, z.y - h2 * 0.6, fx2, z.y - h2); ctx.quadraticCurveTo(fx2 + w2 * 0.8, z.y - h2 * 0.6, fx2 + w2, z.y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,150,0.95)';
      ctx.beginPath(); ctx.moveTo(fx2 - w2 * 0.45, z.y + 2); ctx.quadraticCurveTo(fx2, z.y - h2 * 0.55, fx2 + w2 * 0.45, z.y + 2); ctx.closePath(); ctx.fill();
    }
    if (Math.random() < 0.25) fxParticle({ x: z.x + rand(-z.r * 0.6, z.r * 0.6), y: z.y - z.r, vx: rand(-15, 15), vy: -rand(40, 80), life: 0.8, max: 0.8, col: Math.random() < 0.7 ? 'rgba(255,170,50,0.9)' : 'rgba(90,80,80,0.5)', size: rand(2, 4) });
  }
  // Światła w ciemności: płomienie, płonące domy, latarnia na łące
  function darkExtraLights(lights) {
    var i;
    for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'bonedragon') lights.push([enemies[i].x, enemies[i].y, 150 + Math.sin(time * 4) * 8]);
    for (i = 0; i < hazards.length; i++) if (hazards[i].kind === 'soul') lights.push([hazards[i].x, hazards[i].y, 60]);
    for (i = 0; i < slows.length; i++) if (slows[i].kind === 'fire') { var z = slows[i]; lights.push([z.x, z.y - 8, z.r * 4.2 + Math.sin(time * 13 + z.v * 7) * 6 + Math.sin(time * 29 + z.v) * 3]); }
    if (village) {
      for (i = 0; i < village.houses.length; i++) { var h = village.houses[i]; if (!h.gone && h.burnT > 0) lights.push([h.x, h.y - 10, 80 + 80 * Math.min(1, h.burnT / h.maxT) + Math.sin(time * 9 + i) * 6]); }
      lights.push([village.safe.x, village.safe.y, village.safe.r + 30]);
      for (i = 0; i < obstacles.length; i++) if (obstacles[i].kind === 'whitetree') lights.push([obstacles[i].x, obstacles[i].y - 40, 110 + Math.sin(time * 2) * 6]); // Białe Drzewo lekko świeci
    }
    for (i = 0; i < hazards.length; i++) if (hazards[i].kind === 'boulder') lights.push([hazards[i].x, hazards[i].y, 40]);
  }
  function darkExtraGlow() { // ciepła poświata płomieni nad ciemnością
    for (var i = 0; i < slows.length; i++) {
      var z = slows[i];
      if (z.kind !== 'fire') continue;
      var gr = z.r * 3.2, g = ctx.createRadialGradient(z.x, z.y - 6, 2, z.x, z.y - 6, gr);
      g.addColorStop(0, 'rgba(255,150,50,0.28)'); g.addColorStop(1, 'rgba(255,110,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(z.x, z.y - 6, gr, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Kamień z katapulty: rosnący cel na ziemi i kamień lecący łukiem
  function drawBoulderHazard(hz) {
    var k = 1 - Math.max(0, hz.t) / hz.max;
    if (hz.t > 0) {
      var pulse = Math.abs(Math.sin(time * 10));
      ellipsePath(hz.x, hz.y + 4, hz.r * (0.5 + 0.5 * k), hz.r * 0.45 * (0.5 + 0.5 * k));
      ctx.fillStyle = 'rgba(255,40,40,' + (0.1 + 0.15 * k) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,60,' + (0.5 + 0.4 * pulse) + ')'; ctx.lineWidth = 2.5; ctx.stroke();
      if (hz.roof) { // głaz odrywa się od sufitu i spada prosto w dół
        var ff = Math.max(0, 1 - hz.t / 0.55), fy = hz.y - 420 * (1 - ff * ff);
        ellipsePath(hz.x, hz.y + 4, 8 + 14 * k, 3 + 6 * k); ctx.fillStyle = 'rgba(0,0,0,' + (0.15 + 0.3 * k) + ')'; ctx.fill();
        if (ff > 0) { ctx.save(); ctx.translate(hz.x, fy - 12); ctx.rotate(ff * 1.5 + hz.v * 6); crag(ctx, 0, 0, 20, hz.v, ROCK_PAL.under); ctx.restore(); }
        else if (Math.random() < 0.3) fxParticle({ x: hz.x + rand(-16, 16), y: hz.y - rand(60, 150), vx: 0, vy: 120, life: 0.5, max: 0.5, col: '#a59bb8', size: rand(2, 4) }); // sypie się pył
        return;
      }
      var sx = hz.sx === undefined ? hz.x : hz.sx, sy = hz.sy === undefined ? hz.y - 200 : hz.sy;
      var gx = sx + (hz.x - sx) * k, gy = sy + 26 + (hz.y - sy - 26) * k, hgt = Math.sin(k * Math.PI) * 150 + (1 - k) * 26;
      ellipsePath(gx, gy + 4, 7, 3); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill(); // cień kamienia
      if (hz.pot) { ctx.save(); ctx.translate(gx, gy - hgt); ctx.rotate(k * 7); shape([-8, -4, 8, -4, 5, 9, -5, 9], '#c8643a', '#5a2410', 1.8); ln2(0, -4, 0, -13, '#3f8a34', 3); circle(0, -15, 5, '#ff7eb6', '#8a2a5a', 1.4); ctx.restore(); }
      else if (hz.ball) { circle(gx, gy - hgt, 8, '#2b2e34', '#0c0d10', 1.8); circle(gx - 2.5, gy - hgt - 2.5, 2.5, '#b0aca2'); }
      else { ctx.save(); ctx.translate(gx, gy - hgt); ctx.rotate(k * 7); crag(ctx, 0, 0, 9, 0.3, ROCK_PAL.grey, true); ctx.restore(); }
    } else {
      var a = Math.max(0, 1 + hz.t / 0.4);
      ctx.globalAlpha = a;
      ellipsePath(hz.x, hz.y + 4, hz.r * (1.3 - a * 0.4), hz.r * 0.5 * (1.3 - a * 0.4)); ctx.strokeStyle = 'rgba(200,170,120,0.9)'; ctx.lineWidth = 3; ctx.stroke();
      if (hz.ball) circle(hz.x + 3, hz.y, 8, '#2b2e34', '#0c0d10', 1.8); else if (hz.roof) for (var pc = 0; pc < 4; pc++) crag(ctx, hz.x + (pc - 1.5) * 13 * (1.5 - a * 0.5), hz.y + (pc % 2) * 8 - 2, 9, hz.v + pc * 0.2, ROCK_PAL.under, true); else crag(ctx, hz.x + 3, hz.y, 9, 0.3, ROCK_PAL.grey, true);
      ctx.globalAlpha = 1;
    }
  }
  function drawVenomHazard(hz) { // kula jadu Pradawnego Węża leci łukiem w zaznaczone miejsce
    if (hz.t <= 0) return;
    var k = 1 - hz.t / hz.max;
    ellipsePath(hz.x, hz.y + 2, hz.r * (0.5 + 0.7 * k), hz.r * 0.6 * (0.5 + 0.7 * k));
    ctx.fillStyle = 'rgba(120,220,40,' + (0.12 + 0.2 * k) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(190,255,90,' + (0.5 + 0.4 * Math.abs(Math.sin(time * 12))) + ')'; ctx.lineWidth = 2.5; ctx.stroke();
    var gx = hz.sx + (hz.x - hz.sx) * k, gy = hz.sy + (hz.y - hz.sy) * k - Math.sin(k * Math.PI) * 120;
    circle(gx, gy, 9, '#8fe03a', '#2f5a10', 2); circle(gx - 3, gy - 3, 3, '#e6ffb0');
  }

  // --- przeszkody w świecie
  function drawTree(t) {
    if (land.savanna) { drawAcacia(t); return; }
    shadow(t.x, t.y + 6, t.r + 10);
    ctx.fillStyle = '#6b4423'; ctx.fillRect(t.x - 5, t.y - 14, 10, 18);
    ctx.strokeStyle = '#3d2612'; ctx.lineWidth = 1.5; ctx.strokeRect(t.x - 5, t.y - 14, 10, 18);
    var cy = t.y - 28, cr = t.r + 12 + t.v * 4;
    var tc = CITY.theme === 'fox' ? [['#b8501e', '#5a2208', '#dd7a2a', '#c8601e', '#f0a84a'], ['#c08a1e', '#5e420a', '#e8b83a', '#d0982a', '#f8dc7a']][t.v < 0.5 ? 0 : 1] : ['#2f6b2a', '#1d4419', '#3f8a35', '#367c2f', '#5aa64a']; // w Lisiej Hucie jesień
    if (land.maples && t.kind === 'tree' && t.v < 0.5) tc = t.v < 0.28 ? ['#a82a1a', '#4e0e08', '#cc3e26', '#b83220', '#f07a50'] : ['#c8501e', '#5e1e08', '#e06a2c', '#d05a24', '#f8a868'];
    circle(t.x, cy, cr, tc[0], tc[1], 2);
    circle(t.x - cr * 0.3, cy - cr * 0.3, cr * 0.62, tc[2]);
    circle(t.x + cr * 0.35, cy - cr * 0.05, cr * 0.45, tc[3]);
    circle(t.x - cr * 0.45, cy - cr * 0.45, cr * 0.26, tc[4]);
    if (t.kind === 'fruittree') { // owoce: jabłka albo pomarańcze, ile jeszcze zostało
      var fc = t.v < 0.5 ? '#e8402c' : '#f29a22';
      var spots = [[-0.45, 0.15], [0.35, 0.3], [0.05, -0.35], [-0.1, 0.45], [0.5, -0.2]];
      for (var k = 0; k < spots.length; k++) {
        var big = k < 2; // dwa duże owoce da się strącić, małe są tylko ozdobą
        if (big && k >= t.fruit) continue;
        var fx = t.x + spots[k][0] * cr, fy = cy + spots[k][1] * cr, fr = big ? 5.5 : 3.2;
        if (big && t.fruit > 0) fy += Math.sin(time * 3 + k) * 0.8;
        circle(fx, fy, fr, fc, 'rgba(0,0,0,0.35)', 1);
        circle(fx - fr * 0.3, fy - fr * 0.3, fr * 0.3, 'rgba(255,255,255,0.7)');
      }
    }
  }
  // Skała o nieregularnym kształcie i płaskich ściankach; światło pada z lewej z góry. Ten sam v = ten sam kształt.
  // pal: [obrys, ściana w cieniu, ściana, ściana w świetle, wierzch]
  var ROCK_PAL = {
    grey: ['#34322d', '#57544c', '#75726a', '#959188', '#b7b3a8'], red: ['#3e2114', '#74422a', '#95593a', '#b87a52', '#d79c70'],
    ice: ['#2f3a4a', '#4e5d72', '#6b7c92', '#8fa1b5', '#f4f9fd'], under: ['#1f1b2a', '#3d3750', '#575070', '#766e90', '#9a92b4'],
    cave: ['#2a1c12', '#4c3828', '#6b523c', '#8c6f52', '#ac8e6c'], meadow: ['#3f443d', '#646a61', '#858b81', '#a3a99f', '#c3c8be'], iron: ['#0c0d10', '#1c1e23', '#2b2e34', '#41454d', '#5c626c']
  };
  function rockPal() { return land.ice ? ROCK_PAL.ice : land.desert || land.canyon ? ROCK_PAL.red : land.under ? ROCK_PAL.under : land.cave ? ROCK_PAL.cave : land.cliffs ? ROCK_PAL.grey : ROCK_PAL.meadow; }
  function crag(b, x, y, r, v, pal, plain) {
    var N = 8, P = [], Q = [], k, a, q, n, L;
    function h(i) { var s = Math.sin((v + 0.137) * 91.7 + i * 47.3) * 4373.1; return s - Math.floor(s); }
    for (k = 0; k < N; k++) {
      a = (k + 0.5 + (h(k) - 0.5) * 0.6) / N * Math.PI * 2; q = r * (0.9 + h(k + 20) * 0.26);
      P.push([x + Math.cos(a) * q * 1.06, y + Math.sin(a) * q * (Math.sin(a) > 0 ? 0.78 : 1.06)]);
      Q.push([x - r * 0.1 + Math.cos(a) * q * 0.52, y - r * 0.32 + Math.sin(a) * q * 0.4]); // wierzchnia ścianka
    }
    function poly(A, c) { b.beginPath(); for (var i = 0; i < A.length; i++) b.lineTo(A[i][0], A[i][1]); b.closePath(); if (c) { b.fillStyle = c; b.fill(); } }
    b.lineJoin = 'round';
    poly(P, pal[2]); b.strokeStyle = pal[0]; b.lineWidth = Math.max(1.6, r * 0.14); b.stroke();
    for (k = 0; k < N; k++) {
      n = (k + 1) % N; L = Math.cos((k + 1) / N * Math.PI * 2 + 2.3) + (h(k + 40) - 0.5) * 0.5;
      poly([P[k], P[n], Q[n], Q[k]], L > 0.45 ? pal[3] : L > -0.35 ? pal[2] : pal[1]);
    }
    poly(Q, pal[4]);
    if (plain) { b.lineJoin = 'miter'; return; }
    b.strokeStyle = pal[0]; b.globalAlpha *= 0.55; b.lineWidth = 1.2; // pęknięcie
    k = 1 + Math.floor(h(60) * 2); b.beginPath(); b.moveTo(Q[k][0], Q[k][1]); b.lineTo((Q[k][0] + P[k][0]) / 2 + r * 0.1, (Q[k][1] + P[k][1]) / 2); b.lineTo(P[k][0] - r * 0.12, P[k][1] - r * 0.14); b.stroke();
    b.globalAlpha /= 0.55; b.lineJoin = 'miter';
  }
  function chunk(x, y, rx, ry, rot, v, pal) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(rx / 10, ry / 10); crag(ctx, 0, 0, 10, v, pal, true); ctx.restore(); }
  function drawRock(o) {
    shadow(o.x, o.y + o.r * 0.6, o.r + 2);
    var r = o.r * 1.06, P = rockPal(), x = o.x, y = o.y - (o.big ? 4 : 1), v = o.v || 0.4;
    if (!o.big || v > 0.5) crag(ctx, x + r * (v > 0.5 ? 0.85 : -0.85), y + r * 0.5, r * 0.36, v + 0.3, P, true); // odłamek obok
    crag(ctx, x, y, r, v, P);
    if (land.ice) { ctx.fillStyle = '#f4f9fd'; ctx.beginPath(); ctx.moveTo(x - r * 0.55, y - r * 0.1); ctx.lineTo(x - r * 0.4, y + r * 0.22); ctx.lineTo(x - r * 0.22, y - r * 0.02); ctx.lineTo(x + r * 0.05, y + r * 0.16); ctx.lineTo(x + r * 0.3, y - r * 0.12); ctx.lineTo(x + r * 0.1, y - r * 0.4); ctx.closePath(); ctx.fill(); return; } // śnieg spływa z wierzchu
    if (land.cliffs && v > 0.6) { ctx.fillStyle = '#f4f4ee'; ellipsePath(x + r * 0.05, y - r * 0.4, 4, 2.2); ctx.fill(); } // biała plamka po mewie
    else if (!land.desert && !land.canyon && !land.dark && !land.cave && !land.cliffs && v > 0.35) { // mech
      ctx.fillStyle = 'rgba(96,142,62,0.85)'; ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.35); ctx.quadraticCurveTo(x - r * 0.3, y - r * 0.75, x + r * 0.15, y - r * 0.6); ctx.quadraticCurveTo(x - r * 0.1, y - r * 0.35, x - r * 0.25, y - r * 0.1); ctx.quadraticCurveTo(x - r * 0.45, y - r * 0.05, x - r * 0.6, y - r * 0.35); ctx.fill();
    }
  }
  function drawBush(z) {
    var x = z.x, y = z.y, r = z.r;
    shadow(x, y + r * 0.3, r * 0.95);
    var g1 = '#2f6b2a', g2 = '#3f8a35', g3 = '#5aa64a';
    var blobs = [[-0.55, 0.05, 0.5], [0.55, 0.08, 0.5], [0, -0.2, 0.62], [-0.25, 0.25, 0.45], [0.3, 0.25, 0.45]];
    var k;
    for (k = 0; k < blobs.length; k++) circle(x + blobs[k][0] * r, y - r * 0.35 + blobs[k][1] * r, blobs[k][2] * r, g1, '#1d4419', 1.5);
    for (k = 0; k < blobs.length; k++) circle(x + blobs[k][0] * r - r * 0.1, y - r * 0.45 + blobs[k][1] * r, blobs[k][2] * r * 0.6, g2);
    circle(x - r * 0.3, y - r * 0.75, r * 0.18, g3); circle(x + r * 0.25, y - r * 0.6, r * 0.14, g3);
    var bc = land.berries ? '#3f4fc0' : z.v < 0.35 ? '#c8304a' : (z.v < 0.7 ? '#f7f3e8' : '#6a5acd'); // jagódki albo kwiatki
    for (k = 0; k < 5; k++) circle(x + Math.cos(k * 2.4 + z.v * 6) * r * 0.55, y - r * 0.35 + Math.sin(k * 2.4 + z.v * 6) * r * 0.3, 2.2, bc);
  }
  function drawCrate(b) {
    var x = b.x - b.w / 2, y = b.y - b.h / 2, w = b.w, h = b.h, dmg = 1 - b.hp / b.maxhp, top = 10;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 3, y + 4, w, h);
    ctx.fillStyle = dmg > 0.5 ? '#8a6238' : '#b07a42'; ctx.fillRect(x, y - top, w, h); // przód
    ctx.fillStyle = dmg > 0.5 ? '#a37a4c' : '#cf9a5c'; ctx.fillRect(x, y - top, w, top); // wieko
    ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 2; ctx.strokeRect(x, y - top, w, h);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + w - 3, y + h - top - 3); ctx.stroke(); // ukośna listwa
    ctx.beginPath(); ctx.moveTo(x + w / 2, y - top); ctx.lineTo(x + w / 2, y); ctx.stroke();
    if (dmg > 0.3) { ctx.beginPath(); ctx.moveTo(x + w * 0.7, y + 2); ctx.lineTo(x + w * 0.6, y + h * 0.4); ctx.lineTo(x + w * 0.75, y + h - top - 2); ctx.stroke(); }
    if (b.hp < b.maxhp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(b.x - 15, y - top - 9, 30, 4);
      ctx.fillStyle = '#e0a050'; ctx.fillRect(b.x - 15, y - top - 9, 30 * b.hp / b.maxhp, 4);
    }
  }
  function drawBarrel(o) {
    var x = o.x, y = o.y, r = o.r;
    shadow(x, y + r * 0.6, r + 2);
    ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x - r, y - r * 1.6, r * 2, r * 1.9);
    ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 2; ctx.strokeRect(x - r, y - r * 1.6, r * 2, r * 1.9);
    ctx.fillStyle = '#59626a'; ctx.fillRect(x - r, y - r * 1.25, r * 2, 3); ctx.fillRect(x - r, y - 1, r * 2, 3);
    ellipsePath(x, y - r * 1.6, r, r * 0.45); ctx.fillStyle = '#a9773f'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(58,34,14,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 1.75); ctx.lineTo(x - r * 0.5, y - r * 1.45); ctx.moveTo(x + r * 0.3, y - r * 1.78); ctx.lineTo(x + r * 0.3, y - r * 1.42); ctx.stroke();
  }
  function drawMast(o) {
    var x = o.x, y = o.y, T = o.tall || 150; // T = wysokość masztu
    var MS = o.main && ship ? ship.mast : null, down = MS && MS.hp <= 0; // maszt, którego bronimy: im więcej cięć, tym głębsze wyrwy
    shadow(x, y + 4, 16);
    if (MS) { ctx.save(); ctx.translate(x, y); ctx.rotate(down ? 1.15 : MS.hurtT > 0 ? Math.sin(time * 60) * 0.02 : 0); ctx.translate(-x, -y); }
    ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = 1.5; // liny od szczytu masztu do pokładu
    ctx.beginPath(); ctx.moveTo(x, y - T); ctx.lineTo(x - 46, y + 6); ctx.moveTo(x, y - T); ctx.lineTo(x + 46, y + 6); ctx.stroke();
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 7, y - T - 10, 14, T + 14);
    ctx.fillStyle = '#7d5430'; ctx.fillRect(x - 4, y - T - 10, 4, T + 14);
    circle(x, y + 2, 10, '#4a2e12');
    // reja ze zwiniętym żaglem
    ctx.fillStyle = '#4a2e12'; ctx.fillRect(x - 60, y - T + 32, 120, 6);
    ellipsePath(x, y - T + 42, 56, 9); ctx.fillStyle = '#efe6cf'; ctx.fill(); ctx.strokeStyle = '#a89a78'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#a89a78';
    for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 20, y - T + 34); ctx.lineTo(x + k * 20, y - T + 50); ctx.stroke(); }
    // bocianie gniazdo i flaga
    ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 13, y - T, 26, 10); ctx.strokeStyle = '#3a220e'; ctx.strokeRect(x - 13, y - T, 26, 10);
    var wv = Math.sin(time * 6 + x) * 3;
    ctx.beginPath(); ctx.moveTo(x, y - T - 24); ctx.lineTo(x + 26, y - T - 17 + wv); ctx.lineTo(x, y - T - 8); ctx.closePath();
    ctx.fillStyle = o.foe ? '#16161a' : '#3fa9f5'; ctx.fill();
    if (o.foe) { circle(x + 8, y - T - 17 + wv * 0.3, 3, '#fff'); ctx.fillStyle = '#16161a'; ctx.fillRect(x + 6.3, y - T - 18 + wv * 0.3, 1.3, 1.6); ctx.fillRect(x + 8.5, y - T - 18 + wv * 0.3, 1.3, 1.6); } // czaszka
    ctx.fillStyle = '#4a2e12'; ctx.fillRect(x - 1.5, y - T - 26, 3, 18);
    if (MS) {
      var cut = 1 - MS.hp / MS.maxhp;
      for (k = 0; k < Math.ceil(cut * 5); k++) { ctx.fillStyle = '#e8c48a'; ctx.beginPath(); var sd = k % 2 ? 1 : -1; ctx.moveTo(x + sd * 8, y - 10 - k * 6); ctx.lineTo(x + sd * (8 - 9 * Math.min(1, cut + 0.3)), y - 14 - k * 6); ctx.lineTo(x + sd * 8, y - 19 - k * 6); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }
  function drawMolehill(o) {
    var x = o.x, y = o.y, r = o.r;
    shadow(x, y + r * 0.4, r + 3);
    ctx.beginPath(); ctx.moveTo(x - r * 1.3, y + r * 0.3); ctx.quadraticCurveTo(x - r * 0.6, y - r * 1.2, x, y - r * 1.1);
    ctx.quadraticCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.3, y + r * 0.3); ctx.closePath();
    ctx.fillStyle = '#7a5a36'; ctx.fill(); ctx.strokeStyle = '#4a321c'; ctx.lineWidth = 1.5; ctx.stroke();
    circle(x - r * 0.4, y - r * 0.4, 2, '#9a7a52'); circle(x + r * 0.5, y - r * 0.1, 1.6, '#9a7a52');
  }
  // --- Żabie Bagna, Czarne Moczary i ruiny Bazyliszka
  function drawWillow(t) { // wierzba płacząca: zwisające gałązki
    shadow(t.x, t.y + 6, t.r + 14);
    ctx.fillStyle = '#5a4a30'; ctx.fillRect(t.x - 5, t.y - 18, 10, 22);
    var cy = t.y - 34, k;
    circle(t.x, cy, t.r + 12, '#4f7a30', '#2f4a1a', 2);
    circle(t.x - 6, cy - 6, t.r + 2, '#6a9a3e');
    ctx.lineWidth = 2;
    for (k = 0; k < 14; k++) {
      var a = k / 14 * Math.PI * 2, ox = t.x + Math.cos(a) * (t.r + 4), oy = cy + Math.sin(a) * (t.r * 0.6);
      var sw = Math.sin(time * 1.5 + k + t.v * 9) * 2;
      ctx.strokeStyle = k % 2 ? '#8ab84e' : '#5f8f34';
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(ox + sw, oy + 14, ox + sw * 1.5, oy + 26 + (k % 3) * 4); ctx.stroke();
    }
  }
  function hexPath(x, y, r) { ctx.beginPath(); for (var k = 0; k < 6; k++) ctx.lineTo(x + Math.cos(k * Math.PI / 3 + Math.PI / 6) * r, y + Math.sin(k * Math.PI / 3 + Math.PI / 6) * r); ctx.closePath(); }
  function drawHive(o) { // resztki gniazda: ściana z plastrów, a pośrodku wysokie, pęknięte serce gniazda
    var x = o.x, y = o.y, r = o.r, R = r + 5, h = o.core ? 92 : 34 + o.v * 22, i, j, w;
    shadow(x, y + 8, R + 6);
    shape(o.core ? [x - R, y + 12, x - R - 5, y - 22, x - R * 0.8, y - 58, x - R * 0.45, y - h, x - 6, y - h + 20, x + 4, y - h + 6, x + R * 0.5, y - h + 26, x + R * 0.9, y - 46, x + R + 5, y - 16, x + R, y + 12] : [x - R, y + 11, x - R + 2, y - h * 0.7, x - R * 0.3, y - h, x + 2, y - h * 0.72, x + R * 0.6, y - h * 0.9, x + R - 1, y - h * 0.4, x + R, y + 11], '#9a7434', '#33230c', 2.6);
    ctx.save(); ctx.clip();
    for (j = 0; j < h / 13 + 1; j++) for (i = -4; i <= 4; i++) { w = (i * 7 + j * 5 + Math.floor(o.v * 9) + 90) % 7; hexPath(x + i * 15 + (j % 2) * 7.5, y + 6 - j * 13, 7.6); ctx.fillStyle = w === 0 ? '#ffb52a' : w < 3 ? '#c48a30' : '#4a3414'; ctx.fill(); ctx.strokeStyle = '#6a4a1a'; ctx.lineWidth = 1.8; ctx.stroke(); }
    ctx.fillStyle = 'rgba(20,14,6,0.28)'; ctx.fillRect(x + R * 0.3, y - h - 4, R, h + 20); ctx.restore();
    if (o.core) { blot(x - 3, y - 14, 13, 18, '#1a1006', '#33230c', 2.4); glow(x - 3, y - 12, 34, '255,160,40', 0.3 + 0.12 * Math.sin(time * 2.4)); for (i = 0; i < 3; i++) { ln2(x - 18 + i * 19, y - 48 + i * 9, x - 18 + i * 19, y - 34 + i * 9 + Math.sin(time * 1.3 + i) * 3, '#ffb52a', 3.6); circle(x - 18 + i * 19, y - 33 + i * 9 + Math.sin(time * 1.3 + i) * 3, 2.8, '#ffcf5a'); } } // ściekający miód
  }
  var boltSeen = -1;
  function renderRain() { // ulewa nad Ruinami Roju: ciemne chmury, kręgi na wodzie i pioruny co kilka sekund
    var i, bn = Math.floor(time / 5.6), bt = time - bn * 5.6 - (bn * 0.37 % 1) * 1.6, x, y, q, a, lx = 110 + (bn * 263) % (W - 220), ly = 150 + (bn * 97) % 90;
    ctx.strokeStyle = 'rgba(200,228,240,0.6)'; ctx.lineWidth = 1.2;
    for (i = 0; i < 46; i++) { q = (time * 1.7 + i * 0.37) % 1; x = 40 + (i * 191 + Math.floor(time * 1.7 + i * 0.37) * 337) % (W - 80); y = 70 + (i * 113 + Math.floor(time * 1.7 + i * 0.37) * 211) % (H - 100); ctx.globalAlpha = 1 - q; ellipsePath(x, y, 2 + q * 9, 1 + q * 4); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(10,18,40,0.22)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(205,226,250,0.42)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (i = 0; i < 150; i++) { x = (i * 137.5 - time * 230 + 96000) % (W + 60) - 30; y = (i * 71.3 + time * (640 + i % 5 * 50)) % (H + 40) - 20; ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 18); } ctx.stroke();
    if (bt < 0 || bt > 0.55) return;
    if (boltSeen !== bn) { boltSeen = bn; if (state === 'play') { sfx(70, 1.3, 'sawtooth', 0.07, 28, 0.25); sfx(48, 1.8, 'square', 0.05, 24, 0.5); } } // grzmot chwilę po błysku
    a = 1 - bt / 0.55; ctx.fillStyle = 'rgba(190,215,255,' + 0.2 * a + ')'; ctx.fillRect(0, 0, W, H); // łagodny, pojedynczy błysk
    for (q = 0; q < 2; q++) { ctx.strokeStyle = q ? 'rgba(255,255,240,' + a + ')' : 'rgba(150,190,255,' + a * 0.6 + ')'; ctx.lineWidth = q ? 3 : 10; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(lx, 40); for (i = 1; i < 8; i++) { x = lx + ((bn * 7 + i * 5) % 9 - 4) * 7; y = 40 + (ly - 40) * i / 7; ctx.lineTo(x, y); if (i === 4) { ctx.lineTo(x + 34, y + 26); ctx.moveTo(x, y); } } ctx.stroke(); }
    ctx.lineJoin = 'miter'; glow(x, y, 80, '180,215,255', 0.7 * a);
  }
  // Podłoże trzech lasów: grzybowego (błoto, mech i małe świecące grzybki), brzozowego (żółte listki) i jagódkowego (jagódki i paprocie)
  function paintWoodDeco(b, deco, rx, ry, sr) {
    withCtx(b, function () {
      var i, k, x, y, c;
      if (deco === 'shroom') {
        for (i = 0; i < 26; i++) blot(rx(), ry(), 26 + sr() * 50, 10 + sr() * 20, i % 3 ? 'rgba(34,48,48,0.45)' : 'rgba(96,130,78,0.35)');
        for (i = 0; i < 9; i++) { x = rx(); y = ry(); ctx.strokeStyle = 'rgba(40,30,34,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 20, y - 14, x + 34, y + 12, x + 60 + sr() * 20, y - 4 + sr() * 14); ctx.stroke(); ctx.lineCap = 'butt'; }
        for (i = 0; i < 95; i++) { x = rx(); y = ry(); c = ['#7ff0d0', '#c89aff', '#ffd27a'][i % 3]; k = 2.2 + sr() * 2.6; circle(x, y - k * 1.4, k * 3.4, ['rgba(127,240,208,0.09)', 'rgba(200,154,255,0.1)', 'rgba(255,210,122,0.09)'][i % 3]); rr2(x - 1, y - k, 2, k + 1.5, '#d8d0bc'); ctx.beginPath(); ctx.arc(x, y - k, k, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }
        for (i = 0; i < 110; i++) { x = rx(); y = ry(); ln2(x, y, x - 2 + sr() * 4, y - 6, 'rgba(120,160,96,0.5)', 1.4); }
        return;
      }
      for (i = 0; i < 230; i++) { x = rx(); y = ry(); ln2(x - 3, y - 4, x, y, 'rgba(40,80,30,0.45)', 1.5); ln2(x, y, x + 3, y - 5, 'rgba(40,80,30,0.45)', 1.5); }
      if (deco === 'birch') {
        for (i = 0; i < 18; i++) blot(rx(), ry(), 30 + sr() * 40, 12 + sr() * 14, 'rgba(214,214,120,0.22)');
        for (i = 0; i < 260; i++) { x = rx(); y = ry(); ctx.save(); ctx.translate(x, y); ctx.rotate(sr() * 3); blot(0, 0, 3, 1.7, ['#e8c83a', '#d8d858', '#f2dc7a', '#b8c84a'][i % 4]); ctx.restore(); }
        for (i = 0; i < 26; i++) { x = rx(); y = ry(); circle(x, y, 2.2, i % 2 ? '#ffffff' : '#c8b0ff'); circle(x, y, 0.9, '#f0c020'); }
        for (i = 0; i < 5; i++) { x = rx(); y = ry(); ctx.save(); ctx.translate(x, y); ctx.rotate(sr() * 3); rr2(-20, -4, 40, 8, '#f0ede4', '#8a867c', 1.4); for (k = -14; k < 16; k += 9) rr2(k, -3, 2.4, 5, '#3a3734'); ctx.restore(); } // powalone gałęzie
      } else {
        for (i = 0; i < 34; i++) { x = rx(); y = ry(); for (k = -2; k <= 2; k++) ln2(x, y, x + k * 5, y - 9 + Math.abs(k) * 2, i % 2 ? '#4f8a40' : '#3c7436', 2.2); }
        for (i = 0; i < 170; i++) { x = rx(); y = ry(); circle(x, y, 2 + sr() * 1.2, i % 4 ? '#3f4fc0' : '#6a3a9a', '#1a1f5a', 0.7); circle(x - 0.7, y - 0.7, 0.7, 'rgba(220,228,255,0.9)'); }
        for (i = 0; i < 60; i++) { ctx.save(); ctx.translate(rx(), ry()); ctx.rotate(sr() * 3); rr2(-3, -1.5, 6, 3, i % 2 ? 'rgba(160,120,40,0.5)' : 'rgba(50,100,40,0.7)'); ctx.restore(); }
      }
    });
  }
  function paintWoodBorder(b, sr, birch, X0, X1, Y0, Y1) { // brzeg: ściana brzóz albo wielkie kapelusze grzybów
    withCtx(b, function () {
      var x, y, n = 0;
      function one(tx, ty, r) {
        n++;
        if (birch) { rr2(tx - 3, ty + r * 0.3, 6, r * 0.9, '#f0ede4', '#6a665c', 1.2); rr2(tx - 3, ty + r * 0.6, 3, 2, '#2e2b28'); circle(tx, ty, r, '#4f7a2e', '#2c4a18', 1.6); circle(tx - r * 0.25, ty - r * 0.25, r * 0.68, '#7aa83e'); circle(tx - r * 0.4, ty - r * 0.42, r * 0.34, n % 3 ? '#a8c858' : '#e0cc4a'); return; }
        var C = [['#7a4a9a', '#34184a', '#b08ad0'], ['#2f7a78', '#0e3436', '#6ac0b4'], ['#a8443a', '#4a1410', '#e08a78']][n % 3]; circle(tx, ty, r, C[0], C[1], 2.2); circle(tx - r * 0.2, ty - r * 0.25, r * 0.62, C[2] + '55'); for (var k = 0; k < 5; k++) circle(tx + Math.cos(k * 1.3 + n) * r * 0.58, ty + Math.sin(k * 1.3 + n) * r * 0.52, r * (0.1 + k % 2 * 0.05), '#f4f0dc'); circle(tx, ty, r * 0.14, '#f4f0dc');
      }
      for (y = Y0; y < H; y += 30) { one(8 + sr() * 8, y, 19 + sr() * 7); one(W - 8 - sr() * 8, y, 19 + sr() * 7); }
      for (x = 10; x < W + 20; x += 31) { one(x, Y0 - 8 + sr() * 6, 19 + sr() * 7); one(x + 12, H - 5 + sr() * 6, 17 + sr() * 7); }
    });
  }
  function drawBirch(t) { // brzoza: biały pień w czarne kreski, lekka korona ze zwisającymi gałązkami
    var x = t.x, y = t.y, h = 40 + t.v * 10, k, sw = Math.sin(time * 1.3 + t.v * 9) * 1.5, cy = y - h - 8, g = t.v < 0.25 ? ['#c8a830', '#6a5410', '#ecd45a'] : ['#6f9e3a', '#38561a', '#a4c858'];
    shadow(x, y + 5, t.r + 9);
    shape([x - 5, y + 5, x - 3.6, y - h, x + 3.6, y - h, x + 5, y + 5], '#f6f3ea', '#6a665c', 1.6); for (k = 0; k < 6; k++) rr2(x + (k % 2 ? 0.4 : -4), y - 2 - k * h / 6.4, 3.8, 2.2, '#2e2b28');
    [[-13, 5, 13], [13, 6, 12], [0, -9, 16], [-3, 7, 13]].forEach(function (q) { circle(x + q[0] + sw * 0.5, cy + q[1], q[2], g[0], g[1], 1.8); }); circle(x - 5 + sw * 0.5, cy - 9, 9, g[2]); circle(x + 9 + sw * 0.5, cy + 1, 5, g[2]);
    ctx.lineCap = 'round'; for (k = -3; k <= 3; k++) ln2(x + k * 7, cy + 10, x + k * 7.6 + sw * 1.4, cy + 21 + (k * k * 5 % 3) * 3, k % 2 ? g[2] : g[0], 2.4); ctx.lineCap = 'butt';
  }
  function renderSpores() { // zarodniki powoli opadają z kapeluszy i świecą; położenie liczone z czasu
    for (var i = 0; i < 70; i++) {
      var y = (i * 71.3 + time * (13 + i % 5 * 5)) % (H - 60) + 50, x = (i * 137.5) % (W - 60) + 30 + Math.sin(time * 0.8 + i * 1.7) * 16, r = 1.5 + i % 3 * 0.8, a = 0.55 + 0.4 * Math.sin(time * 2 + i * 2.1), c = ['150,255,214', '214,176,255', '255,224,150'][i % 3];
      circle(x, y, r * 3.4, 'rgba(' + c + ',' + 0.16 * a + ')'); circle(x, y, r, 'rgba(' + c + ',' + a + ')');
    }
  }
  var GIANT_CAPS = [['#8a5ab0', '#34184a', '#c8a0e8'], ['#2f8a86', '#0e3436', '#86dccc'], ['#c04a3a', '#5a1410', '#f0a08a'], ['#b8863a', '#5a3a0e', '#f0d08a']];
  function drawGiantShroom(m) { // Grzybowy Las: grzyb wysoki jak drzewo
    var x = m.x, y = m.y, r = m.r, C = GIANT_CAPS[Math.floor(m.v * 3.99)], h = 34 + m.v * 60 % 26, w = r * 2.1, k, cy = y - h, b = Math.sin(time * 1.1 + m.v * 9) * 1.2;
    shadow(x, y + 5, r + 12);
    ctx.beginPath(); ctx.moveTo(x - r * 0.62, y + 6); ctx.quadraticCurveTo(x - r * 0.3, y - h * 0.5, x - r * 0.36, cy); ctx.lineTo(x + r * 0.36, cy); ctx.quadraticCurveTo(x + r * 0.3, y - h * 0.5, x + r * 0.62, y + 6); ctx.closePath(); ctx.fillStyle = '#ded6c0'; ctx.fill(); ctx.strokeStyle = '#6a604c'; ctx.lineWidth = 1.8; ctx.stroke(); ln2(x - r * 0.12, cy + 8, x - r * 0.2, y + 2, 'rgba(110,98,76,0.5)', 1.4); blot(x, cy + 11, r * 0.62, 4, '#efe8d4', '#6a604c', 1.4);
    blot(x + b, cy + 2, w * 0.94, r * 0.5, '#cbb8a0', '#6a5a48', 1.5); for (k = -4; k <= 4; k++) ln2(x + b + k * w * 0.1, cy, x + b + k * w * 0.2, cy + 5, 'rgba(90,72,54,0.5)', 1.2);
    ctx.beginPath(); ctx.moveTo(x + b - w, cy + 2); ctx.bezierCurveTo(x + b - w * 0.95, cy - r * 1.9, x + b + w * 0.95, cy - r * 1.9, x + b + w, cy + 2); ctx.quadraticCurveTo(x + b, cy - r * 0.35, x + b - w, cy + 2); ctx.closePath(); ctx.fillStyle = C[0]; ctx.fill(); ctx.strokeStyle = C[1]; ctx.lineWidth = 2.2; ctx.stroke();
    blot(x + b - w * 0.3, cy - r * 0.95, w * 0.3, r * 0.2, C[2] + '66'); [[-0.6, -0.4, 0.13], [-0.15, -0.95, 0.17], [0.35, -0.75, 0.13], [0.66, -0.3, 0.1], [0.08, -0.5, 0.1]].forEach(function (q) { blot(x + b + q[0] * w, cy + q[1] * r, q[2] * w, q[2] * w * 0.72, '#fbf6e2'); });
    circle(x, cy + 14, 24, 'rgba(180,255,220,' + (0.07 + 0.03 * Math.sin(time * 2 + m.v * 7)) + ')');
  }
  function drawMushroom(m) { // wielki grzyb: czerwony kapelusz w białe kropki
    if (land.spores) { drawGiantShroom(m); return; }
    shadow(m.x, m.y + 4, m.r + 6);
    ctx.fillStyle = '#efe6d2'; ctx.strokeStyle = '#9a8a6a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(m.x - m.r * 0.45, m.y + 4); ctx.lineTo(m.x - m.r * 0.35, m.y - m.r * 1.2); ctx.lineTo(m.x + m.r * 0.35, m.y - m.r * 1.2); ctx.lineTo(m.x + m.r * 0.45, m.y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    var cy = m.y - m.r * 1.25, col = m.v < 0.5 ? '#c8302a' : '#a0522d';
    ctx.save(); ctx.translate(m.x, cy); ctx.scale(m.r * 1.25, m.r * 0.85); ctx.beginPath(); ctx.arc(0, 0, 1, Math.PI, 0, false); ctx.closePath(); ctx.restore();
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#5a1410'; ctx.lineWidth = 2; ctx.stroke();
    circle(m.x - m.r * 0.5, cy - m.r * 0.35, m.r * 0.18, '#fbf3e4'); circle(m.x + m.r * 0.35, cy - m.r * 0.55, m.r * 0.14, '#fbf3e4');
    circle(m.x + m.r * 0.75, cy - m.r * 0.15, m.r * 0.12, '#fbf3e4'); circle(m.x - m.r * 0.05, cy - m.r * 0.15, m.r * 0.1, '#fbf3e4');
  }
  function drawGrave(g) { // nagrobek: płyta, krzyż albo ułamany kamień, przed nim świeża ziemia
    var x = g.x, y = g.y, k = Math.floor(g.v * 3), c = '#a4a8a4', d = '#3c403e';
    ellipsePath(x, y + 17, 14, 8); ctx.fillStyle = '#5a4632'; ctx.fill(); ellipsePath(x, y + 15, 11, 5.5); ctx.fillStyle = '#735a40'; ctx.fill(); shadow(x, y + 5, 14);
    ctx.save(); ctx.translate(x, y + 5); ctx.rotate((g.v - 0.5) * 0.3);
    if (k === 0) { ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-10, -19); ctx.arc(0, -19, 10, Math.PI, 0, false); ctx.lineTo(10, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 2; ctx.stroke(); ln2(-5, -18, 5, -18, '#6a706c', 1.8); ln2(-5, -13, 4, -13, '#6a706c', 1.8); }
    else if (k === 1) shape([-3.5, 0, -3.5, -16, -10, -16, -10, -23, -3.5, -23, -3.5, -31, 3.5, -31, 3.5, -23, 10, -23, 10, -16, 3.5, -16, 3.5, 0], c, d, 2);
    else { shape([-10, 0, -10, -22, -4, -16, 2, -24, 6, -14, 10, -17, 10, 0], c, d, 2); ln2(-3, -13, 1, -4, '#5a605c', 1.6); }
    ellipsePath(-6, -3, 6, 3); ctx.fillStyle = 'rgba(80,120,60,0.8)'; ctx.fill(); ctx.restore();
  }
  function drawBarrow(g) { // kurhan: trawiasty kopiec z kamiennym wejściem
    var x = g.x, y = g.y, r = g.r + 10, k;
    shadow(x, y + 14, r * 1.05); ctx.beginPath(); ctx.moveTo(x - r, y + 18); ctx.quadraticCurveTo(x - r * 0.8, y - r, x, y - r * 0.95); ctx.quadraticCurveTo(x + r * 0.8, y - r, x + r, y + 18); ctx.closePath(); ctx.fillStyle = '#76885a'; ctx.fill(); ctx.strokeStyle = '#38452a'; ctx.lineWidth = 2.5; ctx.stroke();
    ellipsePath(x - r * 0.25, y - r * 0.45, r * 0.4, r * 0.24); ctx.fillStyle = 'rgba(190,206,140,0.4)'; ctx.fill(); rr2(x - 11, y - 10, 22, 28, '#14160f', '#38352c', 1.5);
    for (k = -1; k <= 1; k += 2) rr2(x + k * 13 - 4, y - 11, 8, 29, '#9a9c92', '#3c403a', 1.6); rr2(x - 20, y - 20, 40, 10, '#aaaca2', '#3c403a', 1.8);
    var gl = 0.5 + 0.5 * Math.sin(time * 1.7 + g.v * 9); if (gl > 0.35) { circle(x - 4, y + 2, 1.7, 'rgba(140,255,160,' + gl + ')'); circle(x + 4, y + 2, 1.7, 'rgba(140,255,160,' + gl + ')'); }
  }
  function drawColumn(c) { // kolumna w ruinach (niektóre ułamane)
    shadow(c.x, c.y + 6, c.r + 6);
    var h = c.broken ? 26 : 62;
    ctx.fillStyle = '#6e665a'; ctx.fillRect(c.x - c.r - 3, c.y - 6, c.r * 2 + 6, 10); // podstawa
    ctx.fillStyle = '#8a8274'; ctx.fillRect(c.x - c.r, c.y - h, c.r * 2, h);
    ctx.strokeStyle = 'rgba(50,45,38,0.6)'; ctx.lineWidth = 1.5;
    for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(c.x + k * c.r * 0.5, c.y - h + 4); ctx.lineTo(c.x + k * c.r * 0.5, c.y - 6); ctx.stroke(); } // żłobienia
    ctx.strokeRect(c.x - c.r, c.y - h, c.r * 2, h);
    if (c.broken) { // ułamany szczyt
      ctx.fillStyle = '#9a9284'; ctx.beginPath(); ctx.moveTo(c.x - c.r, c.y - h); ctx.lineTo(c.x - c.r * 0.3, c.y - h - 8); ctx.lineTo(c.x + c.r * 0.2, c.y - h - 3); ctx.lineTo(c.x + c.r, c.y - h - 10); ctx.lineTo(c.x + c.r, c.y - h); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else { ctx.fillStyle = '#a39b8a'; ctx.fillRect(c.x - c.r - 4, c.y - h - 8, c.r * 2 + 8, 9); ctx.strokeRect(c.x - c.r - 4, c.y - h - 8, c.r * 2 + 8, 9); }
    ctx.strokeStyle = 'rgba(70,110,50,0.8)'; ctx.lineWidth = 2; // bluszcz
    ctx.beginPath(); ctx.moveTo(c.x - c.r * 0.7, c.y - 6); ctx.quadraticCurveTo(c.x + c.r * 0.6, c.y - h * 0.4, c.x - c.r * 0.2, c.y - h * 0.8); ctx.stroke();
  }
  function drawChest(c) { // skrzynia ze skarbem (można rozbić)
    var x0 = c.x - c.w / 2, y0 = c.y - c.h / 2;
    shadow(c.x, c.y + c.h / 2, c.w * 0.6);
    ctx.fillStyle = c.hp < c.maxhp && Math.floor(time * 20) % 2 && c.hurtT > 0 ? '#fff' : '#7a4a1e';
    ctx.fillRect(x0, y0 + 6, c.w, c.h - 6);
    ctx.fillStyle = '#8f5a26'; ctx.beginPath(); ctx.moveTo(x0, y0 + 8); ctx.quadraticCurveTo(c.x, y0 - 8, x0 + c.w, y0 + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y0 + 6, c.w, c.h - 6);
    ctx.fillStyle = '#d4a52a'; ctx.fillRect(x0 + 4, y0 + 2, 4, c.h - 2); ctx.fillRect(x0 + c.w - 8, y0 + 2, 4, c.h - 2); ctx.fillRect(x0, y0 + 10, c.w, 3);
    circle(c.x, y0 + 14, 3.5, '#f7d04a', '#8a6a10', 1);
    if (Math.sin(time * 3 + c.v * 10) > 0.9) { circle(c.x + 6, y0 + 4, 2, '#fffbe0'); } // błysk
  }
  // Sadzawki: woda w tle jest statyczna, tu tylko animacja (bąble jadu, zmarszczki)
  function drawPoolFx() {
    for (var i = 0; i < pools.length; i++) {
      var pl = pools[i];
      if (pl.scroll) { // jeziorko w Pościgu jedzie razem z ziemią, więc nie ma go na tle
        ellipsePath(pl.x, pl.y, pl.rx + 7, pl.ry + 6); ctx.fillStyle = '#7a6238'; ctx.fill();
        ellipsePath(pl.x, pl.y, pl.rx, pl.ry); ctx.fillStyle = '#3d86b8'; ctx.fill();
        ellipsePath(pl.x - pl.rx * 0.2, pl.y - pl.ry * 0.25, pl.rx * 0.6, pl.ry * 0.45); ctx.fillStyle = 'rgba(160,215,245,0.45)'; ctx.fill();
      }
      if (pl.ice) { // ślizgawka po Lodowym Smoku (całe jezioro jest już na tle)
        if (!pl.life) continue;
        var ig = Math.min(1, 0.4 + (pl.max - pl.life) * 3);
        ctx.globalAlpha = Math.min(1, pl.life / 1.5) * 0.8;
        ellipsePath(pl.x, pl.y, pl.rx * ig, pl.ry * ig); ctx.fillStyle = '#8fd4f4'; ctx.fill(); ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pl.x - pl.rx * 0.45, pl.y + pl.ry * 0.1); ctx.lineTo(pl.x - pl.rx * 0.1, pl.y - pl.ry * 0.45); ctx.moveTo(pl.x + pl.rx * 0.05, pl.y + pl.ry * 0.35); ctx.lineTo(pl.x + pl.rx * 0.35, pl.y - pl.ry * 0.1); ctx.stroke();
        ctx.globalAlpha = 1; continue;
      }
      if (pl.life) { // kałuża jadu: rozlewa się i wysycha
        var va = Math.min(1, pl.life / 1.2), vg = Math.min(1, 0.5 + (pl.max - pl.life) * 3);
        ctx.globalAlpha = va * 0.85;
        ellipsePath(pl.x, pl.y, pl.rx * vg, pl.ry * vg); ctx.fillStyle = pl.ink ? '#2a1c3c' : '#5f9a1e'; ctx.fill(); ctx.strokeStyle = pl.ink ? '#120a1c' : '#2f5a10'; ctx.lineWidth = 2.5; ctx.stroke();
        ellipsePath(pl.x - pl.rx * 0.2, pl.y - pl.ry * 0.25, pl.rx * 0.55 * vg, pl.ry * 0.4 * vg); ctx.fillStyle = pl.ink ? 'rgba(150,120,200,0.35)' : 'rgba(190,255,90,0.45)'; ctx.fill();
        ctx.globalAlpha = 1;
      }
      for (var k = 0; k < (pl.poison ? 5 : 2); k++) {
        var ph = (time * (pl.poison ? 0.9 : 0.4) + k * 0.37 + pl.x * 0.01) % 1;
        var bx = pl.x + Math.sin(k * 2.3 + pl.y) * pl.rx * 0.6, by = pl.y + Math.cos(k * 1.7 + pl.x) * pl.ry * 0.5;
        if (pl.poison) circle(bx, by - ph * 6, 2 + ph * 4, 'rgba(170,255,90,' + (0.8 - ph * 0.8) + ')', 'rgba(40,90,10,' + (0.8 - ph * 0.8) + ')', 1);
        else { ctx.strokeStyle = 'rgba(220,240,255,' + (0.5 - ph * 0.5) + ')'; ctx.lineWidth = 1.5; ellipsePath(bx, by, 4 + ph * 14, 2 + ph * 6); ctx.stroke(); }
      }
    }
  }
  // Ciemność w ruinach: widać tylko to, co oświetlają pochodnie bohaterów
  // ---------------------------------------------------------------------------
  // Jeleniowo nocą. Domy, bruk i światło z okien rysują się raz: w bg (miasto) i w townDark (ciemność z dziurami światła)
  // ---------------------------------------------------------------------------
  var townDark = null, townMini = null, TOWN_K = 0.5; // ciemność w połowie rozdzielczości
  function inRect(x, y, R) { return x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1; }
  function houseAt(x, y) { for (var i = 0; i < TOWN.houses.length; i++) { var h = TOWN.houses[i]; if (Math.abs(x - h.x) < h.w / 2 + 3 && Math.abs(y - h.y) < h.h / 2 + 3) return h; } return null; }
  function onStreet(x, y) { return Math.abs(x - TOWN.cx) < TOWN.hw || Math.abs(y - TOWN.cy) < TOWN.hw; }
  function cobbleRect(b, sr, x0, y0, x1, y1) {
    b.save(); b.beginPath(); b.rect(x0, y0, x1 - x0, y1 - y0); b.clip();
    b.fillStyle = '#7d7a80'; b.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (var yy = y0, row = 0; yy < y1; yy += 13, row++) for (var xx = x0 - (row % 2) * 9; xx < x1; xx += 18) {
      var q = sr(); b.fillStyle = q < 0.33 ? '#8a878c' : (q < 0.66 ? '#75727a' : '#817d83');
      b.fillRect(xx + 1, yy + 1, 16, 11);
    }
    b.restore();
  }
  function paintHouse(b, h, hi, lights, day, pal) { // pal: inne kolory dachów i ścian (port)
    var P = TOWN.park, x, y, k;
    var ROOF = ['#a8452f', '#8c3b3b', '#b5603a', '#6f4a5e', '#4f6076', '#94533a'], WALL = ['#e9d8b4', '#d9b98a', '#c7d0c0', '#e0c0a8', '#d8d2e0'];
    if (pal) { ROOF = pal.roof; WALL = pal.wall; }
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, F = 48, ry = y1 - F, roof = ROOF[Math.floor(h.v * 97) % ROOF.length], wall = WALL[Math.floor(h.v * 53) % WALL.length];
    b.fillStyle = 'rgba(0,0,0,0.35)'; b.fillRect(x0 - 5, y0 + 10, h.w + 10, h.h - 2);
    b.fillStyle = wall; b.fillRect(x0 + 3, ry, h.w - 6, F); b.strokeStyle = '#5a3f28'; b.lineWidth = 3; b.strokeRect(x0 + 3, ry, h.w - 6, F);
    b.fillStyle = roof; b.fillRect(x0 - 3, y0 - 6, h.w + 6, ry - y0 + 12);
    b.fillStyle = 'rgba(0,0,0,0.22)'; b.fillRect(x0 - 3, y0 - 6, h.w + 6, (ry - y0) * 0.45); // połać od północy w cieniu
    b.strokeStyle = 'rgba(0,0,0,0.25)'; b.lineWidth = 1.2;
    for (y = y0 - 2; y < ry + 4; y += 8) { b.beginPath(); b.moveTo(x0 - 3, y); b.lineTo(x1 + 3, y); b.stroke(); for (x = x0 + ((y - y0) / 8 % 2 < 1 ? 0 : 6); x < x1; x += 12) { b.beginPath(); b.moveTo(x, y); b.lineTo(x, y + 8); b.stroke(); } }
    b.fillStyle = shadeHex(roof, 0.25); b.fillRect(x0 - 3, y0 + (ry - y0) * 0.45 - 9, h.w + 6, 5); // kalenica
    b.strokeStyle = '#2e1d16'; b.lineWidth = 2; b.strokeRect(x0 - 3, y0 - 6, h.w + 6, ry - y0 + 12);
    var chx = x0 + h.w * (h.v < 0.5 ? 0.22 : 0.74); b.fillStyle = '#7a6258'; b.fillRect(chx, y0 + 4, 13, 18); b.fillStyle = '#2a201c'; b.fillRect(chx + 2, y0 + 5, 9, 5);
    // okna i drzwi od południa
    var n = h.shop ? 5 : Math.max(2, Math.floor((h.w - 20) / 34)), door = Math.floor(n / 2);
    for (k = 0; k < n; k++) {
      var wx = x0 + 10 + (k + 0.5) * (h.w - 20) / n, lit = (h.v * 31 + k * 7 + hi) % 5 >= 1.2;
      if (k === door) { b.fillStyle = '#4a2c16'; b.fillRect(wx - 9, y1 - 30, 18, 29); b.fillStyle = '#e8b84a'; b.fillRect(wx + 3, y1 - 16, 3, 3); b.strokeStyle = '#2e1a0c'; b.lineWidth = 2; b.strokeRect(wx - 9, y1 - 30, 18, 29); continue; }
      b.fillStyle = day ? '#a9d8ee' : (lit ? '#ffd976' : '#3a4256'); b.fillRect(wx - 9, ry + 15, 18, 19);
      b.strokeStyle = '#4a3018'; b.lineWidth = 2.5; b.strokeRect(wx - 9, ry + 15, 18, 19); b.lineWidth = 1.5; b.beginPath(); b.moveTo(wx, ry + 15); b.lineTo(wx, ry + 34); b.moveTo(wx - 9, ry + 24); b.lineTo(wx + 9, ry + 24); b.stroke();
      if (day) { b.fillStyle = ['#ff7a7a', '#ffd34d', '#ff9ad5'][(k + hi) % 3]; for (x = -8; x < 9; x += 4) b.fillRect(wx + x, ry + 33, 3, 3); b.fillStyle = '#4f8a42'; b.fillRect(wx - 9, ry + 36, 18, 3); } // kwiaty w oknach
      else if (lit) { lights.push([wx, ry + 24, 24, 1]); if (y1 < ARENA.y1 - 8) lights.push([wx, y1 + 26, 74, 0.85]); }
    }
    if (day) return;
    // okienka w dachu od strony ulicy, gdy ściany z oknami nie widać (domy przy ulicy pionowej i na północ od ulicy)
    function dormer(dx, dy, ox, oy) {
      b.fillStyle = shadeHex(roof, -0.3); b.fillRect(dx - 11, dy - 11, 22, 21); b.fillStyle = '#ffd976'; b.fillRect(dx - 7, dy - 6, 14, 13); b.strokeStyle = '#3a2414'; b.lineWidth = 2; b.strokeRect(dx - 7, dy - 6, 14, 13);
      b.beginPath(); b.moveTo(dx, dy - 6); b.lineTo(dx, dy + 7); b.stroke();
      lights.push([dx, dy, 22, 1]); lights.push([dx + ox, dy + oy, 92, 0.95]);
    }
    var mid = (y0 + ry) / 2;
    if (onStreet(x1 + 30, h.y) && !houseAt(x1 + 30, h.y)) dormer(x1 - 14, mid, 62, 12);
    if (onStreet(x0 - 30, h.y) && !houseAt(x0 - 30, h.y)) dormer(x0 + 14, mid, -62, 12);
    if (onStreet(h.x, y0 - 30) || (inRect(h.x, y0 - 30, P))) { dormer(x0 + h.w * 0.28, y0 + 12, 0, -56); dormer(x0 + h.w * 0.72, y0 + 12, 0, -56); }
    if (inRect(x1 + 30, h.y, P)) dormer(x1 - 14, mid, 62, 10);
    if (inRect(x0 - 30, h.y, P)) dormer(x0 + 14, mid, -62, 10);
  }
  function paintTown(b, res) {
    var seed = res.seed, i, k, x, y, lights = [], TW = TOWN.w, TH = TOWN.h, P = TOWN.park, CX = TOWN.cx, CY = TOWN.cy, HW = TOWN.hw;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function blob(x, y, rx, ry, col) { b.save(); b.translate(x, y); b.scale(rx, ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = col; b.fill(); }
    b.fillStyle = '#6e6250'; b.fillRect(0, 0, TW, TH); // podwórka: ubita ziemia
    for (i = 0; i < 260; i++) blob(sr() * TW, sr() * TH, 16 + sr() * 40, 8 + sr() * 18, sr() < 0.5 ? 'rgba(60,50,38,0.25)' : 'rgba(150,135,105,0.18)');
    for (i = 0; i < 420; i++) { x = sr() * TW; y = sr() * TH; b.strokeStyle = sr() < 0.5 ? '#5d7a3c' : '#6f8c48'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(x, y); b.lineTo(x - 2, y - 6); b.moveTo(x, y); b.lineTo(x + 3, y - 5); b.stroke(); }
    b.fillStyle = '#4f8a42'; b.fillRect(P.x0 - 10, P.y0 - 10, P.x1 - P.x0 + 20, P.y1 - P.y0 + 20); // park
    for (i = 0; i < 90; i++) blob(P.x0 + sr() * (P.x1 - P.x0), P.y0 + sr() * (P.y1 - P.y0), 14 + sr() * 30, 8 + sr() * 14, sr() < 0.5 ? 'rgba(40,90,40,0.3)' : 'rgba(130,180,90,0.2)');
    b.strokeStyle = '#c4ad80'; b.lineWidth = 40; b.lineCap = 'round'; // alejki do fontanny
    var FX0 = 1505, FY0 = 1115;
    b.beginPath(); b.moveTo(1245, 850); b.quadraticCurveTo(1260, 1060, FX0, FY0); b.moveTo(1080, 1085); b.quadraticCurveTo(1300, 1150, FX0, FY0); b.quadraticCurveTo(1700, 1130, 1800, 1260); b.moveTo(FX0, FY0); b.quadraticCurveTo(1640, 1000, 1800, 950); b.stroke();
    blob(FX0, FY0, 84, 66, '#c4ad80');
    for (i = 0; i < 160; i++) { x = P.x0 + sr() * (P.x1 - P.x0); y = P.y0 + sr() * (P.y1 - P.y0); b.fillStyle = ['#ffd34d', '#ff9ad5', '#ffffff', '#c9a0ff'][i % 4]; b.fillRect(x, y, 3, 3); }
    // bruk: ulice i bramy między domami
    function cobbles(x0, y0, x1, y1) { cobbleRect(b, sr, x0, y0, x1, y1); }
    cobbles(0, CY - HW, TW, CY + HW); cobbles(CX - HW, 0, CX + HW, TH);
    [[340, 549, 410, 659], [1520, 549, 1590, 659], [790, 200, 900, 268], [1060, 350, 1170, 420], [330, 819, 400, 929], [790, 1070, 900, 1140], [1200, 819, 1290, 919], [1060, 1040, 1160, 1130]].forEach(function (q) { cobbles(q[0], q[1], q[2], q[3]); });
    b.strokeStyle = '#a9a5a0'; b.lineWidth = 6; // krawężniki
    [[0, CY - HW + 7, CX - HW + 7, CY - HW + 7], [CX + HW - 7, CY - HW + 7, TW, CY - HW + 7], [0, CY + HW - 7, CX - HW + 7, CY + HW - 7], [CX + HW - 7, CY + HW - 7, TW, CY + HW - 7],
      [CX - HW + 7, 0, CX - HW + 7, CY - HW + 7], [CX - HW + 7, CY + HW - 7, CX - HW + 7, TH], [CX + HW - 7, 0, CX + HW - 7, CY - HW + 7], [CX + HW - 7, CY + HW - 7, CX + HW - 7, TH]].forEach(function (q) { b.beginPath(); b.moveTo(q[0], q[1]); b.lineTo(q[2], q[3]); b.stroke(); });
    // herb na skrzyżowaniu: jelenie rogi
    b.beginPath(); b.arc(CX, CY, 56, 0, Math.PI * 2); b.fillStyle = '#a89a86'; b.fill(); b.strokeStyle = '#5a4a3a'; b.lineWidth = 4; b.stroke();
    b.beginPath(); b.arc(CX, CY, 47, 0, Math.PI * 2); b.strokeStyle = '#d9b45a'; b.lineWidth = 3; b.stroke();
    b.strokeStyle = '#6a4322'; b.lineWidth = 5; b.lineCap = 'round';
    for (k = -1; k <= 1; k += 2) { b.beginPath(); b.moveTo(CX + k * 6, CY + 8); b.quadraticCurveTo(CX + k * 26, CY, CX + k * 24, CY - 30); b.moveTo(CX + k * 20, CY - 4); b.lineTo(CX + k * 36, CY - 16); b.moveTo(CX + k * 23, CY - 14); b.lineTo(CX + k * 12, CY - 28); b.stroke(); }
    b.beginPath(); b.moveTo(CX - 11, CY + 6); b.lineTo(CX + 11, CY + 6); b.lineTo(CX, CY + 32); b.closePath(); b.fillStyle = '#6a4322'; b.fill();
    b.lineCap = 'butt';
    // mur na skraju miasta, z bramą na zachodzie, przez którą weszła drużyna
    b.fillStyle = '#4a4650';
    b.fillRect(0, 0, TW, ARENA.y0 - 2); b.fillRect(0, ARENA.y1, TW, TH - ARENA.y1); b.fillRect(0, 0, ARENA.x0, TH); b.fillRect(ARENA.x1, 0, TW - ARENA.x1, TH);
    b.strokeStyle = '#2e2b34'; b.lineWidth = 1.5;
    for (y = 0; y < TH; y += 14) for (x = -(y / 14 % 2) * 13; x < TW; x += 26) if (x < ARENA.x0 - 20 || x > ARENA.x1 - 4 || y < ARENA.y0 - 12 || y > ARENA.y1 - 2) b.strokeRect(x, y, 26, 14);
    b.fillStyle = '#5a3a1e'; b.fillRect(0, CY - 56, 30, 112); b.fillStyle = '#7a5230'; for (k = 0; k < 6; k++) b.fillRect(2, CY - 54 + k * 18.5, 26, 15);
    // mur dookoła miasta: jasny szczyt i blanki
    [[0, ARENA.y0 - 22, TW, 14], [0, ARENA.y1 + 4, TW, 14]].forEach(function (q) { b.fillStyle = '#7a7582'; b.fillRect(q[0], q[1], q[2], q[3]); b.strokeStyle = '#2e2b34'; b.lineWidth = 2; b.strokeRect(q[0], q[1], q[2], q[3]); });
    b.fillStyle = '#8d8894'; b.lineWidth = 1.5; for (x = 4; x < TW; x += 30) [ARENA.y0 - 34, ARENA.y1 - 7].forEach(function (q) { b.fillRect(x, q, 18, 13); b.strokeRect(x, q, 18, 13); });
    // domy
    TOWN.houses.forEach(function (h, hi) { paintHouse(b, h, hi, lights, false); }); // stąd tylko światła
    TOWN.houses.forEach(function (h, hi) { tenement(b, h, hi, true, { wall: ['#d9b98a', '#c7d0c0', '#e0c0a8', '#d8d2e0', '#c98a78'], roof: ['#7c3f36', '#4f6076', '#6f4a5e'] }); });
    // napis nad wjazdem
    b.fillStyle = '#5a3a1e'; b.fillRect(60, CY - HW - 34, 150, 30); b.strokeStyle = '#d9b45a'; b.lineWidth = 3; b.strokeRect(60, CY - HW - 34, 150, 30);
    b.font = 'bold 20px ' + FONT; b.fillStyle = '#ffe9b0'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('JELENIOWO', 135, CY - HW - 18); lights.push([135, CY - HW - 18, 95, 0.9]);
    lights.push([CX, CY, 120, 0.7], [1505, 1115, 120, 0.7]);
    // ciepłe plamy światła na bruku
    for (i = 0; i < lights.length; i++) { var l = lights[i]; if (l[2] < 40) continue; var g = b.createRadialGradient(l[0], l[1], 4, l[0], l[1], l[2]); g.addColorStop(0, 'rgba(255,190,80,0.24)'); g.addColorStop(1, 'rgba(255,170,60,0)'); b.fillStyle = g; b.beginPath(); b.arc(l[0], l[1], l[2], 0, Math.PI * 2); b.fill(); }
    // ciemność
    townDark = document.createElement('canvas'); townDark.width = TW * TOWN_K; townDark.height = TH * TOWN_K;
    var d = townDark.getContext('2d'); d.scale(TOWN_K, TOWN_K);
    d.fillStyle = 'rgba(6,9,32,0.80)'; d.fillRect(0, 0, TW, TH); d.globalCompositeOperation = 'destination-out';
    for (i = 0; i < lights.length; i++) { var q2 = lights[i], g2 = d.createRadialGradient(q2[0], q2[1], q2[2] * 0.15, q2[0], q2[1], q2[2]); g2.addColorStop(0, 'rgba(0,0,0,' + q2[3] * 0.9 + ')'); g2.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g2; d.beginPath(); d.arc(q2[0], q2[1], q2[2], 0, Math.PI * 2); d.fill(); }
    // mały plan miasta do rogu ekranu
    townMini = document.createElement('canvas'); townMini.width = 132; townMini.height = 96;
    var m = townMini.getContext('2d'), mk = 132 / TW; m.fillStyle = '#3b352e'; m.fillRect(0, 0, 132, 96); m.scale(mk, mk);
    m.fillStyle = '#9a96a0'; m.fillRect(0, CY - HW, TW, HW * 2); m.fillRect(CX - HW, 0, HW * 2, TH); m.fillStyle = '#4f8a42'; m.fillRect(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0);
    m.fillStyle = '#b0563c'; for (i = 0; i < TOWN.houses.length; i++) { var h3 = TOWN.houses[i]; m.fillRect(h3.x - h3.w / 2, h3.y - h3.h / 2, h3.w, h3.h); }
  }
  // ---------------------------------------------------------------------------
  // Kopalnie Złotoryi, Port w Cezarei, Na Morzu i Głębina
  // ---------------------------------------------------------------------------
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function bEllipse(b, x, y, rx, ry, col) { b.save(); b.translate(x, y); b.scale(rx, ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = col; b.fill(); }
  function paintMine(b, res) {
    var sr = seeded(res.seed), M = MINE, C = M.cell, G = M.grid, x, y, i, k, px, py;
    function rock(cx, cy) { return !G[cy] || !G[cy].charAt(cx) || G[cy].charAt(cx) === '#'; }
    b.fillStyle = '#7a624a'; b.fillRect(0, 0, M.w, M.h);
    for (i = 0; i < 1500; i++) bEllipse(b, sr() * M.w, sr() * M.h, 8 + sr() * 34, 5 + sr() * 14, sr() < 0.5 ? 'rgba(60,44,30,0.22)' : 'rgba(170,140,104,0.16)');
    for (i = 0; i < 900; i++) { px = sr() * M.w; py = sr() * M.h; k = 2 + sr() * 4; bEllipse(b, px + 1, py + 2, k + 1, k * 0.7, 'rgba(30,20,12,0.45)'); bEllipse(b, px, py, k, k * 0.7, sr() < 0.12 ? '#e8bf45' : '#9c866c'); }
    b.lineCap = 'butt';
    for (y = 1; y < G.length - 1; y++) for (x = 1; x < 19; x++) { // tory z wózkami w długich korytarzach
      if (rock(x, y) || rock(x + 1, y) || rock(x - 1, y) || (y * 5) % 3 === 0) continue;
      py = (y + 0.62) * C;
      b.fillStyle = '#4e3620'; for (px = x * C + 6; px < (x + 1) * C; px += 20) b.fillRect(px, py - 13, 8, 30);
      b.strokeStyle = '#33302e'; b.lineWidth = 5; b.beginPath(); b.moveTo(x * C, py - 6); b.lineTo((x + 1) * C, py - 6); b.moveTo(x * C, py + 10); b.lineTo((x + 1) * C, py + 10); b.stroke();
      b.strokeStyle = '#a39c94'; b.lineWidth = 2; b.beginPath(); b.moveTo(x * C, py - 7); b.lineTo((x + 1) * C, py - 7); b.moveTo(x * C, py + 9); b.lineTo((x + 1) * C, py + 9); b.stroke();
    }
    for (y = 0; y < G.length; y++) for (x = 0; x < 20; x++) if (rock(x, y)) { b.fillStyle = '#2f2620'; b.fillRect(x * C - 1, y * C - 1, C + 2, C + 2); }
    for (y = 0; y < G.length; y++) for (x = 0; x < 20; x++) {
      if (!rock(x, y)) continue;
      var x0 = x * C, y0 = y * C;
      for (i = 0; i < 9; i++) bEllipse(b, x0 + 14 + sr() * 72, y0 + 12 + sr() * 66, 10 + sr() * 18, 7 + sr() * 11, sr() < 0.5 ? '#3a3028' : '#271f1a');
      if (!rock(x, y + 1)) { // ściana widziana od przodu
        b.fillStyle = '#5d4a39'; b.fillRect(x0 - 1, y0 + C - 40, C + 2, 40);
        for (i = 0; i < 12; i++) { px = x0 + 6 + sr() * 84; py = y0 + C - 36 + sr() * 26; bEllipse(b, px, py, 9 + sr() * 9, 6 + sr() * 5, sr() < 0.5 ? '#6f5a46' : '#4c3b2d'); }
        b.fillStyle = 'rgba(0,0,0,0.35)'; b.fillRect(x0, y0 + C, C, 7);
        if (sr() < 0.45) { // żyła złota
          px = x0 + 20 + sr() * 40; py = y0 + C - 30; b.strokeStyle = '#8a6210'; b.lineWidth = 7; b.lineJoin = 'round'; b.beginPath(); b.moveTo(px, py); b.lineTo(px + 14, py + 9); b.lineTo(px + 24, py + 3); b.lineTo(px + 36, py + 16); b.stroke(); b.strokeStyle = '#f5cd4e'; b.lineWidth = 3.5; b.stroke();
        } else if (sr() < 0.35) for (k = 0; k < 3; k++) { px = x0 + 34 + k * 13; py = y0 + C - 6; b.beginPath(); b.moveTo(px - 6, py); b.lineTo(px - 2 + k * 2, py - 22 + k * 5); b.lineTo(px + 6, py); b.closePath(); b.fillStyle = ['#7fd4e8', '#5ab0d8', '#a5ecf5'][k]; b.fill(); b.strokeStyle = '#2f6a80'; b.lineWidth = 1.5; b.stroke(); }
      }
      function edge(ax, ay, bx, by, nx, ny) { // nierówny brzeg skały
        for (var q = 0; q <= 1.001; q += 0.2) bEllipse(b, ax + (bx - ax) * q + nx * 3, ay + (by - ay) * q + ny * 3, 13 + sr() * 5, 10 + sr() * 4, '#6b5642');
        for (q = 0.1; q < 1; q += 0.2) bEllipse(b, ax + (bx - ax) * q - nx * 2, ay + (by - ay) * q - ny * 2, 9 + sr() * 4, 7 + sr() * 3, '#8a7156');
      }
      if (!rock(x - 1, y)) edge(x0 + 9, y0 + 6, x0 + 9, y0 + C - 8, 0, 0);
      if (!rock(x + 1, y)) edge(x0 + C - 9, y0 + 6, x0 + C - 9, y0 + C - 8, 0, 0);
      if (!rock(x, y - 1)) edge(x0 + 6, y0 + 8, x0 + C - 6, y0 + 8, 0, 0);
      if (!rock(x, y + 1)) edge(x0 + 4, y0 + C - 42, x0 + C - 4, y0 + C - 42, 0, 0);
    }
    for (y = 1; y < G.length; y++) for (x = 1; x < 19; x++) if (!rock(x, y) && rock(x, y - 1) && (x * 3 + y) % 4 === 0) { // drewniane stemple
      b.fillStyle = '#6b4522'; b.strokeStyle = '#33200e'; b.lineWidth = 2; b.fillRect(x * C + 4, y * C - 44, 12, 52); b.strokeRect(x * C + 4, y * C - 44, 12, 52); b.fillRect(x * C + 84, y * C - 44, 12, 52); b.strokeRect(x * C + 84, y * C - 44, 12, 52); b.fillStyle = '#8a5c2e'; b.fillRect(x * C - 2, y * C - 52, 104, 13); b.strokeRect(x * C - 2, y * C - 52, 104, 13);
    }
    M.lamps.forEach(function (l) { b.fillStyle = '#2a1c10'; b.fillRect(l[0] - 2, l[1] - 50, 4, 16); b.fillStyle = '#ffd76a'; b.fillRect(l[0] - 6, l[1] - 34, 12, 14); b.strokeStyle = '#2a1c10'; b.lineWidth = 2.5; b.strokeRect(l[0] - 6, l[1] - 34, 12, 14); });
    b.fillStyle = '#5a3a1e'; b.fillRect(100, 612, 16, 80); b.fillStyle = '#e8f4ff'; b.fillRect(100, 618, 9, 68); // wyjście na powierzchnię
    townDark = null; miniOf(M, '#2a211b', function (m) { m.fillStyle = '#a5876a'; for (y = 0; y < G.length; y++) for (x = 0; x < 20; x++) if (!rock(x, y)) m.fillRect(x * C, y * C, C, C); });
  }
  function miniOf(M, col, fn) { // plan dużej planszy do rogu ekranu
    townMini = document.createElement('canvas'); townMini.width = 132; townMini.height = 96;
    var m = townMini.getContext('2d'), mk = 132 / M.w; m.fillStyle = col; m.fillRect(0, 0, 132, 96); m.scale(mk, mk); fn(m);
  }
  function mineLights(lights) {
    MINE.lamps.forEach(function (l, i) { if (Math.abs(l[0] - cam.x - VW / 2) < VW / 2 + 200 && Math.abs(l[1] - cam.y - VH / 2) < VH / 2 + 200) lights.push([l[0], l[1] + 4, 170 + Math.sin(time * 7 + i * 3) * 5]); });
    for (var i = 0; i < enemies.length; i++) if (enemies[i].type === 'kobold') lights.push([enemies[i].x, enemies[i].y - 20, 44]); // świeczki na hełmach
  }
  function wavelets(b, sr, n, x0, y0, x1, y1, col) { b.strokeStyle = col; b.lineWidth = 2; for (var i = 0; i < n; i++) { var x = x0 + sr() * (x1 - x0), y = y0 + sr() * (y1 - y0); b.beginPath(); b.moveTo(x - 9, y); b.quadraticCurveTo(x - 4, y - 5, x, y); b.quadraticCurveTo(x + 4, y + 5, x + 9, y); b.stroke(); } }
  var PORT_PAL = { roof: ['#566474', '#7c4a40', '#4c5c56', '#6c5a50'], wall: ['#e2dccf', '#c8b698', '#d6d3ca', '#b6a68c', '#dcd2bc'] };
  function paintPort(b, res) {
    var sr = seeded(res.seed), M = PORT, S = M.shore, i, k, x, y, K = M.market;
    function stones(x0, y0, x1, y1, a, c, d) { for (var yy = y0, r = 0; yy < y1; yy += 20, r++) for (var xx = x0 - (r % 2) * 14; xx < x1; xx += 28) { var q = sr(); b.fillStyle = q < 0.33 ? a : q < 0.66 ? c : d; var l = Math.max(x0, xx); b.fillRect(l + 1, yy + 1, Math.min(xx + 28, x1) - l - 2, Math.min(18, y1 - yy)); } }
    b.fillStyle = '#7d9c62'; b.fillRect(0, 0, M.w, M.h);
    for (i = 0; i < 420; i++) bEllipse(b, S + sr() * (M.w - S), sr() * M.h, 14 + sr() * 40, 7 + sr() * 16, sr() < 0.5 ? 'rgba(40,80,45,0.20)' : 'rgba(170,195,120,0.18)');
    for (i = 0; i < 260; i++) { x = S + 180 + sr() * (M.w - S - 180); y = sr() * M.h; b.strokeStyle = '#4f7a3c'; b.lineWidth = 1.6; b.beginPath(); b.moveTo(x, y); b.lineTo(x - 3, y - 6); b.moveTo(x, y); b.lineTo(x + 3, y - 6); b.stroke(); }
    b.fillStyle = '#7e837c'; b.fillRect(S, 0, 165, M.h); b.fillRect(S, M.cy - M.hw, M.w - S, M.hw * 2); b.fillRect(M.cx - M.cw, 0, M.cw * 2, M.h); b.fillRect(K.x0, K.y0 - 20, K.x1 - K.x0, K.y1 - K.y0 + 20);
    stones(S, 0, S + 165, M.h, '#b0b4ac', '#a0a59e', '#a8ada6'); stones(S + 165, M.cy - M.hw, M.w, M.cy + M.hw, '#b8bcb2', '#a8ada4', '#b0b5ac'); stones(M.cx - M.cw, 0, M.cx + M.cw, M.h, '#b8bcb2', '#a8ada4', '#b0b5ac');
    stones(K.x0, K.y0 - 20, K.x1, K.y1, '#c6c2b2', '#b39684', '#bab4a2');
    stones(710, 222, 1050, 288, '#b0b4ac', '#a0a59e', '#a8ada6'); stones(902, 510, 968, 620, '#b0b4ac', '#a0a59e', '#a8ada6'); stones(742, 780, 808, 890, '#b0b4ac', '#a0a59e', '#a8ada6');
    b.fillStyle = '#2b6c92'; b.fillRect(0, 0, S, M.h); // morze
    for (i = 0; i < 60; i++) bEllipse(b, sr() * (S - 30), sr() * M.h, 30 + sr() * 50, 10 + sr() * 16, sr() < 0.5 ? 'rgba(90,180,215,0.25)' : 'rgba(20,70,120,0.22)');
    wavelets(b, sr, 190, 10, 10, S - 24, M.h, 'rgba(225,245,255,0.55)');
    b.fillStyle = '#6a6a62'; b.fillRect(S - 14, 0, 16, M.h); b.fillStyle = '#969a92'; b.fillRect(S - 6, 0, 10, M.h); b.strokeStyle = '#4a4c46'; b.lineWidth = 1.5; for (y = 8; y < M.h; y += 26) { b.beginPath(); b.moveTo(S - 14, y); b.lineTo(S + 4, y); b.stroke(); }
    M.piers.forEach(function (p) { // pomosty z desek na palach
      b.fillStyle = 'rgba(10,40,70,0.4)'; b.fillRect(p[0] + 6, p[3], p[2] - p[0], 10);
      for (x = p[0]; x < p[2]; x += 15) { k = Math.floor(sr() * 22); b.fillStyle = 'rgb(' + (160 + k) + ',' + (118 + k) + ',' + (72 + k) + ')'; b.fillRect(x, p[1], 14, p[3] - p[1]); }
      b.fillStyle = '#5a3a1e'; b.fillRect(p[0], p[1] - 3, p[2] - p[0], 4); b.fillRect(p[0], p[3] - 1, p[2] - p[0], 4);
      for (x = p[0] + 10; x < p[2]; x += 70) { b.fillStyle = '#4a2e14'; b.fillRect(x, p[1] - 9, 9, 14); b.fillRect(x, p[3] - 6, 9, 14); }
    });
    [[250, 700, '#a8452f'], [215, 270, '#3f6f8a'], [230, 1110, '#4f8a5a']].forEach(function (s) { // statki przy pomostach
      x = s[0]; y = s[1]; bEllipse(b, x + 6, y + 34, 112, 30, 'rgba(10,40,70,0.35)');
      b.beginPath(); b.moveTo(x - 105, y - 22); b.quadraticCurveTo(x, y - 40, x + 118, y - 26); b.quadraticCurveTo(x + 96, y + 34, x + 40, y + 38); b.lineTo(x - 70, y + 36); b.quadraticCurveTo(x - 100, y + 20, x - 105, y - 22); b.closePath(); b.fillStyle = '#7a4c24'; b.fill(); b.strokeStyle = '#3a220e'; b.lineWidth = 4; b.stroke();
      b.beginPath(); b.moveTo(x - 92, y - 18); b.quadraticCurveTo(x, y - 34, x + 100, y - 20); b.quadraticCurveTo(x, y + 4, x - 92, y - 18); b.fillStyle = '#c49458'; b.fill(); b.strokeStyle = s[2]; b.lineWidth = 6; b.beginPath(); b.moveTo(x - 100, y - 4); b.quadraticCurveTo(x, y + 16, x + 108, y - 6); b.stroke();
      b.fillStyle = '#4a2e14'; b.fillRect(x - 5, y - 122, 9, 112); b.beginPath(); b.moveTo(x + 6, y - 116); b.quadraticCurveTo(x + 84, y - 84, x + 66, y - 36); b.lineTo(x + 6, y - 32); b.closePath(); b.fillStyle = '#fbf3df'; b.fill(); b.strokeStyle = '#b8a67e'; b.lineWidth = 2; b.stroke(); b.fillStyle = s[2]; b.fillRect(x + 7, y - 84, 62, 10);
    });
    b.fillStyle = '#969a92'; b.fillRect(S, 0, M.w - S, ARENA.y0 - 2); b.fillRect(S, ARENA.y1, M.w - S, M.h - ARENA.y1); b.fillRect(ARENA.x1, 0, M.w - ARENA.x1, M.h); // mur miejski
    b.strokeStyle = '#6a6e68'; b.lineWidth = 1.5; for (y = 0; y < M.h; y += 16) for (x = S - (y / 16 % 2) * 15; x < M.w; x += 30) if (x > ARENA.x1 - 6 || y < ARENA.y0 - 14 || y > ARENA.y1 - 2) b.strokeRect(x, y, 30, 16);
    b.fillStyle = '#5a3a1e'; b.fillRect(M.w - 32, M.entry.y - 52, 32, 104); b.fillStyle = '#7a5230'; for (k = 0; k < 6; k++) b.fillRect(M.w - 30, M.entry.y - 50 + k * 17, 28, 14);
    M.houses.forEach(function (h, hi) { paintHouse(b, h, hi, [], true, PORT_PAL); });
    b.fillStyle = '#2f6f96'; b.fillRect(1500, 628, 230, 28); b.strokeStyle = '#fff3d6'; b.lineWidth = 3; b.strokeRect(1500, 628, 230, 28); b.font = 'bold 18px ' + FONT; b.fillStyle = '#fff'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('PORT W CEZAREI', 1615, 643);
    townDark = null; miniOf(M, '#7d9c62', function (m) {
      m.fillStyle = '#2b6c92'; m.fillRect(0, 0, S, M.h); m.fillStyle = '#9b7444'; M.piers.forEach(function (p) { m.fillRect(p[0], p[1], p[2] - p[0], p[3] - p[1]); }); m.fillStyle = '#6c5a50'; M.houses.forEach(function (h) { m.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h); });
    });
  }
  function drawStall(o) { // kram na rynku
    var x = o.x, y1 = o.y + o.h / 2, k, C = ['#d8483a', '#3f7ac0', '#4f9a4a', '#d0902a', '#8a5ab0'][o.v % 5];
    shadow(x, y1 + 2, 44);
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 40, y1 - 22, 80, 22); ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 2; ctx.strokeRect(x - 40, y1 - 22, 80, 22); ctx.fillStyle = '#a87842'; ctx.fillRect(x - 43, y1 - 27, 86, 8); ctx.strokeRect(x - 43, y1 - 27, 86, 8);
    for (k = 0; k < 8; k++) circle(x - 34 + k * 9.6, y1 - 30, 4.6, [['#e85a3a', '#f0a030'], ['#c9d8e0', '#9ab4c4'], ['#7ab04a', '#d8483a'], ['#f2d060', '#e8b040'], ['#b06ad0', '#e88ab0']][o.v % 5][k % 2], '#4a2e14', 1);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 41, y1 - 66, 5, 42); ctx.fillRect(x + 36, y1 - 66, 5, 42);
    for (k = 0; k < 8; k++) { ctx.beginPath(); ctx.moveTo(x - 38 + k * 9.5, y1 - 82); ctx.lineTo(x - 28.5 + k * 9.5, y1 - 82); ctx.lineTo(x - 34 + (k + 1) * 11.8 - 12, y1 - 60); ctx.arc(x - 41.3 + k * 11.8, y1 - 60, 5.9, 0, Math.PI, false); ctx.closePath(); ctx.fillStyle = k % 2 ? '#fff6e4' : C; ctx.fill(); ctx.strokeStyle = 'rgba(60,30,10,0.6)'; ctx.lineWidth = 1.2; ctx.stroke(); }
  }
  function drawLighthouse(o) {
    var x = o.x, y = o.y + 16, k;
    shadow(x, y + 4, 42);
    function band(y0, y1, col) { var w0 = 34 - (y - y0) * 0.09, w1 = 34 - (y - y1) * 0.09; ctx.beginPath(); ctx.moveTo(x - w0, y0); ctx.lineTo(x - w1, y1); ctx.lineTo(x + w1, y1); ctx.lineTo(x + w0, y0); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#6a3a2a'; ctx.lineWidth = 2; ctx.stroke(); }
    for (k = 0; k < 5; k++) band(y - k * 30, y - (k + 1) * 30, k % 2 ? '#d2483a' : '#fbf6ea');
    ctx.fillStyle = '#4a2c16'; ctx.fillRect(x - 9, y - 28, 18, 28); ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x - 28, y - 156, 56, 8);
    ctx.fillStyle = '#ffe89a'; ctx.fillRect(x - 15, y - 180, 30, 24); ctx.strokeStyle = '#3a2a1a'; ctx.strokeRect(x - 15, y - 180, 30, 24);
    ctx.beginPath(); ctx.moveTo(x - 20, y - 180); ctx.lineTo(x, y - 202); ctx.lineTo(x + 20, y - 180); ctx.closePath(); ctx.fillStyle = '#d2483a'; ctx.fill(); ctx.stroke();
  }
  // ---------------------------------------------------------------------------
  // Ruiny Uldahar: ciemny zamek, kryształy i Żelazna Straż
  // ---------------------------------------------------------------------------
  function paintUldahar(b, res) {
    var sr = seeded(res.seed), M = ULDAHAR, C = M.cell, G = M.grid, X = G[0].length, x, y, i, k, px, py, n = 0;
    function wall(cx, cy) { return !G[cy] || !G[cy].charAt(cx) || G[cy].charAt(cx) === '#'; }
    function poly(P, col, edge) { b.beginPath(); P.forEach(function (q, j) { if (j) b.lineTo(q[0], q[1]); else b.moveTo(q[0], q[1]); }); b.closePath(); b.fillStyle = col; b.fill(); if (edge) { b.strokeStyle = edge; b.lineWidth = 1.5; b.stroke(); } }
    b.fillStyle = '#4a4854'; b.fillRect(0, 0, M.w, M.h);
    for (y = 0; y < M.h; y += 45) for (x = 0; x < M.w; x += 45) { // płyty posadzki, niektóre pęknięte
      k = Math.floor(sr() * 16) + ((x + y) / 45 % 2 ? 9 : 0); b.fillStyle = 'rgb(' + (88 + k) + ',' + (85 + k) + ',' + (98 + k) + ')'; b.fillRect(x + 1, y + 1, 43, 43);
      if (sr() < 0.12) { px = x + 8 + sr() * 12; py = y + 4; b.strokeStyle = 'rgba(25,22,34,0.7)'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(px, py); b.lineTo(px + 8, py + 13); b.lineTo(px + 2, py + 22); b.lineTo(px + 13, py + 36); b.stroke(); }
    }
    b.fillStyle = '#5e1f2c'; b.fillRect(90, 7 * C + 8, M.w - 180, 62); b.fillRect(M.entry.x - 36, 13 * C, 72, 3 * C); // podarte czerwone dywany
    b.strokeStyle = '#a88a3c'; b.lineWidth = 3; b.strokeRect(94, 7 * C + 13, M.w - 188, 52); b.beginPath(); b.moveTo(M.entry.x - 30, 13 * C); b.lineTo(M.entry.x - 30, 16 * C); b.moveTo(M.entry.x + 30, 13 * C); b.lineTo(M.entry.x + 30, 16 * C); b.stroke();
    for (i = 0; i < 34; i++) { px = 110 + sr() * (M.w - 220); py = 7 * C + (sr() < 0.5 ? 8 : 70); k = 6 + sr() * 14; poly([[px - k, py + (py > 7 * C + 40 ? 2 : -2)], [px + k, py + (py > 7 * C + 40 ? 2 : -2)], [px + k * 0.2, py + (py > 7 * C + 40 ? -1 : 1) * (6 + sr() * 14)]], '#615f6c'); }
    for (i = 0; i < 620; i++) { // śmieci: gruz, kartki, kości, skorupy, deski
      px = sr() * M.w; py = sr() * M.h; k = sr();
      if (wall(Math.floor(px / C), Math.floor(py / C)) || wall(Math.floor(px / C), Math.floor((py + 16) / C))) continue;
      if (k < 0.45) for (n = 0; n < 4; n++) { bEllipse(b, px + sr() * 22, py + sr() * 12 + 1.5, 4 + sr() * 4, 3 + sr() * 2, '#2c2934'); bEllipse(b, px + sr() * 22, py + sr() * 12, 3 + sr() * 4, 2.5 + sr() * 2, '#85818f'); }
      else if (k < 0.65) { b.save(); b.translate(px, py); b.rotate(sr() * 6); b.fillStyle = '#d9cfae'; b.fillRect(-7, -5, 14, 10); b.strokeStyle = '#7d7358'; b.lineWidth = 1; b.strokeRect(-7, -5, 14, 10); b.beginPath(); b.moveTo(-4, -2); b.lineTo(4, -2); b.moveTo(-4, 1); b.lineTo(3, 1); b.stroke(); b.restore(); }
      else if (k < 0.78) { b.save(); b.translate(px, py); b.rotate(sr() * 6); b.fillStyle = '#d8d2c0'; b.fillRect(-8, -1.6, 16, 3.2); [[-8, -2], [-8, 2], [8, -2], [8, 2]].forEach(function (q) { bEllipse(b, q[0], q[1], 2.6, 2.6, '#d8d2c0'); }); b.restore(); }
      else if (k < 0.9) { b.save(); b.translate(px, py); b.rotate(sr() * 6); b.fillStyle = '#5a3a20'; b.fillRect(-16, -3.5, 32, 7); b.strokeStyle = '#2c1a0c'; b.lineWidth = 1.4; b.strokeRect(-16, -3.5, 32, 7); b.restore(); }
      else { poly([[px, py], [px + 9, py - 3], [px + 7, py + 6]], '#a8603c', '#4a2414'); poly([[px + 13, py + 4], [px + 20, py + 1], [px + 19, py + 9]], '#b56c46', '#4a2414'); }
    }
    for (y = 0; y < G.length; y++) for (x = 0; x < X; x++) if (wall(x, y)) { // mury z góry i od przodu
      px = x * C; py = y * C; b.fillStyle = '#24222c'; b.fillRect(px - 0.5, py - 0.5, C + 1, C + 1);
      for (k = 0; k < 3; k++) for (i = 0; i < 2; i++) { b.fillStyle = sr() < 0.5 ? '#33303d' : '#2b2934'; b.fillRect(px + i * 45 + 2, py + k * 30 + 2, 41, 26); }
      if (wall(x, y + 1)) continue;
      var fy = py + C - 46; b.fillStyle = '#3a3744'; b.fillRect(px - 0.5, fy, C + 1, 46);
      for (k = 0; k < 3; k++) for (i = -1; i < 3; i++) { var bx0 = Math.max(px, px + i * 36 + (k % 2) * 18 + 1), bx1 = Math.min(px + C, px + i * 36 + (k % 2) * 18 + 35); if (bx1 <= bx0) continue; b.fillStyle = ['#6b6779', '#5f5b6d', '#757084'][Math.floor(sr() * 3)]; b.fillRect(bx0, fy + k * 15 + 1, bx1 - bx0, 13.5); }
      b.fillStyle = '#8d889c'; b.fillRect(px - 0.5, fy - 3, C + 1, 5); b.fillStyle = 'rgba(0,0,0,0.4)'; b.fillRect(px, py + C, C, 8);
      var under = G[y + 1].charAt(x);
      if (under !== 'l' && under !== 'b' && under !== 'a' && (x * 7 + y * 5) % 3 === 0) paintPicture(b, px + C / 2, fy + 21, (x + y * 3) % 5, (x * 5 + y) % 4 === 0);
      else if (under !== 'l' && under !== 'b' && sr() < 0.3) { b.strokeStyle = 'rgba(210,210,225,0.5)'; b.lineWidth = 1; b.beginPath(); for (k = 0; k < 4; k++) { b.moveTo(px + 2, fy + 2); b.lineTo(px + 26 - k * 7, fy + 6 + k * 8); } b.moveTo(px + 15, fy + 4); b.quadraticCurveTo(px + 11, fy + 11, px + 4, fy + 15); b.stroke(); } // pajęczyna
    }
    M.lamps.forEach(function (l) { b.fillStyle = '#26232c'; b.fillRect(l[0] - 3, l[1] - 38, 6, 20); b.fillRect(l[0] - 7, l[1] - 40, 14, 5); });
    k = M.entry.x; b.fillStyle = '#17151c'; b.fillRect(k - 48, 16 * C, 96, C); b.fillStyle = 'rgba(170,190,240,0.35)'; poly([[k - 42, M.h], [k + 42, M.h], [k + 34, 16 * C - 20], [k - 34, 16 * C - 20]], 'rgba(170,190,240,0.3)'); // brama, przez którą weszli
    townDark = null; miniOf(M, '#1b1922', function (m) { m.fillStyle = '#7b7789'; for (y = 0; y < G.length; y++) for (x = 0; x < X; x++) if (!wall(x, y)) m.fillRect(x * C, y * C, C, C); });
  }
  function paintPicture(b, x, y, v, crooked) { // stary obraz w złotej ramie: portret, góry, statek, korona, zamek
    b.save(); b.translate(x, y); if (crooked) b.rotate(0.2);
    b.fillStyle = '#1c1408'; b.fillRect(-23, -17, 46, 35); b.fillStyle = '#b8923a'; b.fillRect(-22, -18, 44, 34); b.fillStyle = ['#5a2c2c', '#7fa0b8', '#5f87a8', '#3f2a52', '#c08a5a'][v]; b.fillRect(-18, -14, 36, 26);
    function t(P, col) { b.beginPath(); P.forEach(function (q, j) { if (j) b.lineTo(q[0], q[1]); else b.moveTo(q[0], q[1]); }); b.closePath(); b.fillStyle = col; b.fill(); }
    if (v === 0) { bEllipse(b, 0, 9, 11, 7, '#3a3f4a'); bEllipse(b, 0, -2, 7, 8, '#e8e4dc'); b.fillStyle = '#1c1a1e'; b.fillRect(-5, -9, 3, 13); b.fillRect(2, -9, 3, 13); bEllipse(b, 0, 3, 1.8, 1.4, '#111'); }
    else if (v === 1) { t([[-18, 12], [-7, -7], [4, 12]], '#4f5a6a'); t([[-4, 12], [8, -10], [18, 12]], '#66738a'); t([[4, -3], [8, -10], [12, -3]], '#fff'); }
    else if (v === 2) { t([[-10, 5], [10, 5], [6, 11], [-7, 11]], '#5a3518'); t([[0, 3], [0, -11], [9, 3]], '#efe6cc'); }
    else if (v === 3) { t([[-10, 7], [-12, -6], [-5, 0], [0, -9], [5, 0], [12, -6], [10, 7]], '#f0c84a'); bEllipse(b, 0, 3, 2.2, 2.2, '#d8404a'); }
    else { b.fillStyle = '#4a4250'; b.fillRect(-11, -2, 22, 14); b.fillRect(-14, -8, 7, 20); b.fillRect(7, -8, 7, 20); b.fillStyle = '#f5cd4e'; b.fillRect(-2, 4, 4, 8); }
    if (crooked) { b.strokeStyle = '#17131a'; b.lineWidth = 2; b.beginPath(); b.moveTo(-10, -13); b.lineTo(3, 0); b.lineTo(-2, 11); b.stroke(); } // rozdarte płótno
    b.restore();
  }
  function uldLights(lights) {
    ULDAHAR.lamps.forEach(function (l, i) { if (Math.abs(l[0] - cam.x - VW / 2) < VW / 2 + 160 && Math.abs(l[1] - cam.y - VH / 2) < VH / 2 + 160) lights.push([l[0], l[1] - 20, 125 + Math.sin(time * 8 + i * 3) * 6]); });
    town.gems.forEach(function (g) { if (!g.got) lights.push([g.x, g.y - 30, 85]); });
    for (var i = 0; i < enemies.length; i++) if (enemies[i].type === 'ironpriest') lights.push([enemies[i].x, enemies[i].y - 24, 40]);
  }
  function uldGlow() { // na ciemności: ogień pochodni i barwna poświata kryształów
    function glow(x, y, r, rgb) { var g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',0.4)'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ULDAHAR.lamps.forEach(function (l, i) {
      if (Math.abs(l[0] - cam.x - VW / 2) > VW / 2 + 160 || Math.abs(l[1] - cam.y - VH / 2) > VH / 2 + 160) return;
      var y = l[1] - 40, h = 11 + Math.sin(time * 15 + i * 2) * 3; glow(l[0], y, 70, '255,150,60');
      ctx.fillStyle = '#ff8a20'; ctx.beginPath(); ctx.moveTo(l[0] - 6, y); ctx.quadraticCurveTo(l[0], y - h * 2, l[0] + 6, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.moveTo(l[0] - 3, y); ctx.quadraticCurveTo(l[0], y - h, l[0] + 3, y); ctx.closePath(); ctx.fill();
    });
    if (town) town.gems.forEach(function (g, i) { if (!g.got) glow(g.x, g.y - 34, 80, ['255,74,74', '74,168,255', '75,224,106', '255,216,58', '198,107,255'][i]); });
  }
  function drawGem(x, y, r, col) { // oszlifowany kryształ
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.62, y - r * 0.3); ctx.lineTo(x + r * 0.42, y + r * 0.8); ctx.lineTo(x - r * 0.42, y + r * 0.8); ctx.lineTo(x - r * 0.62, y - r * 0.3); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = 'rgba(20,10,30,0.85)'; ctx.lineWidth = Math.max(1, r * 0.13); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x - r * 0.15, y - r * 0.15); ctx.lineTo(x - r * 0.62, y - r * 0.3); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - r * 0.15, y - r * 0.15); ctx.lineTo(x + r * 0.62, y - r * 0.3); ctx.lineTo(x + r * 0.42, y + r * 0.8); ctx.lineTo(x, y + r * 0.8); ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
  }
  function drawPedestal(o) {
    var x = o.x, y = o.y, g = town && town.gems ? town.gems[o.n] : null;
    shadow(x, y + 10, 22); ctx.strokeStyle = '#2a2732'; ctx.lineWidth = 2;
    ctx.fillStyle = '#6f6b7e'; ctx.fillRect(x - 18, y, 36, 11); ctx.strokeRect(x - 18, y, 36, 11); ctx.fillStyle = '#8a8699'; ctx.fillRect(x - 11, y - 18, 22, 19); ctx.strokeRect(x - 11, y - 18, 22, 19); ctx.fillStyle = '#a39fb2'; ctx.fillRect(x - 16, y - 24, 32, 8); ctx.strokeRect(x - 16, y - 24, 32, 8);
    if (g && !g.got) drawGem(x, y - 42 + Math.sin(time * 2.4 + o.n) * 3, 15, GEMS[o.n].col);
  }
  function drawArmorStand(o) { // pusta zbroja na stojaku
    var x = o.x, y = o.y, lean = o.v > 0.7 ? 0.14 : 0, m = o.v < 0.5 ? '#8f97a5' : '#a08a68';
    shadow(x, y + 8, 15); ctx.save(); ctx.translate(x, y + 8); ctx.rotate(lean);
    ctx.fillStyle = '#4a2e16'; ctx.fillRect(-2.5, -30, 5, 30); ctx.fillRect(-13, -4, 26, 5);
    ctx.strokeStyle = '#23262d'; ctx.lineWidth = 2; ctx.fillStyle = m;
    ctx.beginPath(); ctx.moveTo(-13, -46); ctx.lineTo(13, -46); ctx.lineTo(10, -24); ctx.lineTo(0, -18); ctx.lineTo(-10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
    circle(-14, -43, 6, m, '#23262d', 2); circle(14, -43, 6, m, '#23262d', 2); ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(0, -20); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -57, 9, Math.PI, 0, false); ctx.lineTo(8, -49); ctx.lineTo(-8, -49); ctx.closePath(); ctx.fillStyle = m; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#121016'; ctx.fillRect(-6, -58, 12, 3); ctx.fillStyle = '#a8322a'; ctx.beginPath(); ctx.moveTo(-2, -66); ctx.quadraticCurveTo(8, -78, 13, -63); ctx.quadraticCurveTo(6, -68, 2, -65); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawBookcase(o) { // zniszczona biblioteczka: połamane półki, resztki książek
    var x0 = o.x - o.w / 2, y1 = o.y + o.h / 2, h = 72, k, j, C = ['#8a3a2f', '#3a5a86', '#4d7a43', '#b08a3a', '#6a4486'];
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x0 + 4, y1 - 3, o.w, 7); ctx.fillStyle = '#2a190c'; ctx.fillRect(x0, y1 - h, o.w, h);
    for (k = 0; k < 3; k++) {
      var y = y1 - 5 - k * 22, broken = (k + Math.floor(o.v * 3)) % 3 === 0;
      for (j = 0; j < 9; j++) { if ((j * 7 + k * 3 + Math.floor(o.v * 20)) % 5 < 2 || (broken && j > 4)) continue; var bh = 12 + (j * 5 + k) % 6; ctx.fillStyle = C[(j + k * 2) % 5]; ctx.fillRect(x0 + 5 + j * 7.4, y - bh, 6, bh); ctx.fillStyle = 'rgba(255,230,160,0.6)'; ctx.fillRect(x0 + 5 + j * 7.4, y - bh + 3, 6, 1.4); }
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0 + 2, y); ctx.lineTo(x0 + (broken ? o.w * 0.55 : o.w - 2), y); if (broken) { ctx.moveTo(x0 + o.w * 0.58, y + 2); ctx.lineTo(x0 + o.w - 6, y + 15); } ctx.stroke();
    }
    ctx.strokeStyle = '#5e3d20'; ctx.lineWidth = 5; ctx.strokeRect(x0 + 1, y1 - h, o.w - 2, h); ctx.strokeStyle = '#1c1008'; ctx.lineWidth = 1.2; ctx.strokeRect(x0 - 2, y1 - h - 3, o.w + 4, h + 4);
  }
  function drawHexHazard(hz) {
    if (hz.t <= 0) return;
    var k = 1 - hz.t / hz.max, i; ctx.save(); ctx.translate(hz.x, hz.y + 4); ctx.scale(1, 0.6); ctx.beginPath(); ctx.arc(0, 0, hz.r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(170,80,255,' + (0.15 + 0.3 * k) + ')'; ctx.fill(); ctx.strokeStyle = '#d9a0ff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.rotate(time * 2); ctx.beginPath(); for (i = 0; i <= 5; i++) { var a = i * Math.PI * 0.8; if (i) ctx.lineTo(Math.cos(a) * hz.r, Math.sin(a) * hz.r); else ctx.moveTo(hz.r, 0); } ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  function drawHexOn(p) { ctx.strokeStyle = 'rgba(200,120,255,' + Math.min(0.9, p.hexT) + ')'; ctx.lineWidth = 2.5; for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse ? ctx.ellipse(p.x, p.y + p.r - k * 9, p.r * 1.15, p.r * 0.4, 0, time * 5 + k, time * 5 + k + 4.2) : ctx.arc(p.x, p.y, p.r, 0, 4); ctx.stroke(); } }
  // Żelazna Straż: borsuk rycerz, łasica kapłan i ratel
  function drawIron(e) {
    var q = foeStart(e), r = e.r, f = e.face, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.35, k, bad = e.type === 'ironbadger', pri = e.type === 'ironpriest', st = e.mode === 'walk' ? Math.sin(e.t * 9) * (e.awake ? 3 : 0) : 0, x = e.x + (e.mode === 'wind' ? Math.sin(time * 50) * 1.1 : 0), by = e.y - Math.abs(Math.sin(e.t * (e.awake ? 9 : 1.6))) * 1.8;
    var d = '#1d2027', steel = fl ? '#fff' : '#8c95a5', dk = fl ? '#fff' : '#5b6371', fur = fl ? '#fff' : (bad ? '#4a4a50' : pri ? '#a8693a' : '#26262b'), trim = bad ? '#c8a03c' : pri ? '#a35ad0' : '#c0392b', c = Math.cos(f), s = Math.sin(f);
    shadow(x, e.y + r - 1, r * 1.1);
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, by - r * 0.4); ctx.quadraticCurveTo(x - fx * r - r * 0.9, by + r * 0.5, x - fx * r * 0.6 - r * 0.8 + st, by + r * 1.02); ctx.lineTo(x - fx * r * 0.6 + r * 0.8 + st, by + r * 1.02); ctx.quadraticCurveTo(x - fx * r + r * 0.9, by + r * 0.5, x + r * 0.6, by - r * 0.4); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : (bad ? '#3a3f70' : pri ? '#6a3a86' : '#7a241c'); ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.8; ctx.stroke(); // peleryna
    var arms = function () {
      var sw = e.mode === 'wind' ? f - 1.8 : (e.mode === 'strike' ? f - 1.8 + 3.5 * (1 - e.modeT / 0.18) : f + 0.75), h1, h2;
      if (pri) { // włócznia oburącz, kryształ w grocie świeci
        var out = e.mode === 'strike' ? 24 : (e.mode === 'wind' ? -10 : 0), up = e.mode === 'cast', a = up ? -Math.PI / 2 : f, ca = Math.cos(a), sa = Math.sin(a), ox = up ? x + (fx >= 0 ? 1 : -1) * r : x + ca * out - sa * 5, oy = up ? by - 6 : by + 2 + sa * out + ca * 5;
        ctx.lineCap = 'round'; ctx.strokeStyle = d; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(ox - ca * 22, oy - sa * 22); ctx.lineTo(ox + ca * 40, oy + sa * 40); ctx.stroke(); ctx.strokeStyle = '#8a5c30'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineCap = 'butt';
        ctx.save(); ctx.translate(ox + ca * 38, oy + sa * 38); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(4, -6.5); ctx.lineTo(-3, 0); ctx.lineTo(4, 6.5); ctx.closePath(); ctx.fillStyle = '#dfe5ea'; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.6; ctx.stroke(); circle(-4, 0, up ? 6 + Math.sin(time * 20) * 2 : 4, '#c66bff', '#4a1a70', 1.2); ctx.restore();
        h1 = [ox - ca * 6, oy - sa * 6]; h2 = [ox + ca * 13, oy + sa * 13];
      } else if (bad) {
        h1 = foeAt(x, by, sw, r * 1.05); drawBlade(h1[0], h1[1], sw, 2, r + 19, 6, '#2c3036', '#dfe5ea', 0, 'cross');
        k = e.mode === 'wind' ? 0.6 : 0.8; h2 = [x + fx * r * k + fy * r * 0.72, by + r * 0.3 + fy * r * 0.12];
      } else { // ratel: miecz w prawej, topór w lewej; drugi cios zadaje toporem
        var axe = e.combo === 1 && e.mode !== 'walk', a1 = axe ? f + 0.9 : sw, a2 = axe ? 2 * f - sw : f - 0.85;
        h1 = foeAt(x, by, a1, r * 1.05); h2 = foeAt(x, by, a2, r * 1.05); drawBlade(h1[0], h1[1], a1, 2, r + 15, 5, '#2c3036', '#dfe5ea', 0, 'cross');
        ctx.save(); ctx.translate(h2[0], h2[1]); ctx.rotate(a2); ctx.fillStyle = '#6b4020'; ctx.fillRect(-6, -2.5, 36, 5); ctx.strokeStyle = d; ctx.lineWidth = 1.3; ctx.strokeRect(-6, -2.5, 36, 5); ctx.beginPath(); ctx.moveTo(19, -2); ctx.quadraticCurveTo(16, -13, 13, -16); ctx.quadraticCurveTo(26, -19, 36, -13); ctx.quadraticCurveTo(30, -8, 29, -2); ctx.closePath(); ctx.fillStyle = '#c3cad3'; ctx.fill(); ctx.stroke(); ctx.restore();
      }
      foeArms(x, by, r, f, bad ? [h1] : [h1, h2], dk, d, fur);
      if (bad) { // lewa ręka: od naramiennika prosto do uchwytu tarczy
        k = x + (Math.abs(fy) > 0.35 ? (fy > 0 ? 1 : -1) : fx > 0 ? 1 : -1) * r * 0.6; ctx.lineCap = 'round'; ctx.strokeStyle = d; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(k, by - r * 0.2); ctx.lineTo(h2[0], h2[1]); ctx.stroke(); ctx.strokeStyle = dk; ctx.lineWidth = 4.4; ctx.stroke(); ctx.lineCap = 'butt';
      }
      if (bad) { // trójkątna tarcza z kowadłem Żelaznej Straży
        var tx = h2[0], ty = h2[1] + 1, tw = r * (0.4 + 0.2 * Math.abs(fy)), th = r * 0.74;
        ctx.beginPath(); ctx.moveTo(tx - tw, ty - th * 0.8); ctx.quadraticCurveTo(tx, ty - th, tx + tw, ty - th * 0.8); ctx.quadraticCurveTo(tx + tw, ty + th * 0.4, tx, ty + th); ctx.quadraticCurveTo(tx - tw, ty + th * 0.4, tx - tw, ty - th * 0.8); ctx.closePath(); ctx.fillStyle = e.blockFx > 0 ? '#fff2b0' : '#4c5a8c'; ctx.fill(); ctx.strokeStyle = '#c9d0da'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = d; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#e6eaf0'; ctx.fillRect(tx - tw * 0.55, ty - 5, tw * 1.1, 4); ctx.fillRect(tx - tw * 0.22, ty - 2, tw * 0.44, 6); ctx.fillRect(tx - tw * 0.4, ty + 3, tw * 0.8, 3);
      }
    };
    if (away) arms();
    for (k = -1; k <= 1; k += 2) { ellipsePath(x + k * r * 0.42, by + r - 1 + k * st, r * 0.34, r * 0.24); ctx.fillStyle = dk; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.6; ctx.stroke(); }
    var bw = pri ? 0.68 : 0.88; ellipsePath(x, by + r * 0.15, r * bw, r * 0.88); ctx.fillStyle = steel; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 2.2; ctx.stroke(); // napierśnik
    if (!fl) { ellipsePath(x - r * 0.28, by - r * 0.1, r * 0.2, r * 0.32); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 1.8; for (k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(x, by - r * 0.3 + k * r * 0.26, r * 0.66, 0.5, Math.PI - 0.5, false); ctx.stroke(); } }
    ctx.fillStyle = trim; ctx.fillRect(x - r * bw * 0.92, by + r * 0.42, r * bw * 1.84, 4); if (pri && !away) { ctx.fillRect(x + fx * 3 - 4, by + r * 0.42, 8, r * 0.55); }
    for (k = -1; k <= 1; k += 2) { circle(x + k * r * bw * 0.88, by - r * 0.32, r * 0.3, dk, d, 1.8); circle(x + k * r * bw * 0.88, by - r * 0.36, r * 0.09, trim); }
    var hr = r * (pri ? 0.56 : 0.64), hx = x + fx * 3, hy = by - r * (pri ? 1.0 : 0.86) + fy * 2;
    if (pri) { ctx.lineCap = 'round'; ctx.strokeStyle = d; ctx.lineWidth = hr * 1.5; ctx.beginPath(); ctx.moveTo(x, by - r * 0.4); ctx.lineTo(hx, hy); ctx.stroke(); ctx.strokeStyle = away || fl ? fur : '#f3ead8'; ctx.lineWidth = hr * 1.2; ctx.stroke(); ctx.lineCap = 'butt'; } // długa szyja łasicy
    for (k = -1; k <= 1; k += 2) circle(hx + k * hr * 0.85, hy - hr * 0.6, hr * 0.32, fur, d, 1.4);
    circle(hx, hy, hr, fl ? '#fff' : bad ? '#f0ede6' : fur, d, 2);
    if (!fl) {
      if (bad) { ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, hr - 1, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = '#201f24'; if (away) ctx.fillRect(hx - hr, hy - hr, hr * 2, hr * 2); for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(hx + fx * hr * 0.4 + k * hr * 0.18, hy + hr * 0.5); ctx.lineTo(hx + k * hr * 0.25, hy - hr); ctx.lineTo(hx + k * hr * 0.85, hy - hr); ctx.lineTo(hx + fx * hr * 0.4 + k * hr * 0.55, hy + hr * 0.4); ctx.closePath(); ctx.fill(); } ctx.restore(); }
      else if (!pri) { ctx.beginPath(); ctx.arc(hx, hy, hr - 1, Math.PI * 1.02, -0.02, false); ctx.quadraticCurveTo(hx, hy - hr * 0.55, hx - hr, hy); ctx.closePath(); ctx.fillStyle = '#dcdad4'; ctx.fill(); } // jasny grzbiet ratela
    }
    if (!away) {
      var mx = hx + fx * hr * 0.75, my = hy + hr * 0.42; ellipsePath(mx, my, hr * (0.4 + Math.abs(fx) * 0.25), hr * 0.32); ctx.fillStyle = fl ? '#fff' : bad ? '#f0ede6' : pri ? '#f3ead8' : '#3a3a40'; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.2; ctx.stroke(); circle(mx + fx * hr * 0.4, my - hr * 0.12, hr * 0.17, '#0c0a0c');
      if (!bad && !pri) { ctx.fillStyle = '#fff'; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(mx + k * 3 - 1.6, my + 2); ctx.lineTo(mx + k * 3 + 1.6, my + 2); ctx.lineTo(mx + k * 3, my + 6.5); ctx.closePath(); ctx.fill(); } }
      for (k = -1; k <= 1; k += 2) { circle(hx + fx * hr * 0.35 + k * hr * 0.38, hy - hr * 0.05, hr * 0.17, bad ? '#ffd23a' : pri ? '#e09aff' : '#ff6a3a'); circle(hx + fx * hr * 0.35 + k * hr * 0.38 + fx, hy - hr * 0.05, hr * 0.07, '#0c0a0c'); }
    }
    ctx.beginPath(); ctx.arc(hx, hy - hr * 0.28, hr * 1.06, Math.PI, 0, false); ctx.closePath(); // hełm: borsuk z pióropuszem, kapłan w kapturze, ratel z rogami
    ctx.fillStyle = fl ? '#fff' : pri ? '#6a3a86' : steel; ctx.strokeStyle = d; ctx.lineWidth = 1.8;
    if (bad || pri || away) { ctx.fill(); ctx.stroke(); ctx.fillStyle = trim; ctx.fillRect(hx - hr * 1.08, hy - hr * 0.44, hr * 2.16, 3.5); }
    if (bad) { ctx.beginPath(); ctx.moveTo(hx - 2, hy - hr * 1.3); ctx.quadraticCurveTo(hx - fx * 14 - 4, hy - hr * 2.5, hx - fx * 20 - 5, hy - hr * 1.0); ctx.quadraticCurveTo(hx - fx * 9, hy - hr * 1.5, hx + 3, hy - hr * 1.25); ctx.closePath(); ctx.fillStyle = '#c0392b'; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.4; ctx.stroke(); }
    else if (!pri) { ctx.fillStyle = steel; ctx.strokeStyle = d; ctx.lineWidth = 1.6; ctx.fillRect(hx - hr, hy - hr * 0.62, hr * 2, 5); ctx.strokeRect(hx - hr, hy - hr * 0.62, hr * 2, 5); for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.75, hy - hr * 0.6); ctx.quadraticCurveTo(hx + k * hr * 1.7, hy - hr * 0.8, hx + k * hr * 1.45, hy - hr * 1.75); ctx.quadraticCurveTo(hx + k * hr * 1.1, hy - hr * 1.0, hx + k * hr * 0.45, hy - hr * 0.75); ctx.closePath(); ctx.fillStyle = '#e8dcc0'; ctx.fill(); ctx.stroke(); } }
    if (!away) arms();
    if (e.mode === 'wind') text('!', e.x, hy - hr * 2.7, 20, '#ff4040');
    ctx.globalAlpha = 1; enemyHpBar(e, e.x, e.y + r + 4);
  }

  // --- pełne morze i statek bohaterów
  function hullPath(b, m) { b.beginPath(); b.moveTo(DECK.x0 - 14 - m, DECK.y0 - 12 - m); b.lineTo(DECK.x1 - 20, DECK.y0 - 16 - m); b.quadraticCurveTo(888 + m, DECK.y0 + 24, 918 + m, 312); b.quadraticCurveTo(888 + m, DECK.y1 - 24, DECK.x1 - 20, DECK.y1 + 14 + m); b.lineTo(DECK.x0 - 14 - m, DECK.y1 + 10 + m); b.quadraticCurveTo(DECK.x0 - 34 - m, 312, DECK.x0 - 14 - m, DECK.y0 - 12 - m); b.closePath(); }
  function paintOcean(b, sr, L) {
    var x, y, i, r, G = L.ground, deep = L.deep;
    var g = b.createRadialGradient(480, 310, 120, 480, 310, 620); g.addColorStop(0, deep ? '#1f4a72' : '#2f7ab0'); g.addColorStop(1, deep ? '#0c1c38' : '#1d5688'); b.fillStyle = g; b.fillRect(0, 0, W, H);
    for (i = 0; i < 50; i++) bEllipse(b, sr() * W, sr() * H, 30 + sr() * 70, 8 + sr() * 16, sr() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,10,40,0.12)');
    wavelets(b, sr, 130, 0, 56, W, H, deep ? 'rgba(160,190,230,0.3)' : 'rgba(225,245,255,0.45)');
    b.save(); b.translate(0, 13); hullPath(b, 12); b.fillStyle = 'rgba(5,20,45,0.45)'; b.fill(); b.restore();
    hullPath(b, 13); b.fillStyle = '#4a2c14'; b.fill(); b.strokeStyle = '#2a170a'; b.lineWidth = 3; b.stroke();
    hullPath(b, 7); b.fillStyle = '#a87238'; b.fill();
    hullPath(b, 1); b.fillStyle = '#5a3a1e'; b.fill();
    b.save(); hullPath(b, -3); b.clip();
    for (y = DECK.y0 - 16, r = 0; y < DECK.y1 + 16; y += 18, r++) {
      i = Math.floor(sr() * 12) - 6 + (r % 2 ? 6 : 0); b.fillStyle = 'rgb(' + (G[0] + i) + ',' + (G[1] + i) + ',' + (G[2] + i) + ')'; b.fillRect(130, y, 800, 18); b.fillStyle = 'rgba(60,35,15,0.55)'; b.fillRect(130, y, 800, 1.6);
      for (x = 140 + (r % 3) * 47; x < 930; x += 140) { b.fillRect(x, y, 1.6, 18); b.fillRect(x + 5, y + 5, 2, 2); b.fillRect(x + 5, y + 12, 2, 2); }
    }
    b.fillStyle = 'rgba(50,28,10,0.35)'; b.fillRect(DECK.x1 + 6, 150, 200, 320); // wyższy pokład dziobowy
    b.restore();
    b.fillStyle = '#6b4423'; b.fillRect(DECK.x1 + 2, DECK.y0 + 2, 10, DECK.y1 - DECK.y0 - 4); b.strokeStyle = '#33200e'; b.lineWidth = 2; b.strokeRect(DECK.x1 + 2, DECK.y0 + 2, 10, DECK.y1 - DECK.y0 - 4);
    b.strokeStyle = '#4a2c12'; b.lineWidth = 9; b.lineCap = 'round'; b.beginPath(); b.moveTo(880, 312); b.lineTo(948, 300); b.stroke(); b.lineCap = 'butt'; // bukszpryt
    bEllipse(b, 845, 312, 17, 17, '#d9c08a'); b.strokeStyle = '#8a6a3a'; b.lineWidth = 3; for (i = 5; i < 17; i += 4) { b.beginPath(); b.arc(845, 312, i, 0, Math.PI * 2); b.stroke(); } // zwój liny
    b.fillStyle = '#4a2e14'; b.fillRect(330, 262, 74, 56); b.fillStyle = '#33200e'; for (i = 0; i < 4; i++) for (r = 0; r < 3; r++) b.fillRect(336 + i * 17, 268 + r * 16, 11, 11); // krata luku
    b.strokeStyle = '#6b4423'; b.lineWidth = 5; b.beginPath(); b.arc(186, 312, 21, 0, Math.PI * 2); b.stroke(); b.lineWidth = 3; for (i = 0; i < 8; i++) { b.beginPath(); b.moveTo(186, 312); b.lineTo(186 + Math.cos(i * Math.PI / 4) * 28, 312 + Math.sin(i * Math.PI / 4) * 28); b.stroke(); } bEllipse(b, 186, 312, 5, 5, '#d9b45a'); // koło sterowe
    for (x = DECK.x0 + 4; x < DECK.x1 - 10; x += 42) { b.fillStyle = '#3a220e'; b.fillRect(x - 2, DECK.y0 - 19, 5, 13); b.fillRect(x - 2, DECK.y1 + 9, 5, 13); }
  }
  function renderOcean() { // fale poza statkiem i cień Krakena
    var i, x, y;
    ctx.strokeStyle = ship.deep ? 'rgba(170,200,240,0.4)' : 'rgba(230,247,255,0.55)'; ctx.lineWidth = 2;
    for (i = 0; i < 40; i++) {
      x = (i * 97 + time * 22) % (W + 40) - 20; y = 84 + (i * 61) % 450 + Math.sin(time * 1.6 + i) * 3;
      if (x > 112 && x < 935 && y > 170 && y < 462) continue;
      ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x, y - 5, x + 9, y); ctx.stroke();
    }
    for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'kraken' && enemies[i].mode === 'under') {
      var a = time * 0.45; x = 480 + Math.cos(a) * 430; y = 312 + Math.sin(a) * 205;
      ellipsePath(x, y, 62, 30); ctx.fillStyle = 'rgba(8,6,28,0.4)'; ctx.fill(); circle(x - 14, y - 4, 4, 'rgba(255,220,80,0.55)'); circle(x + 14, y - 4, 4, 'rgba(255,220,80,0.55)');
    }
  }
  function drawBoat(b, front) { // łódź szczurów: tył za załogą, przód przed nią
    var x = b.x, y = b.y + Math.sin(b.bob * 2.2) * 2;
    if (!front) {
      ellipsePath(x, y + 17, 68, 14); ctx.fillStyle = 'rgba(5,20,45,0.4)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 66, y - 9); ctx.quadraticCurveTo(x, y - 24, x + 66, y - 9); ctx.quadraticCurveTo(x, y + 14, x - 66, y - 9); ctx.closePath(); ctx.fillStyle = '#3a2414'; ctx.fill(); ctx.strokeStyle = '#1e1008'; ctx.lineWidth = 3; ctx.stroke();
      return;
    }
    ctx.beginPath(); ctx.moveTo(x - 68, y - 10); ctx.quadraticCurveTo(x, y + 13, x + 68, y - 10); ctx.quadraticCurveTo(x + 52, y + 21, x + 26, y + 22); ctx.lineTo(x - 26, y + 22); ctx.quadraticCurveTo(x - 52, y + 21, x - 68, y - 10); ctx.closePath();
    ctx.fillStyle = '#6a3f22'; ctx.fill(); ctx.strokeStyle = '#2a160a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#a8322a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 60, y - 1); ctx.quadraticCurveTo(x, y + 19, x + 60, y - 1); ctx.stroke();
    ctx.strokeStyle = 'rgba(235,250,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 58, y + 24); ctx.quadraticCurveTo(x - 30, y + 19, x, y + 25); ctx.quadraticCurveTo(x + 30, y + 30, x + 58, y + 23); ctx.stroke();
  }
  // --- koboldy, głazaki i szczury
  function foeStart(e) { if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3; return { fx: Math.cos(e.face), fy: Math.sin(e.face), fl: e.flash > 0 }; }
  function drawSkeleton(e) { // szkielet hieny: miecz i dziurawa tarcza albo łuk
    var q = foeStart(e), r = e.r, f = e.face, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.35, x = e.x, k, st = Math.sin(e.t * 11) * 3, by = e.y - Math.abs(Math.sin(e.t * 11)) * 2, bone = fl ? '#fff' : '#efe8d0', d = '#5e543c', bow = e.type === 'bonebow';
    shadow(x, e.y + r - 2, r * 0.9); ctx.lineCap = 'round';
    function bn(x0, y0, x1, y1, w) { ln2(x0, y0, x1, y1, d, w + 2.4); ln2(x0, y0, x1, y1, bone, w); }
    var arms = function () { var a, h1, h2;
      if (bow) { a = e.mode === 'wind' || e.mode === 'throw' ? f : f + 0.8; h1 = foeAt(x, by, a, r + 3); h2 = foeAt(x, by, f, e.mode === 'wind' ? r * 0.4 : r * 0.8); drawHyBow(x, by, a, r, e.mode === 'wind' ? 1 - e.modeT / 0.6 : 0, e.mode === 'wind'); }
      else { a = e.mode === 'wind' ? f - 1.7 : e.mode === 'strike' ? f - 1.7 + 3.4 * (1 - e.modeT / 0.18) : f + 0.8; h1 = foeAt(x, by, a, r); h2 = foeAt(x, by, f - 1.2, r * 0.9); drawBlade(h1[0], h1[1], a, 2, r + 12, 4, '#4a3420', '#b8a68c', 0, 'cross'); circle(h2[0], h2[1] + 2, r * 0.5, '#8a6236', '#3a2410', 1.8); circle(h2[0] + 2, h2[1], r * 0.14, '#2a180a'); }
      ctx.lineCap = 'round'; bn(x + fy * r * 0.5, by - r * 0.3, h1[0], h1[1], 2.6); bn(x - fy * r * 0.5, by - r * 0.3, h2[0], h2[1], 2.6); ctx.lineCap = 'butt'; };
    if (away) arms(); ctx.lineCap = 'round';
    for (k = -1; k <= 1; k += 2) { bn(x + k * r * 0.25, by + r * 0.45, x + k * r * 0.42, by + r - 1 + k * st * 0.6, 2.8); bn(x + k * r * 0.42, by + r - 1 + k * st * 0.6, x + k * r * 0.42 + fx * 4 + k * 2, by + r + k * st * 0.6, 2.8); }
    bn(x, by - r * 0.5, x, by + r * 0.45, 3.2); bn(x - r * 0.32, by + r * 0.45, x + r * 0.32, by + r * 0.45, 3.4);
    for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x, by - r * 0.52 + k * r * 0.3, r * (0.62 - k * 0.08), 0.25, Math.PI - 0.25, false); ctx.strokeStyle = d; ctx.lineWidth = 4.6; ctx.stroke(); ctx.strokeStyle = bone; ctx.lineWidth = 2.4; ctx.stroke(); }
    ctx.lineCap = 'butt';
    var hx = x + fx * 3, hy = by - r * 1.05 + fy * 2, hr = r * 0.66; if (bow) { ctx.beginPath(); ctx.arc(hx, hy, hr * 1.35, Math.PI * 0.95, Math.PI * 2.05, false); ctx.lineTo(hx + hr, hy + hr); ctx.lineTo(hx - hr, hy + hr); ctx.closePath(); ctx.fillStyle = '#4a3f5e'; ctx.fill(); ctx.strokeStyle = '#221a30'; ctx.lineWidth = 1.6; ctx.stroke(); }
    if (!away) rr2(hx + fx * 3 - hr * 0.5, hy + hr * 0.4, hr, hr * 0.62 + (e.mode === 'wind' ? 3 : Math.abs(Math.sin(e.t * 7)) * 1.6), bone, d, 1.4); circle(hx, hy, hr, bone, d, 1.8);
    if (!away) { for (k = -1; k <= 1; k += 2) { circle(hx + fx * hr * 0.35 + k * hr * 0.4, hy - 0.5, hr * 0.3, '#1a1420'); circle(hx + fx * hr * 0.45 + k * hr * 0.4, hy - 0.5, hr * 0.11, '#7dff9a'); } shape([hx + fx * hr * 0.6 - 1.6, hy + hr * 0.5, hx + fx * hr * 0.6, hy + hr * 0.18, hx + fx * hr * 0.6 + 1.6, hy + hr * 0.5], '#1a1420'); for (k = -1; k <= 1; k++) ln2(hx + fx * 3 + k * 2.6, hy + hr * 0.66, hx + fx * 3 + k * 2.6, hy + hr * 0.95, d, 1); }
    if (!away) arms(); if (e.mode === 'wind') text('!', e.x, hy - hr * 2.2, 18, '#ff4040');
    ctx.globalAlpha = 1; enemyHpBar(e, e.x, e.y + r + 3);
  }
  function drawZombie(e) { // zombie: zielony, w podartej koszuli, z wyciągniętymi rękami
    var q = foeStart(e), r = e.r, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.35, k, x = e.x + Math.sin(e.t * 2.6) * 2, st = Math.sin(e.t * 5) * 3, by = e.y - Math.abs(Math.sin(e.t * 2.6)) * 1.5, skin = fl ? '#fff' : '#8fae74', d = '#33452a', cl = fl ? '#fff' : ['#6a5a7a', '#7a5a44', '#4f6a7c'][e.id % 3];
    shadow(x, e.y + r - 2, r); for (k = -1; k <= 1; k += 2) { ellipsePath(x + k * r * 0.4, by + r - 1 + k * st, r * 0.32, r * 0.2); ctx.fillStyle = '#4a3c30'; ctx.fill(); ctx.strokeStyle = '#1e1610'; ctx.lineWidth = 1.3; ctx.stroke(); }
    var arms = function () { ctx.lineCap = 'round'; for (var s = -1; s <= 1; s += 2) { var ax = x - fy * s * r * 0.6, ay = by - r * 0.2 + fx * s * r * 0.25, hx1 = ax + fx * r * 1.05, hy1 = ay + fy * r * 0.8 + Math.sin(e.t * 3 + s) * 2 + (away ? 0 : 2); ln2(ax, ay, hx1, hy1, d, 7.5); ln2(ax, ay, hx1, hy1, skin, 5); ln2(ax, ay, (ax * 3 + hx1 * 2) / 5, (ay * 3 + hy1 * 2) / 5, cl, 6); for (var g = -1; g <= 1; g++) ln2(hx1, hy1, hx1 + fx * 4 - fy * g * 2.4, hy1 + fy * 4 + fx * g * 2.4 + 1.5, d, 1.6); } ctx.lineCap = 'butt'; };
    if (away) arms(); shape([x - r * 0.62, by - r * 0.6, x + r * 0.62, by - r * 0.6, x + r * 0.8, by + r * 0.6, x + r * 0.45, by + r * 0.42, x + r * 0.2, by + r * 0.78, x - r * 0.15, by + r * 0.45, x - r * 0.45, by + r * 0.8, x - r * 0.8, by + r * 0.5], cl, '#241c22', 1.8); if (!away) { ellipsePath(x + r * 0.2, by + r * 0.05, r * 0.2, r * 0.26); ctx.fillStyle = skin; ctx.fill(); ln2(x - r * 0.45, by - r * 0.15, x - r * 0.1, by + r * 0.1, '#e8dcc0', 1.6); }
    var tl = Math.sin(e.t * 1.6) * 0.16, hr = r * 0.62; ctx.save(); ctx.translate(x + fx * 3, by - r * 0.98 + fy * 2); ctx.rotate(tl); for (k = -1; k <= 1; k += 2) circle(k * hr * 0.75, -hr * 0.7, hr * 0.32, skin, d, 1.4); circle(0, 0, hr, skin, d, 1.8); for (k = -1; k <= 1; k++) ln2(k * 3, -hr * 0.8, k * 4 + 1, -hr * 1.45, d, 1.8);
    if (!away) { circle(fx * hr * 0.3 - hr * 0.4, -1, hr * 0.32, '#fff', d, 1); circle(fx * hr * 0.3 + hr * 0.42, -1, hr * 0.23, '#fff6c8', d, 1); circle(fx * hr * 0.4 - hr * 0.36, 0, 1.4, '#1a1a10'); circle(fx * hr * 0.4 + hr * 0.4, -1.4, 1.2, '#1a1a10'); ellipsePath(fx * hr * 0.4, hr * 0.5, hr * 0.4, hr * 0.2 + Math.abs(Math.sin(e.t * 2)) * 1.6); ctx.fillStyle = '#2a1a1c'; ctx.fill(); ctx.fillStyle = '#f4ecd0'; ctx.fillRect(fx * hr * 0.4 - 2.6, hr * 0.36, 2, 2.2); ln2(-hr * 0.8, -hr * 0.45, -hr * 0.2, -hr * 0.6, '#5a2a30', 1.2); }
    ctx.restore(); if (!away) arms(); ctx.globalAlpha = 1; enemyHpBar(e, e.x, e.y + r + 3);
  }
  function drawBoneDragon(e) { // Kościany Smok widziany z góry: czaszka z rogami, żebra, kościste skrzydła, zielony żar w środku
    var r = e.r, x = e.x, y = e.y, fl = e.flash > 0, B = fl ? '#ffffff' : '#ede5cb', D = '#574c34', k, s, t, wind = e.mode === 'wind', fire = wind && e.atk === 'fire';
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    function bn(x0, y0, x1, y1, w) { ln2(x0, y0, x1, y1, D, w + 3); ln2(x0, y0, x1, y1, B, w); }
    function skull(big) { // pysk w stronę +x
      for (var s = -1; s <= 1; s += 2) shape([-r * 0.1, s * r * 0.26, -r * 0.62, s * r * 0.62, -r * 0.3, s * r * 0.16], B, D, 2);
      shape([-r * 0.3, -r * 0.3, r * 0.12, -r * 0.38, r * 0.72, -r * 0.18, r * 0.82, 0, r * 0.72, r * 0.18, r * 0.12, r * 0.38, -r * 0.3, r * 0.3], B, D, 2.4);
      for (s = -1; s <= 1; s += 2) { circle(r * 0.08, s * r * 0.19, r * 0.13, '#14160f'); circle(r * 0.1, s * r * 0.19, r * (big ? 0.1 : 0.06), '#7dff9a'); circle(r * 0.66, s * r * 0.07, 1.8, '#2a2418'); for (var q = 0; q < 4; q++) shape([r * (0.24 + q * 0.13), s * r * (0.33 - q * 0.035), r * (0.31 + q * 0.13), s * r * (0.45 - q * 0.035), r * (0.35 + q * 0.13), s * r * (0.3 - q * 0.035)], '#fffdf2', D, 1); } }
    if (e.mode === 'heap') { // sterta kości
      var sh = e.modeT < 1 ? Math.sin(time * 45) * (1 - e.modeT) * 4 : 0; shadow(x, y + 10, r * 1.3); ctx.save(); ctx.translate(x + sh, y); ctx.lineCap = 'round'; for (k = 0; k < 17; k++) { var ha = k * 2.4, hd = r * (1 - k / 22), hx = Math.cos(ha) * hd, hy = Math.sin(ha) * hd * 0.55 + 6 - k * 0.9; bn(hx - Math.cos(ha * 1.7) * 12, hy - Math.sin(ha * 1.7) * 8, hx + Math.cos(ha * 1.7) * 12, hy + Math.sin(ha * 1.7) * 8, 4.6); } ctx.lineCap = 'butt'; ctx.translate(-r * 0.15, -14); ctx.rotate(0.35); ctx.scale(0.85, 0.85); skull(e.modeT < 1); ctx.restore(); ctx.globalAlpha = 1; return; }
    shadow(x, y + r * 0.45, r * 1.3); ctx.save(); ctx.translate(x, y - 6); ctx.rotate(e.face + (e.tailT > 0 ? (0.35 - e.tailT) / 0.35 * Math.PI * 2 : 0)); ctx.lineCap = 'round';
    var flap = Math.sin(e.t * 3) * 0.14 + (wind ? 0.3 : 0); // skrzydła: trzy palce i resztki błony
    for (s = -1; s <= 1; s += 2) { ctx.save(); ctx.scale(1, s); ctx.rotate(-flap); shape([r * 0.1, r * 0.35, -r * 0.1, r * 1.35, -r * 0.65, r * 1.62, -r * 0.62, r * 1.1, -r * 1.08, r * 1.2, -r * 0.8, r * 0.72, -r * 1.15, r * 0.6, -r * 0.4, r * 0.3], 'rgba(96,104,92,0.62)', 'rgba(50,54,44,0.8)', 1.4); bn(r * 0.1, r * 0.3, r * 0.12, r * 1.2, 5); bn(r * 0.12, r * 1.2, -r * 0.65, r * 1.62, 3.6); bn(r * 0.12, r * 1.2, -r * 1.08, r * 1.2, 3.4); bn(r * 0.12, r * 1.2, -r * 1.15, r * 0.6, 3.2); shape([r * 0.08, r * 1.22, r * 0.34, r * 1.44, r * 0.2, r * 1.14], '#fffdf2', D, 1.2); ctx.restore(); }
    for (k = 11; k >= 0; k--) { t = k / 11; var tx = -r * 0.65 - t * r * 1.75, ty = Math.sin(e.t * 2.6 - t * 3) * r * 0.4 * t, w = r * (0.2 - t * 0.12); shape([tx, ty - w * 1.7, tx + w, ty, tx, ty + w * 1.7, tx - w, ty], B, D, 1.6); }
    for (k = 0; k < 4; k++) { var fr = k < 2 ? 1 : -1, sd = k % 2 ? 1 : -1, sw = Math.sin(e.t * 6 + k * 1.6) * 5; bn(fr * r * 0.4, sd * r * 0.3, fr * r * 0.5 + sw, sd * r * 0.85, 5); for (t = -1; t <= 1; t++) bn(fr * r * 0.5 + sw, sd * r * 0.85, fr * r * 0.5 + sw + 7, sd * r * 0.85 + t * 5 + sd * 3, 1.6); }
    var gl = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.75); gl.addColorStop(0, 'rgba(150,255,170,' + (fire ? 0.95 : 0.55 + 0.2 * Math.sin(time * 4)) + ')'); gl.addColorStop(1, 'rgba(60,200,90,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2); ctx.fill();
    for (k = 0; k < 6; k++) for (s = -1; s <= 1; s += 2) { var bx = r * 0.5 - k * r * 0.2, rl = r * [0.42, 0.54, 0.6, 0.56, 0.46, 0.34][k]; ctx.beginPath(); ctx.moveTo(bx, 0); ctx.quadraticCurveTo(bx + 5, s * rl * 0.75, bx - 7, s * rl); ctx.strokeStyle = D; ctx.lineWidth = 6.4; ctx.stroke(); ctx.strokeStyle = B; ctx.lineWidth = 3.8; ctx.stroke(); }
    bn(-r * 0.7, 0, r * 0.95, 0, 6); for (k = 0; k < 8; k++) shape([-r * 0.66 + k * r * 0.21 - 5, 0, -r * 0.66 + k * r * 0.21 + 3, -5, -r * 0.66 + k * r * 0.21 + 3, 5], '#fffdf2', D, 1);
    ctx.lineCap = 'butt'; ctx.translate(r * 1.12, 0); if (wind) circle(r * 0.55, 0, r * 0.3, e.atk === 'fire' ? 'rgba(125,255,154,0.6)' : 'rgba(255,240,200,0.4)'); skull(wind); ctx.restore();
    if (wind) text('!', x, y - r - 30, 24, '#ff4040'); ctx.globalAlpha = 1;
  }
  function drawKobold(e) {
    var q = foeStart(e), r = e.r, f = e.face, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.35, x = e.x + (e.mode === 'wind' ? Math.sin(time * 50) : 0), k, st = Math.sin(e.t * 13) * (e.awake ? 2.5 : 0.4), by = e.y - Math.abs(Math.sin(e.t * (e.awake ? 11 : 2))) * 2;
    var skin = fl ? '#fff' : '#c4703e', d = '#5c2a12', belly = fl ? '#fff' : '#ecc48e';
    shadow(x, e.y + r - 2, r);
    ctx.lineCap = 'round'; ctx.strokeStyle = d; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x - fx * r * 0.7, by + r * 0.5); ctx.quadraticCurveTo(x - fx * r * 1.9, by + r * 0.9, x - fx * r * 2 + st, by + r * 0.1); ctx.stroke(); ctx.strokeStyle = skin; ctx.lineWidth = 4.2; ctx.stroke(); ctx.lineCap = 'butt';
    var arms = function () {
      var a = e.mode === 'wind' ? f - 1.7 : (e.mode === 'strike' ? f - 1.7 + 3.4 * (1 - e.modeT / 0.18) : f + 0.8), h1 = foeAt(x, by, a, r * 1.0), h2 = foeAt(x, by, f - 1.2, r * 0.9);
      drawBlade(h1[0], h1[1], a, 2, r + 8, 4.2, '#3a3e44', '#d8dee4', 0, 'cross'); foeArms(x, by, r, f, [h1, h2], skin, d);
    };
    if (away) arms();
    for (k = -1; k <= 1; k += 2) { ellipsePath(x + k * r * 0.42, by + r - 1 + k * st, r * 0.34, r * 0.2); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.4; ctx.stroke(); }
    ellipsePath(x, by + r * 0.15, r * 0.82, r * 0.9); ctx.fillStyle = fl ? '#fff' : '#5c6a3a'; ctx.fill(); ctx.strokeStyle = '#2a3216'; ctx.lineWidth = 1.8; ctx.stroke(); // kaftan
    if (!away) { ellipsePath(x + fx * 3, by + r * 0.2, r * 0.42, r * 0.62); ctx.fillStyle = belly; ctx.fill(); }
    ctx.fillStyle = '#4a2c12'; ctx.fillRect(x - r * 0.8, by + r * 0.42, r * 1.6, 3.5); ctx.fillStyle = '#e8bf45'; ctx.fillRect(x - 2.5, by + r * 0.38, 5, 5);
    var hx = x + fx * 3, hy = by - r * 0.85 + fy * 2, hr = r * 0.7;
    for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.6, hy - hr * 0.2); ctx.lineTo(hx + k * hr * 1.9, hy - hr * 0.75); ctx.lineTo(hx + k * hr * 0.8, hy + hr * 0.45); ctx.closePath(); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.4; ctx.stroke(); } // długie uszy
    circle(hx, hy, hr, skin, d, 1.8);
    if (!away) { // pyszczek jaszczurki, żółte oczy, kły
      ellipsePath(hx + fx * hr * 0.75, hy + hr * 0.35, hr * (0.5 + Math.abs(fx) * 0.3), hr * 0.36); ctx.fillStyle = belly; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.3; ctx.stroke();
      circle(hx + fx * hr * 1.3 - 1.5, hy + hr * 0.22, 0.9, d); circle(hx + fx * hr * 1.3 + 1.5, hy + hr * 0.22, 0.9, d);
      ctx.fillStyle = '#fff'; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(hx + fx * hr * 0.8 + k * 3 - 1.4, hy + hr * 0.5); ctx.lineTo(hx + fx * hr * 0.8 + k * 3 + 1.4, hy + hr * 0.5); ctx.lineTo(hx + fx * hr * 0.8 + k * 3, hy + hr * 0.95); ctx.closePath(); ctx.fill(); }
      for (k = -1; k <= 1; k += 2) { circle(hx + fx * hr * 0.3 + k * hr * 0.4, hy - hr * 0.1, hr * 0.24, '#ffe14a', d, 1); ctx.fillStyle = '#1a0c04'; ctx.fillRect(hx + fx * hr * 0.3 + k * hr * 0.4 + fx * 1.2 - 0.8, hy - hr * 0.1 - 2, 1.6, 4); }
    }
    ctx.beginPath(); ctx.arc(hx, hy - hr * 0.3, hr * 1.02, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : '#a88a3a'; ctx.fill(); ctx.strokeStyle = '#4a3a10'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#7a621e'; ctx.fillRect(hx - hr * 1.25, hy - hr * 0.42, hr * 2.5, 3); // hełm górnika
    ctx.fillStyle = '#fff6dc'; ctx.fillRect(hx - 2, hy - hr * 1.3 - 6, 4, 8); ellipsePath(hx, hy - hr * 1.3 - 9 + Math.sin(time * 17 + e.id) * 0.6, 2.3, 4); ctx.fillStyle = '#ffb52a'; ctx.fill(); // świeczka
    if (!away) arms();
    if (e.mode === 'wind') text('!', e.x, hy - hr * 2.6, 18, '#ff4040');
    ctx.globalAlpha = 1; enemyHpBar(e, e.x, e.y + r + 2);
  }
  function drawTitan(e) { // Magiczny Golem: olbrzym z ciemnych głazów, fioletowe kryształy na barkach i runa na piersi
    var q = foeStart(e), r = e.r, fx = q.fx, fy = q.fy, away = fy < -0.35, wind = e.mode === 'wind', hit = e.mode === 'strike', walk = e.mode === 'walk' && !e.badge, k, sd;
    var st = walk ? Math.sin(e.t * 4) * 6 : 0, by = e.y - (walk ? Math.abs(Math.sin(e.t * 4)) * 3 : 0), x = e.x + (wind ? rand(-1.6, 1.6) : 0), rage = e.hp < e.maxhp * 0.5;
    var W0 = ['#fff', '#fff', '#fff', '#fff', '#fff'], P = q.fl ? W0 : ROCK_PAL.under, D = q.fl ? W0 : ['#15121e', '#2c2740', '#433c5a', '#5c5476', '#756c92'], glow = rage ? '#ff6ae0' : '#b06aff', pul = 0.6 + 0.4 * Math.sin(time * (rage ? 9 : 4));
    shadow(x, e.y + r - 4, r * 1.2);
    chunk(x - r * 0.45, by + r * 0.8 + st, r * 0.36, r * 0.32, 0.1, 0.2, D); chunk(x + r * 0.45, by + r * 0.8 - st, r * 0.36, r * 0.32, -0.1, 0.7, D);
    var arms = function () {
      for (sd = -1; sd <= 1; sd += 2) {
        var hx = x + sd * r * 1.25 + fx * r * 0.2, hy = by + r * 0.45 - sd * st, on = e.atk === 'punch' ? (e.fist % 2 ? sd < 0 : sd > 0) : true;
        if (wind && on) { if (e.atk === 'punch') { hx = x - fx * r * 0.5 + sd * r * 1.2; hy = by - fy * r * 0.5 - r * 0.5; } else if (e.atk === 'bolt') { hx = x + fx * r * 1.1 + sd * r * 0.4; hy = by + fy * r * 0.8 - r * 0.2; } else { hx = x + sd * r * 0.6; hy = by - r * 1.95; } }
        if (hit && on) { if (e.atk === 'punch') { hx = x + fx * 98 - fy * sd * 8; hy = by + fy * 88 + r * 0.1; } else if (e.atk === 'slam') { hx = x + sd * r * 1.05; hy = by + r * 0.95; } else if (e.atk === 'roof') { hx = x + sd * r * 0.8; hy = by - r * 1.5; } }
        var bx = x + sd * r * 0.85, sy = by - r * 0.45;
        chunk(bx + (hx - bx) * 0.35, sy + (hy - sy) * 0.35, r * 0.27, r * 0.25, sd, 0.4, D); chunk(bx + (hx - bx) * 0.68, sy + (hy - sy) * 0.68, r * 0.28, r * 0.26, -sd, 0.9, D);
        chunk(hx, hy, r * 0.44, r * 0.4, sd * 0.3, 0.55, P);
        ctx.strokeStyle = glow; ctx.globalAlpha *= pul; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(hx - r * 0.16, hy + 1); ctx.lineTo(hx, hy + r * 0.1); ctx.lineTo(hx + r * 0.16, hy - 1); ctx.stroke(); ctx.globalAlpha /= pul;
      }
    };
    if (away) arms();
    chunk(x, by + r * 0.42, r * 0.62, r * 0.4, 0, 0.33, D); chunk(x, by - r * 0.15, r * 0.98, r * 0.72, 0, 0.12, P);
    for (sd = -1; sd <= 1; sd += 2) { // barki z kryształami
      for (k = 0; k < 3; k++) { ctx.save(); ctx.translate(x + sd * (r * 0.62 + k * r * 0.17), by - r * 0.72); ctx.rotate(sd * (k * 0.35 - 0.1)); drawGem(0, -r * (0.2 + (k === 1 ? 0.12 : 0)), r * (k === 1 ? 0.34 : 0.24), q.fl ? '#fff' : glow); ctx.restore(); }
      chunk(x + sd * r * 0.8, by - r * 0.45, r * 0.42, r * 0.36, sd * 0.3, 0.5 + sd * 0.2, P);
    }
    if (!away) { // runa na piersi
      ctx.globalAlpha *= pul; ctx.strokeStyle = glow; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(x + fx * 5, by - r * 0.08, r * 0.24, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); for (k = 0; k < 4; k++) { var ra = k * Math.PI * 2 / 3 - Math.PI / 2; ctx.lineTo(x + fx * 5 + Math.cos(ra) * r * 0.22, by - r * 0.08 + Math.sin(ra) * r * 0.22); } ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha /= pul;
    }
    var hx2 = x + fx * 7, hy2 = by - r * 0.98 + fy * 3; chunk(hx2, hy2, r * 0.44, r * 0.42, 0, 0.77, P);
    if (!away) {
      chunk(hx2 + fx * 4, hy2 + r * 0.22, r * 0.34, r * 0.16, 0, 0.25, D); // szczęka
      for (sd = -1; sd <= 1; sd += 2) { circle(hx2 + fx * 6 + sd * r * 0.17, hy2 - r * 0.02, r * 0.12, '#17121f'); circle(hx2 + fx * 6 + sd * r * 0.17, hy2 - r * 0.02, r * 0.08, glow, '#fff', 1); }
      ctx.strokeStyle = '#17121f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx2 + fx * 6 - r * 0.32, hy2 - r * 0.24); ctx.lineTo(hx2 + fx * 6 - r * 0.06, hy2 - r * 0.1); ctx.moveTo(hx2 + fx * 6 + r * 0.32, hy2 - r * 0.24); ctx.lineTo(hx2 + fx * 6 + r * 0.06, hy2 - r * 0.1); ctx.stroke();
      arms();
    }
    if (wind && e.atk === 'bolt') circle(x + fx * r * 1.3, by + fy * r - r * 0.2, 8 + pul * 8, 'rgba(200,120,255,0.7)', '#fff', 2);
    ctx.globalAlpha = 1;
  }
  function drawGolem(e) {
    var q = foeStart(e), r = e.r, f = e.face, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.35, x = e.x + (e.mode === 'wind' ? rand(-1.5, 1.5) : 0), k, st = Math.sin(e.t * 6) * (e.awake ? 4 : 0), by = e.y - Math.abs(Math.sin(e.t * 6)) * (e.awake ? 2 : 0);
    function stone(sx, sy, rx, ry, rot, c) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot || 0); ctx.beginPath(); ctx.moveTo(-rx, ry * 0.2); ctx.lineTo(-rx * 0.65, -ry * 0.8); ctx.lineTo(rx * 0.25, -ry); ctx.lineTo(rx * 0.95, -ry * 0.4); ctx.lineTo(rx, ry * 0.45); ctx.lineTo(rx * 0.35, ry); ctx.lineTo(-rx * 0.6, ry * 0.85); ctx.closePath();
      ctx.fillStyle = fl ? '#fff' : c || '#8d8474'; ctx.fill(); ctx.strokeStyle = '#3a342b'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-rx * 0.6, -ry * 0.55); ctx.lineTo(rx * 0.2, -ry * 0.75); ctx.lineTo(rx * 0.1, -ry * 0.3); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill(); ctx.restore();
    }
    shadow(x, e.y + r - 2, r * 1.15);
    stone(x - r * 0.5, by + r * 0.85 + st, r * 0.38, r * 0.3, 0.2, '#756c5e'); stone(x + r * 0.5, by + r * 0.85 - st, r * 0.38, r * 0.3, -0.3, '#756c5e');
    var up = e.mode === 'wind', hit = e.mode === 'slam', fists = function () {
      for (k = -1; k <= 1; k += 2) {
        var hx = up ? x + k * r * 0.45 : x + k * r * 1.15 + fx * r * (hit ? 0.9 : 0.25) * 1, hy = up ? by - r * 2.1 : by + r * (hit ? 0.9 : 0.35) + fy * r * 0.5; if (hit) hx = x + fx * r * 1.2 + k * r * 0.35;
        stone(x + (hx - x) * 0.55 + k * r * 0.2, by - r * 0.3 + (hy - by + r * 0.3) * 0.5, r * 0.3, r * 0.26, k, '#7d7466'); stone(hx, hy, r * 0.46, r * 0.42, k * 0.5, '#9b917f');
      }
    };
    if (away) fists();
    stone(x, by, r * 1.0, r * 0.82, 0.05); stone(x - r * 0.35, by - r * 0.45, r * 0.55, r * 0.42, 0.4, '#9b917f'); stone(x + r * 0.45, by - r * 0.4, r * 0.5, r * 0.4, -0.5, '#81786a');
    if (!fl) { ctx.strokeStyle = '#f5cd4e'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x - r * 0.5, by + r * 0.1); ctx.lineTo(x - r * 0.15, by + r * 0.32); ctx.lineTo(x + r * 0.2, by + r * 0.12); ctx.lineTo(x + r * 0.55, by + r * 0.38); ctx.stroke(); } // żyłka złota
    var hx2 = x + fx * 4, hy2 = by - r * 1.05; stone(hx2, hy2, r * 0.52, r * 0.44, 0, '#a59b88');
    if (!away) { for (k = -1; k <= 1; k += 2) { circle(hx2 + fx * 4 + k * r * 0.2, hy2 - 1, r * 0.15, up ? '#ff6a2a' : '#ffc23a', '#3a1a08', 1.4); } ctx.strokeStyle = '#2a241c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx2 + fx * 4 - 6, hy2 + r * 0.24); ctx.lineTo(hx2 + fx * 4 - 1, hy2 + r * 0.2); ctx.lineTo(hx2 + fx * 4 + 6, hy2 + r * 0.26); ctx.stroke(); fists(); }
    if (up) text('!', e.x, hy2 - r * 1.6, 20, '#ff4040');
    ctx.globalAlpha = 1; enemyHpBar(e, e.x, e.y + r + 4);
  }
  function drawRat(e) {
    if (e.type === 'ratcaptain' && !e.big) { e.big = true; ctx.save(); ctx.translate(e.x, e.y + e.r); ctx.scale(1.5, 1.5); ctx.translate(-e.x, -e.y - 12); try { drawRat(e); } finally { ctx.restore(); e.big = false; } return; } // kapitan: ten sam szczur, tylko większy
    var cap = e.type === 'ratcaptain';
    var q = foeStart(e), r = 12, f = e.face, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.35 && e.type !== 'ratcannon', x = e.x, k, walk = e.mode === 'walk' && !e.boat, st = walk ? Math.sin(e.t * 13) * 2.5 : 0, z = e.z || 0;
    var by = e.y - (walk ? Math.abs(Math.sin(e.t * 11)) * 2 : 0) - z, fur = fl ? '#fff' : ['#8f8078', '#75675f', '#a3948a'][e.id % 3], d = '#3a2f2a', band = ['#c4342a', '#2a2a30', '#3a6ab0'][e.id % 3], pink = '#eba9a4';
    if (!e.boat) shadow(x, e.y + r - 2, r);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#a86a66'; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(x - fx * r * 0.7, by + r * 0.6); ctx.bezierCurveTo(x - fx * r * 1.6 - 3, by + r * 1.2, x - fx * r * 1.7, by + r * 0.1, x - fx * r * 2.3 - 2 + st, by + r * 0.4); ctx.stroke(); ctx.strokeStyle = pink; ctx.lineWidth = 2.8; ctx.stroke(); ctx.lineCap = 'butt';
    var gear = function () {
      var h1, h2, c = Math.cos(f), s = Math.sin(f);
      if (e.type === 'ratsword' || cap) {
        var a = e.mode === 'wind' ? f - 1.7 : (e.mode === 'strike' ? f - 1.7 + 3.4 * (1 - e.modeT / 0.18) : (e.mode === 'jump' ? -Math.PI / 2 : f + 0.8)); h1 = foeAt(x, by, a, r); h2 = foeAt(x, by, f - 1.2, r * 0.9);
        drawBlade(h1[0], h1[1], a, 2, r + 15, cap ? 7.5 : 5, '#33383e', cap ? '#f2e6b8' : '#dfe5ea', cap ? 7 : 5, 'cross');
      } else if (e.type === 'ratgun') { // muszkiet
        var kick = e.mode === 'throw' ? -4 : 0; h1 = foeAt(x + c * kick, by - 1, f, r * 0.7); h2 = foeAt(x + c * kick, by - 1, f, r * 1.4);
        ctx.save(); ctx.translate(x + c * kick, by - 2); ctx.rotate(f); ctx.fillStyle = '#6b4020'; ctx.fillRect(-4, -2.5, 24, 6); ctx.fillStyle = '#3f444b'; ctx.fillRect(8, -3.5, 27, 4); ctx.fillStyle = '#d9b45a'; ctx.fillRect(18, -4, 3, 7); ctx.fillRect(32, -4.5, 3.5, 6); ctx.restore();
      } else { // armata na łożu
        ctx.save(); ctx.translate(x + c * 6, by + 5 + s * 3); ctx.rotate(f); var kb = e.mode === 'throw' ? -7 : 0; ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-14 + kb, -9, 24, 18); ctx.beginPath(); ctx.moveTo(-12 + kb, -8); ctx.lineTo(28 + kb, -6.5); ctx.lineTo(28 + kb, 6.5); ctx.lineTo(-12 + kb, 8); ctx.arc(-12 + kb, 0, 8, Math.PI / 2, Math.PI * 1.5, false); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : '#33373e'; ctx.fill(); ctx.strokeStyle = '#111317'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#565c66'; ctx.fillRect(-6 + kb, -6, 30, 3); ctx.fillStyle = '#111317'; ctx.fillRect(25 + kb, -8, 5, 16); ctx.restore();
        if (e.mode === 'wind') { circle(x - c * 12, by - 6 - s * 12, 2 + Math.random() * 3, '#ffd34d'); circle(x - c * 12, by - 6 - s * 12, 1.5, '#fff'); }
        h1 = [x - c * 6 - s * 8, by + 2 + c * 6]; h2 = [x - c * 6 + s * 8, by + 2 - c * 6];
      }
      foeArms(x, by, r, f, [h1, h2], fur, d, pink);
    };
    if (e.type === 'ratcannon') by -= 6;
    if (away) gear();
    for (k = -1; k <= 1; k += 2) { ellipsePath(x + k * r * 0.4, by + r - 1 + k * st, r * 0.32, r * 0.2); ctx.fillStyle = '#2a1a10'; ctx.fill(); }
    ctx.save(); ellipsePath(x, by + r * 0.15, r * 0.82, r * 0.92); ctx.fillStyle = fl ? '#fff' : '#f3ede0'; ctx.fill(); ctx.clip(); if (!fl) { if (cap) { ctx.fillStyle = '#24386e'; ctx.fillRect(x - r, by - r, r * 2, r * 2.2); ctx.fillStyle = '#f0c040'; ctx.fillRect(x - 5, by - r, 2, r * 2); ctx.fillRect(x + 3, by - r, 2, r * 2); } else { ctx.fillStyle = e.id % 2 ? '#b8382e' : '#33507a'; for (k = -1; k < 3; k++) ctx.fillRect(x - r, by - r * 0.3 + k * 6.5, r * 2, 3.2); } } ctx.restore(); // koszulka w paski
    ellipsePath(x, by + r * 0.15, r * 0.82, r * 0.92); ctx.strokeStyle = d; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = '#3a2414'; ctx.fillRect(x - r * 0.78, by + r * 0.5, r * 1.56, 4); ctx.fillStyle = '#e8bf45'; ctx.fillRect(x - 3, by + r * 0.45, 6, 5.5);
    var hx = x + fx * 3, hy = by - r * 0.85 + fy * 2, hr = r * 0.72;
    for (k = -1; k <= 1; k += 2) { circle(hx + k * hr * 0.95, hy - hr * 0.45, hr * 0.5, fur, d, 1.4); circle(hx + k * hr * 0.95, hy - hr * 0.45, hr * 0.28, pink); }
    circle(hx, hy, hr, fur, d, 1.8);
    if (!away) { // długi pyszczek z wąsami, jedno oko pod opaską
      var mx = hx + fx * hr * 0.85, my = hy + hr * 0.38; ellipsePath(mx, my, hr * (0.42 + Math.abs(fx) * 0.35), hr * 0.34); ctx.fillStyle = fl ? '#fff' : '#cbbdb2'; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 1.2; ctx.stroke(); circle(mx + fx * hr * 0.65, my - 1, 2, '#e8808a');
      ctx.fillStyle = '#fff'; ctx.fillRect(mx - 1.6, my + hr * 0.22, 3.2, 4); ctx.strokeStyle = '#4a403a'; ctx.lineWidth = 0.8; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(mx + k * 3, my); ctx.lineTo(mx + k * 11, my - 2); ctx.moveTo(mx + k * 3, my + 1); ctx.lineTo(mx + k * 11, my + 3); ctx.stroke(); }
      circle(hx + fx * 2 + hr * 0.4, hy - hr * 0.12, hr * 0.19, '#1a0c08'); circle(hx + fx * 2 + hr * 0.45, hy - hr * 0.2, 0.9, '#fff');
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx - hr, hy - hr * 0.1); ctx.lineTo(hx + hr * 0.7, hy - hr * 0.62); ctx.stroke(); circle(hx + fx * 2 - hr * 0.42, hy - hr * 0.1, hr * 0.3, '#111');
    }
    if (cap) { // siwa broda i czapka kapitana z kotwicą
      if (!away) { shape([hx - hr * 0.95, hy + hr * 0.45, hx - hr * 0.8, hy + hr * 1.3, hx - hr * 0.4, hy + hr * 1.25, hx + fx * 2, hy + hr * 1.95, hx + hr * 0.4, hy + hr * 1.25, hx + hr * 0.8, hy + hr * 1.3, hx + hr * 0.95, hy + hr * 0.45, hx + fx * 3, hy + hr * 0.8], fl ? '#fff' : '#e8e2d6', '#8a8070', 1.3); ln2(hx - 3, hy + hr, hx - 2, hy + hr * 1.4, '#b8ae9c', 1); ln2(hx + 3, hy + hr, hx + 2, hy + hr * 1.4, '#b8ae9c', 1); }
      blot(hx, hy - hr * 1.12, hr * 1.35, hr * 0.62, fl ? '#fff' : '#fbfbf6', '#1a2040', 1.5); rr2(hx - hr, hy - hr * 0.88, hr * 2, hr * 0.42, '#24386e', '#0e1838', 1.3); if (!away) { blot(hx + fx * 3, hy - hr * 0.42, hr * 0.85, hr * 0.2, '#14141c'); circle(hx + fx * 2, hy - hr * 0.95, 2.5, '#f0c040', '#7a5a08', 0.9); }
      if (!away) gear(); if (e.mode === 'wind') text('!', x, hy - hr * 2.4, 14, '#ff4040'); ctx.globalAlpha = 1; enemyHpBar(e, x, by - r * 2.7); return;
    }
    ctx.beginPath(); ctx.arc(hx, hy - hr * 0.28, hr * 1.04, Math.PI * 1.02, -0.02, false); ctx.quadraticCurveTo(hx, hy - hr * 0.62, hx - hr * 1.04, hy - hr * 0.32); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : band; ctx.fill(); ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 1.4; ctx.stroke(); // chustka
    ctx.beginPath(); ctx.moveTo(hx - fx * hr * 0.9, hy - hr * 0.5); ctx.lineTo(hx - fx * hr * 1.9 - 4, hy - hr * 0.2 + st); ctx.lineTo(hx - fx * hr * 1.6, hy + hr * 0.25); ctx.closePath(); ctx.fillStyle = band; ctx.fill(); ctx.stroke();
    if (!away) gear();
    if (e.mode === 'wind') text('!', x, hy - hr * 1.9, 18, '#ff4040');
    ctx.globalAlpha = 1; enemyHpBar(e, x, by - r * 2.6);
  }
  // --- Kraken i macki
  function tube(P, col, dark, lite) { // P: punkty { x, y, r } od nasady do czubka
    var i, k; ctx.lineCap = 'round';
    for (k = 0; k < 2; k++) for (i = 1; i < P.length; i++) { ctx.strokeStyle = k ? col : dark; ctx.lineWidth = (P[i - 1].r + P[i].r) + (k ? 0 : 5); ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke(); }
    for (i = 1; i < P.length; i++) circle(P[i].x + P[i].r * 0.28, P[i].y + P[i].r * 0.3, Math.max(1.5, P[i].r * 0.34), lite, dark, 0.8); // przyssawki
    ctx.lineCap = 'butt';
  }
  function foam(x, y, w) { ctx.strokeStyle = 'rgba(235,250,255,0.85)'; ctx.lineWidth = 3; ellipsePath(x, y, w + Math.sin(time * 5) * 2, w * 0.36); ctx.stroke(); ctx.lineWidth = 1.5; ellipsePath(x, y, w * 1.35 + Math.sin(time * 5 + 2) * 2, w * 0.5); ctx.stroke(); }
  function drawTentacle(e) {
    var fl = e.flash > 0, col = fl ? '#fff' : '#a8487c', dark = '#4a1636', lite = '#f0b0c8', P = [], i, n = 10, k = e.mode === 'rise' ? 1 - e.modeT / 0.8 : (e.mode === 'sink' ? Math.max(0, e.modeT / 0.6) : 1), c = Math.cos(e.face), s = Math.sin(e.face);
    foam(e.x, e.y + 10, 26);
    if (e.mode === 'lie') {
      ctx.save(); ctx.translate(5, 8); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#000'; ctx.lineWidth = 24; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + c * ARM_LEN, e.y + s * ARM_LEN); ctx.stroke(); ctx.restore();
      for (i = 0; i <= n; i++) { var w = Math.sin(i * 0.9 + time * 5) * 3 * i / n; P.push({ x: e.x + c * ARM_LEN * i / n - s * w, y: e.y + s * ARM_LEN * i / n + c * w, r: 17 - i * 1.15 }); }
    } else {
      var wind = e.mode === 'wind' ? 1 - e.modeT / 0.95 : 0, lean = e.mode === 'wind' ? -wind * 0.55 : Math.sin(e.t * 1.7) * 0.25, hgt = 116 * k + wind * 18;
      for (i = 0; i <= n; i++) { var q = i / n, cu = q * q; P.push({ x: e.x + c * cu * 60 * (0.35 + lean) + Math.sin(e.t * 2.3 + q * 3) * 9 * q, y: e.y + 6 - Math.sin(q * 1.9) * hgt * 0.98 + cu * 12 + s * cu * 14, r: 17 - i * 1.15 }); }
    }
    if (k > 0.05) tube(P, col, dark, lite);
    if (e.mode === 'wind') text('!', P[n].x, P[n].y - 20, 20, '#ff4040');
    enemyHpBar(e, e.x, e.y + 22);
  }
  function drawKraken(e) {
    var up = e.badge || e.mode === 'up' || e.mode === 'wind' || e.mode === 'strike', k = up ? 1 : (e.mode === 'emerge' ? clamp(1 - e.modeT / 1.1, 0, 1) : (e.mode === 'sink' ? clamp(e.modeT / 0.8, 0, 1) : 0)), i, j;
    if (k <= 0) return;
    var r = e.r, x = e.x, wy = e.y + 30, y = e.y + (1 - k) * 120 + (e.badge ? 0 : Math.sin(e.t * 2) * 3), fl = e.flash > 0, skin = fl ? '#fff' : '#a03c74', d = '#43102f', bite = e.atk === 'bite' && (e.mode === 'wind' || e.mode === 'strike');
    ctx.save(); if (!e.badge) { ctx.beginPath(); ctx.rect(x - 130, 0, 260, wy); ctx.clip(); }
    for (j = -1; j <= 1; j += 2) for (i = 0; i < 2; i++) { var P = [], q; for (q = 0; q <= 7; q++) P.push({ x: x + j * (r * 0.55 + q * (9 + i * 5)), y: y + 26 - Math.sin(q * 0.42 + i * 0.3) * (34 + i * 16) + Math.sin(e.t * 3 + q * 0.7 + i * 2) * 4, r: 11 - q * 1.1 }); tube(P, fl ? '#fff' : '#8a3264', d, '#f0b0c8'); }
    ctx.beginPath(); ctx.moveTo(x - r * 0.85, y + r * 0.9); ctx.bezierCurveTo(x - r * 1.35, y, x - r * 0.95, y - r * 1.55, x, y - r * 1.6); ctx.bezierCurveTo(x + r * 0.95, y - r * 1.55, x + r * 1.35, y, x + r * 0.85, y + r * 0.9); ctx.closePath(); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 4; ctx.stroke();
    if (!fl) { ellipsePath(x - r * 0.35, y - r * 1.05, r * 0.32, r * 0.2); ctx.fillStyle = 'rgba(255,190,220,0.4)'; ctx.fill(); [[0.4, -1.1, 0.13], [0.62, -0.75, 0.1], [-0.1, -1.3, 0.08], [-0.72, -0.6, 0.11]].forEach(function (m) { circle(x + r * m[0], y + r * m[1], r * m[2], '#7a2656'); }); }
    for (j = -1; j <= 1; j += 2) { // wielkie żółte oczy i zmarszczone brwi
      ellipsePath(x + j * r * 0.45, y - r * 0.22, r * 0.31, r * 0.33); ctx.fillStyle = '#ffe14a'; ctx.fill(); ctx.strokeStyle = d; ctx.lineWidth = 3; ctx.stroke();
      ellipsePath(x + j * r * 0.45 + Math.cos(e.face) * 5, y - r * 0.2 + Math.sin(e.face) * 4, r * 0.09, r * 0.22); ctx.fillStyle = '#170512'; ctx.fill(); circle(x + j * r * 0.45 - 4, y - r * 0.33, 3, '#fff');
      ctx.strokeStyle = d; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + j * r * 0.85, y - r * 0.66); ctx.lineTo(x + j * r * 0.18, y - r * 0.42); ctx.stroke(); ctx.lineCap = 'butt';
    }
    var o = bite ? (e.mode === 'wind' ? 0.34 : 0.06) : (e.mode === 'wind' ? 0.26 : 0.1); // dziób
    ellipsePath(x, y + r * 0.42, r * 0.36, r * (0.16 + o)); ctx.fillStyle = '#2a0818'; ctx.fill();
    ctx.fillStyle = '#e8b03a'; ctx.strokeStyle = '#5a3a08'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - r * 0.32, y + r * (0.36 - o)); ctx.quadraticCurveTo(x, y + r * (0.05 - o), x + r * 0.32, y + r * (0.36 - o)); ctx.quadraticCurveTo(x + r * 0.08, y + r * (0.42 - o * 0.5), x, y + r * (0.68 - o)); ctx.quadraticCurveTo(x - r * 0.08, y + r * (0.42 - o * 0.5), x - r * 0.32, y + r * (0.36 - o)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 0.22, y + r * (0.55 + o)); ctx.quadraticCurveTo(x, y + r * (0.82 + o), x + r * 0.22, y + r * (0.55 + o)); ctx.lineTo(x, y + r * (0.5 + o)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    if (!e.badge) foam(x, wy, r * 1.15);
  }
  function drawKrakenWarn(e, pulse) {
    var a = 'rgba(255,40,40,' + (0.12 + 0.15 * pulse) + ')', b = 'rgba(255,60,60,0.8)';
    if (e.mode !== 'wind') return;
    ctx.fillStyle = a; ctx.strokeStyle = b; ctx.lineWidth = 2.5;
    if (e.type === 'tentacle') { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.face); ctx.fillRect(0, -ARM_W, ARM_LEN + 14, ARM_W * 2); ctx.strokeRect(0, -ARM_W, ARM_LEN + 14, ARM_W * 2); ctx.restore(); }
    else if (e.atk === 'bite') { ctx.beginPath(); ctx.arc(e.x, e.y, KRAKEN_BITE, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }
  function drawGunAim(e, pulse) { // czerwona linia: tędy poleci kula z muszkietu
    ctx.strokeStyle = 'rgba(255,60,60,' + (0.3 + 0.4 * pulse) + ')'; ctx.lineWidth = 2; ctx.beginPath();
    for (var k = 0; k < 22; k++) { ctx.moveTo(e.x + Math.cos(e.face) * (30 + k * 20), e.y + Math.sin(e.face) * (30 + k * 20)); ctx.lineTo(e.x + Math.cos(e.face) * (40 + k * 20), e.y + Math.sin(e.face) * (40 + k * 20)); } ctx.stroke();
  }
  function drawInkHazard(hz) {
    if (hz.t <= 0) return;
    var k = 1 - hz.t / hz.max, gx = hz.sx + (hz.x - hz.sx) * k, gy = hz.sy + (hz.y - hz.sy) * k - Math.sin(k * Math.PI) * 120;
    ellipsePath(hz.x, hz.y + 2, hz.r * (0.5 + 0.7 * k), hz.r * 0.6 * (0.5 + 0.7 * k)); ctx.fillStyle = 'rgba(30,12,50,' + (0.2 + 0.3 * k) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,90,140,' + (0.5 + 0.4 * Math.abs(Math.sin(time * 12))) + ')'; ctx.lineWidth = 2.5; ctx.stroke();
    circle(gx, gy, 10, '#2a1a40', '#0c0616', 2); circle(gx - 3, gy - 3, 3, '#8a6ab0');
  }

  // ---------------------------------------------------------------------------
  // Jeleniowo w dzień (lobby): tło, mieszkańcy i to, co mówią
  // ---------------------------------------------------------------------------
  function shopIcon(b, id, x, y) { // znak sklepu: nożyczki, miecz, łuk, szpulka z igłą
    b.save(); b.translate(x, y); b.lineCap = 'round';
    function ln(x0, y0, x1, y1, w, c) { b.strokeStyle = c; b.lineWidth = w; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.stroke(); }
    if (id === 'hero') { // kufel z pianą
      b.strokeStyle = '#e6ecf1'; b.lineWidth = 2.6; b.beginPath(); b.arc(6, 1, 5, -1.4, 1.4); b.stroke(); b.fillStyle = '#e8a83a'; b.fillRect(-8, -5, 14, 15); b.strokeStyle = '#6a4322'; b.lineWidth = 1.6; b.strokeRect(-8, -5, 14, 15); ln(-3, -1, -3, 7, 1.4, '#b87a1e'); ln(1, -1, 1, 7, 1.4, '#b87a1e');
      b.fillStyle = '#fff'; [[-6, -6, 4], [-1, -8, 4.5], [4, -6, 4]].forEach(function (q) { b.beginPath(); b.arc(q[0], q[1], q[2], 0, 7); b.fill(); });
    } else if (id === 'wpn') { ln(-7, 8, 8, -9, 3.6, '#e6ecf1'); ln(-8, 1, 0, 8, 2.6, '#f7c948'); ln(-7, 8, -9, 10, 3.6, '#6a4322'); }
    else if (id === 'rng') {
      b.strokeStyle = '#c98a4a'; b.lineWidth = 3; b.beginPath(); b.arc(-6, 0, 11, -1.2, 1.2); b.stroke(); ln(-2, -10, -2, 10, 1.2, '#fff');
      ln(-9, 0, 9, 0, 2, '#f3e3b0'); b.fillStyle = '#e6ecf1'; b.beginPath(); b.moveTo(12, 0); b.lineTo(6, -4); b.lineTo(6, 4); b.fill();
    } else if (id === 'mag') { ln(-8, 9, 5, -5, 3.4, '#8b5a2b'); b.fillStyle = '#c9a0ff'; b.beginPath(); for (var q = 0; q < 10; q++) { var qa = q * Math.PI / 5 - 0.3, qr = q % 2 ? 3 : 7.5; b.lineTo(6 + Math.cos(qa) * qr, -6 + Math.sin(qa) * qr); } b.closePath(); b.fill(); b.fillStyle = '#fff'; b.fillRect(-9, -8, 2.5, 2.5); b.fillRect(7, 6, 2.5, 2.5);
    } else { b.fillStyle = '#c98a4a'; b.fillRect(-9, -9, 11, 3.5); b.fillRect(-9, 6, 11, 3.5); b.fillStyle = '#ff7eb6'; b.fillRect(-7.5, -5.5, 8, 11.5); ln(2, 0, 7, -5, 1.3, '#ff7eb6'); ln(5, 9, 9, -8, 1.9, '#e6ecf1'); }
    b.restore();
  }
  function flameStill(x, y, h) { shape([x - h * 0.34, y, x - h * 0.28, y - h * 0.45, x, y - h, x + h * 0.28, y - h * 0.45, x + h * 0.34, y], '#ff7a1a', '#a83a08', 1.4); shape([x - h * 0.17, y, x, y - h * 0.6, x + h * 0.17, y], '#ffe07a'); }
  // Świątynie z różdżkami, w każdym mieście inna: kościół (Podgrodzie i Lisia Huta), minaret, cerkiew i dom ogniska domowego. C: ściany, kreska, dach
  function paintTemple(b, h, M, C) {
    var x = h.x, y1 = h.y + h.h / 2, th = M.theme || 'home', L = C[1], k, sd;
    function box(x0, y0, w, hh, col) { b.fillStyle = col; b.fillRect(x0, y0, w, hh); b.strokeStyle = L; b.lineWidth = 2.5; b.strokeRect(x0, y0, w, hh); }
    function poly(p, col) { b.beginPath(); p.forEach(function (q, i) { if (i) b.lineTo(q[0], q[1]); else b.moveTo(q[0], q[1]); }); b.closePath(); b.fillStyle = col; b.fill(); b.strokeStyle = L; b.lineWidth = 2.5; b.stroke(); }
    function arch(ax, ay, w, hh, col) { b.beginPath(); b.moveTo(ax - w, ay); b.lineTo(ax - w, ay - hh); b.arc(ax, ay - hh, w, Math.PI, 0, false); b.lineTo(ax + w, ay); b.closePath(); b.fillStyle = col; b.fill(); b.strokeStyle = L; b.lineWidth = 2; b.stroke(); }
    function dome(ax, ay, r, col, tall) { b.beginPath(); b.moveTo(ax - r, ay); b.bezierCurveTo(ax - r * 1.25, ay - r * 0.9, ax - r * 0.3, ay - r * (tall || 1.1), ax, ay - r * (tall || 1.1) - 6); b.bezierCurveTo(ax + r * 0.3, ay - r * (tall || 1.1), ax + r * 1.25, ay - r * 0.9, ax + r, ay); b.closePath(); b.fillStyle = col; b.fill(); b.strokeStyle = L; b.lineWidth = 2.5; b.stroke(); b.strokeStyle = 'rgba(255,255,255,0.4)'; b.lineWidth = 3; b.beginPath(); b.arc(ax - r * 0.25, ay - r * 0.3, r * 0.5, 2.9, 4.2); b.stroke(); }
    function line(p, col, w) { b.strokeStyle = col; b.lineWidth = w; b.beginPath(); p.forEach(function (q, i) { if (i) b.lineTo(q[0], q[1]); else b.moveTo(q[0], q[1]); }); b.stroke(); }
    b.save(); b.lineCap = 'round'; b.lineJoin = 'round';
    b.fillStyle = 'rgba(0,0,0,0.28)'; b.fillRect(x - 78, y1 - 40, 168, 46);
    if (th === 'home' || th === 'fox') { // kościół: biała nawa, czerwony dach, wieża z zegarem i krzyżem
      box(x - 80, y1 - 58, 160, 58, C[0]); poly([[x - 92, y1 - 56], [x - 64, y1 - 104], [x + 64, y1 - 104], [x + 92, y1 - 56]], C[2]);
      for (k = 0; k < 4; k++) line([[x - 86 + k * 6, y1 - 66 - k * 10], [x + 86 - k * 6, y1 - 66 - k * 10]], 'rgba(60,20,10,0.28)', 1.5);
      box(x - 25, y1 - 152, 50, 152, C[0]); b.fillStyle = 'rgba(70,60,50,0.14)'; b.fillRect(x + 10, y1 - 151, 14, 150);
      poly([[x - 33, y1 - 150], [x, y1 - 212], [x + 33, y1 - 150]], C[2]);
      line([[x, y1 - 212], [x, y1 - 244]], L, 7); line([[x - 10, y1 - 233], [x + 10, y1 - 233]], L, 7); line([[x, y1 - 212], [x, y1 - 244]], '#f7c948', 3.6); line([[x - 10, y1 - 233], [x + 10, y1 - 233]], '#f7c948', 3.6);
      arch(x, y1 - 118, 8, 14, '#5a4a3a'); b.beginPath(); b.arc(x, y1 - 122, 5, Math.PI, 0); b.lineTo(x + 7, y1 - 118); b.lineTo(x - 7, y1 - 118); b.fillStyle = '#f0b83a'; b.fill(); // dzwon
      b.beginPath(); b.arc(x, y1 - 98, 9, 0, 7); b.fillStyle = '#fff'; b.fill(); b.strokeStyle = L; b.lineWidth = 2; b.stroke(); line([[x, y1 - 104], [x, y1 - 98], [x + 4, y1 - 96]], '#222', 1.6);
      for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) arch(x + sd * (42 + k * 24), y1 - 14, 7, 18, k ? '#7ac0e8' : '#e8a05a');
    } else if (th === 'sand') { // minaret i dom z kopułą
      box(x - 80, y1 - 60, 160, 60, C[0]); b.fillStyle = '#2a8a9a'; b.fillRect(x - 79, y1 - 59, 158, 8); for (k = 0; k < 13; k++) { b.fillStyle = k % 2 ? '#f6e8c0' : '#c8502a'; b.fillRect(x - 76 + k * 12, y1 - 57, 6, 4); }
      box(x - 36, y1 - 84, 72, 24, C[0]); dome(x, y1 - 84, 38, '#2a9aa8', 1.05);
      line([[x, y1 - 128], [x, y1 - 136]], '#f7c948', 3); viperSign(b, x, y1 - 150, 0.8);
      [[62, 214]].forEach(function (q) { var tx = x + q[0], t = y1 - q[1]; // smukła wieża z balkonem
        box(tx - 14, t + 74, 28, q[1] - 74, C[0]); for (k = 0; k < 4; k++) { b.fillStyle = k % 2 ? '#c8502a' : '#2a8a9a'; b.fillRect(tx - 13, t + 92 + k * 26, 26, 5); } box(tx - 20, t + 64, 40, 11, '#ecd6a2'); box(tx - 10, t + 34, 20, 30, C[0]); arch(tx, t + 62, 5, 12, '#5a3a1e'); dome(tx, t + 34, 13, '#2a9aa8', 1.5);
        line([[tx, t + 9], [tx, t + 1]], '#f7c948', 2.6); viperSign(b, tx, t - 9, 0.55); });
      for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) arch(x + sd * (34 + k * 26), y1 - 10, 8, 18, '#6a4322');
    } else if (th === 'mole') { // cerkiew: złote cebulaste kopuły i Feniks na szczycie
      box(x - 80, y1 - 66, 160, 66, C[0]); for (k = -2; k <= 2; k++) { b.beginPath(); b.arc(x + k * 32, y1 - 66, 16, Math.PI, 0); b.closePath(); b.fillStyle = shadeHex(C[0], 0.15); b.fill(); b.strokeStyle = L; b.lineWidth = 2.5; b.stroke(); }
      for (sd = -1; sd <= 1; sd += 2) { box(x + sd * 54 - 12, y1 - 112, 24, 34, shadeHex(C[0], 0.15)); arch(x + sd * 54, y1 - 86, 5, 12, '#ffd86a'); dome(x + sd * 54, y1 - 112, 15, '#3a8a6a', 1.5); line([[x + sd * 54, y1 - 138], [x + sd * 54, y1 - 152]], '#f7c948', 3); b.beginPath(); b.arc(x + sd * 54, y1 - 154, 4, 0, 7); b.fillStyle = '#ff8a1a'; b.fill(); }
      box(x - 21, y1 - 138, 42, 62, shadeHex(C[0], 0.15)); for (k = -1; k <= 1; k++) arch(x + k * 12, y1 - 100, 4, 20, '#ffd86a'); dome(x, y1 - 138, 27, '#f0b83a', 1.45); line([[x, y1 - 180], [x, y1 - 192]], '#f7c948', 4); phoenixSign(b, x, y1 - 212, 0.95);
      for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) arch(x + sd * (32 + k * 30), y1 - 12, 7, 20, k ? '#ffd86a' : '#ff9a4a');
    } else if (th === 'snow') { // pogańska bożnica: strome dachy z bali, smocze łby, słońce i dwa posągi
      box(x - 74, y1 - 56, 148, 56, C[0]); for (k = 1; k < 5; k++) line([[x - 72, y1 - 56 + k * 11], [x + 72, y1 - 56 + k * 11]], 'rgba(40,20,8,0.45)', 2);
      poly([[x - 92, y1 - 50], [x - 44, y1 - 108], [x + 44, y1 - 108], [x + 92, y1 - 50]], '#5f4128'); box(x - 40, y1 - 126, 80, 22, C[0]); poly([[x - 58, y1 - 122], [x, y1 - 190], [x + 58, y1 - 122]], '#5f4128');
      poly([[x - 40, y1 - 142], [x, y1 - 190], [x + 40, y1 - 142], [x + 22, y1 - 152], [x, y1 - 146], [x - 20, y1 - 153]], '#f4f8fb'); poly([[x - 72, y1 - 74], [x - 44, y1 - 108], [x + 44, y1 - 108], [x + 72, y1 - 74], [x + 40, y1 - 86], [x, y1 - 80], [x - 40, y1 - 87]], '#f4f8fb');
      for (sd = -1; sd <= 1; sd += 2) { line([[x, y1 - 188], [x + sd * 10, y1 - 204], [x + sd * 24, y1 - 206]], L, 8); line([[x, y1 - 188], [x + sd * 10, y1 - 204], [x + sd * 24, y1 - 206]], '#a9713a', 4.5); b.fillStyle = '#d9342b'; b.fillRect(x + sd * 15 - 1.5, y1 - 209, 3, 3); }
      box(x - 16, y1 - 138, 32, 34, '#3a2412'); onB(b, x, y1 - 107, 1, function () { circle(0, -11, 15, 'rgba(255,170,60,0.4)'); for (var n = -1; n <= 1; n++) flameStill(n * 8, 0, n ? 17 : 27); }); // ognisko domowe w szczycie
      for (sd = -1; sd <= 1; sd += 2) { box(x + sd * 52 - 11, y1 - 20, 22, 20, '#8f8a80'); (function (ix) { onB(b, ix, y1 - 19, 1, function () { circle(0, -9, 18, 'rgba(255,170,60,0.3)'); for (var n = -1; n <= 1; n++) flameStill(n * 6, 0, n ? 13 : 21); }); })(x + sd * 52); }
    } else if (th === 'coast') { // latarnia morska w biało-czerwone pasy i domek latarnika
      box(x - 74, y1 - 62, 148, 62, C[0]); poly([[x - 82, y1 - 60], [x - 62, y1 - 100], [x + 62, y1 - 100], [x + 82, y1 - 60]], '#465a70'); [-50, 50].forEach(function (q) { arch(x + q, y1 - 18, 9, 16, '#8fc8e6'); });
      for (k = 0; k < 6; k++) poly([[x - 27 + k * 1.8, y1 - k * 27], [x + 27 - k * 1.8, y1 - k * 27], [x + 25.2 - k * 1.8, y1 - 27 - k * 27], [x - 25.2 + k * 1.8, y1 - 27 - k * 27]], k % 2 ? C[2] : C[0]);
      arch(x, y1, 12, 24, '#5a3a1e'); arch(x, y1 - 60, 5, 8, '#8fc8e6'); arch(x, y1 - 114, 5, 8, '#8fc8e6'); box(x - 24, y1 - 170, 48, 8, '#34404a');
      b.fillStyle = 'rgba(255,230,130,0.28)'; b.beginPath(); b.moveTo(x, y1 - 184); b.lineTo(x - 120, y1 - 212); b.lineTo(x - 120, y1 - 156); b.closePath(); b.fill(); b.beginPath(); b.moveTo(x, y1 - 184); b.lineTo(x + 120, y1 - 212); b.lineTo(x + 120, y1 - 156); b.closePath(); b.fill();
      box(x - 14, y1 - 197, 28, 27, '#ffe88a'); line([[x, y1 - 196], [x, y1 - 171]], L, 2); dome(x, y1 - 197, 17, C[2], 0.9); line([[x, y1 - 212], [x, y1 - 226]], L, 3);
    } else if (th === 'golc') { // kaplica Wielkiej Fali: dach z odwróconej łodzi, muszla nad drzwiami
      for (k = 0; k < 8; k++) box(x - 72 + k * 19, y1 - 10, 9, 13, '#8a6236'); box(x - 74, y1 - 66, 148, 58, C[0]); for (k = 1; k < 7; k++) line([[x - 72, y1 - 66 + k * 8], [x + 72, y1 - 66 + k * 8]], 'rgba(60,34,14,0.35)', 1.4);
      b.beginPath(); b.moveTo(x - 92, y1 - 60); b.quadraticCurveTo(x - 70, y1 - 146, x, y1 - 154); b.quadraticCurveTo(x + 70, y1 - 146, x + 92, y1 - 60); b.closePath(); b.fillStyle = C[2]; b.fill(); b.strokeStyle = L; b.lineWidth = 3; b.stroke();
      for (k = 1; k < 5; k++) { b.beginPath(); b.moveTo(x - 92 + k * 5, y1 - 60 - k * 15); b.quadraticCurveTo(x, y1 - 86 - k * 17, x + 92 - k * 5, y1 - 60 - k * 15); b.strokeStyle = 'rgba(20,40,50,0.45)'; b.lineWidth = 2; b.stroke(); } line([[x, y1 - 154], [x, y1 - 64]], '#f4ead0', 5);
      line([[x, y1 - 154], [x, y1 - 184]], L, 4); poly([[x + 2, y1 - 184], [x + 28, y1 - 176], [x + 2, y1 - 166]], '#ff8aa4');
      b.beginPath(); b.arc(x, y1 - 84, 21, Math.PI, 0, false); b.lineTo(x + 5, y1 - 66); b.lineTo(x - 5, y1 - 66); b.closePath(); b.fillStyle = '#ffd2c0'; b.fill(); b.strokeStyle = L; b.lineWidth = 2.2; b.stroke(); for (k = -2; k <= 2; k++) line([[x, y1 - 67], [x + k * 8, y1 - 101 + Math.abs(k) * 3]], '#c87a6a', 1.6);
      arch(x, y1 - 8, 13, 26, '#3a5a68'); [-48, 48].forEach(function (q) { b.beginPath(); b.arc(x + q, y1 - 36, 11, 0, 7); b.fillStyle = '#a9dcee'; b.fill(); b.strokeStyle = L; b.lineWidth = 3; b.stroke(); line([[x + q - 10, y1 - 34], [x + q - 4, y1 - 39], [x + q + 3, y1 - 33], [x + q + 10, y1 - 38]], '#2f6fa8', 2); });
    } else if (th === 'pond') { // piramida schodkowa: woda spływa ze świątyni na szczycie obok schodów
      for (k = 0; k < 5; k++) { var hw = 92 - k * 14, ty = y1 - (k + 1) * 23; box(x - hw, ty, hw * 2, 23, k % 2 ? '#7f866c' : C[0]); fret(b, x - hw + 4, x + hw - 4, ty + 4, 2.6, k % 2 ? AZ[0] : C[2], AZ[3]); b.fillStyle = 'rgba(0,0,0,0.16)'; b.fillRect(x + hw * 0.55, ty + 1, hw * 0.45, 21); }
      box(x - 25, y1 - 150, 50, 36, C[0]); box(x - 31, y1 - 160, 62, 12, AZ[2]); fret(b, x - 28, x + 29, y1 - 158, 2, AZ[0], AZ[3]); poly([[x - 11, y1 - 115], [x - 8, y1 - 138], [x + 8, y1 - 138], [x + 11, y1 - 115]], '#1c2a30');
      for (k = -2; k <= 2; k++) poly([[x + k * 11 - 6, y1 - 160], [x + k * 13, y1 - 184 + Math.abs(k) * 6], [x + k * 11 + 6, y1 - 160]], [AZ[1], AZ[0], AZ[2]][Math.abs(k)]);
      box(x - 17, y1 - 115, 34, 115, '#a8ab90'); for (k = 0; k < 16; k++) line([[x - 16, y1 - 4 - k * 7], [x + 16, y1 - 4 - k * 7]], '#5a604c', 1.8);
      for (sd = -1; sd <= 1; sd += 2) { line([[x + sd * 24, y1 - 114], [x + sd * 24, y1 - 2]], '#2f7a98', 11); line([[x + sd * 24, y1 - 114], [x + sd * 24, y1 - 2]], '#7fd4ea', 7); line([[x + sd * 23, y1 - 110], [x + sd * 23, y1 - 6]], '#eafcff', 2); b.save(); b.translate(x + sd * 34, y1 + 1); b.scale(1, 0.32); b.beginPath(); b.arc(0, 0, 25, 0, 7); b.restore(); b.fillStyle = '#4a9ab4'; b.fill(); b.strokeStyle = L; b.lineWidth = 2; b.stroke(); }
      sunFace(b, x, y1 - 70, 0.62);
    }
    arch(x, y1, 14, 22, '#3a2412'); b.fillStyle = '#ffe066'; b.fillRect(x + 6, y1 - 14, 3, 3);
    b.restore();
  }
  function paintGateWall(b, M, P) { // P: kolory miasteczka, bez nich Podgrodzie
    var i, k, x, y, TW = M.w, TH = M.h, GT = M.gate, wood = !P;
    P = P || { wall: '#a59c90', line: '#756c62', road: '#e2cb97', ground: '#69ac4c', tower: '#b8aea0', towerD: '#6a6158', flag: '#d9342b' };
    // mur, a po prawej otwarta brama na wyprawę
    b.fillStyle = P.wall; b.fillRect(0, 0, TW, ARENA.y0 - 2); b.fillRect(0, ARENA.y1, TW, TH - ARENA.y1); b.fillRect(0, 0, ARENA.x0, TH); b.fillRect(ARENA.x1, 0, TW - ARENA.x1, TH);
    b.strokeStyle = P.line; b.lineWidth = 1.5;
    if (M.theme === 'snow') { // palisada
      for (x = 0; x < TW; x += 15) for (k = 0; k < 2; k++) { y = k ? ARENA.y1 : 34; i = k ? TH - y : ARENA.y0 - 2 - y; b.fillStyle = x / 15 % 2 ? '#8a6038' : '#7a5230'; b.beginPath(); b.moveTo(x, y + i); b.lineTo(x, y + 9); b.lineTo(x + 7.5, y - 2); b.lineTo(x + 15, y + 9); b.lineTo(x + 15, y + i); b.closePath(); b.fill(); b.stroke(); b.fillStyle = '#fff'; b.fillRect(x + 4, y - 1, 7, 6); }
      for (y = 0; y < TH; y += 15) { b.strokeRect(0, y, ARENA.x0, 15); b.strokeRect(ARENA.x1, y, TW - ARENA.x1, 15); }
    } else for (y = 0; y < TH; y += 14) for (x = -(y / 14 % 2) * 13; x < TW; x += 26) if (x < ARENA.x0 - 20 || x > ARENA.x1 - 4 || y < ARENA.y0 - 12 || y > ARENA.y1 - 2) b.strokeRect(x, y, 26, 14);
    if (wood) { // Podgrodzie: na kamiennym murku stoi palisada z bali
      for (x = 0; x < TW; x += 16) for (k = 0; k < 2; k++) { y = k ? ARENA.y1 + 2 : 22; i = 34; b.fillStyle = x / 16 % 2 ? '#94683a' : '#7f5730'; b.strokeStyle = '#3a2410'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(x, y + i); b.lineTo(x, y + 8); b.lineTo(x + 8, y - 3); b.lineTo(x + 16, y + 8); b.lineTo(x + 16, y + i); b.closePath(); b.fill(); b.stroke(); }
      b.fillStyle = '#6a4522'; [22, ARENA.y1 + 2].forEach(function (q) { b.fillRect(0, q + 15, TW, 6); b.strokeRect(0, q + 15, TW, 6); });
      for (y = 0; y < TH; y += 16) [0, TW - (TW - ARENA.x1) + 2].forEach(function (q, n) { if (n && Math.abs(y - GT.y) < 130) return; b.fillStyle = y / 16 % 2 ? '#94683a' : '#7f5730'; b.fillRect(q + 4, y, 20, 16); b.strokeRect(q + 4, y, 20, 16); });
    }
    b.fillStyle = P.road; b.fillRect(ARENA.x1 - 4, GT.y - 62, TW, 124); // droga za bramą
    b.fillStyle = P.ground; b.fillRect(TW - 6, GT.y - 62, 6, 124);
    for (k = -1; k <= 1; k += 2) { // baszty z chorągwiami
      y = GT.y + k * 84;
      b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(TW - 66, y - 16, 66, 46);
      b.fillStyle = P.tower; b.fillRect(TW - 62, y - 50, 62, 76); b.strokeStyle = P.towerD; b.lineWidth = 2.5; b.strokeRect(TW - 62, y - 50, 62, 76);
      for (i = 0; i < 4; i++) { b.fillRect(TW - 66 + i * 18, y - 60, 12, 12); b.strokeRect(TW - 66 + i * 18, y - 60, 12, 12); }
      b.fillStyle = '#4a4038'; b.fillRect(TW - 36, y - 24, 9, 22);
      b.strokeStyle = '#5a3a1e'; b.lineWidth = 3; b.beginPath(); b.moveTo(TW - 31, y - 58); b.lineTo(TW - 31, y - 100); b.stroke();
      b.fillStyle = P.flag; b.beginPath(); b.moveTo(TW - 31, y - 100); b.lineTo(TW - 66, y - 90); b.lineTo(TW - 31, y - 78); b.closePath(); b.fill();
      b.fillStyle = '#7a5230'; b.fillRect(TW - 84, y - k * 26 - 5, 26, 10); b.strokeStyle = '#3a2412'; b.lineWidth = 1.5; b.strokeRect(TW - 84, y - k * 26 - 5, 26, 10); // otwarte skrzydła
    }
  }
  function paintShops(b, M) { // szyldy, znaki, dywaniki i drogowskaz
    var i, k, TW = M.w, CY = M.cy, HW = M.hw;
    b.textAlign = 'center'; b.textBaseline = 'middle';
    function board(x, y, w, h, t, size) { b.fillStyle = '#5a3a1e'; b.fillRect(x - w / 2, y - h / 2, w, h); b.strokeStyle = '#e8c56a'; b.lineWidth = 3; b.strokeRect(x - w / 2, y - h / 2, w, h); b.font = 'bold ' + size + 'px ' + FONT; b.fillStyle = '#ffe9b0'; b.fillText(t, x, y + 1); }
    for (i = 0; i < M.shops.length; i++) {
      var S = M.shops[i], sx = S.x, sy = S.y;
      board(sx + 13, sy - 66, 140, 28, S.name, 15);
      b.beginPath(); b.arc(sx - 66, sy - 66, 20, 0, Math.PI * 2); b.fillStyle = '#7a4a26'; b.fill(); b.strokeStyle = '#e8c56a'; b.lineWidth = 3; b.stroke(); shopIcon(b, S.id, sx - 66, sy - 66);
      b.fillStyle = { hero: '#b03a48', wpn: '#4f6076', rng: '#4f7a3a', fit: '#8a4a9a', mag: '#4a3a9a' }[S.id]; b.fillRect(sx - 17, sy - 1, 34, 17); b.strokeStyle = '#f2dfae'; b.lineWidth = 2; b.strokeRect(sx - 14, sy + 1, 28, 12); // dywanik przed drzwiami
      if (S.id === 'hero') { // beczki i latarnia przed karczmą
        [[62, -10], [80, -4]].forEach(function (q) { b.fillStyle = '#8b5a2b'; b.fillRect(sx + q[0] - 8, sy + q[1] - 12, 16, 20); b.strokeStyle = '#3a2412'; b.lineWidth = 2; b.strokeRect(sx + q[0] - 8, sy + q[1] - 12, 16, 20); b.fillStyle = '#c9ced2'; b.fillRect(sx + q[0] - 8, sy + q[1] - 8, 16, 2.5); b.fillRect(sx + q[0] - 8, sy + q[1] + 2, 16, 2.5); });
        b.beginPath(); b.arc(sx - 30, sy - 26, 13, 0, 7); b.fillStyle = 'rgba(255,210,90,0.4)'; b.fill(); b.fillStyle = '#ffd86a'; b.fillRect(sx - 34, sy - 32, 8, 12); b.strokeStyle = '#3a2412'; b.lineWidth = 1.6; b.strokeRect(sx - 34, sy - 32, 8, 12);
      }
      else if (S.id === 'wpn') { b.fillStyle = '#5a3a1e'; b.fillRect(sx + 58, sy - 2, 22, 11); b.fillStyle = '#4a525a'; b.fillRect(sx + 62, sy - 8, 14, 8); b.beginPath(); b.moveTo(sx + 48, sy - 15); b.lineTo(sx + 84, sy - 15); b.lineTo(sx + 82, sy - 8); b.lineTo(sx + 58, sy - 8); b.closePath(); b.fill(); }
      else if (S.id === 'rng') { for (k = 0; k < 4; k++) { b.beginPath(); b.arc(sx + 66, sy - 10, 16 - k * 4, 0, Math.PI * 2); b.fillStyle = k % 2 ? '#fff' : '#d9342b'; b.fill(); } b.strokeStyle = '#3a2412'; b.lineWidth = 2; b.beginPath(); b.moveTo(sx + 67, sy - 10); b.lineTo(sx + 80, sy - 20); b.stroke(); }
      else if (S.id === 'fit') for (k = 0; k < 4; k++) { b.fillStyle = ['#e74c3c', '#3498db', '#f1c40f', '#9b59b6'][k]; b.fillRect(sx + 52 + k * 8, sy - 20 + (k % 2) * 4, 7, 24); b.fillStyle = 'rgba(255,255,255,0.35)'; b.fillRect(sx + 53 + k * 8, sy - 20 + (k % 2) * 4, 2, 24); }
    }
    board(TW - 160, CY + HW + 32, 168, 30, 'NA WYPRAWĘ ➜', 17);
    b.fillStyle = '#5a3a1e'; b.fillRect(TW - 226, CY + HW + 46, 6, 20); b.fillRect(TW - 100, CY + HW + 46, 6, 20);
  }
  // --- miasteczka na szlaku: każde ma swój styl (M.theme)
  var CITY_LOOK = {
    sand: { ground: '#e2c486', b0: 'rgba(190,140,70,0.20)', b1: 'rgba(255,238,190,0.35)', path: '#cfa664', g0: '#a9873f', g1: '#8fa04a', pave: ['#d9b679', '#cfa968', '#e3c48c'], gap: '#a97f45', edge: '#f6e8c0', ring: '#2a8a9a', slab: [34, 20],
      wall: '#c99c5e', line: '#8a6232', tower: '#dcb274', towerD: '#7a5528', road: '#ecd6a2', flag: '#2a8a9a', mage: ['#d9b47a', '#7a5528', '#c8502a'] },
    fox: { ground: '#8f9a4a', b0: 'rgba(170,90,30,0.22)', b1: 'rgba(225,170,60,0.22)', path: '#8a7458', g0: '#c8762a', g1: '#6f8a3a', pave: ['#8b6a5a', '#7d5d4f', '#987666'], gap: '#54403a', edge: '#c9a48c', ring: '#d9702a', slab: [18, 11],
      wall: '#8c4f3a', line: '#54281c', tower: '#a05c42', towerD: '#4a2216', road: '#b59a70', flag: '#e07a20', mage: ['#a9705a', '#4a2216', '#3f8f8a'] },
    snow: { ground: '#e6edf2', b0: 'rgba(150,180,205,0.22)', b1: 'rgba(255,255,255,0.6)', path: '#cfd9e0', g0: '#b8c8d4', g1: '#9fb4c2', pave: ['#b9c3cb', '#aab5be', '#c8d1d8'], gap: '#8595a2', edge: '#f7fbfd', ring: '#b06a34', slab: [24, 16],
      wall: '#7a5434', line: '#40280f', tower: '#8d6440', towerD: '#40280f', road: '#d5dee4', flag: '#3a78b8', mage: ['#94744e', '#40280f', '#3a78b8'] },
    mole: { ground: '#86a866', b0: 'rgba(50,100,45,0.18)', b1: 'rgba(200,225,150,0.20)', path: '#c8b89a', g0: '#5c8a42', g1: '#a4c87a', pave: ['#b9b3b0', '#aca6a4', '#c6c1bd'], gap: '#86807e', edge: '#f2ece2', ring: '#8a5a9a', slab: [20, 14],
      wall: '#a89a94', line: '#7a6c68', tower: '#c2b4ac', towerD: '#4a3c3a', road: '#cfc2a8', flag: '#7a4a9a', mage: ['#ecd9a8', '#3a2c28', '#7a4a9a'] },
    pond: { ground: '#44563e', b0: 'rgba(18,28,18,0.28)', b1: 'rgba(120,140,90,0.16)', path: '#6e6a50', g0: '#2c4428', g1: '#6c8450', pave: ['#7e8470', '#737966', '#8a907a'], gap: '#3e4438', edge: '#b0a878', ring: '#a8402e', slab: [32, 20],
      wall: '#5c6450', line: '#363e30', tower: '#7c846a', towerD: '#2a3226', road: '#827c60', flag: '#2f9a8a', mage: ['#8d9478', '#2e362a', '#2f9a8a'] },
    coast: { ground: '#8ba878', b0: 'rgba(50,95,75,0.18)', b1: 'rgba(225,225,175,0.22)', path: '#d3c8a4', g0: '#5e8258', g1: '#b0c08a', pave: ['#b7bfc4', '#a9b2b8', '#c5ccd0'], gap: '#838d94', edge: '#f6f3ea', ring: '#2f6fa8', slab: [22, 14],
      wall: '#9aa3a8', line: '#5f6a72', tower: '#c4cbce', towerD: '#3c4852', road: '#d0c8ac', flag: '#2f6fa8', mage: ['#f6f2e8', '#34404a', '#c0392b'] },
    golc: { ground: '#b9ac78', b0: 'rgba(110,95,45,0.18)', b1: 'rgba(245,230,180,0.28)', path: '#d8c48e', g0: '#8a8a48', g1: '#c8c080', pave: ['#a98458', '#9c784e', '#b89266'], gap: '#6a4c2c', edge: '#e6d2a4', ring: '#d8584a', slab: [44, 12],
      wall: '#8f857a', line: '#544a40', tower: '#a89c8e', towerD: '#40342a', road: '#cdb988', flag: '#ff8aa4', mage: ['#d8b27c', '#40281a', '#4a94b0'] }
  };
  function sandHouse(b, h, hi) { // dom z pustynnej cegły: płaski dach z murkiem, belki, wąskie okna
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, F = 52, ry = y1 - F, W0 = ['#dcb67a', '#d2a868', '#e4c48e'][Math.floor(h.v * 53) % 3], D = '#7a5528', k, x, y, n = h.shop ? 5 : Math.max(3, Math.floor(h.w / 38)), door = Math.floor(n / 2);
    b.fillStyle = 'rgba(90,55,20,0.30)'; b.fillRect(x0 + 6, y0 + 12, h.w + 6, h.h - 4);
    b.fillStyle = shadeHex(W0, -0.12); b.fillRect(x0, y0 - 4, h.w, ry - y0 + 8); b.fillStyle = shadeHex(W0, 0.28); b.fillRect(x0 + 9, y0 + 5, h.w - 18, ry - y0 - 12); // dach otoczony murkiem
    b.strokeStyle = D; b.lineWidth = 2; b.strokeRect(x0, y0 - 4, h.w, ry - y0 + 8); b.lineWidth = 1.2; b.strokeRect(x0 + 9, y0 + 5, h.w - 18, ry - y0 - 12);
    if (!h.shop) { b.fillStyle = ['#c8502a', '#2a8a9a', '#d9a02a'][hi % 3]; b.fillRect(x0 + 18, y0 + 14, 34, 22); b.fillStyle = 'rgba(255,255,255,0.45)'; for (k = 0; k < 3; k++) b.fillRect(x0 + 22 + k * 11, y0 + 14, 4, 22); b.beginPath(); b.arc(x1 - 30, y0 + 24, 9, 0, Math.PI * 2); b.fillStyle = '#b5653a'; b.fill(); b.stroke(); b.beginPath(); b.arc(x1 - 30, y0 + 24, 4.5, 0, Math.PI * 2); b.fillStyle = '#5a2e16'; b.fill(); } // dywan i dzban na dachu
    b.fillStyle = W0; b.fillRect(x0, ry, h.w, F);
    b.strokeStyle = 'rgba(122,85,40,0.45)'; b.lineWidth = 1; for (y = ry, k = 0; y < y1; y += 9, k++) { b.beginPath(); b.moveTo(x0, y); b.lineTo(x1, y); for (x = x0 + (k % 2 ? 9 : 18); x < x1; x += 18) { b.moveTo(x, y); b.lineTo(x, Math.min(y1, y + 9)); } b.stroke(); }
    b.fillStyle = '#6a4220'; for (x = x0 + 12; x < x1 - 6; x += 22) { b.beginPath(); b.arc(x, ry + 5, 3, 0, Math.PI * 2); b.fill(); }
    b.strokeStyle = D; b.lineWidth = 2.5; b.strokeRect(x0, ry, h.w, F);
    for (k = 0; k < n; k++) {
      x = x0 + 8 + (k + 0.5) * (h.w - 16) / n;
      if (k === door) { b.beginPath(); b.moveTo(x - 11, y1); b.lineTo(x - 8, y1 - 33); b.lineTo(x + 8, y1 - 33); b.lineTo(x + 11, y1); b.closePath(); b.fillStyle = '#4a2c14'; b.fill(); b.strokeStyle = '#2a8a9a'; b.lineWidth = 3; b.stroke(); }
      else { b.fillStyle = '#3f2a18'; b.fillRect(x - 5, ry + 15, 10, 16); b.strokeStyle = '#f0dcae'; b.lineWidth = 2; b.strokeRect(x - 5, ry + 15, 10, 16); b.fillStyle = k % 2 ? '#c8502a' : '#2a8a9a'; b.fillRect(x - 8, ry + 35, 16, 3); }
    }
  }
  function woodHouse(b, h, hi) { // Podgrodzie: dom z desek na kamiennej podmurówce, dach z gontu
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, F = 48, ry = y1 - F, k, x, y, n = h.shop ? 5 : Math.max(3, Math.floor(h.w / 40)), door = Math.floor(n / 2), D = '#3a2410', W0 = ['#a87842', '#94683a', '#b98a52'][hi % 3], RF = ['#6e5232', '#7a5a34', '#5e4a34'][hi % 3];
    b.fillStyle = 'rgba(20,30,10,0.30)'; b.fillRect(x0 - 2, y0 + 14, h.w + 12, h.h - 8);
    b.fillStyle = W0; b.fillRect(x0 + 3, ry, h.w - 6, F); b.strokeStyle = 'rgba(50,28,8,0.45)'; b.lineWidth = 1.2; for (x = x0 + 10, k = 0; x < x1 - 4; x += 8, k++) { b.beginPath(); b.moveTo(x, ry); b.lineTo(x, y1); b.stroke(); }
    b.strokeStyle = D; b.lineWidth = 2.6; b.strokeRect(x0 + 3, ry, h.w - 6, F); b.fillStyle = '#6a4522'; [x0 + 2, x1 - 9].forEach(function (q) { b.fillRect(q, ry, 7, F); b.lineWidth = 1.5; b.strokeRect(q, ry, 7, F); });
    for (x = x0 + 2, k = 0; x < x1 - 4; x += 13, k++) { b.fillStyle = ['#9a948a', '#87817a', '#aaa49a'][(k + hi) % 3]; b.fillRect(x, y1 - 9, Math.min(13, x1 - 2 - x), 9); b.strokeStyle = '#4e4840'; b.lineWidth = 1.1; b.strokeRect(x, y1 - 9, Math.min(13, x1 - 2 - x), 9); } // podmurówka
    b.beginPath(); b.moveTo(x0 - 8, ry + 8); b.lineTo(x0 + 4, y0 - 6); b.lineTo(x1 - 4, y0 - 6); b.lineTo(x1 + 8, ry + 8); b.closePath(); b.fillStyle = RF; b.fill(); b.save(); b.clip();
    for (y = y0 - 6, k = 0; y < ry + 8; y += 9, k++) for (x = x0 - 10 + k % 2 * 6; x < x1 + 10; x += 12) { b.fillStyle = (k * 7 + Math.floor(x)) % 3 ? 'rgba(255,220,160,0.10)' : 'rgba(30,15,0,0.16)'; b.fillRect(x, y, 11, 8); b.strokeStyle = 'rgba(30,16,4,0.45)'; b.lineWidth = 1; b.strokeRect(x, y, 12, 9); }
    b.fillStyle = 'rgba(0,0,0,0.20)'; b.fillRect(x0 - 10, y0 - 8, h.w + 20, (ry - y0) * 0.42); if (hi % 3 === 1) { b.fillStyle = 'rgba(90,140,60,0.55)'; for (k = 0; k < 4; k++) { b.beginPath(); b.arc(x0 + 18 + k * 13, ry + 2 - k % 2 * 9, 9, 0, 7); b.fill(); } } b.restore(); // mech
    b.strokeStyle = D; b.lineWidth = 2.6; b.beginPath(); b.moveTo(x0 - 8, ry + 8); b.lineTo(x0 + 4, y0 - 6); b.lineTo(x1 - 4, y0 - 6); b.lineTo(x1 + 8, ry + 8); b.closePath(); b.stroke();
    y = y0 - 6 + (ry - y0) * 0.42; b.strokeStyle = '#8a6236'; b.lineWidth = 5; b.beginPath(); b.moveTo(x0 - 1, y); b.lineTo(x1 + 1, y); b.stroke();
    b.fillStyle = '#8f887e'; b.fillRect(x0 + h.w * (h.v < 0.5 ? 0.2 : 0.72), y0 - 4, 16, 24); b.strokeStyle = '#4e4840'; b.lineWidth = 1.8; b.strokeRect(x0 + h.w * (h.v < 0.5 ? 0.2 : 0.72), y0 - 4, 16, 24);
    for (k = 0; k < n; k++) {
      x = x0 + 12 + (k + 0.5) * (h.w - 24) / n;
      if (k === door) { b.fillStyle = '#5a3618'; b.fillRect(x - 10, y1 - 31, 20, 31); b.strokeStyle = '#d8b070'; b.lineWidth = 2; b.strokeRect(x - 10, y1 - 31, 20, 31); b.beginPath(); b.moveTo(x - 9, y1 - 24); b.lineTo(x + 9, y1 - 8); b.strokeStyle = '#3a200c'; b.stroke(); b.fillStyle = '#e8b84a'; b.fillRect(x + 5, y1 - 17, 3, 3); }
      else { b.fillStyle = '#a9d8ee'; b.fillRect(x - 7, ry + 15, 14, 14); b.strokeStyle = D; b.lineWidth = 2; b.strokeRect(x - 7, ry + 15, 14, 14); b.beginPath(); b.moveTo(x, ry + 15); b.lineTo(x, ry + 29); b.stroke(); b.fillStyle = ['#4f7a3a', '#a8452f', '#3f6a8a'][hi % 3]; b.fillRect(x - 12, ry + 14, 4.5, 16); b.fillRect(x + 7.5, ry + 14, 4.5, 16); }
    }
  }
  function pierHouse(b, h, hi) { // Golcówka: kolorowy domek z desek na palach, na ścianach koła ratunkowe i sieci
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, F = 50, ry = y1 - F, C = [['#d8584a', '#7a2018'], ['#4a94b0', '#1c4a5e'], ['#e8b84a', '#7a5410'], ['#6aa87a', '#2a5a38'], ['#f0e6d2', '#7a6a4a']][hi % 5], RF = ['#5a4a42', '#4a5260'][hi % 2], O = '#33211a', k, x, y, n = h.shop ? 5 : Math.max(3, Math.floor(h.w / 38)), door = Math.floor(n / 2);
    b.fillStyle = 'rgba(30,20,10,0.32)'; b.fillRect(x0 - 2, y0 + 14, h.w + 12, h.h - 8);
    b.fillStyle = '#4a3420'; b.fillRect(x0 + 4, y1 - 9, h.w - 8, 9); for (x = x0 + 4; x < x1 - 4; x += 19) { b.fillStyle = '#8a6236'; b.fillRect(x, y1 - 10, 8, 13); b.strokeStyle = O; b.lineWidth = 1.4; b.strokeRect(x, y1 - 10, 8, 13); }
    b.fillStyle = C[0]; b.fillRect(x0 + 3, ry, h.w - 6, F - 9); b.strokeStyle = 'rgba(0,0,0,0.22)'; b.lineWidth = 1.3; for (y = ry + 8; y < y1 - 9; y += 7) { b.beginPath(); b.moveTo(x0 + 3, y); b.lineTo(x1 - 3, y); b.stroke(); }
    b.fillStyle = '#fbf6ea'; b.fillRect(x0 + 3, ry, 6, F - 9); b.fillRect(x1 - 9, ry, 6, F - 9); b.strokeStyle = C[1]; b.lineWidth = 2.4; b.strokeRect(x0 + 3, ry, h.w - 6, F - 9);
    b.beginPath(); b.moveTo(x0 - 6, ry + 6); b.lineTo(x0 + 8, y0 - 6); b.lineTo(x1 - 8, y0 - 6); b.lineTo(x1 + 6, ry + 6); b.closePath(); b.fillStyle = RF; b.fill(); b.save(); b.clip();
    for (x = x0 - 6, k = 0; x < x1 + 6; x += 11, k++) { b.fillStyle = k % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)'; b.fillRect(x, y0 - 8, 11, h.h); } b.fillStyle = 'rgba(0,0,0,0.18)'; b.fillRect(x0 - 8, y0 - 8, h.w + 16, (ry - y0) * 0.45); b.restore();
    b.strokeStyle = O; b.lineWidth = 2.6; b.stroke(); b.beginPath(); b.moveTo(x0 - 6, ry + 6); b.lineTo(x0 + 8, y0 - 6); b.lineTo(x1 - 8, y0 - 6); b.lineTo(x1 + 6, ry + 6); b.closePath(); b.stroke();
    x = x0 + h.w * (h.v < 0.5 ? 0.22 : 0.7); b.fillStyle = '#8a8f94'; b.fillRect(x, y0 - 12, 10, 26); b.strokeStyle = O; b.lineWidth = 1.8; b.strokeRect(x, y0 - 12, 10, 26); b.fillRect(x - 3, y0 - 16, 16, 5); b.strokeRect(x - 3, y0 - 16, 16, 5);
    for (k = 0; k < n; k++) {
      x = x0 + 14 + (k + 0.5) * (h.w - 28) / n;
      if (k === door) { b.fillStyle = '#fbf6ea'; b.fillRect(x - 12, y1 - 42, 24, 33); b.fillStyle = C[1]; b.fillRect(x - 9, y1 - 39, 18, 30); b.strokeStyle = O; b.lineWidth = 1.6; b.strokeRect(x - 12, y1 - 42, 24, 33); b.fillStyle = '#ffd86a'; b.fillRect(x + 4, y1 - 25, 3, 3); b.fillStyle = '#8a6236'; b.fillRect(x - 15, y1 - 9, 30, 10); b.strokeRect(x - 15, y1 - 9, 30, 10); }
      else if (!h.shop && k === n - 1 && hi % 2) { b.beginPath(); b.arc(x, ry + 21, 8, 0, 7); b.strokeStyle = O; b.lineWidth = 7.5; b.stroke(); b.strokeStyle = '#fff'; b.lineWidth = 5; b.stroke(); for (y = 0; y < 4; y++) { b.beginPath(); b.arc(x, ry + 21, 8, y * 1.571, y * 1.571 + 0.7); b.strokeStyle = '#e0402e'; b.stroke(); } }
      else { b.beginPath(); b.arc(x, ry + 21, 8.5, 0, 7); b.fillStyle = '#a9dcee'; b.fill(); b.strokeStyle = '#fbf6ea'; b.lineWidth = 4; b.stroke(); b.beginPath(); b.arc(x, ry + 21, 10.8, 0, 7); b.strokeStyle = O; b.lineWidth = 1.3; b.stroke(); b.beginPath(); b.moveTo(x - 8, ry + 21); b.lineTo(x + 8, ry + 21); b.moveTo(x, ry + 13); b.lineTo(x, ry + 29); b.lineWidth = 1.4; b.stroke(); }
    }
  }
  function logHouse(b, h, hi) { // chata z bali: spadzisty dach pod śniegiem i sople
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, F = 48, ry = y1 - F, k, x, y, n = h.shop ? 5 : Math.max(3, Math.floor(h.w / 40)), door = Math.floor(n / 2), D = '#40280f';
    b.fillStyle = 'rgba(60,80,105,0.30)'; b.fillRect(x0 - 2, y0 + 14, h.w + 12, h.h - 6);
    for (y = ry, k = 0; y < y1; y += 9.6, k++) { b.fillStyle = k % 2 ? '#8a6038' : '#7a5230'; b.fillRect(x0 + 3, y, h.w - 6, 9.6); b.strokeStyle = D; b.lineWidth = 1.2; b.strokeRect(x0 + 3, y, h.w - 6, 9.6); [x0 + 3, x1 - 3].forEach(function (q) { b.beginPath(); b.arc(q, y + 4.8, 4.8, 0, Math.PI * 2); b.fillStyle = '#c79a62'; b.fill(); b.stroke(); }); }
    b.beginPath(); b.moveTo(x0 - 8, ry + 8); b.lineTo(x0 + 4, y0 - 6); b.lineTo(x1 - 4, y0 - 6); b.lineTo(x1 + 8, ry + 8); b.closePath(); b.fillStyle = '#f5f9fc'; b.fill(); b.strokeStyle = '#7f94a6'; b.lineWidth = 2.5; b.stroke();
    y = y0 + (ry - y0) * 0.42; b.beginPath(); b.moveTo(x0 - 1, y); b.lineTo(x0 + 4, y0 - 6); b.lineTo(x1 - 4, y0 - 6); b.lineTo(x1 + 1, y); b.closePath(); b.fillStyle = '#d3dfe9'; b.fill(); // północna połać w cieniu
    b.strokeStyle = '#6a4526'; b.lineWidth = 5; b.beginPath(); b.moveTo(x0 - 2, y); b.lineTo(x1 + 2, y); b.stroke(); // kalenica
    b.strokeStyle = 'rgba(130,155,178,0.5)'; b.lineWidth = 1.3; for (x = x0 + 14; x < x1 - 8; x += 22) { b.beginPath(); b.moveTo(x, y + 8); b.quadraticCurveTo(x + 6, y + 16, x + 2, ry); b.stroke(); }
    b.fillStyle = '#7a6f68'; b.fillRect(x0 + h.w * (h.v < 0.5 ? 0.2 : 0.72), y0 + 2, 17, 22); b.fillStyle = '#ffffff'; b.fillRect(x0 + h.w * (h.v < 0.5 ? 0.2 : 0.72) - 2, y0 - 2, 21, 6);
    for (x = x0 - 2; x < x1 + 4; x += 9) { k = 6 + (x * 7 + hi * 5) % 8; b.beginPath(); b.moveTo(x, ry + 7); b.lineTo(x + 5, ry + 7); b.lineTo(x + 2.5, ry + 7 + k); b.closePath(); b.fillStyle = '#cfe8f8'; b.fill(); }
    for (k = 0; k < n; k++) {
      x = x0 + 10 + (k + 0.5) * (h.w - 20) / n;
      if (k === door) { b.fillStyle = '#4a2c14'; b.beginPath(); b.arc(x, y1 - 22, 10, Math.PI, 0, false); b.lineTo(x + 10, y1); b.lineTo(x - 10, y1); b.closePath(); b.fill(); b.strokeStyle = '#d8b070'; b.lineWidth = 2; b.stroke(); }
      else { b.fillStyle = '#ffd98a'; b.fillRect(x - 8, ry + 19, 16, 14); b.strokeStyle = D; b.lineWidth = 2.4; b.strokeRect(x - 8, ry + 19, 16, 14); b.beginPath(); b.moveTo(x, ry + 19); b.lineTo(x, ry + 33); b.stroke(); b.fillStyle = '#fff'; b.fillRect(x - 10, ry + 33, 20, 4); }
    }
  }
  function tenement(b, h, hi, night, pal) { // elegancka kamienica: piętra okien, gzymsy, mansarda i balkon; night: część okien ciemna
    var x = h.x, x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2 - 16, y1 = h.y + h.h / 2, WP = pal ? pal.wall : ['#d98f80', '#ecd9a8', '#a8c4b8', '#c4b0d8', '#e8c088', '#b8c8dc'], RP = pal ? pal.roof : ['#5e4450', '#4a5262'], W0 = WP[hi % WP.length], RF = RP[hi % RP.length], GL = night ? '#2c3450' : '#8fc0dc', O = '#3a2c28', ry = y0 + 26, n = h.shop ? 5 : Math.max(2, Math.floor(h.w / 34)), door = Math.floor(n / 2), k, f, wx, wy, nf = Math.max(h.shop ? 3 : 2, Math.round((h.h - 36) / 36)), F = (y1 - 30 - ry) / nf;
    function box(a, c, w, hh, col, l) { b.fillStyle = col; b.fillRect(a, c, w, hh); if (l) { b.strokeStyle = O; b.lineWidth = l; b.strokeRect(a, c, w, hh); } }
    box(x0 + 7, y0 + 24, h.w + 4, y1 - y0 - 20, 'rgba(30,20,20,0.30)'); box(x0 + 3, ry, h.w - 6, y1 - ry, W0, 2.5);
    b.fillStyle = 'rgba(0,0,0,0.10)'; b.fillRect(x0 + 4, y1 - 32, h.w - 8, 31); b.strokeStyle = 'rgba(0,0,0,0.16)'; b.lineWidth = 1; for (k = 0; k < 4; k++) { b.beginPath(); b.moveTo(x0 + 4, y1 - 26 + k * 7); b.lineTo(x1 - 4, y1 - 26 + k * 7); b.stroke(); } // boniowany parter
    b.beginPath(); b.moveTo(x0 - 3, ry); b.lineTo(x0 + 9, y0); b.lineTo(x1 - 9, y0); b.lineTo(x1 + 3, ry); b.closePath(); b.fillStyle = RF; b.fill(); b.strokeStyle = O; b.lineWidth = 2.5; b.stroke(); box(x0 + 9, y0 - 3, h.w - 18, 4, '#8a8f98', 1.2);
    [0.2, 0.8].forEach(function (q) { box(x0 + h.w * q - 6, y0 - 13, 12, 17, '#9a5a4a', 1.8); box(x0 + h.w * q - 8, y0 - 15, 16, 4, '#d8c8b8', 1.2); });
    for (k = 0; k < Math.max(2, n - 2); k++) { wx = x0 + h.w * (k + 1) / (Math.max(2, n - 2) + 1); b.beginPath(); b.arc(wx, y0 + 13, 7, Math.PI, 0, false); b.lineTo(wx + 7, y0 + 23); b.lineTo(wx - 7, y0 + 23); b.closePath(); b.fillStyle = '#fff6e4'; b.fill(); b.stroke(); box(wx - 4, y0 + 11, 8, 11, GL, 1.2); }
    box(x0 - 4, ry - 2, h.w + 8, 6, '#fff6e4', 1.6); box(x0, y1 - 35, h.w, 4, '#fff6e4', 1.2); [x0 + 3, x1 - 9].forEach(function (q) { box(q, ry + 5, 6, y1 - ry - 5, '#fff6e4', 1.2); });
    for (f = 0; f < nf; f++) for (k = 0; k < n; k++) { wx = x0 + 14 + (k + 0.5) * (h.w - 28) / n; wy = ry + 8 + f * F; box(wx - 7, wy, 14, F - 8, '#fff6e4', 1.2); box(wx - 5, wy + 3, 10, F - 12, (k * 3 + f + hi) % 4 > (night ? 1 : 0) ? GL : '#ffe29a', 1.2); b.fillStyle = O; b.fillRect(wx - 0.6, wy + 3, 1.2, F - 12); if (!f) box(wx - 9, wy - 3, 18, 3.4, '#fff6e4', 1); }
    b.strokeStyle = '#2a2a30'; b.lineWidth = 1.5; wx = x0 + 14 + (door + 0.5) * (h.w - 28) / n; b.strokeRect(wx - 17, y1 - 45, 34, 10); for (k = -3; k <= 3; k++) { b.beginPath(); b.moveTo(wx + k * 4.6, y1 - 45); b.lineTo(wx + k * 4.6, y1 - 35); b.stroke(); b.fillStyle = k % 2 ? '#ff7a9a' : '#ffd34d'; b.fillRect(wx + k * 4.6 - 1.5, y1 - 48, 3.5, 3.5); } // balkon z kwiatami
    for (k = 0; k < n; k++) { wx = x0 + 14 + (k + 0.5) * (h.w - 28) / n; if (k !== door) { b.beginPath(); b.arc(wx, y1 - 20, 7.5, Math.PI, 0, false); b.lineTo(wx + 7.5, y1 - 7); b.lineTo(wx - 7.5, y1 - 7); b.closePath(); b.fillStyle = '#ffe29a'; b.fill(); b.strokeStyle = O; b.lineWidth = 2; b.stroke(); b.beginPath(); b.moveTo(wx, y1 - 27); b.lineTo(wx, y1 - 7); b.stroke(); } else { b.beginPath(); b.arc(wx, y1 - 19, 10, Math.PI, 0, false); b.lineTo(wx + 10, y1); b.lineTo(wx - 10, y1); b.closePath(); b.fillStyle = ['#2f5a48', '#7a2a30', '#2f4a72'][hi % 3]; b.fill(); b.strokeStyle = '#fff6e4'; b.lineWidth = 3; b.stroke(); b.fillStyle = '#ffe29a'; b.fillRect(wx - 6, y1 - 24, 12, 5); b.fillStyle = '#f7c948'; b.fillRect(wx + 4, y1 - 12, 3, 3); box(wx - 14, y1 - 2, 28, 5, '#d8d0c8', 1.2); } }
  }
  function lilyPad(b, x, y, r, flower) { // liść lilii z wycięciem, czasem z kwiatem
    onB(b, x, y, r / 10, function () { ctx.save(); ctx.scale(1, 0.55); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 10, 0.35, Math.PI * 2 - 0.15, false); ctx.closePath(); ctx.fillStyle = '#4f9a42'; ctx.fill(); ctx.strokeStyle = '#2a5a26'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); if (flower) { for (var i = 0; i < 5; i++) blot(Math.cos(i * 1.257) * 2.8, -2 + Math.sin(i * 1.257) * 1.8, 2.4, 1.8, flower, '#b05a84', 0.5); circle(0, -2, 1.4, '#ffd34d'); } });
  }
  var AZ = ['#a8402e', '#2f9a8a', '#d8a83a', '#e8dcc0']; // azteckie kolory: czerwień, turkus, złoto, wapień
  function fret(b, x0, x1, y, s, bg, fg) { // pas z ornamentem: schodki z zawijasem
    b.fillStyle = bg; b.fillRect(x0, y, x1 - x0, s * 4); b.fillStyle = fg;
    for (var x = x0 + (x1 - x0 + s) % (s * 6) / 2; x + s * 5 <= x1 + 0.5; x += s * 6) { b.fillRect(x, y + s * 3, s * 5, s); b.fillRect(x, y + s * 2, s, s); b.fillRect(x + s, y + s, s, s * 2); b.fillRect(x + s * 2, y, s * 3, s); b.fillRect(x + s * 4, y, s, s * 2.2); }
  }
  function sunFace(b, x, y, s) { onB(b, x, y, s, function () { // kamienne słońce z językiem
    for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; shape([Math.cos(a - 0.2) * 15, Math.sin(a - 0.2) * 15, Math.cos(a) * 22, Math.sin(a) * 22, Math.cos(a + 0.2) * 15, Math.sin(a + 0.2) * 15], i % 2 ? AZ[0] : AZ[1], '#2e2410', 1); }
    circle(0, 0, 16, '#d8a83a', '#5a3c08', 2); circle(0, 0, 11, '#e8c468', '#5a3c08', 1.4); for (i = -1; i <= 1; i += 2) { circle(i * 4.4, -2.5, 2.6, '#fff6d8', '#5a3c08', 1); circle(i * 4.4, -2.5, 1.1, '#241a08'); } ln2(-4.5, 4, 4.5, 4, '#5a3c08', 1.8); shape([-2, 4, 2, 4, 1.4, 9.5, -1.4, 9.5], '#a8402e', '#4a140c', 1);
  }); }
  function aztecHouse(b, h, hi) { // kamienny dom ze skośnym cokołem, płaskim dachem i pasem ornamentu
    var x = h.x, x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, O = '#2a3024', S = ['#8d9478', '#9a937a', '#80896f'][hi % 3], A = AZ[hi % 2], ry = y1 - 52, k, y, n = h.shop ? 5 : Math.max(3, Math.floor(h.w / 40)), door = Math.floor(n / 2), wx;
    function box(a, c, w, hh, col, l) { b.fillStyle = col; b.fillRect(a, c, w, hh); if (l) { b.strokeStyle = O; b.lineWidth = l; b.strokeRect(a, c, w, hh); } }
    box(x0 + 5, y0 + 22, h.w + 6, h.h - 16, 'rgba(10,18,10,0.36)');
    box(x0 + 4, y0 + 4, h.w - 8, ry - y0, shadeHex(S, 0.12), 2.5); b.strokeStyle = 'rgba(30,38,26,0.35)'; b.lineWidth = 1.2; for (y = y0 + 16, k = 0; y < ry; y += 13, k++) { b.beginPath(); b.moveTo(x0 + 5, y); b.lineTo(x1 - 5, y); for (wx = x0 + 20 + k % 2 * 14; wx < x1 - 6; wx += 28) { b.moveTo(wx, y); b.lineTo(wx, Math.min(ry, y + 13)); } b.stroke(); }
    if (h.w > 90) { box(x - h.w * 0.22, y0 - 10, h.w * 0.44, 24, S, 2.5); fret(b, x - h.w * 0.22 + 3, x + h.w * 0.22 - 3, y0 - 5, 2.6, AZ[1 - hi % 2], AZ[3]); } // nadbudówka na tarasie
    for (k = 0; k < 4; k++) { wx = x0 + 6 + k * (h.w - 26) / 3; if (k % 3 && h.w > 90) continue; box(wx, y0 - 4, 14, 12, S, 2); box(wx + 3, y0 - 10, 8, 7, A, 1.6); }
    for (k = 0; k < 4; k++) blotB(x0 + 14 + (k * 47 + hi * 31) % Math.max(20, h.w - 30), y0 + 20 + (k * 23) % 26, 9, 4, 'rgba(70,110,50,0.5)'); // mech
    b.beginPath(); b.moveTo(x0 - 5, y1); b.lineTo(x0 + 3, ry + 16); b.lineTo(x1 - 3, ry + 16); b.lineTo(x1 + 5, y1); b.closePath(); b.fillStyle = S; b.fill(); b.strokeStyle = O; b.lineWidth = 2.5; b.stroke();
    box(x0 - 2, ry - 2, h.w + 4, 18, AZ[3], 2.5); fret(b, x0 + 3, x1 - 3, ry + 1, 3, A, AZ[3]);
    for (k = 0; k < n; k++) {
      wx = x0 + 14 + (k + 0.5) * (h.w - 28) / n;
      if (k === door) { b.beginPath(); b.moveTo(wx - 13, y1); b.lineTo(wx - 9, y1 - 30); b.lineTo(wx + 9, y1 - 30); b.lineTo(wx + 13, y1); b.closePath(); b.fillStyle = '#1e1a10'; b.fill(); b.strokeStyle = AZ[2]; b.lineWidth = 3; b.stroke(); }
      else { box(wx - 7, y1 - 27, 14, 13, '#ffcf6a', 2.4); box(wx - 9, y1 - 14, 18, 3.5, A, 1.2); }
    }
    function blotB(cx, cy, rx, ryy, col) { b.save(); b.translate(cx, cy); b.scale(rx, ryy); b.beginPath(); b.arc(0, 0, 1, 0, 7); b.restore(); b.fillStyle = col; b.fill(); }
  }
  function bigSight(b, h, th) { // piramida albo wielki piec
    var x = h.x, x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, k, y, q;
    if (th === 'sand') {
      b.fillStyle = 'rgba(90,55,20,0.28)'; b.beginPath(); b.moveTo(x0 + 20, y1 + 8); b.lineTo(x1 + 22, y1 + 8); b.lineTo(x + 30, y0 + 20); b.closePath(); b.fill();
      b.beginPath(); b.moveTo(x0, y1); b.lineTo(x, y0 - 14); b.lineTo(x1, y1); b.closePath(); b.fillStyle = '#e6c27e'; b.fill(); b.save(); b.clip();
      b.beginPath(); b.moveTo(x, y0 - 14); b.lineTo(x + 46, y1); b.lineTo(x1, y1); b.closePath(); b.fillStyle = 'rgba(120,75,25,0.32)'; b.fill();
      b.strokeStyle = 'rgba(122,85,40,0.6)'; b.lineWidth = 1.3; for (y = y1, k = 0; y > y0 - 10; y -= 13, k++) { b.beginPath(); b.moveTo(x0, y); b.lineTo(x1, y); for (q = x0 + (k % 2) * 13; q < x1; q += 26) { b.moveTo(q, y); b.lineTo(q, y - 13); } b.stroke(); }
      b.fillStyle = '#f7c948'; b.fillRect(x0, y0 - 16, h.w, 32); b.restore(); b.beginPath(); b.moveTo(x0, y1); b.lineTo(x, y0 - 14); b.lineTo(x1, y1); b.closePath(); b.strokeStyle = '#7a5528'; b.lineWidth = 3; b.stroke();
      b.beginPath(); b.moveTo(x - 30, y1); b.lineTo(x - 24, y1 - 38); b.lineTo(x + 4, y1 - 38); b.lineTo(x + 10, y1); b.closePath(); b.fillStyle = '#3a2412'; b.fill(); b.strokeStyle = '#2a8a9a'; b.lineWidth = 4; b.stroke();
      return;
    }
    b.fillStyle = 'rgba(30,15,8,0.38)'; b.fillRect(x0 + 8, y0 + 20, h.w + 4, h.h - 12); // huta: hala, wielki piec i kominy
    b.fillStyle = '#7d4634'; b.fillRect(x0, y0 + 46, h.w, h.h - 46); b.strokeStyle = '#3a1a10'; b.lineWidth = 3; b.strokeRect(x0, y0 + 46, h.w, h.h - 46);
    b.strokeStyle = 'rgba(40,16,8,0.45)'; b.lineWidth = 1; for (y = y0 + 56, k = 0; y < y1; y += 10, k++) { b.beginPath(); b.moveTo(x0, y); b.lineTo(x1, y); for (q = x0 + (k % 2) * 10; q < x1; q += 20) { b.moveTo(q, y); b.lineTo(q, Math.min(y + 10, y1)); } b.stroke(); }
    b.fillStyle = '#4e4a4c'; b.fillRect(x0 - 5, y0 + 34, h.w + 10, 20); b.strokeStyle = '#24201f'; b.lineWidth = 2.5; b.strokeRect(x0 - 5, y0 + 34, h.w + 10, 20);
    [x0 + 28, x1 - 34].forEach(function (cx) { b.fillStyle = '#93523c'; b.fillRect(cx - 13, y0 - 44, 26, 82); b.strokeStyle = '#3a1a10'; b.lineWidth = 2.5; b.strokeRect(cx - 13, y0 - 44, 26, 82); b.fillStyle = '#e8d8c8'; b.fillRect(cx - 13, y0 - 34, 26, 7); b.fillStyle = '#241816'; b.fillRect(cx - 15, y0 - 48, 30, 7); });
    b.beginPath(); b.moveTo(x - 46, y1); b.lineTo(x - 30, y0 - 6); b.lineTo(x + 30, y0 - 6); b.lineTo(x + 46, y1); b.closePath(); b.fillStyle = '#5d5658'; b.fill(); b.strokeStyle = '#241f20'; b.lineWidth = 3; b.stroke();
    for (k = 0; k < 4; k++) { b.fillStyle = '#3d3739'; b.fillRect(x - 34 - k * 3.4, y0 + 16 + k * 34, 68 + k * 6.8, 6); }
    b.beginPath(); b.arc(x, y1 - 24, 24, Math.PI, 0, false); b.lineTo(x + 24, y1); b.lineTo(x - 24, y1); b.closePath(); b.fillStyle = '#ff7a1a'; b.fill(); b.strokeStyle = '#241f20'; b.lineWidth = 4; b.stroke();
    b.beginPath(); b.arc(x, y1 - 18, 14, Math.PI, 0, false); b.lineTo(x + 14, y1); b.lineTo(x - 14, y1); b.closePath(); b.fillStyle = '#ffe27a'; b.fill();
  }
  function paintCity(b, res) {
    var M = res.land.map, th = M.theme, P = CITY_LOOK[th], seed = res.seed, i, k, x, y, TW = M.w, TH = M.h, CY = M.cy, HW = M.hw, Q = M.plaza, D = M.pond, y0 = CY - HW, y1 = CY + HW, low = TH - 38;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function blob(x, y, rx, ry, col) { b.save(); b.translate(x, y); b.scale(rx, ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = col; b.fill(); }
    function pave(ax, ay, bx, by) { b.fillStyle = P.gap; b.fillRect(ax, ay, bx - ax, by - ay); for (var yy = ay, r = 0; yy < by; yy += P.slab[1], r++) for (var xx = ax - (r % 2) * P.slab[0] / 2; xx < bx; xx += P.slab[0]) { b.fillStyle = P.pave[Math.floor(sr() * 3)]; b.fillRect(xx + 1, yy + 1, P.slab[0] - 2, P.slab[1] - 2); } }
    b.lineCap = 'round'; b.fillStyle = P.ground; b.fillRect(0, 0, TW, TH);
    for (i = 0; i < 240; i++) blob(sr() * TW, sr() * TH, 18 + sr() * 44, 9 + sr() * 20, sr() < 0.5 ? P.b0 : P.b1);
    b.strokeStyle = P.path; b.lineWidth = 44; // ścieżki: za domami i do ulicy
    b.beginPath(); b.moveTo(60, 236); b.lineTo(M.big && th === 'sand' ? 930 : TW - 60, 236);
    for (i = 1; i < M.shops.length; i++) { x = (M.shops[i - 1].x + M.shops[i].x) / 2; b.moveTo(x, 236); b.lineTo(x, CY); }
    b.moveTo(70, TH - 170); b.lineTo(TW - 70, TH - 170); b.moveTo(Q.x, Q.y); b.lineTo(Q.x, TH - 170); b.moveTo(250, CY); b.lineTo(250, TH - 170); b.stroke();
    for (i = 0; i < 260; i++) { x = sr() * TW; y = sr() * TH; b.strokeStyle = sr() < 0.5 ? P.g0 : P.g1; b.lineWidth = 1.5; b.beginPath(); b.moveTo(x, y); if (th === 'sand' && i % 3) b.quadraticCurveTo(x + 8, y - 5, x + 17, y); else { b.lineTo(x - 2, y - 6); b.moveTo(x, y); b.lineTo(x + 3, y - 5); } b.stroke(); }
    if (th === 'fox') for (i = 0; i < 420; i++) { b.fillStyle = ['#d9702a', '#e8a83a', '#b8442a', '#c8902a'][i % 4]; b.fillRect(sr() * TW, sr() * TH, 4, 3); } // liście
    if (th === 'mole') for (i = 0; i < 90; i++) { x = sr() * TW; y = 560 + sr() * (TH - 600); b.fillStyle = ['#ff9ad5', '#ffffff', '#ffd34d', '#c9a0ff'][i % 4]; b.fillRect(x, y, 3.5, 3.5); } // kwietniki
    // woda: sadzawka, zimny staw do hartowania, lód albo podziemne jeziorko
    var wat = { sand: ['#cba35c', '#3aa0c0', '#62c0d8'], fox: ['#6a5a48', '#4a7f98', '#6aa0b4'], snow: ['#ffffff', '#b9dcf0', '#dcf0fa'], mole: ['#d8cfc4', '#4a94b8', '#74b8d4'], pond: ['#2e3a28', '#33504a', '#4a6e62'], coast: ['#d8cfae', '#3a86a8', '#5fa6c2'], golc: ['#d6c08a', '#2f7896', '#4f9ab4'] }[th];
    if (th === 'pond') [[250, 285, 46, 20], [560, 285, 40, 17], [900, 290, 44, 18], [1160, 285, 46, 19], [520, 800, 50, 26], [270, 610, 34, 13], [820, 850, 44, 22], [980, 845, 60, 24], [150, 775, 44, 14]].forEach(function (q, n) { blob(q[0], q[1], q[2] + 7, q[3] + 6, wat[0]); blob(q[0], q[1], q[2], q[3], wat[1]); blob(q[0] - 5, q[1] - 3, q[2] * 0.75, q[3] * 0.65, wat[2]); lilyPad(b, q[0] - q[2] * 0.4, q[1], 11, n % 2 ? '#ffd0e4' : ''); lilyPad(b, q[0] + q[2] * 0.4, q[1] + 3, 9, n % 3 ? '' : '#ffffff'); }); // oczka wodne z liliami
    blob(D.x, D.y, D.rx + 12, D.ry + 10, wat[0]); blob(D.x, D.y, D.rx, D.ry, wat[1]); blob(D.x - 8, D.y - 5, D.rx * 0.78, D.ry * 0.7, wat[2]);
    b.lineCap = 'round'; b.strokeStyle = th === 'snow' ? 'rgba(110,160,195,0.8)' : 'rgba(255,255,255,0.5)'; b.lineWidth = 1.6;
    for (i = 0; i < 6; i++) { x = D.x - D.rx * 0.6 + i * D.rx * 0.24; y = D.y - D.ry * 0.4 + sr() * D.ry * 0.8; b.beginPath(); if (th === 'snow') { b.moveTo(x - 9, y); b.lineTo(x, y - 5); b.lineTo(x + 11, y + 2); } else b.arc(x, y, 9, 0.2, 2.6); b.stroke(); }
    if (th === 'sand') for (i = 0; i < 5; i++) { x = D.x - 80 + i * 40; y = D.y + 18 - (i % 2) * 34; blob(x, y, 9, 5, '#4f9a42'); blob(x + 2, y - 3, 4, 3, i % 2 ? '#ffffff' : '#ff9ac0'); }
    if (th === 'pond') for (i = 0; i < 9; i++) lilyPad(b, D.x - 112 + i * 28, D.y - 22 + (i * 5 % 4) * 15, 12 + i % 3 * 3, i % 3 === 0 ? '#ffd0e4' : i % 4 === 1 ? '#ffffff' : '');
    if (th === 'golc' || th === 'coast') onB(b, D.x, D.y, 1, function () { // pomosty i łódki
      (th === 'golc' ? [-150, -10, 130] : [-70]).forEach(function (q) { rr2(q, -D.ry - 16, 24, D.ry + 26, '#a87a48', '#4a2e12', 2); for (var n = 0; n < 9; n++) ln2(q + 1, -D.ry - 6 + n * 12, q + 23, -D.ry - 6 + n * 12, '#6a4522', 1.3); [-8, 8].forEach(function (s) { circle(q + 12 + s * 1.4, 10, 3.6, '#6a4522', '#3a2210', 1.4); }); });
      (th === 'golc' ? [[-80, 22, '#d8584a'], [64, 30, '#e8b84a'], [190, 6, '#4a94b0'], [-190, 0, '#f4ead8']] : [[50, 14, '#f4f0e6'], [-120, 8, '#2f6fa8']]).forEach(function (q) { blot(q[0], q[1] + 7, 34, 8, 'rgba(10,40,60,0.35)'); shape([q[0] - 34, q[1] - 6, q[0] + 34, q[1] - 6, q[0] + 24, q[1] + 9, q[0] - 24, q[1] + 9], q[2], '#3a2412', 2); rr2(q[0] - 26, q[1] - 5, 52, 4, '#8b5a2b'); ln2(q[0], q[1] - 5, q[0], q[1] - 46, '#5a3a1e', 3); shape([q[0] + 3, q[1] - 44, q[0] + 27, q[1] - 14, q[0] + 3, q[1] - 12], '#fff8e8', '#8a7a5a', 1.4); });
    });
    // bruk: ulica i rynek
    pave(0, y0, TW, y1); b.save(); b.beginPath(); b.arc(Q.x, Q.y, Q.r, 0, Math.PI * 2); b.clip(); pave(Q.x - Q.r, y1 - 14, Q.x + Q.r, Q.y + Q.r); b.restore();
    b.strokeStyle = P.edge; b.lineWidth = 6; b.lineCap = 'butt'; var gx = Math.sqrt(Math.max(0, Q.r * Q.r - (Q.y - y1) * (Q.y - y1)));
    b.beginPath(); b.moveTo(0, y0 + 3); b.lineTo(TW, y0 + 3); b.moveTo(0, y1 - 3); b.lineTo(Q.x - gx, y1 - 3); b.moveTo(Q.x + gx, y1 - 3); b.lineTo(TW, y1 - 3); b.stroke();
    k = Math.asin((Q.y - y1) / Q.r); b.beginPath(); b.arc(Q.x, Q.y, Q.r - 3, -k, Math.PI + k, false); b.stroke(); b.beginPath(); b.arc(Q.x, Q.y, Q.r * 0.5, 0, Math.PI * 2); b.strokeStyle = P.ring; b.lineWidth = 5; b.stroke();
    if (th === 'sand') for (i = 0; i < 16; i++) { k = i * Math.PI / 8; blob(Q.x + Math.cos(k) * Q.r * 0.72, Q.y + Math.sin(k) * Q.r * 0.72, 6, 6, i % 2 ? '#c8502a' : '#2a8a9a'); } // mozaika
    if (th === 'snow') blob(Q.x, Q.y + 4, 48, 36, 'rgba(80,60,45,0.45)');
    paintGateWall(b, M, P);
    M.houses.forEach(function (h, hi) {
      if (h.big) bigSight(b, h, th);
      else if (h.shop === 'mag') paintTemple(b, h, M, P.mage);
      else if (th === 'sand') sandHouse(b, h, hi); else if (th === 'snow') logHouse(b, h, hi); else if (th === 'mole') tenement(b, h, hi); else if (th === 'pond') aztecHouse(b, h, hi); else if (th === 'golc') pierHouse(b, h, hi);
      else if (th === 'coast') tenement(b, h, hi, false, CITY.own === 'gull' ? { wall: ['#fdfdfa', '#f4f8fa', '#fbf8ee'], roof: ['#2f6fb0', '#3f86c4', '#2a5f9a'] } : { wall: ['#f6f2e8', '#e6ebee', '#f2e8d0', '#dfe8ea'], roof: ['#465a70', '#5a6a78', '#3d5266'] });
      else paintHouse(b, h, hi, [], true, { roof: ['#5a4a4c', '#7a4030', '#6a5040', '#4f5a5c'], wall: ['#b5694a', '#a85c40', '#c27c5a'] });
    });
    paintShops(b, M);
  }
  var CITY_PROPS = { obelisk: 1, sphinx: 1, jar: 1, anvil: 1, coal: 1, campfire: 1, totem: 1, snowman: 1, crystal: 1, minecart: 1, nets: 1, lamp: 1 };
  function drawCityProp(o) { // ozdoby miasteczek, część się rusza
    var x = o.x, y = o.y, k, f = Math.sin(time * 7) * 2;
    ctx.lineJoin = 'round'; ctx.lineWidth = 2;
    function P(pts, c, s) { ctx.beginPath(); for (var i = 0; i < pts.length; i += 2) ctx.lineTo(x + pts[i], y + pts[i + 1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); if (s) { ctx.strokeStyle = s; ctx.stroke(); } }
    if (o.kind === 'obelisk') {
      shadow(x + 6, y + 12, 34); P([-24, 14, 24, 14, 20, 0, -20, 0], '#c99c5e', '#6a4620'); P([-13, 0, 13, 0, 8, -112, -8, -112], '#e8c98c', '#6a4620'); P([2, 0, 13, 0, 8, -112, 1, -112], 'rgba(110,70,25,0.25)'); P([-8, -112, 8, -112, 0, -130], '#ffd34d', '#8a6210');
      ctx.strokeStyle = '#7a5528'; ctx.lineWidth = 1.8; for (k = 0; k < 5; k++) { var q = y - 18 - k * 19; ctx.beginPath(); if (k % 3 === 0) ctx.arc(x, q, 4, 0, 7); else if (k % 3 === 1) { ctx.moveTo(x - 5, q); ctx.lineTo(x, q - 6); ctx.lineTo(x + 5, q); } else { ctx.moveTo(x - 5, q - 3); ctx.quadraticCurveTo(x, q + 4, x + 5, q - 3); } ctx.stroke(); }
    } else if (o.kind === 'sphinx') { // kamienny kot w chuście
      shadow(x, y + 12, 40); P([-34, 14, 30, 14, 34, -2, 10, -14, -26, -12, -36, 0], '#dcb274', '#6a4620'); P([12, 14, 40, 14, 40, 5, 14, 3], '#e8c68a', '#6a4620'); P([4, -6, 30, -6, 34, -30, 24, -44, 10, -44, 0, -30], '#2a8a9a', '#1a4a5a'); P([10, -38, 7, -50, 15, -43, 19, -43, 27, -50, 24, -38], '#dcb274', '#6a4620');
      circle(x + 17, y - 29, 10, '#e8c68a', '#6a4620', 2); circle(x + 13, y - 30, 1.7, '#3a2412'); circle(x + 21, y - 30, 1.7, '#3a2412'); ctx.fillStyle = '#ffd34d'; for (k = 0; k < 3; k++) ctx.fillRect(x + 3, y - 12 - k * 7, 3.5, 3);
    } else if (o.kind === 'jar') {
      shadow(x, y + 7, 12); ellipsePath(x, y - 5, 11, 13); ctx.fillStyle = ['#c0663a', '#d9a05a', '#a8502f'][o.v % 3]; ctx.fill(); ctx.strokeStyle = '#5a2a12'; ctx.stroke(); ctx.fillRect(x - 6, y - 22, 12, 6); ctx.strokeRect(x - 6, y - 22, 12, 6); ctx.fillStyle = '#2a8a9a'; ctx.fillRect(x - 10, y - 7, 20, 3.5);
    } else if (o.kind === 'anvil') { // pomnik kowalstwa: wielkie kowadło i młot
      shadow(x, y + 14, 38); P([-26, 16, 26, 16, 22, -2, -22, -2], '#8a6a5a', '#3a2418'); P([-16, -2, 16, -2, 9, -16, -9, -16], '#5a626b', '#23282e'); P([-36, -30, 26, -30, 26, -18, -8, -14, -24, -20], '#7b858f', '#23282e'); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x - 30, y - 30, 54, 3.5);
      ctx.save(); ctx.translate(x + 4, y - 32); ctx.rotate(-0.5); ctx.fillStyle = '#8b5a2b'; ctx.fillRect(0, -4, 40, 6); ctx.strokeStyle = '#3a2412'; ctx.strokeRect(0, -4, 40, 6); ctx.fillStyle = '#f0a030'; ctx.fillRect(-9, -14, 16, 25); ctx.strokeRect(-9, -14, 16, 25); ctx.restore();
    } else if (o.kind === 'coal') { shadow(x, y + 6, 22); for (k = 0; k < 9; k++) circle(x - 14 + (k % 5) * 7 + (k > 4 ? 3 : 0), y + 2 - (k > 4 ? 9 : 0), 6, k % 3 ? '#2b2a30' : '#45434c', '#121116', 1.2); }
    else if (o.kind === 'campfire') {
      circle(x, y, 62 + f * 2, 'rgba(255,170,70,0.13)'); for (k = 0; k < 9; k++) { var a = k / 9 * Math.PI * 2; circle(x + Math.cos(a) * 25, y + 4 + Math.sin(a) * 15, 6, '#98a2aa', '#4a545c', 1.5); }
      ctx.lineCap = 'round'; ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x - 15, y + 9); ctx.lineTo(x + 13, y - 3); ctx.moveTo(x + 15, y + 9); ctx.lineTo(x - 13, y - 3); ctx.stroke(); ctx.lineCap = 'butt'; drawFire({ x: x, y: y + 3, r: 17, v: o.v });
    } else if (o.kind === 'totem') { // trzy rzeźbione głowy
      shadow(x, y + 8, 18); for (k = 0; k < 3; k++) { var ty = y - 20 - k * 27, c = [['#b0603a', '#3a78b8', '#d9a02a'], ['#3a78b8', '#d9a02a', '#b0603a']][o.v][k]; ctx.fillStyle = c; ctx.strokeStyle = '#33200e'; ctx.fillRect(x - 14, ty, 28, 27); ctx.strokeRect(x - 14, ty, 28, 27); circle(x - 6, ty + 10, 4, '#fff', '#33200e', 1.4); circle(x + 6, ty + 10, 4, '#fff', '#33200e', 1.4); circle(x - 5.5, ty + 10.5, 1.7, '#111'); circle(x + 5.5, ty + 10.5, 1.7, '#111'); ctx.fillStyle = '#33200e'; ctx.fillRect(x - 8, ty + 18, 16, 5); ctx.fillStyle = '#fff'; ctx.fillRect(x - 6, ty + 18, 3, 3); ctx.fillRect(x + 3, ty + 18, 3, 3); }
      P([-14, -62, -34, -72, -30, -56, -14, -48], '#8a6038', '#33200e'); P([14, -62, 34, -72, 30, -56, 14, -48], '#8a6038', '#33200e'); P([-16, -74, 16, -74, 9, -83, -9, -83], '#fff', '#9fb4c2');
    } else if (o.kind === 'snowman') { shadow(x, y + 10, 20); circle(x, y, 17, '#fbfdff', '#9fb4c8', 2); circle(x, y - 22, 12, '#fbfdff', '#9fb4c8', 2); circle(x, y - 39, 9, '#fbfdff', '#9fb4c8', 2); circle(x - 3, y - 41, 1.5, '#222'); circle(x + 3, y - 41, 1.5, '#222'); P([0, -38, 11, -36, 0, -35], '#f08a2a'); circle(x, y - 24, 1.6, '#222'); circle(x, y - 18, 1.6, '#222'); ctx.fillStyle = '#c8403a'; ctx.fillRect(x - 10, y - 33, 20, 4.5); ctx.fillRect(x + 4, y - 31, 5, 13); }
    else if (o.kind === 'crystal') { circle(x, y - 20, 58 + f * 2, 'rgba(127,216,200,0.14)'); shadow(x, y + 12, 32); drawGem(x - 17, y - 8, 21, '#5ab8b0'); drawGem(x + 18, y - 6, 18, '#a87ad8'); drawGem(x, y - 24, 37, '#7fe8d8'); for (k = -1; k <= 1; k++) circle(x + k * 17, y + 13, 7, '#6e523a', '#2e1f13', 1.5); }
    else if (o.kind === 'nets') { // suszące się sieci z pływakami
      shadow(x, y + 8, 34); for (k = -1; k <= 1; k += 2) ln2(x + k * 30, y + 10, x + k * 26, y - 44, '#6a4522', 5); ln2(x - 28, y - 42, x + 28, y - 42, '#8a6236', 4); ctx.beginPath(); for (k = 0; k <= 8; k++) { ctx.moveTo(x - 25 + k * 6.2, y - 42); ctx.quadraticCurveTo(x - 20 + k * 5, y - 18, x - 27 + k * 6.8, y + 5); } for (k = 1; k < 7; k++) { ctx.moveTo(x - 26, y - 42 + k * 7); ctx.quadraticCurveTo(x, y - 34 + k * 7 + f, x + 26, y - 42 + k * 7); } ctx.strokeStyle = '#efe2bc'; ctx.lineWidth = 1.3; ctx.stroke(); for (k = 0; k < 5; k++) circle(x - 24 + k * 12, y + 4 - (k % 2) * 3, 4, k % 2 ? '#e8b84a' : '#d8483a', '#4a1a12', 1.2);
    }
    else if (o.kind === 'minecart') { shadow(x, y + 10, 28); for (k = -1; k <= 1; k++) drawGem(x + k * 13, y - 24, 10, ['#f7cf4a', '#7fe8d8', '#ff8a7a'][k + 1]); P([-26, -20, 26, -20, 20, 4, -20, 4], '#7a8088', '#2a2e33'); ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 28, y - 23, 56, 5); circle(x - 13, y + 7, 6, '#3a3e44', '#15171a', 2); circle(x + 13, y + 7, 6, '#3a3e44', '#15171a', 2); }
    else { circle(x, y - 44, 34 + f, 'rgba(255,214,110,0.16)'); shadow(x, y + 4, 9); ctx.fillStyle = '#4a3018'; ctx.fillRect(x - 3, y - 40, 6, 44); ctx.fillRect(x - 8, y - 56, 16, 4); ctx.fillStyle = '#ffe07a'; ctx.fillRect(x - 6, y - 52, 12, 13); ctx.strokeStyle = '#4a3018'; ctx.strokeRect(x - 6, y - 52, 12, 13); }
    ctx.lineJoin = 'miter';
  }
  function paintHome(b, res) {
    var seed = res.seed, i, k, x, y, TW = HOME.w, TH = HOME.h, CY = HOME.cy, HW = HOME.hw, Q = HOME.plaza, G = HOME.garden, D = HOME.pond;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function blob(x, y, rx, ry, col) { b.save(); b.translate(x, y); b.scale(rx, ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = col; b.fill(); }
    b.fillStyle = '#69ac4c'; b.fillRect(0, 0, TW, TH); // trawa
    for (i = 0; i < 240; i++) blob(sr() * TW, sr() * TH, 18 + sr() * 44, 9 + sr() * 20, sr() < 0.5 ? 'rgba(50,110,40,0.20)' : 'rgba(170,215,110,0.20)');
    b.strokeStyle = '#d6bd8c'; b.lineCap = 'round'; b.lineWidth = 44; // ścieżki z ubitej ziemi
    b.beginPath(); b.moveTo(60, 236); b.lineTo(1440, 236); b.moveTo(420, 240); b.lineTo(420, 480); b.moveTo(930, 240); b.lineTo(930, 480); b.moveTo(1200, 240); b.lineTo(1200, 480);
    b.moveTo(70, 1000); b.lineTo(1440, 1000); b.moveTo(Q.x, Q.y); b.lineTo(Q.x, 1000); b.moveTo(1090, 610); b.quadraticCurveTo(990, 700, 1080, 860); b.lineTo(1080, 1000); b.moveTo(240, 610); b.lineTo(240, 660); b.stroke();
    for (i = 0; i < 260; i++) { x = sr() * TW; y = sr() * TH; b.strokeStyle = sr() < 0.5 ? '#4f8f38' : '#8fcf62'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(x, y); b.lineTo(x - 2, y - 6); b.moveTo(x, y); b.lineTo(x + 3, y - 5); b.stroke(); }
    for (i = 0; i < 230; i++) { // łączki kwiatów
      k = i % 6; x = [80, 1300, 880, 520, 1180, 480][k] + sr() * [340, 150, 160, 120, 230, 380][k]; y = [640, 640, 860, 780, 640, 1030][k] + sr() * [20, 180, 80, 180, 40, 14][k];
      b.fillStyle = ['#ffd34d', '#ff9ad5', '#ffffff', '#c9a0ff', '#ff7a6a'][i % 5]; b.fillRect(x, y, 3.5, 3.5);
    }
    // ogródek: grządki i płotek
    b.fillStyle = '#7a5230'; b.fillRect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0);
    for (y = G.y0 + 18, k = 0; y < G.y1 - 6; y += 27, k++) {
      b.fillStyle = '#5c3c20'; b.fillRect(G.x0 + 8, y - 4, G.x1 - G.x0 - 16, 14);
      for (x = G.x0 + 20; x < G.x1 - 12; x += 22) {
        if (k % 3 === 0) { blob(x, y, 8, 6.5, '#7cc05a'); blob(x, y - 1, 4.5, 3.5, '#a9dd7e'); }
        else if (k % 3 === 1) { blob(x, y + 2, 7, 5.5, '#ef8a2a'); b.fillStyle = '#4f8a42'; b.fillRect(x - 1, y - 6, 3, 4); }
        else { b.strokeStyle = '#4f9a42'; b.lineWidth = 2; b.beginPath(); b.moveTo(x, y + 4); b.lineTo(x - 4, y - 7); b.moveTo(x, y + 4); b.lineTo(x + 4, y - 7); b.moveTo(x, y + 4); b.lineTo(x, y - 9); b.stroke(); blob(x, y + 4, 3, 3, '#e8552e'); }
      }
    }
    // staw z kaczkami i liliami
    blob(D.x, D.y, D.rx + 12, D.ry + 10, '#d9c68e'); blob(D.x, D.y, D.rx, D.ry, '#4aa3d0'); blob(D.x - 10, D.y - 6, D.rx * 0.78, D.ry * 0.7, '#62b8e0');
    b.strokeStyle = 'rgba(255,255,255,0.5)'; b.lineWidth = 1.6; for (i = 0; i < 6; i++) { x = D.x - 80 + i * 30; y = D.y - 20 + sr() * 40; b.beginPath(); b.arc(x, y, 9, 0.2, 2.6); b.stroke(); }
    for (i = 0; i < 4; i++) { x = D.x - 60 + i * 42; y = D.y + 22 - (i % 2) * 12; blob(x, y, 8, 5, '#4f9a42'); blob(x + 2, y - 2, 2.6, 2.2, '#ffb0d8'); }
    for (i = 0; i < 3; i++) { x = D.x - 46 + i * 34; y = D.y - 14 + (i % 2) * 10; blob(x, y, i ? 5 : 8, i ? 3.5 : 5, i ? '#ffe066' : '#ffffff'); blob(x + (i ? 4 : 7), y - (i ? 3 : 6), i ? 2.6 : 3.8, i ? 2.6 : 3.8, i ? '#ffe066' : '#ffffff'); b.fillStyle = '#f08a2a'; b.fillRect(x + (i ? 6 : 10), y - (i ? 4 : 7), 4, 2); }
    // bruk: ulica i rynek z herbem
    cobbleRect(b, sr, 0, CY - HW, TW, CY + HW);
    b.save(); b.beginPath(); b.arc(Q.x, Q.y, Q.r, 0, Math.PI * 2); b.clip(); cobbleRect(b, sr, Q.x - Q.r, CY + HW - 14, Q.x + Q.r, Q.y + Q.r); b.restore();
    b.save(); b.beginPath(); b.rect(0, 0, TW, TH); b.rect(TW, 0, -TW, CY - HW); b.restore();
    b.fillStyle = 'rgba(255,240,205,0.30)'; b.fillRect(0, CY - HW, TW, HW * 2); b.beginPath(); b.arc(Q.x, Q.y, Q.r, 0, Math.PI * 2); b.fill(); // w dzień kamień jest jaśniejszy
    b.strokeStyle = '#efe3c6'; b.lineWidth = 6; b.lineCap = 'butt';
    b.beginPath(); b.moveTo(0, CY - HW + 3); b.lineTo(TW, CY - HW + 3); b.moveTo(0, CY + HW - 3); b.lineTo(Q.x - 143, CY + HW - 3); b.moveTo(Q.x + 143, CY + HW - 3); b.lineTo(TW, CY + HW - 3); b.stroke();
    b.beginPath(); b.arc(Q.x, Q.y, Q.r - 3, -0.3, Math.PI + 0.3, false); b.stroke();
    b.beginPath(); b.arc(Q.x, Q.y, 74, 0, Math.PI * 2); b.strokeStyle = '#d9b45a'; b.lineWidth = 4; b.stroke();
    paintGateWall(b, HOME, null);
    HOME.houses.forEach(function (h, hi) { if (h.shop === 'mag') paintTemple(b, h, HOME, ['#b98a56', '#3e2612', '#6a4c2c']); else woodHouse(b, h, hi); });
    paintShops(b, HOME);
  }
  // Mieszkańcy: zwierzęta w ubraniach. k = gatunek (FOLK_KINDS), kid = dziecko, v = odmiana koloru
  var FOLK_CLOTH = ['#c0504a', '#4a78b0', '#5a8f4a', '#d0a03a', '#8a5aa0', '#3f9a94', '#c8743a', '#b05a84', '#6a6a9a', '#7a8a3a'];
  var FOLK_FUR = [['#fbf7ee', '#a89f90'], ['#c98f5a', '#744a24'], ['#6fbf5a', '#2f6e2a'], ['#5a5560', '#2a2730'], ['#8fbf6a', '#4a7030'], ['#c8662a', '#6e3208'], ['#e0742a', '#7a3208'], ['#8a5c3a', '#452a14'], ['#e8e4dc', '#8f887c'], ['#ecc98a', '#94703a'], ['#8f8f98', '#3a3a42'], ['#f4f4f6', '#8d93a0'], ['#58bf94', '#1f6a50'], ['#a8794a', '#4e3218'], ['#2c3a4a', '#0e151e'], ['#6cc24a', '#2a6a22'], ['#8a7a3a', '#4a3c14'], ['#f8b8cc', '#b05a7c'], ['#26242c', '#08070c'], ['#8a6244', '#3e2614'], ['#f0b8ac', '#a8685e'], ['#f6b4be', '#9a5564'], ['#a08c80', '#4e4038'], ['#f0c050', '#8a5a14'], ['#d99a52', '#6e431a'], ['#9a9ca2', '#3c3e46'], ['#fbfcfd', '#7c8894']]; // 10 i 11 karczmarze: szop i biały wilk, 12 smoczek, 13 ksiądz sowa, 14 kapłan szpak, 19 wydra, 20 golec
  var FOLK_SAND = ['#f4ead0', '#ead2a0', '#dfe8ea', '#f0c8a0', '#f6e6b8'];
  function drawFolk(f) {
    if (f.k === 12) { drawDragonling(f.x, f.y, 1, f.face, f.wait > 0 ? 0 : f.walk, f.say); return; }
    var k = f.k, fur = FOLK_FUR[k][0], dk = FOLK_FUR[k][1], cl = FOLK_CLOTH[f.v], cd = shadeHex(cl, -0.4), fx = Math.cos(f.face), fy = Math.sin(f.face), away = fy < -0.45, moving = !(f.wait > 0), th = f.keeper ? 'keeper' : CITY.theme;
    if (th === 'sand') { cl = FOLK_SAND[f.v % 5]; cd = '#94703a'; }
    var st = moving ? Math.sin(f.walk * 2) : 0, hop = moving ? Math.abs(Math.sin(f.walk)) * (k === 1 || k === 8 ? 11 : k === 5 ? 5 : 1.5) : 0, S = f.kid ? 0.62 : 1, sd, i, sx = fx >= 0 ? 1 : -1;
    var az = CITY.theme === 'pond' && !f.robe, AC = AZ[(f.v + 1) % 3]; if (az && !f.cl) { cl = ['#e8dcc0', '#b8482e', '#2f8a7a', '#d09a34', '#e0c890'][f.v % 5]; cd = '#4a3418'; } // aztecki strój
    if (f.cl) { cl = f.cl; cd = shadeHex(cl, -0.4); }
    if (k === 2 && f.v % 2) { fur = '#4fb0a0'; dk = '#1f5f58'; }
    shadow(f.x, f.y + f.r - 2, f.r);
    ctx.save(); ctx.translate(f.x, f.y + f.r - hop); ctx.scale(S, S);
    function E(x, y, rx, ry, c, o, w) { ellipsePath(x, y, rx, ry); ctx.fillStyle = c; ctx.fill(); if (o) { ctx.strokeStyle = o; ctx.lineWidth = w || 1.6; ctx.stroke(); } }
    function L(pts, w, c) { ctx.lineCap = 'round'; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); if (pts.length === 6) ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else ctx.lineTo(pts[2], pts[3]); ctx.stroke(); ctx.lineCap = 'butt'; }
    var tall = k === 1 ? 6 : 0, bx = -fx * 9, sway = Math.sin(time * 3 + f.id) * 2;
    function tail() {
      if (k === 1) { L([bx * 0.6, -8, bx * 2, -2, bx * 2.6, -3 + sway * 0.4], 8, dk); L([bx * 0.6, -8, bx * 2, -2, bx * 2.6, -3 + sway * 0.4], 5, fur); }
      else if (k === 2) { L([bx * 0.6, -7, bx * 2, 2, bx * 2.7, -6 + sway], 6.5, dk); L([bx * 0.6, -7, bx * 2, 2, bx * 2.7, -6 + sway], 3.8, fur); }
      else if (k === 5) { L([bx * 0.9, -4, bx * 2.6, -14, bx * 1.3 + sway, -30], 13, dk); L([bx * 0.9, -4, bx * 2.6, -14, bx * 1.3 + sway, -30], 9.5, fur); L([bx * 0.9, -4, bx * 2.6, -14, bx * 1.3 + sway, -30], 3, 'rgba(255,220,170,0.5)'); }
      else if (k === 0 || k === 7 || k === 8) E(bx * 1.1, -10, 4, 4, fur, dk);
      else if (k === 10) { L([bx * 0.7, -7, bx * 2.4, 0, bx * 2.7, -14 + sway], 11, dk); L([bx * 0.7, -7, bx * 2.4, 0, bx * 2.7, -14 + sway], 8.5, fur); for (i = 0; i < 3; i++) E(bx * (1.5 + i * 0.5), -4 - i * 3.5 + sway * i * 0.3, 2.6, 4.4, '#33323a'); } // pasiasty ogon szopa
      else if (k === 11) { L([bx * 0.7, -7, bx * 2.4, 0, bx * 2.9, -9 + sway], 11, dk); L([bx * 0.7, -7, bx * 2.4, 0, bx * 2.9, -9 + sway], 8.5, fur); }
      else if (k === 6 || k === 9) { var tl = k === 6 ? 1 : 0.75; L([bx * 0.7, -7, bx * 2.4, 0, bx * 3 * tl, -14 + sway], 12 * tl, dk); L([bx * 0.7, -7, bx * 2.4, 0, bx * 3 * tl, -14 + sway], 9 * tl, fur); E(bx * 3 * tl, -15 + sway, 4.4 * tl, 5 * tl, k === 6 ? '#fff6ea' : '#5a4020'); }
      else if (k === 4) L([bx * 0.8, -4, bx * 1.4, -2], 4, fur);
      else if (k === 21) L([bx * 0.9, -8, bx * 1.9, -16 + sway * 0.5, bx * 1.4, -7], 2.6, dk);
      else if (k === 24) { L([bx * 0.7, -6, bx * 2.4, -4, bx * 2.1, -22 + sway * 2], 6, dk); L([bx * 0.7, -6, bx * 2.4, -4, bx * 2.1, -22 + sway * 2], 3.6, fur); }
      else if (k === 25) E(bx * 1.2, -8, 4.6, 4, fur, dk);
      else if (k === 26) shape([bx * 0.6, -11, bx * 2.2, -8, bx * 2, -4, bx * 0.6, -5], '#c4ccd4', dk, 1.3);
      else if (k === 22) L([bx * 0.7, -5, bx * 2, 3, bx * 2.9, -9 + sway], 2.8, '#d09a90');
      else if (k === 23) { L([bx * 0.8, -8, bx * 2, -10, bx * 2.2, -21 + sway * 2], 9, dk); L([bx * 0.8, -8, bx * 2, -10, bx * 2.2, -21 + sway * 2], 6.4, fur); }
      else if (k === 20) L([bx * 0.7, -6, bx * 1.9, 1, bx * 2.5, -5 + sway], 3, dk);
      else if (k >= 16) { L([bx * 0.6, -7, bx * 2, 2, bx * 2.9, -5 + sway], 9, dk); L([bx * 0.6, -7, bx * 2, 2, bx * 2.9, -5 + sway], 6, k === 16 ? '#e8902a' : fur); if (k === 18) for (i = 0; i < 2; i++) E(bx * (1.5 + i * 0.7), -2 + i, 2.2, 1.8, '#ffc81e'); }
    }
    function shell() { // skorupa żółwia jak plecak
      E(bx * 0.55, -13, 12, 12.5, '#8a6a34', '#4a3414', 2);
      ctx.strokeStyle = '#5e4418'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(bx * 0.55, -13, 5.5, 0, Math.PI * 2);
      for (i = 0; i < 6; i++) { ctx.moveTo(bx * 0.55 + Math.cos(i * 1.047) * 5.5, -13 + Math.sin(i * 1.047) * 5.5); ctx.lineTo(bx * 0.55 + Math.cos(i * 1.047) * 11, -13 + Math.sin(i * 1.047) * 11); } ctx.stroke();
    }
    if (f.cape && !away) f.cape();
    if (!away) tail();
    if (k === 4 && !away) shell();
    for (sd = -1; sd <= 1; sd += 2) E(sd * 5 + (k === 1 ? fx * 2 : 0), -1 + sd * st * 1.8, k === 1 ? 6.5 : 4.2, 3, k === 0 ? '#4a423c' : k === 3 ? '#f0a8a0' : fur, dk, 1.3);
    // ubranie: kubrak albo sukienka z fartuszkiem
    var dress = f.v % 2 === 0;
    ctx.beginPath(); ctx.moveTo(-6, -20 - tall); ctx.lineTo(6, -20 - tall); ctx.lineTo(dress ? 11 : 9, -3); ctx.quadraticCurveTo(0, 0, dress ? -11 : -9, -3); ctx.closePath();
    ctx.fillStyle = cl; ctx.fill(); ctx.strokeStyle = cd; ctx.lineWidth = 1.8; ctx.stroke();
    if (f.robe) f.robe();
    else if (az) { // tunika z ornamentem, złoty kołnierz i przepaska
      if (AC === cl) AC = AZ[3]; for (i = -2; i <= 2; i++) { ctx.fillStyle = i % 2 ? AC : '#d8a83a'; ctx.fillRect(i * 3.7 - 1.8, -6.5 + (i % 2 ? 1 : 0), 3.6, 3.4); } L([-9.5, -2.6, 0, -0.2, 9.5, -2.6], 1.8, AC); ctx.fillStyle = '#d8a83a'; ctx.fillRect(-8, -11.5, 16, 2.6);
      if (!away) { shape([-3 + fx * 2, -9, 3 + fx * 2, -9, 2.4 + fx * 2, -1, -2.4 + fx * 2, -1], f.v % 2 ? '#2f9a8a' : '#a8402e', '#3a2410', 0.9); E(fx * 2, -18.5 - tall, 7, 3.4, '#d8a83a', '#6a4a10', 1.1); for (i = -1; i <= 1; i++) E(fx * 2 + i * 4, -17.6 - tall + (i ? 0 : 0.8), 1.3, 1.3, i ? '#2f9a8a' : '#a8402e'); }
    } else if (th === 'snow') { L([-9.5, -3, 0, 0, 9.5, -3], 5, '#fbf7ee'); L([0, -18 - tall, 0, -5], 3, '#fbf7ee'); if (!away) for (i = 0; i < 2; i++) E(4, -14 + i * 5, 1.3, 1.3, '#4a3018'); } // kożuch
    else if (th === 'golc') { for (i = 0; i < 3; i++) L([-7.4 - i * 0.7, -15.5 + i * 4.4, 0, -14 + i * 4.4, 7.4 + i * 0.7, -15.5 + i * 4.4], 2, '#fbf6ea'); if (!away && f.v % 3 === 0 && !f.kid) { ctx.fillStyle = '#e8b02a'; ctx.fillRect(-5.5 + fx * 2, -13, 11, 10); L([-4.5 + fx * 2, -12, -6, -20], 2, '#e8b02a'); L([4.5 + fx * 2, -12, 6, -20], 2, '#e8b02a'); } } // sweter w paski i ogrodniczki rybaka
    else if (th === 'coast') { L([-9.5, -3.4, 0, -0.8, 9.5, -3.4], 2, '#f4f0e6'); if (!away) { shape([-6, -20 - tall, 6, -20 - tall, fx * 2, -11 - tall], '#f8f6ee', '#2f4a6a', 1.2); E(fx * 2, -10.6 - tall, 1.9, 1.9, '#d8483a', '#6a1a12', 0.8); } } // marynarski kołnierz
    else if (th === 'sand') { ctx.fillStyle = FOLK_CLOTH[f.v]; ctx.fillRect(-9, -9.5, 18, 3); ctx.fillStyle = '#e0a82a'; ctx.fillRect(-10, -4.5, 20, 1.8); }
    else if (!away) { if (th === 'fox' && !f.kid && f.v % 3 !== 1) { ctx.fillStyle = '#7a4a24'; ctx.fillRect(-6 + fx * 2, -16, 12, 13); ctx.strokeStyle = '#3a200c'; ctx.lineWidth = 1.2; ctx.strokeRect(-6 + fx * 2, -16, 12, 13); } else if (dress) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.moveTo(-3.5 + fx * 2, -14); ctx.lineTo(3.5 + fx * 2, -14); ctx.lineTo(5.5 + fx * 2, -4); ctx.lineTo(-5.5 + fx * 2, -4); ctx.closePath(); ctx.fill(); } else { ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-9, -9, 18, 3); ctx.fillStyle = '#f7c948'; ctx.fillRect(-1.5 + fx * 2, -9.5, 4, 4); } }
    for (sd = -1; sd <= 1; sd += 2) { // rączki z rękawami: cała ręka obraca się w barku, dłoń zawsze na końcu rękawa; gdy ktoś mówi, macha
      var wave = f.say && sd === sx, an = wave ? 2.25 + Math.sin(time * 8) * 0.28 : 0.5 + sd * st * 0.16, len = wave ? 12 : 9.5 + tall * 0.4, ax = sd * 6.5, ay = -16.5 - tall, vx = sd * Math.sin(an), vy = Math.cos(an);
      L([ax, ay, ax + vx * (len - 2), ay + vy * (len - 2)], 5.5, cd); L([ax, ay, ax + vx * (len - 2), ay + vy * (len - 2)], 3.4, cl);
      E(ax + vx * len, ay + vy * len, k === 3 ? 3.8 : 2.9, k === 3 ? 3.8 : 2.9, k === 3 ? '#f0a8a0' : k === 0 ? '#4a423c' : fur, dk, 1.2);
    }
    if (k === 4 && away) shell();
    // głowa
    var x = fx * 3, y = -28 - tall + fy * 1.5, ox = fx * 4, oy = fy * 1.5, eye = '#17120f';
    if (k === 0) { // owca: loczki dookoła ciemnej buzi
      for (sd = -1; sd <= 1; sd += 2) E(x + sd * 11, y + 1, 5, 2.8, '#5a5048', '#2e2822', 1.2);
      for (i = 0; i < 9; i++) E(x + Math.cos(i * 0.7) * 7.5, y - 1 + Math.sin(i * 0.7) * 7, 4.6, 4.6, fur, dk, 1.2);
      E(x, y - 1, 8, 7.5, fur);
      if (!away) { E(x + ox * 0.8, y + 2, 6, 7, '#5a5048', '#2e2822', 1.4); E(x + ox * 0.8, y - 6, 6, 4, fur); eye = '#fff'; }
    } else if (k === 1) { // kangur: długie uszy i pyszczek
      for (sd = -1; sd <= 1; sd += 2) { E(x + sd * 5, y - 13, 3.2, 8, fur, dk, 1.4); if (!away) E(x + sd * 5, y - 12, 1.5, 5.5, '#f0b8a0'); }
      E(x, y, 8, 8.5, fur, dk); if (!away) { E(x + ox * 1.3, y + 4, 5, 4, '#efd2ac'); E(x + ox * 1.6, y + 2, 2.2, 1.6, '#2a1a10'); }
    } else if (k === 2) { // jaszczurka: płaska głowa i grzebień
      for (i = 0; i < 4; i++) { // kolce: nasada schowana pod głową, czubki lekko do tyłu
        var qx = -5.4 + i * 3.6, qy = y - 7.5 * Math.sqrt(1 - qx * qx / 90) + 2.5, cx0 = x + ox * 0.5 + qx;
        ctx.beginPath(); ctx.moveTo(cx0 - 2.4, qy); ctx.lineTo(cx0 - ox * 0.5, qy - 8 + Math.abs(i - 1.5)); ctx.lineTo(cx0 + 2.4, qy); ctx.closePath(); ctx.fillStyle = '#ffb347'; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 1; ctx.stroke();
      }
      E(x + ox * 0.5, y, 9.5, 7.5, fur, dk); if (!away) { E(x + ox, y + 3.5, 6.5, 3.4, '#d8f0a8'); L([x + ox - 4, y + 4.5, x + ox, y + 7, x + ox + 4, y + 4.5], 1.2, dk); }
    } else if (k === 3) { // kret: różowy nos i okularki
      E(x, y, 9.5, 8.8, fur, dk); if (!away) { E(x + ox * 1.4, y + 3, 4.4, 3.4, '#f0a8a0', '#a85a58', 1.2); eye = ''; for (sd = -1; sd <= 1; sd += 2) E(x + ox + sd * 4.2, y - 2, 3.4, 3.4, 'rgba(210,240,255,0.9)', '#e8c56a', 1.5); L([x + ox - 5, y - 2, x + ox - 3.4, y - 2], 1.4, '#111'); L([x + ox + 3.4, y - 2, x + ox + 5, y - 2], 1.4, '#111'); }
    } else if (k === 4) { // żółw
      E(x, y + 1, 8, 8, fur, dk); if (!away) { E(x + ox, y + 4, 5, 3.4, '#cfe6a0'); L([x + ox - 3.5, y + 4, x + ox, y + 6.5, x + ox + 3.5, y + 4], 1.2, dk); }
    } else if (k === 6 || k === 9) { // lis; fenek ma ogromne uszy
      var eh = k === 9 ? 24 : 17, ew = k === 9 ? 13 : 10;
      for (sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(x + sd * 1.5, y - 6); ctx.lineTo(x + sd * ew * 0.9, y - eh); ctx.lineTo(x + sd * 9.5, y - 1); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 1.4; ctx.stroke(); if (!away) { ctx.beginPath(); ctx.moveTo(x + sd * 4, y - 7); ctx.lineTo(x + sd * ew * 0.82, y - eh + 5); ctx.lineTo(x + sd * 7.6, y - 4); ctx.closePath(); ctx.fillStyle = k === 9 ? '#f6c8b0' : '#3a2016'; ctx.fill(); } }
      E(x, y, 9.5, 8.3, fur, dk); if (!away) { E(x + ox * 0.6 - 4.4, y + 3.4, 4, 3.4, '#fff6ea'); E(x + ox * 0.6 + 4.4, y + 3.4, 4, 3.4, '#fff6ea'); E(x + ox * 1.2, y + 4.2, 3.6, 2.8, '#fff6ea'); E(x + ox * 1.5, y + 3, 1.9, 1.5, '#1e1410'); }
    } else if (k === 7) { // niedźwiedź
      for (sd = -1; sd <= 1; sd += 2) { E(x + sd * 7.5, y - 7, 4, 4, fur, dk, 1.4); if (!away) E(x + sd * 7.5, y - 6.6, 2, 2, '#d8a880'); }
      E(x, y, 10.5, 9.5, fur, dk); if (!away) { E(x + ox, y + 3.6, 5.4, 4.2, '#d8b088'); E(x + ox * 1.2, y + 1.8, 2.4, 1.7, '#1e1410'); }
    } else if (k === 10) { // szop: czarna maska
      for (sd = -1; sd <= 1; sd += 2) { E(x + sd * 7.5, y - 7.5, 4, 4.4, fur, dk, 1.4); if (!away) E(x + sd * 7.5, y - 7, 2, 2.4, '#e8e4ea'); }
      E(x, y, 10.5, 9, fur, dk); if (!away) { E(x + ox * 0.6, y - 4.6, 8, 2, '#f4f2f6'); E(x + ox * 0.8 - 4.6, y - 1, 4.4, 3.2, '#2a2930'); E(x + ox * 0.8 + 4.6, y - 1, 4.4, 3.2, '#2a2930'); E(x + ox, y + 4, 5, 3.8, '#f4f2f6'); E(x + ox * 1.3, y + 2.4, 2.2, 1.7, '#141216'); for (sd = -1; sd <= 1; sd += 2) E(x + ox * 0.9 + sd * 3.8, y - 1.4, 2.2, 2.4, '#fff'); }
    } else if (k === 11) { // stary biały wilk: krzaczaste brwi i broda
      for (sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(x + sd * 2, y - 6); ctx.lineTo(x + sd * 8.5, y - 17); ctx.lineTo(x + sd * 10, y - 2); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 1.4; ctx.stroke(); }
      E(x, y, 10, 9, fur, dk); if (!away) { for (i = -2; i <= 2; i++) L([x + ox * 0.8 + i * 2.6, y + 6, x + ox * 0.8 + i * 1.8, y + 15 - Math.abs(i) * 2], 3.6, i % 2 ? '#dfe2e8' : '#ffffff'); E(x + ox, y + 3.6, 5.2, 4, '#e4e6ec', dk, 1); E(x + ox * 1.3, y + 1.8, 2.5, 1.8, '#24242c'); for (sd = -1; sd <= 1; sd += 2) L([x + ox + sd * 1.8, y - 4.4, x + ox + sd * 6.8, y - 5.6], 2.6, '#c9ccd6'); }
    } else if (k === 13) { // sowa: wielkie oczy, szlara i pióra jak uszy
      for (sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(x + sd * 3, y - 7); ctx.lineTo(x + sd * 10.5, y - 15); ctx.lineTo(x + sd * 10, y - 2); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 1.5; ctx.stroke(); }
      E(x, y, 11, 10, fur, dk); if (!away) { eye = ''; for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.7 + sd * 4.6, y - 0.5, 5.4, 5.6, '#f2e2c4', dk, 1.2); E(x + ox * 0.8 + sd * 4.4, y - 0.5, 3.3, 3.5, '#ffb92e', '#7a4a08', 1); E(x + ox * 0.9 + sd * 4.3, y - 0.5, 1.7, 2, '#120d08'); E(x + ox * 0.9 + sd * 4.3 - 0.7, y - 1.4, 0.7, 0.7, '#fff'); } ctx.beginPath(); ctx.moveTo(x + ox - 2, y + 2); ctx.lineTo(x + ox + 2, y + 2); ctx.lineTo(x + ox, y + 7); ctx.closePath(); ctx.fillStyle = '#e8a02a'; ctx.fill(); ctx.strokeStyle = '#7a4a08'; ctx.lineWidth = 1; ctx.stroke(); }
    } else if (k === 14) { // szpak: lśniące, nakrapiane pióra i żółty dziób
      E(x, y, 9.5, 9, fur, dk); for (i = 0; i < 9; i++) E(x + Math.cos(i * 2.4) * (3 + i % 3 * 2.2), y + 1 + Math.sin(i * 2.4) * (3 + i % 3 * 2), 1, 1.2, i % 2 ? '#d8c89a' : '#6ad0b8');
      if (!away) { ctx.beginPath(); ctx.moveTo(x + ox - 2.6, y); ctx.lineTo(x + ox * 2.4 + 0.5, y + 5.5); ctx.lineTo(x + ox + 2.6, y + 3.4); ctx.closePath(); ctx.fillStyle = '#ffc93a'; ctx.fill(); ctx.strokeStyle = '#7a5208'; ctx.lineWidth = 1.2; ctx.stroke(); eye = ''; for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.8 + sd * 3.8, y - 2, 2.4, 2.6, '#fff'); E(x + ox * 0.9 + sd * 3.7, y - 2, 1.4, 1.7, '#120d08'); } }
    } else if (k === 15) { // żaba: wypukłe oczy i szeroki uśmiech
      if (f.v % 3 === 1) { fur = '#4aa86a'; dk = '#1a5a34'; } E(x, y + 1, 10.5, 8, fur, dk); eye = '';
      for (sd = -1; sd <= 1; sd += 2) { E(x + sd * 6, y - 7, 4.4, 4.4, fur, dk, 1.4); if (!away) { E(x + sd * 6 + ox * 0.3, y - 7, 2.9, 2.9, '#fff7c8'); E(x + sd * 6 + ox * 0.5, y - 7, 1.4, 2, '#14200c'); E(x + ox + sd * 6, y + 3, 1.9, 1.2, 'rgba(255,130,120,0.6)'); } }
      if (!away) { E(x + ox * 0.6, y + 5, 7.5, 3.4, '#dcf2a8'); L([x + ox - 6, y + 2.4, x + ox, y + 6.6, x + ox + 6, y + 2.4], 1.4, dk); }
    } else if (k === 16) { // traszka: grzebień na głowie, pomarańczowe gardło i plamki
      for (i = 0; i < 5; i++) shape([x - 6 + i * 3 - 2, y - 5, x - 6 + i * 3, y - 14 + Math.abs(i - 2) * 1.6, x - 6 + i * 3 + 2, y - 5], '#e8902a', dk, 1);
      E(x, y, 9.5, 8, fur, dk); for (i = 0; i < 5; i++) E(x - 6 + i * 3, y - 4 + i % 2 * 2, 1.1, 1.1, dk); if (!away) { E(x + ox, y + 4.4, 6, 3.4, '#f2a03a'); L([x + ox - 4, y + 3.6, x + ox, y + 6, x + ox + 4, y + 3.6], 1.2, dk); }
    } else if (k === 17) { // aksolotl: pierzaste skrzela po bokach i wieczny uśmiech
      if (f.v % 4 === 2) { fur = '#fbeef0'; dk = '#b88a98'; } else if (f.v % 4 === 3) { fur = '#a8b4e0'; dk = '#56629a'; }
      for (sd = -1; sd <= 1; sd += 2) for (i = -1; i <= 1; i++) { var gx = x + sd * (17 - Math.abs(i) * 1.5), gy = y - 1 + i * 6.5 + Math.sin(time * 3 + i + sd) * 1.2; L([x + sd * 8, y + i * 3, gx, gy], 4.4, '#a83a5e'); L([x + sd * 8, y + i * 3, gx, gy], 2.6, '#ff6a94'); E(gx, gy, 2.4, 2.4, '#ff8ab0', '#a83a5e', 0.9); }
      E(x, y, 11, 8.6, fur, dk); if (!away) { L([x + ox - 5, y + 2.6, x + ox, y + 6.4, x + ox + 5, y + 2.6], 1.4, dk); for (sd = -1; sd <= 1; sd += 2) E(x + ox * 0.8 + sd * 7, y + 2.4, 2, 1.3, 'rgba(255,90,130,0.55)'); }
    } else if (k === 18) { // salamandra plamista
      E(x, y, 10, 8.2, fur, dk); E(x - 5, y - 4.6, 3.4, 2.4, '#ffc81e'); E(x + 5, y - 4.6, 3.4, 2.4, '#ffc81e'); if (away) E(x, y + 2, 3, 3.6, '#ffc81e'); else { E(x + ox, y + 4.6, 6, 2.8, '#ffd84a'); L([x + ox - 4, y + 4, x + ox, y + 6.2, x + ox + 4, y + 4], 1.2, '#4a3000'); eye = ''; for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.9 + sd * 3.8, y - 1, 2.4, 2.5, '#fff'); E(x + ox * 1.05 + sd * 3.8, y - 1, 1.3, 1.7, '#14100a'); } }
    } else if (k === 19) { // wydra: płaska głowa, jasny pysk i wąsy
      for (sd = -1; sd <= 1; sd += 2) E(x + sd * 8.6, y - 4.5, 2.7, 2.7, fur, dk, 1.3);
      E(x, y, 10.5, 8.6, fur, dk); if (!away) { E(x + ox * 0.8, y + 3.8, 7, 4.4, '#ecd8ba'); E(x + ox * 1.2, y + 1.4, 2.8, 2, '#1e1410'); for (sd = -1; sd <= 1; sd += 2) for (i = 0; i < 2; i++) L([x + ox + sd * 3.5, y + 4 + i * 1.6, x + ox + sd * 10.5, y + 3 + i * 3.4], 0.8, '#fff8ea'); L([x + ox - 2.6, y + 5.4, x + ox, y + 7, x + ox + 2.6, y + 5.4], 1.1, dk); }
    } else if (k === 20) { // golec: goła różowa skóra, zmarszczki i dwa wielkie zęby
      for (sd = -1; sd <= 1; sd += 2) E(x + sd * 9, y - 1, 1.9, 2.3, '#e09a90', dk, 1.1);
      E(x, y, 9.6, 9, fur, dk); L([x - 5, y - 6.4, x, y - 7.6, x + 5, y - 6.4], 1, '#cf8c80'); L([x - 4, y - 4.4, x, y - 5.4, x + 4, y - 4.4], 0.9, '#cf8c80');
      if (!away) { for (sd = -1; sd <= 1; sd += 2) shape([x + ox * 1.2 + sd * 1.9 - 1.7, y + 4.6, x + ox * 1.2 + sd * 1.9 + 1.7, y + 4.6, x + ox * 1.2 + sd * 1.6 + 1.2, y + 11, x + ox * 1.2 + sd * 1.6 - 1.2, y + 11], '#fffbe8', '#7a5a48', 0.9); E(x + ox * 1.1, y + 3, 5, 3, '#f8cec2', dk, 1); E(x + ox * 1.3, y + 2, 1.9, 1.3, '#c8645e'); eye = ''; for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.9 + sd * 3.8, y - 1.8, 1.4, 1.6, '#1a1210'); E(x + ox * 0.9 + sd * 3.8 - 0.4, y - 2.3, 0.5, 0.5, '#fff'); } }
    } else if (k === 21) { // świnka: klapnięte uszy i ryjek
      for (sd = -1; sd <= 1; sd += 2) shape([x + sd * 3, y - 7, x + sd * 10, y - 13, x + sd * 11, y - 3], fur, dk, 1.4);
      E(x, y, 10.2, 9, fur, dk); if (!away) { E(x + ox * 1.2, y + 3.2, 4.6, 3.5, '#ee8fa0', dk, 1.2); for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 1.3 + sd * 1.6, y + 3.2, 0.9, 1.3, '#7a3040'); E(x + ox * 0.6 + sd * 7, y + 2.6, 1.9, 1.3, 'rgba(240,100,120,0.5)'); } }
    } else if (k === 22) { // dobry szczur: okrągłe uszy, długi pyszczek i zielona chustka
      for (sd = -1; sd <= 1; sd += 2) { E(x + sd * 8, y - 7.5, 5, 5, fur, dk, 1.4); if (!away) E(x + sd * 8, y - 7.2, 2.9, 2.9, '#eab4aa'); }
      E(x, y, 9.4, 8.4, fur, dk); if (!away) { E(x + ox * 1.2, y + 3.6, 5.2, 3.6, '#e4d6ca', dk, 1); E(x + ox * 1.7, y + 2.2, 1.8, 1.5, '#d86a72'); ctx.fillStyle = '#fff'; ctx.fillRect(x + ox * 1.3 - 1.5, y + 6, 3, 2.8); for (sd = -1; sd <= 1; sd += 2) for (i = 0; i < 2; i++) L([x + ox + sd * 3, y + 3.6 + i, x + ox + sd * 10, y + 2 + i * 3.4], 0.7, '#4e4038'); } L([x - 6.5, y + 8.6, x + 6.5, y + 8.6], 3.6, '#3f8a4a');
    } else if (k === 23) { // złoty pies: długie klapnięte uszy
      E(x, y, 9.8, 9, fur, dk); for (sd = -1; sd <= 1; sd += 2) E(x + sd * 9.4, y + 1.5, 3.7, 7.4, shadeHex(fur, -0.2), dk, 1.4);
      if (!away) { E(x + ox, y + 3.8, 5.4, 4.2, '#fff0c8'); E(x + ox * 1.2, y + 1.8, 2.5, 1.8, '#1e1410'); if (f.say) E(x + ox, y + 7.6, 2, 2.6, '#f07a88', '#8a3040', 0.8); else L([x + ox - 2.6, y + 5.4, x + ox, y + 6.8, x + ox + 2.6, y + 5.4], 1.1, dk); }
    } else if (k === 24) { // kot: trójkątne uszy, pręgi i wąsy
      if (f.v % 4 === 1) { fur = '#8c8f98'; dk = '#3e4048'; } else if (f.v % 4 === 2) { fur = '#3a3a42'; dk = '#121216'; } else if (f.v % 4 === 3) { fur = '#f6efe2'; dk = '#94846a'; }
      for (sd = -1; sd <= 1; sd += 2) { shape([x + sd * 1.5, y - 7, x + sd * 8.5, y - 16.5, x + sd * 10, y - 2], fur, dk, 1.4); if (!away) shape([x + sd * 4, y - 8, x + sd * 7.8, y - 13, x + sd * 8.2, y - 5], '#f0b0a8'); }
      E(x, y, 10, 8.6, fur, dk); for (i = -1; i <= 1; i++) L([x + i * 3, y - 7.6, x + i * 2.2, y - 4.4], 1.5, dk);
      if (!away) { E(x + ox, y + 3.8, 4.8, 3.2, '#fff8ee'); shape([x + ox * 1.3 - 1.7, y + 1.6, x + ox * 1.3 + 1.7, y + 1.6, x + ox * 1.3, y + 3.6], '#e07a80'); eye = ''; for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.9 + sd * 4, y - 1.4, 2.5, 2.6, '#c8e04a', '#2a3010', 0.8); E(x + ox * 0.9 + sd * 4, y - 1.4, 0.9, 2.2, '#111'); for (i = 0; i < 2; i++) L([x + ox + sd * 3.6, y + 3.6 + i, x + ox + sd * 11, y + 2 + i * 3.4], 0.8, f.v % 4 === 3 ? '#8a7a64' : '#fff8ea'); } }
    } else if (k === 25) { // borsuk: biała głowa z dwoma czarnymi pasami; na niektórych ręcznik z uzdrowiska
      for (sd = -1; sd <= 1; sd += 2) E(x + sd * 8.4, y - 6, 2.9, 2.9, '#26262c', '#101014', 1.2);
      E(x, y, 10.2, 9, away ? fur : '#f6f4ee', dk); for (sd = -1; sd <= 1; sd += 2) L(away ? [x + sd * 3.6, y - 7, x + sd * 4, y + 5] : [x + sd * 5.4, y - 7, x + ox * 0.8 + sd * 5.2, y, x + ox * 0.9 + sd * 3.2, y + 4.6], 4, '#26262c');
      if (!away) { E(x + ox * 1.1, y + 4, 4.2, 3.2, '#f6f4ee'); E(x + ox * 1.35, y + 3, 2.3, 1.7, '#16141a'); eye = ''; for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.9 + sd * 4.6, y - 1.4, 1.7, 1.9, '#fff'); E(x + ox * 1 + sd * 4.6, y - 1.3, 0.9, 1.2, '#000'); } }
      if (f.v % 3 === 0) { E(x, y - 8, 8.6, 4, '#fdfdfb', '#9ab0bc', 1.2); E(x + 2, y - 11.5, 5, 3.4, '#fdfdfb', '#9ab0bc', 1.2); }
    } else if (k === 26) { // mewa: biała głowa i żółty dziób z czerwoną kropką
      E(x, y, 9.2, 9.2, fur, dk); if (away) E(x, y + 5, 6, 3, '#d4dbe2'); else { shape([x + ox - 3, y + 0.6, x + ox * 2.7, y + 4.4, x + ox * 2.4, y + 7, x + ox + 3, y + 4.8], '#ffc62e', '#8a5c08', 1.2); E(x + ox * 2.1, y + 5, 1.1, 1, '#d8402e'); }
    } else if (k === 8) { // zając
      for (sd = -1; sd <= 1; sd += 2) { E(x + sd * 4, y - 15, 3, 10, fur, dk, 1.4); if (!away) E(x + sd * 4, y - 14, 1.3, 7, '#f4b8b0'); }
      E(x, y, 8.6, 8.3, fur, dk); if (!away) { E(x + ox, y + 3.6, 4.6, 3.2, '#ffffff'); E(x + ox * 1.2, y + 2, 1.6, 1.2, '#d87a7a'); }
    } else { // wiewiórka: uszy z pędzelkami
      for (sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(x + sd * 2.5, y - 6); ctx.lineTo(x + sd * 7.5, y - 17); ctx.lineTo(x + sd * 9, y - 3); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 1.3; ctx.stroke(); }
      E(x, y, 9, 8.5, fur, dk); if (!away) { E(x + ox, y + 3.5, 5.5, 4, '#f6dcb8'); E(x + ox * 1.1, y + 1.5, 1.7, 1.3, '#3a2412'); }
    }
    if (!away && eye) for (sd = -1; sd <= 1; sd += 2) { E(x + ox * 0.9 + sd * 3.6, y - 1.5, 1.9, 2.2, eye); if (k) E(x + ox * 0.9 + sd * 3.6 - 0.6, y - 2.3, 0.7, 0.7, '#fff'); else E(x + ox * 0.9 + sd * 3.6, y - 1.2, 0.9, 1.1, '#17120f'); }
    if (th === 'snow') { // czapka z pomponem (kto ma długie uszy, ma nauszniki) i szalik
      if (k !== 8) { ctx.beginPath(); ctx.arc(x, y - 4, 9.6, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = FOLK_CLOTH[(f.v + 3) % 10]; ctx.fill(); ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = '#fbf7ee'; ctx.fillRect(x - 10.5, y - 6.5, 21, 4); E(x, y - 14.5, 3.4, 3.4, '#fbf7ee', '#a89f90', 1); }
      else for (sd = -1; sd <= 1; sd += 2) E(x + sd * 8.8, y - 1, 3.4, 4, FOLK_CLOTH[(f.v + 3) % 10], '#3a2a20', 1.2);
      L([x - 6.5, y + 8.5, x + 6.5, y + 8.5], 4.6, FOLK_CLOTH[(f.v + 5) % 10]); L([x + 5, y + 9, x + 6, y + 17], 3.6, FOLK_CLOTH[(f.v + 5) % 10]);
    } else if (th === 'sand') { if (f.v % 3 === 0 && !f.kid) { E(x, y - 6.5, 9.4, 4, '#fffaf0', '#94703a', 1.2); ctx.fillStyle = '#2a8a9a'; ctx.fillRect(x - 9, y - 6, 18, 2.4); if (!away) E(x + ox, y - 7.6, 1.8, 1.8, '#ffd34d'); } } // turban
    else if (th === 'mole') { if (!f.kid && f.v % 2 === 0) { E(x, y - 8, 11, 2.8, '#26262e', '#0c0c10', 1.2); ctx.fillStyle = '#26262e'; ctx.fillRect(x - 6.5, y - 21, 13, 13); ctx.strokeStyle = '#0c0c10'; ctx.lineWidth = 1.2; ctx.strokeRect(x - 6.5, y - 21, 13, 13); ctx.fillStyle = FOLK_CLOTH[(f.v + 4) % 10]; ctx.fillRect(x - 6.5, y - 12, 13, 3); } else if (!f.kid) { E(x, y - 8, 11.5, 3.2, FOLK_CLOTH[(f.v + 2) % 10], '#3a2430', 1.2); E(x, y - 10.5, 6.5, 4, FOLK_CLOTH[(f.v + 2) % 10], '#3a2430', 1.2); E(x + 5, y - 10.5, 2.6, 2.4, '#ffd0e4', '#b05a84', 0.8); } } // cylindry i kapelusze z kwiatem
    else if (az && !f.deco) { // pióropusze, opaski i złote kolczyki
      var hy = y - (k === 15 ? 10 : 7), fn = f.kid ? 1 : f.keeper ? 5 : f.v % 3 === 0 ? 7 : f.v % 3 === 1 ? 3 : 1;
      for (i = 0; i < fn; i++) { var fa = (i - (fn - 1) / 2) * 0.34 + (fn === 1 ? 0.45 : 0), fl = (fn > 3 ? 17 : 12) - Math.abs(i - (fn - 1) / 2) * 1.3, tx = x + Math.sin(fa) * fl, tz = hy - Math.cos(fa) * fl; L([x + Math.sin(fa) * 5, hy, tx, tz], 4.6, '#1c3a2c'); L([x + Math.sin(fa) * 5, hy, tx, tz], 3, [AZ[1], AZ[0], AZ[2]][(i + f.v) % 3]); }
      L([x - 8, hy, x, hy + 1.6, x + 8, hy], 4.2, '#6a4a10'); L([x - 8, hy, x, hy + 1.6, x + 8, hy], 2.6, '#e0b040'); if (!away) E(x + ox * 0.8, hy + 0.8, 2, 2, '#2f9a8a', '#123c36', 0.8);
      if (k !== 17 && !away) for (sd = -1; sd <= 1; sd += 2) E(x + sd * 9.6, y + 4.5, 1.7, 2.3, '#e0b040', '#6a4a10', 0.8);
    }
    else if (th === 'coast') { if (f.v % 2 === 0) { E(x, y - 8, 9.6, 3, '#24405e', '#122234', 1.2); E(x, y - 11, 8.6, 4, '#fbfaf4', '#8a94a0', 1.2); E(x + 2, y - 14.6, 1.9, 1.9, '#d8483a'); if (!away) L([x - 7, y + 8.6, x + 7, y + 8.6], 2.6, '#2f6fa8'); } } // marynarska czapka
    else if (th === 'golc') { if (f.v % 3 === 0 && !f.kid) { E(x, y - 6, 13, 4, '#f0c02e', '#7a5a08', 1.3); ctx.beginPath(); ctx.arc(x, y - 7, 8, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#f8d048'; ctx.fill(); ctx.strokeStyle = '#7a5a08'; ctx.lineWidth = 1.3; ctx.stroke(); } else { ctx.beginPath(); ctx.arc(x, y - 4.4, 9.2, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = FOLK_CLOTH[(f.v + 3) % 10]; ctx.fill(); ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 1.2; ctx.stroke(); L([x - 9, y - 5, x + 9, y - 5], 3, '#fbf6ea'); } L([x - 6, y + 12, x + 6, y + 12], 3.8, FOLK_CLOTH[(f.v + 5) % 10]); } // sztormiakowe kapelusze, wełniane czapki i szaliki
    else if (th !== 'fox' && !f.kid && f.v % 3 === 0 && k !== 1 && k !== 5 && k !== 2) { E(x, y - 8, 11, 3, '#d9b45a', '#8a6a24', 1.3); E(x, y - 11, 6.5, 4.5, '#e8c56a', '#8a6a24', 1.3); } // słomkowy kapelusz
    if (f.cape && away) f.cape();
    if (f.deco) f.deco(x, y, ox, oy, away);
    if (away) tail();
    ctx.restore();
  }
  function drawTalk(f) { // dymek nad głową
    var size = f.kid ? 11 : 12, w, x, y = f.y - (f.wait !== undefined && hamlet && !land.settle ? 38 : f.kid ? 34 : 56) - ((f.k === 1 || f.k === 8 || f.k === 9) && !f.kid ? 10 : 0), al = f.sayT > 0 ? Math.min(1, f.sayT * 3) : 1;
    ctx.font = 'bold ' + size + 'px ' + FONT; w = ctx.measureText(f.say).width + 14;
    x = clamp(f.x, cam.x + w / 2 + 4, cam.x + VW - w / 2 - 4);
    ctx.globalAlpha = al;
    ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = '#4a3a24'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.rect(x - w / 2, y - 11, w, 20); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - 4, y + 8); ctx.lineTo(f.x, y + 15); ctx.lineTo(f.x + 5, y + 8); ctx.fill(); ctx.beginPath(); ctx.moveTo(f.x - 4, y + 9); ctx.lineTo(f.x, y + 15); ctx.lineTo(f.x + 5, y + 9); ctx.stroke();
    ctx.fillStyle = '#3a2a14'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.say, x, y);
    ctx.globalAlpha = 1;
  }
  function drawFountain(f) {
    var x = f.x, y = f.y, k;
    shadow(x, y + 14, f.r + 6);
    ellipsePath(x, y + 8, f.r, f.r * 0.62); ctx.fillStyle = '#6e6a72'; ctx.fill(); ctx.strokeStyle = '#3a3840'; ctx.lineWidth = 2; ctx.stroke();
    ellipsePath(x, y, f.r, f.r * 0.62); ctx.fillStyle = '#9a96a0'; ctx.fill(); ctx.stroke();
    ellipsePath(x, y, f.r - 7, f.r * 0.62 - 5); ctx.fillStyle = '#3f87b8'; ctx.fill();
    ctx.fillStyle = '#8a8690'; ctx.fillRect(x - 5, y - 26, 10, 28); ellipsePath(x, y - 26, 13, 5); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(210,240,255,0.8)'; ctx.lineWidth = 2;
    for (k = 0; k < 7; k++) { var a = k / 7 * Math.PI * 2 + 0.3, q = (time * 1.4 + k * 0.3) % 1; ctx.beginPath(); ctx.moveTo(x, y - 28); ctx.quadraticCurveTo(x + Math.cos(a) * 14, y - 46, x + Math.cos(a) * 25, y + Math.sin(a) * 12); ctx.stroke(); circle(x + Math.cos(a) * 25 * q, y - 28 - Math.sin(q * Math.PI) * 16 + (28 + Math.sin(a) * 12) * q, 1.8, '#fff'); }
  }
  function drawWell(f) {
    var x = f.x, y = f.y; shadow(x, y + 10, f.r + 4);
    ellipsePath(x, y + 6, f.r, f.r * 0.6); ctx.fillStyle = '#6e6a66'; ctx.fill(); ellipsePath(x, y, f.r, f.r * 0.6); ctx.fillStyle = '#98938c'; ctx.fill(); ctx.strokeStyle = '#3a3630'; ctx.lineWidth = 2; ctx.stroke();
    ellipsePath(x, y, f.r - 6, f.r * 0.6 - 4); ctx.fillStyle = '#14202c'; ctx.fill();
    drawPole(x - 16, y, x - 16, y - 34, 4); drawPole(x + 16, y, x + 16, y - 34, 4); drawPole(x - 16, y - 24, x + 16, y - 24, 3);
    ctx.fillStyle = '#7a3b2a'; ctx.beginPath(); ctx.moveTo(x - 25, y - 30); ctx.lineTo(x, y - 48); ctx.lineTo(x + 25, y - 30); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3a1a10'; ctx.stroke();
  }
  // Bandyci: wilk (czarny płaszcz, miecz), opos (brązowy kaptur, dwa sztylety), ropucha (ciemnozielony kaptur, kusza)
  var BANDIT = {
    wolf: { fur: '#767d8a', furD: '#3c414b', cloak: '#24222c', cloakD: '#07070a', eye: '#ffe14a' },
    opossum: { fur: '#e4ddd2', furD: '#6e6258', cloak: '#7a4a26', cloakD: '#3a200e', eye: '#1a1210' },
    toad: { fur: '#86ad4c', furD: '#40591f', cloak: '#1f4a2c', cloakD: '#0a2212', eye: '#ffb52a' }
  };
  // Zimowi wrogowie. fur: sierść, belly: brzuch, d: obrys
  var ICE_FOE = {
    penguin: { fur: '#2b3a55', d: '#111a2a', belly: '#f6fafc' }, lemming: { fur: '#c98a4a', d: '#5f3a18', belly: '#f3dcb8' },
    reindeer: { fur: '#8f6646', d: '#40291a', belly: '#e6d6c4' }, polarbear: { fur: '#f3f6f7', d: '#7f93a5', belly: '#ffffff' }
  };
  function drawIceFoe(e) {
    var C = ICE_FOE[e.type], r = e.r, fl = e.flash > 0, x = e.x, f = e.face, fx = Math.cos(f), fy = Math.sin(f), away = fy < -0.35, k, ty = e.type;
    var by = e.y - Math.abs(Math.sin(e.t * 8)) * 2, fur = fl ? '#fff' : C.fur, steel = fl ? '#fff' : '#a9bccd', steelD = '#40536a';
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    shadow(x, e.y + r - 2, r);
    if (e.mode === 'wind') x += Math.sin(time * 50) * 1.2;
    // Ręce zawsze wychodzą z lewego i prawego barku (na ekranie), z łokciem na zewnątrz; side: po której stronie jest broń
    var side = Math.cos(f + 1) >= 0 ? 1 : -1, aw = ty === 'polarbear' ? r * 0.34 : r * 0.36, ac = ty === 'lemming' ? (fl ? '#fff' : '#4f7fb8') : fur, ad = ty === 'lemming' ? '#22406a' : (ty === 'polarbear' ? '#5d7387' : C.d);
    var arm = function (sd, hx, hy) {
      var sx = x + sd * r * 0.8, sy = by - r * 0.15, dx = hx - sx, dy = hy - sy, d = Math.sqrt(dx * dx + dy * dy), bend = Math.max(2, r * 0.75 - d * 0.35);
      ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2 + sd * bend, (sy + hy) / 2 + bend * 0.7, hx, hy);
      ctx.strokeStyle = ad; ctx.lineWidth = aw + 2.8; ctx.stroke(); ctx.strokeStyle = ac; ctx.lineWidth = aw; ctx.stroke(); ctx.lineCap = 'butt';
    };
    var paw = function (hx, hy) { circle(hx, hy, aw * 0.62, fur, ty === 'lemming' ? C.d : ad, 1.4); };
    var pads = function () { for (var q = -1; q <= 1; q += 2) { circle(x + q * r * 0.88, by - r * 0.3, r * 0.36, steel, steelD, 2); circle(x + q * r * 0.88, by - r * 0.38, r * 0.13, '#e6eff6'); } };
    var shield = function () { // w drugiej łapce niż miecz, przed tułowiem
      var sx = x - side * r * 0.62 + fx * r * 0.4, sy = by + r * 0.3 + fy * r * 0.15, q = r * (e.blockFx > 0 ? 0.76 : 0.64);
      arm(-side, sx, sy);
      ctx.beginPath(); ctx.moveTo(sx - q * 0.8, sy - q * 0.9); ctx.lineTo(sx + q * 0.8, sy - q * 0.9); ctx.quadraticCurveTo(sx + q * 0.9, sy + q * 0.4, sx, sy + q * 1.15); ctx.quadraticCurveTo(sx - q * 0.9, sy + q * 0.4, sx - q * 0.8, sy - q * 0.9); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#5b7ea3'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#6fb6e2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy - q * 0.6); ctx.lineTo(sx, sy + q * 0.6); ctx.moveTo(sx - q * 0.45, sy - q * 0.25); ctx.lineTo(sx + q * 0.45, sy + q * 0.3); ctx.moveTo(sx + q * 0.45, sy - q * 0.25); ctx.lineTo(sx - q * 0.45, sy + q * 0.3); ctx.stroke(); // śnieżynka
    };
    var weapon = function () {
      var a, c, s, hx, hy, gx, gy;
      if (ty === 'penguin') { // miecz w jednej łapce, z boku tułowia
        a = e.mode === 'wind' ? f - 1.7 : (e.mode === 'strike' ? f - 1.7 + 3.4 * (1 - e.modeT / 0.18) : f + 0.95);
        c = Math.cos(a); s = Math.sin(a); hx = x + side * r * 0.95 + c * r * 0.3; hy = by + r * 0.2 + s * r * 0.35;
        arm(side, hx, hy); drawBlade(hx, hy, a, 3, 27, 4.5, '#7f9ab4', '#ffffff', 0, 'small'); paw(hx, hy);
      } else if (ty === 'lemming') { // kostur z kryształem lodu
        var sw = e.mode === 'wind', px = x + side * r * 1.15, py = by + r * 0.25, top = py - r * 2 - (sw ? 4 : 0);
        arm(-side, x - side * r * 0.75, by + r * 0.6); paw(x - side * r * 0.75, by + r * 0.6); arm(side, px, py);
        ctx.strokeStyle = '#4a321c'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(px, py + r * 0.8); ctx.lineTo(px, top + 6); ctx.stroke();
        if (sw) circle(px, top, 9 + (1 - e.modeT / 0.75) * 7, 'rgba(160,230,255,0.45)');
        ctx.beginPath(); ctx.moveTo(px, top - 9); ctx.lineTo(px + 5, top); ctx.lineTo(px, top + 8); ctx.lineTo(px - 5, top); ctx.closePath(); ctx.fillStyle = '#bff0ff'; ctx.fill(); ctx.strokeStyle = '#2f7fb5'; ctx.lineWidth = 1.5; ctx.stroke();
        paw(px, py);
      } else { // broń dwuręczna: obie łapki na rękojeści, jedna za drugą, przed brzuchem
        var bear = ty === 'polarbear';
        a = !bear ? crocWeaponAngle(e) : (e.mode === 'wind' ? f - 2.1 : (e.mode === 'slam' ? f : f + 0.75));
        c = Math.cos(a); s = Math.sin(a); hx = x + c * r * 0.62; hy = by + r * 0.32 + s * r * 0.42;
        gx = hx - c * (bear ? 11 : 8); gy = hy - s * (bear ? 11 : 8);
        if (!bear && e.mode === 'strike') { ctx.fillStyle = 'rgba(210,240,255,0.35)'; ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, HALB_REACH, f - HALB_ARC / 2, a, false); ctx.closePath(); ctx.fill(); }
        if (bear) {
          var tx = hx + c * (r * 0.4 + 22), tyy = hy + s * (r * 0.4 + 22), bx = gx - c * 6, bY = gy - s * 6;
          ctx.lineCap = 'round'; ctx.strokeStyle = '#2f2015'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(bx, bY); ctx.lineTo(tx, tyy); ctx.stroke(); ctx.strokeStyle = '#8a5f38'; ctx.lineWidth = 4; ctx.stroke(); ctx.lineCap = 'butt';
          ctx.save(); ctx.translate(tx, tyy); ctx.rotate(a); ctx.fillStyle = steel; ctx.strokeStyle = steelD; ctx.lineWidth = 2.2; ctx.fillRect(-9, -16, 18, 32); ctx.strokeRect(-9, -16, 18, 32); ctx.fillStyle = '#6fb6e2'; ctx.fillRect(-9, -4, 18, 8); ctx.restore();
        } else drawBlade(hx, hy, a, 4, HALB_REACH - r * 0.62 - 6, 8, '#38506b', '#c4d9e8', 0, 'big');
        var ns = Math.abs(c) < 0.2 ? side : (c >= 0 ? 1 : -1); // bark po stronie broni trzyma bliżej ostrza
        arm(-ns, gx, gy); arm(ns, hx, hy); paw(gx, gy); paw(hx, hy);
        if (bear) pads();
      }
    };
    var backArms = function () { // od tyłu widać barki i łokcie, przedramiona są przed tułowiem
      for (var q = -1; q <= 1; q += 2) {
        ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + q * r * 0.76, by - r * 0.2); ctx.quadraticCurveTo(x + q * r * 1.12, by + r * 0.05, x + q * r * 1.02, by + r * 0.38);
        ctx.strokeStyle = ad; ctx.lineWidth = aw + 2.8; ctx.stroke(); ctx.strokeStyle = ac; ctx.lineWidth = aw; ctx.stroke(); ctx.lineCap = 'butt';
      }
      if (ty === 'polarbear') pads();
    };
    if (away) { weapon(); if (ty === 'penguin') shield(); }
    var st = Math.sin(e.t * 9) * 2.5;
    ctx.fillStyle = ty === 'penguin' ? '#f29a2a' : C.d; ellipsePath(x - r * 0.42, by + r - 1 + st, r * 0.32, r * 0.2); ctx.fill(); ellipsePath(x + r * 0.42, by + r - 1 - st, r * 0.32, r * 0.2); ctx.fill();
    if (ty === 'lemming') { // błękitna szata maga
      ctx.beginPath(); ctx.moveTo(x - r * 0.5, by - r * 0.4); ctx.quadraticCurveTo(x - r * 1.1, by + r * 0.6, x - r * 0.95, by + r); ctx.quadraticCurveTo(x, by + r * 1.2, x + r * 0.95, by + r); ctx.quadraticCurveTo(x + r * 1.1, by + r * 0.6, x + r * 0.5, by - r * 0.4); ctx.closePath();
      ctx.fillStyle = fl ? '#fff' : '#4f7fb8'; ctx.fill(); ctx.strokeStyle = '#22406a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#dff4ff'; ctx.fillRect(x - r * 0.85, by + r * 0.75, r * 1.7, 3);
    } else {
      ellipsePath(x, by + 2, r * 0.92, r * 1.02); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = C.d; ctx.lineWidth = 2; ctx.stroke();
      if (ty === 'polarbear') { // pancerz: napierśnik, pas i naramienniki
        ellipsePath(x + fx * 2, by + 1, r * 0.72, r * 0.78); ctx.fillStyle = steel; ctx.fill(); ctx.strokeStyle = steelD; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#d7e4ee'; ellipsePath(x - r * 0.25, by - r * 0.25, r * 0.16, r * 0.3); ctx.fill(); ctx.fillStyle = '#3b6d9c'; ctx.fillRect(x - r * 0.75, by + r * 0.4, r * 1.5, r * 0.2);
      } else if (!away) { ellipsePath(x + fx * 2, by + r * 0.2, r * 0.6, r * 0.74); ctx.fillStyle = C.belly; ctx.fill(); }
      if (ty === 'reindeer') { ctx.fillStyle = fl ? '#fff' : '#355a86'; ctx.beginPath(); ctx.moveTo(x - r * 0.85, by - r * 0.35); ctx.lineTo(x + r * 0.85, by - r * 0.35); ctx.lineTo(x + r * 0.55, by + r * 0.55); ctx.lineTo(x - r * 0.55, by + r * 0.55); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#1a3354'; ctx.stroke(); ctx.fillStyle = '#e9f2f8'; ctx.fillRect(x - r * 0.62, by + r * 0.28, r * 1.24, 4); }
    }
    if (away) backArms(); else { if (ty === 'penguin') shield(); weapon(); }
    // głowa
    var hr = r * (ty === 'polarbear' ? 0.62 : 0.68), hx = x + fx * 3, hy = by - r * (ty === 'lemming' ? 0.7 : 0.92) + fy * 2, ox = fx * hr * 0.35;
    if (ty === 'reindeer') for (k = -1; k <= 1; k += 2) { // poroże
      ctx.lineCap = 'round'; for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? '#e2cfae' : '#5a4328'; ctx.lineWidth = pass ? 2.6 : 5; ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.4, hy - hr * 0.7); ctx.quadraticCurveTo(hx + k * hr * 1.5, hy - hr * 1.3, hx + k * hr * 1.1, hy - hr * 2.4);
        ctx.moveTo(hx + k * hr * 1.12, hy - hr * 1.35); ctx.lineTo(hx + k * hr * 1.8, hy - hr * 1.8); ctx.moveTo(hx + k * hr * 1.2, hy - hr * 1.85); ctx.lineTo(hx + k * hr * 0.6, hy - hr * 2.2); ctx.stroke();
      } ctx.lineCap = 'butt';
    }
    for (k = -1; k <= 1; k += 2) if (ty === 'polarbear' || ty === 'lemming') circle(hx + k * hr * 0.78, hy - hr * 0.68, hr * 0.32, fur, C.d, 1.5);
      else if (ty === 'reindeer') { ellipsePath(hx + k * hr * 1.05, hy - hr * 0.3, hr * 0.42, hr * 0.2); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = C.d; ctx.lineWidth = 1.2; ctx.stroke(); }
    circle(hx, hy, hr, fur, C.d, 2);
    if (ty === 'polarbear') { ctx.beginPath(); ctx.arc(hx, hy - 1, hr * 1.05, Math.PI * 1.08, Math.PI * 1.92, false); ctx.closePath(); ctx.fillStyle = steel; ctx.fill(); ctx.strokeStyle = steelD; ctx.lineWidth = 1.8; ctx.stroke(); }
    if (ty === 'lemming') { ctx.beginPath(); ctx.moveTo(hx - hr * 1.05, hy - hr * 0.45); ctx.quadraticCurveTo(hx, hy - hr * 0.95, hx + hr * 1.05, hy - hr * 0.45); ctx.lineTo(hx - fx * 5, hy - hr * 2.3); ctx.closePath(); ctx.fillStyle = fl ? '#fff' : '#3c68a3'; ctx.fill(); ctx.strokeStyle = '#22406a'; ctx.lineWidth = 1.6; ctx.stroke(); circle(hx - fx * 5, hy - hr * 2.3, 2.6, '#ffffff'); }
    if (!away) {
      if (ty === 'penguin') for (k = -1; k <= 1; k += 2) circle(hx + ox + k * hr * 0.34, hy + hr * 0.08, hr * 0.46, C.belly);
      if (ty === 'polarbear' || ty === 'reindeer') { ellipsePath(hx + ox * 1.4, hy + hr * 0.4, hr * 0.5, hr * 0.38); ctx.fillStyle = ty === 'reindeer' ? '#c9ab8c' : '#ffffff'; ctx.fill(); ctx.strokeStyle = C.d; ctx.lineWidth = 1.2; ctx.stroke(); circle(hx + ox * 1.7, hy + hr * 0.25, hr * 0.2, '#1a1a22'); }
      if (ty === 'lemming') { circle(hx + ox, hy + hr * 0.35, hr * 0.42, C.belly); circle(hx + ox * 1.2, hy + hr * 0.2, hr * 0.15, '#3a2010'); ctx.fillStyle = '#fff'; ctx.fillRect(hx + ox - 2, hy + hr * 0.45, 4, 4); }
      for (k = -1; k <= 1; k += 2) {
        circle(hx + ox + k * hr * 0.36, hy - hr * 0.08, hr * 0.16, '#141420'); circle(hx + ox + k * hr * 0.36 - 0.8, hy - hr * 0.14, 0.9, '#fff');
        ctx.strokeStyle = ty === 'penguin' ? '#111a2a' : C.d; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(hx + ox + k * hr * 0.62, hy - hr * 0.42); ctx.lineTo(hx + ox + k * hr * 0.16, hy - hr * 0.24); ctx.stroke();
      }
      if (ty === 'penguin') { ctx.beginPath(); ctx.moveTo(hx + ox - 4, hy + hr * 0.15); ctx.lineTo(hx + ox + 4, hy + hr * 0.15); ctx.lineTo(hx + ox * 2.2, hy + hr * 0.62); ctx.closePath(); ctx.fillStyle = '#f29a2a'; ctx.fill(); ctx.strokeStyle = '#8a4a08'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    if (e.mode === 'wind') text('!', e.x, hy - hr * (ty === 'reindeer' || ty === 'lemming' ? 3 : 1.8), 18, '#ff4040');
    ctx.globalAlpha = 1;
    enemyHpBar(e, e.x, e.y + r + 2);
  }

  // Lodowy Smok: błękitne łuski, błoniaste skrzydła, lodowe rogi i kolce. W locie (air) wisi wysoko nad cieniem.
  // ---------------------------------------------------------------------------
  // Sawanna: akacje, burza z tornadem, Pościg (jeźdźcy i Wiwerna)
  // ---------------------------------------------------------------------------
  function grassTuft(b, x, y, k, col) { b.strokeStyle = col; b.lineWidth = 1.6; for (var j = -2; j <= 2; j++) { b.beginPath(); b.moveTo(x + j, y); b.quadraticCurveTo(x + j * 1.6, y - k * 0.6, x + j * 3.2, y - k + Math.abs(j) * 1.5); b.stroke(); } }
  function paintSavannaDeco(b, rx0, ry0, sr) {
    var i, x, y, C = ['rgba(150,118,44,0.75)', 'rgba(222,196,110,0.8)', 'rgba(118,122,50,0.65)'];
    for (i = 0; i < 9; i++) { x = rx0(); y = ry0(); b.save(); b.translate(x, y); b.scale(40 + sr() * 45, 14 + sr() * 14); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = sr() < 0.5 ? 'rgba(150,110,60,0.25)' : 'rgba(150,160,70,0.28)'; b.fill(); }
    for (i = 0; i < 190; i++) grassTuft(b, rx0(), ry0(), 7 + sr() * 7, C[Math.floor(sr() * 3)]);
  }
  function paintChaseBg(b, L, sr) { // lewa krawędź pasuje do prawej, więc tło przesuwa się w kółko
    var Y0 = ARENA.y0, G = L.ground, T = 32, i, k, x, y, C = ['rgba(150,118,44,0.75)', 'rgba(222,196,110,0.85)', 'rgba(118,122,50,0.65)'];
    function dup(fn) { for (var o = -W; o <= W; o += W) fn(o); }
    b.fillStyle = '#5a5a28'; b.fillRect(0, 0, W, H);
    for (y = Y0; y < H; y += T) for (x = 0; x < W; x += T) {
      var v = Math.floor(sr() * 7) + (((x + y - Y0) / T) % 2 === 0 ? 3 : -3);
      b.fillStyle = 'rgb(' + (G[0] + v) + ',' + (G[1] + v) + ',' + (G[2] + v) + ')'; b.fillRect(x, y, T, T);
    }
    for (i = 0; i < 16; i++) { // plamy ubitej ziemi, wydłużone pędem
      x = sr() * W; y = Y0 + 20 + sr() * (H - Y0 - 50); var ew = 50 + sr() * 80, eh = 6 + sr() * 10, ec = sr() < 0.5 ? 'rgba(140,100,55,0.28)' : 'rgba(230,205,130,0.35)';
      dup(function (o) { b.save(); b.translate(x + o, y); b.scale(ew, eh); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = ec; b.fill(); });
    }
    for (i = 0; i < 190; i++) { x = sr() * W; y = Y0 + 8 + sr() * (H - Y0 - 30); k = 7 + sr() * 7; var gc = C[Math.floor(sr() * 3)]; dup(function (o) { grassTuft(b, x + o, y, k, gc); }); }
    for (k = 0; k < 2; k++) for (x = 0; x < W; x += 30) { // zarośla u góry i u dołu
      var bx = x + sr() * 12, by = k ? H - 4 + sr() * 6 : Y0 - 12 + sr() * 7, br = 17 + sr() * 8;
      dup(function (o) {
        b.fillStyle = '#4c4d20'; b.beginPath(); b.arc(bx + o, by, br, 0, Math.PI * 2); b.fill();
        b.fillStyle = '#77782f'; b.beginPath(); b.arc(bx + o - br * 0.25, by - br * 0.25, br * 0.7, 0, Math.PI * 2); b.fill();
        b.fillStyle = '#9a9640'; b.beginPath(); b.arc(bx + o - br * 0.4, by - br * 0.4, br * 0.33, 0, Math.PI * 2); b.fill();
      });
    }
  }
  function drawAcacia(t) { // płaska, szeroka korona
    var x = t.x, y = t.y, w = t.r + 22 + t.v * 7, top = y - 48 - t.v * 6, k;
    shadow(x, y + 5, t.r + 12);
    ctx.strokeStyle = '#4a2f18'; ctx.lineCap = 'round'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.quadraticCurveTo(x - 3, y - 18, x + 1, y - 26); ctx.stroke();
    ctx.lineWidth = 5; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + k * w * 0.5, top + 5); ctx.stroke(); }
    ctx.strokeStyle = '#8a5f36'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 1, y + 1); ctx.quadraticCurveTo(x - 4, y - 18, x, y - 25); ctx.stroke(); ctx.lineCap = 'butt';
    ellipsePath(x, top + 3, w, 13); ctx.fillStyle = '#5d6a24'; ctx.fill(); ctx.strokeStyle = '#363f12'; ctx.lineWidth = 2; ctx.stroke();
    for (k = -1; k <= 1; k++) { ellipsePath(x + k * w * 0.5, top - 3 - (k ? 0 : 5), w * 0.44, 9); ctx.fillStyle = '#7d8a30'; ctx.fill(); }
    ellipsePath(x - w * 0.25, top - 9, w * 0.3, 4); ctx.fillStyle = '#a3ab48'; ctx.fill();
  }
  function drawTornado(w) {
    var i, n = 13, x = w.x, y = w.y + 10;
    ellipsePath(x, y, 46, 15); ctx.fillStyle = 'rgba(90,70,40,0.35)'; ctx.fill();
    for (i = 0; i < n; i++) { // lej: wąski u dołu, szeroki u góry
      var q = i / (n - 1), rw = 15 + q * q * 62 + q * 14, cx = x + Math.sin(time * 5 - i * 0.55) * (4 + q * 11), cy = y - 5 - i * 14;
      ellipsePath(cx, cy, rw, rw * 0.26 + 4); ctx.fillStyle = i % 2 ? 'rgba(112,116,128,0.62)' : 'rgba(158,158,160,0.6)'; ctx.fill();
      ctx.strokeStyle = 'rgba(235,232,220,0.75)'; ctx.lineWidth = 2; var sa = time * 11 + i * 0.9;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.32); ctx.beginPath(); ctx.arc(0, 0, rw * 0.88, sa, sa + 2.1, false); ctx.restore(); ctx.stroke();
    }
    for (i = 0; i < 13; i++) { // porwane liście, patyki i kamyki
      var da = time * (5 + i % 3) + i * 2.1, dq = (i * 0.37 + time * 0.35) % 1, dr = 26 + dq * 62;
      ctx.save(); ctx.translate(x + Math.cos(da) * dr, y - 8 - dq * 165 + Math.sin(da) * dr * 0.26); ctx.rotate(da * 2);
      ctx.fillStyle = ['#7d8a30', '#6b4423', '#c9b25a', '#77736a'][i % 4]; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
  }
  function renderStorm() { // przyćmione światło, deszcz, piorun w oddali i ostrzeżenie przed tornadem
    var i, w = storm.tw, blow = w ? 1 : 0;
    ctx.fillStyle = 'rgba(38,46,78,' + (0.11 + blow * 0.08) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(205,222,245,0.38)'; ctx.lineWidth = 1.3; ctx.beginPath();
    for (i = 0; i < 70; i++) {
      var rx = (i * 137.5 - time * 210 + 96000) % (W + 60) - 30, ry = (i * 71.3 + time * (520 + i % 5 * 40)) % (H + 40) - 20;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 14);
    }
    ctx.stroke();
    var bt = time % 6.5, bn = Math.floor(time / 6.5);
    if (bt < 0.3) { // piorun na brzegu planszy (bez błysku na cały ekran)
      var lx = 90 + (bn * 263) % (W - 180), ly = 56;
      ctx.strokeStyle = 'rgba(255,250,205,' + (1 - bt / 0.3) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, ly);
      for (i = 1; i < 6; i++) ctx.lineTo(lx + ((bn * 7 + i * 5) % 9 - 4) * 5, ly + i * 13);
      ctx.stroke();
    }
    if (w && w.wait > 0) {
      var left = w.dir > 0, ax = left ? 34 : W - 34, p = Math.abs(Math.sin(time * 8));
      ctx.globalAlpha = 0.55 + 0.45 * p; drawArrow(ax + w.dir * 8 * p, w.y, w.dir, '#ffd34d', '#5a3a00'); ctx.globalAlpha = 1;
      text('UWAGA, TORNADO!', left ? 62 : W - 62, w.y, 22, '#ffe066', left ? 'left' : 'right');
    }
  }
  // Jeździec w Pościgu: koń biegnie w prawo, bohater patrzy, gdzie chce; unik = skok konia
  var RIDE = [['#8a5530', '#4a2a14', '#2e1a0c'], ['#5e3a22', '#2e1a0c', '#1a0f08'], ['#b98a56', '#6b4a28', '#f0e2c0'], ['#3e3a3a', '#1a1717', '#0f0d0d'], ['#f4f0e8', '#a39a8a', '#d8d0c0']];
  function drawRider(o, isKing) {
    var c = RIDE[isKing ? 4 : o.slot % 4], g = chase.dist * 0.065 + (isKing ? 2 : o.slot * 1.3), sp = chase.speed / CHASE_SPEED;
    var jump = isKing ? (o.hopT > 0 ? Math.sin((1 - o.hopT / 0.45) * Math.PI) * 26 : 0) : (o.dashT > 0 ? Math.sin((1 - o.dashT / DASH_TIME) * Math.PI) * 26 : 0);
    var walk = o.walk, bob = Math.abs(Math.sin(g)) * 2.5 * Math.min(1, sp), tilt = o.crashT > 0 ? -0.22 * o.crashT / CRASH_TIME : 0;
    ctx.save(); ctx.translate(o.x, o.y + 14 - jump); ctx.rotate(tilt); ctx.scale(0.86, 0.86);
    drawHorse({ ride: true, x: 0, y: 0, col: c[0], dark: c[1], mane: c[2], blaze: o.slot === 1, ph: isKing ? 2 : o.slot, hurtT: 0, speed: sp, gait: g, cloth: o.col.main });
    ctx.restore();
    ctx.save(); ctx.translate(-2, -34 - jump - bob); o.walk = 0;
    if (isKing) drawKing(o); else { drawPlayer(o); if (o.netT > 0) drawNetOn(o); }
    o.walk = walk; ctx.restore();
  }
  function drawSoulFire(hz) { // zielony ogień Kościanego Smoka: znak na ziemi, potem płomienie z dołu
    var k = 1 - hz.t / hz.max, i, a, hgt;
    if (hz.t > 0) { ellipsePath(hz.x, hz.y + 4, hz.r, hz.r * 0.55); ctx.fillStyle = 'rgba(60,220,100,' + (0.14 + 0.28 * k) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(150,255,170,0.9)'; ctx.lineWidth = 2.5; ctx.stroke(); ellipsePath(hz.x, hz.y + 4, hz.r * k, hz.r * 0.55 * k); ctx.stroke(); return; }
    ctx.globalAlpha = Math.max(0, 1 + hz.t / 0.4);
    for (i = -2; i <= 2; i++) { a = hz.x + i * 11; hgt = 46 - Math.abs(i) * 9 + Math.sin(time * 30 + i) * 5; shape([a - 8, hz.y + 8, a - 3, hz.y - hgt * 0.5, a, hz.y - hgt, a + 4, hz.y - hgt * 0.4, a + 8, hz.y + 8], '#3fd06a', '#12602c', 1.4); shape([a - 4, hz.y + 8, a, hz.y - hgt * 0.55, a + 4, hz.y + 8], '#d8ffd0'); } ctx.globalAlpha = 1;
  }
  function drawFlameHazard(hz) { // kula ognia Wiwerny: krąg ostrzeżenia i spadający ogień
    if (hz.t > 0) {
      var k = 1 - hz.t / hz.max;
      ellipsePath(hz.x, hz.y + 4, hz.r, hz.r * 0.55); ctx.fillStyle = 'rgba(255,70,20,' + (0.12 + 0.25 * k) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,90,40,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
      if (hz.t < 0.6) { var fy = hz.y - hz.t / 0.6 * 300, fx = hz.x - hz.t / 0.6 * 130; circle(fx - 9, fy - 20, 6, 'rgba(255,190,60,0.55)'); circle(fx - 4, fy - 10, 9, 'rgba(255,140,30,0.8)'); circle(fx, fy, 11, '#ff6a1a', '#a02c00', 1.5); circle(fx + 1, fy + 1, 5.5, '#ffe89a'); }
    } else { ctx.globalAlpha = Math.max(0, 1 + hz.t / 0.4); flame(hz.x - 13, hz.y + 6, 24); flame(hz.x + 12, hz.y + 8, 22); flame(hz.x, hz.y + 12, 32); ctx.globalAlpha = 1; }
  }
  function drawWyvernWarn(e, pulse) { // pas nurkowania, krąg lądowania, zasięg paszczy
    var a = 'rgba(255,40,40,' + (0.12 + 0.15 * pulse) + ')', b = 'rgba(255,60,60,0.8)';
    if (e.mode === 'wind') {
      var an = Math.atan2(e.ly - e.y, e.lx - e.x), len = Math.sqrt(dist2(e.x, e.y, e.lx, e.ly)) + 110;
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(an); ctx.fillStyle = a; ctx.fillRect(0, -WYV_LANE, len, WYV_LANE * 2); ctx.strokeStyle = b; ctx.lineWidth = 2.5; ctx.strokeRect(0, -WYV_LANE, len, WYV_LANE * 2); ctx.restore();
    } else if (e.mode === 'land') { ellipsePath(e.lx, e.ly + 8, WYV_LAND_R, WYV_LAND_R * 0.72); ctx.fillStyle = a; ctx.fill(); ctx.strokeStyle = b; ctx.lineWidth = 2.5; ctx.stroke(); }
    else if (e.mode === 'rest' && e.biteT > 0) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, WYV_BITE, e.biteA - WYV_ARC / 2, e.biteA + WYV_ARC / 2, false); ctx.closePath(); ctx.fillStyle = a; ctx.fill(); ctx.strokeStyle = b; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
  function drawWyvern(e) { // widziana z boku: dwie nogi, wielkie skrzydła, ogon z grotem
    var r = e.r, fl = e.flash > 0, z = e.z || 0, up = z > 6, d = Math.cos(e.face) < -0.1 ? -1 : 1, i;
    var skin = fl ? '#fff' : '#c2553c', dark = '#5a1c14', belly = fl ? '#fff' : '#f0c489', wingC = fl ? '#fff' : '#e08a3c', wingD = fl ? '#fff' : '#b8662a';
    var rest = e.mode === 'rest', bite = rest && e.biteT > 0, snap = e.snapT > 0, run = chase ? chase.dist * 0.07 : 0;
    var flap = up ? Math.sin(e.t * (e.mode === 'dive' ? 3 : 9)) : 0, bob = up ? flap * -5 : Math.abs(Math.sin(run)) * 3;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    if (!e.badge) shadow(e.x, e.y + r * 0.75, r * (1.3 - z / 220));
    ctx.save(); ctx.translate(e.x, e.y - z - bob); ctx.scale(d, 1);
    if (e.mode === 'dive') ctx.rotate(0.28);
    ctx.lineJoin = 'round';
    function wing(far) {
      ctx.save(); ctx.translate(far ? r * 0.12 : -r * 0.1, -r * 0.42); ctx.fillStyle = far ? wingD : wingC; ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(r * 0.3, 0);
      if (up) { // rozłożone: machają
        var ty = -r * (0.35 + flap * 1.25), ex = -r * (1.15 + (far ? -0.25 : 0)), my = ty * 0.75 - r * 0.45;
        ctx.lineTo(-r * 0.05, my); ctx.lineTo(ex - r * 0.75, ty);
        ctx.quadraticCurveTo(ex - r * 0.25, ty * 0.6 + r * 0.05, ex - r * 0.1, ty * 0.4 + r * 0.55); ctx.quadraticCurveTo(ex + r * 0.35, ty * 0.25 + r * 0.2, -r * 0.6, r * 0.45); ctx.quadraticCurveTo(-r * 0.35, r * 0.15, r * 0.3, 0);
        ctx.fill(); ctx.stroke(); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-r * 0.05, my); ctx.lineTo(ex - r * 0.1, ty * 0.4 + r * 0.55); ctx.moveTo(-r * 0.05, my); ctx.lineTo(-r * 0.6, r * 0.45); ctx.stroke();
      } else { // złożone na grzbiecie
        ctx.lineTo(-r * 0.15, -r * (far ? 0.72 : 0.6)); ctx.lineTo(-r * 1.35, -r * 0.12); ctx.quadraticCurveTo(-r * 0.95, 0, -r * 0.95, r * 0.28); ctx.quadraticCurveTo(-r * 0.6, r * 0.1, -r * 0.42, r * 0.42); ctx.quadraticCurveTo(-r * 0.1, r * 0.1, r * 0.3, 0);
        ctx.fill(); ctx.stroke(); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-r * 0.15, -r * 0.6); ctx.lineTo(-r * 0.95, r * 0.28); ctx.moveTo(-r * 0.15, -r * 0.6); ctx.lineTo(-r * 0.42, r * 0.42); ctx.stroke();
      }
      ctx.restore();
    }
    function leg(far) {
      var sw = up ? -0.7 : Math.sin(run + (far ? Math.PI : 0)) * 0.6, lx = far ? r * 0.2 : -r * 0.12, kx = lx + Math.sin(sw) * r * 0.35, ky = r * 0.42, fx = kx + Math.sin(sw - 0.4) * r * 0.35 + (up ? -4 : 0), fy = up ? r * 0.7 : r * 0.78 - Math.max(0, Math.cos(run + (far ? Math.PI : 0))) * 5;
      ctx.lineCap = 'round'; ctx.strokeStyle = dark; ctx.lineWidth = r * 0.36; ctx.beginPath(); ctx.moveTo(lx, r * 0.1); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = far ? '#96402c' : skin; ctx.lineWidth = r * 0.25; ctx.stroke();
      ctx.strokeStyle = '#f6ead0'; ctx.lineWidth = 3.5; for (i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(fx + 2, fy + 1); ctx.lineTo(fx + 6 + i * 5, fy + 6); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
    wing(true); leg(true);
    var sway = Math.sin(e.t * 3) * r * 0.22, tx = -r * 2.15, tY = -r * 0.25 + sway; // ogon
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.35); ctx.quadraticCurveTo(-r * 1.3, r * 0.05, tx, tY); ctx.quadraticCurveTo(-r * 1.2, r * 0.45, -r * 0.35, r * 0.35); ctx.closePath(); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + 5, tY - 9); ctx.lineTo(tx - 17, tY - 2); ctx.lineTo(tx + 5, tY + 9); ctx.closePath(); ctx.fillStyle = wingC; ctx.fill(); ctx.stroke();
    ellipsePath(0, 0, r * 0.82, r * 0.54); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.stroke(); // tułów
    ellipsePath(r * 0.12, r * 0.2, r * 0.58, r * 0.29); ctx.fillStyle = belly; ctx.fill();
    var reach = snap ? r * 0.35 : (bite ? -r * 0.15 : 0), pant = rest && !bite && !snap ? Math.sin(e.t * 9) * 2.5 : 0;
    var hx = r * 1.22 + reach, hy = -r * (rest ? 0.72 : 0.92) + pant + (snap ? r * 0.3 : 0); // szyja i głowa
    ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.42); ctx.quadraticCurveTo(r * 0.75, -r * 0.5, hx - r * 0.35, hy - r * 0.12); ctx.lineTo(hx - r * 0.05, hy + r * 0.25); ctx.quadraticCurveTo(r * 0.95, r * 0.05, r * 0.68, r * 0.2); ctx.closePath(); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.stroke();
    for (i = 0; i < 4; i++) { var sx = r * (0.42 - i * 0.3), sy = -r * (0.46 + (i === 0 ? 0.03 : 0.04) - i * 0.015); ctx.beginPath(); ctx.moveTo(sx - 6, sy + 3); ctx.lineTo(sx - 5, sy - 11); ctx.lineTo(sx + 5, sy + 2); ctx.closePath(); ctx.fillStyle = wingC; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); } // kolce na grzbiecie
    ctx.save(); ctx.translate(hx, hy);
    var open = bite || snap || e.mode === 'dive' || rest ? 1 : (e.mode === 'wind' ? 0.8 : 0.15);
    ctx.lineWidth = 2; ctx.strokeStyle = dark;
    ctx.save(); ctx.rotate(open * 0.42); ctx.beginPath(); ctx.moveTo(-r * 0.12, r * 0.08); ctx.lineTo(r * 0.68, r * 0.12); ctx.quadraticCurveTo(r * 0.5, r * 0.32, -r * 0.1, r * 0.3); ctx.closePath(); ctx.fillStyle = belly; ctx.fill(); ctx.stroke(); // żuchwa
    if (rest && !bite && !snap) { ctx.fillStyle = '#e8607a'; ellipsePath(r * 0.52, r * 0.2, r * 0.2, r * 0.09); ctx.fill(); ctx.stroke(); } // zdyszany język
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(-r * 0.22, -r * 0.3); ctx.quadraticCurveTo(-r * 0.85, -r * 0.62, -r * 0.98, -r * 0.3); ctx.quadraticCurveTo(-r * 0.6, -r * 0.3, -r * 0.32, -r * 0.02); ctx.closePath(); ctx.fillStyle = '#f6ead0'; ctx.fill(); ctx.stroke(); // róg
    ctx.beginPath(); ctx.moveTo(-r * 0.36, r * 0.16); ctx.quadraticCurveTo(-r * 0.5, -r * 0.34, -r * 0.02, -r * 0.36); ctx.quadraticCurveTo(r * 0.34, -r * 0.32, r * 0.74, -r * 0.1); ctx.quadraticCurveTo(r * 0.82, r * 0.06, r * 0.7, r * 0.12); ctx.lineTo(-r * 0.05, r * 0.14); ctx.closePath(); ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(r * (0.3 + i * 0.14), r * 0.12); ctx.lineTo(r * (0.35 + i * 0.14), r * 0.27); ctx.lineTo(r * (0.41 + i * 0.14), r * 0.12); ctx.closePath(); ctx.fill(); }
    circle(r * 0.64, -r * 0.05, 1.8, dark);
    ellipsePath(r * 0.1, -r * 0.13, r * 0.14, r * (rest && !bite ? 0.08 : 0.13)); ctx.fillStyle = '#ffe86a'; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = '#1c0d08'; ctx.fillRect(r * 0.11, -r * 0.2, 2.4, r * 0.14);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * 0.06, -r * 0.33); ctx.lineTo(r * 0.28, -r * 0.2); ctx.stroke(); // groźna brew
    if (rest && !bite) for (i = 0; i < 2; i++) { var sq = (e.t * 1.6 + i * 0.5) % 1; circle(-r * 0.25 - sq * 12, -r * 0.5 - sq * 14 + i * 5, 3, 'rgba(120,200,245,' + (1 - sq) + ')'); } // krople potu
    ctx.restore();
    leg(false); wing(false);
    ctx.restore(); ctx.lineJoin = 'miter'; ctx.globalAlpha = 1;
  }
  function drawIceDragon(e) {
    var r = e.r, fl = e.flash > 0, x = e.x, f = e.face, fx = Math.cos(f), fy = Math.sin(f), away = fy < -0.45, k, i;
    var air = e.mode === 'fly', q = air ? clamp(1 - e.modeT / FLY_TIME, 0, 1) : 0, z = Math.sin(q * Math.PI) * 105;
    var skin = fl ? '#fff' : '#7cc6ea', dark = '#1f4a72', lite = fl ? '#fff' : '#c4ebfb', ice = '#eafaff';
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    if (!e.badge) shadow(x, e.y + r * 0.75, r * (1.25 - z / 260));
    var y = e.y - z - (air ? 0 : Math.abs(Math.sin(e.t * 4)) * 2);
    if (e.mode === 'wind') x += Math.sin(time * 45) * 1.6;
    var flap = air ? Math.sin(time * 15) * 0.75 : (e.mode === 'wind' && e.atk === 'fly' ? -0.7 : 0.35 + Math.sin(e.t * 2.4) * 0.12);
    var wing = function (s) {
      var span = r * (air ? 2.5 : 1.75), bx = x + s * r * 0.45, bY = y - r * 0.35, tx = x + s * span, tY = bY - r * (air ? 0.5 : 0.75) + flap * r * 0.9, mx = x + s * span * 0.6, mY = bY - r * 1.05 + flap * r * 0.35;
      ctx.beginPath(); ctx.moveTo(bx, bY); ctx.lineTo(mx, mY); ctx.lineTo(tx, tY);
      ctx.quadraticCurveTo(x + s * span * 0.82, tY + r * 0.25, x + s * span * 0.76, tY + r * 0.85); ctx.quadraticCurveTo(x + s * span * 0.58, tY + r * 0.4, x + s * span * 0.46, bY + r * 0.8); ctx.quadraticCurveTo(x + s * span * 0.35, bY + r * 0.35, bx, bY + r * 0.6); ctx.closePath();
      ctx.fillStyle = fl ? '#fff' : 'rgba(150,215,245,0.93)'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(31,74,114,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx, mY); ctx.lineTo(x + s * span * 0.76, tY + r * 0.85); ctx.moveTo(mx, mY); ctx.lineTo(x + s * span * 0.46, bY + r * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx - 3, mY + 2); ctx.lineTo(mx + s * 4, mY - 13); ctx.lineTo(mx + 4, mY + 2); ctx.closePath(); ctx.fillStyle = ice; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.2; ctx.stroke();
    };
    var tail = function () { // ogon z lodowymi kolcami
      var a = Math.atan2(-fy, -fx) + Math.sin(e.t * 2.6) * 0.3, px = x - fx * r * 0.6, py = y + r * 0.4 - fy * r * 0.3;
      for (i = 0; i < 9; i++) { var d = i * r * 0.17, aa = a + i * 0.07, sx = px + Math.cos(aa) * d, sy = py + Math.sin(aa) * d * 0.75, sr2 = r * (0.42 - i * 0.036); circle(sx, sy, sr2, skin, dark, 2); if (i % 2) { ctx.beginPath(); ctx.moveTo(sx - 4, sy - sr2 * 0.7); ctx.lineTo(sx, sy - sr2 - 9); ctx.lineTo(sx + 4, sy - sr2 * 0.7); ctx.closePath(); ctx.fillStyle = ice; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1; ctx.stroke(); } }
    };
    if (!away) tail();
    wing(-1); wing(1);
    for (k = -1; k <= 1; k += 2) { // łapy z pazurami
      var lx = x + k * r * 0.55, ly = y + r * 0.82 + (air ? 6 : Math.sin(e.t * 7) * k * 2);
      ellipsePath(lx, ly, r * 0.3, r * 0.2); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
      for (i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(lx + i * 6 - 2.5, ly + r * 0.12); ctx.lineTo(lx + i * 6, ly + r * 0.32); ctx.lineTo(lx + i * 6 + 2.5, ly + r * 0.12); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); }
    }
    ellipsePath(x, y + 2, r * 0.82, r * 0.88); ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.stroke();
    if (!away) { // jasny brzuch w łuskach
      ellipsePath(x + fx * 4, y + r * 0.2, r * 0.5, r * 0.62); ctx.fillStyle = lite; ctx.fill(); ctx.strokeStyle = 'rgba(60,120,165,0.6)'; ctx.lineWidth = 1.5;
      for (i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + fx * 4 - r * 0.4, y - r * 0.1 + i * r * 0.2); ctx.quadraticCurveTo(x + fx * 4, y + i * r * 0.2, x + fx * 4 + r * 0.4, y - r * 0.1 + i * r * 0.2); ctx.stroke(); }
    } else for (i = 0; i < 4; i++) { var ky = y - r * 0.45 + i * r * 0.32; ctx.beginPath(); ctx.moveTo(x - 6, ky + 8); ctx.lineTo(x, ky - 11); ctx.lineTo(x + 6, ky + 8); ctx.closePath(); ctx.fillStyle = ice; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.stroke(); }
    // głowa na szyi
    var hx = x + fx * r * 0.55, hy = y - r * 0.95 + fy * r * 0.22, hr = r * 0.5, ox = fx * hr * 0.5;
    ctx.lineCap = 'round'; ctx.strokeStyle = dark; ctx.lineWidth = r * 0.58; ctx.beginPath(); ctx.moveTo(x + fx * r * 0.2, y - r * 0.4); ctx.lineTo(hx, hy + hr * 0.3); ctx.stroke(); ctx.strokeStyle = skin; ctx.lineWidth = r * 0.48; ctx.stroke(); ctx.lineCap = 'butt';
    for (k = -1; k <= 1; k += 2) { // lodowe rogi i uszy-płetwy
      ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.25, hy - hr * 0.75); ctx.quadraticCurveTo(hx + k * hr * 0.7, hy - hr * 1.6, hx + k * hr * 1.35, hy - hr * 2); ctx.quadraticCurveTo(hx + k * hr * 1.2, hy - hr * 1.1, hx + k * hr * 0.75, hy - hr * 0.45); ctx.closePath(); ctx.fillStyle = ice; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + k * hr * 0.8, hy - hr * 0.35); ctx.lineTo(hx + k * hr * 1.65, hy - hr * 0.3); ctx.lineTo(hx + k * hr * 1.2, hy); ctx.lineTo(hx + k * hr * 1.45, hy + hr * 0.4); ctx.lineTo(hx + k * hr * 0.75, hy + hr * 0.3); ctx.closePath(); ctx.fillStyle = '#4f9fcf'; ctx.fill(); ctx.stroke();
    }
    circle(hx, hy, hr, skin, dark, 2.5);
    if (!away) {
      var open = e.mode === 'breath' || (e.mode === 'wind' && e.atk !== 'fly'), mx2 = hx + ox * 1.3, my2 = hy + hr * 0.45;
      if (open) { ellipsePath(mx2, my2 + hr * 0.35, hr * 0.5, hr * 0.42); ctx.fillStyle = '#17324f'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke(); circle(mx2, my2 + hr * 0.38, hr * 0.26, 'rgba(200,245,255,' + (0.6 + 0.4 * Math.sin(time * 20)) + ')'); }
      ellipsePath(mx2, my2, hr * 0.68, hr * 0.42); ctx.fillStyle = lite; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(mx2 + k * hr * 0.4 - 3, my2 + hr * 0.28); ctx.lineTo(mx2 + k * hr * 0.4, my2 + hr * 0.72); ctx.lineTo(mx2 + k * hr * 0.4 + 3, my2 + hr * 0.28); ctx.closePath(); ctx.fill(); circle(mx2 + k * hr * 0.22, my2 - hr * 0.12, 1.8, dark); ctx.fillStyle = '#fff'; }
      for (k = -1; k <= 1; k += 2) { // świecące oczy
        var ex = hx + ox * 0.7 + k * hr * 0.45, ey = hy - hr * 0.2;
        ellipsePath(ex, ey, hr * 0.24, hr * 0.2); ctx.fillStyle = '#fff6a8'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#10202f'; ctx.fillRect(ex - 1.2, ey - hr * 0.17, 2.4, hr * 0.34);
        ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex + k * hr * 0.3, ey - hr * 0.36); ctx.lineTo(ex - k * hr * 0.25, ey - hr * 0.16); ctx.stroke();
      }
    }
    if (away) tail();
    ctx.globalAlpha = 1;
  }
  function drawDragonWarn(e, pulse) { // stożek oddechu; w locie krąg w miejscu lądowania
    if ((e.mode === 'wind' && e.atk === 'breath') || e.mode === 'breath') {
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, BREATH_REACH, e.face - BREATH_ARC / 2, e.face + BREATH_ARC / 2, false); ctx.closePath();
      if (e.mode === 'breath') { ctx.fillStyle = 'rgba(190,240,255,' + (0.45 + 0.15 * pulse) + ')'; ctx.fill(); }
      else { ctx.fillStyle = 'rgba(255,40,40,' + (0.1 + 0.14 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.75)'; ctx.lineWidth = 2.5; ctx.stroke(); }
    } else if (e.mode === 'fly') {
      ellipsePath(e.lx, e.ly + 6, 88, 60); ctx.fillStyle = 'rgba(255,40,40,' + (0.12 + 0.14 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  function drawIcicle(hz) { // sopel spada z nieba w zaznaczone miejsce
    var k = clamp(1 - hz.t / hz.max, 0, 1), up = Math.max(0, hz.t / hz.max) * 280, a = hz.t < 0 ? Math.max(0, 1 + hz.t / 0.4) : 1;
    ctx.globalAlpha = a;
    ellipsePath(hz.x, hz.y + 4, hz.r * (0.4 + 0.6 * k), hz.r * 0.5 * (0.4 + 0.6 * k)); ctx.fillStyle = 'rgba(30,80,140,' + (0.15 + 0.3 * k) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,80,80,' + (0.4 + 0.5 * k) + ')'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hz.x, hz.y + 6 - up); ctx.lineTo(hz.x - 10, hz.y - 40 - up); ctx.lineTo(hz.x + 10, hz.y - 40 - up); ctx.closePath(); ctx.fillStyle = '#c9f0ff'; ctx.fill(); ctx.strokeStyle = '#2f7fb5'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(hz.x - 4, hz.y - 35 - up); ctx.lineTo(hz.x - 1, hz.y - 10 - up); ctx.stroke(); ctx.globalAlpha = 1;
  }
  function drawIceSpike(o) { // lodowy stalagmit: trzy kryształy
    shadow(o.x, o.y + o.r * 0.5, o.r + 6);
    var S = [[-0.62, 0.6, 0.45, -0.16], [0.6, 0.72, 0.45, 0.14], [0, 1.15 + o.v * 0.35, 0.72, 0]], i;
    for (i = 0; i < 3; i++) {
      var cx = o.x + S[i][0] * o.r, w = S[i][2] * o.r, hg = S[i][1] * 62, tx = cx + S[i][3] * hg, by = o.y + o.r * 0.55 + (i === 2 ? 3 : 0);
      ctx.beginPath(); ctx.moveTo(cx - w, by); ctx.lineTo(tx, by - hg); ctx.lineTo(cx + w, by); ctx.quadraticCurveTo(cx, by + 6, cx - w, by); ctx.closePath(); ctx.fillStyle = '#8accec'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - w, by); ctx.lineTo(tx, by - hg); ctx.lineTo(cx - w * 0.1, by + 3); ctx.closePath(); ctx.fillStyle = '#dcf5ff'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - w, by); ctx.lineTo(tx, by - hg); ctx.lineTo(cx + w, by); ctx.quadraticCurveTo(cx, by + 6, cx - w, by); ctx.closePath(); ctx.strokeStyle = '#2f6f9f'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  function drawFrozen(p) { // bohater w bryle lodu
    var w = p.r * 1.5, top = p.y - p.r * 2.5, bot = p.y + p.r * 1.15;
    ctx.beginPath(); ctx.moveTo(p.x - w, bot - 5); ctx.lineTo(p.x - w * 0.9, top + 9); ctx.lineTo(p.x - w * 0.3, top); ctx.lineTo(p.x + w * 0.7, top + 4); ctx.lineTo(p.x + w, top + 16); ctx.lineTo(p.x + w * 0.95, bot - 3); ctx.lineTo(p.x, bot + 4); ctx.closePath();
    ctx.fillStyle = 'rgba(150,220,250,0.55)'; ctx.fill(); ctx.strokeStyle = '#e8f9ff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - w * 0.6, top + 24); ctx.lineTo(p.x - w * 0.15, top + 8); ctx.moveTo(p.x + w * 0.3, bot - 8); ctx.lineTo(p.x + w * 0.65, bot - 22); ctx.stroke();
    if (Math.floor(time * 5) % 2) text('WCISKAJ!', p.x, top - 12, 13, '#ffffff');
  }
  function drawChill(p) { // spowolniony zimnem: krążące płatki
    for (var i = 0; i < 5; i++) { var a = time * 2.5 + i * 1.257; circle(p.x + Math.cos(a) * p.r * 1.3, p.y - 6 + Math.sin(a) * p.r * 0.8, 2.2, '#ffffff', '#6fb6e2', 1); }
  }
  function renderSnow() { // śnieżyca: płatki lecą w stronę wiatru; położenie liczone z czasu, więc bez stanu
    var w = land.wind, i;
    ctx.lineCap = 'round';
    for (i = 0; i < 170; i++) {
      var v = 210 + (i % 7) * 38, sz = 1.2 + (i % 4) * 0.7, x = (i * 173.3 + w[0] * v * time) % (W + 40), y = (i * 97.7 + (w[1] + 0.12) * v * time) % (H - 40);
      if (x < 0) x += W + 40; if (y < 0) y += H - 40;
      x -= 20; y += 50; ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,0.9)' : 'rgba(150,180,215,0.75)'; ctx.lineWidth = sz; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w[0] * (4 + sz * 3), y - w[1] * (4 + sz * 3)); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  function drawBandit(e) {
    var B = BANDIT[e.type], r = e.r, fl = e.flash > 0, x = e.x, f = e.face, fx = Math.cos(f), fy = Math.sin(f), away = fy < -0.35, k;
    var by = e.y - Math.abs(Math.sin(e.t * (e.awake ? 9 : 1.5))) * 2, fur = fl ? '#fff' : B.fur, cl = fl ? '#fff' : B.cloak;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    shadow(x, e.y + r - 2, r);
    if (e.mode === 'wind') x += Math.sin(time * 50) * 1.2;
    var weapon = function () {
      if (e.type === 'toad' && (e.mode === 'fwind' || e.mode === 'fence')) { // z bliska szpada
        var ra = e.mode === 'fence' ? r * 1.35 : r * 0.35, rx = x + fx * ra, ry = by + 3 + fy * ra * 0.8;
        drawBlade(rx, ry, f, 3, r + 26, 2.6, '#2c3036', '#eef3f6', 0, 'cross'); circle(rx, ry, 4, fur, B.furD, 1.2);
      } else if (e.type === 'toad') {
        var cx = x + fx * r * 0.8, cy = by + 3 + fy * r * 0.6;
        drawGullXbow(cx, cy, f, e.mode !== 'throw'); circle(cx - fx * 4, cy - fy * 4 + 2, 3.8, fur, B.furD, 1.2);
      } else if (e.type === 'opossum') { // sztylety na zmianę
        for (var s = -1; s <= 1; s += 2) {
          var hit = e.mode === 'strike' && (e.combo % 2 ? 1 : -1) === s, a = f + s * (hit ? 0.15 : (e.mode === 'wind' ? 1.2 : e.mode === 'kwind' && s > 0 ? 2.4 : 0.75)), q = r * (hit ? 1.3 : 0.95);
          var hx = x + Math.cos(a) * q, hy = by + 3 + Math.sin(a) * q * 0.8;
          drawBlade(hx, hy, hit ? f : f + s * 0.25, 2, 15, 3, '#33383e', '#dfe5ea', 0, 'small'); circle(hx, hy, 3.4, '#e8a0a0', B.furD, 1.2);
        }
      } else {
        var wa = e.mode === 'wind' ? f - 1.7 : (e.mode === 'strike' ? f - 1.7 + 3.4 * (1 - e.modeT / 0.18) : f + 0.9), wx = x + Math.cos(wa) * r * 0.95, wy = by + 3 + Math.sin(wa) * r * 0.75;
        drawBlade(wx, wy, wa, 3, r + 19, 4.5, '#2c3036', '#d5dbe0', 0, 'cross'); circle(wx, wy, 4, fur, B.furD, 1.2);
      }
    };
    if (e.type !== 'toad') { // ogon: wilk puszysty, opos różowy i łysy
      var tx = x - fx * r * 1.0, ty = by + r * 0.45 - fy * r * 0.3, tw = Math.sin(e.t * 6) * 5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = B.furD; ctx.lineWidth = e.type === 'wolf' ? 10 : 4.5; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx - fx * 12, ty + 6, tx - fx * 16 + tw, ty + (e.type === 'wolf' ? 4 : 10)); ctx.stroke();
      ctx.strokeStyle = fl ? '#fff' : (e.type === 'wolf' ? B.fur : '#e8a0a0'); ctx.lineWidth -= 2.5; ctx.stroke(); ctx.lineCap = 'butt';
    }
    if (away) weapon();
    var st = Math.sin(e.t * 9) * (e.awake ? 2.5 : 0); // buty
    ctx.fillStyle = '#2a1a10'; ellipsePath(x - r * 0.4, by + r - 1 + st, r * 0.3, r * 0.2); ctx.fill(); ellipsePath(x + r * 0.4, by + r - 1 - st, r * 0.3, r * 0.2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - r * 0.55, by - r * 0.5); ctx.quadraticCurveTo(x - r * 1.2, by + r * 0.5, x - r * 0.95 + st, by + r * 0.95); ctx.quadraticCurveTo(x, by + r * 1.2, x + r * 0.95 + st, by + r * 0.95); ctx.quadraticCurveTo(x + r * 1.2, by + r * 0.5, x + r * 0.55, by - r * 0.5); ctx.closePath();
    ctx.fillStyle = cl; ctx.fill(); ctx.strokeStyle = e.type === 'wolf' && !fl ? '#5a5866' : B.cloakD; ctx.lineWidth = 2; ctx.stroke();
    if (!away) { // rozchylony płaszcz: skórzany kaftan i pas
      ctx.fillStyle = '#6b4a2c'; ctx.beginPath(); ctx.moveTo(x - r * 0.2 + fx * 3, by - r * 0.3); ctx.lineTo(x + r * 0.2 + fx * 3, by - r * 0.3); ctx.lineTo(x + r * 0.42 + fx * 3, by + r * 0.85); ctx.lineTo(x - r * 0.42 + fx * 3, by + r * 0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d9b45a'; ctx.fillRect(x - 3 + fx * 3, by + r * 0.35, 6, 4);
    }
    var hr = r * 0.72, hx2 = x + fx * 3, hy2 = by - r * 0.72 + fy * 2;
    if (e.type === 'wolf') for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(hx2 + k * hr * 0.25, hy2 - hr * 0.7); ctx.lineTo(hx2 + k * hr * 0.8, hy2 - hr * 1.7); ctx.lineTo(hx2 + k * hr * 0.95, hy2 - hr * 0.3); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = B.furD; ctx.lineWidth = 1.5; ctx.stroke(); }
    if (e.type === 'opossum') for (k = -1; k <= 1; k += 2) circle(hx2 + k * hr * 0.85, hy2 - hr * 0.75, hr * 0.38, '#3a3230', '#1a1412', 1.2);
    if (e.type === 'wolf') { circle(hx2, hy2, hr, fur, B.furD, 2); ctx.beginPath(); ctx.arc(hx2, hy2 + hr * 0.2, hr * 1.12, 0.15 * Math.PI, 0.85 * Math.PI, false); ctx.strokeStyle = cl; ctx.lineWidth = 5; ctx.stroke(); } // kołnierz płaszcza
    else { // kaptur ze szpicem
      ctx.beginPath(); ctx.arc(hx2, hy2, hr * 1.18, 0, Math.PI * 2); ctx.fillStyle = cl; ctx.fill(); ctx.strokeStyle = B.cloakD; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx2 - hr * 0.7, hy2 - hr * 0.85); ctx.quadraticCurveTo(hx2 - fx * hr * 0.4, hy2 - hr * 2, hx2 - fx * hr * 1.1, hy2 - hr * 1.55); ctx.quadraticCurveTo(hx2 + hr * 0.3, hy2 - hr * 1.3, hx2 + hr * 0.7, hy2 - hr * 0.85); ctx.closePath(); ctx.fillStyle = cl; ctx.fill(); ctx.stroke();
      if (!away) circle(hx2 + fx * hr * 0.25, hy2 + hr * 0.15, hr * 0.82, fur, B.furD, 1.5);
    }
    if (!away) {
      var ox = fx * hr * 0.35;
      if (e.type === 'toad') { // wyłupiaste oczy i szeroki pysk
        for (k = -1; k <= 1; k += 2) { circle(hx2 + ox + k * hr * 0.42, hy2 - hr * 0.35, hr * 0.32, fur, B.furD, 1.2); circle(hx2 + ox + k * hr * 0.42 + fx, hy2 - hr * 0.35, hr * 0.2, B.eye); ctx.fillStyle = '#111'; ctx.fillRect(hx2 + ox + k * hr * 0.42 + fx - 2, hy2 - hr * 0.35 - 0.8, 4, 1.8); }
        ctx.strokeStyle = '#26380f'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(hx2 + ox, hy2 + hr * 0.1, hr * 0.5, 0.2, Math.PI - 0.2, false); ctx.stroke();
        circle(hx2 + ox + hr * 0.5, hy2 + hr * 0.3, 1.3, '#5c7a2e'); circle(hx2 + ox - hr * 0.55, hy2 + hr * 0.2, 1.2, '#5c7a2e');
      } else {
        var wolf = e.type === 'wolf', mx = hx2 + ox * 1.5, my = hy2 + hr * 0.38;
        ellipsePath(mx, my, hr * (wolf ? 0.46 : 0.34) + Math.abs(fx) * hr * 0.25, hr * 0.34); ctx.fillStyle = fl ? '#fff' : (wolf ? '#b9bec8' : '#f8f4ee'); ctx.fill(); ctx.strokeStyle = B.furD; ctx.lineWidth = 1.2; ctx.stroke();
        circle(mx + fx * hr * 0.5, my - hr * 0.1, hr * 0.15, wolf ? '#111' : '#e88a94');
        if (wolf) { ctx.fillStyle = '#fff'; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(mx + k * 3 - 1.5, my + 2); ctx.lineTo(mx + k * 3 + 1.5, my + 2); ctx.lineTo(mx + k * 3, my + 6); ctx.closePath(); ctx.fill(); } }
        else { ctx.strokeStyle = '#5a5048'; ctx.lineWidth = 0.8; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(mx + k * 3, my); ctx.lineTo(mx + k * 10, my - 2); ctx.moveTo(mx + k * 3, my + 1); ctx.lineTo(mx + k * 10, my + 3); ctx.stroke(); } }
        for (k = -1; k <= 1; k += 2) {
          if (!wolf) { ellipsePath(hx2 + ox + k * hr * 0.36, hy2 - hr * 0.05, hr * 0.24, hr * 0.2); ctx.fillStyle = '#5c5048'; ctx.fill(); }
          circle(hx2 + ox + k * hr * 0.36, hy2 - hr * 0.08, hr * 0.15, B.eye); if (wolf) circle(hx2 + ox + k * hr * 0.36 + fx, hy2 - hr * 0.08, 1, '#111'); else circle(hx2 + ox + k * hr * 0.36 - 1, hy2 - hr * 0.12, 1, '#fff');
          ctx.strokeStyle = B.furD; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(hx2 + ox + k * hr * 0.62, hy2 - hr * 0.42); ctx.lineTo(hx2 + ox + k * hr * 0.14, hy2 - hr * 0.22); ctx.stroke();
        }
      }
    }
    if (!away) weapon();
    if (e.mode === 'wind' || e.mode === 'kwind' || e.mode === 'fwind') text('!', e.x, hy2 - hr * 2, 18, '#ff4040');
    ctx.globalAlpha = 1;
    enemyHpBar(e, e.x, e.y + r + 2);
  }
  // Plan miasta w rogu i strzałka do najbliższej bandy
  function renderTownHud() {
    var i, n = town.left, mk = 132 / townMap(land).w, x0 = W - 142, y0 = 62, cx = cam.x + VW / 2, cy = cam.y + (VH + 56 / VZ) / 2, bd = 1e12, bx = 0, by = 0;
    function near(x, y) { var d = dist2(x, y, cx, cy); if (d < bd) { bd = d; bx = x; by = y; } circle(x0 + x * mk, y0 + y * mk, 3, '#ff4a3a', '#400', 1); }
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 110, 60, 220, town.gems ? 24 : 17);
    if (town.gems) { text('KRYSZTAŁY:', W / 2 - 52, 72, 13, '#e6d8ff'); for (i = 0; i < town.gems.length; i++) drawGem(W / 2 + 10 + i * 20, 72, 9, town.gems[i].got ? GEMS[i].col : '#3a3644'); }
    else text(n ? 'BANDY DO POKONANIA: ' + n : land.mine ? 'KOPALNIA WOLNA!' : 'MIASTO WOLNE!', W / 2, 69, 13, '#ffb09a');
    if (townMini) { ctx.globalAlpha = 0.85; ctx.drawImage(townMini, x0, y0); ctx.globalAlpha = 1; }
    ctx.strokeStyle = '#d9b45a'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, 132, 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
    views.forEach(function (v) { // kto co widzi: ten sam podział co na ekranie
      if (!v.polys) { ctx.strokeRect(x0 + v.x * mk, y0 + (v.y + 56) * mk, VW * mk, (VH - 56) * mk); return; }
      v.polys.forEach(function (q) { ctx.beginPath(); q.forEach(function (o, k) { var ax = x0 + (v.x + o.x) * mk, ay = y0 + (v.y + Math.max(56, o.y)) * mk; if (k) ctx.lineTo(ax, ay); else ctx.moveTo(ax, ay); }); ctx.closePath(); ctx.stroke(); });
    });
    if (town.gems) { for (i = 0; i < town.gems.length; i++) if (town.gems[i].seen && !town.gems[i].got) drawGem(x0 + town.gems[i].x * mk, y0 + town.gems[i].y * mk, 5, GEMS[i].col); } // na planie tylko kryształy, które ktoś już zobaczył
    else for (i = 0; i < town.gangs.length; i++) if (town.gangs[i].live) near(town.gangs[i].x, town.gangs[i].y);
    for (i = 0; i < players.length; i++) {
      circle(x0 + players[i].x * mk, y0 + players[i].y * mk, 2.6, players[i].col.light, '#000', 0.8);
      if (players[i].down) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x0 + players[i].x * mk, y0 + players[i].y * mk, 4 + (time * 8) % 6, 0, Math.PI * 2); ctx.stroke(); } // powalony woła o pomoc
    }
    if (town.gems) return; // skarbów trzeba poszukać samemu
    if (views.length > 1) { // podzielony ekran: strzałka do najbliższej bandy przy każdym bohaterze
      views.forEach(function (v) { v.who.forEach(function (w) {
        var bb = null, d1 = 1e12; town.gangs.forEach(function (g) { var d2 = dist2(g.x, g.y, w.p.x, w.p.y); if (g.live && d2 < d1) { d1 = d2; bb = g; } });
        if (!bb || d1 < 200 * 200 || w.p.down) return;
        var wa = Math.atan2(bb.y - w.p.y, bb.x - w.p.x), wr = 62 + Math.sin(time * 6) * 4; ctx.save(); ctx.translate(w.x * VZ + Math.cos(wa) * wr, w.y * VZ - 8 + Math.sin(wa) * wr); ctx.rotate(wa); drawArrow(0, 0, 1, '#ff6a4a', '#fff3d6'); ctx.restore();
      }); });
      return;
    }
    var sx = (bx - cam.x) * VZ, sy = (by - cam.y) * VZ;
    if (bd > 1e11 || (sx > 20 && sx < W - 20 && sy > 70 && sy < H - 10)) return;
    var a = Math.atan2(by - cy, bx - cx), k = Math.min((W / 2 - 40) / Math.max(0.01, Math.abs(Math.cos(a))), 190 / Math.max(0.01, Math.abs(Math.sin(a)))) + Math.sin(time * 6) * 5;
    ctx.save(); ctx.translate(W / 2 + Math.cos(a) * k, (H + 56) / 2 + Math.sin(a) * k); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -14); ctx.lineTo(-4, 0); ctx.lineTo(-10, 14); ctx.closePath(); ctx.fillStyle = '#ff6a4a'; ctx.fill(); ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
  }

  var darkCv = document.createElement('canvas'); darkCv.width = W; darkCv.height = H;
  function renderDark() {
    var d = darkCv.getContext('2d'), i, lights = [];
    for (i = 0; i < players.length; i++) {
      var p = players[i];
      lights.push([p.x + 10, p.y - 24, p.down ? 70 : (land.mine ? 215 : land.uldahar ? 185 : 150) + Math.sin(time * 9 + i * 2) * 6 + Math.sin(time * 23 + i) * 3]);
    }
    for (i = 0; i < projectiles.length; i++) if (projectiles[i].kind === 'fire') lights.push([projectiles[i].x, projectiles[i].y, 45]);
    for (i = 0; i < players.length; i++) if (players[i].castT > 0) lights.push([players[i].x, players[i].y - 6, 150 + 110 * Math.sin(Math.min(1, players[i].castT / CAST_TIME) * Math.PI)]); // czar rozświetla okolicę
    for (i = 0; i < heroShots.length; i++) lights.push([heroShots[i].x, heroShots[i].y, 30]);
    darkExtraLights(lights);
    if (land.mine) mineLights(lights);
    if (land.under) { land.crystals.forEach(function (c, i) { lights.push([c[0], c[1], 120 + Math.sin(time * 2 + i) * 8]); }); for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'titan') lights.push([enemies[i].x, enemies[i].y - 10, 150]); else if (enemies[i].type === 'kobold') lights.push([enemies[i].x, enemies[i].y - 20, 44]); }
    if (land.uldahar && town) uldLights(lights);
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.setTransform(VZ, 0, 0, VZ, -cam.x * VZ, -cam.y * VZ);
    if (land.town && townDark) d.drawImage(townDark, cam.x * TOWN_K, cam.y * TOWN_K, VW * TOWN_K, VH * TOWN_K, cam.x, cam.y, VW, VH);
    else { d.fillStyle = land.horde ? 'rgba(10,18,34,0.7)' : land === CRYPT_LAND ? 'rgba(4,8,10,0.82)' : village ? 'rgba(6,8,24,0.88)' : land.mine ? 'rgba(8,5,8,0.86)' : land.uldahar ? 'rgba(6,5,16,0.9)' : land.under ? 'rgba(8,5,20,0.78)' : 'rgba(4,3,10,0.94)'; d.fillRect(cam.x, cam.y, VW, VH); } // w Białym Drzewie noc, w ruinach podziemie
    d.globalCompositeOperation = 'destination-out';
    for (i = 0; i < lights.length; i++) {
      var L = lights[i], g = d.createRadialGradient(L[0], L[1], L[2] * 0.3, L[0], L[1], L[2]);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.beginPath(); d.arc(L[0], L[1], L[2], 0, Math.PI * 2); d.fill();
    }
    d.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkCv, cam.x, cam.y, VW, VH);
    darkExtraGlow();
    if (land.uldahar) uldGlow();
    if (land.under) land.crystals.forEach(function (c, i) { var cg = ctx.createRadialGradient(c[0], c[1] - 8, 2, c[0], c[1] - 8, 85); cg.addColorStop(0, 'rgba(176,106,255,' + (0.3 + 0.08 * Math.sin(time * 2 + i)) + ')'); cg.addColorStop(1, 'rgba(120,60,255,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(c[0], c[1] - 8, 85, 0, Math.PI * 2); ctx.fill(); });
    if (land.town) { // na mieście pochodnie niepotrzebne; w mroku błyszczą oczy bandytów
      for (i = 0; i < enemies.length; i++) {
        var be = enemies[i];
        if (be.spawnT > 0 || be.type === 'golem' || Math.sin(be.face) < -0.35) continue;
        for (var bk = -1; bk <= 1; bk += 2) circle(be.x + Math.cos(be.face) * be.r * 0.45 + bk * be.r * 0.27, be.y - be.r * 0.8, 1.9, be.type === 'toad' ? '#ffb52a' : '#ffe14a');
      }
      if (!land.torch) return;
    }
    for (i = 0; i < players.length; i++) { // pochodnie: ciepła poświata i płomień
      var q = players[i];
      if (q.down) continue;
      var tx = q.x + q.r + 4, ty = q.y - q.r - 14;
      var wg = ctx.createRadialGradient(tx, ty, 2, tx, ty, 90);
      wg.addColorStop(0, 'rgba(255,170,60,0.22)'); wg.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(tx, ty, 90, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx - 2, ty + 16); ctx.lineTo(tx, ty); ctx.stroke();
      var fh = 7 + Math.sin(time * 18 + i) * 2;
      ctx.fillStyle = '#ff8a20'; ctx.beginPath(); ctx.moveTo(tx - 4, ty); ctx.quadraticCurveTo(tx, ty - fh * 2, tx + 4, ty); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.moveTo(tx - 2, ty); ctx.quadraticCurveTo(tx, ty - fh, tx + 2, ty); ctx.closePath(); ctx.fill();
    }
    for (i = 0; i < enemies.length; i++) { // w ciemności świecą tylko oczy bazyliszka i ostrzeżenia przed jego atakiem
      var e = enemies[i];
      if (e.type !== 'basilisk' || e.spawnT > 0) continue;
      var c = Math.cos(e.face), s = Math.sin(e.face), hx = e.r * 1.27;
      for (var k = -1; k <= 1; k += 2) {
        var ex = e.x + c * hx - s * k * e.r * 0.24, ey = e.y - 6 + s * hx + c * k * e.r * 0.24;
        var eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 14);
        eg.addColorStop(0, 'rgba(255,240,120,0.9)'); eg.addColorStop(1, 'rgba(255,220,0,0)');
        ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 14, 0, Math.PI * 2); ctx.fill();
        circle(ex, ey, 3.5, '#ffe14a');
      }
      if (e.mode === 'wind') {
        ctx.strokeStyle = e.atk === 'gaze' ? 'rgba(255,220,40,0.85)' : 'rgba(255,70,70,0.85)'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (e.atk === 'gaze') { ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, GAZE_REACH, e.face - GAZE_ARC / 2, e.face + GAZE_ARC / 2, false); ctx.closePath(); }
        else if (e.atk === 'tail') ctx.arc(e.x, e.y, e.r + 70, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  // --- obrona zamku: mur, brama z wieżami, drabiny i flaga
  function wallBody(x0, x1, y0, y1) {
    var x, y, row;
    ctx.fillStyle = '#8e8676'; ctx.fillRect(x0, y0 + 12, x1 - x0, y1 - y0 - 2); // ściana od strony wrogów
    ctx.strokeStyle = 'rgba(50,45,38,0.55)'; ctx.lineWidth = 1.2;
    for (y = y0 + 12, row = 0; y < y1 + 10; y += 8, row++) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      for (x = x0 + (row % 2 ? 9 : 0); x < x1; x += 18) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y + 8, y1 + 10)); ctx.stroke(); }
    }
    ctx.fillStyle = '#b9b2a3'; ctx.fillRect(x0, y0 - 4, x1 - x0, 16); // chodnik na murze
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x0, y0 + 10, x1 - x0, 2);
    for (x = x0 + 3; x < x1 - 6; x += 24) { // blanki
      var mw = Math.min(14, x1 - x - 2);
      ctx.fillStyle = '#a39b8a'; ctx.fillRect(x, y0 - 16, mw, 13);
      ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y0 - 16, mw, 13);
    }
    ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0 - 4, x1 - x0, y1 - y0 + 14);
  }
  // --- zamek: mur, po którym się chodzi, dziedziniec, schody i baszty
  function paintCastle(b, res) {
    var sr = seeded(res.seed), C = CASTLE, TW = C.w, TH = C.h, i, k, x, y, IN = C.par + C.band + C.edge, x0 = C.x0, x1 = C.x1, y0 = C.y0, y1 = C.y1;
    b.fillStyle = '#69ac4c'; b.fillRect(0, 0, TW, TH);
    for (i = 0; i < 300; i++) bEllipse(b, sr() * TW, sr() * TH, 18 + sr() * 46, 9 + sr() * 20, sr() < 0.5 ? 'rgba(50,110,40,0.20)' : 'rgba(170,215,110,0.20)');
    b.strokeStyle = '#d6bd8c'; b.lineWidth = 92; b.lineCap = 'round'; b.beginPath(); b.moveTo(C.gate.x, y1); b.quadraticCurveTo(C.gate.x - 30, y1 + 120, C.gate.x + 20, TH + 40); b.stroke(); b.lineCap = 'butt';
    for (i = 0; i < 420; i++) { x = sr() * TW; y = sr() * TH; b.strokeStyle = sr() < 0.5 ? '#4f8f38' : '#8fcf62'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(x, y); b.lineTo(x - 2, y - 6); b.moveTo(x, y); b.lineTo(x + 3, y - 5); b.stroke(); }
    for (i = 0; i < 160; i++) { b.fillStyle = ['#ffd34d', '#ff9ad5', '#ffffff', '#c9a0ff'][i % 4]; b.fillRect(sr() * TW, sr() * TH, 3, 3); }
    // las na skraju planszy
    for (i = 0; i < 130; i++) { k = i % 4; x = k < 2 ? sr() * TW : (k === 2 ? 4 : TW - 4) + sr() * 14 - 7; y = k < 2 ? (k ? TH - 2 : 6) + sr() * 12 - 6 : sr() * TH; bEllipse(b, x, y, 24, 22, '#1b3315'); bEllipse(b, x - 5, y - 6, 16, 14, '#2f5a24'); bEllipse(b, x - 8, y - 9, 7, 6, '#3f7230'); }
    b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(x0 - 8, y0 + 12, x1 - x0 + 20, y1 - y0 + 34); // cień muru
    function blocks(xa, ya, xb, yb, cols, w, h) { for (var yy = ya, r = 0; yy < yb; yy += h, r++) for (var xx = xa - (r % 2) * w / 2; xx < xb; xx += w) { var l = Math.max(xa, xx), rr = Math.min(xb, xx + w); if (rr <= l) continue; b.fillStyle = cols[Math.floor(sr() * cols.length)]; b.fillRect(l, yy, rr - l - 1.2, Math.min(h, yb - yy) - 1.2); } }
    b.fillStyle = '#6a6357'; b.fillRect(x0, y0, x1 - x0, y1 - y0 + 26);
    blocks(x0, y0, x1, y1, ['#b9b0a0', '#c3baa9', '#aea594', '#bdb4a2'], 34, 20); // chodnik na murze
    blocks(x0, y1, x1, y1 + 26, ['#8b8373', '#968e7d', '#7f7768'], 30, 13); // ściana od południa
    b.fillStyle = 'rgba(0,0,0,0.18)'; b.fillRect(x0, y1 + 18, x1 - x0, 8);
    // dziedziniec
    var cx0 = x0 + IN, cx1 = x1 - IN, cy0 = y0 + IN, cy1 = y1 - IN;
    b.fillStyle = '#b89d6c'; b.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
    for (i = 0; i < 160; i++) bEllipse(b, cx0 + 20 + sr() * (cx1 - cx0 - 40), cy0 + 20 + sr() * (cy1 - cy0 - 40), 10 + sr() * 26, 5 + sr() * 11, sr() < 0.5 ? 'rgba(120,95,55,0.22)' : 'rgba(235,215,165,0.25)');
    cobbleRect(b, sr, C.gate.x - 48, C.flag.y, C.gate.x + 48, y1 + 4); cobbleRect(b, sr, cx0 + 30, 690, cx1 - 30, 770);
    b.fillStyle = 'rgba(255,240,205,0.28)'; b.fillRect(C.gate.x - 48, C.flag.y, 96, y1 + 4 - C.flag.y); b.fillRect(cx0 + 30, 690, cx1 - cx0 - 60, 80);
    bEllipse(b, C.flag.x, C.flag.y + 8, 84, 60, '#a89a86'); b.strokeStyle = '#d9b45a'; b.lineWidth = 4; b.beginPath(); b.arc(C.flag.x, C.flag.y + 8, 46, 0, Math.PI * 2); b.stroke();
    blocks(cx0, cy0, cx1, cy0 + 20, ['#8b8373', '#968e7d', '#7f7768'], 30, 10); b.fillStyle = 'rgba(0,0,0,0.2)'; b.fillRect(cx0, cy0 + 20, cx1 - cx0, 7); b.fillRect(cx0, cy0, 7, cy1 - cy0);
    // schody
    function stair(x, y, dx, dy) { for (var k = 0; k < 6; k++) { var q = k * 7; b.fillStyle = k % 2 ? '#cfc6b4' : '#b3a998'; if (dy) b.fillRect(x - 32, dy > 0 ? y + q : y - q - 7, 64, 7); else b.fillRect(dx > 0 ? x + q : x - q - 7, y - 32, 7, 64); } b.strokeStyle = '#5d564a'; b.lineWidth = 2; if (dy) b.strokeRect(x - 33, dy > 0 ? y : y - 42, 66, 42); else b.strokeRect(dx > 0 ? x : x - 42, y - 33, 42, 66); }
    C.stairs.n.forEach(function (q) { stair(q, cy0 - 14, 0, 1); }); C.stairs.s.forEach(function (q) { stair(q, cy1 + 14, 0, -1); }); C.stairs.w.forEach(function (q) { stair(cx0 - 14, q, 1, 0); }); C.stairs.e.forEach(function (q) { stair(cx1 + 14, q, -1, 0); });
    // blanki i murki
    C.walls.forEach(function (o) {
      var a = o.x - o.w / 2, t = o.y - o.h / 2, thick = Math.min(o.w, o.h) > 12.5;
      b.fillStyle = 'rgba(0,0,0,0.22)'; b.fillRect(a + 3, t + 4, o.w, o.h); b.fillStyle = thick ? '#8e8676' : '#978f7f'; b.fillRect(a, t, o.w, o.h); b.strokeStyle = '#5d564a'; b.lineWidth = 1.5; b.strokeRect(a, t, o.w, o.h);
      if (!thick) return;
      for (var q = 3; q + 13 < Math.max(o.w, o.h); q += 23) { var mx = o.w > o.h ? a + q : a - 1, my = o.w > o.h ? t - 7 : t + q - 5; b.fillStyle = '#7b7364'; b.fillRect(mx, my + 9, 15, 11); b.fillStyle = '#cdc4b2'; b.fillRect(mx, my, 15, 10); b.strokeRect(mx, my, 15, 20); }
    });
    // baszty na rogach: jaśniejszy krąg i chorągiew
    [[x0 + 40, y0 + 40], [x1 - 40, y0 + 40], [x0 + 40, y1 - 40], [x1 - 40, y1 - 40]].forEach(function (q, i) { bEllipse(b, q[0], q[1], 33, 33, '#a39a88'); bEllipse(b, q[0], q[1], 26, 26, '#cfc6b4'); b.strokeStyle = ['#c0392b', '#e0b23a'][(i + (i > 1 ? 1 : 0)) % 2]; b.lineWidth = 3; b.beginPath(); b.arc(q[0], q[1], 15, 0, Math.PI * 2); b.stroke(); });
    // domy: warownia za flagą, kuźnia i stajnia
    C.houses.forEach(function (h, hi) { if (h.keep) paintKeep(b, h, sr); else paintHouse(b, h, hi, [], true); });
    townDark = null; miniOf(C, '#4f8a42', function (m) { m.fillStyle = '#b9b0a0'; m.fillRect(x0, y0, x1 - x0, y1 - y0); m.fillStyle = '#a58a5a'; m.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0); m.fillStyle = '#6a4322'; C.houses.forEach(function (h) { m.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h); }); });
  }
  function paintKeep(b, h, sr) { // kamienna warownia z dwiema wieżami
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y0 = h.y - h.h / 2, y1 = h.y + h.h / 2, k, x, y;
    b.fillStyle = 'rgba(0,0,0,0.3)'; b.fillRect(x0 - 6, y0 + 14, h.w + 14, h.h - 6);
    b.fillStyle = '#a89f8e'; b.fillRect(x0, y0 - 10, h.w, h.h + 10);
    b.strokeStyle = 'rgba(70,62,50,0.35)'; b.lineWidth = 1.2; for (y = y0 + 40, k = 0; y < y1; y += 11, k++) for (x = x0 - (k % 2) * 12; x < x1; x += 24) b.strokeRect(Math.max(x0, x), y, Math.min(24, x1 - x), 11);
    b.fillStyle = '#8f8675'; b.fillRect(x0 + 6, y0 - 4, h.w - 12, 38); b.strokeStyle = '#4f483d'; b.lineWidth = 2.5; b.strokeRect(x0, y0 - 10, h.w, h.h + 10);
    for (x = x0 + 40; x < x1 - 50; x += 22) { b.fillStyle = '#c3baa9'; b.fillRect(x, y0 + 30, 13, 13); b.lineWidth = 1.5; b.strokeRect(x, y0 + 30, 13, 13); }
    for (k = -1; k <= 1; k += 2) {
      x = h.x + k * (h.w / 2 - 17); b.fillStyle = '#b8aea0'; b.fillRect(x - 24, y0 - 32, 48, h.h + 34); b.strokeStyle = '#4f483d'; b.lineWidth = 2.5; b.strokeRect(x - 24, y0 - 32, 48, h.h + 34);
      b.beginPath(); b.moveTo(x - 31, y0 - 30); b.lineTo(x, y0 - 84); b.lineTo(x + 31, y0 - 30); b.closePath(); b.fillStyle = '#a8322a'; b.fill(); b.stroke(); b.fillStyle = 'rgba(255,255,255,0.14)'; b.beginPath(); b.moveTo(x - 31, y0 - 30); b.lineTo(x, y0 - 84); b.lineTo(x - 6, y0 - 30); b.closePath(); b.fill();
      b.fillStyle = '#2e2a30'; b.fillRect(x - 4, y0 - 8, 8, 20); b.fillRect(x - 4, y0 + 50, 8, 20);
    }
    b.fillStyle = '#4a2c16'; b.beginPath(); b.arc(h.x, y1 - 26, 17, Math.PI, 0, false); b.lineTo(h.x + 17, y1); b.lineTo(h.x - 17, y1); b.closePath(); b.fill(); b.strokeStyle = '#2e1a0c'; b.stroke(); b.fillStyle = '#e8b84a'; b.fillRect(h.x + 7, y1 - 16, 4, 4);
    for (k = -1; k <= 1; k += 2) { b.fillStyle = '#c0392b'; b.beginPath(); b.moveTo(h.x + k * 46 - 11, y1 - 58); b.lineTo(h.x + k * 46 + 11, y1 - 58); b.lineTo(h.x + k * 46 + 11, y1 - 18); b.lineTo(h.x + k * 46, y1 - 28); b.lineTo(h.x + k * 46 - 11, y1 - 18); b.closePath(); b.fill(); b.strokeStyle = '#e0b23a'; b.lineWidth = 2; b.stroke(); }
  }
  function drawGate(g) { // brama w południowym murze: wrota i dwie wieże
    var x0 = g.x - g.w / 2, x1 = g.x + g.w / 2, y1 = g.y + g.h / 2, k, t = y1 - 34, bt = y1 + 26, dmg = 1 - g.hp / g.maxhp;
    if (!g.open) {
      ctx.fillStyle = '#7a4f28'; ctx.fillRect(x0, t, g.w, bt - t); ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 1.5;
      for (k = 1; k < 8; k++) { ctx.beginPath(); ctx.moveTo(x0 + k * g.w / 8, t); ctx.lineTo(x0 + k * g.w / 8, bt); ctx.stroke(); }
      ctx.fillStyle = '#4f5a64'; ctx.fillRect(x0, t + 10, g.w, 6); ctx.fillRect(x0, bt - 16, g.w, 6);
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(g.x, t); ctx.lineTo(g.x, bt); ctx.stroke(); circle(g.x - 9, t + 32, 4, null, '#e0b23a', 2); circle(g.x + 9, t + 32, 4, null, '#e0b23a', 2);
      ctx.strokeStyle = '#1c1006'; ctx.lineWidth = 3;
      if (dmg > 0.3) { ctx.beginPath(); ctx.moveTo(x0 + 12, bt - 4); ctx.lineTo(x0 + 28, t + 30); ctx.lineTo(x0 + 20, t + 6); ctx.stroke(); }
      if (dmg > 0.65) { ctx.beginPath(); ctx.moveTo(x1 - 10, bt - 6); ctx.lineTo(x1 - 32, t + 26); ctx.lineTo(x1 - 20, t + 2); ctx.stroke(); }
    } else for (k = 0; k < 6; k++) { ctx.save(); ctx.translate(x0 + 10 + k * 17, y1 + 6 + (k * 13) % 26); ctx.rotate(k * 1.3); ctx.fillStyle = k % 2 ? '#7a4f28' : '#5c3a1c'; ctx.fillRect(-13, -3, 26, 6); ctx.restore(); } // drzazgi z wrót
    for (var sd = -1; sd <= 1; sd += 2) {
      var tx = sd < 0 ? x0 - 40 : x1, tw = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(tx - 2, bt - 2, tw + 8, 8);
      ctx.fillStyle = '#a09786'; ctx.fillRect(tx, y1 - 64, tw, bt - y1 + 64); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(tx + tw - 10, y1 - 64, 10, bt - y1 + 64);
      ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 2; ctx.strokeRect(tx, y1 - 64, tw, bt - y1 + 64); ctx.fillStyle = '#2a2520'; ctx.fillRect(tx + tw / 2 - 3, y1 - 36, 6, 18);
      for (k = 0; k < 3; k++) { ctx.fillStyle = '#b5ac9a'; ctx.fillRect(tx - 3 + k * 16.5, y1 - 76, 12, 14); ctx.strokeRect(tx - 3 + k * 16.5, y1 - 76, 12, 14); }
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx + 20, y1 - 70); ctx.lineTo(tx + 20, y1 - 112); ctx.stroke();
      ctx.fillStyle = sd < 0 ? '#c0392b' : '#f1c40f'; ctx.beginPath(); ctx.moveTo(tx + 20, y1 - 112); ctx.lineTo(tx + 44, y1 - 103 + Math.sin(time * 5 + sd) * 3); ctx.lineTo(tx + 20, y1 - 94); ctx.fill();
    }
    if (!g.open && g.hp < g.maxhp) { ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(g.x - 42, bt + 6, 84, 8); ctx.fillStyle = '#e0a050'; ctx.fillRect(g.x - 41, bt + 7, 82 * g.hp / g.maxhp, 6); }
  }
  function drawLadder(l) { // miejsce na drabinę: stoi, jest właśnie stawiana albo leży pod murem
    var side = l.ox, up = l.open ? 1 : Math.max(0, l.raise) / 2.5, k;
    if (!l.open) { ctx.fillStyle = '#978f7f'; ctx.fillRect(l.x - l.w / 2, l.y - l.h / 2, l.w, l.h); ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 1.5; ctx.strokeRect(l.x - l.w / 2, l.y - l.h / 2, l.w, l.h); for (k = 0; k < 2; k++) { ctx.fillStyle = '#cdc4b2'; if (side) ctx.fillRect(l.x - 8, l.y - 24 + k * 28, 16, 15); else ctx.fillRect(l.x - 22 + k * 28, l.y - 14, 16, 15); } }
    if (!l.open && !up && !(l.raise < 0)) return;
    ctx.save(); ctx.translate(l.x, l.y);
    if (l.raise < 0 && !l.open) { ctx.translate(side * 46, l.oy * 46 + (side ? 0 : 6)); ctx.rotate(side ? 1.4 : 0.15); ctx.globalAlpha = 0.85; rungs(-34, 34, 8, 1); }
    else if (side) { ctx.rotate(Math.PI / 2 - side * 0.12); rungs(side > 0 ? -44 : -12 + 44 - 44 * up * 1.0 - 0, side > 0 ? -44 + 56 * up : 44, 13, 1); }
    else { ctx.rotate(-Math.PI / 2); var from = l.oy > 0 ? -44 : -16, to = l.oy > 0 ? -44 + 66 * up : -16 + 60 * up; rungs(from, to, 13, 1); }
    ctx.restore();
    if (l.open && l.hp < l.maxhp) for (k = 0; k < l.maxhp; k++) circle(l.x - (l.maxhp - 1) * 5 + k * 10, l.y - 30, 3.5, k < l.hp ? '#e0a050' : 'rgba(0,0,0,0.5)', '#3a220e', 1);
    function rungs(a, b2, hw) { // drabina wzdłuż osi x
      if (b2 - a < 6) return;
      ctx.lineCap = 'round'; for (var p = 0; p < 2; p++) { ctx.strokeStyle = p ? '#b07c44' : '#4a2e12'; ctx.lineWidth = p ? 3 : 5.5; ctx.beginPath(); ctx.moveTo(a, -hw); ctx.lineTo(b2, -hw); ctx.moveTo(a, hw); ctx.lineTo(b2, hw); for (var q = a + 5; q < b2; q += 10) { ctx.moveTo(q, -hw); ctx.lineTo(q, hw); } ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
  }
  function renderCastleHud() { // plan zamku: żołnierze, wrogowie i drabiny
    var mk = 132 / CASTLE.w, x0 = W - 142, y0 = 80, i, a;
    if (townMini) { ctx.globalAlpha = 0.88; ctx.drawImage(townMini, x0, y0); ctx.globalAlpha = 1; }
    ctx.strokeStyle = '#d9b45a'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, 132, 96);
    ctx.fillStyle = castle.gate.open ? '#ff4a3a' : '#5a3a1e'; ctx.fillRect(x0 + castle.gate.x * mk - 5, y0 + castle.gate.y * mk - 2, 10, 4);
    for (i = 0; i < castle.ladders.length; i++) { a = castle.ladders[i]; if (a.open || a.raise > 0) circle(x0 + a.x * mk, y0 + a.y * mk, 3.5, Math.floor(time * 4) % 2 ? '#ffb347' : '#ff4a3a', '#400', 1); }
    circle(x0 + castle.flag.x * mk, y0 + castle.flag.y * mk, 3, '#f1c40f', '#6a4a00', 1);
    for (i = 0; i < allies.length; i++) { a = allies[i]; ctx.fillStyle = a.down ? '#888' : a.st === 'idle' ? '#ffffff' : a.st === 'post' ? '#ffe066' : '#ffb36b'; ctx.fillRect(x0 + a.x * mk - 1.5, y0 + a.y * mk - 1.5, 3, 3); }
    for (i = 0; i < enemies.length; i++) circle(x0 + enemies[i].x * mk, y0 + enemies[i].y * mk, 2.2, '#ff4a3a');
    for (i = 0; i < players.length; i++) circle(x0 + players[i].x * mk, y0 + players[i].y * mk, 3, players[i].col.light, '#000', 0.8);
  }
  function renderOrders() { // przy żołnierzach: co zrobi kwadrat
    for (var i = 0; i < players.length; i++) { var p = players[i], o = guardOrder(p); if (o) hint([{ b: 'sq' }, o === 'take' ? 'chodźcie ze mną' : 'zostańcie tu'], p.x, p.y - p.hero.top - 30, 13, p.col.light); }
  }
  function drawFlag(f) {
    var x = f.x, y = f.y, wv = Math.sin(time * 6), k;
    shadow(x, y + 6, 16);
    circle(x, y + 2, 13, '#968e7d', '#5d564a', 2);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 2.5, y - 80, 5, 82);
    circle(x, y - 81, 4, '#f7c948', '#9a7c06', 1.5);
    var fc = f.hurtT > 0 && Math.floor(time * 20) % 2 ? '#ffffff' : '#c0392b';
    ctx.beginPath(); ctx.moveTo(x + 2, y - 76);
    ctx.quadraticCurveTo(x + 22, y - 82 + wv * 4, x + 46, y - 74 + wv * 3);
    ctx.lineTo(x + 46, y - 48 + wv * 3);
    ctx.quadraticCurveTo(x + 22, y - 56 + wv * 4, x + 2, y - 50); ctx.closePath();
    ctx.fillStyle = fc; ctx.fill(); ctx.strokeStyle = '#6e1a12'; ctx.lineWidth = 1.5; ctx.stroke();
    // złote poroże Jeleniowa na fladze
    var cx = x + 24, cy = y - 62 + wv * 3;
    ctx.strokeStyle = '#f7c948'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (k = -1; k <= 1; k += 2) {
      ctx.moveTo(cx + k * 2, cy + 6); ctx.lineTo(cx + k * 8, cy - 6);
      ctx.moveTo(cx + k * 5, cy); ctx.lineTo(cx + k * 10, cy - 1);
      ctx.moveTo(cx + k * 7, cy - 3); ctx.lineTo(cx + k * 5, cy - 9);
    }
    ctx.stroke(); ctx.lineCap = 'butt';
    if (f.hp < f.maxhp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 22, y + 18, 44, 5);
      ctx.fillStyle = '#ffd34d'; ctx.fillRect(x - 22, y + 18, 44 * f.hp / f.maxhp, 5);
    }
  }
  // Morze na Krecim Wybrzeżu: rysowane co klatkę, bo fale się ruszają
  function drawSea() {
    if (!sea) return;
    var x, step = 24;
    ctx.beginPath(); ctx.moveTo(ARENA.x0 - 40, H);
    for (x = ARENA.x0 - 40; x <= ARENA.x1 + 40; x += step) ctx.lineTo(x, shoreY(x));
    ctx.lineTo(ARENA.x1 + 40, H); ctx.closePath();
    ctx.fillStyle = 'rgba(52,128,196,0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4; // piana na brzegu
    ctx.beginPath();
    for (x = ARENA.x0 - 40; x <= ARENA.x1 + 40; x += step) { if (x === ARENA.x0 - 40) ctx.moveTo(x, shoreY(x)); else ctx.lineTo(x, shoreY(x)); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (var k = 0; k < 8; k++) {
      var wx = ARENA.x0 + ((k * 131 + seaT * 20) % (ARENA.x1 - ARENA.x0)), wy = shoreY(wx) + 14 + (k % 3) * 12;
      if (wy > H - 4) continue;
      ctx.beginPath(); ctx.moveTo(wx - 8, wy); ctx.quadraticCurveTo(wx, wy - 4, wx + 8, wy); ctx.stroke();
    }
  }
  function drawHazards() { // gejzery: niebieskie koło ostrzeżenia, potem słup wody
    for (var i = 0; i < hazards.length; i++) {
      var hz = hazards[i];
      if (hz.kind === 'boulder') { drawBoulderHazard(hz); continue; }
      if (hz.kind === 'venom') { drawVenomHazard(hz); continue; }
      if (hz.kind === 'ink') { drawInkHazard(hz); continue; }
      if (hz.kind === 'hex') { drawHexHazard(hz); continue; }
      if (hz.kind === 'icicle') { drawIcicle(hz); continue; }
      if (hz.kind === 'flame') { drawFlameHazard(hz); continue; }
      if (hz.kind === 'soul') { drawSoulFire(hz); continue; }
      if (hz.kind === 'drop') { // kropla z nieba: rosnący cień, spadająca kropla, rozprysk
        if (hz.t > hz.max) continue; // jeszcze nie spada
        if (hz.t > 0) {
          var dk = 1 - hz.t / hz.max, dh = hz.t / hz.max * 260;
          ellipsePath(hz.x, hz.y + 4, hz.r * (0.4 + 0.6 * dk), hz.r * 0.45 * (0.4 + 0.6 * dk));
          ctx.fillStyle = 'rgba(20,60,120,' + (0.15 + 0.3 * dk) + ')'; ctx.fill();
          ctx.strokeStyle = 'rgba(160,220,255,' + (0.4 + 0.5 * dk) + ')'; ctx.lineWidth = 2; ctx.stroke();
          var dy0 = hz.y - dh;
          ctx.beginPath(); ctx.moveTo(hz.x, dy0 - 16); ctx.quadraticCurveTo(hz.x + 8, dy0 - 2, hz.x, dy0 + 4); ctx.quadraticCurveTo(hz.x - 8, dy0 - 2, hz.x, dy0 - 16);
          ctx.fillStyle = 'rgba(80,170,240,0.9)'; ctx.fill(); ctx.strokeStyle = '#e6f6ff'; ctx.lineWidth = 1.5; ctx.stroke();
          circle(hz.x - 2, dy0 - 3, 1.8, '#ffffff');
        } else {
          var sa = 1 + hz.t / 0.4;
          ctx.globalAlpha = Math.max(0, sa);
          ellipsePath(hz.x, hz.y + 4, hz.r * (1.4 - sa * 0.5), hz.r * 0.5 * (1.4 - sa * 0.5));
          ctx.strokeStyle = 'rgba(200,235,255,0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (hz.t > 0) {
        var k = 1 - hz.t / hz.max;
        ellipsePath(hz.x, hz.y + 4, hz.r, hz.r * 0.5);
        ctx.fillStyle = 'rgba(60,150,230,' + (0.15 + 0.25 * k) + ')'; ctx.fill();
        ctx.strokeStyle = 'rgba(200,235,255,' + (0.5 + 0.5 * Math.abs(Math.sin(time * 14))) + ')'; ctx.lineWidth = 3; ctx.stroke();
        ellipsePath(hz.x, hz.y + 4, hz.r * k, hz.r * 0.5 * k); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        var a = 1 + hz.t / 0.4, hh = 70 * a;
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = 'rgba(90,170,235,0.85)';
        ctx.beginPath(); ctx.moveTo(hz.x - 22, hz.y + 4); ctx.lineTo(hz.x - 12, hz.y - hh); ctx.quadraticCurveTo(hz.x, hz.y - hh - 16, hz.x + 12, hz.y - hh); ctx.lineTo(hz.x + 22, hz.y + 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(230,248,255,0.8)'; ctx.fillRect(hz.x - 4, hz.y - hh, 8, hh);
        ctx.globalAlpha = 1;
      }
    }
  }
  function drawFruit(x, y, v) {
    circle(x, y, 7, v < 0.5 ? '#e8402c' : '#f29a22', 'rgba(0,0,0,0.45)', 1.5);
    circle(x - 2.3, y - 2.3, 2, 'rgba(255,255,255,0.7)');
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 1, y - 10); ctx.stroke();
    ctx.fillStyle = '#4f9a3c'; ellipsePath(x + 4, y - 9, 4, 2); ctx.fill();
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

  // --- mapa wyprawy: krainy, drogi i zabudowania
  var MAP = { x0: -1180, y0: -1050, w: 2270, h: 1720 }; // cała mapa; środek (0, 0) = Podgrodzie
  var MAP_Z = 1.5, MAP_VIEW = 428; // powiększenie mapy na ekranie; wysokość widoku mapy, niżej jest panel krainy
  var mapCv = null, mapMini = null, mapIds = null, mapGlow = {};
  // Kolor krainy i to, co w niej rośnie
  var MAP_LOOK = {
    jeleniowylas: ['#9cc274', 'forest'], ksiazece: ['#a9b88c', 'pinewood'], kretonia: ['#c4bd80', 'hills'], laki: ['#b4d67e', 'meadow'], wawoz: ['#d3a077', 'canyon'], droga: ['#9fc07a', 'forest'], egalia: ['#b4b7a4', 'crags'], polnoc: ['#dfeaf1', 'snow'], orlegniazdo: ['#b4b7a4', 'crags'], kurhany: ['#a2a78c', 'barrows'], cmentarzysko: ['#a2a78c', 'barrows'], krypta: ['#a2a78c', 'barrows'], swiniary: ['#b6d490', 'meadow'], szpakowo: ['#b6d490', 'meadow'], lesnowo: ['#8fb47c', 'berrywood'], zlotkowo: ['#e0d272', 'orchard'], bitwa: ['#cdba84', 'meadow'], drzewo: ['#b9d58c', 'meadow'], ruinyzamku: ['#bcbc98', 'rocks'],
    las: ['#a3b064', 'maples'], dolina: ['#e0d272', 'orchard'], oboz: ['#d3b27c', 'savanna'], piaski: ['#dd9a6c', 'desert'], oaza: ['#dd9a6c', 'palms'], jaskinia: ['#b39a7e', 'rocks'],
    bagna: ['#9db886', 'bog'], moczary: ['#7d8d68', 'marsh'], bazyliszek: ['#a89f8e', 'rocks'], rzeczka: ['#b6d490', 'meadow'], skaly: ['#c6c1b2', 'rocks'], statek: ['#c9d6b0', 'meadow'], wybrzeze: ['#ead9a4', 'beach'],
    zamek: ['#c3d694', 'meadow'], jeleniowo: ['#c9cfa4', 'meadow'], jagodkowo: ['#a9ce8c', 'orchard'], jagodkowylas: ['#8fb47c', 'berrywood'], grzybowylas: ['#8a9a8a', 'shroom'], brzozowylas: ['#c4cf8a', 'birch'], szczyty: ['#d9e2ea', 'peaks'], zimowylas: ['#e2ece8', 'snow'], jezioro: ['#d0e4ee', 'snow'], kolce: ['#b7d3e6', 'peaks'],
    sawanny: ['#d9c172', 'savanna'], poscig: ['#cdb062', 'savanna'], wioska: ['#c6dc94', 'meadow'], kopalnie: ['#bba27c', 'rocks'], port: ['#a9b88c', 'pinewood'], morze: ['#a4b48c', 'pinewood'], glebina: ['#a4b48c', 'pinewood'],
    uldahar: ['#b1abc2', 'under'], podziemia: ['#9b93b4', 'under'], pociag: ['#9aa88e', 'pinewood'], bal: ['#ead79a', 'meadow'], slonce: ['#ead9a4', 'beach'], mruczki: ['#d9c172', 'savanna'], borsukowo: ['#c6c1b2', 'rocks'], mewieskaly: ['#b4bcb4', 'rocks'], biala: ['#b4bcb4', 'rocks'], olbrzym: ['#b2d486', 'meadow'], turniej: ['#d2d888', 'meadow'], jajo: ['#b2c2b0', 'rocks'], roj: ['#8c8a62', 'marsh']
  };
  function mapSea(x, y) { // morze na wschodzie (Słoneczne Wybrzeże) i na zachodzie z zatoką statków; plaża Golcówki wystaje z wody
    if (x > 800) return x > 1004 + Math.sin(y * 0.012 + 1) * 16 + Math.sin(y * 0.047) * 7;
    x += 100;
    function el(cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b < 1 + Math.sin(x * 0.09 + y * 0.07) * 0.12; }
    if (el(-762, 94, 66, 46) || el(-694, 58, 52, 17)) return false; // wyspa Golcówki i przesmyk z drogą do Kretowiska
    return x < -722 + Math.sin(y * 0.013) * 30 + Math.sin(y * 0.05) * 7 + 22 * Math.exp(-(y + 215) * (y + 215) / 2500) + 42 * Math.exp(-y * y / 1500) + 46 * Math.exp(-(y - 262) * (y - 262) / 5200) + 56 * Math.exp(-(y + 156) * (y + 156) / 1000) || el(-620, 136, 82, 48);
  }
  function mapRoads(fn) { // każda droga raz
    for (var i = 1; i < STAGES.length; i++) { if (STAGES[i].par) fn(i, STAGES[i].par); alsoOf(i).forEach(function (n) { fn(i, n); }); }
  }
  function inMap(fn) { var keep = ctx; ctx = mapCv.getContext('2d'); ctx.save(); ctx.scale(MAP_Z, MAP_Z); ctx.translate(-MAP.x0, -MAP.y0); fn(); ctx.restore(); ctx = keep; }
  function newCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  var MAP_CELL = 3; // co ile jednostek mapy liczymy, do której krainy należy punkt
  function mapGrid() {
    var w = Math.ceil(MAP.w / MAP_CELL), h = Math.ceil(MAP.h / MAP_CELL), id = new Uint8Array(w * h), i, j;
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) id[j * w + i] = regionAt(MAP.x0 + (i + 0.5) * MAP_CELL, MAP.y0 + (j + 0.5) * MAP_CELL);
    return { w: w, h: h, id: id };
  }
  function regionGlow(n) { // rozjaśnienie krainy, w której stoi drużyna
    if (mapGlow[n]) return mapGlow[n];
    var g = mapIds, cv = newCanvas(g.w, g.h), c = cv.getContext('2d'), im = c.createImageData(g.w, g.h), i, j, k, e;
    for (j = 1; j < g.h - 1; j++) for (i = 1; i < g.w - 1; i++) {
      k = j * g.w + i; if (g.id[k] !== n) continue;
      e = g.id[k - 1] !== n || g.id[k + 1] !== n || g.id[k - g.w] !== n || g.id[k + g.w] !== n;
      im.data[k * 4] = 255; im.data[k * 4 + 1] = e ? 120 : 250; im.data[k * 4 + 2] = e ? 30 : 205; im.data[k * 4 + 3] = e ? 235 : 62;
    }
    c.putImageData(im, 0, 0);
    return (mapGlow[n] = cv);
  }
  // Drobne rysunki na mapie; (x, y) = środek podstawy
  var mapAt = null, mapRoadAt = null; // gdy rysujemy zabudowania: ich miejsce na mapie i test, czy coś stanęłoby na drodze
  function onRoad(x, y) { return !!mapAt && mapRoadAt(mapAt.x + x, mapAt.y + y); }
  function mTree(x, y, r, c, d) { if (onRoad(x, y)) return; ctx.fillStyle = '#6b4a2a'; ctx.fillRect(x - 1, y - r * 0.6, 2, r * 0.7); circle(x, y - r * 1.3, r, c || '#6f9a4c', d || '#48692f', 1); circle(x - r * 0.3, y - r * 1.6, r * 0.42, 'rgba(255,255,210,0.28)'); }
  function mFir(x, y, r, snow) { if (onRoad(x, y)) return; shape([x - r, y, x, y - r * 2.6, x + r, y], '#47705a', '#27463a', 1); if (snow) shape([x - r * 0.5, y - r * 1.3, x, y - r * 2.6, x + r * 0.5, y - r * 1.3], '#fff'); }
  function mPalm(x, y, r) { if (onRoad(x, y)) return; ctx.strokeStyle = '#8a6236'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - r * 0.3, y - r, x + r * 0.2, y - r * 1.8); ctx.stroke(); ctx.strokeStyle = '#4a9a3e'; ctx.lineWidth = 1.7; for (var i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + r * 0.2, y - r * 1.8); ctx.quadraticCurveTo(x + r * (0.2 + i * 0.35), y - r * 2.3, x + r * (0.2 + i * 0.55), y - r * (1.7 - Math.abs(i) * 0.12)); ctx.stroke(); } }
  function mAcacia(x, y, r) { if (onRoad(x, y)) return; ctx.fillStyle = '#7a5630'; ctx.fillRect(x - 1, y - r * 1.4, 2, r * 1.4); blot(x, y - r * 1.6, r * 1.3, r * 0.5, '#9a9a48', '#62602a', 1); }
  function mCactus(x, y) { if (onRoad(x, y)) return; ctx.fillStyle = '#5f9450'; ctx.fillRect(x - 1.5, y - 10, 3, 10); ctx.fillRect(x - 5, y - 6, 4, 2); ctx.fillRect(x - 5, y - 9, 2, 4); ctx.fillRect(x + 1, y - 5, 4, 2); ctx.fillRect(x + 3, y - 8, 2, 4); }
  function mHill(x, y, r, c, d, top) { shape([x - r, y, x - r * 0.35, y - r * 0.85, x, y - r * 1.2, x + r * 0.4, y - r * 0.7, x + r, y], c, d, 1.2); shape([x, y - r * 1.2, x + r * 0.4, y - r * 0.7, x + r, y, x + r * 0.15, y], 'rgba(40,34,40,0.2)'); if (top) shape([x - r * 0.3, y - r * 0.8, x, y - r * 1.2, x + r * 0.32, y - r * 0.8, x + r * 0.08, y - r * 0.68, x - r * 0.1, y - r * 0.8], top); }
  function mPool(x, y, rx, ry, c, d) { blot(x, y, rx, ry, c || '#7fb6cf', d || '#5a8ea8', 1); }
  function mReed(x, y) { ctx.strokeStyle = '#5a6e36'; ctx.lineWidth = 1.2; for (var i = -1; i <= 1; i++) ln2(x + i * 2, y, x + i * 3, y - 7 - (i ? 0 : 2), '#5a6e36', 1.2); }
  function mBirch(x, y, r) { if (onRoad(x, y)) return; ctx.fillStyle = '#f6f3ea'; ctx.fillRect(x - 1.2, y - r * 1.3, 2.4, r * 1.4); ctx.fillStyle = '#3a3734'; ctx.fillRect(x - 1.2, y - r * 0.4, 1.4, 1); ctx.fillRect(x, y - r * 0.8, 1.2, 1); circle(x, y - r * 1.8, r * 0.9, r > 6 ? '#c8b03a' : '#8aae4a', '#586c26', 1); circle(x - r * 0.3, y - r * 2, r * 0.38, 'rgba(255,255,210,0.4)'); }
  function mShroom(x, y, r, c) { if (onRoad(x, y)) return; var C = [['#7a4a9a', '#3a1e50'], ['#2f8a86', '#123c3e'], ['#b8483a', '#54140e']][c % 3]; ctx.fillStyle = '#e6dcc4'; ctx.fillRect(x - r * 0.2, y - r * 1.1, r * 0.4, r * 1.1); ctx.beginPath(); ctx.arc(x, y - r * 1.0, r * 0.85, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = C[0]; ctx.fill(); ctx.strokeStyle = C[1]; ctx.lineWidth = 1; ctx.stroke(); circle(x - r * 0.3, y - r * 1.3, r * 0.14, '#fff'); circle(x + r * 0.28, y - r * 1.45, r * 0.12, '#fff'); }
  function mTenement(x, y, w, h, wall, roof) { rr2(x - w / 2, y - h, w, h, wall, '#3a2c28', 1); shape([x - w / 2 - 1.5, y - h, x - w * 0.34, y - h - 5, x + w * 0.34, y - h - 5, x + w / 2 + 1.5, y - h], roof, '#2a2024', 1); rr2(x - w / 2 - 1, y - h - 0.5, w + 2, 1.6, '#fff6e4'); for (var i = 0; i < Math.floor(h / 5.5); i++) for (var j = -1; j <= 1; j += 2) rr2(x + j * w * 0.24 - 1.2, y - h + 3 + i * 5, 2.4, 3, i || j > 0 ? '#ffe28a' : '#8fc0dc'); rr2(x - 1.4, y - 4.5, 2.8, 4.5, '#4a2c1c'); }
  function mGrave(x, y) { rr2(x - 2.6, y - 6, 5.2, 6, '#b4b6ae', '#4a4c46', 0.9); circle(x, y - 6, 2.6, '#b4b6ae', '#4a4c46', 0.9); ctx.fillStyle = '#b4b6ae'; ctx.fillRect(x - 2, y - 6, 4, 3); }
  function mDead(x, y) { if (onRoad(x, y)) return; ln2(x, y, x, y - 11, '#4a4234', 2); ln2(x, y - 6, x - 5, y - 11, '#4a4234', 1.4); ln2(x, y - 8, x + 4, y - 13, '#4a4234', 1.4); }
  function mHouse(x, y, w, h, wall, roof, snow) { // domek: ściana, dwuspadowy dach, drzwi i okno
    rr2(x - w / 2, y - h, w, h, wall, '#4a3420', 1); shape([x - w / 2 - 1.5, y - h, x - w * 0.22, y - h - w * 0.55, x + w * 0.22, y - h - w * 0.55, x + w / 2 + 1.5, y - h], roof, '#3a2414', 1);
    if (snow) shape([x - w * 0.36, y - h - w * 0.3, x - w * 0.22, y - h - w * 0.55, x + w * 0.22, y - h - w * 0.55, x + w * 0.36, y - h - w * 0.3], '#fff');
    ctx.fillStyle = '#4a2c14'; ctx.fillRect(x - w * 0.3, y - h * 0.65, w * 0.22, h * 0.65); ctx.fillStyle = '#ffe28a'; ctx.fillRect(x + w * 0.1, y - h * 0.72, w * 0.2, h * 0.34);
  }
  function mHut(x, y, r, wall, roof) { rr2(x - r * 0.75, y - r * 0.8, r * 1.5, r * 0.8, wall, '#4a3420', 1); shape([x - r * 1.1, y - r * 0.7, x, y - r * 2, x + r * 1.1, y - r * 0.7], roof, '#4a3014', 1); ctx.fillStyle = '#4a2c14'; ctx.fillRect(x - r * 0.2, y - r * 0.6, r * 0.45, r * 0.6); }
  function mTower(x, y, w, h, wall, roof) { // bez dachu = blanki
    rr2(x - w / 2, y - h, w, h, wall, '#3e3a34', 1);
    if (roof) shape([x - w * 0.7, y - h, x, y - h - w * 1.3, x + w * 0.7, y - h], roof, '#3a1e14', 1); else for (var i = -1; i <= 1; i++) rr2(x + i * w * 0.36 - w * 0.13, y - h - 2.5, w * 0.26, 3, wall, '#3e3a34', 0.8);
    ctx.fillStyle = '#2c2620'; ctx.fillRect(x - 1, y - h * 0.7, 2, 4);
  }
  function mTent(x, y, r, c, d) { shape([x - r, y, x, y - r * 1.5, x + r, y], c, '#4a3018', 1); shape([x - r * 0.3, y, x, y - r * 0.9, x + r * 0.3, y], d || '#4a2c14'); }
  function mFlag(x, y, h, c) { ln2(x, y, x, y - h, '#4a3018', 1.4); shape([x, y - h, x + 8, y - h + 2.5, x, y - h + 5.5], c, '#3a2010', 0.8); }
  function mShip(x, y, k, hull, sail) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); shape([-14, 0, 14, 0, 9, 7, -9, 7], hull, '#2c1a0a', 1.4); ln2(0, 0, 0, -21, '#3a2410', 1.8); shape([1.5, -20, 12, -4, 1.5, -4], sail, '#5a4a36', 1); shape([-1.5, -17, -9, -4, -1.5, -4], sail, '#5a4a36', 1); ctx.restore(); }
  function mFence(x0, x1, y, c) { ln2(x0, y - 3, x1, y - 3, c || '#7a5630', 1.2); for (var x = x0; x <= x1; x += 4) ln2(x, y, x, y - 5, c || '#7a5630', 1.4); }
  function mRow(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i][0], list[i][1], i); }
  // Zabudowania i znaki krain, (0, 0) = miejsce na mapie; drogi dochodzą do środka, podpis jest pod spodem
  var MAP_PLACE = {
    mruczki: function () { mRow([[-18, -2], [1, -7], [19, -1], [-9, 15], [12, 15]], function (x, y, i) { mHouse(x, y, 12, 8, ['#f4dfb0', '#eccf98'][i % 2], ['#c8743a', '#a85a2c'][i % 2]); shape([x - 7, y - 14, x - 5.5, y - 18.5, x - 2.6, y - 14.6], '#c8743a', '#3a2414', 0.8); shape([x + 7, y - 14, x + 5.5, y - 18.5, x + 2.6, y - 14.6], '#c8743a', '#3a2414', 0.8); }); circle(27, 11, 3, '#d8584a', '#6a1a12', 0.9); },
    borsukowo: function () { mFir(-28, 3, 7); mFir(28, 2, 7); mHouse(-13, -3, 14, 9, '#f2f0e8', '#5a6a78'); mHouse(12, -4, 16, 11, '#f2f0e8', '#4a5a68'); mPool(0, 13, 19, 6.5, '#7fd8e0', '#e8e4d8'); mRow([[-8, 11], [6, 14]], function (x, y) { circle(x, y - 1, 2.6, '#f6f4ee', '#26262c', 0.9); ln2(x - 1.2, y - 3, x - 1, y, '#26262c', 0.9); ln2(x + 1.2, y - 3, x + 1, y, '#26262c', 0.9); }); for (var i = -1; i <= 1; i++) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(i * 9, 9); ctx.quadraticCurveTo(i * 9 + 4, 4, i * 9, 0); ctx.quadraticCurveTo(i * 9 - 4, -4, i * 9 + 1, -8); ctx.stroke(); } },
    mewieskaly: function () { crag(ctx, -18, 1, 11, 0.21, ROCK_PAL.grey); crag(ctx, 18, 2, 12, 0.5, ROCK_PAL.grey); crag(ctx, 1, -8, 13, 0.4, ROCK_PAL.grey); mRow([[-19, -15], [3, -27], [22, -16]], function (x, y) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 5, y - 2); ctx.quadraticCurveTo(x - 2.5, y - 6, x, y); ctx.quadraticCurveTo(x + 2.5, y - 6, x + 5, y - 2); ctx.stroke(); ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.stroke(); }); },
    biala: function () { mShip(-40, 8, 0.7, '#2f6fb0', '#ffffff'); mTower(-20, -5, 7, 22, '#fdfdfa', '#2f6fb0'); circle(-20, -23, 2.2, '#ffe28a', '#6a4a10', 0.8); mRow([[-6, -5], [9, -8], [23, -3], [-11, 13], [5, 14], [20, 13]], function (x, y, i) { mHouse(x, y, 12, 9, '#fdfdfa', ['#2f6fb0', '#3f86c4'][i % 2]); }); mFlag(9, -24, 7, '#ffd34d'); },
    swiniary: function () { mRow([[-17, -3], [2, -8], [19, -2]], function (x, y) { mHut(x, y, 8, '#f2c8bc', '#c98a4a'); }); mFence(-24, -4, 13); blot(12, 12, 13, 5, '#8a6238', '#5a3a1c', 1); mRow([[8, 10], [17, 12]], function (x, y) { blot(x, y, 4.4, 3.2, '#f2a7b3', '#8a4a58', 0.9); circle(x + 3, y - 1, 1.6, '#e88a9c', '#8a4a58', 0.6); }); },
    szpakowo: function () { mTree(-15, -10, 10, '#5f9044', '#2f5222'); mTree(15, -11, 10, '#4f8038', '#2f5222'); mRow([[-18, -14], [12, -16], [22, -6]], function (x, y) { rr2(x - 3.4, y - 6, 6.8, 7, '#b98548', '#4a2e12', 0.9); shape([x - 5, y - 6, x, y - 10.5, x + 5, y - 6], '#a8402e', '#4a1a10', 0.9); circle(x, y - 3, 1.4, '#1c120a'); }); mHut(0, 13, 7, '#f0e2c2', '#8a6a3a'); mRow([[-5, -20], [6, -24]], function (x, y) { ln2(x - 4, y - 2, x, y, '#26323e', 1.5); ln2(x, y, x + 4, y - 2, '#26323e', 1.5); }); },
    lesnowo: function () { mFir(-24, 0, 7); mFir(25, 1, 7); mTree(0, -10, 7, '#4f8040', '#2c5022'); mRow([[-11, 4], [12, 3], [0, 16]], function (x, y, i) { ctx.beginPath(); ctx.arc(x, y, 8, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = ['#6f9a4a', '#7fa856', '#6f9a4a'][i]; ctx.fill(); ctx.strokeStyle = '#33501e'; ctx.lineWidth = 1.1; ctx.stroke(); circle(x, y - 2.6, 2.6, '#8a5a30', '#3a2410', 0.9); }); },
    zlotkowo: function () { mRow([[-18, -2], [1, -7], [19, -1]], function (x, y) { mHouse(x, y, 13, 9, '#fbeab4', '#e0a82a'); }); mTree(-21, 15, 6, '#7fa83e', '#4c6a1e'); mTree(21, 15, 6, '#7fa83e', '#4c6a1e'); circle(-23, 7, 1.4, '#ffd34d'); circle(20, 8, 1.4, '#ffd34d'); mHouse(0, 14, 10, 7, '#fbeab4', '#e0a82a'); circle(1, -20, 3, '#ffd34d', '#8a6a10', 0.9); },
    kurhany: function () { mRow([[-17, 1, 13], [14, -3, 16], [2, 15, 10]], function (x, y, i) { var r = [13, 16, 10][i]; ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#8a9a68'; ctx.fill(); ctx.strokeStyle = '#4a5436'; ctx.lineWidth = 1.2; ctx.stroke(); rr2(x - 4, y - 6, 8, 6, '#2c2a24', '#8a8a7c', 1.4); }); mDead(-28, 12); mDead(27, 13); },
    cmentarzysko: function () { mFence(-28, 28, -8, '#3c4048'); mRow([[-20, 2], [-7, -1], [7, 1], [20, 0], [-14, 13], [1, 14], [15, 13]], mGrave); mDead(-29, 6); mDead(28, 8); rr2(-5, -20, 10, 11, '#9a9c98', '#3a3c3a', 1); shape([-7, -20, 0, -27, 7, -20], '#5a5e6a', '#2a2c34', 1); },
    krypta: function () { mHill(0, 12, 26, '#8a8878', '#3a3a32', '#a8a694'); rr2(-9, -8, 18, 20, '#a9a79a', '#3a3a34', 1.2); shape([-12, -8, 0, -17, 12, -8], '#bdbbae', '#3a3a34', 1.2); rr2(-5, -1, 10, 13, '#10160f'); circle(-2, 5, 1.3, '#7dff9a'); circle(2.4, 5, 1.3, '#7dff9a'); mRow([[-20, 15], [19, 15]], function (x, y) { ln2(x - 5, y, x + 5, y - 3, '#efe8d0', 2); circle(x - 5, y, 1.6, '#efe8d0'); circle(x + 5, y - 3, 1.6, '#efe8d0'); }); },
    egalia: function () { mHill(-13, 6, 17, '#8f8a80', '#4a453c', '#fff'); mHill(12, 4, 21, '#9c958c', '#4a453c', '#fff'); mFlag(12, -20, 11, '#2f5f9a'); },
    orlegniazdo: function () { mHill(0, 15, 29, '#8f8a80', '#4a453c', '#c8c2b6'); mTower(-13, -4, 7, 17, '#b9b4a8', '#2f5f9a'); mTower(13, -4, 7, 17, '#b9b4a8', '#2f5f9a'); rr2(-12, -14, 24, 13, '#a9a498', '#3e3a34', 1.1); for (var i = 0; i < 4; i++) rr2(-10.5 + i * 5.8, -17, 3.4, 3.4, '#a9a498', '#3e3a34', 0.8); mTower(0, -8, 9, 20, '#c4bfb2', '#2f5f9a'); rr2(-3, -7, 6, 7, '#2a2018'); mFlag(0, -40, 7, '#ffd34d'); mTent(-25, 17, 6, '#a8503a'); mTent(24, 17, 6, '#a8503a'); },
    kumaki: function () { // piramida nad ciemną wodą
      blot(0, 6, 31, 15, '#46625c', '#26382f', 1.2); for (var i = 0; i < 4; i++) { rr2(-18 + i * 4.2, 4 - i * 6, 36 - i * 8.4, 6.2, i % 2 ? '#7f866c' : '#8d9478', '#32382a', 1); rr2(-17 + i * 4.2, 6 - i * 6, 34 - i * 8.4, 1.4, i % 2 ? '#a8402e' : '#2f9a8a'); }
      rr2(-4.5, -24, 9, 10, '#8d9478', '#32382a', 1); rr2(-7, -26.5, 14, 3, '#d8a83a', '#6a4a10', 0.8); rr2(-1.8, -20, 3.6, 30, '#7fd4ea'); shape([-5, -26, -3, -31, 0, -27.5, 3, -31, 5, -26], '#2f9a6a', '#164a34', 0.8);
      mRow([[-24, 14], [23, 12], [27, 0]], function (x, y, i) { rr2(x - 5, y - 8, 10, 8, '#8d9478', '#32382a', 1); rr2(x - 6, y - 9.5, 12, 2.6, i % 2 ? '#a8402e' : '#2f9a8a', '#32382a', 0.7); rr2(x - 1.4, y - 4.5, 2.8, 4.5, '#241c12'); }); mReed(-31, 4); mReed(31, 16);
    },
    grzybowylas: function () { mPool(-10, 9, 15, 5.5, '#4f6e70', '#34484c'); mRow([[-20, 0, 9, 0], [0, -4, 13, 1], [19, 2, 10, 2], [-26, 14, 7, 2], [11, 16, 9, 0], [27, 15, 7, 1]], function (x, y, i) { mShroom(x, y, [9, 13, 10, 7, 9, 7][i], i); }); for (var i = 0; i < 9; i++) circle(-26 + i * 6.5, -22 + i * 5 % 16, 1.1, i % 2 ? '#c8ffe6' : '#ffe9a0'); },
    brzozowylas: function () { mRow([[-23, -3], [-8, -8], [9, -8], [24, -3], [-27, 14], [-13, 10], [14, 11], [28, 14], [0, 17]], function (x, y, i) { mBirch(x, y, 5.5 + i % 3); }); shape([-4, 4, 4, 4, 4, -1, 0, -5, -4, -1], '#8c95a5', '#2a2f38', 1); },
    jagodkowylas: function () { mRow([[-20, -5], [2, -9], [22, -5], [-28, 12], [28, 12]], function (x, y, i) { if (i % 2) mFir(x, y, 7); else mTree(x, y, 7, '#4f8040', '#2c5022'); }); mRow([[-10, 6], [10, 4], [-1, 16], [17, 16], [-17, 17]], function (x, y) { blot(x, y - 3, 7, 5, '#4a8a3c', '#28501e', 1); for (var f = 0; f < 5; f++) circle(x - 4 + f * 2, y - 2 - f % 2 * 3, 1.2, '#3f4fc0', '#1c2470', 0.4); }); },
    roj: function () {
      blot(0, 5, 33, 15, '#4a5f68', '#2c3a42', 1.2); blot(0, 5, 25, 10, '#8a8456', '#4e4632', 1); shape([-9, 8, -11, -7, -6, -20, -2, -13, 2, -18, 9, -8, 10, 8], '#b0842e', '#3a2a10', 1.3); mRow([[-4, 2], [3, 2], [-1, -4], [5, -4], [-6, -4], [-4, -10], [2, -10]], function (x, y, i) { circle(x, y, 2.3, i % 3 ? '#4a3414' : '#ffb52a', '#6a4a1a', 0.7); }); shape([-21, 8, -20, 0, -15, 3, -14, 9], '#9a7434', '#3a2a10', 1); shape([15, 8, 17, -1, 21, 9], '#9a7434', '#3a2a10', 1);
      blot(-9, -30, 10, 5, '#5f6a7c'); blot(5, -32, 12, 6, '#6f7a8c'); shape([4, -27, -1, -18, 3, -18, 0, -9, 9, -21, 5, -21, 8, -27], '#ffe14a', '#8a6a10', 0.8);
    },
    podgrodzie: function () { // drewniane domy za palisadą na kamiennym murku
      blot(0, 2, 32, 18, '#d9c493', '#a5884e', 1);
      function pale(a) { var x = Math.cos(a) * 32, y = 3 + Math.sin(a) * 18; rr2(x - 2, y - 3, 4, 4, '#a39c8e', '#4e473c', 0.7); shape([x - 1.7, y - 3, x - 1.7, y - 8, x, y - 10.5, x + 1.7, y - 8, x + 1.7, y - 3], '#9a6c3c', '#4a2e14', 0.7); }
      for (var i = 0; i <= 14; i++) pale(Math.PI + i * Math.PI / 14);
      mRow([[-11, -6], [13, -5], [1, -3], [-19, 6], [19, 7], [-6, 12], [9, 13]], function (x, y, i) { var w = i === 2 ? 9 : 12; mHouse(x, y, w, i === 2 ? 14 : 7, ['#b0804c', '#9c6c3c', '#c09058'][i % 3], ['#6e5230', '#7d6038', '#5e4628'][i % 3]); ln2(x - w / 2, y - 3, x + w / 2, y - 3, 'rgba(60,34,12,0.5)', 0.7); });
      for (i = 1; i < 14; i++) if (i < 6 || i > 8) pale(i * Math.PI / 14); mFlag(1, -22, 9, '#f2c230');
    },
    castelvetrano: function () {
      shape([-28, 2, -11, -22, 6, 2], '#e6c27e', '#7a5528', 1.2); shape([-11, -22, 6, 2, -4, 2], '#c99c5e');
      mRow([[12, -5, 12, 9], [24, 1, 11, 8], [2, 9, 13, 9], [-14, 11, 12, 8], [17, 13, 13, 9]], function (x, y, i) { var h = 8 + i % 2 * 2; rr2(x - 6, y - h, 12, h, i % 2 ? '#e8cd98' : '#d9b47a', '#7a5528', 1); ctx.fillStyle = '#2a8a9a'; ctx.fillRect(x - 6, y - h, 12, 2); ctx.fillStyle = '#4a2c14'; ctx.fillRect(x - 1.5, y - 5, 3.5, 5); }); mPalm(-25, 13, 8); mPalm(30, 12, 7);
    },
    lisiahuta: function () {
      mRow([[-25, -4], [27, -2], [-27, 12]], function (x, y, i) { mTree(x, y, 6, i % 2 ? '#e0a838' : '#d2702a', '#7a3a10'); });
      mHouse(-12, -5, 12, 8, '#b56a4c', '#5a4a4c'); shape([5, -4, 7, -26, 13, -26, 15, -4], '#93523c', '#3a1a10', 1.2); mHouse(18, 2, 12, 8, '#a85c40', '#5a4a4c');
      mHouse(-16, 11, 12, 8, '#a85c40', '#6a5250'); mHouse(2, 9, 15, 9, '#b56a4c', '#5a4a4c'); ctx.fillStyle = '#ff9a2a'; ctx.fillRect(-4, 4, 4, 5); mHouse(19, 14, 11, 7, '#b56a4c', '#6a5250');
    },
    barbarzyncy: function () {
      mFir(-28, 2, 6, true); mFir(28, 0, 6, true); mHouse(-9, -4, 18, 8, '#8a6038', '#6a4a30', true); mHouse(14, 1, 16, 8, '#7a5230', '#6a4a30', true); mHouse(-17, 11, 16, 8, '#8a6038', '#6a4a30', true); mHouse(6, 14, 18, 8, '#7a5230', '#6a4a30', true); mFence(-30, -26, 14); mFence(22, 30, 14);
    },
    kretowisko: function () { // rząd kamienic, przed nimi bulwar z latarniami
      mRow([[-22, 0, 0], [-9, -3, 0], [5, -2, 0], [20, 0, 0], [-14, 16, 0], [1, 17, 0], [16, 16, 0]], function (x, y, i) { mTenement(x, y, 12.5, [17, 22, 19, 16, 14, 17, 13][i], ['#d98a7a', '#ecd9a8', '#a8c4b8', '#c4b0d8', '#e8c088', '#d8a8a0', '#b8c8dc'][i], i % 2 ? '#4a5262' : '#5e4450'); }); ln2(27, 17, 27, 8, '#2a2a30', 1.3); circle(27, 7, 1.9, '#ffe28a', '#5a3a1e', 0.7);
    },
    laki: function () { mHut(-12, -5, 7, '#f0e2c2', '#c9a24e'); mFence(-2, 22, -6); mTree(26, -8, 6); for (var i = 0; i < 16; i++) circle(-26 + (i * 17) % 52, 7 + (i * 7) % 12, 1.6, ['#fff', '#ffd34d', '#ff8ac0'][i % 3], 'rgba(60,80,30,0.5)', 0.6); ln2(17, 10, 17, 1, '#7a5630', 1.6); ln2(13, 4, 21, 4, '#7a5630', 1.6); circle(17, 0, 2.4, '#e8c878', '#7a5630', 0.8); },
    wawoz: function () { mHill(-18, -4, 14, '#b06a48', '#6a3822', '#d79c70'); mHill(19, -5, 15, '#a86040', '#6a3822', '#d79c70'); mHill(-22, 17, 10, '#b87650', '#6a3822'); mHill(23, 17, 11, '#b06a48', '#6a3822'); for (var i = 0; i < 4; i++) rr2(-9 + i * 5, 11, 4.6, 4, '#a89a86', '#4e463c', 0.8); },
    droga: function () { mRow([[-25, -6], [-14, -11], [2, -13], [16, -10], [27, -5], [-24, 17], [26, 17]], function (x, y, i) { mTree(x, y, 6.5, i % 2 ? '#4f7a38' : '#5f8c42', '#2f4f22'); }); rr2(-9, -2, 16, 7, '#a8743c', '#4a2e12', 1.2); shape([-9, -2, -8, -10, 6, -10, 7, -2], '#f3ead2', '#6a5230', 1); circle(-5, 6, 3, '#7a5630', '#3a2410', 1.2); circle(4, 6, 3, '#7a5630', '#3a2410', 1.2); },
    bitwa: function () { mTent(-20, -3, 8, '#c8403a'); mTent(-9, 12, 8, '#d8583a'); mTent(20, -4, 8, '#5a78b0'); mTent(13, 13, 8, '#4a68a0'); mFlag(-10, -4, 15, '#c0301a'); mFlag(9, -4, 15, '#3a6ad0'); ln2(-5, 4, 5, -5, '#5a5f68', 1.8); ln2(5, 4, -5, -5, '#5a5f68', 1.8); },
    drzewo: function () { ln2(0, -3, 0, -14, '#e8e4da', 4); mTree(0, -8, 10, '#f6f4ec', '#a8a294'); mHouse(-19, 0, 12, 8, '#f4f1ea', '#8a6a3a'); mHouse(19, 0, 12, 8, '#f4f1ea', '#8a6a3a'); mHouse(-10, 14, 12, 8, '#efe8d8', '#7a5a30'); mHouse(13, 14, 12, 8, '#f4f1ea', '#8a6a3a'); },
    ruinyzamku: function () { shape([-22, 10, -22, -15, -17, -12, -13, -19, -10, -5, -2, -2, 4, -6, 9, -3, 11, -16, 16, -20, 21, -12, 22, 10], '#a39a88', '#4a443a', 1.4); shape([-5, 10, -5, 3, 0, 0, 5, 3, 5, 10], '#3e3a33'); circle(-26, 11, 3, '#8f8b82', '#4a443a', 0.8); circle(27, 12, 4, '#8f8b82', '#4a443a', 0.8); ctx.fillStyle = '#5f8c42'; ctx.fillRect(-21, 2, 4, 8); ctx.fillRect(13, 4, 5, 6); },
    las: function () { mRow([[-10, -12], [6, -14], [-24, -4], [20, -6], [-14, 0], [12, 0], [30, 4], [-29, 11], [-17, 15], [18, 14], [28, 16]], function (x, y, i) { if (i % 5 === 3) mFir(x, y, 7); else mTree(x, y, 7.5, i % 2 ? '#4f8038' : i % 4 ? '#d9562a' : '#c03a22', i % 2 ? '#274a1e' : '#6a180c'); }); }, // czerwone klony
    dolina: function () { mRow([[-22, -6], [-7, -8], [9, -8], [24, -6], [-24, 13], [-10, 16], [10, 16], [25, 13]], function (x, y, i) { mTree(x, y, 6, '#7fa83e', '#4c6a1e'); circle(x - 2, y - 7, 1.4, '#e8402c'); circle(x + 2.5, y - 9, 1.4, i % 2 ? '#f29a22' : '#e8402c'); }); },
    oboz: function () { mRow([[-17, -4], [2, -9], [19, -4], [-14, 13], [16, 13]], function (x, y, i) { mTent(x, y, 9, i % 2 ? '#a3703c' : '#b98548'); }); ln2(-5, 6, 5, 3, '#5a3a1e', 2.4); ln2(5, 6, -5, 3, '#5a3a1e', 2.4); for (var i = 0; i < 9; i++) if (i !== 4) shape([-29 + i * 7, 20, -29 + i * 7, 13, -26.5 + i * 7, 10, -24 + i * 7, 13, -24 + i * 7, 20], '#8a5f34', '#4a2e12', 0.9); },
    piaski: function () { mRow([[-16, 0, 0], [15, -6, 0], [-4, 14, 0], [22, 12, 0]], function (x, y) { ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.quadraticCurveTo(x - 3, y - 13, x + 3, y - 9); ctx.quadraticCurveTo(x + 6, y - 3, x + 14, y); ctx.closePath(); ctx.fillStyle = '#c8703e'; ctx.fill(); ctx.strokeStyle = '#7a3a1c'; ctx.lineWidth = 1; ctx.stroke(); }); mCactus(-26, 9); mCactus(28, -4); mCactus(6, -13); },
    oaza: function () { mPool(4, 3, 19, 9, '#5fbcd0', '#2f8298'); mPalm(-17, 4, 10); mPalm(-9, -4, 9); mPalm(21, -2, 10); mPalm(26, 10, 9); mPalm(-20, 16, 8); mTent(9, -8, 7, '#f3ead2'); },
    jaskinia: function () { mHill(0, 12, 27, '#8f765c', '#46362a', '#ac8e6c'); ctx.beginPath(); ctx.arc(0, 5, 9, Math.PI, 0, false); ctx.lineTo(9, 12); ctx.lineTo(-9, 12); ctx.closePath(); ctx.fillStyle = '#17110c'; ctx.fill(); mRow([[-4, 11], [0, 9], [4, 11], [0, 12]], function (x, y) { circle(x, y, 2.4, '#f7d04a', '#8a6a10', 0.7); }); },
    bagna: function () { mPool(-14, 2, 13, 6, '#5f9a92', '#3f6e66'); mPool(17, 10, 12, 5, '#8ab84a', '#567a28'); ln2(9, -2, 9, 4, '#5a3a1e', 1.6); ln2(18, -2, 18, 4, '#5a3a1e', 1.6); mHut(13.5, -2, 8, '#a8743c', '#7a8a4a'); mRow([[-25, 6], [-4, 5], [28, 6], [-18, 14]], mReed); ctx.fillStyle = '#efe6d2'; ctx.fillRect(-9, -10, 4, 7); shape([-15, -9, -12, -15, -7, -17, -2, -15, 1, -9], '#c8302a', '#6a1410', 1); circle(-9, -13, 1.3, '#fff'); circle(-4, -12, 1.1, '#fff'); },
    moczary: function () { mPool(-12, 4, 16, 7, '#3e4e3e', '#2a362a'); mPool(18, 9, 13, 6, '#34443a', '#2a362a'); mPool(8, -9, 12, 5, '#3e4e3e', '#2a362a'); mRow([[-22, 0], [-5, 0], [15, 5], [26, 3], [2, -10]], mDead); mRow([[-27, 11], [6, 12]], mReed); },
    bazyliszek: function () { blot(0, 6, 28, 11, '#5e564a', '#3a342c', 1); mRow([[-20, 4, 0], [-9, 0, 0], [9, 0, 0], [20, 4, 0]], function (x, y, i) { var h = [15, 21, 12, 18][i]; rr2(x - 2.5, y - h, 5, h, '#b5ac9a', '#4a443a', 1); rr2(x - 4, y - h - 3, 8, 3, '#c9c0ae', '#4a443a', 1); }); circle(-4, 8, 2, '#ffe14a', '#3a2a08', 0.8); circle(4, 8, 2, '#ffe14a', '#3a2a08', 0.8); },
    rzeczka: function () { mHouse(24, -13, 13, 9, '#efe0bc', '#8a5a34'); circle(13, -17, 6, null, '#5a3a1e', 2); ln2(7, -17, 19, -17, '#5a3a1e', 1.4); ln2(13, -23, 13, -11, '#5a3a1e', 1.4); mTree(-27, -9, 6); mTree(-26, 20, 6); mTree(27, 19, 5.5); },
    skaly: function () { crag(ctx, -17, 0, 10, 0.21, ROCK_PAL.grey); crag(ctx, 19, 2, 11, 0.5, ROCK_PAL.grey); crag(ctx, -12, 13, 7, 0.83, ROCK_PAL.grey); crag(ctx, 2, -9, 10, 0.4, ROCK_PAL.grey); mRow([[-19, -14], [6, -24], [22, -14]], function (x, y) { ctx.strokeStyle = '#333'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - 4, y - 2); ctx.quadraticCurveTo(x - 2, y - 5, x, y); ctx.quadraticCurveTo(x + 2, y - 5, x + 4, y - 2); ctx.stroke(); }); },
    statek: function () { mShip(-12, -3, 1, '#8b5a2b', '#fff'); mShip(13, 10, 1, '#3a201a', '#3a3a42'); },
    wybrzeze: function () { mHut(-15, -2, 8, '#d9b47a', '#c9a24e'); mPalm(18, -3, 9); mRow([[-2, -6], [8, 12], [-18, 14], [24, 11]], function (x, y) { ctx.beginPath(); ctx.arc(x, y, 5, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#8a6238'; ctx.fill(); ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 1; ctx.stroke(); }); },
    zamek: function () { mTower(0, -5, 14, 20, '#b8ae9a', '#c0392b'); rr2(-22, -8, 44, 17, '#a99f8c', '#3e3a34', 1.2); for (var i = 0; i < 7; i++) rr2(-20 + i * 6.2, -11, 3.4, 3.4, '#a99f8c', '#3e3a34', 0.8); mTower(-22, 11, 10, 25, '#bdb3a0'); mTower(22, 11, 10, 25, '#bdb3a0'); ctx.beginPath(); ctx.arc(0, 2, 5, Math.PI, 0, false); ctx.lineTo(5, 9); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fillStyle = '#5a3a1e'; ctx.fill(); mFlag(0, -42, 8, '#c0392b'); },
    jeleniowo: function () { // kamienice za kamiennym murem
      function wall(x, y, w) { rr2(x, y, w, 6, '#a39e98', '#3e3a38', 1); for (var i = 0; i * 5 < w - 2; i++) rr2(x + 0.6 + i * 5, y - 2.4, 2.8, 2.8, '#a39e98', '#3e3a38', 0.7); }
      wall(-30, -15, 60); mRow([[-20, -1], [-8, -3], [5, -2], [18, -1], [-14, 13], [0, 14], [13, 13]], function (x, y, i) { mTenement(x, y, 11.5, [16, 21, 18, 15, 13, 16, 14][i], ['#e0b088', '#ead8b0', '#c98a78', '#c8d0bc', '#d8c0dc', '#ecd9a8', '#b8c4d4'][i], ['#8a3f34', '#4e5a6e', '#6f4a5e'][i % 3]); });
      wall(-31, 14, 25); wall(6, 14, 25); mTower(-31, 19, 7, 15, '#b3aea6', '#8a3f34'); mTower(31, 19, 7, 15, '#b3aea6', '#8a3f34'); mTower(-30, -8, 6, 12, '#b3aea6', '#8a3f34'); mTower(30, -8, 6, 12, '#b3aea6', '#8a3f34');
    },
    jeleniowylas: function () { mRow([[-24, -4], [-10, -10], [10, -11], [25, -4], [-28, 12], [28, 12], [-15, 17], [16, 17]], function (x, y, i) { if (i % 3 === 2) mFir(x, y, 7); else mTree(x, y, 7, i % 2 ? '#4f8038' : '#5f9044', '#2f5222'); }); // rogacz na polanie
      blot(1, 5, 7, 4, '#9a6636', '#4a2c12', 1); mRow([[-3, 8], [5, 8]], function (x, y) { ln2(x, y, x, y + 5, '#4a2c12', 1.5); }); circle(-6, -1, 3.2, '#a87040', '#4a2c12', 1); for (var k = -1; k <= 1; k += 2) { ln2(-6, -4, -6 + k * 5, -11, '#5a3a1c', 1.3); ln2(-6 + k * 3, -8, -6 + k * 7, -8.5, '#5a3a1c', 1.1); } },
    ksiazece: function () { mRow([[-26, -4], [-14, -11], [14, -10], [27, -3], [-27, 14], [26, 15], [13, 17]], function (x, y) { mFir(x, y, 7); }); crag(ctx, -13, 13, 6, 0.4, ROCK_PAL.grey); mTower(0, 6, 9, 20, '#d8d8d2', '#3f5a7c'); mFlag(0, -25, 7, '#2f6fa8'); },
    cezarea: function () { mTower(-21, -4, 7, 25, '#f4f0e6', '#b03a30'); circle(-21, -30, 2.4, '#ffe28a', '#6a4a10', 0.8); mRow([[-7, -3], [6, -5], [20, -2], [-14, 14], [0, 15], [14, 14]], function (x, y, i) { mTenement(x, y, 12.5, [17, 21, 16, 13, 16, 14][i], ['#f4f0e6', '#e4e8ea', '#efe6d2'][i % 3], ['#3f5064', '#566878'][i % 2]); }); mFir(29, 8, 6); mFir(-28, 13, 6); mFlag(6, -30, 7, '#2f6fa8'); },
    kretonia: function () { mHill(-15, 2, 15, '#b3a262', '#6e6030', '#d2c68a'); mHill(12, -2, 18, '#a89858', '#665828', '#ccc084'); mRow([[-22, 13], [-8, 15], [8, 14], [22, 12]], function (x, y, i) { ctx.beginPath(); ctx.arc(x, y, 5.5 - i % 2, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#7a5836'; ctx.fill(); ctx.strokeStyle = '#46301a'; ctx.lineWidth = 1; ctx.stroke(); }); mFlag(12, -23, 9, '#7a4a9a'); circle(8, 8.5, 2.6, '#3e3a44', '#1a181e', 0.7); circle(8, 9.4, 1, '#f0a8a0'); },
    golcowka: function () { rr2(-47, 4, 24, 4, '#a87a48', '#4a2e12', 1); mShip(-41, -5, 0.7, '#b8483a', '#fff6e0'); mShip(-38, 17, 0.6, '#2f6f8a', '#f0d0a0'); mRow([[-14, -3], [1, -7], [16, -3], [-10, 13], [5, 14], [20, 12]], function (x, y, i) { [-4, 0, 4].forEach(function (q) { ln2(x + q, y - 1, x + q, y + 3, '#4a2e12', 1.4); }); mHouse(x, y, 12, 8, ['#d8584a', '#4a94b0', '#e8b84a'][i % 3], ['#5a4a42', '#6a5a50'][i % 2]); }); mFlag(1, -20, 7, '#ff9ab0'); },
    jagodkowo: function () { mHouse(-16, -3, 12, 8, '#f0e2c2', '#7a5ab0'); mHouse(5, -7, 12, 8, '#efe0bc', '#6a4aa0'); mHouse(20, 3, 12, 8, '#f0e2c2', '#7a5ab0'); mPool(-3, 9, 9, 4); mRow([[-23, 12], [-15, 16], [13, 16], [24, 15]], function (x, y) { circle(x, y - 4, 4.6, '#4f8a3c', '#2f5a22', 1); circle(x - 1.5, y - 5, 1.2, '#4a5ad8'); circle(x + 1.8, y - 3, 1.2, '#4a5ad8'); circle(x + 0.5, y - 6.5, 1.2, '#4a5ad8'); }); },
    szczyty: function () { mHill(-15, 4, 18, '#8494a8', '#3f4c5e', '#fff'); mHill(15, 2, 21, '#75859a', '#3f4c5e', '#fff'); mHouse(-3, 13, 11, 6, '#8a6038', '#6a4a30', true); },
    zimowylas: function () { mRow([[-22, -5], [-9, -10], [8, -10], [22, -6], [-28, 10], [28, 9], [-17, 16], [19, 16]], function (x, y) { mFir(x, y, 7, true); }); mHouse(0, 8, 12, 7, '#8a6038', '#6a4a30', true); },
    jezioro: function () { mPool(0, 3, 28, 13, '#a9dcf0', '#5f9fc0'); ln2(-14, 0, -2, 4, '#fff', 1.4); ln2(4, -3, 14, 2, '#fff', 1.4); ln2(-4, 9, 8, 7, '#fff', 1.2); mFir(-28, -4, 6, true); mFir(27, -5, 6, true); mHut(4, -8, 6, '#8a6038', '#e8f2f8'); },
    kolce: function () { mRow([[-20, 5, 0], [-9, -2, 0], [3, -5, 0], [15, 0, 0], [25, 8, 0], [-13, 15, 0], [13, 15, 0]], function (x, y, i) { var h = [20, 26, 32, 25, 16, 13, 14][i]; shape([x - 5, y, x, y - h, x + 5, y], '#d4f2ff', '#3a7aa8', 1.2); shape([x, y - h, x + 5, y, x + 1, y], '#8fc8e6'); }); },
    sawanny: function () { mAcacia(-20, 2, 8); mAcacia(23, 12, 8); mAcacia(-15, 17, 6); for (var i = 0; i < 6; i++) blot(9 + Math.sin(i * 1.3) * 2.5, -23 + i * 5, 12 - i * 1.9, 2.8, i % 2 ? '#8d95a5' : '#b9c0cc', '#4a5262', 0.9); },
    poscig: function () { mHouse(-15, -4, 18, 9, '#a8743c', '#7a4a24'); mFence(2, 28, -4); mFence(-28, -8, 14); mFence(8, 28, 14); mAcacia(24, -8, 7); ctx.strokeStyle = '#6a707c'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(9, 3, 4.5, Math.PI * 0.8, Math.PI * 2.2, false); ctx.stroke(); },
    wioska: function () { mRow([[-17, -4], [1, -8], [18, -3], [-13, 12], [12, 13]], function (x, y) { mHut(x, y, 7.5, '#f0e2c2', '#d2a84e'); }); mFence(-30, -22, 14); mFence(22, 30, 14); circle(-1, 6, 2.6, '#e8a860', '#6a3a14', 0.8); circle(3, 8, 2.2, '#f0c890', '#6a3a14', 0.8); },
    kopalnie: function () { mHill(3, 6, 23, '#8a7258', '#40301f'); ctx.beginPath(); ctx.arc(3, 0, 6.5, Math.PI, 0, false); ctx.lineTo(9.5, 6); ctx.lineTo(-3.5, 6); ctx.closePath(); ctx.fillStyle = '#17100a'; ctx.fill(); ctx.strokeStyle = '#9a6a34'; ctx.lineWidth = 2; ctx.stroke(); mHouse(-22, 5, 11, 7, '#c9ab78', '#6a4a30'); mHouse(25, 11, 11, 7, '#c9ab78', '#6a4a30'); ln2(1, 6, -5, 17, '#5a3a1e', 1.2); ln2(5, 6, 1, 17, '#5a3a1e', 1.2); rr2(-8, 11, 9, 5, '#6a707c', '#2c3038', 1); circle(-5, 10.5, 2, '#f7cf4a', '#8a6210', 0.7); circle(-2, 10.5, 2, '#f7cf4a', '#8a6210', 0.7); },
    port: function () { rr2(-46, 3, 30, 4, '#a87a48', '#4a2e12', 1); mShip(-41, -4, 0.7, '#8b5a2b', '#fff'); mShip(-36, 15, 0.6, '#5a3a2a', '#f0d0a0'); mTower(-13, -7, 7, 19, '#f3ead8', '#c0392b'); mHouse(2, -6, 12, 9, '#f3e6c8', '#3f7a9a'); mHouse(17, -3, 12, 9, '#efd8b0', '#c0583a'); mHouse(-7, 13, 12, 8, '#efd8b0', '#c0583a'); mHouse(9, 13, 12, 9, '#f3e6c8', '#3f7a9a'); mHouse(24, 12, 11, 8, '#efd8b0', '#c0583a'); },
    morze: function () { mShip(0, 3, 1.35, '#7a4c24', '#fff6e0'); mShip(-24, 12, 0.6, '#2c2420', '#3a3a42'); mShip(23, 14, 0.6, '#2c2420', '#3a3a42'); },
    glebina: function () { blot(0, 4, 32, 15, '#33628c', '#234a6e', 1.2); for (var i = -1; i <= 1; i++) { var P = []; for (var q = 0; q < 7; q++) P.push({ x: i * 15 + Math.sin(q * 0.8 + i) * 4 + i * q * 0.6, y: 10 - q * (i ? 4.2 : 5.2), r: 5 - q * 0.55 }); tube(P, '#a8487c', '#4a1636', '#f0b0c8'); } },
    uldahar: function () { shape([-24, 9, -24, -8, -18, -8, -18, -14, -12, -11, -10, -2, -5, -2, -5, -21, 0, -17, 5, -23, 7, -4, 13, -2, 13, -13, 19, -10, 24, -4, 24, 9], '#77728a', '#26232e', 1.4); ctx.beginPath(); ctx.arc(1, 2, 5, Math.PI, 0, false); ctx.lineTo(6, 9); ctx.lineTo(-4, 9); ctx.closePath(); ctx.fillStyle = '#17141d'; ctx.fill(); for (var i = 0; i < 5; i++) drawGem(-20 + i * 10, 14, 4.5, GEMS[i].col); },
    podziemia: function () { mHill(0, 12, 25, '#6f6690', '#2c263c', '#9a92b4'); ctx.beginPath(); ctx.arc(0, 5, 8, Math.PI, 0, false); ctx.lineTo(8, 12); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fillStyle = '#120e1c'; ctx.fill(); drawGem(-19, 9, 7, '#b06aff'); drawGem(20, 10, 7, '#7a5aff'); drawGem(13, 14, 4.5, '#d08aff'); },
    pociag: function () { // kręty tor wśród świerków i mały pociąg
      var tr = [[7, '#5a5048'], [4.6, '#8a7a68'], [3, '#4a4e58'], [1.6, '#8a7a68']]; tr.forEach(function (t) { ctx.strokeStyle = t[1]; ctx.lineWidth = t[0]; ctx.beginPath(); ctx.moveTo(-31, 13); ctx.bezierCurveTo(6, 18, 6, 2, -10, 3); ctx.bezierCurveTo(-30, 4, -26, -14, -6, -11); ctx.bezierCurveTo(10, -9, 14, 14, 31, 7); ctx.stroke(); });
      [[-23, 13.5, 0.03, '#a8392e'], [-13, 13.6, -0.08, '#2f7a52'], [-3.4, 11.6, -0.4, '#3a5fa8']].forEach(function (c, i) { ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(c[2]); rr2(-4.4, -3.4, 8.8, 6.8, c[3], '#1c1410', 1); if (i === 2) circle(2, 0, 1.6, '#ffe28a', '#1c1410', 0.7); ctx.restore(); }); mFir(-27, 1, 6); mFir(2, -14, 6); mFir(25, -2, 7); mFir(15, 17, 6); mFir(29, 17, 5);
    },
    bal: function () { // Złoty Zamek
      var g = '#f2c84a', d = '#7a5208'; mTower(-10, -8, 8, 20, g, '#9a5ad8'); mTower(10, -8, 8, 20, g, '#9a5ad8'); rr2(-21, -8, 42, 17, '#f7d76a', d, 1.2); for (var i = 0; i < 5; i++) rr2(-16 + i * 7, -4, 3.6, 5.5, '#fff6c8', d, 0.7); mTower(0, -7, 10, 24, '#ffe08a', '#9a5ad8'); mTower(-22, 11, 9, 24, g, '#b87ae8'); mTower(22, 11, 9, 24, g, '#b87ae8'); rr2(-4, 1, 8, 8, '#7a4a9a', '#3a1a58', 0.9); mFlag(0, -43, 7, '#ff8ac0'); mFlag(-22, -24, 6, '#ff8ac0'); mFlag(22, -24, 6, '#ff8ac0'); mTree(-32, 12, 4.5); mTree(32, 12, 4.5); circle(-15, -13, 1, '#fff'); circle(14, 3, 1, '#fff');
    },
    olbrzym: function () { ctx.beginPath(); ctx.moveTo(-28, 11); ctx.quadraticCurveTo(-8, -26, 13, 0); ctx.quadraticCurveTo(24, 4, 29, 11); ctx.closePath(); ctx.fillStyle = '#c8503a'; ctx.fill(); ctx.strokeStyle = '#5a1a10'; ctx.lineWidth = 1.4; ctx.stroke(); circle(20, 3, 9, '#f0b890', '#8a4a28', 1.4); ln2(16, 1, 19, 1, '#6a3410', 1.4); ln2(22, 1, 25, 1, '#6a3410', 1.4); blot(21, 8, 5, 3.4, '#c8783a'); text('z', 28, -10, 9, '#5a6a9a', 'center', false); text('Z', 33, -18, 12, '#5a6a9a', 'center', false); mTree(-29, 1, 5); },
    turniej: function () { mRow([[-18, 0, 0], [2, -7, 0], [21, 0, 0]], function (x, y, i) { var c = ['#d0342c', '#3a6ad0', '#e0a82a'][i], r = 9, j; for (j = 0; j < 4; j++) shape([x, y - 17, x - r + j * r / 2, y - 8, x - r + (j + 1) * r / 2, y - 8], j % 2 ? '#fff' : c); for (j = 0; j < 4; j++) { ctx.fillStyle = j % 2 ? '#fff' : c; ctx.fillRect(x - r + j * r / 2, y - 8, r / 2, 8); } ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 1; ctx.strokeRect(x - r, y - 8, r * 2, 8); mFlag(x, y - 16, 7, c); }); for (var i = 0; i < 3; i++) circle(-6, 11, 6 - i * 2, i % 2 ? '#fff' : '#d0342c', '#5a1410', 0.6); mFence(4, 26, 15); },
    jajo: function () { mHill(0, 13, 25, '#8f948a', '#454a42', null); blot(0, -13, 12, 4.5, '#8a6238', '#4a3018', 1.2); ctx.save(); drawEgg(0, -20, 0.55, 0); ctx.restore(); ln2(-11, -13, 9, -11, '#a87c48', 1.6); ln2(-8, -10, 11, -14, '#a87c48', 1.4); }
  };
  var MAP_FIRE = { drzewo: [[-19, -10], [14, 4]], oboz: [[0, 4]], jagodkowo: [[-16, -11], [20, -5]] }; // miejsca, gdzie coś płonie
  var MAP_SMOKE = { podgrodzie: [[-10, -14], [20, 0]], golcowka: [[2, -16]], borsukowo: [[0, 2]], lisiahuta: [[10, -27]], barbarzyncy: [[-9, -15]], kretowisko: [[8, -27]], pociag: [[-2, 7]] };
  // Nazwy krain: półprzezroczyste litery w tle mapy, ułożone po łuku i rozciągnięte na całą krainę. placeLabel szuka środka, nachylenia, wygięcia i rozstrzelenia,
  // przy których napis jest duży i długi, a mimo to mieści się w granicach i nie wchodzi na zabudowania
  var mapLabels = [], LAB = 6; // LAB: oczko siatki, na której sprawdzamy miejsce
  function labelBlocks(roads) { // wspólne dla wszystkich krain: 9 = zabudowania i podpisy, 1 = droga, 2 = pasmo gór
    var w = Math.ceil(MAP.w / LAB), h = Math.ceil(MAP.h / LAB), t = new Uint8Array(w * h);
    function box(x0, y0, x1, y1) { for (var j = Math.floor((y0 - MAP.y0) / LAB); j <= (y1 - MAP.y0) / LAB; j++) for (var i = Math.floor((x0 - MAP.x0) / LAB); i <= (x1 - MAP.x0) / LAB; i++) if (i >= 0 && j >= 0 && i < w && j < h) t[j * w + i] = 9; }
    for (var j = 0; j < h; j++) { var y = MAP.y0 + j * LAB; if (y > -470 && y < -385) for (var i = 0; i < w; i++) t[j * w + i] = 2; }
    roads.forEach(function (P) { P.forEach(function (p) { t[Math.floor((p.y - MAP.y0) / LAB) * w + Math.floor((p.x - MAP.x0) / LAB)] = 1; }); });
    STAGES.forEach(function (s) { if (!s || s.talk || s.off || (s.wide && !MAP_PLACE[s.key])) return; box(s.x - 34, s.y - 30, s.x + 34, s.y + 18); if (s.in) { var hw = s.L.name.length * 2.7; box(s.x - hw, s.y + 18, s.x + hw, s.y + 40); } });
    box(728, 387, 832, 491); // kompas
    return { w: w, h: h, t: t, box: box };
  }
  function letterWidths(str) { ctx.font = 'bold 100px ' + FONT; return str.split('').map(function (c) { return ctx.measureText(c).width / 100; }); }
  function placeLabel(n, B) {
    var S = STAGES[n], name = S.L.name.toUpperCase(), W = letterWidths(name), len = W.length, sum = 0, g = mapIds, sea = S.key === 'morze', own = new Uint8Array(B.w * B.h), i, j, x, y, best = null, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, us = [];
    W.forEach(function (q) { sum += q; });
    for (j = 2; j < B.h - 2; j++) for (i = 2; i < B.w - 2; i++) { // punkty tej krainy
      x = MAP.x0 + (i + 0.5) * LAB; y = MAP.y0 + (j + 0.5) * LAB;
      if (rootOf(g.id[Math.floor((y - MAP.y0) / MAP_CELL) * g.w + Math.floor((x - MAP.x0) / MAP_CELL)]) !== n || mapSea(x, y) !== sea) continue;
      own[j * B.w + i] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    var STEP = x1 - x0 > 420 ? 18 : 12; // w dużej krainie wystarczy rzadsza siatka
    var tall = y1 - y0 > (x1 - x0) * 4, A = tall ? [-90, -80, 80, 90] : [-40, -30, -20, -10, 0, 10, 20, 30, 40]; // wąska, wysoka kraina: napis pionowo
    for (var size = 40; size >= 8; size -= size > 20 ? 4 : 2) for (var gap = 1; gap > 0.1; gap -= 0.17) {
      var half = size * (sum + gap * (len - 1)) / 2, at = -half; if (half * 0.85 > Math.max(x1 - x0, y1 - y0) / 2) continue;
      var worth = size + half * 0.1; if (best && worth <= best.v) continue;
      for (i = 0; i < len; i++) { us[i] = (at + W[i] * size / 2) / half; at += (W[i] + gap) * size; }
      for (var ai = 0; ai < A.length; ai++) for (var bow = tall ? -0.06 : -0.22; bow < 0.25; bow += tall ? 0.12 : 0.11) {
        var ang = A[ai]; if (Math.abs(bow) < 0.05 || tall && bow > 0.1) continue; // zawsze łuk
        var v0 = worth - (tall ? 0 : Math.abs(ang) * 0.22); if (best && v0 <= best.v) continue;
        var ca = Math.cos(ang * Math.PI / 180), sa = Math.sin(ang * Math.PI / 180), P = [], k, m;
        for (i = 0; i < len; i++) if (name[i] !== ' ') for (m = -1; m <= 1; m++) { var px = us[i] * half, py = -bow * half * (0.5 - us[i] * us[i]) + m * size * 0.62; P.push([px * ca - py * sa, px * sa + py * ca]); }
        for (y = y0 + 4; y <= y1; y += STEP) for (x = x0 + 4; x <= x1; x += STEP) {
          if (!own[Math.floor((y - MAP.y0) / LAB) * B.w + Math.floor((x - MAP.x0) / LAB)]) continue;
          var v = v0 - Math.sqrt(dist2(x, y, S.x, S.y)) * 0.03;
          for (k = 0; k < P.length && !(best && v <= best.v) && v > -20; k++) {
            i = Math.floor((x + P[k][0] - MAP.x0) / LAB); j = Math.floor((y + P[k][1] - MAP.y0) / LAB);
            if (i < 5 || j < 5 || i >= B.w - 5 || j >= B.h - 5) { v = -99; break; }
            m = B.t[j * B.w + i]; if (m === 9) v -= 9; else if (m) v -= m === 1 ? 0.7 : 0.45;
            if (!own[j * B.w + i]) v -= 7;
          }
          if (k === P.length && v > -20 && (!best || v > best.v)) best = { v: v, cx: x, cy: y, size: size, half: half, bow: bow, a: ang * Math.PI / 180, us: us.slice() };
        }
      }
    }
    if (!best) { size = 9; half = size * (sum + 0.14 * (len - 1)) / 2; at = -half; for (i = 0; i < len; i++) { us[i] = (at + W[i] * size / 2) / half; at += (W[i] + 0.14) * size; } best = { cx: S.x, cy: S.y + 30, size: size, half: half, bow: 0.15, a: 0, us: us }; }
    best.name = name; best.dense = /forest|maples|berrywood/.test((MAP_LOOK[S.key] || [])[1]); var mid = labelPoint(best, 0), left = labelPoint(best, us[0]); best.x = mid.x; best.y = mid.y; best.lx = left.x; best.ly = left.y;
    us.forEach(function (q, k) { if (name[k] === ' ') return; var p = labelPoint(best, best.us[k]), r = best.size * 0.5; B.box(p.x - r, p.y - r, p.x + r, p.y + r); }); // następne napisy omijają ten
    return best;
  }
  function labelPoint(B, u) { // miejsce i nachylenie litery: u od -1 (początek napisu) do 1
    var px = u * B.half, py = -B.bow * B.half * (0.5 - u * u), c = Math.cos(B.a), s = Math.sin(B.a);
    return { x: B.cx + px * c - py * s, y: B.cy + px * s + py * c, a: B.a + Math.atan(2 * B.bow * u) };
  }
  function paintLabel(B) {
    ctx.font = 'bold ' + B.size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = B.size * 0.16; ctx.strokeStyle = B.dense ? 'rgba(255,250,225,0.62)' : 'rgba(255,250,225,0.3)'; ctx.fillStyle = B.dense ? 'rgba(38,40,18,0.72)' : 'rgba(44,38,22,0.5)'; // w gęstym lesie mocniej
    for (var i = 0; i < B.name.length; i++) { var p = labelPoint(B, B.us[i]); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.strokeText(B.name[i], 0, 0); ctx.fillText(B.name[i], 0, 0); ctx.restore(); }
    ctx.lineJoin = 'miter';
  }
  function paintMap() { // tło mapy: rysowane raz
    mapCv = newCanvas(MAP.w * MAP_Z, MAP.h * MAP_Z); mapIds = mapGrid(); mapGlow = {};
    var g = mapIds, tint = newCanvas(g.w, g.h), tc = tint.getContext('2d'), im = tc.createImageData(g.w, g.h);
    var seed = 4242, i, j, k, x, y, n, roads = [], decor = [], rgb = [];
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function hex(s) { var v = parseInt(s.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
    function wx(c) { return MAP.x0 + (c + 0.5) * MAP_CELL; }
    function wy(c) { return MAP.y0 + (c + 0.5) * MAP_CELL; }
    for (n = 1; n < STAGES.length; n++) rgb[n] = hex((MAP_LOOK[STAGES[n].key] || ['#cfc29a'])[0]);
    for (n = 1; n < STAGES.length; n++) rgb[n] = rgb[rootOf(n)]; // lokacje mają kolor swojej krainy
    for (j = 0; j < g.h; j++) for (i = 0; i < g.w; i++) { // kolory krain i morza
      k = j * g.w + i; var c = rgb[g.id[k]], sea = mapSea(wx(i), wy(j)), q = (sr() - 0.5) * 7;
      if (sea) c = wx(i) < -985 + Math.sin(wy(j) * 0.02) * 22 || wx(i) > 1062 + Math.sin(wy(j) * 0.02) * 8 ? [104, 155, 190] : mapSea(wx(i) + (wx(i) > 0 ? -12 : 12), wy(j)) && mapSea(wx(i), wy(j) + 10) && mapSea(wx(i), wy(j) - 10) ? [142, 190, 214] : [176, 214, 226];
      im.data[k * 4] = c[0] + q; im.data[k * 4 + 1] = c[1] + q; im.data[k * 4 + 2] = c[2] + q; im.data[k * 4 + 3] = 255;
    }
    tc.putImageData(im, 0, 0);
    mapRoads(function (a, b) { var len = roadLen(a, b), P = [], d; for (d = 0; d <= len; d += 4) P.push(roadPoint(a, b, d)); P.push(roadPoint(a, b, len)); roads.push(P); });
    var NC = 3, nw = Math.ceil(MAP.w / NC), nh = Math.ceil(MAP.h / NC), busy = [new Uint8Array(nw * nh), new Uint8Array(nw * nh), new Uint8Array(nw * nh)]; // zajęte miejsca: 0 = dla drzew, 1 = dla gór (większy odstęp), 2 = same drogi
    function fill(t, x0, y0, x1, y1) { for (var r = Math.max(0, Math.round((y0 - MAP.y0) / NC)), r1 = Math.min(nh, Math.round((y1 - MAP.y0) / NC)); r < r1; r++) busy[t].fill(1, r * nw + Math.max(0, Math.round((x0 - MAP.x0) / NC)), r * nw + Math.min(nw, Math.round((x1 - MAP.x0) / NC))); }
    STAGES.forEach(function (s, n) { if (!s || offMap(n) || s.wide && !MAP_PLACE[s.key] || /^(las|jeleniowylas|jagodkowylas)$/.test(s.key)) return; var r = s.key === 'wawoz' ? 40 : 50; for (var t = 0; t < 2; t++) fill(t, s.x - r, s.y - 40, s.x + r, s.y + 52); });
    roads.forEach(function (P) { P.forEach(function (p, q) { if (q % 2) return; fill(0, p.x - 15, p.y - 7, p.x + 15, p.y + 27); fill(1, p.x - 33, p.y - 9, p.x + 33, p.y + 38); fill(2, p.x - 7, p.y - 4, p.x + 7, p.y + 12); }); });
    mapRoadAt = function (x, y) { return !!busy[2][Math.floor((y - MAP.y0) / NC) * nw + Math.floor((x - MAP.x0) / NC)]; };
    function near(x, y, tight) { return !!busy[tight ? 1 : 0][Math.floor((y - MAP.y0) / NC) * nw + Math.floor((x - MAP.x0) / NC)]; } // nie zasłaniaj miejsc, podpisów ani dróg
    function plant(x, y, kind) { // jeden rysunek krainy
      var q = sr(), r = 4.5 + sr() * 2.5;
      if (kind === 'forest') return q < 0.75 ? function () { mTree(x, y, r + 1, q < 0.4 ? '#4f7f3a' : '#5f9044', '#2f5222'); } : function () { mFir(x, y, r); };
      if (kind === 'maples') return q < 0.42 ? function () { mTree(x, y, r + 1, q < 0.2 ? '#c03a22' : '#d9562a', '#6a180c'); } : q < 0.85 ? function () { mTree(x, y, r + 1, '#5f9044', '#2f5222'); } : function () { mFir(x, y, r); };
      if (kind === 'hills') return q < 0.45 ? function () { mHill(x, y, r + 5, '#b3a262', '#6e6030', '#ccc084'); } : q < 0.75 ? function () { ctx.beginPath(); ctx.arc(x, y, 3.6, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#7a5836'; ctx.fill(); ctx.strokeStyle = '#46301a'; ctx.lineWidth = 0.9; ctx.stroke(); } : function () { mTree(x, y, r, '#8a9a4a', '#56602a'); };
      if (kind === 'meadow') return q < 0.22 ? function () { mTree(x, y, r); } : q < 0.6 ? function () { for (var f = 0; f < 3; f++) circle(x + f * 4 - 4, y - f % 2 * 3, 1.2, ['#fff', '#ffe066', '#ff9ac8'][Math.floor(q * 90) % 3]); } : function () { ln2(x, y, x - 1.5, y - 4, 'rgba(70,110,50,0.6)', 1); ln2(x, y, x + 2, y - 4, 'rgba(70,110,50,0.6)', 1); };
      if (kind === 'orchard') return q < 0.6 ? function () { mTree(x, y, r, '#7fa83e', '#4c6a1e'); circle(x - 2, y - r * 1.4, 1.2, '#e8402c'); circle(x + 2, y - r * 1.1, 1.2, '#e8402c'); } : function () { for (var f = 0; f < 4; f++) ln2(x - 9, y - f * 3, x + 9, y - f * 3 - 1, 'rgba(140,110,40,0.5)', 1); };
      if (kind === 'savanna') return q < 0.35 ? function () { mAcacia(x, y, r + 1); } : function () { ln2(x, y, x - 3, y - 5, 'rgba(130,105,40,0.6)', 1); ln2(x, y, x, y - 6, 'rgba(130,105,40,0.6)', 1); ln2(x, y, x + 3, y - 5, 'rgba(130,105,40,0.6)', 1); };
      if (kind === 'desert' || kind === 'palms') return q < 0.22 ? function () { if (kind === 'palms') mPalm(x, y, r + 2); else mCactus(x, y); } : function () { ctx.strokeStyle = 'rgba(170,125,60,0.55)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.quadraticCurveTo(x, y - 7, x + 10, y); ctx.stroke(); };
      if (kind === 'bog') return q < 0.3 ? function () { mPool(x, y, 9, 4, '#6fa69a', '#4a7a70'); } : q < 0.6 ? function () { mReed(x, y); } : function () { mTree(x, y, r, '#6f8a4a', '#465a2c'); };
      if (kind === 'pinewood') return q < 0.8 ? function () { mFir(x, y, r); } : function () { circle(x, y - 2, 2.6, '#8c948c', '#565e58', 0.8); };
      if (kind === 'birch') return q < 0.8 ? function () { mBirch(x, y, r); } : function () { for (var f = 0; f < 3; f++) circle(x + f * 4 - 4, y - f % 2 * 3, 1.1, '#e8c83a'); };
      if (kind === 'berrywood') return q < 0.55 ? function () { mTree(x, y, r, '#4f8040', '#2c5022'); } : function () { blot(x, y - 3, 6, 4.4, '#4a8a3c', '#28501e', 1); for (var f = 0; f < 4; f++) circle(x - 3 + f * 2, y - 2 - f % 2 * 3, 1.1, '#3f4fc0'); };
      if (kind === 'shroom') return q < 0.2 ? function () { mPool(x, y, 9, 4, '#4f6e70', '#34484c'); } : function () { mShroom(x, y, r + 1, Math.floor(q * 40) % 3); };
      if (kind === 'marsh') return q < 0.45 ? function () { mPool(x, y, 11, 4.5, '#465646', '#303e30'); } : q < 0.75 ? function () { mDead(x, y); } : function () { mReed(x, y); };
      if (kind === 'snow') return q < 0.7 ? function () { mFir(x, y, r, true); } : function () { mHill(x, y, r + 5, '#c3d0dc', '#8fa1b5', '#fff'); };
      if (kind === 'peaks') return function () { mHill(x, y, r + 6 + q * 6, '#93a3b6', '#566578', '#fff'); };
      if (kind === 'crags') return q < 0.6 ? function () { mHill(x, y, r + 7, '#9c958c', '#5f584e', '#c6c0b4'); } : function () { mFir(x, y, r); };
      if (kind === 'barrows') return q < 0.35 ? function () { ctx.beginPath(); ctx.arc(x, y, r + 3, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#7f8c62'; ctx.fill(); ctx.strokeStyle = '#4a5436'; ctx.lineWidth = 1; ctx.stroke(); rr2(x - 2, y - 4, 4, 4, '#3a3a30'); } : q < 0.65 ? function () { mDead(x, y); } : function () { mGrave(x, y); };
      if (kind === 'canyon') return function () { mHill(x, y, r + 5, '#b87650', '#7a4630', '#d79c70'); };
      if (kind === 'under') return q < 0.25 ? function () { drawGem(x, y - 3, 4, q < 0.12 ? '#b06aff' : '#7a8aff'); } : function () { mHill(x, y, r + 4, '#857c9e', '#4a4260', '#a9a2c0'); };
      if (kind === 'beach') return q < 0.3 ? function () { mPalm(x, y, r + 1); } : function () { circle(x, y, 1, 'rgba(150,120,60,0.7)'); circle(x + 5, y - 3, 1, 'rgba(150,120,60,0.7)'); };
      return q < 0.55 ? function () { mHill(x, y, r + 5, '#a39c8e', '#5f594e', '#c6c0b2'); } : function () { mTree(x, y, r - 1, '#8a9a5a', '#56643a'); };
    }
    var DENSE = { forest: 0.95, maples: 0.95, berrywood: 0.9, hills: 0.17, snow: 0.16, peaks: 0.2, meadow: 0.15, canyon: 0.25, rocks: 0.15, under: 0.18, pinewood: 0.2, birch: 0.3, shroom: 0.3, crags: 0.15, orchard: 0.15, savanna: 0.15 }, STEP = 14; // lasy gęste, reszta krain prawie bez drzew
    for (j = 0; j < MAP.h / STEP; j++) for (i = 0; i < MAP.w / STEP; i++) {
      x = MAP.x0 + (i + sr()) * STEP; y = MAP.y0 + (j + sr()) * STEP; k = sr();
      if (x < MAP.x0 + 25 || y < MAP.y0 + 30 || x > MAP.x0 + MAP.w - 25 || y > MAP.y0 + MAP.h - 22 || near(x, y)) continue;
      if (mapSea(x, y)) { if (k < 0.07 && mapSea(x + 14, y) && mapSea(x - 14, y)) decor.push([y, wave(x, y)]); continue; }
      if (mapSea(x + 9, y) || mapSea(x - 9, y) || mapSea(x, y - 8) || mapSea(x, y + 5)) continue;
      var look = MAP_LOOK[STAGES[regionAt(x, y)].key]; if (!look || k > (DENSE[look[1]] || 0.2)) continue;
      decor.push([y, plant(x, y, look[1])]);
    }
    function wave(x, y) { return function () { ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.quadraticCurveTo(x - 3.5, y - 4, x, y); ctx.quadraticCurveTo(x + 3.5, y - 4, x + 7, y); ctx.stroke(); }; }
    function ridge(x, y, gh, snow) { if (!near(x, y, true) && !mapSea(x, y) && !mapSea(x - gh, y)) decor.push([y, function () { mHill(x, y, gh, '#9c958c', '#5f584e', snow ? '#fff' : '#c2bbae'); }]); }
    for (i = 0; i < 3; i++) for (x = -770 + i * 18; x < 850; x += 38) ridge(x + sr() * 8, -442 + i * 20 + sr() * 8, 15 + sr() * 11, true); // pasmo gór w poprzek mapy
    for (y = -940; y < 215; y += 24) for (i = 0; i < 3; i++) ridge(325 + clamp((-70 - y) / 330, 0, 1) * 105 + Math.sin(y * 0.011) * 14 + (i - 1) * 34 + (sr() - 0.5) * 12, y + i * 9, 15 + sr() * 12, y < -300); // góry Egalii: od Orlej Przełęczy daleko na północ
    var RIVER = [[-262, -190], [-306, -125, -272, -75, -285, -36], [-296, 80, -298, 212, -648, 146]];
    function byRiver(x, y) { for (var t = 0; t <= 1; t += 0.04) { var u = 1 - t, q = RIVER[2], rx = u * u * u * -285 + 3 * u * u * t * q[0] + 3 * u * t * t * q[2] + t * t * t * q[4], ry = u * u * u * -36 + 3 * u * u * t * q[1] + 3 * u * t * t * q[3] + t * t * t * q[5]; if (Math.abs(x - rx) < 22 && y > ry - 6 && y < ry + 30) return true; } return false; }
    var PEAKS = []; [[8, 17], [8, 70], [3, 61]].forEach(function (Q) { // pasma gór na granicach: Złota Dolina i Góry Borsucze, Złota Dolina i Mewie Skały, Zagórski Las i Dolina Kurhanów
      for (j = 0; j < g.h - 2; j += 2) for (i = 0; i < g.w - 2; i += 2) {
        var r0 = rootOf(g.id[j * g.w + i]), r1 = rootOf(g.id[j * g.w + i + 2]), r2 = rootOf(g.id[(j + 2) * g.w + i]);
        if (!(r0 === Q[0] && (r1 === Q[1] || r2 === Q[1]) || r0 === Q[1] && (r1 === Q[0] || r2 === Q[0]))) continue;
        x = wx(i); y = wy(j); if (PEAKS.some(function (p) { return dist2(x, y, p[0], p[1]) < 23 * 23; })) continue;
        PEAKS.push([x, y]); for (k = -1; k <= 1; k++) { var hx = x + k * 21 + (sr() - 0.5) * 10, hy = y - k * 9 + (sr() - 0.5) * 8; if (!byRiver(hx, hy)) ridge(hx, hy, 15 + sr() * 11, true); }
      }
    });
    decor.sort(function (a, b) { return a[0] - b[0]; });
    function river(w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(RIVER[0][0], RIVER[0][1]); ctx.bezierCurveTo.apply(ctx, RIVER[1]); ctx.bezierCurveTo.apply(ctx, RIVER[2]); ctx.stroke(); ctx.lineCap = 'butt'; }
    function drawRoads(w, col, dash) { // po lądzie ubita droga, po morzu szlak z kresek
      roads.forEach(function (P) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round';
        for (var s = 1, on = false; s < P.length; s++) {
          var sea = mapSea(P[s].x, P[s].y);
          if (dash ? !sea || s % 3 === 0 : sea) { if (on) ctx.stroke(); on = false; continue; }
          if (!on) { ctx.beginPath(); ctx.moveTo(P[s - 1].x, P[s - 1].y); on = true; }
          ctx.lineTo(P[s].x, P[s].y);
        }
        if (on) ctx.stroke();
        ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      });
    }
    inMap(function () {
      ctx.drawImage(tint, MAP.x0, MAP.y0, g.w * MAP_CELL, g.h * MAP_CELL);
      for (j = 1; j < g.h - 1; j++) for (i = 1; i < g.w - 1; i++) { // kropkowane granice krain
        k = j * g.w + i; if ((i + j) % 3 || g.id[k] === g.id[k + 1] && g.id[k] === g.id[k + g.w]) continue;
        circle(wx(i), wy(j), 1.1, mapSea(wx(i), wy(j)) ? 'rgba(40,80,120,0.45)' : 'rgba(110,70,30,0.6)');
      }
      river(8, '#6fa3bf'); river(5.5, '#9accE0');
      drawRoads(8, '#8a6a3c'); drawRoads(5.6, '#ecd6a2'); drawRoads(2, 'rgba(255,255,255,0.9)', true);
      var BR = STAGES[16]; // jedyny most na Jeleniówce
      ctx.save(); ctx.translate(BR.x, BR.y + 2);
      rr2(-17, -7, 34, 14, '#b98548', '#4a2e12', 1.2); for (i = -4; i <= 4; i++) ln2(i * 3.8, -7, i * 3.8, 7, '#6a4520', 1); ln2(-19, -8, 19, -8, '#4a2e12', 2.4); ln2(-19, 8, 19, 8, '#4a2e12', 2.4);
      for (i = -1; i <= 1; i += 2) for (k = -1; k <= 1; k += 2) circle(i * 18, k * 8, 2.4, '#8a5a30', '#3a2410', 1);
      ctx.restore();
      decor.forEach(function (d) { d[1](); });
      var blocks = labelBlocks(roads), size = [], order = []; for (n = 0; n < mapIds.id.length; n += 7) { var rt = rootOf(mapIds.id[n]); size[rt] = (size[rt] || 0) + 1; }
      for (n = 1; n < STAGES.length; n++) if (!STAGES[n].in && !offMap(n)) order.push(n);
      order.sort(function (a, b) { return (size[a] || 0) - (size[b] || 0); }).forEach(function (q) { mapLabels[q] = placeLabel(q, blocks); paintLabel(mapLabels[q]); }); // małe krainy wybierają miejsce pierwsze
      for (n = 1; n < STAGES.length; n++) if (MAP_PLACE[STAGES[n].key] && !offMap(n)) { ctx.save(); ctx.translate(STAGES[n].x, STAGES[n].y); mapAt = STAGES[n]; MAP_PLACE[STAGES[n].key](); mapAt = null; ctx.restore(); }
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 10; ctx.strokeRect(MAP.x0 + 5, MAP.y0 + 5, MAP.w - 10, MAP.h - 10);
      ctx.strokeStyle = '#d8bc84'; ctx.lineWidth = 2; ctx.strokeRect(MAP.x0 + 14, MAP.y0 + 14, MAP.w - 28, MAP.h - 28);
      x = 780; y = 440; // róża wiatrów
      circle(x, y, 46, 'rgba(255,246,220,0.85)', '#8a6a3a', 2);
      for (i = 0; i < 8; i++) { var ca = i * Math.PI / 4, cl = i % 2 ? 24 : 42; shape([x + Math.cos(ca) * cl, y + Math.sin(ca) * cl, x + Math.cos(ca + 0.5) * 9, y + Math.sin(ca + 0.5) * 9, x + Math.cos(ca - 0.5) * 9, y + Math.sin(ca - 0.5) * 9], i % 2 ? '#b8955a' : '#a0442a'); }
    });
    var half = newCanvas(MAP.w * 0.3, MAP.h * 0.3); half.getContext('2d').drawImage(mapCv, 0, 0, half.width, half.height); // zmniejszanie na dwa razy, bez ząbków
    mapMini = newCanvas(Math.round(MAP.w * 0.15), Math.round(MAP.h * 0.15)); mapMini.getContext('2d').drawImage(half, 0, 0, mapMini.width, mapMini.height);
  }
  function drawLock(x, y) { // miasteczko jeszcze zamknięte
    ctx.save(); ctx.translate(x, y); ctx.scale(0.62, 0.62);
    circle(0, 2, 24, 'rgba(60,45,30,0.62)');
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, -5, 8, Math.PI, 0, false); ctx.lineTo(8, 2); ctx.moveTo(-8, -5); ctx.lineTo(-8, 2); ctx.stroke(); ctx.strokeStyle = '#d8dee3'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#f0b83a'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 2; ctx.fillRect(-13, -1, 26, 19); ctx.strokeRect(-13, -1, 26, 19); circle(0, 6, 3, '#3a2412'); ctx.fillStyle = '#3a2412'; ctx.fillRect(-1.5, 6, 3, 7);
    ctx.restore();
  }
  function mapName(n, here) { // podpis lokacji (nazwy krain są namalowane w tle: paintLabel); ukończona ma chorągiewkę w kolorze poziomu trudności
    var S = STAGES[n], v = done[S.key], k, B = mapLabels[n], size = S.L.home ? 9.5 : 8.5, fx = S.x - 31, fy = S.y, tx = S.x, ty = S.y + 34;
    if (isPlace(n)) {
      ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,246,220,0.9)'; ctx.font = 'bold ' + size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(S.L.name, S.x, S.y + 28); ctx.lineJoin = 'miter';
      text(S.L.name, S.x, S.y + 28, size, here ? '#b02a08' : S.L.home ? '#1f3f8a' : '#5a3a1a', 'center', false);
    } else { tx = B.x; ty = B.y; if (S.wide) { fx = B.lx - B.size * 0.5 - 8; fy = B.ly + 8; } }
    if (v !== undefined && !S.L.home) { // pod nazwą: na jakim poziomie trudności ukończona
      ctx.font = 'bold 7px ' + FONT; k = ctx.measureText(DIFF[v].name).width + 8; ctx.save(); ctx.translate(tx, ty); if (!isPlace(n)) { ctx.rotate(B.a); ctx.translate(0, B.size * 0.55 + 2); }
      rr2(-k / 2, 0, k, 9.5, 'rgba(52,32,16,0.86)'); text(DIFF[v].name, 0, 5.2, 7, DIFF[v].col, 'center', false); ctx.restore();
    }
    if (v !== undefined) { ln2(fx, fy + 3, fx, fy - 19, '#3a2412', 2); shape([fx, fy - 19, fx + 16, fy - 14, fx, fy - 9], DIFF[v].col, '#3a2412', 1.3); }
  }
  function drawParty(P, sea) { // drużyna na drodze, a na morzu w łódce
    var n = players.length, i;
    ctx.save(); ctx.translate(P.x, P.y + (sea ? Math.sin(time * 2.4) * 1.2 : 0));
    if (sea) { var bw = 14 + n * 6; shape([-bw, -5, bw, -5, bw - 6, 7, -bw + 6, 7], '#5a3a1c', '#2c1a0a', 1.4); }
    for (i = 0; i < n; i++) {
      var pl = players[i], fake = { x: 0, y: 0, r: pl.r, hero: pl.hero, fit: pl.fit, col: pl.col, slot: pl.slot, inv: 0, down: false, spT: 0, spCd: 0,
        face: travelWalk ? travelDir : Math.PI / 2, walk: travelWalk && !sea ? time * 12 + i : 0, atkT: 0, swingSide: 1, noLabel: true };
      ctx.save(); ctx.translate((i - (n - 1) / 2) * 15, -8 + (i % 2) * 4); ctx.scale(0.44, 0.44); drawPlayer(fake); ctx.restore();
    }
    if (sea) { shape([-bw + 1, -3, bw - 1, -3, bw - 6, 7, -bw + 6, 7], '#8b5a2b', '#2c1a0a', 1.4); ln2(-bw + 3, 1, bw - 3, 1, '#6a4320', 1.2); }
    ctx.restore();
  }
  function raidTime(R) { var s = Math.ceil(R.t); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function drawRaidPin(x, y, R) { // pinezka: w tej wiosce trwa najazd; obwódka pokazuje, ile czasu zostało
    var age = R.max - R.t, dy = age < 0.5 ? -(0.5 - age) * 160 : -Math.abs(Math.sin(time * 3.2)) * 4, u = time * 0.8 % 1;
    ctx.globalAlpha = 1 - u; ellipsePath(x, y, 8 + u * 26, 4 + u * 12); ctx.strokeStyle = '#e0281a'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, y + dy); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-15, -17, -14, -28); ctx.arc(0, -28, 14, Math.PI, 0, false); ctx.quadraticCurveTo(15, -17, 0, 0); ctx.closePath(); ctx.fillStyle = '#d8281a'; ctx.fill(); ctx.strokeStyle = '#4a0a04'; ctx.lineWidth = 1.8; ctx.stroke();
    circle(0, -28, 10, '#fff3d6'); ctx.strokeStyle = '#ffb02a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, -28, 10.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, R.t / R.max), false); ctx.stroke();
    for (var k = -1; k <= 1; k += 2) { ln2(-5 * k, -22.5, 5 * k, -33.5, '#2a2e34', 3); ln2(-5 * k, -22.5, 5 * k, -33.5, '#c8d0d6', 1.4); ln2(-6 * k, -25.5, -2 * k, -22.5, '#8a5a20', 1.8); }
    ctx.restore();
  }
  var mapSoon = false;
  function renderTravel() {
    if (!mapCv && !mapSoon) { mapSoon = true; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; } // malowanie mapy trwa: najpierw czarna klatka i stan dla gości
    if (!mapCv) paintMap();
    var P = travelPoint(), here = travelLand(), vw = W / MAP_Z, vh = MAP_VIEW / MAP_Z, i, S;
    var sx = Math.round((clamp(P.x - vw / 2, MAP.x0, MAP.x0 + MAP.w - vw) - MAP.x0) * MAP_Z), sy = Math.round((clamp(P.y - vh / 2 - 6, MAP.y0, MAP.y0 + MAP.h - vh) - MAP.y0) * MAP_Z);
    var x0 = MAP.x0 + sx / MAP_Z, y0 = MAP.y0 + sy / MAP_Z;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, MAP_VIEW); ctx.clip();
    ctx.drawImage(mapCv, sx, sy, W, MAP_VIEW, 0, 0, W, MAP_VIEW);
    ctx.scale(MAP_Z, MAP_Z); ctx.translate(-x0, -y0);
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 4); ctx.drawImage(regionGlow(here), MAP.x0, MAP.y0, mapIds.w * MAP_CELL, mapIds.h * MAP_CELL); ctx.globalAlpha = 1;
    var seen = [];
    for (i = 1; i < STAGES.length; i++) { S = STAGES[i]; if (!offMap(i) && S.x > x0 - 60 && S.x < x0 + vw + 60 && S.y > y0 - 50 && S.y < y0 + vh + 60) seen.push(i); }
    seen.forEach(function (n) {
      var S2 = STAGES[n], q;
      (MAP_FIRE[S2.key] || []).forEach(function (f) { flame(S2.x + f[0], S2.y + f[1], 11); });
      (MAP_SMOKE[S2.key] || []).forEach(function (f) { for (q = 0; q < 3; q++) { var u = (time * 0.35 + q / 3 + n * 0.17) % 1; circle(S2.x + f[0] + u * 6, S2.y + f[1] - u * 16, 1.5 + u * 3, 'rgba(240,240,240,' + 0.6 * (1 - u) + ')'); } });
      if (isBoss(n) && !isCastle(n)) { ctx.save(); ctx.translate(S2.x + 31, S2.y - 21); ctx.scale(0.5, 0.5); drawBossBadge(bossTypeFor(n), 0, 0); ctx.restore(); }
      if (S2.need && townMissing(n).length) drawLock(S2.x, S2.y - 4);
      if (isPlace(n)) mapName(n, n === here);
    });
    mapLabels.forEach(function (B, n) { mapName(n, n === here); });
    raids.forEach(function (R) { drawRaidPin(STAGES[R.n].x, STAGES[R.n].y - 16, R); });
    if (!travelWalk && !travelGo) { // strzałki: dokąd prowadzą drogi z tego miejsca
      var stop = travelFrom === travelSel, to = stop ? stageLinks(travelFrom) : [travelSel, travelFrom], bob = Math.sin(time * 5) * 2;
      to.forEach(function (n) {
        var A = travelFrom, d = 34 + bob, a, q;
        if (!stop) { a = Math.atan2(STAGES[travelSel].y - STAGES[A].y, STAGES[travelSel].x - STAGES[A].x) + (n === A ? Math.PI : 0); q = { x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d }; }
        else { q = roadPoint(A, n, d + 4); a = Math.atan2(STAGES[n].y - STAGES[A].y, STAGES[n].x - STAGES[A].x); }
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(a); shape([7, 0, -4, -5.5, -4, 5.5], '#c8401a', '#fff3d6', 1.5); ctx.restore();
      });
    }
    drawParty(P, mapSea(P.x, P.y));
    ctx.restore();
    text('WYPRAWA', 20, 28, 26, '#ffe066', 'left');
    text('Ukończone: ' + doneCount() + ' z ' + stageCount(), 20, 54, 14, '#fff', 'left'); xpBar(20, 74);
    renderMiniMap(P.x, P.y);
    renderStagePanel(here);
    var RN = raidNews(); if (RN) { ctx.fillStyle = 'rgba(120,16,8,0.92)'; ctx.fillRect(W / 2 - 235, 14, 470, 46); ctx.strokeStyle = '#ffb02a'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 235, 14, 470, 46); text('NAJAZD NA WIOSKĘ: ' + STAGES[RN.n].L.name.toUpperCase() + '!', W / 2, 30, 18, '#ffe066'); text(SETTLERS[STAGES[RN.n].L.settle].by + ' napadają mieszkańców. Szukajcie czerwonej pinezki!', W / 2, 49, 12.5, '#fff', 'center', false); }
  }
  function renderMiniMap(px, py) { // cała mapa w rogu
    var k = 0.075, mw = MAP.w * k, mh = MAP.h * k, x0 = W - mw - 12, y0 = 12, i;
    ctx.globalAlpha = 0.93; ctx.drawImage(mapMini, x0, y0, mw, mh); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3; ctx.strokeRect(x0, y0, mw, mh);
    for (i = 1; i < STAGES.length; i++) { var s = STAGES[i], v = done[s.key]; if (!offMap(i) && !s.wide) circle(x0 + (s.x - MAP.x0) * k, y0 + (s.y - MAP.y0) * k, s.boss ? 3.6 : s.in ? 2.3 : 3.4, v !== undefined ? '#2e8b3a' : (s.boss ? '#c0301a' : s.L.home ? '#2a6ad0' : '#5a3a1e'), '#fff3d6', 1); }
    raids.forEach(function (R) { var s = STAGES[R.n]; circle(x0 + (s.x - MAP.x0) * k, y0 + (s.y - MAP.y0) * k, 5 + Math.sin(time * 7) * 1.4, '#ff2a1a', '#fff', 1.5); });
    if (Math.floor(time * 3) % 2) circle(x0 + (px - MAP.x0) * k, y0 + (py - MAP.y0) * k, 5, '#ffe066', '#000', 1.5);
  }
  function renderStagePanel(sel) {
    var RD = raidOn(sel), calm = landDef(sel).settle && !RD, L = landDef(sel), S0 = STAGES[sel], D = DIFF[diff], y = MAP_VIEW, i, boss = isBoss(sel), v = done[S0.key], shut = townMissing(sel), gain = xpGainFor(sel);
    ctx.fillStyle = '#2c1d10'; ctx.fillRect(0, y, W, H - y); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(0, y, W, 4);
    text(L.name, 24, y + 27, 25, '#ffe9b0', 'left'); ctx.font = 'bold 25px ' + FONT; i = 24 + ctx.measureText(L.name).width + 14;
    var inside = placesIn(sel).map(function (n) { return STAGES[n].L.name; });
    text(isPlace(sel) ? 'lokacja, kraina: ' + STAGES[S0.in].L.name : 'kraina', i, y + 30, 13, isPlace(sel) ? '#ffcf7a' : '#a8d88a', 'left', false);
    if (inside.length) text('Lokacje: ' + inside.join(', '), 24, y + 70, inside.length > 4 ? 10.5 : 12, '#ffcf7a', 'left', false);
    if (DEBUG) text('wersja testowa: miasteczka otwarte', 24, y + 104, 11, '#8ff0ff', 'left', false);
    if (shut.length) text('Zamknięte. Najpierw ukończcie: ' + shut.map(function (n) { return STAGES[n].L.name; }).join(', '), 24, y + 54, shut.length > 3 ? 12 : 14, '#ffb09a', 'left', false);
    else if (RD) text('NAJAZD! ' + SETTLERS[L.settle].by + ' porywają mieszkańców. Zdążycie, jeśli ruszycie w ciągu ' + raidTime(RD) + '.', 24, y + 54, 14, '#ff9080', 'left', false);
    else text(isCastle(sel) ? L.tip : (boss ? 'Tu czeka ' + BOSS_NAMES[S0.boss] + '! ' + L.tip : L.tip), 24, y + 54, boss || L.tip.length > 70 ? 12 : 14, boss ? '#ffb09a' : '#e6d8b8', 'left', false);
    text(calm ? 'Spokojnie, brak wrogów' : L.bucket || L.home || L.quest === 'fair' || L.quest === 'ball' ? 'Brak wrogów' : 'Siła wrogów:', 24, y + 85, 13, '#cbb88e', 'left', false);
    if (!calm && !L.bucket && !L.home && L.quest !== 'fair' && L.quest !== 'ball') for (i = 0; i < 7; i++) circle(124 + i * 16, y + 85, 5.5, i <= S0.d ? '#e0532a' : 'rgba(255,255,255,0.12)', '#8a6a3a', 1.2);
    // trudność
    text('TRUDNOŚĆ', W / 2, y + 74, 10, '#cbb88e', 'center', false);
    text(D.name, W / 2, y + 90, 17, D.col);
    for (i = 0; i < DIFF.length; i++) circle(W / 2 - 32 + i * 16, y + 104, 4, i <= diff ? D.col : 'rgba(255,255,255,0.2)');
    if (!touchOn) { hint([{ b: 'L2' }, 'łatwiej'], W / 2 - 150, y + 90, 13, '#cbb88e'); hint(['trudniej', { b: 'R2' }], W / 2 + 152, y + 90, 13, '#cbb88e'); }
    var rx = touchOn ? W - 160 : W - 24; // na telefonie w rogu jest przycisk X
    if (v !== undefined) { text('Ukończono na:', rx, y + 20, 12, '#cbb88e', 'right', false); text(DIFF[v].name, rx, y + 38, 16, DIFF[v].col, 'right'); }
    else text(L.home ? (sel === HOME_NO ? 'wasze miasto' : shut.length ? 'miasteczko zamknięte' : 'miasteczko ze sklepami') : 'jeszcze nieukończona', rx, y + 27, 13, '#a89878', 'right', false);
    if (!L.home) text(gain ? 'do zdobycia: +' + gain + ' dośw.' : 'doświadczenie już zdobyte', rx, y + 56, 12, gain ? '#8ff0ff' : '#a89878', 'right', false);
    if (!touchOn && !shut.length) hint([{ b: 'x' }, travelGo ? 'ruszamy!' : calm ? 'odwiedzamy' : RD ? 'na pomoc!' : L.home ? 'wchodzimy' : L.quest || isPlace(sel) ? 'zaczynamy' : 'do walki!'], W - 100, y + 84, 18, Math.floor(time * 2.5) % 2 || travelWant ? '#fff' : '#bbb');
  }
  // Szkolenie: polecenie i kto już je wykonał
  function renderTut() {
    var k = TUT[tut.step], i, y = H - 74;
    var T = {
      move: ['Pobiegajcie po łące!', ['gałka albo krzyżak', { k: 'W A S D' }]],
      atk: ['Rozbij stracha na wróble!', [{ b: 'x' }, 'cios bronią', '   myszka: lewy klik']],
      shot: [players.some(function (q) { return q.hero.main; }) ? 'Druga broń: strzał, sztylet albo czar!' : 'Strzel do stracha z daleka!', [{ b: 'tri', k: 'I' }, 'druga broń', '   myszka: prawy klik']],
      dash: ['Zrób unik! Podczas uniku nic cię nie zrani.', [{ b: 'o' }, 'unik']],
      sp: ['Użyj ulta! Każda broń ma inny.', [{ b: 'sq' }, 'ult', '   (z różdżką: czar)']],
      fight: ['Hieny! Gdy widzisz wykrzyknik, zaraz uderzą: odskocz.', [players.length > 1 ? 'Powalonego kolegę podnosisz, stojąc obok niego.' : 'Serduszka i kołczany zbierasz, podchodząc do nich.']]
    }[k];
    ctx.fillStyle = 'rgba(20,14,6,0.85)'; ctx.fillRect(W / 2 - 300, y - 26, 600, 78); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 300, y - 26, 600, 78);
    text((tut.step + 1) + ' / ' + TUT.length + '   ' + T[0], W / 2, y - 5, 18, '#ffe066');
    hint(T[1], W / 2, y + 21, 14, '#fff');
    if (k !== 'fight') for (i = 0; i < players.length; i++) { var p = players[i]; text((tut.ok[p.slot] ? '✓ ' : '… ') + p.hero.short, W / 2 + (i - (players.length - 1) / 2) * 110, y + 42, 12, tut.ok[p.slot] ? '#7dffb0' : p.col.light); }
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
  // Pad Xbox: te same miejsca na padzie, inne znaczki (krzyżyk = A, kółko = B, kwadrat = X, trójkąt = Y)
  var XBOX_BTN = { x: ['A', '#5fd35f'], o: ['B', '#ff6a5a'], sq: ['X', '#5aa8ff'], tri: ['Y', '#ffd23a'] };
  var XBOX_NAME = { L1: 'LB', R1: 'RB', L2: 'LT', R2: 'RT', OPTIONS: 'START', SHARE: 'BACK', L3: 'LS' };
  function btnName(b) { return padStyle === 'xbox' && XBOX_NAME[b] || b; }
  function btnWidth(b) {
    if (BTN_COL[b]) return 24;
    b = btnName(b);
    ctx.font = 'bold 12px ' + FONT;
    return ctx.measureText(b).width + 14;
  }
  function drawBtn(b, x, y) {
    var r = 11, xb = padStyle === 'xbox' && XBOX_BTN[b];
    if (xb) {
      circle(x + r, y, r, '#1d1d24', xb[1], 2);
      ctx.font = 'bold 14px ' + FONT; ctx.fillStyle = xb[1]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(xb[0], x + r, y + 1);
    } else if (BTN_COL[b]) {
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
      ctx.fillText(btnName(b), x + w / 2, y + 1);
    }
  }
  // Klawisz komputera obok przycisku pada (gracz 1). △ w menu to Q, a w walce strzał to I — wtedy podaje się k.
  var KEY_OF = { x: 'J', o: 'Shift', sq: 'Spacja', tri: 'Q', L1: 'I', R1: 'Shift', OPTIONS: 'Enter', L2: '−', R2: '+', SHARE: 'G' };
  function keyOf(it) { return touchOn ? '' : (it.k !== undefined ? it.k : (KEY_OF[it.b] || '')); }
  function keyWidth(k) { ctx.font = 'bold 12px ' + FONT; return Math.max(20, ctx.measureText(k).width + 12); }
  function drawKey(k, x, y) { // jasny klawisz, żeby nie mylił się z ciemnym przyciskiem pada
    var w = keyWidth(k);
    ctx.fillStyle = '#8d8a80'; ctx.fillRect(x, y - 9, w, 20);
    ctx.fillStyle = '#f4f1e6'; ctx.fillRect(x, y - 11, w, 19); ctx.strokeStyle = '#3a3830'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y - 11, w, 22);
    ctx.fillStyle = '#222'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k, x + w / 2, y - 1);
  }
  // items: tekst, {b:'x'|'o'|'sq'|'tri'|'L1'|...} = przycisk pada i jego klawisz, {b:'x', k:''} = bez klawisza, {k:'T'} = sam klawisz
  function hint(items, cx, y, size, col, noStroke) {
    size = size || 16;
    var gap = 6, total = 0, i, ws = [];
    ctx.font = 'bold ' + size + 'px ' + FONT;
    for (i = 0; i < items.length; i++) {
      var w = typeof items[i] === 'string' ? ctx.measureText(items[i]).width : (items[i].b ? btnWidth(items[i].b) : 0) + (keyOf(items[i]) ? keyWidth(keyOf(items[i])) + (items[i].b ? 3 : 0) : 0);
      ctx.font = 'bold ' + size + 'px ' + FONT;
      ws.push(w); total += w + (i ? gap : 0);
    }
    var x = cx - total / 2;
    for (i = 0; i < items.length; i++) {
      if (typeof items[i] === 'string') {
        ctx.font = 'bold ' + size + 'px ' + FONT;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        if (!noStroke) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(items[i], x, y); }
        ctx.fillStyle = col || '#fff'; ctx.fillText(items[i], x, y);
      } else {
        var bw0 = 0, ky = keyOf(items[i]);
        if (items[i].b) { drawBtn(items[i].b, x, y); bw0 = btnWidth(items[i].b) + 3; }
        if (ky) drawKey(ky, x + bw0, y);
      }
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
      var U = ULTS[h.wpn] || ULTS[2], k = 1 - p.spT / (p.spDur || 1), sd = side || 1;
      o.k = k; o.active = true;
      if (p.spK === 'spin') { o.ang = p.face + k * Math.PI * 2 * Math.max(2, U.hits) + (side < 0 ? Math.PI : 0); o.len = U.r - 6; }
      else if (p.spK === 'dash' && U.point) { o.ang = p.spA; o.len = restLen + Math.max(0, U.r - restLen) * Math.min(1, k * 6); } // szpic przed siebie
      else if (p.spK === 'dash') { o.ang = p.spA + sd * (1.7 - 3.2 * (side ? k * 2 % 1 : k)); o.len = U.r - 4; } // cięcie w biegu
      else if (p.spK === 'stab') { o.ang = p.spA + Math.sin(Math.floor(k * U.hits) * 2.3) * 0.28; o.len = restLen + (U.r - restLen) * Math.abs(Math.sin(k * U.hits * Math.PI)); }
      else if (p.spK === 'slam') { o.ang = p.spA - 2.7 * Math.max(0, 1 - k * 2); o.len = Math.max(restLen, h.reach - 4); } // zamach zza głowy
      else { o.ang = p.spA - 1.3 + 2.4 * k; o.len = restLen; } // rzut
    } else if (p.atkT > 0 && (!side || side === p.swingSide)) {
      o.k = 1 - p.atkT / h.atkTime;
      o.active = true;
      if (h.style === 'thrust') {
        o.ang = p.face;
        o.len = restLen + (h.reach - restLen) * Math.sin(o.k * Math.PI);
      } else {
        o.dir = side < 0 ? -1 : 1; // lewa szabla tnie w drugą stronę
        if (h.back) { if (o.k > 0.5) o.dir = -1; o.k = o.k * 2 % 1; } // topór wahadłowy: tam i z powrotem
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
      var c0 = Math.cos(o.ang), s0 = Math.sin(o.ang), n;
      if (p.spK === 'spin') for (n = 0; n < 3; n++) { ctx.strokeStyle = ['rgba(255,255,255,0.6)', 'rgba(255,240,180,0.35)', 'rgba(255,255,255,0.2)'][n]; ctx.lineWidth = [6, 13, 22][n]; ctx.beginPath(); ctx.arc(x, y, Math.max(10, o.len - 8), o.ang - 2.6 + n * 0.5, o.ang, false); ctx.stroke(); }
      else if (p.spK === 'slam') { ctx.fillStyle = 'rgba(255,240,190,0.4)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, o.len, p.spA - 2.7, o.ang, false); ctx.closePath(); ctx.fill(); }
      else if (p.spK === 'stab' || p.spK === 'dash') { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = p.spK === 'dash' ? 11 : 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + c0 * p.r, y + s0 * p.r); ctx.lineTo(x + c0 * o.len, y + s0 * o.len); ctx.stroke(); ctx.lineCap = 'butt'; }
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

  // Kolor rozjaśniony (k > 0, w stronę bieli) albo przyciemniony (k < 0, w stronę czerni); wyniki w pamięci
  var shadeMemo = {};
  function shadeHex(hex, k) {
    var key = hex + k;
    if (shadeMemo[key]) return shadeMemo[key];
    var n = parseInt(hex.slice(1), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255], i;
    for (i = 0; i < 3; i++) rgb[i] = Math.round(k > 0 ? rgb[i] + (255 - rgb[i]) * k : rgb[i] * (1 + k));
    return (shadeMemo[key] = 'rgb(' + rgb.join(',') + ')');
  }

  // Ręce bohaterów: z barku (naramiennik z boku tułowia) do łapki na rękojeści. A = { p: gracz, x, y: środek tułowia }
  // Bark jest po tej stronie ekranu, po której jest łapka (tułów rysujemy zawsze od przodu albo od tyłu).
  // side (opcjonalnie): -1 = lewy bark ekranu, 1 = prawy.
  var bareWeapon = false; // broń na stojaku: bez rąk i łapek
  function drawArm(A, hx, hy, side) {
    if (bareWeapon) return;
    var p = A.p, h = p.hero, r = p.r, sd = side || (hx >= A.x ? 1 : -1);
    var sx = A.x + sd * (r - 3), sy = A.y;
    var dx = hx - sx, dy = hy - sy, d = Math.sqrt(dx * dx + dy * dy) || 1, L = r * 1.5;
    // łokieć: im bliżej łapka, tym bardziej ręka zgięta (na zewnątrz i w dół)
    var bend = Math.min(r * 0.4, Math.sqrt(Math.max(0, L * L / 4 - d * d / 4)) * 0.55);
    var nx = -dy / d, ny = dx / d, mx = (sx + hx) / 2, my = (sy + hy) / 2;
    if (nx * sd + ny * 0.8 < 0) { nx = -nx; ny = -ny; }
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx + nx * bend, my + ny * bend, hx, hy);
    ctx.strokeStyle = h.dark; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = h.fur; ctx.lineWidth = 4.6; ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // Broń dwuręczna: h1 = łapka bliżej ostrza, h2 = bliżej końca rękojeści; każda ręka z innego barku
  function drawTwoArms(A, h1, h2) {
    var sd = h1[0] >= A.x ? 1 : -1;
    drawArm(A, h2[0], h2[1], -sd); drawArm(A, h1[0], h1[1], sd);
  }
  // Wolna ręka (bohaterowie z bronią w jednej łapce): opuszczona wzdłuż tułowia po drugiej stronie niż broń
  function drawFreeArm(A, ang) {
    var sd = Math.cos(ang) >= 0 ? -1 : 1, r = A.p.r, sw = Math.sin(A.p.walk) * 1.5;
    var hx = A.x + sd * (r + 0.5), hy = A.y + r * 0.75 + sw;
    drawArm(A, hx, hy, sd); drawPaw(A, hx, hy);
  }
  function drawPaw(A, hx, hy) { if (!bareWeapon) circle(hx, hy, 3.3, A.p.hero.fur, A.p.hero.dark, 1.4); }

  // guard: 'cross' (miecz), 'small' (szabla), 'big' (dwuręczny), 'bell' (szpada)
  // arm (opcjonalnie): bohater, który trzyma broń — wtedy rysujemy też rękę i łapkę (dwuręczny: dwie)
  // Ostrze ma grań: połówka od strony światła (z góry) jaśniejsza, druga ciemniejsza.
  function drawBlade(x, y, ang, from, len, w, edge, blade, curve, guard, arm) {
    var c = Math.cos(ang), s = Math.sin(ang);
    var hx = x + c * from, hy = y + s * from, tx = x + c * len, ty = y + s * len;
    var mx = (hx + tx) / 2 - s * curve, my = (hy + ty) / 2 + c * curve;
    var grip = guard === 'big' ? 13 : 5;
    // łapki na rękojeści (dwuręczny: dwie, ręce z obu barków)
    var hands = !arm ? [] : guard === 'big' ? [[hx - c * 3.5, hy - s * 3.5], [hx - c * 10.5, hy - s * 10.5]] : [[hx - c * grip * 0.5, hy - s * grip * 0.5]];
    var i;
    if (hands.length === 2) drawTwoArms(arm, hands[0], hands[1]);
    else if (hands.length) drawArm(arm, hands[0][0], hands[0][1]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = guard === 'big' ? 4.5 : 3.5;
    ctx.beginPath(); ctx.moveTo(hx - c * grip, hy - s * grip); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, tx, ty);
    ctx.strokeStyle = edge; ctx.lineWidth = w + 2.5; ctx.stroke();
    // dwie połówki ostrza wzdłuż, przesunięte w bok o ćwierć szerokości
    var nx = -s, ny = c, up = ny < 0 || (ny === 0 && nx < 0) ? 1 : -1, off = w / 4;
    for (i = -1; i <= 1; i += 2) {
      var ox = nx * off * i, oy = ny * off * i;
      ctx.beginPath(); ctx.moveTo(hx + ox, hy + oy); ctx.quadraticCurveTo(mx + ox, my + oy, tx + ox * 0.3, ty + oy * 0.3);
      ctx.strokeStyle = i === up ? shadeHex(blade, blade === '#1c1c24' ? 0.25 : 0.55) : shadeHex(blade, -0.38); ctx.lineWidth = w / 2 + 0.3; ctx.stroke();
    }
    if (guard === 'bell') {
      circle(hx, hy, 4.2, '#f7c948', '#9a7c06', 1.2);
    } else {
      var gw = guard === 'big' ? 9 : (guard === 'small' ? 4.5 : 6);
      ctx.strokeStyle = guard === 'cross' ? '#a0682f' : '#d4a72c';
      ctx.lineWidth = guard === 'big' ? 4.5 : 3.5;
      ctx.beginPath(); ctx.moveTo(hx - s * gw, hy + c * gw); ctx.lineTo(hx + s * gw, hy - c * gw); ctx.stroke();
      if (guard === 'big') circle(hx - c * 14.5, hy - s * 14.5, 3, '#d4a72c', '#8a6a10', 1);
    }
    ctx.lineCap = 'butt';
    for (i = 0; i < hands.length; i++) drawPaw(arm, hands[i][0], hands[i][1]);
  }

  // Okrągła tarcza Witka w kolorze gracza, z łapką; do czarnej szabli Puni: biała z czarnym śladem łapy
  function drawShield(p, x, by, r) {
    var sa = p.face - 1.3;
    var sx = x + Math.cos(sa) * r * 0.95, sy = by + 3 + Math.sin(sa) * r * 0.75;
    drawArm({ p: p, x: x, y: by }, sx, sy);
    var white = p.hero.wpn === 23, pawCol = white ? '#1a1a20' : '#fff';
    circle(sx, sy, white ? 9.5 : 8.5, white ? '#fbfbfd' : p.col.main, STEEL_DARK, 2.5);
    ctx.strokeStyle = STEEL; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, white ? 7.5 : 6.5, 0, Math.PI * 2); ctx.stroke();
    circle(sx, sy + 1.5, 2.4, pawCol);
    circle(sx - 2.8, sy - 2, 1.2, pawCol); circle(sx, sy - 3.2, 1.2, pawCol); circle(sx + 2.8, sy - 2, 1.2, pawCol);
  }

  var STEEL = '#c3ccd4', STEEL_DARK = '#4f5a64';

  function lash(ex, ey, sd, col) { // kreska przy zewnętrznym kąciku oka: znak rozpoznawczy bohaterek
    ctx.lineCap = 'round'; ctx.strokeStyle = col || '#1a1216'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(ex + sd * 0.8, ey - 0.8); ctx.quadraticCurveTo(ex + sd * 2.6, ey - 1, ex + sd * 4.2, ey - 2.8); ctx.moveTo(ex + sd * 1.1, ey + 0.6); ctx.lineTo(ex + sd * 3.8, ey + 0.2); ctx.stroke(); ctx.lineCap = 'butt';
  }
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
      if (f.rogue) lash(ex + side * 1.6, ey - 0.8, side, side < 0 ? '#f4f4f6' : '');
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

  function gerbilParts(p, h, x, by, fx, fy, away, r) {
    return { tail: function () { gerbilTail(p, x, by, fx, fy, h); }, body: function () { gerbilBody(p, x, by, r, h, away); }, head: function () { gerbilHead(p, x, by, fx, fy, h, away); } };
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

  function deerParts(p, h, x, by, fx, fy, away, r) {
    return { cape: true, tail: function () { deerTail(x, by, fx, fy, r); }, body: function () { deerBody(p, x, by, r, h, fx, away); }, head: function () { deerHead(p, x, by, fx, fy, h, away); } };
  }

  // ---------------------------------------------------------------------------
  // Żabka Rzekotka
  // ---------------------------------------------------------------------------
  function frogBody(p, x, by, r, h, fx, away) {
    var step = Math.sin(p.walk) * 2;
    for (var sd = -1; sd <= 1; sd += 2) { // stopy pod tułowiem
      ellipsePath(x + sd * 4.5 + fx, by + r + 0.5 - sd * step, 4.4, 2.6);
      ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ellipsePath(x, by + 2, r * 0.82, r);
    ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 2.2; ctx.stroke();
    // napierśnik (z przodu) albo naplecznik (z tyłu)
    ellipsePath(x + (away ? 0 : fx * 1.5), by + 3, r * 0.62, r * 0.66);
    ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.8; ctx.stroke();
    if (!away) {
      circle(x + fx * 1.5, by + 5, 3, p.col.main, p.col.dark, 1.2);
      circle(x + fx * 1.5 - 4, by + 1, 1.3, 'rgba(255,255,255,0.8)');
    }
    // naramienniki
    circle(x - r * 0.78, by - 2, 3.6, '#dde4ea', STEEL_DARK, 1.5);
    circle(x + r * 0.78, by - 2, 3.6, '#dde4ea', STEEL_DARK, 1.5);
    // kołnierz w kolorze gracza
    ellipsePath(x, by - 5, 7, 3);
    ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.2; ctx.stroke();
  }

  function frogHead(p, x, by, fx, fy, h, away) {
    var hx = x + fx * 3, hy = by - 12 + fy * 2, sd;
    ellipsePath(hx, hy, 11, 8.3);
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
        lash(ex + sd * 3, ey - 0.6, sd);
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

  function frogParts(p, h, x, by, fx, fy, away, r) {
    return { cape: true, body: function () { frogBody(p, x, by, r, h, fx, away); }, head: function () { frogHead(p, x, by, fx, fy, h, away); } };
  }

  // ---------------------------------------------------------------------------
  // Kotek Witek
  // ---------------------------------------------------------------------------
  function catParts(p, h, x, by, fx, fy, away, r) {
    return { cape: !h.rogue, tail: function () { catTail(p, x, by, fx, fy, h); }, body: function () { catBody(p, x, by, r, h); }, head: function () { catHead(p, x, by, fx, fy, h); } };
  }

  // ---------------------------------------------------------------------------
  // Bronie w łapkach. Każdy bohater może trzymać każdą (zbrojmistrz w Jeleniowie); h.wpn = numer broni z WEAPON_NAMES
  // ---------------------------------------------------------------------------
  function drawMace(A, ang, len) { // maczuga: trzonek i kolczasta głowica
    var c = Math.cos(ang), s = Math.sin(ang), r = A.p.r, x0 = A.x + c * r * 0.7, y0 = A.y + s * r * 0.7, x1 = A.x + c * (len - 6), y1 = A.y + s * (len - 6), k;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#e6ecf1'; ctx.strokeStyle = '#3e464e'; ctx.lineWidth = 1;
    for (k = 0; k < 8; k++) { var a = ang + k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x1 + Math.cos(a - 0.35) * 7, y1 + Math.sin(a - 0.35) * 7); ctx.lineTo(x1 + Math.cos(a) * 12.5, y1 + Math.sin(a) * 12.5); ctx.lineTo(x1 + Math.cos(a + 0.35) * 7, y1 + Math.sin(a + 0.35) * 7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    circle(x1, y1, 7.5, '#8d98a3', '#3e464e', 1.6); circle(x1 - 2, y1 - 2.5, 2.2, '#dfe6ec');
  }
  function drawSpear(A, ang, tip) { // włócznia w obu łapach, z chorągiewką w kolorze gracza
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), h1 = [x + c * r * 1.3, y + s * r * 1.3], h2 = [x + c * r * 0.4, y + s * r * 0.4];
    drawTwoArms(A, h1, h2); drawPole(x + c * (tip - 82), y + s * (tip - 82), x + c * (tip - 13), y + s * (tip - 13), 2.8);
    function at(d, n) { return [x + c * d - s * n, y + s * d + c * n]; }
    var P = [at(tip, 0), at(tip - 11, 4.6), at(tip - 17, 0), at(tip - 11, -4.6)], k;
    ctx.beginPath(); for (k = 0; k < 4; k++) ctx.lineTo(P[k][0], P[k][1]); ctx.closePath(); ctx.fillStyle = '#eef3f7'; ctx.fill(); ctx.strokeStyle = '#59626a'; ctx.lineWidth = 1.3; ctx.stroke();
    var f = at(tip - 19, 0), w = Math.sin(time * 7) * 2; ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(f[0] - c * 15, f[1] - s * 15 + 9 + w); ctx.lineTo(f[0] - c * 11, f[1] - s * 11); ctx.closePath(); ctx.fillStyle = A.p.col.main; ctx.fill();
    drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  function drawTrident(A, ang, tip) { // trójząb: trzy zęby i perła w nasadzie
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), h1 = [x + c * r * 1.3, y + s * r * 1.3], h2 = [x + c * r * 0.4, y + s * r * 0.4], k;
    drawTwoArms(A, h1, h2); drawPole(x + c * (tip - 78), y + s * (tip - 78), x + c * (tip - 20), y + s * (tip - 20), 2.8);
    ctx.save(); ctx.translate(x + c * (tip - 20), y + s * (tip - 20)); ctx.rotate(ang); ctx.lineCap = ctx.lineJoin = 'round';
    [['#1f5a62', 5], ['#8fe0dc', 2.6]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(19, 0); ctx.moveTo(15, -9); ctx.lineTo(7, -9); ctx.quadraticCurveTo(0, -8, 0, 0); ctx.quadraticCurveTo(0, 8, 7, 9); ctx.lineTo(15, 9); ctx.stroke(); });
    for (k = -1; k <= 1; k++) shape([(k ? 14 : 18), k * 9 - 3, (k ? 21 : 25), k * 9, (k ? 14 : 18), k * 9 + 3], '#eafffb', '#1f5a62', 1.1);
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; circle(0, 0, 3.6, '#fdf6ff', '#8a6aa8', 1.2); ctx.restore(); drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  // ---------------------------------------------------------------------------
  // Broń dodatkowa na plecach; znika, gdy bohater właśnie z niej strzela
  // ---------------------------------------------------------------------------
  function drawBackGear(p, h, x, by, r, fx) {
    var kind = h.main ? (h.main === 'wand' ? '' : 'quiver') : h.shot && h.shot.kind, sd = fx > 0.3 ? -1 : 1, i, S = r / 15, C = { p: p, vx: 0, vy: -1, rot: 0, x: 0, y: 0 };
    if (!kind || kind === 'fire' || p.seat || fireman() || state !== 'test' && land.bucket || p.shotT > 0 && kind !== 'quiver') return;
    function shot(k, ang, ox, oy) { C.kind = k; C.vx = Math.cos(ang); C.vy = Math.sin(ang); C.rot = ang; C.x = ox; C.y = oy; drawHeroShot(C); }
    ctx.save(); ctx.translate(x - fx * r * 0.45, by - r * 0.25); ctx.scale(sd * S, S);
    if (kind === 'bolt') { ctx.scale(1.35, 1.35); drawCrossbow(7, -7, 0.62, -0.785, 0); }
    else if (kind === 'arrow') { ctx.save(); ctx.translate(6, 0); ctx.rotate(-0.6); ctx.scale(1.7, 1.7); drawHyBow(-9, 0, 0, 6, 0, false); ctx.restore(); ctx.save(); ctx.translate(-9, -5); ctx.rotate(-0.15); drawQuiver(0, 0); ctx.restore(); }
    else if (kind === 'quiver') { ctx.translate(8, -5); ctx.rotate(0.8); drawQuiver(0, 0); }
    else if (kind === 'javelin') { shot('javelin', -1.05, 12, -13); shot('javelin', -1.4, 6, -15); shot('javelin', -0.75, 15, -8); }
    else if (kind === 'axe') { ctx.scale(0.85, 0.85); shot('axe', -0.6, 17, -4); shot('axe', -2.54, -17, -4); }
    else if (kind === 'shuriken') { ctx.scale(1.35, 1.35); shot('shuriken', 0.4, 11, -7); shot('shuriken', 0.9, -10, 1); }
    else if (kind === 'dagger') { for (i = 0; i < 3; i++) shot('dagger', -0.75 - i * 0.35, 13 - i * 6, -9 - i * 2); }
    else if (kind === 'stink') { shot('stink', 0, 13, -7); }
    else if (kind === 'egg') { blot(11, -5, 9, 7, '#b98548', '#5a3a1e', 1.6); shot('egg', 0, 7, -11); shot('egg', 0, 14, -11); ln2(3, -6, 19, -6, '#8a5a2a', 2); }
    ctx.restore();
  }
  // ---------------------------------------------------------------------------
  // Poświata: ulty i rzucanie czarów. under = to, co jest za bohaterem i pod jego stopami
  // ---------------------------------------------------------------------------
  function glow(x, y, r, rgb, a) { // świecące koło, które rozjaśnia wszystko pod sobą
    if (a <= 0 || r <= 1) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(0.45, 'rgba(' + rgb + ',' + a * 0.45 + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function drawUltFx(p, x, by, r, under) {
    var U = ULTS[p.hero.wpn], k, a, c, s;
    if (!U) return;
    if (p.guardT > 0) { // kopuła z tarcz; pod koniec mruga
      var R = r + 17, al = p.guardT < 0.8 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 14)) : 1, rgb = U.mirror ? '190,230,255' : '255,215,110';
      if (under) { glow(x, by, R + 20, rgb, 0.4 * al); return; }
      ctx.save(); ctx.globalAlpha *= al; circle(x, by - 3, R, 'rgba(' + rgb + ',0.16)', 'rgba(' + rgb + ',0.95)', 2.6);
      for (k = 0; k < 6; k++) { a = k * Math.PI / 3 + time * 1.6; ctx.save(); ctx.translate(x + Math.cos(a) * R, by - 3 + Math.sin(a) * R * 0.92); shape([-6, -8, 6, -8, 6, 1, 0, 8, -6, 1], U.mirror ? '#f4fbff' : p.col.main, U.mirror ? '#5a86a8' : '#8a6210', 1.6); ln2(0, -6, 0, 4, 'rgba(255,255,255,0.7)', 1.6); ctx.restore(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, by - 3, R - 5, -2.5, -1.6, false); ctx.stroke(); ctx.restore();
    }
    if (p.spT > 0 && p.spK === 'dash') { // smugi za szarżującym
      c = Math.cos(p.spA); s = Math.sin(p.spA);
      if (under) { glow(x, by, r + 34, '255,240,190', 0.55); ctx.lineCap = 'round'; for (k = -2; k <= 2; k++) { a = 46 + (2 - Math.abs(k)) * 26; ctx.strokeStyle = k % 2 ? 'rgba(255,255,255,0.5)' : p.col.light; ctx.lineWidth = 5 - Math.abs(k); ctx.beginPath(); ctx.moveTo(x - s * k * 6, by + c * k * 6); ctx.lineTo(x - c * a - s * k * 7, by - s * a + c * k * 7); ctx.stroke(); } ctx.lineCap = 'butt'; }
      else if (U.point) { a = r + 24; ctx.strokeStyle = 'rgba(255,245,200,0.85)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x + c * a - s * 20, by + s * a + c * 20); ctx.quadraticCurveTo(x + c * (a + 58), by + s * (a + 58), x + c * a + s * 20, by + s * a - c * 20); ctx.stroke(); }
    } else if (p.spT > 0 && under) glow(x, by, r + 30, '255,240,190', 0.35);
  }
  function drawCast(p, x, y, by, r, under) {
    var q, a, k, el, O, R, ang, px, py, back;
    if (!(p.castT > 0)) { if (under && p.shotT > 0 && p.hero.main === 'wand' && ORB[p.hero.elem]) glow(x, by - 4, r + 20, ORB[p.hero.elem][2], 0.5 * p.shotT / 0.25); return; } // zwykły pocisk: lekki błysk
    el = p.castK; O = ORB[el]; if (!O) return;
    q = 1 - p.castT / CAST_TIME; a = Math.min(1, q * 9) * Math.min(1, (1 - q) * 2.2);
    if (under) { glow(x, by - 4, r + 58, O[2], 0.85 * a); ctx.save(); ctx.globalAlpha *= a; }
    else { ctx.save(); ctx.globalAlpha *= a; }
    if (el === 'water') { // fala pod stopami i krople
      if (under) for (k = 0; k < 4; k++) { R = (r + 6) + ((q * 1.6 + k * 0.25) % 1) * 46; ctx.globalAlpha = a * (1 - (R - r - 6) / 50); ellipsePath(x, y + r - 2, R, R * 0.42); ctx.strokeStyle = k % 2 ? '#e6f8ff' : '#4ab0ff'; ctx.lineWidth = 6 - k; ctx.stroke(); }
      else {
        ctx.fillStyle = 'rgba(90,185,255,0.75)'; ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 2; ctx.beginPath(); // grzywa z przodu stóp
        for (k = 0; k <= 16; k++) { ang = k / 16 * Math.PI; px = x + Math.cos(ang) * (r + 13); py = y + r - 2 + Math.sin(ang) * (r + 13) * 0.4 - 6 - Math.abs(Math.sin(k * 0.9 + time * 12)) * 9 * (1 - q * 0.6); if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        for (k = 16; k >= 0; k--) { ang = k / 16 * Math.PI; ctx.lineTo(x + Math.cos(ang) * (r + 13), y + r + 3 + Math.sin(ang) * (r + 13) * 0.4); } ctx.closePath(); ctx.fill(); ctx.stroke();
        for (k = 0; k < 10; k++) { ang = k * 0.63 + 0.2; R = (q * 1.5 + k * 0.13) % 1; circle(x + Math.cos(ang) * (r + 8 + R * 16), y + r * 0.6 + Math.sin(ang) * 9 - Math.sin(R * Math.PI) * 38, 2.8, '#c8efff', '#3a94e0', 1); }
      }
    } else if (el === 'fire') { // rozbłysk: promienie i płomienie
      if (under) { ctx.globalCompositeOperation = 'lighter'; for (k = 0; k < 14; k++) { ang = k * Math.PI / 7 + time * 0.8; R = r + 26 + (k % 2) * 16 + 30 * Math.sin(Math.min(1, q * 2) * Math.PI); shape([x + Math.cos(ang - 0.09) * r, by - 4 + Math.sin(ang - 0.09) * r, x + Math.cos(ang) * R, by - 4 + Math.sin(ang) * R, x + Math.cos(ang + 0.09) * r, by - 4 + Math.sin(ang + 0.09) * r], k % 2 ? 'rgba(255,190,60,0.7)' : 'rgba(255,110,30,0.7)'); } ctx.globalCompositeOperation = 'source-over'; for (k = -2; k <= 2; k++) drawFlameTongue(x + k * (r * 0.5), y + r - 4, 44 - Math.abs(k) * 9 + Math.sin(time * 20 + k * 2) * 6); }
      else for (k = 0; k < 9; k++) { R = (q * 1.7 + k * 0.17) % 1; circle(x + Math.sin(k * 2.4 + R * 4) * (r + 5), y + r - R * 62, 3.4 * (1 - R) + 0.8, k % 2 ? '#ffe27a' : '#ff9a2a'); }
    } else if (el === 'earth') { // kamienie krążą dookoła, pył przy ziemi
      if (under) { ellipsePath(x, y + r - 2, r + 26, (r + 26) * 0.4); ctx.fillStyle = 'rgba(190,140,80,0.4)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,215,150,0.8)'; ctx.lineWidth = 3; ctx.stroke(); }
      for (k = 0; k < 11; k++) {
        ang = k * Math.PI * 2 / 11 + time * 7; back = Math.sin(ang) < 0; if (back !== under) continue;
        R = r + 13 + (k % 3) * 6; px = x + Math.cos(ang) * R; py = by + 8 - (k % 4) * 11 - Math.min(1, q * 4) * 4 + Math.sin(ang) * R * 0.36;
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang * 2 + k); ctx.scale(1 + k % 3 * 0.22, 1 + k % 3 * 0.22); shape([-6, -2, -2, -6, 5, -4, 6, 2, 1, 6, -5, 4], k % 2 ? '#a5764a' : '#8a7a68', '#3e2812', 1.4); shape([-3, -2, -1, -4, 3, -3, 1, 0], '#e8c898'); ctx.restore();
      }
    } else { // powietrze: wstęgi wiatru na trzech wysokościach i porwane listki
      ctx.lineCap = 'round';
      for (k = 0; k < 4; k++) {
        ang = time * 11 + k * 1.7; R = r + 9 + k * 5 + q * 10; py = y + r - 6 - k * 14;
        ctx.save(); ctx.translate(x, py); ctx.scale(1, 0.36); ctx.beginPath(); ctx.rect(-120, under ? -300 : 0, 240, 300); ctx.clip();
        ctx.strokeStyle = k % 2 ? 'rgba(160,240,225,0.95)' : 'rgba(250,255,255,0.95)'; ctx.lineWidth = 6 - k * 0.7; ctx.beginPath(); ctx.arc(0, 0, R, ang, ang + 4.3, false); ctx.stroke(); ctx.restore();
      }
      for (k = 0; k < 6; k++) { ang = time * 9 + k * 1.05; if ((Math.sin(ang) < 0) !== under) continue; blot(x + Math.cos(ang) * (r + 22), by + 6 - k * 8 + Math.sin(ang) * 10, 3.6, 2, k % 2 ? '#9ae06a' : '#eafff4', '#3f8a5a', 0.8); }
      ctx.lineCap = 'butt';
    }
    ctx.restore();
    if (!under) glow(x, by - 6, r + 16, O[2], 0.5 * a); // sam bohater też jaśnieje
  }
  function drawWarHammer(A, ang, len) { // młot bojowy: długi trzonek i stalowy obuch w poprzek
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), h1 = [x + c * r * 1.3, y + s * r * 1.3], h2 = [x + c * r * 0.4, y + s * r * 0.4], hx = x + c * (len - 9), hy = y + s * (len - 9);
    drawTwoArms(A, h1, h2); drawPole(x - c * 10, y - s * 10, hx, hy, 3.4);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    ctx.fillStyle = '#8d98a3'; ctx.fillRect(-7, -14, 14, 28); ctx.fillStyle = '#c9d2d9'; ctx.fillRect(-7, -14, 5, 28); ctx.fillStyle = '#e0b23a'; ctx.fillRect(-7, -4, 14, 8); ctx.strokeStyle = '#333b43'; ctx.lineWidth = 1.8; ctx.strokeRect(-7, -14, 14, 28);
    ctx.restore(); drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  // Topór wahadłowy: długi drzewiec i wielkie ostrze w kształcie półksiężyca, jak w wahadle
  function drawPendulum(A, ang, len) {
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), h1 = [x + c * r * 1.3, y + s * r * 1.3], h2 = [x + c * r * 0.4, y + s * r * 0.4], hx = x + c * (len - 16), hy = y + s * (len - 16);
    drawTwoArms(A, h1, h2); drawPole(x - c * 12, y - s * 12, hx, hy, 3.4);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(-9, -24); ctx.quadraticCurveTo(31, 0, -9, 24); ctx.quadraticCurveTo(5, 8, 1, 0); ctx.quadraticCurveTo(5, -8, -9, -24); ctx.closePath(); ctx.fillStyle = '#cfd8df'; ctx.fill(); ctx.strokeStyle = '#3e4a55'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-3, -18); ctx.quadraticCurveTo(22, 0, -3, 18); ctx.stroke();
    ctx.restore(); circle(hx, hy, 5.5, '#e0a83a', '#6a4210', 1.8); drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  function drawPickaxe(A, ang, len) { // kilof: wygięte żelazo z dwoma szpicami
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), h1 = [x + c * r * 1.25, y + s * r * 1.25], h2 = [x + c * r * 0.4, y + s * r * 0.4], hx = x + c * (len - 8), hy = y + s * (len - 8);
    drawTwoArms(A, h1, h2); drawPole(x - c * 4, y - s * 4, hx, hy, 3);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(-10, -21); ctx.quadraticCurveTo(10, -8, 7, 0); ctx.quadraticCurveTo(10, 8, -10, 21); ctx.quadraticCurveTo(1, 8, -3, 0); ctx.quadraticCurveTo(1, -8, -10, -21); ctx.closePath(); ctx.fillStyle = '#9aa6b0'; ctx.fill(); ctx.strokeStyle = '#2f3840'; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.fillStyle = '#e0b23a'; ctx.fillRect(-4, -4, 10, 8); ctx.restore(); drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  function drawDrill(A, ang, ext) { // świder: skrzynka z korbą i stożek, który się kręci; ext = wysunięcie przy pchnięciu
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), d = r * 0.75 + ext, h1 = [x + c * (d + 9), y + s * (d + 9)], h2 = [x + c * (d - 1), y + s * (d - 1)], k, spin = time * (A.p.atkT > 0 || A.p.spT > 0 ? 26 : 2);
    drawTwoArms(A, h1, h2);
    ctx.save(); ctx.translate(x + c * d, y + s * d); ctx.rotate(ang);
    ctx.fillStyle = '#a0622a'; ctx.fillRect(-3, -6.5, 17, 13); ctx.strokeStyle = '#3a200c'; ctx.lineWidth = 1.8; ctx.strokeRect(-3, -6.5, 17, 13); ctx.fillStyle = '#e0b23a'; ctx.fillRect(12, -8, 5, 16); ctx.strokeRect(12, -8, 5, 16);
    ctx.beginPath(); ctx.moveTo(17, -8.5); ctx.lineTo(40, 0); ctx.lineTo(17, 8.5); ctx.closePath(); ctx.fillStyle = '#c3ccd4'; ctx.fill(); ctx.strokeStyle = '#39434c'; ctx.stroke(); ctx.lineWidth = 2;
    for (k = 0; k < 4; k++) { var q = (k / 4 + spin * 0.12) % 1, w = 8 * (1 - q); ctx.beginPath(); ctx.moveTo(17 + q * 22, -w); ctx.lineTo(20 + q * 19, w * 0.8); ctx.stroke(); }
    ctx.restore(); drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  function drawLanternFlail(A, ang, len, swing) { // latarnia na łańcuchu; w spoczynku zwisa
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang), hx = x + c * r * 0.95, hy = y + s * r * 0.95, ex = x + c * (r + 15), ey = y + s * (r + 15), lx = swing ? x + c * (len - 5) : ex + 3, ly = swing ? y + s * (len - 5) : ey + 17 + Math.sin(time * 3) * 1.5, k;
    drawFreeArm(A, ang); drawArm(A, hx, hy); drawPole(x + c * r * 0.7, y + s * r * 0.7, ex, ey, 3);
    for (k = 1; k < 6; k++) circle(ex + (lx - ex) * k / 6, ey + (ly - ey) * k / 6, 1.9, '#aab4bc', '#3e464e', 1);
    circle(lx, ly, 17 + Math.sin(time * 9) * 1.5, 'rgba(255,205,90,0.28)'); ctx.fillStyle = '#ffe27a'; ctx.fillRect(lx - 6, ly - 6, 12, 13); ctx.strokeStyle = '#4a3216'; ctx.lineWidth = 2; ctx.strokeRect(lx - 6, ly - 6, 12, 13); ctx.beginPath(); ctx.moveTo(lx, ly - 6); ctx.lineTo(lx, ly + 7); ctx.stroke(); ctx.fillStyle = '#8a5a2a'; ctx.fillRect(lx - 8, ly - 9, 16, 4); ctx.fillRect(lx - 8, ly + 6, 16, 3.5); drawPaw(A, hx, hy);
  }
  function drawBowMain(p, h, x, by, r) { // długi łuk albo kusza w łapach; z bliska (trójkąt) i w obrocie: sztylet
    var A = { p: p, x: x, y: by }, c = Math.cos(p.face), s = Math.sin(p.face);
    if (p.atkT > 0) {
      var o = weaponPose(p, h, 0.6, r + 12, 0); drawSwoosh(p, h, x, by, o); drawFreeArm(A, o.ang);
      drawBlade(x, by, o.ang, r * 0.95, Math.min(o.len, r + 18), 2.6, '#4a5560', '#eef3f7', 0, 'small', A); return;
    }
    var gx = x + c * (r + 3), gy = by + 2 + s * (r + 3) * 0.9;
    drawArm(A, x + c * r * 0.5, by + 5 + s * r * 0.4, Math.cos(p.face) >= 0 ? -1 : 1);
    if (h.main === 'xbow') drawCrossbow(x + c * (r + 4), by + 3 + s * (r + 4) * 0.8, c, s, p.shotCd > 0.2 ? 0 : 1);
    else { ctx.save(); ctx.translate(x, by + 2); ctx.scale(1.35, 1.35); drawHyBow(0, 0, p.face, r * 0.62, p.shotT > 0 ? 0 : 0.7, p.shotT <= 0); ctx.restore(); }
    drawArm(A, gx, gy); drawPaw(A, gx, gy);
  }
  function drawCrossbow(cx, cy, c, s, load) {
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
    if (load) { ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - c * 2, cy - s * 2); ctx.lineTo(cx + c * 14, cy + s * 14); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }
  // --- czary: różdżki, pociski i to, co zostaje na ziemi
  var ORB = { fire: ['#ffb020', '#a34d00', '255,120,30'], water: ['#5cc4ff', '#1a5aa0', '70,170,255'], wind: ['#e6fffa', '#6fa8a0', '200,245,235'], earth: ['#c08a4a', '#5a3814', '180,125,65'] };
  function drawElemBall(s) {
    var k, a = Math.atan2(s.vy, s.vx);
    if (s.kind === 'stoneball') {
      ctx.rotate(s.rot * 0.5); ctx.beginPath(); for (k = 0; k < 7; k++) ctx.lineTo(Math.cos(k * 0.9) * (8 + k % 2 * 2), Math.sin(k * 0.9) * (8 + (k + 1) % 2 * 2));
      ctx.closePath(); ctx.fillStyle = '#9a6a3a'; ctx.fill(); ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 2; ctx.stroke(); circle(-2, -2, 2.6, '#c89a62'); return;
    }
    ctx.rotate(a);
    if (s.kind === 'bigfire') {
      for (k = 5; k >= 1; k--) circle(-k * 8, Math.sin(time * 26 + k) * 3, 14 - k * 2, 'rgba(255,' + (80 + k * 25) + ',20,' + (0.6 - k * 0.09) + ')');
      circle(0, 0, 17, 'rgba(255,120,20,0.4)'); circle(0, 0, 12, '#ff8a1a', '#b23a00', 2); circle(2, -2, 6.5, '#fff3a0');
    } else if (s.kind === 'waterball') {
      for (k = 4; k >= 1; k--) circle(-k * 5, Math.sin(time * 22 + k) * 2, 6 - k, 'rgba(110,195,255,' + (0.6 - k * 0.1) + ')');
      circle(0, 0, 7.5, '#3f9ae8', '#1a5aa0', 1.6); circle(2, -2.5, 2.6, '#e2f5ff');
    } else {
      ctx.strokeStyle = 'rgba(235,255,250,0.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-k * 6, 0, 8 - k * 1.8, time * 20 + k, time * 20 + k + 4, false); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
  }
  function drawSpellWall(o) { // ściana z ziemi i kamieni wyrasta, a po 5 sekundach się rozsypuje
    var up = Math.min(1, (WALL_TIME - o.life) * 6, o.life * 3), n = o.w > o.h ? 5 : 4, k;
    for (k = 0; k < n; k++) {
      var x = o.w > o.h ? o.x - o.w / 2 + (k + 0.5) * o.w / n : o.x, y = o.w > o.h ? o.y : o.y - o.h / 2 + (k + 0.5) * o.h / n, h = (32 + (k * 7) % 11) * up, w = o.w > o.h ? o.w / n + 2 : o.w + 4;
      shadow(x, y + 9, w * 0.7); ctx.beginPath(); ctx.moveTo(x - w / 2, y + 11); ctx.lineTo(x - w / 2 + 2, y - h + 5); ctx.lineTo(x - 2, y - h - 3); ctx.lineTo(x + w / 2 - 2, y - h + 7); ctx.lineTo(x + w / 2, y + 11); ctx.closePath();
      ctx.fillStyle = k % 2 ? '#93643a' : '#a5764a'; ctx.fill(); ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,230,180,0.35)'; ctx.beginPath(); ctx.moveTo(x - w / 4, y - h + 8); ctx.lineTo(x - w / 4 + 2, y); ctx.stroke();
    }
  }
  function drawSpell(s, under) { // under: warstwa pod postaciami
    var q = 1 - s.t / s.max, k, a, R;
    if (s.kind === 'tornado') { if (!under) { ctx.save(); ctx.globalAlpha = Math.min(1, s.t * 2, (s.max - s.t) * 4) * 0.85; ctx.translate(s.x, s.y); ctx.scale(0.55, 0.55); drawTornado({ x: 0, y: 0 }); ctx.restore(); } return; }
    if (s.kind === 'quake') { // pęknięcia i fala od uderzenia w ziemię
      ctx.save(); ctx.globalAlpha = 1 - q;
      if (under) { ellipsePath(s.x, s.y, s.r, s.r * 0.8); ctx.fillStyle = 'rgba(60,40,20,0.35)'; ctx.fill(); ctx.strokeStyle = '#2e1c0c'; ctx.lineWidth = 3; for (k = 0; k < 7; k++) { a = k * 0.9 + s.x; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a + 0.2) * s.r * 0.5, s.y + Math.sin(a + 0.2) * s.r * 0.4); ctx.lineTo(s.x + Math.cos(a) * s.r * 0.95, s.y + Math.sin(a) * s.r * 0.76); ctx.stroke(); } }
      else { R = s.r * Math.sqrt(q); ellipsePath(s.x, s.y, R, R * 0.8); ctx.strokeStyle = s.col; ctx.lineWidth = 9 * (1 - q) + 2; ctx.stroke(); for (k = 0; k < 8; k++) { a = k * 0.785 + 0.3; blot(s.x + Math.cos(a) * R * 0.85, s.y + Math.sin(a) * R * 0.68 - Math.sin(q * Math.PI) * 22, 4.5, 3.6, '#a08a70', '#3e2c1a', 1.2); } }
      ctx.restore(); return;
    }
    if (s.kind === 'flames') {
      if (under) { circle(s.x, s.y, FLAME_R, 'rgba(255,120,20,' + 0.22 * (1 - q) + ')'); return; }
      for (k = 0; k < 16; k++) { a = k * Math.PI / 8 + q * 2; R = 26 + (FLAME_R - 26) * Math.min(1, q * 2); drawFlameTongue(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R * 0.85, (22 + (k % 3) * 6) * (1 - q)); }
    } else if (s.kind === 'stones') {
      if (under) return;
      for (k = 0; k < 7; k++) { a = k * Math.PI * 2 / 7 + q * 7; R = 30 + (STONE_R - 30) * Math.sin(q * Math.PI); circle(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R * 0.85, 8, '#9a6a3a', '#4a2e12', 2); circle(s.x + Math.cos(a) * R - 2, s.y + Math.sin(a) * R * 0.85 - 2, 2.6, '#c89a62'); }
    } else if (s.kind === 'push') {
      if (under) return;
      for (k = 0; k < 3; k++) { R = PUSH_R * Math.max(0.1, Math.min(1, q * 1.3 - k * 0.14)); ctx.strokeStyle = 'rgba(235,255,250,' + (0.85 - k * 0.2) * (1 - q) + ')'; ctx.lineWidth = 7 - k * 2; ctx.beginPath(); ctx.arc(s.x, s.y, R, k + q * 3, k + q * 3 + 5.2, false); ctx.stroke(); }
    } else if (s.kind === 'wave') {
      if (under) return;
      for (k = 0; k < 3; k++) { R = 20 + (WAVE_R - 20) * Math.max(0, q * 1.15 - k * 0.12); ctx.strokeStyle = ['rgba(240,252,255,', 'rgba(90,180,245,', 'rgba(40,120,210,'][k] + (1 - q * 0.8) + ')'; ctx.lineWidth = [6, 14, 12][k]; ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(4, R), s.a - 0.85, s.a + 0.85, false); ctx.stroke(); }
    } else if (s.kind === 'boom') {
      if (under) return;
      circle(s.x, s.y, BOOM_R * Math.sqrt(q), 'rgba(255,130,30,' + 0.5 * (1 - q) + ')', 'rgba(255,220,120,' + (1 - q) + ')', 5); circle(s.x, s.y, BOOM_R * 0.5 * Math.sqrt(q), 'rgba(255,245,180,' + 0.8 * (1 - q) + ')');
    } else if (s.kind === 'heal' && !under) {
      ctx.strokeStyle = 'rgba(120,225,255,' + (1 - q) + ')'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(s.fx, s.fy - 10); ctx.quadraticCurveTo((s.x + s.fx) / 2, Math.min(s.y, s.fy) - 60, s.x, s.y - 10); ctx.stroke(); ctx.setLineDash([]);
      circle(s.x, s.y - 8, 16 + q * 22, null, 'rgba(125,255,190,' + (1 - q) + ')', 4);
      for (k = 0; k < 4; k++) { var hx = s.x - 18 + k * 12, hy = s.y - 14 - q * 40 - (k % 2) * 8; ctx.fillStyle = 'rgba(125,255,176,' + (1 - q) + ')'; ctx.fillRect(hx - 1.5, hy - 5, 3, 10); ctx.fillRect(hx - 5, hy - 1.5, 10, 3); }
    }
  }
  function drawFlameTongue(x, y, h) {
    if (h < 2) return;
    ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(x - h * 0.34, y); ctx.quadraticCurveTo(x - h * 0.3, y - h * 0.6, x, y - h); ctx.quadraticCurveTo(x + h * 0.3, y - h * 0.6, x + h * 0.34, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.moveTo(x - h * 0.17, y); ctx.quadraticCurveTo(x, y - h * 0.4, x, y - h * 0.6); ctx.quadraticCurveTo(x, y - h * 0.4, x + h * 0.17, y); ctx.closePath(); ctx.fill();
  }
  function fireman() { return !!land.bucket && waveState !== 'travel'; } // w Jagódkowie bohaterowie mają wiadra zamiast broni
  function drawWeapon(p, h, x, by, r) {
    if (fireman()) { drawBucket(p, x, by, r); return; }
    var A = { p: p, x: x, y: by }, w = h.wpn, o, gx, gy, c, s;
    if (h.main === 'bow' || h.main === 'xbow') { drawBowMain(p, h, x, by, r); return; }
    if (w === 8 || w === 10) { // maczuga; młot trzyma się w obu łapach
      o = weaponPose(p, h, w === 8 ? 0.9 : 0.75, r + (w === 8 ? 22 : 34), 0); drawSwoosh(p, h, x, by, o);
      if (w === 10) { drawWarHammer(A, o.ang, o.len); return; }
      gx = x + Math.cos(o.ang) * r * 0.95; gy = by + Math.sin(o.ang) * r * 0.95; drawFreeArm(A, o.ang); drawArm(A, gx, gy); drawMace(A, o.ang, o.len); drawPaw(A, gx, gy); return;
    }
    if (w === 17) { o = weaponPose(p, h, 0.7, r + 44, 0); drawSwoosh(p, h, x, by, o); drawPendulum(A, o.ang, o.len); return; }
    if (w === 18) { o = weaponPose(p, h, 0.8, r + 27, 0); drawSwoosh(p, h, x, by, o); drawPickaxe(A, o.ang, o.len); return; }
    if (w === 19) { o = weaponPose(p, h, 0.35, r + 36, 0); drawSwoosh(p, h, x, by, o); drawDrill(A, o.ang, Math.max(0, o.len - r - 36)); return; }
    if (w === 20) { o = weaponPose(p, h, 0.7, r + 20, 0); drawSwoosh(p, h, x, by, o); drawLanternFlail(A, o.ang, o.len, o.active); return; }
    if (w === 21) { // katana: lekko wygięta, czerwony oplot; po uniku ostrze błyszczy
      o = weaponPose(p, h, 0.7, r + 30, 0); drawSwoosh(p, h, x, by, o); drawFreeArm(A, o.ang);
      if (state === 'play' && p.dashCd > SIZES[h.size].dashCd - IAI_TIME) drawBlade(x, by, o.ang, r * 1.1, o.len + 2, 7, 'rgba(255,255,255,0)', 'rgba(150,235,255,0.7)', -5, 'small');
      drawBlade(x, by, o.ang, r * 1.1, o.len, 2.6, '#2a3038', '#eef5fa', -5, 'small', A);
      c = Math.cos(o.ang); s = Math.sin(o.ang); ctx.strokeStyle = '#b02a34'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(x + c * r * 0.72, by + s * r * 0.72); ctx.lineTo(x + c * r * 1.02, by + s * r * 1.02); ctx.stroke(); circle(x + c * r * 1.1, by + s * r * 1.1, 3.4, '#2a2a32', '#d4a72c', 1.4); drawPaw(A, x + c * r * 0.85, by + s * r * 0.85); return;
    }
    if (w === 22) { // szabla: szeroka, wygięta, ze złotą gardą
      o = weaponPose(p, h, 0.9, r + 23, 0); drawSwoosh(p, h, x, by, o); drawFreeArm(A, o.ang); drawBlade(x, by, o.ang, r * 0.95, o.len, 5, '#5a4a2a', '#f3f0e2', 7, 'small', A); return;
    }
    if (w === 23) { // czarna szabla; w drugiej łapce biała tarcza (drawShield)
      o = weaponPose(p, h, 0.9, r + 23, 0); drawSwoosh(p, h, x, by, o); drawBlade(x, by, o.ang, r * 0.95, o.len, 5, '#000000', '#1c1c24', 7, 'small', A); return;
    }
    if (w === 24) { o = weaponPose(p, h, 0.5, r + 40, 0); drawSwoosh(p, h, x, by, o); drawTrident(A, o.ang, o.len); return; }
    if (w === 9) { o = weaponPose(p, h, 0.5, r + 44, 0); drawSwoosh(p, h, x, by, o); drawSpear(A, o.ang, o.len); return; }
    if (w === 1) { // dwie szable wygięte grzbietem do tyłu: lewa i prawa w przeciwne strony
      var oR = weaponPose(p, h, 1.0, r + 17, 1), oL = weaponPose(p, h, -1.0, r + 17, -1);
      drawSwoosh(p, h, x, by, (p.spT > 0 || p.swingSide > 0) ? oR : oL);
      drawBlade(x, by, oL.ang, r * 0.95, oL.len, 3, '#000000', '#34343c', 4, 'small', { p: p, x: x, y: by, side: -1 });
      drawBlade(x, by, oR.ang, r * 0.95, oR.len, 3, '#000000', '#34343c', -4, 'small', { p: p, x: x, y: by, side: 1 });
    } else if (w === 2) { // wielki miecz w obu łapach
      o = weaponPose(p, h, 0.75, r + 34, 0);
      drawSwoosh(p, h, x, by, o);
      drawBlade(x, by, o.ang, r * 1.2, o.len, 6, '#4a5560', '#e6ecf1', 0, 'big', A);
    } else if (w === 3) { // pchnięcie: szpada ma stałą długość, cała przesuwa się do przodu i wraca (ręka się wyciąga)
      var rest = r + 24;
      o = weaponPose(p, h, 0.8, rest, 0);
      drawSwoosh(p, h, x, by, o);
      var ext = Math.max(0, o.len - rest);
      drawFreeArm(A, o.ang);
      drawBlade(x, by, o.ang, r * 0.95 + ext, rest + ext, 1.8, '#6d7780', '#f4f8fb', 0, 'bell', A);
    } else if (w === 4) drawDaggers(p, h, x, by, r);
    else if (w === 5 || h.main === 'wand') { // kostur albo różdżka; łapka ok. 1/3 od dołu (kostur idzie od x - 6c, by + 8 do x + (r + 16)c, by + (r + 16)s - 8)
      o = weaponPose(p, h, 0.9, r + 10, 0); c = Math.cos(o.ang); s = Math.sin(o.ang);
      drawSwoosh(p, h, x, by, o);
      gx = x - c * 6 + (c * (r + 22)) * 0.4; gy = by - s * 6 + 8 + (s * (r + 22) - 16) * 0.4;
      drawFreeArm(A, o.ang); drawArm(A, gx, gy); drawWizardStaff(p, x, by, o.ang, r, (h.main === 'wand' || h.shot.kind === 'fire') && p.shotT > 0 ? p.shotT / 0.25 : 0); drawPaw(A, gx, gy);
    } else if (w === 6) { // toporek w spoczynku uniesiony, ostrzem do wroga
      o = weaponPose(p, h, -0.7, r + 17, 0);
      drawSwoosh(p, h, x, by, o);
      gx = x + Math.cos(o.ang) * (r * 0.9 + 3); gy = by + Math.sin(o.ang) * (r * 0.9 + 3);
      drawFreeArm(A, o.ang); drawArm(A, gx, gy); drawHatchet(x, by, o.ang, r * 0.9, o.len); drawPaw(A, gx, gy);
    } else if (w === 7) {
      o = weaponPose(p, h, -0.6, r + 48, 0);
      drawSwoosh(p, h, x, by, o); drawHeroHalberd(A, o.ang, o.len);
    } else { // miecz (tarczę rysuje drawPlayer: raz przed, raz za tułowiem)
      o = weaponPose(p, h, 1.2, r + 19, 0);
      drawSwoosh(p, h, x, by, o);
      drawBlade(x, by, o.ang, r * 0.95, o.len, 3.5, '#5a6470', '#eef3f7', 0, 'cross', A);
    }
  }
  function drawDaggers(p, h, x, by, r) {
    var n, a, d, px, py;
    if (p.spT > 0) { // sztylety krążą dookoła
      var kk = 1 - p.spT / (p.spDur || 1), rad = 62 * Math.min(1, Math.sin(kk * Math.PI) * 1.8);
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
        var A = { p: p, x: x, y: by, side: side }, hx0 = x + Math.cos(a) * r * 1.0, hy0 = by + Math.sin(a) * r * 1.0;
        drawArm(A, hx0, hy0); drawPaw(A, hx0, hy0); // łapka, która rzuciła
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; if (ctx.setLineDash) ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.7, by + Math.sin(a) * r * 0.7); ctx.lineTo(px, py); ctx.stroke();
        if (ctx.setLineDash) ctx.setLineDash([]);
        drawHeroShot({ x: px, y: py, vx: 1, vy: 0, kind: 'dagger', rot: a + tk * Math.PI * 4, p: p });
      } else drawBlade(x, by, p.face + side * 1.0, r * 0.95, r + 13, 2.5, '#3a3f45', '#e6ebef', 0, 'small', { p: p, x: x, y: by, side: side });
    }
  }

  // Strój od krawca, gdy inny niż własny strój postaci: 0 zbroja, 1 skórzany pancerz, 2 szata
  // Stroje z miasteczek; kolor gracza zawsze widać na pasie, szarfie albo chuście
  // Druga porcja strojów z miasteczek (numery 10-24, po trzy na miasto); T: pomocnicze kształty z outfitFromTown
  function outfitFromTown2(T, h, x, by, r, fx, away, fit, c) {
    var i, k, sd, q, y0 = by + 3, R0 = r - 1;
    function clipBody(fn) { ctx.save(); ctx.beginPath(); ctx.arc(x, y0, R0 - 1, 0, Math.PI * 2); ctx.clip(); fn(); ctx.restore(); }
    function base(col, line) { circle(x, y0, R0, col, line, 2.2); }
    function cross(col) { ln2(x - 7, by - 6, x + 7, by + 8, col, 3); ln2(x + 7, by - 6, x - 7, by + 8, col, 3); } // szelki z tyłu
    if (fit === 10) { // dworski kaftan: bufiaste rękawy, guziki i koronka
      base(c.main, c.dark); clipBody(function () { for (i = -2; i <= 2; i++) ln2(x + i * r * 0.42, by - r, x + i * r * 0.42, by + r + 4, c.light, 2); }); T.belt('#f7c948', '#fff6c0'); T.pads(c.light, c.dark, 0.44); for (sd = -1; sd <= 1; sd += 2) ln2(x + sd * (r - 2), by - 6, x + sd * (r - 2), by + 4, c.main, 2.4);
      if (!away) for (i = 0; i < 3; i++) circle(x + fx, by - 1 + i * 6, 1.6, '#ffd34d', '#8a6210', 0.7); T.scarf('#ffffff', '#a8a498');
    } else if (fit === 11) { // muszkieter: niebieski płaszczyk ze srebrnym krzyżem
      base('#6a3f22', '#2e1a08'); shape([x - r * 0.62, by - 7, x + r * 0.62, by - 7, x + r * 0.8, by + r + 1, x - r * 0.8, by + r + 1], c.main, c.dark, 1.8); q = away ? 0 : fx; ln2(x + q, by - 3, x + q, by + r - 2, '#f4f6fa', 4); ln2(x - 6 + q, by + 3, x + 6 + q, by + 3, '#f4f6fa', 4); circle(x + q, by + 3, 1.8, '#ffd34d'); T.pads('#8a5a30', '#2e1a08', 0.3); ellipsePath(x, by - 5, r * 0.84, 4.6); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#a8a498'; ctx.lineWidth = 1.2; ctx.stroke();
    } else if (fit === 12) { // ogrodnik: koszula w kratę, zielone ogrodniczki i marchewka w kieszeni
      base(c.light, c.dark); clipBody(function () { for (i = -3; i <= 3; i++) { ln2(x + i * 5, by - r, x + i * 5, by + 6, c.main, 1.8); ln2(x - r, by - 6 + (i + 3) * 4, x + r, by - 6 + (i + 3) * 4, c.main, 1.2); } rr2(x - r, by + 6, r * 2, r, '#4a8a3c', '#1f4a18', 1.5); });
      if (away) cross('#4a8a3c'); else { for (sd = -1; sd <= 1; sd += 2) ln2(x + sd * 6 + fx, by - 6, x + sd * 5 + fx, by + 2, '#4a8a3c', 3); rr2(x - 7 + fx, by, 14, 9, '#4a8a3c', '#1f4a18', 1.4); ln2(x + 2 + fx, by, x + 4 + fx, by - 5, '#7fcf48', 2.4); shape([x - 1 + fx, by, x + 5 + fx, by, x + 2 + fx, by + 6], '#f08a2a', '#9a4a0c', 1); for (sd = -1; sd <= 1; sd += 2) circle(x + sd * 6 + fx, by + 1, 1.4, '#ffd34d'); }
    } else if (fit === 13) { // faraon: biały len, szeroki kołnierz w pasy i złoty pas
      T.robe('#fbf6e6', '#a08a50'); q = away ? 0 : fx; rr2(x - 3.5 + q, by + 5, 7, r - 5, c.main, '#8a6210', 1.2); ln2(x - r * 0.85, by + 5, x + r * 0.85, by + 5, '#e8b52e', 4);
      [['#e8b52e', 1.02, 9], ['#2a6ab0', 0.86, 7.2], ['#e8b52e', 0.68, 5.4], [c.main, 0.5, 3.8]].forEach(function (g) { ellipsePath(x, by - 5, r * g[1], g[2]); ctx.fillStyle = g[0]; ctx.fill(); }); ellipsePath(x, by - 5, r * 1.02, 9); ctx.strokeStyle = '#6a4606'; ctx.lineWidth = 1.4; ctx.stroke();
    } else if (fit === 14) { // dżinn: kamizelka, jedwabna szarfa i bufiaste spodnie
      base(h.fur, h.dark); for (sd = -1; sd <= 1; sd += 2) blot(x + sd * r * 0.45, by + r * 0.72, r * 0.56, r * 0.42, '#8fd8e0', '#2a7a88', 1.6); shape(away ? [x - r * 0.8, by - 7, x + r * 0.8, by - 7, x + r * 0.85, by + 7, x - r * 0.85, by + 7] : [x - r * 0.8, by - 7, x - 3 + fx, by - 7, x - 6 + fx, by + 7, x - r * 0.88, by + 7], '#7a2f8a', '#38103f', 1.6); if (!away) shape([x + r * 0.8, by - 7, x + 3 + fx, by - 7, x + 6 + fx, by + 7, x + r * 0.88, by + 7], '#7a2f8a', '#38103f', 1.6);
      rr2(x - r * 0.86, by + 5, r * 1.72, 5, c.main, c.dark, 1.2); shape([x + r * 0.5, by + 9, x + r * 0.8, by + 9, x + r * 0.95, by + r + 2, x + r * 0.55, by + r], c.main, c.dark, 1.1); if (!away) circle(x + fx, by + 7.5, 2.6, '#ffd34d', '#8a6210', 1);
    } else if (fit === 15) { // płaszcz Żmii: wężowe romby i złoty zygzak
      T.robe('#d8a63a', '#5a3c08'); ctx.save(); ctx.beginPath(); ctx.rect(x - r * 0.8, by - 6, r * 1.6, r + 5); ctx.clip(); for (i = 0; i < 4; i++) for (k = -2; k <= 2; k++) { q = x + k * 8 + (i % 2) * 4; var yy = by - 2 + i * 5; shape([q, yy - 3.4, q + 3, yy, q, yy + 3.4, q - 3, yy], '#8a5a14', '#5a3c08', 0.7); } ctx.restore();
      if (!away) shape([x - 2.5 + fx, by - 5, x + 2.5 + fx, by - 5, x + 3.5 + fx, by + r, x - 3.5 + fx, by + r], '#fff0c0', '#8a6a2a', 1); T.belt(c.main, '#ffe98a'); T.scarf(c.main, c.dark);
    } else if (fit === 16) { // lisi płaszcz: rudy z białym futerkiem
      T.robe('#d8682a', '#6a2808'); for (i = -3; i <= 3; i++) circle(x + i * r * 0.3, by + r - 0.5, 3.2, '#fff8ee', '#c8b8a4', 0.9); if (!away) for (i = 0; i < 4; i++) circle(x + fx, by - 2 + i * 4.6, 2.9, '#fff8ee', '#c8b8a4', 0.8); T.belt(c.main, '#f7c948'); for (i = -3; i <= 3; i++) circle(x + i * r * 0.24, by - 5 + Math.abs(i) * -0.5, 3.6, '#fff8ee', '#c8b8a4', 0.9);
    } else if (fit === 17) { // żeliwna zbroja: żar świeci w szczelinach
      base('#3a3d44', '#0e1014'); q = 0.6 + 0.4 * Math.sin(time * 4); clipBody(function () { ctx.shadowBlur = 0; ['rgba(255,110,20,' + q + ')', '#ffd070'].forEach(function (col, n) { var w = n ? 1.1 : 3; ln2(x - r, by + 1, x + r, by + 1, col, w); ln2(x, by + 1, x + fx, by + r + 3, col, w); ln2(x - r * 0.7, by - 7, x - r * 0.3, by + 1, col, w); ln2(x + r * 0.7, by - 7, x + r * 0.3, by + 1, col, w); }); }); T.belt(c.main, '#ff9a3a'); T.pads('#4e525a', '#0e1014', 0.4); for (sd = -1; sd <= 1; sd += 2) circle(x + sd * (r - 2), by - 1, 1.8, '#ff9a3a'); T.scarf(c.main, c.dark);
    } else if (fit === 18) { // jesienny sweter: warkocze i liście
      base('#c8902e', '#5e3c0a'); clipBody(function () { for (k = -1; k <= 1; k += 2) for (i = 0; i < 6; i++) ln2(x + k * r * 0.62 - 2.5, by - 7 + i * 4.5, x + k * r * 0.62 + 2.5, by - 4.5 + i * 4.5, '#e8b85a', 1.7); rr2(x - r, by + r - 3, 2 * r, 7, '#a8701e'); });
      if (!away) { q = x + fx; ln2(q, by + 9, q, by + 1, '#5a2a08', 1.4); shape([q, by - 4, q + 2.4, by - 0.5, q + 6.5, by - 1, q + 4, by + 3, q + 4.5, by + 6.5, q, by + 5, q - 4.5, by + 6.5, q - 4, by + 3, q - 6.5, by - 1, q - 2.4, by - 0.5], '#d0401e', '#6a1a08', 1.1); } T.scarf(c.main, c.dark); ln2(x - r * 0.4, by - 4, x - r * 0.52, by + 6, c.dark, 5.5); ln2(x - r * 0.4, by - 4, x - r * 0.52, by + 5.4, c.main, 3.4);
    } else if (fit === 19) { // kożuch: brązowa skóra, wełniany kołnierz i kołki
      base('#9a6236', '#3e2410'); if (!away) { ln2(x + fx, by - 5, x + fx, by + r + 1, '#fff4e0', 5); for (i = 0; i < 3; i++) ln2(x - 4 + fx, by + i * 5, x + 4 + fx, by + i * 5, '#4a2a10', 2.2); } for (i = -4; i <= 4; i++) circle(x + i * r * 0.21, by + r - 1.5 - i * i * 0.35, 3, '#fff4e0', '#b8a488', 0.9); T.belt(c.main, '#f7c948'); for (i = -3; i <= 3; i++) circle(x + i * r * 0.25, by - 5, 4, '#fff4e0', '#b8a488', 1);
    } else if (fit === 20) { // sweter w renifery i śnieżynki
      base(c.main, c.dark); clipBody(function () { rr2(x - r, by - 1, 2 * r, 11, '#fbfbf8'); for (i = -4; i <= 4; i++) { shape([x + i * 5 - 2.5, by - 1, x + i * 5 + 2.5, by - 1, x + i * 5, by - 4.5], '#fbfbf8'); shape([x + i * 5 - 2.5, by + 10, x + i * 5 + 2.5, by + 10, x + i * 5, by + 13.5], '#fbfbf8'); }
        for (k = -1; k <= 1; k++) { q = x + k * 10.5; rr2(q - 3, by + 4, 6, 2.6, c.dark); ln2(q - 2.4, by + 6, q - 2.4, by + 9, c.dark, 1.2); ln2(q + 2.4, by + 6, q + 2.4, by + 9, c.dark, 1.2); ln2(q + 3, by + 4.5, q + 4, by + 2, c.dark, 1.8); ln2(q + 3.6, by + 2, q + 2, by - 0.2, c.dark, 1); ln2(q + 4, by + 2, q + 5.4, by - 0.2, c.dark, 1); } }); T.scarf('#fbfbf8', '#a8b4c0');
    } else if (fit === 21) { // lodowa zbroja: kryształy na barkach
      base('#a8dcf4', '#2f6f98'); clipBody(function () { shape([x - r, by - 6, x - 2, by - 4, x - 6, by + 8, x - r, by + 6], '#d4f2ff'); shape([x + 2, by - 2, x + r, by - 6, x + r, by + 8, x + 5, by + 10], '#7cc2e4'); shape([x - 5, by + 9, x + 5, by + 10, x, by + r + 4], '#eaffff'); ln2(x - 2, by - 5, x + 4, by + 12, '#fff', 1.4); });
      T.belt(c.main, '#ffffff'); for (sd = -1; sd <= 1; sd += 2) { shape([x + sd * (r - 7), by + 1, x + sd * (r - 5), by - 10, x + sd * (r - 1), by - 1], '#e4faff', '#2f6f98', 1.3); shape([x + sd * (r - 3), by + 3, x + sd * (r + 5), by - 7, x + sd * (r + 2), by + 4], '#b4e4f8', '#2f6f98', 1.3); } T.scarf(c.main, c.dark);
    } else if (fit === 22) { // górnik: ogrodniczki, szelki i lampka
      base(c.main, c.dark); clipBody(function () { rr2(x - r, by + 4, 2 * r, r + 4, '#3f5a86', '#16264a', 1.5); }); if (away) cross('#3f5a86'); else { q = x + fx; rr2(q - 7, by - 2, 14, 9, '#3f5a86', '#16264a', 1.4); for (sd = -1; sd <= 1; sd += 2) ln2(q + sd * 6, by - 7, q + sd * 6, by - 1, '#3f5a86', 3); circle(q, by + 2, 6, 'rgba(255,240,140,0.35)'); circle(q, by + 2, 3.2, '#fff3a0', '#6a5208', 1.4); rr2(x - r * 0.62, by + 9, 5, 4, '#2c4470'); } rr2(x - r * 0.9, by + 6.5, r * 1.8, 2.6, '#5a3a1e'); T.pads(c.light, c.dark, 0.26);
    } else if (fit === 23) { // kryształowa zbroja: ciemna skała i świecące klejnoty
      base('#4a4060', '#1a1426'); [[-0.45, 1, '#ff6ab0'], [0.45, 1, '#3fd0c0'], [0, 8, '#ffd34d'], [-0.5, 11, '#7a9cff'], [0.5, 11, '#8aff8a']].forEach(function (g, n) { var gx = x + g[0] * r + (away ? 0 : fx), gy = by + g[1], a = 0.25 + 0.2 * Math.sin(time * 3 + n * 1.3); circle(gx, gy, 6, 'rgba(255,255,255,' + a + ')'); shape([gx, gy - 4.4, gx + 3.4, gy - 0.6, gx, gy + 4.4, gx - 3.4, gy - 0.6], g[2], '#1a1426', 1.2); ln2(gx - 1.2, gy - 1.6, gx + 0.4, gy - 2.8, '#fff', 1); });
      for (sd = -1; sd <= 1; sd += 2) { shape([x + sd * (r - 6), by + 2, x + sd * (r - 2), by - 11, x + sd * (r + 2), by + 1], '#b88aff', '#3a1a68', 1.4); } T.scarf(c.main, c.dark);
    } else if (fit === 25) { // aztecka szata z lilii: jasna tunika, ornament na dole i turkusowy kołnierz z lilią
      T.robe('#e8dcc0', '#4a3a20'); for (i = -3; i <= 3; i++) { q = x + i * r * 0.3; ctx.fillStyle = i % 2 ? '#a8402e' : '#2f9a8a'; ctx.fillRect(q - 2.6, by + 9 - (i % 2 ? 0 : 2), 5.2, 4.4); } ln2(x - r * 0.95, by + 7, x + r * 0.95, by + 7, '#d8a83a', 1.6); T.belt(c.main, '#ffe98a'); T.scarf('#2f9a8a', '#123c36');
      if (!away) { for (i = 0; i < 6; i++) { k = i * Math.PI / 3; blot(x + fx + Math.cos(k) * 3.4, by - 4 + Math.sin(k) * 2.6, 2.7, 2.1, '#fff4fa', '#d88ab0', 0.8); } circle(x + fx, by - 4, 1.8, '#ffd34d'); }
    } else if (fit === 26) { // strój jaguara: cętkowana skóra, pasek i złoty naszyjnik z kłami
      base('#e0a03a', '#4a2a08'); clipBody(function () { for (i = 0; i < 13; i++) { q = x + ((i * 37) % 23 - 11) * r / 12; k = y0 + ((i * 53) % 21 - 10) * r / 11; circle(q, k, 2.7, '#8a5210', '#2a1604', 1.5); } }); T.pads('#e8b050', '#4a2a08', 0.44); T.belt(c.main, '#ffe98a');
      T.scarf(c.main, c.dark); if (!away) for (i = -2; i <= 2; i++) shape([x + fx + i * 3.4 - 1.5, by - 4 - Math.abs(i) * 0.8, x + fx + i * 3.4 + 1.5, by - 4 - Math.abs(i) * 0.8, x + fx + i * 3.4, by + 1.4 - Math.abs(i) * 0.6], '#fffbe8', '#6a5a30', 0.8);
    } else if (fit === 27) { // płaszcz z piór kecala: długie zielone pióra, czerwony gors
      T.robe('#1f7a5a', '#0c3426'); for (k = 2; k >= 0; k--) for (i = -3; i <= 3; i++) { q = x + (i + (k % 2) * 0.5) * r * (0.22 + k * 0.045); var qy2 = by - 2 + k * 5; shape([q - 2.8, qy2, q + 2.8, qy2, q + 1.6, qy2 + 7, q, qy2 + 9.5, q - 1.6, qy2 + 7], ['#7ae0a0', '#2fb07a', '#1f8a8a'][k], '#0c3426', 0.8); }
      for (sd = -1; sd <= 1; sd += 2) for (i = 0; i < 3; i++) shape([x + sd * (r - 6), by - 5 + i * 2, x + sd * (r + 7 - i), by - 10 + i * 5, x + sd * (r - 3), by + 1 + i * 2], ['#7ae0a0', '#2fb07a', '#1f8a8a'][i], '#0c3426', 1);
      if (!away) blot(x + fx, by, 4.6, 5, '#c8382a', '#5a120a', 1); T.belt(c.main, '#ffe98a'); T.scarf('#d8a83a', '#6a4a10');
    } else if (fit === 29) { // płaszcz kapitana: granat, dwa rzędy złotych guzików i epolety
      T.robe('#24405e', '#101e30'); ln2(x - r * 0.9, by + r - 4, x + r * 0.9, by + r - 4, '#ffd34d', 2.2); T.belt(c.main, '#ffd34d'); T.pads('#ffd34d', '#7a5a08', 0.32); if (!away) { shape([x - 6 + fx, by - 7, x + 6 + fx, by - 7, x + fx, by + 3], '#fbfaf4', '#101e30', 1); for (i = 0; i < 6; i++) circle(x + fx + (i % 2 ? 6 : -6), by - 1 + Math.floor(i / 2) * 6, 1.6, '#ffe88a', '#7a5a08', 0.7); } T.scarf(c.main, c.dark);
    } else if (fit === 30) { // strój księcia: biel ze złotem, szarfa w kolorze gracza i gronostaj
      base('#fbfaf4', '#8a94a0'); clipBody(function () { ln2(x - r, by - 6, x + r, by + r, c.main, 6); ln2(x - r, by - 9, x + r, by + r - 3, '#ffd34d', 1.4); }); T.belt('#ffd34d', '#ffffff'); T.pads('#ffd34d', '#7a5a08', 0.3); blot(x, by - 5, r * 0.84, 5, '#ffffff', '#a8a498', 1.3); for (i = -2; i <= 2; i++) circle(x + i * 5, by - 4 + (i % 2 ? 1 : 0), 1.1, '#24201e'); if (!away) circle(x + r * 0.45, by + 1, 3, '#7fd4ea', '#7a5a08', 1.2);
    } else if (fit === 31) { // sztormiak: żółta peleryna od deszczu z klamrami
      T.robe('#f4c430', '#7a5a08'); ln2(x - r * 0.5, by - 4, x - r * 0.75, by + r - 2, '#fff0a0', 2.4); if (away) ln2(x, by - 5, x, by + r, '#b88a10', 1.6); else { ln2(x + fx, by - 5, x + fx, by + r, '#b88a10', 1.6); for (i = 0; i < 3; i++) rr2(x + fx - 5, by + i * 5.5 - 1, 10, 2.4, '#4a5260', '#1e2228', 0.6); } blot(x, by - 6, r * 0.8, 5, '#e0ac1c', '#7a5a08', 1.5); T.scarf(c.main, c.dark);
    } else if (fit === 32) { // sweter rybaka: gruba wełna w paski, kotwica i ogrodniczki
      base('#f6f0e0', '#5a5244'); clipBody(function () { for (i = -2; i <= 3; i++) ln2(x - r, by + i * 6, x + r, by + i * 6, c.main, 2.8); rr2(x - r, by + 8, 2 * r, r, '#3f5a7c', '#1e3048', 1.4); }); if (away) cross('#3f5a7c'); else { ln2(x + fx, by - 3, x + fx, by + 6, '#24303e', 2); ln2(x + fx - 4, by, x + fx + 4, by, '#24303e', 1.8); ctx.beginPath(); ctx.arc(x + fx, by + 2, 5, 0.3, Math.PI - 0.3); ctx.strokeStyle = '#24303e'; ctx.lineWidth = 1.8; ctx.stroke(); } T.scarf('#f6f0e0', '#5a5244');
    } else if (fit === 28) { // szata Kapłana Słońca: biel, czerwone lamówki i wielka złota tarcza słoneczna
      T.robe('#f6ecd2', '#6a4a18'); for (sd = -1; sd <= 1; sd += 2) ln2(x + sd * r * 0.62, by - 6, x + sd * r * 0.72, by + 12, '#a8402e', 3); T.pads('#d8a83a', '#6a4a10', 0.44); T.belt(c.main, '#ffe98a'); T.scarf(c.main, c.dark);
      for (i = 0; i < 8; i++) { k = i * Math.PI / 4; shape([x + fx + Math.cos(k - 0.35) * 5, by + 1 + Math.sin(k - 0.35) * 5, x + fx + Math.cos(k) * 9.5, by + 1 + Math.sin(k) * 9.5, x + fx + Math.cos(k + 0.35) * 5, by + 1 + Math.sin(k + 0.35) * 5], i % 2 ? '#a8402e' : '#ffd34d', '#6a4a10', 0.7); } circle(x + fx, by + 1, 5.2, '#ffd34d', '#6a4a10', 1.3); circle(x + fx, by + 1, 2.2, '#2f9a8a', '#123c36', 0.8);
    } else { // płaszcz Feniksa: rzędy ognistych piór
      T.robe('#c8301a', '#5a0e06'); for (k = 2; k >= 0; k--) for (i = -3; i <= 3; i++) { q = x + (i + (k % 2) * 0.5) * r * (0.22 + k * 0.045); var fy2 = by - 1 + k * 5; shape([q - 3, fy2, q + 3, fy2, q + 1.6, fy2 + 6, q, fy2 + 8, q - 1.6, fy2 + 6], ['#ffd34d', '#ff9a2a', '#f0601a'][k], '#7a1a08', 0.8); }
      for (sd = -1; sd <= 1; sd += 2) for (i = 0; i < 3; i++) shape([x + sd * (r - 6), by - 5 + i * 2, x + sd * (r + 6 - i), by - 9 + i * 5, x + sd * (r - 3), by + 1 + i * 2], ['#ffd34d', '#ff9a2a', '#f0601a'][i], '#7a1a08', 1); T.belt(c.main, '#ffe98a'); T.scarf(c.main, c.dark);
    }
  }
  function outfitFromTown(h, x, by, r, fx, away, fit, c) {
    var sd, i, k, q;
    function robe(col, line) { ctx.beginPath(); ctx.moveTo(x - r * 0.6, by - 7); ctx.lineTo(x + r * 0.6, by - 7); ctx.lineTo(x + r + 1, by + r - 1); ctx.quadraticCurveTo(x, by + r + 3, x - r - 1, by + r - 1); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke(); }
    function scarf(col, line) { ellipsePath(x, by - 6, r * 0.66, 3.8); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 1.2; ctx.stroke(); }
    function pads(col, line, s) { for (var d = -1; d <= 1; d += 2) circle(x + d * (r - 2), by - 1, r * s, col, line, 1.5); }
    function belt(col, buckle) { ctx.fillStyle = col; ctx.fillRect(x - r + 3, by + 6, 2 * r - 6, 3.6); ctx.fillStyle = buckle; ctx.fillRect(x - 2, by + 5.4, 4, 4.8); }
    function tufts(col, line) { for (i = 0; i < 12; i++) { k = i / 12 * Math.PI * 2; circle(x + Math.cos(k) * (r - 1), by + 3 + Math.sin(k) * (r - 1), 3.4, col, line, 1.2); } circle(x, by + 3, r - 1, col); }
    if (fit >= 10) { outfitFromTown2({ robe: robe, scarf: scarf, pads: pads, belt: belt, tufts: tufts }, h, x, by, r, fx, away, fit, c); return; }
    if (fit === 3) { // pustynne szaty: jasny len, szarfa na ukos i chusta
      robe('#f4e9cc', '#9a7c48'); ctx.strokeStyle = 'rgba(150,115,60,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (i = -1; i <= 1; i++) { ctx.moveTo(x + i * r * 0.4, by + 8); ctx.lineTo(x + i * r * 0.6, by + r); } ctx.stroke();
      ctx.strokeStyle = c.main; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - r * 0.55, by - 4); ctx.lineTo(x + r * 0.72, by + r * 0.45); ctx.stroke(); ctx.fillStyle = '#d9a02a'; ctx.fillRect(x - r * 0.95, by + r - 4, r * 1.9, 2); scarf(c.light, c.dark);
    } else if (fit === 4 || fit === 8) { // złote łuski albo kółka kolczugi
      q = fit === 4; circle(x, by + 3, r - 1, q ? '#e2b02e' : '#8b959e', q ? '#6a4606' : '#343c44', 2.3); ctx.save(); ctx.beginPath(); ctx.arc(x, by + 3, r - 2, 0, Math.PI * 2); ctx.clip(); ctx.lineWidth = q ? 1.3 : 1;
      ctx.strokeStyle = q ? '#96690c' : '#454f58'; for (i = -2; i < 6; i++) for (k = -4; k <= 4; k++) { ctx.beginPath(); ctx.arc(x + k * (q ? 5.4 : 3.8) + (i % 2 ? (q ? 2.7 : 1.9) : 0), by - 4 + i * (q ? 4.2 : 3.6), q ? 2.9 : 1.6, 0, q ? Math.PI : Math.PI * 2, false); ctx.stroke(); }
      ctx.fillStyle = q ? 'rgba(255,250,200,0.4)' : 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(x - r * 0.35, by - r * 0.15, r * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      belt(c.main, q ? '#fff3a0' : '#dfe6ec'); pads(q ? '#f7d65a' : c.main, q ? '#6a4606' : c.dark, 0.34); if (!q) scarf('#a3adb6', '#343c44');
    } else if (fit === 5) { // skóra barbarzyńcy: goły tors, pasy na krzyż, futrzane barki i spódniczka
      circle(x, by + 3, r - 1, h.fur, h.dark, 2.2); ctx.strokeStyle = '#6a3f1c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - r * 0.65, by - 4); ctx.lineTo(x + r * 0.6, by + 7); ctx.moveTo(x + r * 0.65, by - 4); ctx.lineTo(x - r * 0.6, by + 7); ctx.stroke(); if (!away) circle(x + fx, by + 1.5, 3, '#d9a02a', '#6a4210', 1.2);
      ctx.beginPath(); ctx.moveTo(x - r + 2, by + 7); ctx.lineTo(x + r - 2, by + 7); for (i = 6; i >= 0; i--) { k = x - r + i / 6 * 2 * r; ctx.lineTo(k, by + r + 1); if (i) ctx.lineTo(k - r / 6, by + r - 4); } ctx.closePath(); ctx.fillStyle = '#7a5230'; ctx.fill(); ctx.strokeStyle = '#38220e'; ctx.lineWidth = 1.5; ctx.stroke();
      belt(c.main, '#f7c948'); for (sd = -1; sd <= 1; sd += 2) for (i = 0; i < 3; i++) circle(x + sd * (r - 4 + i * 2.6), by - 5 + i * 3, 4, '#9a7048', '#4a2e14', 1.2);
    } else if (fit === 6) { tufts('#f7fbfd', '#9db4c6'); ctx.strokeStyle = '#b9ccd9'; ctx.lineWidth = 1.4; for (i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(x - 9 + i * 3, by + 1 + (i % 3) * 4); ctx.lineTo(x - 10 + i * 3, by + 5 + (i % 3) * 4); ctx.stroke(); } belt(c.main, '#5c9ac8'); scarf(c.main, c.dark); pads('#ffffff', '#9db4c6', 0.42); }
    else if (fit === 7) { // ozdobna szata: aksamit, złote hafty i biały kołnierz
      robe(c.main, c.dark); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - r * 0.9, by + r - 4); ctx.quadraticCurveTo(x, by + r, x + r * 0.9, by + r - 4); if (!away) { ctx.moveTo(x - 3 + fx, by - 5); ctx.lineTo(x - 4 + fx, by + r - 1); ctx.moveTo(x + 3 + fx, by - 5); ctx.lineTo(x + 4 + fx, by + r - 1); } ctx.stroke();
      for (sd = -1; sd <= 1; sd += 2) { circle(x + sd * r * 0.55, by + 5, 2.4, '#ffd34d', '#8a6210', 0.8); circle(x + sd * r * 0.62, by + 11, 1.6, '#7fe8d8'); } ellipsePath(x, by - 5, r * 0.82, 4.8); ctx.fillStyle = '#fbf8f0'; ctx.fill(); ctx.strokeStyle = '#8f8878'; ctx.lineWidth = 1.2; ctx.stroke(); for (i = -2; i <= 2; i++) circle(x + i * 5, by - 4.5, 1.1, '#2a2620');
    } else { // fartuch hutnika: koszula w kolorze gracza i gruba skóra
      circle(x, by + 3, r - 1, c.main, c.dark, 2.2); if (away) { ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 7, by - 6); ctx.lineTo(x + 7, by + 7); ctx.moveTo(x + 7, by - 6); ctx.lineTo(x - 7, by + 7); ctx.stroke(); belt('#6a3f1c', '#d9a02a'); }
      else { ctx.beginPath(); ctx.moveTo(x - r * 0.4 + fx, by - 6); ctx.lineTo(x + r * 0.4 + fx, by - 6); ctx.lineTo(x + r * 0.66 + fx, by + 4); ctx.lineTo(x + r * 0.62 + fx, by + r + 1); ctx.lineTo(x - r * 0.62 + fx, by + r + 1); ctx.lineTo(x - r * 0.66 + fx, by + 4); ctx.closePath(); ctx.fillStyle = '#8a5a30'; ctx.fill(); ctx.strokeStyle = '#3a200c'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.strokeStyle = '#d9b07a'; ctx.lineWidth = 1; ctx.strokeRect(x - 5 + fx, by + 7, 10, 5.5); ctx.fillStyle = '#4a2a10'; ctx.fillRect(x - r * 0.95, by + 3.5, r * 1.9, 2.4); }
      pads(c.light, c.dark, 0.3);
    }
  }
  function drawOutfit(p, h, x, by, r, fx, away, fit) {
    var step = Math.sin(p.walk) * 2.5, c = p.col, sd;
    if (h.kind === 'cobra') cobraCoil(p, h, x, by, r);
    else for (sd = -1; sd <= 1; sd += 2) { ellipsePath(x + sd * r * 0.42, by + r - 1 - sd * step, 4.5, 3); ctx.fillStyle = h.kind === 'deer' ? '#3b2412' : h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.4; ctx.stroke(); }
    if (fit >= 3) { outfitFromTown(h, x, by, r, fx, away, fit, c); return; }
    if (fit === 2) { // szata ze złotym pasem i rękawami
      ctx.beginPath(); ctx.moveTo(x - r * 0.6, by - 7); ctx.lineTo(x + r * 0.6, by - 7); ctx.lineTo(x + r + 1, by + r - 1); ctx.quadraticCurveTo(x, by + r + 3, x - r - 1, by + r - 1); ctx.closePath();
      ctx.fillStyle = c.main; ctx.fill(); ctx.strokeStyle = c.dark; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - r * 0.35, by + 7); ctx.lineTo(x - r * 0.5, by + r); ctx.moveTo(x + r * 0.35, by + 7); ctx.lineTo(x + r * 0.5, by + r); ctx.stroke();
      ctx.fillStyle = '#f7c948'; ctx.fillRect(x - r * 0.82, by + 3, r * 1.64, 2.6);
      if (!away) { ctx.fillStyle = c.light; ctx.beginPath(); ctx.moveTo(x - 5 + fx, by - 7); ctx.lineTo(x + 5 + fx, by - 7); ctx.lineTo(x + fx, by + 1); ctx.closePath(); ctx.fill(); circle(x - 4, by + 10, 1.6, '#f7c948'); circle(x + 5, by + 8, 1.3, '#f7c948'); }
      return;
    }
    if (fit === 1) { // skórzany pancerz: szwy, pas i chusta w kolorze gracza
      circle(x, by + 3, r - 1, '#7a4a22', '#2e1a08', 2.2);
      ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(x - r + 4, by); ctx.lineTo(x + r - 4, by); if (!away) { ctx.moveTo(x + fx * 2, by - 4); ctx.lineTo(x + fx * 2, by + r - 3); } ctx.stroke();
      ctx.fillStyle = c.main; ctx.fillRect(x - r + 3, by + 6, 2 * r - 6, 3.6); ctx.fillStyle = '#f7c948'; ctx.fillRect(x - 2, by + 5.6, 4, 4.4);
      ellipsePath(x, by - 6, r * 0.6, 3.4); ctx.fillStyle = c.main; ctx.fill(); ctx.strokeStyle = c.dark; ctx.lineWidth = 1.2; ctx.stroke();
      for (sd = -1; sd <= 1; sd += 2) circle(x + sd * (r - 2), by - 1, r * 0.34, '#8b5a2b', '#2e1a08', 1.5);
      return;
    }
    circle(x, by + 3, r - 1, STEEL, STEEL_DARK, 2.3); // zbroja z tuniką w kolorze gracza
    ctx.fillStyle = c.main; ctx.fillRect(x - r * 0.33, by - 6, r * 0.66, r + 5); ctx.strokeStyle = c.dark; ctx.lineWidth = 1.4; ctx.strokeRect(x - r * 0.33, by - 6, r * 0.66, r + 5);
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - r + 3, by + 6, 2 * r - 6, 3); ctx.fillStyle = '#f7c948'; ctx.fillRect(x - 2, by + 5.5, 4, 4);
    for (sd = -1; sd <= 1; sd += 2) { circle(x + sd * (r - 2), by - 1, r * 0.36, '#dde4ea', STEEL_DARK, 1.5); circle(x + sd * (r - 2) - 1, by - 3, 1.6, 'rgba(255,255,255,0.8)'); }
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
    else if (h.kind === 'rabbit') { ellipsePath(x - 7, y - 8, 3.5, 9); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke(); ellipsePath(x + 7, y - 8, 3.5, 9); ctx.fill(); ctx.stroke(); }
    else if (h.kind === 'squirrel') { circle(x - r - 6, y - 2, 8, h.fur, h.dark, 1.5); circle(x - 7, y - 4, 4, h.fur, h.dark, 1.5); circle(x + 7, y - 4, 4, h.fur, h.dark, 1.5); }
    else if (h.kind === 'maltese') { malteseEar(x, y + 4, -1, h, 0); malteseEar(x, y + 4, 1, h, 0); }
    else if (h.kind === 'skunk') { ctx.fillStyle = h.light; ctx.fillRect(x - 2, y - 5, 4, 12); broccoli(x, y - 8, 0.8); }
    else if (h.kind === 'dog') { blot(x, y + 9, r * 0.9, 4.5, '#d8202c', '#6e0a12', 1.4); ln2(x - 5, y + 12, x + 5, y + 12, '#fff', 2); dogEar(x, y + 3, -1, h, 0); dogEar(x, y + 3, 1, h, 0); }
    else { if (h.kind === 'hamster') blot(x, y - 3, r, 7, DARK_HAIR[0], DARK_HAIR[1], 1.5); circle(x - 6, y - 3, 4, h.fur, h.dark, 1.5); circle(x + 6, y - 3, 4, h.fur, h.dark, 1.5); }
    ctx.strokeStyle = h.whisk; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y); ctx.lineTo(x - 3, y + 5); ctx.moveTo(x - 3, y); ctx.lineTo(x - 8, y + 5);
    ctx.moveTo(x + 3, y); ctx.lineTo(x + 8, y + 5); ctx.moveTo(x + 8, y); ctx.lineTo(x + 3, y + 5);
    ctx.stroke();
  }

  var HERO_PARTS = { cat: catParts, gerbil: gerbilParts, deer: deerParts, frog: frogParts, rabbit: rabbitParts, squirrel: squirrelParts, maltese: malteseParts, skunk: skunkParts,
    hen: henParts, shepherd: shepherdParts, heron: heronParts, mole: moleParts, puma: pumaParts, ocelot: ocelotParts, cobra: cobraParts, panther: pantherParts, bear: bearParts, hamster: hamsterParts, dog: dogParts };
  function sitArms(p, x, by, r) { // siedzi w karczmie: łapki na stole, a gdy mówi, macha
    for (var sd = -1; sd <= 1; sd += 2) { var up = p.talk && sd !== p.seat, hx = x + sd * (r + 1) - p.seat * 3, hy = up ? by - 9 + Math.sin(time * 13) * 3 : by + 4; drawArm({ p: p, x: x, y: by }, hx, hy, sd); drawPaw({ p: p }, hx, hy); }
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
    var P = HERO_PARTS[h.kind](p, h, x, by, fx, fy, away, r);
    var own = h.fit, fit = p.fit === undefined ? own : p.fit;
    var cape = function () { if (P.cape && fit === 0) catCape(p, x, by, fx, fy, r); };
    var body = function () { if (fit === own) P.body(); else drawOutfit(p, h, x, by, r, fx, away, fit); };
    var tail = P.tail || function () {};
    var coal = carriesCoal(p), sh = h.shield && !fireman() && !p.seat && !coal, shFront = sh && Math.sin(p.face - 1.3) >= -0.1;
    drawCast(p, x, y, by, r, true); drawUltFx(p, x, by, r, true);
    if (away) {
      if (coal) drawCoalCarry(p, x, by, r); else drawWeapon(p, h, x, by, r);
      if (sh && !shFront) drawShield(p, x, by, r);
      body(); cape(); if (!P.tailTop) tail(); drawBackGear(p, h, x, by, r, fx); P.head(); if (P.tailTop) tail();
    } else {
      tail(); cape(); drawBackGear(p, h, x, by, r, fx);
      if (sh && !shFront) drawShield(p, x, by, r);
      body(); if (p.seat) sitArms(p, x, by, r); else if (coal) drawCoalCarry(p, x, by, r); else drawWeapon(p, h, x, by, r); P.head();
    }
    if (p.dashT > 0 && SIZES[h.size].ram && !chase) { // taranuje: łuk uderzenia przed nim
      var ra = Math.atan2(p.dy, p.dx); for (var rk = 0; rk < 3; rk++) { ctx.strokeStyle = 'rgba(255,236,150,' + (0.9 - rk * 0.3) + ')'; ctx.lineWidth = 5 - rk; ctx.beginPath(); ctx.arc(x, by, r + 12 - rk * 6, ra - 0.9, ra + 0.9, false); ctx.stroke(); }
    }
    if (sh && shFront) drawShield(p, x, by, r);
    if ((p.shotT > 0 || p.charge > 0) && h.shot) drawHeroRanged(p, h, x, by, r);
    if (p.charge > 0) { // kółko ładowania strzału
      var full = p.charge > 0.85;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = full && Math.floor(time * 20) % 2 ? '#fff' : c.light; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.charge, false); ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
    drawUltFx(p, x, by, r, false); drawCast(p, x, y, by, r, false);
    if (!p.noLabel) text(p.auto ? 'Rusz się, by zagrać!' : h.short, x, y - h.top - 8, 12, c.light);
    // kółko gotowości ulta albo czaru
    if (p.spCd > 0 && state === 'play') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y + r + 6, 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.spCd / (p.spMax || 1)), false); ctx.stroke();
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
    var f = e.face, ai = aiOf(e);
    if (e.type === 'warthog') { // maczuga Guźca
      if (e.mode === 'wind') return e.atk === 'smash' ? f + Math.PI * 0.95 : (e.atk === 'sweep' ? f - 1.9 : f + 1.3);
      if (e.mode === 'strike') return e.atk === 'sweep' ? f - 1.9 + 3.6 * Math.min(1, (1 - e.modeT / 0.3) * 2) : f;
      return f + 1.0;
    }
    if (ai === 'blue') {
      if (e.mode === 'wind') return f - 1.7;
      if (e.mode === 'strike') return f - 1.7 + 3.4 * (1 - e.modeT / 0.18);
      return f + 1.0;
    }
    if (ai === 'red' || e.type === 'boss') {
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
    var ang = hyenaWeaponAngle(e), ty = RAT_HOOD[e.type] ? aiOf(e) : e.type; // Szczurzy Bandyci mają takie same bronie
    if (ty === 'blue') {
      if (e.mode === 'strike') {
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, r + 32, e.face - 0.95, ang, false); ctx.closePath(); ctx.fill();
      }
      drawHyBlade(x, by, ang, r);
    } else if (ty === 'grey') {
      if (!e.hasSpear) return;
      if (e.mode === 'wind') drawHySpear(x, by, e.face, r, 10 * (1 - e.modeT / 0.4));
      else drawHySpear(x, by, ang, r, 0);
    } else if (ty === 'yellow') {
      if (e.mode === 'wind') drawHyBow(x, by, e.face, r, 1 - e.modeT / 0.6, true);
      else drawHyBow(x, by, e.mode === 'throw' ? e.face : e.face + 0.9, r, 0, false);
    } else {
      drawHyHammer(x, by, ang, r, e.type === 'boss');
    }
  }

  // Gdzie są łapy hieny (jedna trzyma broń, druga z boku albo też na broni)
  function hyHandPoints(e, x, by, r) {
    var f = e.face, ang = hyenaWeaponAngle(e), ai = aiOf(e), h1, h2;
    function at(a, d) { return [x + Math.cos(a) * d, by + Math.sin(a) * d]; }
    if (e.type === 'spearpig') { // dzida w obu rękach
      var sa = (e.mode === 'wind' || e.mode === 'strike') ? f : f + 0.5, push = e.mode === 'strike' ? 6 : (e.mode === 'wind' ? -5 : 0);
      h1 = at(sa, r * 0.85 + push); h2 = at(sa, r * 0.3 + push);
      return [h1, h2];
    }
    if (e.type === 'warthog' && e.mode === 'wind' && e.atk === 'rock') return [[x - r * 0.35, by - r * 1.05], [x + r * 0.35, by - r * 1.05]]; // kamień nad głową
    if (ai === 'yellow') {
      var bowA = (e.mode === 'wind' || e.mode === 'throw') ? f : f + 0.9;
      h1 = at(bowA, r + 2);
      h2 = e.mode === 'wind' ? at(f, r * 0.55 - (1 - e.modeT / 0.6) * 6) : at(f - 1.3, r * 0.85);
    } else if (ai === 'grey') {
      if (e.hasSpear) { h1 = at(e.mode === 'wind' ? f : ang, r * 0.75); h2 = at(f - 1.2, r * 0.85); }
      else { h1 = at(f + 0.6, r * 0.95); h2 = at(f - 0.6, r * 0.95); } // pazury do przodu
    } else if (ai === 'red' || ai === 'warthog' || e.type === 'boss') {
      h1 = at(ang, r * 0.85); h2 = at(ang, r * 0.5); // młot w obu łapach
    } else {
      h1 = at(ang, r * 0.8); h2 = at(f - 1.3, r * 0.85);
    }
    return [h1, h2];
  }

  function drawHyArms(e, x, by, r, armCol, armDark, handCol) {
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
      circle(hx, hy, r * 0.18, handCol || HY_MUZZLE);
    }
  }

  // ---------------------------------------------------------------------------
  // Owady: komar, ognista ważka, pająk
  // ---------------------------------------------------------------------------
  function enemyHpBar(e, x, y) {
    if (e.hp < e.maxhp && e.maxhp > 1) {
      var bw = e.r * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2, y, bw, 4);
      ctx.fillStyle = '#ff5252'; ctx.fillRect(x - bw / 2, y, bw * Math.max(0, e.hp) / e.maxhp, 4);
    }
  }
  function insectWing(x, y, ang, len, wid, col, edge) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ellipsePath(len / 2, 0, len / 2, wid);
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(len - 2, 0); ctx.stroke(); // żyłka
    ctx.restore();
  }
  function drawInsect(e) {
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    var fx = Math.cos(e.face), fy = Math.sin(e.face), c = fx, s = fy;
    if (e.type === 'mosquito') {
      var lift = 14 + Math.sin(e.t * 9) * 3, by = y - lift;
      shadow(x, y + r - 2, r * 0.7);
      if (e.mode === 'wind') x += rand(-1.2, 1.2);
      var body = fl ? '#fff' : '#6b5a48';
      ctx.strokeStyle = fl ? '#fff' : '#3a3026'; ctx.lineWidth = 1.2; // długie, cienkie nogi
      for (k = -1; k <= 1; k += 2) for (var lg = 0; lg < 3; lg++) {
        var la = e.face + k * (1.2 + lg * 0.5);
        ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + Math.cos(la) * r * 1.1, by + Math.sin(la) * r * 0.6 + 4); ctx.lineTo(x + Math.cos(la) * r * 1.5, by + r + 6); ctx.stroke();
      }
      ellipsePath(x - c * r * 0.8, by - s * r * 0.5, r * 0.75, r * 0.45); // odwłok w paski
      ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 1; ctx.stroke();
      for (k = 1; k <= 2; k++) circle(x - c * r * (0.4 + k * 0.35), by - s * r * (0.25 + k * 0.2), 1.4, '#d8c8a0');
      var flap = Math.sin(e.t * 70) * 0.5; // skrzydła brzęczą
      insectWing(x, by - 2, -Math.PI / 2 - 0.7 + flap, r * 1.5, r * 0.4, 'rgba(220,235,255,0.55)', 'rgba(120,140,160,0.8)');
      insectWing(x, by - 2, -Math.PI / 2 + 0.7 - flap, r * 1.5, r * 0.4, 'rgba(220,235,255,0.55)', 'rgba(120,140,160,0.8)');
      circle(x, by, r * 0.5, body, '#2a2018', 1);
      var hx = x + c * r * 0.6, hy = by + s * r * 0.35;
      ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 1.5; // kłujka
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + c * r * (e.mode === 'dive' ? 1.6 : 1.2), hy + s * r * 0.8 + 3); ctx.stroke();
      circle(hx, hy, r * 0.38, body, '#2a2018', 1);
      circle(hx - 2 + c * 2, hy - 1, 1.8, '#e02020'); circle(hx + 2 + c * 2, hy - 1, 1.8, '#e02020');
      if (e.mode === 'wind') text('!', x, by - r - 10, 14, '#ff4040');
      enemyHpBar(e, x, y + r + 2);
    } else if (e.type === 'dragonfly') {
      var dl = 18 + Math.sin(e.t * 4) * 3, dy0 = y - dl;
      shadow(x, y + r - 2, r * 0.8);
      var hot = e.mode === 'wind';
      // długi, ognisty odwłok z segmentów
      for (k = 6; k >= 1; k--) {
        var sx = x - c * (r * 0.35 + k * 5.5), sy = dy0 - s * (r * 0.2 + k * 3.2) + Math.sin(e.t * 6 + k) * 1.2;
        circle(sx, sy, 4.6 - k * 0.45, fl ? '#fff' : (k % 2 ? '#e8401a' : '#ff8a20'), '#7a1a08', 1);
      }
      var wf = Math.sin(e.t * 45) * 0.35; // dwie pary skrzydeł
      var wc1 = hot ? 'rgba(255,200,80,0.7)' : 'rgba(255,170,60,0.5)', we = 'rgba(200,70,20,0.9)';
      insectWing(x, dy0, -Math.PI / 2 - 1.2 + wf, r * 1.9, r * 0.32, wc1, we);
      insectWing(x, dy0, -Math.PI / 2 + 1.2 - wf, r * 1.9, r * 0.32, wc1, we);
      insectWing(x, dy0 + 3, -Math.PI / 2 - 1.9 - wf, r * 1.6, r * 0.28, wc1, we);
      insectWing(x, dy0 + 3, -Math.PI / 2 + 1.9 + wf, r * 1.6, r * 0.28, wc1, we);
      circle(x, dy0, r * 0.45, fl ? '#fff' : '#c0301a', '#6a1206', 1.5); // tułów
      var dhx = x + c * r * 0.55, dhy = dy0 + s * r * 0.35;
      if (hot) { // ogień w pyszczku
        var fg = ctx.createRadialGradient(dhx + c * 6, dhy + s * 6, 1, dhx + c * 6, dhy + s * 6, 14);
        fg.addColorStop(0, 'rgba(255,240,150,0.95)'); fg.addColorStop(1, 'rgba(255,90,0,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(dhx + c * 6, dhy + s * 6, 14, 0, Math.PI * 2); ctx.fill();
      }
      circle(dhx, dhy, r * 0.4, fl ? '#fff' : '#d84a1a', '#6a1206', 1.2);
      circle(dhx - 3.2 + c * 2, dhy - 1.5, 3.2, '#ffd23a', '#7a4a00', 1); // wielkie oczy
      circle(dhx + 3.2 + c * 2, dhy - 1.5, 3.2, '#ffd23a', '#7a4a00', 1);
      circle(dhx - 3 + c * 3, dhy - 2, 1.2, '#3a1a00'); circle(dhx + 3.4 + c * 3, dhy - 2, 1.2, '#3a1a00');
      if (hot) text('!', x, dy0 - r - 12, 16, '#ff4040');
      enemyHpBar(e, x, y + r + 2);
    } else { // pająk
      shadow(x, y + r * 0.6, r * 1.1);
      var raise = e.mode === 'wind' ? 1 : (e.mode === 'strike' ? 0.6 : 0);
      var by2 = y - 2 - Math.abs(Math.sin(e.t * 12)) * 1.5;
      ctx.lineCap = 'round';
      for (k = 0; k < 8; k++) { // osiem zgiętych odnóży
        var sd = k < 4 ? -1 : 1, j = k % 4;
        var ba = e.face + sd * (0.5 + j * 0.6);
        var step2 = Math.sin(e.t * 14 + k * 1.7) * 0.18;
        var kx = x + Math.cos(ba + step2) * r * 1.05, ky = by2 + Math.sin(ba + step2) * r * 0.7 - 7;
        var tx = x + Math.cos(ba + step2) * r * 1.75, ty = by2 + Math.sin(ba + step2) * r * 1.1 + 6;
        if (j === 0 && raise) { kx = x + Math.cos(ba) * r * 1.1; ky = by2 + Math.sin(ba) * r * 0.6 - 14 * raise; tx = x + Math.cos(e.face + sd * 0.25) * r * 1.6; ty = by2 + Math.sin(e.face) * r * 1.2 - 18 * raise; }
        ctx.strokeStyle = '#120a18'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, by2); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.strokeStyle = fl ? '#fff' : '#3d2a4f'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(x, by2); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      var ax = x - c * r * 0.55, ay = by2 - s * r * 0.35 - 2; // odwłok z czerwonym wzorem
      circle(ax, ay, r * 0.78, fl ? '#fff' : '#2e2038', '#0e0814', 2);
      ctx.fillStyle = '#d0242a';
      ctx.beginPath(); ctx.moveTo(ax, ay - r * 0.4); ctx.lineTo(ax + r * 0.18, ay); ctx.lineTo(ax, ay + r * 0.4); ctx.lineTo(ax - r * 0.18, ay); ctx.closePath(); ctx.fill();
      var px2 = x + c * r * 0.35, py2 = by2 + s * r * 0.25;
      circle(px2, py2, r * 0.5, fl ? '#fff' : '#3d2a4f', '#0e0814', 1.5);
      ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 2; // kły
      for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(px2 + c * r * 0.4 + k * 3, py2 + s * r * 0.3 + 2); ctx.lineTo(px2 + c * r * 0.55 + k * 2, py2 + s * r * 0.4 + 7); ctx.stroke(); }
      for (k = 0; k < 4; k++) circle(px2 - 4.5 + k * 3 + c * 3, py2 - 2 + (k === 0 || k === 3 ? 1 : 0), k === 1 || k === 2 ? 1.8 : 1.3, '#ff3030'); // oczy
      if (e.mode === 'wind') text('!', x, by2 - r - 12, 16, '#ff4040');
      enemyHpBar(e, x, y + r + 4);
    }
    ctx.globalAlpha = 1;
  }
  function drawDummy(e) { // strach na wróble do ćwiczeń
    var x = e.x + (e.flash > 0 ? Math.sin(time * 60) * 3 : 0), y = e.y, fl = e.flash > 0;
    shadow(x, e.y + 14, 14);
    drawPole(x, y + 14, x, y - 26, 4); drawPole(x - 20, y - 12, x + 20, y - 12, 3.5);
    ctx.fillStyle = fl ? '#fff' : '#b5482e'; ctx.fillRect(x - 11, y - 15, 22, 20); ctx.strokeStyle = '#5a2212'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 11, y - 15, 22, 20);
    ctx.strokeStyle = '#e8c65a'; ctx.lineWidth = 2;
    for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 4, y + 5); ctx.lineTo(x + k * 5, y + 12); ctx.stroke(); }
    circle(x, y - 26, 10, fl ? '#fff' : '#e8c98a', '#7a5a2a', 2);
    ctx.fillStyle = '#6b4423'; ellipsePath(x, y - 33, 14, 3.5); ctx.fill(); ctx.fillRect(x - 7, y - 43, 14, 10);
    circle(x - 3.5, y - 27, 1.6, '#222'); circle(x + 3.5, y - 27, 1.6, '#222');
    ctx.strokeStyle = '#7a3a1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y - 25, 4.5, 0.4, Math.PI - 0.4, false); ctx.stroke();
    enemyHpBar(e, x, y + 20);
  }
  // Pradawny Wąż: ciało z kółek (e.body z logiki), uniesiona głowa z kapturem; przy ciosie ogonem ciało zatacza krąg
  function drawSerpent(e) {
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, i, body = e.body || [], wind = e.mode === 'wind', k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    var G = fl ? '#fff' : '#2f8f6a', GD = '#123d2c', GOLD2 = fl ? '#fff' : '#e0b23a', BEL = fl ? '#fff' : '#d9d69a';
    var sweep = e.tailT > 0 ? 1 - e.tailT / 0.45 : -1, pts = [];
    for (i = 0; i < body.length; i++) {
      var bx = body[i].x, byy = body[i].y;
      if (sweep >= 0) { // ogon świszcze dookoła głowy
        var q = (i + 1) / body.length, sa = e.face + Math.PI + sweep * Math.PI * 2.2 - q * 1.7, sd = q * (r + SERPENT_TAIL - 12), mix = Math.sin(Math.min(1, sweep * 1.15) * Math.PI);
        bx += (x + Math.cos(sa) * sd - bx) * mix; byy += (y + Math.sin(sa) * sd - byy) * mix;
      } else if (wind && e.atk === 'tail' && i > body.length - 6) { bx += Math.sin(time * 40 + i) * 2.5; }
      pts.push([bx, byy, segR(i)]);
    }
    if (sweep >= 0) { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(x, y, r + SERPENT_TAIL - 14, 0, Math.PI * 2 * Math.min(1, sweep * 1.3)); ctx.stroke(); }
    for (i = 0; i < pts.length; i++) shadow(pts[i][0], pts[i][1] + pts[i][2] * 0.6, pts[i][2]);
    shadow(x, y + r * 0.6, r);
    for (i = pts.length - 1; i >= 0; i--) {
      var s = pts[i];
      circle(s[0], s[1], s[2], G, GD, 2.5);
      if (i % 2 === 0) { ctx.fillStyle = GOLD2; ctx.beginPath(); ctx.moveTo(s[0], s[1] - s[2] * 0.65); ctx.lineTo(s[0] + s[2] * 0.5, s[1]); ctx.lineTo(s[0], s[1] + s[2] * 0.65); ctx.lineTo(s[0] - s[2] * 0.5, s[1]); ctx.closePath(); ctx.fill(); }
      else circle(s[0] - s[2] * 0.3, s[1] - s[2] * 0.3, s[2] * 0.3, fl ? '#fff' : '#5cc496');
      if (i === pts.length - 1) circle(s[0], s[1], 5, GOLD2, '#7a5a10', 1.5); // grzechotka
    }
    // uniesiona szyja z kapturem i głowa
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.45, lean = wind && e.atk === 'spit' ? -8 : 0;
    var hx = x + fx * (10 + lean), hy = y - r * 0.62 + fy * 6 + Math.sin(e.t * 3) * 2;
    circle(x, y, r * 0.86, G, GD, 2.5);
    ctx.beginPath(); ctx.moveTo(hx - r * 0.35, hy - r * 0.5); ctx.quadraticCurveTo(hx - r * 1.35, hy + r * 0.1, x - r * 0.45, y + r * 0.65); ctx.lineTo(x + r * 0.45, y + r * 0.65); ctx.quadraticCurveTo(hx + r * 1.35, hy + r * 0.1, hx + r * 0.35, hy - r * 0.5); ctx.closePath();
    ctx.fillStyle = G; ctx.fill(); ctx.strokeStyle = GD; ctx.lineWidth = 2.5; ctx.stroke();
    if (!away) {
      ellipsePath((hx + x) / 2, (hy + y) / 2 + r * 0.3, r * 0.3, r * 0.6); ctx.fillStyle = BEL; ctx.fill();
      ctx.strokeStyle = 'rgba(90,100,50,0.6)'; ctx.lineWidth = 1.5; for (k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo((hx + x) / 2 - r * 0.24, y - r * 0.2 + k * 8); ctx.lineTo((hx + x) / 2 + r * 0.24, y - r * 0.2 + k * 8); ctx.stroke(); }
    } else { circle(x - r * 0.35, y - r * 0.05, r * 0.16, GOLD2); circle(x + r * 0.35, y - r * 0.05, r * 0.16, GOLD2); }
    ellipsePath(hx, hy, r * 0.56, r * 0.46); ctx.fillStyle = G; ctx.fill(); ctx.strokeStyle = GD; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = GOLD2; ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 1.5; // złoty diadem
    ctx.beginPath(); ctx.moveTo(hx - r * 0.4, hy - r * 0.26); ctx.lineTo(hx - r * 0.34, hy - r * 0.58); ctx.lineTo(hx - r * 0.14, hy - r * 0.42); ctx.lineTo(hx, hy - r * 0.72); ctx.lineTo(hx + r * 0.14, hy - r * 0.42); ctx.lineTo(hx + r * 0.34, hy - r * 0.58); ctx.lineTo(hx + r * 0.4, hy - r * 0.26); ctx.closePath(); ctx.fill(); ctx.stroke();
    circle(hx, hy - r * 0.42, 3, '#d0242a');
    if (!away) {
      var ox = fx * r * 0.16, my = hy + r * 0.2 + fy * 3;
      if (wind && e.atk === 'spit') { ellipsePath(hx + ox, my + 3, r * 0.24, r * 0.22); ctx.fillStyle = '#5a1020'; ctx.fill(); circle(hx + ox, my + 5, 5 + Math.sin(time * 20), '#a8ff5a'); }
      else if (Math.sin(e.t * 5) > 0.2) { ctx.strokeStyle = '#d0242a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + ox, my + 3); ctx.lineTo(hx + ox * 1.6, my + 13); ctx.lineTo(hx + ox * 1.6 - 4, my + 18); ctx.moveTo(hx + ox * 1.6, my + 13); ctx.lineTo(hx + ox * 1.6 + 4, my + 18); ctx.stroke(); }
      ctx.fillStyle = '#fff'; for (k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(hx + ox + k * 7 - 2.5, my + 1); ctx.lineTo(hx + ox + k * 7 + 2.5, my + 1); ctx.lineTo(hx + ox + k * 7, my + 9); ctx.closePath(); ctx.fill(); }
      for (k = -1; k <= 1; k += 2) {
        ellipsePath(hx + ox + k * r * 0.25, hy - r * 0.04, 5.5, 5); ctx.fillStyle = '#ffd23a'; ctx.fill(); ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#1a1200'; ctx.fillRect(hx + ox + k * r * 0.25 - 1 + fx, hy - r * 0.04 - 4, 2, 8);
        ctx.strokeStyle = GD; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx + ox + k * r * 0.42, hy - r * 0.26); ctx.lineTo(hx + ox + k * r * 0.1, hy - r * 0.13); ctx.stroke();
      }
    }
    if (wind) text('!', x, hy - r * 0.9, 24, '#ff4040');
    ctx.globalAlpha = 1;
  }
  function drawBasilisk(e) {
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    shadow(x, y + r * 0.45, r * 1.3);
    var G = fl ? '#ffffff' : '#4f8f3a', GD = '#25471b', GL = fl ? '#fff' : '#8cc96a';
    var wind = e.mode === 'wind';
    ctx.save(); ctx.translate(x, y - 6); ctx.rotate(e.face);
    // ogon (falujący, a po zamachu zawinięty)
    var tw = e.tailT > 0 ? 1.4 : 0.45;
    for (k = 14; k >= 0; k--) {
      var tt = k / 14, tx = -r * 0.7 - tt * r * 1.9, ty = Math.sin(e.t * 3 - tt * 3) * r * tw * tt;
      circle(tx, ty, r * (0.36 - tt * 0.27), G, GD, 1.5);
    }
    // cztery nogi z pazurami
    for (k = 0; k < 4; k++) {
      var fs2 = k < 2 ? 1 : -1, sd = k % 2 ? 1 : -1, sw = Math.sin(e.t * 6 + k * 1.6) * 0.3;
      var lx = fs2 * r * 0.45, lx2 = lx + Math.cos(sd * (1.2 + sw * fs2)) * r * 0.8, ly2 = Math.sin(sd * (1.2 + sw * fs2)) * r * 0.8;
      ctx.strokeStyle = GD; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lx, sd * r * 0.3); ctx.lineTo(lx2, ly2); ctx.stroke();
      ctx.strokeStyle = G; ctx.lineWidth = 7.5;
      ctx.beginPath(); ctx.moveTo(lx, sd * r * 0.3); ctx.lineTo(lx2, ly2); ctx.stroke();
      ctx.strokeStyle = '#e8e0c0'; ctx.lineWidth = 2;
      for (var cl = -1; cl <= 1; cl++) { ctx.beginPath(); ctx.moveTo(lx2, ly2); ctx.lineTo(lx2 + 6 + cl * 2, ly2 + cl * 5 + sd * 3); ctx.stroke(); }
    }
    ctx.lineCap = 'butt';
    // tułów w łuskach
    ellipsePath(0, 0, r * 0.95, r * 0.6); ctx.fillStyle = G; ctx.fill(); ctx.strokeStyle = GD; ctx.lineWidth = 2.5; ctx.stroke();
    for (k = 0; k < 9; k++) circle(-r * 0.6 + (k % 5) * r * 0.3, (k < 5 ? -1 : 1) * r * 0.28, r * 0.08, GL);
    ctx.fillStyle = fl ? '#fff' : '#2f6a24'; // kolce wzdłuż grzbietu
    for (k = 0; k < 6; k++) {
      var kx2 = -r * 0.75 + k * r * 0.3;
      ctx.beginPath(); ctx.moveTo(kx2 - 6, 0); ctx.lineTo(kx2 + 7, -4); ctx.lineTo(kx2 + 7, 4); ctx.closePath(); ctx.fill();
    }
    // głowa
    var hx = r * 1.05;
    ellipsePath(hx, 0, r * 0.52, r * 0.4); ctx.fillStyle = G; ctx.fill(); ctx.strokeStyle = GD; ctx.lineWidth = 2; ctx.stroke();
    ellipsePath(hx + r * 0.42, 0, r * 0.28, r * 0.26); ctx.fill(); ctx.stroke(); // pysk
    if (wind) { // otwarta paszcza
      ctx.fillStyle = '#7a1020';
      ctx.beginPath(); ctx.moveTo(hx + r * 0.3, 0); ctx.lineTo(hx + r * 0.72, -r * 0.16); ctx.lineTo(hx + r * 0.72, r * 0.16); ctx.closePath(); ctx.fill();
    }
    circle(hx + r * 0.62, -r * 0.09, 1.8, '#1a2a10'); circle(hx + r * 0.62, r * 0.09, 1.8, '#1a2a10'); // nozdrza
    // czerwony grzebień i złota korona — król węży
    ctx.fillStyle = fl ? '#fff' : '#d0242a';
    for (k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(hx - r * 0.1, k * r * 0.12); ctx.lineTo(hx - r * 0.75, k * r * 0.32); ctx.lineTo(hx - r * 0.2, k * r * 0.12 + 5); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#f2c230'; ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (k = 0; k < 10; k++) { var ca = k / 10 * Math.PI * 2, cr = k % 2 ? r * 0.14 : r * 0.24; if (k) ctx.lineTo(hx - r * 0.02 + Math.cos(ca) * cr, Math.sin(ca) * cr); else ctx.moveTo(hx - r * 0.02 + cr, 0); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    circle(hx - r * 0.02, 0, 3, '#d0242a');
    // świecące oczy (przy spojrzeniu jaśnieją)
    var glow = wind && e.atk === 'gaze' ? 1 : 0.35;
    for (k = -1; k <= 1; k += 2) {
      var ex = hx + r * 0.22, ey = k * r * 0.24;
      var eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 9 + glow * 12);
      eg.addColorStop(0, 'rgba(255,240,120,' + (0.5 + glow * 0.5) + ')'); eg.addColorStop(1, 'rgba(255,220,0,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 9 + glow * 12, 0, Math.PI * 2); ctx.fill();
      circle(ex, ey, 4.5, '#ffe14a', '#5a4a00', 1.2);
      ctx.fillStyle = '#1a1a00'; ctx.fillRect(ex - 1, ey - 3.5, 2, 7); // pionowa źrenica
    }
    ctx.restore();
    if (e.gazeT > 0) { // błysk spojrzenia
      ctx.globalAlpha = Math.min(1, e.gazeT / 0.2) * 0.55;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.arc(x, y - 6, GAZE_REACH, e.face - GAZE_ARC / 2, e.face + GAZE_ARC / 2, false); ctx.closePath();
      ctx.fillStyle = '#fff6b0'; ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (wind) text('!', x, y - r - 30, 24, '#ff4040');
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Król (obrona króla): człowiek bez broni, ucieka przed potworami
  // ---------------------------------------------------------------------------
  function drawNest(k) { // zamek Skalne Gniazdo: baszty i brama na wysokiej skale; im mniej życia, tym więcej pęknięć
    var x = k.x + (k.hurtT > 0 ? Math.sin(time * 60) * 2 : 0), y = k.y, r = k.r, i, s, q = 1 - k.hp / k.maxhp, st = k.hurtT > 0 ? '#ffffff' : '#b9b4a8', dk = '#3e3a34', roof = '#2f5f9a';
    shadow(x, y + 26, r * 1.35); crag(ctx, x - 26, y + 16, 30, 0.35, ROCK_PAL.grey); crag(ctx, x + 27, y + 17, 29, 0.62, ROCK_PAL.grey); crag(ctx, x, y + 20, 34, 0.5, ROCK_PAL.grey);
    function tower(tx, ty, w, h) { rr2(tx - w / 2, ty - h, w, h, st, dk, 2); ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(tx + w * 0.12, ty - h + 1, w * 0.36, h - 2); for (var m = -1; m <= 1; m++) rr2(tx + m * w * 0.38 - w * 0.15, ty - h - 5, w * 0.3, 6, st, dk, 1.4); shape([tx - w * 0.5, ty - h - 4, tx, ty - h - w * 1.05, tx + w * 0.5, ty - h - 4], roof, '#12294a', 2); rr2(tx - 2, ty - h * 0.68, 4, 9, '#ffe28a', dk, 1); }
    tower(x, y - 18, 28, 52); // stołp z chorągwią orła
    var fy = y - 104, fw = Math.sin(time * 4) * 2; ln2(x, y - 96, x, fy - 12, '#4a3018', 2.4); shape([x, fy - 12, x + 24, fy - 10 + fw, x + 19, fy - 3 + fw, x + 24, fy + 4 + fw, x, fy + 2], '#ffd34d', '#7a5008', 1.4); shape([x + 4, fy - 7 + fw * 0.4, x + 9, fy - 3 + fw * 0.5, x + 15, fy - 7 + fw * 0.7, x + 10, fy + 1 + fw * 0.6], '#2f5f9a');
    rr2(x - 36, y - 32, 72, 36, st, dk, 2.2); for (i = 0; i < 7; i++) rr2(x - 35 + i * 10.4, y - 39, 7, 8, st, dk, 1.5); // mur
    for (i = 0; i < 10; i++) rr2(x - 32 + (i * 23) % 58, y - 27 + Math.floor(i / 3.4) * 9, 8, 4, 'rgba(90,84,74,0.35)');
    tower(x - 38, y + 6, 22, 44); tower(x + 38, y + 6, 22, 44);
    ctx.beginPath(); ctx.moveTo(x - 11, y + 4); ctx.lineTo(x - 11, y - 12); ctx.arc(x, y - 12, 11, Math.PI, 0, false); ctx.lineTo(x + 11, y + 4); ctx.closePath(); ctx.fillStyle = '#6b4423'; ctx.fill(); ctx.strokeStyle = dk; ctx.lineWidth = 2.4; ctx.stroke(); for (i = -1; i <= 1; i++) ln2(x + i * 5, y + 3, x + i * 5, y - 20 + Math.abs(i) * 3, '#3a2412', 1.3); ln2(x - 10, y - 8, x + 10, y - 8, '#8a8f96', 2);
    [[-24, -26], [22, -20], [-38, -24], [37, -14], [-18, -6], [8, -48]].forEach(function (c, n) { if (q < (n + 1) / 7) return; ctx.strokeStyle = '#2a2620'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + c[0], y + c[1]); ctx.lineTo(x + c[0] + 5, y + c[1] + 6); ctx.lineTo(x + c[0] + 1, y + c[1] + 11); ctx.lineTo(x + c[0] + 7, y + c[1] + 18); ctx.stroke(); });
    if (q > 0.5) { flame(x - 27, y - 36, 16 + q * 8); if (q > 0.75) flame(x + 26, y - 36, 24); }
  }
  function drawKing(k) {
    var x = k.x, y = k.y, r = k.r, fl = k.hurtT > 0 && Math.floor(time * 20) % 2 === 0;
    if (k.down) { // leży
      shadow(x, y + 4, r * 1.3);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2);
      ellipsePath(0, 0, r * 0.8, r * 1.2); ctx.fillStyle = '#b02a2a'; ctx.fill();
      circle(0, -r * 1.1, r * 0.55, '#f1c9a5', '#8a5a3a', 1.5);
      ctx.restore();
      return;
    }
    var bob = Math.abs(Math.sin(k.walk)) * 2, by = y - bob;
    var fx = Math.cos(k.face), fy = Math.sin(k.face), away = fy < -0.3;
    shadow(x, y + r - 2, r);
    var robe = fl ? '#fff' : '#b02a2a', robeD = '#5e1010';
    // stopy
    for (var sd = -1; sd <= 1; sd += 2) circle(x + sd * r * 0.4 + Math.sin(k.walk + (sd > 0 ? Math.PI : 0)) * 3, y + r * 0.75, r * 0.28, '#3a2a1a');
    // płaszcz
    ctx.beginPath(); ctx.moveTo(x - r * 0.95, by + r * 0.8); ctx.quadraticCurveTo(x - r * 0.9, by - r * 0.6, x, by - r * 0.7);
    ctx.quadraticCurveTo(x + r * 0.9, by - r * 0.6, x + r * 0.95, by + r * 0.8); ctx.closePath();
    ctx.fillStyle = robe; ctx.fill(); ctx.strokeStyle = robeD; ctx.lineWidth = 2; ctx.stroke();
    if (!away) { ctx.fillStyle = fl ? '#fff' : '#f2c230'; ctx.fillRect(x - 1.5, by - r * 0.4, 3, r * 1.15); } // złoty pas z przodu
    // gronostajowy kołnierz
    ellipsePath(x, by - r * 0.55, r * 0.85, r * 0.32); ctx.fillStyle = '#f7f4ee'; ctx.fill(); ctx.strokeStyle = '#b8b0a0'; ctx.lineWidth = 1; ctx.stroke();
    for (var d0 = -2; d0 <= 2; d0++) circle(x + d0 * r * 0.32, by - r * 0.52 + (d0 % 2 ? 2 : 0), 1.3, '#222');
    // ręce: podniesione w panice, gdy potwory blisko
    var panic = k.panic > 0.3;
    for (sd = -1; sd <= 1; sd += 2) {
      var hx2 = x + sd * r * (panic ? 1.0 : 0.9), hy2 = by + (panic ? -r * 1.1 + Math.sin(time * 14 + sd) * 3 : r * 0.1);
      ctx.strokeStyle = robe; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + sd * r * 0.6, by - r * 0.3); ctx.lineTo(hx2, hy2); ctx.stroke(); ctx.lineCap = 'butt';
      circle(hx2, hy2, 3.5, '#f1c9a5', '#8a5a3a', 1);
    }
    // głowa
    var hx = x + fx * 2, hy = by - r * 1.15;
    circle(hx, hy, r * 0.62, fl ? '#fff' : '#f1c9a5', '#8a5a3a', 1.5);
    if (away) { ctx.beginPath(); ctx.arc(hx, hy, r * 0.62, 0, Math.PI * 2); ctx.fillStyle = '#d8d8d8'; ctx.fill(); } // siwe włosy z tyłu
    else {
      ctx.beginPath(); ctx.moveTo(hx - r * 0.5, hy + 1); ctx.quadraticCurveTo(hx, hy + r * 1.25, hx + r * 0.5, hy + 1); // biała broda
      ctx.quadraticCurveTo(hx, hy + r * 0.45, hx - r * 0.5, hy + 1); ctx.fillStyle = '#f2f2f2'; ctx.fill(); ctx.strokeStyle = '#b0b0b0'; ctx.lineWidth = 1; ctx.stroke();
      var ox = fx * r * 0.18;
      circle(hx + ox - 3.2, hy - 2, 1.6, '#222'); circle(hx + ox + 3.2, hy - 2, 1.6, '#222');
      if (panic) { ctx.beginPath(); ctx.arc(hx + ox, hy + 4, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#5a2020'; ctx.fill(); } // krzyczy „ratunku!”
      circle(hx + ox, hy + 1, 1.8, '#e0a080');
    }
    // korona
    var cy = hy - r * 0.5, cw = r * 0.62;
    ctx.beginPath(); ctx.moveTo(hx - cw, cy + 4);
    ctx.lineTo(hx - cw, cy - 5); ctx.lineTo(hx - cw * 0.5, cy); ctx.lineTo(hx, cy - 8); ctx.lineTo(hx + cw * 0.5, cy); ctx.lineTo(hx + cw, cy - 5); ctx.lineTo(hx + cw, cy + 4);
    ctx.closePath(); ctx.fillStyle = '#f7c948'; ctx.fill(); ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 1.5; ctx.stroke();
    circle(hx, cy, 2, '#d0242a'); circle(hx - cw * 0.6, cy + 1, 1.5, '#2f8fe0'); circle(hx + cw * 0.6, cy + 1, 1.5, '#2f8fe0');
    text('KRÓL', x, hy - r - 14, 12, '#ffd34d');
  }
  function drawStone(p) { // zamieniony w kamień przez bazyliszka
    var a = Math.min(1, p.stoneT / 0.4);
    ctx.globalAlpha = 0.55 * a;
    ellipsePath(p.x, p.y - p.r * 0.8, p.r * 1.25, p.r * 1.9);
    ctx.fillStyle = '#9a9a9a'; ctx.fill();
    ctx.globalAlpha = 0.8 * a;
    ctx.strokeStyle = '#4a4a4a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(p.x - 6, p.y - p.r * 2); ctx.lineTo(p.x - 2, p.y - p.r * 1.2); ctx.lineTo(p.x - 7, p.y - p.r * 0.6);
    ctx.moveTo(p.x + 5, p.y - p.r * 1.6); ctx.lineTo(p.x + 9, p.y - p.r * 0.9); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Szczurzy Bandyci z Jagódkowego Lasu: kaptur w kolorze oddziału, opaska na oczach, liściasty płaszcz i sakiewka jagód
  var RAT_HOOD = { ratthief: ['#7a5aa8', '#3a2260', '#a88ad0'], ratblade: ['#3f6fb0', '#16305e', '#7aa6e0'], ratarcher: ['#4a8a3a', '#1c4414', '#86c06a'], ratbrute: ['#b03a2e', '#54120c', '#e07a5a'] };
  function drawRatBandit(e) {
    var q = foeStart(e), r = e.r, fx = q.fx, fy = q.fy, fl = q.fl, away = fy < -0.3, x = e.x + (e.mode === 'wind' && e.type === 'ratbrute' ? rand(-1.5, 1.5) : 0), k, C = RAT_HOOD[e.type], d = '#2e2420', pink = '#eba9a4';
    var fur = fl ? '#fff' : ['#8f8078', '#75675f', '#a3948a'][e.id % 3], hood = fl ? '#fff' : C[0], by = e.y - Math.abs(Math.sin(e.t * (e.type === 'ratthief' ? 16 : 9))) * 2, st = Math.sin(e.t * 12) * 2.5, big = e.type === 'ratbrute';
    var gear = function () { drawHyenaWeapon(e, x, by, r); drawHyArms(e, x, by, r, fl ? '#fff' : '#7a5a38', '#33200e', pink); };
    shadow(x, e.y + r - 2, r);
    var tail = function () { ctx.lineCap = 'round'; [['#a86a66', r * 0.34], [pink, r * 0.2]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ctx.moveTo(x - fx * r * 0.6, by + r * 0.6); ctx.bezierCurveTo(x - fx * r * 1.5 - 3, by + r * 1.15, x - fx * r * 1.7, by + r * 0.2, x - fx * r * 2.2 - 2 + st, by + r * 0.45); ctx.stroke(); }); ctx.lineCap = 'butt'; };
    if (away) gear(); else tail();
    for (k = -1; k <= 1; k += 2) blot(x + k * r * 0.42, by + r - 1 + k * st, r * 0.32, r * 0.22, '#5a3a1e', '#2a180a', 1.2);
    // tunika, pas i sakiewka pełna jagód; herszt ma na wierzchu skórzany napierśnik
    shape([x - r * 0.62, by - r * 0.35, x + r * 0.62, by - r * 0.35, x + r * 0.92, by + r * 0.85, x + r * 0.45, by + r * 0.72, x, by + r * 0.98, x - r * 0.45, by + r * 0.72, x - r * 0.92, by + r * 0.85], fl ? '#fff' : C[0], C[1], 2);
    if (!away) shape([x - r * 0.3 + fx * 2, by - r * 0.3, x + r * 0.3 + fx * 2, by - r * 0.3, x + r * 0.36 + fx * 2, by + r * 0.5, x - r * 0.36 + fx * 2, by + r * 0.5], fl ? '#fff' : big ? '#6a4526' : '#cbb891', big ? '#2a180a' : '#7a6a48', 1.2);
    ln2(x - r * 0.78, by + r * 0.42, x + r * 0.78, by + r * 0.42, '#3a2412', r * 0.24); circle(x + fx * 2, by + r * 0.42, r * 0.17, '#e8bf45', '#6a4a10', 1);
    if (!away) { blot(x + r * 0.62, by + r * 0.66, r * 0.26, r * 0.28, '#8a5a30', '#33200e', 1.2); for (k = -1; k <= 1; k++) circle(x + r * (0.62 + k * 0.13), by + r * 0.44, r * 0.1, '#4a5ad0', '#1c2470', 0.7); }
    if (away) tail(); else gear();
    for (k = -1; k <= 1; k += 2) { if (big) { circle(x + k * r * 0.86, by - r * 0.05, r * 0.34, fl ? '#fff' : '#8f98a2', '#33383e', 1.6); circle(x + k * r * 0.86, by - r * 0.05, r * 0.1, '#33383e'); } else shape([x + k * r * 0.45, by - r * 0.42, x + k * r * 0.98, by + r * 0.08, x + k * r * 0.62, by + r * 0.14, x + k * r * 0.42, by], fl ? '#fff' : C[2], C[1], 1.2); }
    // głowa: uszy wystają z kaptura, na oczach czarna opaska
    var hr = r * 0.68, hx = x + fx * 3, hy = by - r * 0.78 + fy * 2;
    for (k = -1; k <= 1; k += 2) { circle(hx + k * hr * 1.02, hy - hr * 0.42, hr * 0.5, fur, d, 1.4); circle(hx + k * hr * 1.02, hy - hr * 0.42, hr * 0.27, pink); }
    shape([hx - hr * 1.12, hy + hr * 0.62, hx - hr * 1.05, hy - hr * 0.45, hx - hr * 0.5, hy - hr * 1.12, hx - fx * hr * 0.7, hy - hr * 1.75, hx + hr * 0.5, hy - hr * 1.12, hx + hr * 1.05, hy - hr * 0.45, hx + hr * 1.12, hy + hr * 0.62, hx, hy + hr * 1.02], hood, C[1], 1.8);
    if (away) ln2(hx, hy - hr * 1.2, hx, hy + hr * 0.7, C[1], 1.3);
    else {
      circle(hx + fx * 1.5, hy + hr * 0.02, hr * 0.8, fur, d, 1.5);
      rr2(hx + fx * 1.5 - hr * 0.8, hy - hr * 0.36, hr * 1.6, hr * 0.44, '#1c1a20'); for (k = -1; k <= 1; k += 2) { circle(hx + fx * 2.4 + k * hr * 0.36, hy - hr * 0.14, hr * 0.19, '#fff3c0'); circle(hx + fx * 3 + k * hr * 0.36, hy - hr * 0.13, hr * 0.1, '#1a0c08'); }
      var mx = hx + fx * hr * 0.9, my = hy + hr * 0.36; blot(mx, my, hr * (0.4 + Math.abs(fx) * 0.32), hr * 0.32, fl ? '#fff' : '#d2c5ba', d, 1.2); circle(mx + fx * hr * 0.6, my - hr * 0.12, hr * 0.18, '#e8808a', '#7a3a40', 0.8); rr2(mx - 1.5, my + hr * 0.24, 3, hr * 0.3, '#fff');
      for (k = -1; k <= 1; k += 2) { ln2(mx + k * 3, my, mx + k * hr, my - 2, '#4a403a', 0.8); ln2(mx + k * 3, my + 1, mx + k * hr, my + 3, '#4a403a', 0.8); }
    }
    if (e.type === 'ratarcher') { ln2(hx + hr * 0.5, hy - hr * 0.8, hx + hr * 1.3 - fx * 4, hy - hr * 1.9, '#f0e0a0', 2.6); ln2(hx + hr * 0.5, hy - hr * 0.8, hx + hr * 1.3 - fx * 4, hy - hr * 1.9, '#c8402a', 1); } // pióro
    if (e.mode === 'wind') text('!', x, hy - hr * 2.3, 18, '#ff4040');
    ctx.globalAlpha = 1; enemyHpBar(e, x, by - r * 2.3);
  }
  function drawEnemy(e) {
    if (DESERT_FOE[e.type]) { drawDesertFoe(e); return; }
    if (PIG[e.type]) { drawPig(e); return; }
    if (e.type === 'boss') { drawVulture(e); return; }
    if (e.type === 'basilisk') { drawBasilisk(e); return; }
    if (e.type === 'serpent') { drawSerpent(e); return; }
    if (BANDIT[e.type]) { drawBandit(e); return; }
    if (e.type === 'skeleton' || e.type === 'bonebow') { drawSkeleton(e); return; }
    if (e.type === 'zombie') { drawZombie(e); return; }
    if (e.type === 'bonedragon') { drawBoneDragon(e); return; }
    if (e.type === 'icedragon') { drawIceDragon(e); return; }
    if (e.type === 'wyvern') { drawWyvern(e); return; }
    if (e.type === 'kobold') { drawKobold(e); return; }
    if (e.type === 'golem') { drawGolem(e); return; }
    if (e.type === 'titan') { drawTitan(e); return; }
    if (e.type === 'ironbadger' || e.type === 'ironpriest' || e.type === 'ironratel') { drawIron(e); return; }
    if (e.type === 'culprit') { if (quest && quest.guests) { var cg = quest.guests[quest.thief]; drawBallGuest({ id: cg.id, k: cg.k, x: e.x, y: e.y, face: e.face, walk: e.t * 9, wait: e.mode === 'tired' ? 1 : 0, say: '', cape: cg.cape, hat: cg.hat, mask: cg.mask, crown: true }); } return; }
    if (RATS[e.type]) { drawRat(e); return; }
    if (RAT_HOOD[e.type]) { drawRatBandit(e); return; }
    if (e.type === 'tentacle') { drawTentacle(e); return; }
    if (e.type === 'kraken') { drawKraken(e); return; }
    if (ICE_FOE[e.type]) { drawIceFoe(e); return; }
    if (e.type === 'dummy') { drawDummy(e); return; }
    if (e.type === 'mosquito' || e.type === 'dragonfly' || e.type === 'spider') { drawInsect(e); return; }
    if (BIRD[e.type] || e.type === 'archgull') { drawBird(e); return; }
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
    // grzywa — irokez w kolorze hieny. Rysowana ZA uszami i POD hełmem, żeby ich nie zasłaniała.
    var drawMane = function () {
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
          var mbx = hx + Math.cos(ma2) * hr * 0.5, mby = hy + Math.sin(ma2) * hr * 0.5;
          var mtx = hx + Math.cos(ma2) * (hr + r * 0.42), mty = hy + Math.sin(ma2) * (hr + r * 0.42);
          var mpx = -Math.sin(ma2) * r * 0.17, mpy = Math.cos(ma2) * r * 0.17;
          ctx.beginPath(); ctx.moveTo(mbx + mpx, mby + mpy); ctx.lineTo(mtx, mty); ctx.lineTo(mbx - mpx, mby - mpy); ctx.closePath();
          ctx.fillStyle = mane; ctx.fill(); ctx.strokeStyle = H.maneDark; ctx.lineWidth = 1; ctx.stroke();
        }
      }
    };
    if (!away) drawMane(); // od przodu i z boku grzywa jest za głową
    for (k = -1; k <= 1; k += 2) { // duże, zaokrąglone uszy
      var ux = hx + k * hr * 0.62, uy = hy - hr * 0.85;
      ellipsePath(ux, uy, hr * 0.3, hr * 0.42); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = HY_FUR_DARK; ctx.lineWidth = 1.5; ctx.stroke();
      if (!away) { ellipsePath(ux, uy + hr * 0.05, hr * 0.15, hr * 0.25); ctx.fillStyle = HY_MUZZLE; ctx.fill(); }
    }
    circle(hx, hy, hr, fur, HY_FUR_DARK, 2);
    if (away) drawMane(); // od tyłu biegnie po karku, ale hełm ją przykrywa
    if (plate) {
      ctx.beginPath(); ctx.arc(hx, hy - 0.5, hr + 1.5, Math.PI * 1.08, Math.PI * 1.92, false); ctx.closePath();
      ctx.fillStyle = met; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 2; ctx.stroke();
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
  // Świnie i dziki (Zagórski Las): chodzą na dwóch nogach jak hieny
  // ---------------------------------------------------------------------------
  var PIG = {
    pig:      { skin: '#f2a7b3', dark: '#b8606f', snout: '#f8c6cd', ear: '#e58a99' },                                   // świnia z włóczniami
    spearpig: { skin: '#eb9aa8', dark: '#a8505f', snout: '#f5bcc5', ear: '#d97a8a', armor: 'leather' },                  // świnia z dzidą
    boar:     { skin: '#6e5040', dark: '#3a271b', snout: '#a5806a', ear: '#4e3628', armor: 'leather', tusk: 1, bristle: '#2a1c14' }, // knur z pałą
    tusker:   { skin: '#4b3b31', dark: '#21170f', snout: '#8f6e5a', ear: '#33251b', armor: 'plate', tusk: 1.7, bristle: '#15100b' }, // odyniec z morgenszternem
    warthog:  { skin: '#8c7c6a', dark: '#3e342a', snout: '#a89480', ear: '#6a5a4a', tusk: 2.3, bristle: '#d9c7a0', boss: true } // Guziec Dwa Kły
  };
  function drawClub(x, y, ang, r) { // pała knura: gruba na końcu, z sękami
    var c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c, len = r + 20;
    var x0 = x + c * r * 0.25, y0 = y + s * r * 0.25, x1 = x + c * len, y1 = y + s * len;
    ctx.beginPath();
    ctx.moveTo(x0 + px * 2.5, y0 + py * 2.5); ctx.lineTo(x1 + px * 7, y1 + py * 7);
    ctx.lineTo(x1 - px * 7, y1 - py * 7); ctx.lineTo(x0 - px * 2.5, y0 - py * 2.5); ctx.closePath();
    ctx.fillStyle = '#7a5230'; ctx.fill(); ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 1.5; ctx.stroke();
    circle(x1, y1, 7, '#7a5230', '#3b2412', 1.5);
    circle(x0 + (x1 - x0) * 0.55 + px * 3, y0 + (y1 - y0) * 0.55 + py * 3, 1.6, '#3b2412');
    circle(x1 - c * 2 - px * 3, y1 - s * 2 - py * 3, 2, '#3b2412');
  }
  function drawMorningStar(x, y, ang, r) { // morgenszterni odyńca: drzewce i kolczasta kula
    var c = Math.cos(ang), s = Math.sin(ang), len = r + 22;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(x + c * r * 0.2, y + s * r * 0.2); ctx.lineTo(x + c * len, y + s * len); ctx.stroke();
    ctx.strokeStyle = '#6a4424'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + c * r * 0.2, y + s * r * 0.2); ctx.lineTo(x + c * len, y + s * len); ctx.stroke();
    ctx.lineCap = 'butt';
    var bx = x + c * (len + 7), by = y + s * (len + 7), R = 9, k;
    ctx.fillStyle = '#c9ced3'; ctx.strokeStyle = '#3a3f44'; ctx.lineWidth = 1.2;
    for (k = 0; k < 10; k++) {
      var a = k / 10 * Math.PI * 2 + ang;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a - 0.25) * R * 0.85, by + Math.sin(a - 0.25) * R * 0.85);
      ctx.lineTo(bx + Math.cos(a) * (R + 7), by + Math.sin(a) * (R + 7));
      ctx.lineTo(bx + Math.cos(a + 0.25) * R * 0.85, by + Math.sin(a + 0.25) * R * 0.85);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    circle(bx, by, R, '#6f767d', '#2c3136', 2);
    circle(bx - R * 0.3, by - R * 0.3, R * 0.3, 'rgba(255,255,255,0.5)');
  }
  function drawPigWeapon(e, x, by, r) {
    var ang = hyenaWeaponAngle(e);
    if (e.type === 'pig') { // włócznie do rzucania
      if (!e.hasSpear) return;
      if (e.mode === 'wind') drawHySpear(x, by, e.face, r, 10 * (1 - e.modeT / 0.4));
      else drawHySpear(x, by, ang, r, 0);
    } else if (e.type === 'spearpig') { // długa dzida: cofa ją i pcha do przodu
      var a = e.face + 0.5, back = 0;
      if (e.mode === 'wind') { a = e.face; back = 10 * (1 - e.modeT / 0.45); }
      else if (e.mode === 'strike') { a = e.face; back = -20 * Math.sin((1 - e.modeT / 0.18) * Math.PI); }
      drawHySpear(x, by, a, r * 1.6, back);
    } else if (e.type === 'boar') {
      if (e.mode === 'strike') {
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, r + 32, e.face - 0.95, ang, false); ctx.closePath(); ctx.fill();
      }
      drawClub(x, by, ang, r);
    } else if (e.type === 'warthog') {
      if (e.mode === 'strike' && e.atk === 'sweep') {
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, WH_REACH, e.face - 1.3, ang, false); ctx.closePath(); ctx.fill();
      }
      drawBigClub(x, by, ang, r * 0.8);
    } else drawMorningStar(x, by, ang, r);
  }
  function drawPig(e) {
    var P = PIG[e.type], x = e.x, y = e.y, r = e.r, fl = e.flash > 0, ai = aiOf(e), k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    shadow(x, y + r - 2, r);
    if (e.mode === 'wind' && ai === 'red') x += rand(-1.5, 1.5);
    var by = y - Math.abs(Math.sin(e.t * (ai === 'grey' ? 16 : 9))) * 2;
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.3;
    var skin = fl ? '#ffffff' : P.skin, dark = P.dark;
    var plate = P.armor === 'plate', leather = P.armor === 'leather';
    var met = fl ? '#ffffff' : '#8d949a', metD = '#33393e', metL = '#c8ced3';
    var armCol = plate ? met : (leather ? (fl ? '#fff' : LEATHER) : skin);
    var armDark = plate ? metD : (leather ? LEATHER_DARK : dark);
    var hand = fl ? '#ffffff' : (P.tusk ? '#2a1e18' : P.dark); // racice
    var weaponAndArms = function () { drawPigWeapon(e, x, by, r); drawHyArms(e, x, by, r, armCol, armDark, hand); };
    var tail = function () { // zakręcony ogonek
      var tx = x - fx * r * 0.92, ty = by + r * 0.3 - fy * r * 0.3;
      ctx.strokeStyle = fl ? '#fff' : dark; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(tx, ty, r * 0.17, 0, Math.PI * 1.7 + Math.sin(e.t * 7) * 0.3, false); ctx.stroke();
      if (P.bristle) circle(tx + r * 0.17, ty, 2.2, P.bristle);
    };
    if (away) weaponAndArms(); else tail();
    var st = Math.sin(e.t * 12) * 2.5; // nogi z kopytkami
    ctx.fillStyle = '#2a1e18';
    ellipsePath(x - r * 0.42, by + r - 1 + st, r * 0.28, r * 0.2); ctx.fill();
    ellipsePath(x + r * 0.42, by + r - 1 - st, r * 0.28, r * 0.2); ctx.fill();
    circle(x, by + 3, r - 1, plate ? met : skin, plate ? metD : dark, 2); // tułów
    if (!plate && !leather) { // jasny brzuszek i sznurek zamiast pasa
      ellipsePath(x + fx * 2, by + r * 0.38, r * 0.5, r * 0.38); ctx.fillStyle = fl ? '#fff' : P.snout; ctx.fill();
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - r * 0.9, by + r * 0.1); ctx.quadraticCurveTo(x, by + r * 0.32, x + r * 0.9, by + r * 0.1); ctx.stroke();
    }
    if (leather) {
      ellipsePath(x + fx * 1.5, by + 4, r * 0.66, r * 0.6);
      ctx.fillStyle = fl ? '#fff' : LEATHER; ctx.fill(); ctx.strokeStyle = LEATHER_DARK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = '#5a3818'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x - r * 0.55, by - 2); ctx.lineTo(x + r * 0.55, by + r * 0.6); ctx.stroke();
      ctx.fillStyle = '#5a3818'; ctx.fillRect(x - r * 0.62, by + r * 0.55, r * 1.24, r * 0.16);
    } else if (plate) { // żelazny pancerz z ćwiekami
      circle(x - r * 0.3, by - r * 0.05, r * 0.14, 'rgba(255,255,255,0.55)');
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x - r + 3, by + r * 0.4, 2 * r - 6, r * 0.2);
      for (k = -2; k <= 2; k++) circle(x + k * r * 0.3, by + r * 0.5, 1.6, metL);
    }
    if (P.bristle && away && !plate) { // szczecina wzdłuż grzbietu
      ctx.strokeStyle = P.bristle; ctx.lineWidth = 1.6;
      for (k = 0; k < 6; k++) { var bry = by - r * 0.5 + k * r * 0.22; ctx.beginPath(); ctx.moveTo(x - 3, bry + 3); ctx.lineTo(x, bry - 3); ctx.lineTo(x + 3, bry + 3); ctx.stroke(); }
    }
    if (away) tail(); else weaponAndArms();
    if (leather) { // naramienniki
      circle(x - r + 2, by - 1, r * 0.3, fl ? '#fff' : LEATHER, LEATHER_DARK, 1.5);
      circle(x + r - 2, by - 1, r * 0.3, fl ? '#fff' : LEATHER, LEATHER_DARK, 1.5);
    } else if (plate) {
      for (var sd = -1; sd <= 1; sd += 2) {
        var px = x + sd * (r - 3), py = by - 2;
        ctx.beginPath(); ctx.moveTo(px - 3, py - r * 0.25); ctx.lineTo(px + sd * 3, py - r * 0.75); ctx.lineTo(px + 3, py - r * 0.25); ctx.closePath();
        ctx.fillStyle = metL; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 1.2; ctx.stroke();
        circle(px, py, r * 0.32, metL, metD, 1.5);
      }
    }
    // głowa
    var hr = r * 0.68, hx = x + fx * 3, hy = by - r * 0.7 + fy * 2;
    var ridge = function () { // szczecina na czubku głowy dzika
      for (k = -1; k <= 1; k++) {
        var ma = -Math.PI / 2 - fx * 0.7 + k * 0.4;
        var bx0 = hx + Math.cos(ma) * hr * 0.6, by0 = hy + Math.sin(ma) * hr * 0.6;
        var tx0 = hx + Math.cos(ma) * (hr + r * 0.3), ty0 = hy + Math.sin(ma) * (hr + r * 0.3);
        var qx = -Math.sin(ma) * r * 0.12, qy = Math.cos(ma) * r * 0.12;
        ctx.beginPath(); ctx.moveTo(bx0 + qx, by0 + qy); ctx.lineTo(tx0, ty0); ctx.lineTo(bx0 - qx, by0 - qy); ctx.closePath();
        ctx.fillStyle = fl ? '#fff' : P.bristle; ctx.fill();
      }
    };
    if (P.bristle && !away) ridge();
    for (k = -1; k <= 1; k += 2) { // uszy: u świni oklapnięte, u dzików sterczące
      var e0x = hx + k * hr * 0.5, e0y = hy - hr * 0.6;
      var tipx = hx + k * hr * (P.tusk ? 0.85 : 1.05), tipy = hy - hr * (P.tusk ? 1.25 : 0.95);
      ctx.beginPath(); ctx.moveTo(e0x - k * hr * 0.32, e0y - hr * 0.1); ctx.lineTo(tipx, tipy); ctx.lineTo(e0x + k * hr * 0.25, e0y + hr * 0.18); ctx.closePath();
      ctx.fillStyle = fl ? '#fff' : P.ear; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.stroke();
    }
    circle(hx, hy, hr, skin, dark, 2);
    if (P.bristle && away) ridge();
    if (plate) { // hełm
      ctx.beginPath(); ctx.arc(hx, hy - 0.5, hr + 1.5, Math.PI * 1.08, Math.PI * 1.92, false); ctx.closePath();
      ctx.fillStyle = met; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 2; ctx.stroke();
    }
    if (!away) {
      var mx = hx + fx * hr * 0.62, my = hy + hr * 0.22 + Math.max(0, fy) * hr * 0.2;
      var srx = hr * 0.42 - Math.abs(fx) * hr * 0.12, sry = hr * 0.3;
      if (P.tusk) for (k = -1; k <= 1; k += 2) { // kły wystające spod ryja
        var kx0 = mx + k * srx * 0.75, ky0 = my + sry * 0.4, tk = P.tusk;
        ctx.beginPath(); ctx.moveTo(kx0 - k * 1.5, ky0);
        ctx.quadraticCurveTo(kx0 + k * hr * 0.3 * tk, ky0 + 2, kx0 + k * hr * 0.22 * tk, ky0 - hr * 0.38 * tk);
        ctx.lineTo(kx0 + k * 2, ky0 - 1); ctx.closePath();
        ctx.fillStyle = '#f4efe0'; ctx.fill(); ctx.strokeStyle = '#8a8070'; ctx.lineWidth = 1; ctx.stroke();
      }
      ellipsePath(mx, my, srx, sry); ctx.fillStyle = fl ? '#ddd' : P.snout; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = dark; // dziurki w ryjku
      ellipsePath(mx - srx * 0.36 + fx * srx * 0.2, my, srx * 0.15, sry * 0.4); ctx.fill();
      ellipsePath(mx + srx * 0.36 + fx * srx * 0.2, my, srx * 0.15, sry * 0.4); ctx.fill();
      var ox = fx * hr * 0.3;
      for (k = -1; k <= 1; k += 2) {
        var ex = hx + ox + k * hr * 0.36, ey = hy - hr * 0.24;
        circle(ex, ey, hr * 0.13, P.tusk ? '#ffb040' : '#fff');
        circle(ex + fx * hr * 0.04, ey, hr * 0.08, '#111');
      }
      if (P.tusk || ai === 'blue') { // groźne brwi
        ctx.strokeStyle = '#1a1008'; ctx.lineWidth = Math.max(1.2, hr * 0.11);
        ctx.beginPath();
        ctx.moveTo(hx + ox - hr * 0.6, hy - hr * 0.52); ctx.lineTo(hx + ox - hr * 0.18, hy - hr * 0.36);
        ctx.moveTo(hx + ox + hr * 0.6, hy - hr * 0.52); ctx.lineTo(hx + ox + hr * 0.18, hy - hr * 0.36);
        ctx.stroke();
      }
    }
    if (P.boss) { // Guziec: brodawki na pysku, żelazna korona; nad głową kamień do rzutu
      if (!away) for (k = -1; k <= 1; k += 2) { circle(hx + fx * hr * 0.3 + k * hr * 0.62, hy + hr * 0.1, hr * 0.12, P.skin, dark, 1.2); circle(hx + fx * hr * 0.3 + k * hr * 0.5, hy + hr * 0.32, hr * 0.09, P.skin, dark, 1); }
      var cy0 = hy - hr * 0.85, cw = hr * 0.62;
      ctx.fillStyle = '#9aa0a6'; ctx.strokeStyle = '#3a3f44'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx - cw, cy0 + 5); ctx.lineTo(hx - cw, cy0 - 8); ctx.lineTo(hx - cw / 2, cy0 - 2); ctx.lineTo(hx, cy0 - 14); ctx.lineTo(hx + cw / 2, cy0 - 2); ctx.lineTo(hx + cw, cy0 - 8); ctx.lineTo(hx + cw, cy0 + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      circle(hx, cy0, 3, '#c0392b');
      if (e.mode === 'wind' && e.atk === 'rock') { crag(ctx, hx, hy - hr - 26, 17, 0.62, ROCK_PAL.grey); }
    }
    if (e.mode === 'wind') text('!', x, hy - hr - r * 0.5 - 8, P.boss ? 26 : 18, '#ff4040');
    if (!P.boss) enemyHpBar(e, x, y + r + 4);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Mewy, flamingi i pelikany (po pokonaniu Sępa)
  // ---------------------------------------------------------------------------
  var BIRD = {
    gull:     { body: '#e4e8ec', belly: '#ffffff', wing: '#9aa3ad', wingD: '#3a3f45', tip: '#26292e', head: '#f7f9fa', beak: '#f2c230', legs: '#f0b040' },
    xbow:     { body: '#ffffff', belly: '#ffffff', wing: '#7cc4ef', wingD: '#2d6fa3', tip: '#1d4f7a', head: '#ffffff', beak: '#f2c230', legs: '#f0b040', band: '#2f8fe0' },
    flamingo: { body: '#f59bbd', belly: '#fbc4d8', wing: '#ee7aa4', wingD: '#a8385f', tip: '#2b2228', head: '#f7a8c6', beak: '#f4ecdf', legs: '#e47fa0' },
    pelican:  { body: '#f6f3ea', belly: '#ffffff', wing: '#e6e0cf', wingD: '#8a8270', tip: '#34343a', head: '#fbf8f0', beak: '#f2a33a', legs: '#e8a040' }
  };

  function birdWeaponAngle(e) {
    var f = e.face;
    if (e.type === 'flamingo') {
      if (e.mode === 'wind') return f - 1.8;
      if (e.mode === 'strike') return f - 1.8 + 3.6 * (1 - e.modeT / 0.2);
      return f + 1.0;
    }
    if (e.type === 'pelican') {
      if (e.mode === 'wind') return f - 1.5 - 0.5 * (1 - e.modeT / 0.85); // halabarda odciągnięta na bok
      if (e.mode === 'strike') return f - HALB_ARC / 2 + HALB_ARC * (1 - e.modeT / 0.3);
      return f + 0.55;
    }
    return f; // kusza zawsze przed sobą
  }

  function drawPole(x0, y0, x1, y1, w) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3b2412'; ctx.lineWidth = w + 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // Ostrze w kształcie półksiężyca z boku drzewca: od punktu 'a' do 'b' wzdłuż drzewca, wystaje na 'wid'
  function axeBlade(ax, ay, bx, by, nx, ny, wid) {
    var mx = (ax + bx) / 2, my = (ay + by) / 2;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.lineTo(ax + nx * wid * 0.75 + (ax - mx) * 0.5, ay + ny * wid * 0.75 + (ay - my) * 0.5);
    ctx.quadraticCurveTo(mx + nx * wid * 1.35, my + ny * wid * 1.35, bx + nx * wid * 0.75 + (bx - mx) * 0.5, by + ny * wid * 0.75 + (by - my) * 0.5);
    ctx.lineTo(bx, by); ctx.closePath();
    ctx.fillStyle = '#d0d7dd'; ctx.fill(); ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ax + nx * wid * 0.8, ay + ny * wid * 0.8); ctx.quadraticCurveTo(mx + nx * wid * 1.25, my + ny * wid * 1.25, bx + nx * wid * 0.8, by + ny * wid * 0.8); ctx.stroke();
  }
  function drawAxe(x, y, ang, r) { // topór flaminga
    var c = Math.cos(ang), s = Math.sin(ang), len = r + 22;
    drawPole(x + c * r * 0.3, y + s * r * 0.3, x + c * len, y + s * len, 3);
    axeBlade(x + c * (len - 13), y + s * (len - 13), x + c * (len + 1), y + s * (len + 1), -s, c, 12);
  }
  function drawHalberd(x, y, ang, r) { // halabarda pelikana: długie drzewce, ostrze topora, szpic i hak
    var c = Math.cos(ang), s = Math.sin(ang), len = r + 52, back = r * 0.7;
    drawPole(x - c * back, y - s * back, x + c * len, y + s * len, 3.5);
    var tx = x + c * len, ty = y + s * len;
    ctx.beginPath(); ctx.moveTo(tx + c * 16, ty + s * 16); ctx.lineTo(tx - s * 3.5, ty + c * 3.5); ctx.lineTo(tx + s * 3.5, ty - c * 3.5); ctx.closePath();
    ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 1.2; ctx.stroke();
    axeBlade(x + c * (len - 20), y + s * (len - 20), x + c * (len - 1), y + s * (len - 1), -s, c, 14);
    var hx = x + c * (len - 9), hy = y + s * (len - 9);
    ctx.beginPath(); ctx.moveTo(hx - c * 4, hy - s * 4); ctx.lineTo(hx + s * 11 - c * 2, hy - c * 11 - s * 2); ctx.lineTo(hx + c * 4, hy + s * 4); ctx.closePath();
    ctx.fillStyle = '#aeb6bd'; ctx.fill(); ctx.strokeStyle = '#4f5a64'; ctx.stroke();
  }
  function drawGullXbow(cx, cy, ang, loaded) { // kusza błękitnej mewy
    var c = Math.cos(ang), s = Math.sin(ang);
    drawPole(cx - c * 11, cy - s * 11, cx + c * 9, cy + s * 9, 3);
    var ax = cx + c * 7, ay = cy + s * 7;
    var e1x = ax - s * 12 - c * 4, e1y = ay + c * 12 - s * 4, e2x = ax + s * 12 - c * 4, e2y = ay - c * 12 - s * 4;
    var nx = loaded ? cx - c * 4 : ax - c * 2, ny = loaded ? cy - s * 4 : ay - s * 2;
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(e1x, e1y); ctx.lineTo(nx, ny); ctx.lineTo(e2x, e2y); ctx.stroke();
    ctx.strokeStyle = '#2d6fa3'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e1x, e1y); ctx.quadraticCurveTo(ax + c * 4, ay + s * 4, e2x, e2y); ctx.stroke();
    ctx.lineCap = 'butt';
    if (loaded) {
      ctx.strokeStyle = '#5a4020'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(ax + c * 6, ay + s * 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax + c * 11, ay + s * 11); ctx.lineTo(ax + c * 5 - s * 3, ay + s * 5 + c * 3); ctx.lineTo(ax + c * 5 + s * 3, ay + s * 5 - c * 3); ctx.closePath();
      ctx.fillStyle = '#d8dee3'; ctx.fill();
    }
  }

  function birdHands(e, x, by, r) {
    var f = e.face, ang = birdWeaponAngle(e);
    function at(a, d) { return [x + Math.cos(a) * d, by + Math.sin(a) * d]; }
    if (e.type === 'xbow') return [at(f + 0.3, r * 0.95), at(f - 0.3, r * 0.95)];
    if (e.type === 'pelican') return [at(ang, r * 0.85), at(ang, r * 0.3)];
    return [at(ang, r * 0.8), at(f - 1.3, r * 0.85)];
  }
  // Skrzydła służą ptakom za ręce: od barku do „dłoni” z lotkami, która trzyma broń
  function drawBirdWings(e, x, by, r, B, wing) {
    var hs = birdHands(e, x, by, r);
    var px = -Math.sin(e.face), py = Math.cos(e.face), sides = [], i;
    for (i = 0; i < 2; i++) sides.push((hs[i][0] - x) * px + (hs[i][1] - by) * py >= 0 ? 1 : -1);
    if (sides[0] === sides[1]) sides[1] = -sides[0];
    ctx.lineCap = 'round';
    for (i = 0; i < 2; i++) {
      var hx = hs[i][0], hy = hs[i][1];
      var sx = x + px * sides[i] * r * 0.7, sy = by + py * sides[i] * r * 0.45 - r * 0.1;
      var kx = sx + (hx - sx) * 0.62, ky = sy + (hy - sy) * 0.62;
      ctx.strokeStyle = B.wingD; ctx.lineWidth = r * 0.48;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = wing; ctx.lineWidth = r * 0.36;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(kx, ky); ctx.stroke();
      ctx.strokeStyle = B.tip; ctx.lineWidth = r * 0.3; // ciemne końcówki lotek
      ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(hx, hy); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  function drawBirdWeapon(e, x, by, r) {
    var ang = birdWeaponAngle(e);
    if (e.type === 'flamingo') {
      if (e.mode === 'strike') {
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, r + 36, e.face - 1.0, ang, false); ctx.closePath(); ctx.fill();
      }
      drawAxe(x, by, ang, r);
    } else if (e.type === 'pelican') {
      if (e.mode === 'strike') {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.moveTo(x, by); ctx.arc(x, by, HALB_REACH, e.face - HALB_ARC / 2, ang, false); ctx.closePath(); ctx.fill();
      }
      drawHalberd(x, by, ang, r);
    } else if (e.type === 'xbow') {
      drawGullXbow(x + Math.cos(e.face) * (r + 5), by + 3 + Math.sin(e.face) * (r + 5) * 0.8, e.face, e.mode !== 'throw');
    }
  }

  // Dziób: zwykły (mewa), ogromny z workiem (pelikan) albo zgięty w dół (flaming)
  function birdBeak(type, hx, hy, hr, fx, fy, col) {
    var dl = Math.sqrt(fx * fx + Math.pow(0.45 + Math.max(0, fy) * 0.5, 2));
    var dx = fx / dl, dy = (0.45 + Math.max(0, fy) * 0.5) / dl, nx = -dy, ny = dx;
    var bx = hx + fx * hr * 0.55, bY = hy + hr * 0.15;
    if (type === 'flamingo') {
      var mx = bx + dx * hr * 0.75, my = bY + dy * hr * 0.75;
      var tx = mx + dx * hr * 0.25, ty = my + hr * 0.65;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#8a7f70'; ctx.lineWidth = hr * 0.55;
      ctx.beginPath(); ctx.moveTo(bx, bY); ctx.quadraticCurveTo(mx + dx * hr * 0.3, my, tx, ty); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = hr * 0.4;
      ctx.beginPath(); ctx.moveTo(bx, bY); ctx.quadraticCurveTo(mx + dx * hr * 0.3, my, tx, ty); ctx.stroke();
      ctx.strokeStyle = '#222'; ctx.lineWidth = hr * 0.42;
      ctx.beginPath(); ctx.moveTo(mx + dx * hr * 0.3, my + hr * 0.3); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.lineCap = 'butt';
      return;
    }
    var L = type === 'pelican' ? hr * 2.0 : hr * 1.15, w = type === 'pelican' ? hr * 0.34 : hr * 0.3;
    var tipx = bx + dx * L, tipy = bY + dy * L;
    if (type === 'pelican') { // worek pod dziobem
      ctx.beginPath(); ctx.moveTo(bx - nx * w, bY - ny * w + 2);
      ctx.quadraticCurveTo(bx + dx * L * 0.45, bY + dy * L * 0.45 + hr * 0.9, tipx - dx * 3, tipy - dy * 3 + 2);
      ctx.lineTo(bx + nx * w, bY + ny * w + 2); ctx.closePath();
      ctx.fillStyle = '#f7c46a'; ctx.fill(); ctx.strokeStyle = '#a8661a'; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(bx + nx * w, bY + ny * w); ctx.lineTo(tipx, tipy); ctx.lineTo(bx - nx * w, bY - ny * w); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#9a6a10'; ctx.lineWidth = 1.3; ctx.stroke();
    if (type === 'pelican') circle(tipx, tipy + 1, 2.2, '#c0502a');
    else circle(bx + dx * L * 0.68 + 1, bY + dy * L * 0.68 + 1.5, Math.max(1.5, hr * 0.12), '#e0352a'); // czerwona plamka mewy
  }
  function birdEyes(hx, hy, hr, fx, iris) {
    var ox = fx * hr * 0.25, side = Math.abs(fx) > 0.7;
    for (var k = -1; k <= 1; k += 2) {
      if (side && k === (fx > 0 ? -1 : 1)) continue; // z boku widać jedno oko
      var ex = side ? hx + fx * hr * 0.36 : hx + ox + k * hr * 0.4, ey = hy - hr * (side ? 0.28 : 0.15);
      circle(ex, ey, hr * 0.2, iris, '#333', 1);
      circle(ex + fx * hr * 0.06, ey, hr * 0.1, '#111');
      ctx.strokeStyle = '#333'; ctx.lineWidth = Math.max(1.5, hr * 0.14); // groźna brew
      ctx.beginPath(); ctx.moveTo(ex - k * hr * 0.3, ey - hr * 0.4); ctx.lineTo(ex + k * hr * 0.22, ey - hr * 0.22); ctx.stroke();
    }
  }

  function drawBird(e) {
    if (e.type === 'archgull') { drawArchgull(e); return; }
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, B = BIRD[e.type], k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    var flyer = e.type === 'gull';
    var lift = flyer ? (e.mode === 'dive' ? 8 : 16 + Math.sin(e.t * 5) * 3) : 0;
    shadow(x, y + r - 2, flyer ? r * 0.8 : r);
    if (e.mode === 'wind' && (e.type === 'pelican' || flyer)) x += rand(-1.5, 1.5);
    var leg = e.type === 'flamingo' ? r * 0.75 : 0; // flaming stoi na długich nogach
    var by = y - lift - leg - (flyer ? 0 : Math.abs(Math.sin(e.t * 9)) * 2);
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.72; // ptaki: tyłem tylko, gdy patrzą prawie prosto w górę (z boku widać oko)
    function wc(c) { return fl ? '#ffffff' : c; }
    var body = wc(B.body), wing = wc(B.wing), head = wc(B.head);
    var plate = e.type === 'pelican', leather = e.type === 'xbow' || e.type === 'flamingo';
    var met = fl ? '#ffffff' : '#a3acb4', metD = '#3e464e', metL = '#d0d7dd';

    var tail = function () { // wachlarz piór z tyłu
      var bx = x - fx * r * 0.45, bY = by + r * 0.35, tx = x - fx * r * 1.05, ty = by + r * 0.55 - fy * r * 0.35;
      var nx = -fy, ny = fx;
      ctx.beginPath(); ctx.moveTo(bx + nx * 5, bY + ny * 5); ctx.lineTo(tx + nx * 8, ty + ny * 8); ctx.lineTo(tx - nx * 8, ty - ny * 8); ctx.lineTo(bx - nx * 5, bY - ny * 5); ctx.closePath();
      ctx.fillStyle = wc(B.tip); ctx.fill(); ctx.strokeStyle = B.wingD; ctx.lineWidth = 1.2; ctx.stroke();
    };
    var front = function () { if (!flyer) { drawBirdWeapon(e, x, by, r); drawBirdWings(e, x, by, r, B, wing); } };

    if (flyer) { // szara mewa w locie: macha skrzydłami, przed atakiem unosi je wysoko, w nurkowaniu składa
      var spread = e.mode === 'dive' ? 0.2 : 1;
      var flap = e.mode === 'dive' ? -0.3 : (e.mode === 'wind' ? 0.5 + Math.sin(e.t * 40) * 0.08 : Math.sin(e.t * 14) * 0.45);
      vultureWing(x, by, r, -1, spread, flap, wing, B.wingD, wc('#d5dbe0'));
      vultureWing(x, by, r, 1, spread, flap, wing, B.wingD, wc('#d5dbe0'));
    }
    if (away) front(); else tail();
    // nogi
    var st = Math.sin(e.t * 12) * 2.5;
    if (leg) {
      ctx.strokeStyle = wc(B.legs); ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.25, by + r * 0.8); ctx.lineTo(x - r * 0.38, y + r - 3 + st * 0.4);
      ctx.moveTo(x + r * 0.25, by + r * 0.8); ctx.lineTo(x + r * 0.38, y + r - 3 - st * 0.4);
      ctx.stroke();
      circle(x - r * 0.32, by + r * 0.8 + leg * 0.5, 2.2, wc(B.legs)); circle(x + r * 0.32, by + r * 0.8 + leg * 0.5, 2.2, wc(B.legs));
    }
    if (!flyer) {
      var fy0 = leg ? y + r - 2 : by + r - 1;
      ctx.fillStyle = wc(B.legs);
      for (k = -1; k <= 1; k += 2) { // płetwiaste stopy
        var fxx = x + k * r * 0.42, fyy = fy0 + (leg ? 0 : k * st);
        ctx.beginPath(); ctx.moveTo(fxx - r * 0.3, fyy + r * 0.12); ctx.lineTo(fxx, fyy - r * 0.18); ctx.lineTo(fxx + r * 0.3, fyy + r * 0.12); ctx.closePath(); ctx.fill();
      }
    }
    // tułów
    ellipsePath(x, by + 3, r * 0.92, r); ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = B.wingD; ctx.lineWidth = 2; ctx.stroke();
    if (!away) { ellipsePath(x + fx * 2, by + r * 0.3, r * 0.55, r * 0.58); ctx.fillStyle = wc(B.belly); ctx.fill(); }
    else { ellipsePath(x, by + 1, r * 0.72, r * 0.78); ctx.fillStyle = wing; ctx.fill(); ctx.strokeStyle = B.wingD; ctx.lineWidth = 1.2; ctx.stroke(); }
    if (leather) { // skórzany pas przez pierś
      ctx.strokeStyle = e.type === 'xbow' ? '#2f6fb0' : LEATHER_DARK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - r * 0.6, by - 2); ctx.lineTo(x + r * 0.55, by + r * 0.65); ctx.stroke();
      ctx.fillStyle = LEATHER; ctx.fillRect(x - r * 0.75, by + r * 0.55, r * 1.5, r * 0.2);
      circle(x, by + r * 0.65, 2, '#e0c070');
    } else if (plate) { // napierśnik
      ellipsePath(x + fx * 1.5, by + 4, r * 0.7, r * 0.62);
      ctx.fillStyle = met; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 2; ctx.stroke();
      circle(x - r * 0.25, by - r * 0.05, r * 0.13, 'rgba(255,255,255,0.6)');
      ctx.fillStyle = '#2f6fb0'; ctx.fillRect(x - r * 0.7, by + r * 0.45, r * 1.4, r * 0.18);
    }
    if (flyer) { // sztylet w szponach
      var da = e.mode === 'dive' || e.mode === 'wind' ? e.face : e.face + 0.9;
      var dx0 = x + fx * r * 0.2, dy0 = by + r * 0.85;
      drawBlade(dx0, dy0, da, 0, r + 9, 2.5, '#3a3f45', '#e6ebef', 0, 'small');
      circle(dx0, dy0, 2.8, wc(B.legs));
    }
    if (away) tail(); else front();
    if (plate) { // naramienniki pelikana
      for (var sd = -1; sd <= 1; sd += 2) circle(x + sd * (r - 3), by - 2, r * 0.3, metL, metD, 1.5);
    }

    // głowa
    var hr = r * 0.6, hx = x + fx * 3, hy = by - r * 0.85 + fy * 2;
    if (e.type === 'flamingo') { // długa, wygięta szyja
      hr = r * 0.5; hy = by - r * 1.45; hx = x + fx * 5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = B.wingD; ctx.lineWidth = r * 0.36 + 2.5;
      ctx.beginPath(); ctx.moveTo(x, by - r * 0.4); ctx.quadraticCurveTo(x - fx * r * 0.6, by - r * 0.9, hx, hy + hr * 0.4); ctx.stroke();
      ctx.strokeStyle = body; ctx.lineWidth = r * 0.36;
      ctx.beginPath(); ctx.moveTo(x, by - r * 0.4); ctx.quadraticCurveTo(x - fx * r * 0.6, by - r * 0.9, hx, hy + hr * 0.4); ctx.stroke();
      ctx.lineCap = 'butt';
    }
    circle(hx, hy, hr, head, B.wingD, 1.8);
    if (plate) { // hełm pelikana z niebieskim pióropuszem
      ctx.beginPath(); ctx.arc(hx, hy - 0.5, hr + 1.5, Math.PI * 1.05, Math.PI * 1.95, false); ctx.closePath();
      ctx.fillStyle = met; ctx.fill(); ctx.strokeStyle = metD; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = wc('#2f6fb0');
      ellipsePath(hx - fx * 3, hy - hr - 4, 3.5, 6); ctx.fill();
    }
    if (e.type === 'xbow') { // niebieska opaska z końcówkami z tyłu
      ctx.strokeStyle = wc(B.band); ctx.lineWidth = hr * 0.38;
      ctx.beginPath(); ctx.arc(hx, hy, hr * 0.8, Math.PI * 1.1, Math.PI * 1.9, false); ctx.stroke();
      var bkx = hx - fx * hr * 0.9, bky = hy - hr * 0.5;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(bkx, bky); ctx.lineTo(bkx - fx * 7 - 2, bky + 6 + Math.sin(e.t * 9) * 2); ctx.moveTo(bkx, bky); ctx.lineTo(bkx - fx * 8 + 2, bky + 9); ctx.stroke();
    }
    if (e.type === 'gull' || e.type === 'xbow') { // szare plamki na głowie
      circle(hx - fx * hr * 0.4, hy - hr * 0.55, hr * 0.18, wc('#d0d6dc'));
    }
    if (!away) {
      birdBeak(e.type, hx, hy, hr, fx, fy, wc(B.beak));
      birdEyes(hx, hy, hr, fx, e.type === 'pelican' ? '#f0b030' : '#ffe066');
    }
    if (e.mode === 'wind') text('!', x, hy - hr - 14, 18, '#ff4040');
    if (e.hp < e.maxhp && e.maxhp > 1) {
      var bw = r * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2, y + r + 4, bw, 4);
      ctx.fillStyle = '#ff5252'; ctx.fillRect(x - bw / 2, y + r + 4, bw * Math.max(0, e.hp) / e.maxhp, 4);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Arcymewa (boss): mewa w koronie, z włócznią zakończoną muszlą i magią wody
  // ---------------------------------------------------------------------------
  function drawShellTip(tx, ty, ang, glow) { // muszla przegrzebka jako grot włóczni
    var c = Math.cos(ang), s = Math.sin(ang), k;
    if (glow) {
      var gr = 26 + Math.sin(time * 30) * 5, g = ctx.createRadialGradient(tx + c * 8, ty + s * 8, 1, tx + c * 8, ty + s * 8, gr);
      g.addColorStop(0, 'rgba(160,220,255,0.85)'); g.addColorStop(1, 'rgba(40,140,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx + c * 8, ty + s * 8, gr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(tx - c * 3 - s * 6, ty - s * 3 + c * 6); ctx.lineTo(tx - c * 3 + s * 6, ty - s * 3 - c * 6); ctx.lineTo(tx + c * 4, ty + s * 4); ctx.closePath();
    ctx.fillStyle = '#e9a98f'; ctx.fill(); ctx.strokeStyle = '#b0634a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx, ty);
    for (k = 0; k <= 10; k++) { // falisty brzeg muszli
      var a = ang - 0.95 + k * 0.19, rr = k % 2 ? 15 : 17;
      ctx.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = glow ? '#ffe9f0' : '#f8d6c4'; ctx.fill(); ctx.strokeStyle = '#b0634a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(176,99,74,0.7)'; ctx.lineWidth = 1.2;
    for (k = -2; k <= 2; k++) { var ra = ang + k * 0.36; ctx.beginPath(); ctx.moveTo(tx + Math.cos(ra) * 2, ty + Math.sin(ra) * 2); ctx.lineTo(tx + Math.cos(ra) * 14, ty + Math.sin(ra) * 14); ctx.stroke(); }
    circle(tx + c * 6, ty + s * 6, 2.4, '#f4f8ff', '#9ab0c8', 1); // perła
  }
  function drawArchgull(e) {
    var x = e.x, y = e.y, r = e.r, fl = e.flash > 0, k;
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / 0.3;
    var flying = e.mode === 'charge', casting = e.mode === 'cast';
    shadow(x, y + r - 2, flying ? r * 0.75 : r);
    var by = y - (flying ? 12 : 0) - Math.abs(Math.sin(e.t * 5)) * 2;
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.72; // ptaki: tyłem tylko, gdy patrzą prawie prosto w górę (z boku widać oko)
    var FE = fl ? '#fff' : '#a9bccb', FE_D = '#3e5566', FE_L = fl ? '#fff' : '#eef4f8';
    var CAPE = fl ? '#fff' : '#2a6fc0', CAPE_D = '#123d70', GOLD = '#e8c14a';
    var spread = flying ? 1 : (casting ? 0.5 : (e.mode === 'thrust' ? 0.3 : 0)); // skrzydła rozkłada przy czarach i pchnięciu
    var flap = casting ? Math.sin(e.t * 12) * 0.15 : 0;

    // włócznia z morską muszlą zamiast ostrza
    var spearPose = e.mode === 'wind' || e.mode === 'thrust';
    var sang = e.face + 1.9;
    var hxs = x + Math.cos(sang) * r * 0.85, hys = by + Math.sin(sang) * r * 0.5 + 4;
    var topx = hxs + fx * r * (casting ? 0.3 : 0.12), topy = hys - r * (casting ? 2.1 : 1.55);
    var spear = function () {
      if (spearPose) { // trzymana poziomo przed sobą: cofnięta przy zamachu, wysunięta w pchnięciu
        var pull = e.mode === 'wind' ? 14 * Math.min(1, 1 - e.modeT / 0.6 + 0.4) : 0;
        var ext = e.mode === 'thrust' ? Math.sin(Math.min(1, 1 - e.modeT / 0.3) * Math.PI) * 34 : 0;
        var hx2 = x + fx * r * 0.5, hy2 = by + 4 + fy * r * 0.3;
        var tipx = hx2 + fx * (r + 34 - pull + ext), tipy = hy2 + fy * (r + 34 - pull + ext);
        drawPole(hx2 - fx * (r * 0.9 + pull - ext), hy2 - fy * (r * 0.9 + pull - ext), tipx, tipy, 3.5);
        if (e.mode === 'thrust') { // smuga pchnięcia
          ctx.strokeStyle = 'rgba(200,235,255,0.5)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hx2, hy2); ctx.lineTo(tipx + fx * 12, tipy + fy * 12); ctx.stroke(); ctx.lineCap = 'butt';
        }
        drawShellTip(tipx, tipy, e.face, false);
        circle(hx2, hy2, r * 0.16, '#f0b040', '#9a6a10', 1.5); // łapa
        return;
      }
      drawPole(hxs - fx * 3, hys + r * 0.8, topx, topy, 3.5);
      drawShellTip(topx, topy, Math.atan2(topy - hys - r * 0.8, topx - hxs + fx * 3), casting);
      circle(hxs, hys, r * 0.16, '#f0b040', '#9a6a10', 1.5); // łapa
    };

    if (away) spear();
    vultureWing(x, by, r, -1, spread, flap, FE, FE_D, FE_L);
    vultureWing(x, by, r, 1, spread, flap, FE, FE_D, FE_L);
    if (!flying) {
      var st = Math.sin(e.t * 8) * 2;
      ctx.fillStyle = '#f0b040';
      for (k = -1; k <= 1; k += 2) {
        var fxx = x + k * r * 0.35, fyy = by + r - 1 + k * st;
        ctx.beginPath(); ctx.moveTo(fxx - r * 0.25, fyy + r * 0.1); ctx.lineTo(fxx, fyy - r * 0.15); ctx.lineTo(fxx + r * 0.25, fyy + r * 0.1); ctx.closePath(); ctx.fill();
      }
    }
    // biały tułów i królewski płaszcz w fale
    circle(x, by + 3, r * 0.82, fl ? '#fff' : '#f7f9fa', FE_D, 2.5);
    ellipsePath(x, by + r * 0.38, r * 0.78, r * 0.52);
    ctx.fillStyle = CAPE; ctx.fill(); ctx.strokeStyle = CAPE_D; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, by + r * 0.38, r * 0.68, Math.PI * 1.08, Math.PI * 1.92, false); ctx.stroke();
    if (!away) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
      for (k = 0; k < 3; k++) { // fale na płaszczu
        var wx = x + (k - 1) * r * 0.42, wy = by + r * 0.55 + (k % 2) * 5;
        ctx.beginPath(); ctx.moveTo(wx - 6, wy); ctx.quadraticCurveTo(wx - 3, wy - 5, wx, wy); ctx.quadraticCurveTo(wx + 3, wy + 5, wx + 6, wy); ctx.stroke();
      }
    }
    // głowa, korona
    var hx = x + fx * 5, hy = by - r * 0.72 + fy * 2, hr = r * 0.38;
    circle(hx, hy, hr, fl ? '#fff' : '#ffffff', FE_D, 2);
    circle(hx - fx * hr * 0.4, hy - hr * 0.5, hr * 0.2, '#dfe6ec');
    if (!away) {
      birdBeak('gull', hx, hy, hr, fx, fy, '#f2c230');
      birdEyes(hx, hy, hr, fx, '#ffe066');
    }
    var cy = hy - hr - 1, cw = hr * 0.75;
    ctx.fillStyle = '#f7c948'; ctx.strokeStyle = '#9a7c06'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx - cw, cy + 4); ctx.lineTo(hx - cw, cy - 10); ctx.lineTo(hx - cw / 2, cy - 3); ctx.lineTo(hx, cy - 15);
    ctx.lineTo(hx + cw / 2, cy - 3); ctx.lineTo(hx + cw, cy - 10); ctx.lineTo(hx + cw, cy + 4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    circle(hx, cy - 1, 3, '#3fa9f5', '#0d4f8a', 1);
    if (!away) spear();
    if (e.mode === 'wind' || casting) text('!', x, hy - hr - 34, 24, '#ff4040');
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
    var fx = Math.cos(e.face), fy = Math.sin(e.face), away = fy < -0.72; // ptaki: tyłem tylko, gdy patrzą prawie prosto w górę (z boku widać oko)
    var FE = fl ? '#fff' : '#3b2a22', FE_D = '#160e09', FE_L = fl ? '#fff' : '#5e4537';
    var ROBE = fl ? '#fff' : '#5b2a86', ROBE_D = '#2a1040', GOLD = '#e8c14a';
    var clawing = e.mode === 'claw', swept = e.mode === 'clawEnd'; // z bliska: skrzydła w górę, potem zamach dookoła
    if (clawing) x += rand(-1.5, 1.5);
    var spread = (e.mode === 'wind' || flying || clawing || swept) ? (swept ? 1.25 : 1) : (casting ? 0.35 : 0);
    var flap = flying ? Math.sin(e.t * 18) * 0.35 : (e.mode === 'wind' ? Math.sin(e.t * 10) * 0.15 : (clawing ? -0.3 - 0.2 * (1 - e.modeT / 0.45) : (swept ? 0.45 * (e.modeT / 0.3) : 0)));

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
        var vside = Math.abs(fx) > 0.7;
        if (vside && k === (fx > 0 ? -1 : 1)) continue;
        var ex = vside ? hx + fx * hr * 0.36 : hx + ox + k * hr * 0.42, ey = hy - hr * (vside ? 0.3 : 0.2);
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

  // ---------------------------------------------------------------------------
  // Królik Archibald (czarodziej: kostur i kule ognia) i Wiewiór Piotrek (toporek i mocny łuk)
  // ---------------------------------------------------------------------------
  function rabbitEars(hx, hy, h, away, p) {
    var flop = Math.sin(time * 3 + p.slot) * 0.08;
    for (var sd = -1; sd <= 1; sd += 2) {
      ctx.save(); ctx.translate(hx + sd * 4.5, hy - 8); ctx.rotate(sd * (0.22 + (sd > 0 ? 0.35 : 0)) + flop); // jedno ucho klapnięte
      ellipsePath(0, -9, 3.8, 10); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.6; ctx.stroke();
      if (!away) { ellipsePath(0, -9, 2, 7.5); ctx.fillStyle = '#f5b5c5'; ctx.fill(); }
      ctx.restore();
    }
  }
  function drawWizardStaff(p, x, by, ang, r, glow) {
    var c = Math.cos(ang), s = Math.sin(ang), tx = x + c * (r + 16), ty = by + s * (r + 16) - 8;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(x - c * 6, by - s * 6 + 8); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - c * 6, by - s * 6 + 8); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.lineCap = 'butt';
    var gl = 0.5 + 0.3 * Math.sin(time * 8) + glow;
    var OC = ORB[p.hero.elem] || ORB.fire;
    circle(tx, ty, 9 + glow * 5, 'rgba(' + OC[2] + ',' + Math.min(0.55, gl * 0.35) + ')');
    circle(tx, ty, 5, OC[0], OC[1], 1.4);
    circle(tx - 1.2, ty - 1.2, 1.5, '#fff6c0');
  }
  function rabbitParts(p, h, x, by, fx, fy, away, r) {
    var tail = function () { circle(x - fx * r * 0.9, by + 6 - fy * r * 0.4, 4.5, '#ffffff', '#cfc6bd', 1.2); };
    var body = function () {
      var step = Math.sin(p.walk) * 2.5;
      ellipsePath(x - 6, by + r - 1 + step, 5, 3); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.3; ctx.stroke();
      ellipsePath(x + 6, by + r - 1 - step, 5, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); // szata czarodzieja w kolorze gracza
      ctx.moveTo(x - r * 0.55, by - 7); ctx.lineTo(x + r * 0.55, by - 7); ctx.lineTo(x + r + 1, by + r - 1); ctx.lineTo(x - r - 1, by + r - 1); ctx.closePath();
      ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f7c948'; ctx.fillRect(x - r * 0.8, by + 3, r * 1.6, 2.5); // złoty pas
      if (!away) { circle(x - 4, by + 10, 1.6, '#f7c948'); circle(x + 5, by - 1, 1.3, '#f7c948'); }
    };
    var head = function () {
      var hx = x + fx * 3, hy = by - 11 + fy * 2, hr = 10;
      rabbitEars(hx, hy, h, away, p);
      circle(hx, hy, hr, h.fur, h.dark, 2);
      ctx.beginPath(); // spiczasty kapelusz czarodzieja
      ctx.moveTo(hx - hr - 3, hy - 5); ctx.lineTo(hx + 6 - fx * 4, hy - hr - 20); ctx.lineTo(hx + hr + 3, hy - 5); ctx.closePath();
      ctx.fillStyle = '#3b3f9a'; ctx.fill(); ctx.strokeStyle = '#1c1f5a'; ctx.lineWidth = 1.6; ctx.stroke();
      ellipsePath(hx, hy - 5, hr + 5, 3.5); ctx.fillStyle = '#2e3180'; ctx.fill(); ctx.stroke();
      circle(hx + 1 - fx * 2, hy - hr - 6, 1.8, '#ffe066'); circle(hx - 3, hy - 9, 1.3, '#ffe066');
      if (away) return;
      var ox = fx * 4, oy = fy * 2 + 2;
      ellipsePath(hx + ox, hy + oy + 3, 5.5, 4); ctx.fillStyle = h.light; ctx.fill();
      for (var sd = -1; sd <= 1; sd += 2) { circle(hx + ox + sd * 4, hy + oy - 1, 2.6, '#2a1a3a'); circle(hx + ox + sd * 4 - 0.8, hy + oy - 2, 0.9, '#fff'); }
      circle(hx + ox, hy + oy + 1.5, 1.6, '#f37a9a');
      ctx.fillStyle = '#fff'; ctx.fillRect(hx + ox - 1.6, hy + oy + 3.5, 3.2, 2.6); // ząbki
      ctx.strokeStyle = 'rgba(80,60,60,0.7)'; ctx.lineWidth = 1; // wąsy i siwa bródka mędrca
      ctx.beginPath(); ctx.moveTo(hx + ox - 3, hy + oy + 3); ctx.lineTo(hx + ox - 12, hy + oy + 1); ctx.moveTo(hx + ox + 3, hy + oy + 3); ctx.lineTo(hx + ox + 12, hy + oy + 1); ctx.stroke();
      ctx.fillStyle = '#eeeeee'; ctx.beginPath(); ctx.moveTo(hx + ox - 3, hy + oy + 6); ctx.lineTo(hx + ox, hy + oy + 13); ctx.lineTo(hx + ox + 3, hy + oy + 6); ctx.closePath(); ctx.fill();
    };
    return { tail: tail, body: body, head: head };
  }
  function drawHatchet(x, by, ang, from, len) { // mały toporek; ostrze po stronie rosnącego kąta (tam idzie cięcie)
    var c = Math.cos(ang), s = Math.sin(ang), hx = x + c * from, hy = by + s * from, tx = x + c * len, ty = by + s * len;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 6; // obuch: mały, tępy, z tyłu trzonka
    ctx.beginPath(); ctx.moveTo(tx - c * 5 + s * 3.5, ty - s * 5 - c * 3.5); ctx.lineTo(tx - c * 5, ty - s * 5); ctx.stroke();
    axeBlade(tx - c * 9, ty - s * 9, tx - c * 1, ty - s * 1, -s, c, 11);
  }
  function squirrelParts(p, h, x, by, fx, fy, away, r) {
    var tail = function () { // wielki puszysty ogon w kształcie S
      var sw = Math.sin(time * 4 + p.slot) * 3 + Math.sin(p.walk) * 2;
      var tx = x - fx * (r + 4), ty = by + 2 - fy * 4;
      ctx.beginPath(); ctx.moveTo(tx, ty + 8);
      ctx.bezierCurveTo(tx - fx * 16 + sw, ty + 4, tx - fx * 22 + sw, ty - 26, tx - fx * 6 + sw, ty - 30);
      ctx.bezierCurveTo(tx + fx * 4 + sw, ty - 32, tx + fx * 8 + sw, ty - 18, tx - fx * 2 + sw, ty - 14);
      ctx.lineCap = 'round'; ctx.strokeStyle = h.dark; ctx.lineWidth = 13; ctx.stroke();
      ctx.strokeStyle = h.fur; ctx.lineWidth = 9.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,170,0.45)'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineCap = 'butt';
    };
    var body = function () {
      var step = Math.sin(p.walk) * 2.5;
      ellipsePath(x - 5, by + r - 1 + step, 4, 3); ctx.fillStyle = h.dark; ctx.fill();
      ellipsePath(x + 5, by + r - 1 - step, 4, 3); ctx.fill();
      circle(x, by + 3, r - 1, '#7a4a22', '#2e1a08', 2); // skórzana kamizelka
      ctx.fillStyle = h.light; ellipsePath(x + fx * 2, by + 5, r * 0.45, r * 0.6); ctx.fill(); // jasny brzuszek
      ctx.fillStyle = p.col.main; ctx.fillRect(x - r + 3, by + 6, 2 * r - 6, 3); // pas w kolorze gracza
      ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + r * 0.6, by - 6); ctx.lineTo(x - r * 0.6, by + r * 0.6); ctx.stroke(); // pas kołczanu
      if (!away) return;
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x + 2, by - 10, 6, 15); // kołczan na plecach
      for (var k = 0; k < 3; k++) { ctx.fillStyle = '#e05a3a'; ctx.fillRect(x + 2 + k * 2, by - 14, 1.8, 4); }
    };
    var head = function () {
      var hx = x + fx * 3, hy = by - 10 + fy * 2, hr = 10, sd;
      for (sd = -1; sd <= 1; sd += 2) { // spiczaste uszy z pędzelkami
        ctx.beginPath(); ctx.moveTo(hx + sd * 3, hy - 7); ctx.lineTo(hx + sd * 8, hy - 19); ctx.lineTo(hx + sd * 10, hy - 5); ctx.closePath();
        ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.strokeStyle = h.dark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + sd * 8, hy - 19); ctx.lineTo(hx + sd * 9, hy - 23); ctx.stroke();
      }
      circle(hx, hy, hr, h.fur, h.dark, 2);
      ctx.strokeStyle = p.col.main; ctx.lineWidth = 3; // opaska
      ctx.beginPath(); ctx.arc(hx, hy + 1, hr - 1, Math.PI * 1.15, Math.PI * 1.85, false); ctx.stroke();
      if (away) return;
      var ox = fx * 4, oy = fy * 2 + 2;
      ctx.beginPath(); ctx.moveTo(hx + ox * 0.5 - 9.6, hy + 0.5); // gęsta broda od ucha do ucha
      ctx.quadraticCurveTo(hx + ox - 11, hy + oy + 9, hx + ox - 5.5, hy + oy + 12); ctx.lineTo(hx + ox - 3.4, hy + oy + 10.8); ctx.lineTo(hx + ox, hy + oy + 16); ctx.lineTo(hx + ox + 3.4, hy + oy + 10.8); ctx.lineTo(hx + ox + 5.5, hy + oy + 12);
      ctx.quadraticCurveTo(hx + ox + 11, hy + oy + 9, hx + ox * 0.5 + 9.6, hy + 0.5); ctx.quadraticCurveTo(hx + ox, hy + oy + 4, hx + ox * 0.5 - 9.6, hy + 0.5); ctx.closePath(); ctx.fillStyle = '#5a2a0c'; ctx.fill(); ctx.strokeStyle = '#351604'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = '#8a4a1c'; ctx.lineWidth = 1.1; for (sd = -1; sd <= 1; sd++) { ctx.beginPath(); ctx.moveTo(hx + ox + sd * 4.5, hy + oy + 6.5); ctx.lineTo(hx + ox + sd * 3, hy + oy + 11); ctx.stroke(); }
      ellipsePath(hx + ox, hy + oy + 2.4, 5.6, 3.6); ctx.fillStyle = h.light; ctx.fill(); // pucołowate policzki
      for (sd = -1; sd <= 1; sd += 2) { circle(hx + ox + sd * 4.2, hy + oy - 1.5, 2.8, '#141418'); circle(hx + ox + sd * 4.2 - 0.8, hy + oy - 2.5, 0.9, '#fff'); }
      circle(hx + ox, hy + oy + 1.2, 1.8, '#3a2412');
      ctx.fillStyle = '#fff'; ctx.fillRect(hx + ox - 1.5, hy + oy + 3.5, 3, 2.4);
    };
    return { tail: tail, body: body, head: head, tailTop: true };
  }

  // ---------------------------------------------------------------------------
  // Maltańczyk Ferbi (halabarda)
  // ---------------------------------------------------------------------------
  // Halabarda ma stałą długość: przy ciosie drzewce wysuwa się do przodu w łapkach.
  // Ostrze jest po stronie rosnącego kąta, czyli tam, dokąd idzie cięcie.
  function drawHeroHalberd(A, ang, tip) {
    var x = A.x, y = A.y, r = A.p.r, c = Math.cos(ang), s = Math.sin(ang);
    var len = tip - 15, back = tip - 84;
    var h1 = [x + c * r * 1.35, y + s * r * 1.35], h2 = [x + c * r * 0.45, y + s * r * 0.45];
    drawTwoArms(A, h1, h2);
    drawPole(x + c * back, y + s * back, x + c * len, y + s * len, 3);
    function at(d, n) { return [x + c * d - s * n, y + s * d + c * n]; }
    function poly(pts, fill) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.2; ctx.stroke();
    }
    poly([at(tip, 0), at(len - 1, 3.2), at(len - 1, -3.2)], '#e6ecf1'); // szpic
    poly([at(len - 12, -1), at(len - 9, -10), at(len - 5, -1)], '#aeb6bd'); // hak z tyłu
    var a = at(len - 17, 1), b = at(len - 1, 1);
    axeBlade(a[0], a[1], b[0], b[1], -s, c, 13);
    var k0 = at(len - 20, 0), k1 = at(len - 24, 6); // wstążka w kolorze gracza
    ctx.strokeStyle = A.p.col.main; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(k0[0], k0[1]); ctx.lineTo(k1[0], k1[1] + 3); ctx.stroke(); ctx.lineCap = 'butt';
    drawPaw(A, h1[0], h1[1]); drawPaw(A, h2[0], h2[1]);
  }
  function malteseEar(hx, hy, sd, h, sway) { // długie, opadające ucho z jedwabistej sierści
    ctx.beginPath(); ctx.moveTo(hx + sd * 5, hy - 8);
    ctx.quadraticCurveTo(hx + sd * 16, hy - 6, hx + sd * 14 + sway, hy + 11);
    ctx.quadraticCurveTo(hx + sd * 9 + sway, hy + 12, hx + sd * 7, hy + 3);
    ctx.closePath(); ctx.fillStyle = '#efe6d6'; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + sd * 10, hy - 3); ctx.lineTo(hx + sd * 11.5 + sway, hy + 8); ctx.stroke();
  }
  function malteseParts(p, h, x, by, fx, fy, away, r) {
    var tail = function () { // puszysty ogonek zawinięty na grzbiet
      var sw = Math.sin(time * 9 + p.slot) * 2.5, tx = x - fx * (r - 1), ty = by + 3 - fy * 4;
      ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty + 4); ctx.quadraticCurveTo(tx - fx * 11 + sw, ty - 1, tx - fx * 6 + sw, ty - 10);
      ctx.strokeStyle = h.dark; ctx.lineWidth = 9.5; ctx.stroke(); ctx.strokeStyle = h.fur; ctx.lineWidth = 6.5; ctx.stroke(); ctx.lineCap = 'butt';
    };
    var body = function () {
      var step = Math.sin(p.walk) * 2.5, i;
      ellipsePath(x - 6, by + r - 1 + step, 4.5, 3); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.4; ctx.stroke();
      ellipsePath(x + 6, by + r - 1 - step, 4.5, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); // długa sierść wystaje spod zbroi
      ctx.moveTo(x - r, by + 3);
      for (i = 0; i <= 6; i++) { ctx.lineTo(x - r + i * r / 3, by + r + 1); if (i < 6) ctx.lineTo(x - r + (i + 0.5) * r / 3, by + r - 3); }
      ctx.lineTo(x + r, by + 3); ctx.closePath(); ctx.fillStyle = h.fur; ctx.fill(); ctx.stroke();
      circle(x, by + 2, r - 1.5, STEEL, STEEL_DARK, 2.2);
      ctx.fillStyle = p.col.main; ctx.fillRect(x - 6, by - 6, 12, 17); // tunika w kolorze gracza
      ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.3; ctx.strokeRect(x - 6, by - 6, 12, 17);
      if (!away) { // biały krzyż maltański
        ctx.fillStyle = '#fff';
        for (i = 0; i < 4; i++) {
          var a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), cy = by + 5;
          ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + c * 5 - s * 2.6, cy + s * 5 + c * 2.6); ctx.lineTo(x + c * 3.6, cy + s * 3.6); ctx.lineTo(x + c * 5 + s * 2.6, cy + s * 5 - c * 2.6); ctx.closePath(); ctx.fill();
        }
      }
      circle(x - r + 2, by - 1, 4.8, '#dde4ea', STEEL_DARK, 1.5);
      circle(x + r - 2, by - 1, 4.8, '#dde4ea', STEEL_DARK, 1.5);
    };
    var head = function () {
      var hx = x + fx * 3, hy = by - 11 + fy * 2, hr = 10.5, sd, sway = Math.sin(time * 3 + p.walk) * 0.8;
      ellipsePath(hx, hy - hr - 4, 3.6, 5.5); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke(); // kitka
      circle(hx, hy, hr, h.fur, h.dark, 2);
      malteseEar(hx, hy, -1, h, sway); malteseEar(hx, hy, 1, h, sway);
      for (sd = -1; sd <= 1; sd += 2) { // kokardka w kolorze gracza
        ctx.beginPath(); ctx.moveTo(hx, hy - hr); ctx.lineTo(hx + sd * 7, hy - hr - 4); ctx.lineTo(hx + sd * 7, hy - hr + 3); ctx.closePath();
        ctx.fillStyle = p.col.main; ctx.fill(); ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.2; ctx.stroke();
      }
      circle(hx, hy - hr, 2, p.col.light, p.col.dark, 1);
      if (away) return;
      var ox = fx * 4, oy = fy * 2 + 2;
      circle(hx + ox - 3, hy + oy + 4, 4, '#ffffff'); circle(hx + ox + 3, hy + oy + 4, 4, '#ffffff'); // puszysty pyszczek
      ctx.strokeStyle = '#b9ae9e'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(hx + ox - 3, hy + oy + 4, 4, 0.2, 2.4, false); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx + ox + 3, hy + oy + 4, 4, 0.7, 2.9, false); ctx.stroke();
      for (sd = -1; sd <= 1; sd += 2) { circle(hx + ox + sd * 4.2, hy + oy - 1.8, 2.5, '#17120f'); circle(hx + ox + sd * 4.2 - 0.8, hy + oy - 2.7, 0.9, '#fff'); }
      ellipsePath(hx + ox, hy + oy + 1.8, 2.5, 1.9); ctx.fillStyle = '#17120f'; ctx.fill();
      ellipsePath(hx + ox, hy + oy + 7.5, 1.7, 2.2); ctx.fillStyle = '#f37a9a'; ctx.fill(); // język
    };
    return { tail: tail, body: body, head: head, tailTop: true };
  }

  // ---------------------------------------------------------------------------
  // Skunks Dawid (maczuga, śmierdzące bomby, fryzura "brokuł" z wygolonymi bokami)
  // ---------------------------------------------------------------------------
  var CURLS = [[-10, 1, 4.2], [10, 1, 4.2], [-8, -4, 4.8], [8, -4, 4.8], [-4, -8.5, 5], [4, -8.5, 5], [0, -3, 5.4], [-5, 1.5, 4.6], [5, 1.5, 4.6], [0, 2.5, 4.4]];
  function broccoli(x, y, s) { // wielka kępa loczków
    var k, c;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    for (k = 0; k < CURLS.length; k++) circle(CURLS[k][0], CURLS[k][1], CURLS[k][2] + 1.3, '#2c180a');
    for (k = 0; k < CURLS.length; k++) { c = CURLS[k]; circle(c[0], c[1], c[2], k % 2 ? '#8a5528' : '#774620'); }
    ctx.lineCap = 'round'; ctx.lineWidth = 1.3;
    for (k = 0; k < CURLS.length; k++) { // zakręcone kosmyki
      c = CURLS[k]; ctx.strokeStyle = k % 2 ? '#c48a4e' : '#4d2b10';
      ctx.beginPath(); ctx.arc(c[0] - 0.3, c[1] - 0.3, c[2] * 0.55, k * 1.3, k * 1.3 + 4.4, false); ctx.stroke();
    }
    ctx.lineCap = 'butt'; ctx.restore();
  }
  function skunkParts(p, h, x, by, fx, fy, away, r) {
    var tail = function () { // wielka czarna kita z białym pasem
      var sw = Math.sin(time * 3.5 + p.slot) * 3 + Math.sin(p.walk) * 2, sd = fx > 0 ? -1 : 1, tx = x + sd * (r + 1), ty = by + 7;
      function plume(col, w) { ctx.beginPath(); ctx.moveTo(tx - sd * 4, ty); ctx.bezierCurveTo(tx + sd * 14, ty + 3, tx + sd * 17 + sw, ty - 18, tx + sd * 8 + sw, ty - 32); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
      ctx.lineCap = 'round'; plume(h.dark, 19); plume(h.fur, 15.5); plume(h.light, 6.5); ctx.lineCap = 'butt';
      circle(tx + sd * 8 + sw, ty - 34, 5, h.light, h.dark, 1.4);
    };
    var body = function () {
      var step = Math.sin(p.walk) * 2.5, sd;
      for (sd = -1; sd <= 1; sd += 2) { ellipsePath(x + sd * 5.5, by + r - 1 - sd * step, 5, 3.2); ctx.fillStyle = '#e8e8ec'; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke(); } // białe adidasy
      circle(x, by + 3, r - 1, p.col.main, p.col.dark, 2.2); // bluza z kapturem w kolorze gracza
      ctx.strokeStyle = p.col.dark; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - r + 3, by + 11); ctx.lineTo(x + r - 3, by + 11); ctx.stroke();
      ellipsePath(x, by - 6, r * 0.72, 4.4); ctx.fillStyle = p.col.light; ctx.fill(); ctx.stroke();
      if (away) return;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 3 + fx, by - 3); ctx.lineTo(x - 3.5 + fx, by + 4); ctx.moveTo(x + 3 + fx, by - 3); ctx.lineTo(x + 3.5 + fx, by + 4); ctx.stroke(); // sznurki
      ctx.beginPath(); ctx.moveTo(x - 6 + fx, by + 11); ctx.lineTo(x - 4 + fx, by + 6); ctx.lineTo(x + 4 + fx, by + 6); ctx.lineTo(x + 6 + fx, by + 11); ctx.closePath(); ctx.fillStyle = p.col.dark; ctx.fill(); // kieszeń
    };
    var head = function () {
      var hx = x + fx * 3, hy = by - 11 + fy * 2, hr = 10.5, sd, k;
      for (sd = -1; sd <= 1; sd += 2) { circle(hx + sd * 10, hy - 2, 3.8, h.fur, h.dark, 1.5); if (!away) circle(hx + sd * 10, hy - 2, 1.8, '#c98a94'); }
      circle(hx, hy, hr, h.fur, h.dark, 2);
      for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 3; k++) { // wygolone boki: im niżej, tym krótsze włosy
        ctx.strokeStyle = 'rgba(138,88,46,' + (0.85 - k * 0.28) + ')'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(hx + sd * 9.2, hy - 6 + k * 2.4); ctx.lineTo(hx + sd * (away ? 1 : 6), hy - 6 + k * 2.4); ctx.stroke();
      }
      if (away) { ctx.fillStyle = h.light; ctx.fillRect(hx - 2.5, hy, 5, hr - 1); broccoli(hx, hy - 9, 1.05); return; }
      var ox = fx * 4, oy = fy * 2 + 2;
      ctx.beginPath(); ctx.moveTo(hx + ox * 0.5 - 2.6, hy - 7); ctx.lineTo(hx + ox * 0.5 + 2.6, hy - 7); ctx.lineTo(hx + ox + 1.6, hy + oy + 2); ctx.lineTo(hx + ox - 1.6, hy + oy + 2); ctx.closePath(); ctx.fillStyle = h.light; ctx.fill(); // biały pas na czole
      ellipsePath(hx + ox, hy + oy + 4, 5.4, 3.6); ctx.fillStyle = h.light; ctx.fill();
      for (sd = -1; sd <= 1; sd += 2) { circle(hx + ox + sd * 4.6, hy + oy - 1.4, 2.9, '#ffffff'); circle(hx + ox * 1.1 + sd * 4.5, hy + oy - 1.1, 1.7, '#17120f'); }
      ellipsePath(hx + ox, hy + oy + 2, 2.3, 1.7); ctx.fillStyle = '#e88a9a'; ctx.fill();
      ctx.strokeStyle = '#17120f'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(hx + ox + 0.8, hy + oy + 3.8, 2.4, 0.3, 2.4, false); ctx.stroke(); // uśmieszek
      broccoli(hx + ox * 0.25, hy - 10, 1.05);
    };
    return { tail: tail, body: body, head: head, tailTop: true };
  }

  // ---------------------------------------------------------------------------
  // Nowi bohaterowie z karczm: Kurka Dorotka, Wilczur Jurek, Czapla Ela, Kret Michał, Biała Puma Ala, Ocelot Darek
  // ---------------------------------------------------------------------------
  function blot(x, y, rx, ry, col, line, w) { ellipsePath(x, y, rx, ry); if (col) { ctx.fillStyle = col; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = w || 1.5; ctx.stroke(); } }
  function shape(pts, col, line, w) { ctx.beginPath(); for (var i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); if (col) { ctx.fillStyle = col; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = w || 1.5; ctx.stroke(); } }
  function feet(p, x, by, r, gap, col, dark) { var st = Math.sin(p.walk) * 2.5, sd; for (sd = -1; sd <= 1; sd += 2) blot(x + sd * gap, by + r - 1 - sd * st, 5, 3.2, col, dark, 1.5); }
  function eyes(x, y, gap, col, size) { for (var sd = -1; sd <= 1; sd += 2) { blot(x + sd * gap, y, size || 2.2, (size || 2.2) * 1.15, col); circle(x + sd * gap - 0.7, y - 0.9, 0.9, '#fff'); } }
  function henParts(p, h, x, by, fx, fy, away, r) {
    return {
      tail: function () { for (var i = -1; i <= 1; i++) { ctx.save(); ctx.translate(x - fx * (r - 2), by + 2); ctx.rotate(-fx * 0.7 + i * 0.4 + (fx ? 0 : i * 0.2)); blot(0, -13, 4.5, 10, i ? h.fur : '#e8c48e', h.dark, 1.5); ctx.restore(); } },
      body: function () {
        feet(p, x, by, r, 5, '#f0962a', '#9a5410');
        blot(x, by + 3, r, r - 1, h.fur, h.dark, 2);
        for (var sd = -1; sd <= 1; sd += 2) { blot(x + sd * (r - 2), by + 4, 5, 8, '#f1dcb8', h.dark, 1.5); }
        shape([x - 8, by - 3, x + 8, by - 3, x + 11, by + r - 1, x - 11, by + r - 1], p.col.main, p.col.dark, 1.6); // fartuszek w kolorze gracza
        if (!away) { ctx.fillStyle = '#fff'; for (sd = -1; sd <= 1; sd++) circle(x + sd * 6, by + 8 + (sd ? 0 : -4), 1.5, '#fff'); }
        blot(x, by - 4, r * 0.75, 3.8, p.col.light, p.col.dark, 1.3); // chusta
      },
      head: function () {
        var hx = x + fx * 3, hy = by - 13 + fy * 2, i;
        for (i = -1; i <= 1; i++) circle(hx + i * 4, hy - 10 - (i ? 0 : 2.5), 3.8, '#e03a34', '#8a1a18', 1.3); // grzebień
        circle(hx, hy, 9.5, h.fur, h.dark, 2);
        if (away) return;
        var ox = fx * 5, oy = fy * 2 + 1;
        blot(hx + ox, hy + oy + 8, 2.4, 3.6, '#e03a34', '#8a1a18', 1); shape([hx + ox - 4, hy + oy + 1.5, hx + ox + 4, hy + oy + 1.5, hx + ox + fx * 5, hy + oy + 7], '#f5a623', '#9a5410', 1.3);
        eyes(hx + ox * 0.8, hy + oy - 1.5, 4.4, '#1d1410'); for (i = -1; i <= 1; i += 2) lash(hx + ox * 0.8 + i * 5.4, hy + oy - 1.4, i); blot(hx - 7 + ox * 0.5, hy + oy + 3, 2, 1.3, 'rgba(240,120,110,0.5)'); blot(hx + 7 + ox * 0.5, hy + oy + 3, 2, 1.3, 'rgba(240,120,110,0.5)');
      }
    };
  }
  function shepherdParts(p, h, x, by, fx, fy, away, r) { // wilczur: szczupły, czarny czaprak, skórzana kamizelka z pasem
    return {
      tail: function () { var sw = Math.sin(time * 5) * 4, tx = x - fx * (r - 6); ctx.lineCap = 'round'; [[h.dark, 10], [h.fur, 6.5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(tx, by + 7); ctx.quadraticCurveTo(tx - fx * 15, by + 10, tx - fx * 16 + sw, by - 6); ctx.stroke(); }); ctx.lineCap = 'butt'; },
      body: function () {
        var w = r * 0.68, sd;
        feet(p, x, by, r, 6, '#5a3a20', '#2a180a');
        shape([x - w * 0.8, by + 5, x + w * 0.8, by + 5, x + w * 0.85, by + r - 2, x + 1.5, by + r - 2, x, by + r - 6, x - 1.5, by + r - 2, x - w * 0.85, by + r - 2], '#6a5038', '#3a2818', 1.5); // spodnie
        shape([x - w - 1, by - 11, x + w + 1, by - 11, x + w * 0.8, by + 7, x - w * 0.8, by + 7], p.col.main, p.col.dark, 2); // koszula w kolorze gracza, wąska w pasie
        if (away) shape([x - w, by - 11, x + w, by - 11, x + w * 0.78, by + 5, x - w * 0.78, by + 5], '#7a4c26', '#3e240e', 1.6);
        else {
          shape([x + fx * 2 - 4.5, by - 11, x + fx * 2 + 4.5, by - 11, x + fx * 2, by - 2], h.light, h.dark, 1.2); // jasne futro pod szyją
          for (sd = -1; sd <= 1; sd += 2) shape([x + sd * 5, by - 11, x + sd * (w + 2), by - 10, x + sd * w * 0.85, by + 6, x + sd * 4, by + 6], '#7a4c26', '#3e240e', 1.5); // skórzana kamizelka
        }
        ctx.fillStyle = '#3e240e'; ctx.fillRect(x - w * 0.84, by + 4.5, w * 1.68, 3.6); if (!away) { ctx.fillStyle = '#f2c230'; ctx.fillRect(x + fx * 2 - 3, by + 4, 6, 4.6); }
      },
      head: function () {
        var hx = x + fx * 4, hy = by - 18 + fy * 2, sd, ox = fx * 5, oy = fy * 2 + 2;
        for (sd = -1; sd <= 1; sd += 2) { shape([hx + sd * 3, hy - 7, hx + sd * 11, hy - 23, hx + sd * 13, hy - 3], h.dark, '#24140a', 1.6); if (!away) shape([hx + sd * 6, hy - 8, hx + sd * 10.4, hy - 18, hx + sd * 11, hy - 6], '#d09a78'); }
        circle(hx, hy, 13, h.fur, h.dark, 2.2);
        if (away) { blot(hx, hy - 2, 9, 9, h.dark); return; }
        blot(hx, hy - 8.5, 8, 4, h.dark); blot(hx + ox, hy + oy + 5, 8.2, 6, '#3a2618'); blot(hx + ox, hy + oy + 7.4, 6, 3.4, h.light); // czarna maska i pysk
        blot(hx + ox * 1.1, hy + oy + 1.8, 3.4, 2.4, '#120c08'); eyes(hx + ox * 0.8, hy + oy - 3, 5.4, '#2a160a'); for (sd = -1; sd <= 1; sd += 2) blot(hx + ox * 0.8 + sd * 5.5, hy + oy - 7.5, 2.2, 1.4, '#e8c48e');
        ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(hx + ox, hy + oy + 5.4, 3.6, 0.4, Math.PI - 0.4, false); ctx.stroke(); // uśmiech
      }
    };
  }
  function heronParts(p, h, x, by, fx, fy, away, r) { // czapla: długie nogi, długa szyja i dziób
    var sway = Math.sin(time * 2 + p.walk) * 1.2;
    return {
      tail: function () { shape([x - fx * 6 - 5, by - 2, x - fx * 6 + 5, by - 2, x - fx * 17, by + 9], h.dark, '#2b3743', 1.4); },
      body: function () {
        var st = Math.sin(p.walk) * 3, sd;
        for (sd = -1; sd <= 1; sd += 2) { ctx.strokeStyle = '#a8742a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + sd * 4, by + 5); ctx.lineTo(x + sd * 4.5, by + r - sd * st); ctx.stroke(); blot(x + sd * 5 + fx * 2, by + r - sd * st, 4.6, 2.2, '#e0a23a', '#8a5a18', 1.2); }
        blot(x, by - 3, r - 1, r - 2, h.fur, h.dark, 2);
        for (sd = -1; sd <= 1; sd += 2) blot(x + sd * (r - 3), by - 1, 4.6, 9, h.dark, '#2b3743', 1.3);
        shape([x - 9, by - 12, x + 9, by - 12, x + 7, by + 5, x, by + 9, x - 7, by + 5], p.col.main, p.col.dark, 1.6); // tunika muszkieterki
        if (!away) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, by - 9); ctx.lineTo(x, by + 3); ctx.moveTo(x - 4, by - 5); ctx.lineTo(x + 4, by - 5); ctx.stroke(); }
      },
      head: function () {
        var hx = x + fx * 6 + sway, hy = by - 33 + fy * 2, nx = x - fx * 5;
        ctx.lineCap = 'round'; [[h.dark, 9.5], [h.light, 6.5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(x, by - 9); ctx.bezierCurveTo(nx - fx * 6, by - 19, hx + fx * 5, by - 21, hx, hy + 4); ctx.stroke(); });
        blot(x, by - 11, 8, 3.4, '#fff', '#9aa6b2', 1.2); // kryza
        ctx.strokeStyle = '#26323e'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(hx - fx * 3, hy - 4); ctx.quadraticCurveTo(hx - fx * 12, hy - 7, hx - fx * 17 - (fx ? 0 : 9), hy + 1 + sway); ctx.stroke(); ctx.lineCap = 'butt'; // czub
        if (!away) { var bx = hx + fx * 23, bb = hy + 3 + fy * 9 + (Math.abs(fx) < 0.4 ? 5 : 0); shape([hx + fx * 4 - 3.4, hy + 1, hx + fx * 4 + 3.4, hy + 1 - Math.abs(fx) * 3, bx, bb], '#f0b030', '#8a5a18', 1.4); }
        circle(hx, hy, 7.8, h.light, h.dark, 1.8); blot(hx - fx * 1.5, hy - 4.5, 6.4, 3.2, '#26323e');
        if (away) return;
        if (Math.abs(fx) < 0.4) shape([hx - 2.8, hy + 2, hx + 2.8, hy + 2, hx + fx * 6, hy + 15], '#f0b030', '#8a5a18', 1.3);
        eyes(hx + fx * 2.5, hy, 3.4, '#1d2024', 1.9); for (var i = -1; i <= 1; i += 2) lash(hx + fx * 2.5 + i * 4, hy + 0.2, i);
      }
    };
  }
  function moleParts(p, h, x, by, fx, fy, away, r) { // kret w kasku z lampką
    return {
      body: function () {
        feet(p, x, by, r, 6, h.light, '#a85a58');
        circle(x, by + 2, r, h.fur, h.dark, 2.2); blot(x, by + 5, r - 2, r - 4, p.col.main, p.col.dark, 1.6); // ogrodniczki w kolorze gracza
        if (away) return;
        ctx.fillStyle = p.col.dark; ctx.fillRect(x - 5 + fx * 2, by + 3, 10, 6); for (var sd = -1; sd <= 1; sd += 2) { ctx.strokeStyle = p.col.dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + sd * 9, by - 8); ctx.lineTo(x + sd * 6 + fx * 2, by + 2); ctx.stroke(); circle(x + sd * 6 + fx * 2, by + 1, 1.7, '#f2c230'); }
      },
      head: function () {
        var hx = x + fx * 3, hy = by - 11 + fy * 2, sd, k, ox = fx * 5, oy = fy * 2 + 2;
        circle(hx, hy, 11, h.fur, h.dark, 2);
        if (!away) {
          blot(hx + ox * 0.9, hy + oy + 3.4, 6, 4.4, '#6d6678'); blot(hx + ox * 1.4, hy + oy + 2.6, 4, 3.2, h.light, '#a85a58', 1.3); // wielki różowy nos
          ctx.strokeStyle = h.whisk; ctx.lineWidth = 1; for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(hx + ox + sd * 5, hy + oy + 4 + k * 2); ctx.lineTo(hx + ox + sd * 12, hy + oy + 3 + k * 4); ctx.stroke(); }
          for (sd = -1; sd <= 1; sd += 2) { circle(hx + ox * 0.8 + sd * 4.6, hy + oy - 2.6, 3.3, 'rgba(215,240,255,0.92)', '#c9a23a', 1.3); circle(hx + ox * 0.9 + sd * 4.5, hy + oy - 2.4, 1.4, '#111'); }
        }
        ctx.beginPath(); ctx.arc(hx, hy - 4, 11, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#f0b83a'; ctx.fill(); ctx.strokeStyle = '#7a5310'; ctx.lineWidth = 1.7; ctx.stroke(); ctx.fillRect(hx - 13, hy - 5.5, 26, 3); ctx.strokeRect(hx - 13, hy - 5.5, 26, 3);
        if (!away) { circle(hx + ox, hy - 10.5, 6.5, 'rgba(255,245,170,0.35)'); circle(hx + ox, hy - 10.5, 3.4, '#fffbd8', '#7a5310', 1.2); }
      }
    };
  }
  var PUMA_HAIR = ['#a9cdf2', '#5b83b8', '#dcefff']; // kolor, obrys, połysk
  function longHair(p, hx, hy, y1, w, C) { // rozpuszczone włosy do pasa, falują w ruchu
    var q = Math.sin(time * 2.4 + p.walk) * 2, i; C = C || PUMA_HAIR;
    ctx.beginPath(); ctx.moveTo(hx - w * 0.75, hy - 7); ctx.quadraticCurveTo(hx, hy - 17, hx + w * 0.75, hy - 7);
    ctx.bezierCurveTo(hx + w + 3, hy + 6, hx + w - 2 + q, y1 - 10, hx + w + q, y1 - 2); ctx.quadraticCurveTo(hx + w * 0.6 + q, y1 + 3, hx + w * 0.4 + q, y1 - 2); ctx.quadraticCurveTo(hx + q, y1 + 7, hx - w * 0.4 + q, y1 - 2); ctx.quadraticCurveTo(hx - w * 0.6 + q, y1 + 3, hx - w + q, y1 - 2);
    ctx.bezierCurveTo(hx - w - 2 + q, y1 - 10, hx - w - 3, hy + 6, hx - w * 0.75, hy - 7); ctx.closePath(); ctx.fillStyle = C[0]; ctx.fill(); ctx.strokeStyle = C[1]; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.lineWidth = 1.2; for (i = -1; i <= 1; i++) { ctx.strokeStyle = i ? C[1] : C[2]; ctx.beginPath(); ctx.moveTo(hx + i * w * 0.35, hy - 4); ctx.quadraticCurveTo(hx + i * w * 0.7, (hy + y1) / 2, hx + i * w * 0.5 + q, y1 - 5); ctx.stroke(); }
  }
  function hairLocks(p, hx, hy, fx, C) { // grzywka i dwa pasma przy policzkach
    var q = Math.sin(time * 2.4 + p.walk) * 1.4, sd; C = C || PUMA_HAIR;
    for (sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(hx + sd * 6, hy - 10); ctx.quadraticCurveTo(hx + sd * 15, hy - 4, hx + sd * 12 + q, hy + 9); ctx.quadraticCurveTo(hx + sd * 14 + q, hy + 16, hx + sd * 10 + q, hy + 21); ctx.quadraticCurveTo(hx + sd * 7.5 + q, hy + 11, hx + sd * 9.4, hy + 3); ctx.quadraticCurveTo(hx + sd * 10, hy - 4, hx + sd * 2, hy - 8); ctx.closePath(); ctx.fillStyle = C[0]; ctx.fill(); ctx.strokeStyle = C[1]; ctx.lineWidth = 1.4; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(hx - 9.5, hy - 6); ctx.quadraticCurveTo(hx, hy - 17, hx + 9.5, hy - 6); ctx.quadraticCurveTo(hx + 6 + fx * 2, hy - 8, hx + 3 + fx * 3, hy - 4.5); ctx.quadraticCurveTo(hx + fx * 3, hy - 8, hx - 3 + fx * 3, hy - 4.5); ctx.quadraticCurveTo(hx - 6 + fx * 2, hy - 8, hx - 9.5, hy - 6); ctx.closePath(); ctx.fillStyle = C[0]; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C[2]; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(hx, hy - 3, 8.4, -2.2, -1.1); ctx.stroke();
  }
  function bigCat(p, h, x, by, fx, fy, away, r, spots) { // puma i ocelot: okrągłe uszy i długi ogon
    function spot(cx, cy, w) { blot(cx, cy, w, w * 0.72, '#f0c884', h.dark, 1.5); }
    return {
      tail: function () { var sw = Math.sin(time * 2.6 + p.slot) * 5, tx = x - fx * (r - 3), sd = fx > 0 ? -1 : 1, i; ctx.lineCap = 'round'; [[h.dark, 8], [h.fur, 5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(tx, by + 8); ctx.bezierCurveTo(tx + sd * 14, by + 14, tx + sd * 20, by - 2, tx + sd * 15 + sw, by - 14); ctx.stroke(); }); ctx.lineCap = 'butt'; if (spots) for (i = 0; i < 3; i++) circle(tx + sd * (14 + i) + sw * i * 0.3, by + 5 - i * 8, 2.2, h.dark); else { circle(tx + sd * 15 + sw, by - 14, 3.6, '#c3cad8'); if (!away) longHair(p, x + fx * 2, by - 11, by + r - 2, 14); } },
      body: function () {
        feet(p, x, by, r, 6, h.fur, h.dark);
        if (spots) { // kimono w kolorze gracza, czarny pas
          circle(x, by + 2, r, p.col.main, p.col.dark, 2.2);
          if (!away) { shape([x - 6, by - 9, x + 6, by - 9, x + fx, by + 4], h.light, null); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - 8, by - 9); ctx.lineTo(x + 2 + fx, by + 5); ctx.moveTo(x + 8, by - 9); ctx.lineTo(x - 1 + fx, by + 4); ctx.stroke(); }
          ctx.fillStyle = '#23222a'; ctx.fillRect(x - r + 1.5, by + 4, r * 2 - 3, 5); if (!away) { circle(x + fx * 2, by + 6.5, 3, '#3a3844', '#0e0d12', 1); shape([x + fx * 2, by + 7, x + fx * 2 + 5, by + 15, x + fx * 2 + 1, by + 15], '#23222a'); }
        } else { // biała szata wiatru z szarfą w kolorze gracza
          shape([x - 8, by - 9, x + 8, by - 9, x + r + 1, by + r - 1, x, by + r + 2, x - r - 1, by + r - 1], '#dff1f3', '#6f98a4', 2);
          ctx.strokeStyle = p.col.main; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 9, by - 7); ctx.lineTo(x + r - 2, by + r - 5); ctx.stroke(); ctx.strokeStyle = p.col.light; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 8, by - 8.4); ctx.lineTo(x + r - 1, by + r - 7); ctx.stroke();
          if (!away) { ctx.strokeStyle = '#7fc4cc'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x - 5, by + 7, 3.2, 0.3, 5); ctx.stroke(); }
        }
      },
      head: function () {
        var hx = x + fx * 3, hy = by - 11 + fy * 2, sd, k, ox = fx * 4.5, oy = fy * 2 + 2;
        for (sd = -1; sd <= 1; sd += 2) { circle(hx + sd * 8.5, hy - 8.5, 4.6, h.fur, h.dark, 1.7); if (away) circle(hx + sd * 8.5, hy - 8.5, 2, spots ? h.dark : '#c3cad8'); else circle(hx + sd * 8.5, hy - 8, 2.2, '#f2b6b0'); }
        circle(hx, hy, 11.5, h.fur, h.dark, 2);
        if (!spots && away) longHair(p, hx, hy, by + r - 1, 11.5);
        if (spots) { spot(hx - 6, hy - (away ? 2 : 6), 2.4); spot(hx + 6, hy - (away ? 2 : 6), 2.4); if (away) { spot(hx, hy + 4, 2.8); spot(hx - 5, hy + 6, 2); } }
        if (spots) { ctx.fillStyle = p.col.main; ctx.fillRect(hx - 11, hy - 6 + (away ? -1 : 0), 22, 3.6); if (away || Math.abs(fx) > 0.3) shape([hx - fx * 10, hy - 6, hx - fx * 19, hy - 3 + Math.sin(time * 5) * 2, hx - fx * 16, hy + 2], p.col.main, p.col.dark, 1); } // opaska
        if (away) return;
        if (!spots) hairLocks(p, hx, hy, fx);
        blot(hx + ox - 3.2, hy + oy + 4.2, 4.3, 3.6, h.light); blot(hx + ox + 3.2, hy + oy + 4.2, 4.3, 3.6, h.light);
        for (sd = -1; sd <= 1; sd += 2) { blot(hx + ox * 0.8 + sd * 4.6, hy + oy - 1.2, 2.9, 2.6, spots ? '#c8e04a' : '#6fc8f0', h.dark, 1); blot(hx + ox * 0.95 + sd * 4.6, hy + oy - 1.1, 1, 2.1, '#141016'); if (!spots) lash(hx + ox * 0.8 + sd * 6.4, hy + oy - 1.4, sd); else { ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + ox * 0.8 + sd * 7.5, hy + oy); ctx.lineTo(hx + sd * 10, hy + oy + 4); ctx.stroke(); } }
        shape([hx + ox - 2.4, hy + oy + 1.4, hx + ox + 2.4, hy + oy + 1.4, hx + ox, hy + oy + 4], '#ef8f9c', '#a34a58', 0.9);
        ctx.strokeStyle = h.whisk; ctx.lineWidth = 1; for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(hx + ox + sd * 5, hy + oy + 3.6 + k * 2); ctx.lineTo(hx + ox + sd * 13, hy + oy + 2 + k * 4); ctx.stroke(); }
      }
    };
  }
  // Chomiczka Agata: długie ciemne włosy i okrągłe policzki (włosy widać przy każdym stroju)
  var DARK_HAIR = ['#3a2620', '#170d0a', '#7d5a4a'];
  function hamsterParts(p, h, x, by, fx, fy, away, r) {
    return {
      tail: function () { if (away) circle(x, by + 9, 3, h.fur, h.dark, 1.4); else longHair(p, x + fx * 2, by - 11, by + r - 1, 14, DARK_HAIR); },
      body: function () { drawOutfit(p, h, x, by, r, fx, away, h.fit); },
      head: function () {
        var hx = x + fx * 3, hy = by - 11 + fy * 2, sd, k, ox = fx * 4.5, oy = fy * 2 + 2;
        circle(hx, hy, 11.5, h.fur, h.dark, 2);
        if (away) longHair(p, hx, hy, by + r - 1, 12, DARK_HAIR);
        else {
          for (sd = -1; sd <= 1; sd += 2) blot(hx + ox * 0.8 + sd * 5.4, hy + oy + 4, 5.2, 4.4, h.light); // wypchane policzki
          hairLocks(p, hx, hy, fx, DARK_HAIR);
          eyes(hx + ox * 0.8, hy + oy - 0.6, 4.4, '#22130c', 2.3); for (sd = -1; sd <= 1; sd += 2) { lash(hx + ox * 0.8 + sd * 5.6, hy + oy - 1.4, sd); blot(hx + ox * 0.8 + sd * 6, hy + oy + 3.6, 2, 1.3, 'rgba(240,130,130,0.5)'); }
          ctx.fillStyle = '#fff'; ctx.fillRect(hx + ox - 1.5, hy + oy + 5, 3, 2.8); // dwa ząbki
          shape([hx + ox - 2, hy + oy + 2.2, hx + ox + 2, hy + oy + 2.2, hx + ox, hy + oy + 4.4], '#ef8f9c', '#a34a58', 0.9);
          ctx.strokeStyle = h.whisk; ctx.lineWidth = 1; for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(hx + ox + sd * 6, hy + oy + 3.6 + k * 2); ctx.lineTo(hx + ox + sd * 13, hy + oy + 2.4 + k * 4); ctx.stroke(); }
        }
        for (sd = -1; sd <= 1; sd += 2) { circle(hx + sd * 8.5, hy - 9.5, 4.2, h.fur, h.dark, 1.6); if (!away) circle(hx + sd * 8.5, hy - 9, 2.1, '#f2b0a8'); } // uszka wystają z włosów
      }
    };
  }
  // Pies Antek: klapnięte uszy i szalik Wisły Kraków (nosi go do każdego stroju)
  function wislaScarf(x, y, r, away) { // czerwony, z biało-niebieskimi pasami i białą gwiazdą na końcu
    var q = Math.sin(time * 3) * 1.2, ex = x + (away ? -6 : 6), i, a, S = [];
    shape([ex - 4.5, y + 1, ex + 4.5, y + 1, ex + 5 + q, y + 18, ex - 4 + q, y + 18], '#d8202c', '#6e0a12', 1.4);
    ln2(ex - 4 + q * 0.7, y + 13.5, ex + 4.4 + q * 0.7, y + 13.5, '#fff', 4.4); ln2(ex - 4 + q * 0.7, y + 13.5, ex + 4.4 + q * 0.7, y + 13.5, '#1f4fa8', 1.8);
    for (i = -1; i <= 1; i++) ln2(ex + i * 3 + q, y + 18, ex + i * 3 + q * 1.4, y + 21, i ? '#d8202c' : '#fff', 1.6); // frędzle
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; S.push(ex + q * 0.4 + Math.cos(a) * (i % 2 ? 1.4 : 3.3), y + 8 + Math.sin(a) * (i % 2 ? 1.4 : 3.3)); } shape(S, '#fff');
    blot(x, y, r * 0.86, 5.4, '#d8202c', '#6e0a12', 1.5);
    for (i = -1; i <= 1; i++) { a = x + i * r * 0.5; ln2(a, y - 1, a - i * 0.8, y + 4.8 - Math.abs(i) * 0.8, '#fff', 4.4); ln2(a, y - 1, a - i * 0.8, y + 4.8 - Math.abs(i) * 0.8, '#1f4fa8', 1.8); }
  }
  function dogEar(hx, hy, sd, h, sway) { ctx.beginPath(); ctx.moveTo(hx + sd * 5, hy - 10); ctx.quadraticCurveTo(hx + sd * 17, hy - 11, hx + sd * 16 + sway, hy + 4); ctx.quadraticCurveTo(hx + sd * 12 + sway, hy + 9, hx + sd * 9.5, hy); ctx.closePath(); ctx.fillStyle = '#8a5426'; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.7; ctx.stroke(); }
  function dogParts(p, h, x, by, fx, fy, away, r) {
    return {
      tail: function () { var sw = Math.sin(time * 11 + p.slot) * 4, tx = x - fx * (r - 3), sd = fx > 0 ? -1 : 1; ctx.lineCap = 'round'; [[h.dark, 8], [h.fur, 5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(tx, by + 7); ctx.quadraticCurveTo(tx + sd * 13, by + 5, tx + sd * 13 + sw, by - 8); ctx.stroke(); }); ctx.lineCap = 'butt'; circle(tx + sd * 13 + sw, by - 8, 2.4, h.light); }, // merda
      body: function () { drawOutfit(p, h, x, by, r, fx, away, h.fit); },
      head: function () {
        var hx = x + fx * 3.5, hy = by - 13 + fy * 2, sd, ox = fx * 5, oy = fy * 2 + 2, sway = Math.sin(time * 3 + p.walk) * 0.8;
        wislaScarf(x, by - 1, r, away);
        circle(hx, hy, 12, h.fur, h.dark, 2.1);
        if (!away) {
          shape([hx + ox * 0.6 - 1.6, hy - 11, hx + ox * 0.6 + 1.6, hy - 11, hx + ox + 3.4, hy + oy + 3, hx + ox - 3.4, hy + oy + 3], h.light); // biała strzałka
          blot(hx + ox * 0.95, hy + oy + 7.8, 2.4, 3.4, '#f0788a', '#a03a4c', 1); // język
          blot(hx + ox - 3, hy + oy + 4.4, 4.4, 3.7, h.light); blot(hx + ox + 3, hy + oy + 4.4, 4.4, 3.7, h.light);
          blot(hx + ox * 1.1, hy + oy + 1.8, 3.3, 2.4, '#1c120c'); circle(hx + ox * 1.1 - 1, hy + oy + 1, 0.8, '#fff');
          ctx.strokeStyle = h.dark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx + ox - 2.6, hy + oy + 4.6, 2.6, 0.2, Math.PI - 0.5, false); ctx.moveTo(hx + ox + 5.1, hy + oy + 5.1); ctx.arc(hx + ox + 2.6, hy + oy + 4.6, 2.6, 0.2, Math.PI - 0.5, false); ctx.stroke();
          eyes(hx + ox * 0.8, hy + oy - 2.6, 5, '#24140a', 2.3);
          for (sd = -1; sd <= 1; sd += 2) ln2(hx + ox * 0.8 + sd * 3.6, hy + oy - 6.6, hx + ox * 0.8 + sd * 7, hy + oy - 6.2, h.dark, 1.5);
        }
        dogEar(hx, hy, -1, h, sway); dogEar(hx, hy, 1, h, sway);
      }
    };
  }
  // Niedźwiedź Piter: skóra barbarzyńcy, skórzany hełm z rogami, barwy wojenne i warkocze w brodzie
  function bearParts(p, h, x, by, fx, fy, away, r) {
    return {
      tail: function () { circle(x - fx * (r - 1), by + 8, 5, h.fur, h.dark, 1.8); },
      body: function () { drawOutfit(p, h, x, by, r, fx, away, h.fit); },
      head: function () {
        var hx = x + fx * 4, hy = by - 15 + fy * 2, sd, k, ox = fx * 5.5, oy = fy * 2 + 2;
        for (sd = -1; sd <= 1; sd += 2) { circle(hx + sd * 12, hy - 7, 5.4, h.fur, h.dark, 1.9); if (!away) circle(hx + sd * 12, hy - 6.6, 2.7, h.light); }
        circle(hx, hy, 14, h.fur, h.dark, 2.3);
        if (!away) {
          for (sd = -1; sd <= 1; sd += 2) { shape([hx + ox + sd * 3, hy + oy + 9, hx + ox + sd * 7.5, hy + oy + 8, hx + ox + sd * 6, hy + oy + 18], h.dark, '#24140a', 1); ln2(hx + ox + sd * 4.6, hy + oy + 14, hx + ox + sd * 7, hy + oy + 14, '#f0b83a', 2.4); }
          blot(hx + ox, hy + oy + 5.4, 7.8, 6, h.light, null); blot(hx + ox * 1.15, hy + oy + 2.6, 3.6, 2.6, '#1c0f08'); circle(hx + ox * 1.15 - 1.2, hy + oy + 1.8, 0.8, '#fff');
          ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hx + ox, hy + oy + 5.6, 3.6, 0.3, Math.PI - 0.3, false); ctx.stroke(); // uśmiech
          eyes(hx + ox * 0.8, hy + oy - 2.4, 5.6, '#1c0f08', 2.4);
          for (sd = -1; sd <= 1; sd += 2) { ln2(hx + ox * 0.8 + sd * 3, hy + oy - 6, hx + ox * 0.8 + sd * 8.5, hy + oy - 7.4, h.dark, 2.4); for (k = 0; k < 2; k++) ln2(hx + ox * 0.6 + sd * 7.5, hy + oy + 1 + k * 3, hx + ox * 0.6 + sd * 11.5, hy + oy + k * 3, p.col.main, 1.9); } // brwi i barwy wojenne
        }
        for (sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(hx + sd * 9, hy - 12); ctx.quadraticCurveTo(hx + sd * 20, hy - 12, hx + sd * 19, hy - 25); ctx.quadraticCurveTo(hx + sd * 14, hy - 17, hx + sd * 6, hy - 17); ctx.closePath(); ctx.fillStyle = '#f2e6c8'; ctx.fill(); ctx.strokeStyle = '#6a5230'; ctx.lineWidth = 1.6; ctx.stroke(); } // rogi
        ctx.beginPath(); ctx.moveTo(hx - 13, hy - 6); ctx.quadraticCurveTo(hx - 11, hy - 20, hx, hy - 20.5); ctx.quadraticCurveTo(hx + 11, hy - 20, hx + 13, hy - 6); ctx.closePath(); ctx.fillStyle = '#7a4a22'; ctx.fill(); ctx.strokeStyle = '#2e1a08'; ctx.lineWidth = 1.9; ctx.stroke();
        ln2(hx, hy - 20, hx + (away ? 0 : ox * 0.5), hy - 8, '#c3ccd4', 3); ctx.fillStyle = '#c3ccd4'; ctx.fillRect(hx - 13.5, hy - 9, 27, 4.2); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.3; ctx.strokeRect(hx - 13.5, hy - 9, 27, 4.2);
        for (k = -2; k <= 2; k++) circle(hx + k * 5.4, hy - 6.9, 1, STEEL_DARK);
      }
    };
  }
  // Czarna Pantera Punia: kolczuga i stalowy, stożkowy hełm z nosalem (hełm nosi do każdego stroju)
  function pantherParts(p, h, x, by, fx, fy, away, r) {
    return {
      tail: function () {
        var sw = Math.sin(time * 2.6 + p.slot) * 5, tx = x - fx * (r - 3), sd = fx > 0 ? -1 : 1;
        ctx.lineCap = 'round'; [[h.dark, 8], [h.fur, 5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(tx, by + 8); ctx.bezierCurveTo(tx + sd * 14, by + 14, tx + sd * 20, by - 2, tx + sd * 15 + sw, by - 14); ctx.stroke(); }); ctx.lineCap = 'butt';
      },
      body: function () { drawOutfit(p, h, x, by, r, fx, away, h.fit); },
      head: function () {
        var hx = x + fx * 3, hy = by - 11 + fy * 2, sd, k, ox = fx * 4.5, oy = fy * 2 + 2, nx = hx + ox * 0.9;
        for (sd = -1; sd <= 1; sd += 2) { circle(hx + sd * 10, hy - 6.5, 4.4, h.fur, h.dark, 1.7); if (!away) circle(hx + sd * 10.4, hy - 6, 2, '#b98a98'); }
        circle(hx, hy, 11.5, h.fur, h.dark, 2);
        if (!away) {
          blot(hx + ox - 3, hy + oy + 4.6, 4.2, 3.4, h.light); blot(hx + ox + 3, hy + oy + 4.6, 4.2, 3.4, h.light);
          for (sd = -1; sd <= 1; sd += 2) { var ex = hx + ox * 0.8 + sd * 5, ey = hy + oy - 0.8; blot(ex, ey, 2.9, 2.5, '#ffd84a', h.dark, 1); blot(ex + fx * 0.7, ey, 1, 2.1, '#141016'); lash(ex + sd * 1.8, ey - 0.4, sd, '#d8d6e2'); }
          shape([hx + ox - 2.4, hy + oy + 2.6, hx + ox + 2.4, hy + oy + 2.6, hx + ox, hy + oy + 5], '#ef8f9c', '#a34a58', 0.9);
          ctx.strokeStyle = h.whisk; ctx.lineWidth = 1; for (sd = -1; sd <= 1; sd += 2) for (k = 0; k < 2; k++) { ctx.beginPath(); ctx.moveTo(hx + ox + sd * 5, hy + oy + 4.4 + k * 2); ctx.lineTo(hx + ox + sd * 13, hy + oy + 3 + k * 4); ctx.stroke(); }
        }
        // hełm: dzwon ze szpicem, środkowe żebro, obręcz z nitami i nosal między oczami
        ctx.beginPath(); ctx.moveTo(hx - 11.5, hy - 4); ctx.quadraticCurveTo(hx - 10.5, hy - 14, hx, hy - 21); ctx.quadraticCurveTo(hx + 10.5, hy - 14, hx + 11.5, hy - 4); ctx.closePath(); ctx.fillStyle = STEEL; ctx.fill(); ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = '#f4f8fb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - 7.5, hy - 8); ctx.quadraticCurveTo(hx - 6.5, hy - 13, hx - 2.5, hy - 16.5); ctx.stroke();
        ctx.strokeStyle = STEEL_DARK; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(hx, hy - 20); ctx.quadraticCurveTo(hx + ox * 0.9, hy - 14, away ? hx : nx, hy - 6); ctx.stroke();
        ctx.fillStyle = '#dde4ea'; ctx.fillRect(hx - 12, hy - 7, 24, 4); ctx.strokeRect(hx - 12, hy - 7, 24, 4);
        for (k = -2; k <= 2; k++) circle(hx + k * 4.8, hy - 5, 0.8, STEEL_DARK);
        if (!away) shape([nx - 1.9, hy - 6, nx + 1.9, hy - 6, nx + 2.5, hy + oy + 1.8, nx, hy + oy + 3, nx - 2.5, hy + oy + 1.8], '#dde4ea', STEEL_DARK, 1.2);
      }
    };
  }
  // Kobra Justyna: kaptur z rysunkiem okularów, fryzura Kleopatry, okulary na nosie; zamiast nóg zwinięty ogon
  function cobraCoil(p, h, x, by, r) {
    var w = Math.sin(p.walk) * 2.5, q = Math.sin(time * 3 + p.slot) * 2;
    ctx.lineCap = 'round'; [[h.dark, 9], [h.fur, 6]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ctx.moveTo(x + w, by + r - 2); ctx.quadraticCurveTo(x + r + 8 + w, by + r + 3, x + r + 8 + q, by + r - 10); ctx.stroke(); }); ctx.lineCap = 'butt';
    blot(x + w, by + r - 1.5, r - 1, 5.5, h.fur, h.dark, 1.7); for (var i = -2; i <= 2; i++) { ctx.strokeStyle = h.dark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + w + i * 4.6, by + r - 5); ctx.lineTo(x + w + i * 4.6 + 1.5, by + r + 2.5); ctx.stroke(); }
  }
  function cobraParts(p, h, x, by, fx, fy, away, r) {
    var HB = '#17141c', HL = '#4a4560', GO = '#f2c230';
    function hood(hx, hy) {
      ctx.beginPath(); ctx.moveTo(hx, hy - 13); ctx.bezierCurveTo(hx + 26, hy - 12, hx + 21, hy + 11, hx + 6, hy + 18); ctx.lineTo(hx - 6, hy + 18); ctx.bezierCurveTo(hx - 21, hy + 11, hx - 26, hy - 12, hx, hy - 13); ctx.closePath(); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 2; ctx.stroke();
    }
    return {
      tail: function () { if (!away) hood(x + fx * 2, by - 12 + fy * 2); },
      body: function () {
        cobraCoil(p, h, x, by, r);
        shape([x - 8, by - 8, x + 8, by - 8, x + r - 2, by + r - 3, x - r + 2, by + r - 3], '#fbf5e4', '#a8946a', 1.8); // lniana suknia
        ctx.fillStyle = GO; ctx.fillRect(x - r + 4, by + 3, r * 2 - 8, 3); if (!away) shape([x - 3 + fx * 2, by + 6, x + 3 + fx * 2, by + 6, x + 4 + fx * 2, by + r - 3, x - 4 + fx * 2, by + r - 3], p.col.main, p.col.dark, 1.2);
        blot(x, by - 5, 11, 5.6, p.col.main, p.col.dark, 1.5); ctx.strokeStyle = GO; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.ellipse ? ctx.ellipse(x, by - 5, 8, 3.6, 0, 0, Math.PI * 2) : ctx.arc(x, by - 5, 5, 0, Math.PI * 2); ctx.stroke(); // szeroki egipski naszyjnik
      },
      head: function () {
        var hx = x + fx * 3, hy = by - 13 + fy * 2, sd, ox = fx * 4, oy = fy * 2 + 2;
        if (away) { // z tyłu: na kapturze znak okularów, nad nim włosy
          hood(hx, hy); for (sd = -1; sd <= 1; sd += 2) { circle(hx + sd * 6.5, hy + 7, 4, h.light, '#2a1a08', 2); circle(hx + sd * 6.5, hy + 7, 1.4, '#2a1a08'); } ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy + 9, 5, 0.6, Math.PI - 0.6, false); ctx.stroke();
          shape([hx - 11, hy - 3, hx - 8, hy - 11, hx, hy - 13.5, hx + 8, hy - 11, hx + 11, hy - 3, hx + 11, hy + 3, hx - 11, hy + 3], HB, '#000', 1.6); ctx.fillStyle = GO; ctx.fillRect(hx - 10.6, hy - 7, 21.2, 2.6); return;
        }
        shape([hx - 9, hy - 10, hx + 9, hy - 10, hx + 13.5, hy + 9, hx + 8, hy + 11, hx - 8, hy + 11, hx - 13.5, hy + 9], HB, '#000', 1.6); // włosy do ramion
        circle(hx, hy, 10, h.fur, h.dark, 1.8); blot(hx + ox, hy + oy + 4, 6, 3.8, h.light);
        for (sd = -1; sd <= 1; sd += 2) shape([hx + sd * 5.5, hy - 10, hx + sd * 11, hy - 6, hx + sd * 14, hy + 9.5, hx + sd * 8.8, hy + 11, hx + sd * 8.6, hy - 2], HB, '#000', 1.2); // równo obcięte boki
        ctx.beginPath(); ctx.moveTo(hx - 11, hy - 3.5); ctx.quadraticCurveTo(hx - 10, hy - 14, hx, hy - 14); ctx.quadraticCurveTo(hx + 10, hy - 14, hx + 11, hy - 3.5); ctx.closePath(); ctx.fillStyle = HB; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.4; ctx.stroke(); // prosta grzywka
        ctx.strokeStyle = HL; ctx.lineWidth = 1.1; for (sd = -1; sd <= 1; sd++) { ctx.beginPath(); ctx.moveTo(hx + sd * 4, hy - 10); ctx.lineTo(hx + sd * 5, hy - 5); ctx.stroke(); }
        ctx.fillStyle = GO; ctx.fillRect(hx - 9.6, hy - 11, 19.2, 2.6); circle(hx + ox * 0.6, hy - 11.4, 2.6, p.col.main, '#8a6210', 1.2); // złota przepaska
        for (sd = -1; sd <= 1; sd += 2) { var ex = hx + ox * 0.8 + sd * 4.7, ey = hy + oy - 1.6; lash(ex + sd * 2.6, ey - 1, sd); circle(ex, ey, 4, 'rgba(240,250,255,0.92)', '#7a1f3a', 1.7); blot(ex + fx * 0.9, ey + 0.3, 1.6, 2.2, '#2f7a3a'); blot(ex + fx * 0.9, ey + 0.3, 0.7, 2, '#0c1208'); circle(ex - 1.4, ey - 1.6, 0.8, '#fff'); }
        ctx.strokeStyle = '#7a1f3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx + ox * 0.8 - 1, hy + oy - 1.8); ctx.lineTo(hx + ox * 0.8 + 1, hy + oy - 1.8); ctx.stroke(); // okulary
        ctx.strokeStyle = h.dark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(hx + ox, hy + oy + 3.4, 2.8, 0.3, Math.PI - 0.3, false); ctx.stroke();
        if (Math.sin(time * 1.7 + p.slot) > 0.86) { ctx.strokeStyle = '#d8344a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(hx + ox, hy + oy + 6); ctx.lineTo(hx + ox + fx * 3, hy + oy + 10); ctx.lineTo(hx + ox + fx * 3 - 2, hy + oy + 12); ctx.moveTo(hx + ox + fx * 3, hy + oy + 10); ctx.lineTo(hx + ox + fx * 3 + 2, hy + oy + 12); ctx.stroke(); } // czasem zasyczy
      }
    };
  }
  function pumaParts(p, h, x, by, fx, fy, away, r) { return bigCat(p, h, x, by, fx, fy, away, r, false); }
  function ocelotParts(p, h, x, by, fx, fy, away, r) { return bigCat(p, h, x, by, fx, fy, away, r, true); }

  // Wiadro strażaka z Jagódkowa: w spoczynku zwisa z łapki, przy chlupnięciu przechyla się do przodu
  function pailIcon(q, full, col) { // wiadro stojące dnem w dół, środek w (0,0), q = napełnienie 0..1
    ctx.strokeStyle = '#4a4f56'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -5, 6.5, Math.PI, 0, false); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7.5, -6); ctx.lineTo(7.5, -6); ctx.lineTo(5.5, 7); ctx.lineTo(-5.5, 7); ctx.closePath(); ctx.fillStyle = '#c4ccd4'; ctx.fill(); ctx.strokeStyle = '#4a4f56'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(-6.4, -1.5, 12.8, 3.4);
    ellipsePath(0, -6, 7.5, 2.7); ctx.fillStyle = '#6d757e'; ctx.fill(); ctx.stroke();
    if (q > 0) { ellipsePath(0, -4.6 - q * 1.6, 5 + q * 1.8, 1.4 + q * 0.7); ctx.fillStyle = '#4aa8f0'; ctx.fill(); ellipsePath(-1.5, -5.2 - q * 1.6, 2, 0.6); ctx.fillStyle = '#e4f6ff'; ctx.fill(); }
  }
  function drawBucket(p, x, by, r) {
    var A = { p: p, x: x, y: by }, k = (p.pourT || 0) / 0.3, c = Math.cos(p.face), s = Math.sin(p.face), q = (p.water || 0) / WATER_MAX, gx, gy;
    if (k > 0) {
      gx = x + c * (r + 9); gy = by + s * (r + 7);
      drawTwoArms(A, [gx - s * 6, gy + c * 6], [gx + s * 6, gy - c * 6]);
      var L = POUR_REACH * (1.15 - k * 0.7); // woda leci łukiem do przodu
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(p.face); ctx.globalAlpha *= Math.min(1, k * 1.6);
      ctx.beginPath(); ctx.moveTo(4, -5); ctx.quadraticCurveTo(L * 0.5, -L * 0.32, L * 0.85, -L * 0.36); ctx.quadraticCurveTo(L * 1.08, 0, L * 0.85, L * 0.36); ctx.quadraticCurveTo(L * 0.5, L * 0.32, 4, 5); ctx.closePath();
      ctx.fillStyle = 'rgba(80,170,240,0.75)'; ctx.fill(); ctx.strokeStyle = 'rgba(225,245,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(p.face + Math.PI / 2); pailIcon(0, false, p.col.main); ctx.restore();
      drawPaw(A, gx - s * 6, gy + c * 6); drawPaw(A, gx + s * 6, gy - c * 6);
      return;
    }
    var sd = c >= 0 ? 1 : -1, sway = p.moving ? Math.sin(p.walk) * 0.18 : 0;
    gx = x + sd * (r + 3); gy = by - 1 + s * 2;
    drawArm(A, gx, gy, sd); drawArm(A, x - sd * (r + 1), by + 8, -sd); drawPaw(A, x - sd * (r + 1), by + 8);
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(sway); ctx.translate(0, 11); pailIcon(q, true, p.col.main); ctx.restore();
    drawPaw(A, gx, gy);
  }

  function drawHeroShot(s) {
    var a = Math.atan2(s.vy, s.vx), k;
    var fc = s.p && s.p.col ? s.p.col.main : '#fff';
    ctx.save(); ctx.translate(s.x, s.y);
    if (s.kind === 'bigfire' || s.kind === 'waterball' || s.kind === 'windball' || s.kind === 'stoneball') drawElemBall(s);
    else if (s.kind === 'fire') { // kula ognia z ognistym ogonem
      ctx.rotate(a);
      for (k = 4; k >= 1; k--) circle(-k * 5, Math.sin(time * 30 + k) * 1.5, 7 - k * 1.2, 'rgba(255,' + (90 + k * 25) + ',20,' + (0.55 - k * 0.1) + ')');
      circle(0, 0, 9, 'rgba(255,120,20,0.45)'); circle(0, 0, 6, '#ff9a1a'); circle(1, -1, 3.2, '#fff3a0');
    } else if (s.kind === 'stink') { // śmierdząca bomba: okrągła kolba z bulgoczącym płynem, spod korka ucieka fioletowy smrodek
      ctx.rotate(a); ctx.lineCap = 'round';
      for (k = -1; k <= 1; k++) { ctx.strokeStyle = k ? 'rgba(176,110,214,0.75)' : 'rgba(205,160,235,0.8)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-13, k * 3); ctx.bezierCurveTo(-18, k * 5 - 5, -21, k * 5 + 5, -27, k * 7 + Math.sin(time * 9 + k) * 2); ctx.stroke(); }
      ctx.lineCap = 'butt'; ctx.rotate(Math.sin((s.rot || 0) * 0.35) * 0.5 + Math.PI / 2); // szyjką do tyłu
      ctx.fillStyle = '#b9824a'; ctx.fillRect(-2.6, 9.5, 5.2, 5); ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 1.2; ctx.strokeRect(-2.6, 9.5, 5.2, 5);
      ctx.fillStyle = 'rgba(222,245,250,0.9)'; ctx.fillRect(-3.4, 5, 6.8, 5.5); ctx.strokeStyle = '#3c5660'; ctx.strokeRect(-3.4, 5, 6.8, 5.5);
      circle(0, -1, 8.2, 'rgba(222,245,250,0.9)', '#3c5660', 1.6); ctx.beginPath(); ctx.arc(0, -1, 6.6, -0.25, Math.PI + 0.25, false); ctx.closePath(); ctx.fillStyle = '#7ccf1e'; ctx.fill();
      for (k = 0; k < 3; k++) circle(-3 + k * 3, 3 - ((time * 6 + k * 2.3) % 5), 1.1, '#e4ff9a'); circle(-3, -5, 1.6, '#fff');
    } else if (s.kind === 'axe') { // toporek do rzucania
      ctx.rotate(s.rot); ctx.lineCap = 'round'; ln2(-11, 0, 10, 0, '#3a2412', 5); ln2(-11, 0, 10, 0, '#9a6432', 2.8); ctx.lineCap = 'butt';
      shape([2, -2, 0, -13, 8, -11, 14, -5, 10, -2], '#dfe6ec', '#3e464e', 1.4); shape([2, 2, 4, 6, 9, 6, 10, 2], '#8d98a3', '#3e464e', 1.2); ln2(-6, 0, -3, 0, fc, 4);
    } else if (s.kind === 'crescent') { // lecący półksiężyc z szabli
      ctx.rotate(a); glow(0, 0, 44, '190,235,255', 0.5); ctx.beginPath(); ctx.arc(-14, 0, 32, -1.05, 1.05, false); ctx.quadraticCurveTo(12, 0, -14 + 32 * Math.cos(1.05), -32 * Math.sin(1.05)); ctx.closePath(); ctx.fillStyle = 'rgba(235,250,255,0.95)'; ctx.fill(); ctx.strokeStyle = fc; ctx.lineWidth = 2.4; ctx.stroke();
    } else if (s.kind === 'egg') {
      ctx.rotate(s.rot * 0.5); blot(0, 0, 7.5, 5.8, '#fff6e6', '#a5763e', 1.6); blot(-2, -1.8, 2.2, 1.4, '#ffffff');
    } else if (s.kind === 'shuriken') {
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
    if (h.main) return; // łuk, kuszę i różdżkę widać cały czas (drawWeapon)
    if (ch > 0 && kind !== 'bolt' && kind !== 'fire') {
      if (kind === 'arrow') { drawHyBow(x, by + 2, p.face, r - 3, ch, true); return; }
      var back = 3 + ch * 7; // ręka cofa się do rzutu
      drawHeroShot({ x: x - c * back - s * r * 0.7, y: by - r * 0.45 - s * back * 0.5 + c * r * 0.4, vx: c, vy: s, kind: kind, rot: kind === 'javelin' ? 0 : time * (kind === 'shuriken' ? 6 : 0) + p.face, p: p });
      return;
    }
    if (kind === 'fire') { // z kosturem kula rośnie na jego końcu, bez kostura: ogień w łapce
      if (h.wpn !== 5) { var gx = x + c * (r + 6), gy = by + s * (r + 6) * 0.8 - (s < -0.3 ? h.top * 0.5 : 0); circle(gx, gy, 6 + k * 6, 'rgba(255,120,20,0.45)'); circle(gx, gy, 3 + k * 3, '#ffb020'); circle(gx, gy, 1.5 + k * 1.5, '#fff3a0'); }
      return;
    }
    if (kind === 'bolt') { // kusza Witka
      drawCrossbow(x + c * (r + 4), by + 3 + s * (r + 4) * 0.8, c, s, 0);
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
    else if (pk.type === 'fruit') drawFruit(pk.x, pk.y - 4 - bob, pk.v);
    else if (pk.type === 'ammo') drawQuiver(pk.x, pk.y - 4 - bob);
    else {
      var sq = Math.abs(Math.cos(pk.t * 5));
      ellipsePath(pk.x, pk.y - 2 - bob, 7 * Math.max(0.25, sq), 7);
      ctx.fillStyle = '#ffd34d'; ctx.fill();
      ctx.strokeStyle = '#a67c00'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function drawProjectile(pr) {
    if (pr.kind === 'net') { // siatka gekona: rozkłada się w locie
      ellipsePath(pr.x, pr.y + 12, 8, 3); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
      drawNet(pr.x, pr.y, 6 + Math.min(5, (5 - pr.life) * 12), pr.life * 6, true);
      return;
    }
    if (pr.kind === 'bone') { // kość Kościanego Smoka
      ellipsePath(pr.x, pr.y + 13, 8, 2.8); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill(); var ba = pr.life * 15, bc1 = Math.cos(ba) * 8, bs1 = Math.sin(ba) * 8, bt;
      ln2(pr.x - bc1, pr.y - bs1, pr.x + bc1, pr.y + bs1, '#574c34', 7); for (bt = -1; bt <= 1; bt += 2) { circle(pr.x + bt * bc1 - bs1 * 0.35, pr.y + bt * bs1 + bc1 * 0.35, 3.4, '#f4ecd4', '#574c34', 1.2); circle(pr.x + bt * bc1 + bs1 * 0.35, pr.y + bt * bs1 - bc1 * 0.35, 3.4, '#f4ecd4', '#574c34', 1.2); } ln2(pr.x - bc1, pr.y - bs1, pr.x + bc1, pr.y + bs1, '#f4ecd4', 4.4); return;
    }
    if (pr.kind === 'knife') { // nóż oposa koziołkuje w locie
      ellipsePath(pr.x, pr.y + 13, 7, 2.5); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill(); var ka = pr.life * 19, kc = Math.cos(ka), ks = Math.sin(ka);
      ln2(pr.x - kc * 9, pr.y - ks * 9, pr.x, pr.y, '#3a2010', 5.5); ln2(pr.x, pr.y, pr.x + kc * 13, pr.y + ks * 13, '#2a2e34', 6); ln2(pr.x, pr.y, pr.x + kc * 12, pr.y + ks * 12, '#eef3f6', 3.4); return;
    }
    if (pr.kind === 'bullet') { // kula z muszkietu
      ctx.strokeStyle = 'rgba(230,225,210,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - pr.vx * 0.06, pr.y - pr.vy * 0.06); ctx.stroke(); circle(pr.x, pr.y, 4.5, '#30333a', '#0c0d10', 1.5); circle(pr.x - 1.5, pr.y - 1.5, 1.3, '#9aa0aa');
      return;
    }
    if (pr.kind === 'rock') { // kamień Guźca
      ellipsePath(pr.x, pr.y + 14, 8, 3); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(time * 8); crag(ctx, 0, 0, 10, 0.62, ROCK_PAL.grey, true); ctx.restore();
      return;
    }
    if (pr.kind === 'fire' || pr.kind === 'poison') { // kula ognia ważki / jad bazyliszka
      var fire = pr.kind === 'fire', fa = Math.atan2(pr.vy, pr.vx);
      var g = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, 13);
      g.addColorStop(0, fire ? 'rgba(255,240,150,0.95)' : 'rgba(200,255,120,0.95)'); g.addColorStop(1, fire ? 'rgba(255,80,0,0)' : 'rgba(40,160,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pr.x, pr.y, 13, 0, Math.PI * 2); ctx.fill();
      for (var tk = 1; tk <= 3; tk++) circle(pr.x - Math.cos(fa) * tk * 6, pr.y - Math.sin(fa) * tk * 6, 5 - tk, fire ? 'rgba(255,140,30,' + (0.7 - tk * 0.18) + ')' : 'rgba(90,190,40,' + (0.7 - tk * 0.18) + ')');
      circle(pr.x, pr.y, 5.5, fire ? '#ff7a1a' : '#5fbf2a', fire ? '#c0300a' : '#2a6a10', 1.5);
      circle(pr.x - 1.5, pr.y - 1.5, 2, fire ? '#fff2a0' : '#e0ffc0');
      return;
    }
    if (pr.kind === 'ice') { // lodowy odłamek leminga
      var ia = Math.atan2(pr.vy, pr.vx), ic = Math.cos(ia), is = Math.sin(ia);
      circle(pr.x, pr.y, 10, 'rgba(170,230,255,0.35)');
      ctx.beginPath(); ctx.moveTo(pr.x + ic * 11, pr.y + is * 11); ctx.lineTo(pr.x - is * 5, pr.y + ic * 5); ctx.lineTo(pr.x - ic * 9, pr.y - is * 9); ctx.lineTo(pr.x + is * 5, pr.y - ic * 5); ctx.closePath();
      ctx.fillStyle = '#c9f0ff'; ctx.fill(); ctx.strokeStyle = '#2f7fb5'; ctx.lineWidth = 1.6; ctx.stroke();
      return;
    }
    if (pr.kind === 'water') { // kropla wody Arcymewy
      var wa = Math.atan2(pr.vy, pr.vx);
      ctx.beginPath();
      ctx.moveTo(pr.x - Math.cos(wa) * 14, pr.y - Math.sin(wa) * 14);
      ctx.arc(pr.x, pr.y, 7, wa - Math.PI / 2 - 0.3, wa + Math.PI / 2 + 0.3, false);
      ctx.closePath();
      ctx.fillStyle = 'rgba(70,160,235,0.9)'; ctx.fill(); ctx.strokeStyle = '#e6f6ff'; ctx.lineWidth = 2; ctx.stroke();
      circle(pr.x - 2, pr.y - 2, 2.2, '#ffffff');
      return;
    }
    if (pr.kind === 'bolt') { // bełt z kuszy mewy
      var bc = Math.cos(Math.atan2(pr.vy, pr.vx)), bs = Math.sin(Math.atan2(pr.vy, pr.vx));
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3a240f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(pr.x - bc * 11, pr.y - bs * 11); ctx.lineTo(pr.x + bc * 5, pr.y + bs * 5); ctx.stroke();
      ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pr.x - bc * 11, pr.y - bs * 11); ctx.lineTo(pr.x + bc * 5, pr.y + bs * 5); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#2f8fe0';
      ctx.beginPath(); ctx.moveTo(pr.x - bc * 6, pr.y - bs * 6); ctx.lineTo(pr.x - bc * 12 - bs * 4, pr.y - bs * 12 + bc * 4); ctx.lineTo(pr.x - bc * 12 + bs * 4, pr.y - bs * 12 - bc * 4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(pr.x + bc * 11, pr.y + bs * 11); ctx.lineTo(pr.x + bc * 4 - bs * 3.5, pr.y + bs * 4 + bc * 3.5); ctx.lineTo(pr.x + bc * 4 + bs * 3.5, pr.y + bs * 4 - bc * 3.5); ctx.closePath();
      ctx.fillStyle = '#d8dee3'; ctx.fill(); ctx.strokeStyle = '#59626a'; ctx.lineWidth = 1; ctx.stroke();
      return;
    }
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
  // --- Świątynie: znaki wiary (na tle b) i kapłani w środku
  function onB(b, x, y, s, fn) { withCtx(b, function () { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); fn(); ctx.restore(); }); }
  function phoenixSign(b, x, y, s) { onB(b, x, y, s, function () { // Feniks z rozłożonymi skrzydłami
    for (var sd = -1; sd <= 1; sd += 2) { shape([0, 2, sd * 12, -14, sd * 26, -16, sd * 21, -8, sd * 24, -3, sd * 17, 0, sd * 18, 6, sd * 8, 7], '#ff8a1a', '#8a2a08', 2); shape([0, 3, sd * 10, -8, sd * 18, -9, sd * 12, -1, sd * 7, 4], '#ffe066'); }
    shape([-4, 6, 4, 6, 9, 24, 3, 18, 0, 28, -3, 18, -9, 24], '#e0501a', '#8a2a08', 2); blot(0, 0, 6, 9, '#ff6a1a', '#8a2a08', 2); circle(0, -11, 5, '#ff8a1a', '#8a2a08', 2); shape([4, -12, 10, -10, 4, -8], '#ffe066', '#8a5a08', 1); for (sd = -1; sd <= 1; sd++) ln2(0, -15, sd * 4, -22, '#ffd34d', 2.4); circle(1.5, -12, 1.2, '#1a0a04');
  }); }
  function viperSign(b, x, y, s) { onB(b, x, y, s, function () { // Pustynna Żmija zwinięta w S
    ctx.lineCap = 'round'; [['#6a4a08', 9], ['#f7c948', 5.5]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ctx.moveTo(12, 16); ctx.bezierCurveTo(-24, 22, -14, 2, 0, 2); ctx.bezierCurveTo(16, 0, 14, -16, -3, -14); ctx.stroke(); }); ctx.lineCap = 'butt';
    blot(-7, -15, 7, 5, '#f7c948', '#6a4a08', 1.8); circle(-9, -16, 1.4, '#c8281a'); ln2(-13, -14, -18, -12, '#d8344a', 1.6);
  }); }
  function lambSign(b, x, y, s) { onB(b, x, y, s, function () { circle(0, 0, 21, '#ffe9a0', '#b8862a', 2.5); for (var i = 0; i < 7; i++) circle(Math.cos(i * 0.9) * 7 - 1, Math.sin(i * 0.9) * 5 + 2, 5, '#fff', '#a89f90', 1); blot(-1, 2, 8, 6, '#fff'); ln2(-6, 9, -6, 15, '#5a5048', 2.5); ln2(4, 9, 4, 15, '#5a5048', 2.5); blot(10, -5, 5, 5.5, '#f4e8d8', '#a89f90', 1.4); circle(11, -6, 1, '#1a1410'); ctx.strokeStyle = '#f0b83a'; ctx.lineWidth = 2; ellipsePath(9, -13, 6, 2); ctx.stroke(); }); }
  function robeOf(col, dark, trim, mark) { return function () { shape([-7, -21, 7, -21, 13, 0, -13, 0], col, dark, 1.8); ln2(-3.5, -20, -4.5, -1, trim, 2.6); ln2(3.5, -20, 4.5, -1, trim, 2.6); if (mark) mark(); }; }
  var PRIESTS = { // k: gatunek z drawFolk (13 sowa, 14 szpak); kapłani mówią tylko o swojej wierze
    home: [{ name: 'Ksiądz Sowa', k: 13, x: 330, cl: '#2a2a32', robe: robeOf('#fffdf4', '#a8a08c', '#e8b83a'), deco: function (x, y) { ln2(x - 7, y + 9, x + 7, y + 9, '#e8b83a', 3); },
      say: ['Niech Baranek was błogosławi!', 'Huu-huu! Baranek czuwa nad drogą.', 'Dobry uczynek to najlepsza tarcza.', 'Baranek kocha odważnych i łagodnych.', 'Weźcie różdżkę i moje błogosławieństwo.', 'Błogosławieni, którzy się dzielą.'] }],
    fox: [{ name: 'Ksiądz Zając', k: 8, x: 330, cl: '#2a2a32', robe: robeOf('#3f8a4a', '#1a4a22', '#ffe066'), deco: function (x, y) { ln2(x - 6, y + 8, x + 6, y + 8, '#fff', 3); },
      say: ['Baranek błogosławi hutnikom!', 'Hop, hop! Zapraszam na nabożeństwo.', 'Dzwon odlał nam mistrz z huty.', 'Niech Baranek prowadzi wasze łapki.', 'Kto innym pomaga, temu lżej na sercu.'] }],
    mole: [{ name: 'Kapłan Szpak', k: 14, x: 330, cl: '#3a1a18', robe: robeOf('#c8501a', '#5a1a08', '#ffd34d', function () { withCtx(ctx, function () { phoenixSign(ctx, 0, -9, 0.22); }); }), deco: function (x, y) { shape([x - 8, y - 6, x - 9, y - 19, x + 9, y - 19, x + 8, y - 6], '#1e1a22', '#000', 1.6); rr2(x - 8, y - 9, 16, 3, '#ffd34d'); },
      say: ['Feniks zawsze wstaje z popiołu!', 'Upadłeś? Wstań jak Feniks!', 'Jego ogień świeci w każdej latarni.', 'Ćwir! Niech Feniks ogrzeje wasze pióra.', 'Każdy koniec to nowy początek.'] }],
    sand: [{ name: 'Kapłan Jaszczur', k: 2, x: 330, cl: '#f4e6c4', robe: robeOf('#f8edd0', '#a8843a', '#2a9aa8'), deco: function (x, y) { blot(x, y - 7, 11, 6, '#2a9aa8', '#0f4a54', 1.6); blot(x, y - 11, 7, 4.5, '#3fb8c4', '#0f4a54', 1.4); withCtx(ctx, function () { viperSign(ctx, x, y - 9, 0.28); }); },
      say: ['Pustynna Żmija zna każdą ścieżkę.', 'Sssłuchajcie szeptu wydm…', 'Żmija zrzuca skórę i zaczyna od nowa.', 'Kto szanuje pustynię, znajdzie wodę.', 'Niech Żmija strzeże waszych kroków.'] }],
    snow: [0, 1].map(function (n) { return { name: n ? 'Kapłanka Lisica' : 'Kapłanka Zajęczyca', k: n ? 6 : 8, x: n ? 640 : 320, cl: '#ffffff', robe: robeOf('#ffffff', '#a8b4c0', n ? '#ff9a3a' : '#ffb84a'), deco: function (x, y, ox, oy, away) { ctx.strokeStyle = '#a8b4c0'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y - 1, 11, Math.PI * 1.02, Math.PI * 1.98, false); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); if (!away) circle(x, y - 11, 2.4, '#ff8a1a', '#a84a08', 1); },
      say: n ? ['Ognisko domowe nigdy nie gaśnie.', 'Dorzućcie drewienko, ogrzejcie łapki.', 'Gdzie płonie ogień, tam jest dom.', 'Zostawcie zimno za progiem.'] : ['Niech ciepło ogniska idzie z wami!', 'Pilnujemy ognia dniem i nocą.', 'Przy ognisku nikt nie jest sam.', 'Iskra na szczęście, wędrowcy!'] }; })
  };
  PRIESTS.coast = [{ name: 'Latarnica Wydra', k: 19, x: 330, cl: '#24405e', robe: robeOf('#f6f4ec', '#4a6078', '#d8483a'), deco: function (x, y) { blot(x, y - 8, 9.6, 3, '#24405e', '#122234', 1.2); rr2(x - 5, y - 20, 10, 11, '#ffe88a', '#34404a', 1.4); shape([x - 7, y - 20, x, y - 27, x + 7, y - 20], '#c0392b', '#34404a', 1.3); },
    say: ['Światło latarni prowadzi do domu.', 'Nawet w burzę ktoś na was czeka.', 'Weźcie iskrę latarni na drogę.', 'Mgła zawsze kiedyś opada.', 'Świećcie innym, a sami nie zabłądzicie.'] }];
  PRIESTS.golc = [{ name: 'Kapłan Golec', k: 20, x: 330, cl: '#2f7896', robe: robeOf('#4a94b0', '#1c4a5e', '#ffd2c0', function () { for (var i = -1; i <= 1; i++) { ln2(i * 6 - 3, -4, i * 6, -7, '#eafaff', 1.8); ln2(i * 6, -7, i * 6 + 3, -4, '#eafaff', 1.8); } }), deco: function (x, y) { for (var i = -2; i <= 2; i++) blot(x + i * 3.6, y - 11 + Math.abs(i) * 1.4, 2.8, 6, '#ffd2c0', '#a8685e', 1.1); },
    say: ['Wielka Fala przynosi i zabiera.', 'Szumi? To Fala mówi: dzień dobry.', 'Kto dzieli się rybą, nie zazna głodu.', 'Muszla pamięta każdą modlitwę.', 'Spokojnej wody, wędrowcy!'] }];
  PRIESTS.pond = [{ name: 'Kapłanka Aksolotlka', k: 17, x: 330, cl: '#7fd0e0', robe: robeOf('#f0e6cc', '#2a5a58', '#2f9a8a', function () { for (var i = -2; i <= 2; i++) { ctx.fillStyle = i % 2 ? '#a8402e' : '#d8a83a'; ctx.fillRect(i * 4.4 - 2, -5, 4, 3.4); } blot(0, -18, 7, 3.4, '#d8a83a', '#6a4a10', 1); circle(0, -17.4, 1.8, '#2f9a8a'); }), deco: function (x, y) { // wielki pióropusz
      for (var i = -4; i <= 4; i++) { var a = i * 0.27, l = 23 - Math.abs(i) * 1.2; ln2(x + Math.sin(a) * 6, y - 7, x + Math.sin(a) * l, y - 7 - Math.cos(a) * l, '#143c2e', 5); ln2(x + Math.sin(a) * 6, y - 7, x + Math.sin(a) * l, y - 7 - Math.cos(a) * l, i % 2 ? '#2f9a8a' : '#3aa85a', 3.2); circle(x + Math.sin(a) * l, y - 7 - Math.cos(a) * l, 1.7, i % 2 ? '#d8a83a' : '#a8402e'); }
      ln2(x - 9, y - 7, x + 9, y - 7, '#6a4a10', 5); ln2(x - 9, y - 7, x + 9, y - 7, '#e0b040', 3.2); circle(x, y - 7, 2.4, '#a8402e', '#4a140c', 0.9); },
    say: ['Woda spływa ze szczytu piramidy dla każdego.', 'Woda pamięta każdy dobry uczynek.', 'Zanurzcie łapki w źródle, przestaną boleć.', 'Kropla do kropli i będzie jezioro.', 'Niech was niesie spokojna fala.'] }];
  PRIESTS.gull = [{ name: 'Latarnik Mewa', k: 26, x: 330, cl: '#2f6fb0', robe: robeOf('#fafcfd', '#4a78a8', '#ffd34d'), deco: function (x, y) { blot(x, y - 8, 9.6, 3, '#2f6fb0', '#16365a', 1.2); shape([x - 7, y - 9, x, y - 19, x + 7, y - 9], '#fafcfd', '#4a78a8', 1.3); circle(x, y - 12, 2, '#ffd34d'); },
    say: ['Wiatr niesie tego, kto rozłoży skrzydła.', 'Światło nad portem świeci dla każdego.', 'Weźcie piórko na szczęście.', 'Kto odlatuje, ten zawsze może wrócić.', 'Dobrego wiatru, wędrowcy!'] }];
  function priestsOf() { return PRIESTS[CITY.own || CITY.theme || 'home'] || []; }
  function priestTalk(P, n, y0) { // co teraz mówi: nowe zdanie co 7 sekund, dwie kapłanki na zmianę
    var t = time / 7 + n * 0.5 + 0.1, k = Math.floor(t); return t - k < (priestsOf().length > 1 ? 0.45 : 0.72) ? P.say[(k * 7 + n) % P.say.length] : '';
  }
  function drawPriest(P, n, y0) {
    var near = nearHero(P.x, y0), say = priestTalk(P, n), f = { id: n, k: P.k, v: 1, x: 0, y: 0, r: 12, face: near ? Math.atan2(near.y - y0, near.x - P.x) : Math.PI / 2 + Math.sin(time * 0.7 + n) * 0.6, walk: 0, wait: 1, say: say, keeper: true, cl: P.cl, robe: P.robe, deco: P.deco };
    if (Math.sin(f.face) < -0.4) f.face = Math.cos(f.face) < 0 ? Math.PI * 0.95 : 0.15;
    ctx.save(); ctx.translate(P.x, y0); ctx.scale(1.35, 1.35); drawFolk(f); ctx.restore(); text(P.name, P.x, y0 + 30, 12, '#ffe9b0');
  }
  function nearHero(x, y) { var b = null, bd = 150 * 150; players.forEach(function (p) { var d = dist2(p.x, p.y, x, y); if (d < bd && !p.auto) { bd = d; b = p; } }); return b; }

  // ---------------------------------------------------------------------------
  // Przygody (quest): tła, rzeczy na planszy i paski u góry
  // ---------------------------------------------------------------------------
  function withCtx(b, fn) { var keep = ctx; ctx = b; try { fn(); } finally { ctx = keep; } } // rysuje zwykłymi funkcjami na tle
  function rr2(x, y, w, h, col, line, lw) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw || 2; ctx.strokeRect(x, y, w, h); } }
  function ln2(x0, y0, x1, y1, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function foodIcon(id, x, y, s) { // i0..i5 składniki, d0..d3 dania, węgiel i klucz
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); var i;
    if (id === 'i0') { shape([-7, -4, 7, -4, 0, 12], '#f08a2a', '#9a4a0c', 1.6); ln2(-3, 0, 2, 1, '#c8641a', 1.2); for (i = -1; i <= 1; i++) ln2(0, -4, i * 5, -12, '#4a9a3a', 3); }
    else if (id === 'i1') { rr2(-3.5, -1, 7, 10, '#f6ecd6', '#8a7a5a', 1.4); ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#b5703a'; ctx.fill(); ctx.strokeStyle = '#5a3210'; ctx.lineWidth = 1.6; ctx.stroke(); circle(-4, -4, 1.8, '#e8c89a'); circle(3, -5.5, 1.5, '#e8c89a'); }
    else if (id === 'i2') { shape([-11, 6, 10, 6, 10, -2, -2, -9], '#ffd34d', '#a87a10', 1.6); circle(-3, 1, 2.2, '#d9a020'); circle(4, 2, 1.7, '#d9a020'); circle(2, -3.5, 1.4, '#d9a020'); }
    else if (id === 'i3') { circle(0, 1, 9, '#e0402e', '#7a1810', 1.6); for (i = 0; i < 5; i++) ln2(0, -7, Math.cos(i * 1.257) * 5, -7 + Math.sin(i * 1.257) * 3, '#3f8a34', 2.4); circle(-3, -1.5, 1.7, 'rgba(255,255,255,0.6)'); }
    else if (id === 'i4') { blot(0, 1, 7.5, 9.5, '#fff6e4', '#a8926a', 1.6); circle(-2.4, -2.5, 1.7, '#ffffff'); }
    else if (id === 'i5') { circle(-2.6, 1.5, 7, '#6fbf3a', '#2f6a1a', 1.5); circle(2.6, 1.5, 7, '#6fbf3a', '#2f6a1a', 1.5); blot(0, 2, 6.5, 6.4, '#7fcf48'); ln2(0, -5, 1.5, -11, '#5a3a1a', 2); blot(5, -9, 3.6, 1.8, '#4a9a3a'); }
    else if (id === 'd0') { blot(0, -1, 12, 5, '#e88a3a', '#fff', 2.4); ctx.beginPath(); ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, 20, 13, 0); ctx.closePath(); ctx.fillStyle = '#4a78c0'; ctx.fill(); ctx.strokeStyle = '#1e3a6a'; ctx.lineWidth = 1.6; ctx.stroke(); blot(0, -1, 10.5, 3.6, '#e88a3a'); circle(-4, -1.5, 1.7, '#ffb060'); circle(3, -0.5, 1.7, '#8a4a1a'); }
    else if (id === 'd1') { circle(0, 0, 12, '#d99a4a', '#8a5418', 1.8); circle(0, 0, 9, '#ffd860'); for (i = 0; i < 5; i++) circle(Math.cos(i * 1.257) * 5.5, Math.sin(i * 1.257) * 5.5, 2.3, '#d83a2a'); ln2(-9, -7, 9, 7, 'rgba(140,80,20,0.6)', 1.2); ln2(9, -7, -9, 7, 'rgba(140,80,20,0.6)', 1.2); }
    else if (id === 'd2') { shape([-11, 9, 11, 9, 11, -2, -11, -2], '#f3c9a0', '#8a5a34', 1.6); rr2(-11, 2, 22, 2.4, '#fff'); blot(0, -3, 11.5, 4, '#ff9ac0', '#a84a72', 1.4); circle(0, -8, 3, '#d8283a', '#7a1020', 1.2); }
    else if (id === 'd3') { blot(0, 3, 12, 6, '#7a8a3a', '#3e4a18', 1.8); circle(-4, 1, 2.2, '#9aaa50'); circle(3, 3, 1.7, '#9aaa50'); for (i = -1; i <= 1; i++) { ctx.strokeStyle = 'rgba(120,150,60,0.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(i * 5, -4); ctx.quadraticCurveTo(i * 5 + 4, -8, i * 5, -12); ctx.stroke(); } }
    else if (id === 'coal') { crag(ctx, 0, 0, 9, 0.4, COAL_PAL, true); }
    else { ctx.lineCap = 'round'; [['#6a4a08', 6.5], ['#ffcf3a', 3.6]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ctx.arc(-7, 0, 5, 0, 7); ctx.moveTo(-2, 0); ctx.lineTo(12, 0); ctx.moveTo(11, 0); ctx.lineTo(11, 5); ctx.moveTo(6, 0); ctx.lineTo(6, 4); ctx.stroke(); }); ctx.lineCap = 'butt'; }
    ctx.restore();
  }
  function drawEgg(x, y, s, crack) { // zielone jajo w złote plamki
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); if (crack > 0) ctx.rotate(Math.sin(time * (8 + crack * 14)) * 0.12 * crack);
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.bezierCurveTo(12, -15, 15, 12, 0, 13); ctx.bezierCurveTo(-15, 12, -12, -15, 0, -17); ctx.closePath(); ctx.fillStyle = '#4fb08a'; ctx.fill(); ctx.strokeStyle = '#1c5a44'; ctx.lineWidth = 2; ctx.stroke();
    [[-4, -5, 2.6], [5, 0, 3], [-3, 6, 2.4], [3, -9, 1.8]].forEach(function (q) { circle(q[0], q[1], q[2], '#ffd860'); }); blot(-4.5, -9, 2, 3.4, 'rgba(255,255,255,0.45)');
    if (crack > 0.2) { ctx.strokeStyle = '#123a2c'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(-4, 1); ctx.lineTo(-1, -4); if (crack > 0.5) { ctx.lineTo(4, 2); ctx.lineTo(8, -3); } if (crack > 0.75) { ctx.moveTo(-1, -4); ctx.lineTo(1, -12); } ctx.stroke(); }
    ctx.restore();
  }
  function drawDragonling(x, y, s, face, walk, say) { // mały smok wykluty z jaja
    var fx = Math.cos(face) >= 0 ? 1 : -1, hop = Math.abs(Math.sin(walk)) * 3, fl = Math.sin(time * 9) * 5, sd, i, G = '#58bf94', D0 = '#1f6a50';
    shadow(x, y + 10, 12 * s); ctx.save(); ctx.translate(x, y + 10 - hop); ctx.scale(s * fx, s);
    ctx.lineCap = 'round'; [[D0, 8], [G, 5]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.quadraticCurveTo(-20, -2, -20, -14 + fl * 0.4); ctx.stroke(); }); ctx.lineCap = 'butt'; shape([-24, -13 + fl * 0.4, -20, -22 + fl * 0.4, -16, -13 + fl * 0.4], '#ffb347', '#8a5010', 1.3);
    shape([-4, -17, -20, -30 - fl, -13, -20 - fl * 0.4, -18, -14 - fl * 0.3, -6, -11], '#ffcf6a', '#8a5a10', 1.5);
    for (sd = -1; sd <= 1; sd += 2) blot(sd * 5, -1 + Math.sin(walk) * sd * 1.5, 4.5, 3, G, D0, 1.4);
    blot(0, -10, 10, 10.5, G, D0, 1.8); blot(3, -8, 6, 7.5, '#fbeeb0'); for (i = 0; i < 3; i++) ln2(-1, -11 + i * 3.4, 7, -11 + i * 3.4, 'rgba(160,130,50,0.5)', 1.1);
    blot(9, -11, 3, 2.4, G, D0, 1.2); circle(4, -25, 10, G, D0, 1.8); for (sd = 0; sd < 2; sd++) shape([-3 + sd * 6, -33, -4 + sd * 6, -41, 1 + sd * 6, -34], '#fff0c0', '#8a7030', 1.2); for (i = 0; i < 3; i++) shape([-7 - i, -30 + i * 6, -12 - i, -28 + i * 6, -7 - i, -25 + i * 6], '#ffb347', '#8a5010', 1);
    blot(12, -22, 6, 5, '#7fd6b0', D0, 1.4); circle(15, -24, 1, D0); circle(7, -28, 3.6, '#fff', D0, 1.2); circle(8, -28, 1.9, '#1a1410'); circle(8.7, -28.8, 0.7, '#fff'); ctx.strokeStyle = D0; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(12, -21, 3, 0.3, 2.4); ctx.stroke();
    if (say || Math.sin(time * 0.9) > 0.93) { ctx.save(); ctx.translate(20, -20); ctx.rotate(Math.PI / 2); drawFlameTongue(0, 0, 13 + Math.sin(time * 30) * 3); ctx.restore(); }
    ctx.restore();
  }
  function drawHold(p) { // co bohater niesie nad głową
    if (p.down || p.hold === 'coal') return; var y = p.y - (p.hero.top || 30) - 14 + Math.sin(time * 5) * 1.5;
    if (p.hold === 'egg') drawEgg(p.x, y - 2, 1, 0); else foodIcon(p.hold.slice(0, 3) === 'key' ? 'key' : p.hold, p.x, y, 1.15);
  }
  function qBar(x, w, frac, col, label) { ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(x - 3, 59, w + 6, 16); ctx.fillStyle = col; ctx.fillRect(x, 62, w * clamp(frac, 0, 1), 10); text(label, x + w / 2, 67, 11, '#fff'); }
  function qTip(items, y, col) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - 240, y - 15, 480, 30); hint(items, W / 2, y, 17, col || '#fff'); }

  // --- Nocny Pociąg: cały okres toru (TRACK) z okolicą jest na jednym obrazku, który się powtarza
  var CAR_COL = [['#a8392e', '#5a1610'], ['#2f7a52', '#123e28'], ['#3a5fa8', '#16305e']], COAL_PAL = ['#0c0b10', '#1e1c24', '#2e2b36', '#444050', '#6a6678'], sootT = 0, trackCv = null;
  function paintNight(b) { b.fillStyle = '#22382f'; b.fillRect(0, 0, W, H); }
  function makeTrackCv() {
    var cw = Math.round(TRACK.dx), seed = 777, i, j, k, x, y, P = TRACK.P, items = [], oy = 300 + CAR.rows / 2;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function gap(x, y) { var d = 1e9, n, o; for (n = 0; n < P.length; n += 3) for (o = -1; o <= 1; o++) d = Math.min(d, dist2(x, y, P[n][0] + o * TRACK.dx, P[n][1] + oy)); return Math.sqrt(d); }
    trackCv = newCanvas(cw, H);
    withCtx(trackCv.getContext('2d'), function () {
      function wrap(fn) { for (var o = -1; o <= 1; o++) { ctx.save(); ctx.translate(o * cw, 0); fn(); ctx.restore(); } }
      function rail(off, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (var n = 0; n < P.length; n++) { var px = P[n][0] - Math.sin(P[n][2]) * off, py = P[n][1] + oy + Math.cos(P[n][2]) * off; if (n) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
      rr2(0, 0, cw, H, '#2b4a3a');
      for (i = 0; i < 90; i++) { x = sr() * cw; y = sr() * H; var rx = 30 + sr() * 60, ry = 14 + sr() * 26, c0 = i % 3 ? 'rgba(20,38,34,0.35)' : 'rgba(80,120,84,0.2)'; wrap(function () { blot(x, y, rx, ry, c0); }); }
      for (i = 0; i < 700; i++) { x = sr() * cw; y = sr() * H; ln2(x, y, x - 2 + sr() * 4, y - 5, i % 2 ? 'rgba(110,150,100,0.35)' : 'rgba(14,28,24,0.45)', 1.4); }
      ctx.lineJoin = 'round';
      wrap(function () { rail(0, '#1c2722', 66); rail(0, '#4d4a4c', 56); rail(0, '#5c585a', 44); });
      for (i = 0; i < 1500; i++) { k = P[Math.floor(sr() * P.length)]; var of = (sr() - 0.5) * 50; x = k[0] - Math.sin(k[2]) * of; y = k[1] + oy + Math.cos(k[2]) * of; circle(((x % cw) + cw) % cw, y, 1 + sr() * 1.4, i % 2 ? '#75707a' : '#3a373c'); }
      wrap(function () { for (i = 0; i < TRACK.len; i += 15.6) { k = trackAt(i); ctx.save(); ctx.translate(k.x, k.y + oy); ctx.rotate(k.a); rr2(-3.6, -24, 7.2, 48, '#4a3322', '#2a1a10', 1); ctx.restore(); }
        [-15, 15].forEach(function (o) { rail(o, '#24262c', 6); rail(o, '#8a92a0', 3.4); rail(o - 0.6, '#c8d0dc', 1.1); }); });
      // okolica: świerki, skały, krzaki, latarnie i domki; nic nie stoi przy samych torach
      for (j = 0; j < 9; j++) for (i = 0; i < 24; i++) {
        x = (i + 0.15 + sr() * 0.7) * cw / 24; y = 40 + (j + sr() * 0.8) * 62; var v = sr(), g = Math.min(gap(x, y), gap(x, y - 34) + 4), t = sr();
        if (g > 118 && t < 0.13) items.push({ x: x, y: y, v: v, k: 'house' }); else if (g > 92 && t < 0.7) items.push({ x: x, y: y, v: v, k: 'pine', r: 12 }); else if (g > 74) items.push({ x: x, y: y, v: v, k: t < 0.8 ? 'rock' : 'bush' }); else if (g > 52 && t > 0.8) items.push({ x: x, y: y, v: v, k: 'lamp' });
      }
      items.sort(function (a, b) { return a.y - b.y; });
      items.forEach(function (o) { wrap(function () {
        if (o.k === 'pine') drawPine({ x: o.x, y: o.y, r: 11, v: o.v });
        else if (o.k === 'rock') { shadow(o.x, o.y + 8, 16); crag(ctx, o.x, o.y, 11 + o.v * 8, o.v, ROCK_PAL.under); }
        else if (o.k === 'bush') { shadow(o.x, o.y + 5, 14); circle(o.x - 6, o.y, 8, '#234a30', '#10261a', 1.4); circle(o.x + 6, o.y - 1, 9, '#2c5a38', '#10261a', 1.4); }
        else if (o.k === 'house') { shadow(o.x, o.y + 3, 26); rr2(o.x - 18, o.y - 20, 36, 22, '#6a5a50', '#1e1614', 2); shape([o.x - 23, o.y - 18, o.x - 9, o.y - 38, o.x + 9, o.y - 38, o.x + 23, o.y - 18], '#5a3040', '#1e1014', 2); rr2(o.x - 12, o.y - 14, 8, 9, '#ffd86a', '#2a1a10', 1.4); rr2(o.x + 3, o.y - 14, 8, 16, '#3a2418', '#1a100a', 1.4); }
        else { rr2(o.x - 1.5, o.y - 24, 3, 26, '#20222a'); rr2(o.x - 4, o.y - 31, 8, 9, '#ffe08a', '#20222a', 1.5); }
      }); });
      rr2(0, 0, cw, H, 'rgba(18,22,70,0.3)'); // noc; światła rysowane na wierzchu
      items.forEach(function (o) { if (o.k === 'lamp' || o.k === 'house') wrap(function () { var hx = o.k === 'lamp' ? o.x : o.x - 8, hy = o.k === 'lamp' ? o.y - 27 : o.y - 9; glow(hx, hy, o.k === 'lamp' ? 62 : 36, '255,205,110', 0.5); circle(hx, hy, 3, '#fff3c0'); }); });
    });
  }
  function drawCar(i, P) { // wagon z góry; (0, 0) = środek, x do przodu
    var h = CAR.half, w = CAR.wide, k, C, jig = Math.sin(time * 17 + i * 2) * 0.7;
    ctx.save(); ctx.translate(P.x + 3, P.y + 11); ctx.rotate(P.a); ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(-h - 2, -w - 2, 2 * h + (i === 4 ? 18 : 4), 2 * w + 4); ctx.restore();
    ctx.save(); ctx.translate(P.x, P.y + 5); ctx.rotate(P.a); for (k = -1; k <= 1; k += 2) { rr2(k * 34 - 13, -w - 3, 26, 2 * w + 6, '#15161a', '#08080a', 2); }
    C = i < 3 ? CAR_COL[i] : i === 3 ? ['#4a505c', '#15181e'] : ['#2f6a56', '#0e2a20']; rr2(-h, -w, 2 * h, 2 * w, shadeHex(C[0], -0.45), C[1], 3); ctx.restore(); // bok wagonu
    ctx.save(); ctx.translate(P.x, P.y + jig); ctx.rotate(P.a);
    if (i < 3) { // otwarta platforma: deski, złota obwódka i ławeczki w rogach
      rr2(-h, -w, 2 * h, 2 * w, C[0], C[1], 3); rr2(-h + 5, -w + 5, 2 * h - 10, 2 * w - 10, shadeHex('#b98a52', i * 0.06 - 0.1), '#e8c56a', 2);
      for (k = -h + 17; k < h - 8; k += 12) ln2(k, -w + 6, k, w - 6, 'rgba(60,34,10,0.35)', 1.4);
      for (k = 0; k < 4; k++) rr2((k % 2 ? 1 : -1) * 30 - 13, k < 2 ? -w + 6 : w - 13, 26, 7, shadeHex(C[0], 0.12), C[1], 1.5);
      ctx.save(); ctx.rotate(-P.a); text(String(3 - i), 0, 1, 24, 'rgba(255,246,214,0.5)', 'center', false); ctx.restore();
    } else if (i === 3) { // tender: skrzynia z węglem po jednej stronie, przejście po drugiej
      rr2(-h, -w, 2 * h, 2 * w, C[0], C[1], 3); for (k = -h + 14; k < h; k += 14) ln2(k, -4, k, w - 4, 'rgba(0,0,0,0.25)', 1.5);
      rr2(-40, -w + 3, 80, w - 8, '#15131a', '#8a92a0', 2.5); for (k = 0; k < 15; k++) crag(ctx, -34 + (k * 19) % 69, -w + 9 + (k * 11) % 20, 7 + k % 3 * 2, k * 0.13 % 1, COAL_PAL, true);
      rr2(-h, -9, 5, 18, '#e8c56a'); rr2(h - 5, -9, 5, 18, '#e8c56a');
    } else { // lokomotywa: budka z paleniskiem, kocioł, komin, lampa i zgarniacz
      var F = quest.fire / 100; ctx.fillStyle = 'rgba(255,240,170,0.13)'; ctx.beginPath(); ctx.moveTo(74, -6); ctx.lineTo(210, -52); ctx.lineTo(210, 52); ctx.lineTo(74, 6); ctx.closePath(); ctx.fill();
      shape([58, -w + 4, 84, 0, 58, w - 4], '#b8322a', '#4a100c', 2.5); for (k = -2; k <= 2; k++) ln2(60, k * 10, 78 - Math.abs(k) * 7, k * 3, '#f0c860', 2);
      rr2(-h, -w, h + 8, 2 * w, C[0], C[1], 3); rr2(-h + 5, -w + 5, h - 6, 2 * w - 10, '#8a6a42', '#e8c56a', 2); for (k = -h + 16; k < 0; k += 12) ln2(k, -w + 6, k, w - 6, 'rgba(50,28,8,0.35)', 1.4);
      rr2(8, -24, 56, 48, '#23262c', '#0a0b0e', 3); rr2(8, -14, 56, 9, 'rgba(255,255,255,0.12)'); [16, 34, 54].forEach(function (g) { rr2(g, -24, 4.5, 48, '#d0a03a'); });
      circle(44, 0, 13, '#3a3e46', '#0a0b0e', 3); circle(44, 0, 7, '#08080a'); circle(26, 0, 6, '#f0c860', '#6a4a10', 2); circle(70, 0, 7, '#fff6c0', '#8a6a10', 2.5);
      circle(2, 0, 22 + Math.sin(time * 14) * 3, 'rgba(255,140,40,' + (0.14 + 0.3 * F) + ')'); rr2(0, -15, 9, 30, '#0e0a08', '#8a8a94', 2.5);
      if (F > 0.03) { ctx.save(); ctx.translate(4, 0); ctx.rotate(-Math.PI / 2); for (k = -1; k <= 1; k++) drawFlameTongue(k * 9, 2, (6 + 15 * F) * (0.8 + 0.25 * Math.sin(time * 13 + k * 2))); ctx.restore(); }
    }
    ctx.restore();
  }
  function trainGround(q) {
    if (!trackCv) makeTrackCv();
    var cam = trainCam(q.s), k = Math.floor(cam / TRACK.dx), Ps = trainPoses(q.s), i, a, b, o, x;
    for (; k * TRACK.dx - cam < W; k++) ctx.drawImage(trackCv, k * TRACK.dx - cam, 0, TRACK.dx + 0.7, H);
    if (q.off) drawCar(q.off.i, carPose(q.off.c, cam));
    for (i = q.first; i < 4; i++) { // złącza: wąskie kładki z poręczami
      a = carXY(Ps[i], CAR.half - 3, 0); b = carXY(Ps[i + 1], 3 - CAR.half, 0); o = Math.atan2(b[1] - a[1], b[0] - a[0]); x = Math.sqrt(dist2(a[0], a[1], b[0], b[1]));
      ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(o); rr2(0, -12, x, 24, '#6a6e78', '#1a1c20', 2.5); for (k = 4; k < x; k += 7) ln2(k, -10, k, 10, 'rgba(0,0,0,0.35)', 1.5); rr2(0, -13, x, 3, '#c8a040'); rr2(0, 10, x, 3, '#c8a040'); ctx.restore();
    }
    for (i = q.first; i < 5; i++) drawCar(i, Ps[i]);
    if (state === 'play' && (sootT = (sootT + 1) % 5) === 0) { a = carXY(Ps[4], 44, 0); fxParticle({ x: a[0], y: a[1] - 8, vx: -Ps[4].c * 70 * q.v, vy: -Ps[4].s * 50 * q.v - 38, life: 1.1, max: 1.1, col: q.fire > 40 ? 'rgba(225,225,235,0.5)' : 'rgba(120,120,130,0.35)', size: rand(8, 16) }); }
    if (q.hook > 0) { a = carXY(Ps[q.first], CAR.half + 14, 0); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(a[0], a[1], 21, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(a[0], a[1], 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q.hook); ctx.stroke(); }
  }
  function trainTop(q) {
    var i, a, s, x, y, p, cam = trainCam(q.s), Ps = trainPoses(q.s), carry = false, warn = false;
    q.thr.forEach(function (T) { var k = 1 - T.t / 0.4, c = carXY(Ps[4], T.x + 14 + (2 - T.x - 14) * k, T.y * (1 - k)); crag(ctx, c[0], c[1] - Math.sin(k * Math.PI) * 20 - 6 * (1 - k), 11, 0.4, COAL_PAL); }); // gruda leci do paleniska
    for (s = nextArch(q.s - 500); s < q.s + 1500; s = nextArch(s + 1)) { // skalne łuki nad torem
      a = trackAt(s); x = a.x - cam; y = a.y + 300 + CAR.rows / 2; if (x < -60 || x > W + 60) continue;
      ctx.globalAlpha = players.some(function (o) { return !o.down && Math.abs(o.x - x) < 48 && Math.abs(o.y - y) < 95; }) ? 0.45 : 1; // nad bohaterem łuk jest przezroczysty
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 12, y - 50, 40, 116); for (i = 0; i < 7; i++) crag(ctx, x + Math.sin(i * 2.3) * 4, y - 62 + i * 21, i === 0 || i === 6 ? 25 : 19, i * 0.37 % 1, ROCK_PAL.under);
      ctx.globalAlpha = 1;
    }
    for (i = 0; i < players.length; i++) { p = players[i]; if (p.hold === 'coal') carry = true; if (!p.down && p.arch < 125 && p.arch > 0) { warn = true; if (!p.duck && Math.floor(time * 7) % 4) hint([{ b: 'sq' }, 'schyl się!'], clamp(p.x, 90, W - 90), Math.max(92, p.y - (p.hero.top || 30) - 26), 15, '#ffd34d'); } }
    if (carry || q.fire < 45) { a = carXY(Ps[carry ? 4 : 3], carry ? 0 : 0, carry ? 0 : -18); ctx.save(); ctx.translate(a[0], a[1] - 46 + Math.sin(time * 7) * 5); ctx.rotate(Math.PI / 2); drawArrow(0, 0, 1, '#ffb050', '#5a2a04'); ctx.restore(); }
    if (q.hook > 0) { a = carXY(Ps[q.first], CAR.half + 14, 0); text('ODCZEPIAJĄ WAGON!', clamp(a[0], 110, W - 120), Math.max(94, a[1] - 40), 15, Math.floor(time * 6) % 2 ? '#ff6b4a' : '#ffe066'); }
    if (!warn && q.fire < 25 && Math.floor(time * 4) % 2) qTip(['Ogień gaśnie! Węgiel do pieca:', { b: 'x' }], 523, '#ffb050');
  }
  function trainHud(q) { qBar(20, 380, q.dist / TRAIN_GOAL, '#8a6ad0', 'DO KRETOWISKA: ' + Math.floor(100 * q.dist / TRAIN_GOAL) + '%'); qBar(430, 220, q.fire / 100, q.fire < 25 ? '#6a7a9a' : '#ff8a2a', 'OGIEŃ W PIECU'); text('Wagony: ' + (3 - q.first) + ' z 3', 750, 67, 14, q.first ? '#ffb0a0' : '#fff'); }
  // Bohater niesie grudę węgla: trzyma ją obiema łapkami przed sobą, broń jest schowana; po dojściu do pieca wrzuca ją do środka
  function coalThrow(p) { return quest && quest.thr ? quest.thr.filter(function (T) { return T.s === p.slot; })[0] : null; }
  function carriesCoal(p) { return questVisible() && (p.hold === 'coal' || !!coalThrow(p)); }
  function drawCoalCarry(p, x, by, r) {
    var T = coalThrow(p), c = Math.cos(p.face), s = Math.sin(p.face), d = r * 0.72 + (T ? 9 * Math.min(1, (0.4 - T.t) * 8) : 0), hx = x + c * d, hy = by + r * 0.42 + s * r * 0.4 + (T ? -7 : Math.abs(Math.sin(p.walk)) * 1.5), A = { p: p, x: x, y: by }, w = 10.5, q = Math.abs(s) * 0.4 + 0.6;
    if (s < -0.3) hy -= r * 0.35;
    if (!T) { crag(ctx, hx, hy, 13, 0.4, COAL_PAL); circle(hx - 4, hy - 6, 1.8, 'rgba(200,205,230,0.75)'); }
    [-1, 1].forEach(function (k) { var px = hx + k * w * q, py = hy + 5; drawArm(A, px, py, k); drawPaw(A, px, py); });
  }

  // --- Złoty Zamek: bal u Księżniczki Wioletki
  function drawViola(x, y, scared, crown) { // siedmioletnia córka króla: fioletowa sukienka z kokardą, dwa warkocze
    var sw = Math.sin(time * 2) * 1.5, sd, k, up = scared ? -13 + Math.sin(time * 14) * 2 : 3, sk = '#f3cda8', hr = '#7a4522', hd = '#3e200c', hy = y - 23;
    shadow(x, y + 13, 13); for (sd = -1; sd <= 1; sd += 2) blot(x + sd * 4.5, y + 12, 4, 2.8, '#c83a7a', '#5a1232', 1.2);
    for (sd = -1; sd <= 1; sd += 2) { for (k = 0; k < 4; k++) circle(x + sd * (11 + k * 0.6), hy + 3 + k * 5 + sw * 0.2 * k, 3.5 - k * 0.3, hr, hd, 1); shape([x + sd * 13 - 5, hy + 20, x + sd * 13 + 5, hy + 25, x + sd * 13 + 5, hy + 20, x + sd * 13 - 5, hy + 25], '#ffd34d', '#7a5a08', 0.9); }
    shape([x - 5, y - 13, x + 5, y - 13, x + 9, y - 2, x + 14, y + 10, x + 7, y + 12, x, y + 10.5, x - 7, y + 12, x - 14, y + 10, x - 9, y - 2], '#9a5ad8', '#48207a', 2); shape([x - 3, y - 4, x + 3, y - 4, x + 6, y + 10, x - 6, y + 10], '#d8b4f8'); ln2(x - 12, y + 7, x + 12, y + 7, '#ffd34d', 1.8); ln2(x - 8, y - 3.5, x + 8, y - 3.5, '#ff8ac0', 3); circle(x, y - 3.5, 2.4, '#ffd34d', '#7a5a08', 0.8);
    for (sd = -1; sd <= 1; sd += 2) { ctx.lineCap = 'round'; ln2(x + sd * 5.5, y - 10, x + sd * 12, y - 6 + up, '#48207a', 6); ln2(x + sd * 5.5, y - 10, x + sd * 12, y - 6 + up, '#b07ae8', 4); ctx.lineCap = 'butt'; circle(x + sd * 12.5, y - 5 + up, 2.7, sk, '#9a6238', 1); circle(x + sd * 6.5, y - 11, 3.8, '#b07ae8', '#48207a', 1.2); }
    circle(x, hy, 10.5, hr, hd, 1.5); circle(x, hy + 1.5, 8.6, sk, '#9a6238', 1); ctx.beginPath(); ctx.arc(x, hy - 0.5, 9.6, Math.PI * 1.03, -0.1, false); ctx.quadraticCurveTo(x + 2, hy - 6, x - 9.4, hy - 1); ctx.closePath(); ctx.fillStyle = hr; ctx.fill();
    for (sd = -1; sd <= 1; sd += 2) { circle(x + sd * 3.4, hy + 1.5, 1.9, '#fff'); circle(x + sd * 3.4, hy + 1.7, 1.25, '#4a2a7a'); circle(x + sd * 3.1, hy + 1.1, 0.5, '#fff'); circle(x + sd * 5.6, hy + 4.4, 1.5, 'rgba(255,120,130,0.55)'); }
    if (scared) blot(x, hy + 6, 1.8, 2.2, '#8a2a3a'); else { ctx.strokeStyle = '#8a3a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, hy + 4.2, 2.4, 0.2, Math.PI - 0.2); ctx.stroke(); }
    if (crown) shape([x - 7, hy - 7, x - 8, hy - 15, x - 3.5, hy - 11, x, hy - 17, x + 3.5, hy - 11, x + 8, hy - 15, x + 7, hy - 7], '#ffd34d', '#8a6210', 1.3); else shape([x - 8, hy - 13, x, hy - 9, x + 8, hy - 13, x + 8, hy - 6.5, x, hy - 9, x - 8, hy - 6.5], '#ff8ac0', '#8a2a5a', 1.2);
    text('KSIĘŻNICZKA WIOLETKA', x, hy - 22, 11, '#ffd34d');
  }
  var CAPE_COL = [['#d0342c', '#6e120e'], ['#2f6fd8', '#12305e'], ['#35a04a', '#114a1e']], roofCv = null;
  function paintBallroom(b, sr) {
    withCtx(b, function () {
      var x, y, i; rr2(0, 0, W, H, '#3a1c24');
      for (y = 0; y < 13; y++) for (x = 0; x < 28; x++) rr2(34 + x * 32, 150 + y * 29, 32, 29, (x + y) % 2 ? '#e9d3a4' : '#c99a5e');
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ellipsePath(480, 330, 300, 120); ctx.fill(); ctx.strokeStyle = 'rgba(150,40,50,0.55)'; ctx.lineWidth = 6; ellipsePath(480, 330, 330, 140); ctx.stroke();
      rr2(34, 56, 892, 96, '#7a3244', '#3a1018', 3); for (x = 50; x < 920; x += 24) rr2(x, 60, 3, 88, 'rgba(255,220,150,0.13)'); rr2(34, 143, 892, 10, '#e8c56a', '#7a5a1a', 2);
      [190, 300, 660, 770].forEach(function (wx) { ctx.beginPath(); ctx.moveTo(wx - 26, 140); ctx.lineTo(wx - 26, 92); ctx.arc(wx, 92, 26, Math.PI, 0); ctx.lineTo(wx + 26, 140); ctx.closePath(); ctx.fillStyle = '#1b2350'; ctx.fill(); ctx.strokeStyle = '#e8c56a'; ctx.lineWidth = 4; ctx.stroke(); for (i = 0; i < 5; i++) circle(wx - 16 + i * 8, 84 + i * 37 % 40, 1.3, '#fff'); ln2(wx, 68, wx, 140, '#e8c56a', 2); });
      rr2(424, 62, 112, 90, '#a8232f', '#e8c56a', 4); rr2(452, 70, 56, 74, '#d9a72a', '#6a4a08', 3); rr2(459, 80, 42, 44, '#b02a3a'); rr2(446, 118, 68, 14, '#d9a72a', '#6a4a08', 2); circle(452, 68, 6, '#ffe07a', '#6a4a08', 2); circle(508, 68, 6, '#ffe07a', '#6a4a08', 2);
      for (i = 0; i < 2; i++) { x = i ? 926 : 34; rr2(x - 12, 60, 24, 440, '#f0e4cc', '#9a8a6a', 2); for (y = 75; y < 490; y += 34) rr2(x - 7, y, 14, 3, 'rgba(120,100,60,0.3)'); }
      [[200, 505], [330, 505], [630, 505], [760, 505]].forEach(function (q) { rr2(q[0] - 45, q[1] - 14, 90, 22, '#fff', '#b8a888', 2); for (i = 0; i < 5; i++) circle(q[0] - 34 + i * 17, q[1] - 14, 5, ['#e74c3c', '#f1c40f', '#8a5ac0', '#e88a3a', '#6fbf3a'][i], '#5a3a1a', 1.2); });
    });
  }
  function hatOn(g, x, y) { // nakrycie głowy, maska i korona złodzieja
    var t = -g.top;
    if (g.crown) { shape([x - 9, y - 5, x - 10, y - 16, x - 4, y - 10, x, y - 19, x + 4, y - 10, x + 10, y - 16, x + 9, y - 5], '#f7c948', '#8a6a10', 1.6); return; }
    if (g.hat === 0) { rr2(x - 7, y - 25, 14, 18, '#2a2433', '#0c0a10', 1.6); blot(x, y - 7, 13, 3, '#2a2433', '#0c0a10', 1.6); rr2(x - 7, y - 12, 14, 3, '#d0342c'); }
    else if (g.hat === 1) { blot(x, y - 7, 14, 4, '#7a4a8a', '#3a1a48', 1.6); blot(x, y - 11, 8, 5.5, '#7a4a8a', '#3a1a48', 1.6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 4, y - 11); ctx.quadraticCurveTo(x + 7, y - 28, x + 18, y - 25); ctx.stroke(); ctx.lineCap = 'butt'; }
    else { shape([x, y - 9, x - 13, y - 16, x - 12, y - 3], '#ff7eb6', '#a03468', 1.6); shape([x, y - 9, x + 13, y - 16, x + 12, y - 3], '#ff7eb6', '#a03468', 1.6); circle(x, y - 9, 3.4, '#ffb0d4', '#a03468', 1.4); }
  }
  function maskOn(g, x, y) { var c = g.mask ? ['#f2c230', '#7a5a08'] : ['#dfe6ee', '#6a7480']; for (var sd = -1; sd <= 1; sd += 2) { blot(x + sd * 4.4, y - 1.6, 4.8, 3.8, c[0], c[1], 1.4); circle(x + sd * 3.9, y - 1.5, 1.9, '#17120f'); circle(x + sd * 3.9 - 0.6, y - 2.2, 0.6, '#fff'); } }
  function drawBallGuest(g) {
    var o = { id: g.id, k: g.k, v: [1, 2, 4, 5, 7, 8, 1, 2][g.id], r: 12, x: g.x, y: g.y, face: g.face, walk: g.walk, wait: g.wait, say: g.say, deco: function (x, y, ox, oy, away) { if (!away) maskOn(g, x + ox * 0.9, y); hatOn(g, x, y); },
      cape: function () { var C = CAPE_COL[g.cape], sw = Math.sin(time * 4 + g.id) * 2; shape([-7, -22, 7, -22, 15 + sw, 0, -15 + sw, 0], C[0], C[1], 2); } };
    drawFolk(o); if (g.no) { ln2(g.x - 6, g.y - 58, g.x + 6, g.y - 46, '#ff6b6b', 4); ln2(g.x + 6, g.y - 58, g.x - 6, g.y - 46, '#ff6b6b', 4); }
  }
  function makeRoofCv() {
    roofCv = document.createElement('canvas'); roofCv.width = W + 88; roofCv.height = H; withCtx(roofCv.getContext('2d'), function () {
      var x, y, n; rr2(0, 0, W + 88, H, '#8a4334'); for (y = 104, n = 0; y < H + 22; y += 22, n++) for (x = -44 + n % 2 * 22; x < W + 90; x += 44) { ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x, y - 8); ctx.quadraticCurveTo(x + 22, y + 10, x + 44, y - 8); ctx.lineTo(x + 44, y - 22); ctx.closePath(); ctx.fillStyle = ['#a8523c', '#9c4a38', '#b25a40'][(n * 2 + Math.round((x + 44) / 44) % 2) % 3]; ctx.fill(); ctx.strokeStyle = '#5e2618'; ctx.lineWidth = 1.6; ctx.stroke(); }
    });
  }
  function ballGround(q) {
    var i, g, x;
    if (q.phase === 'roofs') { // nocne dachy
      if (!roofCv) makeRoofCv(); ctx.drawImage(roofCv, -(q.roll % 88), 0);
      ctx.fillStyle = '#141a3c'; ctx.fillRect(0, 0, W, 98); circle(780, 84, 20, '#fff3c0'); circle(772, 80, 17, '#141a3c'); for (i = 0; i < 26; i++) circle(i * 137 % W, 60 + i * 29 % 34, 1.2, '#fff'); ctx.fillStyle = '#5e2618'; ctx.fillRect(0, 96, W, 7);
      for (i = -1; i < 5; i++) { x = i * 260 - q.roll % 260 + 90; rr2(x, 74, 26, 34, '#7a6a60', '#3a2a24', 2.5); rr2(x - 3, 70, 32, 7, '#9a8a7e', '#3a2a24', 2); }
      for (i = 0; i < q.gaps.length; i++) { g = q.gaps[i]; rr2(g.x, 96, g.w, H, '#0c0e1e'); rr2(g.x - 6, 96, 7, H, '#d08a6a', '#4a1e12', 1.5); rr2(g.x + g.w - 1, 96, 7, H, '#d08a6a', '#4a1e12', 1.5); for (x = 0; x < 4; x++) { circle(g.x + 22, 160 + x * 105, 15, 'rgba(255,210,100,0.13)'); circle(g.x + 22, 160 + x * 105, 3.4, '#ffd86a'); } }
      return;
    }
    for (i = 0; i < q.places.length; i++) { g = q.places[i]; x = g.x;
      if (g.k === 'curtain') { rr2(x - 32, 58, 64, 6, '#e8c56a', '#7a5a1a', 2); for (var k = 0; k < (g.open ? 2 : 5); k++) blot(x - 24 + k * (g.open ? 48 : 12), 108, 8, 46, k % 2 ? '#a83a8a' : '#c04aa0', '#561646', 1.6); if (g.open) text(g.has ? '!' : '…', x, 116, 24, '#ffe066'); }
      else if (g.k === 'vase') { shadow(x, g.y + 16, 16); blot(x, g.y, 14, 18, '#4a8ad0', '#1a3a6a', 2); blot(x, g.y - 17, 8, 3, '#2a5a9a', '#1a3a6a', 1.6); if (!g.open) for (k = -1; k <= 1; k++) { ln2(x, g.y - 17, x + k * 9, g.y - 36, '#3f8a34', 2.5); circle(x + k * 9, g.y - 38, 5, ['#ff7eb6', '#ffe066', '#ff9a4a'][k + 1], '#7a3a2a', 1.3); } }
      else { shadow(x, g.y + 16, 20); rr2(x - 22, g.y, 44, 16, '#fff', '#b8a888', 2); rr2(x - 17, g.y - 12, 34, 13, '#ffd0e0', '#a84a72', 1.6); rr2(x - 11, g.y - 23, 22, 12, '#fff0c8', '#a88a4a', 1.6); circle(x, g.y - 26, 4, '#d8283a', '#7a1020', 1.3); if (g.open) shape([x - 22, g.y - 26, x, g.y - 6, x - 22, g.y + 2], '#e9d3a4'); }
    }
    drawViola(480, 160, q.clues[0] + q.clues[1] + q.clues[2] < 3 && Math.floor(time / 3) % 3 === 0, false);
  }
  function ballTop(q) {
    var i, g, p, near;
    if (q.phase === 'roofs') { for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'culprit') { g = enemies[i]; if (g.mode === 'tired') text('Uff… uff…', g.x, g.y - 62, 15, '#fff'); else { ctx.save(); ctx.translate(g.x, g.y - 74 + Math.sin(time * 8) * 4); ctx.rotate(Math.PI / 2); drawArrow(0, 0, 1, '#ffe066', '#5a3a04'); ctx.restore(); } } return; }
    for (i = 0; i < q.guests.length; i++) if (q.guests[i].say) drawTalk(q.guests[i]);
    for (i = 0; i < players.length; i++) { p = players[i]; if (p.down) continue; near = null;
      q.places.forEach(function (o) { if (!o.open && dist2(o.x, o.y, p.x, p.y) < 62 * 62) near = [o.x, o.y - 62, 'zajrzyj']; });
      if (!near) { var bd = 58 * 58; q.guests.forEach(function (o) { var d = dist2(o.x, o.y, p.x, p.y); if (d < bd && !o.say) { bd = d; near = [o.x, o.y - 66, q.clues[0] && q.clues[1] && q.clues[2] ? 'to on!' : 'pytaj']; } }); }
      if (near) hint([{ b: 'x' }, near[2]], clamp(near[0], 80, W - 80), Math.max(94, near[1]), 14, '#fff'); }
    // notes ze śladami
    var T = q.guests[q.thief], n = q.clues[0] + q.clues[1] + q.clues[2]; ctx.fillStyle = 'rgba(30,18,10,0.85)'; ctx.fillRect(330, 478, 300, 44); ctx.strokeStyle = '#e8c56a'; ctx.lineWidth = 2; ctx.strokeRect(330, 478, 300, 44); text('ZŁODZIEJ MA:', 392, 500, 13, '#ffe9b0');
    for (i = 0; i < 3; i++) { var cx = 484 + i * 52; ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(cx - 21, 481, 42, 38); if (!q.clues[i]) { text('?', cx, 501, 22, '#a89878'); continue; }
      if (i === 0) shape([cx - 7, 486, cx + 7, 486, cx + 15, 515, cx - 15, 515], CAPE_COL[T.cape][0], CAPE_COL[T.cape][1], 2); else if (i === 1) hatOn({ hat: T.hat }, cx, 517 + (T.hat === 2 ? -6 : 0)); else { ctx.save(); ctx.translate(cx, 502); ctx.scale(1.8, 1.8); maskOn(T, 0, 0); ctx.restore(); } }
    if (n === 3) text('Wskażcie go!', 480, 466, 15, Math.floor(time * 3) % 2 ? '#ffe066' : '#fff');
  }
  function ballHud(q) { if (q.phase === 'roofs') { for (var i = 0; i < enemies.length; i++) if (enemies[i].type === 'culprit') qBar(W / 2 - 160, 320, enemies[i].hp / enemies[i].maxhp, '#f2c230', 'ZŁODZIEJ KORONY'); return; } var t = Math.max(0, Math.ceil(q.left)); qBar(W / 2 - 180, 360, q.left / [260, 215, 180, 150, 130][diff], t < 30 ? '#e0402e' : '#8a5ac0', 'DO PÓŁNOCY: ' + Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + t % 60); }

  // --- Śpiący Olbrzym
  function paintGiant(b, sr) {
    withCtx(b, function () {
      var i, x, y; rr2(0, 0, W, H, '#6aa84a'); for (i = 0; i < 260; i++) grassTuft(ctx, sr() * W, 80 + sr() * 440, 2 + Math.floor(sr() * 3), sr() < 0.5 ? '#4f8a38' : '#8ac860');
      for (i = 0; i < 40; i++) { x = 30 + sr() * 110; y = 90 + sr() * 420; for (var k = 0; k < 5; k++) circle(x + Math.cos(k * 1.257) * 3, y + Math.sin(k * 1.257) * 3, 2, ['#fff', '#ffb0d4', '#ffe066'][i % 3]); circle(x, y, 1.8, '#e0a020'); }
      blot(570, 312, 400, 176, 'rgba(0,0,0,0.18)');
      [[196, 232], [196, 372]].forEach(function (q) { blot(q[0], q[1], 48, 46, '#6a4322', '#2e1a08', 4); blot(q[0] - 22, q[1], 22, 44, '#8a5a30', '#2e1a08', 3); for (i = -1; i <= 1; i++) ln2(q[0] + 10, q[1] + i * 14, q[0] + 32, q[1] + i * 14, '#e8c56a', 3); }); // buty
      ctx.fillStyle = '#4a5a8a'; ctx.strokeStyle = '#1e2648'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(226, 186); ctx.lineTo(420, 168); ctx.lineTo(420, 436); ctx.lineTo(226, 420); ctx.closePath(); ctx.fill(); ctx.stroke(); ln2(230, 302, 380, 302, '#1e2648', 5);
      blot(505, 302, 158, 152, '#c8503a', '#5a1a10', 5); // brzuch w kraciastej koszuli
      ctx.save(); ellipsePath(505, 302, 155, 149); ctx.clip(); for (i = 0; i < 9; i++) { rr2(350 + i * 38, 140, 12, 330, 'rgba(255,220,120,0.32)'); rr2(340, 150 + i * 38, 340, 12, 'rgba(90,20,20,0.28)'); } rr2(338, 288, 330, 28, '#6a4322', '#2e1a08', 3); rr2(476, 280, 56, 44, '#e8b83a', '#6a4a08', 4); ctx.restore();
      rr2(472, 366, 72, 56, '#a83a2a', '#5a1a10', 3); ln2(478, 374, 538, 374, '#ffe0a0', 2.5); // kieszeń
      ctx.lineCap = 'round'; [['#5a1a10', 62], ['#b8442e', 53]].forEach(function (c) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.beginPath(); ctx.moveTo(690, 180); ctx.quadraticCurveTo(600, 118, 490, 168); ctx.moveTo(690, 428); ctx.quadraticCurveTo(610, 486, 520, 470); ctx.stroke(); }); ctx.lineCap = 'butt';
      [[470, 180], [498, 468]].forEach(function (q) { blot(q[0], q[1], 32, 27, '#f0b890', '#8a4a28', 4); for (i = 0; i < 3; i++) ln2(q[0] - 30, q[1] - 9 + i * 9, q[0] - 12, q[1] - 9 + i * 9, '#8a4a28', 2.5); });
      blot(836, 302, 92, 128, '#f0b890', '#8a4a28', 5); [168, 438].forEach(function (y0) { blot(836, y0, 24, 20, '#f0b890', '#8a4a28', 4); blot(836, y0, 12, 9, '#d8906a'); }); // głowa i uszy
      ctx.fillStyle = '#3a5aa8'; ctx.strokeStyle = '#16265a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(872, 186); ctx.quadraticCurveTo(940, 200, 960, 300); ctx.quadraticCurveTo(940, 410, 872, 420); ctx.quadraticCurveTo(904, 302, 872, 186); ctx.closePath(); ctx.fill(); ctx.stroke(); for (i = 0; i < 4; i++) circle(914, 232 + i * 46, 7, '#ffe066');
      ctx.fillStyle = '#c8783a'; ctx.strokeStyle = '#6a3410'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(800, 194); for (i = 0; i <= 8; i++) ctx.quadraticCurveTo(668 - Math.sin(i / 8 * Math.PI) * 40 + (i % 2) * 14, 190 + i * 27, 690 - Math.sin(i / 8 * Math.PI) * 44, 200 + i * 26); ctx.quadraticCurveTo(790, 420, 800, 412); ctx.quadraticCurveTo(768, 302, 800, 194); ctx.closePath(); ctx.fill(); ctx.stroke(); // broda
      for (i = 0; i < 12; i++) { ctx.strokeStyle = i % 2 ? '#a85c26' : '#e0985a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(780, 214 + i * 16); ctx.quadraticCurveTo(730, 210 + i * 17, 678 + (i % 3) * 10, 214 + i * 16); ctx.stroke(); }
      blot(822, 302, 23, 27, '#e08a62', '#8a4a28', 4);
      for (i = 0; i < 80; i++) { x = 170 + sr() * 750; y = i % 2 ? 92 + sr() * 24 : 494 + sr() * 22; ln2(x, y + 9, x, y - 9, '#2f6a24', 3); shape([x, y - 9, x - 7, y - 3, x, y], '#3f8a30', '#1e4a14', 1); shape([x, y - 6, x + 7, y, x, y + 3], '#3f8a30', '#1e4a14', 1); } // pokrzywy
    });
  }
  function giantGround(q) {
    var i, k, sn = q.woke <= 0 && q.ph < SNORE_ON, sd, br = Math.sin(time * 1.6) * 3;
    for (sd = -1; sd <= 1; sd += 2) { var ey = 302 + sd * 52; // oczy i brwi
      if (q.woke > 0) { circle(850, ey, 17, '#fff', '#8a4a28', 3); circle(844, ey + Math.sin(time * 5) * 5, 8, '#3a2412'); circle(841, ey - 3, 2.5, '#fff'); } else { ctx.strokeStyle = '#6a3410'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(856, ey, 15, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke(); }
      ctx.strokeStyle = '#a85c26'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(876, ey - 17); ctx.quadraticCurveTo(882 + (q.woke > 0 ? 6 : 0), ey, 876, ey + 17); ctx.stroke(); }
    blot(782, 302, sn ? 13 + br : 6, sn ? 19 + br : 14, '#5a1a1a', '#8a4a28', 3);
    if (sn) for (i = 0; i < 3; i++) { k = (time * 0.8 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(772 - k * 110, 302, 14 + k * 40, Math.PI * 0.75, Math.PI * 1.25); ctx.stroke(); ctx.globalAlpha = 1; }
    for (i = 0; i < 3; i++) { k = q.keys[i]; if (k.in || k.by >= 0) continue; circle(k.x, k.y, 20 + Math.sin(time * 5 + i) * 3, 'rgba(255,230,100,0.35)'); foodIcon('key', k.x, k.y + Math.sin(time * 4 + i) * 2, 1.5); }
  }
  function drawKnob(o) { circle(o.x, o.y + 3, o.r + 2, 'rgba(0,0,0,0.3)'); circle(o.x, o.y, o.r + 2, '#e8c890', '#6a4a20', 3); circle(o.x, o.y, o.r - 4, null, '#a8844a', 2); for (var i = 0; i < 4; i++) circle(o.x + (i % 2 ? 3.5 : -3.5), o.y + (i < 2 ? -3.5 : 3.5), 2, '#5a3a14'); }
  function drawGiantChest(o) { var i, op = quest && quest.opened || 0; shadow(o.x, o.y + 18, 30); rr2(o.x - 28, o.y - 14, 56, 32, '#8a5a30', '#3a2412', 3); if (op >= 3) { circle(o.x, o.y - 16, 22, 'rgba(255,220,90,0.5)'); shape([o.x - 28, o.y - 34, o.x + 28, o.y - 34, o.x + 24, o.y - 46, o.x - 24, o.y - 46], '#a8703a', '#3a2412', 3); for (i = 0; i < 7; i++) circle(o.x - 18 + i * 6, o.y - 16 - i % 2 * 5, 5, '#ffd34d', '#8a6a10', 1.4); } else { ctx.beginPath(); ctx.moveTo(o.x - 28, o.y - 14); ctx.quadraticCurveTo(o.x, o.y - 42, o.x + 28, o.y - 14); ctx.closePath(); ctx.fillStyle = '#a8703a'; ctx.fill(); ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 3; ctx.stroke(); } for (i = 0; i < 3; i++) { rr2(o.x - 21 + i * 16, o.y - 8, 10, 12, i < op ? '#7dffb0' : '#ffcf3a', '#5a4008', 1.8); circle(o.x - 16 + i * 16, o.y - 2, 1.8, '#3a2412'); } }
  function giantTop(q) {
    var i, p, sn = q.woke <= 0 && q.ph < SNORE_ON; if (waveState !== 'fight') return;
    if (q.woke > 0) text('KTO MNIE ŁASKOCZE?!', 700, 150, 30, '#ff6b4a'); else if (sn) text('CHRRRR…', 640 + Math.sin(time * 2) * 6, 150, 30 + Math.sin(time * 6) * 3, '#ffffff'); else text('…cicho…', 640, 150, 20, '#c8d8ff');
    if (q.warn > 0 || q.tilt > 0) { qTip(['OLBRZYM SIĘ PRZEWRACA! Trzymajcie się wielkich guzików'], 116, Math.floor(time * 6) % 2 ? '#ffe066' : '#ff9a5a'); for (i = 0; i < 3; i++) { ctx.save(); ctx.translate(330 + i * 160, 300 + q.dir * (90 + Math.sin(time * 9) * 8)); ctx.rotate(q.dir * Math.PI / 2); ctx.globalAlpha = 0.65; drawArrow(0, 0, 1, '#ffb050', '#5a2a04'); ctx.restore(); ctx.globalAlpha = 1; } GIANT_KNOBS.forEach(function (k) { circle(k[0], k[1], 40 + Math.sin(time * 8) * 3, null, 'rgba(125,255,176,0.8)', 3); }); }
    if (!sn && q.woke <= 0 && q.warn <= 0 && q.tilt <= 0) hint(['trzymaj', { b: 'sq' }, 'i idź po cichu'], 480, 112, 15, '#c8d8ff');
    for (i = 0; i < players.length; i++) { p = players[i]; if (p.duck && !p.down) text('cii…', p.x + 24, p.y - p.hero.top - 4, 12, '#c8d8ff'); if (p.brace) text('trzymam się!', p.x, p.y - p.hero.top - 14, 12, '#7dffb0');
      if (p.hold && p.hold.slice(0, 3) === 'key') { ctx.save(); ctx.translate(GIANT_CHEST[0], GIANT_CHEST[1] - 74 + Math.sin(time * 7) * 5); ctx.rotate(Math.PI / 2); drawArrow(0, 0, 1, '#ffe066', '#5a3a04'); ctx.restore(); }
      else q.keys.forEach(function (k) { if (!k.in && k.by < 0 && dist2(k.x, k.y, p.x, p.y) < 44 * 44) { hint(['trzymaj', { b: 'x' }], k.x, k.y - 42, 14, '#fff'); if (p.keyT > 0) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(k.x, k.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.keyT / 0.9); ctx.stroke(); } } }); }
  }
  function giantHud(q) { var sn = q.woke <= 0 && q.ph < SNORE_ON, f = sn ? 1 - q.ph / SNORE_ON : 1 - (q.ph - SNORE_ON) / (SNORE_T - SNORE_ON); qBar(20, 270, f, sn ? '#3aa04a' : '#c8402e', sn ? 'CHRAPIE: BIEGAJCIE!' : 'CICHO: SKRADAJCIE SIĘ!'); qBar(330, 290, q.noise / 100, q.noise > 70 && Math.floor(time * 6) % 2 ? '#ffffff' : q.noise > 50 ? '#ff7a3a' : '#f2c230', 'HAŁAS'); text('Klucze: ' + q.opened + ' z 3', 690, 67, 14, '#ffe066'); text('Pobudki: ' + q.wakes + ' z 3', 810, 67, 14, q.wakes ? '#ffb0a0' : '#fff'); }

  // --- Turniej
  function paintFair(b, sr) {
    withCtx(b, function () {
      var i, x; rr2(0, 0, W, H, '#5a9a42'); for (var y = 0; y < 14; y++) for (x = 0; x < 28; x++) rr2(34 + x * 32, 80 + y * 32, 32, 32, (x + y) % 2 ? '#78ba58' : '#70b050'); for (i = 0; i < 160; i++) grassTuft(ctx, sr() * W, 130 + sr() * 390, 2, sr() < 0.5 ? '#5a9a42' : '#98d478');
      rr2(0, 56, W, 58, '#8a5a30', '#3a2412', 3); for (x = 0; x < W; x += 60) ln2(x, 56, x, 114, 'rgba(40,20,8,0.4)', 2);
      for (i = 0; i < 17; i++) drawFolk({ id: i, k: i % 9, v: (i * 3 + 1) % 10, x: 34 + i * 56, y: 98, r: 12, face: Math.PI / 2, walk: 0, wait: 1, say: '' }); rr2(0, 104, W, 13, '#c8503a', '#5a1a10', 2); for (x = 0; x < W; x += 40) shape([x, 116, x + 40, 116, x + 20, 132], ['#f2c230', '#3a78c8', '#d0342c', '#35a04a'][x / 40 % 4], '#3a2412', 1.4);
    });
  }
  function fairGround(q) {
    var i, t, F = FAIR_FLAGS;
    if (q.ev === 0) { rr2(394, 128, 8, 390, '#c98a4a', '#5a3a1e', 2); for (i = 0; i < q.targets.length; i++) { t = q.targets[i]; shadow(t.x, t.y + t.r + 6, t.r); ln2(t.x, t.y, t.x - 9, t.y + t.r + 9, '#6a4322', 4); ln2(t.x, t.y, t.x + 9, t.y + t.r + 9, '#6a4322', 4); for (var k = 0; k < 4; k++) circle(t.x, t.y, t.r * (1 - k * 0.24), t.gold ? ['#ffcf3a', '#fff3c0', '#ffb020', '#fff'][k] : ['#d0342c', '#fff', '#d0342c', '#ffe066'][k], k ? null : t.gold ? '#8a6a10' : '#5a1410', 2.5); } }
    else if (q.ev === 1) { ctx.strokeStyle = 'rgba(214,184,120,0.85)'; ctx.lineWidth = 40; ctx.lineJoin = 'round'; ctx.beginPath(); F.forEach(function (f, n) { if (n) ctx.lineTo(f[0], f[1]); else ctx.moveTo(f[0], f[1]); }); ctx.closePath(); ctx.stroke(); ctx.lineJoin = 'miter'; slows.forEach(function (z) { blot(z.x, z.y, z.r, z.r * 0.66, '#6a4a2a', '#4a3018', 2); }); }
    else if (q.ev === 2) { blot(480, 334, 74, 30, '#6a4a2a', '#4a3018', 3); var mx = 480 - q.rope * 150; ln2(480, 270, 480, 370, '#fff', 3); [['#5a3a14', 9], ['#d9b070', 5]].forEach(function (c) { ln2(mx - 330, 322, mx + 330, 322, c[0], c[1]); }); shape([mx - 8, 320, mx + 8, 320, mx, 350], '#e0342c', '#6e120e', 2); }
    else { rr2(480, 134, 446, 384, '#eaf2f8'); for (i = 0; i < 12; i++) blot(480, 142 + i * 34, 20, 18, i % 2 ? '#ffffff' : '#dfe9f2', '#a8bccc', 2); rr2(34, 134, 446, 384, 'rgba(234,242,248,0.55)'); for (i = 0; i < 3; i++) { blot(440, 190 + i * 130, 9, 6, '#fff', '#a8bccc', 1.5); } }
  }
  function fairTop(q) {
    var i, p, t, F = FAIR_FLAGS, E = FAIR[q.ev];
    if (q.ev === 1) { F.forEach(function (f, n) { ln2(f[0], f[1], f[0], f[1] - 50, '#6a4322', 4); shape([f[0], f[1] - 50, f[0] + 26, f[1] - 41, f[0], f[1] - 32], n ? '#f2c230' : '#d0342c', '#3a2412', 1.8); text(String(n + 1), f[0] + 8, f[1] - 41, 13, '#fff'); });
      if (q.ph === 'go') for (i = 0; i < players.length; i++) { p = players[i]; t = q.runs[p.slot]; if (t < F.length * FAIR_LAPS) { t = F[t % F.length]; var a = Math.atan2(t[1] - p.y, t[0] - p.x); ctx.save(); ctx.translate(p.x + Math.cos(a) * 42, p.y + Math.sin(a) * 42); ctx.rotate(a); drawArrow(0, 0, 1, p.col.main, '#1a1a1a'); ctx.restore(); circle(t[0], t[1], 30 + i * 5 + Math.sin(time * 7) * 3, null, p.col.main, 3); } } }
    for (i = 0; i < q.balls.length; i++) circle(q.balls[i].x, q.balls[i].y - 4, 7, '#fff', '#9ab4c8', 1.8);
    for (i = 0; i < q.foes.length; i++) if (q.foes[i].stun > 0) blot(q.foes[i].x, q.foes[i].y - 28, 13, 9, '#fff', '#9ab4c8', 1.5);
    for (i = 0; i < players.length; i++) if (players[i].stun > 0) blot(players[i].x, players[i].y - 18, 13, 9, '#fff', '#9ab4c8', 1.5);
    if (state !== 'play' || waveState !== 'fight' && waveState !== 'clear') return;
    if (q.ph === 'ready') { ctx.fillStyle = 'rgba(20,14,8,0.82)'; ctx.fillRect(170, 200, 620, 130); ctx.strokeStyle = '#e8c56a'; ctx.lineWidth = 3; ctx.strokeRect(170, 200, 620, 130); text('KONKURENCJA ' + (q.ev + 1) + ' z 4', W / 2, 222, 14, '#cbb88e'); text(E[0], W / 2, 250, 30, '#ffe066'); text(E[1] + (q.ev === 0 && q.need ? ' Potrzeba: ' + q.need + '.' : ''), W / 2, 282, 16, '#fff'); text(q.t > 0 ? String(Math.ceil(q.t)) : 'START!', W / 2, 311, 24, '#7dffb0'); }
    else if (q.ph === 'end' && waveState === 'fight') { var P = players.slice().sort(function (x, y) { return q.pts[y.slot] - q.pts[x.slot]; }); ctx.fillStyle = 'rgba(20,14,8,0.86)'; ctx.fillRect(230, 180, 500, 110 + P.length * 27); ctx.strokeStyle = q.won ? '#7dffb0' : '#ff9a7a'; ctx.lineWidth = 3; ctx.strokeRect(230, 180, 500, 110 + P.length * 27);
      text(q.won ? 'WYGRANA! +1 GWIAZDKA' : 'TYM RAZEM SIĘ NIE UDAŁO', W / 2, 207, 24, q.won ? '#7dffb0' : '#ffb09a'); fairStars(q, W / 2, 240, 17); P.forEach(function (o, n) { circle(330, 278 + n * 27, 10, ['#ffd34d', '#dfe6ee', '#d08a4a', '#8a8a94'][n], '#3a2412', 1.6); text(String(n + 1), 330, 278 + n * 27, 12, '#2a1a08', 'center', false); text(o.hero.name, 352, 278 + n * 27, 16, o.col.light, 'left'); text(q.pts[o.slot] + ' pkt', 640, 278 + n * 27, 16, '#ffd34d', 'right'); }); }
    else if (q.ev === 2 && q.ph === 'go') { hint(['Szybko, szybko:', { b: 'x' }, '!'], W / 2, 220, 24, Math.floor(time * 8) % 2 ? '#ffe066' : '#fff'); }
  }
  function fairStars(q, x, y, r) { for (var i = 0; i < 4; i++) { ctx.beginPath(); for (var k = 0; k < 10; k++) { var a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + (i - 1.5) * r * 2.4 + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = i < q.stars ? '#ffd34d' : 'rgba(255,255,255,0.14)'; ctx.fill(); ctx.strokeStyle = i < q.stars ? '#8a6a10' : '#77706a'; ctx.lineWidth = 1.6; ctx.stroke(); } }
  function fairHud(q) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(14, 58, W - 28, 19); fairStars(q, 66, 67, 7); var s = q.ep[0] + q.ep[1] + q.ep[2] + q.ep[3], go = q.ph === 'go';
    text(FAIR[q.ev][0], 210, 67, 13, '#ffe066'); if (go) text('CZAS: ' + Math.max(0, Math.ceil(q.t)), W - 80, 67, 14, q.t < 6 ? '#ff7a5a' : '#fff');
    if (q.ev === 0 && !q.need) return;
    if (q.ev === 0) text('Trafienia: ' + s + ' z ' + q.need, 480, 67, 14, s >= q.need ? '#7dffb0' : '#fff'); else if (q.ev === 1) text('Lis: ' + (q.fox ? q.fox.run : 0) + ' z ' + FAIR_FLAGS.length * FAIR_LAPS + '   Wy: ' + Math.max.apply(null, q.runs), 480, 67, 14); else if (q.ev === 3) text('Wy: ' + s + '   Lisy: ' + q.foe, 480, 67, 14, s > q.foe ? '#7dffb0' : '#ffb0a0'); else text(q.rope > 0 ? 'Prowadzicie!' : 'Ciągnijcie mocniej!', 480, 67, 14, q.rope > 0 ? '#7dffb0' : '#ffb0a0');
  }

  // --- Kuchnia Grubego Szopa
  function paintKitchen(b, sr) {
    withCtx(b, function () {
      var i, x, y; rr2(0, 0, W, H, '#3a2214'); for (y = 0; y < 19; y++) for (x = 0; x < 29; x++) if (y < 5) rr2(34 + x * 31, 118 + y * 21, 31, 21, (x + y) % 2 ? '#e8e2d4' : '#b8c8cc'); for (y = 0; y < 15; y++) for (x = 0; x < 9; x++) rr2(34 + x * 112 - (y % 2) * 40, 223 + y * 20, 112, 20, ['#b8804a', '#ae7642', '#c08a54'][(x + y * 2) % 3], 'rgba(70,40,16,0.35)', 1.2);
      rr2(0, 223, 34, 300, '#3a2214'); rr2(926, 118, 34, 410, '#3a2214'); rr2(34, 56, 892, 50, '#c8503a', '#5a1a10', 2); for (x = 34; x < 926; x += 36) rr2(x, 58, 18, 46, 'rgba(255,240,220,0.35)');
      rr2(34, 100, 892, 50, '#a8703a', '#4a2a10', 3); rr2(34, 98, 892, 14, '#e0b070', '#4a2a10', 2);
      for (i = 0; i < 6; i++) { var K = KITCHEN_BOX[i]; rr2(K[0] - 34, 92, 68, 52, '#c98a4a', '#5a3a1e', 3); rr2(K[0] - 28, 97, 56, 27, '#6a4322'); for (x = 0; x < 3; x++) foodIcon('i' + i, K[0] - 17 + x * 17, 110, 1); text(FOODS[i], K[0], 135, 12, '#fff'); }
      rr2(872, 470, 56, 40, '#6a7078', '#2a2e34', 3); blot(900, 470, 28, 7, '#3a3e46', '#2a2e34', 2.5); text('KOSZ', 900, 494, 12, '#fff');
    });
  }
  function kitchenGround(q) {
    var i, k, p;
    for (i = 0; i < 2; i++) { p = q.pots[i]; var x = KITCHEN_POT[i][0], y = 112; circle(x, y + 8, 40, 'rgba(255,140,40,0.2)'); rr2(x - 34, y + 20, 68, 16, '#3a3e46', '#14161a', 2.5); for (k = -1; k <= 1; k++) drawFlameTongue(x + k * 17, y + 34, 11 + Math.sin(time * 12 + k) * 3);
      ctx.beginPath(); ctx.moveTo(x - 32, y - 10); ctx.quadraticCurveTo(x - 32, y + 25, x, y + 25); ctx.quadraticCurveTo(x + 32, y + 25, x + 32, y - 10); ctx.closePath(); ctx.fillStyle = '#5a606a'; ctx.fill(); ctx.strokeStyle = '#1e2228'; ctx.lineWidth = 3; ctx.stroke(); blot(x, y - 10, 32, 9, p.dish === 3 ? '#7a8a3a' : p.a >= 0 ? '#e8a04a' : '#8ac0d8', '#1e2228', 3);
      if (p.dish >= 0) { circle(x, y - 14, 25 + Math.sin(time * 6) * 2, 'rgba(255,255,200,0.5)'); foodIcon('d' + p.dish, x, y - 15, 1.7); } else { if (p.a >= 0) foodIcon('i' + p.a, x - 13, y - 12, 1.1); if (p.b >= 0) { foodIcon('i' + p.b, x + 13, y - 12, 1.1); ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y - 12, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.t / COOK_T); ctx.stroke(); } } }
    var ck = { id: 2, k: 10, v: 1, x: 480, y: 116, r: 12, face: Math.PI / 2 + Math.sin(time) * 0.4, walk: 0, wait: 1, say: q.talkT > 0 ? q.talk : '', deco: function (x, y) { blot(x, y - 11, 9, 7, '#fff', '#a8a8b0', 1.6); rr2(x - 7, y - 10, 14, 5, '#fff', '#a8a8b0', 1.4); } };
    ctx.save(); ctx.translate(480, 128); ctx.scale(1.3, 1.2); ctx.translate(-480, -128); drawFolk(ck); ctx.restore();
  }
  function drawQTable(o) { shadow(o.x, o.y + 18, 48); rr2(o.x - 38, o.y + 6, 7, 18, '#5a3a1e'); rr2(o.x + 31, o.y + 6, 7, 18, '#5a3a1e'); rr2(o.x - 46, o.y - 15, 92, 24, '#f4ead4', '#8a6a4a', 2.5); for (var i = 0; i < 6; i++) rr2(o.x - 45 + i * 15.2, o.y + 3, 7.6, 6, '#d0342c'); circle(o.x - 30, o.y - 6, 5, '#fff', '#a8a8b0', 1.4); blot(o.x + 24, o.y - 6, 9, 5, '#fff', '#a8a8b0', 1.4); }
  function kitchenTop(q) {
    var i, g, k;
    for (i = 0; i < 6; i++) { g = q.guests[i]; if (!g) continue; k = g.y - 62; if (g.end > 0) { text(g.mad ? 'Hmpf!' : 'Mniam!', g.x, k + 4, 17, g.mad ? '#ff9080' : '#7dffb0'); if (!g.mad) foodIcon('d' + g.dish, g.x + 24, g.y + 18, 1); continue; }
      ctx.fillStyle = 'rgba(255,252,240,0.96)'; ctx.fillRect(g.x - 48, k - 19, 96, 38); shape([g.x - 6, k + 19, g.x + 6, k + 19, g.x, k + 27], 'rgba(255,252,240,0.96)', '#6a5a3a', 1.2); ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = 2; ctx.strokeRect(g.x - 48, k - 19, 96, 38);
      foodIcon('d' + g.dish, g.x - 29, k - 2, 1.15); text('=', g.x - 9, k - 2, 13, '#6a5a3a', 'center', false); foodIcon('i' + g.dish * 2, g.x + 9, k - 2, 0.85); foodIcon('i' + (g.dish * 2 + 1), g.x + 32, k - 2, 0.85); var f = g.left / g.max; rr2(g.x - 45, k + 13, 90 * f, 4, f > 0.5 ? '#3aa04a' : f > 0.25 ? '#e8a020' : Math.floor(time * 6) % 2 ? '#ff4a3a' : '#a01a10'); }
    if (q.talkT > 0) { ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(250, 492, 460, 28); text('Gruby Szop: ' + q.talk, 480, 506, 15, '#ffe9b0'); }
  }
  function kitchenHud(q) { qBar(20, 420, q.served / q.goal, '#3aa04a', 'PODANE DANIA: ' + q.served + ' z ' + q.goal); text('Głodni wyszli: ' + q.angry + ' z ' + q.max, 560, 67, 14, q.angry ? '#ffb0a0' : '#fff'); hint([{ b: 'x' }, 'weź / wrzuć / podaj'], 790, 67, 13, '#ffe9b0'); }

  // --- Smocze Jajo
  function eggGround(q) {
    var i, P = EGG_PARTS[q.part], f, k;
    for (i = 0; i < P.fires.length; i++) { f = P.fires[i]; circle(f[0], f[1], 85, 'rgba(255,180,70,' + (0.13 + 0.03 * Math.sin(time * 6 + i)) + ')'); circle(f[0], f[1], 85, null, 'rgba(255,200,110,0.4)', 2); for (k = 0; k < 8; k++) circle(f[0] + Math.cos(k * 0.785) * 19, f[1] + Math.sin(k * 0.785) * 11, 5, '#8a8a90', '#3a3a40', 1.5); ln2(f[0] - 12, f[1] + 4, f[0] + 12, f[1] - 4, '#5a3a1e', 6); ln2(f[0] - 12, f[1] - 4, f[0] + 12, f[1] + 4, '#6a4322', 6); for (k = -1; k <= 1; k++) drawFlameTongue(f[0] + k * 8, f[1] + 3, 22 + Math.sin(time * 11 + k * 2 + i) * 6 - Math.abs(k) * 7); }
    if (q.part === 2) { var N = EGG_NEST; for (k = 0; k < 26; k++) { var a = k * 0.62, r0 = 44 + k % 3 * 6; ln2(N[0] + Math.cos(a) * r0, N[1] + 8 + Math.sin(a) * r0 * 0.6, N[0] + Math.cos(a + 0.9) * r0, N[1] + 8 + Math.sin(a + 0.9) * r0 * 0.6, ['#8a5a30', '#a8743a', '#6a4322'][k % 3], 7); } blot(N[0], N[1] + 8, 36, 20, '#e8d08a', '#8a6a2a', 2); }
    else { ctx.save(); ctx.translate(892 + Math.sin(time * 5) * 6, 300); drawArrow(0, 0, 1, '#ffe066', '#5a3a04'); ctx.restore(); }
  }
  function drawQuestEgg(q) { var z = q.fly > 0 ? Math.sin((1 - q.fly / 0.55) * Math.PI) * 60 : 0; if (q.baby > 0) { drawDragonling(q.x, q.y, 1.3, 0, time * 6, q.baby < 1.6); return; } shadow(q.x, q.y + 12, 11); if (q.hurtT > 1.9) ctx.globalAlpha = 0.5; drawEgg(q.x, q.y - z, 1.15, q.nest ? Math.max(0.05, q.hatch) : 0); ctx.globalAlpha = 1; }
  function eggTop(q) {
    var i, p; if (waveState !== 'fight') return; p = q.by >= 0 ? playerBySlot(q.by) : null;
    if (q.by < 0 && q.fly <= 0 && !q.nest) { ctx.save(); ctx.translate(q.x, q.y - 52 + Math.sin(time * 7) * 5); ctx.rotate(Math.PI / 2); drawArrow(0, 0, 1, '#7dffb0', '#0a4a24'); ctx.restore(); for (i = 0; i < players.length; i++) if (!players[i].down && dist2(players[i].x, players[i].y, q.x, q.y) < 48 * 48) { hint([{ b: 'x' }, 'podnieś'], q.x, q.y - 76, 15, '#fff'); break; } }
    if (p && players.length > 1) hint([{ b: 'x' }, 'podaj'], p.x, p.y - p.hero.top - 46, 13, '#fff');
    if (q.warm < 30 && !q.nest && Math.floor(time * 4) % 2) qTip(['Jajo marznie! Zanieście je do ogniska'], 112, '#bfeaff');
  }
  function eggHud(q) { text('Jajo:', 40, 67, 14, '#fff'); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(62, 58, q.maxhp * 17 + 8, 18); for (var i = 0; i < q.maxhp; i++) { ctx.globalAlpha = i < q.hp ? 1 : 0.2; drawEgg(74 + i * 17, 68, 0.5, 0); } ctx.globalAlpha = 1;
    if (q.nest) qBar(330, 340, q.hatch, '#7dffb0', 'WYKLUWA SIĘ: ' + Math.floor(q.hatch * 100) + '%'); else qBar(330, 260, q.warm / 100, q.warm < 30 ? '#6ab8ff' : '#ff9a3a', 'CIEPŁO JAJA'); text('Etap ' + (q.part + 1) + ' z 3', 790, 67, 14, '#ffe9b0'); }

  var QDRAW = { train: [paintNight, trainGround, trainTop, trainHud], ball: [paintBallroom, ballGround, ballTop, ballHud], giant: [paintGiant, giantGround, giantTop, giantHud], fair: [paintFair, fairGround, fairTop, fairHud], kitchen: [paintKitchen, kitchenGround, kitchenTop, kitchenHud], egg: [null, eggGround, eggTop, eggHud] };
  function questVisible() { return quest && waveState !== 'travel' && QDRAW[quest.kind]; }
  function questList(list) { // goście, lis, rywale i jajo: sortowani razem z bohaterami
    var q = quest, i; function add(y, fn) { list.push({ y: y, k: 30, o: {}, fn: fn }); }
    if (q.kind === 'ball' && q.phase === 'talk') q.guests.forEach(function (g) { add(g.y, function () { drawBallGuest(g); }); });
    if (q.kind === 'kitchen') q.guests.forEach(function (g) { if (g) add(g.y, function () { drawFolk({ id: g.id, k: g.k, v: g.v, x: g.x, y: g.y, r: 12, face: Math.PI / 2, walk: 0, wait: 1, say: '' }); }); });
    if (q.kind === 'fair') { if (q.fox) add(q.fox.y, function () { drawFolk(q.fox); }); q.foes.forEach(function (f) { add(f.y, function () { drawFolk(f); }); }); if (q.ev === 2) for (i = 0; i < 3; i++) (function (n) { add(321 + n * 0.1, function () { drawFolk({ id: n, k: 7, v: 1 + n * 3, x: 580 + n * 66 - q.rope * 150 + Math.sin(time * 9 + n) * 2, y: 320, r: 12, face: Math.PI, walk: time * 5, wait: 0, say: '' }); }); })(i); }
    if (q.kind === 'egg' && q.by < 0) add(q.fly > 0 ? q.y + 60 : q.y + 4, function () { drawQuestEgg(q); });
  }

  function renderWorld(room) { // room: pokój w mieście, który widać w tym widoku
    var i;
    drawRipples();
    drawSea();
    if (land.boarding) drawShipGap();
    if (ship && waveState !== 'travel') renderOcean();
    if (questVisible()) QDRAW[quest.kind][1](quest);
    drawHazards();
    if (pools.length) drawPoolFx();
    for (i = 0; i < spells.length; i++) drawSpell(spells[i], true);
    if (cart && waveState !== 'travel') drawRoadFinish(false);
    if (village && waveState !== 'travel') drawVillageGround();
    drawFireGround();
    for (i = 0; i < marks.length; i++) {
      var mk = marks[i], k = 1 - mk.t / mk.max, rr = (isBossType(mk.type) ? 46 : 16) * (0.5 + k * 0.6);
      ctx.strokeStyle = 'rgba(255,60,60,' + (0.4 + 0.5 * Math.abs(Math.sin(time * 12))) + ')';
      ctx.lineWidth = 3;
      ellipsePath(mk.x, mk.y + 6, rr, rr * 0.45); ctx.stroke();
    }
    for (i = 0; i < enemies.length; i++) {
      var te = enemies[i];
      var pulse = Math.abs(Math.sin(time * 10));
      if (te.type === 'boss' && te.mode === 'claw') { // Sęp zaraz uderzy skrzydłami dookoła
        ctx.beginPath(); ctx.arc(te.x, te.y, te.r + CLAW_REACH + 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,40,40,' + (0.1 + 0.14 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
        continue;
      }
      if (te.type === 'bonedragon') { if (te.mode === 'wind' && te.atk !== 'fire') { ctx.beginPath(); if (te.atk === 'tail') ctx.arc(te.x, te.y, te.r + BONE_TAIL, 0, Math.PI * 2); else { ctx.moveTo(te.x, te.y); ctx.arc(te.x, te.y, 330, te.face - 0.65, te.face + 0.65, false); ctx.closePath(); } ctx.fillStyle = 'rgba(255,40,40,' + (0.08 + 0.12 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.75)'; ctx.lineWidth = 2.5; ctx.stroke(); } continue; }
      if (te.type === 'icedragon') { drawDragonWarn(te, pulse); continue; }
      if (te.type === 'wyvern') { drawWyvernWarn(te, pulse); continue; }
      if (te.type === 'kraken' || te.type === 'tentacle') { drawKrakenWarn(te, pulse); continue; }
      if (te.type === 'ratgun' && te.mode === 'wind') { drawGunAim(te, pulse); continue; }
      if (te.mode !== 'wind') continue;
      if (te.type === 'serpent') { // zaraz zamiecie ogonem
        if (te.atk === 'tail') { ctx.beginPath(); ctx.arc(te.x, te.y, te.r + SERPENT_TAIL, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,40,40,' + (0.1 + 0.14 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.75)'; ctx.lineWidth = 2.5; ctx.stroke(); }
        continue;
      }
      if (te.type === 'pelican' || te.type === 'archgull' || te.type === 'croc' || te.type === 'reindeer') { // pole cięcia halabardą / pchnięcia włócznią
        var halb = te.type !== 'archgull', tR = halb ? HALB_REACH : SPEAR_REACH + 40, tA = halb ? HALB_ARC : SPEAR_ARC;
        ctx.beginPath(); ctx.moveTo(te.x, te.y); ctx.arc(te.x, te.y, tR, te.face - tA / 2, te.face + tA / 2, false); ctx.closePath();
        ctx.fillStyle = 'rgba(255,40,40,' + (0.1 + 0.12 * pulse) + ')'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 2; ctx.stroke();
        continue;
      }
      if (te.type === 'basilisk') { // ostrzeżenie: stożek spojrzenia albo krąg ogona
        if (te.atk === 'gaze') {
          ctx.beginPath(); ctx.moveTo(te.x, te.y); ctx.arc(te.x, te.y, GAZE_REACH, te.face - GAZE_ARC / 2, te.face + GAZE_ARC / 2, false); ctx.closePath();
          ctx.fillStyle = 'rgba(255,230,60,' + (0.08 + 0.12 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,220,40,0.8)'; ctx.lineWidth = 2; ctx.stroke();
        } else if (te.atk === 'tail') {
          ctx.beginPath(); ctx.arc(te.x, te.y, te.r + 70, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,40,40,' + (0.08 + 0.12 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 2; ctx.stroke();
        }
        continue;
      }
      if (te.type === 'gull' || te.type === 'mosquito') { // linia, którą poleci mewa albo komar
        var glen = te.type === 'mosquito' ? 115 : 200, gx2 = te.x + Math.cos(te.face) * glen, gy2 = te.y + Math.sin(te.face) * glen;
        ctx.strokeStyle = 'rgba(255,60,60,' + (0.35 + 0.4 * pulse) + ')'; ctx.lineWidth = 3;
        for (var dk = 0; dk < 8; dk++) {
          var t0 = dk / 8, t1 = t0 + 0.06;
          ctx.beginPath(); ctx.moveTo(te.x + (gx2 - te.x) * t0, te.y + (gy2 - te.y) * t0); ctx.lineTo(te.x + (gx2 - te.x) * t1, te.y + (gy2 - te.y) * t1); ctx.stroke();
        }
        continue;
      }
      if (te.type === 'titan') { // pięści: wycinek koła, uderzenie w ziemię: całe koło
        if (te.mode !== 'wind' || te.atk !== 'punch' && te.atk !== 'slam') continue;
        ctx.beginPath(); if (te.atk === 'punch') { ctx.moveTo(te.x, te.y); ctx.arc(te.x, te.y, TITAN_REACH, te.face - TITAN_ARC / 2, te.face + TITAN_ARC / 2, false); ctx.closePath(); } else ctx.arc(te.x, te.y, TITAN_SLAM, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,40,40,' + (0.12 + 0.14 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
        continue;
      }
      if (te.type === 'warthog') { // ostrzeżenie przed maczugą Guźca
        if (te.atk === 'sweep') { ctx.beginPath(); ctx.moveTo(te.x, te.y); ctx.arc(te.x, te.y, WH_REACH, te.face - WH_ARC / 2, te.face + WH_ARC / 2, false); ctx.closePath(); }
        else if (te.atk === 'smash') { ctx.beginPath(); ctx.arc(te.x + Math.cos(te.face) * WH_SMASH_OFF, te.y + Math.sin(te.face) * WH_SMASH_OFF, WH_SMASH_R, 0, Math.PI * 2); }
        else continue;
        ctx.fillStyle = 'rgba(255,40,40,' + (0.1 + 0.12 * pulse) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 2; ctx.stroke();
        continue;
      }
      if (aiOf(te) !== 'red') continue;
      var tsx = te.x + Math.cos(te.face) * SLAM_OFF, tsy = te.y + Math.sin(te.face) * SLAM_OFF;
      ctx.beginPath(); ctx.arc(tsx, tsy, SLAM_R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,40,40,' + (0.12 + 0.12 * Math.abs(Math.sin(time * 10))) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    }
    var list = [];
    for (i = 0; i < pickups.length; i++) list.push({ y: pickups[i].y - 20, k: 0, o: pickups[i] });
    for (i = 0; i < players.length; i++) list.push({ y: (players[i].onCart && cart) ? cart.y + 21 + (players[i].y - cart.y) * 0.01 : (players[i].down ? players[i].y - 30 : players[i].y), k: 1, o: players[i] });
    if (king && waveState !== 'travel') list.push({ y: king.y, k: 5, o: king });
    if (cart && waveState !== 'travel') {
      list.push({ y: cart.y + 20, k: 6, o: cart });
      for (i = 0; i < cart.horses.length; i++) list.push({ y: cart.horses[i].y, k: 7, o: cart.horses[i] });
    }
    if (hamlet && waveState !== 'travel') for (i = 0; i < hamlet.folk.length; i++) list.push({ y: hamlet.folk[i].y + 1, k: 12, o: hamlet.folk[i] });
    if (storm && storm.tw && storm.tw.wait <= 0) list.push({ y: storm.tw.y + 12, k: 11, o: storm.tw });
    if (ship && waveState !== 'travel') for (i = 0; i < ship.boats.length; i++) list.push({ y: ship.boats[i].y - 9, k: 13, o: ship.boats[i] }, { y: ship.boats[i].y + 3, k: 14, o: ship.boats[i] });
    for (i = 0; !room && i < folk.length; i++) list.push({ y: folk[i].y, k: 10, o: folk[i] });
    var inn = room && room.id === 'hero' ? tavern(room) : null;
    if (room) for (i = 0; i < room.items.length; i++) list.push({ y: room.items[i].y, k: 20, o: room.items[i] });
    if (inn) { for (i = 0; i < 3; i++) list.push({ y: inn.tables[i].y + 1, k: 21, o: inn.tables[i] }); for (i = 0; i < 6; i++) list.push({ y: room.seats[i].y, k: 22, o: room.seats[i] }); list.push({ y: inn.keeper.y, k: 23, o: inn.keeper }); }
    for (i = 0; i < allies.length; i++) list.push({ y: allies[i].down ? allies[i].y - 20 : allies[i].y, k: 8, o: allies[i] });
    for (i = 0; i < enemies.length; i++) {
      if (land.town && (Math.abs(enemies[i].x - cam.x - VW / 2) > VW / 2 + 80 || Math.abs(enemies[i].y - cam.y - VH / 2) > VH / 2 + 90)) continue;
      var le = enemies[i], ly = le.y + (le.z > 4 || le.toss ? 160 : (le.fly && le.type !== 'wyvern' ? 30 : 0)); // latające są wyżej
      if (le.type === 'tentacle' && le.mode === 'lie') ly = Math.min(le.y, le.y + Math.sin(le.face) * ARM_LEN); // leży na pokładzie, bohaterowie stoją przed nią
      list.push({ y: ly, k: 2, o: le });
    }
    for (i = 0; i < obstacles.length; i++) { var ob0 = obstacles[i]; if (ob0.cartOb || ob0.kind === 'gap' || ob0.kind === 'townhouse' || ob0.kind === 'parapet' || ob0.kind === 'pond') continue; if (land.town && (Math.abs(ob0.x - cam.x - VW / 2) > VW / 2 + 80 || Math.abs(ob0.y - cam.y - VH / 2) > VH / 2 + 90)) continue; list.push({ y: ob0.w ? ob0.y + ob0.h / 2 : ob0.y, k: 3, o: ob0 }); }
    for (i = 0; i < slows.length; i++) if (slows[i].kind === 'bush') list.push({ y: slows[i].y + slows[i].r * 0.2, k: 4, o: slows[i] });
    for (i = 0; i < slows.length; i++) if (slows[i].kind === 'fire') list.push({ y: slows[i].y + slows[i].r * 0.3, k: 9, o: slows[i] });
    if (room && room.id === 'mag') priestsOf().forEach(function (P, n) { var py = room.y + 262; list.push({ y: py, k: 30, o: {}, fn: function () { drawPriest(P, n, py); } }); });
    if (questVisible()) questList(list);
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      if (list[i].fn) { list[i].fn(); continue; }
      var lo = list[i].o, kind = lo.kind;
      if (list[i].k === 0) drawPickup(lo);
      else if (list[i].k === 10) drawFolk(lo);
      else if (list[i].k === 11) drawTornado(lo);
      else if (list[i].k === 20) drawItem(lo, inn && inn.seat && inn.seat.hero === lo.v);
      else if (list[i].k === 21) drawTable(lo);
      else if (list[i].k === 22) drawSeat(lo, inn.seat === lo);
      else if (list[i].k === 23) drawKeeper(lo);
      else if (list[i].k >= 13) drawBoat(lo, list[i].k === 14);
      else if (list[i].k === 12) { // porwany chomik jedzie na grzbiecie hieny
        if (lo.by) ctx.save(), ctx.translate(0, -24);
        if (land.settle) drawFolk({ id: lo.id, k: SETTLERS[land.settle].k, v: lo.v, x: lo.x, y: lo.y, r: lo.r, kid: lo.kid, face: lo.face < 0 ? Math.PI - 0.5 : 0.5, walk: lo.walk, wait: lo.by ? 0 : lo.wait, say: lo.say });
        else drawHamster(lo, lo.kid ? 0.85 : 1.15);
        if (lo.by) ctx.restore();
      }
      else if (lo.toss) { // porwany przez tornado: leci łukiem, na ziemi został cień
        shadow(lo.x, lo.y + lo.r, lo.r);
        ctx.save(); ctx.translate(0, -Math.sin(lo.toss.k * Math.PI) * 130);
        if (list[i].k === 1) drawPlayer(lo); else drawEnemy(lo);
        ctx.restore();
      }
      else if (list[i].k === 1) {
        if (chase && waveState !== 'travel') { drawRider(lo, false); continue; }
        var lift = lo.onCart && cart; // na wozie stoi wyżej
        if (lift) { ctx.save(); ctx.translate(0, -10); }
        var low = questVisible() && lo.duck && !lo.down; if (low) { ctx.save(); ctx.translate(lo.x, lo.y + lo.r); ctx.scale(1.08, 0.62); ctx.translate(-lo.x, -lo.y - lo.r); }
        drawPlayer(lo); if (low) ctx.restore(); if (questVisible() && lo.hold) drawHold(lo); if (lo.stoneT > 0) drawStone(lo); if (lo.netT > 0) drawNetOn(lo); if (lo.hexT > 0) drawHexOn(lo); if (lo.frozenT > 0) drawFrozen(lo); else if (lo.chillT > 0) drawChill(lo);
        if (lo.carry) drawVillager(lo.x, lo.y - (lo.hero.top || 30) - 16, 1.1, true, lo.slot); // niesie myszkę albo owcę
        if (lift) ctx.restore();
      }
      else if (list[i].k === 6) drawWagon(lo);
      else if (list[i].k === 7) drawHorse(lo);
      else if (list[i].k === 8) drawLegionary(lo);
      else if (list[i].k === 5) { if (chase) drawRider(lo, true); else if (lo.nest) drawNest(lo); else drawKing(lo); }
      else if (list[i].k === 2) {
        drawEnemy(lo);
      }
      else if (list[i].k === 4) drawBush(lo);
      else if (list[i].k === 9) drawFire(lo);
      else if (kind === 'fountain') drawFountain(lo);
      else if (kind === 'well') drawWell(lo);
      else if (CITY_PROPS[kind]) drawCityProp(lo);
      else if (kind === 'cottage') drawCottage(lo);
      else if (kind === 'stall') drawStall(lo);
      else if (kind === 'lighthouse') drawLighthouse(lo);
      else if (kind === 'pedestal') drawPedestal(lo);
      else if (kind === 'armorstand') drawArmorStand(lo);
      else if (kind === 'bookcase') drawBookcase(lo);
      else if (kind === 'palm') drawPalm(lo);
      else if (kind === 'stonewall') drawStoneWall(lo);
      else if (kind === 'tree' || kind === 'fruittree') drawTree(lo);
      else if (kind === 'rock') drawRock(lo);
      else if (kind === 'crate') drawCrate(lo);
      else if (kind === 'barrel') drawBarrel(lo);
      else if (kind === 'mast') drawMast(lo);
      else if (kind === 'molehill') drawMolehill(lo);
      else if (kind === 'birch') drawBirch(lo);
      else if (kind === 'willow') drawWillow(lo);
      else if (kind === 'mushroom') drawMushroom(lo);
      else if (kind === 'hive') drawHive(lo);
      else if (kind === 'grave') drawGrave(lo);
      else if (kind === 'barrow') drawBarrow(lo);
      else if (kind === 'column') drawColumn(lo);
      else if (kind === 'chest') drawChest(lo);
      else if (kind === 'spellwall') drawSpellWall(lo);
      else if (kind === 'gate') drawGate(lo);
      else if (kind === 'ladder') drawLadder(lo);
      else if (kind === 'flag') drawFlag(lo);
      else if (kind === 'pine') drawPine(lo);
      else if (kind === 'icespike') drawIceSpike(lo);
      else if (kind === 'house') drawHouse(lo);
      else if (kind === 'whitetree') drawWhiteTree(lo);
      else if (kind === 'ruinwall') drawRuinWall(lo);
      else if (kind === 'tower') drawTower(lo);
      else if (kind === 'knob') drawKnob(lo);
      else if (kind === 'gchest') drawGiantChest(lo);
      else if (kind === 'qtable') drawQTable(lo);
      else if (kind === 'hay') { shadow(lo.x, lo.y + 12, lo.r); blot(lo.x, lo.y - 4, lo.r, lo.r * 0.85, '#e8c050', '#8a6a18', 2.4); circle(lo.x, lo.y - 4, lo.r * 0.5, null, '#b8902a', 2); circle(lo.x, lo.y - 4, lo.r * 0.22, null, '#b8902a', 2); }
      else drawBarricade(lo);
    }
    if (cart && waveState !== 'travel') { drawRoadFinish(true); drawCartHint(); }
    if (village && village.lake && waveState !== 'travel') drawLakeHint();
    for (i = 0; i < folk.length; i++) if (folk[i].say) drawTalk(folk[i]);
    if (visiting() && waveState !== 'travel') drawArrow(ARENA.x0 + 26 + Math.sin(time * 5) * 4, (ARENA.y0 + ARENA.y1) / 2 + 6, -1, '#ffe066', '#5a3a08');
    if (hamlet && waveState !== 'travel') for (i = 0; i < hamlet.folk.length; i++) {
      var hm = hamlet.folk[i];
      if (hm.by) { var hb = Math.sin(time * 9) * 4; ctx.save(); ctx.translate(hm.x, hm.y - 72 + hb); ctx.rotate(Math.PI / 2); drawArrow(0, 0, 1, '#ff4a3a', '#5a0a04'); ctx.restore(); if (Math.floor(time * 3) % 2) text('RATUNKU!', hm.x, hm.y - 94, 13, '#ffb0a0'); }
      else if (hm.say) drawTalk(hm);
    }
    if (questVisible()) QDRAW[quest.kind][2](quest);
    for (i = 0; i < projectiles.length; i++) drawProjectile(projectiles[i]);
    for (i = 0; i < heroShots.length; i++) drawHeroShot(heroShots[i]);
    for (i = 0; i < spells.length; i++) drawSpell(spells[i], false);
    if (castle && state === 'play' && waveState !== 'travel') renderOrders();
    for (i = 0; i < particles.length; i++) {
      var q = particles[i];
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      if (q.size > 5) { ctx.globalAlpha *= 0.6; circle(q.x, q.y, q.size * (1.2 - q.life / q.max * 0.5), q.col); continue; } // dym i para: okrągłe, rosnące kłęby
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

  function spellReady(b, x, q) { // znaczek przycisku: im dłużej się ładuje czar, tym więcej kółka
    ctx.globalAlpha = q >= 1 ? 1 : 0.35; miniBtn(b, x, 36); ctx.globalAlpha = 1;
    if (q < 1) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, 36, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, q), false); ctx.stroke(); }
  }
  function miniBtn(b, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(0.62, 0.62); drawBtn(b, -btnWidth(b) / 2, 0); ctx.restore(); }
  function btnLine(b, str, x, y) { miniBtn(b, x, y); text(str, x + 12, y, 11, '#eee', 'left', false); }
  function renderHUD() {
    ctx.fillStyle = 'rgba(10,14,10,0.82)';
    ctx.fillRect(0, 0, W, 56);
    for (var slot = 0; slot < 4; slot++) {
      var x = 10 + slot * 192, p = playerBySlot(slot);
      if (p) {
        ctx.fillStyle = p.col.main; ctx.fillRect(x, 6, 5, 44);
        text(p.hero.short, x + 13, 17, 16, p.col.light, 'left');
        text(String(p.score), x + 182, 17, 15, '#ffd34d', 'right');
        for (var h = 0; h < p.maxhp; h++) drawHeart(x + 22 + h * Math.min(19, 82 / (p.maxhp - 1)), 36, p.maxhp > 5 ? 6 : 7, h < p.hp); // więcej serc: ciaśniej
        if (!p.down && fireman()) for (var wt = 0; wt < WATER_MAX; wt++) { // porcje wody w wiadrze
          ctx.save(); ctx.translate(x + 134 + wt * 18, 37); ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(7, 0, 5, 4); ctx.quadraticCurveTo(0, 10, -5, 4); ctx.quadraticCurveTo(-7, 0, 0, -9); ctx.closePath();
          ctx.fillStyle = wt < p.water ? '#4aa8f0' : 'rgba(255,255,255,0.14)'; ctx.fill(); ctx.strokeStyle = wt < p.water ? '#d8f2ff' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
        }
        else if (!p.down && p.hero.elem) { // różdżka: kula żywiołu i dwa czary (jasne = gotowe)
          var OB = ORB[p.hero.elem], sq = 1 - p.spCd / (p.spMax || 1), tq = 1 - (p.magT || 0) / (p.magMax || 1); circle(x + 130, 36, 6, OB[0], OB[1], 1.4); text('∞', x + 144, 37, 15, OB[0]);
          spellReady('sq', x + 160, sq); spellReady('tri', x + 177, tq);
        } else if (!p.down && (p.hero.main || cart && p.onCart)) { drawAmmoIcon(x + 136, 36, true); text('∞', x + 160, 37, 18, '#ffe066'); } // na wozie strzały bez końca
        else if (!p.down) for (var am = 0; am < MAXAMMO; am++) drawAmmoIcon(x + 124 + am * 12, 36, am < p.ammo);
        if (p.down && Math.floor(time * 3) % 2 === 0) text('POMOCY!', x + 182, 39, 13, '#ff6b6b', 'right');
      } else {
        hint(['Gracz ' + (slot + 1) + ':', { b: 'x' }, 'dołącz'], x + 80, 28, 13, 'rgba(255,255,255,0.45)');
      }
    }
    text(land.name, W - 18, 26, land.name.length > 10 ? 14 : 17, '#fff', 'right');
    text(DIFF[diff].name, W - 18, 46, 11, DIFF[diff].col, 'right');
    if (king && waveState !== 'travel') {
      var kbw = chase ? 190 : 300, kbx = chase ? 726 : W / 2 - kbw / 2, kby = king.nest ? 20 : 0; // w Pościgu na środku jest pasek Wiwerny
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(kbx - 3, 60 + kby, kbw + 6, 14);
      ctx.fillStyle = king.hurtT > 0 ? '#ffffff' : '#f7c948'; ctx.fillRect(kbx, 63 + kby, kbw * king.hp / king.maxhp, 8);
      text(king.nest ? 'SKALNE GNIAZDO' : 'KRÓL', kbx + kbw / 2, 67 + kby, 11, '#fff');
    }
    if (castle && waveState !== 'travel') {
      var fbw = 420, fbx = W / 2 - fbw / 2, fl = castle.flag;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(fbx - 3, 60, fbw + 6, 14);
      ctx.fillStyle = fl.hurtT > 0 ? '#ffffff' : '#f1c40f'; ctx.fillRect(fbx, 63, fbw * fl.hp / fl.maxhp, 8);
      text('FLAGA ZAMKU' + (castle.gate.open ? '  —  BRAMA ROZBITA!' : ''), W / 2, 67, 11, '#fff');
    }
    if (cart && waveState !== 'travel') { // postęp drogi, czas i życie wozu
      var pbx = 150, pbw = 380, prg = cart.dist / cart.goal;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(pbx - 3, 60, pbw + 6, 14);
      ctx.fillStyle = '#6f5a36'; ctx.fillRect(pbx, 63, pbw, 8);
      ctx.fillStyle = '#f1c40f'; ctx.fillRect(pbx, 63, pbw * prg, 8);
      text('DO ZAGÓRZA: ' + Math.floor(prg * 100) + '%', pbx + pbw / 2, 67, 11, '#fff');
      var tleft = Math.max(0, Math.ceil(cart.limit - cart.time)), tm = Math.floor(tleft / 60), ts = tleft % 60;
      text('CZAS ' + tm + ':' + (ts < 10 ? '0' : '') + ts, pbx + pbw + 62, 67, 14, tleft < 15 && Math.floor(time * 4) % 2 ? '#ff5050' : '#fff');
      var hbx = 650, hbw = 240;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(hbx - 3, 60, hbw + 6, 14);
      ctx.fillStyle = cart.hurtT > 0 ? '#ffffff' : '#c0803a'; ctx.fillRect(hbx, 63, hbw * cart.hp / cart.maxhp, 8);
      text('WÓZ I KONIE', hbx + hbw / 2, 67, 11, '#fff');
    }
    if (land.battle && allies.length && waveState !== 'travel') {
      for (var ls = 0; ls < players.length; ls++) { // pod każdym graczem jego legioniści: pełna tarcza = na nogach
        var lp = players[ls], lx = 10 + lp.slot * 192, up = squadUp(lp.slot);
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(lx, 58, 132, 18);
        text(land.siege ? 'Straż:' : 'Legion:', lx + 8, 67, 12, lp.col.light, 'left');
        for (var lk = 0; lk < SQUAD.length; lk++) { ctx.fillStyle = lk < up ? '#c0392b' : '#3a3030'; ctx.fillRect(lx + 66 + lk * 20, 60, 11, 14); ctx.strokeStyle = lk < up ? '#f2d060' : '#77706a'; ctx.lineWidth = 1.5; ctx.strokeRect(lx + 66 + lk * 20, 60, 11, 14); }
      }
    }
    if (town && waveState !== 'travel') renderTownHud();
    if (castle && waveState !== 'travel') renderCastleHud();
    if (ship && ship.mast && waveState !== 'travel') {
      var ms = ship.mast, low = ms.hp / ms.maxhp < 0.35;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 213, 60, 426, 14);
      ctx.fillStyle = ms.hurtT > 0 ? '#ffffff' : low && Math.floor(time * 5) % 2 ? '#ff5a3a' : '#b87a3c'; ctx.fillRect(W / 2 - 210, 63, 420 * ms.hp / ms.maxhp, 8);
      text('MASZT', W / 2, 67, 11, '#fff');
    }
    if (questVisible()) QDRAW[quest.kind][3](quest);
    if (hamlet && waveState !== 'travel') {
      var taken = 0; for (var hc = 0; hc < hamlet.folk.length; hc++) if (hamlet.folk[hc].by) taken++;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 230, 60, 460, 15);
      if (hamlet.calm) text('Odwiedziny. Na mapę wychodzi się drogą po lewej.', W / 2, 67, 12, '#c8f0a8'); else text((land.settle ? SETTLERS[land.settle].who : 'CHOMIKI') + ': w wiosce ' + hamlet.folk.length + ' z ' + hamlet.total + '   porwane: ' + hamlet.lost + ' (przegrana przy ' + hamlet.max + ')', W / 2, 67, 12, taken && Math.floor(time * 5) % 2 ? '#ff9080' : '#fff');
    }
    if (village && waveState !== 'travel') {
      var inside = 0, LB = land.bucket; for (var vh = 0; vh < village.houses.length; vh++) inside += village.houses[vh].mice;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 230, 60, 460, 15);
      text((LB ? 'OGNISKA: ' + (village.fires || 0) + '   OWCE: uratowane ' : 'MYSZKI: uratowane ') + village.saved + ' z ' + village.total + '   w domach: ' + inside + (village.lost ? '   uciekły: ' + village.lost : ''), W / 2, 67, 12, '#fff');
    }
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (!isBossType(e.type)) continue;
      var bw = 420, bx = W / 2 - bw / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx - 3, 60, bw + 6, 14);
      ctx.fillStyle = e.type === 'bonedragon' ? '#5fd07a' : e.type === 'icedragon' ? '#4fb4e8' : e.type === 'wyvern' ? '#c2553c' : e.type === 'kraken' ? '#a8487c' : e.type === 'titan' ? '#a05ae0' : e.type === 'archgull' ? '#2f8fe0' : (e.type === 'basilisk' ? '#4caf50' : (e.type === 'warthog' ? '#b07a3a' : (e.type === 'serpent' ? '#2f8f6a' : '#e53935'))); ctx.fillRect(bx, 63, bw * Math.max(0, e.hp) / e.maxhp, 8);
      text(ETYPES[e.type].name, W / 2, 67, 11, '#fff');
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
    if (banner.xp) text(banner.xp, 0, banner.tip ? 104 : 80, 21, '#8ff0ff');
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

  // Jeleniowo (lobby): pasek u góry, podpowiedzi przy drzwiach i bramie, okienka sklepów, kod dla kolegów
  function xpBar(x, y) { // poziom drużyny i ile brakuje do następnego
    var xp = teamXp(), k = xp % XP_LEVEL;
    text('Poziom ' + teamLevel(), x, y, 12, '#8ff0ff', 'left');
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 62, y - 5, 64, 10); ctx.fillStyle = '#4ac8e8'; ctx.fillRect(x + 63, y - 4, 62 * k / XP_LEVEL, 8);
    text(k + ' / ' + XP_LEVEL, x + 94, y, 9, '#fff');
  }
  function renderHomeBar() {
    var L = net.links.i, LN = net.links.l, dx = touchOn ? 350 : W / 2, nx = touchOn ? 600 : W - 140, one = touchOn ? 28 : 18;
    ctx.fillStyle = 'rgba(10,14,10,0.82)'; ctx.fillRect(0, 0, W, 56);
    text(CITY === HOME ? 'JELENIOWO SLASH' : land.name.toUpperCase(), 14, 20, land.name.length > 16 ? 16 : 20, '#ffe066', 'left');
    text('Krainy: ' + doneCount() + ' z ' + stageCount(), 14, 42, 12, '#cfe', 'left'); xpBar(118, 42);
    hint([{ b: 'L2' }, 'Trudność: ' + DIFF[diff].name, { b: 'R2' }], dx, one, 13, DIFF[diff].col);
    if (!touchOn) hint([{ b: 'OPTIONS' }, 'pauza, muzyka, sterowanie'], dx, 42, 11, '#ccc');
    if (net.guest) { if (!guestLine()) { text(CITY === HOME ? 'Podgrodzie kolegi' : 'gra kolegi', nx, 18, 14, '#9f9'); text('kod ' + net.guest.room, nx, 40, 14, '#ffe066'); } return; }
    if (L.on) hint([netOpen(L) ? 'Kod: ' + net.room + '   goście: ' + netCount('i') : 'Łączenie…', { b: 'SHARE' }], nx, one, 14, netOpen(L) ? '#ffe066' : '#fc6');
    else if (relayBase()) hint([{ b: 'SHARE' }, 'zaproś kolegów'], nx, one, 14, '#cfe');
    if (LN.on && LN.ws && LN.urls.length) text('Wifi: ' + LN.urls[0], touchOn ? nx : W - 14, 42, 11, '#cfe', touchOn ? 'center' : 'right');
    else { var np = countPads(); if (np) text('Pady: ' + np, touchOn ? nx : W - 14, 42, 11, '#9f9', touchOn ? 'center' : 'right'); }
  }
  function flurry() { // spokojnie padający śnieg
    for (var i = 0; i < 70; i++) circle((i * 173.3 + Math.sin(time * 0.8 + i) * 18 + time * 12) % (W + 20) - 10, 56 + (i * 97.7 + time * (34 + i % 5 * 9)) % (H - 56), 1.4 + i % 3 * 0.7, 'rgba(255,255,255,0.9)');
  }
  function renderLobby() {
    var i, me = viewers()[0], r = readyCount(), pulse = Math.sin(time * 5) * 3;
    var gx = (CITY.gate.x - cam.x) * VZ;
    if (gx > W + 60 && views.length < 2 && !(me && me.shop)) text('BRAMA ➜', W - 58 + pulse, clamp((CITY.gate.y - cam.y) * VZ, 84, H - 50), 17, '#ffe066');
    if (r.n) {
      text(r.n === r.all ? 'WYRUSZAMY!' : 'Przy bramie: ' + r.n + ' z ' + r.all + '. Czekamy na resztę!', W / 2, 78, r.n === r.all ? 26 : 18, '#ffe066');
      if (r.n === r.all) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - 102, 94, 204, 10); ctx.fillStyle = '#7dffb0'; ctx.fillRect(W / 2 - 100, 96, 200 * Math.min(1, gateT / GATE_WAIT), 6); }
    }
    if (!net.panel) {
      var tip = Math.floor(time / 6) % 4, ty = H - 14;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(touchOn ? 200 : 130, H - 28, W - (touchOn ? 460 : 260), 28);
      if (me && me.shop) { if (touchOn) text('Podejdź i naciśnij X. Wyjście: drzwi na dole', W / 2 - 30, ty, 14, '#fff'); else hint(['Podejdź do tego, co chcesz, i naciśnij', { b: 'x' }, '   Wyjście: drzwi na dole'], W / 2, ty, 15, '#fff'); }
      else if (me && me.auto) hint(['Chodzenie: gałka', { k: 'W A S D' }, 'albo strzałki', { k: '← ↑ ↓ →' }], W / 2, ty, 15, '#fff');
      else if (touchOn) text(['Podejdź do drzwi sklepu i naciśnij X', 'Gotowi? Idźcie do bramy po prawej', 'G: kod dla kolegów z internetu', CITY === HOME ? 'W karczmie zmienisz postać' : 'W tutejszej karczmie są inni bohaterowie'][tip], W / 2 - 30, ty, 14, '#fff');
      else if (tip === 0) hint(['Do sklepu wchodzi się, idąc prosto w drzwi'], W / 2, ty, 15, '#fff');
      else if (tip === 1) hint(['Gotowi? Idźcie razem do bramy po prawej stronie miasta'], W / 2, ty, 15, '#ffe066');
      else if (tip === 2) hint(['Kolejny gracz: naciśnij', { b: 'x', k: '' }, 'na swoim padzie albo', { k: 'num. 1' }, '(chodzenie strzałkami)'], W / 2, ty, 15, '#fff');
      else if (Math.floor(time / 24) % 2) hint([CITY === HOME ? 'Inni bohaterowie, bronie i stroje czekają w miasteczkach na mapie wyprawy' : 'Tych broni i strojów nie ma w innych miastach. W karczmie siedzą inni bohaterowie'], W / 2, ty, 15, '#ffe066');
      else hint(['Kolega z daleka?', { b: 'SHARE' }, 'pokaże kod do Twojej gry'], W / 2, ty, 15, '#fff');
    }
    if (net.panel) renderCode();
    else if (net.links.i.err && !net.links.i.on && !net.guest) text(net.links.i.err, W / 2, 112, 14, '#f99');
  }
  // Kod dla kolegów na środku ekranu
  function renderCode() {
    var L = net.links.i, x = W / 2, y = H / 2 + 8, i;
    ctx.fillStyle = 'rgba(14,18,30,0.93)'; ctx.fillRect(x - 270, y - 130, 540, 260);
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; ctx.strokeRect(x - 270, y - 130, 540, 260);
    if (netOpen(L)) {
      text('Kod do Twojej gry', x, y - 104, 20, '#fff');
      for (i = 0; i < 4; i++) {
        ctx.fillStyle = '#f4f1e6'; ctx.fillRect(x - 172 + i * 88, y - 82, 80, 92); ctx.strokeStyle = '#8d6a2a'; ctx.lineWidth = 3; ctx.strokeRect(x - 172 + i * 88, y - 82, 80, 92);
        text(net.room.charAt(i), x - 132 + i * 88, y - 34, 68, '#2a3a6a', 'center', false);
      }
      text('Kolega otwiera w przeglądarce:', x, y + 32, 14, '#cfe');
      var link = inetLink(); text(link, x, y + 54, link.length > 44 ? 15 : 20, '#ffe066');
      text(netCount('i') ? 'Połączeni goście: ' + netCount('i') : 'Czekamy na gości…', x, y + 80, 14, netCount('i') ? '#7dffb0' : '#aab');
    } else text(L.err || 'Łączenie z przekaźnikiem…', x, y - 20, 17, '#fc6');
    hint([{ b: 'SHARE' }, 'schowaj kod', '      ', { b: 'tri' }, 'wyłącz grę przez internet'], x, y + 108, 14, '#ddd');
  }
  // Wnętrza w miastach: tło pokoju (raz na płótno), przedmioty na stojakach i tabliczka tego, przy czym ktoś stoi
  function bars(x, y, list) {
    for (var i = 0; i < list.length; i++) {
      text(list[i][0], x, y + i * 14, 10, '#ccc', 'left', false);
      for (var k = 0; k < 5; k++) { ctx.fillStyle = k < Math.round(list[i][1] * 5) ? '#ffd34d' : 'rgba(255,255,255,0.16)'; ctx.fillRect(x + 52 + k * 10, y - 4 + i * 14, 8, 8); }
    }
  }
  var ROOM_LOOK = { // ściana, jej cień, dwa kolory podłogi, listwy
    home: ['#d8c49c', '#b89c6c', '#a87848', '#9a6c3e', '#5a3a1e'], sand: ['#e2c08a', '#c49a5e', '#d8b47a', '#cba566', '#7a5528'], fox: ['#b06a50', '#8a4c38', '#8a6a54', '#7c5d49', '#4a2216'],
    snow: ['#9a7248', '#7a5632', '#8a6238', '#7e5830', '#40280f'], mole: ['#b9a2b8', '#7a4a3c', '#b0824e', '#9c7040', '#3a2420'], pond: ['#8a9078', '#626a54', '#7c8068', '#70745e', '#2a3226'],
    coast: ['#e6ebee', '#4f7898', '#b08a5a', '#a47e50', '#34404a'], golc: ['#d8b27c', '#a87a48', '#9a7448', '#8c683e', '#40281a']
  };
  var roomPics = {}, roomCity = null;
  function roomPic(R0) { // tło pokoju: ściana z ozdobami, podłoga i drzwi
    if (roomCity !== CITY) { roomPics = {}; roomCity = CITY; }
    if (roomPics[R0.id]) return roomPics[R0.id];
    var cv = document.createElement('canvas'), b = cv.getContext('2d'), th = CITY.theme || 'home', P = ROOM_LOOK[th], id = R0.id, i, k, x, y, sd, X0 = ROOM.x0 - 20, X1 = ROOM.x1 + 20, FY = 200, LY = ROOM.y1 + 6;
    cv.width = W; cv.height = H; roomPics[id] = cv;
    function rect(x0, y0, w, hh, col, line) { b.fillStyle = col; b.fillRect(x0, y0, w, hh); if (line) { b.strokeStyle = line; b.lineWidth = 2; b.strokeRect(x0, y0, w, hh); } }
    function disc(cx, cy, r, col, line, lw) { b.beginPath(); b.arc(cx, cy, r, 0, 7); if (col) { b.fillStyle = col; b.fill(); } if (line) { b.strokeStyle = line; b.lineWidth = lw || 2; b.stroke(); } }
    function line(p, col, w) { b.strokeStyle = col; b.lineWidth = w; b.beginPath(); p.forEach(function (q, n) { if (n) b.lineTo(q[0], q[1]); else b.moveTo(q[0], q[1]); }); b.stroke(); }
    function arch(ax, ay, w, hh, col, ln) { b.beginPath(); b.moveTo(ax - w, ay); b.lineTo(ax - w, ay - hh); b.arc(ax, ay - hh, w, Math.PI, 0, false); b.lineTo(ax + w, ay); b.closePath(); b.fillStyle = col; b.fill(); b.strokeStyle = ln || P[4]; b.lineWidth = 3; b.stroke(); }
    function candle(cx, cy) { disc(cx, cy - 14, 13, 'rgba(255,200,90,0.28)'); rect(cx - 2.5, cy - 9, 5, 11, '#fff3d6'); disc(cx, cy - 13, 3, '#ffb030'); }
    function rug(col, edge) { rect(300, 292, 360, 150, edge); rect(308, 300, 344, 134, col); b.strokeStyle = edge; b.lineWidth = 2; b.strokeRect(318, 310, 324, 114); for (var n = 0; n < 24; n++) { line([[300, 295 + n * 6.2], [292, 295 + n * 6.2]], edge, 1.5); line([[660, 295 + n * 6.2], [668, 295 + n * 6.2]], edge, 1.5); } }
    b.lineCap = 'round'; rect(0, 0, W, H, '#120d0a'); rect(X0 - 14, 40, X1 - X0 + 28, LY - 26, P[4]);
    // podłoga: deski albo płyty
    rect(X0, FY, X1 - X0, LY - FY, P[2]);
    var stone = id === 'mag' || id === 'wpn' || th === 'sand' || th === 'pond', sw = stone ? 56 : 140, shh = stone ? 34 : 20;
    for (y = FY, i = 0; y < LY; y += shh, i++) for (x = X0 - (i % 2) * sw / 2; x < X1; x += sw) { var ax = Math.max(X0, x), aw = Math.min(X1, x + sw) - ax; b.fillStyle = (i * 3 + Math.floor(x / sw)) % 3 ? P[2] : P[3]; b.fillRect(ax, y, aw, Math.min(shh, LY - y)); b.strokeStyle = 'rgba(30,15,5,0.25)'; b.lineWidth = 1.2; b.strokeRect(ax, y, aw, Math.min(shh, LY - y)); }
    // ściana
    rect(X0, 48, X1 - X0, FY - 48, P[0]); rect(X0, FY - 26, X1 - X0, 26, P[1]); rect(X0, FY - 5, X1 - X0, 5, P[4]);
    if (th === 'home') for (x = X0 + 105; x < X1; x += 210) rect(x - 6, 48, 12, FY - 48, '#8a5e34', P[4]);
    if (th === 'snow') for (y = 62; y < FY - 26; y += 16) line([[X0, y], [X1, y]], 'rgba(40,20,8,0.4)', 2.5);
    if (th === 'fox') for (y = 56, i = 0; y < FY - 26; y += 13, i++) for (x = X0 + 4 + (i % 2) * 14; x < X1 - 24; x += 28) rect(x, y, 25, 10, 'rgba(60,20,10,0.13)');
    if (th === 'sand') for (x = X0 + 8; x < X1 - 10; x += 26) { b.beginPath(); b.moveTo(x, FY - 28); b.lineTo(x + 11, FY - 40); b.lineTo(x + 22, FY - 28); b.closePath(); b.fillStyle = Math.floor(x / 26) % 2 ? '#2a8a9a' : '#c8502a'; b.fill(); }
    if (th === 'mole') { for (x = X0 + 12, i = 0; x < X1; x += 22, i++) { rect(x, 58, 9, FY - 84, 'rgba(255,240,250,0.16)'); if (i % 2) disc(x + 15, 74 + i % 4 * 20, 2.6, 'rgba(255,225,160,0.55)'); } rect(X0, 48, X1 - X0, 9, '#fff6e4', P[4]); for (x = X0 + 8; x < X1 - 30; x += 44) rect(x, FY - 22, 36, 14, 'rgba(255,220,180,0.14)', 'rgba(30,14,8,0.45)'); } // tapeta, gzyms i boazeria
    b.fillStyle = 'rgba(0,0,0,0.18)'; b.fillRect(X0, FY, X1 - X0, 9); b.fillRect(X0, FY, 7, LY - FY);
    if (th === 'pond') { // kamienne bloki, pas z ornamentem i maski
      for (y = 74, i = 0; y < FY - 28; y += 25, i++) for (x = X0 + (i % 2) * 24; x < X1 - 10; x += 48) rect(x, y, Math.min(46, X1 - x), 23, 'rgba(30,40,26,0.10)', 'rgba(30,40,26,0.22)');
      fret(b, X0 + 2, X1 - 2, 51, 4.6, AZ[0], AZ[3]); fret(b, X0 + 2, X1 - 2, FY - 24, 4.2, AZ[1], AZ[3]);
    }
    if (id === 'hero') { // karczma: półki z kuflami, kominek i beczki
      rug('#8a3038', '#e8c56a');
      [[200, 90], [760, 90]].forEach(function (q) { rect(q[0] - 74, q[1] + 22, 148, 6, '#6a4322', P[4]); for (k = 0; k < 6; k++) { rect(q[0] - 64 + k * 24, q[1] + 6, 12, 16, '#d9a24a', '#5a3a1e'); rect(q[0] - 65 + k * 24, q[1] + 2, 14, 6, '#fff'); } });
      rect(424, 74, 112, 120, '#8f8a80', P[4]); arch(480, 194, 36, 46, '#2a1610'); [[-14, 20, '#e0501a'], [0, 34, '#ff8a1a'], [14, 22, '#e0501a'], [0, 18, '#ffe066']].forEach(function (q) { b.beginPath(); b.moveTo(480 + q[0] - 12, 192); b.quadraticCurveTo(480 + q[0] - 10, 192 - q[1] * 0.6, 480 + q[0], 192 - q[1] * 1.3); b.quadraticCurveTo(480 + q[0] + 10, 192 - q[1] * 0.6, 480 + q[0] + 12, 192); b.fillStyle = q[2]; b.fill(); }); rect(416, 68, 128, 10, '#6a4322', P[4]);
      for (sd = -1; sd <= 1; sd += 2) { disc(480 + sd * 370, 168, 25, '#8b5a2b', '#3a2412', 3); disc(480 + sd * 370, 168, 17, '#a9713a', '#c9ced2', 3); rect(480 + sd * 370 - 3, 170, 6, 12, '#5a3a1e'); }
    } else if (id === 'wpn') { // kuźnia: palenisko, kowadło i narzędzia
      rect(92, 70, 96, 126, '#6a625a', P[4]); arch(140, 194, 32, 38, '#2a1208'); disc(140, 178, 20, '#ff7a1a'); disc(140, 182, 12, '#ffd34d'); rect(118, 48, 44, 24, '#5a524a', P[4]); disc(140, 178, 46, 'rgba(255,140,40,0.2)');
      for (i = 0; i < 5; i++) { x = 740 + i * 28; line([[x, 80], [x, 118]], '#8b5a2b', 4); if (i % 2) rect(x - 9, 74, 18, 11, '#5f6870', '#2c3238'); else { disc(x, 122, 7, null, '#9aa4ac', 4); } } rect(726, 70, 142, 6, '#6a4322', P[4]);
      for (i = 0; i < 26; i++) disc(110 + (i * 53) % 90, 214 + (i * 31) % 40, 3 + i % 3, i % 4 ? '#2a2624' : '#c8501a');
    } else if (id === 'rng') { // łuczarz: tarcze i pęki strzał
      rug('#3f6a3a', '#e8d8a0');
      [180, 480, 780].forEach(function (cx) { for (k = 0; k < 5; k++) disc(cx, 112, 40 - k * 8, k % 2 ? '#fff' : '#d9342b', k ? null : P[4]); line([[cx + 4, 108], [cx + 32, 84]], '#d9c9a0', 3); line([[cx - 10, 118], [cx + 14, 92]], '#d9c9a0', 3); });
      [330, 630].forEach(function (cx) { for (k = -2; k <= 2; k++) { line([[cx + k * 5, 176], [cx + k * 9, 96]], '#d9c9a0', 2.5); rect(cx + k * 9 - 3, 88, 6, 11, '#e05a3a'); } rect(cx - 16, 132, 32, 48, '#8b5a2b', '#3a220e'); });
    } else if (id === 'fit') { // krawiec: bele materiału i lustro
      rug('#6a4a8a', '#e8c56a');
      [210, 750].forEach(function (cx) { for (y = 82; y < 170; y += 42) { rect(cx - 92, y + 24, 184, 6, '#6a4322', P[4]); for (k = 0; k < 7; k++) { var CC = COLORS[(k + (y > 100 ? 4 : 0) + (cx > 400 ? 3 : 0)) % COLORS.length]; rect(cx - 86 + k * 25, y, 21, 24, CC.main, CC.dark); rect(cx - 82 + k * 25, y + 1, 4, 22, CC.light); } } });
      b.save(); b.translate(480, 122); b.scale(1, 1.4); disc(0, 0, 40, '#bfe0ea', '#c9a23a', 6); line([[-16, 8], [10, -20]], 'rgba(255,255,255,0.7)', 5); b.restore();
    } else if (th === 'home' || th === 'fox') { // kościół: witraże, krzyż i ławki pod ścianą
      rug('#b03a48', '#f0d890'); [150, 270, 690, 810].forEach(function (cx, n) { arch(cx, 168, 27, 66, '#3a6fd0'); ['#e74c3c', '#f1c40f', '#2ecc71', '#9b59b6', '#ff9ac0', '#3498db'].forEach(function (c, m) { rect(cx - 23 + (m % 2) * 24, 96 + Math.floor(m / 2) * 23, 22, 21, ['#e74c3c', '#f1c40f', '#2ecc71', '#9b59b6', '#ff9ac0', '#4ab0f0'][(m + n) % 6]); }); disc(cx, 92, 12, '#ffe9a0', P[4]); });
      line([[480, 66], [480, 172]], '#5a3a1e', 15); line([[448, 98], [512, 98]], '#5a3a1e', 15); line([[480, 66], [480, 172]], '#c98a4a', 9); line([[448, 98], [512, 98]], '#c98a4a', 9); [400, 420, 540, 560].forEach(function (cx) { candle(cx, 190); });
    } else if (th === 'sand') { // świątynia Pustynnej Żmii: nisza ze złotym wężem, lampy i dywaniki
      rug('#1f7a88', '#f0d890'); arch(480, 192, 58, 66, '#2a8a9a'); arch(480, 192, 44, 62, '#f0dfb4'); arch(480, 192, 32, 58, '#1f5f70'); for (k = 0; k < 9; k++) disc(480 + Math.cos(Math.PI + k * Math.PI / 8) * 51, 126 + Math.sin(Math.PI + k * Math.PI / 8) * 51, 3.4, '#f7c948');
      [170, 290, 670, 790].forEach(function (cx, n) { if (n % 3) { line([[cx, 48], [cx, 92]], '#7a5528', 2); disc(cx, 104, 24, 'rgba(255,210,100,0.25)'); disc(cx, 104, 13, '#ffd86a', '#a9781e', 3); } else { for (k = 0; k < 8; k++) { b.save(); b.translate(cx, 112); b.rotate(k * Math.PI / 4); rect(-7, -38, 14, 24, k % 2 ? '#c8502a' : '#2a8a9a', '#f6e8c0'); b.restore(); } disc(cx, 112, 12, '#f7c948', '#7a5528'); } });
    } else if (th === 'mole') { // cerkiew: ikonostas z Feniksem, ikony i świece
      rug('#a83a2a', '#f0c860'); rect(380, 70, 200, 124, '#8a5a1a', P[4]); for (k = 0; k < 3; k++) arch(415 + k * 65, 190, 26, 78, k === 1 ? '#7a1f18' : '#f0c860'); disc(480, 126, 34, 'rgba(255,190,80,0.35)'); phoenixSign(b, 480, 130, 1.25); phoenixSign(b, 415, 146, 0.65); phoenixSign(b, 545, 146, 0.65);
      [150, 260, 700, 810].forEach(function (cx, n) { rect(cx - 26, 72, 52, 64, '#e8b83a', P[4]); rect(cx - 20, 78, 40, 52, ['#7a1f18', '#1f4a6a'][n % 2], P[4]); disc(cx, 100, 14, 'rgba(255,220,120,0.5)'); phoenixSign(b, cx, 102, 0.55); candle(cx, 176); });
    } else if (th === 'snow') { // dom ogniska: wielki kamienny kominek, bierwiona i białe wstęgi
      rug('#e8eef2', '#c88a4a'); rect(396, 60, 168, 134, '#8f8a80', P[4]); for (y = 66, i = 0; y < 190; y += 18, i++) for (x = 398 + (i % 2) * 14; x < 545; x += 30) rect(x, y, 26, 14, ['#a39d92', '#857f75', '#989286'][(i + Math.floor(x / 30)) % 3], 'rgba(40,30,20,0.4)');
      arch(480, 194, 52, 56, '#24100a'); disc(480, 172, 44, 'rgba(255,150,50,0.4)'); onB(b, 480, 192, 1, function () { for (var n = -2; n <= 2; n++) flameStill(n * 17, 0, 62 - Math.abs(n) * 15); ln2(-40, 0, 36, -7, '#5a3a1e', 9); ln2(40, 0, -36, -7, '#6a4322', 9); });
      [210, 750].forEach(function (cx) { for (k = 0; k < 9; k++) disc(cx - 40 + (k % 3) * 28 + (k > 5 ? 0 : k > 2 ? 14 : 0) - 10, 182 - Math.floor(k / 3) * 20, 11, '#c98a4a', '#5a3a1e', 3); for (k = 0; k < 5; k++) { b.beginPath(); b.moveTo(cx - 80 + k * 32, 60); b.quadraticCurveTo(cx - 64 + k * 32, 90, cx - 48 + k * 32, 60); b.strokeStyle = '#fff'; b.lineWidth = 6; b.stroke(); } });
      [330, 630].forEach(function (cx) { candle(cx, 180); });
    }
    if (th === 'golc') for (y = 60; y < FY - 26; y += 15) line([[X0, y], [X1, y]], 'rgba(70,40,16,0.35)', 2); // deski
    if (th === 'coast') for (x = X0 + 14, i = 0; x < X1 - 8; x += 30, i++) rect(x, FY - 34, 14, 12, i % 2 ? '#c0392b' : '#f6f4ec', P[4]);
    if (id === 'mag' && th === 'coast') { // wielka lampa z soczewką i okna na morze
      rug('#2f6fa8', '#f6f4ec'); [170, 300, 660, 790].forEach(function (cx) { disc(cx, 116, 36, '#f6f4ec', P[4], 3); disc(cx, 116, 29, '#9fd4ea', P[4]); b.save(); b.beginPath(); b.arc(cx, 116, 28, 0, 7); b.clip(); rect(cx - 30, 122, 60, 30, '#3a86a8'); line([[cx - 26, 130], [cx - 10, 126], [cx + 6, 131], [cx + 26, 126]], '#d8f2ff', 2.5); b.restore(); });
      disc(480, 116, 74, 'rgba(255,230,130,0.35)'); rect(440, 168, 80, 26, '#465a70', P[4]); disc(480, 118, 48, '#ffe88a', P[4], 4); [36, 25, 14].forEach(function (r) { disc(480, 118, r, r === 14 ? '#ffffff' : null, '#d8a83a', 3); }); [404, 556].forEach(function (cx) { candle(cx, 184); });
    }
    if (id === 'mag' && th === 'golc') { // ołtarz Wielkiej Fali: muszla, fale i sieci
      rug('#4a94b0', '#ffd2c0'); onB(b, 480, 184, 1, function () { blot(0, -4, 118, 16, '#2f7896', '#1c4a5e', 4); for (var n = -4; n <= 4; n++) shape([-4, 0, 4, 0, n * 20 + 9, -86 + Math.abs(n) * 11, n * 20 - 9, -86 + Math.abs(n) * 11], n % 2 ? '#ffd2c0' : '#ffe6da', '#a8685e', 2); circle(0, -14, 10, '#fffdf6', '#b8a8a0', 2); });
      [170, 290, 670, 790].forEach(function (cx, n) { if (n % 3) candle(cx, 178); else { for (k = 0; k < 6; k++) { line([[cx - 50 + k * 20, 62], [cx - 34 + k * 14, 140]], '#efe2bc', 2); line([[cx - 48 + k * 2, 66 + k * 14], [cx + 48 - k * 2, 66 + k * 14]], '#efe2bc', 2); } for (k = 0; k < 4; k++) disc(cx - 30 + k * 20, 142, 6, k % 2 ? '#e8b84a' : '#d8483a', '#4a1a12'); } });
    }
    if (id === 'mag' && th === 'pond') { // źródło: kaskada, sadzawka z liliami i wielki kwiat
      rug('#a8402e', '#e0b040'); for (k = 0; k < 5; k++) rect(372 + k * 18, 166 - k * 24, 216 - k * 36, 24, k % 2 ? '#7f866c' : '#9aa084', P[4]);
      for (k = 0; k < 5; k++) line([[464 + k * 8, 72], [462 + k * 8, 186]], k % 2 ? '#7fd4ea' : '#eafcff', 8); onB(b, 480, 190, 1, function () { blot(0, 0, 112, 15, '#4a9ab4', '#2e4a48', 4); blot(-10, -3, 78, 8, '#8fd8ea'); }); [390, 430, 530, 570].forEach(function (cx, n) { lilyPad(b, cx, 191, 13, n % 2 ? '#ffd0e4' : '#ffffff'); });
      [170, 290, 670, 790].forEach(function (cx, n) { if (n % 3) candle(cx, 178); sunFace(b, cx, 118, n % 3 ? 1.15 : 1.4); });
    }
    if (id === 'mag' && th === 'sand') viperSign(b, 480, 146, 1.7);
    if (id === 'mag' && (th === 'home' || th === 'fox')) { lambSign(b, 350, 118, 1.35); lambSign(b, 610, 118, 1.35); }
    // drzwi na dole i tablica z nazwą
    rect(ROOM.door - 46, LY - 4, 92, H - LY, '#e8dcb8'); rect(ROOM.door - 52, LY - 6, 7, H - LY, '#6a4322', P[4]); rect(ROOM.door + 45, LY - 6, 7, H - LY, '#6a4322', P[4]);
    rect(ROOM.door - 38, LY - 34, 76, 26, '#8a6a3a', '#3a2412'); b.textAlign = 'center'; b.textBaseline = 'middle'; b.font = 'bold 13px ' + FONT; b.fillStyle = '#fff3d0'; b.fillText('WYJŚCIE ▼', ROOM.door, LY - 20);
    return cv;
  }
  // Pod jakim kątem trzymać broń, żeby na stojaku stała prosto (tyle samo co w drawWeapon)
  var STAND_TILT = { 0: 1.2, 2: 0.75, 3: 0.8, 5: 0.9, 6: -0.7, 7: -0.6, 8: 0.9, 9: 0.5, 10: 0.75, 13: 0.9, 14: 0.9, 15: 0.9, 16: 0.9, 17: 0.7, 18: 0.8, 19: 0.35, 20: 0.7, 21: 0.7, 22: 0.8, 23: 0.8, 24: 0.5 };
  function standHero(h, extra) { var f = { x: 0, y: 0, r: h.r, hero: h, heroIdx: 0, fit: h.fit, col: COLORS[0], slot: 0, noLabel: true, inv: 0, down: false, spT: 0, spCd: 0, charge: 0, shotT: 0, atkT: 0, walk: 0, face: Math.PI / 2, swingSide: 1 }, k; for (k in extra) f[k] = extra[k]; return f; }
  function drawItem(it, talking) { // przedmiot w pokoju; talking: ten bohater właśnie mówi
    var x = it.x, y = it.y, h, f, i, n = 0, ps = players.filter(function (p) { return p.shop && !p.auto && hasItem(p, it) && roomOf(CITY, p.shop).items.indexOf(it) >= 0; });
    shadow(x, y + 10, it.r + 8);
    if (it.k === 'hero') {
      drawStool(x, y); h = HEROES[it.v]; f = standHero(h, { x: x, y: y - 3, col: COLORS[it.v % COLORS.length], seat: it.side, talk: talking, face: it.side < 0 ? 0.5 + Math.sin(time * 0.9 + it.v) * 0.25 : Math.PI - 0.5 + Math.sin(time * 0.9 + it.v) * 0.25 });
      f.hero = mixHero(it.v, h.w0 || it.v, it.v);
      n = heroAway(it.v) ? 1 : 0;
      if (n) ctx.globalAlpha = 0.22; // ten bohater już gra: na jego miejscu został cień
      drawPlayer(f); ctx.globalAlpha = 1;
      text(h.short, x, y + 32, 13, n ? '#cbb88e' : '#fff');
    } else if (it.k === 'col') {
      var CC = COLORS[it.v]; ctx.fillStyle = '#4a525a'; ctx.strokeStyle = '#22282d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 15, y - 6); ctx.quadraticCurveTo(x - 17, y + 13, x, y + 13); ctx.quadraticCurveTo(x + 17, y + 13, x + 15, y - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ellipsePath(x, y - 6, 16, 6.5); ctx.fillStyle = CC.main; ctx.fill(); ctx.strokeStyle = CC.dark; ctx.stroke(); circle(x - 5 + Math.sin(time * 2 + it.v) * 4, y - 7, 2.2, CC.light);
    } else if (it.k === 'own') drawChest({ kind: 'chest', x: x, y: y, w: 34, h: 28, hp: 4, maxhp: 4, v: 0.3, hits: {} });
    else if (it.k === 'fit') { // manekin
      h = HEROES[0]; f = standHero(h, { col: { main: '#8f8f96', dark: '#55555c', light: '#c8c8ce' } });
      ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x, y + 12); ctx.moveTo(x - 13, y + 14); ctx.lineTo(x + 13, y + 14); ctx.stroke();
      ctx.save(); ctx.translate(x, y - 12); ctx.scale(1.35, 1.35); drawOutfit(f, h, 0, 0, h.r, 0, false, it.v); ctx.restore(); circle(x, y - 38, 11, '#c98a4a', '#5a3a1e', 2);
    } else {
      var altar = roomOf(CITY, 'mag').items.indexOf(it) >= 0;
      if (altar) { ctx.fillStyle = '#b8b2a6'; ctx.strokeStyle = '#4a443a'; ctx.lineWidth = 2; ctx.fillRect(x - 32, y - 12, 64, 28); ctx.strokeRect(x - 32, y - 12, 64, 28); ctx.fillStyle = SPELLS[WEAPONS[it.v].elem].col; ctx.fillRect(x - 13, y - 12, 26, 20); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - 13, y + 4, 26, 4); circle(x, y - 38, 30 + Math.sin(time * 3) * 3, 'rgba(255,240,170,0.22)'); }
      else { ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 24, y + 12); ctx.lineTo(x - 18, y - 34); ctx.moveTo(x + 24, y + 12); ctx.lineTo(x + 18, y - 34); ctx.moveTo(x - 25, y - 22); ctx.lineTo(x + 25, y - 22); ctx.moveTo(x - 28, y + 8); ctx.lineTo(x + 28, y + 8); ctx.stroke(); ctx.strokeStyle = '#a9713a'; ctx.lineWidth = 3; ctx.stroke(); ctx.lineCap = 'butt'; }
      ctx.save(); bareWeapon = true;
      if (it.k === 'wpn') {
        h = mixHero(0, it.v, 0); f = standHero(h, { r: 10, face: h.main === 'bow' || h.main === 'xbow' ? 0 : -Math.PI / 2 - (STAND_TILT[it.v] || 0) });
        ctx.translate(x - (h.main === 'bow' || h.main === 'xbow' ? 14 : 0), y + (altar ? -20 + Math.sin(time * 2) * 3 : h.reach > 80 || it.v === 17 ? 6 : 0)); ctx.scale(1.2, 1.2); drawWeapon(f, h, 0, h.main === 'xbow' || h.main === 'bow' ? -20 : 0, 10); if (h.shield) drawShield(standHero(h, { r: 10, face: 1.3 }), 6, -14, 10);
      } else {
        var kind = HEROES[it.v].shot.kind; ctx.translate(x, y - 20); ctx.scale(1.7, 1.7);
        if (kind === 'bolt') drawCrossbow(0, 0, 0, -1, 0); else if (kind === 'arrow') drawHyBow(-10, 0, 0, 8, 0, true); else drawHeroShot({ x: 0, y: 0, vx: 0.6, vy: -0.8, kind: kind, rot: kind === 'fire' || kind === 'stink' ? 0 : -0.8, p: { col: COLORS[0] } });
      }
      bareWeapon = false; ctx.restore();
    }
    for (i = 0; i < ps.length; i++) circle(x + (i - (ps.length - 1) / 2) * 13, y + (it.k === 'hero' ? 46 : 24), 5, ps[i].col.main, '#fff', 1.6); // kto to ma
  }
  function itemInfo(it, p) { // nazwa, dopisek i paski albo lista przycisków
    var h, S, rows = [], name, note = '', btns = [];
    if (it.k === 'hero') { h = HEROES[it.v]; name = h.name; note = h.desc; S = SIZES[h.size]; rows = [['serca: ' + heroMaxHp({ hero: h }), S.hp / 6], ['szybkość', (h.speed - 120) / 96], [S.ram ? 'taran' : 'unik', S.ram ? 0.6 : S.safe && !h.size ? 1 : 0.6], ['strzały', S.shot > 1 ? 1 : 0.6]]; name += ' (' + S.name + ')'; }
    else if (it.k === 'own') { name = p.shop === 'fit' ? 'Twój własny strój' : 'Twoja własna broń'; note = p.shop === 'fit' ? FIT_NAMES[HEROES[p.gear.h].fit] : p.shop === 'rng' ? RANGED_NAMES[p.gear.h] : WEAPON_NAMES[ownWpn(p)]; }
    else if (it.k === 'col') { name = 'Kolor ' + COLOR_NAMES[it.v]; if (colorTaken(it.v, p)) note = 'ma go już kolega'; }
    else if (it.k === 'fit') name = FIT_NAMES[it.v];
    else if (it.k === 'rng') { h = HEROES[it.v]; S = h.shot; name = RANGED_NAMES[it.v] + (S.inf ? ' (bez końca)' : ''); if (p.hero.main) note = 'działa tylko z bronią białą'; rows = [['siła', S.dmg * (S.n || 1) / 3], ['prędkość', S.spd / 640], ['szybkość', 0.38 / S.cd]]; }
    else {
      h = WEAPONS[it.v]; name = WEAPON_NAMES[it.v]; note = WEAPON_NOTES[it.v] || '';
      if (h.elem) { S = SPELLS[h.elem]; btns = [['x', S.x], ['sq', S.a], ['tri', S.b]]; } else if (h.main) btns = [['x', 'strzela bez końca'], ['tri', 'słaby sztylet']];
      else rows = [['siła', h.dmg / 3], ['zasięg', h.reach / 90], ['szybkość', 0.21 / h.atkCd]];
    }
    var ulW = it.k === 'own' && p.shop === 'wpn' ? ownWpn(p) : it.k === 'wpn' ? it.v : -1; // jaki ult ma ta broń
    return { name: name, note: note, rows: rows, btns: btns, ult: ULTS[ulW] ? 'ult: ' + ULTS[ulW].n : '' };
  }
  // ---------------------------------------------------------------------------
  // Życie w karczmie: karczmarz roznosi soki i dania, a goście przy stołach rozmawiają. To sama ozdoba liczona z zegara (time),
  // więc nie idzie przez sieć; miejsca przy stołach (R0.tables, R0.seats) pochodzą z logiki.
  // ---------------------------------------------------------------------------
  var KEEPER = { // karczmarz każdego miasta: gatunek z drawFolk, tusza, kolor ubrania
    home: { name: 'Gruby Szop', k: 10, fat: 1.45, v: 1 }, sand: { name: 'Żółw', k: 4, fat: 1.1, v: 1 }, fox: { name: 'Biały Wilk', k: 11, fat: 1.05, v: 5 },
    snow: { name: 'Niedźwiedź Bruno', k: 7, fat: 1.25, v: 7 }, mole: { name: 'Pani Kretowa', k: 3, fat: 1.12, v: 4 }, pond: { name: 'Ropucha Kunegunda', k: 15, fat: 1.35, v: 5 },
    coast: { name: 'Kapitan Wyderko', k: 19, fat: 1.25, v: 2 }, golc: { name: 'Babcia Golcowa', k: 20, fat: 1.2, v: 4 }, gull: { name: 'Ciotka Mewa', k: 26, fat: 1.25, v: 3 }
  };
  var SAY = 4.4; // sekundy: jedna wypowiedź
  var JUICE = [['#e0483a', 'Sok malinowy, proszę!'], ['#f39a1e', 'Sok marchewkowy, świeżutki!'], ['#8fc83a', 'Sok z jabłek z naszego sadu!'], ['#8a4ab8', 'Sok z jagód, uwaga, barwi język!'], ['#f4d03a', 'Sok gruszkowy, prosto z piwnicy!']];
  var MEAL_SAY = ['Zupa dnia, gorąca!', 'Placek z owocami!', 'Pierogi, dwanaście sztuk!', 'Naleśniki z serem!', 'Pieczone warzywa!'];
  var KEEP_TAKE = ['Smakowało?', 'Mogę zabrać talerze?', 'Zabieram puste butelki!', 'Coś jeszcze podać?'];
  var TAVERN_TALK = [ // pytanie i odpowiedź przy stole
    ['Jak ci smakuje zupa?', 'Pyszna! Proszę o trzecią miskę.'], ['Słyszeliście o Krakenie?', 'Podobno ma osiem macek i zero manier.'], ['Kto zjadł mój placek?', 'Jaki placek? Mniam…'],
    ['Podobno smok znów chrapał.', 'To dlatego trzęsły się szyby!'], ['Dokąd jutro wyprawa?', 'Tam, gdzie jest najwięcej skarbów!'], ['Ten sok jest pyszny.', 'Tajemnica to szczypta mięty.'],
    ['Boisz się duchów?', 'Tylko głodnych.'], ['Hieny znowu kradną jabłka.', 'Trzeba im pokazać, gdzie jest sad. I drzwi!'], ['Umiesz grać w szachy?', 'Umiem przegrywać w szachy.'],
    ['Byliście w Królewskim Zamku?', 'Tak! Schodów tam więcej niż sera w serze.'], ['Co dziś na deser?', 'Wszystko, jeśli zdążymy.'], ['Uldahar w nocy świeci.', 'To kryształy. Albo ktoś zostawił lampę.'],
    ['Moje buty są całe w błocie.', 'Bagna? Moje też!'], ['Opowiedz jakiś żart!', 'Co mówi kowal rano? Kuję, dzień dobry!']
  ];
  var HERO_TALK = [
    ['Moja tarcza ma już sto wgnieceń.', 'Każdą rybkę dzielę po równo. No, prawie.'], ['Dwie szable to dwa razy więcej polerowania.', 'Raz ukryłem się w kapeluszu.'], ['Znowu zaczepiłem rogami o żyrandol.', 'Ten miecz jest cięższy niż ja na śniadanie.'],
    ['Kum! Znaczy: dzień dobry!', 'Mój rekord skoku? Przez całą rzeczkę!'], ['Ćśśś… przyszłam po cichu.', 'Nikt mnie nie widział. Prawda?'], ['Kapelusz wybuchł mi tylko dwa razy.', 'Zupa za zimna? Zaraz podgrzeję!'],
    ['Schowałem orzeszki. Tylko gdzie?', 'Trafiam z łuku w szyszkę!'], ['Czesanie zajmuje mi trzy godziny.', 'Halabarda jest dłuższa niż ja. I co z tego?'], ['Nie, to nie ja tak pachnę. No dobrze, ja.', 'Brokuł na głowie to moda, nie warzywo!'],
    ['Ko-ko-kochani, pijcie dużo wody!', 'Kto nie zje, tego obleję!'], ['Biegam co rano dookoła miasta!', 'Poproszę trzecią porcję pierogów!'], ['Stoję na jednej nodze, bo tak myślę lepiej.', 'Szpadą umiem nawet rozsmarować masło.'],
    ['Węszę skarb! Albo ciasto.', 'Na słońcu mrużę oczy, ale trafiam!'], ['Gdy kichnę, robi się tornado.', 'Śnieg jest najlepszą kołdrą.'], ['Katana to cierpliwość. I porządny unik.', 'Cętki mam po mamie, miecz po mistrzu.'],
    ['Kto widział moje okulary? Ach, mam je na nosie!', 'Sssmaczny ten sssok!'],
    ['Hełm z nosalem? Nos mam tylko jeden!', 'W nocy widać tylko moją tarczę.'],
    ['Mój młot ma na imię Puszek.', 'Miodu! Cały garnek. I drugi na drogę!'],
    ['Włosy czeszę sto razy, zanim wyjdę z norki.', 'W policzkach mam zapas orzeszków na tydzień.'],
    ['Ten szalik zdejmuję tylko do kąpieli. A kąpieli nie lubię!', 'Hau! Jazda, jazda, jazda! Biała Gwiazda!']
  ];
  var TALK_BACK = ['Naprawdę?', 'Ha, ha, dobre!', 'Opowiadaj dalej!', 'Wierzę ci. Prawie.', 'O rety!', 'Też tak mam.', 'No, no, ładnie!'];
  function heroAway(n) { return players.some(function (p) { return !p.auto && p.gear.h === n; }); } // ktoś nim gra
  function tavern(R0) { // co się teraz dzieje w karczmie
    var i = ROOM_IDS.indexOf(R0.id) + (CITY.theme || 'home').length * 7, T = roomT + i, v = Math.floor(T / VISIT), ph = T / VISIT - v, o = { tables: [], say: [] }, k = v % 3, bring = Math.floor(v / 3) % 2 === 0, tb = R0.tables[k];
    for (i = 0; i < 3; i++) { // co stoi na stole: zależy od ostatniej wizyty karczmarza
      var u = v - (v - i) % 3; if (u === v && ph < 0.5) u -= 3;
      var served = Math.floor(u / 3) % 2 === 0;
      o.tables.push({ x: R0.tables[i].x, y: R0.tables[i].y, dish: Math.floor(u / 6) + i, left: served ? clamp(1 - (T - (u + 0.5) * VISIT) / (VISIT * 2.2), 0, 1) : -1 });
    }
    var F = keeperPos(R0), q;
    F.walk = time * 7; F.dish = Math.floor(v / 6) + k; F.carry = bring ? (ph < 0.5 ? 1 : 0) : (ph > 0.5 ? -1 : 0); o.keeper = F;
    if (ph > 0.42 && ph < 0.74 && !players.some(function (p) { return p.askT > 0; })) { q = Math.floor(v / 6) + k; o.say.push({ x: F.x, y: F.y - 22, say: bring ? (ph < 0.58 ? JUICE[q % 5][1] : MEAL_SAY[q % 5]) : KEEP_TAKE[v % 4] }); }
    // rozmowa: pytanie, odpowiedź, chwila ciszy; przy stole, przy którym nie stoi karczmarz
    var s = Math.floor(T / SAY), part = s % 3, c = Math.floor(s / 3), tn = (c * 2 + Math.floor(c / 3)) % 3; if (tn === k) tn = (tn + 1) % 3;
    if (part < 2) {
      var pair = R0.seats.filter(function (z) { return z.t === tn && !(z.hero >= 0 && heroAway(z.hero)); }); if (c % 2) pair.reverse();
      var A = pair[0], B = pair[part] || null, line = TAVERN_TALK[(c * 5) % TAVERN_TALK.length];
      if (A && A.hero >= 0 && c % 3) line = [HERO_TALK[A.hero][c % 2], TALK_BACK[c % TALK_BACK.length]];
      o.seat = B; if (B) o.say.push({ x: B.x, y: B.y - (B.hero >= 0 ? Math.max(0, HEROES[B.hero].top - 32) : 0) - 4, say: line[part] });
    }
    return o;
  }
  function drawBottle(x, y, col, left, s) { // butelka soku ze słomką
    ctx.save(); ctx.translate(x, y); ctx.scale(s || 1, s || 1);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, -14); ctx.lineTo(4, -22); ctx.stroke();
    ctx.fillStyle = 'rgba(225,245,250,0.75)'; ctx.fillRect(-4, -11, 8, 12); ctx.fillRect(-2, -16, 4, 6);
    if (left > 0) { ctx.fillStyle = col; ctx.fillRect(-4, 1 - 11 * left, 8, 11 * left); }
    ctx.strokeStyle = '#4a6a74'; ctx.lineWidth = 1.2; ctx.strokeRect(-4, -11, 8, 12); ctx.strokeRect(-2, -16, 4, 5); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-3, -9, 1.6, 7); ctx.restore();
  }
  function drawPlate(x, y, dish, left) { // talerz z daniem
    var k = dish % 5, i;
    blot(x, y, 12.5, 6, '#fbfaf5', '#9a948a', 1.4); blot(x, y, 8.6, 3.8, '#eceae2');
    if (left <= 0) { for (i = 0; i < 3; i++) circle(x - 3 + i * 3, y - 1 + i % 2 * 2, 0.9, '#b88a4a'); return; }
    ctx.save(); ctx.translate(x, y - 1); ctx.scale(0.55 + left * 0.45, 0.55 + left * 0.45);
    if (k === 0) { blot(0, 0, 8.5, 4.2, '#e0762a', '#9a4a14', 1.2); circle(-3, -0.5, 1.4, '#7ac04a'); circle(3, 0.5, 1.4, '#fff0b0'); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.4; for (i = -1; i <= 1; i += 2) { ctx.beginPath(); ctx.moveTo(i * 3, -6); ctx.quadraticCurveTo(i * 3 + Math.sin(time * 3 + i) * 3, -10, i * 3, -14); ctx.stroke(); } }
    else if (k === 1) { shape([-8, 2, 7, 3, 5, -7], '#d99a4a', '#7a4a18', 1.3); shape([-5, 0, 5, 1, 4, -4], '#8a3ab0'); }
    else if (k === 2) for (i = 0; i < 4; i++) { blot(-5 + i * 3.4, i % 2 ? -3 : 1, 3.8, 2.6, '#f7e6bc', '#a98a4a', 1.1); }
    else if (k === 3) { for (i = 0; i < 3; i++) blot(0, 1 - i * 2.4, 8 - i, 3, '#f0c060', '#a8742a', 1.1); blot(0, -5, 3, 1.5, '#fff'); }
    else { shape([-8, 2, 1, -3, 2, 0], '#f08a2a', '#a8540e', 1); circle(4, -2, 3.2, '#5aa83a', '#2e6a1c', 1); circle(0, 1.6, 2.5, '#d9342b', '#8a1a14', 1); }
    ctx.restore();
  }
  function drawTable(t) {
    var x = t.x, y = t.y, sd, J = JUICE[t.dish % 5][0];
    shadow(x, y + 14, 36);
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 5, y - 8, 10, 22); blot(x, y + 15, 15, 5, '#5a3a1e', '#2e1a0a', 1.6);
    blot(x, y - 5, 38, 19, '#6a4322', '#2e1a0a', 2); blot(x, y - 10, 38, 19, '#a9713a', '#4a2e12', 2);
    ctx.strokeStyle = 'rgba(80,45,15,0.4)'; ctx.lineWidth = 1.3; for (sd = -1; sd <= 1; sd++) { ctx.beginPath(); ctx.moveTo(x - 30 + Math.abs(sd) * 5, y - 10 + sd * 8); ctx.lineTo(x + 30 - Math.abs(sd) * 5, y - 10 + sd * 8); ctx.stroke(); }
    circle(x, y - 20, 9, 'rgba(255,210,110,0.25)'); ctx.fillStyle = '#fff3d6'; ctx.fillRect(x - 2, y - 20, 4, 9); blot(x, y - 22.5, 1.8, 3, '#ffb030'); // świeczka
    if (t.left >= 0) for (sd = -1; sd <= 1; sd += 2) { drawPlate(x + sd * 21, y - 8, t.dish + (sd > 0 ? 2 : 0), t.left); drawBottle(x + sd * 10, y - 12, J, t.left); }
  }
  function drawStool(x, y) { ctx.fillStyle = '#4a2e12'; ctx.fillRect(x - 10, y + 8, 4, 12); ctx.fillRect(x + 6, y + 8, 4, 12); blot(x, y + 9, 14, 6, '#8b5a2b', '#3a220e', 1.6); }
  function drawSeat(q, talking) { // mieszkaniec na stołku
    if (q.hero >= 0) return;
    drawStool(q.x, q.y); drawFolk({ id: q.t * 2 + q.side, k: q.k, v: q.v, x: q.x, y: q.y - 4, r: 12, face: q.side < 0 ? 0.45 : Math.PI - 0.45, walk: 0, wait: 1, say: talking ? '.' : '' });
  }
  function drawKeeper(f) {
    var th = CITY.theme || 'home', K = KEEPER[CITY.own || th], S = 1.28, away = Math.sin(f.face) < -0.45, tx = f.x + (away ? 0 : 25 * (Math.cos(f.face) < -0.3 ? -1 : 1)), ty = f.y - (away ? 12 : 3), J = JUICE[f.dish % 5][0];
    if (away && f.carry) tray();
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(S * K.fat, S);
    drawFolk({ id: 3, k: K.k, v: K.v, x: 0, y: 0, r: 12, face: f.face, walk: f.walk, wait: f.wait, say: '', keeper: true });
    if (!away) { var ax = Math.cos(f.face) * 2; ctx.fillStyle = '#fffdf6'; ctx.fillRect(-6 + ax, -5, 12, 14); ctx.strokeStyle = '#b8ae9c'; ctx.lineWidth = 1; ctx.strokeRect(-6 + ax, -5, 12, 14); ctx.fillStyle = '#d9d0be'; ctx.fillRect(-3 + ax, 1, 6, 4); }
    if (th === 'mole') { var hx = Math.cos(f.face) * 3; ctx.beginPath(); ctx.arc(hx, -21, 10, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#c8a0b0'; ctx.lineWidth = 1.2; ctx.stroke(); for (var i = -3; i <= 3; i++) circle(hx + i * 3.2, -21, 2.3, '#fff', '#c8a0b0', 0.8); circle(hx + 7, -27, 2.4, '#e84a7a'); } // czepek
    ctx.restore();
    if (!(away && f.carry) && f.carry) tray();
    text(K.name, f.x, f.y - 52, 12, '#ffe9b0');
    function tray() { blot(tx, ty, 18, 6.5, '#b8c0c8', '#4a525a', 1.6); drawPlate(tx - 6, ty - 3, f.dish, f.carry > 0 ? 1 : 0); drawBottle(tx + 9, ty - 2, J, f.carry > 0 ? 1 : 0); }
  }
  function renderRoomSigns(R0, who) { // dymki w karczmie i tabliczki nad tym, przy czym stoją gracze z tego ekranu
    var seen = [], i, k;
    if (R0.id === 'mag') priestsOf().forEach(function (P, n) { var t = priestTalk(P, n); if (t) drawTalk({ id: n, k: 0, x: P.x, y: R0.y + 262 - (P.k === 8 ? 28 : 20), say: t, sayT: 1 }); });
    if (R0.id === 'hero') tavern(R0).say.forEach(function (q) { drawTalk(q); });
    who.forEach(function (o) { // rozmowa z Grubym Szopem: prosi o pomoc w kuchni
      if (!nearKeeper(o.p) || nearItem(o.p)) return;
      var K = keeperPos(R0), kx = clamp(K.x, 250, W - 250), v = done.kuchnia, D = DIFF[diff], y = K.y - 150;
      if (!(o.p.askT > 0)) { hint([{ b: 'x' }, 'porozmawiaj'], K.x, K.y - 74, 15, '#fff'); return; }
      ctx.fillStyle = 'rgba(16,20,26,0.93)'; ctx.fillRect(kx - 205, y - 12, 410, 92); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; ctx.strokeRect(kx - 205, y - 12, 410, 92);
      text('Goście są głodni, a ja mam tylko dwie łapy!', kx, y + 6, 15, '#ffe9b0'); text('Pomożecie mi dziś w kuchni?', kx, y + 24, 15, '#ffe9b0');
      hint([{ b: 'x' }, 'tak, gotujemy!'], kx - 90, y + 47, 15, '#fff'); if (!touchOn) hint([{ b: 'L2' }, { b: 'R2' }, D.name], kx + 95, y + 47, 13, D.col); else text(D.name, kx + 95, y + 47, 13, D.col);
      text(v === undefined ? 'jeszcze nieukończone' : 'ukończone: ' + DIFF[v].name, kx, y + 68, 12, v === undefined ? '#a89878' : DIFF[v].col);
    });
    for (i = 0; i < who.length; i++) {
      var p = who[i].p, it = nearItem(p);
      if (!it || seen.indexOf(it) >= 0) continue;
      seen.push(it);
      var I = itemInfo(it, p), have = hasItem(p, it), n = Math.max(I.rows.length, I.btns.length), hh = 48 + (I.ult ? 15 : 0) + (I.note ? 15 : 0) + n * 14, w = 152, x = clamp(it.x + (R0.id === 'mag' ? 150 : 0), 60 + w / 2, W - 60 - w / 2), y = Math.max(R0.y + 60, it.y - (it.k === 'col' || it.k === 'own' ? 26 : it.k === 'hero' ? HEROES[it.v].top + 24 : 62) - hh);
      ellipsePath(it.x, it.y + 10, it.r + 16, (it.r + 16) * 0.42); ctx.strokeStyle = p.col.light; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(16,20,26,0.93)'; ctx.fillRect(x - w / 2, y, w, hh); ctx.strokeStyle = p.col.main; ctx.lineWidth = 3; ctx.strokeRect(x - w / 2, y, w, hh);
      text(I.name, x, y + 15, Math.min(15, Math.floor(250 / I.name.length)), p.col.light); k = y + 31;
      if (I.note) { text(I.note, x, k, Math.min(11, Math.floor(280 / I.note.length)), '#ffe066'); k += 15; }
      if (I.ult) { miniBtn('sq', x - 62, k); text(I.ult, x - 50, k, Math.min(11, Math.floor(200 / I.ult.length)), '#7fe0ff', 'left', false); k += 15; }
      if (I.rows.length) bars(x - 50, k, I.rows);
      for (var q = 0; q < I.btns.length; q++) btnLine(I.btns[q][0], I.btns[q][1], x - 62, k + q * 14);
      if (have) text('✓ masz to', x, y + hh - 13, 12, '#7dffb0'); else hint([{ b: 'x' }, it.k === 'hero' ? 'gram tą postacią' : 'weź'], x, y + hh - 13, 12, '#fff');
    }
  }
  function renderHomePause() {
    text('PAUZA', W / 2, 92, 48, '#ffe066');
    hint([{ b: 'x' }, 'albo', { b: 'OPTIONS' }, 'wracamy do miasta'], W / 2, 142, 18);
    if (players.length > 1) hint([{ b: 'tri' }, 'odchodzę z gry (zwalniam miejsce)'], W / 2, 174, 15, '#ccc');
    hint([{ b: 'sq' }, 'muzyka: ' + (music.on ? 'włączona' : 'wyłączona')], W / 2, 204, 15, '#ccc');
    hint([{ b: 'L1', k: '' }, '+', { b: 'R1', k: 'T' }, 'test pada (wykryte pady: ' + countPads() + ')'], W / 2, 234, 15, '#ccc');
    text('Sterowanie', W / 2, 280, 20, '#ffe066');
    hint(['Gałka', { k: 'W A S D' }, 'ruch', '   ', { b: 'x' }, 'atak', '   ', { b: 'sq' }, 'ult / czar'], W / 2, 312, 15, '#eee');
    hint([{ b: 'tri', k: '' }, { b: 'L1' }, 'strzał / czar', '   ', { b: 'o', k: '' }, { b: 'R1' }, 'unik', '   ', 'prawa gałka / myszka: celowanie'], W / 2, 342, 15, '#eee');
    text('Myszka: lewy klik atak, prawy klik strzał', W / 2, 370, 13, '#bbb');
    text('Drugi gracz na klawiaturze: strzałki, num. 1 atak, 2 ult, 3 unik, 5 strzał', W / 2, 390, 13, '#bbb');
    text('Powalonego kolegę podnosisz, stojąc obok niego.', W / 2, 414, 13, '#bbb');
    renderInetLine(456);
  }
  function renderTest() {
    ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, W, H);
    text('TEST PADA', W / 2, 28, 28, '#ffe066');
    var pads = getPads();
    var names = ['X', 'Kółko', 'Kwadr.', 'Trójk.', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPT', 'L3', 'R3', 'Góra', 'Dół', 'Lewo', 'Prawo', 'PS'], xnames = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'BACK', 'START', 'LS', 'RS', 'Góra', 'Dół', 'Lewo', 'Prawo', 'Guide'];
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
        text((isXbox(p) && !rawXbox(p) ? xnames : names)[b] || '', bx + 20, y + 49, 8, on ? '#000' : '#777', 'center', false);
      }
      for (var a = 0; a < p.axes.length && a < 6; a++) {
        var ax = 30 + a * 150, v = padAxis(p, a);
        ctx.fillStyle = '#2a3038'; ctx.fillRect(ax, y + 62, 130, 12);
        ctx.fillStyle = '#5ee0b5'; ctx.fillRect(ax + 65, y + 62, v * 65, 12);
        text('oś ' + a + ': ' + v.toFixed(2), ax + 65, y + 81, 10, '#ccc', 'center', false);
      }
    }
    hint([{ b: 'L1', k: '' }, '+', { b: 'R1', k: 'T' }, 'powrót'], W / 2, 518, 15, '#fff');
  }

  function renderPause() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    if (land.home) { renderHomePause(); return; }
    text('PAUZA', W / 2, H / 2 - 50, 56, '#ffe066');
    hint([{ b: 'x' }, 'albo', { b: 'OPTIONS' }, 'graj dalej'], W / 2, H / 2 + 20, 20);
    hint([{ b: 'tri' }, waveState === 'travel' ? 'wracamy do Podgrodzia' : STAGES[wave] && STAGES[wave].talk ? 'przerwij i wróć do karczmy' : 'przerwij i wróć na mapę'], W / 2, H / 2 + 55, 18, '#ccc');
    hint([{ b: 'sq' }, 'muzyka: ' + (music.on ? 'włączona' : 'wyłączona')], W / 2, H / 2 + 88, 16, '#ccc');
    renderInetLine(H / 2 + 125);
  }

  // Gra przez internet: kod i link dla kolegów albo podpowiedź, jak ją włączyć
  function renderInetLine(y) {
    var L = net.links.i;
    if (net.guest) { // gość: z kim gra (kłopoty pokazuje renderGuest u góry ekranu)
      if (!guestLine()) hint(['Grasz przez internet w grze kolegi (kod ' + net.guest.room + ')'], W / 2, y, 15, '#9f9');
      return;
    }
    if (L.err && !L.on) { hint([L.err], W / 2, y, 14, '#f99'); return; }
    if (!relayBase()) return;
    if (!L.on) { hint([{ b: 'SHARE' }, 'gra przez internet z kolegami'], W / 2, y, 14, '#cfe'); return; }
    if (netOpen(L)) hint(['Przez internet: ' + inetLink() + '   (kod ' + net.room + ', gracze: ' + netCount('i') + ')', '  ', { b: 'SHARE' }, 'wyłącz'], W / 2, y, 15, '#ffe066');
    else hint([L.err || 'Łączenie z przekaźnikiem…', '  ', { b: 'SHARE' }, 'wyłącz'], W / 2, y, 14, '#fc6');
  }

  function renderGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.7, overTimer) + ')'; ctx.fillRect(0, 0, W, H);
    text(quest && quest.lost ? quest.lost : castleLost ? 'ZAMEK ZDOBYTY!' : (kingLost ? (land.siege ? 'ZAMEK ZDOBYTY!' : 'KRÓL POKONANY!') : (cartLost === 'late' ? 'NIE ZDĄŻYLIŚCIE!' : (cartLost ? 'WÓZ ROZBITY!' : (villageLost ? (hamlet ? (land.settle ? 'MIESZKAŃCY PORWANI!' : 'CHOMIKI PORWANE!') : ship ? 'MASZT ŚCIĘTY!' : 'POŻAR WYGRAŁ...') : 'KONIEC GRY')))), W / 2, 140, 56, '#ff6b6b');
    if (quest && quest.lost) text(quest.why, W / 2, 168, quest.why.length > 75 ? 15 : 18, '#ffd0d0');
    else if (castleLost) text('Wrogowie zabrali flagę zza murów.', W / 2, 168, 18, '#ffd0d0');
    else if (cartLost) text(cartLost === 'late' ? 'Czas minął, zanim wóz dojechał do Zagórza.' : 'Świnie rozbiły wóz. Następnym razem brońcie koni!', W / 2, 168, 18, '#ffd0d0');
    else if (villageLost && hamlet) text(land.settle ? 'Napastnicy wywlekli z wioski za dużo mieszkańców. Bijcie najpierw porywaczy!' : 'Hieny wywlekły z wioski za dużo chomików. Bijcie najpierw porywaczy!', W / 2, 168, 18, '#ffd0d0');
    else if (villageLost && ship) text('Morskie Szczury ścięły maszt. Pilnujcie go z obu stron!', W / 2, 168, 18, '#ffd0d0');
    else if (villageLost) text(land.bucket ? 'Za dużo owiec uciekło. Najpierw gaście domy, które palą się najdłużej!' : 'Za mało myszek udało się wynieść z płonących domów.', W / 2, 168, 18, '#ffd0d0');
    else if (kingLost) text(land.siege ? 'Hieny i knury zdobyły Skalne Gniazdo. Następnym razem walczcie bliżej murów!' : 'Potwory dopadły króla. Następnym razem trzymajcie się blisko niego!', W / 2, 168, 18, '#ffd0d0');
    text(land.name + '  —  ' + DIFF[diff].name, W / 2, 198, 22, '#fff');
    var total = 0;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      total += p.score;
      text(p.hero.name + ':  ' + p.score + ' pkt,  ' + p.kills + ' potworów', W / 2, 245 + i * 30, 20, p.col.light);
    }
    text('Razem: ' + total + ' pkt', W / 2, 250 + players.length * 30 + 10, 22, '#ffd34d');
    if (overTimer > 1.2) {
      hint([{ b: 'x' }, STAGES[wave] && STAGES[wave].talk ? 'wracamy do karczmy' : 'wracamy na mapę'], W / 2, 440, 22, '#fff');
      hint([{ b: 'tri' }, 'do Podgrodzia (zmiana postaci i broni)'], W / 2, 475, 16, '#ccc');
    }
  }

  // ---------------------------------------------------------------------------
  // Dzielony ekran na dużych planszach (Podgrodzie, miasto, kopalnia, port). Gdy gracze z tego komputera się rozchodzą, wspólna kamera
  // najpierw się oddala (VZ), a dopiero potem ekran się dzieli: linia jest prostopadła do kierunku między nimi i każdy widzi
  // swoją część z tej strony, po której naprawdę jest. Przy spotkaniu widoki się zrównują i linia znika.
  // Granice to podział Woronoja: każdy punkt ekranu należy do bohatera, który jest na ekranie najbliżej.
  // Każda grupka ma swoje miejsce na ekranie (viewSpots), które przesuwa się powoli, dlatego linie podziału nie skaczą.
  // Kto wchodzi do budynku, zostaje w swojej części ekranu: do układu liczy się miejsce przed drzwiami.
  // ---------------------------------------------------------------------------
  var VIEW_RX = 270, VIEW_RY = 122; // jak daleko od środka ekranu może stać bohater (w pikselach ekranu)
  var SPOT_SPEED = 130, BLEND_SPEED = 420; // najszybszy ruch miejsca grupki i zrównywania się widoków (piksele na sekundę)
  var views = [], viewCams = {}, viewLand = -1; // views: [{ x, y, who: [gracze], polys }]; viewCams: slot -> kamera gracza
  var VZ = 1, VW = W, VH = H; // powiększenie widoku i ile świata się w nim mieści
  var viewSpots = {}, viewSplit = false; // grupka (numery graczy) -> jej miejsce względem środka ekranu
  function viewers() { // kogo pokazuje ten ekran: gości z internetu nie, bo mają własny
    var mine = net.guest ? 'neti' + net.guest.cid + '_' : '', out = players.filter(function (p) { var s = String(p.src); return !(p.auto && players.length > 1) && (mine ? s.indexOf(mine) === 0 : s.indexOf('neti') !== 0); });
    return out.length ? out : players.slice(0, net.guest ? 1 : 4);
  }
  function viewPlace(p) { if (!p.shop) return p; var S = shopOf(p.shop); return { x: S.x, y: S.y + 24 }; } // gdzie gracz jest w mieście, także gdy siedzi w budynku
  function viewBox(ms) { // środek grupy (x, y), jej rozmiar r (1 = ledwo mieści się w jednym widoku bez oddalania), rx, ry: środek tam, gdzie patrzy kamera
    function box(f) { var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; ms.forEach(function (p) { var q = f(p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, dx: (x1 - x0) / 2 / VIEW_RX, dy: (y1 - y0) / 2 / VIEW_RY }; }
    var B = box(viewPlace), C = box(function (p) { return p; });
    return { m: ms, x: B.x, y: B.y, r: Math.sqrt(B.dx * B.dx + B.dy * B.dy), rx: C.x, ry: C.y, key: ms.map(function (p) { return p.slot; }).sort().join() };
  }
  function viewGroups(L) { // podzielony ekran: najbliżsi mają wspólny widok; kto już go ma, zostaje w nim trochę dłużej
    var g = L.map(function (p) { return viewBox([p]); }), i, j, b, best;
    while (g.length > 1) {
      best = null;
      for (i = 0; i < g.length; i++) for (j = i + 1; j < g.length; j++) {
        var A = g[i].m[0].shop, room = A && A === g[j].m[0].shop;
        if (!room && (g.length < 3 || A !== g[j].m[0].shop)) continue;
        b = viewBox(g[i].m.concat(g[j].m)); b.q = room ? 0 : b.r / (viewSpots[b.key] ? 0.6 : 0.35);
        if (b.q <= 1 && (!best || b.q < best.b.q)) best = { i: i, j: j, b: b };
      }
      if (!best) break;
      g.splice(best.j, 1); g[best.i] = best.b;
    }
    return g;
  }
  function viewLayout(g) { // dokąd ma dojść miejsce każdej grupki: u, v od -1 do 1
    var i, j, k, cx = 0, cy = 0, mu = 0, mv = 0, mx = 0, n = g.length, du, dv, d;
    for (i = 0; i < n; i++) { cx += g[i].x / n; cy += g[i].y / n; mu += g[i].spot.x / VIEW_RX / n; mv += g[i].spot.y / VIEW_RY / n; }
    for (i = 0; i < n; i++) { g[i].u = (g[i].x - cx) / VIEW_RX; g[i].v = (g[i].y - cy) / VIEW_RY; mx = Math.max(mx, Math.sqrt(g[i].u * g[i].u + g[i].v * g[i].v)); }
    if (mx < 0.5) { // tuż obok siebie (ktoś wszedł do budynku): kierunek niepewny, więc liczy się też obecny układ
      for (k = 1 - mx * 2, mx = 0, i = 0; i < n; i++) { g[i].u += (g[i].spot.x / VIEW_RX - mu) * k + (i - (n - 1) / 2) * 0.02; g[i].v += (g[i].spot.y / VIEW_RY - mv) * k; mx = Math.max(mx, Math.sqrt(g[i].u * g[i].u + g[i].v * g[i].v)); }
    }
    for (i = 0; i < n; i++) { g[i].u /= mx || 1; g[i].v /= mx || 1; }
    if (n > 2) for (k = 0; k < 40; k++) for (i = 0; i < n; i++) { // przy trzech i czterech widokach: żaden nie może być za wąski
      for (j = 0; j < n; j++) if (i !== j) { du = g[i].u - g[j].u; dv = g[i].v - g[j].v; d = Math.sqrt(du * du + dv * dv) || 0.01; if (d < 1.15) { du = du || 0.01; g[i].u += du / d * (1.15 - d) * 0.3; g[i].v += dv / d * (1.15 - d) * 0.3; } }
      var q = Math.sqrt(g[i].u * g[i].u + g[i].v * g[i].v); if (q > 1) { g[i].u /= q; g[i].v /= q; }
    }
  }
  function cutPoly(poly, a, b, tag) { // zostawia część bliższą punktowi a niż b; t = czyja jest krawędź zaczynająca się w tym rogu
    var out = [], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = a.x - b.x, ny = a.y - b.y, i;
    for (i = 0; i < poly.length; i++) {
      var P = poly[i], Q = poly[(i + 1) % poly.length], dp = (P.x - mx) * nx + (P.y - my) * ny, dq = (Q.x - mx) * nx + (Q.y - my) * ny;
      if (dp >= 0) out.push(P);
      if ((dp >= 0) !== (dq >= 0)) { var k = dp / (dp - dq); out.push({ x: P.x + (Q.x - P.x) * k, y: P.y + (Q.y - P.y) * k, t: dp >= 0 ? tag : P.t }); }
    }
    return out;
  }
  function updateViews() {
    var dt = clamp(time - viewTime, 0, 0.1), i, j, v, L, c, st, d;
    viewTime = time;
    if (!land.town || !players.length) { VZ = 1; VW = W; VH = H; cam.x = 0; cam.y = 0; views = [{ x: 0, y: 0, who: [], polys: null }]; viewLand = -1; return; }
    L = viewers();
    var M = townMap(land), fresh = viewLand !== landNo, all = viewBox(L), zlo = Math.max(ZOOM_OUT, W / M.w, H / M.h), keep = {}, spots = {}, g;
    if (fresh) { viewCams = {}; viewSpots = {}; viewSplit = false; }
    var sameRoom = L[0].shop && L.every(function (p) { return p.shop === L[0].shop; }), inside = !sameRoom && L.some(function (p) { return p.shop; });
    viewSplit = !sameRoom && (inside || all.r > (viewSplit ? 0.85 : 1) / zlo); // wraca do jednego widoku trochę później, niż się dzieli, żeby nie migało
    var zg = sameRoom || inside ? 1 : viewSplit ? zlo + (1 - zlo) * clamp((all.r - 1 / zlo) / 1.2, 0, 1) : clamp(1 / Math.max(all.r, 0.01), zlo, 1);
    VZ = fresh ? zg : VZ + (zg - VZ) * (1 - Math.exp(-dt * (zg < VZ && !viewSplit ? 6 : 1.8)));
    if (Math.abs(VZ - zg) < 0.002) VZ = zg;
    VW = W / VZ; VH = H / VZ;
    var midY = (VH + 56 / VZ) / 2;
    L.forEach(function (p) { // drzwi: bohater jest nagle gdzie indziej, ale na ekranie zostaje w tym samym miejscu
      st = viewCams[p.slot]; if (!st) return;
      st.cut = st.shop !== p.shop;
      if (st.cut) { st.x = p.x - st.px; st.y = p.y - st.py; st.shop = p.shop; }
    });
    g = viewSplit ? viewGroups(L) : [all];
    g.forEach(function (o) {
      o.spot = viewSpots[o.key];
      if (!viewSplit) { o.spot = { x: 0, y: 0 }; return; }
      if (o.spot) return;
      o.spot = { x: 0, y: 0 }; // nowa grupka zaczyna tam, gdzie teraz widać jej środek
      o.m.forEach(function (p) { var t = viewCams[p.slot]; if (t) { o.spot.x += ((o.rx - t.x) - VW / 2) * VZ / o.m.length; o.spot.y += ((o.ry - t.y) - midY) * VZ / o.m.length; } });
    });
    if (viewSplit) {
      viewLayout(g);
      g.forEach(function (o) {
        var dx = o.u * VIEW_RX - o.spot.x, dy = o.v * VIEW_RY - o.spot.y, q = Math.sqrt(dx * dx + dy * dy), m = fresh ? 1 : Math.min(1, Math.min(q * 1.6, SPOT_SPEED) * dt / Math.max(q, 0.01));
        o.spot.x += dx * m; o.spot.y += dy * m; spots[o.key] = o.spot;
      });
    }
    viewSpots = spots;
    g.forEach(function (o) {
      if (sameRoom) c = { x: (W - VW) / 2, y: roomOf(CITY, L[0].shop).y + (H - VH) / 2 }; // wszyscy w jednym pokoju: widać cały
      else c = { x: o.rx - VW / 2 - o.spot.x / VZ, y: o.ry - midY - o.spot.y / VZ };
      if (!o.m[0].shop) { c.x = clamp(c.x, 0, M.w - VW); c.y = clamp(c.y, 0, M.h - VH); } // w pokoju kamera może wyjść za ścianę (tam jest ciemno)
      o.m.forEach(function (p) {
        st = viewCams[p.slot];
        if (!st || (st.cut && sameRoom)) st = { ex: 0, ey: 0 };
        else if (st.key !== o.key || st.cut) { st.ex = st.x - c.x; st.ey = st.y - c.y; } // inna grupka: widok dopływa z miejsca, w którym był
        d = Math.sqrt(st.ex * st.ex + st.ey * st.ey);
        if (d < 1) st.ex = st.ey = 0; else { d = Math.max(0, 1 - clamp(d * 4, 30, BLEND_SPEED) * dt / d); st.ex *= d; st.ey *= d; }
        st.key = o.key; st.shop = p.shop; st.cut = false; st.x = c.x + st.ex; st.y = c.y + st.ey; st.px = p.x - st.x; st.py = p.y - st.y;
        keep[p.slot] = st;
      });
    });
    viewCams = keep; viewLand = landNo;
    views = [];
    for (i = 0; i < L.length; i++) {
      c = viewCams[L[i].slot];
      var pt = { x: L[i].x - c.x + i * 0.01, y: L[i].y - c.y, p: L[i] };
      for (j = 0; j < views.length; j++) if (Math.abs(views[j].x - c.x) < 1.2 && Math.abs(views[j].y - c.y) < 1.2) break;
      if (j < views.length) views[j].who.push(pt); else views.push({ x: c.x, y: c.y, who: [pt], polys: null });
    }
    if (views.length > 1) views.forEach(function (a) {
      a.polys = a.who.map(function (w) {
        var poly = [{ x: 0, y: 0 }, { x: VW, y: 0 }, { x: VW, y: VH }, { x: 0, y: VH }];
        views.forEach(function (b, bi) { b.who.forEach(function (w2) { if (w2 !== w) poly = cutPoly(poly, w, w2, b === a ? -1 : bi); }); });
        return poly;
      });
    });
    v = views[0]; cam.x = Math.round(v.x); cam.y = Math.round(v.y);
  }
  var viewTime = 0;
  function camOf(p) { return (land.town && viewCams[p.slot]) || cam; } // kamera, przez którą widać gracza (celowanie myszką)
  function polyPath(polys) { ctx.beginPath(); polys.forEach(function (q) { q.forEach(function (o, i) { if (i) ctx.lineTo(o.x, o.y); else ctx.moveTo(o.x, o.y); }); ctx.closePath(); }); }
  function drawSeams() { // linia podziału: tym wyraźniejsza, im bardziej różnią się widoki
    var i, k;
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < views.length; i++) (views[i].polys || []).forEach(function (q) {
      for (k = 0; k < q.length; k++) {
        if (!(q[k].t > i)) continue;
        var o = views[q[k].t], n = q[(k + 1) % q.length], d = Math.sqrt(dist2(views[i].x, views[i].y, o.x, o.y));
        ctx.globalAlpha = Math.min(1, d / 50); ctx.lineCap = 'round';
        ctx.strokeStyle = pass ? '#f0c85a' : '#20140a'; ctx.lineWidth = pass ? 2.5 : 8;
        ctx.beginPath(); ctx.moveTo(q[k].x, q[k].y); ctx.lineTo(n.x, n.y); ctx.stroke();
      }
    });
    ctx.globalAlpha = 1; ctx.lineCap = 'butt';
  }
  function drawViews() { // duża plansza: każdy widok osobno, przycięty do swojej części ekranu
    var sx = 0, sy = 0;
    if (shake > 0.5 && state === 'play') { sx = rand(-shake, shake); sy = rand(-shake, shake); }
    ctx.save(); ctx.scale(VZ, VZ);
    for (var i = 0; i < views.length; i++) {
      var v = views[i];
      cam.x = Math.round(v.x); cam.y = Math.round(v.y);
      ctx.save();
      if (i && v.polys) { polyPath(v.polys); ctx.clip(); } // pierwszy widok wypełnia tło, następne kładą się na nim
      ctx.translate(-cam.x + sx, -cam.y + sy);
      var room = v.who.length && v.who[0].p.shop ? roomOf(CITY, v.who[0].p.shop) : null;
      if (room) { ctx.fillStyle = '#120d0a'; ctx.fillRect(cam.x - 20, cam.y - 20, VW + 40, VH + 40); ctx.drawImage(roomPic(room), 0, room.y); }
      else ctx.drawImage(bg, cam.x, cam.y, VW, VH, cam.x, cam.y, VW, VH);
      renderWorld(room);
      if (land.dark && waveState !== 'travel') renderDark();
      drawShouts();
      if (state === 'lobby') { if (room) renderRoomSigns(room, v.who); else renderDoors(); }
      ctx.restore();
    }
    if (views.length > 1) drawSeams();
    ctx.restore();
    cam.x = Math.round(views[0].x); cam.y = Math.round(views[0].y);
  }
  function drawShouts() { // okrzyki wrogów: nad ciemnością i poniżej paska bossa
    if (state !== 'play' || waveState === 'travel') return;
    for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.say) drawTalk({ x: e.x, y: Math.max(e.y - e.r * 1.9 - (e.z || 0) + 30, cam.y + 150), say: e.say, sayT: e.sayT }); }
  }
  function renderDoors() { // drzwi sklepów: podpowiedź i kto jest w środku
    var near = {}, i, k, S, p;
    for (i = 0; i < players.length; i++) { p = players[i]; var n = p.shop || p.auto ? -1 : shopNear(p); if (n >= 0) near[n] = true; }
    for (i = 0; i < CITY.shops.length; i++) {
      S = CITY.shops[i];
      var inside = players.filter(function (q) { return q.shop === S.id; });
      for (k = 0; k < inside.length; k++) text(inside[k].hero.short + ' jest w środku', S.x, S.y - 98 - k * 17, 13, inside[k].col.light);
      if (near[i]) hint(['▲ wejdź: ' + { hero: 'zmiana postaci', wpn: 'broń główna', rng: 'broń na odległość', fit: 'strój i kolor', mag: 'magiczna różdżka' }[S.id]], S.x, S.y - 98 - inside.length * 17 + Math.sin(time * 5) * 1.2, 14, '#ffe066');
    }
  }

  function render() {
    updateViews();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    var inGame = state !== 'test';
    ctx.save();
    if (shake > 0.5 && state === 'play' && !land.town) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    var roll = cart || chase;
    if (inGame && roll) { var boff = Math.round(roll.dist) % W; ctx.drawImage(bg, -boff, 0); ctx.drawImage(bg, W - boff, 0); } // jedzie droga z lasem
    else if (inGame && land.town) drawViews();
    else if (inGame) ctx.drawImage(bg, 0, 0);
    if (inGame && questVisible() && quest.kind === 'giant' && quest.tilt > 0) { var tl = Math.sin(clamp(quest.tilt / 2.2, 0, 1) * Math.PI) * 0.05 * quest.dir; ctx.translate(W / 2, H / 2); ctx.rotate(tl); ctx.scale(1.07, 1.07); ctx.translate(-W / 2, -H / 2); ctx.drawImage(bg, 0, 0); }
    if (inGame && !land.town) { renderWorld(); if (land.dark && waveState !== 'travel') renderDark(); if (land.wind && waveState !== 'travel') renderSnow(); if (land.rain && waveState !== 'travel') renderRain(); if (land.spores && waveState !== 'travel') renderSpores(); if (storm && waveState !== 'travel') renderStorm(); drawShouts(); }
    ctx.restore();
    if (inGame && land.home) renderHomeBar();
    else if (inGame) { renderHUD(); if (tut && waveState === 'fight' && state === 'play') renderTut(); renderBanner(); }
    if (inGame && waveState === 'travel') {
      var tt = travelT, to = travelOutT, fade;
      if (!travelGo) { if (tt >= 0.5) renderTravel(); fade = tt < 0.5 ? tt / 0.5 : 1 - (tt - 0.5) / 0.3; }
      else { if (to < 0.3) renderTravel(); fade = to < 0.3 ? to / 0.3 : 1 - (to - 0.3) / 0.5; }
      fade = clamp(fade, 0, 1);
      if (fade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fade + ')'; ctx.fillRect(0, 0, W, H); }
    }
    if (state === 'lobby' && CITY.theme === 'snow' && !(views[0].who[0] && views[0].who[0].p.shop)) flurry();
    if (state === 'lobby') renderLobby();
    else if (state === 'test') renderTest();
    else if (state === 'pause') renderPause();
    else if (state === 'gameover') renderGameOver();
    renderDiffToast();
    renderGuest();
    drawTouch();
  }

  // Gość: pasek z kłopotem (łączenie, brak gospodarza, inna wersja gry)
  function renderGuest() {
    if (!net.guest) return;
    var line = guestLine();
    if (!line) return;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, H / 2 - 30, W, 60);
    text(line[0], W / 2, H / 2, line[0].length > 70 ? 15 : 20, line[1]);
  }

  // Przyciski, które nie zmieniają gry, tylko tę przeglądarkę: gra przez internet (SHARE / BACK / G) w Jeleniowie i w pauzie, muzyka (□) w pauzie
  function menuKeys() {
    if (state !== 'lobby') net.panel = false;
    if (state !== 'lobby' && state !== 'pause') return;
    eachSource(function (s) {
      var L = net.links.i, local = String(s.id).indexOf('net') !== 0;
      if (state === 'pause') {
        if (pressed(s, 'opt') || pressed(s, 'atk') || pressed(s, 'tri')) return; // pauza i tak się kończy
        if (pressed(s, 'sp')) toggleMusic();
        else if (pressed(s, 'inet')) netSetInet(!L.on);
      } else if (net.guest || !local) return;
      else if (pressed(s, 'inet')) { // pierwszy raz: łączy i pokazuje kod; potem pokazuje i chowa kod
        if (!L.on) { netSetInet(true); net.panel = true; } else { net.panel = !net.panel; SND.select(); }
      } else if (net.panel && pressed(s, 'tri')) { netSetInet(false); net.panel = false; }
    });
  }

  // Start: od razu jesteśmy w Jeleniowie
  if (net.guest) { goHome(); players = []; folk = []; } // gość czeka na stan gry kolegi
  else { loadGear(lsGet('jeleniowo_stroj')); goHome(); }

  // Efekty zgłaszane przez logikę gry: tutaj naprawdę grają i są rysowane
  // Gospodarz gry przez internet zapisuje je też dla gości (netFx), które dostają je razem ze stanem gry
  FX.snd = function (n) { if (SOUND[n]) SOUND[n](); netFx(['s', n]); };
  FX.burst = function (x, y, n, col, spd, size) { fxBurst(x, y, n, col, spd, size); netFx(['b', r1(x), r1(y), n, col, spd, size]); };
  FX.particle = function (q) {
    fxParticle(q);
    netFx(['p', { x: r1(q.x), y: r1(q.y), vx: r1(q.vx), vy: r1(q.vy), life: q.life, max: q.max, col: q.col, size: q.size }]);
  };
  FX.text = function (x, y, text, col, size) { fxText(x, y, text, col, size); netFx(['t', r1(x), r1(y), text, col, size]); };
  FX.shake = function (n) { shake = Math.max(shake, n); netFx(['k', n]); };
  FX.scroll = function (dx) {
    var i;
    for (i = 0; i < particles.length; i++) particles[i].x -= dx;
    for (i = 0; i < texts.length; i++) texts[i].x -= dx;
    netFx(['c', r1(dx)]);
  };
  FX.clear = function () { particles = []; texts = []; netFx(['x']); };
  FX.tick = updateParticles;
  FX.save = function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} };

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

  // Kliknięcie tylko włącza dźwięk. Celowo NIE włączamy pełnego ekranu: w przeglądarce PS4
  // w trybie pełnoekranowym przyciski pada wyrzucały z powrotem do przeglądarki zamiast sterować grą.
  canvas.addEventListener('click', unlockAudio);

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
    try {
      pollInput();
      menuKeys();
      if (!net.guest) gameStep(dt); // gość tylko rysuje stan od gospodarza
      musicSetTrack(!land.home && (state === 'play' || state === 'pause') ? (waveState === 'travel' ? 'menu' : (isBoss(wave) ? 'boss' : 'battle')) : 'menu');
      musicUpdate();
      render();
      netTick(dt);
    } catch (err) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#400'; ctx.fillRect(0, H - 30, W, 30);
      ctx.fillStyle = '#fff'; ctx.font = '12px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText('Błąd: ' + (err && err.message ? err.message : err), 10, H - 12);
      window.JELENIOWO_BLAD = String(err && err.stack || err); // dla testów
    }
  }
  raf(frame);
})();
