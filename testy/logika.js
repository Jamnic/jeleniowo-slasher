  /*
 * Test logiki bez przeglądarki:  node testy/logika.js
 *
 * Wczytuje samą logika.js do pustego środowiska (bez window, document, canvas, dźwięku) i:
 *  1. sprawdza, że logika nie wspomina o rzeczach z przeglądarki,
 *  2. sprawdza, że nazwy dźwięków w logice (SND_NAMES) zgadzają się z SOUND w game.js,
 *  3. sprawdza, że SYNC_VARS (stan wysyłany gościom gry przez internet) obejmuje każdą zmienną stanu,
 *  4. gra botem we wszystkich krainach mapy wyprawy (przechodzi do nich po mapie): bohaterowie są nieśmiertelni, a co kilka sekund test
 *     pokonuje wszystkich wrogów, żeby fale szły dalej. Każdy wyjątek w logice kończy test błędem.
 *     Co 5 s stan jest kodowany (encodeState), rozkodowany w osobnym „gościu” (decodeState) i kodowany
 *     jeszcze raz — obie paczki muszą być identyczne. Test podaje też rozmiar paczki.
 * Szybciej, w częściach naraz:  node testy/logika.js 1  (i 2, 3, 4) — 1, 2: krainy na zmianę, 3: przygody i miasteczka, 4: pozostałe.
 * Losowanie ma stałe ziarno, więc wynik jest zawsze ten sam.
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var DIR = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(DIR, 'logika.js'), 'utf8');
var gameSrc = fs.readFileSync(path.join(DIR, 'game.js'), 'utf8');
var fails = 0, PART = Number(process.argv[2]) || 0; // 0 = wszystko
function part(n) { return !PART || PART === n; }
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
var notSynced = topVars.filter(function (n) { return G.SYNC_VARS.indexOf(n) < 0 && ['sources', 'constList', 'gearBook', 'folkT', 'cam'].indexOf(n) < 0; });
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
  for (var i = 0; i < G.players.length; i++) { var p = G.players[i]; if (!p.down) p.hp = p.maxhp; }
  if (G.king && !G.king.down) G.king.hp = G.KING_HP;
}
function killAll() {
  for (var i = G.enemies.length - 1; i >= 0; i--) {
    var e = G.enemies[i];
    if (!e.dead && e.hp > 0) G.damageEnemy(e, 999, e.x, e.y - 1, 0, G.players[0]);
  }
}

function koniec() {
  if (syncBad) ok(false, 'stan gry u gościa różni się: ' + syncBad);
  console.log(fails ? '\n' + fails + ' błędów' : '\nwszystko działa');
  process.exit(fails ? 1 : 0);
}
function wait0(k) { while (k-- > 0) step({}); }
try {
  G.setLand(1);
  for (var i = 0; i < 5; i++) step({});
  // Jeleniowo (lobby): od razu stoi w nim bohater, którego przejmuje pierwszy gracz
  G.goHome();
  var me = G.players[0];
  ok(G.state === 'lobby' && G.land.home && G.players.length === 1 && me.auto && G.folk.length > 25, 'gra zaczyna się w Jeleniowie, mieszkańców: ' + G.folk.length);
  step({ mx: 1 }); step({});
  ok(!me.auto && me.src === 'bot' && G.players.length === 1, 'pierwszy ruch przejmuje czekającego bohatera');
  var goTo = function (x, y) { for (var g = 0; g < 900 && G.dist2(me.x, me.y, x, y) > 64; g++) { var gx = x - me.x, gy = y - me.y, gd = Math.sqrt(gx * gx + gy * gy); step({ mx: gx / gd, my: gy / gd }); } step({}); };
  var shop = function (id) { var q = G.CITY.shops.filter(function (z) { return z.id === id; })[0]; goTo(q.x, G.CITY.cy); goTo(q.x, q.y + 26); if (me.shop) return false; for (var g = 0; g < 60 && !me.shop; g++) step({ mx: Math.max(-1, Math.min(1, (q.x - me.x) / 12)), my: -1 }); step({}); return me.shop === id; }; // wchodzi się, idąc w drzwi
  var saved = ''; G.FX.save = function (k, v) { fx.save = (fx.save || 0) + 1; if (k === 'jeleniowo_stroj') saved = v; };
  // wnętrza: chodzi się po pokoju, X bierze przedmiot, wychodzi się drzwiami na dole
  var items = function () { return G.roomOf(G.CITY, me.shop).items; };
  var take = function (k, v) { // dojście do przedmiotu (najpierw środkiem pokoju) i X
    var it = items().filter(function (q) { return q.k === k && q.v === v; })[0];
    var y0 = G.roomOf(G.CITY, me.shop).y, top = it.y < y0 + 300, sit = k === 'hero', lane = k === 'col' ? y0 + 460 : sit ? y0 + 425 : y0 + 325;
    goIn(480, me.y); goIn(480, lane); if (top || sit || k === 'col') goIn(it.x, lane);
    goIn(it.x, it.y, it.r + me.r + 8);
    if (G.nearItem(me) !== it) return false;
    tap('atk'); return G.hasItem(me, it);
  };
  var goIn = function (x, y, lim) { for (var g = 0; g < 400 && me.shop && G.dist2(me.x, me.y, x, y) > (lim || 5) * (lim || 5); g++) { var gx = x - me.x, gy = y - me.y, gd = Math.sqrt(gx * gx + gy * gy); step({ mx: gx / gd, my: gy / gd }); } step({}); };
  var leave = function () { var y0 = G.roomOf(G.CITY, me.shop).y; if (me.shop === 'hero') { goIn(me.x, y0 + 425); goIn(480, y0 + 425); } else goIn(480, y0 + 310); for (var g = 0; g < 200 && me.shop; g++) step({ my: 1 }); step({}); return !me.shop && G.state === 'lobby'; };
  ok(shop('hero') && items().length === G.HOME.heroes.length && G.roomOf(G.HOME, 'hero').seats.length === 6, 'do karczmy da się wejść, przy stołach siedzą bohaterowie'); checkSync();
  ok(guest.roomOf(guest.CITY, guest.players[0].shop).items.length === G.HOME.heroes.length, 'gość widzi to samo wnętrze');
  var badHero = G.HOME.heroes.filter(function (k) { return !take('hero', k) || me.heroIdx !== k; }); ok(!badHero.length, 'do każdego bohatera w karczmie da się podejść i się w niego zamienić ' + badHero.map(function (k) { return G.HEROES[k].short; }));
  ok(take('hero', 1) && me.hero.style === 'dual' && me.fit === 0, 'nowa postać ma własną broń i strój');
  // Kuchnia Szopa: rozmowa z karczmarzem zamiast krainy na mapie
  ok(G.STAGES[G.KITCHEN_NO].key === 'kuchnia' && G.STAGES[G.KITCHEN_NO].talk && !G.stageLinks(G.KITCHEN_NO).length, 'Kuchni Szopa nie ma na mapie');
  var chat = function () { var K = G.keeperPos(G.roomOf(G.CITY, 'hero')); me.x = K.x; me.y = K.y + 40; me.kx = me.ky = 0; };
  for (var kt = 0; kt < 900; kt++) { chat(); if (G.nearKeeper(me) && !G.nearItem(me)) break; step({}); }
  tap('atk'); ok(G.state === 'lobby' && me.askT > 0, 'X przy Grubym Szopie zaczyna rozmowę'); checkSync();
  chat(); step({}); chat(); tap('atk'); ok(G.state === 'play' && G.wave === G.KITCHEN_NO && G.land.quest === 'kitchen' && !me.shop, 'drugi X: drużyna idzie do kuchni'); checkSync();
  for (kt = 0; kt < 60; kt++) step({}); tap('opt'); tap('tri'); ok(G.state === 'lobby' && G.CITY === G.HOME && me.shop === 'hero', 'po wyjściu z kuchni drużyna stoi znowu w karczmie'); checkSync();
  for (kt = 0; kt < 60; kt++) step({});
  ok(leave() && Math.abs(me.x - G.CITY.shops[0].x) < 60, 'wyjście drzwiami na dole prowadzi przed karczmę');
  shop('wpn'); ok([0, 4, 12].every(function (w) { return take('wpn', w) && me.hero.wpn === w; }) && me.hero.main === 'xbow' && items().length === 4, 'kuźnia w Podgrodziu: miecz i tarcza, sztylety, kusza i skrzynia');
  ok(take('own', 0) && me.hero.wpn === 1 && me.gear.w === -1, 'ze skrzyni bierze się własną broń'); ok(take('wpn', 0) && me.hero.shield && me.heroIdx === 1, 'miecz i tarcza dla Leona'); leave();
  shop('rng'); ok(G.HEROES.slice(0, G.RANGED_SHOP).every(function (h, k) { return k === G.FIRE_RNG ? !items().some(function (q) { return q.k === 'rng' && q.v === k; }) : take('rng', k) && me.hero.rng === k; }) && take('own', 0) && me.gear.s === -1, 'łuczarz: każdą broń da się wziąć, a ze skrzyni własną'); take('rng', 0); ok(me.hero.shot.kind === 'bolt', 'kusza od łuczarza'); leave();
  shop('mag'); ok(take('wpn', 16) && me.hero.main === 'wand' && me.hero.elem === 'earth' && me.hero.shot.kind === 'stoneball', 'w kościele w Podgrodziu jest różdżka ziemi'); checkSync(); leave();
  shop('wpn'); take('wpn', 4); leave();
  shop('fit'); ok(take('fit', 0) && take('fit', 2) && G.COLORS.every(function (c, k) { return take('col', k) && me.col === c; }), 'krawiec: stroje i wszystkie kolory'); take('col', 1);
  var pal = G.addPlayer('kolega'), pc = pal.gear.c; G.takeItem(me, items().filter(function (q) { return q.k === 'col' && q.v === pc; })[0]); ok(pc !== 1 && me.gear.c === 1, 'zajętego koloru nie da się wziąć'); G.players.length = 1; leave();
  shop('hero'); take('hero', 2); tap('opt'); ok(!me.shop && G.state === 'lobby', 'OPTIONS też wychodzi z pokoju'); ok(me.heroIdx === 2 && me.hero.wpn === 4 && me.fit === 2, 'wybrana broń i strój zostają po zmianie postaci');
  guest.loadGear(saved); guest.loadGear('{"m0":{"h":99}}'); guest.loadGear('x');
  ok(JSON.stringify(guest.gearBook.m0) === JSON.stringify(me.gear), 'wyposażenie zapisuje się i wczytuje: ' + saved);
  guest.gearBook = {};
  var two = G.addPlayer('drugi'); ok(two.col !== me.col, 'dwoje graczy ma różne kolory'); G.players.length = 1;
  tap('opt'); ok(G.state === 'pause', 'pauza w Jeleniowie'); tap('tri'); ok(G.players.length === 1, 'ostatni gracz nie może odejść'); tap('atk'); ok(G.state === 'lobby', 'powrót z pauzy do Jeleniowa');
  var said = {}, stuck = 0, inHouse = 0, path = G.folk.map(function (f) { return { x: f.x, y: f.y, d: 0 }; });
  me.x = 680; me.y = 560; 
  for (i = 0; i < 60 * 60; i++) {
    step({ mx: Math.sin(i / 90), my: Math.cos(i / 130) * 0.4 });
    G.folk.forEach(function (f, k) {
      if (f.say) said[f.say] = 1;
      path[k].d += Math.sqrt(G.dist2(f.x, f.y, path[k].x, path[k].y)); path[k].x = f.x; path[k].y = f.y;
      G.HOME.houses.forEach(function (h) { if (Math.abs(f.x - h.x) < h.w / 2 && Math.abs(f.y - h.y) < h.h / 2) inHouse++; });
    });
    if (i % 200 === 0) checkSync();
  }
  path.forEach(function (q) { if (q.d < 60) stuck++; });
  said = Object.keys(said);
  ok(!stuck && !inHouse && said.length > 8 && said.some(function (t) { return t.indexOf('Jeleń') >= 0; }), 'mieszkańcy chodzą i mówią (różnych haseł: ' + said.length + ', np. ' + said.slice(0, 4).join(' / ') + '; stoi: ' + stuck + ', w ścianie: ' + inHouse + ')');
  // brama: wszyscy gracze muszą przy niej stanąć
  G.addPlayer('drugi'); G.getSource('drugi', true); 
  two = G.players[1]; var oldEnd = G.inputEnd; G.inputEnd = function () { G.sources.drugi.seen = true; oldEnd(); };
  me.x = 1400; me.y = 540; two.x = 900; two.y = 540; wait0(200); ok(G.state === 'lobby' && G.gateT === 0, 'brama czeka na wszystkich');
  two.x = 1390; two.y = 500; wait0(150); ok(G.state === 'play' && G.players.length === 2, 'gdy wszyscy stoją przy bramie, drużyna wyrusza');
  G.inputEnd = oldEnd; G.players.length = 1; G.goHome(); me.x = 1400; me.y = 540; wait0(110);
  me.gear = { h: 0, w: -1, s: -1, f: -1, c: 0 }; G.applyGear(me);
  ok(G.state === 'play' && G.waveState === 'travel' && G.travelLand() === G.HOME_NO && G.landDef(G.HOME_NO).home, 'po starcie drużyna stoi na środku mapy, w Podgrodziu');
  var N = G.STAGES.length - 1, visited = {}, results = [], DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  var wait = function (k) { while (k-- > 0) step({}); };
  var walkTo = function (n) { // najkrótsza droga po mapie, samą gałką
    if (G.STAGES[n].wide) { G.goToMap(n, true); wait(60); if (G.travelLand() !== n) throw new Error('kraina bez drogi ' + n); return; }
    if (G.travelFrom !== G.travelSel) { G.goToMap(G.travelFrom, true); wait(60); } // stali na drodze w krainie bez skrzyżowania
    var prev = {}, q = [G.travelFrom], c, path = [];
    prev[q[0]] = 0;
    while (q.length) { c = q.shift(); G.stageLinks(c).forEach(function (m) { if (prev[m] === undefined) { prev[m] = c; q.push(m); } }); }
    if (G.travelFrom !== G.travelSel) throw new Error('drużyna nie stoi przy krainie');
    for (c = n; c !== G.travelFrom; c = prev[c]) path.unshift(c);
    path.forEach(function (m) {
      var from = G.travelFrom, d = DIRS.filter(function (v) { return G.mapNeighbor(from, v[0], v[1]) === m; })[0];
      if (!d) throw new Error('nie da się przejść po mapie ' + from + ' -> ' + m);
      for (var k = 0; k < 400 && G.travelFrom !== m; k++) step({ mx: d[0], my: d[1] });
      step({});
      if (G.travelFrom !== m || G.travelLand() !== m) throw new Error('mapa: miało być ' + m + ', jest ' + G.travelSel);
    });
  };
  wait(60);
  // ktoś dołącza krzyżykiem na mapie: drużyna nie może od razu ruszyć
  var pad2 = G.getSource('pad2', true);
  G.inputBegin(); bot.seen = pad2.seen = true; G.BTN_KEYS.forEach(function (k) { bot[k] = false; pad2[k] = k === 'atk'; }); pad2.mx = pad2.my = pad2.ax = pad2.ay = 0; G.inputEnd(); G.gameStep(DT);
  ok(G.players.length === 2 && !G.travelGo && !G.travelWant, 'dołączenie na mapie nie wprowadza do krainy');
  G.players.length = 1;
  var badLinks = [];
  for (var n = 1; n <= N; n++) G.stageLinks(n).forEach(function (m) {
    var dx = G.STAGES[m].x - G.STAGES[n].x, dy = G.STAGES[m].y - G.STAGES[n].y;
    var main = Math.abs(dx) > Math.abs(dy) ? [dx > 0 ? 1 : -1, 0] : [0, dy > 0 ? 1 : -1];
    if (!DIRS.some(function (v) { return G.mapNeighbor(n, v[0], v[1]) === m; })) badLinks.push(n + '->' + m);
    else if (G.mapNeighbor(n, main[0], main[1]) !== m) console.log('      na ukos: ' + G.landDef(n).name + ' -> ' + G.landDef(m).name);
  });
  ok(!badLinks.length, 'każdą drogą na mapie da się przejść ' + badLinks.join(', '));
  // chodzenie po drogach: puszczony klawisz = stoją w pół drogi, X zaczyna walkę w krainie, przez którą prowadzi droga
  var rd = [], at0;
  for (n = 1; n <= N; n++) {
    if (!G.offMap(n) && !G.STAGES[n].wide && G.regionAt(G.STAGES[n].x, G.STAGES[n].y) !== n) rd.push('środek ' + n);
    G.stageLinks(n).forEach(function (m) {
      var L = G.roadLen(n, m), p = G.roadPoint(n, m, L * 0.3), q = G.roadPoint(m, n, L * 0.7), e = G.roadPoint(n, m, L);
      if (G.dist2(p.x, p.y, q.x, q.y) > 0.01 || G.dist2(e.x, e.y, G.STAGES[m].x, G.STAGES[m].y) > 0.01) rd.push('droga ' + n + '-' + m);
    });
  }
  ok(!rd.length, 'mapa: każde miejsce leży w swojej krainie, a drogi są takie same w obie strony ' + rd.join(', '));
  G.goToMap(16, true); wait(60);
  for (i = 0; i < 40; i++) step({ mx: -1 });
  at0 = G.travelPoint(); wait(120); var at1 = G.travelPoint();
  ok(G.travelFrom === 16 && G.travelSel !== 16 && !G.travelWalk && G.dist2(at0.x, at0.y, at1.x, at1.y) === 0, 'mapa: bez klawiszy drużyna stoi w pół drogi');
  checkSync();
  var reg = G.travelLand(), pos0 = G.travelPos; tap('atk'); wait(60); ok(G.wave === reg && G.waveState !== 'travel' && G.land === G.landDef(reg), 'X w pół drogi zaczyna walkę: ' + G.land.name);
  tap('opt'); tap('tri'); wait(60); ok(G.waveState === 'travel' && G.travelPos === pos0 && G.travelLand() === reg, 'po wyjściu z krainy drużyna stoi w tym samym miejscu drogi');
  for (i = 0; i < 60; i++) step({ mx: 1 }); ok(G.travelFrom === 16 || G.travelFrom === G.HOME_NO, 'można zawrócić');
  // skrzyżowania: skręcić można trochę przed nim i trochę za nim, z każdej drogi w każdą
  var cr = [], crN = 0;
  for (n = 1; n <= N; n++) G.stageLinks(n).forEach(function (a) { G.stageLinks(n).forEach(function (b) {
    if (a === b) return;
    var v = DIRS.filter(function (q) { var l = Math.sqrt(q[0] * q[0] + q[1] * q[1]); return G.mapNeighbor(n, q[0], q[1]) === b && G.roadDot(n, b, q[0] / l, q[1] / l) > Math.abs(G.roadDot(n, a, q[0] / l, q[1] / l)); })[0];
    if (!v) return;
    [0, 1].forEach(function (side) { // side 0: minęli skrzyżowanie n i są na drodze do a; 1: dopiero dochodzą do n od a
      var L = G.roadLen(n, a), k; G.goToMap(n, true); G.travelT = 1; crN++;
      G.travelFrom = side ? a : n; G.travelSel = side ? n : a; G.travelPos = side ? L - 40 : 40;
      for (k = 0; k < 50 && !(G.travelFrom === n && G.travelSel === b); k++) step({ mx: v[0], my: v[1] });
      if (G.travelFrom !== n || G.travelSel !== b) cr.push(a + '-' + n + '-' + b);
    });
  }); });
  ok(crN > 100 && !cr.length, 'skrzyżowania: skręt działa 40 jednostek przed i za (' + crN + ' prób) ' + cr.slice(0, 6).join(', '));
  G.goToMap(16, true); wait(60);
  // miasteczko ma tylko małe koło: za bramą na każdej drodze można walczyć
  ok([29, 37, 38, 39, 40, 47, 54, 56, 71].every(function (t) { return G.stageLinks(t).every(function (m) { var p = G.roadPoint(t, m, G.TOWN_R + 6); return !G.landDef(G.regionAt(p.x, p.y)).home; }); }), 'za bramą miasteczka zaczyna się kraina z walką');
  var second = G.addPlayer('pad2'); pad2.seen = true; at0 = G.travelPoint();
  for (i = 0; i < 30; i++) { G.inputBegin(); bot.seen = pad2.seen = true; bot.mx = 1; pad2.mx = -1; bot.my = pad2.my = 0; G.BTN_KEYS.forEach(function (k) { bot[k] = pad2[k] = false; }); G.inputEnd(); G.gameStep(DT); }
  at1 = G.travelPoint(); ok(second && G.dist2(at0.x, at0.y, at1.x, at1.y) === 0, 'dwoje graczy ciągnie w przeciwne strony: drużyna stoi'); G.players.length = 1;
  G.goToMap(G.HOME_NO, true); wait(60);
  var landK = 0;
  for (n = 1; n <= N; n++) {
    if (G.STAGES[n].L.home || G.STAGES[n].L.quest) continue; // miasta i przygody, osobne testy niżej
    if (PART && PART !== 1 + landK++ % 2) continue;
    if (G.state === 'gameover') { wait(80); tap('atk'); wait(60); }
    walkTo(n); if (G.STAGES[n].L.settle) { G.raids = []; G.startRaid(n); } // wioski: tylko w czasie najazdu
    var d0 = G.diff;
    tap('r2'); if (G.diff !== d0 + 1) ok(false, 'trudność na mapie'); tap('l2');
    tap('atk'); wait(60);
    if (G.wave !== n || G.waveState === 'travel') { ok(false, 'wejście do krainy ' + n); break; }
    tap('r2'); if (G.diff !== d0) ok(false, 'trudność zmieniła się w trakcie krainy ' + n);
    visited[G.land.name] = 1;
    var t = 0, outcome = 'limit czasu';
    while (t < 90) {
      godMode();
      var ph = Math.floor(t * 2) % 8;
      step({ mx: DIRS[ph][0], my: DIRS[ph][1], atk: true, shot: frameNo % 45 === 0, dash: frameNo % 80 === 0, sp: frameNo % 200 === 0 });
      t += DT;
      if (frameNo % 300 === 0) checkSync();
      if (G.waveState === 'fight' && Math.floor(t / 6) !== Math.floor((t - DT) / 6)) killAll();
      if (G.state === 'gameover') { outcome = 'koniec gry'; break; }
      if (G.waveState === 'travel') { outcome = 'kraina ukończona'; break; }
    }
    if (G.land !== G.STAGES[n].L) throw new Error('zła kraina');
    if ((outcome === 'kraina ukończona') !== (G.done[G.STAGES[n].key] === d0)) ok(false, 'zapis ukończenia krainy ' + n);
    results.push(n + ': ' + G.land.name + ' — ' + outcome + ' (' + Math.round(t) + ' s)');
    if (outcome === 'limit czasu') { tap('opt'); tap('tri'); if (G.waveState !== 'travel') ok(false, 'wyjście z krainy na mapę'); }
    wait(60);
  }
  console.log('      ' + results.join('\n      '));
  if (PART === 1 || PART === 2) { ok(results.length === (PART === 1 ? Math.ceil(landK / 2) : Math.floor(landK / 2)) && landK === N - 15, 'przejrzane krainy: ' + results.length + ' z ' + landK); koniec(); }
  poczatek: {
  if (!part(3)) break poczatek;
  // wóz: sam jedzie powoli, z bohaterem szybciej
  var speedOf = function (on) { G.enterStage(3); G.beginStage(); G.waveState = 'fight'; for (var k = 0; k < 180; k++) { G.enemies = []; G.marks = []; G.spawnTimer = 9; G.players[0].x = on ? G.cart.x : 500; G.players[0].y = on ? G.cart.y : 120; step({}); } return G.cart.speed; };
  var s0 = speedOf(false), s1 = speedOf(true);
  ok(s0 > 15 && s1 > 2 * s0, 'wóz sam jedzie powoli (' + Math.round(s0) + '), z bohaterem szybciej (' + Math.round(s1) + ')');
  // bitwa: po 3 legionistów na gracza, idą za swoim, podnosi tylko właściciel
  var p2 = G.newPlayer('drugi', 1); G.players.push(p2);
  G.enterStage(4); G.beginStage(); G.spawnQueue = ['pig']; G.waveState = 'fight';
  var A0 = G.allies.filter(function (a) { return a.owner === 0; }), A1 = G.allies.filter(function (a) { return a.owner === 1; });
  ok(A0.length === 3 && A1.length === 3, 'bitwa: każdy ma 3 legionistów');
  for (i = 0; i < 300; i++) { G.spawnTimer = 9; G.players[0].x = 800; G.players[0].y = 150; p2.x = 200; p2.y = 440; step({}); }
  ok(A0.every(function (a) { return G.dist2(a.x, a.y, 800, 150) < 9000; }) && A1.every(function (a) { return G.dist2(a.x, a.y, 200, 440) < 9000; }), 'legioniści idą za swoim bohaterem');
  G.hurtAlly(A1[0], 99, 0, 0);
  for (i = 0; i < 240; i++) { G.spawnTimer = 9; G.players[0].x = A1[0].x; G.players[0].y = A1[0].y; p2.x = 800; p2.y = 150; step({}); }
  var wrong = !A1[0].down;
  for (i = 0; i < 240; i++) { G.spawnTimer = 9; p2.x = A1[0].x; p2.y = A1[0].y; G.players[0].x = 800; step({}); }
  ok(!wrong && !A1[0].down, 'legionistę podnosi tylko jego bohater');
  G.players.length = 1;
  // posiłki u każdego bossa: przychodzą, a bez bossa już nie
  var bossBad = 0;
  [6, 9, 12, 15, 19, 26, 28, 36, 63].forEach(function (b) {
    G.enterStage(b); G.beginStage(); G.spawnQueue = [G.bossTypeFor(b)]; G.waveState = 'fight';
    var calls = 0, last = G.bossT;
    for (var k = 0; k < 60 * 25; k++) { G.players[0].hp = 5; G.players[0].down = false; G.enemies = G.enemies.filter(function (e) { return G.isBossType(e.type); }); step({}); if (G.bossT > last + 5) calls++; last = G.bossT; }
    if (calls < 1 || calls > 2) bossBad++;
    console.log("      posiłki w 25 s: " + G.bossTypeFor(b) + " " + calls);
  });
  ok(!bossBad, 'posiłki przychodzą do każdego bossa');
  G.enemies = []; G.spawnQueue = []; G.marks = []; G.bossT = 0; G.updateBossSoldiers(1); ok(!G.spawnQueue.length, 'bez bossa nie ma posiłków');
  // Podgrodzie na mapie: X wraca do miasta
  G.state = 'play'; G.goToMap(1); wait(60); ok(G.mapNeighbor(1, 0, -1) === 30 && G.mapNeighbor(1, 1, 0) === 2 && G.mapNeighbor(G.HOME_NO, 1, 0) === 1 && G.STAGES[1].lvl === 1 && G.STAGES[2].lvl === 4, 'mapa: Podgrodzie w środku, na prawo Królewskie Łąki, z nich w górę Chomiczówka');
  // krainy i lokacje: teren dookoła lokacji należy do krainy, a jej misja zaczyna się tylko przy zabudowaniach
  var inn = [[1, '20,21,29,30,44,57,58'], [13, '47'], [14, '15,48'], [51, '22,59'], [53, '32,54'], [55, '19,31,40,41,56'], [8, '9,42,60'], [33, '18,34'], [3, '4,5,38'], [10, '11,12,37'], [27, '28,68'], [17, '69'], [70, '71'], [61, '62,63'], [64, '2,65'], [66, '24,25,26,39'], [67, '6']].filter(function (q) {
    return G.isPlace(q[0]) || G.placesIn(q[0]).join() !== q[1] || !G.placesIn(q[0]).every(function (m) { var s = G.STAGES[m], a, bad = 0; for (a = 0; a < 6.2; a += 0.2) if (G.isPlace(G.regionAt(s.x + Math.cos(a) * (G.TOWN_R + 2), s.y + Math.sin(a) * (G.TOWN_R + 2)))) bad++; return G.regionAt(s.x, s.y) === m && G.rootOf(m) === q[0] && bad < 9; });
  });
  ok(!inn.length && G.regionAt(100, 40) === 1 && G.landDef(17).name === 'Góry Borsucze' && G.landDef(20).name === 'Królewski Zamek' && G.landDef(7).maples, 'mapa: lokacje leżą w swoich krainach ' + inn.map(function (q) { return q[0]; }));
  ok(G.stageLinks(20).join() === '21' && G.stageLinks(21).sort().join() === '20,29' && G.stageLinks(52).indexOf(29) >= 0 && G.dist2(0, 0, G.STAGES[21].x, G.STAGES[21].y) < 100 * 100, 'mapa: Podgrodzie, Jeleniowo i Królewski Zamek to jedna ślepa uliczka');
  var tutOld = G.done.laki; delete G.done.laki; G.enterStage(1); G.beginStage(); var tut1 = !!G.tut; G.done.laki = 2; G.enterStage(1); G.beginStage(); ok(tut1 && !G.tut, 'szkolenie na Królewskich Łąkach jest tylko za pierwszym razem');
  G.tut = null; if (tutOld === undefined) delete G.done.laki; else G.done.laki = tutOld; G.goToMap(1); wait(60);
  ok(G.mapNeighbor(7, 0, 1) === 68 && G.mapNeighbor(68, -1, 1) === 28 && G.mapNeighbor(68, 0, 1) === 10 && G.mapNeighbor(68, 1, 0) === 61 && G.mapNeighbor(2, 0, -1) === 65 && G.stageLinks(7).indexOf(60) < 0 && G.mapNeighbor(9, -1, 0) === 70 && G.mapNeighbor(70, -1, 0) === 71 && G.mapNeighbor(71, 0, -1) === 56 && G.stageLinks(56).sort().join() === '18,32,40,71' && G.mapNeighbor(60, -1, 1) === 9 && G.mapNeighbor(60, -1, 0) === 42 && G.mapNeighbor(16, 1, 1) === 57 && G.mapNeighbor(G.HOME_NO, -1, 1) === 58 && G.mapNeighbor(58, -1, 0) === 57 && G.mapNeighbor(57, 0, 1) === 60 && G.mapNeighbor(57, -1, -1) === 16 && G.mapNeighbor(22, 1, 0) === 13 && G.mapNeighbor(35, 1, 0) === 36 && G.landDef(30).name === 'Chomiczówka', 'mapa: sawanny pod Hienowym Lasem, dolina na lewo, Jagódkowo łączy się z bagnami, Podziemia za Uldaharem');
  walkTo(G.HOME_NO); tap('atk'); ok(G.state === 'lobby' && G.land.home && G.folk.length > 25 && G.players.length === 1, 'wejście do Podgrodzia na mapie wraca do miasta');
  // --- Przygody: bot przechodzi każdą samymi przyciskami, raz przegrywa, nic nie robiąc
  var questNo = function (k) { for (var j = 1; j <= N; j++) if (G.STAGES[j].L.quest === k) return j; }, oldDf = G.diff;
  var toward = function (x, y, stop) { var P = G.players[0], dx = x - P.x, dy = y - P.y, d = Math.sqrt(dx * dx + dy * dy); return d < (stop || 6) ? { mx: 0, my: 0 } : { mx: dx / d, my: dy / d }; };
  var pulse = function () { return frameNo % 16 < 2; };
  var play = function (kind, max, bot, god) { // zwraca liczbę sekund albo opis porażki
    G.players.length = 1; G.players[0].src = 'bot'; G.state = 'play'; G.enterStage(questNo(kind)); G.beginStage();
    for (var k = 0; k < max * 60; k++) {
      if (god) godMode();
      step(bot(G.quest, G.players[0]) || {});
      if (k % 240 === 0) checkSync();
      if (G.waveState === 'clear') { var sec = Math.round(k / 60); for (k = 0; k < 200 && G.waveState === 'clear'; k++) step({}); return sec; }
      if (G.state === 'gameover') return 'przegrana: ' + G.quest.lost + ' ' + Math.round(k / 60) + ' s';
    }
    return 'limit: ' + JSON.stringify(G.quest).slice(0, 300);
  };
  var fightB = function (P) { var b = null, bd = 1e9; G.enemies.forEach(function (e) { var d = G.dist2(P.x, P.y, e.x, e.y); if (d < bd && !e.dead) { bd = d; b = e; } }); if (!b) return null; var o = toward(b.x, b.y, 34); if (bd < 60 * 60) o.atk = pulse(); return o; };
  var BOTS = {
    train: function (q, P) { var o, w, hk, b, c, l, Ps = G.trainPoses(q.s), on = G.carOf(Ps, P.x, P.y, q.first); if (P.arch < 26) return { sp: true };
      var go = function (car, x, y) { w = G.trainWay(P, car, x, y); return { mx: w[0], my: w[1] }; };
      var hit = function (e) { c = Math.round(G.carOf(Ps, e.x, e.y, q.first)); l = G.carLocal(Ps[c], e.x, e.y); o = go(c, l[0], l[1]); if (G.dist2(e.x, e.y, P.x, P.y) < 3600) { o = toward(e.x, e.y, 32); o.atk = pulse(); } return o; };
      if (P.hold) return go(4, -20, 0); if (q.fire < 55) { o = go(3, 0, 12); if (on === 3 && Math.abs(G.carLocal(Ps[3], P.x, P.y)[0]) < 40) o.atk = pulse(); return o; }
      hk = G.enemies.filter(function (e) { return e.job === 'hook' && !e.dead; })[0]; if (hk) return hit(hk);
      G.enemies.forEach(function (e) { if (!e.dead && (!b || G.dist2(e.x, e.y, P.x, P.y) < G.dist2(b.x, b.y, P.x, P.y))) b = e; }); return b ? hit(b) : go(q.first, 30, 0); },
    ball: function (q, P) { if (q.phase === 'roofs') { var c = G.enemies.filter(function (e) { return e.type === 'culprit'; })[0], o = c ? toward(c.x, c.y, 30) : { mx: 0.6, my: 0 }; if (c && G.dist2(c.x, c.y, P.x, P.y) < 4900) o.atk = pulse(); q.gaps.forEach(function (g) { if (g.x > P.x && g.x - P.x < 24) { o.mx = 1; o.my = 0; o.dash = pulse(); } }); return o; }
      var T = null, all = q.clues[0] && q.clues[1] && q.clues[2], th = q.guests[q.thief];
      if (all) T = q.guests.filter(function (g) { return g.cape === th.cape && g.hat === th.hat && g.mask === th.mask; })[0];
      else if (!q.clues[2]) T = q.places.filter(function (p) { return !p.open; })[0]; else T = q.guests.filter(function (g) { return g.clue >= 0 && !q.clues[g.clue]; })[0];
      var t = toward(T.x, T.y, 36); if (!t.mx && !t.my) t.atk = pulse(); return t; },
    giant: function (q, P) { var o, k = q.keys.filter(function (j) { return !j.in && j.by < 0; })[0]; if (P.hold) o = toward(135, 320); else o = k ? toward(k.x, k.y, 20) : {}; if (!P.hold && k && G.dist2(P.x, P.y, k.x, k.y) < 900) return { atk: true, sp: q.ph > 3.9 };
      if (q.ph > 3.7 && P.x > 160) o.sp = true; return o; },
    fair: function (q, P) { if (q.ph !== 'go') return {}; if (q.ev === 0) { var t = q.targets[0]; return t ? { my: t.y > P.y + 8 ? 1 : t.y < P.y - 8 ? -1 : 0, mx: 0, atk: true } : {}; }
      if (q.ev === 1) { var f = G.FAIR_FLAGS[q.runs[0] % 5], o = toward(f[0], f[1]); o.dash = frameNo % 40 === 0; return o; } if (q.ev === 2) return { atk: frameNo % 12 < 6 };
      var e = q.foes[0]; return { my: e.y > P.y + 6 ? 1 : e.y < P.y - 6 ? -1 : 0, mx: P.face > 0.9 || P.face < -0.9 || Math.cos(P.face) < 0.5 ? 1 : 0, atk: true }; },
    kitchen: function (q, P) { var o, r = G.enemies.length && !P.hold ? fightB(P) : null; if (r) return r; var g = q.guests.filter(function (x) { return x && !x.end; })[0], pt = q.pots[0];
      if (P.hold.charAt(0) === 'i') { if (pt.b >= 0 && pt.dish < 0) return {}; o = toward(420, 160, 16); } else if (P.hold) { var w = P.hold === 'd3' ? null : q.guests.filter(function (x) { return x && !x.end && 'd' + x.dish === P.hold; })[0]; o = w ? toward(w.x + 62, w.y + 60, 20) : toward(860, 470, 16); }
      else if (pt.a >= 0 && pt.b >= 0) { o = toward(420, 160, 16); if (pt.dish < 0) return o; } else { if (!g) return {}; var need = pt.a < 0 ? g.dish * 2 : (pt.a % 2 ? pt.a - 1 : pt.a + 1), b = G.KITCHEN_BOX[need]; o = toward(b[0], b[1] + 40, 16); }
      if (!o.mx && !o.my) o.atk = pulse(); return o; },
    egg: function (q, P) { var f = !P.hold && G.enemies.length && G.enemies.some(function (e) { return G.dist2(e.x, e.y, P.x, P.y) < 150 * 150; }) ? fightB(P) : null; if (f || q.nest) return f || fightB(P) || {}; if (!P.hold) { f = toward(q.x, q.y, 30); if (!f.mx && !f.my) f.atk = pulse(); return f; }
      if (q.part === 2) return toward(G.EGG_NEST[0], G.EGG_NEST[1]); var fr = G.EGG_PARTS[q.part].fires[0]; if (q.warm < 45 && P.x < 520 || q.warm < 85 && Math.sqrt(G.dist2(P.x, P.y, fr[0], fr[1])) < 80) return toward(fr[0], fr[1] + 40, 30); var y = 300; G.obstacles.forEach(function (b) { if (b.x > P.x - 20 && b.x - P.x < 90 && Math.abs(b.y - P.y) < b.r + 30) y = b.y > 300 ? b.y - 90 : b.y + 90; }); return { mx: 0.8, my: y > P.y + 8 ? 0.6 : y < P.y - 8 ? -0.6 : 0 }; }
  };
  // tor Nocnego Pociągu: jedzie we wszystkie strony, mieści się na ekranie, wagony nie wjeżdżają na siebie, a kto na nim stoi, jedzie razem z nim
  var dirs = {}, box = [1e9, -1e9, 1e9, -1e9], cross = 0, gapM = 0;
  for (i = 0; i < G.TRACK.len; i += 9) { var Tp = G.trainPoses(i); Tp.forEach(function (T, n) { dirs[(Math.round(T.a / Math.PI * 2) + 8) % 4] = 1; [[-56, -36], [56, -36], [-56, 36], [56, 36]].forEach(function (c) { var z = G.carXY(T, c[0], c[1]); box = [Math.min(box[0], z[0]), Math.max(box[1], z[0]), Math.min(box[2], z[1]), Math.max(box[3], z[1])]; });
    for (var m = n + 2; m < 5; m++) if (G.dist2(T.x, T.y, Tp[m].x, Tp[m].y) < 133 * 133) cross++; if (n < 4) { var g0 = G.carXY(T, 56, 0), g1 = G.carXY(Tp[n + 1], -56, 0); gapM = Math.max(gapM, Math.sqrt(G.dist2(g0[0], g0[1], g1[0], g1[1]))); } }); }
  ok(Object.keys(dirs).length === 4 && box[0] > 40 && box[1] < 920 && box[2] > 78 && box[3] < 522 && !cross && gapM < 45, 'pociąg: tor skręca w cztery strony i mieści się na ekranie ' + box.map(Math.round) + ', złącze do ' + Math.round(gapM));
  G.players.length = 1; G.enterStage(questNo('train')); G.beginStage(); G.waveState = 'fight'; var offT = 0, l0 = null, drift = 0, onG = {};
  for (i = 0; i < 1900; i++) { G.enemies = []; G.marks = []; G.quest.spawnT = 9; G.quest.fire = 90; godMode(); var P0 = G.players[0], still = i < 900; step(still ? { sp: true } : { mx: Math.sin(i / 70), my: Math.cos(i / 47) }); var Pt = G.trainPoses(G.quest.s), cz = G.carOf(Pt, P0.x, P0.y, 0), lz = G.carLocal(Pt[Math.floor(cz)], P0.x, P0.y); onG[cz] = 1; if (cz % 1 === 0 && (Math.abs(lz[0]) > (Math.abs(lz[1]) < 9 ? 66 : 57) || Math.abs(lz[1]) > 25)) offT++; if (still) { if (!l0) l0 = lz; drift = Math.max(drift, Math.abs(lz[0] - l0[0]) + Math.abs(lz[1] - l0[1])); } }
  ok(!offT && drift < 3, 'pociąg: bohater jedzie razem z wagonem i z niego nie spada (przesunięcie ' + drift.toFixed(1) + ', był na ' + Object.keys(onG).length + ' polach)'); G.players[0].duck = false;
  G.diff = 2;
  Object.keys(BOTS).forEach(function (k) { seed = 4242; // przygody nie zależą od losowania we wcześniejszych testach
    var r = play(k, 260, BOTS[k], true); ok(typeof r === 'number', 'przygoda ' + G.landDef(questNo(k)).name + ': bot przechodzi (' + r + (typeof r === 'number' ? ' s)' : ')')); if (G.state === 'gameover') { wait(80); tap('atk'); wait(60); }
    var z = play(k, 400, function () { return k === 'giant' ? { mx: G.players[0].x < 300 || frameNo % 60 < 30 ? 1 : -1, my: 0, dash: pulse() } : {}; }, k !== 'egg'); ok(/^przegrana: ./.test(z), '   a gdy nikt się nie stara: ' + z); if (G.state === 'gameover') { wait(80); tap('atk'); wait(60); }
  });
  G.done = {}; G.goHome(); ok(!G.folk.some(function (f) { return f.k === 12; }), 'bez Smoczego Jaja nie ma smoczka w Podgrodziu'); G.done.jajo = 0; G.goHome(); wait(600); ok(G.folk.filter(function (f) { return f.k === 12; }).length === 1, 'po Smoczym Jaju smoczek mieszka w Podgrodziu');
  G.DEBUG = true; G.done = {}; ok(!G.townMissing(37).length, 'wersja lokalna: miasteczka otwarte'); G.DEBUG = false; ok(G.townMissing(37).length === 3, 'na stronie: miasteczka zamknięte'); G.diff = oldDf;
  G.startGame(); ok(G.travelT >= 0.5, 'wejście na mapę zaczyna się od ciemnego ekranu, bez Królewskiej Łąki'); wait(60);
  // Doświadczenie: punkty raz za każdy poziom trudności, co 20 punktów wyższy poziom drużyny; miasteczka otwierają się po swoich krainach
  var oldDiff = G.diff, win = function (n, d) { G.wave = n; G.diff = d; return G.markDone(); };
  G.done = {}; var e1 = win(1, 1), x1 = G.teamXp(), e2 = win(1, 2), x2 = G.teamXp(), e3 = win(1, 0) + win(1, 2), x3 = G.teamXp();
  ok(/^\+2 dośw/.test(e1) && x1 === 2 && /^\+1 dośw/.test(e2) && x2 === 3 && e3 === '' && x3 === 3, 'doświadczenie: łatwy 2, potem normalny tylko +1, ten sam drugi raz nic');
  var hb = G.players[0].maxhp; [2, 3, 4].forEach(function (n) { win(n, 4); }); var e4 = win(5, 1); // 3 + 15 + 2 = 20
  ok(G.teamXp() === 20 && G.teamLevel() === 1 && /POZIOM 1/.test(e4) && hb === 5 && G.players[0].maxhp === 6 && Math.abs(G.heroPower() - 1.05) < 1e-9, 'za 20 punktów poziom 1: +1 serce i mocniejsze ciosy (' + e4 + ')');
  for (i = 1; i <= N; i++) G.done[G.STAGES[i].key] = 4; ok(G.teamXp() === (N - 9) * 5 && G.teamLevel() === 10 && G.heroMaxHp() === 10, 'wszystko na bardzo trudnym: poziom ' + G.teamLevel() + ', serc ' + G.heroMaxHp());
  var lockBad = [[37, [10, 11, 12]], [38, [2, 3, 5, 6]], [39, [23, 24, 25, 26]], [40, [8, 9, 17, 18, 19]], [54, [32, 53]], [56, [19, 55]], [71, [9, 70]]].filter(function (T) {
    G.done = {}; G.state = 'play'; G.goToMap(T[0]); wait(60); if (G.townMissing(T[0]).join() !== T[1].join()) return true;
    for (var k = 0; k < T[1].length; k++) { tap('atk'); wait(3); if (G.state !== 'play') return true; G.done[G.STAGES[T[1][k]].key] = 0; }
    tap('atk'); wait(3); return G.state !== 'lobby' || !!G.startGame();
  });
  ok(!lockBad.length && !G.townMissing(G.HOME_NO).length, 'miasteczka są zamknięte, dopóki nie przejdzie się okolicy ' + lockBad.map(function (T) { return T[0]; }));
  G.diff = oldDiff; G.done = {}; for (i = 1; i <= N; i++) G.done[G.STAGES[i].key] = 2; // dalej wszystkie miasteczka są otwarte
  G.goHome(); G.startGame(); wait(60);
  // Miasteczka: wejście z mapy, każdy sklep i jego towar, mieszkańcy, brama prowadzi z powrotem na mapę w to samo miejsce
  var towns = [[37, 'Castelvetrano', '7,9,1,3,21,22', 'fire', '3,4'], [38, 'Lisia Huta', '6,10,8,11', 'wind', '1,9'], [39, 'Wioska Barbarzyńców', '17,2,5,23', 'water', '5,6'], [40, 'Kretowisko', '18,19,20', 'earth', '7,8'], [47, 'Kumaki', '24,3,9,22', 'water', '25,26,27,28'], [54, 'Cezarea', '1,2,9,21', 'water', '10,29,30'], [56, 'Golcówka', '24,20,6,5', 'earth', '1,31,32'], [71, 'Biała Przystań', '1,3,22,24', 'wind', '11,29']];
  ok(G.mapNeighbor(11, 0, 1) === 37 && G.mapNeighbor(2, 1, 0) === 38 && G.mapNeighbor(38, 1, 0) === 4 && G.mapNeighbor(4, 1, 0) === 5 && G.mapNeighbor(5, 1, 0) === 6 && !G.stageLinks(43).length && !G.stageLinks(46).length && G.mapNeighbor(25, 1, 0) === 39 && G.mapNeighbor(40, -1, -1) === 19 && G.mapNeighbor(40, -1, 0) === 56 && G.mapNeighbor(40, 1, 1) === 17 && G.mapNeighbor(56, -1, -1) === 18 && G.mapNeighbor(56, 0, -1) === 32 && G.stageCount() === N - 11 && G.stageLinks(47).sort().join() === '13,14,30' && G.stageLinks(48).sort().join() === '14,15' && G.STAGES[15].d === 3 && G.mapNeighbor(14, -1, 0) === 49 && G.mapNeighbor(13, 0, -1) === 49 && G.mapNeighbor(14, 0, -1) === 50 && G.mapNeighbor(50, 0, -1) === 35 && G.STAGES[35].d === 3 && G.mapNeighbor(22, 0, -1) === 51 && G.mapNeighbor(51, 0, -1) === 23 && G.STAGES[23].d === 3 && G.mapNeighbor(22, -1, 0) === 53 && G.mapNeighbor(53, -1, 0) === 54 && G.mapNeighbor(54, -1, 1) === 32, 'mapa: miasteczka pod Oazą, w Zagórskim Lesie, za Jeziorem, w Kretonii i na Książęcym Wybrzeżu');
  var seenH = {}; G.HOME.heroes.forEach(function (h) { seenH[h] = 1; });
  towns.forEach(function (T) {
    walkTo(T[0]); tap('atk'); me = G.players[0]; me.gear = { h: 0, w: -1, s: -1, f: -1, c: 0 }; G.applyGear(me);
    var C = G.CITY, bad = [], seenW = {}, seenF = {}, k;
    if (G.state !== 'lobby' || G.land.name !== T[1] || C !== G.land.map || G.folk.length < 14) bad.push('wejście');
    C.houses.concat(C.props).forEach(function (a, i, L) { L.forEach(function (b, j) { if (j > i && a.w && b.w && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) bad.push('nachodzą na siebie ' + [a.x, a.y, b.x, b.y]); }); if (a.y + (a.h || 0) / 2 > C.cy - C.hw && a.y - (a.h || 0) / 2 < C.cy + C.hw && a.kind !== 'lamp') bad.push('na ulicy ' + a.kind + ' ' + a.x); });
    if (!shop('wpn')) bad.push('kuźnia'); C.wpns.forEach(function (w, k) { if (take('wpn', w)) seenW[me.hero.wpn] = 1; if (k === 1) checkSync(); }); if (!take('own', 0) || me.hero.wpn !== 0) bad.push('własna broń'); leave();
    if (!shop('mag') || !take('wpn', C.mags[0]) || me.hero.elem !== T[3]) bad.push('różdżka ' + me.hero.elem); leave();
    me.gear.w = -1; G.applyGear(me); // różdżka ze świątyni zostałaby przy zmianie postaci
    if (!shop('hero')) bad.push('karczma'); else C.heroes.forEach(function (h) { if (!take('hero', h) || me.heroIdx !== h || me.hero.wpn !== G.ownWpn(me)) bad.push('bohater ' + G.HEROES[h].short); seenH[h] = 1; }); take('hero', C.heroes[0]); leave(); me.gear.h = 0; me.gear.w = -1; G.applyGear(me);
    if (!shop('fit')) bad.push('krawiec'); C.fits.forEach(function (f) { if (take('fit', f)) seenF[me.fit] = 1; }); checkSync(); leave();
    T[2].split(',').forEach(function (w) { if (!seenW[w]) bad.push('brak broni ' + w); }); T[4].split(',').forEach(function (f) { if (!seenF[f]) bad.push('brak stroju ' + f); });
    for (k = 0; k < 1200; k++) { step({ my: Math.sin(k / 50) * 0.3 }); G.folk.forEach(function (f) { C.houses.forEach(function (h) { if (Math.abs(f.x - h.x) < h.w / 2 && Math.abs(f.y - h.y) < h.h / 2) bad.push('mieszkaniec w ścianie'); }); }); }
    if (!G.folk.every(function (f) { return f.x > 0 && f.y > 0; })) bad.push('mieszkaniec bez miejsca');
    if (guest.CITY.w !== C.w) bad.push('gość w innym mieście');
    goTo(me.x, C.cy); for (k = 0; k < 900 && G.state === 'lobby'; k++) step({ mx: me.x < C.gate.x - 60 ? 1 : 0 });
    wait(60); if (G.state !== 'play' || G.travelLand() !== T[0]) bad.push('brama');
    ok(!bad.length, T[1] + ': sklepy, mieszkańcy i brama ' + bad.slice(0, 4).join('; '));
  });
  ok(G.HEROES.every(function (h, k) { return seenH[k]; }) && G.HEROES.length === 20, 'każdy z ' + G.HEROES.length + ' bohaterów siedzi w którejś karczmie');
  // wielkość bohaterów: serca, unik, rozpęd
  var done9 = G.done; G.done = {}; // poziom 0
  var Zh = [3, 0, 2].map(function (n) { G.setHero(me, n); me.gear.w = -1; me.gear.s = -1; G.applyGear(me); G.enterStage(7); G.waveState = 'fight'; G.obstacles = []; G.spawnQueue = ['blue']; G.spawnTimer = 99; var o = { hp: me.maxhp, sp: me.hero.speed, dmg: me.hero.shot.dmg / G.HEROES[n].shot.dmg };
    var foe1 = G.makeEnemy('red', 330, 300); foe1.spawnT = 0; foe1.hp = foe1.maxhp = 50; foe1.cd = 99; G.enemies = [foe1]; me.x = 300; me.y = 300; me.inv = 0; me.dashCd = 0; me.kx = me.ky = 0; me.face = 0; step({ dash: true }); G.hurtPlayer(me, 1, 300, 290); o.hurt = me.maxhp - me.hp; for (var k = 0; k < 14; k++) step({}); o.ram = Math.round((50 - foe1.hp) * 10) / 10; checkSync();
    G.enemies = [G.makeEnemy('red', 860, 480)]; G.enemies[0].spawnT = 9; me.x = 200; me.y = 300; me.dashCd = 0; me.dashT = 0; me.kx = me.ky = 0; me.hp = me.maxhp; step({}); step({ dash: true }); while (me.dashT > 0) step({}); o.far = me.x - 200; return o; });
  ok(Zh[0].hp === 4 && Zh[1].hp === 5 && Zh[2].hp === 6 && Zh[0].sp > Zh[1].sp && Zh[1].sp > Zh[2].sp && Zh[0].far > Zh[1].far + 15 && Zh[1].far > Zh[2].far + 10, 'mali, średni i duzi: serca, szybkość i długość uniku (' + Zh.map(function (o) { return Math.round(o.far); }) + ')');
  ok(Zh[0].hurt === 0 && Zh[1].hurt === 0 && Zh[2].hurt === 1 && Zh[0].ram === 0 && Zh[1].ram === 0 && Zh[2].ram === 2 && Zh[1].dmg === 1.25 && Zh[0].dmg === 1, 'duży nie unika, ale taranuje; średni strzela najmocniej ' + JSON.stringify(Zh));
  G.setHero(me, 0); G.done = done9;
  // bronie z miasteczek: topór tnie dwa razy, kilof kruszy kamień, latarnia trafia też z tyłu
  var hitWith = function (w, type, dx) { G.enterStage(7); G.waveState = 'fight'; var h = G.players[0]; h.gear.w = w; G.applyGear(h); G.enemies = []; G.obstacles = []; h.atkCd = 0; h.x = 400; h.y = 300; var e = G.makeEnemy(type, 400 + dx, 300); if (G.enemies.indexOf(e) < 0) G.enemies.push(e); e.spawnT = 0; e.hp = e.maxhp = 500; e.mass = 1e9; for (var k = 0; k < 40; k++) { e.x = 400 + dx; e.y = 300; h.x = 400; h.y = 300; h.hp = 5; h.down = false; G.spawnTimer = 9; step({ atk: k === 0, ax: 1 }); } return Math.round((500 - e.hp) / G.heroPower() * 100) / 100; };
  var hw = [hitWith(17, 'red', 60), hitWith(10, 'red', 50), hitWith(18, 'golem', 45), hitWith(18, 'red', 45), hitWith(20, 'red', -45), hitWith(18, 'red', -45)];
  ok(hw[0] === 4 && hw[1] === 3 && hw[2] === 3 * hw[3] && hw[4] === 1 && hw[5] === 0, 'bronie z miasteczek: obrażenia ' + hw.join(', '));
  var ka = hitWith(21, 'red', 50); G.players[0].dashCd = G.SIZES[1].dashCd; var kb = hitWith(21, 'red', 50); G.players[0].dashCd = 0;
  ok(ka === 1.5 && kb === 3, 'katana: cios po uniku jest podwójny (' + ka + ', ' + kb + ')');
  G.done = {}; // dalsze testy liczą obrażenia i serca bohaterów bez doświadczenia
  }
  if (PART === 3) koniec();
  G.players[0].gear.w = -1; G.applyGear(G.players[0]); G.goHome(); G.startGame(); wait(60);
  // Wioska: hiena łapie chomika i wynosi go za planszę; uderzona wypuszcza
  var vh = G.players[0], goVil = function () { G.enterStage(30); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = ['blue']; vh.hp = 5; vh.down = false; vh.x = 60; vh.y = 480; };
  seed = 777; // własne ziarno
  goVil(); var hg = G.makeEnemy('blue', 500, 120); hg.spawnT = 0; hg.hp = hg.maxhp = 9; G.enemies = [hg];
  for (i = 0; i < 1500 && !hg.carry; i++) { G.spawnTimer = 9; vh.hp = 5; step({}); if (i % 100 === 0) checkSync(); }
  var hid = hg.carry, grabbed = !!hid; hg.x = 520; hg.y = 300; for (i = 0; i < 20; i++) { G.spawnTimer = 9; step({}); } checkSync();
  G.damageEnemy(hg, 1, hg.x + 9, hg.y, 0, vh); step({}); var freed = !hg.carry && G.hamsterBy(hid) && !G.hamsterBy(hid).by && G.hamlet.folk.length === 10;
  for (i = 0; i < 3600 && G.hamlet.lost < 1; i++) { G.spawnTimer = 9; vh.hp = 5; step({}); }
  ok(grabbed && freed && G.hamlet.lost === 1 && G.hamlet.folk.length === 9 && !G.enemies.length, 'Wioska: hiena łapie chomika, uderzona go wypuszcza, a nieprzeszkadzana wywleka poza planszę');
  goVil(); G.enemies = []; for (i = 0; i < 12; i++) { hg = G.makeEnemy('grey', 300 + i * 40, 130 + (i % 3) * 120); hg.spawnT = 0; G.enemies.push(hg); }
  for (i = 0; i < 3600 && G.state === 'play'; i++) { G.spawnTimer = 9; vh.inv = 1; step({}); }
  ok(G.state === 'gameover' && G.villageLost && G.hamlet.lost === 5, 'Wioska: po porwaniu połowy chomików koniec gry (' + [G.state, G.hamlet.lost, i, G.enemies.length] + ')'); wait(80); G.state = 'play';
  goVil(); G.spawnQueue = []; G.enemies = []; step({}); ok(G.waveState === 'clear' && G.done.wioska !== undefined, 'Wioska: bez porywaczy jest uratowana');
  // Małe wioski: bez najazdu spokojne odwiedziny, w czasie najazdu obrona mieszkańców
  var vill = [57, 58, 59, 60, 68, 69], vBad = [];
  vill.forEach(function (n) {
    G.done = {}; G.raids = []; G.enterStage(n); G.beginStage(); for (i = 0; i < 300; i++) step({}); if (!G.visiting() || G.enemies.length || G.waveState !== 'fight' || G.done[G.STAGES[n].key] !== undefined) vBad.push('spokój ' + n);
    for (i = 0; i < 200 && G.waveState !== 'travel'; i++) step({ mx: -1 }); if (G.waveState !== 'travel') vBad.push('wyjście ' + n);
    G.startRaid(n); G.enterStage(n); G.beginStage(); checkSync(); if (G.visiting() || !G.spawnQueue.length) vBad.push('najazd ' + n); if (!G.spawnQueue.some(function (t) { return G.isThief({ type: t }); })) vBad.push('porywacze ' + n);
    G.raids[0].t = 0.5; for (i = 0; i < 90; i++) step({}); if (!G.raidOn(n)) vBad.push('broniona wioska czeka ' + n);
    G.waveState = 'fight'; G.spawnQueue = []; G.enemies = []; G.marks = []; step({}); if (G.waveState !== 'clear' || G.raidOn(n) || G.done[G.STAGES[n].key] === undefined) vBad.push('koniec ' + n);
  });
  ok(!vBad.length, 'wioski: odwiedziny, wyjście, najazd i jego koniec ' + vBad.join(', '));
  G.state = 'play'; G.goToMap(16, true); wait(60); G.raids = []; G.raidT = 0.1; wait(12); var r0 = G.raids[0]; ok(r0 && vill.indexOf(r0.n) >= 0 && G.raidNews() === r0, 'najazdy: na mapie pojawia się pinezka'); checkSync();
  for (i = 0, k9 = 0; i < 60; i++) { G.raidT = 0; step({}); k9 = Math.max(k9, G.raids.length); } var k9; G.raids.forEach(function (q) { q.t = 0.1; }); G.raidT = 99; wait(20); ok(k9 === 2 && !G.raids.length, 'najazdy: najwyżej dwa naraz, a po czasie mijają (' + k9 + ')');
  // Dolina Kurhanów: wrogowie wychodzą spod nagrobków
  G.enterStage(62); var gBad = 0, gN = 0; vh.x = 60; vh.y = 300; for (i = 0; i < 200; i++) { var gp = G.spawnPoint(); if (G.obstacles.some(function (o) { return o.kind === 'grave' && Math.abs(o.x - gp[0]) < 1 && gp[1] > o.y; })) gN++; if (gp[0] < 0) gBad++; } ok(gN > 180 && !gBad, 'Cmentarzysko: wrogowie wychodzą spod nagrobków (' + gN + ' z 200)');
  // Kościany Smok: w połowie życia rozsypuje się, wtedy nie można go zranić, a potem wstaje
  G.enterStage(63); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.bossT = 99; var bd = G.makeEnemy('bonedragon', 600, 300), seenA = {}, bones = 0, soul = 0; bd.spawnT = 0; G.enemies = [bd];
  for (i = 0; i < 1500; i++) { vh.hp = 5; vh.down = false; vh.x = i < 750 ? 200 : bd.x - 90; vh.y = 300; step({}); if (bd.mode === 'wind') seenA[bd.atk] = 1; if (G.projectiles.some(function (q) { return q.kind === 'bone'; })) bones = 1; if (G.hazards.some(function (q) { return q.kind === 'soul'; })) soul = 1; if (i % 200 === 0) checkSync(); }
  bd.hp = bd.maxhp * 0.45; step({}); var hpH = bd.hp, heap = bd.mode === 'heap' && G.marks.length >= 3; G.damageEnemy(bd, 5, bd.x - 9, bd.y, 0, vh); heap = heap && bd.hp === hpH; for (i = 0; i < 260; i++) { vh.hp = 5; step({}); }
  ok(seenA.bones && seenA.fire && seenA.tail && bones && soul && heap && bd.mode !== 'heap' && !bd.dead, 'Kościany Smok: kości, zielony ogień, ogon i rozsypanie się w połowie życia ' + Object.keys(seenA));
  // Skalne Gniazdo: zamek stoi, wrogowie na niego polują, a gdy padnie, koniec gry
  G.state = 'play'; G.enterStage(65); G.beginStage(); var nx = G.king.x, sq = G.spawnQueue; ok(G.king.nest && G.allies.length === 3 && G.allies.every(function (q) { return q.eagle; }) && sq.indexOf('boar') >= 0 && sq.indexOf('blue') >= 0, 'Skalne Gniazdo: zamek, trzech orlich strażników, hieny i knury');
  G.waveState = 'fight'; vh.x = nx + 5; vh.y = G.king.y; step({}); var outN = G.dist2(vh.x, vh.y, G.king.x, G.king.y) > 900; for (i = 0; i < 4000 && G.state === 'play'; i++) { vh.x = 60; vh.y = 480; vh.hp = 5; vh.down = false; vh.inv = 1; if (i % 400 === 0) checkSync(); step({}); }
  ok(outN && G.kingLost && G.state === 'gameover' && G.king.x === nx, 'Skalne Gniazdo: bez obrońców zamek pada po ' + Math.round(i / 60) + ' s'); wait(80); G.state = 'play';
  G.enterStage(65); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.enemies = []; G.marks = []; step({}); ok(G.waveState === 'clear' && G.done.orlegniazdo !== undefined, 'Skalne Gniazdo: obronione');
  // Sawanny Burz: tornado rani i rozrzuca bohaterów i hieny
  var sv = G.players[0], thrown = 0, hurtBy = 0, hy0, warn = 0, hyFar = 0;
  G.diff = 2;
  for (var tn = 0; tn < 6; tn++) {
    G.enterStage(27); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = ['red']; G.enemies = []; G.storm.t = 0; G.spawnTimer = 99; step({});
    for (i = 0; i < 100; i++) { G.spawnTimer = 99; step({}); } if (G.storm.tw.wait > 0) warn++;
    G.storm.tw.wait = 0; G.storm.tw.x = 480; G.storm.tw.dir = 1; G.storm.tw.y = G.tornadoY(G.storm.tw);
    sv.hp = 5; sv.inv = 0; sv.x = 500; sv.y = G.storm.tw.y; hy0 = G.makeEnemy('red', 490, sv.y); hy0.spawnT = 0; hy0.cd = 9; hy0.hp = 9; G.enemies = [hy0];
    var sx0 = sv.x, sy0 = sv.y, ex0 = hy0.x, ey0 = hy0.y; step({}); step({});
    if (sv.hp === 4) hurtBy++; if (sv.toss && hy0.toss && hy0.air) checkSync();
    for (i = 0; i < 63; i++) { G.spawnTimer = 99; step({}); }
    if (!sv.toss && G.dist2(sv.x, sv.y, sx0, sy0) > 110 * 110) thrown++; if (!hy0.air && hy0.hp === 8 && G.dist2(hy0.x, hy0.y, ex0, ey0) > 90 * 90) hyFar++;
  }
  ok(warn === 6 && hurtBy === 6 && thrown === 6 && hyFar === 6, 'tornado: ostrzeżenie, rana i rzut przez planszę (bohater ' + thrown + ', hiena ' + hyFar + ' z 6)');
  // Pościg: przeszkody, król na koniu, Wiwerna w locie i na ziemi
  var goChase = function () { G.enterStage(28); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.bossT = 999; G.enemies = [G.makeEnemy('wyvern', 200, 300)]; G.enemies[0].spawnT = 0; sv.hp = 5; sv.inv = 0; sv.down = false; };
  goChase(); G.enemies[0].cd = 99; for (i = 0; i < 60; i++) step({});
  var tr = G.obstacles.filter(function (o) { return o.kind === 'tree'; })[0]; sv.inv = 0; tr.x = sv.x + 34; tr.y = sv.y; var cx0 = sv.x; for (i = 0; i < 30; i++) step({});
  ok(sv.hp === 4 && sv.x < cx0 - 60, 'Pościg: drzewo zabiera serce i odrzuca w tył (' + Math.round(cx0 - sv.x) + ' pikseli)');
  goChase(); G.obstacles.length = 0; G.slows.length = 0; G.enemies[0].cd = 99; for (i = 0; i < 60; i++) step({}); sv.x = 500; G.pools.length = 1; G.pools[0].x = 520; G.pools[0].y = sv.y; for (i = 0; i < 40; i++) step({});
  ok(sv.x < 470 && sv.hp === 5, 'Pościg: w jeziorku koń zostaje w tyle, ale serca nie traci');
  seed = 777; // własne ziarno: czasem (raz na ok. 24 próby) Wiwerna przez minutę ani razu nie trafia króla
  goChase(); var wy = G.enemies[0], airHit = 0, groundHit = 0, lands = 0, wm = '', kHurt = 0, modes = {}, kOut = 0; wy.hp = wy.maxhp = 9999;
  for (i = 0; i < 60 * 60; i++) {
    sv.hp = 5; sv.down = false; sv.inv = 1; G.king.hp = 10; sv.x = wy.x - 40; sv.y = wy.y; sv.ammo = 5; var wh = wy.hp, wair = wy.air; step({ mx: 0.3, atk: true, shot: i % 40 === 0 }); if (i % 200 === 0) checkSync();
    if (wy.hp < wh) { if (wair && wy.air) airHit++; else groundHit++; } if (G.king.hp < 10) kHurt++; modes[wy.mode] = 1;
    if (wm === 'land' && wy.mode === 'rest') lands++; wm = wy.mode; if (G.king.x < 480) kOut++;
  }
  console.log('      Wiwerna: ' + JSON.stringify([Object.keys(modes), lands, airHit, groundHit, kHurt]));
  ok(lands >= 3 && !airHit && groundHit > 20 && modes.dive && kHurt > 0 && !kOut && G.obstacles.length > 5, 'Wiwerna: w locie nietykalna, na ziemi da się ją bić (lądowań: ' + lands + '), goni króla');
  G.damageEnemy(wy, 99999, wy.x, wy.y + 1, 0, sv); G.spawnQueue = []; for (i = 0; i < 90; i++) step({});
  ok(G.waveState === 'clear' && G.done.poscig !== undefined && G.chase.speed < 60, 'po pokonaniu Wiwerny król jest ocalony, a konie zwalniają');
  goChase(); G.king.inv = 0; G.king.hp = 1; G.hurtKing(G.king, 1, 0, 0); step({}); ok(G.kingLost && G.state === 'gameover', 'Pościg: gdy Wiwerna dopadnie króla, gra się kończy'); wait(80); tap('atk'); G.state = 'play';
  G.players.length = 1;
  // Zima: wiatr, lód, zamrażanie, Lodowy Smok, pożar w Jagódkowie
  var hero = G.players[0], calm = function (n) { G.enterStage(n); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = ['penguin']; hero.hp = 5; hero.down = false; hero.inv = 0; };
  var run = function (n, mx, x, y) { calm(n); G.obstacles.length = 0; G.slows.length = 0; hero.x = x; hero.y = y; for (var k = 0; k < 60; k++) { G.spawnTimer = 9; step({ mx: mx }); } return Math.abs(hero.x - x); };
  var up = run(23, 1, 300, 300), down = run(23, -1, 700, 300);
  ok(up < down * 0.75 && up > down * 0.4, 'śnieżyca: pod wiatr wolniej (' + Math.round(up) + ' i ' + Math.round(down) + ' pikseli na sekundę)');
  var shotRun = function (a) { calm(23); G.obstacles.length = 0; hero.x = 480; hero.y = 300; hero.face = a; G.heroShots.length = 0; G.heroShoot(hero); var x0 = G.heroShots[0].x; for (var k = 0; k < 20; k++) G.updateHeroShots(DT); return Math.abs(G.heroShots[0].x - x0); };
  var sUp = shotRun(0), sDown = shotRun(Math.PI); ok(sUp < sDown * 0.7, 'śnieżyca: strzała pod wiatr leci wolniej (' + Math.round(sUp) + ' i ' + Math.round(sDown) + ')');
  run(25, 1, 420, 300); var sl0 = hero.x; for (i = 0; i < 40; i++) { G.spawnTimer = 9; step({}); } var slide = hero.x - sl0;
  run(1, 1, 420, 300); sl0 = hero.x; for (i = 0; i < 40; i++) step({}); ok(slide > 40 && hero.x - sl0 < 5, 'zamarznięte jezioro: bohater ślizga się po puszczeniu gałki (' + Math.round(slide) + ' pikseli)');
  calm(26); G.diff = 2; G.iceHit(hero, 1, 0, 0, 1.5); var fz = hero.frozenT, fx0; for (i = 0; i < 20; i++) { G.spawnTimer = 9; step({}); } fx0 = hero.x; for (i = 0; i < 20; i++) { G.spawnTimer = 9; step({ mx: 1 }); }
  ok(fz === 1.5 && Math.abs(hero.x - fx0) < 6 && hero.frozenT > 0, 'zamrożony bohater nie może się ruszyć');
  var thaw = function (mash) { hero.hp = 5; hero.inv = 0; hero.frostImm = 0; hero.frozenT = 0; G.iceHit(hero, 1, 0, 0, 1.5); for (var k = 0; k < 200 && hero.frozenT > 0; k++) { G.spawnTimer = 9; step({ atk: mash && k % 8 < 4 }); } return k; };
  var th0 = thaw(false), th1 = thaw(true); ok(th1 < th0 * 0.6, 'wciskanie przycisków szybciej kruszy lód (' + th1 + ' zamiast ' + th0 + ' klatek)');
  seed = 777; // własne ziarno: wynik nie zależy od wcześniejszych prób
  calm(26); G.spawnQueue = []; G.bossT = 999; G.enemies = [G.makeEnemy('icedragon', 480, 200)];
  var dr = G.enemies[0], seen = {}, flights = 0, far = 0, patches = 0, frozen = 0, was = '', safe = 0; dr.hp = dr.maxhp = 9999;
  for (i = 0; i < 60 * 60; i++) {
    hero.hp = 5; hero.down = false; var hp1 = dr.hp; step({ mx: DIRS[(i >> 6) % 8][0], my: DIRS[(i >> 6) % 8][1], atk: true }); if (i % 300 === 0) checkSync();
    if (dr.mode === 'wind') seen[dr.atk] = 1; if (dr.air && was === 'fly' && dr.hp < hp1) safe++; if (hero.frozenT > 0) frozen++; if (G.pools.length > patches) patches = G.pools.length;
    if (was === 'fly' && dr.mode !== 'fly') { flights++; if (Math.abs(dr.lx - dr.sx) > 180 && G.terrainAt(dr.x, dr.y) === 'ice') far++; } was = dr.mode;
  }
  console.log('      smok: ' + JSON.stringify([seen, flights, far, safe, patches, frozen]));
  ok(seen.breath && seen.icicles && seen.fly && flights > 2 && far === flights && !safe && patches > 5 && frozen > 0, 'Lodowy Smok: oddech, sople i przeloty na drugi koniec (' + flights + '), zostawia ślizgawkę (' + patches + '), zamraża');
  // Jagódkowo: wiadra zamiast broni, woda z jeziorka, gaszenie i owce
  G.diff = 2; delete G.done.jagodkowo; G.enterStage(22); G.beginStage(); G.waveState = 'fight';
  var V = G.village, lake = V.lake, H0 = V.houses[0], fires = function () { return G.slows.filter(function (z) { return z.kind === 'fire'; }).length; }, i0;
  ok(V.houses.length === 5 && V.total === 10 && fires() === 7 && lake.lake && !G.spawnQueue.length, 'Jagódkowo: 5 płonących domów, 10 owiec, płomienie i jeziorko, żadnych wrogów');
  var still = function (k, o) { for (var j = 0; j < k; j++) { hero.inv = 1; step(o || {}); } };
  hero.x = H0.x; hero.y = H0.y + H0.h / 2 + 20; hero.face = -Math.PI / 2; hero.hp = 5; i0 = H0.fire;
  still(3); tap('atk'); tap('sp'); tap('shot'); ok(H0.fire === i0 && !hero.water && !G.heroShots.length && hero.spT <= 0 && hero.atkT <= 0, 'puste wiadro nie gasi, a broni tu nie ma');
  hero.x = lake.x - lake.rx - 14; hero.y = lake.y; still(60); ok(hero.water === 3, 'na brzegu jeziorka wiadro się napełnia'); checkSync();
  hero.x = H0.x; hero.y = H0.y + H0.h / 2 + 20; hero.carry = false; hero.rescueT = -9; tap('atk'); checkSync(); ok(H0.fire === i0 - 1 && hero.water === 2, 'X wylewa jedną porcję i przygasza dom');
  var fz1 = G.slows.filter(function (z) { return z.kind === 'fire'; })[0], nf = fires(); hero.x = fz1.x - 60; hero.y = fz1.y; hero.face = Math.PI; still(30); hero.x = fz1.x - 60; hero.y = fz1.y; hero.face = 0.6; tap('atk'); ok(fires() < nf && G.slows.indexOf(fz1) < 0, 'woda gasi płomień na trawie');
  hero.carry = true; hero.water = 1; still(30); tap('atk'); ok(hero.water === 1, 'z owcą na rękach nie da się lać wody'); hero.carry = false;
  H0.fire = 0; var bt = H0.burnT; still(120); ok(H0.burnT === bt && V.houses[1].burnT > 0 && !H0.gone, 'ugaszony dom już się nie zawali');
  // bot strażak: gasi najbardziej spalony dom, potem płomienie, na końcu wynosi owce
  var fireBot = function (cnt, d) {
    G.diff = d; G.state = 'play'; G.villageLost = false; G.players.length = 1; while (G.players.length < cnt) G.players.push(G.newPlayer('strazak' + G.players.length, G.players.length));
    G.enterStage(22); G.beginStage(); G.waveState = 'fight'; var V = G.village, fr = 0, side = 1, last = {};
    while (G.state === 'play' && G.waveState === 'fight' && fr < 60 * 400) {
      G.players.forEach(function (p, pi) {
        if (p.down) { p.bot = {}; return; }
        var goal, atk = false, L = V.lake, hs = V.houses.filter(function (h) { return h.fire > 0; }), k = {};
        hs.sort(function (a, b) { return (a.maxT - a.burnT) - (b.maxT - b.burnT); });
        var zs = G.slows.filter(function (z) { return z.kind === 'fire'; }).sort(function (a, b) { return G.dist2(a.x, a.y, p.x, p.y) - G.dist2(b.x, b.y, p.x, p.y); });
        if (p.carry) goal = V.safe;
        else if (V.ground.length) goal = V.ground[0];
        else if (hs.length || zs.length) {
          if (p.water <= 0) p.fill = true; if (p.water >= 3) p.fill = false;
          if (p.fill) goal = { x: L.x - L.rx - 6, y: L.y - 10 };
          else if (zs.length && (G.dist2(zs[0].x, zs[0].y, p.x, p.y) < 90 * 90 || !hs.length)) { goal = zs[0]; atk = G.dist2(goal.x, goal.y, p.x, p.y) < 70 * 70; }
          else { goal = G.doorOf(hs[pi % hs.length]); goal = { x: goal.x, y: goal.y + 14 }; atk = G.dist2(goal.x, goal.y, p.x, p.y) < 26 * 26; }
        } else { var hm = V.houses.filter(function (h) { return h.mice > 0; }); goal = hm.length ? G.doorOf(hm[pi % hm.length]) : p; }
        var dx = goal.x - p.x, dy = goal.y - p.y, m = Math.sqrt(dx * dx + dy * dy) || 1, near = m < 6;
        var c = last[pi] || (last[pi] = { x: 0, y: 0, t: 0, s: 1 }); // utknął: chwilę idzie bokiem
        if (fr % 30 === 0) { if (!near && !atk && G.dist2(c.x, c.y, p.x, p.y) < 200) { c.t = 40; c.s = Math.random() < 0.5 ? 1 : -1; } c.x = p.x; c.y = p.y; }
        zs.forEach(function (z) { // omija płomienie
          var ax = p.x - z.x, ay = p.y - z.y, ad = Math.sqrt(ax * ax + ay * ay) || 1, sd = dx * ay - dy * ax > 0 ? 1 : -1;
          if (goal === z || ad > 52 || (ax * dx + ay * dy) > 0) return;
          dx = -ay / ad * m * -sd * -1 + ax / ad * m * 0.4; dy = ax / ad * m * -sd + ay / ad * m * 0.4;
          var q = Math.sqrt(dx * dx + dy * dy) || 1; dx = dx / q * m; dy = dy / q * m;
        });
        var vx = near ? 0 : dx / m, vy = near ? 0 : dy / m; if (c.t > 0) { c.t--; var o = vx; vx = -vy * c.s; vy = o * c.s; }
        if (atk && m < 60) vx = vy = 0;
        p.bot = { mx: vx, my: vy, atk: atk && fr % 4 < 2 };
      });
      G.inputBegin(); G.players.forEach(function (p) { var q = G.getSource(p.src, true); q.seen = true; G.BTN_KEYS.forEach(function (k) { q[k] = !!p.bot[k]; }); q.mx = p.bot.mx || 0; q.my = p.bot.my || 0; q.ax = q.ay = 0; }); G.inputEnd();
      G.gameStep(DT); fr++;
    }
    var win = G.waveState === 'clear', res = cnt + ' os., ' + G.DIFF[d].name + ': ' + (win ? 'wygrana' : 'przegrana') + ' po ' + Math.round(fr / 60) + ' s, owce ' + V.saved + '/' + V.total + ', serca ' + G.players.map(function (p) { return p.hp; }).join(' ');
    G.players.length = 1; return { win: win, txt: res };
  };
  var FB = [[1, 0], [1, 2], [2, 2], [4, 4]].map(function (q) { var r = fireBot(q[0], q[1]); if (!r.win) { if (G.state === "gameover") G.state = "play"; r = fireBot(q[0], q[1]); r.txt += " (drugie podejście)"; } return r; }); FB.forEach(function (r) { console.log('      strażak ' + r.txt); if (G.state === 'gameover') G.state = 'play'; });
  G.state = 'play'; G.diff = 2; ok(FB[0].win && FB[1].win && FB[2].win && G.done.jagodkowo !== undefined, 'Jagódkowo da się uratować i zapisuje się jako ukończone');
  G.enterStage(22); G.beginStage(); G.waveState = 'fight'; for (i = 0; i < 60 * 300 && G.state === 'play'; i++) { hero.x = 60; hero.y = 300; step({}); if (i % 600 === 0) checkSync(); }
  ok(G.state === 'gameover' && G.villageLost && fires() <= 12 + 0 && G.village.lost > 5, 'Jagódkowo: gdy nikt nie gasi, owce uciekają i koniec gry (po ' + Math.round(i / 60) + ' s)'); wait(80); G.state = 'play'; G.villageLost = false;
  // Podziemia Uldahar: Magiczny Golem
  G.diff = 2; G.enterStage(36); G.beginStage(); var wq = G.spawnQueue.slice(); G.waveState = 'fight'; G.spawnQueue = []; G.bossT = 999; G.enemies = [G.makeEnemy('titan', 480, 200)];
  var ti = G.enemies[0], tm = {}, rocks = 0, hitN = 0; ti.hp = ti.maxhp = 9999;
  for (i = 0; i < 60 * 70; i++) {
    if (i === 60 * 35) ti.hp = 4000; hero.down = false; hero.hp = 5; hero.inv = 0; var far2 = (i >> 9) % 2; hero.x = far2 ? 860 : ti.x + 90; hero.y = far2 ? 440 : ti.y; step({}); if (i % 300 === 0) checkSync();
    if (ti.mode === 'wind') tm[ti.atk] = 1; rocks = Math.max(rocks, G.hazards.filter(function (z) { return z.roof; }).length); if (hero.hp < 5) hitN++;
  }
  ok(wq[0] === 'titan' && wq.indexOf('kobold') > 0 && wq.indexOf('golem') > 0 && tm.punch && tm.slam && tm.roof && tm.bolt && rocks >= 5 && hitN > 5, 'Magiczny Golem: pięści, uderzenie w ziemię, kamienie z sufitu (' + rocks + ' naraz) i odłamki; pomagają koboldy i głazaki');
  hero.gear.w = hero.gear.s = hero.gear.f = -1; // po testach miasteczek został strój od krawca
  // Dawid: maczuga i śmierdzące bomby; numery broni w zapisach się nie przesunęły
  ok(G.HEROES[8].kind === 'skunk' && G.WEAPONS.length === 25 && G.WEAPON_NAMES.length === 25 && G.RANGED_NAMES.length === G.HEROES.length && G.WEAPONS[8].dmg === 2 && G.WEAPONS[11].main === 'bow', 'dziewiąty bohater nie przesuwa numerów broni');
  G.setHero(hero, 8); ok(hero.hero.wpn === 8 && hero.hero.shot.kind === 'stink' && hero.r === 14, 'Skunks Dawid: maczuga i śmierdzące bomby'); checkSync();
  G.enterStage(1); G.beginStage(); G.waveState = 'fight'; G.tut = null; G.obstacles = []; G.slows = []; hero.x = 300; hero.y = 300; hero.face = 0; G.enemies = [G.makeEnemy('red', 460, 300), G.makeEnemy('red', 470, 340)];
  G.enemies.forEach(function (e) { e.spawnT = 0; e.hp = e.maxhp = 50; }); tap('shot'); for (i = 0; i < 50; i++) { G.spawnTimer = 9; step({}); } ok(G.enemies[0].hp < 50 && G.enemies[1].hp < 50, 'śmierdząca bomba rani też wroga obok');
  G.setHero(hero, 16); ok(hero.hero.wpn === 23 && hero.hero.shield && hero.hero.shot.kind === 'javelin' && G.HEROES[16].fit === 8, 'Czarna Pantera Punia: czarna szabla, biała tarcza i oszczepy'); checkSync();
  G.setHero(hero, 17); ok(hero.hero.wpn === 10 && hero.fit === 5 && hero.hero.size === 2 && hero.hero.shot.kind === 'axe', 'Niedźwiedź Piter: młot bojowy, toporki i skóra barbarzyńcy'); checkSync();
  G.setHero(hero, 18); ok(hero.hero.kind === 'hamster' && hero.hero.wpn === 16 && hero.hero.elem === 'earth' && hero.fit === 2 && hero.hero.size === 0, 'Chomiczka Agata: magia ziemi i szata czarodzieja'); checkSync();
  G.setHero(hero, 19); ok(hero.hero.kind === 'dog' && hero.hero.wpn === 24 && hero.hero.shot.kind === 'bolt' && hero.fit === 1 && hero.hero.size === 1, 'Pies Antek: trójząb, kusza i skórzany pancerz'); checkSync();
  // ulty: każda broń poza różdżkami ma swój i działa
  var ub = [], ut = {};
  G.WEAPONS.forEach(function (W, w) {
    var U = G.ULTS[w], k, e, x0, moved = 0, shots = 0;
    if (W.main === 'wand') { if (U) ub.push('różdżka ' + w); return; }
    if (!U) { ub.push('brak ' + w); return; }
    if (ut[U.n]) ub.push('dwa razy ' + U.n); ut[U.n] = 1;
    G.enterStage(1); G.beginStage(); G.waveState = 'fight'; G.tut = null; G.obstacles = []; G.slows = []; G.projectiles = []; G.heroShots = [];
    G.setHero(hero, 0); hero.gear.w = w; G.applyGear(hero); hero.x = x0 = 300; hero.y = 300; hero.face = 0; hero.spCd = hero.spT = hero.guardT = hero.inv = hero.atkT = hero.dashT = 0; hero.hp = 5; hero.kx = hero.ky = 0;
    e = G.makeEnemy('red', 352, 300); e.spawnT = 0; e.hp = e.maxhp = 500; e.mass = 1e9; e.cd = 99; e.speed = 0; G.enemies = [e]; tap('sp');
    if (hero.spCd <= 1) ub.push('nie rusza ' + w);
    if (U.k === 'guard') {
      G.hurtPlayer(hero, 1, 280, 300); if (hero.hp !== 5) ub.push('tarcza ' + w); hero.inv = 0; G.hurtPlayer(hero, 2, 280, 300); if (hero.hp !== 4) ub.push('ciężki cios ' + w);
      hero.inv = 0; e.x = 800; G.shoot(260, 300, 1, 0, 300, 'bolt', 1); for (k = 0; k < 20; k++) { step({}); shots = Math.max(shots, G.heroShots.length); }
      if (hero.hp !== 4 || (shots > 0) !== !!U.mirror) ub.push('pocisk z tyłu ' + w); checkSync();
      hero.guardT = 0; hero.inv = 0; G.hurtPlayer(hero, 1, 280, 300); if (hero.hp !== 3) ub.push('obrona się nie kończy ' + w); return;
    }
    for (k = 0; k < 110; k++) { G.spawnTimer = 9; step({}); moved = Math.max(moved, hero.x - x0); if (k === 5 || k === 20) checkSync(); }
    if (e.hp >= 500) ub.push('nie trafia ' + w); if ((U.k === 'dash') !== moved > 60) ub.push('ruch ' + w + ' ' + Math.round(moved)); if (hero.spT > 0 || G.heroShots.length && w === 6) ub.push('nie kończy się ' + w);
  });
  ok(!ub.length, 'ulty: ' + Object.keys(ut).length + ' różnych ' + ub.join('; '));
  // Ruiny Roju: wyspa połączona z wejściem, przeszkody na suchym
  G.enterStage(48); G.beginStage(); for (i = 60; i < 560; i += 10) if (G.terrainAt(i, (G.ARENA.y0 + G.ARENA.y1) / 2) === 'swamp') ub.push('woda ' + i);
  ok(!ub.length && G.land.rain && G.obstacles.length === 9 && G.obstacles.every(function (o) { return G.terrainAt(o.x, o.y) === ''; }) && G.terrainAt(480, G.ARENA.y0 + 20) === 'swamp', 'Ruiny Roju: gniazdo na wyspie, sucha droga od wejścia ' + ub.join()); checkSync();
  hero.gear.w = -1; G.setHero(hero, 0);
  // Jeleniowo: kamera, bandy, droga między domami
  var J = 21, goTown = function () { G.enterStage(J); G.beginStage(); G.waveState = 'fight'; };
  goTown();
  var reach = 0, pl0 = G.players[0]; G.navFlood();
  var maps = [[21, G.TOWN], [31, G.MINE], [32, G.PORT], [35, G.ULDAHAR]], badMap = '';
  maps.forEach(function (mm) { // każda duża plansza: od wejścia da się dojść do każdej bandy, a skrzynie i skarby stoją w wolnym miejscu
    G.enterStage(mm[0]); G.beginStage(); G.navFlood();
    mm[1].gangs.concat((mm[1].gems || []).map(function (g) { return [g[0], g[1] + 40]; })).forEach(function (g, gi) { if (!(G.NAV.dist[Math.floor(g[1] / 20) * G.NAV.cols + Math.floor(g[0] / 20)] > 0)) badMap += ' ' + G.land.name + ' banda ' + gi; });
    G.obstacles.forEach(function (o) { if (o.kind === 'townhouse' || o.kind === 'gap') return; G.obstacles.forEach(function (h) { if ((h.kind === 'townhouse' || h.kind === 'gap') && Math.abs(o.x - h.x) < h.w / 2 && Math.abs(o.y - h.y) < h.h / 2) badMap += ' ' + G.land.name + ' ' + o.kind + ' ' + o.x + ',' + o.y; }); });
  });
  ok(!badMap, 'miasto, kopalnia i port: wszędzie da się dojść' + badMap);
  goTown(); G.navFlood();
  G.TOWN.gangs.forEach(function (g) { if (G.NAV.dist[Math.floor(g[1] / 20) * G.NAV.cols + Math.floor(g[0] / 20)] > 0) reach++; });
  ok(reach === G.TOWN.gangs.length, 'Jeleniowo: do każdej bandy da się dojść (' + reach + ')');
  G.town.gangs = []; G.town.left = 0; // sam spacer
  G.enemies = [G.makeEnemy('wolf', 600, 350)]; G.enemies[0].gang = 0; G.enemies[0].hp = G.enemies[0].maxhp = 9999; G.enemies[0].awake = true; G.town.gangs = [{ x: 0, y: 0, q: [], out: true, live: true }];
  pl0.x = 60; pl0.y = 739;
  var near = 0;
  for (i = 0; i < 60 * 25; i++) { pl0.hp = 5; pl0.down = false; step({ mx: 1 }); if (G.dist2(G.enemies[0].x, G.enemies[0].y, pl0.x, pl0.y) < 60 * 60) near++; }
  ok(pl0.x > 1800, 'Jeleniowo: ulicą da się przejść całe miasto (x ' + Math.round(pl0.x) + ')');
  ok(near > 60, 'Jeleniowo: wilk z podwórka znajduje drogę do bohatera');
  goTown();
  for (i = 0; i < 40 && G.waveState === 'fight'; i++) { // odwiedza bandy po kolei
    var gg = G.town.gangs.filter(function (g) { return g.live; })[0]; if (!gg) { step({}); continue; }
    pl0.x = gg.x; pl0.y = gg.y; pl0.hp = 5; pl0.down = false; step({}); checkSync(); for (var w9 = 0; w9 < 25; w9++) { pl0.hp = 5; step({}); } killAll(); step({});
  }
  ok(G.waveState === 'clear' && G.done.jeleniowo !== undefined, 'Jeleniowo: po pokonaniu wszystkich band kraina jest ukończona');
  G.enterStage(1); ok(G.ARENA.x1 === 926, 'po wyjściu z miasta plansza znów ma rozmiar ekranu');
  // dwoje w przeciwnych końcach miasta: nikt nikogo nie ciągnie, bandy budzą się przy każdym, gość dostaje wrogów z obu miejsc
  var far2 = G.newPlayer('drugi', 1); G.players.push(far2); goTown();
  pl0.x = 120; pl0.y = 739; far2.x = 1800; far2.y = 739; for (i = 0; i < 90; i++) { pl0.hp = far2.hp = 5; pl0.down = far2.down = false; step({}); }
  var e0 = G.syncEnemies(); checkSync();
  ok(pl0.x < 300 && far2.x > 1600 && G.town.gangs[7].out && G.town.gangs[3].out && !G.town.gangs[2].out && e0.some(function (e) { return e.x < 900; }) && e0.some(function (e) { return e.x > 1200; }), 'duża plansza: gracze mogą się rozejść w przeciwne strony');
  G.enemies.forEach(function (e) { if (e.gang === 3) e.dead = true; }); step({}); step({});
  ok(G.enemies.length > 0 && !G.town.gangs[3].live, 'pokonana banda od razu znika z planu, także gdy inne jeszcze walczą');
  G.players.length = 1;
  // groźniejsi bandyci: wilk bije za 2, opos rzuca nożem z daleka, ropucha z bliska pcha szpadą
  (function () {
    var P0 = G.players[0], keepE = G.enemies, S0 = G.town.gangs, seen, k, e, hp0;
    function duel(type, dist, sec) {
      e = G.makeEnemy(type, P0.x + dist, P0.y); e.gang = 0; e.awake = true; e.hp = e.maxhp = 999; G.enemies = [e]; G.projectiles = []; seen = {}; hp0 = 0;
      for (k = 0; k < sec * 60; k++) { P0.hp = 5; P0.down = false; P0.inv = 0; P0.face = Math.atan2(P0.y - e.y, P0.x - e.x); step({}); seen[e.mode] = 1; if (P0.hp < 5) hp0 = Math.max(hp0, 5 - P0.hp); G.projectiles.forEach(function (q) { seen['p-' + q.kind] = 1; }); }
    }
    G.town.gangs = [{ x: 0, y: 0, q: [], out: true, live: true }]; G.waveState = 'fight';
    duel('wolf', 60, 4); ok(hp0 === 2 && G.makeEnemy('wolf', 0, 0).maxhp >= 8, 'miasto: wilk bije za 2 serca i ma dużo życia');
    duel('opossum', 200, 4); ok(seen['p-knife'], 'miasto: opos rzuca nożami');
    duel('toad', 70, 4); ok(seen.fence && hp0 >= 1, 'miasto: ropucha z bliska walczy szpadą');
    G.enemies = keepE; G.projectiles = []; G.town.gangs = S0; P0.hp = P0.maxhp;
  })();
  // bandyta z pomostu nie idzie prosto w wodę, tylko dookoła, po deskach
  G.enterStage(32); G.beginStage(); G.waveState = 'fight'; G.enemies = []; G.town.gangs.forEach(function (g) { g.out = true; g.q = []; }); G.navFlood();
  var wf = G.makeEnemy('wolf', 160, 500); wf.gang = 0; wf.awake = true; G.enemies.push(wf); for (i = 0; i < 60 * 9; i++) { pl0.x = 500; pl0.y = 700; pl0.hp = 5; pl0.down = false; step({}); }
  ok(wf.x > 440, 'port: wilk z pomostu dochodzi do bohatera na nabrzeżu (' + Math.round(wf.x) + ',' + Math.round(wf.y) + ')');
  // bronie: łuk strzela bez końca pod X, biała broń zużywa strzały, każda różdżka ma trzy czary
  G.enterStage(1); G.beginStage(); G.tut = null; G.waveState = 'fight'; G.spawnQueue = [];
  var quiet = function () { G.enemies = []; G.heroShots = []; G.spells = []; G.projectiles = []; pl0.x = 400; pl0.y = 300; pl0.face = 0; pl0.kx = pl0.ky = 0; pl0.inv = 1; pl0.hp = 5; pl0.down = false; pl0.spCd = pl0.magT = pl0.shotCd = pl0.atkCd = pl0.shotT = pl0.atkT = 0; G.obstacles = []; foe(900, 490, 999); };
  var foe = function (x, y, hp) { var e = G.makeEnemy('dummy', x, y); e.hp = e.maxhp = hp || 50; e.spawnT = 0; e.mass = 1; G.enemies.push(e); return e; };
  var arm = function (w) { pl0.gear.w = w; G.applyGear(pl0); quiet(); };
  arm(11); pl0.ammo = 3; var ar = 0; for (i = 0; i < 300; i++) { pl0.inv = 1; var n1 = G.heroShots.length; step({ atk: true }); if (G.heroShots.length > n1) ar++; }
  ok(ar >= 9 && pl0.ammo === 3, 'łuk z kuźni: X strzela bez końca (' + ar + ' strzał, kołczan nietknięty)');
  quiet(); var dm = foe(436, 300); for (i = 0; i < 20; i++) step({ shot: true }); ok(dm.hp === 49 && !G.heroShots.length, 'łuk z kuźni: trójkąt to słaby sztylet');
  arm(8); pl0.ammo = 2; for (i = 0; i < 300; i++) step({ shot: true }); ok(pl0.ammo === 0, 'z maczugą strzały się kończą');
  for (var wn = 13; wn < 17; wn++) {
    var el = G.WEAPONS[wn].elem; arm(wn); pl0.ammo = 0;
    var d1 = foe(520, 296); for (i = 0; i < 60; i++) step({ atk: i < 5 }); var hitX = 50 - d1.hp;
    quiet(); var d2 = foe(470, 296), d3 = foe(470, 330), x2 = d2.x; tap('sp'); checkSync(); var wall = G.obstacles.some(function (o) { return o.kind === 'spellwall'; }); for (i = 0; i < 60 * 5 + 10; i++) step({}); checkSync();
    var ga = [50 - d2.hp, 50 - d3.hp], wall2 = G.obstacles.length;
    quiet(); var d4 = foe(455, 300), d5 = foe(345, 300); tap('shot'); for (i = 0; i < 20; i++) step({}); checkSync();
    var gb = [50 - d4.hp, 50 - d5.hp, Math.round(d4.x - 455), Math.round(345 - d5.x)];
    ok(hitX > 0 && (el === 'fire' ? ga[0] === 3 && ga[1] === 2 && gb[0] === 2 && gb[1] === 2 : el === 'water' ? gb[0] === 1 && gb[1] === 0 && gb[2] > 5 : el === 'wind' ? ga[0] > 1 && gb[0] === 0 && gb[2] > 20 && gb[3] > 20 : wall && !wall2 && gb[0] === 2 && gb[1] === 2), 'różdżka ' + el + ': X ' + hitX + ', kwadrat ' + ga + ', trójkąt ' + gb);
  }
  arm(14); var sick = G.newPlayer('chory', 1); sick.x = 500; sick.y = 300; sick.hp = 2; G.players.push(sick); tap('sp'); ok(sick.hp === 4 && pl0.spCd > 5, 'woda: kwadrat leczy najbliższego rannego'); G.players.length = 1;
  quiet(); tap('sp'); ok(pl0.spCd === 0, 'woda: gdy wszyscy zdrowi, czar się nie marnuje');
  arm(-1);
  // zamek: mur dookoła, żołnierze, brama, drabiny, flaga
  seed = 777; // własne ziarno
  G.enterStage(20); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.enemies = []; foe(60, 1300, 999); checkSync();
  G.castleFlood(); var NF = G.NAV.flag, cellAt = function (x, y) { return NF[Math.floor(y / 20) * G.NAV.cols + Math.floor(x / 20)]; };
  ok(G.ARENA.x1 > 1700 && cellAt(900, 1250) > 0 && cellAt(420, 335) > 0 && cellAt(1380, 1040) > 0 && cellAt(100, 100) > 0 && cellAt(900, 330) > 0, 'zamek: duża plansza, z każdego miejsca muru i pola da się dojść do flagi');
  var g0 = G.allies.filter(function (a) { return a.grp === 1; }), idle0 = G.allies.length;
  pl0.x = g0[0].x; pl0.y = g0[0].y + 40; pl0.spCd = 0; ok(G.guardOrder(pl0) === 'take', 'zamek: przy grupce kwadrat zabiera żołnierzy (' + idle0 + ' na dziedzińcu)');
  tap('sp'); ok(g0.length === 2 && g0.every(function (a) { return a.st === 'follow' && a.owner === 0; }) && pl0.spT === 0, 'zamek: cała grupka idzie za bohaterem');
  var walkTo = function (x, y) { for (var g = 0; g < 1500 && G.dist2(pl0.x, pl0.y, x, y) > 200; g++) { if (g % 20 === 0) { var kp = [pl0.x, pl0.y]; pl0.x = x; pl0.y = y; G.navFlood(); G.NAV.t = 9; pl0.x = kp[0]; pl0.y = kp[1]; } var st = G.seeInTown(pl0.x, pl0.y, x, y, true) ? null : G.townStep(pl0); var vx = st ? st[0] : x - pl0.x, vy = st ? st[1] : y - pl0.y, vd = Math.sqrt(vx * vx + vy * vy) || 1; pl0.inv = 1; step({ mx: vx / vd, my: vy / vd }); } };
  walkTo(1180, 336); for (i = 0; i < 120; i++) step({}); var upN = g0.filter(function (a) { return G.onWall(a.x, a.y); }).length;
  ok(G.onWall(pl0.x, pl0.y) && upN >= 1 && g0.every(function (a) { return G.dist2(a.x, a.y, pl0.x, pl0.y) < 90 * 90; }), 'zamek: żołnierze wchodzą za bohaterem schodami na mur');
  tap('sp'); ok(g0.every(function (a) { return a.st === 'post'; }), 'zamek: drugi kwadrat zostawia ich na posterunku');
  walkTo(900, 740); for (i = 0; i < 60; i++) step({}); ok(g0.every(function (a) { return G.onWall(a.x, a.y); }), 'zamek: żołnierze zostają na murze, gdy bohater odejdzie');
  var ld1 = G.castle.ladders[1]; ld1.open = true; for (i = 0; i < 600 && ld1.open; i++) step({}); ok(!ld1.open, 'zamek: żołnierz na posterunku sam zrzuca drabinę');
  G.allies = []; var gw = [G.makeEnemy('red', 900, 1200), G.makeEnemy('blue', 620, 220), G.makeEnemy('blue', 300, 540)]; gw.forEach(function (e) { G.enemies.push(e); }); var lad = 0;
  for (i = 0; i < 60 * 120 && G.state === 'play'; i++) { pl0.x = 1300; pl0.y = 900; pl0.hp = 5; pl0.inv = 1; pl0.down = false; step({}); if (G.castle.ladders.some(function (l) { return l.open; })) lad = 1; if (i % 120 === 0) checkSync(); }
  ok(G.castle.gate.open && lad && G.castleLost && G.state === 'gameover', 'zamek: bez obrony wrogowie rozbijają bramę, wchodzą po drabinach i zrywają flagę (' + Math.round(i / 60) + ' s)');
  G.leaveStage();
  // kapitan szczurów: jest w załodze, wskakuje na pokład i bije za 2 serca
  (function () {
    for (var n9 = 1; n9 <= N; n9++) if (G.landDef(n9).name === 'Na Morzu') break;
    G.state = 'play'; G.enterStage(n9); G.beginStage(); wait(130);
    var crew = G.spawnQueue.concat(G.enemies.map(function (e) { return e.type; })).filter(function (t) { return t === 'ratcaptain'; }).length, P0 = G.players[0], lost = 0, jumped9 = false;
    G.enemies = []; G.ship.boats = []; G.ship.t = 0; G.spawnQueue = ['ratcaptain'];
    for (var k9 = 0; k9 < 60 * 25 && !lost; k9++) { P0.hp = 5; P0.down = false; P0.inv = 0; step({}); if (G.enemies[0] && G.enemies[0].mode === 'jump') jumped9 = true; lost = 5 - P0.hp; }
    ok(crew >= 2 && jumped9 && lost === 2, 'Na Morzu: kapitanowie w załodze (' + crew + '), kapitan wskakuje na pokład i bije za ' + lost);
    P0.hp = P0.maxhp;
  })();
  // Na Morzu: szczur skacze z łodzi i rąbie maszt; bez obrony maszt pada; dopóki płynie, nie widać go na pokładzie
  G.enterStage(33); G.beginStage(); G.spawnQueue[2] = 'ratcannon'; G.waveState = 'fight'; var mast0 = G.ship.mast.hp, jumped = 0, balls = 0, shots = 0, aboard = true, ghost = 0, said1 = 0;
  for (i = 0; i < 60 * 150 && G.state === 'play'; i++) {
    pl0.hp = 5; pl0.inv = 1; pl0.x = 200; pl0.y = 400; step({}); if (i % 90 === 0) checkSync();
    G.enemies.forEach(function (e) { var bt = e.boat && G.boatById(e.boat); if (bt && (Math.abs(e.x - bt.x - e.seat) > 3 || Math.abs(e.y - bt.y) > 9)) ghost++; if (e.mode === 'jump') jumped++; if (e.say) said1++; if (!e.boat && e.mode !== 'jump' && (e.x < 170 || e.x > 790 || e.y < 200 || e.y > 425)) aboard = false; });
    G.hazards.forEach(function (h) { if (h.ball) balls++; }); shots += G.projectiles.length;
  }
  ok(jumped && balls && shots && aboard && G.state === 'gameover' && G.villageLost && G.ship.mast.hp === 0, 'Na Morzu: szczury wskakują z łodzi, strzelają i ścinają maszt (' + mast0 + ' życia, po ' + Math.round(i / 60) + ' s)');
  ok(ghost === 0, 'Na Morzu: szczur w łodzi nie pojawia się na pokładzie, zanim skoczy (' + ghost + ')'); ok(said1 > 0 && said1 < i * 0.6, 'wrogowie czasem coś krzyczą (' + said1 + ' z ' + i + ' klatek)');
  wait(80); G.state = 'play';
  // Kraken: macki biją w pokład, po odcięciu kilku wypływa głowa, potem znów się chowa
  seed = 7919; // własne ziarno: macki trafiają w losowe miejsca, wynik nie może zależeć od wcześniejszych testów
  var diff0 = G.diff; G.diff = 2; G.enterStage(34); G.beginStage(); G.waveState = 'fight'; var kr = null, km = {}, armHurt = 0, headHurt = 0, cutN = 0, early = false;
  for (i = 0; i < 60 * 78; i++) {
    kr = G.enemies.filter(function (e) { return e.type === 'kraken'; })[0];
    if (kr) { km[kr.mode] = 1; if (kr.mode === 'under' && !kr.air) early = true; if (kr.say && !kr.hello9) { kr.hello9 = 1; if (kr.mode === 'under' || kr.mode === 'walk') early = true; } }
    if (pl0.hp < 5) { if (kr && (kr.mode === 'under')) armHurt++; else headHurt++; }
    pl0.hp = 5; pl0.down = false; if (i % 3 === 0) pl0.inv = 0;
    pl0.x = 400; pl0.y = 230; step({}); if (i % 60 === 0) checkSync();
    if (kr && kr.mode === 'under') kr.hp = kr.maxhp;
    if (i > 60 * 20 && i % 90 === 0) G.enemies.forEach(function (e) { if (e.type === 'tentacle' && !e.air && !e.dead) { G.damageEnemy(e, 99, e.x, e.y + 1, 0, pl0); cutN++; } });
    if (kr && kr.mode === 'up' && i % 60 === 0) G.damageEnemy(kr, 1, kr.x, kr.y + 9, 0, pl0);
  }
  ok(km.under && km.emerge && km.up && km.wind && km.strike && km.sink && armHurt && headHurt && !early && cutN > 5, 'Kraken: macki ranią (' + armHurt + '), po odcięciu kilku wypływa głowa i atakuje (' + headHurt + '), potem się chowa');
  if (kr) { kr.hp = 1; kr.air = false; G.damageEnemy(kr, 5, kr.x, kr.y + 5, 0, pl0); step({}); } ok(G.waveState === 'clear' && !G.enemies.length && G.done.glebina !== undefined, 'po pokonaniu Krakena macki znikają, a kraina jest ukończona'); G.diff = diff0;
  // Ruiny Uldahar: kraina kończy się po zebraniu pięciu kryształów, urok kapłana spowalnia, tarcza borsuka blokuje
  G.enterStage(35); G.beginStage(); G.waveState = 'fight'; checkSync();
  var gs = G.town.gems, hexed = 0, modes = {}, got4 = false;
  ok(gs.length === 5 && G.town.gangs.every(function (g) { return g.q.length <= 1; }), 'Uldahar: 5 kryształów i pojedynczy strażnicy');
  for (var gk = 0; gk < 5; gk++) {
    pl0.x = gs[gk].x; pl0.y = gs[gk].y + 62; for (i = 0; i < 420; i++) { pl0.x = gs[gk].x; pl0.y = gs[gk].y + 62; pl0.hp = 5; pl0.down = false; step({}); G.enemies.forEach(function (e) { modes[e.type + ' ' + e.mode] = 1; }); if (pl0.hexT > 0) hexed++; if (i % 100 === 0) checkSync(); }
    if (gk === 4) got4 = G.waveState === 'fight' && G.gemsLeft() === 1;
    pl0.y = gs[gk].y + 38; step({});
  }
  ok(hexed && modes['ironpriest cast'] && modes['ironpriest strike'] && modes['ironbadger strike'] && modes['ironratel strike'], 'Żelazna Straż walczy, a kapłan spowalnia: ' + hexed);
  ok(got4 && G.waveState === 'clear' && !G.enemies.length && G.done.uldahar !== undefined, 'Uldahar: po piątym krysztale kraina jest ukończona');
  ok(G.mapNeighbor(14, 0, -1) === 50 && G.mapNeighbor(35, 0, 1) === 50 && G.mapNeighbor(16, -1, 0) === 31 && G.mapNeighbor(17, 1, 0) === 69 && G.mapNeighbor(31, -0.6, -1) === 54 && G.mapNeighbor(54, -1, 0) === 32 && G.mapNeighbor(31, 0, -1) === 41 && G.mapNeighbor(31, -1, 1) === 40 && !G.stageLinks(55).length && G.mapNeighbor(32, -1, -1) === 33 && G.mapNeighbor(33, -1, -1) === 34, 'mapa: nowe drogi na zachód i do Uldaharu');
  G.enterStage(1);
  // zapis ukończonych krain
  guest.done = {}; guest.loadDone(JSON.stringify(G.done)); guest.loadDone('{"laki":99,"x":1'); guest.loadDone('null');
  ok(Object.keys(G.done).length === Object.keys(guest.done).length && Object.keys(G.done).every(function (k) { return guest.done[k] === G.done[k]; }) && G.doneCount() >= 5, 'ukończone krainy zapisują się i wczytują (' + G.doneCount() + ' z ' + G.stageCount() + ')');
  // liczba wrogów razy liczba graczy, boss jeden
  var one = G.players.slice(), cnt = function (n, k) { G.players = []; while (k--) G.players.push(one[0]); var s = 0, bs = 0; for (var j = 0; j < 400; j++) G.buildWave(n).forEach(function (x) { if (G.isBossType(x)) bs++; else s++; }); return [s / 400, bs / 400]; };
  var rows = [], badN = 0;
  for (n = 2; n <= N; n++) { var c1 = cnt(n, 1), c4 = cnt(n, 4); if (Math.abs(c4[0] / c1[0] - 4) > 0.4 || c1[1] !== c4[1]) badN++; rows.push(G.landDef(n).name + ' ' + Math.round(c1[0]) + '/' + Math.round(c4[0])); }
  G.players = one;
  ok(!badN, 'wrogów jest tyle razy więcej, ilu graczy (1 gracz / 4 graczy): ' + rows.join(', '));
  // Pradawny Wąż bez nieśmiertelności: jad z daleka zostawia kałuże, z bliska uderza ogonem
  G.enterStage(12); G.beginStage(); G.spawnQueue = []; G.waveState = 'fight';
  var sn = G.makeEnemy('serpent', 600, 300); sn.spawnT = 0; G.enemies.push(sn);
  var seen = { spit: 0, tail: 0, pool: 0, hurt: 0 }, P = G.players[0];
  for (i = 0; i < 60 * 40; i++) {
    if (i < 1200) { P.x = sn.x > 480 ? 90 : 870; P.y = 300; } else { P.x = sn.x - 70; P.y = sn.y; }
    P.inv = 0; if (P.hp < 5) seen.hurt++; P.hp = 5; P.down = false; sn.hp = sn.maxhp;
    step({});
    if (sn.mode === 'wind') seen[sn.atk]++;
    seen.pool = Math.max(seen.pool, G.pools.length);
  }
  ok(seen.spit && seen.tail && seen.pool >= 3 && seen.hurt, 'Pradawny Wąż pluje jadem i bije ogonem ' + JSON.stringify(seen));
  P.x = 90; P.y = 300; G.enemies = []; G.hazards = []; G.marks = []; G.spawnQueue = ['grey']; G.spawnTimer = 99;
  wait(60 * 9); ok(!G.pools.length, 'kałuże jadu wysychają');
  ok(sizes.length > 50 && !syncBad, 'stan gry przechodzi do gościa bez zmian (' + sizes.length + ' paczek, różnych: ' + syncBad + ')');
  sizes.sort(function (a, b) { return a - b; });
  console.log('      rozmiar paczki: mediana ' + sizes[sizes.length >> 1] + ' B, największa ' + sizes[sizes.length - 1] + ' B');
  var fights = G.STAGES.filter(function (s) { return s && !s.L.home && !s.L.quest; }).length; // bez miast i przygód
  ok(PART || Object.keys(visited).length === fights, 'odwiedzone krainy: ' + Object.keys(visited).length + ' z ' + fights);
  ok(fx.snd > 100 && fx.burst > 100 && fx.land >= N, 'logika zgłasza efekty przez FX: ' + JSON.stringify(fx));
  // pauza i koniec gry
  tap('opt'); ok(G.state === 'pause', 'pauza'); tap('opt'); ok(G.state === 'play', 'powrót z pauzy');
  for (i = 0; i < G.players.length; i++) G.hurtPlayer(G.players[i], 99, G.players[i].x + 1, G.players[i].y);
  for (i = 0; i < 400 && G.state === 'play'; i++) step({});
  ok(G.state === 'gameover', 'koniec gry, gdy wszyscy leżą');
} catch (e) {
  ok(false, 'wyjątek w logice w klatce ' + frameNo + ': ' + (e && e.stack || e));
}
koniec();
