// Test opowieści: node testy/fabula.js
// Przechodzi całą fabułę prawdziwymi przyciskami: menu, wybór bohatera, Sala Tronowa, potem każdy cel każdego rozdziału aż do Skorpeny.
// Same walki pomija (sprawdza je testy/logika.js): wygraną zapisuje tak samo jak gra, przez markDone i powrót na mapę.
var fs = require('fs'), path = require('path'), vm = require('vm');
var src = fs.readFileSync(path.join(__dirname, '..', 'logika.js'), 'utf8'), fails = 0;
function ok(c, t) { if (!c) fails++; if (!c || !quiet) console.log((c ? 'OK    ' : 'BŁĄD  ') + t); }
var quiet = false, seed = 7, M = Object.create(Math), store = {};
M.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
var G = vm.createContext({ Math: M, JSON: JSON, console: console }), guest = vm.createContext({ Math: M, JSON: JSON, console: console });
vm.runInContext(src, G); vm.runInContext(src, guest);
G.FX.save = function (k, v) { store[k] = v; };
G.IDLE_MAX = Infinity; G.DEBUG = true; // jak przy grze z dysku: fabuła i tak ma zamykać krainy
var one = G.getSource('bot', true), two = G.getSource('bot2', true);
function step(b, c) {
  G.inputBegin();
  [[one, b || {}], [two, c || {}]].forEach(function (q) {
    var s = q[0]; s.seen = true; s.mx = q[1].mx || 0; s.my = q[1].my || 0; s.ax = s.ay = 0;
    G.BTN_KEYS.forEach(function (k) { s[k] = !!q[1][k]; }); s.any = s.atk || s.sp || s.dash || s.opt || s.tri || s.shot;
  });
  G.inputEnd(); G.gameStep(1 / 60);
}
function wait(n) { while (n-- > 0) step(); }
function tap(b, c) { step(b, c); step(); }
var syncBad = 0;
function sync() { var a = JSON.stringify(G.encodeState()); guest.decodeState(JSON.parse(a)); if (a !== JSON.stringify(guest.encodeState())) syncBad++; }
var said = 0, badText = [];
function talk() { // przeklikuje rozmowę do końca
  var n = 0; while (G.scene && n++ < 200) { var t = G.scene.L[G.scene.i][1]; if (/[#@{}|]/.test(t)) badText.push(t); if (n === 1) sync(); said++; wait(10); tap({ atk: true }); }
  if (n >= 200) ok(false, 'rozmowa się nie kończy'); return n;
}
function put(x, y) { G.players.forEach(function (p, i) { p.x = x + i * 6; p.y = y; }); }
function go(n) { // na mapie w miejscu n (kraina bez skrzyżowania: na drodze) i X
  var q = G.STAGES[n].wide ? G.wideSpot(n) : null;
  G.travelFrom = q ? q[0] : n; G.travelSel = q ? q[1] : n; G.travelPos = q ? q[2] : 0; wait(3); tap({ atk: true }); wait(110);
}
function openNodes() { // dokąd da się dojść z Królewskiego Zamku, próbując gałką w każdą stronę
  var seen = {}, Q = [G.KING_AT], n, a, m; seen[G.KING_AT] = 1;
  while (Q.length) { n = Q.pop(); for (a = 0; a < 6.28; a += 0.2) { m = G.mapNeighbor(n, Math.cos(a), Math.sin(a)); if (m && !seen[m]) { seen[m] = 1; Q.push(m); } } }
  return seen;
}
function canReach(n, seen) {
  if (!G.STAGES[n].wide) return !!seen[n];
  return Object.keys(seen).some(function (a) { return G.stageLinks(+a).some(function (b) { if (!seen[b]) return false; for (var d = 0; d < G.roadLen(+a, b); d += 5) { var p = G.roadPoint(+a, b, d); if (G.regionAt(p.x, p.y) === n) return true; } return false; }); });
}

// --- menu i wybór bohatera
G.loadDone('{"laki":2,"las":1}'); G.SAVES.free = G.done; G.loadStory(null); G.loadStory('{"ch":99}'); G.loadStory('śmieci'); G.goHome(); G.openTitle(); sync();
ok(G.state === 'title' && G.menu.opts.join() === 'new,free' && !G.story, 'menu: bez opowieści jest nowa gra i wolna wyprawa');
tap({ my: 1 }); tap({ atk: true }); ok(G.state === 'lobby' && !G.story && G.done.las === 1 && !G.menu, 'wolna wyprawa wczytuje dawne postępy'); wait(30);
tap({ opt: true }); tap({ dash: true }); ok(G.state === 'title', 'z pauzy w mieście kółko prowadzi do menu głównego');
tap({ atk: true }); sync(); ok(G.state === 'pick' && G.menu.picks.length === 1, 'nowa gra otwiera wybór bohatera');
var seenH = {}; for (var i = 0; i < G.HEROES.length; i++) { seenH[G.menu.picks[0].h] = 1; tap({ mx: 1 }); if (i % 5 === 4) tap({ my: 1 }); }
ok(Object.keys(seenH).length === G.HEROES.length, 'da się wybrać każdego z ' + Object.keys(seenH).length + ' bohaterów');
tap({ mx: 1 }); tap({}, { atk: true }); G.menu.picks[1].h = G.menu.picks[0].h; var h0 = G.menu.picks[0].h;
tap({ atk: true }); tap({}, { atk: true }); ok(G.menu.picks[0].ok && !G.menu.picks[1].ok, 'dwaj gracze nie wezmą tego samego bohatera');
tap({}, { mx: 1 }); tap({}, { atk: true }); wait(90);
ok(G.state === 'play' && G.land.quest === 'throne' && G.players.length === 2 && G.players[0].hero.name === G.HEROES[h0].name && G.story.ch === -1 && !Object.keys(G.done).length, 'opowieść zaczyna się w Sali Tronowej, z wybranymi bohaterami');
ok(JSON.parse(store.jeleniowo_done).las === 1, 'nowa gra nie rusza postępów wolnej wyprawy');
wait(60); ok(G.scene && G.scene.L[0][0] === 'M' && G.scene.L[1][1].indexOf(G.players[0].hero.short) > 0, 'Marszałek Nosorożec przedstawia bohaterów'); talk();
ok(G.story.ch === 0 && G.storyGoal().at === 'laki', 'król wysyła na szkolenie');

// --- rozdział po rozdziale
quiet = true; var order = [], C, g, no, at, seen, ch, was, k, first = null, blocked = 0;
for (ch = 0; ch < G.CHAPTERS.length; ch++) {
  C = G.CHAPTERS[ch]; ok(G.story.ch === ch, 'rozdział ' + (ch + 1) + ' się zaczyna');
  if (G.waveState !== 'travel') { put(480, 505); for (k = 0; k < 90 && G.waveState !== 'travel'; k++) step({ my: 1 }, { my: 1 }); wait(60); }
  ok(G.waveState === 'travel' && G.travelFrom === G.KING_AT, ch + 1 + ': drzwi Sali Tronowej prowadzą na mapę');
  seen = openNodes(); if (!first) first = Object.keys(seen);
  Object.keys(seen).forEach(function (n) { if (!G.storyOpen(+n)) ok(false, ch + 1 + ': da się wejść do zamkniętego miejsca ' + G.STAGES[n].L.name); });
  while ((g = G.storyGoal()).k !== 'king' && g.k !== 'end') {
    no = G.stageNo(G.goalKey(g)); at = G.goalNo(); was = G.story.g; talk();
    ok(canReach(at, seen), ch + 1 + ': da się dojść: ' + G.goalText());
    G.raids = []; G.raidT = 1e9; go(at);
    if (G.waveState === 'travel' && G.state === 'play') { ok(false, ch + 1 + ': X nie zaczyna: ' + G.goalText()); break; }
    if (g.k === 'talk') {
      if (G.land.settle && G.raided(no)) { G.wave = no; G.markDone(); G.goToMap(at, true); wait(60); talk(); go(at); } // najpierw trzeba uratować wioskę
      var m = G.land.home ? G.CITY.mayor : G.townMap(G.land).chief; if (!m) { ok(false, 'nie ma burmistrza: ' + G.STAGES[no].key); break; }
      if (G.blockedAt(m.x, m.y + 36, 15)) ok(false, 'nie da się podejść do burmistrza: ' + G.STAGES[no].key);
      put(m.x, m.y + 36); G.players.forEach(function (p) { p.auto = false; }); step(); tap({ atk: true }); ok(G.scene && G.scene.L[0][0] === 'B', ch + 1 + ': rozmowa z burmistrzem ' + G.STAGES[no].key); talk(); sync();
      ok(G.story.g > was, ch + 1 + ': rozmowa zalicza cel ' + G.STAGES[no].key); G.state = 'play'; G.goToMap(at, true); wait(60);
    } else {
      ok(G.wave === no || G.lastOf(G.wave) === no || no === G.PORT_NO, ch + 1 + ': wejście do ' + G.STAGES[no].key + ' (jest ' + G.STAGES[G.wave].key + ')'); G.wave = no; G.markDone();
      ok(G.story.g > was, ch + 1 + ': wygrana zalicza cel ' + G.STAGES[no].key); G.goToMap(at, true); wait(60); ok(G.storyGoal().k !== 'king' || G.scene, ch + 1 + ': goniec wzywa do króla');
    }
    if (G.story.g <= was) break; order.push(G.STAGES[no].key);
    var o = JSON.parse(store.jeleniowo_fabula); if (o.ch !== G.story.ch || o.g !== G.story.g) ok(false, 'zapis opowieści');
  }
  talk(); if (G.goalNo() !== G.KING_AT) break;
  go(G.KING_AT); ok(G.land.quest === 'throne', ch + 1 + ': powrót do Sali Tronowej'); put(480, 240); step(); tap({ atk: true }); ok(!!G.scene, ch + 1 + ': król słucha relacji'); talk();
}
quiet = false;
ok(G.storyOver() && order.length > 45, 'cała opowieść: ' + G.CHAPTERS.length + ' rozdziałów, ' + order.length + ' celów, ' + said + ' kwestii');
ok(order[0] === 'laki' && /^(wioska|chomiczowka)$/.test(order[1]) && order[2] === 'jeleniowo' && order.indexOf('las') < order.indexOf('czerwonyzamek'), 'początek: ' + order.slice(0, 6).join(', '));
ok(first.map(function (n) { return G.rootOf(+n); }).every(function (r) { return r === 1 || r === 16; }) && first.indexOf('57') < 0, 'na początku otwarte są tylko Królewskie Łąki i zamek (' + first.length + ' miejsc)');
ok(!badText.length, 'w rozmowach nie zostają znaczniki ' + badText.slice(0, 2)); ok(!syncBad, 'goście widzą to samo');
for (i = 1; i < G.STAGES.length; i++) if (!G.storyOpen(i)) ok(false, 'po finale zamknięte: ' + G.STAGES[i].key);

// --- powolna regeneracja (w Sali Tronowej nikt nie przeszkadza)
G.goToMap(G.KING_AT, true); wait(60); talk(); go(G.KING_AT); var rp = G.players[0], sec = 60 * G.REGEN_T; rp.hp = 1; rp.regT = 0;
wait(sec - 60); var r1 = rp.hp; wait(120); var r2 = rp.hp; wait(sec / 2); rp.inv = 0; rp.guardT = 0; G.hurtPlayer(rp, 1, rp.x, rp.y - 20); rp.down = false; rp.hp = 2; wait(sec - 60); var r3 = rp.hp; wait(120); var r4 = rp.hp;
rp.hp = 0; rp.down = true; G.regen(rp, G.REGEN_T + 1); var r5 = rp.hp; rp.down = false; rp.hp = rp.maxhp; G.regen(rp, G.REGEN_T + 1);
ok([r1, r2, r3, r4, r5].join() === '1,2,2,3,0' && rp.hp === rp.maxhp, 'regeneracja: serce co ' + G.REGEN_T + ' s, trafienie cofa odliczanie, powalony nie zdrowieje (' + [r1, r2, r3, r4, r5] + ')');

// --- kontynuacja i nowa gra na miejscu starej
var st = vm.createContext({ Math: M, JSON: JSON, console: console }); vm.runInContext(src, st);
st.loadStory(JSON.stringify({ ch: 3, g: 1, v: 'wioska', done: { laki: 2, bagna: 1, zlyklucz: 9 } })); st.goHome(); st.openTitle();
ok(st.menu.opts.join() === 'cont,new' && /Rozdział 4/.test(st.menu.info), 'menu z zapisem: kontynuacja jest pierwsza');
G = st; one = G.getSource('bot', true); two = G.getSource('bot2', true); G.FX.save = function (k, v) { store[k] = v; }; G.IDLE_MAX = Infinity;
tap({ my: 1 }); tap({ atk: true }); ok(G.state === 'title' && G.menu.ask, 'nowa gra pyta, czy zastąpić opowieść'); tap({ dash: true }); ok(!G.menu.ask, 'kółko cofa');
tap({ my: 1 }); tap({ atk: true }); ok(G.state === 'lobby' && G.story.ch === 3 && G.story.g === 2 && G.done.laki === 2 && G.done.zlyklucz === undefined, 'kontynuacja wczytuje opowieść, a zrobione wcześniej cele odpadają');
console.log(fails ? '\n' + fails + ' błędów' : '\nwszystko działa'); process.exit(fails ? 1 : 0);
