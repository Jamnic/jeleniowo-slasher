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
  { main: '#f1c40f', dark: '#9a7c06', light: '#f9e48a' },
  // te cztery można wybrać u krawca
  { main: '#9b59b6', dark: '#5b2d70', light: '#d9b3e8' },
  { main: '#e67e22', dark: '#8f4a0c', light: '#f7c08a' },
  { main: '#ff7eb6', dark: '#a83e70', light: '#ffc9e0' },
  { main: '#1fc7c1', dark: '#0f6f6c', light: '#a4f0ec' }
];
var COLOR_NAMES = ['czerwony', 'niebieski', 'zielony', 'żółty', 'fioletowy', 'pomarańczowy', 'różowy', 'turkusowy'];

// Postacie graczy. reach = zasięg broni, arc = szerokość cięcia (w radianach),
// atkTime/atkCd = czas trwania ciosu i przerwa między ciosami, top = wysokość postaci nad środkiem.
var HEROES = [
  { name: 'Kotek Witek', short: 'Witek', desc: 'miecz, tarcza i kusza', kind: 'cat', fit: 0, r: 15, top: 30, speed: 175,
    atkTime: 0.2, atkCd: 0.32, reach: 54, arc: 2.1, dmg: 1, kb: 190, style: 'swing', shield: true, shot: { charge: 1.1, kind: 'bolt', spd: 560, dmg: 2, cd: 0.9, kb: 200 },
    fur: '#f0a04b', dark: '#9a5718', light: '#fde3c0', whisk: 'rgba(60,30,10,0.7)' },
  { name: 'Myszoskoczek Leon', short: 'Leon', desc: 'dwie szable i łuk', kind: 'gerbil', fit: 0, r: 13, top: 25, speed: 195,
    atkTime: 0.15, atkCd: 0.21, reach: 48, arc: 2.0, dmg: 1, kb: 150, style: 'dual', shot: { charge: 0.75, kind: 'arrow', spd: 480, dmg: 1, cd: 0.45, kb: 90 },
    fur: '#d9a066', dark: '#8a5a2b', light: '#fbecd4', whisk: 'rgba(60,35,15,0.7)' },
  { name: 'Jeleń', short: 'Jeleń', desc: 'wielki miecz i oszczepy', kind: 'deer', fit: 0, r: 19, top: 46, speed: 160,
    atkTime: 0.3, atkCd: 0.5, reach: 74, arc: 2.5, dmg: 2, kb: 300, style: 'big', shot: { charge: 1.0, kind: 'javelin', spd: 400, dmg: 2, cd: 0.9, kb: 260, pierce: 3 },
    fur: '#a8693a', dark: '#5e3518', light: '#f1dcc0', whisk: '#2b1a10' },
  { name: 'Żabka Rzekotka', short: 'Rzekotka', desc: 'szpada i shurikeny', kind: 'frog', fit: 0, r: 14, top: 22, speed: 180,
    atkTime: 0.17, atkCd: 0.26, reach: 76, arc: 0.6, dmg: 1, kb: 170, style: 'thrust', shot: { charge: 0.65, kind: 'shuriken', spd: 430, dmg: 1, cd: 0.38, kb: 80 },
    fur: '#5cc84a', dark: '#2e7a24', light: '#c9f29a', whisk: '#1d4d17' },
  { name: 'Kotka Łatka', short: 'Łatka', desc: 'dwa sztylety i noże', kind: 'cat', rogue: true, fit: 1, r: 14, top: 28, speed: 205,
    atkTime: 0.2, atkCd: 0.24, reach: 54, arc: 1.2, dmg: 1, kb: 120, style: 'dual', shot: { charge: 0.8, kind: 'dagger', spd: 450, dmg: 1, cd: 0.55, kb: 100, n: 2, spread: 0.16 },
    fur: '#2a2a31', dark: '#0b0b0f', light: '#eeeef2', whisk: 'rgba(235,235,240,0.85)', eye: '#ffd23a' },
  // inf = czary nigdy się nie kończą; splash = kula ognia parzy też wrogów obok
  { name: 'Królik Archibald', short: 'Archibald', desc: 'kostur i czary ognia (bez końca)', kind: 'rabbit', fit: 2, r: 14, top: 40, speed: 178,
    atkTime: 0.22, atkCd: 0.42, reach: 46, arc: 1.6, dmg: 1, kb: 110, style: 'swing', shot: { charge: 0.8, kind: 'fire', spd: 360, dmg: 1, cd: 0.42, kb: 140, inf: true, splash: 34 },
    fur: '#e8e2da', dark: '#8a7e72', light: '#ffffff', whisk: 'rgba(80,60,60,0.7)' },
  { name: 'Wiewiór Piotrek', short: 'Piotrek', desc: 'toporek i mocny łuk', kind: 'squirrel', fit: 1, r: 13, top: 34, speed: 200,
    atkTime: 0.18, atkCd: 0.36, reach: 44, arc: 1.5, dmg: 1, kb: 100, style: 'swing', shot: { charge: 0.9, kind: 'arrow', spd: 640, dmg: 3, cd: 0.6, kb: 260, pierce: 2 },
    fur: '#c0601e', dark: '#6e3208', light: '#f6dcb8', whisk: '#3a1a08' },
  { name: 'Maltańczyk Ferbi', short: 'Ferbi', desc: 'długa halabarda i kusza', kind: 'maltese', fit: 0, r: 14, top: 34, speed: 172,
    atkTime: 0.28, atkCd: 0.56, reach: 88, arc: 1.7, dmg: 2, kb: 240, style: 'swing', shot: { charge: 1.0, kind: 'bolt', spd: 520, dmg: 1, cd: 0.7, kb: 160 },
    fur: '#fbf8f2', dark: '#8f8678', light: '#ffffff', whisk: '#2b2622' }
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
  catapult: { hp: 10, speed: 30,  r: 22, mass: 8,   dmg: 1, score: 60,  col: '#6f9a52', contact: false },              // żółw z katapultą: kamienie z daleka
  // Bandyci z Jeleniowa
  wolf:     { hp: 4,  speed: 84,  r: 15, mass: 1.2, dmg: 1, score: 25,  col: '#5c626e', contact: false, ai: 'blue' },    // wilk w czarnym płaszczu: miecz
  opossum:  { hp: 2,  speed: 112, r: 12, mass: 0.8, dmg: 1, score: 20,  col: '#b9a99a', contact: false, ai: 'spider' },  // opos w brązowym kapturze: dwa sztylety, seria ciosów
  toad:     { hp: 3,  speed: 66,  r: 14, mass: 1.2, dmg: 1, score: 25,  col: '#5f8f3a', contact: false, ai: 'xbow' },    // ropucha w zielonym kapturze: kusza
  serpent:  { hp: 40, speed: 62,  r: 34, mass: 18,  dmg: 2, score: 900, col: '#2f8f6a', contact: true, name: 'PRADAWNY WĄŻ' }, // boss: ogon z bliska, jad z daleka
  // Zima na dalekiej północy
  penguin:   { hp: 3,  speed: 82, r: 13, mass: 1,   dmg: 1, score: 25,  col: '#2b3a55', contact: false, ai: 'blue' },    // pingwin: biały miecz i tarcza
  lemming:   { hp: 2,  speed: 72, r: 11, mass: 0.7, dmg: 1, score: 30,  col: '#c98a4a', contact: false, ai: 'xbow' },    // leming: czary lodu z daleka
  reindeer:  { hp: 8,  speed: 60, r: 18, mass: 2.2, dmg: 2, score: 60,  col: '#8a6244', contact: false, ai: 'pelican' }, // renifer: wielki miecz dwuręczny, tnie daleko
  polarbear: { hp: 15, speed: 52, r: 22, mass: 3.6, dmg: 2, score: 90,  col: '#eef3f6', contact: false, ai: 'red' },     // niedźwiedź polarny w zbroi: młot bojowy
  icedragon: { hp: 40, speed: 58, r: 40, mass: 16,  dmg: 2, score: 1000, col: '#8fdcff', contact: true, fly: true, name: 'LODOWY SMOK' }, // boss: zamraża, zostawia ślizgawkę, przelatuje
  wyvern:    { hp: 40, speed: 60, r: 38, mass: 16,  dmg: 1, score: 1000, col: '#c2553c', contact: false, fly: true, name: 'WIWERNA' }, // boss Pościgu: lata, a co chwilę ląduje, żeby odpocząć
  dummy:    { hp: 3,  speed: 0,   r: 14, mass: 50,  dmg: 0, score: 5,   col: '#d9b45a', contact: false }               // strach na wróble (szkolenie)
};
function isBossType(t) { return t === 'boss' || t === 'archgull' || t === 'basilisk' || t === 'warthog' || t === 'serpent' || t === 'icedragon' || t === 'wyvern'; }
function aiOf(e) { var d = ETYPES[e.type]; return (d && d.ai) || e.type; } // świnie walczą jak hieny
var BOSS_NAMES = { boss: 'Sęp Czarnoksiężnik', archgull: 'Arcymewa', castle: 'Obrona Zamku', basilisk: 'Bazyliszek', warthog: 'Guziec Dwa Kły', serpent: 'Pradawny Wąż', icedragon: 'Lodowy Smok', wyvern: 'Wiwerna' };
var WATER_SLOW = 0.35, BUSH_SLOW = 0.55, RUBBLE_SLOW = 0.6; // spowolnienie w rzece, krzakach i na kamieniach
var WIND_SLOW = 0.42, WIND_SHOT = 0.5; // śnieżyca: o ile zwalnia ten, kto idzie prosto pod wiatr, i strzała lecąca pod wiatr
var ICE_GRIP = 1.7, CHILL_SLOW = 0.55, CHILL_TIME = 1.8; // lód: jak szybko buty łapią przyczepność; czar leminga spowalnia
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
  if (state === 'lobby') updateLobby(dt);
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
var state = 'lobby'; // lobby (Jeleniowo, kraina 0) | test | play | pause | gameover
var players = [];
var enemies = [], projectiles = [], pickups = [], marks = [];
var nextId = 1; // numery wrogów i legionistów (gość gry przez internet płynnie ich przesuwa)
var hazards = []; // gejzery Arcymewy: najpierw ostrzeżenie, potem wybuch wody
var wave = 0, waveState = '', waveTimer = 0, spawnQueue = [], spawnTimer = 0;
var banner = { text: '', sub: '', t: 0 };
var swingCounter = 0, overTimer = 0;
var done = {}; // ukończone krainy: klucz krainy -> najwyższy poziom trudności, na którym ją ukończono

function playerBySrc(id) { for (var i = 0; i < players.length; i++) if (players[i].src === id) return players[i]; return null; }
function playerBySlot(slot) { for (var i = 0; i < players.length; i++) if (players[i].slot === slot) return players[i]; return null; }
function freeSlot() { for (var i = 0; i < 4; i++) if (!playerBySlot(i)) return i; return -1; }

// Wyposażenie: broń i broń dystansowa mają numer bohatera, do którego należą (0 = Witek, 1 = Leon...), a każdy bohater
// może wziąć dowolną. p.gear = { h: postać, w: broń, s: broń dystansowa, f: strój, c: kolor }; -1 = to, co postać ma sama z siebie.
var WEAPON_NAMES = ['Miecz i tarcza', 'Dwie szable', 'Wielki miecz', 'Szpada', 'Dwa sztylety', 'Kostur', 'Toporek', 'Halabarda'];
var RANGED_NAMES = ['Kusza', 'Łuk', 'Oszczepy', 'Shurikeny', 'Noże', 'Czary ognia', 'Długi łuk', 'Lekka kusza'];
var FIT_NAMES = ['Zbroja', 'Skórzany pancerz', 'Szata'];
var WEAPON_KEYS = ['atkTime', 'atkCd', 'reach', 'arc', 'dmg', 'kb', 'style', 'shield'];
var HERO_MIX = {}; // gotowe mieszanki "postać,broń,dystansowa"; goście dostają samą nazwę mieszanki (encodeState)
function mixHero(h, w, s) {
  var key = h + ',' + w + ',' + s, m = HERO_MIX[key], k, i;
  if (m) return m;
  m = {};
  for (k in HEROES[h]) if (HEROES[h].hasOwnProperty(k)) m[k] = HEROES[h][k];
  for (i = 0; i < WEAPON_KEYS.length; i++) m[WEAPON_KEYS[i]] = HEROES[w][WEAPON_KEYS[i]];
  m.shot = HEROES[s].shot; m.wpn = w; m.rng = s; m.mix = key;
  HERO_MIX[key] = m;
  return m;
}
var gearBook = {}; // zapamiętane wyposażenie: 'm0'..'m3' = miejsca na tym komputerze, 'neti...' = goście (tylko u gospodarza)
function gearKey(p) { return /^net/.test(String(p.src)) ? String(p.src) : 'm' + p.slot; }
function goodGear(g) { // null, gdy zapis jest zepsuty
  var lim = { h: [0, HEROES.length], w: [-1, HEROES.length], s: [-1, HEROES.length], f: [-1, FIT_NAMES.length], c: [0, COLORS.length] }, o = {}, k;
  if (!g || typeof g !== 'object') return null;
  for (k in lim) { if (typeof g[k] !== 'number' || g[k] % 1 !== 0 || g[k] < lim[k][0] || g[k] >= lim[k][1]) return null; o[k] = g[k]; }
  return o;
}
function loadGear(str) { // z localStorage
  var o = null, i, g;
  try { o = JSON.parse(str); } catch (e) {}
  for (i = 0; o && i < 4; i++) { g = goodGear(o['m' + i]); if (g) gearBook['m' + i] = g; }
}
function saveGear(p) {
  var o = {}, i;
  gearBook[gearKey(p)] = goodGear(p.gear);
  for (i = 0; i < 4; i++) if (gearBook['m' + i]) o['m' + i] = gearBook['m' + i];
  saveSetting('jeleniowo_stroj', JSON.stringify(o));
}
function colorTaken(c, me) { for (var i = 0; i < players.length; i++) if (players[i] !== me && players[i].gear.c === c) return true; return false; }
function nextColor(c, d, me) { // dwoje graczy nie może mieć tego samego koloru
  for (var i = 0; i < COLORS.length; i++) { c = (c + d + COLORS.length) % COLORS.length; if (!colorTaken(c, me)) break; }
  return c;
}
function applyGear(p) {
  var g = p.gear;
  p.heroIdx = g.h;
  p.hero = mixHero(g.h, g.w < 0 ? g.h : g.w, g.s < 0 ? g.h : g.s);
  p.fit = g.f < 0 ? HEROES[g.h].fit : g.f;
  p.col = COLORS[g.c];
  p.r = p.hero.r;
}

function newPlayer(srcId, slot) {
  var p = { src: srcId, slot: slot, swingSide: 1, shop: '' };
  p.gear = goodGear(gearBook[gearKey(p)]) || { h: slot, w: -1, s: -1, f: -1, c: slot };
  if (colorTaken(p.gear.c, p)) p.gear.c = nextColor(p.gear.c, 1, p);
  applyGear(p);
  resetPlayer(p);
  return p;
}
function setHero(p, idx) {
  p.gear.h = (idx + HEROES.length) % HEROES.length;
  applyGear(p);
}
function resetPlayer(p) {
  placeAtEntry(p);
  p.hp = MAXHP; p.down = false; p.revive = 0;
  p.atkT = 0; p.atkCd = 0; p.spT = 0; p.spCd = 0; p.dashT = 0; p.dashCd = 0;
  p.dx = 0; p.dy = 0; p.kx = 0; p.ky = 0; p.inv = 0; p.walk = 0; p.swing = 0;
  p.score = 0; p.kills = 0; p.shotCd = 0; p.shotT = 0; p.charge = 0; p.ammo = MAXAMMO;
  p.frozenT = 0; p.frostImm = 0; p.chillT = 0; p.ix = 0; p.iy = 0; p.toss = null; p.twN = 0; p.crashT = 0;
}
function addPlayer(srcId) {
  var slot = freeSlot();
  if (slot < 0) return null;
  var p = newPlayer(srcId, slot);
  players.push(p);
  players.sort(function (a, b) { return a.slot - b.slot; });
  if (state === 'play' && waveState !== 'travel' && spawnQueue.length && players.length > 1) spawnQueue = scaleQueue(spawnQueue, players.length / (players.length - 1)); // więcej graczy = więcej wrogów
  if (state === 'lobby' && players.length > 1) { p.x = clamp(p.x, cam.x + 60, cam.x + W - 60); p.y = clamp(p.y, cam.y + 120, cam.y + H - 60); pushOut(p); } // koledzy mogli już odejść od rynku
  if (state === 'play' && land.town && players.length > 1) { // w mieście dochodzi do kolegi, a nie na skraj mapy
    var pal = players[0] === p ? players[1] : players[0];
    p.x = pal.x + 20; p.y = pal.y + 20; pushOut(p); clampToView(p);
    if (town) for (var tg = 0; tg < town.gangs.length; tg++) if (!town.gangs[tg].out) town.gangs[tg].q = scaleQueue(town.gangs[tg].q, players.length / (players.length - 1));
  }
  if (state === 'play' && land.battle && (waveState !== 'travel' || travelBuilt)) makeSquad(p);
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
// Trudność zmienia się tylko w Jeleniowie (lobby) i na mapie wyprawy, nigdy w trakcie krainy
function canChangeDiff() { return state === 'lobby' || (state === 'play' && waveState === 'travel' && !travelGo); }
function changeDiff(d) {
  if (!canChangeDiff()) return;
  var nd = clamp(diff + d, 0, DIFF.length - 1);
  diffToast = 2;
  if (nd === diff) { SND.select(); return; }
  diff = nd;
  saveSetting('jeleniowo_diff', String(diff));
  SND.select();
}
function showBanner(text, sub, tip) { banner.text = text; banner.sub = sub || ''; banner.tip = tip || ''; banner.t = 2.6; }

function clearField() {
  enemies = []; projectiles = []; pickups = []; marks = []; heroShots = []; hazards = []; spawnQueue = []; FX.clear();
  castleLost = false; kingLost = false; king = null; cartLost = ''; villageLost = false; tut = null;
}
function startGame() { // z bramy Podgrodzia: drużyna staje na środku mapy wyprawy
  for (var a = players.length - 1; a >= 0; a--) { if (players[a].auto) players.splice(a, 1); else players[a].shop = ''; }
  folk = []; gateT = 0;
  clearField();
  wave = HOME_NO;
  setLand(1);
  for (var i = 0; i < players.length; i++) resetPlayer(players[i]);
  state = 'play';
  goToMap(HOME_NO);
}
function goToMap(n) {
  waveState = 'travel'; travelT = 0; travelBuilt = false; travelSel = travelFrom = n; travelPos = 1; travelHold = 0;
  travelGo = false; travelWant = false; travelOutT = 0; travelDir = Math.PI / 2;
}
function leaveStage() { // przerwanie krainy albo przegrana: z powrotem na mapę
  clearField();
  for (var i = 0; i < players.length; i++) healPlayer(players[i]);
  state = 'play';
  goToMap(wave);
}
function healPlayer(p) { p.hp = MAXHP; p.ammo = MAXAMMO; p.down = false; p.revive = 0; p.stoneT = 0; p.netT = 0; p.poisonT = 0; p.frozenT = 0; p.frostImm = 0; p.chillT = 0; p.ix = 0; p.iy = 0; p.toss = null; p.crashT = 0; p.twN = 0; }
function enterStage(n) { // buduje krainę n i ustawia w niej drużynę
  clearField();
  wave = n;
  setLand(n);
  for (var i = 0; i < players.length; i++) { healPlayer(players[i]); placeAtEntry(players[i]); players[i].inv = 1.5; }
  moveCam(1);
  if (land.battle) for (i = 0; i < players.length; i++) makeSquad(players[i]);
}
function beginStage() { // wrogowie ruszają
  tut = land.tutorial ? makeTut() : null;
  spawnQueue = tut ? [] : buildWave(wave);
  waveState = 'intro';
  waveTimer = 2.0;
  spawnTimer = 0;
  bossT = rand(8, 11);
  king = (land.king && !isBoss(wave)) || chase ? makeKing() : null;
  if (chase) { king.x = ARENA.x1 - 190; king.y = (ARENA.y0 + ARENA.y1) / 2; } // król jedzie na czele
  town = land.town ? makeTown(spawnQueue) : null;
  if (town) spawnQueue = [];
  if (land.quiet) showBanner('JAGÓDKOWO', 'Spokojna wioska na końcu łąk', 'Wyjdźcie z prawej strony, żeby wrócić na mapę.');
  else if (tut) showBanner('SZKOLENIE', land.name, land.tip);
  else if (town) showBanner('BANDYCI W MIEŚCIE!', land.name, 'Chodźcie po uliczkach i pokonajcie wszystkie bandy!');
  else if (chase) showBanner('POŚCIG!', 'Wiwerna goni króla!', 'Omijajcie przeszkody i atakujcie, gdy wyląduje!');
  else if (king) showBanner('OBRONA KRÓLA!', land.name, 'Król nie ma broni — chrońcie go przed potworami!');
  else if (cart) showBanner('W DROGĘ!', land.name, 'Wsiadajcie na wóz — wtedy jedzie szybciej!');
  else if (allies.length) showBanner('BITWA!', land.name, 'Każdy prowadzi 3 legionistów. Swoich rannych podnosicie sami!');
  else if (village) showBanner('POŻAR!', land.name, 'Wejdźcie do płonących domów i wynieście myszki na łąkę!');
  else if (isCastle(wave)) showBanner('OBRONA ZAMKU!', land.name, 'Nie dajcie zabrać flagi! Zrzucajcie drabiny!');
  else if (hamlet) showBanner('PORYWACZE!', land.name, 'Hieny chcą wywlec chomiki z wioski! Uderzcie porywacza, a wypuści chomika.');
  else if (isBoss(wave)) showBanner('BOSS!', land.name, BOSS_NAMES[bossTypeFor(wave)] + ' nadchodzi!');
  else showBanner(land.name.toUpperCase(), DIFF[diff].name, land.tip);
  SND.wave();
}
function markDone() { // zapamiętuje najwyższy poziom trudności, na którym ukończono krainę
  var k = STAGES[wave].key;
  if (done[k] === undefined || done[k] < diff) done[k] = diff;
  saveSetting('jeleniowo_done', JSON.stringify(done));
}
function loadDone(s) { // z localStorage; złe dane pomija
  var o = null, i;
  try { o = JSON.parse(s); } catch (e) {}
  if (!o || typeof o !== 'object') return;
  for (i = 1; i < STAGES.length; i++) { var v = o[STAGES[i].key]; if (typeof v === 'number' && v % 1 === 0 && v >= 0 && v < DIFF.length) done[STAGES[i].key] = v; }
}
function stageCount() { var n = 0; for (var i = 1; i < STAGES.length; i++) if (!STAGES[i].L.quiet && !STAGES[i].L.home) n++; return n; } // ile krain da się ukończyć
function doneCount() { var n = 0; for (var i = 1; i < STAGES.length; i++) if (done[STAGES[i].key] !== undefined) n++; return n; }

// --- szkolenie na Królewskich Łąkach: każdy bohater po kolei ćwiczy ruch, cios, strzał, unik i obrót, potem kilka hien
var tut = null; // { step, t, ok: { slot: true } }
var TUT = ['move', 'atk', 'shot', 'dash', 'sp', 'fight'];
function makeTut() { return { step: 0, t: 0, ok: {} }; }
function tutDone(p, k, dt) {
  if (k === 'move') { p.tutMove = (tut.t < 0.05 ? 0 : (p.tutMove || 0)) + (p.moving ? dt : 0); return p.tutMove > 0.8; }
  if (k === 'atk') return p.kills > (p.tutKills || 0) || (tut.t > 4 && p.atkT > 0);
  if (k === 'shot') return p.shotT > 0;
  if (k === 'dash') return p.dashT > 0;
  return p.spT > 0;
}
function updateTut(dt) {
  var k = TUT[tut.step], i, n = 0;
  if (k === 'fight') return;
  if (k === 'atk' || k === 'shot') { // strachy na wróble do ćwiczeń
    if (tut.t === 0) for (i = 0; i < players.length; i++) players[i].tutKills = players[i].kills;
    if (enemies.length + marks.length < players.length) {
      var a = rand(0, Math.PI * 2), d = rand(20, 130);
      var x = clamp(ARENA.x0 + 480 + Math.cos(a) * d, ARENA.x0 + 40, ARENA.x1 - 40), y = clamp((ARENA.y0 + ARENA.y1) / 2 + Math.sin(a) * d, ARENA.y0 + 40, ARENA.y1 - 40);
      if (!blockedAt(x, y, 16) && !tooClose(x, y, 50)) marks.push({ x: x, y: y, type: 'dummy', t: 0.4, max: 0.4 });
    }
  }
  for (i = 0; i < players.length; i++) {
    var p = players[i];
    p.ammo = MAXAMMO;
    if (!tut.ok[p.slot] && tutDone(p, k, dt)) { tut.ok[p.slot] = true; addText(p.x, p.y - p.hero.top - 14, 'Dobrze!', '#7dffb0', 18); SND.heart(); }
    if (tut.ok[p.slot]) n++;
  }
  tut.t += dt;
  if (n && (n === players.length || tut.t > 20)) { // ktoś odszedł od pada: po 20 s idziemy dalej bez niego
    tut.step++; tut.t = 0; tut.ok = {};
    if (TUT[tut.step] === 'dash') { for (i = 0; i < enemies.length; i++) burst(enemies[i].x, enemies[i].y, 10, '#d9b45a', 140); enemies = []; marks = []; }
    if (TUT[tut.step] === 'fight') { spawnQueue = scaleQueue(['grey', 'grey', 'grey', 'blue'], players.length); spawnTimer = 1.5; }
    SND.select();
  }
}
// Mapa wyprawy: z krainy travelSel w stronę (mx, my) — numer sąsiedniej krainy najbliżej tego kierunku albo 0
function mapNeighbor(n, mx, my) {
  var bestN = 0, bd = 0.55, m = Math.sqrt(mx * mx + my * my) || 1, L = stageLinks(n);
  for (var i = 0; i < L.length; i++) {
    var dx = STAGES[L[i]].x - STAGES[n].x, dy = STAGES[L[i]].y - STAGES[n].y, c = (dx * mx + dy * my) / m / Math.sqrt(dx * dx + dy * dy);
    if (c > bd) { bd = c; bestN = L[i]; }
  }
  return bestN;
}
function updateMap(dt, fresh) {
  var mx = 0, my = 0;
  eachSource(function (s) {
    if (s.isPad && !playerBySrc(s.id)) return; // pad bez bohatera tylko dołącza
    if (s.mx * s.mx + s.my * s.my > 0.36) { mx = s.mx; my = s.my; }
    if (pressed(s, 'atk') && playerBySrc(s.id) && fresh.indexOf(s.id) < 0) travelWant = true; // X, którym ktoś dołączył, jeszcze nie rusza
  });
  if (travelPos < 1) {
    var a = STAGES[travelFrom], b = STAGES[travelSel];
    travelPos = Math.min(1, travelPos + dt * 260 / Math.sqrt(dist2(a.x, a.y, b.x, b.y)));
    if (travelPos >= 1) { travelHold = -0.2; travelDir = Math.PI / 2; }
  } else if (mx || my) { // chwila zwłoki, żeby dało się wcisnąć dwa klawisze naraz (na ukos)
    travelHold += dt;
    if (travelHold >= 0.1) {
      var nb = mapNeighbor(travelSel, mx, my);
      if (nb) {
        travelFrom = travelSel; travelSel = nb; travelPos = 0; travelHold = 0; travelWant = false;
        travelDir = Math.atan2(STAGES[nb].y - STAGES[travelFrom].y, STAGES[nb].x - STAGES[travelFrom].x);
        SND.select();
      }
    }
  } else travelHold = 0;
  if (travelWant && travelPos >= 1 && STAGES[travelSel].L.home) { goHome(); SND.select(); return; } // Podgrodzie: wracamy do miasta
  if (travelWant && travelPos >= 1) { travelGo = true; travelOutT = 0; SND.wave(); }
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
// Na dalekiej północy: pingwiny, lemingi, renifery i niedźwiedzie polarne
var ICE_POOL = [['penguin', 4.2], ['lemming', 2], ['reindeer', 1.4], ['polarbear', 1]];
// Wrogów jest tyle razy więcej, ilu jest graczy (boss zawsze jeden)
function buildWave(n) { return scaleQueue(buildWaveBase(n), DIFF[diff].n * Math.max(1, players.length)); }
// Żołnierze bossów: kilku na początku walki, a potem co jakiś czas przychodzą posiłki
var BOSS_SOLDIERS = { boss: ['grey', 'blue', 'yellow'], archgull: ['gull', 'xbow', 'flamingo'], basilisk: ['mosquito', 'spider', 'dragonfly'], warthog: ['pig', 'boar', 'spearpig'], serpent: ['gecko', 'snake', 'snakebow'], icedragon: ['penguin', 'lemming', 'reindeer'], wyvern: ['grey', 'blue'] };
var bossT = 0; // za ile sekund następne posiłki
function updateBossSoldiers(dt) {
  var b = null, n = 0, i;
  for (i = 0; i < enemies.length; i++) { if (isBossType(enemies[i].type)) { if (!enemies[i].dead) b = enemies[i]; } else n++; }
  if (!b) return;
  bossT -= dt;
  if (bossT > 0) return;
  if (n + marks.length + spawnQueue.length >= 2 * players.length) { bossT = 2; return; } // najpierw pokonajcie poprzednich
  var k = Math.max(1, Math.round(2 * DIFF[diff].n)) * players.length, S = BOSS_SOLDIERS[b.type];
  for (i = 0; i < k; i++) spawnQueue.push(S[Math.floor(Math.random() * S.length)]);
  bossT = rand(14, 20);
  addText(b.x, b.y - b.r - 40, 'DO MNIE, ŻOŁNIERZE!', '#ffb09a', 18); SND.spell();
}
function buildWaveBase(n) {
  var q = [], i, k, L = landDef(n), pw = STAGES[n].lvl; // pw = siła krainy: rośnie z odległością od Podgrodzia
  if (L.quiet) return q; // Jagódkowo: na razie nikogo tu nie ma
  if (isCastle(n)) { // szturm na zamek: dużo wrogów, hieny i mewy razem
    var cc = 9 + Math.floor(pw / 3);
    for (i = 0; i < cc; i++) {
      var ct = pickWeighted([['blue', 3], ['grey', 2.5], ['yellow', 1.2], ['red', 0.9]]);
      var cg = Math.random() < 0.5;
      for (k = 0; k < (ct === 'grey' ? 2 : 1); k++) q.push(cg ? GULL_OF[ct] : ct);
    }
    return q;
  }
  if (L.home) return q;
  if (isBoss(n)) {
    var bt = bossTypeFor(n);
    q.push(bt);
    for (i = 0; i < 3; i++) {
      q.push(BOSS_SOLDIERS[bt][i % 2]);
    }
    return q;
  }
  if (L.town) { // Jeleniowo: bandy na ulicach, podwórkach i w parku
    for (i = 0; i < 18 + pw * 3; i++) q.push(pickWeighted([['wolf', 3], ['opossum', 2.6], ['toad', 2]]));
    return q;
  }
  var count = 2 + pw * 2;
  if (L.battle) count = (20 + pw) * 2; // bitwa: bardzo dużo wrogów
  if (L.calm) count = Math.ceil(count * 0.7); // Złota Dolina: spokojniej
  for (i = 0; i < count; i++) {
    var pool = [['blue', 3], ['grey', 2]];
    if (pw >= 2) pool.push(['yellow', 1.5]);
    if (pw >= 5) pool.push(['red', 0.6 + pw * 0.05]);
    var t = pickWeighted(pool);
    if (L.ice) { q.push(pickWeighted(ICE_POOL)); continue; }
    if (L.shooters && Math.random() < 0.15) { q.push('snakebow'); continue; } // w wąwozie: kilku strzelców za murkami
    if (L.pigs) { var pg = randomPig(); q.push(pg); if (pg === 'pig') q.push('pig'); continue; } // świnie chodzą parami
    if (L.desert) { for (k = 0; k < (t === 'grey' ? 3 : 1); k++) q.push(DESERT_OF[t]); continue; } // gekony w stadach
    if (L.bugs && t === 'yellow' && !L.dragons) t = 'blue'; // Żabie Bagna: same pająki i komary
    var pack = t === 'grey' ? (pw >= 3 ? 3 : 2) : 1; // szare chodzą (i latają) stadami
    for (k = 0; k < pack; k++) q.push(L.gulls ? GULL_OF[t] : (L.bugs ? INSECT_OF[t] : t));
  }
  var nc = L.catapults ? L.catapults : 0; // katapulty z żółwiami: rozłożone na całą falę
  for (i = 0; i < nc; i++) q.splice(Math.floor(q.length * (i + 0.5) / nc), 0, 'catapult');
  return q;
}

function makeEnemy(type, x, y) {
  var d = ETYPES[type];
  var hp = Math.ceil(d.hp * (1 + (lvl() - 1) * 0.07));
  if (isBossType(type)) hp = 30 + players.length * 15 + lvl() * 3;
  if (type === 'dummy') hp = 3;
  hp = Math.max(1, Math.round(hp * DIFF[diff].hp));
  var en = {
    id: nextId++, type: type, x: x, y: y, r: d.r, hp: hp, maxhp: hp, mass: d.mass, dmg: d.dmg, score: d.score,
    speed: d.speed * (1 + Math.min(0.4, (lvl() - 1) * 0.02)) * DIFF[diff].spd,
    kx: 0, ky: 0, flash: 0, t: rand(0, 10), cd: rand(1, 3), mode: 'walk', modeT: 0, cx: 0, cy: 0,
    hits: {}, spawnT: 0.3, atkN: 0, dead: false, contact: d.contact, face: rand(0, Math.PI * 2),
    hasSpear: (d.ai || type) === 'grey', cover: null, blockT: 0, slideDir: 1, fly: !!d.fly, diveHit: [], orbit: Math.random() < 0.5 ? -1 : 1
  };
  if (type === 'yellow' || type === 'xbow' || type === 'snakebow') en.cover = pickCover();
  en.huntKing = !!king && !chase && Math.random() < 0.3; // część potworów poluje na króla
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
    if (chase) { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); } // w pościgu dobiegają z tyłu
    else if (cart || allies.length || village) { // z przodu (z prawej), z góry i z dołu; na drodze rzadko z tyłu
      var cr = Math.random();
      if (cr < 0.5) { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
      else if (cr < (cart ? 0.85 : 1)) { x = rand(W / 2, ARENA.x1 - 30); y = Math.random() < 0.5 ? ARENA.y0 + 18 : ARENA.y1 - 18; }
      else { x = ARENA.x0 + 18; y = rand(ARENA.y0 + 30, ARENA.y1 - 30); }
    } else if (land.boarding) { // większość wychodzi na pokład wrogiego statku, część wskakuje na koniec naszego
      if (Math.random() < 0.8) { x = rand(ARENA.x0 + 20, ARENA.x1 - 20); y = rand(SHIPS.y1 + 40, ARENA.y1 - 18); }
      else { x = ARENA.x1 - 18; y = rand(ARENA.y0 + 20, SHIPS.y0 - 30); }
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
  var pt = bossy ? (chase ? [ARENA.x0 + 70, (ARENA.y0 + ARENA.y1) / 2] : [W / 2, ARENA.y0 + 70]) : spawnPoint();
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
    p.hp = 0; p.down = true; p.revive = 0; p.atkT = 0; p.spT = 0; p.dashT = 0; p.frozenT = 0; p.chillT = 0;
    addText(p.x, p.y - 30, 'POMOCY!', '#ff6b6b', 18);
    SND.down();
  }
}

// Lodowy czar: rani, a potem zamraża (freeze > 0: na tyle sekund) albo tylko spowalnia
function iceHit(p, dmg, fx, fy, freeze) {
  if (p.king || p.cartPart || p.ally || p.npc) { hurtPlayer(p, dmg, fx, fy); return; }
  if (p.down || p.inv > 0 || p.dashT > 0) return;
  hurtPlayer(p, dmg, fx, fy);
  if (p.down) return;
  if (!freeze) { p.chillT = CHILL_TIME; addText(p.x, p.y - 46, 'ZIMNO!', '#bfeaff', 14); return; }
  if (p.frostImm > 0) return; // dopiero co odmarzł
  p.frozenT = freeze; p.frostImm = freeze + 3; p.atkT = 0; p.spT = 0;
  addText(p.x, p.y - 46, 'ZAMROŻONY!', '#bfeaff', 16); SND.ping();
}
// Śnieżyca (land.wind): pod wiatr idzie się i strzela wolniej, z wiatrem i w bok normalnie
function windSlow(dx, dy, k) {
  if (!land.wind) return 1;
  var m = Math.sqrt(dx * dx + dy * dy);
  if (m < 0.01) return 1;
  var c = -(dx * land.wind[0] + dy * land.wind[1]) / m;
  return c > 0 ? 1 - k * c : 1;
}
function iceFloor(x, y, rx) { // ślizgawka po Lodowym Smoku
  for (var i = 0; i < pools.length; i++) if (pools[i].ice && pools[i].life && dist2(x, y, pools[i].x, pools[i].y) < 34 * 34) { pools[i].life = Math.max(pools[i].life, ICE_LIFE - 1); pools[i].rx = Math.max(pools[i].rx, rx); pools[i].ry = pools[i].rx * 0.62; return; }
  pools.push({ x: x, y: y, rx: rx, ry: rx * 0.62, ice: true, life: ICE_LIFE, max: ICE_LIFE });
  if (pools.length > 24) pools.shift();
}
function spikeBetween(ax, ay, bx, by) { // za lodowym kolcem można się schować przed oddechem smoka
  var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  for (var i = 0; i < obstacles.length; i++) {
    var o = obstacles[i];
    if (o.kind !== 'icespike') continue;
    var q = ((o.x - ax) * dx + (o.y - ay) * dy) / l2;
    if (q > 0.1 && q < 1 && dist2(o.x, o.y, ax + dx * q, ay + dy * q) < o.r * o.r) return true;
  }
  return false;
}

function autoAim(p, range, cone) {
  range = range || 120; cone = cone || 1.2;
  var bestA = null, bd = range * range;
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i];
    if (e.air) continue; // w locie i tak nie da się trafić
    var d = dist2(p.x, p.y, e.x, e.y);
    if (d < bd) {
      if (land.town && !seeInTown(p.x, p.y, e.x, e.y)) continue; // za domem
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
  p.chillT = Math.max(0, (p.chillT || 0) - dt); p.frostImm = Math.max(0, (p.frostImm || 0) - dt);
  if (p.frozenT > 0) { // zamrożony: nic nie może, ale wciskając przyciski szybciej kruszy lód
    if (pressed(inp, 'atk') || pressed(inp, 'sp') || pressed(inp, 'dash') || pressed(inp, 'shot')) { p.frozenT -= 0.18; burst(p.x, p.y - 10, 4, '#d8f4ff', 110, 3); }
    p.frozenT = Math.max(0, p.frozenT - dt);
    if (p.frozenT <= 0) { burst(p.x, p.y - 8, 18, '#bfeaff', 200, 5); SND.block(); }
    inp = NULL_SRC;
  }
  if (p.toss) { // porwany przez tornado: leci i nic nie może
    p.atkT = p.spT = p.dashT = 0; p.moving = false; p.face += dt * 13;
    p.inv = Math.max(p.inv, 0.7);
    moveToss(p, dt);
    return;
  }

  var mx = inp.mx, my = inp.my;
  var moving = (mx * mx + my * my) > 0.04;

  var ter = terrainAt(p.x, p.y), slow = TERRAIN_SLOW[ter] || 1;
  if (p.down) {
    // Powalony gracz może się powoli czołgać w stronę przyjaciół
    p.x += mx * 45 * dt; p.y += (my * 45 + seaDrift(p.x, p.y)) * dt;
    clampToArena(p);
    pushOut(p);
    clampToView(p);
    return;
  }

  if (p.dashT > 0) {
    p.dashT -= dt;
    var dsp = DASH_SPEED * Math.min(1, slow + 0.2);
    p.x += p.dx * dsp * dt; p.y += p.dy * dsp * dt;
    p.ix = p.dx * dsp * 0.6; p.iy = p.dy * dsp * 0.6; // po uniku na lodzie jedzie się dalej
    addParticle({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.col.light, size: 6 });
  } else {
    var sp = p.hero.speed * (p.atkT > 0 ? 0.6 : 1) * (p.spT > 0 ? 0.75 : 1) * (p.stoneT > 0 ? 0.25 : 1) * (p.netT > 0 ? NET_SLOW : 1) * (p.chillT > 0 ? CHILL_SLOW : 1) * slow * windSlow(mx, my, WIND_SLOW);
    if (moving && ter && Math.random() < dt * 10) terrainPuff(ter, p.x, p.y + p.r * 0.6);
    if (ter === 'ice') { // ślizgawka: rozpędza się i hamuje powoli
      var gk = Math.min(1, dt * ICE_GRIP);
      p.ix += (mx * sp * 1.2 - p.ix) * gk; p.iy += (my * sp * 1.2 - p.iy) * gk;
    } else { p.ix = mx * sp; p.iy = my * sp; }
    p.x += (p.ix + p.kx) * dt; p.y += (p.iy + p.ky) * dt;
  }
  p.y += seaDrift(p.x, p.y) * dt; // fale na wybrzeżu spychają i wciągają
  var pkd = Math.min(1, dt * (ter === 'ice' ? 4 : 10));
  p.kx -= p.kx * pkd; p.ky -= p.ky * pkd;
  p.moving = moving;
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
  clampToView(p);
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
    var hw = windSlow(hs.vx, hs.vy, WIND_SHOT);
    hs.x += hs.vx * dt * hw; hs.y += hs.vy * dt * hw; hs.life -= dt; hs.rot += dt * 22;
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
        if (e.dead || e.air || e.spawnT > 0 || hs.hit.indexOf(e) >= 0) continue; // air: smok w locie
        var hp0 = e.body ? nearPart(e, hs.x, hs.y) : e, rr = hs.r + hp0.r;
        if (dist2(hs.x, hs.y, hp0.x, hp0.y) < rr * rr) {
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
  o.y = clamp(o.y, ARENA.y0 + o.r + (chase && o.hero ? 48 : 0), ARENA.y1 - o.r); // jeździec jest wysoki: nie wjeżdża pod paski u góry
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
    if (e.dead || e.air || e.spawnT > 0 || e.hits[p.slot] === p.swing) continue;
    var part = e.body ? nearPart(e, p.x, p.y) : e;
    var dx = part.x - p.x, dy = part.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > reach + part.r) continue;
    if (!full && d > p.r + part.r + 2 && Math.abs(angDiff(Math.atan2(dy, dx), p.face)) > arc / 2 + 0.25) continue;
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
  if ((e.type === 'snake' || e.type === 'penguin') && e.mode !== 'strike' && p && Math.abs(angDiff(Math.atan2(fy - e.y, fx - e.x), e.face)) < 1.1 && Math.random() < SHIELD_SNAKE) {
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
    if (e.type === 'yellow' || e.type === 'xbow' || e.type === 'toad' || e.type === 'dragonfly' || e.type === 'snakebow' || e.type === 'lemming' || ((e.type === 'grey' || e.type === 'pig' || e.type === 'gull' || e.type === 'mosquito' || e.type === 'gecko' || e.type === 'opossum') && Math.random() < 0.35)) dropPickup(e.x, e.y, 'ammo');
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
  if (land.boarding && (b.y < SHIPS.y0) !== (e.y < SHIPS.y0)) return null; // osłona na drugim statku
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
var ROAD_Y = 300, ROAD_HW = 52, CART_SPEED = 72, CART_SLOW = 24, CART_GOAL = 4300;
// ---------------------------------------------------------------------------
// Wioska: hieny łapią chomiki i wynoszą je poza planszę. Uderzony porywacz wypuszcza chomika.
// ---------------------------------------------------------------------------
var hamlet = null; // { folk: [chomiki], total, lost, max: przy ilu porwanych przegrywamy }
var HAMSTERS = 10, THIEF_SLOW = 0.42;
var HAMSTER_SAY = ['Dzień dobry!', 'Mam pełne policzki!', 'Pilnujcie nas!', 'Pyszne ziarenka!', 'Oj, hieny!', 'Jacy dzielni!'];
function hamsterSpot() { // wolne miejsce w środku wioski
  var x = 0, y = 0;
  for (var t = 0; t < 30; t++) { x = rand(ARENA.x0 + 200, ARENA.x1 - 190); y = rand(ARENA.y0 + 130, ARENA.y1 - 115); if (!blockedAt(x, y, 14)) break; }
  return [x, y];
}
function makeHamlet() {
  var v = { folk: [], total: HAMSTERS, lost: 0, max: HAMSTERS / 2 };
  for (var i = 0; i < HAMSTERS; i++) {
    var s = hamsterSpot();
    v.folk.push({ id: i + 1, x: s[0], y: s[1], r: i % 4 === 3 ? 7 : 9, kid: i % 4 === 3, v: i, face: 1, walk: 0, tx: s[0], ty: s[1], wait: rand(0, 2), by: 0, byHp: 0, safeT: 0, say: '', sayT: 0 });
  }
  return v;
}
function isThief(e) { var a = aiOf(e); return a === 'grey' || a === 'blue'; }
function hamsterBy(id) { for (var i = 0; i < hamlet.folk.length; i++) if (hamlet.folk[i].id === id) return hamlet.folk[i]; return null; }
function exitFor(e) { // najbliższy brzeg planszy
  var d = [e.x - ARENA.x0, ARENA.x1 - e.x, e.y - ARENA.y0, ARENA.y1 - e.y], b = 0;
  for (var i = 1; i < 4; i++) if (d[i] < d[b]) b = i;
  return [[-1, 0], [1, 0], [0, -1], [0, 1]][b];
}
function cutsBox(x0, y0, x1, y1, b, m) { // czy odcinek przechodzi przez chatkę (powiększoną o m)
  var t0 = 0, t1 = 1, D = [[x0, x1 - x0, b.x, b.w / 2 + m], [y0, y1 - y0, b.y, b.h / 2 + m]];
  for (var i = 0; i < 2; i++) {
    var q = D[i], lo = q[2] - q[3] - q[0], hi = q[2] + q[3] - q[0];
    if (Math.abs(q[1]) < 0.001) { if (lo >= 0 || hi <= 0) return false; continue; }
    var a = lo / q[1], c = hi / q[1];
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 < t1;
}
function aroundCottages(e, tx, ty) { // kierunek do celu, a gdy zasłania go chatka: do jej rogu
  var gx = tx, gy = ty;
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i], best = 1e9;
    if (b.kind !== 'cottage') continue;
    var room = Math.max(Math.abs(tx - b.x) - b.w / 2, Math.abs(ty - b.y) - b.h / 2); // cel stoi tuż przy ścianie: mniejszy margines
    if (!cutsBox(e.x, e.y, tx, ty, b, Math.min(e.r, room - 1))) continue;
    for (var k = 0; k < 4; k++) {
      var cx = b.x + (k % 2 ? 1 : -1) * (b.w / 2 + e.r + 7), cy = clamp(b.y + (k < 2 ? -1 : 1) * (b.h / 2 + e.r + 7), ARENA.y0 + e.r, ARENA.y1 - e.r);
      if (dist2(e.x, e.y, cx, cy) < 64 || cutsBox(e.x, e.y, cx, cy, b, e.r - 1)) continue; // już tu stoi albo nie ma przejścia
      var c = Math.sqrt(dist2(e.x, e.y, cx, cy)) + Math.sqrt(dist2(cx, cy, tx, ty)) + (cutsBox(cx, cy, tx, ty, b, 1) ? 120 : 0);
      if (c < best) { best = c; gx = cx; gy = cy; }
    }
    if (best < 1e9) break;
  }
  var dx = gx - e.x, dy = gy - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  return [dx / d, dy / d];
}
function thiefStep(e, tgt) { // kierunek marszu porywacza albo null (wtedy walczy jak zwykle)
  var go;
  if (e.carry) { go = aroundCottages(e, e.ex ? (e.ex < 0 ? ARENA.x0 : ARENA.x1) : e.x, e.ey ? (e.ey < 0 ? ARENA.y0 : ARENA.y1) : e.y); return [go[0] * THIEF_SLOW, go[1] * THIEF_SLOW]; }
  if (!isThief(e) || e.mode !== 'walk') return null;
  if (aiOf(e) === 'blue' && dist2(e.x, e.y, tgt.x, tgt.y) < 85 * 85) return null;
  var h = e.prey ? hamsterBy(e.prey) : null;
  if (!h || h.by || h.safeT > 0) {
    var free = hamlet.folk.filter(function (q) { return !q.by && q.safeT <= 0; });
    if (!free.length) { e.prey = 0; return null; }
    h = free[Math.floor(Math.random() * free.length)]; e.prey = h.id;
  }
  go = aroundCottages(e, h.x, h.y);
  return [go[0] * 0.8, go[1] * 0.8];
}
function freeHamster(h, e) {
  var who = nearestPlayer(h.x, h.y);
  h.by = 0; h.safeT = 2.5; h.say = 'Dziękuję!'; h.sayT = 1.6; h.wait = 0;
  if (e) { e.carry = 0; e.prey = 0; e.grabT = e.t + 1.5; // przez chwilę nikogo nie złapie
    h.x = e.x; h.y = e.y + 4; }
  clampToArena(h); pushOut(h);
  if (who) { who.score += 20; addText(h.x, h.y - 40, '+20', '#7dffb0', 15); }
  SND.rescue();
}
function updateHamlet(dt) {
  var v = hamlet, i, j, h, e, dx, dy, d;
  for (i = v.folk.length - 1; i >= 0; i--) {
    h = v.folk[i];
    h.safeT = Math.max(0, h.safeT - dt); h.sayT = Math.max(0, h.sayT - dt);
    if (h.sayT <= 0) h.say = '';
    if (h.by) {
      e = null;
      for (j = 0; j < enemies.length; j++) if (enemies[j].id === h.by) e = enemies[j];
      if (!e || e.dead || e.hp < h.byHp) { freeHamster(h, e); continue; }
      h.x = e.x; h.y = e.y + 1; h.walk += dt * 14;
      if (e.x <= ARENA.x0 + e.r + 3 || e.x >= ARENA.x1 - e.r - 3 || e.y <= ARENA.y0 + e.r + 3 || e.y >= ARENA.y1 - e.r - 3) { // wywleczony poza planszę
        e.dead = true; v.folk.splice(i, 1); v.lost++;
        addText(clamp(e.x, 90, W - 90), clamp(e.y, 110, H - 30), 'PORWANY!', '#ff6b6b', 20); SND.down(); fxShake(4);
        if (v.lost >= v.max && state === 'play' && waveState === 'fight') { villageLost = true; allHeroesDown(); }
      }
      continue;
    }
    var scare = null, sd = 80 * 80;
    for (j = 0; j < enemies.length; j++) {
      e = enemies[j];
      if (e.dead || e.spawnT > 0 || e.carry || !isThief(e)) continue;
      d = dist2(e.x, e.y, h.x, h.y);
      if (waveState === 'fight' && h.safeT <= 0 && e.mode === 'walk' && e.t > (e.grabT || 0) && d < (e.r + h.r + 3) * (e.r + h.r + 3)) { // złapany
        var ex = exitFor(e);
        h.by = e.id; h.byHp = e.hp; h.say = 'RATUNKU!'; h.sayT = 9; e.carry = h.id; e.ex = ex[0]; e.ey = ex[1]; e.blockT = 0;
        SND.pickMouse(); break;
      }
      if (d < sd) { sd = d; scare = e; }
    }
    if (h.by) continue;
    if (scare) { // ucieka przed hieną, ale wolniej od niej
      dx = h.x - scare.x; dy = h.y - scare.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      dx = dx / d + ((ARENA.x0 + ARENA.x1) / 2 - h.x) / 600; dy = dy / d + ((ARENA.y0 + ARENA.y1) / 2 - h.y) / 300; h.wait = 0; h.tx = h.x; h.ty = h.y;
    } else if (h.wait > 0) { h.wait -= dt; if (!h.say && Math.random() < dt * 0.09) { h.say = HAMSTER_SAY[Math.floor(Math.random() * HAMSTER_SAY.length)]; h.sayT = 2.2; } continue; }
    else {
      dx = h.tx - h.x; dy = h.ty - h.y; h.goT = (h.goT || 0) - dt;
      if (dx * dx + dy * dy < 100 || h.goT <= 0) { var sp = hamsterSpot(); h.tx = sp[0]; h.ty = sp[1]; h.goT = 6; h.wait = rand(0.5, 2.5); continue; }
    }
    d = Math.sqrt(dx * dx + dy * dy) || 1;
    var vel = scare ? 48 : 34;
    h.x += dx / d * vel * dt; h.y += dy / d * vel * dt; h.walk += dt * (scare ? 16 : 9); h.face = dx >= 0 ? 1 : -1;
    clampToArena(h); pushOut(h);
  }
}

// ---------------------------------------------------------------------------
// Sawanny Burz: tornado przechodzi przez planszę, rani i rozrzuca wszystkich (hieny też)
// ---------------------------------------------------------------------------
var storm = null; // { t: za ile następne, n: numer tornada, tw: samo tornado albo null }
var TORNADO_R = 42, TORNADO_SPEED = 150, TORNADO_WARN = 2, TOSS_TIME = 0.95;
function updateStorm(dt) {
  var s = storm, w = s.tw, i, o, rr;
  if (!w) {
    if (waveState !== 'fight') return;
    s.t -= dt;
    if (s.t > 0) return;
    var d = Math.random() < 0.5 ? 1 : -1;
    s.n++;
    s.tw = { x: d > 0 ? ARENA.x0 + 6 : ARENA.x1 - 6, y0: rand(ARENA.y0 + 120, ARENA.y1 - 110), y: 0, dir: d, ph: rand(0, 6), wait: TORNADO_WARN };
    s.tw.y = tornadoY(s.tw);
    SND.surf(); SND.roar();
    return;
  }
  if (waveState !== 'fight') { s.tw = null; s.t = rand(6, 9); return; } // po walce burza cichnie
  if (w.wait > 0) { w.wait -= dt; return; } // najpierw ostrzeżenie przy brzegu
  w.x += w.dir * TORNADO_SPEED * dt; w.y = tornadoY(w);
  w.hum = (w.hum || 0) - dt; if (w.hum <= 0) { w.hum = 0.8; SND.surf(); }
  if (w.x < ARENA.x0 - 50 || w.x > ARENA.x1 + 50) { s.tw = null; s.t = rand(10, 16); return; }
  for (i = 0; i < players.length; i++) {
    o = players[i]; rr = TORNADO_R + o.r * 0.4;
    if (o.down || o.toss || o.dashT > 0 || o.twN === s.n || dist2(o.x, o.y, w.x, w.y) > rr * rr) continue; // unikiem da się przez nie przeskoczyć
    o.twN = s.n;
    hurtPlayer(o, 1, w.x, w.y);
    if (!o.down) { tossAway(o, w); addText(o.x, o.y - 40, 'AAAA!', '#ffe9a0', 18); }
  }
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i]; rr = TORNADO_R + o.r * 0.4;
    if (o.dead || o.air || o.spawnT > 0 || o.twN === s.n || dist2(o.x, o.y, w.x, w.y) > rr * rr) continue;
    o.twN = s.n; o.air = true; o.mode = 'walk'; o.modeT = 0;
    tossAway(o, w);
  }
}
function tornadoY(w) { return clamp(w.y0 + Math.sin(w.x * 0.011 + w.ph) * 85, ARENA.y0 + 50, ARENA.y1 - 30); }
function tossAway(o, w) { // wyrzuca w losowe wolne miejsce
  var x = o.x, y = o.y;
  for (var t = 0; t < 20; t++) {
    var a = rand(0, Math.PI * 2), d = rand(190, 400);
    x = clamp(w.x + Math.cos(a) * d, ARENA.x0 + 40, ARENA.x1 - 40); y = clamp(w.y + Math.sin(a) * d, ARENA.y0 + 40, ARENA.y1 - 40);
    if (dist2(x, y, o.x, o.y) > 150 * 150 && !blockedAt(x, y, 24)) break;
  }
  o.toss = { x0: o.x, y0: o.y, x1: x, y1: y, k: 0 };
  o.kx = o.ky = 0; SND.dash();
}
function moveToss(o, dt) { // zwraca false, gdy już spadł
  var q = o.toss;
  q.k = Math.min(1, q.k + dt / TOSS_TIME);
  o.x = q.x0 + (q.x1 - q.x0) * q.k; o.y = q.y0 + (q.y1 - q.y0) * q.k;
  if (q.k < 1) return true;
  o.toss = null; o.kx = o.ky = 0;
  clampToArena(o); pushOut(o);
  burst(o.x, o.y + 8, 10, '#d9c38a', 150, 4); SND.wood();
  return false;
}

// ---------------------------------------------------------------------------
// Pościg: plansza przesuwa się sama, bohaterowie i król jadą na koniach, a goni ich Wiwerna.
// W locie nie da się jej trafić; co chwilę ląduje, żeby odpocząć, i wtedy wszyscy jadą wolniej.
// ---------------------------------------------------------------------------
var chase = null; // { dist, speed }
var CHASE_SPEED = 175, CHASE_SLOW = 80, CHASE_SPAN = 1050, CRASH_TIME = 0.7;
var WYV_FLY = 6.5, WYV_REST = 6.5, WYV_LAND = 1.1, WYV_LAND_R = 78, WYV_DIVE = 0.8, WYV_LANE = 40, WYV_BITE = 100, WYV_ARC = 1.5;
function chaseItems() { return obstacles.concat(slows, pools); }
function updateChase(dt) {
  var c = chase, i, j, p, o, b = null, X0 = ARENA.x0;
  for (i = 0; i < enemies.length; i++) if (enemies[i].type === 'wyvern') b = enemies[i];
  var want = waveState === 'clear' ? 0 : (b && !b.air && b.mode !== 'walk' ? CHASE_SLOW : CHASE_SPEED);
  c.speed += (want - c.speed) * Math.min(1, dt * 1.6);
  if (!want && c.speed < 2) c.speed = 0;
  var dx = c.speed * dt;
  c.dist += dx;
  for (i = 0; i < players.length; i++) {
    p = players[i];
    p.crashT = Math.max(0, (p.crashT || 0) - dt);
    if (p.dashT <= 0) { // w krzaku i w wodzie koń zwalnia, więc zostaje w tyle; po zderzeniu też
      p.x -= dx * (1 - (TERRAIN_SLOW[terrainAt(p.x, p.y)] || 1));
      if (p.crashT > 0) p.x -= dx * 0.9;
      if (p.x < X0 + p.r) p.x = X0 + p.r;
      if (!p.down && p.inv <= 0) for (j = 0; j < obstacles.length; j++) {
        o = obstacles[j];
        var rr = o.r + p.r * 0.7;
        if (o.scroll && dist2(p.x, p.y, o.x, o.y) < rr * rr) { crashInto(p, o); break; }
      }
    }
    if (c.speed > 40 && Math.random() < dt * 7) addParticle({ x: p.x - 22, y: p.y + 13, vx: -30, vy: -25, life: 0.45, max: 0.45, col: '#d9c38a', size: 5 }); // kurz spod kopyt
  }
  if (dx <= 0) return;
  FX.scroll(dx);
  for (i = pickups.length - 1; i >= 0; i--) { pickups[i].x -= dx; if (pickups[i].x < X0 + 14) pickups.splice(i, 1); }
  var items = chaseItems();
  for (i = 0; i < items.length; i++) {
    o = items[i];
    if (!o.scroll) continue;
    o.x -= dx;
    if (o.x > X0 - 95) continue;
    for (var t = 0; t < 12; t++) { // wraca z prawej w nowym miejscu, z odstępem na przejazd
      var nx = o.x + CHASE_SPAN + rand(0, 40), ny = rand(ARENA.y0 + 36, ARENA.y1 - 22), ok = true;
      for (j = 0; j < items.length; j++) if (items[j] !== o && dist2(nx, ny, items[j].x, items[j].y) < 112 * 112) { ok = false; break; }
      if (ok || t === 11) { o.x = nx; o.y = ny; o.v = Math.random(); break; }
    }
  }
}
function crashInto(p, o) { // koń wpada na drzewo albo kamień
  addText(p.x, p.y - 54, 'BUM!', '#ffd0a0', 18);
  hurtPlayer(p, 1, o.x, o.y);
  p.kx = -330; p.crashT = CRASH_TIME;
  burst(p.x + 16, p.y, 8, '#9b6b3a', 150); SND.wood(); SND.neigh();
}
function updateChaseKing(dt) { // król jedzie z przodu, omija przeszkody, kule ognia i nurkującą Wiwernę
  var k = king, i, o, vy = 0, items = chaseItems();
  k.inv = Math.max(0, k.inv - dt); k.hurtT = Math.max(0, k.hurtT - dt); k.hopT = Math.max(0, (k.hopT || 0) - dt);
  if (k.down) return;
  function dodge(x, y, reach, wide, w) { // im bliżej, tym mocniej skręca
    var ax = x - k.x, ay = k.y - y;
    if (ax < -40 || ax > reach || Math.abs(ay) > wide) return;
    var side = ay >= 0 ? 1 : -1;
    if (y - ARENA.y0 < wide) side = 1; else if (ARENA.y1 - y < wide) side = -1; // przy brzegu objeżdża od środka
    vy += side * w * (1.2 - Math.max(0, ax) / reach);
  }
  for (i = 0; i < items.length; i++) {
    o = items[i];
    if (!o.scroll) continue;
    dodge(o.x, o.y, 230, (o.ry || o.r) + 34, 1.4);
    if (o.r && o.kind !== 'bush' && k.hopT <= 0 && o.x - k.x < 46 && o.x > k.x && Math.abs(o.y - k.y) < o.r + 14) { k.hopT = 0.45; SND.dash(); } // nie zdążył: przeskakuje
  }
  for (i = 0; i < hazards.length; i++) if (!hazards[i].done) dodge(hazards[i].x + 30, hazards[i].y, 90, 62, 1.3);
  k.panic = 0.2;
  for (i = 0; i < enemies.length; i++) {
    o = enemies[i];
    if (o.type === 'wyvern' && !o.dead && (o.mode === 'wind' || o.mode === 'dive')) { k.panic = 1; if (Math.abs(o.ly - k.y) < 80) vy += (k.y >= o.ly ? 1 : -1) * 0.8; }
  }
  vy += ((ARENA.y0 + ARENA.y1) / 2 - k.y) / 420;
  k.vy = (k.vy || 0) + (clamp(vy, -1, 1) * 150 - (k.vy || 0)) * Math.min(1, dt * 6);
  var gx = ARENA.x1 - 170 + Math.sin(chase.dist * 0.004) * 45;
  k.x += (clamp(gx - k.x, -70, 70) + k.kx) * dt; k.y += (k.vy + k.ky) * dt;
  k.kx -= k.kx * Math.min(1, dt * 8); k.ky -= k.ky * Math.min(1, dt * 8);
  k.face = 0.35;
  clampToArena(k);
  k.cryT -= dt;
  if (k.cryT <= 0 && waveState === 'fight') { k.cryT = rand(4, 7); addText(k.x, k.y - 80, ['RATUNKU!', 'SZYBCIEJ, KONIKU!', 'ONA MNIE GONI!'][Math.floor(Math.random() * 3)], '#ffe9a0', 15); }
}
function wyvernPrey() { // połowa ataków leci w króla, połowa w bohaterów
  var up = [], i;
  for (i = 0; i < players.length; i++) if (!players[i].down && !players[i].king) up.push(players[i]);
  if (king && !king.down && (!up.length || Math.random() < 0.5)) return king;
  return up.length ? up[Math.floor(Math.random() * up.length)] : null;
}
function updateWyvern(e, dt) {
  var i, p, k = king, lead = k && !k.down ? k : wyvernPrey(), prey;
  function glide(x, y, sp) { // leci w stronę punktu
    var dx = x - e.x, dy = y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1, m = Math.min(d, sp * dt);
    e.x += dx / d * m; e.y += dy / d * m;
  }
  var high = { fly: 95, wind: 95, dive: 34, land: 0 }[e.mode] || 0;
  e.z = (e.z || 0) + (high - (e.z || 0)) * Math.min(1, dt * (e.mode === 'land' ? 3.5 : 5));
  e.modeT -= dt;
  if (e.air) e.kx = e.ky = 0;
  if (e.mode === 'walk') { // wzbija się na początku walki
    e.mode = 'fly'; e.air = true; e.flyT = WYV_FLY; e.cd = 1.5; e.face = 0; SND.screech();
  } else if (e.mode === 'fly') { // krąży za królem
    e.flyT -= dt; e.cd -= dt; e.face = 0;
    if (lead) glide(lead.x - 230 + Math.sin(e.t * 0.9) * 120, clamp(lead.y + Math.sin(e.t * 1.4) * 130, ARENA.y0 + 125, ARENA.y1 - 40), 230);
    if (e.flyT <= 0) { // opada z sił
      e.mode = 'land'; e.modeT = WYV_LAND; e.sx = e.x; e.sy = e.y;
      e.lx = clamp(lead ? lead.x - rand(170, 300) : W / 2, ARENA.x0 + 200, ARENA.x1 - 220); e.ly = rand(ARENA.y0 + 130, ARENA.y1 - 120);
      SND.screech();
    } else if (e.cd <= 0) {
      e.atkN++; prey = wyvernPrey();
      if (!prey) return;
      if (e.atkN % 2) { e.mode = 'wind'; e.modeT = 0.95; e.lx = prey.x; e.ly = prey.y; SND.roar(); } // zaraz zanurkuje
      else { // kule ognia: jedna w króla, po jednej w bohaterów i kilka obok
        var n = players.length + (diff >= 3 ? 3 : 1);
        for (i = 0; i < n; i++) {
          p = i < players.length ? players[i] : null;
          if (p && p.down) continue;
          var ft = 1 + i * 0.14;
          hazards.push({ kind: 'flame', x: p ? p.x : clamp(prey.x + rand(-170, 170), ARENA.x0 + 30, ARENA.x1 - 30), y: p ? p.y : clamp(prey.y + rand(-140, 140), ARENA.y0 + 30, ARENA.y1 - 20), r: 32, t: ft, max: ft, done: false });
        }
        SND.spell(); e.cd = rand(1.7, 2.4);
      }
    }
  } else if (e.mode === 'wind') { // czerwony pas pokazuje, którędy przeleci
    e.face = e.lx >= e.x ? 0 : Math.PI;
    if (e.modeT <= 0) {
      var ang = Math.atan2(e.ly - e.y, e.lx - e.x);
      e.mode = 'dive'; e.modeT = WYV_DIVE; e.sx = e.x; e.sy = e.y;
      e.lx = clamp(e.lx + Math.cos(ang) * 110, ARENA.x0 + e.r, ARENA.x1 - e.r); e.ly = clamp(e.ly + Math.sin(ang) * 110, ARENA.y0 + e.r, ARENA.y1 - e.r);
      SND.screech();
    }
  } else if (e.mode === 'dive') {
    var q = clamp(1 - e.modeT / WYV_DIVE, 0, 1);
    e.x = e.sx + (e.lx - e.sx) * q; e.y = e.sy + (e.ly - e.sy) * q;
    if (q > 0.15) for (i = 0; i < players.length; i++) {
      p = players[i];
      if (!p.down && dist2(p.x, p.y, e.x, e.y) < (WYV_LANE + p.r * 0.5) * (WYV_LANE + p.r * 0.5)) hurtPlayer(p, e.dmg, e.x, e.y);
    }
    if (e.modeT <= 0) { e.mode = 'fly'; e.cd = rand(1.4, 2.1); }
  } else if (e.mode === 'land') {
    var g = clamp(1 - e.modeT / WYV_LAND, 0, 1), gg = g * g * (3 - 2 * g);
    e.x = e.sx + (e.lx - e.sx) * gg; e.y = e.sy + (e.ly - e.sy) * gg;
    if (e.modeT <= 0) {
      e.air = false; e.z = 0; e.mode = 'rest'; e.modeT = WYV_REST; e.cd = 1.8; e.biteT = 0; e.face = 0;
      fxShake(9); SND.slam(); burst(e.x, e.y + 14, 28, '#d9c38a', 280, 6);
      addText(e.x, e.y - 74, 'ZMĘCZYŁA SIĘ! ATAKUJCIE!', '#ffe066', 18);
      for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < WYV_LAND_R * WYV_LAND_R) hurtPlayer(players[i], e.dmg, e.x, e.y);
    }
  } else if (e.mode === 'rest') { // biegnie po ziemi i nabiera sił: teraz można ją bić
    if (lead && lead.x - e.x > 150) e.x += 26 * dt;
    if (e.biteT > 0) {
      e.biteT -= dt;
      if (e.biteT <= 0) { // kłapie paszczą
        SND.enemySwing(); e.cd = rand(1.5, 2.3); e.snapT = 0.25;
        for (i = 0; i < players.length; i++) {
          p = players[i];
          if (p.down || dist2(p.x, p.y, e.x, e.y) > (WYV_BITE + p.r * 0.5) * (WYV_BITE + p.r * 0.5) || Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.biteA)) > WYV_ARC / 2) continue;
          if (shieldBlocks(p, e.x, e.y)) showBlock(p, (p.x + e.x) / 2, (p.y + e.y) / 2); else hurtPlayer(p, e.dmg, e.x, e.y);
        }
      }
    } else {
      e.snapT = Math.max(0, (e.snapT || 0) - dt); e.cd -= dt;
      prey = nearestPlayer(e.x, e.y);
      if (e.cd <= 0 && e.modeT > 1 && prey && dist2(prey.x, prey.y, e.x, e.y) < 115 * 115) { e.biteA = Math.atan2(prey.y - e.y, prey.x - e.x); e.face = prey.x >= e.x ? 0 : Math.PI; e.biteT = 0.8; }
    }
    if (e.modeT <= 0) { // odpoczęła: podmuch skrzydeł odpycha i leci dalej
      e.mode = 'fly'; e.air = true; e.flyT = WYV_FLY + rand(-0.8, 1); e.cd = 1.6; e.biteT = 0;
      SND.screech(); burst(e.x, e.y + 10, 24, '#efe0b0', 300, 5);
      for (i = 0; i < players.length; i++) {
        p = players[i];
        if (p.king || p.down || dist2(p.x, p.y, e.x, e.y) > 130 * 130) continue;
        var wa = Math.atan2(p.y - e.y, p.x - e.x); p.kx = Math.cos(wa) * 330; p.ky = Math.sin(wa) * 330;
      }
    }
  }
}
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
  var go = waveState === 'fight' && !c.done; // sam jedzie powolutku, a gdy ktoś na nim siedzi, przyspiesza
  c.speed += ((go ? (c.aboard ? CART_SPEED : CART_SLOW) : 0) - c.speed) * Math.min(1, dt * (go ? 1.5 : 3));
  if (!go && c.speed < 0.5) c.speed = 0;
  var fast = go && c.aboard > 0;
  if (fast && !c.rolling) { SND.wood(); SND.creak(); } // wóz przyspiesza, koła skrzypią
  c.rolling = fast;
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
  return pickWeighted([['pig', 3], ['boar', 2.4], ['spearpig', 1.6], ['tusker', 0.25 + lvl() * 0.02]]);
}

// --- Bitwa!: Lisi Legion (lisy jak rzymscy legioniści) walczy razem z bohaterami przeciw świniom
// Każdy bohater ma swoich trzech (owner = slot gracza): idą za nim i tylko on może ich podnieść.
var allies = [], ALLY_HP = 10, SQUAD = [{ x: -40, y: -34 }, { x: -40, y: 34 }, { x: 44, y: 0 }], SQUAD_GUARD = 210, SQUAD_LEASH = 260;
function makeLegionary(x, y, p, k) {
  return { id: nextId++, owner: p.slot, k: k, ally: true, npc: true, x: x, y: y, hx: x, hy: y, r: 14, hp: ALLY_HP, maxhp: ALLY_HP, inv: 0.5, dashT: 0, spT: 0, down: false,
    kx: 0, ky: 0, face: 0, walk: 0, atkT: 0, cd: rand(0.3, 1.2), hurtT: 0, revive: 0, ammo: 99, score: 0, kills: 0, stoneT: 0, t: rand(0, 5),
    col: { main: '#c0392b', light: '#ffb36b' }, hero: { shield: true, top: 30 } };
}
function makeSquad(p) {
  for (var k = 0; k < SQUAD.length; k++) { var a = makeLegionary(p.x + SQUAD[k].x, p.y + SQUAD[k].y, p, k); clampToArena(a); pushOut(a); allies.push(a); }
}
function hurtAlly(a, dmg, fx, fy) {
  if (a.down || a.inv > 0) return;
  a.hp -= dmg; a.inv = 0.6; a.hurtT = 0.3;
  var ang = Math.atan2(a.y - fy, a.x - fx);
  a.kx = Math.cos(ang) * 200; a.ky = Math.sin(ang) * 200;
  burst(a.x, a.y, 6, '#e07b2e', 140);
  if (a.hp <= 0) { a.hp = 0; a.down = true; a.revive = 0; addText(a.x, a.y - 34, 'RANNY LEGIONISTA!', playerBySlot(a.owner) ? playerBySlot(a.owner).col.light : '#ffb36b', 14); SND.down(); }
}
function updateAllies(dt) {
  var i, j, a, e;
  for (i = 0; i < allies.length; i++) {
    a = allies[i];
    a.t += dt; a.inv = Math.max(0, a.inv - dt); a.hurtT = Math.max(0, a.hurtT - dt); a.atkT = Math.max(0, a.atkT - dt);
    var own = playerBySlot(a.owner);
    if (a.down) { // ranny: na nogi stawia go tylko jego bohater, stojąc obok
      var helper = own && !own.down && dist2(a.x, a.y, own.x, own.y) < (a.r + own.r + 24) * (a.r + own.r + 24) ? own : null;
      if (helper) {
        a.revive += dt;
        if (a.revive >= REVIVE_TIME) {
          a.down = false; a.hp = 4; a.inv = 1.5; a.revive = 0; helper.score += 30;
          addText(a.x, a.y - 34, 'DO BOJU!', '#7dffb0', 16); burst(a.x, a.y, 14, '#ffb36b', 160); SND.revive();
        }
      } else a.revive = Math.max(0, a.revive - dt);
      continue;
    }
    // szyk przy bohaterze; atakują tylko wrogów blisko niego, a kto się oddalił, najpierw wraca
    if (own) { a.hx = clamp(own.x + SQUAD[a.k].x, ARENA.x0 + a.r, ARENA.x1 - a.r); a.hy = clamp(own.y + SQUAD[a.k].y, ARENA.y0 + a.r, ARENA.y1 - a.r); }
    var best = null, bd = 1e12, away = own && dist2(a.x, a.y, own.x, own.y) > SQUAD_LEASH * SQUAD_LEASH;
    for (j = 0; j < enemies.length; j++) {
      e = enemies[j];
      if (e.dead || e.spawnT > 0) continue;
      var d2 = dist2(a.x, a.y, e.x, e.y), rch = a.r + e.r + 26;
      if (own && d2 > rch * rch && (away || dist2(own.x, own.y, e.x, e.y) > SQUAD_GUARD * SQUAD_GUARD)) continue;
      if (d2 < bd) { bd = d2; best = e; }
    }
    var mvx = 0, mvy = 0, tx, ty, d;
    if (best) { tx = best.x; ty = best.y; } else { tx = a.hx; ty = a.hy; }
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
      var fs = Math.min(230, 60 + d * 2.2); // im dalej od szyku, tym szybciej dogania
      mvx = dx / d * fs; mvy = dy / d * fs;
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
function squadUp(slot) { var n = 0; for (var i = 0; i < allies.length; i++) if (allies[i].owner === slot && !allies[i].down) n++; return n; }

// ---------------------------------------------------------------------------
// Napad na Jeleniowo: miasto większe niż ekran. Dwie ulice krzyżują się na środku, wzdłuż nich stoją kamieniczki,
// za nimi są podwórka (wchodzi się bramami między domami), a prawa dolna ćwiartka to park otoczony domami.
// ---------------------------------------------------------------------------
var TOWN = {
  w: 1960, h: 1420, cx: 980, cy: 739, hw: 80, // środek skrzyżowania i połowa szerokości ulic
  park: { x0: 1160, y0: 919, x1: 1826, y1: 1308 },
  houses: [], props: [],
  // miejsca band: na ulicach, podwórkach i w parku
  gangs: [[640, 739], [980, 520], [980, 200], [600, 350], [180, 300], [1440, 380], [1330, 739], [1780, 739], [980, 1010], [560, 1130], [200, 1180], [980, 1320], [1330, 1110], [1650, 1130]]
};
(function () {
  var H0 = [ // x0, y0, x1, y1
    // lewa górna ćwiartka: wzdłuż ulicy poziomej, wzdłuż pionowej, tył podwórka, dom na podwórku
    [34, 549, 190, 659], [194, 549, 340, 659], [410, 549, 560, 659], [564, 549, 720, 659], [724, 549, 900, 659],
    [790, 80, 900, 200], [790, 268, 900, 400], [790, 404, 900, 545],
    [120, 80, 280, 180], [284, 80, 430, 180], [560, 80, 700, 180], [330, 300, 480, 405],
    // prawa górna
    [1060, 549, 1220, 659], [1224, 549, 1370, 659], [1374, 549, 1520, 659], [1590, 549, 1750, 659], [1754, 549, 1926, 659],
    [1060, 80, 1170, 215], [1060, 219, 1170, 350], [1060, 420, 1170, 545],
    [1260, 80, 1420, 180], [1500, 80, 1650, 180], [1654, 80, 1800, 180], [1580, 300, 1740, 405],
    // lewa dolna
    [34, 819, 180, 929], [184, 819, 330, 929], [400, 819, 550, 929], [554, 819, 720, 929], [724, 819, 900, 929],
    [790, 933, 900, 1070], [790, 1140, 900, 1270], [790, 1274, 900, 1398],
    [90, 1298, 250, 1398], [254, 1298, 400, 1398], [500, 1298, 660, 1398], [300, 1050, 460, 1155],
    // prawa dolna: domy dookoła parku
    [1060, 819, 1200, 919], [1290, 819, 1430, 919], [1434, 819, 1580, 919], [1584, 819, 1740, 919], [1744, 819, 1926, 919],
    [1060, 923, 1160, 1040], [1060, 1130, 1160, 1260], [1060, 1264, 1160, 1398],
    [1826, 923, 1926, 1060], [1826, 1064, 1926, 1200], [1826, 1204, 1926, 1398],
    [1164, 1308, 1320, 1398], [1324, 1308, 1480, 1398], [1484, 1308, 1650, 1398], [1654, 1308, 1822, 1398]
  ], i, h;
  for (i = 0; i < H0.length; i++) { h = H0[i]; TOWN.houses.push({ kind: 'townhouse', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: (i * 0.618) % 1 }); }
  // drzewa w parku i na podwórkach, beczki, studnie; stoją zawsze w tym samym miejscu
  var T0 = [[1215, 975], [1330, 965], [1450, 985], [1570, 965], [1700, 975], [1780, 1050], [1220, 1090], [1210, 1230], [1330, 1255], [1440, 1200], [1580, 1250], [1700, 1260], [1785, 1180], [1390, 1060], [1625, 1055],
    [90, 250], [230, 430], [560, 270], [700, 330], [690, 480], [1250, 300], [1350, 480], [1840, 260], [1850, 450], [90, 1040], [230, 990], [640, 1040], [690, 1230], [90, 1240]];
  for (i = 0; i < T0.length; i++) TOWN.props.push({ kind: 'tree', x: T0[i][0], y: T0[i][1], r: 13, v: (i * 0.37) % 1 });
  var B0 = [[366, 245], [500, 480], [1230, 210], [1560, 470], [760, 960], [420, 1010], [770, 230], [1900, 640 + 40], [60, 800], [920, 1385]];
  for (i = 0; i < B0.length; i++) TOWN.props.push({ kind: 'barrel', x: B0[i][0], y: B0[i][1], r: 12, v: (i * 0.29) % 1 });
  TOWN.props.push({ kind: 'fountain', x: 1505, y: 1115, r: 36 }, { kind: 'well', x: 620, y: 420, r: 20 }, { kind: 'well', x: 1420, y: 260, r: 20 }, { kind: 'well', x: 560, y: 1200, r: 20 });
})();
// Jeleniowo w dzień: lobby. Cztery sklepy przy rynku, domy mieszkańców, ogródki, staw i brama na wyprawę po prawej.
var HOME = {
  w: 1500, h: 1060, cy: 540, hw: 80, plaza: { x: 680, y: 665, r: 150 }, spawn: { x: 680, y: 520 }, gate: { x: 1466, y: 540 },
  shops: [ // x, y = próg; id: co się tam zmienia
    { id: 'hero', name: 'FRYZJER', x: 300, y: 440 }, { id: 'wpn', name: 'ZBROJMISTRZ', x: 540, y: 440 },
    { id: 'rng', name: 'ŁUCZARZ', x: 800, y: 440 }, { id: 'fit', name: 'KRAWIEC', x: 1060, y: 440 }],
  pond: { x: 1170, y: 745, rx: 118, ry: 52 }, garden: { x0: 90, y0: 665, x1: 400, y1: 800 },
  houses: [], props: []
};
(function () {
  var i, h, S = HOME.shops, H0 = [[60, 84, 200, 184], [240, 84, 380, 184], [440, 84, 600, 184], [680, 84, 820, 184], [880, 84, 1040, 184], [1100, 84, 1240, 184], [1290, 84, 1430, 184],
    [44, 306, 170, 440], [70, 850, 220, 955], [280, 850, 430, 955], [900, 850, 1060, 955], [1110, 850, 1250, 955], [1300, 850, 1440, 955]];
  for (i = 0; i < S.length; i++) HOME.houses.push({ kind: 'townhouse', shop: S[i].id, x: S[i].x, y: S[i].y - 70, w: 172, h: 140, v: (i * 0.29 + 0.1) % 1 });
  for (i = 0; i < H0.length; i++) { h = H0[i]; HOME.houses.push({ kind: 'townhouse', x: (h[0] + h[2]) / 2, y: (h[1] + h[3]) / 2, w: h[2] - h[0], h: h[3] - h[1], v: (i * 0.618 + 0.2) % 1 }); }
  var T0 = [[420, 330], [670, 330], [930, 330], [1190, 330], [1290, 390], [1390, 350], [420, 235], [1000, 240], [60, 250], [1440, 260], [480, 830], [860, 800], [560, 985], [780, 985], [1010, 690], [1330, 700], [1400, 790], [1060, 820], [50, 830], [470, 690], [1290, 810]];
  for (i = 0; i < T0.length; i++) HOME.props.push({ kind: 'tree', x: T0[i][0], y: T0[i][1], r: 13, v: (i * 0.37) % 1 });
  HOME.props.push({ kind: 'fountain', x: HOME.plaza.x, y: HOME.plaza.y, r: 36 }, { kind: 'well', x: 250, y: 245, r: 20 },
    { kind: 'barrel', x: 646, y: 428, r: 12, v: 0.2 }, { kind: 'barrel', x: 910, y: 430, r: 12, v: 0.6 },
    { kind: 'pond', x: HOME.pond.x, y: HOME.pond.y, w: 200, h: 78 });
})();
function townMap(L) { return L.home ? HOME : TOWN; }
var town = null; // { left, gangs: [{ x, y, q: [typy], out, live }] }: q = kto czeka, out = już stoją na ulicy, live = jeszcze nie pokonani
var cam = { x: 0, y: 0 }; // lewy górny róg ekranu na mapie; tylko w Jeleniowie coś innego niż 0
var NAV = { cell: 20, cols: 0, rows: 0, block: [], dist: [], t: 0 }; // siatka do szukania drogi (tylko u gospodarza)
function buildTown(L, seed) {
  function sr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var obs = TOWN.houses.concat(TOWN.props), i;
  var C = [[450, 260], [150, 480], [740, 300], [1300, 420], [1700, 480], [1500, 250], [500, 1010], [180, 1120], [700, 1130], [860, 80 + 160], [1250, 1270], [1760, 960]]; // skrzynie z monetami i kołczanami
  for (i = 0; i < C.length; i++) { var rr = 18 + sr() * 4; obs.push({ kind: 'crate', x: C[i][0], y: C[i][1], w: rr * 1.8, h: rr * 1.5, hp: 5, maxhp: 5, hits: {}, archers: 0, v: sr(), breakable: true }); }
  return { obstacles: obs, stream: null, land: L, slows: [], castle: null, pools: [], islands: [], seed: seed };
}
function makeTown(q) { // rozdziela wrogów na bandy
  var g = [], i;
  for (i = 0; i < TOWN.gangs.length; i++) g.push({ x: TOWN.gangs[i][0], y: TOWN.gangs[i][1], q: [], out: false, live: true });
  for (i = 0; i < q.length; i++) g[i % g.length].q.push(q[i]);
  return { gangs: g, left: g.length };
}
function gangsLeft() { // ile band jeszcze zostało (także te, które już walczą); przy okazji odświeża ich miejsce na planie
  var n = 0, i, g;
  if (!town) return 0;
  for (i = 0; i < town.gangs.length; i++) { g = town.gangs[i]; g.live = !g.out && g.q.length > 0; }
  for (i = 0; i < enemies.length; i++) if (!enemies[i].dead) { g = town.gangs[enemies[i].gang]; if (!g.live) { g.live = true; g.x = Math.round(enemies[i].x); g.y = Math.round(enemies[i].y); } }
  for (i = 0; i < town.gangs.length; i++) if (town.gangs[i].live) n++;
  town.left = n;
  return n;
}
function wakeGang(e) {
  if (!e.awake) addText(e.x, e.y - 40, 'BRAĆ ICH!', '#ffb09a', 15);
  for (var i = 0; i < enemies.length; i++) if (enemies[i].gang === e.gang) enemies[i].awake = true;
}
function updateTown(dt) {
  var i, k, g;
  for (i = 0; i < town.gangs.length; i++) { // banda pojawia się tuż poza ekranem, zanim drużyna do niej dojdzie
    g = town.gangs[i];
    if (g.out || g.x < cam.x - 110 || g.x > cam.x + W + 110 || g.y < cam.y - 20 || g.y > cam.y + H + 80) continue;
    g.out = true;
    for (k = 0; k < g.q.length; k++) {
      var x = g.x, y = g.y;
      for (var tr = 0; tr < 40; tr++) { x = g.x + rand(-95, 95); y = g.y + rand(-62, 62); if (!blockedAt(x, y, 16) && !tooClose(x, y, 120)) break; }
      var e = makeEnemy(g.q[k], x, y);
      e.gang = i; e.awake = false; pushOut(e); enemies.push(e);
    }
    g.q = [];
  }
  NAV.t -= dt;
  if (NAV.t <= 0) { NAV.t = 0.25; navFlood(); }
}
function camTarget() { // środek drużyny; górę ekranu zasłania pasek z sercami, więc patrzymy trochę wyżej
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i, p;
  for (i = 0; i < players.length; i++) { p = players[i]; if (p.auto && players.length > 1) continue; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  return { x: clamp((x0 + x1) / 2 - W / 2, 0, townMap(land).w - W), y: clamp((y0 + y1) / 2 - (H + 56) / 2, 0, townMap(land).h - H) };
}
function moveCam(k) { // k: jaką część drogi do celu przejechać
  if (!land.town || !players.length) return;
  var t = camTarget();
  cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k;
}
function clampToView(p) { // w mieście drużyna trzyma się razem: nikt nie wychodzi poza ekran
  if (!land.town) return;
  p.x = clamp(p.x, cam.x + p.r + 4, cam.x + W - p.r - 4);
  p.y = clamp(p.y, cam.y + 60 + p.r + 16, cam.y + H - p.r - 6);
}
// --- szukanie drogi: od bohaterów rozlewa się fala odległości po siatce, a wrogowie idą tam, gdzie jest mniejsza
function buildNav() {
  var c = NAV.cell, x, y;
  NAV.cols = Math.ceil(TOWN.w / c); NAV.rows = Math.ceil(TOWN.h / c); NAV.block = []; NAV.dist = []; NAV.t = 0;
  for (y = 0; y < NAV.rows; y++) for (x = 0; x < NAV.cols; x++) {
    var px = (x + 0.5) * c, py = (y + 0.5) * c;
    NAV.block.push(px < ARENA.x0 + 10 || px > ARENA.x1 - 10 || py < ARENA.y0 + 10 || py > ARENA.y1 - 10 || blockedAt(px, py, 12));
  }
}
function navFlood() {
  var c = NAV.cell, C = NAV.cols, n = NAV.block.length, D = [], q = [], i, p, x, y, h = 0;
  for (i = 0; i < n; i++) D.push(-1);
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (p.down) continue;
    for (y = Math.floor(p.y / c) - 2; y <= p.y / c + 2; y++) for (x = Math.floor(p.x / c) - 2; x <= p.x / c + 2; x++) {
      var s = y * C + x;
      if (x < 0 || y < 0 || x >= C || y >= NAV.rows || NAV.block[s] || D[s] === 0 || dist2((x + 0.5) * c, (y + 0.5) * c, p.x, p.y) > 34 * 34) continue;
      D[s] = 0; q.push(s);
    }
  }
  while (h < q.length) {
    i = q[h++]; // brzeg siatki jest zawsze zablokowany, więc sąsiad nie wypadnie poza nią
    var N = [i - 1, i + 1, i - C, i + C];
    for (var k = 0; k < 4; k++) if (D[N[k]] === -1 && !NAV.block[N[k]]) { D[N[k]] = D[i] + 1; q.push(N[k]); }
  }
  NAV.dist = D;
}
function townStep(e) { // kierunek do następnego pola bliżej bohaterów albo null
  var c = NAV.cell, C = NAV.cols, D = NAV.dist, x = Math.floor(e.x / c), y = Math.floor(e.y / c), step, i, j;
  if (!D.length) return null;
  for (step = 0; step < 2; step++) {
    var here = D[y * C + x], bd = here >= 0 ? here : 1e9, bx = x, by = y;
    for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) {
      var k = (y + j) * C + x + i;
      if (!(D[k] >= 0) || D[k] >= bd) continue;
      if (i && j && here >= 0 && (NAV.block[y * C + x + i] || NAV.block[(y + j) * C + x])) continue; // nie ścina rogów domów
      bd = D[k]; bx = x + i; by = y + j;
    }
    if (bx === x && by === y) break;
    x = bx; y = by;
  }
  var dx = (x + 0.5) * c - e.x, dy = (y + 0.5) * c - e.y, d = Math.sqrt(dx * dx + dy * dy);
  return d > 1 ? [dx / d, dy / d] : null;
}
function seeInTown(ax, ay, bx, by) { // czy między punktami nie stoi dom
  var d = Math.sqrt(dist2(ax, ay, bx, by));
  for (var i = 0; i < obstacles.length; i++) {
    var b = obstacles[i];
    if (b.kind !== 'townhouse') continue;
    var hw = b.w / 2 + 6, hh = b.h / 2 + 6, t0 = 0, t1 = 1, dx = bx - ax, dy = by - ay;
    // przecięcie odcinka z prostokątem
    if (Math.abs(dx) < 0.001) { if (Math.abs(ax - b.x) > hw) continue; } else { var u = (b.x - hw - ax) / dx, v = (b.x + hw - ax) / dx; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    if (Math.abs(dy) < 0.001) { if (Math.abs(ay - b.y) > hh) continue; } else { var u2 = (b.y - hh - ay) / dy, v2 = (b.y + hh - ay) / dy; t0 = Math.max(t0, Math.min(u2, v2)); t1 = Math.min(t1, Math.max(u2, v2)); }
    if ((t1 - t0) * d > 4) return false; // samo otarcie o ścianę się nie liczy
  }
  return true;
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
// Ciało Pradawnego Węża: kółka ciągnięte za głową. W każde można trafić.
var SERPENT_TAIL = 105, SERPENT_SEGS = 15, VENOM_LIFE = 8;
function segR(i) { return i < 3 ? 25 + i : 28 - (i - 2) * 1.75; }
function updateBody(e) {
  var i, px = e.x, py = e.y, gap = 19;
  if (!e.body) { e.body = []; for (i = 0; i < SERPENT_SEGS; i++) e.body.push({ x: e.x - Math.cos(e.face) * gap * (i + 1), y: e.y - Math.sin(e.face) * gap * (i + 1) }); }
  for (i = 0; i < e.body.length; i++) {
    var b = e.body[i], dx = b.x - px, dy = b.y - py, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d > gap) { b.x = px + dx / d * gap; b.y = py + dy / d * gap; }
    b.x = clamp(b.x, ARENA.x0 + 10, ARENA.x1 - 10); b.y = clamp(b.y, ARENA.y0 + 10, ARENA.y1 - 10);
    px = b.x; py = b.y;
  }
}
// Część wroga najbliżej punktu (zwykły wróg ma tylko jedną)
function nearPart(e, x, y) {
  var bestB = e, br = e.r, bd = Math.sqrt(dist2(x, y, e.x, e.y)) - e.r;
  if (e.body) for (var i = 0; i < e.body.length; i++) {
    var d = Math.sqrt(dist2(x, y, e.body[i].x, e.body[i].y)) - segR(i);
    if (d < bd) { bd = d; bestB = e.body[i]; br = segR(i); }
  }
  return { x: bestB.x, y: bestB.y, r: br };
}
// --- Lodowy Smok (boss w Lodowych Kolcach): lodowy oddech, sople z nieba, przelot na drugi koniec; gdzie stąpa, zostaje ślizgawka
var BREATH_REACH = 240, BREATH_ARC = 0.95, FLY_TIME = 1.8, ICE_LIFE = 15;
function dragonLanding(e) { // miejsce lądowania: drugi koniec planszy, nie na kolcu
  var x = 0, y = 0, tr = 0;
  do {
    x = e.x < W / 2 ? rand(ARENA.x1 - 230, ARENA.x1 - 70) : rand(ARENA.x0 + 70, ARENA.x0 + 230);
    y = rand(ARENA.y0 + 80, ARENA.y1 - 60);
  } while (++tr < 30 && blockedAt(x, y, 26));
  e.lx = x; e.ly = y; e.sx = e.x; e.sy = e.y;
}
function updateIceDragon(e, tgt, d, ux, uy, ta, dt) { // zwraca prędkość chodzenia
  var out = [0, 0], i, n;
  if (e.mode !== 'fly') { e.iceT = (e.iceT || 0) - dt; if (e.iceT <= 0) { e.iceT = 0.7; iceFloor(e.x, e.y + e.r * 0.5, 50); } }
  if (e.mode === 'walk') {
    turnTo(e, ta, dt, 3.5);
    if (d > 150) out = [ux * e.speed, uy * e.speed];
    else out = [-uy * e.orbit * e.speed * 0.6, ux * e.orbit * e.speed * 0.6];
    e.cd -= dt;
    if (e.cd <= 0) {
      e.atkN++;
      e.atk = e.atkN % 4 === 3 ? 'fly' : (d < BREATH_REACH && e.atkN % 2 ? 'breath' : 'icicles');
      e.mode = 'wind'; e.modeT = e.atk === 'fly' ? 0.6 : 0.85; SND.roar();
    }
  } else if (e.mode === 'wind') {
    if (e.modeT > 0.25) turnTo(e, ta, dt, 5);
    e.modeT -= dt;
    if (e.modeT <= 0) {
      if (e.atk === 'fly') { dragonLanding(e); e.mode = 'fly'; e.modeT = FLY_TIME; e.air = true; e.face = Math.atan2(e.ly - e.y, e.lx - e.x); SND.screech(); burst(e.x, e.y, 22, '#e6f8ff', 240, 5); }
      else if (e.atk === 'breath') { e.mode = 'breath'; e.modeT = 1.1; SND.magic(); }
      else { // sople: po jednym na każdego bohatera i kilka obok
        n = (diff >= 3 ? 5 : 3) + players.length;
        for (i = 0; i < n; i++) {
          var hp = i < players.length ? players[i] : null;
          if (hp && hp.down) continue;
          var hx = hp ? hp.x : clamp(tgt.x + rand(-190, 190), ARENA.x0 + 30, ARENA.x1 - 30), hy = hp ? hp.y : clamp(tgt.y + rand(-130, 130), ARENA.y0 + 30, ARENA.y1 - 20);
          hazards.push({ kind: 'icicle', x: hx, y: hy, r: 30, t: 0.95 + i * 0.1, max: 0.95 + i * 0.1, done: false });
        }
        SND.spell(); e.mode = 'rest'; e.modeT = 0.5; e.cd = rand(1.3, 2.1);
      }
    }
  } else if (e.mode === 'breath') {
    turnTo(e, ta, dt, 0.9);
    e.modeT -= dt;
    var mx = e.x + Math.cos(e.face) * e.r * 0.8, my = e.y - 14 + Math.sin(e.face) * e.r * 0.8;
    if (Math.random() < dt * 60) { var pa = e.face + rand(-0.45, 0.45), pv = rand(220, 380); addParticle({ x: mx, y: my, vx: Math.cos(pa) * pv, vy: Math.sin(pa) * pv, life: 0.6, max: 0.6, col: Math.random() < 0.5 ? '#ffffff' : '#a8e4ff', size: rand(3, 7) }); }
    for (i = 0; i < players.length; i++) {
      var p = players[i], pd = Math.sqrt(dist2(e.x, e.y, p.x, p.y));
      if (p.down || pd > BREATH_REACH + p.r * 0.5 || Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.face)) > BREATH_ARC / 2 || spikeBetween(e.x, e.y, p.x, p.y)) continue;
      iceHit(p, 1, e.x, e.y, 1.7);
    }
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.45; e.cd = rand(1.3, 2.1); }
  } else if (e.mode === 'fly') { // leci nad planszą: nie można go trafić
    e.modeT -= dt;
    var k = clamp(1 - e.modeT / FLY_TIME, 0, 1), kk = k * k * (3 - 2 * k);
    e.x = e.sx + (e.lx - e.sx) * kk; e.y = e.sy + (e.ly - e.sy) * kk; e.kx = e.ky = 0;
    if (e.modeT <= 0) {
      e.air = false; e.mode = 'rest'; e.modeT = 0.7; e.cd = rand(1, 1.7);
      iceFloor(e.x, e.y, 95); fxShake(10); SND.slam(); burst(e.x, e.y + 10, 30, '#d8f4ff', 300, 6);
      for (i = 0; i < players.length; i++) if (!players[i].down && dist2(e.x, e.y, players[i].x, players[i].y) < 88 * 88) iceHit(players[i], 1, e.x, e.y, 0);
    }
  } else {
    e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'walk'; if (Math.random() < 0.4) e.orbit = -e.orbit; }
  }
  return out;
}
function updateEnemy(e, dt) {
  if (e.type === 'serpent') updateBody(e);
  e.t += dt;
  e.flash -= dt;
  if (e.blockFx > 0) e.blockFx -= dt; // tarcza węża po bloku
  if (e.spawnT > 0) { e.spawnT -= dt; return; }
  if (e.toss) { // leci porwany przez tornado, a upadek boli
    e.face += dt * 13;
    if (!moveToss(e, dt)) { e.air = false; damageEnemy(e, 1, e.x, e.y + 1, 0, null); }
    return;
  }
  var tgt = nearestPlayer(e.x, e.y);
  if (king && !king.down && e.huntKing) tgt = king;
  if (chase && tgt && tgt.king && e.type !== 'wyvern') { // w pościgu króla goni tylko Wiwerna, hieny gonią bohaterów
    tgt = null;
    for (var hi = 0; hi < players.length; hi++) if (!players[hi].king && !players[hi].down && (!tgt || dist2(e.x, e.y, players[hi].x, players[hi].y) < dist2(e.x, e.y, tgt.x, tgt.y))) tgt = players[hi];
  }
  if (cart && !cart.done && e.huntCart) tgt = nearestCartPart(e.x, e.y) || tgt;
  if (castle && CASTLE_STORM[e.type]) tgt = castleTarget(e, tgt); // szturm: brama, drabiny, flaga
  if (tgt && land.boarding && !e.fly && e.mode === 'walk') { // abordaż: strzelcy i oszczepnicy strzelają ponad wodą, reszta idzie po kładkach
    var bai = aiOf(e);
    if (bai !== 'yellow' && bai !== 'xbow' && !(bai === 'grey' && e.hasSpear && dist2(e.x, e.y, tgt.x, tgt.y) < 290 * 290)) tgt = boardTarget(e, tgt);
  }
  if (land.town && !e.awake) { // banda stoi, dopóki nikt nie podejdzie
    if (e.hp < e.maxhp || (tgt && dist2(e.x, e.y, tgt.x, tgt.y) < 330 * 330 && seeInTown(e.x, e.y, tgt.x, tgt.y)) || (tgt && dist2(e.x, e.y, tgt.x, tgt.y) < 150 * 150)) wakeGang(e);
    tgt = null;
  }
  var mvx = 0, mvy = 0, nav = null;
  if (hamlet && tgt) nav = thiefStep(e, tgt); // porywacz idzie po chomika albo z chomikiem za planszę
  if (tgt && land.town && e.mode === 'walk' && !seeInTown(e.x, e.y, tgt.x, tgt.y)) nav = townStep(e);
  if (tgt) {
    var dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / d, uy = dy / d, ta = Math.atan2(dy, dx);
    switch (nav ? 'nav' : aiOf(e)) {
      case 'nav': // nie widzi bohatera: idzie uliczkami w jego stronę
        mvx = nav[0] * e.speed; mvy = nav[1] * e.speed;
        turnTo(e, Math.atan2(nav[1], nav[0]), dt, 8);
        break;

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
            var nf = lvl() >= 7 && diff >= 2 ? 3 : 1;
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
            e.combo = lvl() >= 10 ? 4 : 3;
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

      case 'icedragon':
        var dm = updateIceDragon(e, tgt, d, ux, uy, ta, dt);
        mvx = dm[0]; mvy = dm[1];
        break;

      case 'wyvern':
        updateWyvern(e, dt);
        break;

      case 'serpent': // Pradawny Wąż: z daleka pluje jadem (zostają kałuże), z bliska zmiata ogonem
        if (e.mode === 'walk') {
          turnTo(e, ta, dt, 3);
          var wv = Math.sin(e.t * 2.2) * 0.7; // pełznie zygzakiem
          if (d > 210) { mvx = (ux - uy * wv) * e.speed; mvy = (uy + ux * wv) * e.speed; }
          else { mvx = (-uy * e.orbit + ux * 0.25) * e.speed; mvy = (ux * e.orbit + uy * 0.25) * e.speed; }
          e.cd -= dt;
          if (e.cd <= 0) {
            e.atk = d < e.r + SERPENT_TAIL ? 'tail' : 'spit';
            e.mode = 'wind'; e.modeT = e.atk === 'tail' ? 0.75 : 0.7;
            SND.roar();
          }
        } else if (e.mode === 'wind') {
          turnTo(e, ta, dt, 4);
          e.modeT -= dt;
          if (e.modeT <= 0) {
            var vi;
            if (e.atk === 'tail') {
              for (vi = 0; vi < players.length; vi++) {
                var vp = players[vi], vr = e.r + SERPENT_TAIL + vp.r * 0.5;
                if (!vp.down && dist2(e.x, e.y, vp.x, vp.y) < vr * vr) hurtPlayer(vp, e.dmg, e.x, e.y);
              }
              e.tailT = 0.45;
              burst(e.x, e.y, 26, '#b9a07a', 300, 5); fxShake(10); SND.slam();
              e.cd = rand(1.2, 1.9);
            } else { // trzy (na trudnych pięć) kule jadu: jedna w bohatera, reszta obok
              var vn = diff >= 3 ? 5 : 3;
              for (vi = 0; vi < vn; vi++) {
                var va = vi * Math.PI * 2 / (vn - 1) + e.t, vd = vi ? rand(60, 120) : 0;
                hazards.push({ kind: 'venom', x: clamp(tgt.x + Math.cos(va) * vd, ARENA.x0 + 40, ARENA.x1 - 40), y: clamp(tgt.y + Math.sin(va) * vd, ARENA.y0 + 30, ARENA.y1 - 30), r: 30, t: 0.95 + vi * 0.12, max: 0.95 + vi * 0.12, done: false, sx: e.x + Math.cos(e.face) * e.r, sy: e.y - 20 + Math.sin(e.face) * e.r });
              }
              SND.shoot(); SND.spell();
              e.cd = rand(1.4, 2.3);
            }
            e.mode = 'rest'; e.modeT = 0.45;
          }
        } else {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'walk'; if (Math.random() < 0.3) e.orbit = -e.orbit; }
        }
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
            shoot(e.x + Math.cos(e.face) * (e.r + 8), e.y - 4 + Math.sin(e.face) * (e.r + 8), Math.cos(e.face), Math.sin(e.face), e.type === 'lemming' ? 235 : 380, e.type === 'lemming' ? 'ice' : 'bolt', 1);
            if (e.type === 'lemming') SND.spell(); else SND.bow();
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
              e.combo = 1 + Math.floor(Math.random() * 2) + (lvl() >= 13 ? 1 : 0);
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
              var nd = 12 + players.length * 3 + Math.floor(lvl() / 8) * 2;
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
              var rn = diff >= 3 ? 5 : 3;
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
              bn = 10 + Math.floor(lvl() / 4) * 2;
              for (bk = 0; bk < bn; bk++) { var ba2 = bk / bn * Math.PI * 2 + e.t; shoot(e.x, e.y, Math.cos(ba2), Math.sin(ba2), 140, 'magic', 1); }
            } else if (e.spell === 2) { // seria kul w stronę bohatera
              bn = 3 + Math.floor(lvl() / 8) * 2;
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
  if (nav && !hamlet) e.blockT = 0; // droga jest już wyznaczona, o róg domu wystarczy się otrzeć
  if (e.blockT > 0) { // obchodzenie przeszkody bokiem
    e.blockT -= dt;
    var rc = Math.cos(e.slideDir * 1.2), rs = Math.sin(e.slideDir * 1.2), nmx = mvx * rc - mvy * rs;
    mvy = mvx * rs + mvy * rc; mvx = nmx;
  }
  if (!e.fly) {
    var ewd = windSlow(mvx, mvy, WIND_SLOW); mvx *= ewd; mvy *= ewd; // śnieżyca zwalnia też wrogów
    var eter = terrainAt(e.x, e.y), esl = eter === 'venom' ? 1 : (TERRAIN_SLOW[eter] || 1); // jad węża nie przeszkadza wrogom
    if (esl < 1 && e.mode !== 'charge') { mvx *= esl; mvy *= esl; if ((mvx || mvy) && Math.random() < dt * 6) terrainPuff(eter, e.x, e.y + e.r * 0.6); }
    if (eter === 'ice' && e.type !== 'penguin') { // wrogowie też się ślizgają (pingwiny są u siebie)
      var egk = Math.min(1, dt * 2.4);
      e.ix = (e.ix || 0) + (mvx - (e.ix || 0)) * egk; e.iy = (e.iy || 0) + (mvy - (e.iy || 0)) * egk; mvx = e.ix; mvy = e.iy;
    } else { e.ix = mvx; e.iy = mvy; }
    e.y += seaDrift(e.x, e.y) * dt;
    e.fireCd = (e.fireCd || 0) - dt;
    if (eter === 'fire' && e.fireCd <= 0 && !isBossType(e.type)) { // płomień parzy też wrogów
      var efz = fireAt(e.x, e.y); e.fireCd = 0.8;
      if (efz) damageEnemy(e, 1, efz.x, efz.y, 220, null);
    }
  }
  e.x += (mvx + e.kx) * dt; e.y += (mvy + e.ky) * dt;
  var ekd = Math.min(1, dt * (eter === 'ice' ? 3.5 : 8));
  e.kx -= e.kx * ekd; e.ky -= e.ky * ekd;
  clampToArena(e);
  if (!e.fly && pushOut(e) && (mvx || mvy)) {
    if (e.blockT <= 0) { e.slideDir = Math.random() < 0.5 ? -1 : 1; e.stuckT = 0; }
    else if (land.boarding && (e.stuckT = (e.stuckT || 0) + dt) > 0.8) { e.slideDir = -e.slideDir; e.stuckT = 0; } // zaklinowany: próbuje w drugą stronę
    e.blockT = land.boarding ? 0.9 : 0.5; // na statkach więcej skrzyń i beczek do obejścia
  }

  if (e.contact && !e.air) {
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
      if (a.air || b.air) continue;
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
// ---------------------------------------------------------------------------
// Jeleniowo = lobby. Kto otwiera grę, od razu stoi na rynku. W sklepach zmienia się postać, broń i strój,
// a gdy wszyscy gracze staną przy bramie po prawej, drużyna rusza na mapę wyprawy.
// ---------------------------------------------------------------------------
var gateT = 0, folk = [], folkT = 0; // gateT: jak długo wszyscy stoją przy bramie; folk: mieszkańcy
var GATE_WAIT = 1.6;
function goHome() {
  clearField();
  waveState = ''; gateT = 0; banner.t = 0;
  state = 'lobby';
  setLand(0);
  for (var i = 0; i < players.length; i++) { resetPlayer(players[i]); players[i].shop = ''; }
  makeFolk();
  autoPlayer();
  moveCam(1);
}
function autoPlayer() { // pusty rynek: czeka bohater, którego przejmie pierwszy pad, klawiatura albo telefon
  if (players.length) return;
  var p = addPlayer('auto');
  p.auto = true;
}
function dropPlayer(p) { var i = players.indexOf(p); if (i >= 0) players.splice(i, 1); }
function readyCount() { // ilu graczy stoi przy bramie i ilu jest wszystkich
  var o = { n: 0, all: 0 }, i, p;
  for (i = 0; i < players.length; i++) { p = players[i]; if (p.auto) continue; o.all++; if (atGate(p)) o.n++; }
  return o;
}
function atGate(p) { return !p.shop && p.x > HOME.gate.x - 150 && Math.abs(p.y - HOME.gate.y) < 105; }
function shopNear(p) { // numer sklepu, przed którego drzwiami stoi gracz, albo -1
  for (var i = 0; i < HOME.shops.length; i++) if (dist2(p.x, p.y, HOME.shops[i].x, HOME.shops[i].y + 24) < 44 * 44) return i;
  return -1;
}
function joinHome(s) { // przejęcie czekającego bohatera albo nowy gracz
  var id = String(s.id), guest = id.indexOf('neti') === 0, act = s.mx * s.mx + s.my * s.my > 0.2 || s.atk || s.sp || s.dash || s.shot, i, p;
  if (playerBySrc(s.id) || !act) return;
  if (!guest) for (i = 0; i < players.length; i++) if (players[i].auto) { p = players[i]; p.src = s.id; p.auto = false; return; }
  var want = pressed(s, 'atk');
  if (guest && !want) { // gość pojawia się już przy pierwszym ruchu; drugi gracz z tego samego komputera naciska atak
    want = true;
    for (i = 0; i < players.length; i++) if (String(players[i].src).split('_')[0] === id.split('_')[0]) want = false;
  }
  if (!want) return;
  if (players.length >= 4) { for (i = 0; i < players.length; i++) if (players[i].auto) { dropPlayer(players[i]); break; } }
  p = addPlayer(s.id);
  if (p) addText(p.x, p.y - 50, p.hero.short + ' dołącza!', p.col.light);
}
function enterShop(p, i) {
  p.shop = HOME.shops[i].id; p.x = HOME.shops[i].x; p.y = HOME.shops[i].y + 24; p.shopV = true;
  p.atkT = 0; p.spT = 0; p.dashT = 0; p.kx = 0; p.ky = 0; p.moving = false;
  SND.creak();
}
function updateShop(p) { // lewo / prawo: następna rzecz; u krawca lewo / prawo kolor, góra / dół strój; atak albo unik: wyjście
  var s = sources[p.src], g = p.gear, n = HEROES.length, d, v;
  if (!s || !s.connected) return;
  if (pressed(s, 'atk') || pressed(s, 'dash') || pressed(s, 'opt')) { p.shop = ''; p.face = Math.PI / 2; p.atkCd = 0.4; p.dashCd = 0.4; saveGear(p); SND.join(); return; }
  d = (pressed(s, 'right') ? 1 : 0) - (pressed(s, 'left') ? 1 : 0);
  v = s.my < -0.6 ? -1 : (s.my > 0.6 ? 1 : 0);
  if (p.shopV) { if (!v) p.shopV = false; v = 0; } else if (v) p.shopV = true;
  if (!d && !(v && p.shop === 'fit')) return;
  if (p.shop === 'hero') g.h = (g.h + d + n) % n;
  else if (p.shop === 'wpn') g.w = (p.hero.wpn + d + n) % n;
  else if (p.shop === 'rng') g.s = (p.hero.rng + d + n) % n;
  else if (d) g.c = nextColor(g.c, d, p);
  else g.f = (p.fit + v + FIT_NAMES.length) % FIT_NAMES.length;
  applyGear(p);
  SND.select();
}
function updateLobby(dt) {
  var i, p, s, r;
  FX.tick(dt);
  for (i = players.length - 1; i >= 0; i--) { // gracz, którego pad się rozłączył, zwalnia miejsce
    s = sources[players[i].src];
    if (!players[i].auto && (!s || !s.connected)) players.splice(i, 1);
  }
  eachSource(function (q) {
    if (state !== 'lobby') return;
    var me = playerBySrc(q.id);
    if (pressed(q, 'opt') && !(me && me.shop)) { state = 'pause'; return; }
    joinHome(q);
  });
  if (state !== 'lobby') return;
  autoPlayer();
  for (i = 0; i < players.length; i++) {
    p = players[i];
    if (p.auto) continue;
    if (p.shop) { updateShop(p); continue; }
    s = sources[p.src]; r = shopNear(p);
    if (r >= 0 && pressed(s, 'atk')) { enterShop(p, r); continue; }
    updatePlayer(p, dt);
    p.ammo = MAXAMMO; // w domu strzał nie brakuje
  }
  updateHeroShots(dt);
  moveCam(Math.min(1, dt * 7));
  updateFolk(dt);
  r = readyCount();
  if (r.all && r.n === r.all) { gateT += dt; if (gateT >= GATE_WAIT) startGame(); }
  else gateT = 0;
}

// --- mieszkańcy
var FOLK_KINDS = ['sheep', 'kangaroo', 'lizard', 'mole', 'turtle', 'squirrel'];
var FOLK_SPEED = [44, 78, 62, 36, 22, 96];
var FOLK_SAY = ['Chwała Królowi!', 'Dobrze się tu mieszka.', 'Piękny dziś dzień!', 'Niech żyje Jeleniowo!', 'Świeże bułeczki pachną aż tutaj!', 'Król dba o nas wszystkich.', 'Słyszeliście? Bandyci uciekli!', 'Nie ma to jak w domu.', 'Dobrego dnia, sąsiedzie!'];
var FOLK_OWN = [ // to mówi tylko ten gatunek
  ['Beee! Znaczy: dzień dobry!', 'Zima niestraszna, mam wełnę.'], ['Hop, hop, na targ!', 'W kieszeni mam zakupy.'], ['Ach, słoneczko…', 'Ten kamień jest taki ciepły.'],
  ['Kto zgasił światło?', 'Wykopałem nową piwnicę!'], ['Powoli, powoli…', 'Po co się spieszyć?'], ['Kto widział moje orzeszki?', 'Jeden orzech, dwa orzechy…']];
var FOLK_KID = ['Goń mnie!', 'Berek!', 'Mamo, kupisz bułeczkę?', 'Też będę bohaterem!', 'Daleko jeszcze?'];
var FOLK_HERO = ['O! #!', 'Patrzcie, to #!', 'Dzień dobry! # we własnej osobie!', 'Hurra! # wrócił do miasta!', 'Z taką drużyną śpię spokojnie.', 'Powodzenia na wyprawie!'];
var FOLK_HERO_KID = ['O! #!', 'Mamo, mamo! To #!', 'Jak urosnę, będę jak #!', 'Pokażesz mi swoją broń?'];
var HERO_SHE = [3, 4]; // Rzekotka i Łatka
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
function folkSpot(x, y, d0, d1, r) { // wolne miejsce, do którego da się dojść w linii prostej (d0 = 0: gdziekolwiek w mieście)
  for (var tr = 0; tr < 14; tr++) {
    var a = Math.random() * Math.PI * 2, d = rand(d0, d1), tx = d0 ? x + Math.cos(a) * d : rand(60, HOME.w - 60), ty = d0 ? y + Math.sin(a) * d * 0.7 : rand(120, HOME.h - 50), ok = true;
    if (tx < 60 || tx > HOME.w - 60 || ty < ARENA.y0 + 24 || ty > ARENA.y1 - 20 || blockedAt(tx, ty, r)) continue;
    for (var q = 14; d0 && ok && q < d; q += 14) if (blockedAt(x + (tx - x) * q / d, y + (ty - y) * q / d, r - 3)) ok = false;
    if (ok) return { x: tx, y: ty };
  }
  return null;
}
function makeFolk() {
  var COUNT = [4, 3, 3, 3, 3, 5], KIDS = [3, 2, 2, 2, 2, 0], k, i, n = 0, f, mums;
  folk = []; folkT = 1.5;
  function add(k, kid, x, y, mum) {
    var q = folkSpot(x, y, kid ? 20 : 0, 60, 11) || (kid ? { x: x + 16, y: y + 10 } : HOME.spawn);
    f = { id: n++, k: k, kid: kid, v: Math.floor(Math.random() * 10), r: kid ? 8 : 12, x: q.x, y: q.y, face: Math.random() * 6, walk: 0, mum: mum, tx: q.x, ty: q.y, wait: rand(0, 3), say: '', sayT: 0, coolT: 0 };
    folk.push(f);
    return f;
  }
  for (k = 0; k < FOLK_KINDS.length; k++) {
    mums = [];
    for (i = 0; i < COUNT[k]; i++) mums.push(add(k, 0, 0, 0, -1));
    for (i = 0; i < KIDS[k]; i++) add(k, 1, mums[i % mums.length].x, mums[i % mums.length].y, mums[i % mums.length].id);
  }
}
function folkSay(f, t) { f.say = t; f.sayT = 2.2 + t.length * 0.05; f.coolT = f.sayT + rand(6, 11); }
function updateFolk(dt) {
  var i, j, f, p, near, best, d, q, sp, talk = 0, free = [];
  for (i = 0; i < folk.length; i++) {
    f = folk[i];
    if (f.sayT > 0) { f.sayT -= dt; if (f.sayT <= 0) f.say = ''; else talk++; }
    if (f.coolT > 0) f.coolT -= dt;
    near = null; best = 66 * 66;
    for (j = 0; j < players.length; j++) { p = players[j]; if (p.auto || p.shop) continue; d = dist2(p.x, p.y, f.x, f.y); if (d < best) { best = d; near = p; } }
    if (near && f.coolT <= 0 && talk < 5) { // bohater obok: zatrzymuje się, odwraca i wita
      var t = pick(f.kid ? FOLK_HERO_KID : FOLK_HERO).replace('#', near.hero.short);
      if (HERO_SHE.indexOf(near.heroIdx) >= 0) t = t.replace('wrócił ', 'wróciła ');
      folkSay(f, t); talk++;
      f.wait = Math.max(f.wait, 1.8); f.tx = f.x; f.ty = f.y;
    }
    if (near && f.sayT > 0) f.face = Math.atan2(near.y - f.y, near.x - f.x);
    if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) folkGoal(f); continue; }
    d = Math.sqrt(dist2(f.x, f.y, f.tx, f.ty)); sp = FOLK_SPEED[f.k] * (f.kid ? 1.25 : 1) * dt;
    if (d <= sp + 1) { f.wait = f.kid ? rand(0.2, 1.4) : rand(1, 4.5); continue; }
    f.face = Math.atan2(f.ty - f.y, f.tx - f.x);
    f.x += (f.tx - f.x) / d * sp; f.y += (f.ty - f.y) / d * sp; f.walk = (f.walk + dt * (4 + FOLK_SPEED[f.k] * 0.09)) % (Math.PI * 2);
    q = pushOut(f); clampToArena(f);
    if (q) f.wait = rand(0.3, 1);
  }
  folkT -= dt;
  if (folkT <= 0) { // co chwilę ktoś na ekranie coś mówi
    folkT = rand(1.3, 2.8);
    for (i = 0; i < folk.length; i++) { f = folk[i]; if (f.coolT <= 0 && !f.say && f.x > cam.x + 60 && f.x < cam.x + W - 60 && f.y > cam.y + 110 && f.y < cam.y + H - 30) free.push(f); }
    if (free.length && talk < 4) { f = pick(free); folkSay(f, f.kid ? pick(FOLK_KID) : (Math.random() < 0.35 ? pick(FOLK_OWN[f.k]) : pick(FOLK_SAY))); }
  }
}
function folkGoal(f) {
  var m = f.mum >= 0 ? folk[f.mum] : null, q;
  if (m && dist2(m.x, m.y, f.x, f.y) > 110 * 110) q = folkSpot(m.x, m.y, 18, 60, 9); // dziecko dogania rodzica
  q = q && lineFree(f, q) ? q : folkSpot(f.x, f.y, f.kid ? 30 : 60, f.kid ? 100 : 260, f.r);
  if (q) { f.tx = q.x; f.ty = q.y; } else f.wait = 0.8;
}
function lineFree(a, b) {
  var d = Math.sqrt(dist2(a.x, a.y, b.x, b.y));
  for (var q = 14; q < d; q += 14) if (blockedAt(a.x + (b.x - a.x) * q / d, a.y + (b.y - a.y) * q / d, 5)) return false;
  return true;
}
// Goście dostają mieszkańców w skrócie: same liczby i to, co mówią, i tylko tych z ekranu
function packFolk() {
  var o = [], i, f, x, y;
  for (i = 0; i < folk.length; i++) {
    f = folk[i]; x = Math.round(f.x * 10) / 10; y = Math.round(f.y * 10) / 10;
    if (x < cam.x - 60 || x > cam.x + W + 60 || y < cam.y - 40 || y > cam.y + H + 60) continue;
    o.push([f.id, f.k, f.kid, f.v, x, y, Math.round(f.face * 10) / 10, Math.round(f.walk * 10) / 10, f.wait > 0 ? 1 : 0, f.say]);
  }
  return o;
}
function unpackFolk(l) {
  var o = [], i, a;
  for (i = 0; l && i < l.length; i++) { a = l[i]; o.push({ id: a[0], k: a[1], kid: a[2], v: a[3], x: a[4], y: a[5], face: a[6], walk: a[7], wait: a[8], say: a[9], r: a[2] ? 8 : 12, mum: -1 }); }
  return o;
}

function updateTest() {
  eachSource(function (s) {
    if (state === 'test' && (pressed(s, 'test') || (!s.isPad && pressed(s, 'opt')))) state = 'pause';
  });
}

function updatePause() {
  eachSource(function (s) {
    if (state !== 'pause') return;
    if (pressed(s, 'test')) state = 'test';
    else if (pressed(s, 'opt') || pressed(s, 'atk')) state = land.home ? 'lobby' : 'play';
    else if (pressed(s, 'tri')) {
      if (land.home) { // gracz, który to nacisnął, odchodzi z gry (ostatni zostaje)
        var me = playerBySrc(s.id);
        if (me && players.length > 1) { dropPlayer(me); state = 'lobby'; }
      } else if (waveState === 'travel') goHome(); else leaveStage(); // z krainy na mapę, z mapy do Jeleniowa
    }
  });
}

function updateGameOver(dt) {
  overTimer += dt;
  FX.tick(dt);
  if (overTimer < 1.2) return;
  eachSource(function (s) {
    if (state !== 'gameover') return;
    if (pressed(s, 'atk')) leaveStage();
    else if (pressed(s, 'opt') || pressed(s, 'tri')) goHome();
  });
}

function updatePlay(dt) {
  var i, j, fresh = []; // fresh: kto dołączył w tej klatce
  // Dołączanie w trakcie gry i pauza
  eachSource(function (s) {
    if (state !== 'play') return;
    if (pressed(s, 'atk') && !playerBySrc(s.id) && players.length < 4) {
      var np = addPlayer(s.id);
      if (np) { fresh.push(s.id); np.inv = 2; addText(np.x, np.y - 30, np.hero.short + ' dołącza!', np.col.light); }
    }
    if (pressed(s, 'opt') && (!s.isPad || playerBySrc(s.id))) state = 'pause';
  });
  if (state !== 'play') return;

  // Wyprawa: mapa, na której drużyna chodzi po krainach (gałka w 4 strony i na ukos) i wchodzi krzyżykiem
  if (waveState === 'travel') {
    travelT += dt;
    if (!travelGo) {
      if (travelT >= 0.8) updateMap(dt, fresh);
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
        enterStage(travelSel);
        travelBuilt = true;
      }
      if (travelOutT >= 0.8) beginStage();
    }
    return;
  }

  for (i = 0; i < players.length; i++) updatePlayer(players[i], dt);
  if (cart) updateCart(dt);
  if (chase) updateChase(dt);
  if (storm) updateStorm(dt);
  if (hamlet) updateHamlet(dt);
  moveCam(Math.min(1, dt * 7));
  if (allies.length) updateAllies(dt);
  if (village) updateVillage(dt);
  for (i = pools.length - 1; i >= 0; i--) if (pools[i].life) { pools[i].life -= dt; if (pools[i].life <= 0) pools.splice(i, 1); } // kałuże jadu wysychają
  if (pools.length) for (i = 0; i < players.length; i++) { // jadowita sadzawka parzy
    var pz = players[i];
    if (!pz.down && (terrainAt(pz.x, pz.y) === 'poison' || terrainAt(pz.x, pz.y) === 'venom')) {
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
  if (king) { if (chase) updateChaseKing(dt); else updateKing(dt); if (!king.down) players.push(king); }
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
    var prw = windSlow(pr.vx, pr.vy, WIND_SHOT);
    pr.x += pr.vx * dt * prw; pr.y += pr.vy * dt * prw; pr.life -= dt;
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
          else if (pr.kind === 'ice') iceHit(pl, pr.dmg, pr.x, pr.y, 0);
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
        if (!hp3.down && dist2(hz.x, hz.y, hp3.x, hp3.y) < hr3 * hr3) { if (hz.kind === 'icicle') iceHit(hp3, 1, hz.x, hz.y + 1, 1.3); else hurtPlayer(hp3, 1, hz.x, hz.y + 1); }
      }
      if (hz.kind === 'venom') { // kula jadu rozlewa się w trującą kałużę
        burst(hz.x, hz.y, 16, '#a8ff5a', 190, 5); SND.splash();
        pools.push({ x: hz.x, y: hz.y, rx: 44, ry: 27, poison: true, life: VENOM_LIFE, max: VENOM_LIFE });
        if (pools.length > 24) pools.shift();
      }
      else if (hz.kind === 'icicle') { burst(hz.x, hz.y, 18, '#d8f4ff', 220, 5); fxShake(3); SND.block(); }
      else if (hz.kind === 'flame') { burst(hz.x, hz.y, 18, '#ff8a1a', 220, 5); burst(hz.x, hz.y, 8, '#ffe066', 150, 4); fxShake(3); SND.fireShot(); }
      else if (hz.kind === 'boulder') { burst(hz.x, hz.y, 24, '#b9a07a', 240, 5); burst(hz.x, hz.y, 8, '#6e6a62', 160, 6); fxShake(6); SND.slam(); }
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
    if (land.quiet) { // nic do zrobienia: z prawej strony wychodzi się na mapę
      for (i = 0; i < players.length; i++) if (players[i].x > ARENA.x1 - 32) { leaveStage(); return; }
      return;
    }
    if (tut) updateTut(dt);
    if (town) updateTown(dt);
    if (isBoss(wave) && !castle) updateBossSoldiers(dt);
    spawnTimer -= dt;
    var cap = allies.length ? 14 + players.length * 8 : Math.min(36, 7 + players.length * 6);
    var endless = (cart && !cart.done) || (village && !village.done); // wrogowie nadchodzą, dopóki trwa zadanie
    if (endless && spawnQueue.length < 1) spawnQueue.push(randomPig());
    if ((cart && cart.done) || (village && village.done)) spawnQueue.length = 0;
    if (spawnQueue.length && spawnTimer <= 0 && enemies.length + marks.length < cap) {
      spawnFromQueue();
      spawnTimer = (endless ? Math.max(0.8, 1.7 - lvl() * 0.03) / DIFF[diff].n : (allies.length ? 0.28 : hamlet ? 1.7 : Math.max(0.3, 1.0 - lvl() * 0.04))) / Math.max(1, players.length);
    }
    var finished = cart ? cart.done : (village ? village.done : ((!tut || TUT[tut.step] === 'fight') && !spawnQueue.length && !marks.length && !enemies.length && !gangsLeft()));
    if (finished) {
      waveState = 'clear'; waveTimer = 2.5;
      markDone();
      if (cart || village) { // reszta wrogów ucieka do lasu
        for (i = 0; i < enemies.length; i++) burst(enemies[i].x, enemies[i].y, 10, ETYPES[enemies[i].type].col, 150);
        enemies = []; marks = []; projectiles = [];
      }
      if (cart) {
        showBanner('DOJECHALIŚCIE!', 'Zagórze czeka na was!', '+60 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 60;
      } else if (village) {
        showBanner('MYSZKI URATOWANE!', 'Uratowaliście ' + village.saved + ' z ' + village.total + ' myszek', 'Białe Drzewo dziękuje!');
      } else if (hamlet) {
        showBanner('WIOSKA URATOWANA!', 'Zostało chomików: ' + hamlet.folk.length + ' z ' + hamlet.total, '+10 za każdego chomika');
        for (i = 0; i < players.length; i++) players[i].score += hamlet.folk.length * 10;
        for (i = 0; i < hamlet.folk.length; i++) { hamlet.folk[i].by = 0; hamlet.folk[i].say = 'HURRA!'; hamlet.folk[i].sayT = 2.4; }
      } else if (town) {
        showBanner('JELENIOWO URATOWANE!', 'Bandyci przepędzeni!', '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
      } else if (allies.length) {
        showBanner('ZWYCIĘSTWO!', 'Lisi Legion dziękuje!', '+20 za każdego swojego legionistę na nogach');
        for (i = 0; i < players.length; i++) players[i].score += squadUp(players[i].slot) * 20;
      } else if (castle) { // nagroda za obronę zamku
        showBanner('ZAMEK OBRONIONY!', 'Flaga wciąż powiewa!', '+100 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 100;
        for (i = 0; i < 6; i++) dropPickup(castle.flag.x, castle.flag.y + 20, 'coin');
      } else if (king && !king.down) { // nagroda za ocalenie króla
        showBanner('KRÓL OCALONY!', 'Dziękuję, dzielni rycerze!', '+50 dla każdego bohatera');
        for (i = 0; i < players.length; i++) players[i].score += 50;
        for (i = 0; i < 4; i++) dropPickup(king.x, king.y, i % 2 ? 'coin' : 'heart');
      } else if (tut) showBanner('SZKOLENIE UKOŃCZONE!', 'Teraz wybierzcie drogę na mapie', 'Im dalej od Podgrodzia, tym trudniej.');
      else if (isBoss(wave)) showBanner('BOSS POKONANY!', land.name, 'Poziom: ' + DIFF[diff].name);
      else showBanner('KRAINA UKOŃCZONA!', land.name, 'Poziom: ' + DIFF[diff].name);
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
      tut = null; goToMap(wave);
    }
  }

  // Koniec gry, gdy wszyscy leżą
  var allDown = players.length > 0;
  for (i = 0; i < players.length; i++) if (!players[i].down) allDown = false;
  if (allDown) {
    state = 'gameover'; overTimer = 0;
    SND.over();
  }
}

// ---------------------------------------------------------------------------
// Krainy: teren, przeszkody, tło i mapa wyprawy
// ---------------------------------------------------------------------------
// Krainy leżą na mapie wyprawy (STAGES niżej): gdzie są, co po czym, kto w nich czeka.
// border: las (domyślnie) | rocks | sea (statek na morzu) | coast; deco: rodzaj ozdób na ziemi
var LANDS = [
  { name: 'Królewskie Łąki', ground: [96, 165, 70], tutorial: true, rocks: 2, trees: 2, bushes: 2, icon: 'flower', tip: 'Poćwiczcie ruch, ciosy, strzały i uniki.' },
  { name: 'Rzeczka Jeleniówka', ground: [92, 160, 72], stream: true, trees: 3, bushes: 2, icon: 'water', tip: 'Rzeka mocno spowalnia — szukajcie mostu!' },
  { name: 'Hienowy Las', king: true, ground: [80, 145, 58], trees: 10, rocks: 1, bushes: 5, icon: 'tree', tip: 'Drzewa zatrzymują strzały — chowajcie się za nimi!' },
  { name: 'Obóz Hien', ground: [138, 150, 82], barricades: 4, camp: true, icon: 'camp', tip: 'Hieny strzelają zza barykad — rozwalcie je!' },
  { name: 'Mewie Skały', ground: [128, 125, 116], cliffs: true, rubble: 6, bushes: 1, gulls: true, deco: 'stone', border: 'rocks', icon: 'rocks', tip: 'Wąskie ścieżki między skałami. Kamyki spowalniają!' },
  { name: 'Statek', ground: [158, 112, 66], crates: 8, barrels: 4, boarding: true, gulls: true, deco: 'deck', border: 'sea', icon: 'ship', tip: 'Abordaż! Wrogowie idą po wąskich kładkach — brońcie przejść!' },
  { name: 'Złota Dolina', king: true, ground: [168, 166, 70], fruitTrees: 7, bushes: 5, calm: true, deco: 'golden', icon: 'fruit', tip: 'Spokojna dolina. Uderzcie w drzewo, a spadnie owoc!' },
  { name: 'Krecie Wybrzeże', ground: [218, 196, 140], coast: true, molehills: 5, rocks: 2, bushes: 2, gulls: true, deco: 'sand', border: 'coast', icon: 'wave', tip: 'Uwaga na fale — woda spowalnia i spycha!' },
  // Krainy owadów: tu latają komary (w Moczarach też ogniste ważki), chodzą pająki
  { name: 'Żabie Bagna', bugs: true, ground: [88, 128, 68], willows: 5, mushrooms: 5, pools: 4, poisonPool: true, bushes: 3, deco: 'bog', icon: 'bog', tip: 'Woda spowalnia, a zielona sadzawka parzy jadem!' },
  { name: 'Czarne Moczary', bugs: true, dragons: true, ground: [52, 64, 46], marsh: true, deco: 'marsh', border: 'marsh', icon: 'marsh', tip: 'Wszędzie grzęzawisko — walczcie na suchych wyspach!' }
];
// Abordaż (kraina z flagą boarding): dwa statki burta w burtę, górny nasz, dolny wrogów. Między nimi morze (y0..y1),
// przez które przechodzi się tylko po kładkach (środki x w planks, szerokość pw).
var SHIPS = { y0: 271, y1: 327, pw: 48, planks: [264, 504, 764] };
// Dokąd idzie wróg, gdy cel jest na drugim statku: najpierw do kładki, potem prosto na drugą stronę
function boardTarget(e, tgt) {
  var mid = (SHIPS.y0 + SHIPS.y1) / 2, up = tgt.y < mid, i, px = 0, best = 1e9;
  var on = e.y > SHIPS.y0 - e.r && e.y < SHIPS.y1 + e.r; // między burtami
  for (i = 0; i < SHIPS.planks.length; i++) {
    var c = Math.abs(e.x - SHIPS.planks[i]) + (on ? 0 : Math.abs(tgt.x - SHIPS.planks[i]));
    if (c < best) { best = c; px = SHIPS.planks[i]; }
  }
  if (on && Math.abs(tgt.x - px) < SHIPS.pw / 2 && tgt.y > SHIPS.y0 && tgt.y < SHIPS.y1) { e.plank = 0; return tgt; } // walka na kładce
  e.plank = 0;
  if (!on && (e.y < mid) === up) return tgt; // ten sam statek
  e.plank = px;
  var top = SHIPS.y0 - e.r - 8, bot = SHIPS.y1 + e.r + 8, start = e.y < mid ? top : bot, end = up ? top : bot;
  var deep = e.y > SHIPS.y0 + 2 && e.y < SHIPS.y1 - 2; // już na kładce: idzie do końca
  if (on) e.blockT = 0; // na kładce nie ma czego obchodzić bokiem
  if (deep || (Math.abs(e.x - px) < Math.max(2.5, SHIPS.pw / 2 - e.r - 1) && (on || Math.abs(e.y - start) < 16))) return navPoint(px, end + (up ? -6 : 6));
  var my = dist2(e.x, e.y, px, start);
  if (my < 75 * 75) for (i = 0; i < enemies.length; i++) { // kolejka: przy wejściu na kładkę bliższy idzie pierwszy, reszta czeka
    var q = enemies[i];
    if (q === e || q.dead || q.plank !== px || (q.y < mid) !== (e.y < mid)) continue;
    var qd = dist2(q.x, q.y, px, start);
    if (qd < my || (qd === my && q.id < e.id)) return dist2(q.x, q.y, e.x, e.y) < (q.r + e.r + 12) * (q.r + e.r + 12) ? navPoint(e.x + (e.x - q.x), e.y + (e.y - q.y)) : navPoint(e.x, e.y);
  }
  return navPoint(px, start);
}
var ROAD_LAND = { name: 'Droga na Zagórzu', ground: [70, 116, 50], road: true, pigs: true, icon: 'road', tip: 'Brońcie wozu! Sam jedzie powoli, a z bohaterem na pokładzie szybciej.' };
var BATTLE_LAND = { name: 'Pole Bitwy', ground: [112, 150, 72], battle: true, pigs: true, bushes: 2, rocks: 2, deco: 'battle', icon: 'battle', tip: 'Każdy bohater prowadzi 3 lisich legionistów. Podnosić można tylko swoich.' };
// Białe Drzewo: noc, płonące domy i płomienie na łące (parzą — trzeba je omijać, świecą w ciemności)
var VILLAGE_LAND = { name: 'Białe Drzewo', ground: [100, 158, 72], village: true, pigs: true, bushes: 2, dark: true, flames: 8, icon: 'village', tip: 'Noc i pożar! Omijajcie płomienie i wynoście myszki na łąkę!' };
// Guziec Dwa Kły czeka w ruinach starego zamku
var RUINCASTLE_LAND = { name: 'Ruiny Zamku', ground: [104, 132, 78], ruinCastle: true, pigs: true, rubble: 3, bushes: 3, icon: 'ruincastle', tip: 'Chowajcie się za murami przed kamieniami Guźca!' };
// Bazyliszek czeka w podziemnych ruinach, gdzie jest ciemno (światło dają tylko pochodnie bohaterów)
var RUINS_LAND = { name: 'Ruiny Bazyliszka', ground: [62, 58, 52], ruins: true, dark: true, deco: 'ruins', border: 'ruins', icon: 'ruins', tip: 'Ciemno! Światło dają tylko wasze pochodnie.' };
// Pustynia: wydmy spowalniają, a wrogami są gekony, węże, krokodyle i żółwie z katapultami
var DESERT_LAND = { name: 'Pustynne Piaski', ground: [222, 190, 124], desert: true, dunes: 9, catapults: 1, rocks: 2, deco: 'desert', border: 'desert', icon: 'desert', tip: 'Wydmy spowalniają! Uważajcie na siatki gekonów i kamienie z katapult.' };
var OASIS_LAND = { name: 'Oaza', ground: [214, 186, 122], desert: true, oasis: true, palms: 11, catapults: 1, dunes: 3, deco: 'desert', border: 'desert', icon: 'oasis', tip: 'Jeziorko spowalnia — walczcie na piasku między palmami!' };
var CANYON_LAND = { name: 'Kamienny Wąwóz', ground: [176, 128, 90], pigs: true, canyon: true, shooters: true, stonewalls: 6, rubble: 3, deco: 'canyon', border: 'canyon', icon: 'canyon', tip: 'Świnie i knury w wąwozie! Strzelcy chowają się za murkami — rozbijcie je!' };
var HOME_LAND = { name: 'Podgrodzie', ground: [96, 158, 70], town: true, home: true, icon: 'home', tip: 'Tu mieszkacie: fryzjer, zbrojmistrz, łuczarz i krawiec.' }; // kraina 0: lobby, a na mapie STAGES[HOME_NO]
// Wioska chomików: hieny łapią mieszkańców i wynoszą ich poza planszę
var HAMLET_LAND = { name: 'Wioska', ground: [112, 170, 82], hamlet: true, trees: 2, bushes: 3, icon: 'hamlet', tip: 'Hieny porywają chomiki! Uderzcie porywacza, a wypuści chomika.' };
var TOWN_LAND = { name: 'Napad na Jeleniowo', ground: [104, 100, 104], town: true, dark: true, icon: 'town', tip: 'Noc w mieście. Trzymajcie się razem i przepędźcie bandytów z uliczek!' };
// Pradawny Wąż pilnuje złota w jaskini za pustynią
var CAVE_LAND = { name: 'Jaskinia Skarbów', ground: [96, 78, 62], cave: true, rocks: 5, chests: 5, deco: 'cave', border: 'ruins', icon: 'cave', tip: 'Omijajcie kałuże jadu i uciekajcie przed ogonem!' };
// Daleka północ. wind: kierunek, w którym wieje śnieżyca (pod wiatr idzie się i strzela wolniej); ice: zimowi wrogowie i śnieg na wszystkim
var BERRY_LAND = { name: 'Jagódkowo', ground: [104, 166, 82], quiet: true, trees: 4, bushes: 7, berries: true, icon: 'berry', tip: 'Na razie jest tu pusto i spokojnie. Odpocznijcie przed drogą na północ!' };
var PEAKS_LAND = { name: 'Śnieżne Szczyty', ground: [214, 224, 234], ice: true, wind: [-0.95, 0.31], peaks: true, dunes: 3, deco: 'snow', border: 'snowrocks', icon: 'peaks', tip: 'Szukajcie przejść między skałami. Pod wiatr idzie się i strzela wolniej!' };
var WINTER_LAND = { name: 'Zimowy Las', ground: [220, 230, 236], ice: true, wind: [-0.95, 0.31], pines: 17, rocks: 1, dunes: 4, deco: 'snow', border: 'snowtrees', icon: 'snowtree', tip: 'Drzewa zatrzymują strzały, a śnieżyca spowalnia. Najłatwiej walczyć z wiatrem w plecy!' };
var LAKE_LAND = { name: 'Zamarznięte Jezioro', ground: [216, 227, 235], ice: true, iceLake: true, deco: 'snow', border: 'snowtrees', icon: 'icelake', tip: 'Na lodzie trudno się zatrzymać. Unik niesie daleko!' };
var SPIKES_LAND = { name: 'Lodowe Kolce', ground: [172, 200, 222], ice: true, spikes: 11, deco: 'icefield', border: 'snowrocks', icon: 'icicles', tip: 'Za lodowym kolcem schowacie się przed oddechem smoka. Zamrożeni? Wciskajcie przyciski!' };
// Z Hienowego Lasu w dół i na lewo. storm: co jakiś czas przechodzi tornado; chase: plansza sama się przesuwa, wszyscy jadą na koniach
var SAVANNA_LAND = { name: 'Sawanny Burz', ground: [196, 172, 92], savanna: true, storm: true, trees: 6, rocks: 4, bushes: 5, deco: 'savanna', icon: 'storm', tip: 'Uciekajcie przed tornadem! Porywa wszystkich, hieny też.' };
var CHASE_LAND = { name: 'Pościg', ground: [190, 164, 88], savanna: true, chase: true, icon: 'chase', tip: 'Omijajcie drzewa i kamienie. Unik to skok konia!' };
var CASTLE_LAND = { name: 'Zamek Jeleniowo', ground: [96, 158, 70], castle: true, icon: 'castle', tip: 'Nie dajcie zabrać flagi! Zrzucajcie drabiny!' };
// Mapa wyprawy. x, y: miejsce na mapie; par: z której krainy prowadzi droga; boss: kto czeka na końcu ścieżki.
// d (odległość od Podgrodzia; własne d w wierszu = początek liczenia od nowa) i lvl (siła wrogów) liczą się same z par. Numer krainy (wave, landNo) = miejsce w tablicy.
// key: pod tą nazwą zapisuje się ukończenie — nie zmieniać.
var STAGES = [null,
  // w prawo, do Zagórza: szkolenie (d: 0, zawsze najłatwiejsze), potem świnie i knury
  { key: 'laki', L: LANDS[0], x: 165, y: 18, par: 29, d: 0 },
  { key: 'wawoz', L: CANYON_LAND, x: 325, y: -12, par: 1 },
  { key: 'droga', L: ROAD_LAND, x: 485, y: 18, par: 2 },
  { key: 'bitwa', L: BATTLE_LAND, x: 645, y: -12, par: 3 },
  { key: 'drzewo', L: VILLAGE_LAND, x: 805, y: 18, par: 4 },
  { key: 'ruinyzamku', L: RUINCASTLE_LAND, x: 965, y: 0, par: 5, boss: 'warthog' },
  // w dół: hieny
  { key: 'las', L: LANDS[2], x: 0, y: 135, par: 29 },
  { key: 'dolina', L: LANDS[6], x: -70, y: 262, par: 7 },
  { key: 'oboz', L: LANDS[3], x: -75, y: 390, par: 8, boss: 'boss' },
  // z Hienowego Lasu w dół i na prawo: pustynia
  { key: 'piaski', L: DESERT_LAND, x: 130, y: 235, par: 7 },
  { key: 'oaza', L: OASIS_LAND, x: 235, y: 345, par: 10 },
  { key: 'jaskinia', L: CAVE_LAND, x: 395, y: 385, par: 11, boss: 'serpent' },
  // w górę: owady
  { key: 'bagna', L: LANDS[8], x: 0, y: -135, par: 29 },
  { key: 'moczary', L: LANDS[9], x: 75, y: -260, par: 13 },
  { key: 'bazyliszek', L: RUINS_LAND, x: 240, y: -262, par: 14, boss: 'basilisk' },
  // w lewo: rzeka, a za nią mewy
  { key: 'rzeczka', L: LANDS[1], x: -165, y: 18, par: 29 },
  { key: 'skaly', L: LANDS[4], x: -325, y: -12, par: 16 },
  { key: 'statek', L: LANDS[5], x: -485, y: 18, par: 17 },
  { key: 'wybrzeze', L: LANDS[7], x: -645, y: 0, par: 18, boss: 'archgull' },
  { key: 'zamek', L: CASTLE_LAND, x: -180, y: -135, par: 21, also: 16, boss: 'castle' },
  { key: 'jeleniowo', L: TOWN_LAND, x: -95, y: -76, par: 29 }, // miasto: tuż na lewo od Podgrodzia, obok zamku
  // z Jeleniowa na północ, za góry: zima
  { key: 'jagodkowo', L: BERRY_LAND, x: -95, y: -225, par: 21 },
  { key: 'szczyty', L: PEAKS_LAND, x: -95, y: -480, par: 22 },
  { key: 'zimowylas', L: WINTER_LAND, x: -165, y: -605, par: 23 },
  { key: 'jezioro', L: LAKE_LAND, x: -75, y: -730, par: 24 },
  { key: 'kolce', L: SPIKES_LAND, x: -150, y: -855, par: 25, boss: 'icedragon' },
  // z Hienowego Lasu w dół i na lewo: sawanna
  { key: 'sawanny', L: SAVANNA_LAND, x: -215, y: 228, par: 7 },
  { key: 'poscig', L: CHASE_LAND, x: -375, y: 248, par: 27, boss: 'wyvern' },
  { key: 'podgrodzie', L: HOME_LAND, x: 0, y: 0 }, // środek mapy: miasto, z którego wychodzi się bramą (HOME_NO)
  { key: 'wioska', L: HAMLET_LAND, x: 172, y: -118, par: 1 } // na północ od Królewskich Łąk
];
(function () {
  function far(s) { return s.d !== undefined ? s.d : s.par ? far(STAGES[s.par]) + 1 : 0; }
  for (var i = 1; i < STAGES.length; i++) { var s = STAGES[i]; s.d = far(s); s.lvl = 1 + s.d * 3; }
})();
var HOME_NO = 29; // numer Podgrodzia w STAGES
function stageLinks(n) { // sąsiednie krainy
  var out = [];
  for (var i = 1; i < STAGES.length; i++) if (STAGES[i].par === n || STAGES[i].also === n || STAGES[n].par === i || STAGES[n].also === i) out.push(i);
  return out;
}
function landDef(n) { return n ? STAGES[n].L : HOME_LAND; } // 0 = Podgrodzie (lobby)
function lvl() { return STAGES[wave] ? STAGES[wave].lvl : 1; } // siła wrogów w obecnej krainie
function isBoss(n) { return !!(STAGES[n] && STAGES[n].boss); }
function bossTypeFor(n) { return STAGES[n].boss; }
function isCastle(n) { return isBoss(n) && STAGES[n].boss === 'castle'; }
var landNo = 1; // numer obecnej krainy (gość buduje u siebie tę samą: buildLand(landNo))
var obstacles = [], stream = null, land = LANDS[0], slows = [], sea = null, seaT = 0, castle = null, pools = [], islands = [];
// na mapie: idą z travelFrom do travelSel (travelPos 0..1); travelHold: jak długo trzymają kierunek
var travelT = 0, travelBuilt = false, travelSel = 1, travelFrom = 1, travelPos = 1, travelHold = 0, travelGo = false, travelWant = false, travelOutT = 0, travelDir = 0;
var TERRAIN_SLOW = { water: WATER_SLOW, bush: BUSH_SLOW, rubble: RUBBLE_SLOW, ladder: 0.5, poison: WATER_SLOW, swamp: 0.6, venom: 0.7, dune: DUNE_SLOW }; // na drabinie wspina się wolno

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
    if (ex * ex + ey * ey < 1) return pl.ice ? 'ice' : pl.life ? 'venom' : (pl.poison ? 'poison' : 'water');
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
  if (ter === 'dune') { burst(x, y, 2, land.ice ? '#ffffff' : '#e8c98a', 60, 3); return; }
  if (ter === 'ice') { if (Math.random() < 0.4) burst(x, y, 1, '#ffffff', 50, 2.5); return; }
  if (ter === 'water') burst(x, y, 2, '#bfe3ff', 60, 3);
  else if (ter === 'bush') burst(x, y - 8, 2, '#4f9a3c', 70, 3);
  else if (ter === 'rubble') burst(x, y, 2, '#9a958a', 50, 2.5);
  else if (ter === 'swamp') burst(x, y, 2, '#5a6a42', 50, 3);
  else if (ter === 'poison' || ter === 'venom') burst(x, y, 2, '#a8ff5a', 60, 3);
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
    if (chase && b.scroll && o.hero) continue; // w pościgu na przeszkody się wpada (crashInto)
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
    if (b.kind === 'townhouse') { // za domem można się schować
      if (Math.abs(pr.x - b.x) < b.w / 2 && Math.abs(pr.y - b.y) < b.h / 2) return b;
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
  // zwykła kraina mieści się na ekranie, Jeleniowo jest większe (kamera: cam)
  ARENA.x1 = (L.town ? townMap(L).w : W) - 34; ARENA.y1 = (L.town ? townMap(L).h : H) - 22;
  if (L.home) return { obstacles: HOME.houses.concat(HOME.props), stream: null, land: L, slows: [], castle: null, pools: [], islands: [], seed: seed };
  if (L.town) return buildTown(L, seed);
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
    if (L.boarding) { // przejście wzdłuż burt i dojścia do kładek zostają wolne
      var gd = Math.max(SHIPS.y0 - py, py - SHIPS.y1) - rad;
      if (gd < 44) return false;
      for (var qk = 0; qk < SHIPS.planks.length; qk++) if (gd < 80 && Math.abs(px - SHIPS.planks[qk]) < SHIPS.pw / 2 + rad + 20) return false;
    }
    for (var q = 0; q < obs.length; q++) {
      if (obs[q].kind === 'gap') continue;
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
  if (L.iceLake) { // zamarznięte jezioro prawie na całą planszę, świerki i kamienie tylko na brzegu
    var il = { x: (X0 + X1) / 2 + 50, y: (Y0 + Y1) / 2, rx: 330, ry: 172, poison: false, lake: true, ice: true };
    pl.push(il);
    for (k = 0; k < 14; k++) for (tries = 0; tries < 40; tries++) {
      x = ENTRY + sr() * (X1 - ENTRY - 20); y = Y0 + 26 + sr() * (Y1 - Y0 - 44);
      var iex = (x - il.x) / (il.rx + 24), iey = (y - il.y) / (il.ry + 24), oki2 = iex * iex + iey * iey > 1;
      for (i = 0; i < obs.length; i++) if (dist2(x, y, obs[i].x, obs[i].y) < 58 * 58) oki2 = false;
      if (oki2) { obs.push(k % 4 === 3 ? { kind: 'rock', x: x, y: y, r: 13, v: sr() } : { kind: 'pine', x: x, y: y, r: 13, v: sr() }); break; }
    }
  }
  if (L.peaks) { // Śnieżne Szczyty: skośne ściany z głazów zagradzają drogę; w każdej dwa przejścia
    for (k = 0; k < 3; k++) {
      var pwx = X0 + 285 + k * 215, lean = k % 2 ? -0.22 : 0.22, g1 = Y0 + 65 + sr() * 70, g2 = Y1 - 65 - sr() * 70;
      for (y = Y0 + 14; y <= Y1 - 10; y += 28) {
        if (Math.abs(y - g1) < 48 || Math.abs(y - g2) < 48) continue;
        obs.push({ kind: 'rock', x: pwx + (y - (Y0 + Y1) / 2) * lean + (sr() - 0.5) * 14, y: y, r: 17 + sr() * 6, v: sr(), big: true });
      }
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
  if (L.chase) { // sawanna, przez którą pędzą konie: przeszkody jadą w lewo i wracają z prawej
    var CK = ['tree', 'rock', 'bush', 'tree', 'pool', 'rock', 'tree', 'bush', 'pool', 'rock', 'tree', 'bush', 'pool', 'rock', 'tree'];
    for (i = 0; i < CK.length; i++) {
      var ci = { kind: CK[i], x: X0 + 430 + i * (CHASE_SPAN - 330) / CK.length, y: Y0 + 40 + sr() * (Y1 - Y0 - 60), v: sr(), scroll: true };
      if (CK[i] === 'pool') { ci.rx = 50 + sr() * 18; ci.ry = 28 + sr() * 10; ci.poison = false; pl.push(ci); }
      else if (CK[i] === 'bush') { ci.r = 24 + sr() * 7; sl.push(ci); }
      else { ci.r = CK[i] === 'tree' ? 13 : 14 + sr() * 5; obs.push(ci); }
    }
  }
  if (L.hamlet) { // chatki chomików wokół studni
    var HM = [[X0 + 290, Y0 + 88], [X0 + 590, Y0 + 80], [X0 + 330, Y1 - 62], [X0 + 640, Y1 - 70], [X0 + 740, (Y0 + Y1) / 2 - 10]];
    for (k = 0; k < HM.length; k++) obs.push({ kind: 'cottage', x: HM[k][0], y: HM[k][1], w: 88, h: 46, v: sr() });
    obs.push({ kind: 'well', x: X0 + 470, y: (Y0 + Y1) / 2, r: 24 });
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
  // Abordaż: morze między statkami (z przerwami na kładki) i po dwa maszty na każdym statku
  if (L.boarding) {
    var gx0 = X0 - 40;
    for (k = 0; k <= SHIPS.planks.length; k++) {
      var gx1 = k < SHIPS.planks.length ? SHIPS.planks[k] - SHIPS.pw / 2 : X1 + 40;
      obs.push({ kind: 'gap', x: (gx0 + gx1) / 2, y: (SHIPS.y0 + SHIPS.y1) / 2, w: gx1 - gx0, h: SHIPS.y1 - SHIPS.y0 });
      gx0 = gx1 + SHIPS.pw;
    }
    obs.push({ kind: 'mast', x: 384, y: 190, r: 12, tall: 95 });
    obs.push({ kind: 'mast', x: 634, y: 190, r: 12, tall: 95 });
    obs.push({ kind: 'mast', x: 384, y: 430, r: 12, tall: 120, foe: true });
    obs.push({ kind: 'mast', x: 650, y: 430, r: 12, tall: 120, foe: true });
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
  place(L.pines || 0, 12, function (px, py) { return { kind: 'pine', x: px, y: py, r: 12, v: sr() }; });
  place(L.spikes || 0, function () { return 13 + sr() * 7; }, function (px, py, rr) { return { kind: 'icespike', x: px, y: py, r: rr, v: sr() }; });
  place(L.willows || 0, 15, function (px, py) { return { kind: 'willow', x: px, y: py, r: 14, v: sr() }; });
  place(L.mushrooms || 0, function () { return 12 + sr() * 6; }, function (px, py, rr) { return { kind: 'mushroom', x: px, y: py, r: rr, v: sr() }; });
  place(L.ruins ? 4 : (L.chests || 0), 16, function (px, py) { return { kind: 'chest', x: px, y: py, w: 30, h: 24, hp: 4, maxhp: 4, hits: {}, archers: 0, v: sr(), breakable: true }; });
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
  chase = land.chase ? { dist: 0, speed: 0 } : null;
  hamlet = land.hamlet ? makeHamlet() : null;
  storm = land.storm ? { t: rand(6, 9), n: 0, tw: null } : null;
  allies = []; // legion ustawia enterStage
  village = land.village ? makeVillage() : null;
  town = null;
  if (!land.home) folk = []; // mieszkańcy są tylko w Jeleniowie (lobby)
  if (land.home) cam = { x: 0, y: 0 }; else if (land.town) buildNav(); else { cam.x = 0; cam.y = 0; }
  for (var sp = 0; sp < players.length; sp++) { players[sp].onCart = false; players[sp].carry = false; players[sp].rescueT = 0; }
  seaT = SEA_PERIOD * 0.7; // pierwsza fala przychodzi po chwili
}

// Gracze wchodzą do krainy z lewej strony
function placeAtEntry(p) {
  if (land.home) { // na rynku, naprzeciw sklepów
    p.x = HOME.spawn.x + [0, 1, -1, 2][p.slot] * 52; p.y = HOME.spawn.y; pushOut(p);
    p.face = Math.PI / 2; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
  if (chase) { // wszyscy już siedzą na koniach
    p.x = ARENA.x0 + 330 + (p.slot % 2) * 90; p.y = ARENA.y0 + 95 + p.slot * 95;
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
    return;
  }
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
  if (land.boarding) { // drużyna zaczyna na górnym statku
    p.x = ARENA.x0 + 55 + (p.slot % 2) * 45; p.y = (ARENA.y0 + SHIPS.y0) / 2 + (p.slot < 2 ? -32 : 32);
    p.face = 0; p.kx = 0; p.ky = 0; p.atkT = 0; p.spT = 0; p.dashT = 0;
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
  'waveTimer', 'spawnQueue', 'spawnTimer', 'bossT', 'banner', 'swingCounter', 'overTimer', 'done', 'tut', 'diff', 'diffToast',
  'heroShots', 'castleLost', 'king', 'kingLost', 'cart', 'cartLost', 'allies', 'village', 'villageLost', 'town', 'cam', 'landNo',
  'obstacles', 'stream', 'land', 'slows', 'sea', 'seaT', 'castle', 'pools', 'islands', 'travelT', 'travelBuilt',
  'travelSel', 'travelFrom', 'travelPos', 'travelHold', 'travelGo', 'travelWant', 'travelOutT', 'travelDir', 'folk', 'gateT', 'chase', 'storm', 'hamlet'
];
function syncEnemies() { // w mieście goście dostają tylko wrogów z ekranu i okolicy (resztę pokazuje plan: town.gangs)
  if (!land || !land.town) return enemies;
  var out = [];
  for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.x > cam.x - 90 && e.x < cam.x + W + 90 && e.y > cam.y - 60 && e.y < cam.y + H + 90) out.push(e); }
  return out;
}
function getSyncState() {
  return {
    state: state,
    players: players,
    enemies: syncEnemies(),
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
    bossT: bossT,
    banner: banner,
    swingCounter: swingCounter,
    overTimer: overTimer,
    done: done,
    tut: tut,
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
    town: town,
    cam: cam,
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
    travelFrom: travelFrom,
    travelPos: travelPos,
    travelHold: travelHold,
    travelGo: travelGo,
    travelWant: travelWant,
    travelOutT: travelOutT,
    travelDir: travelDir,
    folk: packFolk(),
    gateT: gateT,
    chase: chase,
    storm: storm,
    hamlet: hamlet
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
  bossT = o.bossT;
  banner = o.banner;
  swingCounter = o.swingCounter;
  overTimer = o.overTimer;
  done = o.done;
  tut = o.tut;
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
  town = o.town;
  cam = o.cam;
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
  travelFrom = o.travelFrom;
  travelPos = o.travelPos;
  travelHold = o.travelHold;
  travelGo = o.travelGo;
  travelWant = o.travelWant;
  travelOutT = o.travelOutT;
  travelDir = o.travelDir;
  folk = unpackFolk(o.folk);
  gateT = o.gateT;
  chase = o.chase;
  storm = o.storm;
  hamlet = o.hamlet;
}
var CONST_ROOTS = [
  ARENA, COLORS, HEROES, ETYPES, BOSS_NAMES, DIFF, GULL_OF, INSECT_OF, CASTLE_STORM, LANDS, ROAD_LAND,
  BATTLE_LAND, VILLAGE_LAND, RUINCASTLE_LAND, RUINS_LAND, CASTLE_LAND, TERRAIN_SLOW,
  DESERT_OF, DESERT_LAND, OASIS_LAND, CANYON_LAND, CAVE_LAND, TOWN_LAND, TOWN, HOME_LAND, HOME, SAVANNA_LAND, CHASE_LAND, HAMLET_LAND,
  BERRY_LAND, PEAKS_LAND, WINTER_LAND, LAKE_LAND, SPIKES_LAND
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
    if (v.mix) return { $h: v.mix }; // bohater z wybraną bronią: sama nazwa mieszanki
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
    if (v.$h) { var hm = String(v.$h).split(','); return mixHero(+hm[0], +hm[1], +hm[2]); }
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
