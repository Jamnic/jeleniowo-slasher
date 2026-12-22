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
      fur: '#2a2a31', dark: '#0b0b0f', light: '#eeeef2', whisk: 'rgba(235,235,240,0.85)', eye: '#ffd23a' },
    // inf = czary nigdy się nie kończą; splash = kula ognia parzy też wrogów obok
    { name: 'Królik Archibald', short: 'Archibald', desc: 'kostur i czary ognia (bez końca)', kind: 'rabbit', r: 14, top: 40, speed: 178,
      atkTime: 0.22, atkCd: 0.42, reach: 46, arc: 1.6, dmg: 1, kb: 110, style: 'swing', shot: { charge: 0.8, kind: 'fire', spd: 360, dmg: 1, cd: 0.42, kb: 140, inf: true, splash: 34 },
      fur: '#e8e2da', dark: '#8a7e72', light: '#ffffff', whisk: 'rgba(80,60,60,0.7)' },
    { name: 'Wiewiór Piotrek', short: 'Piotrek', desc: 'toporek i mocny łuk', kind: 'squirrel', r: 13, top: 34, speed: 200,
      atkTime: 0.18, atkCd: 0.36, reach: 44, arc: 1.5, dmg: 1, kb: 100, style: 'swing', shot: { charge: 0.9, kind: 'arrow', spd: 640, dmg: 3, cd: 0.6, kb: 260, pierce: 2 },
      fur: '#c0601e', dark: '#6e3208', light: '#f6dcb8', whisk: '#3a1a08' }
  ];

  var ETYPES = {
    grey:   { hp: 1,  speed: 140, r: 11, mass: 0.7, dmg: 1, score: 10,  col: '#a3a7ad', contact: true },  // szara grzywa: słaba, szybka, w stadzie
    blue:   { hp: 3,  speed: 75,  r: 14, mass: 1,   dmg: 1, score: 20,  col: '#2f7fe0', contact: false }, // niebieska grzywa: szabla, skórzana zbroja
    yellow: { hp: 3,  speed: 70,  r: 14, mass: 1,   dmg: 1, score: 25,  col: '#f2c230', contact: true },  // żółta grzywa: oszczepy, skórzana zbroja
    red:    { hp: 12, speed: 52,  r: 20, mass: 3,   dmg: 2, score: 70,  col: '#e03030', contact: false }, // czerwona grzywa: pełna zbroja, młot
    boss:   { hp: 40, speed: 45,  r: 36, mass: 12,  dmg: 2, score: 500, col: '#c0392b', contact: true, name: 'SĘP CZARNOKSIĘŻNIK' },
    // Mewy (po pokonaniu Sępa). fly = lata: nie zatrzymują jej kamienie ani woda.
    gull:     { hp: 1,  speed: 120, r: 11, mass: 0.6, dmg: 1, score: 15,  col: '#b9bfc6', contact: false, fly: true }, // szara mewa: nurkuje ze sztyletem
    xbow:     { hp: 3,  speed: 72,  r: 13, mass: 1,   dmg: 1, score: 25,  col: '#8fd0f5', contact: false }, // błękitno-biała mewa: kusza z daleka
    flamingo: { hp: 4,  speed: 78,  r: 14, mass: 1.1, dmg: 1, score: 25,  col: '#f27aa0', contact: false }, // flaming: topór
    pelican:  { hp: 13, speed: 50,  r: 20, mass: 3,   dmg: 2, score: 80,  col: '#f0ece2', contact: false }, // pelikan: halabarda, tnie daleko
    archgull: { hp: 40, speed: 50,  r: 34, mass: 12,  dmg: 2, score: 600, col: '#3fa9f5', contact: true, name: 'ARCYMEWA' }, // boss: magia wody
    // Owady (od drugiej wyprawy, fala 9+, w krainach hien)
    mosquito:  { hp: 1,  speed: 125, r: 9,  mass: 0.4, dmg: 1, score: 10,  col: '#6b5a48', contact: false, fly: true }, // komar: brzęczy i kąsa w doskoku
    dragonfly: { hp: 3,  speed: 100, r: 13, mass: 0.8, dmg: 1, score: 25,  col: '#ff7a1a', contact: false, fly: true }, // ognista ważka: kule ognia
    spider:    { hp: 5,  speed: 88,  r: 15, mass: 1.2, dmg: 1, score: 30,  col: '#3d2a4f', contact: false },             // pająk: seria ciosów
    basilisk:  { hp: 40, speed: 48,  r: 38, mass: 14,  dmg: 2, score: 700, col: '#4f8f3a', contact: true, name: 'BAZYLISZEK' }, // boss: wzrok-kamień
    // Świnie i dziki (Droga na Zagórzu, Bitwa, Białe Drzewo); ai = zachowanie której hieny przejmują
    pig:      { hp: 1,  speed: 132, r: 11, mass: 0.7, dmg: 1, score: 10,  col: '#f2a7b3', contact: true, ai: 'grey' },  // świnia z włóczniami: stado, rzuca
    spearpig: { hp: 3,  speed: 80,  r: 14, mass: 1,   dmg: 1, score: 20,  col: '#eb9aa8', contact: false, ai: 'blue' }, // świnia z dzidą: długie pchnięcie
    boar:     { hp: 4,  speed: 76,  r: 15, mass: 1.3, dmg: 1, score: 25,  col: '#6e5040', contact: false, ai: 'blue' }, // knur z pałą
    tusker:   { hp: 14, speed: 52,  r: 21, mass: 3.2, dmg: 2, score: 80,  col: '#4b3b31', contact: false, ai: 'red' },  // odyniec z morgenszternem
    warthog:  { hp: 40, speed: 50,  r: 40, mass: 16,  dmg: 2, score: 800, col: '#8c7c6a', contact: true, name: 'GUZIEC DWA KŁY' } // boss: maczuga i kamienie
  };
  function isBossType(t) { return t === 'boss' || t === 'archgull' || t === 'basilisk' || t === 'warthog'; }
  function aiOf(e) { var d = ETYPES[e.type]; return (d && d.ai) || e.type; } // świnie walczą jak hieny
  // Co 4. fala jest wielka bitwa, po kolei: Sęp Czarnoksiężnik, Arcymewa, obrona zamku, Bazyliszek, Guziec Dwa Kły
  function bossTypeFor(w) { return ['warthog', 'boss', 'archgull', 'castle', 'basilisk'][Math.floor(w / 4) % 5]; }
  function isCastle(w) { return isBoss(w) && bossTypeFor(w) === 'castle'; }
  var BOSS_NAMES = { boss: 'Sęp Czarnoksiężnik', archgull: 'Arcymewa', castle: 'Obrona Zamku', basilisk: 'Bazyliszek', warthog: 'Guziec Dwa Kły' };
  var WATER_SLOW = 0.35, BUSH_SLOW = 0.55, RUBBLE_SLOW = 0.6; // spowolnienie w rzece, krzakach i na kamieniach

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

  // kb1: WASD, lewy klik / J atak, spacja / K atak specjalny (obrót), Shift / L unik, prawy klik / I strzał
  var KB_LAYOUTS = [
    { id: 'kb1', up: [87], down: [83], left: [65], right: [68], atk: [74], sp: [32, 75], dash: [16, 76], opt: [13, 27, 80], tri: [81], shot: [73], test: [84], inet: [71], mouse: true },
    { id: 'kb2', up: [38], down: [40], left: [37], right: [39], atk: [97, 190], sp: [98, 188], dash: [99, 191], opt: [13, 27, 80], tri: [8], shot: [101, 12], test: [84], inet: [] }
  ];
  var BTN_KEYS = ['atk', 'sp', 'dash', 'opt', 'tri', 'shot', 'test', 'left', 'right', 'any', 'l2', 'r2', 'inet'];
  // L2 / R2 (klawiatura: - / =) zmniejszają / zwiększają trudność w każdej chwili gry (też w menu).
  // Wtedy L2 nie strzela, a R2 nie robi uniku (zostają Trójkąt i Kółko). false = stare przypisanie.
  var DIFF_KEYS = true;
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
      s.l2 = DIFF_KEYS && padBtn(p, 6); s.r2 = DIFF_KEYS && padBtn(p, 7);
      s.dash = padBtn(p, 1) || padBtn(p, 5) || (!DIFF_KEYS && padBtn(p, 7));
      s.opt = padBtn(p, 9);
      s.tri = padBtn(p, 3);
      s.shot = padBtn(p, 3) || padBtn(p, 4) || (!DIFF_KEYS && padBtn(p, 6));
      s.test = padBtn(p, 4) && padBtn(p, 5);
      s.inet = padBtn(p, 10); // L3 (wciśnięcie lewej gałki): gra przez internet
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
      s.opt = anyKey(K.opt); s.tri = anyKey(K.tri); s.shot = anyKey(K.shot); s.test = anyKey(K.test); s.inet = anyKey(K.inet);
      if (K.mouse) {
        if (mouse.l || mouse.cl) s.atk = true;
        if (mouse.r || mouse.cr) s.shot = true;
        mouse.cl = mouse.cr = false;
        var mp = playerBySrc(K.id);
        if (mp && Date.now() - mouse.moveT < 2500) { // celowanie kursorem, dopóki myszka jest w użyciu
          var mdx = mouse.x - mp.x, mdy = mouse.y - mp.y, mdd = Math.sqrt(mdx * mdx + mdy * mdy);
          if (mdd > 8) { s.ax = mdx / mdd; s.ay = mdy / mdd; }
        }
      }
      s.l2 = DIFF_KEYS && anyKey([189, 109, 173]); s.r2 = DIFF_KEYS && anyKey([187, 107, 61]);
      s.left = s.mx < -0.6; s.right = s.mx > 0.6;
      s.any = s.atk || s.sp || s.dash || s.opt || s.tri || s.shot;
    }
    pollTouch();
    pollNet();

    for (k in sources) {
      if (!sources.hasOwnProperty(k)) continue;
      s = sources[k];
      s.connected = s.seen;
      if (s.any && !s.prev.any) unlockAudio();
    }
  }
  function pressed(s, k) { return !!(s && s.connected && s[k] && !s.prev[k]); }
  function eachSource(fn) { for (var k in sources) if (sources.hasOwnProperty(k) && sources[k].connected) fn(sources[k]); }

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
    { k: 'r2', b: '+', x: W - 96, y: 34, r: 22, menu: true }
  ];
  function touchMenu() { return state === 'lobby' || state === 'pause' || state === 'gameover'; }
  function touchPos(t) {
    var rc = canvas.getBoundingClientRect();
    return { x: (t.clientX - rc.left) * W / (rc.width || 1), y: (t.clientY - rc.top) * H / (rc.height || 1) };
  }
  function touchBtnAt(x, y) {
    // w grze pauza stoi obok napisu FALA; trudność (−/+) w menu w rogu, w pauzie i po przegranej na dole
    var lob = state === 'lobby';
    TBTNS[4].x = lob ? W - 34 : 806; TBTNS[4].y = lob ? 34 : 28;
    TBTNS[5].x = lob ? W - 150 : W / 2 - 40; TBTNS[5].y = lob ? 34 : H - 36;
    TBTNS[6].x = lob ? W - 96 : W / 2 + 40; TBTNS[6].y = TBTNS[5].y;
    for (var i = 0; i < TBTNS.length; i++) {
      var b = TBTNS[i];
      if (b.menu && !touchMenu()) continue;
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
      if (b.menu && !touchMenu()) continue;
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
        if (state === 'lobby') text('START', b.x, b.y, 10, '#ffe066', 'center', false);
        else { ctx.fillRect(b.x - 7, b.y - 8, 5, 16); ctx.fillRect(b.x + 2, b.y - 8, 5, 16); }
      } else text(b.b, b.x, b.y + 1, 24, '#fff', 'center', false);
    }
    ctx.globalAlpha = 1;
    // podpisy przycisków w grze
    if (state === 'play') {
      ctx.globalAlpha = 0.6;
      text('atak', TBTNS[0].x, TBTNS[0].y + 64, 12, '#fff');
      text('obrót', TBTNS[1].x, TBTNS[1].y + 48, 11, '#fff');
      text('unik', TBTNS[2].x, TBTNS[2].y + 48, 11, '#fff');
      text('strzał', TBTNS[3].x, TBTNS[3].y + 48, 11, '#fff');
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
  // Pady przez sieć: telefony i inne komputery dołączają jako kolejni gracze.
  // Dwa łącza (oba mogą działać naraz):
  //  - 'l' sieć domowa: serwer.js wstawia do strony window.JELENIOWO_LAN, gra łączy się z /ws?host;
  //  - 'i' internet: przekaźnik z config.js (window.JELENIOWO_RELAY), pokój o 4-literowym kodzie.
  //    Włącza się klawiszem G albo L3 w menu; kod i klucz gospodarza są zapamiętane w przeglądarce,
  //    więc ten sam link działa też następnego dnia. Kolega otwiera <adres gry>/KOD (albo #KOD) i dostaje pad.html.
  // Źródło sterowania pada to 'net' + łącze + cid, np. 'netiab12cd34'.
  // ---------------------------------------------------------------------------
  var NET_BTNS = ['atk', 'sp', 'dash', 'shot', 'opt', 'tri', 'l2', 'r2'];
  var ROOM_CHARS = 'ABCDEFGHJKLMNPRSTUWXYZ'; // bez I, O, Q, V — łatwo pomylić
  function lsGet(k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function randCode(n, chars) { var s = ''; for (var i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * chars.length)); return s; }
  function relayBase() { // ?relay=ws://localhost:8080 — do testów z serwer.js zamiast przekaźnika w internecie
    var m = /[?&]relay=([^&#]+)/.exec(location.search);
    return String(m ? decodeURIComponent(m[1]) : (window.JELENIOWO_RELAY || '')).replace(/\/+$/, '');
  }
  function makeLink(name) { return { name: name, on: false, ws: null, pads: {}, urls: [], view: 0, last: null, retry: null, err: '' }; }
  var net = { links: { l: makeLink('l'), i: makeLink('i') }, frameT: 0, infoT: 0, busy: false, busyT: 0, cv: null, cv2: null,
    room: lsGet('jeleniowo_room'), hkey: lsGet('jeleniowo_hkey') };
  net.links.l.on = !!window.JELENIOWO_LAN;
  if (!/^[A-Z]{4}$/.test(net.room)) net.room = randCode(4, ROOM_CHARS);
  if (!net.hkey) net.hkey = randCode(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
  lsSet('jeleniowo_hkey', net.hkey);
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
      else if (m.t === 'bye') delete L.pads[m.id];
      else if (m.t === 'in' && m.s) {
        var P = L.pads[m.id];
        if (!P) P = L.pads[m.id] = { s: {}, latch: {} };
        P.s = m.s;
        // krótkie stuknięcie (wciśnij i puść między klatkami) też musi zadziałać
        for (var i = 0; i < NET_BTNS.length; i++) if (m.s[NET_BTNS[i]]) P.latch[NET_BTNS[i]] = true;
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
  function netSetInet(on) {
    var L = net.links.i;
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
  if (lsGet('jeleniowo_inet') === '1' && relayBase()) { net.links.i.on = true; netConnect(net.links.i); }
  function netEach(fn) { for (var k in net.links) if (net.links.hasOwnProperty(k)) fn(net.links[k]); }
  function netOpen(L) { return L.ws && L.ws.readyState === 1; }
  function netInfo(L, info, hidden) {
    if (!netOpen(L)) return;
    try { L.ws.send(JSON.stringify({ t: 'info', st: state, diff: diff, pads: info, hidden: hidden, cast: netCanCast() })); } catch (e) {}
  }
  function netCanCast() { return !!(canvas.toBlob || canvas.toDataURL); }
  // Schowane okno (zminimalizowane, inna karta) wstrzymuje pętlę gry — wtedy co sekundę mówimy padom, co się dzieje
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
  function netCount(name) {
    var n = 0;
    netEach(function (L) { if (!name || L.name === name) for (var k in L.pads) if (L.pads.hasOwnProperty(k)) n++; });
    return n;
  }
  // Co chwilę: każdemu padowi jego bohater i życie; gdy ktoś chce podgląd — klatka obrazu w JPEG
  function netTick(dt) {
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
          // x, y: pad na komputerze celuje myszką względem bohatera na obrazie
          info[src.slice(4)] = { name: p.hero.short, col: p.col.main, hp: p.hp, max: MAXHP, ammo: p.ammo, down: !!p.down, x: Math.round(p.x), y: Math.round(p.y) };
        }
        L.last = info;
        netInfo(L, info, false);
      });
    }
    if (net.busy) { net.busyT += dt; if (net.busyT > 1) net.busy = false; } // zgubione wywołanie toBlob nie blokuje obrazu
    var want = [], far = false;
    netEach(function (L) { if (L.view > 0 && netOpen(L) && L.ws.bufferedAmount < 150000) { want.push(L); if (L.name === 'i') far = true; } });
    if (!want.length) return;
    net.frameT -= dt;
    if (net.frameT > 0 || net.busy) return;
    var send = function (b) {
      for (var j = 0; j < want.length; j++) if (want[j].ws && want[j].ws.readyState === 1) { try { want[j].ws.send(b); } catch (e3) {} }
    };
    if (canvas.toBlob) {
      net.frameT = far ? 0.1 : 0.066; // ok. 15 klatek na sekundę w domu, 10 przez internet
      net.busy = true; net.busyT = 0;
      // mniejszy obraz (640x360) — mniej danych przez wifi, telefon i tak ma mały ekran
      if (!net.cv) { net.cv = document.createElement('canvas'); net.cv.width = 640; net.cv.height = 360; }
      var src = canvas;
      try { net.cv.getContext('2d').drawImage(canvas, 0, 0, 640, 360); if (net.cv.toBlob) src = net.cv; } catch (e4) {}
      try {
        src.toBlob(function (b) { net.busy = false; if (b) send(b); }, 'image/jpeg', 0.55);
      } catch (e2) { net.busy = false; }
    } else if (canvas.toDataURL && window.Uint8Array && window.atob) {
      // stare przeglądarki (np. PS4) nie mają toBlob: mniejszy obraz, rzadziej, przez toDataURL
      net.frameT = 0.2;
      try {
        if (!net.cv2) { net.cv2 = document.createElement('canvas'); net.cv2.width = 480; net.cv2.height = 270; }
        net.cv2.getContext('2d').drawImage(canvas, 0, 0, 480, 270);
        var d = window.atob(net.cv2.toDataURL('image/jpeg', 0.5).split(',')[1] || '');
        var u8 = new Uint8Array(d.length);
        for (var k = 0; k < d.length; k++) u8[k] = d.charCodeAt(k);
        send(u8.buffer);
      } catch (e5) { net.frameT = 2; }
    }
  }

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
  var hazards = []; // gejzery Arcymewy: najpierw ostrzeżenie, potem wybuch wody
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

  // Poziomy trudności: hp = życie wrogów, n = liczba wrogów, spd = szybkość wrogów,
  // soft = szansa, że cios wroga tylko odepchnie (bez utraty serca), hard = szansa na cios za 2 serca
  var DIFF = [
    { name: 'BARDZO ŁATWY', col: '#7fe0ff', hp: 0.5, n: 0.6, spd: 0.8, soft: 0.5, hard: 0 },
    { name: 'ŁATWY', col: '#8fe388', hp: 0.75, n: 0.8, spd: 0.9, soft: 0.25, hard: 0 },
    { name: 'NORMALNY', col: '#ffffff', hp: 1, n: 1, spd: 1, soft: 0, hard: 0 },
    { name: 'TRUDNY', col: '#ffb347', hp: 1.4, n: 1.25, spd: 1.1, soft: 0, hard: 0 },
    { name: 'BARDZO TRUDNY', col: '#ff5d5d', hp: 1.9, n: 1.5, spd: 1.2, soft: 0, hard: 0.3 }
  ];
  var diff = 2, diffToast = 0;
  try { var sd0 = parseInt(window.localStorage.getItem('jeleniowo_diff'), 10); if (sd0 >= 0 && sd0 < DIFF.length) diff = sd0; } catch (e) {}
  function scaleQueue(q, k) { // mniej / więcej wrogów w kolejce (bossowie zostają)
    var i, rest = [], out = [];
    for (i = 0; i < q.length; i++) if (!isBossType(q[i])) rest.push(i);
    if (k < 1) {
      var drop = {}, nd = Math.round(rest.length * (1 - k));
      while (nd-- > 0 && rest.length) drop[rest.splice(Math.floor(Math.random() * rest.length), 1)[0]] = true;
      for (i = 0; i < q.length; i++) if (!drop[i]) out.push(q[i]);
      return out;
    }
    out = q.slice();
    var na = Math.round(rest.length * (k - 1));
    for (i = 0; i < na; i++) out.splice(1 + Math.floor(Math.random() * out.length), 0, q[rest[Math.floor(Math.random() * rest.length)]]);
    return out;
  }
  function changeDiff(d) { // działa od razu: przelicza życie i szybkość wrogów na planszy i kolejkę fali
    var nd = clamp(diff + d, 0, DIFF.length - 1);
    diffToast = 2;
    if (nd === diff) { SND.select(); return; }
    var o = DIFF[diff], n = DIFF[nd], i;
    diff = nd;
    try { window.localStorage.setItem('jeleniowo_diff', String(diff)); } catch (e) {}
    for (i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      e.maxhp = Math.max(1, Math.round(e.maxhp * n.hp / o.hp));
      e.hp = clamp(Math.round(e.hp * n.hp / o.hp), 1, e.maxhp);
      e.speed *= n.spd / o.spd;
    }
    if (state === 'play' && spawnQueue.length) spawnQueue = scaleQueue(spawnQueue, n.n / o.n);
    SND.select();
  }
  function renderDiffToast() {
    if (diffToast <= 0) return;
    var D = DIFF[diff], a = Math.min(1, diffToast / 0.4), bx = W / 2 - 170, by = H - 92, i;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx, by, 340, 64);
    ctx.strokeStyle = D.col; ctx.lineWidth = 2; ctx.strokeRect(bx, by, 340, 64);
    text('TRUDNOŚĆ', W / 2, by + 15, 12, '#ccc');
    text(D.name, W / 2, by + 36, 22, D.col);
    for (i = 0; i < DIFF.length; i++) circle(W / 2 - 40 + i * 20, by + 54, 5, i <= diff ? D.col : 'rgba(255,255,255,0.2)');
    text('L2', bx + 22, by + 36, 14, '#aaa'); text('R2', bx + 318, by + 36, 14, '#aaa');
    ctx.globalAlpha = 1;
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
    enemies = []; projectiles = []; particles = []; pickups = []; texts = []; marks = []; heroShots = []; hazards = [];
    for (var i = 0; i < players.length; i++) resetPlayer(players[i]);
    wave = 0; castleLost = false; kingLost = false; king = null; cartLost = ''; villageLost = false;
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
    king = (landDef(wave).king && !isBoss(wave)) ? makeKing() : null;
    if (king) showBanner('OBRONA KRÓLA!', land.name, 'Król nie ma broni — chrońcie go przed potworami!');
    else if (cart) showBanner('W DROGĘ!', land.name, 'Wsiadajcie na wóz — jedzie tylko, gdy ktoś na nim stoi!');
    else if (allies.length) showBanner('BITWA!', land.name, 'Pomóżcie Lisiemu Legionowi! Podnoście rannych legionistów.');
    else if (village) showBanner('POŻAR!', land.name, 'Wejdźcie do płonących domów i wynieście myszki na łąkę!');
    else if (isCastle(wave)) showBanner('OBRONA ZAMKU!', land.name, 'Nie dajcie zabrać flagi! Zrzucajcie drabiny!');
    else if (isBoss(wave)) showBanner('BOSS!', land.name, BOSS_NAMES[bossTypeFor(wave)] + ' nadchodzi!');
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
  // W krainach mew walczą mewy: te same role co u hien (szybkie stado, wojownik, strzelec, siłacz)
  var GULL_OF = { grey: 'gull', blue: 'flamingo', yellow: 'xbow', red: 'pelican' };
  // W krainach owadów (Żabie Bagna, Czarne Moczary) zamiast hien walczą owady
  var INSECT_OF = { grey: 'mosquito', blue: 'spider', yellow: 'dragonfly', red: 'spider' };
  // Na Drodze na Zagórzu, w Bitwie i w Białym Drzewie walczą świnie i dziki
  var PIG_OF = { grey: 'pig', blue: 'boar', yellow: 'spearpig', red: 'tusker' };
  function buildWave(n) { return scaleQueue(buildWaveBase(n), DIFF[diff].n); }
  function buildWaveBase(n) {
    var np = Math.max(1, players.length), q = [], i, k;
    var L = landDef(n);
    if (isCastle(n)) { // szturm na zamek: dużo wrogów, hieny i mewy razem
      var cc = 6 + Math.floor(n / 3) + np * 3;
      for (i = 0; i < cc; i++) {
        var ct = pickWeighted([['blue', 3], ['grey', 2.5], ['yellow', 1.2], ['red', 0.9]]);
        var cg = n > 8 && Math.random() < 0.5;
        for (k = 0; k < (ct === 'grey' ? 2 : 1); k++) q.push(cg ? GULL_OF[ct] : ct);
      }
      return q;
    }
    if (isBoss(n)) {
      var bt = bossTypeFor(n);
      q.push(bt);
      for (i = 0; i < 2 + np; i++) {
        if (bt === 'archgull') q.push(i % 2 ? 'xbow' : 'gull');
        else if (bt === 'basilisk') q.push(i % 2 ? 'spider' : 'mosquito');
        else if (bt === 'warthog') q.push(i % 2 ? 'boar' : 'pig');
        else q.push(n >= 8 ? 'blue' : 'grey');
      }
      return q;
    }
    var count = 2 + n * 2 + (np - 1) * 2;
    if (L.battle) count = 16 + n + np * 4; // bitwa: dużo wrogów naraz
    if (L.calm) count = Math.ceil(count * 0.7); // Złota Dolina: spokojniej
    for (i = 0; i < count; i++) {
      var pool = [['blue', 3], ['grey', 2]];
      if (n >= 2) pool.push(['yellow', 1.5]);
      if (n >= 4) pool.push(['red', 0.6 + n * 0.05]);
      var t = pickWeighted(pool);
      if (L.pigs) { var pg = randomPig(); q.push(pg); if (pg === 'pig') q.push('pig'); continue; } // świnie chodzą parami
      var gulls = !!L.gulls;
      if (n > 8 && Math.random() < 0.25) gulls = !gulls; // od drugiej wyprawy hieny i mewy trochę się mieszają
      var pack = t === 'grey' ? (n >= 3 ? 3 : 2) : 1; // szare chodzą (i latają) stadami
      var bugs = !gulls && INSECT_OF[t] && (L.bugs || (n > 16 && Math.random() < 0.2));
      for (k = 0; k < pack; k++) q.push(gulls ? GULL_OF[t] : (bugs ? INSECT_OF[t] : t));
    }
    return q;
  }

  function makeEnemy(type, x, y) {
    var d = ETYPES[type];
    var hp = Math.ceil(d.hp * (1 + (wave - 1) * 0.07));
    if (isBossType(type)) hp = 30 + players.length * 15 + wave * 3;
    hp = Math.max(1, Math.round(hp * DIFF[diff].hp));
    var en = {
      type: type, x: x, y: y, r: d.r, hp: hp, maxhp: hp, mass: d.mass, dmg: d.dmg, score: d.score,
      speed: d.speed * (1 + Math.min(0.4, (wave - 1) * 0.02)) * DIFF[diff].spd,
      kx: 0, ky: 0, flash: 0, t: rand(0, 10), cd: rand(1, 3), mode: 'walk', modeT: 0, cx: 0, cy: 0,
      hits: {}, spawnT: 0.3, atkN: 0, dead: false, contact: d.contact, face: rand(0, Math.PI * 2),
      hasSpear: (d.ai || type) === 'grey', cover: null, blockT: 0, slideDir: 1, fly: !!d.fly, diveHit: [], orbit: Math.random() < 0.5 ? -1 : 1
    };
    if (type === 'yellow' || type === 'xbow') en.cover = pickCover();
    en.huntKing = !!king && Math.random() < 0.3; // część potworów poluje na króla
    en.huntCart = !!cart && Math.random() < 0.35; // część napada na wóz i konie
    if (castle) en.route = pickRoute(type);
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
      if (side === 1 && sea) side = 0; // na wybrzeżu nie wychodzą z morza
      if (cart || allies.length || village) { // z przodu (z prawej), z góry i z dołu; na drodze rzadko z tyłu
        var cr = Math.random();
        if (cr < 0.5) { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
        else if (cr < (cart ? 0.85 : 1)) { x = rand(W / 2, ARENA.x1 - 30); y = Math.random() < 0.5 ? ARENA.y0 + 18 : ARENA.y1 - 18; }
        else { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
      } else if (castle) { // pod zamkiem: z dołu albo z boków, zawsze przed murem
        if (side < 2) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y1 - 18; }
        else { x = side === 2 ? ARENA.x0 + 18 : ARENA.x1 - 18; y = rand(castle.y1 + 50, ARENA.y1 - 20); }
      }
      else if (side === 0) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y0 + 18; }
      else if (side === 1) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = ARENA.y1 - 18; }
      else if (side === 2) { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 20, ARENA.y1 - 20); }
      else { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 20, ARENA.y1 - 20); }
      tries++;
    } while (tries < 25 && (tooClose(x, y, 170) || blockedAt(x, y, 22)));
    return [x, y];
  }
  function spawnFromQueue() {
    var type = spawnQueue.shift();
    var bossy = isBossType(type);
    var pt = bossy ? [W / 2, ARENA.y0 + 70] : spawnPoint();
    marks.push({ x: pt[0], y: pt[1], type: type, t: bossy ? 1.5 : 0.9, max: bossy ? 1.5 : 0.9 });
    if (bossy) SND.roar();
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
    projectiles.push({ x: x, y: y, vx: ux * spd, vy: uy * spd, r: kind === 'rock' ? 9 : ((kind === 'arrow' || kind === 'bolt') ? 4 : ((kind === 'magic' || kind === 'water') ? 7 : 6)), kind: kind, dmg: dmg, life: 5 });
  }

  // ---------------------------------------------------------------------------
  // Gracze
  // ---------------------------------------------------------------------------
  function hurtPlayer(p, dmg, fx, fy) {
    if (p.king) { hurtKing(p, dmg, fx, fy); return; }
    if (p.cartPart) { hurtCart(p, dmg, fx, fy); return; }
    if (p.ally) { hurtAlly(p, dmg, fx, fy); return; }
    if (p.down || p.inv > 0 || p.dashT > 0) return;
    var D = DIFF[diff];
    if (D.soft && Math.random() < D.soft) { // łatwiej: tylko odepchnięcie
      p.inv = 0.8;
      var sa = Math.atan2(p.y - fy, p.x - fx);
      p.kx = Math.cos(sa) * 220; p.ky = Math.sin(sa) * 220;
      addText(p.x, p.y - 30, 'UFF!', '#bfe8ff', 14); SND.block();
      return;
    }
    if (D.hard && Math.random() < D.hard) dmg++;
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
    p.shotCd = Math.max(0, (p.shotCd || 0) - dt); p.shotT = Math.max(0, (p.shotT || 0) - dt); p.stoneT = Math.max(0, (p.stoneT || 0) - dt);

    var mx = inp.mx, my = inp.my;
    var moving = (mx * mx + my * my) > 0.04;

    var ter = terrainAt(p.x, p.y), slow = TERRAIN_SLOW[ter] || 1;
    if (p.down) {
      // Powalony gracz może się powoli czołgać w stronę przyjaciół
      p.x += mx * 45 * dt; p.y += (my * 45 + seaDrift(p.x, p.y)) * dt;
      clampToArena(p);
      pushOut(p);
      return;
    }

    if (p.dashT > 0) {
      p.dashT -= dt;
      var dsp = DASH_SPEED * Math.min(1, slow + 0.2);
      p.x += p.dx * dsp * dt; p.y += p.dy * dsp * dt;
      if (particles.length < 400) particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.col.light, size: 6 });
    } else {
      var sp = p.hero.speed * (p.atkT > 0 ? 0.6 : 1) * (p.spT > 0 ? 0.75 : 1) * (p.stoneT > 0 ? 0.25 : 1) * slow;
      if (moving && ter && Math.random() < dt * 10) terrainPuff(ter, p.x, p.y + p.r * 0.6);
      p.x += (mx * sp + p.kx) * dt; p.y += (my * sp + p.ky) * dt;
    }
    p.y += seaDrift(p.x, p.y) * dt; // fale na wybrzeżu spychają i wciągają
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
    // Strzał albo rzut (trójkąt / L1): od razu, bez ładowania, ale każdy zabiera jedną strzałę
    p.charge = 0;
    if (inp.shot && (p.ammo > 0 || p.hero.shot.inf) && p.shotCd <= 0 && p.spT <= 0 && p.dashT <= 0) {
      if (!aiming) autoAim(p, 420, 0.6);
      p.shotCd = p.hero.shot.cd; p.shotT = 0.25;
      if (!p.hero.shot.inf) p.ammo--;
      heroShoot(p);
      if (p.hero.shot.kind === 'fire') { sfx(300, 0.25, 'sawtooth', 0.04, 90); sfx(900, 0.12, 'triangle', 0.03, 400); } else SND.toss();
    } else {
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
        kind: sh.kind, dmg: sh.dmg, kb: sh.kb || 120, pierce: sh.pierce || 1, splash: sh.splash || 0, life: 1.5, p: p, hit: [], rot: 0 });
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
      if (bb.kind === 'crate') dropPickup(bb.x, bb.y, Math.random() < 0.45 ? 'ammo' : 'coin'); // w skrzyniach są łupy
      if (bb.kind === 'chest') { for (var ci = 0; ci < 4; ci++) dropPickup(bb.x, bb.y, 'coin'); dropPickup(bb.x, bb.y, Math.random() < 0.5 ? 'heart' : 'ammo'); } // skarb!
    }
  }
  function shakeFruit(t) { // owoc spada z drzewa i leczy jak serce
    t.fruit--;
    var a = Math.random() * Math.PI * 2;
    pickups.push({ x: t.x + Math.cos(a) * 6, y: t.y + t.r + 10, r: 8, type: 'fruit', vx: Math.cos(a) * 60, vy: 50, t: 0, life: 14, v: t.v });
    burst(t.x, t.y - 30, 10, '#5aa64a', 120, 4);
    SND.coin();
  }
  function updateHeroShots(dt) {
    for (var i = heroShots.length - 1; i >= 0; i--) {
      var hs = heroShots[i], j;
      hs.x += hs.vx * dt; hs.y += hs.vy * dt; hs.life -= dt; hs.rot += dt * 22;
      var gone = hs.life <= 0 || hs.x < ARENA.x0 || hs.x > ARENA.x1 || hs.y < ARENA.y0 || hs.y > ARENA.y1;
      var blk = gone ? null : projectileBlocked(hs);
      if (blk) {
        gone = true; burst(hs.x, hs.y, 4, '#9b6b3a', 80);
        if (blk.kind === 'fruittree' && blk.fruit > 0) shakeFruit(blk);
      }
      if (!gone) {
        for (j = obstacles.length - 1; j >= 0; j--) {
          var bb = obstacles[j];
          if (!bb.breakable) continue;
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
            if (hs.splash) fireSplash(hs, e);
            hs.pierce--;
            if (hs.pierce <= 0) { gone = true; break; }
          }
        }
      }
      if (gone && hs.splash && !hs.hit.length) burst(hs.x, hs.y, 8, '#ff8a1a', 120, 3); // kula ognia gaśnie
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
      if (!bb.breakable || bb.hits[p.slot] === p.swing) continue;
      var qx = clamp(p.x, bb.x - bb.w / 2, bb.x + bb.w / 2), qy = clamp(p.y, bb.y - bb.h / 2, bb.y + bb.h / 2);
      var bdx = qx - p.x, bdy = qy - p.y, bd = Math.sqrt(bdx * bdx + bdy * bdy);
      if (bd > reach) continue;
      if (!full && bd > p.r + 4 && Math.abs(angDiff(Math.atan2(bdy, bdx), p.face)) > arc / 2 + 0.25) continue;
      bb.hits[p.slot] = p.swing;
      damageBarricade(i, dmg, p, qx, qy);
    }
    // Uderzenie w drzewo owocowe strąca owoc
    for (i = 0; i < obstacles.length; i++) {
      var ft = obstacles[i];
      if (ft.kind !== 'fruittree' || ft.fruit <= 0 || ft.hits[p.slot] === p.swing) continue;
      var fdx = ft.x - p.x, fdy = ft.y - p.y, fd = Math.sqrt(fdx * fdx + fdy * fdy);
      if (fd > reach + ft.r) continue;
      if (!full && fd > p.r + ft.r + 4 && Math.abs(angDiff(Math.atan2(fdy, fdx), p.face)) > arc / 2 + 0.25) continue;
      ft.hits[p.slot] = p.swing;
      shakeFruit(ft);
    }
    // Obrona zamku: uderzenia w drabinę ją przewracają
    if (castle) {
      for (i = 0; i < castle.ladders.length; i++) {
        var ld = castle.ladders[i];
        if (!ld.open || ld.hits[p.slot] === p.swing) continue;
        var lqx = clamp(p.x, ld.x - ld.w / 2, ld.x + ld.w / 2), lqy = clamp(p.y, ld.y - ld.h / 2, ld.y + ld.h / 2);
        var ldx = lqx - p.x, ldy = lqy - p.y, ldd = Math.sqrt(ldx * ldx + ldy * ldy);
        if (ldd > reach) continue;
        if (!full && ldd > p.r + 4 && Math.abs(angDiff(Math.atan2(ldy, ldx), p.face)) > arc / 2 + 0.25) continue;
        ld.hits[p.slot] = p.swing;
        ld.hp -= dmg;
        burst(lqx, lqy, 5, '#a3703c', 110);
        SND.wood();
        if (ld.hp <= 0) knockLadder(ld, p);
      }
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
    var bossy = isBossType(e.type);
    burst(e.x, e.y, bossy ? 60 : 14, ETYPES[e.type].col, bossy ? 320 : 200);
    if (e.fly || bossy) burst(e.x, e.y - e.r, bossy ? 20 : 6, '#ffffff', 150, 4); // pióra
    if (p) { p.score += e.score; p.kills++; addText(e.x, e.y - e.r, '+' + e.score, p.col.light); }
    shake = Math.max(shake, bossy ? 14 : 3);
    SND.kill();
    var i;
    if (bossy) {
      for (i = 0; i < 10; i++) dropPickup(e.x, e.y, 'coin');
      for (i = 0; i < players.length + 1; i++) dropPickup(e.x, e.y, 'heart');
      // boss znika razem ze swoimi sługami
      for (i = 0; i < enemies.length; i++) if (!enemies[i].dead && enemies[i] !== e) killEnemy(enemies[i], null);
      marks = [];
      projectiles = [];
      hazards = [];
    } else {
      if (e.type === 'yellow' || e.type === 'xbow' || e.type === 'dragonfly' || ((e.type === 'grey' || e.type === 'pig' || e.type === 'gull' || e.type === 'mosquito') && Math.random() < 0.35)) dropPickup(e.x, e.y, 'ammo');
      var r = Math.random();
      if (r < 0.10) dropPickup(e.x, e.y, 'heart');
      else if (r < 0.45) dropPickup(e.x, e.y, 'coin');
    }
  }

  // ---------------------------------------------------------------------------
  // Wrogowie
  // ---------------------------------------------------------------------------
  var SLAM_OFF = 30, SLAM_R = 50; // uderzenie młotem czerwonej hieny: punkt przed nią i promień
  var SPEAR_REACH = 105, SPEAR_ARC = 0.8; // pchnięcie włócznią Arcymewy: daleko, ale wąsko
  var HALB_REACH = 98, HALB_ARC = 2.3; // cięcie halabardą pelikana: zasięg i szerokość

  function turnTo(e, a, dt, spd) { e.face += angDiff(a, e.face) * Math.min(1, dt * spd); }

  // Cios bronią w kierunku, w który patrzy hiena
  // Tarcza Witka: czy cios albo pocisk z punktu (fx, fy) trafia w tarczę (z przodu)
  var SHIELD_ARC = 1.45; // pół szerokości osłony w radianach (prawie cały przód)
  function shieldBlocks(p, fx, fy) {
    return !!p.hero.shield && p.spT <= 0 && Math.abs(angDiff(Math.atan2(fy - p.y, fx - p.x), p.face)) < SHIELD_ARC;
  }
  function showBlock(p, x, y) {
    burst(x, y, 8, '#ffe9a0', 140);
    addText(p.x, p.y - 30, 'BLOK!', '#ffe066', 15);
    SND.block();
    p.score += 5;
  }

  function enemyStrike(e, reach, arc) {
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p.down) continue;
      var dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > reach + p.r) continue;
      if (d > e.r + p.r && Math.abs(angDiff(Math.atan2(dy, dx), e.face)) > arc / 2) continue;
      // tarcza Witka zatrzymuje zwykłe cięcia z przodu (ale nie ciężką halabardę)
      if (e.dmg < 2 && p.inv <= 0 && p.dashT <= 0 && shieldBlocks(p, e.x, e.y)) {
        showBlock(p, (p.x + e.x) / 2, (p.y + e.y) / 2);
        e.kx -= dx / (d || 1) * 160 / e.mass; e.ky -= dy / (d || 1) * 160 / e.mass;
        continue;
      }
      hurtPlayer(p, e.dmg, e.x, e.y);
    }
    if (castle && !castle.gate.open) { // atakujący rąbią bramę
      var g = castle.gate, qx = clamp(e.x, g.x - g.w / 2, g.x + g.w / 2), qy = clamp(e.y, g.y - g.h / 2, g.y + g.h / 2);
      var gdx = qx - e.x, gdy = qy - e.y, gd = Math.sqrt(gdx * gdx + gdy * gdy);
      if (gd <= reach && (gd < e.r + 4 || Math.abs(angDiff(Math.atan2(gdy, gdx), e.face)) < arc / 2 + 0.3)) damageGate(e.dmg, qx, qy);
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
    if (castle && !castle.gate.open) {
      var g = castle.gate, qx = clamp(sx, g.x - g.w / 2, g.x + g.w / 2), qy = clamp(sy, g.y - g.h / 2, g.y + g.h / 2);
      if (dist2(sx, sy, qx, qy) < SLAM_R * SLAM_R) damageGate(e.dmg * 2, qx, qy);
    }
    burst(sx, sy, 18, '#a08060', 230, 5);
    shake = Math.max(shake, 8);
    SND.slam();
  }

  function pickCover() {
    var bestB = null;
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.breakable && (!bestB || b.archers < bestB.archers)) bestB = b;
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

  // ---------------------------------------------------------------------------
  // Obrona zamku: mur przez cały ekran, brama, drabiny i flaga za murem
  // ---------------------------------------------------------------------------
  // Wejścia do zamku: castle.entries[0] to brama, dalej drabiny.
  function pickRoute(type) {
    if (type === 'red' || type === 'pelican') return 0; // siłacze rozbijają bramę
    if ((type === 'blue' || type === 'flamingo') && Math.random() < 0.35) return 0;
    return 1 + Math.floor(Math.random() * castle.ladders.length);
  }
  function nearestOpenEntry(x, slim) { // najbliższa stojąca drabina; jak żadnej nie ma, brama
    var best = 0, bd = 1e9;
    for (var i = 1; i < castle.entries.length; i++) {
      var en = castle.entries[i];
      if (!en.open || slim) continue;
      var d = Math.abs(en.x - x);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function navPoint(x, y) { return { x: x, y: y, r: -200, nav: true, fake: true }; } // punkt drogi (nie da się go zaatakować)
  // Dokąd idzie wróg podczas szturmu: do bohatera, do wejścia, w górę drabiny, na bramę albo do flagi
  function castleTarget(e, near) {
    var C = castle, nd = near ? Math.sqrt(dist2(e.x, e.y, near.x, near.y)) : 1e9;
    if (near && nd < 80) return near; // bohater tuż obok: walka
    if (e.y < C.y0 - 2) { // już za murem
      e.climb = false;
      if (near && nd < 170 && near.y < C.y1) return near;
      return { x: C.flag.x, y: C.flag.y + 12, r: 8, flag: true, fake: true };
    }
    if (near && nd < 130 && near.y > C.y0) return near; // bohater zszedł z muru
    var ent = C.entries[e.route] || C.entries[0];
    if (ent.kind === 'ladder' && !ent.open) { e.climb = false; e.route = nearestOpenEntry(e.x, e.r > 15); ent = C.entries[e.route]; }
    if (ent.kind === 'ladder' && e.r > 15) { e.route = 0; ent = C.entries[0]; } // za duży na drabinę
    if (e.climb) return navPoint(ent.x, C.y0 - e.r - 16); // wspina się albo przechodzi przez rozbitą bramę
    var bx = ent.x, byy = C.y1 + e.r + 10;
    if (ent.kind === 'gate' && !ent.open) {
      if (Math.abs(e.x - bx) < ent.w / 2 && e.y < byy + 40) return { x: clamp(e.x, bx - ent.w / 2 + 6, bx + ent.w / 2 - 6), y: C.y1, r: 6, gate: true, fake: true };
      return navPoint(clamp(e.x, bx - ent.w / 2 + 10, bx + ent.w / 2 - 10), byy);
    }
    if (Math.abs(e.x - bx) < 8 && Math.abs(e.y - byy) < 14) { e.climb = true; return navPoint(bx, C.y0 - e.r - 16); }
    return navPoint(bx, byy);
  }
  function castleBand(e) {
    var C = castle, i;
    e.climbing = false;
    if (e.y < C.y0 - e.r - 22 || e.y > C.y1 + e.r + 8) return false;
    for (i = 0; i < C.ladders.length; i++) {
      var l = C.ladders[i];
      if (l.open && Math.abs(e.x - l.x) < l.w / 2 + 6) { e.climbing = e.y > C.y0 - e.r - 10 && e.y < C.y1 + e.r; return true; }
    }
    return C.gate.open && Math.abs(e.x - C.gate.x) < C.gate.w / 2 + 6;
  }
  function drawGateFloor() { // przejście przez rozbitą bramę: bruk na ziemi, pod postaciami
    var g = castle.gate, x0 = g.x - g.w / 2, y0 = castle.y0, y1 = castle.y1, k;
    ctx.fillStyle = '#a89f8c'; ctx.fillRect(x0, y0 - 6, g.w, y1 - y0 + 18);
    ctx.strokeStyle = 'rgba(80,72,60,0.45)'; ctx.lineWidth = 1;
    for (k = y0; k < y1 + 12; k += 10) { ctx.beginPath(); ctx.moveTo(x0, k); ctx.lineTo(x0 + g.w, k); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x0, y0 - 6, 6, y1 - y0 + 18); ctx.fillRect(x0 + g.w - 6, y0 - 6, 6, y1 - y0 + 18);
    ctx.fillStyle = '#7a4f28'; // drzazgi i deski z wrót leżą na ziemi
    ctx.save(); ctx.translate(x0 + 12, y1 + 18); ctx.rotate(0.5); ctx.fillRect(-12, -3, 24, 6); ctx.restore();
    ctx.save(); ctx.translate(x0 + g.w - 12, y1 + 22); ctx.rotate(-0.3); ctx.fillRect(-14, -3, 28, 6); ctx.restore();
    ctx.save(); ctx.translate(g.x + 4, y0 + 4); ctx.rotate(1.2); ctx.fillRect(-8, -2.5, 16, 5); ctx.restore();
  }
  function damageGate(dmg, x, y) {
    var g = castle.gate;
    if (g.open) return;
    g.hp -= dmg;
    burst(x, y, 6, '#a3703c', 120);
    SND.wood();
    if (g.hp <= 0) {
      g.hp = 0; g.open = true;
      burst(g.x, g.y, 30, '#7a5532', 230, 6);
      addText(g.x, g.y - 40, 'BRAMA ROZBITA!', '#ff6b6b', 22);
      shake = Math.max(shake, 10);
      SND.slam();
    }
  }
  function knockLadder(ld, p) {
    ld.open = false; ld.downT = 7; ld.hp = ld.maxhp;
    var C = castle, fell = 0;
    for (var i = 0; i < enemies.length; i++) { // wspinający się spadają na ziemię
      var e = enemies[i];
      if (e.fly || e.dead || Math.abs(e.x - ld.x) > ld.w / 2 + e.r) continue;
      if (e.y < C.y0 - e.r - 18 || e.y > C.y1 + e.r + 2) continue;
      e.y = C.y1 + e.r + 16; e.climb = false;
      damageEnemy(e, 1, e.x, e.y - 30, 150, p);
      fell++;
    }
    if (p) { p.score += 20 + fell * 10; addText(ld.x, C.y0 - 26, 'DRABINA ZRZUCONA!', p.col.light, 16); }
    burst(ld.x, C.y1, 14, '#a3703c', 180, 4);
    shake = Math.max(shake, 5);
    SND.slam();
  }
  var castleLost = false;
  // --- obrona króla (Hienowy Las, Złota Dolina): król bez broni ucieka przed potworami
  var king = null, kingLost = false, KING_HP = 10;
  function makeKing() {
    var n = 0, sx = 0, sy = 0, i;
    for (i = 0; i < players.length; i++) { sx += players[i].x; sy += players[i].y; n++; }
    return { king: true, x: clamp(n ? sx / n : W / 2, ARENA.x0 + 40, ARENA.x1 - 40), y: clamp(n ? sy / n + 40 : H / 2, ARENA.y0 + 40, ARENA.y1 - 40), r: 13, hp: KING_HP, maxhp: KING_HP, inv: 1, dashT: 0, spT: 0, down: false,
      kx: 0, ky: 0, face: Math.PI / 2, walk: 0, hurtT: 0, panic: 0, cryT: 0, ammo: 99, score: 0, kills: 0, revive: 0,
      col: { main: '#c0392b', light: '#ffd34d' }, hero: { shield: false, top: 30 } };
  }
  function hurtKing(k, dmg, fx, fy) {
    if (k.down || k.inv > 0) return;
    k.hp -= 1; // król traci najwyżej jedno serce na raz
    k.inv = 1.3; k.hurtT = 0.5;
    var a = Math.atan2(k.y - fy, k.x - fx);
    k.kx = Math.cos(a) * 240; k.ky = Math.sin(a) * 240;
    burst(k.x, k.y, 10, '#f7c948', 160);
    addText(k.x, k.y - 44, 'AUĆ!', '#ffd34d', 16);
    shake = Math.max(shake, 5);
    SND.hurt();
    if (k.hp <= 0) {
      k.hp = 0; k.down = true; kingLost = true;
      addText(k.x, k.y - 44, 'KRÓL POKONANY!', '#ff6b6b', 22);
      for (var i = 0; i < players.length; i++) { players[i].down = true; players[i].hp = 0; }
    }
  }
  function updateKing(dt) {
    var k = king, i;
    k.inv = Math.max(0, k.inv - dt); k.hurtT = Math.max(0, k.hurtT - dt);
    if (k.down) return;
    var vx = 0, vy = 0, danger = 0;
    for (i = 0; i < enemies.length; i++) { // ucieka od potworów (najmocniej od najbliższych)
      var e = enemies[i];
      if (e.dead || e.spawnT > 0) continue;
      var dx = k.x - e.x, dy = k.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, reach = isBossType(e.type) ? 320 : 230;
      if (d > reach) continue;
      var w = (reach - d) / reach * (isBossType(e.type) ? 2 : 1);
      vx += dx / d * w; vy += dy / d * w; danger = Math.max(danger, w);
    }
    for (i = 0; i < projectiles.length; i++) { // i od lecących pocisków
      var pr = projectiles[i], pdx = k.x - pr.x, pdy = k.y - pr.y, pd = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
      if (pd < 90) { vx += -pr.vy / 300 * (pdx * pr.vy - pdy * pr.vx > 0 ? -1 : 1); vy += pr.vx / 300 * (pdx * pr.vy - pdy * pr.vx > 0 ? -1 : 1); }
    }
    var hx = 0, hy = 0, hn = 0; // trzyma się blisko bohaterów
    for (i = 0; i < players.length; i++) if (!players[i].down) { hx += players[i].x; hy += players[i].y; hn++; }
    if (hn) {
      hx /= hn; hy /= hn;
      var hd = Math.sqrt(dist2(k.x, k.y, hx, hy)) || 1;
      if (hd > 70) { var hw = Math.min(1, (hd - 70) / 150) * (danger > 0.5 ? 0.35 : 0.8); vx += (hx - k.x) / hd * hw; vy += (hy - k.y) / hd * hw; }
    }
    var m = 110; // nie wpada w kąt: od ścian odpycha coraz mocniej
    if (k.x < ARENA.x0 + m) vx += Math.pow((ARENA.x0 + m - k.x) / m, 2) * 3;
    if (k.x > ARENA.x1 - m) vx -= Math.pow((k.x - ARENA.x1 + m) / m, 2) * 3;
    if (k.y < ARENA.y0 + m) vy += Math.pow((ARENA.y0 + m - k.y) / m, 2) * 3;
    if (k.y > ARENA.y1 - m) vy -= Math.pow((k.y - ARENA.y1 + m) / m, 2) * 3;
    k.panic += ((danger > 0.35 ? 1 : 0) - k.panic) * Math.min(1, dt * 4);
    var vl = Math.sqrt(vx * vx + vy * vy), mvx = 0, mvy = 0;
    if (vl > 0.15) {
      var sp = (danger > 0.35 ? 112 : 80) * Math.min(1, vl);
      mvx = vx / vl * sp; mvy = vy / vl * sp;
      var ter = terrainAt(k.x, k.y), tsl = TERRAIN_SLOW[ter] || 1; mvx *= tsl; mvy *= tsl;
      k.face = Math.atan2(mvy, mvx); k.walk += dt * 12;
    }
    k.x += (mvx + k.kx) * dt; k.y += (mvy + k.ky) * dt;
    k.kx -= k.kx * Math.min(1, dt * 8); k.ky -= k.ky * Math.min(1, dt * 8);
    clampToArena(k); pushOut(k);
    k.cryT -= dt;
    if (k.panic > 0.6 && k.cryT <= 0) { k.cryT = rand(2.5, 4); addText(k.x, k.y - 50, Math.random() < 0.5 ? 'RATUNKU!' : 'STRAŻ!', '#ffe9a0', 15); }
  }
  function updateCastle(dt) {
    var C = castle, i;
    for (i = 0; i < C.ladders.length; i++) { // przewrócone drabiny wrogowie po chwili stawiają z powrotem
      var ld = C.ladders[i];
      if (ld.open) continue;
      ld.downT -= dt;
      if (ld.downT <= 0 && waveState === 'fight') { ld.open = true; ld.hits = {}; addText(ld.x, C.y1 + 20, 'drabina!', '#ffb0b0', 14); SND.wood(); }
    }
    C.flag.hurtT = Math.max(0, C.flag.hurtT - dt);
    for (i = 0; i < enemies.length; i++) { // wróg przy fladze ją zrywa
      var e = enemies[i];
      if (e.dead || e.fly || e.spawnT > 0) continue;
      var rr = e.r + 24;
      if (dist2(e.x, e.y, C.flag.x, C.flag.y) > rr * rr) { e.flagCd = 0.6; continue; }
      e.flagCd = (e.flagCd === undefined ? 0.6 : e.flagCd) - dt;
      if (e.flagCd > 0) continue;
      e.flagCd = 1.0;
      var fd = e.mass >= 3 ? 2 : 1;
      C.flag.hp = Math.max(0, C.flag.hp - fd); C.flag.hurtT = 0.4;
      addText(C.flag.x, C.flag.y - 80, '-' + fd, '#ff5050', 18);
      SND.hurt();
      shake = Math.max(shake, 4);
    }
    if (C.flag.hp <= 0 && state === 'play') { // zamek zdobyty: koniec gry
      castleLost = true;
      for (i = 0; i < players.length; i++) { players[i].down = true; players[i].hp = 0; }
    }
  }


  // --- Droga na Zagórzu: wóz zaprzężony w dwa konie. Jedzie, gdy ktoś na nim stoi.
  // Wóz zostaje na środku ekranu, a las, wrogowie i wszystko na ziemi przesuwa się w lewo.
  var cart = null, cartLost = '';
  var ROAD_Y = 300, ROAD_HW = 52, CART_SPEED = 72, CART_GOAL = 4300;
  function forestY(u, v) { // miejsce w lesie nad albo pod drogą
    if (u < 0.5) return ARENA.y0 + 26 + v * (ROAD_Y - ROAD_HW - 36 - ARENA.y0 - 26);
    return ROAD_Y + ROAD_HW + 38 + v * (ARENA.y1 - 16 - ROAD_Y - ROAD_HW - 38);
  }
  function cartTarget(x, y, r, kind) { // część zaprzęgu, którą wrogowie mogą atakować jak bohatera
    return { cartPart: true, npc: true, kind: kind, x: x, y: y, r: r, hp: 1, down: false, inv: 0, dashT: 0, spT: 0, kx: 0, ky: 0, face: 0, walk: 0,
      ammo: 99, score: 0, kills: 0, revive: 0, stoneT: 0, col: { main: '#8b5a2b', light: '#ffd34d' }, hero: { shield: false, top: 20 } };
  }
  function makeCart() {
    var c = { x: W / 2 - 110, y: ROAD_Y, dist: 0, goal: CART_GOAL, speed: 0, time: 0, wheel: 0, gait: 0, inv: 0, hurtT: 0,
      done: false, aboard: 0, rolling: false, neighT: 0, parts: [], horses: [] };
    c.hp = c.maxhp = 20 + Math.max(1, players.length) * 5;
    c.limit = Math.round(c.goal / CART_SPEED * [2.3, 2.0, 1.75, 1.6, 1.45][diff]);
    var hx = c.x + 160, k;
    c.horses.push({ horse: true, x: hx - 6, y: c.y - 12, col: '#8a5530', dark: '#4a2a14', mane: '#2e1a0c', blaze: false, ph: 0, hurtT: 0 });
    c.horses.push({ horse: true, x: hx + 6, y: c.y + 26, col: '#5e3a22', dark: '#2e1a0c', mane: '#1a0f08', blaze: true, ph: 1.7, hurtT: 0 });
    for (k = -1; k <= 1; k++) c.parts.push(cartTarget(c.x + k * 44, c.y, 26, 'wagon'));
    for (k = 0; k < 2; k++) {
      var hh = c.horses[k], tp = cartTarget(hh.x, hh.y - 6, 22, 'horse');
      tp.horseRef = hh; c.parts.push(tp);
      obstacles.push({ kind: 'horseob', cartOb: true, x: hh.x - 18, y: hh.y - 4, r: 14 });
      obstacles.push({ kind: 'horseob', cartOb: true, x: hh.x + 20, y: hh.y - 4, r: 14 });
    }
    obstacles.push({ kind: 'wagon', cartOb: true, wagon: true, x: c.x, y: c.y - 2, w: 128, h: 50 }); // bohaterowie mogą wejść, wrogowie nie
    return c;
  }
  function nearestCartPart(x, y) {
    var best = null, bd = 1e12;
    for (var i = 0; i < cart.parts.length; i++) { var d = dist2(x, y, cart.parts[i].x, cart.parts[i].y); if (d < bd) { bd = d; best = cart.parts[i]; } }
    return best;
  }
  function allHeroesDown() { for (var i = 0; i < players.length; i++) if (!players[i].npc && !players[i].king) { players[i].down = true; players[i].hp = 0; } }
  function hurtCart(part, dmg, fx, fy) {
    var c = cart;
    if (!c || c.done || c.inv > 0) return;
    var d = dmg >= 2 ? 2 : 1;
    c.hp = Math.max(0, c.hp - d); c.inv = 0.8; c.hurtT = 0.35;
    if (part.horseRef) { // koń rży
      part.horseRef.hurtT = 0.35;
      if (c.neighT <= 0) { c.neighT = 1.2; sfx(950, 0.35, 'sawtooth', 0.035, 520); sfx(700, 0.25, 'sawtooth', 0.03, 900, 0.18); }
    }
    burst(part.x, part.y - 10, 8, part.horseRef ? '#c08050' : '#9b6b3a', 150);
    addText(part.x, part.y - 44, '-' + d, '#ff5050', 18);
    SND.wood(); shake = Math.max(shake, 4);
    if (c.hp <= 0 && state === 'play') { cartLost = 'broken'; allHeroesDown(); }
  }
  function updateCart(dt) {
    var c = cart, i, p, X0 = ARENA.x0, SPAN = ARENA.x1 - ARENA.x0 + 110;
    function freeSpot(o) {
      for (var q = 0; q < obstacles.length; q++) { var b = obstacles[q]; if (b !== o && b.scroll && dist2(o.x, o.y, b.x, b.y) < 50 * 50) return false; }
      return true;
    }
    function recycle(o) { // drzewo, które wyjechało z lewej, wraca z prawej w nowym miejscu
      if (o.x >= X0 - 50) return;
      o.x += SPAN;
      for (var t = 0; t < 8; t++) { o.y = forestY(Math.random(), Math.random()); if (freeSpot(o)) break; }
      o.v = Math.random();
    }
    c.inv = Math.max(0, c.inv - dt); c.hurtT = Math.max(0, c.hurtT - dt); c.neighT -= dt;
    for (i = 0; i < c.horses.length; i++) c.horses[i].hurtT = Math.max(0, c.horses[i].hurtT - dt);
    for (i = 0; i < c.parts.length; i++) c.parts[i].inv = c.inv;
    c.aboard = 0;
    for (i = 0; i < players.length; i++) {
      p = players[i];
      p.onCart = !p.down && Math.abs(p.x - c.x) < 60 && p.y > c.y - 27 && p.y < c.y + 24;
      if (p.onCart) c.aboard++;
    }
    var go = c.aboard > 0 && waveState === 'fight' && !c.done;
    c.speed += ((go ? CART_SPEED : 0) - c.speed) * Math.min(1, dt * (go ? 1.5 : 3));
    if (!go && c.speed < 0.5) c.speed = 0;
    if (go && !c.rolling) { SND.wood(); sfx(300, 0.3, 'triangle', 0.04, 180); } // wóz rusza, koła skrzypią
    c.rolling = go;
    if (waveState === 'fight' && !c.done) {
      c.time += dt;
      if (c.time >= c.limit && state === 'play') { cartLost = 'late'; allHeroesDown(); }
    }
    var dx = c.speed * dt;
    if (dx <= 0) return;
    c.dist += dx; c.wheel += dx; c.gait += dx;
    if (c.dist >= c.goal) { c.dist = c.goal; c.done = true; c.speed = 0; }
    for (i = 0; i < players.length; i++) { // kto nie jest na wozie, zostaje w tyle
      p = players[i];
      if (!p.onCart) { p.x -= dx; if (p.x < X0 + p.r) p.x = X0 + p.r; }
    }
    for (i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i];
      e.x -= dx;
      if (e.x < X0 + e.r + 2 && !isBossType(e.type)) { // zostali w tyle: wrócą później z przodu
        if (!e.dead) spawnQueue.push(e.type);
        enemies.splice(i, 1);
      }
    }
    for (i = 0; i < marks.length; i++) marks[i].x -= dx;
    for (i = 0; i < projectiles.length; i++) projectiles[i].x -= dx;
    for (i = 0; i < heroShots.length; i++) heroShots[i].x -= dx;
    for (i = 0; i < particles.length; i++) particles[i].x -= dx;
    for (i = 0; i < texts.length; i++) texts[i].x -= dx;
    for (i = 0; i < hazards.length; i++) hazards[i].x -= dx;
    for (i = pickups.length - 1; i >= 0; i--) { pickups[i].x -= dx; if (pickups[i].x < X0 + 14) pickups.splice(i, 1); }
    for (i = 0; i < obstacles.length; i++) if (obstacles[i].scroll) { obstacles[i].x -= dx; recycle(obstacles[i]); }
    for (i = 0; i < slows.length; i++) if (slows[i].scroll) { slows[i].x -= dx; recycle(slows[i]); }
  }
  function randomPig() {
    return pickWeighted([['pig', 3], ['boar', 2.4], ['spearpig', 1.6], ['tusker', 0.25 + Math.min(wave, 40) * 0.01]]);
  }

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
    var c = cart, x = h.x, y = h.y, fl = h.hurtT > 0, mov = !!c && c.speed > 3;
    var col = fl ? '#ffffff' : h.col, dk = h.dark, mane = h.mane;
    var g = c ? c.gait * 0.11 + h.ph : 0, amp = mov ? Math.min(1, c.speed / CART_SPEED) : 0;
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
    text('WSIADAJCIE NA WÓZ!', cart.x, cart.y - 74, 20, '#ffe066');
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

  // --- Bitwa!: Lisi Legion (lisy jak rzymscy legioniści) walczy razem z bohaterami przeciw świniom
  var allies = [], ALLY_HP = 10;
  function makeLegionary(x, y) {
    return { ally: true, npc: true, x: x, y: y, hx: x, hy: y, r: 14, hp: ALLY_HP, maxhp: ALLY_HP, inv: 0.5, dashT: 0, spT: 0, down: false,
      kx: 0, ky: 0, face: 0, walk: 0, atkT: 0, cd: rand(0.3, 1.2), hurtT: 0, revive: 0, ammo: 99, score: 0, kills: 0, stoneT: 0, t: rand(0, 5),
      col: { main: '#c0392b', light: '#ffb36b' }, hero: { shield: true, top: 30 } };
  }
  function makeLegion() {
    var list = [], n = 8, cy = (ARENA.y0 + ARENA.y1) / 2;
    for (var i = 0; i < n; i++) list.push(makeLegionary(ARENA.x0 + 200 + (i % 2) * 46, cy - 165 + Math.floor(i / 2) * 110 + (i % 2) * 55));
    return list;
  }
  function hurtAlly(a, dmg, fx, fy) {
    if (a.down || a.inv > 0) return;
    a.hp -= dmg; a.inv = 0.6; a.hurtT = 0.3;
    var ang = Math.atan2(a.y - fy, a.x - fx);
    a.kx = Math.cos(ang) * 200; a.ky = Math.sin(ang) * 200;
    burst(a.x, a.y, 6, '#e07b2e', 140);
    if (a.hp <= 0) { a.hp = 0; a.down = true; a.revive = 0; addText(a.x, a.y - 34, 'RANNY LEGIONISTA!', '#ffb36b', 14); SND.down(); }
  }
  function updateAllies(dt) {
    var i, j, a, e;
    for (i = 0; i < allies.length; i++) {
      a = allies[i];
      a.t += dt; a.inv = Math.max(0, a.inv - dt); a.hurtT = Math.max(0, a.hurtT - dt); a.atkT = Math.max(0, a.atkT - dt);
      if (a.down) { // ranny: bohater stojący obok stawia go na nogi
        var helper = null;
        for (j = 0; j < players.length; j++) {
          var q = players[j], rr = a.r + q.r + 24;
          if (!q.down && dist2(a.x, a.y, q.x, q.y) < rr * rr) { helper = q; break; }
        }
        if (helper) {
          a.revive += dt;
          if (a.revive >= REVIVE_TIME) {
            a.down = false; a.hp = 4; a.inv = 1.5; a.revive = 0; helper.score += 30;
            addText(a.x, a.y - 34, 'DO BOJU!', '#7dffb0', 16); burst(a.x, a.y, 14, '#ffb36b', 160); SND.revive();
          }
        } else a.revive = Math.max(0, a.revive - dt);
        continue;
      }
      var best = null, bd = 1e12;
      for (j = 0; j < enemies.length; j++) {
        e = enemies[j];
        if (e.dead || e.spawnT > 0) continue;
        var d2 = dist2(a.x, a.y, e.x, e.y);
        if (d2 < bd) { bd = d2; best = e; }
      }
      var mvx = 0, mvy = 0, tx, ty, d;
      if (best && bd < 420 * 420) { tx = best.x; ty = best.y; } else { tx = a.hx; ty = a.hy; best = null; }
      var dx = tx - a.x, dy = ty - a.y;
      d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (best) {
        a.face += angDiff(Math.atan2(dy, dx), a.face) * Math.min(1, dt * 8);
        if (d > a.r + best.r + 10) { mvx = dx / d * 95; mvy = dy / d * 95; }
        a.cd -= dt;
        if (a.cd <= 0 && d < a.r + best.r + 26) { // pchnięcie gladiusem
          a.atkT = 0.22; a.cd = rand(0.5, 0.8);
          damageEnemy(best, 1, a.x, a.y, 130, null);
        }
      } else if (d > 10) {
        mvx = dx / d * 70; mvy = dy / d * 70;
        a.face += angDiff(Math.atan2(dy, dx), a.face) * Math.min(1, dt * 6);
      } else a.face += angDiff(0, a.face) * Math.min(1, dt * 3); // w szyku: twarzą do wroga
      for (j = 0; j < allies.length; j++) { // nie wchodzą na siebie
        var o = allies[j];
        if (o === a || o.down) continue;
        var sx = a.x - o.x, sy = a.y - o.y, sd = sx * sx + sy * sy;
        if (sd < 900 && sd > 0.01) { var s = Math.sqrt(sd); mvx += sx / s * 60; mvy += sy / s * 60; }
      }
      if (mvx || mvy) a.walk += dt * 10;
      a.x += (mvx + a.kx) * dt; a.y += (mvy + a.ky) * dt;
      a.kx -= a.kx * Math.min(1, dt * 8); a.ky -= a.ky * Math.min(1, dt * 8);
      clampToArena(a); pushOut(a);
    }
  }
  function alliesUp() { var n = 0; for (var i = 0; i < allies.length; i++) if (!allies[i].down) n++; return n; }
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
    var fur = fl ? '#ffffff' : '#e07b2e', furD = '#8a4310', white = '#fff4e6';
    if (a.down) { // ranny: leży, tarcza obok; kółko pokazuje, jak długo trwa podnoszenie
      shadow(x, y + 6, r + 4);
      ellipsePath(x, y + 2, r + 6, r * 0.6); ctx.fillStyle = '#a8241c'; ctx.fill(); ctx.strokeStyle = '#5a120e'; ctx.lineWidth = 1.5; ctx.stroke();
      circle(x + r + 4, y - 2, r * 0.55, fur, furD, 1.5);
      ctx.fillStyle = '#9aa2a8'; ctx.beginPath(); ctx.arc(x + r + 4, y - 4, r * 0.55, Math.PI, 0, false); ctx.fill();
      drawScutum(x - r - 6, y + 4, Math.PI / 2, true);
      if (a.revive > 0) {
        ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y - 4, r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a.revive / REVIVE_TIME, false); ctx.stroke();
      } else if (Math.floor(time * 2) % 2 === 0) text('!', x, y - 26, 16, '#ffb36b');
      return;
    }
    var fx = Math.cos(a.face), fy = Math.sin(a.face), away = fy < -0.3;
    var by = y - Math.abs(Math.sin(a.walk)) * 2;
    shadow(x, y + r - 2, r);
    var sx = x + Math.cos(a.face - 0.9) * r * 0.9, sy = by + 2 + Math.sin(a.face - 0.9) * r * 0.55; // tarcza po lewej
    var swA = a.atkT > 0 ? a.face : a.face + 0.8, swD = a.atkT > 0 ? r * 0.9 + 8 * Math.sin((1 - a.atkT / 0.22) * Math.PI) : r * 0.8;
    var hx2 = x + Math.cos(swA) * swD * 0.6, hy2 = by + Math.sin(swA) * swD * 0.5;
    var sword = function () {
      drawBlade(hx2, hy2, swA, 2, r + 8, 3.5, '#3a3f45', '#e3e8ec', 0, 'small');
      circle(hx2, hy2, r * 0.2, fur, furD, 1);
    };
    var shieldBack = sy < by;
    if (!away) { // puszysty ogon z białym końcem
      var tsw = Math.sin(a.t * 5) * 3, tx = x - fx * r * 1.05 + tsw, ty = by + r * 0.5 - fy * r * 0.3;
      ellipsePath(tx, ty, r * 0.45, r * 0.28); ctx.fillStyle = fur; ctx.fill(); ctx.strokeStyle = furD; ctx.lineWidth = 1.2; ctx.stroke();
      circle(tx - fx * r * 0.3, ty, r * 0.16, white);
    }
    if (shieldBack) drawScutum(sx, sy, a.face, !away);
    if (away || sy < by) sword();
    var st = Math.sin(a.walk) * 2.5; // nogi w sandałach
    ctx.fillStyle = '#5a3a1e';
    ellipsePath(x - r * 0.4, by + r - 1 + st, r * 0.27, r * 0.2); ctx.fill();
    ellipsePath(x + r * 0.4, by + r - 1 - st, r * 0.27, r * 0.2); ctx.fill();
    circle(x, by + 3, r - 1, fl ? '#fff' : '#b8322a', '#5a120e', 2); // czerwona tunika
    ctx.strokeStyle = '#7e868c'; ctx.lineWidth = 3.2; // lorica: stalowe paski na piersi
    for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x, by + 3, r * (0.45 + k * 0.17), Math.PI * 1.15, Math.PI * 1.85, false); ctx.stroke(); }
    ctx.strokeStyle = '#c8ced3'; ctx.lineWidth = 1.2;
    for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x, by + 3, r * (0.45 + k * 0.17), Math.PI * 1.2, Math.PI * 1.5, false); ctx.stroke(); }
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - r * 0.7, by + r * 0.45, r * 1.4, 3); // pas
    if (!shieldBack) drawScutum(sx, sy, a.face, !away);
    if (!(away || sy < by)) sword();
    // głowa: rude futro, biały pyszczek, uszy spod hełmu, hełm z czerwonym grzebieniem
    var hr = r * 0.66, hx = x + fx * 3, hy = by - r * 0.72 + fy * 2;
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
    if (a.hp < a.maxhp) {
      var bw = r * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - bw / 2, y + r + 4, bw, 4);
      ctx.fillStyle = '#ffb36b'; ctx.fillRect(x - bw / 2, y + r + 4, bw * a.hp / a.maxhp, 4);
    }
  }

  // --- Białe Drzewo: domy myszek płoną. Bohater staje w drzwiach, wynosi myszkę i zanosi ją na bezpieczną łąkę.
  var village = null, villageLost = false, RESCUE_T = 0.7;
  function makeVillage() {
    var v = { houses: [], ground: [], saved: 0, lost: 0, total: 0, done: false, safe: { x: ARENA.x0 + 100, y: (ARENA.y0 + ARENA.y1) / 2, r: 78 } };
    var mult = [1.5, 1.25, 1, 0.9, 0.8][diff];
    for (var i = 0; i < obstacles.length; i++) if (obstacles[i].kind === 'house') {
      var h = obstacles[i];
      h.mice = 2 + (v.houses.length % 2); h.burnT = 0; h.maxT = (55 + v.houses.length * 14) * mult; h.gone = false;
      v.total += h.mice; v.houses.push(h);
    }
    return v;
  }
  function doorOf(h) { return { x: h.x, y: h.y + h.h / 2 + 12 }; }
  function updateVillage(dt) {
    var v = village, i, j, p, h;
    for (i = 0; i < v.houses.length; i++) {
      h = v.houses[i];
      if (h.gone) continue;
      if (waveState === 'fight' && !v.done) h.burnT += dt;
      if (Math.random() < dt * (4 + 10 * h.burnT / h.maxT) && particles.length < 380) // dym i iskry
        particles.push({ x: h.x + rand(-h.w * 0.4, h.w * 0.4), y: h.y - h.h / 2 - 40 - rand(0, 20), vx: rand(-10, 10), vy: -rand(30, 60), life: 1.2, max: 1.2, col: Math.random() < 0.6 ? 'rgba(70,70,70,0.6)' : 'rgba(255,150,40,0.85)', size: rand(4, 8) });
      if (h.burnT >= h.maxT) { // dom się zawalił; myszki, które w nim zostały, uciekły do lasu
        h.gone = true;
        if (h.mice > 0) { v.lost += h.mice; addText(h.x, h.y - 70, h.mice === 1 ? 'Myszka uciekła do lasu!' : h.mice + ' myszki uciekły do lasu!', '#ffb0b0', 15); }
        h.mice = 0; burst(h.x, h.y - 20, 30, '#3a3a3a', 220, 6); shake = Math.max(shake, 6); SND.slam();
      }
    }
    for (i = 0; i < players.length; i++) {
      p = players[i];
      if (p.carry && p.down) { v.ground.push({ x: p.x, y: p.y + 10, t: 0 }); p.carry = false; addText(p.x, p.y - 40, 'Myszka spadła!', '#ffe9a0', 14); }
      if (p.down) { p.rescueT = 0; continue; }
      if (p.carry && dist2(p.x, p.y, v.safe.x, v.safe.y) < v.safe.r * v.safe.r) { // na bezpiecznej łące
        p.carry = false; v.saved++; p.score += 40;
        addText(p.x, p.y - 48, 'URATOWANA! +40', '#7dffb0', 16); SND.heart();
        continue;
      }
      if (p.carry) continue;
      for (j = v.ground.length - 1; j >= 0; j--) { // myszka na ziemi: wystarczy podejść
        if (dist2(p.x, p.y, v.ground[j].x, v.ground[j].y) < 28 * 28) { v.ground.splice(j, 1); p.carry = true; sfx(1800, 0.08, 'square', 0.03, 2400); break; }
      }
      if (p.carry) continue;
      var nearH = null;
      for (j = 0; j < v.houses.length; j++) {
        h = v.houses[j];
        if (h.gone || h.mice <= 0) continue;
        var dr = doorOf(h);
        if (dist2(p.x, p.y, dr.x, dr.y) < 32 * 32) { nearH = h; break; }
      }
      if (nearH) { // wchodzi do środka po myszkę
        p.rescueT = (p.rescueT || 0) + dt;
        if (p.rescueT >= RESCUE_T) {
          p.rescueT = 0; nearH.mice--; p.carry = true;
          addText(p.x, p.y - 48, 'MAM CIĘ!', '#ffe066', 15);
          sfx(1800, 0.08, 'square', 0.03, 2400); sfx(2200, 0.06, 'square', 0.03, 2600, 0.08);
        }
      } else p.rescueT = 0;
    }
    for (i = 0; i < v.ground.length; i++) v.ground[i].t += dt;
    var left = v.ground.length;
    for (i = 0; i < v.houses.length; i++) left += v.houses[i].mice;
    for (i = 0; i < players.length; i++) if (players[i].carry) left++;
    if (left === 0 && !v.done && !villageLost) {
      if (v.saved * 2 >= v.total) v.done = true;
      else if (state === 'play') { villageLost = true; allHeroesDown(); }
    }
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
  function drawHouse(h) { // biały domek z szachulcem i strzechą; płonie coraz mocniej
    var x0 = h.x - h.w / 2, x1 = h.x + h.w / 2, y1 = h.y + h.h / 2, top = h.y - h.h / 2 - 8, f = h.gone ? 1 : (h.burnT || 0) / (h.maxT || 1), k;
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
    ctx.fillStyle = 'rgba(255,140,40,' + (0.25 + 0.3 * Math.abs(Math.sin(time * 7 + h.x))) + ')'; ctx.fillRect(h.x - 8, y1 - 24, 16, 24);
    for (k = 0; k < 2; k++) { // okna (w jednym woła myszka)
      var wx = k ? x1 - h.w * 0.13 - 16 : x0 + h.w * 0.13, wy = top + 7;
      ctx.fillStyle = '#ffb040'; ctx.fillRect(wx, wy, 16, 14); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, 16, 14);
      if (k === 0 && h.mice > 0) drawMouse(wx + 8, wy + 10, 0.75, true);
    }
    ctx.fillStyle = f > 0.6 ? '#5a4a30' : '#c9a24e'; // strzecha
    ctx.beginPath(); ctx.moveTo(x0 - 10, top + 2); ctx.lineTo(h.x - h.w * 0.3, top - 40); ctx.lineTo(h.x + h.w * 0.3, top - 40); ctx.lineTo(x1 + 10, top + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5a20'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,90,30,0.6)'; ctx.lineWidth = 1.2;
    for (k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x0 - 10 + k * 7, top + 2 - k * 10); ctx.lineTo(x1 + 10 - k * 7, top + 2 - k * 10); ctx.stroke(); }
    var n = 3 + Math.floor(f * 5); // płomienie na dachu
    for (k = 0; k < n; k++) {
      var fxp = x0 + 4 + (k + 0.5) * (h.w - 8) / n, roofY = top - 6 - (1 - Math.abs(fxp - h.x) / (h.w * 0.62)) * 30;
      flame(fxp, roofY, 14 + f * 26 + Math.sin(time * 9 + k * 1.7 + h.x) * 6);
    }
    if (h.mice > 0) { // ile myszek czeka w środku
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(h.x - 30, top - 78, 60, 18);
      text('×' + h.mice, h.x + 12, top - 69, 13, '#fff');
      drawMouse(h.x - 10, top - 68, 0.7, false);
    }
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
  function drawVillageGround() { // łąka bezpieczeństwa, drzwi do wejścia i myszki czekające na ziemi
    var v = village, s = v.safe, k;
    ctx.fillStyle = 'rgba(150,230,120,0.28)'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(130,255,150,' + (0.5 + 0.3 * Math.sin(time * 3)) + ')'; ctx.lineWidth = 3; ctx.stroke();
    for (k = 0; k < 18; k++) { var pa = k / 18 * Math.PI * 2; ctx.fillStyle = '#8b5a2b'; ctx.fillRect(s.x + Math.cos(pa) * s.r - 2, s.y + Math.sin(pa) * s.r - 8, 4, 10); }
    text('BEZPIECZNIE', s.x, s.y - s.r - 10, 13, '#c8ffc8');
    for (k = 0; k < Math.min(v.saved, 15); k++) { // uratowane myszki skaczą z radości
      var ma = k * 2.4, md = 16 + (k % 3) * 20;
      drawMouse(s.x + Math.cos(ma) * md, s.y + Math.sin(ma) * md * 0.7 - Math.abs(Math.sin(time * 6 + k)) * 4, 0.9, k % 2 === 0);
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
      drawMouse(g.x, g.y - 6 - Math.abs(Math.sin(time * 8 + k)) * 3, 0.95, true);
      if (Math.floor(time * 3) % 2 === 0) text('!', g.x, g.y - 30, 14, '#ffe066');
    }
    for (k = 0; k < players.length; k++) { // ile jeszcze do wyniesienia myszki
      var p = players[k];
      if (!p.rescueT || p.carry) continue;
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y - 10, p.r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.rescueT / RESCUE_T, false); ctx.stroke();
    }
  }

  // --- Guziec Dwa Kły (boss w Ruinach Zamku): olbrzymia maczuga, uderzenie w ziemię i rzut kamieniami
  var WH_REACH = 122, WH_ARC = 2.6, WH_SMASH_OFF = 58, WH_SMASH_R = 72;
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
  var badgeCache = {}, BADGE_HEAD = { boss: 1.45, archgull: 1.3, basilisk: 0.55, warthog: 0.85 };
  function drawBossBadge(type, x, y) {
    var e = badgeCache[type];
    if (!e) e = badgeCache[type] = makeEnemy(type, 0, 0);
    e.spawnT = 0; e.mode = 'walk'; e.face = Math.PI / 2; e.flash = 0; e.t = time; e.hp = e.maxhp; e.atk = '';
    var R = 22, s = 34 / e.r;
    circle(x, y, R + 2, '#fff3d6', '#5a3a1e', 3);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = type === 'basilisk' ? '#2c3a2c' : (type === 'archgull' ? '#bfe3ff' : (type === 'warthog' ? '#d9c79a' : '#f0c8a0'));
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
    ctx.translate(x, y + (BADGE_HEAD[type] || 1) * e.r * s); ctx.scale(s, s);
    drawEnemy(e);
    ctx.restore();
  }

  var CASTLE_STORM = { grey: 1, blue: 1, red: 1, flamingo: 1, pelican: 1 }; // strzelcy i mewy walczą zwykle
  function updateEnemy(e, dt) {
    e.t += dt;
    e.flash -= dt;
    if (e.spawnT > 0) { e.spawnT -= dt; return; }
    var tgt = nearestPlayer(e.x, e.y);
    if (king && !king.down && e.huntKing) tgt = king;
    if (cart && !cart.done && e.huntCart) tgt = nearestCartPart(e.x, e.y) || tgt;
    if (castle && CASTLE_STORM[e.type]) tgt = castleTarget(e, tgt); // szturm: brama, drabiny, flaga
    var mvx = 0, mvy = 0;
    if (tgt) {
      var dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d, ta = Math.atan2(dy, dx);
      switch (aiOf(e)) {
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
            if (e.hasSpear && !tgt.fake && e.cd <= 0 && d > 110 && d < 300) { e.mode = 'wind'; e.modeT = 0.4; }
          }
          break;

        case 'blue': // szabla: zamach, potem cięcie (świnia z dzidą: dalej i wąsko)
          var pike = e.type === 'spearpig' ? 22 : 0;
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 8);
            if (d > e.r + tgt.r + 14 + pike) { mvx = ux * e.speed; mvy = uy * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0 && d < e.r + tgt.r + 30 + pike) { e.mode = 'wind'; e.modeT = 0.45; }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, 4);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.18; enemyStrike(e, e.r + 32 + pike, pike ? 1.0 : 1.9); SND.enemySwing(); }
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
            if (e.cd <= 0 && d < 85 && !tgt.nav) { e.mode = 'wind'; e.modeT = 0.8; }
          } else if (e.mode === 'wind') {
            if (e.modeT > 0.3) turnTo(e, ta, dt, 3);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'slam'; e.modeT = 0.35; enemySlam(e); }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
          }
          break;

        case 'gull': // szara mewa: krąży, szykuje się (!), potem nurkuje w locie ze sztyletem
        case 'mosquito': // komar: to samo, ale bliżej, szybciej i krócej (ukąszenie)
          var mq = e.type === 'mosquito';
          if (e.mode === 'walk') {
            var orb = d > (mq ? 110 : 190) ? 0.9 : (d < (mq ? 55 : 120) ? -0.7 : 0);
            mvx = (ux * orb - uy * 0.8 * e.orbit) * e.speed; mvy = (uy * orb + ux * 0.8 * e.orbit) * e.speed;
            if (mq) { mvx += Math.sin(e.t * 13) * 45; mvy += Math.cos(e.t * 11) * 45; } // brzęczy zygzakiem
            turnTo(e, Math.atan2(mvy, mvx), dt, 8);
            e.cd -= dt;
            if (e.cd <= 0 && d < (mq ? 150 : 250)) { e.mode = 'wind'; e.modeT = mq ? 0.45 : 0.65; if (mq) sfx(620, 0.35, 'sawtooth', 0.025, 900); else SND.screech(); }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, 10);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'dive'; e.modeT = mq ? 0.28 : 0.42; e.cx = Math.cos(e.face); e.cy = Math.sin(e.face); e.diveHit = []; SND.dash(); }
          } else if (e.mode === 'dive') {
            mvx = e.cx * (mq ? 400 : 470); mvy = e.cy * (mq ? 400 : 470);
            e.modeT -= dt;
            for (var gi = 0; gi < players.length; gi++) {
              var gp = players[gi];
              if (gp.down || e.diveHit.indexOf(gp) >= 0) continue;
              var grr = e.r + gp.r + 8;
              if (dist2(e.x, e.y, gp.x, gp.y) > grr * grr) continue;
              e.diveHit.push(gp);
              if (gp.inv <= 0 && shieldBlocks(gp, e.x - e.cx * 20, e.y - e.cy * 20)) {
                // tarcza Witka odbija mewę
                showBlock(gp, e.x, e.y);
                e.kx = -e.cx * 320; e.ky = -e.cy * 320; e.mode = 'rest'; e.modeT = 0.9;
                break;
              }
              hurtPlayer(gp, e.dmg, e.x - e.cx * 20, e.y - e.cy * 20);
            }
            if (e.mode === 'dive' && e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.7; }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.6); }
          }
          break;

        case 'dragonfly': // ognista ważka: lata w bezpiecznej odległości i pluje kulami ognia
          if (e.mode === 'walk') {
            var dor = d > 260 ? 0.9 : (d < 130 ? -0.45 : 0);
            mvx = (ux * dor - uy * 0.7 * e.orbit) * e.speed; mvy = (uy * dor + ux * 0.7 * e.orbit) * e.speed;
            mvx += Math.sin(e.t * 3.1) * 25; mvy += Math.cos(e.t * 2.3) * 25;
            turnTo(e, ta, dt, 6);
            e.cd -= dt;
            if (e.cd <= 0 && d < 430) { e.mode = 'wind'; e.modeT = 0.6; }
          } else if (e.mode === 'wind') { // nabiera ognia (świeci)
            turnTo(e, ta, dt, 8);
            e.modeT -= dt;
            if (particles.length < 400 && Math.random() < dt * 30) particles.push({ x: e.x + Math.cos(e.face) * e.r, y: e.y - 18 + Math.sin(e.face) * e.r, vx: rand(-20, 20), vy: -30, life: 0.3, max: 0.3, col: '#ffb020', size: 3 });
            if (e.modeT <= 0) {
              var nf = wave >= 14 ? 3 : 1;
              for (var fk = 0; fk < nf; fk++) {
                var fa = e.face + (fk - (nf - 1) / 2) * 0.28;
                shoot(e.x + Math.cos(fa) * e.r, e.y + Math.sin(fa) * e.r, Math.cos(fa), Math.sin(fa), 250, 'fire', 1);
              }
              sfx(180, 0.25, 'sawtooth', 0.05, 60);
              e.mode = 'rest'; e.modeT = 1.1; // po strzale wisi w miejscu: można ją dopaść
            }
          } else {
            turnTo(e, ta, dt, 4);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
          }
          break;

        case 'spider': // pająk: podbiega i zadaje serię szybkich ciosów
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 9);
            var sw = Math.sin(e.t * 7) * 0.4; // biegnie zygzakiem
            if (d > e.r + tgt.r + 12) { mvx = (ux - uy * sw) * e.speed; mvy = (uy + ux * sw) * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0 && d < e.r + tgt.r + 28) { e.mode = 'wind'; e.modeT = 0.4; }
          } else if (e.mode === 'wind') { // unosi przednie odnóża
            turnTo(e, ta, dt, 5);
            e.modeT -= dt;
            if (e.modeT <= 0) {
              e.combo = wave >= 16 ? 4 : 3;
              e.mode = 'strike'; e.modeT = 0.2;
              enemyStrike(e, e.r + 26, 1.7); SND.enemySwing();
            }
          } else {
            e.modeT -= dt;
            mvx = Math.cos(e.face) * 40; mvy = Math.sin(e.face) * 40;
            if (e.modeT <= 0) {
              e.combo--;
              if (e.combo > 0) { turnTo(e, ta, 1, 1); e.modeT = 0.2; enemyStrike(e, e.r + 26, 1.7); SND.enemySwing(); }
              else { e.mode = 'walk'; e.cd = rand(1.2, 1.9); }
            }
          }
          break;

        case 'basilisk': // Bazyliszek: wzrok zamienia w kamień, ogon zmiata, pluje jadem, woła pająki
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 4);
            if (d > 170) { mvx = ux * e.speed; mvy = uy * e.speed; }
            else if (d < 90) { mvx = -ux * e.speed * 0.6; mvy = -uy * e.speed * 0.6; }
            else { mvx = -uy * e.speed * 0.6 * e.orbit; mvy = ux * e.speed * 0.6 * e.orbit; }
            e.cd -= dt;
            if (e.cd <= 0) {
              if (d < e.r + 70) { e.atk = 'tail'; e.modeT = 0.55; }
              else {
                e.spellN = (e.spellN || 0) + 1;
                var bs = e.spellN % 4;
                e.atk = bs === 1 || bs === 3 ? 'gaze' : (bs === 2 ? 'spit' : 'summon');
                e.modeT = e.atk === 'gaze' ? 1.0 : (e.atk === 'spit' ? 0.6 : 0.8);
              }
              e.mode = 'wind';
              if (e.atk === 'gaze') sfx(90, 0.9, 'sawtooth', 0.05, 300); else SND.roar();
            }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, e.atk === 'gaze' ? 1.6 : 5); // przy spojrzeniu obraca się powoli: można uciec z pola widzenia
            e.modeT -= dt;
            if (e.modeT <= 0) {
              var bi;
              if (e.atk === 'gaze') { // spojrzenie bazyliszka: kto stoi w stożku, kamienieje
                for (bi = 0; bi < players.length; bi++) {
                  var gp2 = players[bi];
                  if (gp2.down || gp2.dashT > 0) continue;
                  var gdx2 = gp2.x - e.x, gdy2 = gp2.y - e.y, gd2 = Math.sqrt(gdx2 * gdx2 + gdy2 * gdy2);
                  if (gd2 > GAZE_REACH || Math.abs(angDiff(Math.atan2(gdy2, gdx2), e.face)) > GAZE_ARC / 2) continue;
                  var wasInv = gp2.inv > 0;
                  hurtPlayer(gp2, 1, e.x, e.y);
                  if (!wasInv && !gp2.king && !gp2.npc) { gp2.stoneT = 1.6; addText(gp2.x, gp2.y - 34, 'KAMIEŃ!', '#d0d0d0', 16); }
                }
                e.gazeT = 0.35;
                shake = Math.max(shake, 5);
                sfx(1400, 0.3, 'triangle', 0.05, 300);
              } else if (e.atk === 'tail') { // ogon zmiata wszystko dookoła
                for (bi = 0; bi < players.length; bi++) {
                  var tp2 = players[bi], trr = e.r + 70 + tp2.r;
                  if (!tp2.down && dist2(e.x, e.y, tp2.x, tp2.y) < trr * trr) hurtPlayer(tp2, e.dmg, e.x, e.y);
                }
                burst(e.x, e.y + e.r * 0.5, 24, '#7a9a5a', 260, 5);
                shake = Math.max(shake, 9);
                SND.slam();
                e.tailT = 0.4;
              } else if (e.atk === 'spit') { // wachlarz kul jadu
                for (bi = 0; bi < 5; bi++) {
                  var pa2 = e.face + (bi - 2) * 0.22;
                  shoot(e.x + Math.cos(pa2) * e.r, e.y + Math.sin(pa2) * e.r, Math.cos(pa2), Math.sin(pa2), 230, 'poison', 1);
                }
                SND.shoot();
              } else { // woła pająki i komary
                var bc = 2 + Math.floor(players.length / 2);
                for (bi = 0; bi < bc; bi++) {
                  var bsa = Math.random() * Math.PI * 2;
                  marks.push({ x: clamp(e.x + Math.cos(bsa) * 100, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(bsa) * 100, ARENA.y0 + 20, ARENA.y1 - 20), type: bi % 2 ? 'mosquito' : 'spider', t: 0.8, max: 0.8 });
                }
                SND.spell();
              }
              e.mode = 'rest'; e.modeT = 0.6;
            }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.6); }
          }
          if (e.gazeT > 0) e.gazeT -= dt;
          if (e.tailT > 0) e.tailT -= dt;
          break;

        case 'xbow': // błękitno-biała mewa: strzela z kuszy z daleka, chowa się za skrzyniami
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 8);
            var xspot = archerSpot(e, tgt);
            if (d < 110) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
            else if (xspot) {
              var xdx = xspot[0] - e.x, xdy = xspot[1] - e.y, xdd = Math.sqrt(xdx * xdx + xdy * xdy);
              if (xdd > 6) { mvx = xdx / xdd * e.speed; mvy = xdy / xdd * e.speed; }
            }
            else if (d > 330) { mvx = ux * e.speed; mvy = uy * e.speed; }
            else if (d < 220) { mvx = -ux * e.speed * 0.8; mvy = -uy * e.speed * 0.8; }
            else { mvx = -uy * e.speed * 0.4 * e.orbit; mvy = ux * e.speed * 0.4 * e.orbit; }
            e.cd -= dt;
            if (e.cd <= 0 && d < 520) { e.mode = 'wind'; e.modeT = 0.75; }
          } else if (e.mode === 'wind') { // celuje
            turnTo(e, ta, dt, 6);
            e.modeT -= dt;
            if (e.modeT <= 0) {
              shoot(e.x + Math.cos(e.face) * (e.r + 8), e.y - 4 + Math.sin(e.face) * (e.r + 8), Math.cos(e.face), Math.sin(e.face), 380, 'bolt', 1);
              SND.bow();
              e.mode = 'throw'; e.modeT = 1.0; // ładuje kuszę
            }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
          }
          break;

        case 'flamingo': // flaming z toporem: zamach, potem cięcie (jak hiena z szablą)
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 8);
            if (d > e.r + tgt.r + 16) { mvx = ux * e.speed; mvy = uy * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0 && d < e.r + tgt.r + 34) { e.mode = 'wind'; e.modeT = 0.5; }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, 4);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.2; enemyStrike(e, e.r + 36, 2.0); SND.enemySwing(); }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.6); }
          }
          break;

        case 'pelican': // pelikan z halabardą: długi zamach, potem szerokie cięcie daleko przed sobą
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 5);
            if (d > e.r + tgt.r + 30) { mvx = ux * e.speed; mvy = uy * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0 && d < HALB_REACH + 10 && !tgt.nav) { e.mode = 'wind'; e.modeT = 0.85; }
          } else if (e.mode === 'wind') {
            if (e.modeT > 0.3) turnTo(e, ta, dt, 3);
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.3; enemyStrike(e, HALB_REACH, HALB_ARC); SND.enemySwing(); SND.slam(); shake = Math.max(shake, 4); }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(1.4, 2.4); }
          }
          break;

        case 'archgull': // Arcymewa: walczy włócznią z muszlą (serie pchnięć), wzywa deszcz kropel, gejzery i mewy
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 5);
            if (d > 120) { mvx = ux * e.speed; mvy = uy * e.speed; }       // podchodzi na długość włóczni
            else if (d < 70) { mvx = -ux * e.speed * 0.7; mvy = -uy * e.speed * 0.7; }
            else { mvx = -uy * e.speed * 0.5 * e.orbit; mvy = ux * e.speed * 0.5 * e.orbit; }
            e.cd -= dt;
            if (e.cd <= 0) {
              if (d < 150 && e.atkN % 3 !== 2) { // seria 2–3 pchnięć włócznią
                e.combo = 1 + Math.floor(Math.random() * 2) + (wave >= 16 ? 1 : 0);
                e.mode = 'wind'; e.modeT = 0.6;
              } else {
                e.spellN = (e.spellN || 0) + 1;
                var sp = e.spellN % 4; // po kolei: deszcz, gejzery, deszcz, mewy
                e.spell = sp === 1 || sp === 3 ? 1 : (sp === 2 ? 2 : 3);
                e.mode = 'cast'; e.modeT = 0.8; SND.magic();
              }
              e.atkN++;
            }
          } else if (e.mode === 'wind') { // cofa włócznię do pchnięcia (czerwony pas na ziemi)
            turnTo(e, ta, dt, 7);
            e.modeT -= dt;
            if (e.modeT <= 0) {
              e.mode = 'thrust'; e.modeT = 0.3; e.cx = Math.cos(e.face); e.cy = Math.sin(e.face);
              enemyStrike(e, SPEAR_REACH, SPEAR_ARC); SND.enemySwing(); SND.splash();
            }
          } else if (e.mode === 'thrust') { // doskok z pchnięciem
            if (e.modeT > 0.12) { mvx = e.cx * 260; mvy = e.cy * 260; }
            if (e.modeT > 0.15 && e.modeT - dt <= 0.15) enemyStrike(e, SPEAR_REACH, SPEAR_ARC); // drugie trafienie na końcu doskoku
            e.modeT -= dt;
            if (e.modeT <= 0) {
              e.combo--;
              if (e.combo > 0) { e.mode = 'wind'; e.modeT = 0.35; } // kolejne pchnięcie szybciej
              else { e.mode = 'walk'; e.cd = rand(1.2, 2.0); }
            }
          } else if (e.mode === 'cast') { // unosi włócznię, muszla świeci
            turnTo(e, ta, dt, 6);
            e.modeT -= dt;
            var acx = e.x + Math.cos(e.face + 1.9) * e.r * 0.85, acy = e.y - e.r * 2.1;
            if (particles.length < 400 && Math.random() < dt * 40) particles.push({ x: acx + rand(-12, 12), y: acy + rand(-12, 12), vx: 0, vy: -40, life: 0.4, max: 0.4, col: '#9fdcff', size: 4 });
            if (e.modeT <= 0) {
              var ak;
              if (e.spell === 1) { // deszcz: krople spadają z nieba w losowe miejsca (i trochę na bohaterów)
                var nd = 12 + players.length * 3 + Math.floor(wave / 8) * 2;
                for (ak = 0; ak < nd; ak++) {
                  var rx, ry, tp = ak % 3 === 0 && players.length ? players[ak % players.length] : null;
                  if (tp && !tp.down) { rx = tp.x + rand(-30, 30); ry = tp.y + rand(-30, 30); }
                  else { rx = rand(ARENA.x0 + 30, ARENA.x1 - 30); ry = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
                  hazards.push({ kind: 'drop', x: clamp(rx, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(ry, ARENA.y0 + 20, ARENA.y1 - 20), r: 24, t: 0.9 + ak * 0.12 + rand(0, 0.3), max: 0.9, done: false });
                }
              } else if (e.spell === 2) { // gejzery pod bohaterami
                for (ak = 0; ak < players.length; ak++) {
                  var hp2 = players[ak];
                  if (!hp2.down) hazards.push({ x: hp2.x, y: hp2.y, r: 42, t: 1.1, max: 1.1, done: false });
                }
              } else { // przywołanie szarych mew
                var gcnt = 2 + Math.floor(players.length / 2);
                for (ak = 0; ak < gcnt; ak++) {
                  var gsa = Math.random() * Math.PI * 2;
                  marks.push({ x: clamp(e.x + Math.cos(gsa) * 90, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(gsa) * 90, ARENA.y0 + 20, ARENA.y1 - 20), type: 'gull', t: 0.8, max: 0.8 });
                }
                SND.screech();
              }
              burst(acx, acy, 18, '#9fdcff', 200);
              SND.spell();
              e.mode = 'walk'; e.cd = rand(1.0, 1.8);
            }
          }
          break;

        case 'warthog': // Guziec Dwa Kły: olbrzymia maczuga, uderzenie w ziemię, rzut kamieniami, woła świnie
          if (e.mode === 'walk') {
            turnTo(e, ta, dt, 4);
            if (d > e.r + tgt.r + 24) { mvx = ux * e.speed; mvy = uy * e.speed; }
            e.cd -= dt;
            if (e.cd <= 0) {
              e.atkN++;
              if (d < 165) { e.atk = e.atkN % 3 === 0 ? 'smash' : 'sweep'; e.mode = 'wind'; e.modeT = e.atk === 'smash' ? 1.0 : 0.8; }
              else if (e.atkN % 4 === 0 && enemies.length < 9) {
                for (var wk = 0; wk < 2 + Math.floor(players.length / 2); wk++) {
                  var wsa = Math.random() * Math.PI * 2;
                  marks.push({ x: clamp(e.x + Math.cos(wsa) * 110, ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(e.y + Math.sin(wsa) * 110, ARENA.y0 + 20, ARENA.y1 - 20), type: wk % 2 ? 'boar' : 'pig', t: 0.9, max: 0.9 });
                }
                SND.roar(); addText(e.x, e.y - e.r * 2.2, 'DO MNIE, ŚWINIE!', '#ffb0b0', 16); e.cd = 1.2;
              } else { e.atk = 'rock'; e.mode = 'wind'; e.modeT = 0.75; }
            }
          } else if (e.mode === 'wind') {
            turnTo(e, ta, dt, e.atk === 'rock' ? 6 : 2.2);
            e.modeT -= dt;
            if (e.modeT <= 0) {
              if (e.atk === 'sweep') { e.mode = 'strike'; e.modeT = 0.3; enemyStrike(e, WH_REACH, WH_ARC); shake = Math.max(shake, 6); SND.slam(); }
              else if (e.atk === 'smash') {
                e.mode = 'strike'; e.modeT = 0.5;
                var smx = e.x + Math.cos(e.face) * WH_SMASH_OFF, smy = e.y + Math.sin(e.face) * WH_SMASH_OFF;
                for (var wi = 0; wi < players.length; wi++) {
                  var wp = players[wi], wrr = WH_SMASH_R + wp.r;
                  if (!wp.down && dist2(wp.x, wp.y, smx, smy) < wrr * wrr) hurtPlayer(wp, 2, smx, smy);
                }
                burst(smx, smy, 30, '#8a7a60', 260, 5); shake = Math.max(shake, 14); SND.slam();
              } else {
                e.mode = 'throw'; e.modeT = 0.45;
                var rn = wave >= 30 ? 5 : 3;
                for (var rk = 0; rk < rn; rk++) { var rka = e.face + (rk - (rn - 1) / 2) * 0.2; shoot(e.x + Math.cos(e.face) * e.r, e.y - e.r * 0.6, Math.cos(rka), Math.sin(rka), 240, 'rock', 1); }
                SND.toss();
              }
            }
          } else {
            e.modeT -= dt;
            if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(0.9, 1.6); }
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
    if (!e.fly) {
      var eter = terrainAt(e.x, e.y), esl = TERRAIN_SLOW[eter] || 1;
      if (esl < 1 && e.mode !== 'charge') { mvx *= esl; mvy *= esl; if ((mvx || mvy) && Math.random() < dt * 6) terrainPuff(eter, e.x, e.y + e.r * 0.6); }
      e.y += seaDrift(e.x, e.y) * dt;
    }
    e.x += (mvx + e.kx) * dt; e.y += (mvy + e.ky) * dt;
    e.kx -= e.kx * Math.min(1, dt * 8); e.ky -= e.ky * Math.min(1, dt * 8);
    clampToArena(e);
    if (!e.fly && pushOut(e) && (mvx || mvy)) {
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
      if (pressed(s, 'inet')) netSetInet(!net.links.i.on);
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
      else if (pressed(s, 'inet')) netSetInet(!net.links.i.on);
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

    // Wyprawa: mapa, na której drużyna wybiera krainę (lewo / prawo) i rusza krzyżykiem
    if (waveState === 'travel') {
      travelT += dt;
      if (!travelGo) {
        if (travelT >= 0.8) {
          eachSource(function (s) {
            if (s.isPad && !playerBySrc(s.id)) return; // pad bez bohatera tylko dołącza
            if (pressed(s, 'left') && travelSel > 1) { travelSel--; travelWant = false; SND.select(); }
            else if (pressed(s, 'right')) { travelSel++; travelWant = false; SND.select(); }
            if (pressed(s, 'atk') && playerBySrc(s.id)) travelWant = true;
          });
          var tdd = travelSel - travelPos, tst = dt * 1.6;
          if (tdd) travelDir = tdd > 0 ? 0 : Math.PI;
          travelPos = Math.abs(tdd) <= tst ? travelSel : travelPos + (tdd > 0 ? tst : -tst);
          if (travelWant && travelPos === travelSel) { travelGo = true; travelOutT = 0; SND.wave(); }
        }
      } else {
        travelOutT += dt;
        if (!travelBuilt && travelOutT >= 0.3) {
          for (i = 0; i < pickups.length; i++) { // niepodniesione znajdźki trafiają do drużyny
            var lucky = players[i % players.length];
            if (pickups[i].type === 'ammo') {
              for (j = 0; j < players.length; j++) if (players[j].ammo < lucky.ammo) lucky = players[j];
              lucky.ammo = Math.min(MAXAMMO, lucky.ammo + AMMO_PICK);
            } else if ((pickups[i].type === 'heart' || pickups[i].type === 'fruit')) lucky.hp = Math.min(MAXHP, lucky.hp + 1); else lucky.score += 10;
          }
          pickups = []; projectiles = []; particles = []; texts = []; marks = []; heroShots = []; hazards = [];
          wave = travelSel - 1;
          setLand(travelSel);
          for (i = 0; i < players.length; i++) { placeAtEntry(players[i]); players[i].inv = 1.5; }
          travelBuilt = true;
        }
        if (travelOutT >= 0.8) nextWave();
      }
      return;
    }

    for (i = 0; i < players.length; i++) updatePlayer(players[i], dt);
    if (cart) updateCart(dt);
    if (allies.length) updateAllies(dt);
    if (village) updateVillage(dt);
    if (pools.length) for (i = 0; i < players.length; i++) { // jadowita sadzawka parzy
      var pz = players[i];
      if (!pz.down && terrainAt(pz.x, pz.y) === 'poison') {
        pz.poisonT = (pz.poisonT || 0) + dt;
        if (pz.poisonT > 0.9) { pz.poisonT = 0; if (pz.inv <= 0) addText(pz.x, pz.y - 34, 'JAD!', '#a8ff5a', 15); hurtPlayer(pz, 1, pz.x, pz.y + 1); }
      } else pz.poisonT = 0;
    }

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

    var realN = players.length; // na chwilę: wrogowie widzą króla, wóz z końmi i legionistów jak bohaterów
    if (king) { updateKing(dt); if (!king.down) players.push(king); }
    if (cart && !cart.done) for (i = 0; i < cart.parts.length; i++) players.push(cart.parts[i]);
    for (i = 0; i < allies.length; i++) if (!allies[i].down) players.push(allies[i]);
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
          var r2 = pr.r + pl.r + (pl.hero.shield ? 8 : 0);
          if (dist2(pr.x, pr.y, pl.x, pl.y) < r2 * r2) {
            // Tarcza Witka blokuje pociski lecące z przodu
            if (shieldBlocks(pl, pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05)) showBlock(pl, pr.x, pr.y);
            else hurtPlayer(pl, pr.dmg, pr.x, pr.y);
            gone = true; break;
          }
        }
      }
      if (gone) projectiles.splice(i, 1);
    }

    updateHeroShots(dt);

    // Czary Arcymewy: gejzery i krople spadające z nieba; po ostrzeżeniu tryska woda
    for (i = hazards.length - 1; i >= 0; i--) {
      var hz = hazards[i];
      hz.t -= dt;
      if (hz.t <= 0 && !hz.done) {
        hz.done = true;
        var drop = hz.kind === 'drop';
        for (j = 0; j < players.length; j++) {
          var hp3 = players[j], hr3 = hz.r + hp3.r * (drop ? 0.2 : 0.5);
          if (!hp3.down && dist2(hz.x, hz.y, hp3.x, hp3.y) < hr3 * hr3) hurtPlayer(hp3, 1, hz.x, hz.y + 1);
        }
        if (drop) { burst(hz.x, hz.y, 10, '#d8f2ff', 160, 4); if (Math.random() < 0.4) sfx(700 + Math.random() * 300, 0.12, 'sine', 0.04, 200); }
        else {
          burst(hz.x, hz.y, 22, '#d8f2ff', 230, 5); burst(hz.x, hz.y, 10, '#3d86c8', 150, 4);
          shake = Math.max(shake, 4);
          SND.splash();
        }
      }
      if (hz.t < -0.4) hazards.splice(i, 1);
    }
    players.length = realN;
    updateSea(dt);
    if (castle) updateCastle(dt);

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
        } else if ((pk.type === 'heart' || pk.type === 'fruit')) {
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
      var cap = (allies.length ? 22 : 10) + players.length * 3;
      var endless = (cart && !cart.done) || (village && !village.done); // wrogowie nadchodzą, dopóki trwa zadanie
      if (endless && spawnQueue.length < 1) spawnQueue.push(randomPig());
      if ((cart && cart.done) || (village && village.done)) spawnQueue.length = 0;
      if (spawnQueue.length && spawnTimer <= 0 && enemies.length + marks.length < cap) {
        spawnFromQueue();
        spawnTimer = endless ? Math.max(0.8, 1.7 - wave * 0.03) / DIFF[diff].n : (allies.length ? 0.45 : Math.max(0.3, 1.0 - wave * 0.04));
      }
      var finished = cart ? cart.done : (village ? village.done : (!spawnQueue.length && !marks.length && !enemies.length));
      if (finished) {
        waveState = 'clear'; waveTimer = 2.5;
        if (cart || village) { // reszta wrogów ucieka do lasu
          for (i = 0; i < enemies.length; i++) burst(enemies[i].x, enemies[i].y, 10, ETYPES[enemies[i].type].col, 150);
          enemies = []; marks = []; projectiles = [];
        }
        if (cart) {
          showBanner('DOJECHALIŚCIE!', 'Zagórze czeka na was!', '+60 dla każdego bohatera');
          for (i = 0; i < players.length; i++) players[i].score += 60;
        } else if (village) {
          showBanner('MYSZKI URATOWANE!', 'Uratowaliście ' + village.saved + ' z ' + village.total + ' myszek', 'Białe Drzewo dziękuje!');
        } else if (allies.length) {
          var up = alliesUp();
          showBanner('ZWYCIĘSTWO!', 'Lisi Legion dziękuje!', '+10 za każdego legionistę na nogach (' + up + ')');
          for (i = 0; i < players.length; i++) players[i].score += up * 10;
        } else if (castle) { // nagroda za obronę zamku
          showBanner('ZAMEK OBRONIONY!', 'Flaga wciąż powiewa!', '+100 dla każdego bohatera');
          for (i = 0; i < players.length; i++) players[i].score += 100;
          for (i = 0; i < 6; i++) dropPickup(castle.flag.x, castle.flag.y + 20, 'coin');
        } else if (king && !king.down) { // nagroda za ocalenie króla
          showBanner('KRÓL OCALONY!', 'Dziękuję, dzielni rycerze!', '+50 dla każdego bohatera');
          for (i = 0; i < players.length; i++) players[i].score += 50;
          for (i = 0; i < 4; i++) dropPickup(king.x, king.y, i % 2 ? 'coin' : 'heart');
        } else showBanner('FALA POKONANA!', 'Ruszamy dalej!');
        SND.clear();
        for (i = 0; i < players.length; i++) {
          var pp = players[i];
          if (pp.down) { pp.down = false; pp.hp = 2; pp.inv = 2; pp.revive = 0; }
          else pp.hp = Math.min(MAXHP, pp.hp + 1);
        }
      }
    } else if (waveState === 'clear') {
      waveTimer -= dt;
      if (waveTimer <= 0) {
        waveState = 'travel'; travelT = 0; travelBuilt = false;
        travelSel = wave + 1; travelPos = wave; travelGo = false; travelWant = false; travelOutT = 0; travelDir = 0;
      }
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
  // Każda fala to nowa kraina. 8 krain w kółko: najpierw 4 krainy hien (co 4. fala Sęp Czarnoksiężnik
  // w Obozie Hien), potem 4 krainy mew (Arcymewa czeka na Krecim Wybrzeżu).
  // border: las (domyślnie) | rocks | sea (statek na morzu) | coast; deco: rodzaj ozdób na ziemi
  var LANDS = [
    { name: 'Królewskie Łąki', ground: [96, 165, 70], rocks: 3, trees: 2, bushes: 3, icon: 'flower', tip: 'Brońcie Jeleniowa! Krzaki spowalniają.' },
    { name: 'Rzeczka Jeleniówka', ground: [92, 160, 72], stream: true, trees: 3, bushes: 2, icon: 'water', tip: 'Rzeka mocno spowalnia — szukajcie mostu!' },
    { name: 'Hienowy Las', king: true, ground: [80, 145, 58], trees: 10, rocks: 1, bushes: 5, icon: 'tree', tip: 'Drzewa zatrzymują strzały — chowajcie się za nimi!' },
    { name: 'Obóz Hien', ground: [138, 150, 82], barricades: 4, camp: true, icon: 'camp', tip: 'Hieny strzelają zza barykad — rozwalcie je!' },
    { name: 'Mewie Skały', ground: [128, 125, 116], cliffs: true, rubble: 6, bushes: 1, gulls: true, deco: 'stone', border: 'rocks', icon: 'rocks', tip: 'Wąskie ścieżki między skałami. Kamyki spowalniają!' },
    { name: 'Statek', ground: [158, 112, 66], crates: 7, barrels: 4, masts: true, gulls: true, deco: 'deck', border: 'sea', icon: 'ship', tip: 'Mewy chowają się za skrzyniami — rozbijcie je!' },
    { name: 'Złota Dolina', king: true, ground: [168, 166, 70], fruitTrees: 7, bushes: 5, gulls: true, calm: true, deco: 'golden', icon: 'fruit', tip: 'Spokojna dolina. Uderzcie w drzewo, a spadnie owoc!' },
    { name: 'Krecie Wybrzeże', ground: [218, 196, 140], coast: true, molehills: 5, rocks: 2, bushes: 2, gulls: true, deco: 'sand', border: 'coast', icon: 'wave', tip: 'Uwaga na fale — woda spowalnia i spycha!' },
    // Krainy owadów (fale 13 i 14): tu latają komary i ogniste ważki, chodzą pająki
    { name: 'Żabie Bagna', bugs: true, ground: [88, 128, 68], willows: 5, mushrooms: 5, pools: 4, poisonPool: true, bushes: 3, deco: 'bog', icon: 'bog', tip: 'Woda spowalnia, a zielona sadzawka parzy jadem!' },
    { name: 'Czarne Moczary', bugs: true, ground: [52, 64, 46], marsh: true, deco: 'marsh', border: 'marsh', icon: 'marsh', tip: 'Wszędzie grzęzawisko — walczcie na suchych wyspach!' }
  ];
  // Kolejność krain w 16-falowej wyprawie (numery w LANDS; -1 = specjalna: zamek albo ruiny)
  // -2 = Droga na Zagórzu, -3 = Bitwa (Pole Bitwy), -4 = Białe Drzewo
  var ROUTE = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, -2, -1, 8, 9, 2, -1, 3, -3, -4, -1];
  var ROAD_LAND = { name: 'Droga na Zagórzu', ground: [70, 116, 50], road: true, pigs: true, icon: 'road', tip: 'Wsiadajcie na wóz! Jedzie tylko, gdy ktoś na nim stoi.' };
  var BATTLE_LAND = { name: 'Pole Bitwy', ground: [112, 150, 72], battle: true, pigs: true, bushes: 2, rocks: 2, deco: 'battle', icon: 'battle', tip: 'Pomóżcie Lisiemu Legionowi! Podnoście rannych legionistów.' };
  var VILLAGE_LAND = { name: 'Białe Drzewo', ground: [100, 158, 72], village: true, pigs: true, bushes: 2, icon: 'village', tip: 'Wynoście myszki z płonących domów na łąkę!' };
  // Guziec Dwa Kły czeka w ruinach starego zamku
  var RUINCASTLE_LAND = { name: 'Ruiny Zamku', ground: [104, 132, 78], ruinCastle: true, pigs: true, rubble: 3, bushes: 3, icon: 'ruincastle', tip: 'Chowajcie się za murami przed kamieniami Guźca!' };
  // Bazyliszek czeka w podziemnych ruinach, gdzie jest ciemno (światło dają tylko pochodnie bohaterów)
  var RUINS_LAND = { name: 'Ruiny Bazyliszka', ground: [62, 58, 52], ruins: true, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Ciemno! Światło dają tylko wasze pochodnie.' };
  // Obrona zamku zastępuje zwykłą krainę w falach, w których wypada (12, 28, ...)
  var CASTLE_LAND = { name: 'Zamek Jeleniowo', ground: [96, 158, 70], castle: true, icon: 'castle', tip: 'Nie dajcie zabrać flagi! Zrzucajcie drabiny!' };
  function landDef(n) {
    if (isCastle(n)) return CASTLE_LAND;
    if (isBoss(n) && bossTypeFor(n) === 'basilisk') return RUINS_LAND;
    if (isBoss(n) && bossTypeFor(n) === 'warthog') return RUINCASTLE_LAND;
    var r = ROUTE[(Math.max(1, n) - 1) % ROUTE.length];
    if (r === -2) return ROAD_LAND;
    if (r === -3) return BATTLE_LAND;
    if (r === -4) return VILLAGE_LAND;
    return LANDS[r < 0 ? 0 : r];
  }

  var bg = document.createElement('canvas'); bg.width = W; bg.height = H;
  var lobbyBg = document.createElement('canvas'); lobbyBg.width = W; lobbyBg.height = H;
  var obstacles = [], stream = null, land = LANDS[0], slows = [], sea = null, seaT = 0, castle = null, pools = [], islands = [];
  var travelT = 0, travelBuilt = false, travelSel = 1, travelPos = 0, travelGo = false, travelWant = false, travelOutT = 0, travelDir = 0;
  var TERRAIN_SLOW = { water: WATER_SLOW, bush: BUSH_SLOW, rubble: RUBBLE_SLOW, ladder: 0.5, poison: WATER_SLOW, swamp: 0.6 }; // na drabinie wspina się wolno

  function streamX(y) { return stream.cx + stream.amp * Math.sin((y - ARENA.y0) * stream.freq + stream.ph); }
  // Linia brzegu na Krecim Wybrzeżu: im większa fala (surge), tym wyżej sięga woda
  var SEA_REACH = 135;
  function shoreY(x) { return ARENA.y1 - 28 - sea.surge * SEA_REACH + Math.sin(x * 0.018 + seaT * 1.3) * 7; }
  function inWater(x, y) {
    if (sea && y > shoreY(x)) return true;
    if (!stream) return false;
    if (Math.abs(y - stream.by) < stream.bh / 2) return false; // most
    return Math.abs(x - streamX(y)) < stream.w / 2;
  }
  // Podłoże pod stopami: '' (zwykłe), 'water', 'bush' albo 'rubble'
  function terrainAt(x, y) {
    if (inWater(x, y)) return 'water';
    if (castle && y > castle.y0 - 6 && y < castle.y1 + 6) { // na drabinie
      for (var j = 0; j < castle.ladders.length; j++) if (castle.ladders[j].open && Math.abs(x - castle.ladders[j].x) < castle.ladders[j].w / 2) return 'ladder';
    }
    for (var i = 0; i < slows.length; i++) {
      var z = slows[i];
      if (dist2(x, y, z.x, z.y) < z.r * z.r) return z.kind;
    }
    for (i = 0; i < pools.length; i++) { // sadzawki na Żabich Bagnach
      var pl = pools[i], ex = (x - pl.x) / pl.rx, ey = (y - pl.y) / pl.ry;
      if (ex * ex + ey * ey < 1) return pl.poison ? 'poison' : 'water';
    }
    if (land.marsh) { // Czarne Moczary: grzęzawisko wszędzie poza wyspami
      for (i = 0; i < islands.length; i++) if (dist2(x, y, islands[i].x, islands[i].y) < islands[i].r * islands[i].r) return '';
      return 'swamp';
    }
    return '';
  }
  function terrainPuff(ter, x, y) {
    if (ter === 'water') burst(x, y, 2, '#bfe3ff', 60, 3);
    else if (ter === 'bush') burst(x, y - 8, 2, '#4f9a3c', 70, 3);
    else if (ter === 'rubble') burst(x, y, 2, '#9a958a', 50, 2.5);
    else if (ter === 'swamp') burst(x, y, 2, '#5a6a42', 50, 3);
    else if (ter === 'poison') burst(x, y, 2, '#a8ff5a', 60, 3);
  }
  function seaDrift(x, y) { return (sea && y > shoreY(x) - 4) ? sea.drift : 0; }

  // Fale: co SEA_PERIOD sekund woda wpływa na plażę, chwilę stoi i się cofa
  var SEA_PERIOD = 7;
  function surgeAt(t) {
    var ph = (t % SEA_PERIOD) / SEA_PERIOD;
    if (ph < 0.22) return Math.sin(ph / 0.22 * Math.PI / 2);
    if (ph < 0.36) return 1;
    if (ph < 0.7) return 0.5 + 0.5 * Math.cos((ph - 0.36) / 0.34 * Math.PI);
    return 0;
  }
  function updateSea(dt) {
    if (!sea || dt <= 0) return;
    var before = sea.surge;
    if (Math.floor(seaT / SEA_PERIOD) !== Math.floor((seaT + dt) / SEA_PERIOD)) SND.surf();
    seaT += dt;
    sea.surge = surgeAt(seaT);
    var v = (sea.surge - before) / dt * SEA_REACH; // jak szybko brzeg idzie w górę ekranu
    sea.drift = v > 0 ? -v * 0.75 : -v * 0.45;     // fala spycha w górę, a cofając się, wciąga
    if (v > 30 && particles.length < 380) {
      for (var k = 0; k < 2; k++) {
        var fx = rand(ARENA.x0, ARENA.x1);
        particles.push({ x: fx, y: shoreY(fx), vx: rand(-20, 20), vy: -60, life: 0.5, max: 0.5, col: '#ffffff', size: 4 });
      }
    }
  }

  // Wypycha postać (o.x, o.y, o.r) z przeszkód. Zwraca true, gdy było zderzenie.
  // Przeszkody z polem w (barykady, skrzynie) są prostokątne, pozostałe okrągłe.
  function pushOut(o) {
    var hit = false;
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.wagon && o.hero) continue; // bohater może wejść na wóz
      if (b.scroll && b.x < ARENA.x0 + 30) continue; // drzewo wyjeżdżające z lewej nie przyciska do krawędzi
      if (b.w) {
        if (b.open) continue; // rozbita brama, stojąca drabina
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
      if (b.w) {
        if (b.open) continue;
        var cx = clamp(x, b.x - b.w / 2, b.x + b.w / 2), cy = clamp(y, b.y - b.h / 2, b.y + b.h / 2);
        if (dist2(x, y, cx, cy) < (r + 4) * (r + 4)) return true;
      } else if (dist2(x, y, b.x, b.y) < (b.r + r + 4) * (b.r + r + 4)) return true;
    }
    return false;
  }
  // Drzewa, kamienie, beczki i maszty zatrzymują pociski (barykady, skrzynie i kretowiska nie — strzela się nad nimi).
  // Zwraca przeszkodę, w którą trafił pocisk.
  function projectileBlocked(pr) {
    for (var i = 0; i < obstacles.length; i++) {
      var b = obstacles[i];
      if (b.kind === 'ruinwall') { // za murem ruin można się schować przed kamieniami
        var qx = clamp(pr.x, b.x - b.w / 2, b.x + b.w / 2), qy = clamp(pr.y, b.y - b.h / 2 - 10, b.y + b.h / 2);
        if (dist2(pr.x, pr.y, qx, qy) < pr.r * pr.r) return b;
        continue;
      }
      if (b.w || b.cartOb || b.kind === 'molehill' || b.kind === 'flag') continue;
      if (dist2(pr.x, pr.y, b.x, b.y) < (b.r + pr.r) * (b.r + pr.r)) return b;
    }
    return null;
  }

  function buildLand(n, target) {
    var L = landDef(n), seed = 1000 + n * 7919;
    function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var obs = [], sl = [], st = null, i, k, x, y, tries;
    var X0 = ARENA.x0, X1 = ARENA.x1, Y0 = ARENA.y0, Y1 = ARENA.y1, ENTRY = X0 + 170;
    var YMAX = L.coast ? Y1 - 28 - SEA_REACH - 24 : Y1; // na plaży zalewanej przez fale nic nie stoi
    if (L.stream) {
      st = { cx: 430 + sr() * 200, amp: 25 + sr() * 30, freq: 0.012 + sr() * 0.01, ph: sr() * 6, w: 58, bh: 46, by: 0 };
      st.by = Y0 + 80 + sr() * (Y1 - Y0 - 160);
    }
    function sx(yy) { return st.cx + st.amp * Math.sin((yy - Y0) * st.freq + st.ph); }
    function free(px, py, rad) {
      if (px - rad < ENTRY || py + rad > YMAX) return false;
      for (var qp = 0; qp < pl.length; qp++) if (Math.abs(px - pl[qp].x) < pl[qp].rx + rad + 12 && Math.abs(py - pl[qp].y) < pl[qp].ry + rad + 12) return false;
      if (st && Math.abs(px - sx(py)) < st.w / 2 + rad + 14) return false;
      if (st && Math.abs(py - st.by) < st.bh / 2 + rad + 20 && Math.abs(px - sx(st.by)) < 120) return false; // dojście do mostu
      for (var q = 0; q < obs.length; q++) {
        var o = obs[q], m = (o.w ? Math.max(o.w, o.h) / 2 : o.r) + rad + 40;
        if (dist2(px, py, o.x, o.y) < m * m) return false;
      }
      return true;
    }
    function freeSlow(px, py, rad) { // krzaki i kamyki nie nachodzą na siebie
      if (!free(px, py, rad * 0.6)) return false;
      for (var q = 0; q < sl.length; q++) if (dist2(px, py, sl[q].x, sl[q].y) < (sl[q].r + rad + 10) * (sl[q].r + rad + 10)) return false;
      return true;
    }
    function place(count, rad, make) { // losuje miejsce dla 'count' przeszkód
      for (var c = 0; c < count; c++) {
        for (var tr = 0; tr < 60; tr++) {
          var rr = typeof rad === 'function' ? rad() : rad;
          var px = ENTRY + 20 + sr() * (X1 - ENTRY - 50), py = Y0 + 35 + sr() * (Y1 - Y0 - 60);
          if (free(px, py, rr)) { obs.push(make(px, py, rr)); break; }
        }
      }
    }
    var pl = [], isl = [];
    for (i = 0; i < (L.pools || 0); i++) { // sadzawki (ostatnia może być jadowita)
      for (tries = 0; tries < 80; tries++) {
        var prx = 50 + sr() * 30, pry = 30 + sr() * 18, ppx = ENTRY + 40 + sr() * (X1 - ENTRY - 130), ppy = Y0 + 55 + sr() * (Y1 - Y0 - 110), okp = true;
        for (k = 0; k < pl.length; k++) if (Math.abs(ppx - pl[k].x) < prx + pl[k].rx + 40 && Math.abs(ppy - pl[k].y) < pry + pl[k].ry + 40) okp = false;
        if (okp) { pl.push({ x: ppx, y: ppy, rx: prx, ry: pry, poison: false }); break; }
      }
    }
    if (L.poisonPool && pl.length) pl[pl.length - 1].poison = true;
    if (L.marsh) { // wyspy: duża przy wejściu i kilka małych
      isl.push({ x: X0 + 80, y: (Y0 + Y1) / 2, r: 100 });
      for (i = 0; i < 7; i++) {
        for (tries = 0; tries < 80; tries++) {
          var ir = 42 + sr() * 26, ix = ENTRY + 60 + sr() * (X1 - ENTRY - 110), iy = Y0 + 50 + sr() * (Y1 - Y0 - 100), oki = true;
          for (k = 0; k < isl.length; k++) if (dist2(ix, iy, isl[k].x, isl[k].y) < (ir + isl[k].r + 45) * (ir + isl[k].r + 45)) oki = false;
          if (oki) { isl.push({ x: ix, y: iy, r: ir }); break; }
        }
      }
      for (i = 1; i < isl.length; i++) { // na wyspach drzewa i krzaki
        var I = isl[i], ta = sr() * 6;
        if (I.r > 52 || i % 2) obs.push({ kind: sr() < 0.5 ? 'willow' : 'tree', x: I.x + Math.cos(ta) * I.r * 0.3, y: I.y + Math.sin(ta) * I.r * 0.3, r: 14, v: sr() });
        sl.push({ kind: 'bush', x: I.x + Math.cos(ta + 3) * I.r * 0.5, y: I.y + Math.sin(ta + 3) * I.r * 0.5, r: 18 + sr() * 6, v: sr() });
      }
    }
    if (L.ruins) { // podziemne ruiny: dwa rzędy kolumn (część ułamana) i skrzynie ze skarbami
      for (k = 0; k < 2; k++) for (x = X0 + 250; x < X1 - 60; x += 150) {
        if (sr() < 0.2) continue;
        obs.push({ kind: 'column', x: x + (k ? 70 : 0), y: k ? Y1 - 95 : Y0 + 115, r: 15, broken: sr() < 0.35 });
      }
    }
    if (L.road) { // gęsty las nad i pod drogą: drzewa i krzaki przesuwają się, gdy wóz jedzie
      for (i = 0; i < 24; i++) for (tries = 0; tries < 40; tries++) {
        x = X0 - 40 + sr() * (X1 - X0 + 100); y = forestY(sr(), sr());
        var okr = true;
        for (k = 0; k < obs.length; k++) if (dist2(x, y, obs[k].x, obs[k].y) < 52 * 52) okr = false;
        if (okr) { obs.push({ kind: sr() < 0.55 ? 'pine' : 'tree', x: x, y: y, r: 13, v: sr(), scroll: true }); break; }
      }
      for (i = 0; i < 9; i++) sl.push({ kind: 'bush', x: X0 + sr() * (X1 - X0 + 60), y: forestY(sr(), sr()), r: 22 + sr() * 8, v: sr(), scroll: true });
    }
    if (L.village) { // płonące domy myszek i Białe Drzewo pośrodku wioski
      var HP = [[X0 + 330, Y0 + 110], [X0 + 640, Y0 + 110], [X0 + 470, Y1 - 75], [X0 + 780, Y1 - 75]];
      for (k = 0; k < HP.length; k++) obs.push({ kind: 'house', x: HP[k][0], y: HP[k][1], w: 104, h: 56, v: sr() });
      obs.push({ kind: 'whitetree', x: X0 + 565, y: (Y0 + Y1) / 2 + 12, r: 18, v: sr() });
    }
    if (L.ruinCastle) { // rozwalone mury i baszty starego zamku
      var RW = [[X0 + 290, Y0 + 95, 150], [X1 - 210, Y0 + 125, 130], [X0 + 330, Y1 - 90, 130], [X1 - 280, Y1 - 75, 160], [X0 + 600, (Y0 + Y1) / 2 - 10, 90]];
      for (k = 0; k < RW.length; k++) obs.push({ kind: 'ruinwall', x: RW[k][0], y: RW[k][1], w: RW[k][2], h: 24, v: sr() });
      obs.push({ kind: 'tower', x: X1 - 80, y: (Y0 + Y1) / 2 + 40, r: 30, v: sr() });
      obs.push({ kind: 'tower', x: X0 + 520, y: Y0 + 60, r: 26, v: sr() });
      obs.push({ kind: 'column', x: X0 + 250, y: (Y0 + Y1) / 2 + 30, r: 14, broken: true });
    }
    var cs = null;
    if (L.castle) { // mur przez cały ekran z bramą w środku i drabinami; flaga za murem
      var CY0 = 250, CY1 = 284, CM = (CY0 + CY1) / 2, GW = 72, LW = 34;
      cs = { y0: CY0, y1: CY1, ladders: [], entries: [], flag: { kind: 'flag', x: W / 2, y: Y0 + 85, r: 9, hp: 10, maxhp: 10, hurtT: 0 } };
      cs.gate = { kind: 'gate', x: W / 2, y: CM, w: GW, h: CY1 - CY0, hp: 30 + Math.max(1, players.length) * 6, maxhp: 30 + Math.max(1, players.length) * 6, open: false };
      cs.entries.push(cs.gate);
      var lxs = [X0 + 140, X0 + 320, X1 - 320, X1 - 140], cuts = [[W / 2 - GW / 2, W / 2 + GW / 2]];
      for (k = 0; k < lxs.length; k++) {
        var ld = { kind: 'ladder', x: lxs[k], y: CM, w: LW, h: CY1 - CY0, hp: 3, maxhp: 3, open: true, downT: 0, hits: {} };
        cs.ladders.push(ld); cs.entries.push(ld); cuts.push([lxs[k] - LW / 2, lxs[k] + LW / 2]);
      }
      cuts.sort(function (a, b) { return a[0] - b[0]; });
      var wx0 = X0 - 20;
      for (k = 0; k <= cuts.length; k++) { // kawałki muru między bramą i drabinami
        var wx1 = k < cuts.length ? cuts[k][0] : X1 + 20;
        if (wx1 > wx0) obs.push({ kind: 'wall', x: (wx0 + wx1) / 2, y: CM, w: wx1 - wx0, h: CY1 - CY0 });
        if (k < cuts.length) wx0 = cuts[k][1];
      }
      obs.push(cs.gate);
      for (k = 0; k < cs.ladders.length; k++) obs.push(cs.ladders[k]);
      obs.push(cs.flag);
    }
    // Mewie Skały: trzy ściany z głazów; przejść można tylko wąskimi ścieżkami
    if (L.cliffs) {
      var wxs = [X0 + 300, X0 + 520, X0 + 740];
      for (k = 0; k < wxs.length; k++) {
        var gapC = Y0 + 120 + sr() * (Y1 - Y0 - 240);
        for (y = Y0 + 78; y <= Y1 - 78; y += 28) {
          if (Math.abs(y - gapC) < 46) continue;
          obs.push({ kind: 'rock', x: wxs[k] + (sr() - 0.5) * 14, y: y, r: 17 + sr() * 5, v: sr(), big: true });
        }
      }
    }
    // Statek: dwa maszty na środku pokładu
    if (L.masts) {
      obs.push({ kind: 'mast', x: X0 + 330, y: (Y0 + Y1) / 2 - 30, r: 12 });
      obs.push({ kind: 'mast', x: X0 + 650, y: (Y0 + Y1) / 2 + 25, r: 12 });
    }
    for (i = 0; i < (L.barricades || 0); i++) {
      for (tries = 0; tries < 50; tries++) {
        var vert = sr() < 0.7;
        var bw = vert ? 18 : 70 + sr() * 30, bh = vert ? 70 + sr() * 30 : 18;
        x = X0 + 380 + sr() * (X1 - X0 - 450); y = Y0 + 60 + sr() * (Y1 - Y0 - 120);
        if (free(x, y, Math.max(bw, bh) / 2)) { obs.push({ kind: 'barricade', x: x, y: y, w: bw, h: bh, hp: 8, maxhp: 8, hits: {}, archers: 0, breakable: true }); break; }
      }
    }
    place(L.crates || 0, function () { return 18 + sr() * 4; }, function (px, py, rr) {
      return { kind: 'crate', x: px, y: py, w: rr * 1.8, h: rr * 1.5, hp: 5, maxhp: 5, hits: {}, archers: 0, v: sr(), breakable: true };
    });
    place(L.barrels || 0, 12, function (px, py) { return { kind: 'barrel', x: px, y: py, r: 12, v: sr() }; });
    place(L.trees || 0, 14, function (px, py) { return { kind: 'tree', x: px, y: py, r: 13, v: sr() }; });
    place(L.fruitTrees || 0, 14, function (px, py) { return { kind: 'fruittree', x: px, y: py, r: 13, v: sr(), fruit: 2, hits: {} }; });
    place(L.rocks || 0, function () { return 10 + sr() * 7; }, function (px, py, rr) { return { kind: 'rock', x: px, y: py, r: rr, v: sr() }; });
    place(L.willows || 0, 15, function (px, py) { return { kind: 'willow', x: px, y: py, r: 14, v: sr() }; });
    place(L.mushrooms || 0, function () { return 12 + sr() * 6; }, function (px, py, rr) { return { kind: 'mushroom', x: px, y: py, r: rr, v: sr() }; });
    place(L.ruins ? 4 : 0, 16, function (px, py) { return { kind: 'chest', x: px, y: py, w: 30, h: 24, hp: 4, maxhp: 4, hits: {}, archers: 0, v: sr(), breakable: true }; });
    place(L.molehills || 0, 11, function (px, py) { return { kind: 'molehill', x: px, y: py, r: 11, v: sr() }; });
    // Krzaki i kamyki: nie blokują, tylko spowalniają
    function placeSlow(count, kind, r0, r1) {
      for (var c = 0; c < count; c++) {
        for (var tr = 0; tr < 60; tr++) {
          var rr = r0 + sr() * (r1 - r0), px = ENTRY + 30 + sr() * (X1 - ENTRY - 70), py = Y0 + 40 + sr() * (Y1 - Y0 - 70);
          if (freeSlow(px, py, rr)) { sl.push({ kind: kind, x: px, y: py, r: rr, v: sr() }); break; }
        }
      }
    }
    placeSlow(L.rubble || 0, 'rubble', 30, 44);
    placeSlow(L.bushes || 0, 'bush', 22, 30);

    // --- tło krainy
    var b = target.getContext('2d'), G = L.ground, T = 32, deco = L.deco || 'grass';
    if (L.road) { drawRoadBg(b, L, sr); return { obstacles: obs, stream: null, land: L, slows: sl, castle: null, pools: [], islands: [] }; }
    var outside = { rocks: '#4a4842', sea: '#2a6aa3', coast: '#cdb57e' }[L.border] || '#24401c';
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
      x = X0 + 490; y = Y0 + 40;
      b.fillStyle = '#5a3a1e'; b.fillRect(x - 30, y - 18, 60, 36);
      b.fillStyle = '#2a1a0c';
      for (k = 0; k < 4; k++) for (var kk = 0; kk < 3; kk++) b.fillRect(x - 25 + k * 13, y - 13 + kk * 10, 9, 7);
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
    } else { // trawa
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
      b.save(); b.translate(P0.x, P0.y); b.scale(P0.rx + 7, P0.ry + 6); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = '#5a4a30'; b.fill();
      b.save(); b.translate(P0.x, P0.y); b.scale(P0.rx, P0.ry); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = P0.poison ? '#6a9a1e' : '#3f7a8a'; b.fill();
      b.save(); b.translate(P0.x - P0.rx * 0.2, P0.y - P0.ry * 0.25); b.scale(P0.rx * 0.6, P0.ry * 0.45); b.beginPath(); b.arc(0, 0, 1, 0, Math.PI * 2); b.restore(); b.fillStyle = P0.poison ? 'rgba(190,255,90,0.35)' : 'rgba(140,200,220,0.35)'; b.fill();
      if (P0.poison) { b.fillStyle = 'rgba(120,40,140,0.35)'; for (k = 0; k < 5; k++) { b.beginPath(); b.arc(P0.x + (sr() - 0.5) * P0.rx, P0.y + (sr() - 0.5) * P0.ry, 4 + sr() * 5, 0, Math.PI * 2); b.fill(); } }
      else for (k = 0; k < 3; k++) { var lx3 = P0.x + (sr() - 0.5) * P0.rx * 1.2, ly3 = P0.y + (sr() - 0.5) * P0.ry; b.fillStyle = '#4f8a3a'; b.beginPath(); b.moveTo(lx3, ly3); b.arc(lx3, ly3, 6, 0.4, Math.PI * 2 - 0.2, false); b.closePath(); b.fill(); }
    }
    for (i = 0; i < sl.length; i++) { // kamyki (spowalniają)
      var z = sl[i];
      if (z.kind !== 'rubble') continue;
      b.fillStyle = 'rgba(90,86,78,0.35)'; b.beginPath(); b.arc(z.x, z.y, z.r, 0, Math.PI * 2); b.fill();
      for (k = 0; k < 26; k++) {
        var ka = sr() * Math.PI * 2, kd = Math.sqrt(sr()) * (z.r - 4);
        var kx = z.x + Math.cos(ka) * kd, ky = z.y + Math.sin(ka) * kd, ks = 2.5 + sr() * 3.5;
        b.fillStyle = sr() < 0.5 ? '#8f8b82' : '#b0aca2'; b.beginPath(); b.arc(kx, ky, ks, 0, Math.PI * 2); b.fill();
        b.strokeStyle = '#5d5a52'; b.lineWidth = 1; b.stroke();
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
      b.fillStyle = '#2f5a24'; b.beginPath(); b.arc(tx - tr * 0.25, ty - tr * 0.25, tr * 0.7, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#3f7230'; b.beginPath(); b.arc(tx - tr * 0.4, ty - tr * 0.4, tr * 0.35, 0, Math.PI * 2); b.fill();
      if (deco === 'golden' && sr() < 0.7) { b.fillStyle = sr() < 0.5 ? '#e8452c' : '#f2a62a'; b.beginPath(); b.arc(tx + tr * 0.2, ty + tr * 0.1, 3, 0, Math.PI * 2); b.fill(); }
    }
    function brock(tx, ty, tr) {
      b.fillStyle = '#3a3833'; b.beginPath(); b.arc(tx, ty, tr, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#6a675f'; b.beginPath(); b.arc(tx - tr * 0.2, ty - tr * 0.25, tr * 0.75, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#8f8b82'; b.beginPath(); b.arc(tx - tr * 0.4, ty - tr * 0.4, tr * 0.32, 0, Math.PI * 2); b.fill();
    }
    if (L.border === 'sea') { // statek na morzu: fale dookoła i burta
      b.strokeStyle = 'rgba(255,255,255,0.35)'; b.lineWidth = 2;
      for (i = 0; i < 70; i++) {
        x = sr() * W; y = sr() * H;
        b.beginPath(); b.moveTo(x - 8, y); b.quadraticCurveTo(x - 4, y - 4, x, y); b.quadraticCurveTo(x + 4, y + 4, x + 8, y); b.stroke();
      }
      b.fillStyle = '#5a3a1e'; b.fillRect(X0 - 14, Y0 - 14, X1 - X0 + 28, 14); b.fillRect(X0 - 14, Y1, X1 - X0 + 28, 14);
      b.fillRect(X0 - 14, Y0 - 14, 14, Y1 - Y0 + 28); b.fillRect(X1, Y0 - 14, 14, Y1 - Y0 + 28);
      b.fillStyle = '#8b5a2b';
      b.fillRect(X0 - 10, Y0 - 10, X1 - X0 + 20, 6); b.fillRect(X0 - 10, Y1 + 4, X1 - X0 + 20, 6);
      b.fillRect(X0 - 10, Y0 - 10, 6, Y1 - Y0 + 20); b.fillRect(X1 + 4, Y0 - 10, 6, Y1 - Y0 + 20);
      b.fillStyle = '#3a240f';
      for (x = X0; x <= X1; x += 40) { b.fillRect(x - 2, Y0 - 12, 4, 10); b.fillRect(x - 2, Y1 + 2, 4, 10); }
    } else if (L.border === 'ruins') { // podziemie: grube kamienne mury
      b.fillStyle = '#1e1b18'; b.fillRect(0, 0, W, Y0); b.fillRect(0, Y1, W, H - Y1); b.fillRect(0, 0, X0, H); b.fillRect(X1, 0, W - X1, H);
      for (y = 0; y < H; y += 20) for (x = (y / 20 % 2) * 24; x < W; x += 48) {
        if (x > X0 - 40 && x < X1 && y > Y0 - 10 && y < Y1) continue;
        b.fillStyle = 'rgb(' + (40 + Math.floor(sr() * 14)) + ',36,32)'; b.fillRect(x + 1, y + 1, 46, 18);
      }
    } else if (L.border === 'rocks') {
      for (x = 10; x < W + 20; x += 28) { brock(x, Y0 - 8 + sr() * 6, 18 + sr() * 7); brock(x + 12, H - 4 + sr() * 6, 16 + sr() * 6); }
      for (y = Y0; y < H; y += 28) { brock(6 + sr() * 8, y, 18 + sr() * 7); brock(W - 6 - sr() * 8, y, 18 + sr() * 7); }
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
    return { obstacles: obs, stream: st, land: L, slows: sl, castle: cs, pools: pl, islands: isl };
  }

  function setLand(n) {
    var res = buildLand(n, bg);
    obstacles = res.obstacles; stream = res.stream; land = res.land; slows = res.slows; castle = res.castle; pools = res.pools; islands = res.islands;
    sea = land.coast ? { surge: 0, drift: 0 } : null;
    cart = land.road ? makeCart() : null;
    allies = land.battle ? makeLegion() : [];
    village = land.village ? makeVillage() : null;
    for (var sp = 0; sp < players.length; sp++) { players[sp].onCart = false; players[sp].carry = false; players[sp].rescueT = 0; }
    seaT = SEA_PERIOD * 0.7; // pierwsza fala przychodzi po chwili
  }
  buildLand(1, lobbyBg);
  setLand(1);

  // Gracze wchodzą do krainy z lewej strony
  function placeAtEntry(p) {
    if (cart) { // drużyna stoi przy wozie
      p.x = cart.x - 50 + (p.slot % 2) * 70; p.y = cart.y + (p.slot < 2 ? -66 : 66);
      p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
      return;
    }
    if (castle) { // obrońcy stoją na dziedzińcu przy fladze
      p.x = W / 2 - 150 + p.slot * 100; p.y = castle.y0 - 60;
      p.face = Math.PI / 2; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
      return;
    }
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
  function drawRock(o) {
    shadow(o.x, o.y + o.r * 0.6, o.r + 2);
    if (o.big) { // głaz w ścianie Mewich Skał
      circle(o.x, o.y - 4, o.r, '#7d7a72', '#45433d', 2);
      circle(o.x - o.r * 0.25, o.y - 4 - o.r * 0.3, o.r * 0.55, '#99958c');
      circle(o.x - o.r * 0.4, o.y - 4 - o.r * 0.45, o.r * 0.22, '#b5b1a6');
      if (o.v > 0.6) { // biała plamka po mewie
        ctx.fillStyle = '#f4f4ee'; ellipsePath(o.x + o.r * 0.3, o.y - 4 - o.r * 0.5, 4, 2.5); ctx.fill();
      }
      return;
    }
    circle(o.x, o.y, o.r, '#8a9088', '#5d625b', 2);
    circle(o.x - o.r * 0.3, o.y - o.r * 0.35, o.r * 0.45, '#a9afa6');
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
    var bc = z.v < 0.35 ? '#c8304a' : (z.v < 0.7 ? '#f7f3e8' : '#6a5acd'); // jagódki albo kwiatki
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
    var x = o.x, y = o.y;
    shadow(x, y + 4, 16);
    ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = 1.5; // liny od szczytu masztu do pokładu
    ctx.beginPath(); ctx.moveTo(x, y - 150); ctx.lineTo(x - 46, y + 6); ctx.moveTo(x, y - 150); ctx.lineTo(x + 46, y + 6); ctx.stroke();
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 7, y - 160, 14, 164);
    ctx.fillStyle = '#7d5430'; ctx.fillRect(x - 4, y - 160, 4, 164);
    circle(x, y + 2, 10, '#4a2e12');
    // reja ze zwiniętym żaglem
    ctx.fillStyle = '#4a2e12'; ctx.fillRect(x - 60, y - 118, 120, 6);
    ellipsePath(x, y - 108, 56, 9); ctx.fillStyle = '#efe6cf'; ctx.fill(); ctx.strokeStyle = '#a89a78'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#a89a78';
    for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 20, y - 116); ctx.lineTo(x + k * 20, y - 100); ctx.stroke(); }
    // bocianie gniazdo i flaga
    ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 13, y - 150, 26, 10); ctx.strokeStyle = '#3a220e'; ctx.strokeRect(x - 13, y - 150, 26, 10);
    var wv = Math.sin(time * 6 + x) * 3;
    ctx.beginPath(); ctx.moveTo(x, y - 172); ctx.lineTo(x + 26, y - 166 + wv); ctx.lineTo(x, y - 160); ctx.closePath();
    ctx.fillStyle = '#3fa9f5'; ctx.fill();
    ctx.fillStyle = '#4a2e12'; ctx.fillRect(x - 1.5, y - 174, 3, 16);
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
  function drawMushroom(m) { // wielki grzyb: czerwony kapelusz w białe kropki
    shadow(m.x, m.y + 4, m.r + 6);
    ctx.fillStyle = '#efe6d2'; ctx.strokeStyle = '#9a8a6a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(m.x - m.r * 0.45, m.y + 4); ctx.lineTo(m.x - m.r * 0.35, m.y - m.r * 1.2); ctx.lineTo(m.x + m.r * 0.35, m.y - m.r * 1.2); ctx.lineTo(m.x + m.r * 0.45, m.y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    var cy = m.y - m.r * 1.25, col = m.v < 0.5 ? '#c8302a' : '#a0522d';
    ctx.save(); ctx.translate(m.x, cy); ctx.scale(m.r * 1.25, m.r * 0.85); ctx.beginPath(); ctx.arc(0, 0, 1, Math.PI, 0, false); ctx.closePath(); ctx.restore();
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#5a1410'; ctx.lineWidth = 2; ctx.stroke();
    circle(m.x - m.r * 0.5, cy - m.r * 0.35, m.r * 0.18, '#fbf3e4'); circle(m.x + m.r * 0.35, cy - m.r * 0.55, m.r * 0.14, '#fbf3e4');
    circle(m.x + m.r * 0.75, cy - m.r * 0.15, m.r * 0.12, '#fbf3e4'); circle(m.x - m.r * 0.05, cy - m.r * 0.15, m.r * 0.1, '#fbf3e4');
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
      for (var k = 0; k < (pl.poison ? 5 : 2); k++) {
        var ph = (time * (pl.poison ? 0.9 : 0.4) + k * 0.37 + pl.x * 0.01) % 1;
        var bx = pl.x + Math.sin(k * 2.3 + pl.y) * pl.rx * 0.6, by = pl.y + Math.cos(k * 1.7 + pl.x) * pl.ry * 0.5;
        if (pl.poison) circle(bx, by - ph * 6, 2 + ph * 4, 'rgba(170,255,90,' + (0.8 - ph * 0.8) + ')', 'rgba(40,90,10,' + (0.8 - ph * 0.8) + ')', 1);
        else { ctx.strokeStyle = 'rgba(220,240,255,' + (0.5 - ph * 0.5) + ')'; ctx.lineWidth = 1.5; ellipsePath(bx, by, 4 + ph * 14, 2 + ph * 6); ctx.stroke(); }
      }
    }
  }
  // Ciemność w ruinach: widać tylko to, co oświetlają pochodnie bohaterów
  var darkCv = document.createElement('canvas'); darkCv.width = W; darkCv.height = H;
  function renderDark() {
    var d = darkCv.getContext('2d'), i, lights = [];
    for (i = 0; i < players.length; i++) {
      var p = players[i];
      lights.push([p.x + 10, p.y - 24, p.down ? 70 : 150 + Math.sin(time * 9 + i * 2) * 6 + Math.sin(time * 23 + i) * 3]);
    }
    for (i = 0; i < projectiles.length; i++) if (projectiles[i].kind === 'fire') lights.push([projectiles[i].x, projectiles[i].y, 45]);
    for (i = 0; i < heroShots.length; i++) lights.push([heroShots[i].x, heroShots[i].y, 30]);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.fillStyle = 'rgba(4,3,10,0.94)'; d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    for (i = 0; i < lights.length; i++) {
      var L = lights[i], g = d.createRadialGradient(L[0], L[1], L[2] * 0.3, L[0], L[1], L[2]);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.beginPath(); d.arc(L[0], L[1], L[2], 0, Math.PI * 2); d.fill();
    }
    d.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkCv, 0, 0);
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
  function drawWall(b) { wallBody(b.x - b.w / 2, b.x + b.w / 2, castle ? castle.y0 : b.y - b.h / 2, castle ? castle.y1 : b.y + b.h / 2); }
  function drawGate(g) {
    var y0 = castle.y0, y1 = castle.y1, x0 = g.x - g.w / 2, x1 = g.x + g.w / 2, k;
    if (!g.open) { // dębowe wrota z okuciami
      ctx.fillStyle = '#7a4f28'; ctx.fillRect(x0, y0 - 2, g.w, y1 - y0 + 12);
      ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 1.5;
      for (k = 1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x0 + k * g.w / 6, y0 - 2); ctx.lineTo(x0 + k * g.w / 6, y1 + 10); ctx.stroke(); }
      ctx.fillStyle = '#4f5a64'; ctx.fillRect(x0, y0 + 6, g.w, 4); ctx.fillRect(x0, y1, g.w, 4);
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(g.x, y0 - 2); ctx.lineTo(g.x, y1 + 10); ctx.stroke();
      circle(g.x - 6, (y0 + y1) / 2 + 4, 2.5, '#c9a23a'); circle(g.x + 6, (y0 + y1) / 2 + 4, 2.5, '#c9a23a');
      var dmg = 1 - g.hp / g.maxhp;
      if (dmg > 0.35) { ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 10, y1 + 6); ctx.lineTo(x0 + 22, y0 + 14); ctx.lineTo(x0 + 18, y0 + 2); ctx.stroke(); }
      if (dmg > 0.7) { ctx.beginPath(); ctx.moveTo(x1 - 8, y1 + 8); ctx.lineTo(x1 - 24, y0 + 18); ctx.lineTo(x1 - 16, y0); ctx.stroke(); }
    } // rozbita brama: przejście rysuje drawGateFloor pod postaciami, tu tylko wieże
    for (var sd = -1; sd <= 1; sd += 2) { // dwie wieże przy bramie
      var tx = sd < 0 ? x0 - 26 : x1, tw = 26;
      ctx.fillStyle = '#968e7d'; ctx.fillRect(tx, y0 - 26, tw, y1 - y0 + 36);
      ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 2; ctx.strokeRect(tx, y0 - 26, tw, y1 - y0 + 36);
      ctx.fillStyle = '#2a2520'; ctx.fillRect(tx + tw / 2 - 2, y0 - 6, 4, 12); // strzelnica
      for (k = 0; k < 2; k++) { ctx.fillStyle = '#a39b8a'; ctx.fillRect(tx + 1 + k * 14, y0 - 38, 10, 12); ctx.strokeStyle = '#5d564a'; ctx.lineWidth = 1.5; ctx.strokeRect(tx + 1 + k * 14, y0 - 38, 10, 12); }
      ctx.fillStyle = sd < 0 ? '#c0392b' : '#f1c40f'; // proporczyki
      ctx.beginPath(); ctx.moveTo(tx + tw / 2, y0 - 38); ctx.lineTo(tx + tw / 2, y0 - 58); ctx.lineTo(tx + tw / 2 + 14, y0 - 52 + Math.sin(time * 5 + sd) * 2); ctx.lineTo(tx + tw / 2, y0 - 46); ctx.fill();
    }
    if (!g.open && g.hp < g.maxhp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(g.x - 30, y1 + 16, 60, 6);
      ctx.fillStyle = '#e0a050'; ctx.fillRect(g.x - 30, y1 + 16, 60 * g.hp / g.maxhp, 6);
    }
  }
  function drawLadder(l) {
    var y0 = castle.y0, y1 = castle.y1, k;
    wallBody(l.x - l.w / 2, l.x + l.w / 2, y0, y1);
    if (l.open) { // drabina oparta o mur od strony wrogów
      ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(l.x - 12, y1 + 16); ctx.lineTo(l.x - 9, y0 - 18); ctx.moveTo(l.x + 12, y1 + 16); ctx.lineTo(l.x + 9, y0 - 18); ctx.stroke();
      ctx.strokeStyle = '#a3703c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(l.x - 12, y1 + 16); ctx.lineTo(l.x - 9, y0 - 18); ctx.moveTo(l.x + 12, y1 + 16); ctx.lineTo(l.x + 9, y0 - 18); ctx.stroke();
      ctx.lineWidth = 2.5;
      for (k = y0 - 12; k < y1 + 14; k += 8) { ctx.beginPath(); ctx.moveTo(l.x - 11, k); ctx.lineTo(l.x + 11, k); ctx.stroke(); }
      ctx.lineCap = 'butt';
      if (l.hp < l.maxhp) for (k = 0; k < l.maxhp; k++) circle(l.x - (l.maxhp - 1) * 5 + k * 10, y0 - 26, 3.5, k < l.hp ? '#e0a050' : 'rgba(0,0,0,0.5)', '#3a220e', 1);
    } else { // przewrócona drabina leży na ziemi
      ctx.save(); ctx.translate(l.x, y1 + 30); ctx.rotate(0.15);
      ctx.strokeStyle = '#a3703c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(30, -6); ctx.moveTo(-30, 6); ctx.lineTo(30, 6); ctx.stroke();
      for (k = -26; k <= 26; k += 8) { ctx.beginPath(); ctx.moveTo(k, -6); ctx.lineTo(k, 6); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,120,120,0.8)'; ctx.lineWidth = 3; // ile zostało do ponownego postawienia
      ctx.beginPath(); ctx.arc(l.x, y0 - 24, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.max(0, l.downT) / 7), false); ctx.stroke();
    }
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

  // --- mapa wyprawy między krainami
  function landIcon(L, x, y) {
    if (L.icon === 'castle') { // ikonka zamku
      circle(x, y, 30, '#b9d98a', '#5a3a1e', 3);
      ctx.fillStyle = '#968e7d'; ctx.strokeStyle = '#4a443a'; ctx.lineWidth = 1.5;
      ctx.fillRect(x - 18, y - 6, 36, 20); ctx.strokeRect(x - 18, y - 6, 36, 20);
      for (var ci = -1; ci <= 1; ci += 2) { ctx.fillRect(x + ci * 13 - 6, y - 16, 12, 30); ctx.strokeRect(x + ci * 13 - 6, y - 16, 12, 30); }
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 5, y + 2, 10, 12);
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 24); ctx.lineTo(x + 11, y - 19); ctx.lineTo(x, y - 14); ctx.fill();
      return;
    }
    var bgc = { road: '#6a9a50', battle: '#c9a26a', village: '#9ad07a', ruincastle: '#a9b48a', bog: '#7fae7a', marsh: '#3e5040', ruins: '#4a443c', flower: '#9ad07a', tree: '#4f9a45', water: '#7fc3f0', camp: '#d9b27a', crown: '#e9c45a', rocks: '#b9b5aa', ship: '#7fc3f0', fruit: '#e6d870', wave: '#ecd9a6' }[L.icon];
    circle(x, y, 30, bgc, '#5a3a1e', 3);
    var i;
    if (L.icon === 'road') { // droga przez las i koło od wozu
      ctx.fillStyle = '#a07a4a'; ctx.fillRect(x - 27, y - 5, 54, 14);
      circle(x - 14, y - 15, 9, '#2f5a24'); circle(x + 13, y - 17, 8, '#24502a'); circle(x + 14, y + 19, 7, '#2f5a24');
      circle(x - 4, y + 3, 10, '#5a3a1e'); circle(x - 4, y + 3, 7, '#b98a56');
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2; for (i = 0; i < 3; i++) { var wa = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x - 4 - Math.cos(wa) * 7, y + 3 - Math.sin(wa) * 7); ctx.lineTo(x - 4 + Math.cos(wa) * 7, y + 3 + Math.sin(wa) * 7); ctx.stroke(); }
    } else if (L.icon === 'battle') { // skrzyżowane miecze i czerwona tarcza
      ctx.fillStyle = '#a8241c'; ctx.fillRect(x - 9, y - 12, 18, 24); ctx.strokeStyle = '#e0b23a'; ctx.lineWidth = 2; ctx.strokeRect(x - 9, y - 12, 18, 24);
      ctx.strokeStyle = '#dfe5ea'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x - 20, y - 18); ctx.lineTo(x + 20, y + 18); ctx.moveTo(x + 20, y - 18); ctx.lineTo(x - 20, y + 18); ctx.stroke();
    } else if (L.icon === 'village') { // płonący domek
      ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - 14, y - 4, 28, 18); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2; ctx.strokeRect(x - 14, y - 4, 28, 18);
      ctx.fillStyle = '#c9a24e'; ctx.beginPath(); ctx.moveTo(x - 18, y - 3); ctx.lineTo(x, y - 18); ctx.lineTo(x + 18, y - 3); ctx.closePath(); ctx.fill();
      flame(x - 6, y - 10, 14); flame(x + 7, y - 8, 11);
    } else if (L.icon === 'ruincastle') { // rozwalona baszta
      ctx.fillStyle = '#968e7d'; ctx.strokeStyle = '#4a443a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 14, y + 14); ctx.lineTo(x - 14, y - 14); ctx.lineTo(x - 6, y - 10); ctx.lineTo(x, y - 18); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x + 14, y - 10); ctx.lineTo(x + 14, y + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3e3a33'; ctx.fillRect(x - 4, y + 2, 8, 12);
      circle(x + 16, y + 14, 4, '#8f8b82'); circle(x - 17, y + 15, 3, '#8f8b82');
    } else if (L.icon === 'bog') { // grzyb przy sadzawce
      ellipsePath(x + 6, y + 10, 16, 7); ctx.fillStyle = '#3f7a8a'; ctx.fill();
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(x - 10, y - 4, 7, 14);
      ctx.beginPath(); ctx.arc(x - 6.5, y - 4, 12, Math.PI, 0, false); ctx.closePath(); ctx.fillStyle = '#c8302a'; ctx.fill();
      circle(x - 10, y - 9, 2.2, '#fff'); circle(x - 3, y - 11, 1.8, '#fff');
    } else if (L.icon === 'marsh') { // wysepka z drzewem na czarnej wodzie
      circle(x, y + 6, 14, '#5b7a3c', '#4a3f2a', 2);
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 2, y - 6, 4, 12); circle(x, y - 10, 10, '#3f6a2a');
    } else if (L.icon === 'ruins') { // kolumna i świecące oczy w ciemności
      ctx.fillStyle = '#8a8274'; ctx.fillRect(x - 16, y - 14, 10, 28); ctx.fillRect(x - 19, y - 18, 16, 5);
      circle(x + 6, y - 2, 3, '#ffe14a'); circle(x + 15, y - 2, 3, '#ffe14a');
      circle(x + 10, y + 12, 3, '#f7d04a'); circle(x + 15, y + 13, 3, '#e8b830');
    } else if (L.icon === 'rocks') {
      circle(x - 9, y + 5, 11, '#7d7a72', '#45433d', 2); circle(x + 8, y + 2, 13, '#8f8b82', '#45433d', 2); circle(x, y - 9, 9, '#a5a198', '#45433d', 2);
      ctx.fillStyle = '#fff'; ellipsePath(x + 6, y - 18, 7, 3); ctx.fill(); // mewa na skałach
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 3, y - 25); ctx.quadraticCurveTo(x, y - 29, x + 3, y - 25); ctx.quadraticCurveTo(x + 6, y - 29, x + 9, y - 25); ctx.stroke();
    } else if (L.icon === 'ship') {
      ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.moveTo(x - 18, y + 4); ctx.lineTo(x + 18, y + 4); ctx.lineTo(x + 12, y + 14); ctx.lineTo(x - 12, y + 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a2e12'; ctx.fillRect(x - 1.5, y - 20, 3, 25);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + 2, y - 18); ctx.lineTo(x + 15, y); ctx.lineTo(x + 2, y); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 2, y - 14); ctx.lineTo(x - 13, y); ctx.lineTo(x - 2, y); ctx.closePath(); ctx.fill();
    } else if (L.icon === 'fruit') {
      ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 3, y + 2, 6, 14);
      circle(x, y - 4, 14, '#3f8a35', '#1d4419', 2);
      circle(x - 6, y - 4, 3.5, '#e8402c'); circle(x + 5, y - 8, 3.5, '#f29a22'); circle(x + 3, y + 3, 3.5, '#e8402c');
    } else if (L.icon === 'wave') {
      ctx.fillStyle = '#3480c4'; ctx.beginPath(); ctx.moveTo(x - 24, y + 18); ctx.lineTo(x - 24, y + 4);
      ctx.quadraticCurveTo(x - 10, y - 18, x + 8, y - 8); ctx.quadraticCurveTo(x - 4, y - 6, x + 2, y + 4); ctx.lineTo(x + 24, y + 4); ctx.lineTo(x + 24, y + 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - 20, y + 2); ctx.quadraticCurveTo(x - 8, y - 15, x + 8, y - 8); ctx.stroke();
      ctx.fillStyle = '#7a5a36'; ctx.beginPath(); ctx.arc(x + 14, y + 4, 7, Math.PI, 0, false); ctx.fill(); // kretowisko
    } else if (L.icon === 'flower') {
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

  function renderTravel() {
    ctx.fillStyle = '#ead7a4'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 8; ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.strokeStyle = '#b8955a'; ctx.lineWidth = 2; ctx.strokeRect(24, 24, W - 48, H - 48);
    text('WYPRAWA', W / 2, 62, 40, '#6b4423', 'center', false);
    var sel = travelSel, i, s;
    function nodePos(n) { return [W / 2 + (n - travelPos) * 170, 270 + Math.sin(n * 1.7) * 50]; }
    var first = Math.max(1, Math.floor(travelPos) - 3), last = Math.floor(travelPos) + 4;
    ctx.save();
    ctx.beginPath(); ctx.rect(26, 26, W - 52, H - 52); ctx.clip();
    // ścieżka z kropek (ciemna tam, gdzie już byliśmy)
    for (i = first; i < last; i++) {
      var a = nodePos(i), b2 = nodePos(i + 1);
      var len = Math.sqrt(dist2(a[0], a[1], b2[0], b2[1])), steps = Math.floor(len / 14);
      for (s = 1; s < steps; s++) {
        var t = s / steps;
        circle(a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, 3, i < wave ? '#6b4423' : '#a8865a');
      }
    }
    for (i = first; i <= last; i++) {
      var np = nodePos(i), L = landDef(i);
      if (i === sel) { // wybrana kraina: pulsujący pierścień
        ctx.strokeStyle = 'rgba(200,60,20,' + (0.5 + 0.4 * Math.sin(time * 6)) + ')'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(np[0], np[1], 38 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
      }
      landIcon(L, np[0], np[1]);
      if (isBoss(i) && !isCastle(i)) drawBossBadge(bossTypeFor(i), np[0] - 30, np[1] - 30); // twarz bossa, który tu czeka
      text(i + '. ' + L.name, np[0], np[1] + 48, 13, i === sel ? '#8a2a10' : '#5a3a1e', 'center', false);
      if (i <= wave) { // już pokonana
        ctx.strokeStyle = '#2e8b3a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(np[0] + 14, np[1] - 26); ctx.lineTo(np[0] + 20, np[1] - 20); ctx.lineTo(np[0] + 30, np[1] - 34); ctx.stroke();
      }
    }
    ctx.restore();
    // bohaterowie idą po mapie do wybranej krainy
    var n0 = Math.floor(travelPos), f = travelPos - n0, pa = nodePos(n0), pb = nodePos(n0 + 1);
    var gx = W / 2, gy = pa[1] + (pb[1] - pa[1]) * f - 34;
    var moving = Math.abs(travelSel - travelPos) > 0.001;
    for (i = 0; i < players.length; i++) {
      var pl = players[i];
      var fake = { x: 0, y: 0, r: pl.r, hero: pl.hero, col: pl.col, slot: pl.slot, inv: 0, down: false, spT: 0, spCd: 0,
        face: moving ? travelDir : Math.PI / 2, walk: moving ? time * 12 + i : 0, atkT: 0, swingSide: 1, noLabel: true };
      ctx.save(); ctx.translate(gx + (i - (players.length - 1) / 2) * 30, gy + (i % 2) * 8); ctx.scale(0.8, 0.8);
      drawPlayer(fake); ctx.restore();
    }
    var nl = landDef(sel);
    text('Kraina ' + sel + ': ' + nl.name, W / 2, 410, 30, '#5a2a10', 'center', false);
    text(isCastle(sel) ? 'Obrona zamku! Nie dajcie zabrać flagi!' : (isBoss(sel) ? 'Tu czeka ' + BOSS_NAMES[bossTypeFor(sel)] + '!' : nl.tip), W / 2, 446, 18, isBoss(sel) ? '#a01010' : '#6b4423', 'center', false);
    var blink = travelWant || Math.floor(time * 2.5) % 2 === 0;
    hint(['W lewo / w prawo: wybór krainy', '     ', { b: 'x' }, travelWant ? 'ruszamy!' : 'ruszamy'], W / 2, 490, 17, blink ? '#5a2a10' : 'rgba(90,42,16,0.55)', true);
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
  function hint(items, cx, y, size, col, noStroke) {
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
        if (!noStroke) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(items[i], x, y); }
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
      // szable wygięte grzbietem do tyłu: lewa i prawa w przeciwne strony
      drawBlade(x, by, oL.ang, r * 0.6, oL.len, 3, '#000000', '#34343c', 4, 'small');
      drawBlade(x, by, oR.ang, r * 0.6, oR.len, 3, '#000000', '#34343c', -4, 'small');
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
    var rest = r + 20, o = weaponPose(p, h, 0.8, rest, 0);
    var rapier = function () {
      drawSwoosh(p, h, x, by, o);
      // pchnięcie: szpada ma stałą długość, cała przesuwa się do przodu i wraca (łapka się wyciąga)
      var ext = Math.max(0, o.len - rest);
      if (ext > 1) {
        var c = Math.cos(o.ang), s = Math.sin(o.ang);
        ctx.lineCap = 'round';
        ctx.strokeStyle = h.dark; ctx.lineWidth = 5.5;
        ctx.beginPath(); ctx.moveTo(x + c * r * 0.5, by + s * r * 0.5); ctx.lineTo(x + c * (r * 0.7 + ext), by + s * (r * 0.7 + ext)); ctx.stroke();
        ctx.strokeStyle = h.fur; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(x + c * r * 0.5, by + s * r * 0.5); ctx.lineTo(x + c * (r * 0.7 + ext), by + s * (r * 0.7 + ext)); ctx.stroke();
        ctx.lineCap = 'butt';
      }
      drawBlade(x, by, o.ang, r * 0.7 + ext, rest + ext, 1.8, '#6d7780', '#f4f8fb', 0, 'bell');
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
    else if (h.kind === 'rabbit') { ellipsePath(x - 7, y - 8, 3.5, 9); ctx.fillStyle = h.fur; ctx.fill(); ctx.strokeStyle = h.dark; ctx.lineWidth = 1.5; ctx.stroke(); ellipsePath(x + 7, y - 8, 3.5, 9); ctx.fill(); ctx.stroke(); }
    else if (h.kind === 'squirrel') { circle(x - r - 6, y - 2, 8, h.fur, h.dark, 1.5); circle(x - 7, y - 4, 4, h.fur, h.dark, 1.5); circle(x + 7, y - 4, 4, h.fur, h.dark, 1.5); }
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
    else if (h.kind === 'rabbit') drawRabbitHero(p, h, x, by, fx, fy, away, r);
    else if (h.kind === 'squirrel') drawSquirrelHero(p, h, x, by, fx, fy, away, r);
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

  // ---------------------------------------------------------------------------
  // Bazyliszek (boss): wielki jaszczur w koronie, spojrzenie zamienia w kamień
  // ---------------------------------------------------------------------------
  var GAZE_REACH = 300, GAZE_ARC = 0.8;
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

  function drawEnemy(e) {
    if (PIG[e.type]) { drawPig(e); return; }
    if (e.type === 'boss') { drawVulture(e); return; }
    if (e.type === 'basilisk') { drawBasilisk(e); return; }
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
  // Świnie i dziki (Droga na Zagórzu): chodzą na dwóch nogach jak hieny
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
      if (e.mode === 'wind' && e.atk === 'rock') { circle(hx, hy - hr - 26, 16, '#7d7a72', '#3a3833', 2.5); circle(hx - 5, hy - hr - 31, 5, '#a5a198'); }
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
  function drawCrossbow(cx, cy, ang, loaded) { // kusza błękitnej mewy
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
      drawCrossbow(x + Math.cos(e.face) * (r + 5), by + 3 + Math.sin(e.face) * (r + 5) * 0.8, e.face, e.mode !== 'throw');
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
    circle(tx, ty, 9 + glow * 5, 'rgba(255,120,30,' + Math.min(0.55, gl * 0.35) + ')');
    circle(tx, ty, 4.5, '#ffb020', '#a34d00', 1.2);
    circle(tx - 1.2, ty - 1.2, 1.5, '#fff6c0');
  }
  function drawRabbitHero(p, h, x, by, fx, fy, away, r) {
    var o = weaponPose(p, h, 0.9, r + 10, 0), glow = p.shotT > 0 ? p.shotT / 0.25 : 0;
    var staff = function () { drawSwoosh(p, h, x, by, o); drawWizardStaff(p, x, by, o.ang, r, glow); };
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
    if (away) { staff(); body(); tail(); head(); }
    else { tail(); body(); staff(); head(); }
  }
  function drawHatchet(x, by, ang, from, len) { // mały toporek
    var c = Math.cos(ang), s = Math.sin(ang), hx = x + c * from, hy = by + s * from, tx = x + c * len, ty = by + s * len;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#4a2e12'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.lineCap = 'butt';
    var px = -s, py = c, bx = tx - c * 3, byy = ty - s * 3;
    ctx.beginPath(); ctx.moveTo(bx + px * 2, byy + py * 2); ctx.lineTo(bx + px * 10 + c * 5, byy + py * 10 + s * 5); ctx.lineTo(bx + px * 10 - c * 7, byy + py * 10 - s * 7); ctx.lineTo(bx - c * 2, byy - s * 2); ctx.closePath();
    ctx.fillStyle = '#d6dde2'; ctx.fill(); ctx.strokeStyle = '#4f5a64'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  function drawSquirrelHero(p, h, x, by, fx, fy, away, r) {
    var o = weaponPose(p, h, 1.1, r + 10, 0);
    var axe = function () { drawSwoosh(p, h, x, by, o); drawHatchet(x, by, o.ang, r * 0.5, o.len); };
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
      ellipsePath(hx + ox, hy + oy + 3, 6, 4.5); ctx.fillStyle = h.light; ctx.fill(); // pucołowate policzki
      for (sd = -1; sd <= 1; sd += 2) { circle(hx + ox + sd * 4.2, hy + oy - 1.5, 2.8, '#141418'); circle(hx + ox + sd * 4.2 - 0.8, hy + oy - 2.5, 0.9, '#fff'); }
      circle(hx + ox, hy + oy + 1.2, 1.8, '#3a2412');
      ctx.fillStyle = '#fff'; ctx.fillRect(hx + ox - 1.5, hy + oy + 3.5, 3, 2.4);
    };
    if (away) { axe(); body(); head(); tail(); }
    else { tail(); body(); axe(); head(); }
  }
  function fireSplash(s, hitE) { // kula ognia wybucha i parzy wrogów obok
    burst(s.x, s.y, 14, '#ff8a1a', 170, 4);
    for (var j = 0; j < enemies.length; j++) {
      var e = enemies[j];
      if (e === hitE || e.dead || e.spawnT > 0) continue;
      var rr = s.splash + e.r;
      if (dist2(s.x, s.y, e.x, e.y) < rr * rr) damageEnemy(e, 1, s.x, s.y, 120, s.p);
    }
  }

  function drawHeroShot(s) {
    var a = Math.atan2(s.vy, s.vx), k;
    var fc = s.p && s.p.col ? s.p.col.main : '#fff';
    ctx.save(); ctx.translate(s.x, s.y);
    if (s.kind === 'fire') { // kula ognia z ognistym ogonem
      ctx.rotate(a);
      for (k = 4; k >= 1; k--) circle(-k * 5, Math.sin(time * 30 + k) * 1.5, 7 - k * 1.2, 'rgba(255,' + (90 + k * 25) + ',20,' + (0.55 - k * 0.1) + ')');
      circle(0, 0, 9, 'rgba(255,120,20,0.45)'); circle(0, 0, 6, '#ff9a1a'); circle(1, -1, 3.2, '#fff3a0');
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
    if (ch > 0 && kind !== 'bolt' && kind !== 'fire') {
      if (kind === 'arrow') { drawHyBow(x, by + 2, p.face, r - 3, ch, true); return; }
      var back = 3 + ch * 7; // ręka cofa się do rzutu
      drawHeroShot({ x: x - c * back - s * r * 0.7, y: by - r * 0.45 - s * back * 0.5 + c * r * 0.4, vx: c, vy: s, kind: kind, rot: kind === 'javelin' ? 0 : time * (kind === 'shuriken' ? 6 : 0) + p.face, p: p });
      return;
    }
    if (kind === 'fire') return; // Archibald czaruje kosturem: kula rośnie na jego końcu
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
    if (pr.kind === 'rock') { // kamień Guźca
      ellipsePath(pr.x, pr.y + 14, 8, 3); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
      circle(pr.x, pr.y, 9, '#7d7a72', '#3a3833', 2); circle(pr.x - 3, pr.y - 3, 3, '#a5a198');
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
  function renderWorld() {
    var i;
    drawRipples();
    drawSea();
    drawHazards();
    if (pools.length) drawPoolFx();
    if (castle && castle.gate.open) drawGateFloor();
    if (cart && waveState !== 'travel') drawRoadFinish(false);
    if (village && waveState !== 'travel') drawVillageGround();
    for (i = 0; i < marks.length; i++) {
      var mk = marks[i], k = 1 - mk.t / mk.max, rr = (isBossType(mk.type) ? 46 : 16) * (0.5 + k * 0.6);
      ctx.strokeStyle = 'rgba(255,60,60,' + (0.4 + 0.5 * Math.abs(Math.sin(time * 12))) + ')';
      ctx.lineWidth = 3;
      ellipsePath(mk.x, mk.y + 6, rr, rr * 0.45); ctx.stroke();
    }
    for (i = 0; i < enemies.length; i++) {
      var te = enemies[i];
      if (te.mode !== 'wind') continue;
      var pulse = Math.abs(Math.sin(time * 10));
      if (te.type === 'pelican' || te.type === 'archgull') { // pole cięcia halabardą / pchnięcia włócznią
        var tR = te.type === 'pelican' ? HALB_REACH : SPEAR_REACH + 40, tA = te.type === 'pelican' ? HALB_ARC : SPEAR_ARC;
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
    for (i = 0; i < allies.length; i++) list.push({ y: allies[i].down ? allies[i].y - 20 : allies[i].y, k: 8, o: allies[i] });
    for (i = 0; i < enemies.length; i++) {
      var le = enemies[i], ly = le.y + (le.fly ? 30 : 0); // latające są wyżej
      if (castle && !le.fly && castleBand(le)) ly = castle.y1 + 2; // na drabinie albo w bramie: przed murem
      list.push({ y: ly, k: 2, o: le });
    }
    for (i = 0; i < obstacles.length; i++) { var ob0 = obstacles[i]; if (ob0.cartOb) continue; list.push({ y: ob0.w ? ob0.y + ob0.h / 2 : ob0.y, k: 3, o: ob0 }); }
    for (i = 0; i < slows.length; i++) if (slows[i].kind === 'bush') list.push({ y: slows[i].y + slows[i].r * 0.2, k: 4, o: slows[i] });
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      var lo = list[i].o, kind = lo.kind;
      if (list[i].k === 0) drawPickup(lo);
      else if (list[i].k === 1) {
        var lift = lo.onCart && cart; // na wozie stoi wyżej
        if (lift) { ctx.save(); ctx.translate(0, -10); }
        drawPlayer(lo); if (lo.stoneT > 0) drawStone(lo);
        if (lo.carry) drawMouse(lo.x, lo.y - (lo.hero.top || 30) - 16, 1.1, true); // niesie myszkę
        if (lift) ctx.restore();
      }
      else if (list[i].k === 6) drawWagon(lo);
      else if (list[i].k === 7) drawHorse(lo);
      else if (list[i].k === 8) drawLegionary(lo);
      else if (list[i].k === 5) drawKing(lo);
      else if (list[i].k === 2) {
        if (castle && lo.climbing) { // wspinaczka: tyłem do nas, kołysze się na szczeblach
          var keepFace = lo.face;
          lo.face = -Math.PI / 2;
          ctx.save(); ctx.translate(Math.sin(lo.t * 9) * 2, 0);
          drawEnemy(lo);
          ctx.restore(); lo.face = keepFace;
        } else drawEnemy(lo);
      }
      else if (list[i].k === 4) drawBush(lo);
      else if (kind === 'tree' || kind === 'fruittree') drawTree(lo);
      else if (kind === 'rock') drawRock(lo);
      else if (kind === 'crate') drawCrate(lo);
      else if (kind === 'barrel') drawBarrel(lo);
      else if (kind === 'mast') drawMast(lo);
      else if (kind === 'molehill') drawMolehill(lo);
      else if (kind === 'willow') drawWillow(lo);
      else if (kind === 'mushroom') drawMushroom(lo);
      else if (kind === 'column') drawColumn(lo);
      else if (kind === 'chest') drawChest(lo);
      else if (kind === 'wall') drawWall(lo);
      else if (kind === 'gate') drawGate(lo);
      else if (kind === 'ladder') drawLadder(lo);
      else if (kind === 'flag') drawFlag(lo);
      else if (kind === 'pine') drawPine(lo);
      else if (kind === 'house') drawHouse(lo);
      else if (kind === 'whitetree') drawWhiteTree(lo);
      else if (kind === 'ruinwall') drawRuinWall(lo);
      else if (kind === 'tower') drawTower(lo);
      else drawBarricade(lo);
    }
    if (cart && waveState !== 'travel') { drawRoadFinish(true); drawCartHint(); }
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
        if (!p.down && p.hero.shot.inf) { circle(x + 140, 36, 6, '#ff9a1a', '#a34d00', 1.2); text('∞', x + 160, 37, 18, '#ffb040'); } // czary bez końca
        else if (!p.down) for (var am = 0; am < MAXAMMO; am++) drawAmmoIcon(x + 124 + am * 12, 36, am < p.ammo);
        if (p.down && Math.floor(time * 3) % 2 === 0) text('POMOCY!', x + 182, 39, 13, '#ff6b6b', 'right');
      } else {
        hint(['Gracz ' + (slot + 1) + ':', { b: 'x' }, 'dołącz'], x + 80, 28, 13, 'rgba(255,255,255,0.45)');
      }
    }
    text('FALA ' + wave, W - 18, 28, 22, '#fff', 'right');
    text(DIFF[diff].name, W - 18, 46, 11, DIFF[diff].col, 'right');
    if (king && waveState !== 'travel') {
      var kbw = 300, kbx = W / 2 - kbw / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(kbx - 3, 60, kbw + 6, 14);
      ctx.fillStyle = king.hurtT > 0 ? '#ffffff' : '#f7c948'; ctx.fillRect(kbx, 63, kbw * king.hp / king.maxhp, 8);
      text('KRÓL', W / 2, 67, 11, '#fff');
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
    if (allies.length && waveState !== 'travel') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 150, 60, 300, 15);
      text('LISI LEGION: ' + alliesUp() + ' / ' + allies.length + ' na nogach', W / 2, 67, 12, '#ffb36b');
    }
    if (village && waveState !== 'travel') {
      var inside = 0; for (var vh = 0; vh < village.houses.length; vh++) inside += village.houses[vh].mice;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(W / 2 - 230, 60, 460, 15);
      text('MYSZKI: uratowane ' + village.saved + ' z ' + village.total + '   w domach: ' + inside + (village.lost ? '   uciekły: ' + village.lost : ''), W / 2, 67, 12, '#fff');
    }
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (!isBossType(e.type)) continue;
      var bw = 420, bx = W / 2 - bw / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx - 3, 60, bw + 6, 14);
      ctx.fillStyle = e.type === 'archgull' ? '#2f8fe0' : (e.type === 'basilisk' ? '#4caf50' : (e.type === 'warthog' ? '#b07a3a' : '#e53935')); ctx.fillRect(bx, 63, bw * Math.max(0, e.hp) / e.maxhp, 8);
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
    text('Witek, Leon, Jeleń, Rzekotka i Łatka bronią Jeleniowa przed hienami i mewami!', W / 2, 118, 18, '#dfe');
    text('Trudność: ' + DIFF[diff].name + '   (L2 / R2)', W / 2, 140, 14, DIFF[diff].col);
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
      if (Math.floor(time * 2.5) % 3 !== 0) hint(touchOn ? ['START w rogu albo', { b: 'tri' }, '— gramy!'] : [{ b: 'OPTIONS' }, 'albo', { b: 'tri' }, '— START!'], W / 2, 402, 22, '#ffe066');
    } else {
      text(touchOn ? 'Dotknij X, aby dołączyć (pady też działają)' : 'Każdy gracz naciska X na swoim padzie', W / 2, 385, 20, '#fff');
    }
    hint(['Gałka: ruch', '  ', { b: 'x' }, 'atak', '  ', { b: 'sq' }, 'obrót', '  ', { b: 'tri' }, '/', { b: 'L1' }, 'strzał', '  ', { b: 'o' }, '/', { b: 'R1' }, 'unik', '  ', 'prawa gałka: celowanie'], W / 2, 430, 14, '#e8f0e8');
    var LN = net.links.l;
    if (LN.on && LN.ws && LN.urls.length) hint(['Telefon lub komputer w tej samej sieci wifi: ' + LN.urls[0]], W / 2, 455, 16, '#ffe066');
    else if (LN.on) hint(['Łączenie z serwerem gry…'], W / 2, 455, 15, '#fc6');
    else hint(['Powalonego kolegę podnosisz, stojąc obok niego.'], W / 2, 455, 15, '#cfe');
    renderInetLine(476);
    var np = countPads(), nn = netCount();
    hint(['Wykryte pady: ' + np + ((LN.on || net.links.i.on) ? ', przez sieć: ' + nn : ''), '   ', { b: 'L1' }, '+', { b: 'R1' }, 'test pada'], W / 2, 498, 14, (np || nn) ? '#9f9' : '#f99');
    text('Klawiatura: WASD ruch, lewy klik / J atak, prawy klik / I strzał, Shift unik, spacja obrót, Enter start  |  strzałki + num. 1/2/5/3', W / 2, 522, 12, 'rgba(255,255,255,0.5)');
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
    renderInetLine(H / 2 + 125);
  }

  // Gra przez internet: kod i link dla kolegów albo podpowiedź, jak ją włączyć
  function renderInetLine(y) {
    var L = net.links.i;
    if (L.err && !L.on) { hint([L.err], W / 2, y, 14, '#f99'); return; }
    if (!relayBase()) return;
    if (!L.on) { hint([{ b: 'L3' }, '/ G — gra przez internet z kolegami'], W / 2, y, 14, '#cfe'); return; }
    if (netOpen(L)) hint(['Przez internet: ' + inetLink() + '   (kod ' + net.room + ', gracze: ' + netCount('i') + ')', '  ', { b: 'L3' }, '/ G wyłącz'], W / 2, y, 15, '#ffe066');
    else hint([L.err || 'Łączenie z przekaźnikiem…', '  ', { b: 'L3' }, '/ G wyłącz'], W / 2, y, 14, '#fc6');
  }

  function renderGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.7, overTimer) + ')'; ctx.fillRect(0, 0, W, H);
    text(castleLost ? 'ZAMEK ZDOBYTY!' : (kingLost ? 'KRÓL POKONANY!' : (cartLost === 'late' ? 'NIE ZDĄŻYLIŚCIE!' : (cartLost ? 'WÓZ ROZBITY!' : (villageLost ? 'POŻAR WYGRAŁ...' : 'KONIEC GRY')))), W / 2, 140, 56, '#ff6b6b');
    if (castleLost) text('Wrogowie zabrali flagę zza murów.', W / 2, 168, 18, '#ffd0d0');
    else if (cartLost) text(cartLost === 'late' ? 'Czas minął, zanim wóz dojechał do Zagórza.' : 'Świnie rozbiły wóz. Następnym razem brońcie koni!', W / 2, 168, 18, '#ffd0d0');
    else if (villageLost) text('Za mało myszek udało się wynieść z płonących domów.', W / 2, 168, 18, '#ffd0d0');
    else if (kingLost) text('Potwory dopadły króla. Następnym razem trzymajcie się blisko niego!', W / 2, 168, 18, '#ffd0d0');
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
    if (inGame && cart) { var boff = Math.round(cart.dist) % W; ctx.drawImage(bg, -boff, 0); ctx.drawImage(bg, W - boff, 0); } // jedzie droga z lasem
    else ctx.drawImage(inGame ? bg : lobbyBg, 0, 0);
    if (inGame) { renderWorld(); if (land.dark && waveState !== 'travel') renderDark(); }
    ctx.restore();
    if (inGame) { renderHUD(); renderBanner(); }
    if (inGame && waveState === 'travel') {
      var tt = travelT, to = travelOutT, fade;
      if (!travelGo) { if (tt >= 0.5) renderTravel(); fade = tt < 0.5 ? tt / 0.5 : 1 - (tt - 0.5) / 0.3; }
      else { if (to < 0.3) renderTravel(); fade = to < 0.3 ? to / 0.3 : 1 - (to - 0.3) / 0.5; }
      fade = clamp(fade, 0, 1);
      if (fade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fade + ')'; ctx.fillRect(0, 0, W, H); }
    }
    if (state === 'lobby') renderLobby();
    else if (state === 'test') renderTest();
    else if (state === 'pause') renderPause();
    else if (state === 'gameover') renderGameOver();
    renderDiffToast();
    drawTouch();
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
    if (banner.t > 0) banner.t -= dt;
    try {
      pollInput();
      if (diffToast > 0) diffToast -= dt;
      eachSource(function (s) { if (pressed(s, 'r2')) changeDiff(1); else if (pressed(s, 'l2')) changeDiff(-1); });
      if (state === 'lobby') updateLobby();
      else if (state === 'test') updateTest();
      else if (state === 'play') updatePlay(dt);
      else if (state === 'pause') updatePause();
      else if (state === 'gameover') updateGameOver(dt);
      musicSetTrack(state === 'play' || state === 'pause' ? (isBoss(wave) && waveState !== 'travel' ? 'boss' : 'battle') : 'menu');
      musicUpdate();
      render();
      netTick(dt);
    } catch (err) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#400'; ctx.fillRect(0, H - 30, W, 30);
      ctx.fillStyle = '#fff'; ctx.font = '12px ' + FONT; ctx.textAlign = 'left';
      ctx.fillText('Błąd: ' + (err && err.message ? err.message : err), 10, H - 12);
    }
  }
  raf(frame);
})();
