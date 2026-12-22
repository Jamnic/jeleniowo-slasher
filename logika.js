/*
 * Jeleniowo Slash — logika gry: bohaterowie, wrogowie, fale, krainy, zderzenia.
 * Ten plik nie używa przeglądarki (żadnego canvas, window, document, dźwięku ani localStorage),
 * więc może działać także bez niej: w testach albo kiedyś na serwerze. Wszystko, co widać i słychać,
 * logika tylko zgłasza przez FX (dźwięki, cząsteczki, napisy, wstrząsy, tło krainy) — obsługuje to game.js.
 * Sterowanie przychodzi w `sources` (game.js wypełnia je z padów, klawiatury, dotyku i sieci).
 *
 * ES5, jak cała gra. Zmienne są globalne: game.js (ładowany po tym pliku) z nich korzysta.
 */
'use strict';

// ---------------------------------------------------------------------------
// Ustawienia
// ---------------------------------------------------------------------------
var W = 960, H = 540;

var ARENA = { x0: 34, y0: 80, x1: W - 34, y1: H - 22 };
var MAXHP = 5;
var MAXAMMO = 5, AMMO_PICK = 3; // strzały/rzuty bohatera; kołczan od hien-strzelców daje +3
var SP_TIME = 0.45, SP_CD = 3.0, SP_REACH = 72;
var DASH_TIME = 0.16, DASH_CD = 0.7, DASH_SPEED = 520;
var REVIVE_TIME = 1.5;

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
  warthog:  { hp: 40, speed: 50,  r: 40, mass: 16,  dmg: 2, score: 800, col: '#8c7c6a', contact: true, name: 'GUZIEC DWA KŁY' }, // boss: maczuga i kamienie
  // Pustynia (Pustynne Piaski, Oaza, Kamienny Wąwóz)
  gecko:    { hp: 1,  speed: 135, r: 10, mass: 0.6, dmg: 1, score: 12,  col: '#8ccf4a', contact: true, ai: 'grey' },     // gekon: stado, rzuca siatką, potem gryzie
  snake:    { hp: 4,  speed: 72,  r: 14, mass: 1.1, dmg: 1, score: 25,  col: '#d9a520', contact: false, ai: 'blue' },    // wąż w złotej zbroi: szabla i tarcza
  snakebow: { hp: 3,  speed: 70,  r: 13, mass: 1,   dmg: 1, score: 25,  col: '#c99a1e', contact: false, ai: 'yellow' },  // wąż-łucznik: strzela zza murków
  croc:     { hp: 14, speed: 50,  r: 20, mass: 3.2, dmg: 2, score: 80,  col: '#4f7a3a', contact: false, ai: 'pelican' }, // krokodyl z partyzaną: tnie daleko
  catapult: { hp: 10, speed: 30,  r: 22, mass: 8,   dmg: 1, score: 60,  col: '#6f9a52', contact: false }               // żółw z katapultą: kamienie z daleka
};
function isBossType(t) { return t === 'boss' || t === 'archgull' || t === 'basilisk' || t === 'warthog'; }
function aiOf(e) { var d = ETYPES[e.type]; return (d && d.ai) || e.type; } // świnie walczą jak hieny
// Co 4. fala jest wielka bitwa, po kolei: Sęp Czarnoksiężnik, Arcymewa, obrona zamku, Bazyliszek, Guziec Dwa Kły
function bossTypeFor(w) { return ['warthog', 'boss', 'archgull', 'castle', 'basilisk'][Math.floor(w / 4) % 5]; }
function isCastle(w) { return isBoss(w) && bossTypeFor(w) === 'castle'; }
var BOSS_NAMES = { boss: 'Sęp Czarnoksiężnik', archgull: 'Arcymewa', castle: 'Obrona Zamku', basilisk: 'Bazyliszek', warthog: 'Guziec Dwa Kły' };
var WATER_SLOW = 0.35, BUSH_SLOW = 0.55, RUBBLE_SLOW = 0.6; // spowolnienie w rzece, krzakach i na kamieniach
var DUNE_SLOW = 0.6, NET_SLOW = 0.4, NET_TIME = 2.2; // wydmy na pustyni; siatka gekona spowalnia na chwilę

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

// ---------------------------------------------------------------------------
// Efekty: logika gry ich nie pokazuje, tylko je zgłasza. Przeglądarka (game.js) podstawia pod FX
// prawdziwe dźwięki, cząsteczki i napisy; gospodarz gry przez internet wysyła je też gościom.
// Dzięki temu logika działa bez przeglądarki (np. w testach albo kiedyś na serwerze).
// ---------------------------------------------------------------------------
function fxNoop() {}
var FX = { land: fxNoop, snd: fxNoop, burst: fxNoop, particle: fxNoop, text: fxNoop, shake: fxNoop, scroll: fxNoop, clear: fxNoop, tick: fxNoop, save: fxNoop };
// Nazwy dźwięków: muszą się zgadzać z SOUND w game.js (sprawdza to test)
var SND_NAMES = [
  'swing', 'spin', 'dash', 'hit', 'kill', 'hurt', 'coin', 'heart', 'join', 'down',
  'revive', 'wave', 'clear', 'block', 'enemySwing', 'slam', 'select', 'bow', 'wood', 'shoot',
  'empty', 'ammo', 'toss', 'magic', 'splash', 'screech', 'surf', 'spell', 'roar', 'over',
  'fireShot', 'neigh', 'creak', 'pickMouse', 'rescue', 'buzz', 'grunt', 'gaze', 'ping', 'drip'
];
var SND = makeSnd(SND_NAMES); // SND.swing() itd. — dźwięk zgłoszony przez logikę
function makeSnd(list) {
  var o = {};
  for (var i = 0; i < list.length; i++) o[list[i]] = sndFn(list[i]);
  return o;
  function sndFn(n) { return function () { FX.snd(n); }; }
}
function burst(x, y, n, col, spd, size) { FX.burst(x, y, n, col, spd, size); }
function addParticle(q) { FX.particle(q); } // q: {x, y, vx, vy, life, max, col, size}
function addText(x, y, text, col, size) { FX.text(x, y, text, col, size); }
function fxShake(n) { FX.shake(n); }
function saveSetting(k, v) { FX.save(k, v); }
var BTN_KEYS = ['atk', 'sp', 'dash', 'opt', 'tri', 'shot', 'test', 'left', 'right', 'any', 'l2', 'r2', 'inet'];
var sources = {};
var NULL_SRC = { mx: 0, my: 0, ax: 0, ay: 0, connected: false, prev: {} };
function getSource(id, isPad) {
  var s = sources[id];
  if (!s) {
    s = sources[id] = { id: id, isPad: isPad, prev: {}, mx: 0, my: 0, ax: 0, ay: 0, connected: true };
    for (var i = 0; i < BTN_KEYS.length; i++) s[BTN_KEYS[i]] = false;
  }
  return s;
}
// Odczyt sterowania w każdej klatce: inputBegin, potem każde źródło ustawia przyciski i seen = true, potem inputEnd.
// Źródło, którego nikt nie odczytał (pad odłączony), przestaje być connected.
function inputBegin() {
  for (var k in sources) {
    if (!sources.hasOwnProperty(k)) continue;
    var s = sources[k];
    for (var i = 0; i < BTN_KEYS.length; i++) s.prev[BTN_KEYS[i]] = s[BTN_KEYS[i]];
    s.seen = false;
  }
}
function inputEnd() { for (var k in sources) if (sources.hasOwnProperty(k)) sources[k].connected = sources[k].seen; }

// Jeden krok gry o dt sekund (sterowanie już odczytane do sources)
function gameStep(dt) {
  if (banner.t > 0) banner.t -= dt;
  if (diffToast > 0) diffToast -= dt;
  eachSource(function (s) { if (pressed(s, 'r2')) changeDiff(1); else if (pressed(s, 'l2')) changeDiff(-1); });
  if (state === 'lobby') updateLobby();
  else if (state === 'test') updateTest();
  else if (state === 'play') updatePlay(dt);
  else if (state === 'pause') updatePause();
  else if (state === 'gameover') updateGameOver(dt);
}

function pressed(s, k) { return !!(s && s.connected && s[k] && !s.prev[k]); }
function eachSource(fn) { for (var k in sources) if (sources.hasOwnProperty(k) && sources[k].connected) fn(sources[k]); }

// ---------------------------------------------------------------------------
// Stan gry
// ---------------------------------------------------------------------------
var state = 'lobby'; // lobby | test | play | pause | gameover
var players = [];
var enemies = [], projectiles = [], pickups = [], marks = [];
var nextId = 1; // numery wrogów i legionistów (gość gry przez internet płynnie ich przesuwa)
var hazards = []; // gejzery Arcymewy: najpierw ostrzeżenie, potem wybuch wody
var wave = 0, waveState = '', waveTimer = 0, spawnQueue = [], spawnTimer = 0;
var banner = { text: '', sub: '', t: 0 };
var swingCounter = 0, overTimer = 0;
var best = 0;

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
  saveSetting('jeleniowo_diff', String(diff));
  for (i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    e.maxhp = Math.max(1, Math.round(e.maxhp * n.hp / o.hp));
    e.hp = clamp(Math.round(e.hp * n.hp / o.hp), 1, e.maxhp);
    e.speed *= n.spd / o.spd;
  }
  if (state === 'play' && spawnQueue.length) spawnQueue = scaleQueue(spawnQueue, n.n / o.n);
  SND.select();
}
function showBanner(text, sub, tip) { banner.text = text; banner.sub = sub || ''; banner.tip = tip || ''; banner.t = 2.6; }

function startGame() {
  enemies = []; projectiles = []; pickups = []; marks = []; heroShots = []; hazards = []; FX.clear();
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
// Na pustyni: gekony z siatkami, węże w złotych zbrojach (szabla i tarcza albo łuk), krokodyle z partyzanami
var DESERT_OF = { grey: 'gecko', blue: 'snake', yellow: 'snakebow', red: 'croc' };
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
  if (L.battle) count = (16 + n + np * 4) * 2; // bitwa: bardzo dużo wrogów
  if (L.calm) count = Math.ceil(count * 0.7); // Złota Dolina: spokojniej
  for (i = 0; i < count; i++) {
    var pool = [['blue', 3], ['grey', 2]];
    if (n >= 2) pool.push(['yellow', L.shooters ? 4 : 1.5]); // w wąwozie dużo strzelców
    if (n >= 4) pool.push(['red', 0.6 + n * 0.05]);
    var t = pickWeighted(pool);
    if (L.pigs) { var pg = randomPig(); q.push(pg); if (pg === 'pig') q.push('pig'); continue; } // świnie chodzą parami
    if (L.desert) { for (k = 0; k < (t === 'grey' ? 3 : 1); k++) q.push(DESERT_OF[t]); continue; } // gekony w stadach
    var gulls = !!L.gulls;
    if (n > 8 && Math.random() < 0.25) gulls = !gulls; // od drugiej wyprawy hieny i mewy trochę się mieszają
    var pack = t === 'grey' ? (n >= 3 ? 3 : 2) : 1; // szare chodzą (i latają) stadami
    var bugs = !gulls && INSECT_OF[t] && (L.bugs || (n > 16 && Math.random() < 0.2));
    for (k = 0; k < pack; k++) q.push(gulls ? GULL_OF[t] : (bugs ? INSECT_OF[t] : t));
  }
  var nc = L.catapults ? L.catapults + Math.floor(np / 2) : 0; // katapulty z żółwiami: rozłożone na całą falę
  for (i = 0; i < nc; i++) q.splice(Math.floor(q.length * (i + 0.5) / nc), 0, 'catapult');
  return q;
}

function makeEnemy(type, x, y) {
  var d = ETYPES[type];
  var hp = Math.ceil(d.hp * (1 + (wave - 1) * 0.07));
  if (isBossType(type)) hp = 30 + players.length * 15 + wave * 3;
  hp = Math.max(1, Math.round(hp * DIFF[diff].hp));
  var en = {
    id: nextId++, type: type, x: x, y: y, r: d.r, hp: hp, maxhp: hp, mass: d.mass, dmg: d.dmg, score: d.score,
    speed: d.speed * (1 + Math.min(0.4, (wave - 1) * 0.02)) * DIFF[diff].spd,
    kx: 0, ky: 0, flash: 0, t: rand(0, 10), cd: rand(1, 3), mode: 'walk', modeT: 0, cx: 0, cy: 0,
    hits: {}, spawnT: 0.3, atkN: 0, dead: false, contact: d.contact, face: rand(0, Math.PI * 2),
    hasSpear: (d.ai || type) === 'grey', cover: null, blockT: 0, slideDir: 1, fly: !!d.fly, diveHit: [], orbit: Math.random() < 0.5 ? -1 : 1
  };
  if (type === 'yellow' || type === 'xbow' || type === 'snakebow') en.cover = pickCover();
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
  fxShake(6);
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
  p.netT = Math.max(0, (p.netT || 0) - dt);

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
    addParticle({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.col.light, size: 6 });
  } else {
    var sp = p.hero.speed * (p.atkT > 0 ? 0.6 : 1) * (p.spT > 0 ? 0.75 : 1) * (p.stoneT > 0 ? 0.25 : 1) * (p.netT > 0 ? NET_SLOW : 1) * slow;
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
  var infAmmo = p.hero.shot.inf || (cart && p.onCart); // na wozie strzały się nie kończą
  if (inp.shot && (p.ammo > 0 || infAmmo) && p.shotCd <= 0 && p.spT <= 0 && p.dashT <= 0) {
    if (!aiming) autoAim(p, 420, 0.6);
    p.shotCd = p.hero.shot.cd; p.shotT = 0.25;
    if (!infAmmo) p.ammo--;
    heroShoot(p);
    if (p.hero.shot.kind === 'fire') SND.fireShot(); else SND.toss();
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
  if (ter === 'fire') { // płomień parzy i odpycha
    var fz = fireAt(p.x, p.y);
    if (fz && p.inv <= 0 && p.dashT <= 0) { addText(p.x, p.y - 34, 'PARZY!', '#ffb050', 15); hurtPlayer(p, 1, fz.x, fz.y); }
  }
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
  var stone = bb.kind === 'stonewall', bcol = stone ? '#a89a86' : '#a3703c';
  burst(x, y, 6, bcol, 120);
  if (stone) SND.block(); else SND.wood();
  if (bb.hp <= 0) {
    burst(bb.x, bb.y, 24, bcol, 200, 5);
    obstacles.splice(idx, 1);
    if (p) { p.score += 15; addText(bb.x, bb.y - 20, '+15', p.col.light); }
    fxShake(4);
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
  // wąż w złotej zbroi zasłania się tarczą przed ciosami z przodu (ale nie w trakcie własnego cięcia)
  if (e.type === 'snake' && e.mode !== 'strike' && p && Math.abs(angDiff(Math.atan2(fy - e.y, fx - e.x), e.face)) < 1.1 && Math.random() < SHIELD_SNAKE) {
    var ba = Math.atan2(e.y - fy, e.x - fx);
    e.kx += Math.cos(ba) * kb * 0.4 / e.mass; e.ky += Math.sin(ba) * kb * 0.4 / e.mass;
    e.blockFx = 0.25; burst((e.x + fx) / 2, (e.y + fy) / 2, 6, '#ffe58a', 130); addText(e.x, e.y - e.r - 14, 'BLOK', '#ffe066', 13); SND.block();
    return;
  }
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
  fxShake(bossy ? 14 : 3);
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
    if (e.type === 'yellow' || e.type === 'xbow' || e.type === 'dragonfly' || e.type === 'snakebow' || ((e.type === 'grey' || e.type === 'pig' || e.type === 'gull' || e.type === 'mosquito' || e.type === 'gecko') && Math.random() < 0.35)) dropPickup(e.x, e.y, 'ammo');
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
var HALB_REACH = 98, HALB_ARC = 2.3; // cięcie halabardą pelikana (i partyzaną krokodyla): zasięg i szerokość
var CLAW_REACH = 40; // Sęp z bliska: uderzenie skrzydłami dookoła
var SHIELD_SNAKE = 0.55; // jak często tarcza węża zatrzymuje cios z przodu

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
  fxShake(8);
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
    fxShake(10);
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
  fxShake(5);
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
  fxShake(5);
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
    fxShake(4);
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
    if (c.neighT <= 0) { c.neighT = 1.2; SND.neigh(); }
  }
  burst(part.x, part.y - 10, 8, part.horseRef ? '#c08050' : '#9b6b3a', 150);
  addText(part.x, part.y - 44, '-' + d, '#ff5050', 18);
  SND.wood(); fxShake(4);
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
  if (go && !c.rolling) { SND.wood(); SND.creak(); } // wóz rusza, koła skrzypią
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
  FX.scroll(dx); // cząsteczki i napisy jadą razem z lasem
  for (i = 0; i < hazards.length; i++) hazards[i].x -= dx;
  for (i = pickups.length - 1; i >= 0; i--) { pickups[i].x -= dx; if (pickups[i].x < X0 + 14) pickups.splice(i, 1); }
  for (i = 0; i < obstacles.length; i++) if (obstacles[i].scroll) { obstacles[i].x -= dx; recycle(obstacles[i]); }
  for (i = 0; i < slows.length; i++) if (slows[i].scroll) { slows[i].x -= dx; recycle(slows[i]); }
}
function randomPig() {
  return pickWeighted([['pig', 3], ['boar', 2.4], ['spearpig', 1.6], ['tusker', 0.25 + Math.min(wave, 40) * 0.01]]);
}

// --- Bitwa!: Lisi Legion (lisy jak rzymscy legioniści) walczy razem z bohaterami przeciw świniom
var allies = [], ALLY_HP = 10;
function makeLegionary(x, y) {
  return { id: nextId++, ally: true, npc: true, x: x, y: y, hx: x, hy: y, r: 14, hp: ALLY_HP, maxhp: ALLY_HP, inv: 0.5, dashT: 0, spT: 0, down: false,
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
    if (Math.random() < dt * (4 + 10 * h.burnT / h.maxT)) // dym i iskry
      addParticle({ x: h.x + rand(-h.w * 0.4, h.w * 0.4), y: h.y - h.h / 2 - 40 - rand(0, 20), vx: rand(-10, 10), vy: -rand(30, 60), life: 1.2, max: 1.2, col: Math.random() < 0.6 ? 'rgba(70,70,70,0.6)' : 'rgba(255,150,40,0.85)', size: rand(4, 8) });
    if (h.burnT >= h.maxT) { // dom się zawalił; myszki, które w nim zostały, uciekły do lasu
      h.gone = true;
      if (h.mice > 0) { v.lost += h.mice; addText(h.x, h.y - 70, h.mice === 1 ? 'Myszka uciekła do lasu!' : h.mice + ' myszki uciekły do lasu!', '#ffb0b0', 15); }
      h.mice = 0; burst(h.x, h.y - 20, 30, '#3a3a3a', 220, 6); fxShake(6); SND.slam();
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
      if (dist2(p.x, p.y, v.ground[j].x, v.ground[j].y) < 28 * 28) { v.ground.splice(j, 1); p.carry = true; SND.pickMouse(); break; }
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
        SND.rescue();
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

// --- Guziec Dwa Kły (boss w Ruinach Zamku): olbrzymia maczuga, uderzenie w ziemię i rzut kamieniami
var WH_REACH = 122, WH_ARC = 2.6, WH_SMASH_OFF = 58, WH_SMASH_R = 72;

var CASTLE_STORM = { grey: 1, blue: 1, red: 1, flamingo: 1, pelican: 1 }; // strzelcy i mewy walczą zwykle
function updateEnemy(e, dt) {
  e.t += dt;
  e.flash -= dt;
  if (e.blockFx > 0) e.blockFx -= dt; // tarcza węża po bloku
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
            shoot(e.x + Math.cos(e.face) * e.r, e.y + Math.sin(e.face) * e.r, Math.cos(e.face), Math.sin(e.face), 200, e.type === 'gecko' ? 'net' : 'spear', 1);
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

      case 'catapult': // żółw z katapultą: trzyma się z daleka, nakręca ramię i ciska kamieniem w miejsce bohatera
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 2);
          if (d > 380) { mvx = ux * e.speed; mvy = uy * e.speed; }
          else if (d < 230) { mvx = -ux * e.speed; mvy = -uy * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0 && d < 600 && !tgt.fake) { e.mode = 'wind'; e.modeT = 1.2; }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 3);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            var lx = clamp(tgt.x + (tgt.kx || 0) * 0.1, ARENA.x0 + 20, ARENA.x1 - 20), ly = clamp(tgt.y, ARENA.y0 + 20, ARENA.y1 - 20);
            hazards.push({ kind: 'boulder', x: lx, y: ly, r: 34, t: 1.25, max: 1.25, done: false, sx: e.x + Math.cos(e.face) * 10, sy: e.y - 26 });
            SND.toss(); SND.wood();
            e.mode = 'throw'; e.modeT = 0.5;
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; e.cd = rand(2.6, 3.8); }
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
          if (e.cd <= 0 && d < (mq ? 150 : 250)) { e.mode = 'wind'; e.modeT = mq ? 0.45 : 0.65; if (mq) SND.buzz(); else SND.screech(); }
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
          if (Math.random() < dt * 30) addParticle({ x: e.x + Math.cos(e.face) * e.r, y: e.y - 18 + Math.sin(e.face) * e.r, vx: rand(-20, 20), vy: -30, life: 0.3, max: 0.3, col: '#ffb020', size: 3 });
          if (e.modeT <= 0) {
            var nf = wave >= 14 ? 3 : 1;
            for (var fk = 0; fk < nf; fk++) {
              var fa = e.face + (fk - (nf - 1) / 2) * 0.28;
              shoot(e.x + Math.cos(fa) * e.r, e.y + Math.sin(fa) * e.r, Math.cos(fa), Math.sin(fa), 250, 'fire', 1);
            }
            SND.grunt();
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
            if (e.atk === 'gaze') SND.gaze(); else SND.roar();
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
              fxShake(5);
              SND.ping();
            } else if (e.atk === 'tail') { // ogon zmiata wszystko dookoła
              for (bi = 0; bi < players.length; bi++) {
                var tp2 = players[bi], trr = e.r + 70 + tp2.r;
                if (!tp2.down && dist2(e.x, e.y, tp2.x, tp2.y) < trr * trr) hurtPlayer(tp2, e.dmg, e.x, e.y);
              }
              burst(e.x, e.y + e.r * 0.5, 24, '#7a9a5a', 260, 5);
              fxShake(9);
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
          if (e.modeT <= 0) { e.mode = 'strike'; e.modeT = 0.3; enemyStrike(e, HALB_REACH, HALB_ARC); SND.enemySwing(); SND.slam(); fxShake(4); }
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
          if (Math.random() < dt * 40) addParticle({ x: acx + rand(-12, 12), y: acy + rand(-12, 12), vx: 0, vy: -40, life: 0.4, max: 0.4, col: '#9fdcff', size: 4 });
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
            if (e.atk === 'sweep') { e.mode = 'strike'; e.modeT = 0.3; enemyStrike(e, WH_REACH, WH_ARC); fxShake(6); SND.slam(); }
            else if (e.atk === 'smash') {
              e.mode = 'strike'; e.modeT = 0.5;
              var smx = e.x + Math.cos(e.face) * WH_SMASH_OFF, smy = e.y + Math.sin(e.face) * WH_SMASH_OFF;
              for (var wi = 0; wi < players.length; wi++) {
                var wp = players[wi], wrr = WH_SMASH_R + wp.r;
                if (!wp.down && dist2(wp.x, wp.y, smx, smy) < wrr * wrr) hurtPlayer(wp, 2, smx, smy);
              }
              burst(smx, smy, 30, '#8a7a60', 260, 5); fxShake(14); SND.slam();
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

      case 'boss': // Sęp Czarnoksiężnik: czary z kryształu, przywołuje hieny, nurkuje w locie; z bliska bije skrzydłami i szponami
        e.clawCd = (e.clawCd || 0) - dt;
        if (e.mode === 'walk' && e.clawCd <= 0 && d < e.r + tgt.r + 36 && !tgt.nav) { e.mode = 'claw'; e.modeT = 0.45; e.clawCd = 1.5; }
        if (e.mode === 'claw') { // skrzydła w górę (ostrzeżenie), potem uderzenie dookoła
          e.modeT -= dt;
          if (e.modeT <= 0) {
            for (var ci = 0; ci < players.length; ci++) {
              var cp = players[ci], crr = e.r + cp.r + CLAW_REACH;
              if (!cp.down && dist2(cp.x, cp.y, e.x, e.y) < crr * crr) hurtPlayer(cp, 1, e.x, e.y);
            }
            burst(e.x, e.y, 18, '#3b2a22', 260, 5); fxShake(6); SND.slam(); SND.enemySwing();
            e.mode = 'clawEnd'; e.modeT = 0.3;
          }
          break;
        }
        if (e.mode === 'clawEnd') { e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'walk'; e.cd = Math.max(e.cd, 0.4); } break; }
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
          if (Math.random() < dt * 40) addParticle({ x: ccx + rand(-14, 14), y: ccy + rand(-14, 14), vx: 0, vy: -30, life: 0.4, max: 0.4, col: '#ff5a5a', size: 4 });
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
          if (Math.random() < dt * 25) addParticle({ x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, 0), vx: rand(-30, 30), vy: 40, life: 0.6, max: 0.6, col: '#3b2a22', size: 5 });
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
    e.fireCd = (e.fireCd || 0) - dt;
    if (eter === 'fire' && e.fireCd <= 0 && !isBossType(e.type)) { // płomień parzy też wrogów
      var efz = fireAt(e.x, e.y); e.fireCd = 0.8;
      if (efz) damageEnemy(e, 1, efz.x, efz.y, 220, null);
    }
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
  });
}

function updateGameOver(dt) {
  overTimer += dt;
  FX.tick(dt);
  if (overTimer < 1.2) return;
  eachSource(function (s) {
    if (state !== 'gameover') return;
    if (pressed(s, 'atk')) startGame();
    else if (pressed(s, 'opt') || pressed(s, 'tri')) state = 'lobby';
  });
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
        pickups = []; projectiles = []; marks = []; heroShots = []; hazards = []; FX.clear();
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
          else if (pr.kind === 'net') { // siatka gekona nie rani, tylko spowalnia
            if (!pl.npc) { pl.netT = NET_TIME; addText(pl.x, pl.y - 34, 'SIATKA!', '#e8d9a0', 15); SND.toss(); }
          }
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
      if (hz.kind === 'boulder') { burst(hz.x, hz.y, 24, '#b9a07a', 240, 5); burst(hz.x, hz.y, 8, '#6e6a62', 160, 6); fxShake(6); SND.slam(); }
      else if (drop) { burst(hz.x, hz.y, 10, '#d8f2ff', 160, 4); if (Math.random() < 0.4) SND.drip(); }
      else {
        burst(hz.x, hz.y, 22, '#d8f2ff', 230, 5); burst(hz.x, hz.y, 10, '#3d86c8', 150, 4);
        fxShake(4);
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

  FX.tick(dt);

  // Fale
  if (waveState === 'intro') {
    waveTimer -= dt;
    if (waveTimer <= 0) waveState = 'fight';
  } else if (waveState === 'fight') {
    spawnTimer -= dt;
    var cap = (allies.length ? 32 : 10) + players.length * 3;
    var endless = (cart && !cart.done) || (village && !village.done); // wrogowie nadchodzą, dopóki trwa zadanie
    if (endless && spawnQueue.length < 1) spawnQueue.push(randomPig());
    if ((cart && cart.done) || (village && village.done)) spawnQueue.length = 0;
    if (spawnQueue.length && spawnTimer <= 0 && enemies.length + marks.length < cap) {
      spawnFromQueue();
      spawnTimer = endless ? Math.max(0.8, 1.7 - wave * 0.03) / DIFF[diff].n : (allies.length ? 0.28 : Math.max(0.3, 1.0 - wave * 0.04));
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
    if (wave > best) { best = wave; saveSetting('jeleniowo_best', String(best)); }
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
// -5 = Pustynne Piaski, -6 = Oaza, -7 = Kamienny Wąwóz
var ROUTE = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, -2, -1, 8, 9, 2, -1, 3, -3, -4, -1, -5, -6, -7, -5];
var ROAD_LAND = { name: 'Droga na Zagórzu', ground: [70, 116, 50], road: true, pigs: true, icon: 'road', tip: 'Wsiadajcie na wóz! Jedzie tylko, gdy ktoś na nim stoi.' };
var BATTLE_LAND = { name: 'Pole Bitwy', ground: [112, 150, 72], battle: true, pigs: true, bushes: 2, rocks: 2, deco: 'battle', icon: 'battle', tip: 'Pomóżcie Lisiemu Legionowi! Podnoście rannych legionistów.' };
// Białe Drzewo: noc, płonące domy i płomienie na łące (parzą — trzeba je omijać, świecą w ciemności)
var VILLAGE_LAND = { name: 'Białe Drzewo', ground: [100, 158, 72], village: true, pigs: true, bushes: 2, dark: true, flames: 8, icon: 'village', tip: 'Noc i pożar! Omijajcie płomienie i wynoście myszki na łąkę!' };
// Guziec Dwa Kły czeka w ruinach starego zamku
var RUINCASTLE_LAND = { name: 'Ruiny Zamku', ground: [104, 132, 78], ruinCastle: true, pigs: true, rubble: 3, bushes: 3, icon: 'ruincastle', tip: 'Chowajcie się za murami przed kamieniami Guźca!' };
// Bazyliszek czeka w podziemnych ruinach, gdzie jest ciemno (światło dają tylko pochodnie bohaterów)
var RUINS_LAND = { name: 'Ruiny Bazyliszka', ground: [62, 58, 52], ruins: true, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Ciemno! Światło dają tylko wasze pochodnie.' };
// Pustynia: wydmy spowalniają, a wrogami są gekony, węże, krokodyle i żółwie z katapultami
var DESERT_LAND = { name: 'Pustynne Piaski', ground: [222, 190, 124], desert: true, dunes: 9, catapults: 1, rocks: 2, deco: 'desert', border: 'desert', icon: 'desert', tip: 'Wydmy spowalniają! Uważajcie na siatki gekonów i kamienie z katapult.' };
var OASIS_LAND = { name: 'Oaza', ground: [214, 186, 122], desert: true, oasis: true, palms: 11, catapults: 1, dunes: 3, deco: 'desert', border: 'desert', icon: 'oasis', tip: 'Jeziorko spowalnia — walczcie na piasku między palmami!' };
var CANYON_LAND = { name: 'Kamienny Wąwóz', ground: [176, 128, 90], desert: true, canyon: true, shooters: true, stonewalls: 6, rubble: 3, deco: 'canyon', border: 'canyon', icon: 'canyon', tip: 'Strzelcy chowają się za kamiennymi murkami — rozbijcie je!' };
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
  if (r === -5) return DESERT_LAND;
  if (r === -6) return OASIS_LAND;
  if (r === -7) return CANYON_LAND;
  return LANDS[r < 0 ? 0 : r];
}
var landNo = 1; // numer obecnej krainy (gość buduje u siebie tę samą: buildLand(landNo))
var obstacles = [], stream = null, land = LANDS[0], slows = [], sea = null, seaT = 0, castle = null, pools = [], islands = [];
var travelT = 0, travelBuilt = false, travelSel = 1, travelPos = 0, travelGo = false, travelWant = false, travelOutT = 0, travelDir = 0;
var TERRAIN_SLOW = { water: WATER_SLOW, bush: BUSH_SLOW, rubble: RUBBLE_SLOW, ladder: 0.5, poison: WATER_SLOW, swamp: 0.6, dune: DUNE_SLOW }; // na drabinie wspina się wolno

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
// Płomień (strefa 'fire' w slows) pod punktem albo null
function fireAt(x, y) {
  for (var i = 0; i < slows.length; i++) { var z = slows[i]; if (z.kind === 'fire' && dist2(x, y, z.x, z.y) < z.r * z.r) return z; }
  return null;
}
function terrainPuff(ter, x, y) {
  if (ter === 'fire') return;
  if (ter === 'dune') { burst(x, y, 2, '#e8c98a', 60, 3); return; }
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
  if (v > 30) {
    for (var k = 0; k < 2; k++) {
      var fx = rand(ARENA.x0, ARENA.x1);
      addParticle({ x: fx, y: shoreY(fx), vx: rand(-20, 20), vy: -60, life: 0.5, max: 0.5, col: '#ffffff', size: 4 });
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

// Kraina n: przeszkody, teren i woda. Zawsze taka sama dla tego samego n (własne ziarno losowania),
// więc gość gry przez internet buduje u siebie tę samą krainę. Tło rysuje paintLand (game.js).
function buildLand(n) {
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
  if (L.oasis) { // jeziorko na środku, wokół niego palmy
    var lk = { x: (X0 + X1) / 2 + 40, y: (Y0 + Y1) / 2 + 6, rx: 150, ry: 80, poison: false, lake: true };
    pl.push(lk);
    for (k = 0; k < (L.palms || 0); k++) {
      var pa = k / L.palms * Math.PI * 2 + sr() * 0.35, pd = 1.32 + sr() * 0.25;
      x = lk.x + Math.cos(pa) * lk.rx * pd; y = lk.y + Math.sin(pa) * lk.ry * pd * 1.15;
      if (x > ENTRY + 10 && x < X1 - 24 && y > Y0 + 30 && y < Y1 - 24) obs.push({ kind: 'palm', x: x, y: y, r: 12, v: sr() });
    }
  }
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
  if (L.canyon) { // strome ściany wąwozu u góry i u dołu (z przerwami)
    for (k = 0; k < 2; k++) for (x = ENTRY - 40; x < X1 + 10; x += 34) {
      if (sr() < 0.18) continue;
      obs.push({ kind: 'rock', x: x + (sr() - 0.5) * 10, y: k ? Y1 - 16 - sr() * 12 : Y0 + 16 + sr() * 12, r: 19 + sr() * 6, v: sr(), big: true });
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
  for (i = 0; i < (L.stonewalls || 0); i++) { // kamienne murki: osłona dla strzelców, da się je rozbić
    for (tries = 0; tries < 50; tries++) {
      var svert = sr() < 0.6, sw = svert ? 20 : 74 + sr() * 26, sh = svert ? 74 + sr() * 26 : 20;
      x = X0 + 360 + sr() * (X1 - X0 - 430); y = Y0 + 80 + sr() * (Y1 - Y0 - 160);
      if (free(x, y, Math.max(sw, sh) / 2)) { obs.push({ kind: 'stonewall', x: x, y: y, w: sw, h: sh, hp: 14, maxhp: 14, hits: {}, archers: 0, breakable: true, v: sr() }); break; }
    }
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
  placeSlow(L.flames || 0, 'fire', 15, 22); // płomienie (Białe Drzewo)
  placeSlow(L.dunes || 0, 'dune', 38, 58); // wydmy (pustynia)

  // seed: od tego miejsca losuje dalej rysowanie tła
  if (L.road) return { obstacles: obs, stream: null, land: L, slows: sl, castle: null, pools: [], islands: [], seed: seed };
  return { obstacles: obs, stream: st, land: L, slows: sl, castle: cs, pools: pl, islands: isl, seed: seed };
}

function setLand(n) {
  var res = buildLand(n);
  landNo = n;
  FX.land(res); // przeglądarka rysuje tło
  obstacles = res.obstacles; stream = res.stream; land = res.land; slows = res.slows; castle = res.castle; pools = res.pools; islands = res.islands;
  sea = land.coast ? { surge: 0, drift: 0 } : null;
  cart = land.road ? makeCart() : null;
  allies = land.battle ? makeLegion() : [];
  village = land.village ? makeVillage() : null;
  for (var sp = 0; sp < players.length; sp++) { players[sp].onCart = false; players[sp].carry = false; players[sp].rescueT = 0; }
  seaT = SEA_PERIOD * 0.7; // pierwsza fala przychodzi po chwili
}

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

// ---------------------------------------------------------------------------
// Bazyliszek (boss): wielki jaszczur w koronie, spojrzenie zamienia w kamień
// ---------------------------------------------------------------------------
var GAZE_REACH = 300, GAZE_ARC = 0.8;
function fireSplash(s, hitE) { // kula ognia wybucha i parzy wrogów obok
  burst(s.x, s.y, 14, '#ff8a1a', 170, 4);
  for (var j = 0; j < enemies.length; j++) {
    var e = enemies[j];
    if (e === hitE || e.dead || e.spawnT > 0) continue;
    var rr = s.splash + e.r;
    if (dist2(s.x, s.y, e.x, e.y) < rr * rr) damageEnemy(e, 1, s.x, s.y, 120, s.p);
  }
}

// ---------------------------------------------------------------------------
// Stan gry przez sieć: gospodarz liczy grę i co chwilę wysyła encodeState(), goście robią decodeState()
// i tylko rysują. SYNC_VARS to wszystkie zmienne, które zmieniają się w trakcie gry (pilnuje tego test);
// sources (sterowanie) zostaje u każdego swoje. Obiekty ze stałych (postacie, kolory, typy wrogów, krainy)
// idą jako numer {$c: n}, a obiekt, który już był w tej paczce (np. bohater, który wystrzelił strzałę), jako {$r: n}.
// ---------------------------------------------------------------------------
var SYNC_VARS = [
  'state', 'players', 'enemies', 'projectiles', 'pickups', 'marks', 'hazards', 'nextId', 'wave', 'waveState',
  'waveTimer', 'spawnQueue', 'spawnTimer', 'banner', 'swingCounter', 'overTimer', 'best', 'diff', 'diffToast',
  'heroShots', 'castleLost', 'king', 'kingLost', 'cart', 'cartLost', 'allies', 'village', 'villageLost', 'landNo',
  'obstacles', 'stream', 'land', 'slows', 'sea', 'seaT', 'castle', 'pools', 'islands', 'travelT', 'travelBuilt',
  'travelSel', 'travelPos', 'travelGo', 'travelWant', 'travelOutT', 'travelDir'
];
function getSyncState() {
  return {
    state: state,
    players: players,
    enemies: enemies,
    projectiles: projectiles,
    pickups: pickups,
    marks: marks,
    hazards: hazards,
    nextId: nextId,
    wave: wave,
    waveState: waveState,
    waveTimer: waveTimer,
    spawnQueue: spawnQueue,
    spawnTimer: spawnTimer,
    banner: banner,
    swingCounter: swingCounter,
    overTimer: overTimer,
    best: best,
    diff: diff,
    diffToast: diffToast,
    heroShots: heroShots,
    castleLost: castleLost,
    king: king,
    kingLost: kingLost,
    cart: cart,
    cartLost: cartLost,
    allies: allies,
    village: village,
    villageLost: villageLost,
    landNo: landNo,
    obstacles: obstacles,
    stream: stream,
    land: land,
    slows: slows,
    sea: sea,
    seaT: seaT,
    castle: castle,
    pools: pools,
    islands: islands,
    travelT: travelT,
    travelBuilt: travelBuilt,
    travelSel: travelSel,
    travelPos: travelPos,
    travelGo: travelGo,
    travelWant: travelWant,
    travelOutT: travelOutT,
    travelDir: travelDir
  };
}
function setSyncState(o) {
  state = o.state;
  players = o.players;
  enemies = o.enemies;
  projectiles = o.projectiles;
  pickups = o.pickups;
  marks = o.marks;
  hazards = o.hazards;
  nextId = o.nextId;
  wave = o.wave;
  waveState = o.waveState;
  waveTimer = o.waveTimer;
  spawnQueue = o.spawnQueue;
  spawnTimer = o.spawnTimer;
  banner = o.banner;
  swingCounter = o.swingCounter;
  overTimer = o.overTimer;
  best = o.best;
  diff = o.diff;
  diffToast = o.diffToast;
  heroShots = o.heroShots;
  castleLost = o.castleLost;
  king = o.king;
  kingLost = o.kingLost;
  cart = o.cart;
  cartLost = o.cartLost;
  allies = o.allies;
  village = o.village;
  villageLost = o.villageLost;
  landNo = o.landNo;
  obstacles = o.obstacles;
  stream = o.stream;
  land = o.land;
  slows = o.slows;
  sea = o.sea;
  seaT = o.seaT;
  castle = o.castle;
  pools = o.pools;
  islands = o.islands;
  travelT = o.travelT;
  travelBuilt = o.travelBuilt;
  travelSel = o.travelSel;
  travelPos = o.travelPos;
  travelGo = o.travelGo;
  travelWant = o.travelWant;
  travelOutT = o.travelOutT;
  travelDir = o.travelDir;
}
var CONST_ROOTS = [
  ARENA, COLORS, HEROES, ETYPES, BOSS_NAMES, DIFF, GULL_OF, INSECT_OF, CASTLE_STORM, LANDS, ROUTE, ROAD_LAND,
  BATTLE_LAND, VILLAGE_LAND, RUINCASTLE_LAND, RUINS_LAND, CASTLE_LAND, TERRAIN_SLOW,
  DESERT_OF, DESERT_LAND, OASIS_LAND, CANYON_LAND
];
var constList = null;
function constObjs() { // stałe obiekty (do 3 poziomów w głąb), zawsze w tej samej kolejności
  if (constList) return constList;
  constList = [];
  function add(o, depth) {
    if (!o || typeof o !== 'object' || constList.indexOf(o) >= 0) return;
    constList.push(o);
    if (depth >= 3) return;
    for (var k in o) if (o.hasOwnProperty(k)) add(o[k], depth + 1);
  }
  for (var i = 0; i < CONST_ROOTS.length; i++) add(CONST_ROOTS[i], 0);
  return constList;
}
// Wersja paczki: gospodarz i gość muszą mieć tę samą wersję gry
function syncVersion() { return SYNC_VARS.join(',').length + '.' + constObjs().length; }
function encodeState() {
  var consts = constObjs(), seen = [], st = getSyncState(), out = {}, k;
  function enc(v) {
    if (typeof v === 'number') return v % 1 === 0 ? v : Math.round(v * 100) / 100;
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    var i = consts.indexOf(v);
    if (i >= 0) return { $c: i };
    i = seen.indexOf(v);
    if (i >= 0) return { $r: i };
    seen.push(v);
    var r, e;
    if (Object.prototype.toString.call(v) === '[object Array]') { r = []; for (i = 0; i < v.length; i++) r.push(enc(v[i])); }
    else { r = {}; for (var key in v) if (v.hasOwnProperty(key)) { e = enc(v[key]); if (e !== undefined) r[key] = e; } }
    return r;
  }
  for (k in st) if (st.hasOwnProperty(k)) out[k] = enc(st[k]);
  return out;
}
function decodeState(d) {
  var consts = constObjs(), seen = [], st = {}, k;
  function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (v.$c !== undefined) return consts[v.$c];
    if (v.$r !== undefined) return seen[v.$r];
    var r, i;
    if (Object.prototype.toString.call(v) === '[object Array]') { r = []; seen.push(r); for (i = 0; i < v.length; i++) r.push(dec(v[i])); }
    else { r = {}; seen.push(r); for (var key in v) if (v.hasOwnProperty(key)) r[key] = dec(v[key]); }
    return r;
  }
  for (k in d) if (d.hasOwnProperty(k)) st[k] = dec(d[k]);
  setSyncState(st);
}
