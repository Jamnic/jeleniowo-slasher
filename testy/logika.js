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
 * Szybciej, w częściach naraz:  node testy/logika.js 1  (i 2 … 8) — 1, 2, 5, 6: krainy na zmianę, 3: miasteczka, 7: przygody, 8: wioski, 4: pozostałe.
 * Losowanie ma stałe ziarno, więc wynik jest zawsze ten sam.
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var DIR = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(DIR, 'logika.js'), 'utf8');
var gameSrc = fs.readFileSync(path.join(DIR, 'game.js'), 'utf8');
var fails = 0, PART = Number(process.argv[2]) || 0; // 0 = wszystko
function part() { return !PART || Array.prototype.indexOf.call(arguments, PART) >= 0; } // czy teraz idzie któraś z tych części
var LAND_PARTS = [1, 2, 5, 6]; // części, które dzielą się krainami
function ok(cond, msg) { console.log((cond ? 'OK    ' : 'BŁĄD  ') + msg); if (!cond) fails++; }

try { new vm.Script(gameSrc); ok(true, 'game.js: składnia'); } catch (e) { ok(false, 'game.js: ' + e.message); }
// 0. Melodie krain (THEMES w game.js): równe takty, tyle akordów co taktów, znane instrumenty, a na początku taktu nuta z akordu
(function () {
  var a = gameSrc.indexOf('  var THEMES = {'), b = gameSrc.indexOf('  function mFreq(m)'), M = vm.createContext({}), bad = [];
  vm.runInContext(gameSrc.slice(a, b), M);
  Object.keys(M.THEMES).forEach(function (k) {
    var T = M.readTheme(M.THEMES[k]);
    if (T.bars.length !== T.chords.length || T.arp.length !== T.n || T.bass.length !== T.n) bad.push(k + ': długości');
    [T.lead, T.lead2, T.pad, T.arpI].forEach(function (q) { if (!M.INSTR[q]) bad.push(k + ': instrument ' + q); });
    [T.d, T.f].forEach(function (D) { Object.keys(D).forEach(function (q) { D[q].split('|').forEach(function (s) { if (s.length !== T.n) bad.push(k + ': bęben ' + q); }); }); });
    T.bars.forEach(function (m, i) { if (m.len !== T.n) bad.push(k + ': takt ' + (i + 1)); if (m[0] && T.chords[i].t.every(function (x) { return (x - m[0][0]) % 12; })) bad.push(k + ': fałsz w takcie ' + (i + 1)); });
  });
  Object.keys(M.THEME_OF).forEach(function (k) { if (!M.THEMES[M.THEME_OF[k]] || src.indexOf("key: '" + k + "'") < 0) bad.push('kraina ' + k); });
  ok(Object.keys(M.THEMES).length === 23 && !bad.length, 'muzyka: melodie krain (' + Object.keys(M.THEMES).length + ') ' + bad.join(', '));
})();

// 0b. Obrazki malowane raz muszą się odtworzyć po resecie karty graficznej (repaintAll)
(function () {
  var body = (gameSrc.match(/function repaintAll\(\) \{[\s\S]*?\n {2}\}/) || [''])[0], names = {}, m, re = /\b([a-zA-Z]+(?:Cv|Pics|Mini|Glow))(?:\[[^\]]*\])?(?: = [a-zA-Z]+\[[^\]]*\])? = (?:newCanvas|document\.createElement|null|\{\})/g;
  while ((m = re.exec(gameSrc))) names[m[1]] = 1;
  delete names.darkCv; delete names.townMini; // darkCv rysuje się co klatkę, a townMini razem z tłem
  var lost = Object.keys(names).filter(function (n) { return !new RegExp('\\b' + n + '\\b').test(body); });
  ok(/contextrestored/.test(gameSrc) && /paintLand\(bgRes, bg\)/.test(body) && Object.keys(names).length >= 9 && !lost.length, 'po resecie karty graficznej wszystkie obrazki się odtwarzają (' + Object.keys(names).length + ') ' + lost.join(', '));
})();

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
ctx.HEAVY_BLOCK = 0; // szczęście ciężkich pancerzy przeszkadzałoby w liczeniu ciosów; sprawdza je testy/druzyna.js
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
var notSynced = topVars.filter(function (n) { return G.SYNC_VARS.indexOf(n) < 0 && ['sources', 'constList', 'gearBook', 'folkT', 'cam', 'duelBodies', 'duelMinds'].indexOf(n) < 0; });
ok(topVars.length > 40 && !notSynced.length, 'SYNC_VARS obejmuje stan gry (' + G.SYNC_VARS.length + ' zmiennych)' + (notSynced.length ? ', brak: ' + notSynced.join(', ') : ''));
var missing = soundKeys.filter(function (k) { return G.SND_NAMES.indexOf(k) < 0; });
var extra = G.SND_NAMES.filter(function (k) { return soundKeys.indexOf(k) < 0; });
ok(soundKeys.length > 20 && !missing.length && !extra.length, 'SND_NAMES zgadza się z SOUND w game.js (' + soundKeys.length + ' dźwięków)' +
  (missing.length ? ', brak w logice: ' + missing.join(',') : '') + (extra.length ? ', brak w game.js: ' + extra.join(',') : ''));
['land', 'snd', 'burst', 'particle', 'text', 'shake', 'scroll', 'clear', 'tick', 'save'].forEach(function (k) {
  G.FX[k] = function (a) { fx[k] = (fx[k] || 0) + 1; if (k === 'snd' && soundKeys.indexOf(a) < 0) throw new Error('nieznany dźwięk ' + a); };
});

var DT = 1 / 60, frameNo = 0, IDLE_MAX = G.IDLE_MAX; G.IDLE_MAX = Infinity; // w testach gracze często długo stoją; odchodzenie po minucie ma osobny test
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
  var shop = function (id) { var q = G.CITY.shops.filter(function (z) { return z.id === id; })[0]; goTo(q.x, G.CITY.cy); goTo(q.x, q.y + 26); if (me.shop) return false; for (var g = 0, py = me.y; g < 60 && !me.shop; g++) { py = me.y; step({ mx: Math.max(-1, Math.min(1, (q.x - me.x) / 12)), my: -1 }); } if (Math.abs(me.y - py) > 8) return false; for (g = 0; g < 40; g++) step({ mx: Math.max(-1, Math.min(1, (q.x - me.x) / 12)), my: me.y > q.y - 40 ? -1 : 0 }); return me.shop === id && me.y < q.y - 20; }; // wchodzi się, idąc w drzwi
  var saved = ''; G.FX.save = function (k, v) { fx.save = (fx.save || 0) + 1; if (k === 'jeleniowo_stroj') saved = v; };
  // wnętrza: chodzi się po pokoju, X bierze przedmiot, wychodzi się drzwiami na dole
  var items = function () { return G.roomOf(G.CITY, me.shop).items; };
  var take = function (k, v) { // dojście do przedmiotu (najpierw środkiem pokoju) i X
    var it = items().filter(function (q) { return q.k === k && q.v === v; })[0];
    var R0 = G.roomOf(G.CITY, me.shop), top = it.y < R0.y0 + 60, sit = k === 'hero', sd = it.x > R0.door ? 1 : -1, lane = sit ? R0.y0 + 108 : top ? R0.y0 + 70 : Math.min(it.y, R0.y0 + 140);
    goIn(R0.door, me.y); goIn(R0.door, lane); goIn(sit || Math.abs(it.x - R0.door) < 90 ? it.x : it.x - sd * 36, lane); if (k === 'col') goIn(it.x - sd * 36, it.y);
    goIn(it.x, it.y, it.r + me.r + 8);
    if (G.nearItem(me) !== it) return false;
    tap('atk'); return G.hasItem(me, it);
  };
  var goIn = function (x, y, lim) { for (var g = 0; g < 400 && me.shop && G.dist2(me.x, me.y, x, y) > (lim || 5) * (lim || 5); g++) { var gx = x - me.x, gy = y - me.y, gd = Math.sqrt(gx * gx + gy * gy); step({ mx: gx / gd, my: gy / gd }); } step({}); };
  var leave = function () { var R0 = G.roomOf(G.CITY, me.shop), lane = R0.y0 + (me.shop === 'hero' ? 108 : 82); if (me.y < R0.y0 + 130) goIn(me.x, lane); goIn(R0.door, me.y); for (var g = 0; g < 200 && me.shop; g++) step({ my: 1 }); step({}); return !me.shop && G.state === 'lobby'; };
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
  // Turniej: rozmowa z Marszałkiem na rynku
  ok(G.STAGES[G.FAIR_NO].key === 'turniej' && !G.stageLinks(G.FAIR_NO).length, 'Turnieju nie ma na mapie');
  me.shop = ''; var atM = function () { me.x = G.HOME.marshal.x; me.y = G.HOME.marshal.y + 45; me.kx = me.ky = 0; };
  atM(); step({}); atM(); tap('atk'); ok(G.state === 'lobby' && me.askT > 0, 'X przy Marszałku Nosorożcu zaczyna rozmowę'); checkSync();
  atM(); step({}); atM(); tap('atk'); ok(G.state === 'play' && G.wave === G.FAIR_NO && G.land.quest === 'fair', 'drugi X: zaczyna się turniej'); checkSync();
  for (kt = 0; kt < 60; kt++) step({}); tap('opt'); tap('tri'); ok(G.state === 'lobby' && G.CITY === G.HOME && !me.shop && G.nearMarshal(me), 'po turnieju drużyna stoi znowu przy Marszałku'); checkSync();
  // Arena i szranki: rozmowa z Lwem i Bykiem, potem prawdziwa gra na dwóch padach
  ['lion', 'bull'].forEach(function (h) {
    var no = h === 'lion' ? G.DUEL_NO : G.JOUST_NO, at = function () { me.shop = ''; me.x = G.HOME[h].x; me.y = G.HOME[h].y + 45; me.kx = me.ky = 0; };
    ok(G.STAGES[no].talk && !G.stageLinks(no).length && G.STAGES[no].L.quest === (h === 'lion' ? 'duel' : 'joust'), G.STAGES[no].L.name + ': nie ma jej na mapie');
    at(); step({}); at(); tap('atk'); var asked = G.state === 'lobby' && me.askT > 0; at(); step({}); at(); tap('atk');
    ok(asked && G.state === 'play' && G.wave === no, 'pierwszy X przy ' + (h === 'lion' ? 'Lwie' : 'Byku') + ' to rozmowa, drugi zaczyna zabawę'); checkSync();
    for (kt = 0; kt < 300; kt++) step({}); ok(G.state === 'play' && G.waveState === 'fight', 'samotny gracz niczego nie psuje'); checkSync();
    tap('opt'); tap('tri'); ok(G.state === 'lobby' && G.CITY === G.HOME && G.nearHost(me) === h, 'po powrocie drużyna stoi przy tym, kto zaprosił'); checkSync();
  });
  if (part(1)) (function () {
    var keepSeed = seed, S2 = [bot], P, i, q, k, n; seed = 777; for (i = 2; i < 5; i++) S2.push(G.getSource('bot' + i, true));
    function stepN(ins) { G.inputBegin(); S2.forEach(function (s, j) { var b = ins[j] || {}; s.seen = true; s.mx = b.mx || 0; s.my = b.my || 0; s.ax = s.ay = 0; G.BTN_KEYS.forEach(function (z) { s[z] = !!b[z]; }); s.any = s.atk || s.sp || s.dash; }); G.inputEnd(); G.gameStep(DT); }
    function tapN(ins) { stepN(ins); stepN([]); }
    function begin(no, cnt) { G.players.length = 1; for (var j = 1; j < cnt; j++) G.addPlayer('bot' + (j + 1)); G.leaveHomeFor(no); for (j = 0; j < 400 && G.waveState !== 'fight'; j++) stepN([]); P = G.players; q = G.quest; }
    // okno drużyn: 2 na 1
    begin(G.DUEL_NO, 3);
    tapN([{ mx: -1 }, { mx: 1 }, {}]); tapN([{ mx: -1 }, {}, {}]); tapN([{ atk: true }, { atk: true }, { atk: true }]);
    ok(q.ph === 'pick' && q.pick.slice(0, 3).join() === '0,3,2' && q.ready.slice(0, 3).join() === 'true,true,false', 'arena: gałka zmienia drużynę, X potwierdza, a bez drużyny nie można być gotowym');
    tapN([{}, { dash: true }, {}]); tapN([{}, { mx: -1 }, { mx: -1 }]); tapN([{}, { mx: -1 }, {}]); tapN([{}, { atk: true }, { atk: true }]);
    ok(q.pick.slice(0, 3).join() === '0,1,1' && q.ph === 'ready', 'arena: kółko cofa wybór, a dwóch na jednego można zagrać'); checkSync();
    for (i = 0; i < 200 && q.ph !== 'go'; i++) stepN([{ mx: 1, atk: true }, {}, {}]); ok(q.ph === 'go' && Math.abs(P[0].x - 120) < 3, 'arena: przed odliczeniem nikt nie rusza');
    // nikt nie rani kolegi, a rywal traci serca
    P[1].x = 500; P[1].y = 250; P[2].x = 540; P[2].y = 250; P[0].x = 460; P[0].y = 250; P[1].face = 0; P[2].face = Math.PI; P[0].face = 0;
    for (i = 0; i < 40; i++) { stepN([{}, { atk: true }, {}]); P[1].face = 0; } ok(P[2].hp === P[2].maxhp && !G.enemies.length, 'arena: cios nie rani kolegi z drużyny');
    for (i = 0, n = P[1].hp; i < 60 && P[1].hp === n; i++) { P[0].x = P[1].x - 36; P[0].y = P[1].y; P[0].face = 0; stepN([{ atk: true }]); } ok(P[1].hp < n, 'arena: cios rani rywala');
    P[0].x = 200; P[0].y = 300; P[1].x = 400; P[1].y = 300; P[1].kx = P[1].ky = P[0].kx = P[0].ky = 0; P[1].inv = 0; P[2].x = 850; P[2].y = 450; n = P[1].hp = 5; P[0].ammo = 5;
    for (i = 0; i < 90 && P[1].hp === n; i++) { P[0].face = 0; stepN([{ shot: true }]); } ok(P[1].hp < n, 'arena: strzał rani rywala');
    // każda broń i każdy ult działa na areny rywala, a wrogów na planszy dalej nie ma
    var weak = []; G.WEAPONS.forEach(function (w, wi) {
      G.quest.t = 60; P[0].gear.w = wi; G.applyGear(P[0]); P[0].down = P[1].down = false; P[0].hp = 5; P[1].hp = n = 5; P[1].inv = P[0].spCd = P[0].atkCd = P[0].shotCd = P[0].spT = P[0].magT = 0; P[1].spT = 0; G.heroShots.length = 0;
      for (var z = 0; z < 150 && P[1].hp === n; z++) { P[0].x = 200; P[0].y = 300; P[1].x = 236; P[1].y = 300; P[0].face = 0; P[1].kx = P[1].ky = 0; stepN([{ atk: true, sp: z > 60 && z % 2 === 0 }]); }
      if (P[1].hp === n || G.enemies.length) weak.push(wi); });
    ok(!weak.length, 'arena: każda broń rani rywala (' + G.WEAPONS.length + ') ' + weak.join());
    P[0].gear.w = -1; G.applyGear(P[0]); G.addPlayer('bot4'); stepN([]); ok(P.length === 4 && P[3].down && G.duelTeams().length === 2, 'arena: kto dołącza w trakcie, kibicuje'); checkSync(); P.length = 3;
    P[0].hp = 0; P[0].down = true; stepN([]); ok(q.ph === 'end' && q.last === 1 && q.wins[1] === 1 && G.state === 'play', 'arena: rundę wygrywa drużyna, która stoi na nogach'); checkSync();
    for (k = 0; k < 2; k++) { for (i = 0; i < 700 && q.ph !== 'go'; i++) stepN([]); ok(P[0].hp === P[0].maxhp && !P[0].down, 'arena: w nowej rundzie wszyscy są zdrowi'); P[0].hp = 0; P[0].down = true; stepN([]); }
    for (i = 0; i < 400 && (q.ph !== 'over' || q.t > 0); i++) stepN([]); ok(q.ph === 'over' && q.wins[1] === 3, 'arena: trzy wygrane rundy kończą walkę'); checkSync();
    tapN([{ atk: true }]); ok(q.ph === 'pick' && !q.ready[0], 'arena: X zaczyna od nowa od wyboru drużyn'); q.ph = 'over'; q.t = 0; tapN([{ dash: true }]); for (i = 0; i < 400 && G.state === 'play'; i++) stepN([]);
    ok(G.state === 'lobby' && G.players.length === 3 && G.nearHost(P[0]) === 'lion', 'arena: kółko prowadzi z powrotem do Lwa');
    // cztery drużyny naraz
    begin(G.DUEL_NO, 4); q.pick = [0, 1, 3, 4]; q.ready = [true, true, true, true]; stepN([]); for (i = 0; i < 300 && q.ph !== 'go'; i++) stepN([]); ok(G.duelTeams().length === 4 && P.every(function (o, a) { return P.every(function (z, b) { return a === b || G.dist2(o.x, o.y, z.x, z.y) > 200 * 200; }); }), 'arena: cztery drużyny zaczynają daleko od siebie'); checkSync(); tapN([{ opt: true }]); tapN([{ tri: true }]); 
    // bohaterowie komputera: kwadrat dodaje, gałka ustawia, a w walce sami biją się, robią uniki i używają ultów
    begin(G.DUEL_NO, 1); tapN([{ sp: true }]); ok(P.length === 2 && P[1].cpu && q.edit[0] === 1 && q.pick[1] !== 2 && q.ready[1], 'arena: kwadrat dodaje bohatera komputera'); checkSync();
    k = P[1].gear.h; tapN([{ my: 1 }]); ok(P[1].gear.h === (k + 1) % G.HEROES.length && q.msg.indexOf(P[1].hero.name) >= 0, 'arena: gałka w dół zmienia bohatera komputera'); tapN([{ mx: 1 }]); ok(q.pick[1] === 3, 'arena: gałka w bok zmienia jego drużynę'); tapN([{ dash: true }]); ok(P.length === 1 && q.edit[0] === -1, 'arena: kółko go usuwa');
    for (k = 0; k < 4; k++) { tapN([{ sp: true }]); tapN([{ atk: true }]); } ok(P.length === 4 && q.ph === 'pick' && !q.ready[0], 'arena: najwyżej trzech zawodników komputera obok gracza'); stepN([{}, { atk: true }]); stepN([]); ok(P.length === 4 && P.filter(function (o) { return o.cpu; }).length === 2 && G.playerBySrc('bot2'), 'arena: komputer ustępuje miejsca drugiemu graczowi'); checkSync();
    k = G.diff; tapN([{ r2: true }]); ok(G.diff === Math.min(4, k + 1), 'arena: R2 podnosi zręczność komputera'); G.diff = k; tapN([{ opt: true }]); tapN([{ tri: true }]); ok(G.state === 'lobby' && !G.players.some(function (o) { return o.cpu; }), 'arena: po wyjściu bohaterów komputera już nie ma'); checkSync();
    var lazy = [], sum = { dash: 0, sp: 0, shot: 0 }; G.HEROES.forEach(function (H, hi) { // każdy bohater komputera pokonuje kogoś, kto stoi bez ruchu, i walczy z drugim komputerem
      begin(G.DUEL_NO, 1); tapN([{ sp: true }]); G.setHero(P[1], hi); q.edit = [-1, -1, -1, -1]; q.pick[0] = 0; q.pick[1] = 1; q.ready[0] = true; for (i = 0; i < 200 && q.ph !== 'go'; i++) stepN([]); G.diff = 2;
      for (i = 0; i < 60 * 40 && q.ph === 'go'; i++) { stepN([]); var bi = G.duelMinds[1].i; ['dash', 'sp', 'shot'].forEach(function (z) { if (bi[z]) sum[z]++; }); } if (q.last !== 1 || i > 60 * 38) lazy.push(H.short + ' ' + Math.round(i / 60) + ' s'); if (hi % 7 === 0) checkSync(); G.diff = k; tapN([{ opt: true }]); tapN([{ tri: true }]); });
    ok(!lazy.length, 'arena: każdy bohater komputera umie pokonać rywala ' + lazy.join()); 
    begin(G.DUEL_NO, 1); tapN([{ sp: true }]); tapN([{ atk: true }]); tapN([{ sp: true }]); q.edit = [-1, -1, -1, -1]; var stuck = [], T0; G.diff = 2; // strzelcy obchodzą słupy z każdej strony; potem komputer walczy z komputerem
    G.HEROES.forEach(function (H, hi) { G.setHero(P[1], hi); [[300, 200, 190, 90], [300, 200, 190, 200], [660, 400, 800, 400], [300, 400, 300, 500]].forEach(function (C) { q.pick = [0, 1, 2, 2]; G.duelRound(q); q.t = 0; stepN([]); P[0].x = C[2]; P[0].y = C[3]; P[1].x = 2 * C[0] - C[2]; P[1].y = 2 * C[1] - C[3]; for (i = 0; i < 60 * 35 && q.ph === 'go'; i++) stepN([]); if (q.last !== 1) stuck.push(H.short); }); });
    ok(!stuck.length, 'arena: bohater komputera obchodzi słupy ' + stuck.join());
    G.HEROES.forEach(function (H, hi) { G.setHero(P[1], hi); G.setHero(P[2], (hi + 7) % G.HEROES.length); q.pick = [2, 0, 1, 2]; G.duelRound(q); q.t = 0; stepN([]); for (i = 0; i < 60 * 80 && q.ph === 'go'; i++) { stepN([]); [1, 2].forEach(function (z) { ['dash', 'sp', 'shot'].forEach(function (y) { if (G.duelMinds[z].i[y]) sum[y]++; }); }); } }); checkSync(); G.diff = k; tapN([{ opt: true }]); tapN([{ tri: true }]);
    ok(sum.dash > 30 && sum.sp > 30 && sum.shot > 30, 'arena: komputer używa uników, ultów i strzałów ' + JSON.stringify(sum));
    // szranki: gracz, który jedzie w rytmie, celuje i naciąga na czas, zrzuca; kto tylko klika, ledwo jedzie
    function rider(j, o) { // wciska przyciski tak, jak zrobiłby to człowiek
      var c = q.k.filter(function (z) { return z.s === P[j].slot; })[0], b = {}; if (!c || q.ph !== 'go' && q.ph !== 'ready') return b;
      if (o.spam) { b.atk = i % 6 < 3; return b; }
      b.atk = c.ph < 0.12 && c.lb !== c.bn || c.ph > 0.94 && c.lb !== c.bn + 1; b.sp = q.tti < 0.9;
      var tx = c.star[0] + (o.helm ? -c.star[0] : 0), ty = o.helm ? -0.68 : c.star[1]; b.mx = Math.max(-1, Math.min(1, (tx - c.ax) * 9)); b.my = Math.max(-1, Math.min(1, (ty - c.ay) * 9)); return b;
    }
    begin(G.JOUST_NO, 2); var log = [], tJ = 0, last = '';
    for (i = 0; i < 60 * 120 && q.ph !== 'over'; i++) { stepN([rider(0, {}), rider(1, q.pass === 1 ? { helm: true } : { spam: true })]); if (q.ph === 'hit' && last !== 'hit') log.push(q.k.map(function (c) { return c.res + '+' + c.got + ' ' + c.sp.toFixed(2); })); if (q.ph === 'go' && last !== 'go') tJ = i; last = q.ph; if (i % 97 === 0) checkSync(); }
    ok(log.length === 3 && log.every(function (r) { return /^off\+[34]/.test(r[0]); }), 'szranki: szybki, celny i naciągnięty na czas zrzuca rywala: ' + log.join(' | '));
    ok(/^helm\+[23]/.test(log[1][1]) && Number(log[0][1].split(' ')[1]) < 0.4 && Number(log[2][1].split(' ')[1]) < 0.4, 'szranki: hełm daje 2 punkty, a samo szybkie klikanie nie rozpędza konia');
    ok(q.pts[0] >= 9 && G.joustBest(q).join() === '0', 'szranki: punkty się sumują (' + q.pts.slice(0, 2).join(':') + ')'); 
    ok(G.joustZone(0, 0, [0, 0]) === 'star' && G.joustZone(0, -0.68, [0, 0]) === 'helm' && G.joustZone(-0.35, -0.2, [0.1, 0.1]) === 'shield' && G.joustZone(0.8, 0, [0, 0]) === 'miss', 'szranki: środek tarczy, hełm, tarcza i pudło');
    for (i = 0; i < 90; i++) stepN([]); tapN([{ dash: true }]); for (i = 0; i < 400 && G.state === 'play'; i++) stepN([]); ok(G.state === 'lobby' && G.nearHost(P[0]) === 'bull', 'szranki: kółko prowadzi z powrotem do Byka');
    begin(G.JOUST_NO, 1); for (i = 0; i < 60 * 120 && q.ph !== 'over'; i++) stepN([rider(0, {})]); ok(q.ph === 'over' && q.who.join() === '0,4', 'szranki: samotny gracz walczy z Bykiem (' + q.pts[0] + ':' + q.pts[4] + ')'); tapN([{ opt: true }]); tapN([{ tri: true }]);
    begin(G.JOUST_NO, 4); for (i = 0; i < 20; i++) stepN([]); ok(q.pairs.length === 6 && q.passes === 2, 'szranki: czterech graczy, każdy z każdym'); q.n = 5; q.pass = 1; for (i = 0; i < 60 * 40 && q.ph !== 'over'; i++) stepN([]); ok(q.ph === 'over', 'szranki: turniej dobiega końca, nawet gdy nikt nic nie robi'); tapN([{ opt: true }]); tapN([{ tri: true }]);
    S2.slice(1).forEach(function (s) { s.connected = false; }); G.players.length = 1; if (G.state !== 'lobby') G.goHome(); seed = keepSeed; for (i = 0; i < 5; i++) step({});
  })();
  me.shop = 'hero'; me.x = G.roomOf(G.CITY, 'hero').door; me.y = G.roomOf(G.CITY, 'hero').y1 - 40;
  for (kt = 0; kt < 60; kt++) step({});
  ok(leave() && Math.abs(me.x - G.CITY.shops[0].x) < 60, 'wyjście przejściem na dole prowadzi przed karczmę');
  // budynki stoją na planszy: wnętrze mieści się w ścianach, a każdy bohater, także największy, przejdzie przez drzwi
  ok(G.CITY.shops.every(function (S) { var R0 = G.roomOf(G.CITY, S.id); return R0.x0 > S.x - S.w / 2 && R0.x1 < S.x + S.w / 2 && R0.y0 > S.y - S.h && R0.y1 < S.y && S.y - S.h > 0 && R0.items.every(function (q) { return q.x > R0.x0 && q.x < R0.x1 && q.y > R0.y0 && q.y < R0.y1; }); }) && G.HEROES.every(function (h) { return h.r < G.ROOM_DOOR; }), 'wnętrza mieszczą się w swoich budynkach na planszy');
  
  shop('wpn'); ok([0, 4, 12].every(function (w) { return take('wpn', w) && me.hero.wpn === w; }) && me.hero.main === 'xbow' && items().length === 4, 'kuźnia w Podgrodziu: miecz i tarcza, sztylety, kusza i skrzynia');
  ok(take('own', 0) && me.hero.wpn === 1 && me.gear.w === -1, 'ze skrzyni bierze się własną broń'); ok(take('wpn', 0) && me.hero.shield && me.heroIdx === 1, 'miecz i tarcza dla Leona'); leave();
  shop('rng'); ok(G.HEROES.slice(0, G.RANGED_SHOP).every(function (h, k) { return k === G.FIRE_RNG ? !items().some(function (q) { return q.k === 'rng' && q.v === k; }) : take('rng', k) && me.hero.rng === k; }) && take('own', 0) && me.gear.s === -1, 'łuczarz: każdą broń da się wziąć, a ze skrzyni własną'); take('rng', 0); ok(me.hero.shot.kind === 'bolt', 'kusza od łuczarza'); leave();
  shop('mag'); ok(take('wpn', 16) && me.hero.main === 'wand' && me.hero.elem === 'earth' && me.hero.shot.kind === 'stoneball', 'w kościele w Podgrodziu jest różdżka ziemi'); checkSync(); leave();
  shop('wpn'); take('wpn', 4); leave();
  shop('fit'); ok(take('fit', 0) && take('fit', 2) && G.COLORS.every(function (c, k) { return take('col', k) && me.col === c; }), 'krawiec: stroje i wszystkie kolory'); take('col', 1);
  var pal = G.addPlayer('kolega'), pc = pal.gear.c; G.takeItem(me, items().filter(function (q) { return q.k === 'col' && q.v === pc; })[0]); ok(pc !== 1 && me.gear.c === 1, 'zajętego koloru nie da się wziąć'); G.players.length = 1; leave();
  shop('hero'); take('hero', 2); tap('opt'); ok(me.shop === 'hero' && G.state === 'pause', 'OPTIONS w budynku włącza pauzę'); tap('opt'); ok(me.shop === 'hero' && G.state === 'lobby' && leave(), 'po pauzie bohater stoi dalej w karczmie i może wyjść'); ok(me.heroIdx === 2 && me.hero.wpn === 4 && me.fit === 2, 'wybrana broń i strój zostają po zmianie postaci');
  guest.loadGear(saved); guest.loadGear('{"m0":{"h":99}}'); guest.loadGear('x');
  ok(JSON.stringify(guest.gearBook.m0) === JSON.stringify(me.gear), 'wyposażenie zapisuje się i wczytuje: ' + saved);
  guest.gearBook = {};
  var two = G.addPlayer('drugi'); ok(two.col !== me.col, 'dwoje graczy ma różne kolory'); G.players.length = 1;
  tap('opt'); ok(G.state === 'pause', 'pauza w Jeleniowie'); tap('tri'); ok(G.players.length === 1, 'ostatni gracz nie może odejść'); tap('atk'); ok(G.state === 'lobby', 'powrót z pauzy do Jeleniowa');
  var said = {}, stuck = 0, inHouse = 0, path = G.folk.map(function (f) { return { x: f.x, y: f.y, d: 0 }; });
  me.x = G.CITY.spawn.x; me.y = G.CITY.cy;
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
  var gx = G.CITY.gate.x - 66, gy = G.CITY.gate.y; me.x = gx; me.y = gy; two.x = gx - 500; two.y = gy; wait0(200); ok(G.state === 'lobby' && G.gateT === 0, 'brama czeka na wszystkich');
  two.x = gx - 10; two.y = gy - 40; wait0(150); ok(G.state === 'play' && G.players.length === 2, 'gdy wszyscy stoją przy bramie, drużyna wyrusza');
  G.inputEnd = oldEnd; G.players.length = 1; G.goHome(); me.x = gx; me.y = gy; wait0(110);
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
    if (prev[n] === undefined) throw new Error('nie ma drogi do ' + n);
    for (c = n; c !== G.travelFrom; c = prev[c]) path.unshift(c);
    path.forEach(function (m) {
      var from = G.travelFrom, d = DIRS.filter(function (v) { return G.mapNeighbor(from, v[0], v[1]) === m; })[0];
      if (!d) throw new Error('nie da się przejść po mapie ' + from + ' -> ' + m);
      for (var k = 0; k < 1200 && G.travelFrom !== m; k++) step({ mx: d[0], my: d[1] });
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
    if (G.STAGES[n].L.home || G.STAGES[n].L.quest || G.STAGES[n].off) continue; // miasta i przygody, osobne testy niżej; off: nie ma ich na mapie
    if (PART && PART !== LAND_PARTS[landK++ % 4]) continue;
    if (G.state === 'gameover') { wait(80); tap('atk'); wait(60); }
    var vilg = !!G.STAGES[n].L.settle, siege = n === G.SIEGE_NO, legs = G.gladesOf(n), legSeen = [];
    if (n === 36) { G.done.uldahar = 0; delete G.done.podziemia; } // Podziemia Uldahar: X zaczyna je, gdy kryształy są już zebrane
    if (n === G.PORT_NO) delete G.done.port; // Cezarea: X zaczyna walkę w porcie, dopóki go nie obroniono
    var gk = G.gateOf(n) && G.STAGES[G.gateOf(n)].key, gv = G.done[gk]; if (gk) G.done[gk] = 4; // lokacje i wioski czekają na pokonanie krainy
    walkTo(G.atOf(n)); if (vilg || siege) { G.raids = []; G.startRaid(G.atOf(n)); } // wioski: tylko w czasie najazdu
    var d0 = G.diff, d1 = vilg || siege ? 0 : d0; // pierwszy najazd jest bardzo łatwy bez względu na wybraną trudność
    tap('r2'); if (G.diff !== d0 + 1) ok(false, 'trudność na mapie'); tap('l2');
    tap('atk'); wait(60);
    if (G.wave !== n || G.waveState === 'travel') { ok(false, 'wejście do krainy ' + n); break; }
    tap('r2'); if (G.diff !== d1) ok(false, 'trudność w trakcie krainy ' + n);
    if (G.stagePart !== (vilg ? -1 : legs ? 1 : 0)) ok(false, 'pierwsza część krainy ' + n);
    visited[G.STAGES[G.wave].key] = 1;
    var t = 0, outcome = 'limit czasu';
    while (t < (legs ? 160 : 90)) {
      godMode();
      if (G.stagePart > 0 && legSeen.indexOf(G.stagePart) < 0) legSeen.push(G.stagePart);
      if (G.gladeOut) { G.players[0].x = G.gladeExit().x - 30; G.players[0].y = G.gladeExit().y; }
      if (G.land.night && frameNo % 90 === 0) { var bd = G.town.gangs.filter(function (g) { return g.live; })[0]; if (bd) { G.players[0].x = bd.x; G.players[0].y = bd.y; } }
      var ph = Math.floor(t * 2) % 8;
      step({ mx: DIRS[ph][0], my: DIRS[ph][1], atk: true, shot: frameNo % 45 === 0, dash: frameNo % 80 === 0, sp: frameNo % 200 === 0 });
      t += DT;
      if (frameNo % 300 === 0) checkSync();
      var every = legs || vilg ? 2 : 6; if (G.waveState === 'fight' && Math.floor(t / every) !== Math.floor((t - DT) / every)) killAll();
      if (G.state === 'gameover') { outcome = 'koniec gry'; break; }
      if (G.waveState === 'travel') { outcome = 'kraina ukończona'; break; }
    }
    if (G.land !== (vilg ? G.NIGHT_LANDS[G.STAGES[n].L.settle] : G.STAGES[n].L)) throw new Error('zła kraina ' + n);
    if (legSeen.length !== legs) ok(false, 'polany w krainie ' + n + ': ' + legSeen.join());
    if (vilg && (outcome !== 'kraina ukończona' || G.raidOn(n) || G.raidLevel(n) !== 1 || G.diff !== d0)) ok(false, 'nocny najazd ' + n);
    if ((outcome === 'kraina ukończona') !== (G.done[G.STAGES[n].key] === d1)) ok(false, 'zapis ukończenia krainy ' + n);
    results.push(n + ': ' + G.land.name + ' — ' + outcome + ' (' + Math.round(t) + ' s)');
    if (outcome === 'limit czasu') { tap('opt'); tap('tri'); if (G.waveState !== 'travel') ok(false, 'wyjście z krainy na mapę'); }
    wait(60); if (gk) { if (gv === undefined) delete G.done[gk]; else G.done[gk] = gv; }
  }
  console.log('      ' + results.join('\n      '));
  if (LAND_PARTS.indexOf(PART) >= 0) { ok(results.length === Math.floor((landK + 3 - LAND_PARTS.indexOf(PART)) / 4) && landK === N - 21, 'przejrzane krainy: ' + results.length + ' z ' + landK); koniec(); }
  poczatek: {
  if (!part(3, 7)) break poczatek;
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
  [6, 9, 11, 12, 15, 19, 26, 28, 36, 48, 49, 62, 63, 77].forEach(function (b) {
    G.enterStage(b); G.beginStage(); G.spawnQueue = [G.bossTypeFor(b)]; G.waveState = 'fight';
    var calls = 0, last = G.bossT;
    for (var k = 0; k < 60 * 25; k++) { G.players[0].hp = 5; G.players[0].down = false; G.enemies = G.enemies.filter(function (e) { return G.isBossType(e.type); }); step({}); if (G.bossT > last + 5) calls++; last = G.bossT; }
    if (calls < 1 || calls > 2) bossBad++;
    console.log("      posiłki w 25 s: " + G.bossTypeFor(b) + " " + calls);
  });
  ok(!bossBad, 'posiłki przychodzą do każdego bossa');
  G.enemies = []; G.spawnQueue = []; G.marks = []; G.bossT = 0; G.updateBossSoldiers(1); ok(!G.spawnQueue.length, 'bez bossa nie ma posiłków');
  // Podgrodzie na mapie: X wraca do miasta
  G.state = 'play'; G.goToMap(1); wait(60); ok(G.travelLand() === 1 && G.mapNeighbor(73, 0, -1) === 30 && G.mapNeighbor(73, 0, 1) === 44 && G.mapNeighbor(73, 1, 0) === 2 && G.mapNeighbor(G.HOME_NO, 1, 0) === 73 && G.landDef(73).name === 'Wielkie Mysiary' && G.landDef(44).name === 'Chomiczówka' && G.STAGES[1].lvl === 1 && G.STAGES[2].lvl === 4, 'mapa: Podgrodzie w środku, na prawo Wielkie Mysiary, z nich w górę Króliczówka, w dół Chomiczówka');
  // krainy i lokacje: teren dookoła lokacji należy do krainy, a jej misja zaczyna się tylko przy zabudowaniach
  var inn = [[1, '21,29,30,44,58,73,82'], [16, '20,57,91'], [13, '47,49'], [14, '15,48'], [74, '31,41'], [51, '22,59,77'], [53, '32,54'], [55, '19,40,56,75'], [7, '9'], [8, '42,60'], [33, '18,34'], [3, '4,5,38'], [10, '11,12,37,78'], [85, '86,87'], [79, '80'], [27, '28,68'], [17, '69'], [70, '71'], [61, '62,63'], [50, '35,36'], [52, '76'], [64, '2,65,88,89,90'], [66, '25,26,39'], [67, '6']].filter(function (q) {
    return G.isPlace(q[0]) || G.placesIn(q[0]).join() !== q[1] || !G.placesIn(q[0]).every(function (m) { if (G.offMap(m)) return true; var s = G.STAGES[m], a, bad = 0; for (a = 0; a < 6.2; a += 0.2) if (G.isPlace(G.regionAt(s.x + Math.cos(a) * (G.TOWN_R + 2), s.y + Math.sin(a) * (G.TOWN_R + 2)))) bad++; return G.regionAt(s.x, s.y) === m && G.rootOf(m) === q[0] && bad < 9; });
  });
  ok(!inn.length && G.regionAt(100, 40) === 1 && G.landDef(17).name === 'Góry Borsucze' && G.landDef(20).name === 'Królewski Zamek' && G.landDef(7).maples, 'mapa: lokacje leżą w swoich krainach ' + inn.map(function (q) { return q[0]; }));
  ok(G.stageLinks(20).join() === '21' && G.stageLinks(21).sort().join() === '20,29' && G.stageLinks(52).indexOf(29) >= 0 && G.dist2(0, 0, G.STAGES[21].x, G.STAGES[21].y) < 100 * 100, 'mapa: Podgrodzie, Jeleniowo i Królewski Zamek to jedna ślepa uliczka');
  var tutOld = G.done.laki; delete G.done.laki; G.enterStage(1); G.beginStage(); var tut1 = !!G.tut; G.done.laki = 2; G.enterStage(1); G.beginStage(); ok(tut1 && !G.tut, 'szkolenie na Królewskich Łąkach jest tylko za pierwszym razem');
  G.tut = null; if (tutOld === undefined) delete G.done.laki; else G.done.laki = tutOld; G.goToMap(1); wait(60);
  ok(G.stageLinks(7).sort().join() === '58,68,9' && G.mapNeighbor(7, 1, 0) === 9 && !G.stageLinks(24).length && G.mapNeighbor(58, 1, 1) === 7 && G.stageLinks(68).sort().join() === '27,60,61,7' && G.stageLinks(27).sort().join() === '10,28,68' && G.stageLinks(10).sort().join() === '11,12,27,37' && G.stageLinks(37).sort().join() === '10,78,85' && G.stageLinks(85).sort().join() === '37,86,87' && G.mapNeighbor(60, 1, 0) === 68 && G.mapNeighbor(68, 0, -1) === 7 && G.regionAt(-120, 160) === 7 && G.regionAt(-900, 60) === 33 && G.regionAt(-870, 60) === 33 && G.regionAt(-795, 20) === 55 && G.mapNeighbor(23, 0, -1) === 39 && G.mapNeighbor(39, 1, -1) === 25 && G.mapNeighbor(27, -1, 0) === 28 && G.mapNeighbor(68, 0, 1) === 27 && G.mapNeighbor(27, 1, 1) === 10 && G.mapNeighbor(10, 1, 0) === 11 && G.mapNeighbor(10, 1, 1) === 12 && G.mapNeighbor(37, -1, 0) === 85 && G.mapNeighbor(85, 0, 1) === 86 && G.mapNeighbor(85, 0, -1) === 87 && G.mapNeighbor(68, 1, 0) === 61 && G.mapNeighbor(2, 0, -1) === 65 && G.stageLinks(7).indexOf(60) < 0 && G.mapNeighbor(42, -1, 1) === 70 && G.mapNeighbor(70, -1, 0) === 71 && G.mapNeighbor(71, 0, -1) === 56 && G.stageLinks(56).sort().join() === '18,54,71,75,80' && G.mapNeighbor(60, -1, 0) === 42 && G.mapNeighbor(16, 1, 1) === 57 && G.mapNeighbor(G.HOME_NO, -1, 1) === 58 && G.mapNeighbor(58, -1, 0) === 57 && G.mapNeighbor(57, 0, 1) === 60 && G.mapNeighbor(57, -1, -1) === 16 && G.mapNeighbor(59, 1, 0) === 47 && G.mapNeighbor(59, -1, 0) === 22 && G.stageLinks(16).sort().join() === '31,57' && G.stageLinks(75).sort().join() === '40,56,69' && G.landDef(75).name === 'Grabno' && G.stageLinks(35).join() === '50' && G.mapNeighbor(52, 0, -1) === 76 && G.stageLinks(76).join() === '52' && G.landDef(30).name === 'Króliczówka', 'mapa: sawanny pod Hienowym Lasem, dolina na lewo, Jagódkowo łączy się z bagnami, Uldahar w Starym Lesie, Jezioro Szczupaka nad Jeleniowym Lasem');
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
  if (part(7)) Object.keys(BOTS).forEach(function (k) { seed = 4242; // przygody nie zależą od losowania we wcześniejszych testach
    var r = play(k, 260, BOTS[k], true); ok(typeof r === 'number', 'przygoda ' + G.landDef(questNo(k)).name + ': bot przechodzi (' + r + (typeof r === 'number' ? ' s)' : ')')); if (G.state === 'gameover') { wait(80); tap('atk'); wait(60); }
    var z = play(k, 400, function () { return k === 'giant' ? { mx: G.players[0].x < 300 || frameNo % 60 < 30 ? 1 : -1, my: 0, dash: pulse() } : {}; }, k !== 'egg'); ok(/^przegrana: ./.test(z), '   a gdy nikt się nie stara: ' + z); if (G.state === 'gameover') { wait(80); tap('atk'); wait(60); }
  });
  if (PART === 7) koniec();
  G.done = {}; G.goHome(); ok(!G.folk.some(function (f) { return f.k === 12; }), 'bez Smoczego Jaja nie ma smoczka w Podgrodziu'); G.done.jajo = 0; G.goHome(); wait(600); ok(G.folk.filter(function (f) { return f.k === 12; }).length === 1, 'po Smoczym Jaju smoczek mieszka w Podgrodziu');
  G.DEBUG = true; G.done = {}; ok(!G.townMissing(37).length, 'wersja lokalna: miasteczka otwarte'); G.DEBUG = false; ok(G.townMissing(37).length === 3, 'na stronie: miasteczka zamknięte'); G.diff = oldDf;
  G.startGame(); ok(G.travelT >= 0.5, 'wejście na mapę zaczyna się od ciemnego ekranu, bez Królewskiej Łąki'); wait(60);
  // Doświadczenie: punkty raz za każdy poziom trudności, co 40 punktów wyższy poziom drużyny; miasteczka otwierają się po swoich krainach
  var oldDiff = G.diff, win = function (n, d) { G.wave = n; G.diff = d; return G.markDone(); };
  G.done = {}; var e1 = win(1, 1), x1 = G.teamXp(), e2 = win(1, 2), x2 = G.teamXp(), e3 = win(1, 0) + win(1, 2), x3 = G.teamXp();
  ok(/^\+2 dośw/.test(e1) && x1 === 2 && /^\+1 dośw/.test(e2) && x2 === 3 && e3 === '' && x3 === 3, 'doświadczenie: łatwy 2, potem normalny tylko +1, ten sam drugi raz nic');
  var hb = G.players[0].maxhp; [2, 3, 4, 6, 7, 8, 10].forEach(function (n) { win(n, 4); }); var e4 = win(5, 1); // 3 + 35 + 2 = 40
  ok(G.teamXp() === 40 && G.teamLevel() === 1 && /POZIOM 1/.test(e4) && hb === 5 && G.players[0].maxhp === 6 && Math.abs(G.heroPower() - 1.03) < 1e-9, 'za 40 punktów poziom 1: +1 serce i mocniejsze ciosy (' + e4 + ')');
  for (i = 1; i <= N; i++) G.done[G.STAGES[i].key] = 4; ok(G.teamXp() === (N - 12) * 5 && G.teamLevel() === 9 && G.heroMaxHp() === 8, 'wszystko na bardzo trudnym: poziom ' + G.teamLevel() + ', serc ' + G.heroMaxHp());
  var lockBad = [[37, [10, 11, 12]], [38, [2, 3, 5, 6]], [39, [23, 25, 26, 66]], [40, [8, 9, 17, 18, 19]], [54, [32, 53]], [56, [19, 55]], [71, [9, 70]]].filter(function (T) {
    G.done = {}; G.state = 'play'; G.goToMap(T[0]); wait(60); if (G.townMissing(T[0]).join() !== T[1].join()) return true;
    if (T[0] === 54) G.done.port = 0; // walka w porcie: osobny test niżej
    for (var k = 0; k < T[1].length; k++) { if (T[1][k] === 32) continue; tap('atk'); wait(3); if (G.state !== 'play') return true; G.done[G.STAGES[T[1][k]].key] = 0; }
    tap('atk'); wait(3); return G.state !== 'lobby' || !!G.startGame();
  });
  // Cezarea: najpierw walka w porcie, potem miasto (gdy ukończone jest Książęce Wybrzeże), a po najeździe znowu port
  G.done = {}; G.raids = []; G.state = 'play'; G.goToMap(54, true); wait(60); tap('atk'); wait(60); var cz = G.waveState; G.done.ksiazece = 4; tap('atk'); wait(60); cz += ' ' + [G.wave, G.landNo].join();
  G.leaveStage(); wait(60); cz += ' ' + G.travelLand(); G.done.port = 1; delete G.done.ksiazece; tap('atk'); wait(3); cz += ' ' + G.state; G.done.ksiazece = 4; tap('atk'); wait(3); cz += ' ' + G.state;
  G.startGame(); G.done.raid_cezarea = 3; G.startRaid(54); G.goToMap(54, true); wait(60); G.diff = 1; tap('atk'); wait(60); cz += ' ' + [G.wave, G.diff].join(); G.leaveStage(); cz += ' ' + G.diff; G.raids = [];
  ok(cz === 'travel 32,32 54 play lobby 32,3 1', 'Cezarea: najpierw Książęce Wybrzeże, walka w porcie, zamek na bramie, miasto i najazd na port (' + cz + ')');
  // zapis poziomów najazdów
  G.done = {}; G.loadDone('{"laki":2,"raid_swiniary":4,"raid_szpakowo":7,"raid_nic":1}'); ok(JSON.stringify(G.done) === '{"laki":2,"raid_swiniary":4}', 'zapis: poziomy najazdów wczytują się, a złe dane nie'); G.done = {};
  ok(!lockBad.length && !G.townMissing(G.HOME_NO).length, 'miasteczka są zamknięte, dopóki nie przejdzie się okolicy ' + lockBad.map(function (T) { return T[0]; }));
  G.diff = oldDiff; G.done = {}; for (i = 1; i <= N; i++) G.done[G.STAGES[i].key] = 2; // dalej wszystkie miasteczka są otwarte
  G.goHome(); G.startGame(); wait(60);
  // Miasteczka: wejście z mapy, każdy sklep i jego towar, mieszkańcy, brama prowadzi z powrotem na mapę w to samo miejsce
  var towns = [[37, 'Castelvetrano', '7,9,1,3,21,22', 'fire', '3,4'], [38, 'Lisia Huta', '6,10,8,11', 'wind', '1,9'], [39, 'Wioska Barbarzyńców', '17,2,5,23', 'water', '5,6'], [40, 'Kretowisko', '18,19,20', 'earth', '7,8'], [47, 'Kumaki', '24,3,9,22', 'water', '40,26,39,28'], [54, 'Cezarea', '1,2,9,21', 'water', '10,29,30'], [56, 'Golcówka', '24,20,6,5', 'earth', '1,31,32'], [71, 'Biała Przystań', '1,3,22,24', 'wind', '11,29'], [65, 'Skalne Gniazdo', '7,2,9,11', 'wind', '0,8,10']];
  ok(G.mapNeighbor(10, 0, 1) === 37 && G.mapNeighbor(2, 1, 0) === 38 && G.mapNeighbor(38, 1, 0) === 4 && G.mapNeighbor(4, 1, 0) === 5 && G.mapNeighbor(5, 1, 0) === 6 && !G.stageLinks(43).length && !G.stageLinks(46).length && G.mapNeighbor(25, 0, -1) === 26 && G.mapNeighbor(40, -1, 0) === 19 && G.mapNeighbor(40, 0, 1) === 75 && G.mapNeighbor(40, 0, -1) === 54 && G.stageLinks(40).sort().join() === '19,31,54,75' && G.mapNeighbor(56, -1, -1) === 18 && G.mapNeighbor(56, 0, -1) === 54 && G.stageCount() === N - 16 && G.stageLinks(47).sort().join() === '13,30,52,59' && G.stageLinks(48).sort().join() === '13,15' && !G.stageLinks(14).length && G.stageLinks(50).sort().join() === '13,35' && G.STAGES[15].d === 3 && G.mapNeighbor(13, -1, 0) === 49 && G.rootOf(49) === 13 && G.stageLinks(49).join() === '13' && G.mapNeighbor(13, 0, -1) === 50 && G.mapNeighbor(50, 0, -1) === 35 && G.STAGES[35].d === 3 && G.mapNeighbor(59, 0, -1) === 51 && G.mapNeighbor(51, 0, -1) === 23 && G.STAGES[23].d === 3 && G.mapNeighbor(22, -1, 0) === 53 && G.mapNeighbor(53, -1, 0) === 54 && G.mapNeighbor(54, 0, 1) === 56 && G.offMap(32), 'mapa: miasteczka pod Oazą, w Zagórskim Lesie, za Jeziorem, w Kretonii i na Książęcym Wybrzeżu');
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
  // Wioska: hiena łapie królika i wynosi go za planszę; uderzona wypuszcza
  var vh = G.players[0], goVil = function () { G.enterStage(30); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = ['blue']; vh.hp = 5; vh.down = false; vh.x = 90; vh.y = 1050; };
  seed = 777; // własne ziarno
  goVil(); var hg = G.makeEnemy('blue', 500, 160); hg.spawnT = 0; hg.hp = hg.maxhp = 9; G.enemies = [hg];
  for (i = 0; i < 1500 && !hg.carry; i++) { G.spawnTimer = 9; vh.hp = 5; step({}); if (i % 100 === 0) checkSync(); }
  var hid = hg.carry, grabbed = !!hid; hg.x = 640; hg.y = 660; for (i = 0; i < 20; i++) { G.spawnTimer = 9; step({}); } checkSync();
  G.damageEnemy(hg, 1, hg.x + 9, hg.y, 0, vh); step({}); var freed = !hg.carry && G.hamsterBy(hid) && !G.hamsterBy(hid).by && G.hamlet.folk.length === 10;
  for (i = 0; i < 6000 && G.hamlet.lost < 1; i++) { G.spawnTimer = 9; vh.hp = 5; step({}); }
  ok(grabbed && freed && G.hamlet.lost === 1 && G.hamlet.folk.length === 9 && !G.enemies.length, 'Wioska: hiena łapie królika, uderzona go wypuszcza, a nieprzeszkadzana wywleka poza planszę');
  goVil(); G.enemies = []; for (i = 0; i < 12; i++) { hg = G.makeEnemy('grey', 300 + i * 40, 130 + (i % 3) * 120); hg.spawnT = 0; G.enemies.push(hg); }
  for (i = 0; i < 3600 && G.state === 'play'; i++) { G.spawnTimer = 9; vh.inv = 1; step({}); }
  ok(G.state === 'gameover' && G.villageLost && G.hamlet.lost === 5, 'Wioska: po porwaniu połowy królików koniec gry (' + [G.state, G.hamlet.lost, i, G.enemies.length] + ')'); wait(80); G.state = 'play';
  goVil(); G.spawnQueue = []; G.enemies = []; step({}); ok(G.waveState === 'clear' && G.done.wioska !== undefined, 'Wioska: bez porywaczy jest uratowana');
  // Małe wioski: bez najazdu spokojne odwiedziny, w czasie najazdu obrona mieszkańców
  var vill = [22, 30, 44, 57, 58, 59, 60, 68, 69, 73, 75, 78, 80], vBad = [];
  G.raids = []; if (part(8)) vill.forEach(function (n) { // drogi jak na mapie, domy i pola na planszy, wszędzie da się dojść
    G.enterStage(n); var V = G.townMap(G.land), s = G.STAGES[n];
    if (V.exits.map(function (e) { return e.n; }).sort().join() !== G.stageLinks(n).sort().join()) vBad.push('drogi ' + n);
    V.exits.forEach(function (e) { if (!!e.sea !== G.seaLink(n, e.n)) vBad.push('pomost ' + n + ' do ' + e.n); if (e.sea) return; var p = G.roadPoint(n, e.n, G.TOWN_R + 8); if (Math.abs(G.angDiff(Math.atan2(p.y - s.y, p.x - s.x), Math.atan2(e.y - V.cy, e.x - V.cx))) > 0.01) vBad.push('kierunek ' + n + ' do ' + e.n); });
    var seen = {}, Q = [[V.cx, V.cy + 50], [V.cx, V.cy - 50]], q, k; for (; Q.length; ) { q = Q.pop(); k = Math.round(q[0] / 12) + ',' + Math.round(q[1] / 12); if (seen[k] || q[0] < 60 || q[0] > V.w - 60 || q[1] < 100 || q[1] > V.h - 50 || G.blockedAt(q[0], q[1], 18)) continue; seen[k] = 1; Q.push([q[0] + 12, q[1]], [q[0] - 12, q[1]], [q[0], q[1] + 12], [q[0], q[1] - 12]); }
    var at = function (x, y) { return Object.keys(seen).some(function (z) { z = z.split(','); return G.dist2(z[0] * 12, z[1] * 12, x, y) < 45 * 45; }); };
    V.exits.forEach(function (e) { if (!at(e.x - Math.cos(e.a) * 30, e.y - Math.sin(e.a) * 30)) vBad.push('dojście do drogi ' + n + ' ' + e.n); }); V.houses.forEach(function (h) { if (!at(h[0], h[1] + 45)) vBad.push('dojście do domu ' + n); });
  });
  if (part(8)) vill.forEach(function (n) {
    G.done = {}; G.raids = []; if (G.STAGES[n].first) { if (!G.raided(n)) vBad.push('pierwszy raz ' + n); G.done[G.STAGES[n].key] = 2; } G.enterStage(n); G.beginStage(); for (i = 0; i < 300; i++) step({}); if (!G.visiting() || G.enemies.length || G.waveState !== 'fight' || !G.STAGES[n].first && G.done[G.STAGES[n].key] !== undefined) vBad.push('spokój ' + n);
    G.townMap(G.land).exits.forEach(function (e) { // każdą drogą wychodzi się z wioski na tę samą drogę na mapie
      G.enterStage(n); G.beginStage(); vh.x = e.x - Math.cos(e.a) * 110; vh.y = e.y - Math.sin(e.a) * 110; step({});
      for (i = 0; i < 200 && G.waveState !== 'travel'; i++) step({ mx: Math.cos(e.a), my: Math.sin(e.a) }); if (G.waveState !== 'travel' || G.travelFrom !== n || G.travelSel !== e.n) vBad.push('wyjście ' + n + ' do ' + e.n); checkSync();
    });
    G.startRaid(n); G.enterStage(n); G.beginStage(); checkSync(); if (G.visiting() || G.hamlet || !G.town || !G.land.dark || G.diff !== 0) vBad.push('najazd ' + n);
    G.navFlood(); G.town.gangs.forEach(function (g) { if (!(G.NAV.dist[Math.floor(g.y / 20) * G.NAV.cols + Math.floor(g.x / 20)] > 0)) vBad.push('dojście do bandy ' + n + ': ' + g.x + ',' + g.y); }); if (G.town.gangs.length < 6 || G.town.gangs.some(function (g) { return !g.q.length; })) vBad.push('bandy ' + n + ': ' + G.town.gangs.length);
    G.raids[0].t = 0.5; for (i = 0; i < 90; i++) step({}); if (!G.raidOn(n)) vBad.push('broniona wioska czeka ' + n);
    G.waveState = 'fight'; G.spawnQueue = []; G.enemies = []; G.marks = []; G.town.gangs.forEach(function (g) { g.out = true; g.q = []; }); step({}); if (G.raidLevel(n) !== 1) vBad.push('poziom ' + n); if (G.waveState !== 'clear' || G.raidOn(n) || G.done[G.STAGES[n].key] === undefined) vBad.push('koniec ' + n);
  });
  ok(!vBad.length, 'wioski: odwiedziny, wyjście, najazd i jego koniec ' + vBad.join(', ')); if (PART === 8) koniec();
  // kolejne najazdy są coraz trudniejsze, aż do bardzo trudnego; wybrana trudność wraca na mapie
  G.done.laki = 4; G.diff = 2; G.raids = []; var lvs = []; for (k9 = 0; k9 < 6; k9++) { G.startRaid(58); G.enterStage(58); G.beginStage(); lvs.push(G.diff); G.waveState = 'fight'; G.town.gangs.forEach(function (g) { g.out = true; g.q = []; }); G.enemies = []; step({}); G.goToMap(58); if (G.diff !== 2) lvs.push('!'); }
  ok(lvs.join() === '0,1,2,3,4,4', 'najazdy: każdy następny trudniejszy (' + lvs.join() + ')');
  // polany: z każdej da się wyjść drogą po prawej, a przeszkody jej nie zagradzają
  var gBad = []; for (var gn = 1; gn <= N; gn++) for (var gp = 1; gp <= G.gladesOf(gn); gp++) {
    G.enterStage(gn, gp); checkSync(); var sn = {}, SQ = [[vh.x, vh.y]], sq, sk, E9 = G.gladeExit(), got9 = false;
    for (; SQ.length && !got9; ) { sq = SQ.pop(); sk = Math.round(sq[0] / 10) + ',' + Math.round(sq[1] / 10); if (sn[sk] || sq[0] < G.ARENA.x0 + 14 || sq[0] > G.ARENA.x1 - 14 || sq[1] < G.ARENA.y0 + 14 || sq[1] > G.ARENA.y1 - 14 || G.blockedAt(sq[0], sq[1], 16)) continue; sn[sk] = 1; if (G.dist2(sq[0], sq[1], E9.x, E9.y) < 60 * 60) got9 = true; SQ.push([sq[0] - 10, sq[1]], [sq[0], sq[1] + 10], [sq[0], sq[1] - 10], [sq[0] + 10, sq[1]]); }
    if (!got9) gBad.push(gn + '/' + gp); if (guest.landNow(gn) !== guest.land || guest.buildLand(gn).obstacles.length !== G.obstacles.length) gBad.push('gość ' + gn + '/' + gp);
  }
  ok(!gBad.length, 'polany: wszędzie da się dojść do wyjścia, a gość widzi tę samą polanę ' + gBad.join(', '));
  // drogi: na rozstaju naprzeciwległe drogi tworzą jedną linię; Jeleniówka oddziela Mewie Skały od Kretonii i Gór Borsuczych
  var bend9 = function (n, a, b) { var s = G.STAGES[n], p = G.roadPoint(n, a, 2), q = G.roadPoint(n, b, 2); return Math.abs(G.angDiff(Math.atan2(p.y - s.y, p.x - s.x), Math.atan2(s.y - q.y, s.x - q.x))); };
  var bends = [[16, 31, 57], [38, 2, 4], [73, 29, 2], [73, 30, 44], [59, 51, 52], [40, 19, 31], [68, 7, 27], [7, 58, 68], [57, 16, 60]].filter(function (T) { return bend9(T[0], T[1], T[2]) > 0.12; });
  ok(!bends.length, 'mapa: drogi biegną przez miejscowości bez załamań ' + bends.join(' '));
  var rBad = []; for (var rx = -790; rx < -166; rx += 6) for (var ry = -30; ry <= 40; ry += 5) { if (!ry) continue; var rr9 = G.rootOf(G.regionAt(rx, G.riverY(rx) + ry)); if (ry > 0 ? [17, 55, 74, 16].indexOf(rr9) >= 0 : [70, 8, 7].indexOf(rr9) >= 0) rBad.push(rx + ',' + ry); }
  for (ry = G.RIVER_Y0 + 2; ry < 135; ry += 5) for (rx = -40; rx <= 40; rx += 5) { if (!rx) continue; rr9 = G.rootOf(G.regionAt(G.riverX(ry) + rx, ry)); if ((rx < 0 ? [1, 7, 13] : [16, 51]).indexOf(rr9) >= 0) rBad.push('g' + rx + ',' + ry); }
  if (!(G.riverX(-6) > -158 && G.riverX(-6) < -78 && G.riverX(99) > -200 && G.riverX(99) < -82) || G.rootOf(G.regionAt(-158, -60)) !== 16 || G.rootOf(G.regionAt(-60, 50)) !== 1) rBad.push('bieg'); if (!G.RIVER_FLOW.some(function (f) { return G.dist2(f[0], f[1], G.STAGES[76].x, G.STAGES[76].y) < 9; }) || G.rootOf(G.regionAt(G.RIVER[0][0], G.RIVER[0][1])) !== 23) rBad.push('jezioro albo źródło');
  if (G.rootOf(G.regionAt(-677, -228)) !== 53) rBad.push('Kretonia na drodze z Cezarei');
  ok(!rBad.length, 'mapa: Jeleniówka jest granicą krain ' + rBad.slice(0, 5).join(' ')); G.done = {}; for (i = 1; i <= N; i++) if (!G.isPlace(i)) G.done[G.STAGES[i].key] = 2; // najazdy tylko w pokonanych krainach
  G.state = 'play'; G.goToMap(16, true); wait(60); G.raids = []; G.raidT = 0.1; wait(12); var r0 = G.raids[0]; ok(r0 && (vill.indexOf(r0.n) >= 0 || r0.n === 54) && G.raidNews() === r0, 'najazdy: na mapie pojawia się pinezka'); checkSync();
  for (i = 0, k9 = 0; i < 60; i++) { G.raidT = 0; step({}); k9 = Math.max(k9, G.raids.length); } var k9; G.raids.forEach(function (q) { q.t = 0.1; }); G.raidT = 99; wait(20); ok(k9 === 2 && !G.raids.length, 'najazdy: najwyżej dwa naraz, a po czasie mijają (' + k9 + ')');
  // Lokacje z bossem i najazdy: najwyżej na takim poziomie, na jakim pokonano krainę; spokojną wioskę wolno odwiedzić zawsze
  var gt = []; G.done = {}; G.raids = []; G.diff = 2; G.goToMap(11, true); wait(60); tap('atk'); wait(60); if (G.waveState !== 'travel') gt.push('bez krainy'); G.done.piaski = 1; tap('atk'); wait(60); if (G.waveState !== 'travel') gt.push('za trudno');
  G.diff = 1; tap('atk'); wait(60); if (G.waveState === 'travel' || G.wave !== 11) gt.push('nie wpuszcza'); G.leaveStage(); G.diff = 4; if (G.gateShut(22) || G.gateShut(10) || G.gateShut(37)) gt.push('spokojne miejsca');
  G.done.raid_wioska = 3; G.done[G.STAGES[G.gateOf(22) || 1].key] = 1; G.done.raid_szpakowo = 3; G.done.laki = 1; G.startRaid(58); if (G.raidOn(58).lv !== 1 || G.gateShut(58)) gt.push('najazd'); G.raids = [];
  ok(!gt.length, 'zasada poziomów: boss i wioska dopiero po krainie na tym samym poziomie ' + gt.join(', '));
  // Sołtysi: rozmowa daje zadanie, boss na trudnym daje nagrodę, a Warsztat Bobra Benjamina ją wydaje
  var sb = [], prizes = {}; vill.concat([42]).forEach(function (n) { if (G.STAGES[n].L.settle && !G.chiefOf(G.STAGES[n].key)) sb.push('bez sołtysa ' + n); });
  G.CHIEFS.forEach(function (C) {
    if (C.free) { // Faraon i Złoty Golem: nagroda bez sołtysa, na każdym poziomie i tylko raz
      var fb = G.stageNo(C.boss); G.done = {}; G.diff = 0; G.enterStage(fb); if (G.rewardWon(C) || !G.chiefHint(fb) || G.markDone().indexOf(G.rewardName(C)) < 0 || !G.rewardWon(C) || G.chiefHint(fb)) sb.push('nagroda ' + C.at); return;
    }
    var n = G.stageNo(C.at), b = G.lastOf(G.stageNo(C.boss)), c; if (!n || !b || !G.STAGES[b].boss || prizes[C.k + C.v]) { sb.push('dane ' + C.at); return; } prizes[C.k + C.v] = 1;
    G.done = {}; G.done[C.at] = 2; G.raids = []; G.state = 'play'; G.diff = 2; G.enterStage(n); G.beginStage(); wait(5); c = G.townMap(G.land).chief; if (!G.visiting() || G.blockedAt(c.x, c.y + 34, 16)) sb.push('dojście ' + C.at);
    vh.x = c.x; vh.y = c.y + 34; tap('atk'); if (G.done['sol_' + C.at] !== 0 || !(vh.askT > 0)) sb.push('zadanie ' + C.at); checkSync();
    G.enterStage(b); G.diff = 2; G.markDone(); if (G.rewardWon(C)) sb.push('za łatwo ' + C.at); G.diff = 3; G.enterStage(b); if (!G.chiefHint(b) || G.markDone().indexOf(G.rewardName(C)) < 0 || !G.rewardWon(C)) sb.push('nagroda ' + C.at);
    delete G.done['sol_' + C.at]; G.diff = 2; G.enterStage(n); G.beginStage(); wait(5); vh.x = c.x; vh.y = c.y + 34; tap('atk'); if (!G.rewardWon(C)) sb.push('boss pokonany wcześniej ' + C.at);
  });
  ok(!sb.length && G.CHIEFS.length === 15, 'sołtysi: zadanie w każdej wiosce i nagroda po wygranej na trudnym ' + sb.join(', '));
  G.done = {}; G.loadDone('{"laki":2,"sol_szpakowo":1,"sol_mruczki":0,"sol_nic":1,"sol_grabno":7}'); ok(JSON.stringify(G.done) === '{"laki":2,"sol_szpakowo":1,"sol_mruczki":0}', 'zapis: zadania sołtysów wczytują się, a złe dane nie ' + JSON.stringify(G.done));
  var wk = [], mA = G.missionAt(21); G.done.jeleniowo = 2; if (mA !== 21 || G.missionAt(21) !== 82) wk.push('nocą i w dzień'); G.goHome(82); vh = G.players[0]; vh.auto = false; G.enterShop(vh, 0); var RB = G.roomOf(G.CITY, 'bob'), g0 = JSON.stringify(vh.gear); checkSync();
  if (RB.items.length !== 16) wk.push('stojaki ' + RB.items.length);
  G.CHIEFS.forEach(function (C) { var it = RB.items.filter(function (q) { return q.k === C.k && q.v === C.v; })[0], dst = [it.x, it.y]; if (dst[0] < RB.x0 + 20 || dst[0] > RB.x1 - 20 || dst[1] < RB.y0 || dst[1] > RB.y1) wk.push('poza salą ' + C.v);
    delete G.done['sol_' + C.at]; G.takeItem(vh, it); if (JSON.stringify(vh.gear) !== g0) wk.push('bez zadania ' + C.v); G.done['sol_' + C.at] = 1; G.takeItem(vh, it); if ((C.k === 'fit' ? vh.fit : vh.hero.wpn) !== C.v) wk.push('nie daje ' + C.v); vh.gear = JSON.parse(g0); G.applyGear(vh); });
  ok(!wk.length, 'Warsztat Bobra Benjamina: nagrody tylko za wykonane zadania ' + wk.join(', '));
  // Mubia: składy fal, Faraon, Złoty Golem i irbis
  var mK = {}; [85, 86, 87].forEach(function (n) { mK[n] = {}; for (i = 0; i < 6; i++) { G.diff = 2; G.buildWave(n, 1).forEach(function (k) { mK[n][k] = 1; }); } });
  var wantT = 'hippo,irbis,jackal,mummy,scarab'; ok([85].every(function (n) { return Object.keys(mK[n]).sort().join() === wantT; }) && G.bossTypeFor(86) === 'pharaoh' && G.bossTypeFor(87) === 'goldgolem' && G.gladesOf(86) === 3 && G.gladesOf(87) === 3 && G.landDef(86).dark && G.stageLinks(85).indexOf(37) >= 0, 'Mubia: mumie, szakale, skarabeusze, hipopotamy i irbisy; Piramida i Mastaba po trzy polany ' + Object.keys(mK[85]));
  function bossRun(n, type, frames, away) { // away: daleki gracz staje po przeciwnej stronie planszy
    // zapisuje, co boss zrobił z bliska i z daleka
    var S = {}, B, v; G.done = {}; G.state = 'play'; G.diff = 2; G.enterStage(n); G.beginStage(); G.stagePart = 0; G.waveState = 'fight'; B = G.makeEnemy(type, 600, 300); B.spawnT = 0; B.hp = B.maxhp = 999; v = G.players[0]; G.enemies = [B];
    for (var f = 0; f < frames; f++) { G.spawnTimer = 9; G.bossT = 99; v.hp = 5; v.down = false; v.inv = 0; if (f % 500 < 300) { if (!away) v.x = 200; else if (f % 500 === 0) v.x = B.x > 480 ? 120 : 840; v.y = 300; } else { v.x = B.x - 40; v.y = B.y; } if (f === Math.floor(frames / 2)) B.hp = 400; step({}); S[B.mode] = 1; if (B.atk) S[B.atk] = 1; G.hazards.forEach(function (q) { S['h_' + q.kind] = 1; }); G.projectiles.forEach(function (q) { S['p_' + q.kind] = 1; }); if (G.enemies.length > 1) S.help = 1; if (isNaN(B.x + B.y)) S.nan = 1; if (f % 200 === 0) checkSync(); }
    G.enemies = []; return S;
  }
  var phS = bossRun(86, 'pharaoh', 2600), ggS = bossRun(87, 'goldgolem', 2600);
  ok(!phS.nan && phS.sun && phS.bolts && phS.raise && phS.ring && phS.h_sun && phS.p_sunball && phS.help, 'Faraon: słupy słońca, kule, pierścień i wołanie mumii ' + Object.keys(phS));
  ok(!ggS.nan && ggS.slam && ggS.coins && ggS.roll && ggS.dizzy && ggS.p_coin, 'Złoty Golem: uderzenie, monety, toczenie i zawroty głowy ' + Object.keys(ggS));
  // Orla Perć i Kamienna Świątynia: składy fal, latanie i bossowie
  (function () {
    function kinds(n, part) { var o = {}, k; G.enterStage(n, part); for (k = 0; k < 12; k++) G.buildWave(n).forEach(function (t) { o[t] = 1; }); return Object.keys(o).sort().join(); }
    ok([1, 2, 3].every(function (k) { return kinds(89, k) === 'cormorant,falcon,owl' && G.flight; }) && [1, 2, 3].every(function (k) { return kinds(90, k) === 'gargoyle,stonegolem' && !G.flight; }) && G.gladesOf(89) === 3 && G.gladesOf(90) === 3 && G.bossTypeFor(89) === 'greendragon' && G.bossTypeFor(90) === 'skorpena', 'Orla Perć: sokoły, sowy i kormorany; Świątynia: golemy i gargulce');
    ok(G.stageLinks(65).indexOf(89) >= 0 && G.stageLinks(89).indexOf(90) >= 0 && G.mapNeighbor(65, 0, -1) === 89 && G.mapNeighbor(89, 0, -1) === 90 && G.STAGES[90].y < G.STAGES[89].y && G.STAGES[89].y < G.STAGES[65].y && [89, 90].every(function (n) { return G.regionAt(G.STAGES[n].x, G.STAGES[n].y) === n; }), 'nowe lokacje leżą na północ od Skalnego Gniazda');
    var P, x0, d0, y1, y2, o;
    function air() { G.done = {}; G.state = 'play'; G.diff = 2; G.enterStage(89, 1); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = ['owl']; G.enemies = []; G.marks = []; G.flight.items = []; G.slows = []; P = G.players[0]; G.players.length = 1; P.x = 300; P.y = 250; P.vz = 0; P.inv = 0; P.hp = P.maxhp; }
    function fly(n, inp) { for (var f = 0; f < n; f++) { G.spawnTimer = 9; step(inp || {}); } }
    air(); fly(30); y1 = P.y; fly(1, { dash: true }); fly(20); y2 = P.y;
    ok(y1 > 265 && y2 < y1 - 40, 'latawiec opada, a kółko go wznosi (' + Math.round(y1) + ' → ' + Math.round(y2) + ')');
    fly(2); fly(1, { dash: true }); y1 = P.y; fly(6); fly(1, { dash: true }); fly(12); ok(P.y < y1 - 35, 'kółko działa raz za razem, bez czekania');
    air(); fly(400); ok(P.y <= G.ARENA.y1 - P.r && P.hp === P.maxhp, 'nad doliną latawiec odbija się od koron drzew i nie rani');
    air(); G.flight.items = [o = { kind: 'peak', x: 420, h: 300, w: 140, v: 0.5, scroll: true }]; d0 = G.flight.dist; G.DIFF[2].soft0 = G.DIFF[2].soft; G.DIFF[2].soft = 0; fly(90); G.DIFF[2].soft = G.DIFF[2].soft0; delete G.DIFF[2].soft0;
    ok(P.hp < P.maxhp && o.x < 420 && Math.abs(420 - o.x - (G.flight.dist - d0)) < 0.01, 'plansza jedzie w lewo, a zderzenie ze szczytem boli');
    x0 = [0, 1].map(function (k) { air(); if (k) G.slows = [{ kind: 'cloud', x: 330, y: 250, r: 200, v: 0.5 }]; fly(20, { mx: 1 }); return P.x - 300; });
    ok(x0[0] > 40 && x0[1] < x0[0] * 0.5, 'chmury spowalniają (' + x0.map(Math.round) + ')');
    air(); G.flight.items = [{ kind: 'peak', x: 470, h: 330, w: 150, v: 0.5, scroll: true }]; G.shoot(300, 300, 1, 0, 300, 'bolt', 1); G.projectiles[0].y = 420; fly(40); ok(!G.projectiles.length, 'góry zatrzymują strzały');
    air(); G.players.push(o = G.newPlayer('drugi', 1)); o.x = 320; o.y = 260; P.down = true; P.hp = 0; for (i = 0; i < 400 && P.down; i++) { o.hp = 5; o.x = P.x + 20; o.y = P.y; fly(1); } ok(!P.down, 'powalonego można podnieść w powietrzu'); G.players.length = 1;
    air(); G.spawnQueue = []; fly(260); ok(G.stagePart === 2, 'po etapie wiatr sam niesie do następnego'); 
    var gg = G.makeEnemy('gargoyle', 500, 300), h1; gg.spawnT = 0; gg.hp = 100; gg.maxhp = 100; G.enterStage(90, 2); G.enemies = [gg]; G.damageEnemy(gg, 10, 400, 300, 0, null); h1 = 100 - gg.hp; gg.mode = 'walk'; gg.hp = 100; G.damageEnemy(gg, 10, 400, 300, 0, null);
    ok(gg.type === 'gargoyle' && h1 < 5 && 100 - gg.hp === 10, 'gargulec jako posąg jest twardy, a w locie nie');
    G.enterStage(90, 1); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; gg = G.makeEnemy('gargoyle', 700, 300); gg.spawnT = 0; G.enemies = [gg]; o = {}; for (i = 0; i < 700; i++) { G.players[0].hp = 5; G.players[0].down = false; G.spawnTimer = 9; step({}); o[gg.mode] = 1; } ok(o.statue && o.walk && o.wind && o.dive, 'gargulec budzi się, lata i nurkuje ' + Object.keys(o));
  })();
  var gdS = bossRun(89, 'greendragon', 3000), skS = bossRun(90, 'skorpena', 3000, true);
  ok(!gdS.nan && gdS.balls && gdS.charge && gdS.back && gdS.breath && gdS.p_poison && gdS.help, 'Zielony Smok: kule jadu, szarża, ogień i wołanie ptaków ' + Object.keys(gdS));
  ok(!skS.nan && skS.cuts && skS.whirl && skS.blades && skS.dash && skS.p_sabre && skS.help, 'Skorpena: cztery cięcia, wir, ostrza i szarża ' + Object.keys(skS));
  G.enterStage(85); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; var ir = G.makeEnemy('irbis', 500, 300), mu = G.makeEnemy('mummy', 520, 330), irH = 0, irG = 0; ir.spawnT = mu.spawnT = 0; ir.hp = mu.hp = 999; G.enemies = [ir, mu]; vh = G.players[0];
  for (i = 0; i < 900; i++) { G.spawnTimer = 9; if (i < 450 || ir.mode !== 'wind') { vh.x = ir.x > 600 ? ir.x - 240 : ir.x + 240; vh.y = 300; if (i >= 450) vh.x = ir.x - 90; } vh.hp = 5; vh.down = false; step({}); if (mu.hasteT > 0) irH = 1; if (i >= 450 && vh.kx * vh.kx + vh.ky * vh.ky > 90000) irG = 1; } ok(irH && irG, 'irbis przyspiesza sojuszników i odpycha bohaterów ' + irH + irG); G.enemies = [];
  // Bezczynność: minuta bez żadnego przycisku i gracz odchodzi; ostatni na wyprawie dostaje pauzę; leżący i komputer zostają
  (function () {
    var keep = G.players.slice(), s2 = G.getSource('leniwy', true), idBad = [], max = G.IDLE_MAX = IDLE_MAX, one, two;
    function idle(sec, b2) { for (var f = 0; f < sec * 60; f++) { s2.seen = false; G.inputBegin(); bot.seen = s2.seen = true; [bot, s2].forEach(function (s) { s.mx = s.my = s.ax = s.ay = 0; G.BTN_KEYS.forEach(function (k) { s[k] = false; }); }); if (b2) b2(f); G.inputEnd(); G.gameStep(DT); if (G.state === 'play') godMode(); } }
    function busyBot(f) { bot.mx = f % 40 < 20 ? 0.6 : -0.6; }
    function fresh(n) { G.done = {}; G.players = []; G.state = 'play'; one = G.addPlayer('bot'); two = G.addPlayer('leniwy'); G.enterStage(n); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.enemies = [G.makeEnemy('grey', 900, 500)]; G.enemies[0].hp = 9999; G.enemies[0].speed = 0; }
    fresh(1); G.tut = null; two.idleT = max - 2; idle(1, busyBot); if (G.players.length !== 2) idBad.push('za wcześnie'); idle(1.2, busyBot); if (G.players.length !== 1 || G.players[0] !== one) idBad.push('został');
    fresh(1); two.idleT = max - 1; idle(2, function (f) { busyBot(f); s2.my = 0.5; }); if (G.players.length !== 2 || two.idleT > 0.1) idBad.push('rusza się');
    fresh(1); two.idleT = max - 1; two.cpu = true; idle(2, busyBot); if (G.players.length !== 2) idBad.push('komputer');
    fresh(1); G.dropPlayer(two); one.idleT = max - 1; idle(2); if (G.players.length !== 1 || G.state !== 'pause') idBad.push('ostatni: ' + G.state); step({}); tap('opt'); if (G.state !== 'play' || G.players[0].idleT > 1) idBad.push('powrót');
    G.goHome(); if (!G.playerBySrc('bot')) { step({ mx: 1 }); } one = G.playerBySrc('bot'); one.idleT = max - 1; idle(2); if (G.playerBySrc('bot')) idBad.push('miasto'); step({ mx: 1 }); if (!G.playerBySrc('bot')) idBad.push('nie wrócił');
    s2.seen = false; ok(!idBad.length && max === 60, 'bezczynny gracz odchodzi po minucie ' + idBad.join(', ')); delete G.sources.leniwy; G.IDLE_MAX = Infinity; G.players = keep; G.state = 'play'; G.enterStage(11); G.beginStage();
  })();
  // Dżinn z Oazy: ogień, gejzery, słupy ognia, fala wody i paszcza
  G.done = {}; G.state = 'play'; G.diff = 2; G.enterStage(11); G.beginStage(); G.waveState = 'fight'; G.bossT = 99; var dj = G.makeEnemy('djinn', 600, 300), dS = {}; dj.spawnT = 0; dj.hp = dj.maxhp = 999; vh = G.players[0]; G.enemies = [dj];
  for (i = 0; i < 2600; i++) { G.spawnTimer = 9; G.bossT = 99; vh.hp = 5; vh.down = false; vh.inv = 0; if (i % 500 < 300) { vh.x = 200; vh.y = 300; } else { vh.x = dj.x - 40; vh.y = dj.y; } if (i === 1300) dj.hp = 400; step({}); if (dj.mode === 'wind') dS[dj.atk] = 1; if (dj.mode === 'bite') dS.bite = 1; G.hazards.forEach(function (q) { dS['h_' + q.kind] = 1; }); G.projectiles.forEach(function (q) { dS['p_' + q.kind] = 1; }); if (G.enemies.length > 1) dS.help = 1; if (i % 200 === 0) checkSync(); }
  ok(G.bossTypeFor(11) === 'djinn' && dS.fire && dS.geysers && dS.flames && dS.wave && dS.bite && dS.h_geyser && dS.h_flame && dS.p_fire && dS.p_water && dS.help, 'Dżinn: ogień, gejzery, słupy ognia, fala wody i paszcza ' + Object.keys(dS)); G.enemies = [];
  // Morze Gwiazd, Majorka i porty: szlaki biegną po wodzie
  var sea = []; [54, 56, 71, 78].forEach(function (a) { if (G.stageLinks(80).indexOf(a) < 0) sea.push('brak szlaku ' + a); for (var L = G.roadLen(a, 80), q = 60; q < L - 60; q += 10) { var p = G.roadPoint(a, 80, q); if (!G.mapSea(p.x, p.y) && !G.isIsle(p.x, p.y)) sea.push(a + ': ' + Math.round(p.x) + ',' + Math.round(p.y)); } });
  for (var L7 = G.roadLen(71, 78), q7 = 60; q7 < L7 - 60; q7 += 10) { var p7 = G.roadPoint(71, 78, q7); if (!G.mapSea(p7.x, p7.y)) sea.push('71-78: ' + Math.round(p7.x) + ',' + Math.round(p7.y)); }
  if (G.rootOf(G.regionAt(-380, 900)) !== 81 || G.rootOf(G.regionAt(400, 1000)) !== 81 || G.rootOf(G.regionAt(-1000, 320)) !== 79 || G.stageLinks(60).sort().join() !== '42,57,68') sea.push('krainy');
  ok(!sea.length, 'mapa: Morze Gwiazd, Majorka i szlaki między portami po wodzie ' + sea.slice(0, 8).join(' '));
  // Dolina Kurhanów: wrogowie wychodzą spod nagrobków
  G.enterStage(62); var gBad = 0, gN = 0; vh.x = 60; vh.y = 300; for (i = 0; i < 200; i++) { var gp = G.spawnPoint(); if (G.obstacles.some(function (o) { return o.kind === 'grave' && Math.abs(o.x - gp[0]) < 1 && gp[1] > o.y; })) gN++; if (gp[0] < 0) gBad++; } ok(gN > 180 && !gBad, 'Cmentarzysko: wrogowie wychodzą spod nagrobków (' + gN + ' z 200)');
  // Kościany Smok: w połowie życia rozsypuje się, wtedy nie można go zranić, a potem wstaje
  G.enterStage(63); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.bossT = 99; var bd = G.makeEnemy('bonedragon', 600, 300), seenA = {}, bones = 0, soul = 0; bd.spawnT = 0; G.enemies = [bd];
  for (i = 0; i < 1500; i++) { vh.hp = 5; vh.down = false; vh.x = i < 750 ? 200 : bd.x - 90; vh.y = 300; step({}); if (bd.mode === 'wind') seenA[bd.atk] = 1; if (G.projectiles.some(function (q) { return q.kind === 'bone'; })) bones = 1; if (G.hazards.some(function (q) { return q.kind === 'soul'; })) soul = 1; if (i % 200 === 0) checkSync(); }
  bd.hp = bd.maxhp * 0.45; step({}); var hpH = bd.hp, heap = bd.mode === 'heap' && G.marks.length >= 3; G.damageEnemy(bd, 5, bd.x - 9, bd.y, 0, vh); heap = heap && bd.hp === hpH; for (i = 0; i < 260; i++) { vh.hp = 5; step({}); }
  ok(seenA.bones && seenA.fire && seenA.tail && bones && soul && heap && bd.mode !== 'heap' && !bd.dead, 'Kościany Smok: kości, zielony ogień, ogon i rozsypanie się w połowie życia ' + Object.keys(seenA));
  var sb65 = 0;
  // Skalne Gniazdo: zamek stoi, wrogowie na niego polują, a gdy padnie, koniec gry
  G.state = 'play'; G.enterStage(G.SIEGE_NO); G.beginStage(); var nx = G.king.x, sq = G.spawnQueue; ok(G.king.nest && G.allies.length === 3 && G.allies.every(function (q) { return q.eagle; }) && sq.indexOf('boar') >= 0 && sq.indexOf('blue') >= 0, 'Skalne Gniazdo: zamek, trzech orlich strażników, hieny i knury');
  G.raids = []; if (G.missionAt(65) !== 65 || !G.landDef(65).home || G.atOf(G.SIEGE_NO) !== 65) sb65 = 1; G.startRaid(65); ok(!sb65 && G.missionAt(65) === G.SIEGE_NO, 'Skalne Gniazdo: na co dzień miasto, w czasie najazdu oblężenie'); G.raids = [];
  G.waveState = 'fight'; vh.x = nx + 5; vh.y = G.king.y; step({}); var outN = G.dist2(vh.x, vh.y, G.king.x, G.king.y) > 900; for (i = 0; i < 4000 && G.state === 'play'; i++) { vh.x = 60; vh.y = 480; vh.hp = 5; vh.down = false; vh.inv = 1; if (i % 400 === 0) checkSync(); step({}); }
  ok(outN && G.kingLost && G.state === 'gameover' && G.king.x === nx, 'Skalne Gniazdo: bez obrońców zamek pada po ' + Math.round(i / 60) + ' s'); wait(80); G.state = 'play';
  G.enterStage(G.SIEGE_NO); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.enemies = []; G.marks = []; step({}); ok(G.waveState === 'clear' && G.done.oblezenie !== undefined, 'Skalne Gniazdo: obronione');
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
  // Taktyka wrogów, przewracanie, gawrony, Sęp i pożary
  (function () {
    var i, k, e, h, tr, near, df0 = G.diff, done0 = G.done;
    var field = function (n, cnt) { G.state = 'play'; G.raids = []; G.players.length = 1; while (G.players.length < (cnt || 1)) G.players.push(G.newPlayer('t' + G.players.length, G.players.length)); G.diff = 2; G.enterStage(n); G.beginStage(); G.waveState = 'fight'; G.enemies = []; G.marks = []; G.spawnQueue = []; G.obstacles = []; G.slows = []; h = G.players[0]; h.x = 480; h.y = 300; h.face = 0; h.kx = h.ky = 0; h.fallT = h.fallImm = 0; };
    var put = function (t, x, y) { var q = G.makeEnemy(t, x, y); q.spawnT = 0; q.cover = null; G.enemies.push(q); return q; };
    var calm = function (sec, each) { for (var j = 0; j < sec * 60; j++) { G.spawnTimer = 9; G.waveState = 'fight'; h.inv = 1; h.x = 480; h.y = 300; h.face = 0; step({}); if (each) each(j); } };
    ok('grey gull mosquito wasp pig gecko opossum kobold ratthief capling'.split(' ').every(function (t) { return G.ETYPES[t].r >= 12; }) && Object.keys(G.ROLES).every(function (t) { return !!G.ETYPES[t] && (G.ROLES[t] !== 'melee' || G.ETYPES[t].r === 15) && (G.ROLES[t] !== 'archer' || G.ETYPES[t].r === 14) && (G.ROLES[t] !== 'big' || G.ETYPES[t].r >= 18); }), 'rozmiary: mali jak mali bohaterowie, zbrojni i łucznicy średni');
    var back = 0, all = 0; for (k = 0; k < 24; k++) { field(27); e = put('grey', 800, 300 + (k % 5 - 2) * 20); e.hasSpear = false; for (i = 0; i < 700; i++) { h.x = 480; h.y = 300; h.face = 0; h.inv = 1; G.waveState = 'fight'; G.spawnTimer = 9; step({}); if (G.dist2(e.x, e.y, 480, 300) < 42 * 42) { all++; if (G.behindOf(e, h)) back++; break; } } }
    ok(all >= 20 && back / all > 0.6, 'mali zachodzą od tyłu (' + back + ' z ' + all + ')');
    field(27); var ar = put('yellow', 760, 300), bl = put('blue', 700, 430); tr = 0; calm(6, function (j) { if (j > 200 && bl.ward === ar.id && G.dist2(bl.x, bl.y, h.x, h.y) < G.dist2(ar.x, ar.y, h.x, h.y)) tr++; });
    ok(tr > 100 && G.dist2(ar.x, ar.y, h.x, h.y) > 200 * 200, 'zbrojny zasłania łucznika, a łucznik trzyma się z dala (' + tr + ')');
    var pushy = []; Object.keys(G.ROLES).filter(function (t) { return G.ROLES[t] === 'archer'; }).forEach(function (t) { // barykada i kolega stoją po drugiej stronie bohatera
      field(27); G.obstacles = [{ kind: 'barricade', x: 420, y: 300, w: 30, h: 90, hp: 9, maxhp: 9, hits: {}, archers: 0, breakable: true }]; var sh = put(t, 740, 310), low = 999; sh.cover = G.obstacles[0]; put('red', 250, 300).speed = 0;
      calm(9, function (j) { if (j > 60) low = Math.min(low, Math.sqrt(G.dist2(sh.x, sh.y, h.x, h.y))); }); if (low < 215) pushy.push(t + ' ' + Math.round(low));
    });
    ok(!pushy.length, 'strzelcy i magowie nie pchają się na bohatera ' + pushy.join(', '));
    field(27); for (i = 0; i < 4; i++) put('red', 850, 180 + i * 60); near = 0; var tight = 0, cnt = 0, hit = 0; calm(14, function (j) { if (j < 420) return; cnt++; var c = G.enemies.filter(function (q) { return G.dist2(q.x, q.y, h.x, h.y) < 125 * 125; }).length; if (c > 2) near++; if (c) hit++; G.enemies.forEach(function (a, x) { G.enemies.forEach(function (b, y) { if (y > x && G.dist2(a.x, a.y, b.x, b.y) < 70 * 70) tight++; }); }); });
    ok(near / cnt < 0.1 && hit / cnt > 0.5 && tight / cnt < 0.35, 'duzi podchodzą po kolei i szeroko (' + [near, hit, tight, cnt] + ')');
    var falls = 0; for (k = 0; k < 40; k++) { field(27); e = put('red', 440, 300); e.face = 0; h.inv = 0; G.enemySlam(e); if (h.fallT > 0) { falls++; if (falls === 1) { var x0 = h.x; for (i = 0; i < 20; i++) step({ mx: -1 }); checkSync(); if (h.x < x0) ok(false, 'przewrócony nie chodzi'); for (i = 0; i < 60; i++) step({}); if (h.fallT > 0 || h.down) ok(false, 'przewrócony wstaje'); } } }
    ok(falls > 8 && falls < 34, 'duży wróg czasem przewraca (' + falls + ' z 40)');
    var hops = 0; for (k = 0; k < 60; k++) { field(27); e = put('grey', 520, 300); G.damageEnemy(e, 1, 480, 300, 0, h); if (e.mode === 'hop') { hops++; for (i = 0; i < 40; i++) { h.inv = 1; step({}); } if (e.air || e.dead) ok(false, 'odskok się nie kończy'); } } ok(hops > 8 && hops < 40, 'mali czasem odskakują (' + hops + ' z 60)');
    field(27); e = put('yellow', 540, 300); var chop = false; for (i = 0; i < 300; i++) { h.x = e.x - 50; h.y = e.y; h.inv = 1; G.waveState = 'fight'; G.spawnTimer = 9; step({}); if (e.mode === 'chop') chop = true; } ok(chop, 'hiena-łucznik z bliska bije toporkiem');
    var bk = 0; for (k = 0; k < 200; k++) { e = G.makeEnemy('blue', 500, 300); e.face = Math.PI; e.hp = 99; G.damageEnemy(e, 1, 470, 300, 0, h); if (e.hp === 99) bk++; } ok(bk > 40 && bk < 105, 'tarcza hieny-miecznika (' + bk + ' z 200)');
    field(27); var rk = put('rook', 760, 300), g1 = put('blue', 720, 340), sb = false, sf = false, fb = false; calm(25, function (j) { if (g1.bersT > 0) sb = true; if (g1.flameT > 0) sf = true; if (G.projectiles.some(function (q) { return q.kind === 'fire'; })) fb = true; if (j % 200 === 0) checkSync(); }); ok(sb && sf && fb, 'gawron: ogień, berserk i płomienna tarcza ' + [sb, sf, fb]);
    g1.bersT = 0; g1.flameT = 5; g1.face = 0; g1.x = 520; g1.y = 300; g1.hp = 50; h.x = 480; h.y = 300; h.inv = 0; h.flameCd = 0; h.hp = 5; G.diff = 2; G.damageEnemy(g1, 1, 480, 300, 0, h); ok(h.hp < 5, 'płomienna tarcza parzy z bliska'); var hp1 = h.hp; h.inv = 0; h.flameCd = 0; g1.x = 760; G.damageEnemy(g1, 1, 480, 300, 0, h); ok(h.hp === hp1, 'z daleka nie parzy');
    g1.flameT = 0; g1.bersT = 5; var h0 = g1.hp; G.damageEnemy(g1, 1, g1.x + 1, g1.y, 0, null); ok(Math.abs(h0 - g1.hp - 0.6) < 0.01, 'berserk: mniej ran');
    // Czerwony Zamek: przez wyrwy w murach da się przejść, a Sęp używa wszystkich czarów
    [1, 2, 3, 0].forEach(function (pt) {
      G.raids = []; G.diff = 2; G.enterStage(9, pt); G.beginStage(); G.waveState = 'fight'; var seen = {}, Q = [[70, 299]], q, id; for (; Q.length;) { q = Q.pop(); id = Math.round(q[0] / 12) + ',' + Math.round(q[1] / 12); if (seen[id] || q[0] < 50 || q[0] > 910 || q[1] < 95 || q[1] > 505 || G.blockedAt(q[0], q[1], 19)) continue; seen[id] = 1; Q.push([q[0] + 12, q[1]], [q[0] - 12, q[1]], [q[0], q[1] + 12], [q[0], q[1] - 12]); }
      if (pt) ok(seen[Math.round(898 / 12) + ',' + Math.round(299 / 12)], 'Czerwony Zamek, część ' + pt + ' (' + G.land.name + '): da się dojść do wyjścia'); checkSync();
    });
    G.enterStage(9, 1); G.beginStage(); G.enemies = []; G.spawnQueue = []; G.marks = []; h = G.players[0]; e = put('blue', 860, 460); for (i = 0; i < 1500 && G.dist2(e.x, e.y, h.x, h.y) > 80 * 80; i++) { h.x = 100; h.y = 150; h.inv = 1; G.waveState = 'fight'; G.spawnTimer = 9; step({}); } ok(i < 1500, 'wróg przechodzi przez wyrwy w murach (' + Math.round(i / 60) + ' s)');
    G.enterStage(9); G.beginStage(); G.waveState = 'fight'; G.enemies = []; G.marks = []; G.spawnQueue = []; var v = put('boss', 600, 300), sp = {}; h = G.players[0]; for (i = 0; i < 60 * 45; i++) { h.x = 450; h.y = 300; h.inv = 1; G.bossT = 9; G.waveState = 'fight'; if (G.enemies.length > 6) G.enemies = [v]; step({}); if (v.mode === 'cast') sp[v.spell] = 1; sp[v.mode] = 1; if (i % 500 === 0) checkSync(); if (i === 1200) { h.x = v.x - 40; h.y = v.y; for (k = 0; k < 30 && v.mode !== 'hop'; k++) { v.mode = 'walk'; v.hopCd = 0; G.damageEnemy(v, 0.1, h.x, h.y, 0, h); } if (v.mode === 'hop') sp.dodge = 1; } }
    ok(G.ETYPES.boss.r === 19 && [1, 2, 3, 4, 5, 'charge', 'hop', 'dodge'].every(function (q) { return sp[q]; }), 'Sęp: rozmiar Jelenia, wszystkie czary, nurkowanie i odskoki ' + Object.keys(sp));
    // ostatnia polana przed Pampą: szczury i pająki, a na ziemi sieci
    G.enterStage(77, 2); var kinds = {}; for (k = 0; k < 6; k++) G.buildWave(77).forEach(function (t) { kinds[G.RAT_KIND ? t : t.indexOf('rat') === 0 ? 'rat' : t] = 1; }); ok(kinds.rat && kinds.spider && !kinds.grey && G.slows.filter(function (z) { return z.kind === 'web'; }).length >= 4, 'polana z sieciami: szczury i pająki ' + Object.keys(kinds)); checkSync();
    // pożar w każdej wiosce
    var fb2 = []; [22, 30, 44, 57, 58, 59, 60, 68, 69, 73, 75].forEach(function (n) { G.done = {}; G.done[G.STAGES[n].key] = 0; G.raids = []; G.startRaid(n, 'fire'); G.enterStage(n); G.beginStage(); checkSync(); var V = G.village; if (!V || V.houses.length !== 5 || G.hamlet || G.spawnQueue.length || G.diff !== 0 || G.land.name !== G.STAGES[n].L.name || !V.lake) { fb2.push(n); return; } G.waveState = 'fight'; V.houses.forEach(function (q) { q.fire = 0; V.saved += q.mice; q.mice = 0; }); G.slows = []; step({}); if (G.waveState !== 'clear' || G.raidOn(n) || G.raidLevel(n, 'fire') !== 1 || G.raidLevel(n) !== 0) fb2.push('koniec ' + n); });
    ok(!fb2.length, 'pożary w wioskach ' + fb2);
    G.done = {}; G.done.oboz = 1; ok(G.townMissing(71).join() === '70', 'dawny Obóz Hien nadal otwiera Białą Przystań'); G.done = done0; G.raids = []; G.diff = df0; G.players.length = 1; G.state = 'play';
  })();
  // Jagódkowo: wiadra zamiast broni, woda z balii, gaszenie i owce
  var fireAt22 = function (d) { G.raids = []; G.startRaid(22, 'fire'); G.raids[0].lv = d; G.enterStage(22); };
  G.diff = 2; delete G.done.jagodkowo; fireAt22(2); G.beginStage(); G.waveState = 'fight';
  var V = G.village, lake = V.lake, H0 = V.houses[0], fires = function () { return G.slows.filter(function (z) { return z.kind === 'fire'; }).length; }, i0;
  ok(V.houses.length === 5 && V.total === 10 && fires() === 7 && G.obstacles.some(function (o) { return o.kind === 'tub' && o.x === lake.x; }) && !G.hamlet && G.bigLand(G.land) && !G.spawnQueue.length, 'Jagódkowo: 5 płonących domów, 10 owiec, płomienie i balia na placu prawdziwej wioski, żadnych wrogów');
  var still = function (k, o) { for (var j = 0; j < k; j++) { hero.inv = 1; step(o || {}); } };
  hero.x = H0.x; hero.y = H0.y + H0.h / 2 + 20; hero.face = -Math.PI / 2; hero.hp = 5; i0 = H0.fire;
  still(3); tap('atk'); tap('sp'); tap('shot'); ok(H0.fire === i0 && !hero.water && !G.heroShots.length && hero.spT <= 0 && hero.atkT <= 0, 'puste wiadro nie gasi, a broni tu nie ma');
  hero.x = lake.x - lake.rx - 14; hero.y = lake.y; still(60); ok(hero.water === 3, 'przy balii wiadro się napełnia'); checkSync();
  hero.x = H0.x; hero.y = H0.y + H0.h / 2 + 20; hero.carry = false; hero.rescueT = -9; tap('atk'); checkSync(); ok(H0.fire === i0 - 1 && hero.water === 2, 'X wylewa jedną porcję i przygasza dom');
  var fz1 = G.slows.filter(function (z) { return z.kind === 'fire'; })[0], nf = fires(); hero.x = fz1.x - 60; hero.y = fz1.y; hero.face = Math.PI; still(30); hero.x = fz1.x - 60; hero.y = fz1.y; hero.face = 0.6; tap('atk'); ok(fires() < nf && G.slows.indexOf(fz1) < 0, 'woda gasi płomień na trawie');
  hero.carry = true; hero.water = 1; still(30); tap('atk'); ok(hero.water === 1, 'z owcą na rękach nie da się lać wody'); hero.carry = false;
  H0.fire = 0; var bt = H0.burnT; still(120); ok(H0.burnT === bt && V.houses[1].burnT > 0 && !H0.gone, 'ugaszony dom już się nie zawali');
  // bot strażak: gasi najbardziej spalony dom, potem płomienie, na końcu wynosi owce
  var fireBot = function (cnt, d) {
    G.diff = d; G.state = 'play'; G.villageLost = false; G.players.length = 1; while (G.players.length < cnt) G.players.push(G.newPlayer('strazak' + G.players.length, G.players.length));
    fireAt22(d); G.beginStage(); G.waveState = 'fight'; var V = G.village, fr = 0, side = 1, last = {};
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
        if (fr % 30 === 0) { if (!near && !atk && G.dist2(c.x, c.y, p.x, p.y) < 200) { c.t = 40; c.s = M.random() < 0.5 ? 1 : -1; } c.x = p.x; c.y = p.y; }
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
  var FB = [[1, 0], [1, 2], [2, 2], [4, 4]].map(function (q) { var r = fireBot(q[0], q[1]); if (!r.win) { if (G.state === "gameover") G.state = "play"; r = fireBot(q[0], q[1]); r.txt += " (drugie podejście)"; } if (!r.win) { G.state = "play"; r = fireBot(q[0], q[1]); r.txt += " (trzecie podejście)"; } return r; }); FB.forEach(function (r) { console.log('      strażak ' + r.txt); if (G.state === 'gameover') G.state = 'play'; });
  G.state = 'play'; G.diff = 2; ok(FB[0].win && FB[1].win && FB[2].win && G.done.jagodkowo !== undefined, 'Jagódkowo da się uratować i zapisuje się jako ukończone');
  fireAt22(2); G.beginStage(); G.waveState = 'fight'; for (i = 0; i < 60 * 300 && G.state === 'play'; i++) { hero.x = 60; hero.y = 300; step({}); if (i % 600 === 0) checkSync(); }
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
  ok(G.HEROES[8].kind === 'skunk' && G.WEAPONS.length === 36 && G.WEAPON_NAMES.length === 36 && G.WEAPON_NAMES[24] === 'Trójząb' && G.RANGED_NAMES.length === G.HEROES.length && G.WEAPONS[8].dmg === 2 && G.WEAPONS[11].main === 'bow', 'dziewiąty bohater nie przesuwa numerów broni');
  G.setHero(hero, 8); ok(hero.hero.wpn === 8 && hero.hero.shot.kind === 'stink' && hero.r === 14, 'Skunks Dawid: maczuga i śmierdzące bomby'); checkSync();
  G.enterStage(1); G.beginStage(); G.waveState = 'fight'; G.tut = null; G.obstacles = []; G.slows = []; hero.x = 300; hero.y = 300; hero.face = 0; G.enemies = [G.makeEnemy('red', 460, 300), G.makeEnemy('red', 470, 340)];
  G.enemies.forEach(function (e) { e.spawnT = 0; e.speed = 0; e.hp = e.maxhp = 50; }); tap('shot'); for (i = 0; i < 50; i++) { G.spawnTimer = 9; step({}); } ok(G.enemies[0].hp < 50 && G.enemies[1].hp < 50, 'śmierdząca bomba rani też wroga obok');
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
    if (w < 25 && ut[U.n]) ub.push('dwa razy ' + U.n); ut[U.n] = 1;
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
    duel('toad', 50, 4); ok(seen.fence && hp0 >= 1, 'miasto: ropucha z bliska walczy szpadą');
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
    for (var n9 = 1; n9 <= N; n9++) if (G.landDef(n9).name === 'Morze Księżycowe') break;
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
  ok(G.mapNeighbor(13, 1, 0) === 48 && G.mapNeighbor(35, 0, 1) === 50 && G.mapNeighbor(16, -1, 0) === 31 && G.mapNeighbor(75, 1, 0) === 69 && G.mapNeighbor(56, 1, 0) === 75 && !G.stageLinks(17).length && G.mapNeighbor(54, -1, 0) === 33 && G.mapNeighbor(31, 0, -1) === 41 && G.mapNeighbor(31, -1, 0) === 40 && !G.stageLinks(55).length && G.mapNeighbor(33, -1, -1) === 34, 'mapa: nowe drogi na zachód i do Uldaharu');
  // Uldahar i Podziemia to jeden loch: po kryształach idzie się prosto w dół, a po przegranej zaczyna się już od podziemi
  var pod0 = G.done.podziemia; delete G.done.podziemia; for (i = 0; i < 200; i++) step({});
  ok(G.wave === 36 && G.stagePart === 1 && G.land.under && G.waveState !== 'travel' && G.missionAt(35) === 36, 'Uldahar: po kryształach drużyna schodzi do podziemi, tam też zaczyna po przegranej');
  G.goToMap(36); ok(G.travelLand() === 35 && G.offMap(36), 'Uldahar: podziemia leżą na mapie w tym samym miejscu'); G.done.podziemia = 0; ok(G.missionAt(35) === 35, 'Uldahar: ukończony loch zaczyna się od początku'); if (pod0 === undefined) delete G.done.podziemia; else G.done.podziemia = pod0;
  // polany z listy: Ruiny Bazyliszka od drugiej części pod ziemią, Cmentarzysko na końcu nocą
  ok(G.gladeLand(15, 1).stairs && G.gladeLand(15, 2).ruins && G.gladeLand(15, 3).ruins && G.landDef(15).dark && G.gladeLand(62, 3).horde && !G.gladeLand(62, 1).horde && !G.gladeLand(49, 1).shroomfolk && G.gladeLand(49, 2).shroomfolk && G.landDef(49).witch, 'polany: Bazyliszek w podziemiach, przed Liszem nocne cmentarzysko, przed Wiedźmą bagno i grzyby');
  G.enterStage(49, 2); ok(G.buildWave(49).every(function (t) { return /^(capling|capknight|sporer|bigcap)$/.test(t); }), 'Chatka Wiedźmy: na grzybowej polanie same grzyboludki');
  // Jezioro Szczupaka: łódka rozpędza się i hamuje powoli, trzciny spowalniają, w wodzie okonie i leszcze
  G.enterStage(76); G.beginStage(); var fishes = G.spawnQueue.slice(); G.spawnQueue = []; G.enemies = [G.makeEnemy('perch', 900, 60)]; G.enemies[0].speed = 0; G.waveState = 'fight'; G.obstacles = []; G.slows = [];
  pl0.x = 200; pl0.y = 300; pl0.ix = pl0.iy = pl0.kx = pl0.ky = 0; step({ mx: 1 }); var bv1 = pl0.x - 200; for (i = 0; i < 90; i++) step({ mx: 1 }); var bx1 = pl0.x; step({ mx: 1 }); var bv2 = pl0.x - bx1; bx1 = pl0.x; for (i = 0; i < 60; i++) step({}); var glide = pl0.x - bx1; checkSync();
  ok(fishes.length > 8 && fishes.indexOf('perch') >= 0 && fishes.indexOf('bream') >= 0 && fishes.every(function (t) { return t === 'perch' || t === 'bream'; }) && bv2 > bv1 * 5 && glide > 25 && G.terrainAt(300, 300) === 'float', 'Jezioro Szczupaka: łódka rozpędza się (' + bv1.toFixed(2) + ' -> ' + bv2.toFixed(2) + ') i płynie dalej po puszczeniu (' + Math.round(glide) + ')');
  // nowi bossowie: używają wszystkich ataków, ranią, dają się zabić
  [[62, 'lich', ['raise', 'souls', 'bolts']], [77, 'pampa', ['stomp', 'web', 'jump']], [48, 'waspqueen', ['sting', 'spit', 'swarm']], [49, 'witch', ['bees', 'frog', 'roots', 'stick']]].forEach(function (Q) {
    seed = 991 + Q[0]; G.state = 'play'; G.enterStage(Q[0]); G.beginStage(); G.spawnQueue = []; G.waveState = 'fight'; var b9 = G.makeEnemy(Q[1], 600, 300), at9 = {}, hurt9 = 0, most = 0, out9 = 0; b9.spawnT = 0; G.enemies.push(b9);
    for (i = 0; i < 60 * 70; i++) {
      G.bossT = 99; if (i === 1800) b9.hp = b9.maxhp * 0.4; else if (b9.hp < b9.maxhp * 0.3) b9.hp = b9.maxhp * 0.4;
      var near9 = i % 1200 < 500; pl0.x = Math.max(80, Math.min(880, near9 ? b9.x - (Q[1] === 'witch' ? 52 : 85) : b9.x > 480 ? 150 : 800)); pl0.y = 300; if (i % 240 === 0) pl0.inv = 0; if (pl0.hp < 5) hurt9++; pl0.hp = 5; pl0.down = false; step({}); if (b9.atk) at9[b9.atk] = 1; most = Math.max(most, G.enemies.length); if (!(b9.x > 20 && b9.x < 940 && b9.y > 40 && b9.y < 530)) out9++;
      if (i % 200 === 0) { checkSync(); G.enemies = G.enemies.filter(function (e) { return e === b9; }); }
    }
    ok(G.state === 'play' && Q[2].every(function (a) { return at9[a]; }) && hurt9 && !out9 && most > 1 && most < 14, G.BOSS_NAMES[Q[1]] + ': ataki ' + Object.keys(at9).join(', ') + ', trafienia ' + hurt9 + ', najwięcej wrogów naraz ' + most);
    b9.air = false; b9.mode = 'rest'; b9.hopCd = 9; b9.hp = 1; b9.dead = false; G.enemies = [b9]; G.marks = []; G.damageEnemy(b9, 9, b9.x, b9.y + 5, 0, pl0); step({}); ok(G.waveState === 'clear' && G.done[G.STAGES[Q[0]].key] !== undefined, G.BOSS_NAMES[Q[1]] + ' pokonany: miejsce ukończone');
  });
  // Wiedźma Kaczka: odskok, teleportacja, żabki, korzenie i pszczoły
  G.enterStage(49); G.beginStage(); G.spawnQueue = []; G.waveState = 'fight'; var wi = G.makeEnemy('witch', 480, 300), wreset = function () { G.projectiles = []; G.hazards = []; G.obstacles = []; G.slows = []; G.pools = []; pl0.x = 300; pl0.y = 300; pl0.inv = pl0.frogT = pl0.frogImm = pl0.rootT = pl0.kx = pl0.ky = pl0.dashT = 0; pl0.hp = 5; pl0.face = 0; };
  wi.spawnT = 0; G.enemies = [wi]; wreset(); ok(wi.r <= 16, 'Wiedźma Kaczka jest wielkości średniego bohatera');
  pl0.x = 430; wi.mode = 'walk'; wi.hopCd = 0; var wh = wi.hp; G.damageEnemy(wi, 2, pl0.x, pl0.y, 0, pl0); var w1 = wi.hp === wh && wi.mode === 'hop'; for (i = 0; i < 25; i++) step({}); var w2 = Math.sqrt(G.dist2(wi.x, wi.y, pl0.x, pl0.y)) > 110 && !wi.air; wi.mode = 'wind'; wi.modeT = 9; wi.hopCd = 0; G.damageEnemy(wi, 2, pl0.x, pl0.y, 0, pl0);
  ok(w1 && w2 && wi.hp < wh, 'Wiedźma odskakuje od ciosu, ale podczas czaru można ją trafić');
  wreset(); wi.mode = 'gone'; wi.modeT = 0.1; wi.air = true; w1 = wi.x; for (i = 0; i < 12; i++) step({}); ok(!wi.air && wi.x !== w1, 'Wiedźma pojawia się w innym miejscu');
  wi.x = 850; wi.y = 100; wi.mode = 'rest'; wi.modeT = 99; wreset(); G.frogHit(pl0); w1 = pl0.frogT > 3; var am = pl0.ammo; for (i = 0; i < 40; i++) step({ mx: 1, atk: i % 8 < 4, shot: i % 8 < 4 }); w2 = pl0.x > 330 && pl0.atkT <= 0 && pl0.ammo === am && !G.heroShots.length; checkSync(); for (i = 0; i < 240; i++) step({}); w1 = w1 && pl0.frogT === 0; G.frogHit(pl0); w1 = w1 && pl0.frogT === 0;
  ok(w1 && w2, 'żabka skacze, ale nie walczy; po 4 sekundach czar pryska i chwilę nie działa ponownie');
  wreset(); G.rootHit(pl0); w1 = pl0.x; for (i = 0; i < 30; i++) step({ mx: 1 }); w1 = Math.abs(pl0.x - w1) < 1; var free = 0, hold = 0; pl0.rootT = 2.2; while (pl0.rootT > 0 && free++ < 300) step({ atk: free % 8 < 4 }); G.rootHit(pl0); pl0.rootT = 2.2; while (pl0.rootT > 0 && hold++ < 300) step({});
  ok(w1 && free < hold * 0.6, 'korzenie trzymają w miejscu, a wciskanie przycisków je zrywa (' + free + ' zamiast ' + hold + ' klatek)');
  wreset(); G.shoot(600, 420, -1, 0, 150, 'bees', 0); for (i = 0; i < 60; i++) step({}); w1 = G.projectiles.length && G.projectiles[0].y < 415; wreset(); for (i = 0; i < 30; i++) step({}); G.shoot(350, 300, -1, 0, 150, 'bees', 1); for (i = 0; i < 10; i++) step({ atk: true });
  ok(w1 && !G.projectiles.length && pl0.hp === 5, 'rój leci za bohaterem i można go odpędzić ciosem');
  wreset();
  // schody do lochów Bazyliszka: przed oczyszczeniem zamknięte, potem prowadzą do lochu
  G.enterStage(15, 1); G.beginStage(); var SE = G.gladeExit(); ok(G.terrainAt(SE.x - 40, SE.y) === '' && SE.x < G.ARENA.x1 - 90 && !G.obstacles.some(function (o) { return G.dist2(o.x, o.y, SE.x, SE.y) < 80 * 80; }), 'schody do lochu stoją na suchej wyspie, z wolnym dojściem');
  G.spawnQueue = []; G.marks = []; G.enemies = []; G.waveState = 'fight'; pl0.x = SE.x; pl0.y = SE.y; for (i = 0; i < 240 && G.stagePart === 1; i++) { pl0.x = SE.x; pl0.y = SE.y; step({}); } ok(G.stagePart === 2 && G.land.ruins && G.land.dark, 'schody prowadzą do lochu takiego jak sala Bazyliszka'); checkSync();
  // wersja lokalna: każdą polanę można pominąć bez walki; na stronie wyjście jest zamknięte, dopóki są wrogowie
  var skipBad = [], skipTo = function (n, k) { G.enterStage(n, k); G.beginStage(); G.waveState = 'fight'; for (var q = 0; q < 120 && G.stagePart === k; q++) { var X = G.gladeExit(); pl0.x = X.x - 30; pl0.y = X.y; pl0.hp = pl0.maxhp; pl0.down = false; pl0.inv = 1; step({}); } return G.stagePart; };
  for (var sg = 1; sg <= N; sg++) for (var sp = 1; sp <= G.gladesOf(sg); sp++) { G.DEBUG = true; if (skipTo(sg, sp) !== (sp < G.gladesOf(sg) ? sp + 1 : 0) || G.wave !== sg) skipBad.push(sg + '/' + sp); G.DEBUG = false; if (skipTo(sg, sp) !== sp) skipBad.push('strona ' + sg + '/' + sp); }
  ok(!skipBad.length, 'polany: bez walki przechodzi się tylko w wersji lokalnej ' + skipBad.join(', ')); checkSync();
  // Pajęcza Sieć: klejące miejsca trzymają, unikiem można je przeskoczyć, a na sieci nie ma szczurów
  G.enterStage(77); G.beginStage(); var wq = G.spawnQueue.concat(G.marks.map(function (m) { return m.type; })); ok(G.slows.length >= 6 && G.slows.every(function (z) { return z.kind === 'web'; }) && wq.length && wq.every(function (t) { return /^(pampa|spider|mosquito|dragonfly)$/.test(t); }) && G.gladeLand(77, 1).ratband, 'Pajęcza Sieć: klejące miejsca i same owady (' + wq.join(', ') + ')');
  G.spawnQueue = []; G.marks = []; G.enemies = [G.makeEnemy('spider', 900, 500)]; G.enemies[0].speed = 0; G.enemies[0].mode = 'rest'; G.enemies[0].modeT = 99; G.waveState = 'fight'; wreset(); G.slows = [{ kind: 'web', x: 360, y: 300, r: 34, v: 0.5 }]; pl0.webOn = false;
  for (i = 0; i < 40; i++) step({ mx: 1 }); w1 = pl0.rootT > 0 && pl0.rootK === 'web' && pl0.x < 345; checkSync(); for (i = 0; i < 220; i++) step({ mx: 1 }); ok(w1 && pl0.x > 400, 'klejące miejsce przytrzymuje raz, potem można z niego wyjść');
  wreset(); G.enterStage(1);
  // zapis ukończonych krain
  G.done.oboz = 1; guest.done = {}; guest.loadDone(JSON.stringify(G.done)); guest.loadDone('{"laki":99,"x":1'); guest.loadDone('null');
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
  var fights = G.STAGES.filter(function (s) { return s && !s.L.home && !s.L.quest && !s.off; }).length; // bez miast, przygód i krain zdjętych z mapy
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
