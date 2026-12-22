/*
 * Test logiki bez przeglądarki:  node testy/logika.js
 *
 * Wczytuje samą logika.js do pustego środowiska (bez window, document, canvas, dźwięku) i:
 *  1. sprawdza, że logika nie wspomina o rzeczach z przeglądarki,
 *  2. sprawdza, że nazwy dźwięków w logice (SND_NAMES) zgadzają się z SOUND w game.js,
 *  3. sprawdza, że SYNC_VARS (stan wysyłany gościom gry przez internet) obejmuje każdą zmienną stanu,
 *  4. gra botem w kolejnych krainach (1–36): bohaterowie są nieśmiertelni, a co kilka sekund test
 *     pokonuje wszystkich wrogów, żeby fale szły dalej. Każdy wyjątek w logice kończy test błędem.
 *     Co 5 s stan jest kodowany (encodeState), rozkodowany w osobnym „gościu” (decodeState) i kodowany
 *     jeszcze raz — obie paczki muszą być identyczne. Test podaje też rozmiar paczki.
 * Losowanie ma stałe ziarno, więc wynik jest zawsze ten sam.
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var DIR = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(DIR, 'logika.js'), 'utf8');
var gameSrc = fs.readFileSync(path.join(DIR, 'game.js'), 'utf8');
var fails = 0;
function ok(cond, msg) { console.log((cond ? 'OK    ' : 'BŁĄD  ') + msg); if (!cond) fails++; }

// 1. Żadnych odwołań do przeglądarki (poza komentarzami i napisami)
var code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
var BROWSER = ['window', 'document', 'navigator', 'localStorage', 'canvas', 'ctx', 'AudioContext', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'location', 'WebSocket'];
var found = BROWSER.filter(function (w) { return new RegExp('\\b' + w + '\\b').test(code); });
ok(!found.length, 'logika.js nie używa przeglądarki' + (found.length ? ': ' + found.join(', ') : ''));

// 2. Dźwięki
var sb = gameSrc.slice(gameSrc.indexOf('var SOUND = {'));
sb = sb.slice(0, sb.indexOf('\n  };'));
var soundKeys = (sb.match(/^ {4}([a-zA-Z]+): function/mg) || []).map(function (x) { return x.trim().split(':')[0]; });

// 3. Logika w pustym środowisku
var seed = 12345;
var M = Object.create(Math);
M.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
var fx = {};
var ctx = vm.createContext({ Math: M, JSON: JSON, console: console });
vm.runInContext(src, ctx, { filename: 'logika.js' });
var G = ctx;
// gość: druga, osobna kopia logiki, która tylko przyjmuje stan
var guest = vm.createContext({ Math: M, JSON: JSON, console: console });
vm.runInContext(src, guest, { filename: 'logika.js (gość)' });
var sizes = [], syncBad = 0;
function checkSync() {
  var a = JSON.stringify(G.encodeState());
  sizes.push(a.length);
  guest.decodeState(JSON.parse(a));
  var b = JSON.stringify(guest.encodeState());
  if (a !== b && syncBad++ < 3) {
    var k = 0; while (k < a.length && a[k] === b[k]) k++;
    console.log('      różnica w paczce przy znaku ' + k + ': ' + a.slice(Math.max(0, k - 80), k + 40) + '\n      gość: ' + b.slice(Math.max(0, k - 80), k + 40));
  }
}
// zmienne globalne logiki (małą literą), których nie ma w SYNC_VARS
var topVars = [];
code.replace(/^var ([^;]+);/mg, function (m, list) { list.replace(/(?:^|,)\s*([a-z][A-Za-z0-9_]*)\s*(?==|,|$)/g, function (m2, n) { topVars.push(n); }); });
var notSynced = topVars.filter(function (n) { return G.SYNC_VARS.indexOf(n) < 0 && ['sources', 'constList'].indexOf(n) < 0; });
ok(topVars.length > 40 && !notSynced.length, 'SYNC_VARS obejmuje stan gry (' + G.SYNC_VARS.length + ' zmiennych)' + (notSynced.length ? ', brak: ' + notSynced.join(', ') : ''));
var missing = soundKeys.filter(function (k) { return G.SND_NAMES.indexOf(k) < 0; });
var extra = G.SND_NAMES.filter(function (k) { return soundKeys.indexOf(k) < 0; });
ok(soundKeys.length > 20 && !missing.length && !extra.length, 'SND_NAMES zgadza się z SOUND w game.js (' + soundKeys.length + ' dźwięków)' +
  (missing.length ? ', brak w logice: ' + missing.join(',') : '') + (extra.length ? ', brak w game.js: ' + extra.join(',') : ''));
['land', 'snd', 'burst', 'particle', 'text', 'shake', 'scroll', 'clear', 'tick', 'save'].forEach(function (k) {
  G.FX[k] = function (a) { fx[k] = (fx[k] || 0) + 1; if (k === 'snd' && soundKeys.indexOf(a) < 0) throw new Error('nieznany dźwięk ' + a); };
});

var DT = 1 / 60, frameNo = 0;
var bot = G.getSource('bot', true);
var held = {};
function step(buttons) {
  G.inputBegin();
  bot.seen = true;
  bot.mx = buttons.mx || 0; bot.my = buttons.my || 0; bot.ax = 0; bot.ay = 0;
  G.BTN_KEYS.forEach(function (k) { bot[k] = !!buttons[k]; });
  bot.left = bot.mx < -0.6; bot.right = bot.mx > 0.6;
  bot.any = bot.atk || bot.sp || bot.dash || bot.opt || bot.tri || bot.shot;
  G.inputEnd();
  G.gameStep(DT);
  frameNo++;
}
function tap(k) { var b = {}; b[k] = true; step(b); step({}); }
function godMode() {
  for (var i = 0; i < G.players.length; i++) { var p = G.players[i]; if (!p.down) p.hp = G.MAXHP; }
  if (G.king && !G.king.down) G.king.hp = G.KING_HP;
}
function killAll() {
  for (var i = G.enemies.length - 1; i >= 0; i--) {
    var e = G.enemies[i];
    if (!e.dead && e.hp > 0) G.damageEnemy(e, 999, e.x, e.y - 1, 0, G.players[0]);
  }
}

try {
  G.setLand(1);
  for (var i = 0; i < 5; i++) step({});
  tap('atk');                                   // dołącz
  ok(G.players.length === 1, 'bot dołączył w menu');
  tap('opt');                                   // start
  ok(G.state === 'play' && G.wave === 1, 'gra wystartowała');

  var visited = {}, results = [];
  for (var n = 1; n <= 36; n++) {
    if (n > 1) { // skok do krainy n, tak jak po wybraniu jej na mapie wyprawy
      if (G.state !== 'play') { G.startGame(); }
      G.wave = n - 1; G.setLand(n);
      for (i = 0; i < G.players.length; i++) { G.placeAtEntry(G.players[i]); G.players[i].inv = 1.5; }
      G.nextWave();
    }
    visited[G.land.name] = 1;
    var t = 0, outcome = 'limit czasu';
    while (t < 90) {
      godMode();
      var ph = Math.floor(t * 2) % 8, dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      step({ mx: dirs[ph][0], my: dirs[ph][1], atk: true, shot: frameNo % 45 === 0, dash: frameNo % 80 === 0, sp: frameNo % 200 === 0 });
      t += DT;
      if (frameNo % 300 === 0) checkSync();
      if (G.waveState === 'fight' && Math.floor(t / 6) !== Math.floor((t - DT) / 6)) killAll();
      if (G.state === 'gameover') { outcome = 'koniec gry'; break; }
      if (G.waveState === 'travel') { outcome = 'kraina ukończona'; break; }
    }
    results.push(n + ': ' + G.land.name + ' — ' + outcome + ' (' + Math.round(t) + ' s)');
  }
  console.log('      ' + results.join('\n      '));
  // mapa wyprawy: wybór następnej krainy w prawo i X
  if (G.waveState === 'travel') {
    var w0 = G.wave;
    for (i = 0; i < 60; i++) step({});
    tap('right'); step({ mx: 1 }); step({});
    for (i = 0; i < 120; i++) step({});
    tap('atk');
    for (i = 0; i < 200; i++) step({});
    ok(G.wave === w0 + 2 && G.waveState !== 'travel', 'mapa wyprawy: wybór krainy dalej i wyjazd (fala ' + G.wave + ')');
  }
  ok(sizes.length > 50 && !syncBad, 'stan gry przechodzi do gościa bez zmian (' + sizes.length + ' paczek, różnych: ' + syncBad + ')');
  sizes.sort(function (a, b) { return a - b; });
  console.log('      rozmiar paczki: mediana ' + sizes[sizes.length >> 1] + ' B, największa ' + sizes[sizes.length - 1] + ' B');
  ok(Object.keys(visited).length >= 10, 'odwiedzone krainy: ' + Object.keys(visited).length);
  ok(fx.snd > 100 && fx.burst > 100 && fx.land > 30, 'logika zgłasza efekty przez FX: ' + JSON.stringify(fx));
  // pauza i koniec gry
  tap('opt'); ok(G.state === 'pause', 'pauza'); tap('opt'); ok(G.state === 'play', 'powrót z pauzy');
  for (i = 0; i < G.players.length; i++) G.hurtPlayer(G.players[i], 99, G.players[i].x + 1, G.players[i].y);
  for (i = 0; i < 400 && G.state === 'play'; i++) step({});
  ok(G.state === 'gameover', 'koniec gry, gdy wszyscy leżą');
} catch (e) {
  ok(false, 'wyjątek w logice w klatce ' + frameNo + ': ' + (e && e.stack || e));
}
console.log(fails ? '\n' + fails + ' błędów' : '\nwszystko działa');
process.exit(fails ? 1 : 0);
