/*
 * Test nowości drużyny bez przeglądarki:  node testy/druzyna.js
 * Klasy pancerzy i odblokowywanie u krawca, towarzysze z karczmy, sieci pająków, pożar na mapie wioski, Arcykapłan Aksolotl.
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var src = fs.readFileSync(path.join(__dirname, '..', 'logika.js'), 'utf8'), fails = 0, seed = 4321, DT = 1 / 60, i, k, e;
function ok(c, m) { console.log((c ? 'OK    ' : 'BŁĄD  ') + m); if (!c) fails++; }
var M = Object.create(Math); M.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
var G = vm.createContext({ Math: M, JSON: JSON, console: console }); vm.runInContext(src, G);
var guest = vm.createContext({ Math: M, JSON: JSON, console: console }); vm.runInContext(src, guest);
function step(b, src2) {
  G.inputBegin(); if (src2) G.getSource('pad0', true).seen = true; var s = G.getSource(src2 || 'pad0', true); s.seen = true; s.mx = b && b.mx || 0; s.my = b && b.my || 0; s.ax = s.ay = 0;
  G.BTN_KEYS.forEach(function (q) { s[q] = !!(b && b[q]); }); s.any = s.atk; G.inputEnd(); G.gameStep(DT);
}
function tap(q) { var b = {}; b[q] = true; step(b); step(); }
function sync() { var a = JSON.stringify(G.encodeState()); guest.decodeState(JSON.parse(a)); return a === JSON.stringify(guest.encodeState()); }
function tavern(p) { p.shop = 'hero'; return G.roomOf(G.CITY, 'hero').items; }
function toItem(p, it) { p.x = it.x; p.y = it.y + it.r + p.r + 4; }

// --- klasy pancerzy
ok(G.FIT_CLASS.length === G.FIT_NAMES.length && /^[LCMA]+$/.test(G.FIT_CLASS), 'każdy pancerz ma klasę (' + G.FIT_NAMES.length + ')');
ok(G.fitClass(1) === 'L' && G.fitClass(0) === 'C' && G.fitClass(2) === 'M' && G.fitClass(37) === 'A' && G.fitClass(38) === 'M' && G.fitClass(28) === 'M' && G.fitClass(39) === 'C' && G.fitClass(26) === 'L', 'klasy zamówionych pancerzy');
ok(G.HOME.fits.map(function (f) { return G.FIT_NAMES[f]; }).join() === 'Zbroja,Szata czarodzieja,Zbroja skórzana,Przeszywanica,Sępi Płaszcz', 'krawiec w Podgrodziu');
ok(G.KUMAKI.fits.map(function (f) { return G.FIT_NAMES[f]; }).join() === 'Strój Łowcy,Strój jaguara,Płaszcz Bazyliszka,Szata Kapłana Słońca', 'krawiec w Kumakach');
ok(Object.keys(G.FIT_NEED).every(function (f) { return G.fitTown(+f) && G.FIT_NEED[f].every(function (q) { return G.BOSS_NAMES[G.STAGES[G.stageNo(q)].boss]; }); }), 'każdy zamknięty pancerz ma krawca i bossa: ' + G.fitBosses(40).join(', '));
G.done = {}; G.goHome(); step({ atk: true }); step(); var me = G.players[0]; G.state = 'lobby';
function wear(f, w) { me.gear.f = f; me.gear.w = w === undefined ? -1 : w; G.applyGear(me); }
function run(f) { wear(f); G.enterStage(1); G.waveState = 'fight'; G.land = G.STAGES[7].L; G.obstacles = []; G.slows = []; G.pools = []; G.stream = null; me = G.players[0]; me.x = 200; me.y = 300; for (i = 0; i < 40; i++) { G.spawnTimer = 9; G.waveState = 'intro'; G.waveTimer = 9; step({ mx: 1 }); } return me.x - 200; }
var d0 = run(0), d1 = run(1); ok(d1 > d0 * 1.04 && d1 < d0 * 1.08, 'lekki pancerz: trochę szybciej (' + Math.round(d0) + ' i ' + Math.round(d1) + ')');
wear(37, 11); me.shotCd = 0; me.atkT = me.spT = 0; step({ atk: true }); var ca = me.shotCd; wear(0, 11); me.shotCd = 0; step(); step({ atk: true }); ok(ca > 0 && ca < me.shotCd * 0.95, 'łuczniczy: łuk strzela szybciej');
wear(2, 2); me.spCd = me.spT = 0; step(); step({ sp: true }); ca = me.spMax; wear(0, 2); me.spCd = me.spT = 0; me.dashT = 0; step(); step({ sp: true }); ok(ca > 0 && ca < me.spMax, 'magiczny: ult wraca szybciej');
wear(2, 13); me.shotCd = me.spT = me.atkT = 0; step(); step({ atk: true }); ca = me.shotCd; wear(37, 13); me.shotCd = 0; step(); step({ atk: true }); ok(ca > 0 && ca < me.shotCd * 0.97, 'magiczny: różdżka strzela szybciej, a łuczniczy jej nie pomaga');
function blocks(f) { var n = 0; wear(f); for (i = 0; i < 3000; i++) { me.hp = 5; me.down = false; me.inv = 0; me.guardT = me.dashT = me.spT = 0; G.hurtPlayer(me, 1, me.x + 20, me.y); if (me.hp === 5) n++; } return n / 3000; }
G.diff = 2; d0 = blocks(1); d1 = blocks(0); ok(d0 === 0 && d1 > 0.05 && d1 < 0.11, 'ciężki: czasem sam odbija cios (' + d0 + ', ' + d1.toFixed(3) + ')');
wear(0, 0); me.face = 0; me.spT = 0; k = 1.55; ca = G.shieldBlocks(me, me.x + Math.cos(k) * 50, me.y + Math.sin(k) * 50); wear(1, 0); ok(ca && !G.shieldBlocks(me, me.x + Math.cos(k) * 50, me.y + Math.sin(k) * 50), 'ciężki: tarcza zasłania szerzej');

// --- odblokowywanie
G.done = {}; G.goHome(); me = G.players[0]; me.shop = 'fit'; wear(-1);
var it = G.roomOf(G.CITY, 'fit').items.filter(function (q) { return q.k === 'fit' && q.v === 38; })[0];
G.takeItem(me, it); ok(me.gear.f === -1, 'Sępi Płaszcz jest zamknięty, póki Sęp siedzi w zamku');
G.wave = G.stageNo('czerwonyzamek'); G.diff = 0; k = G.markDone(); ok(/Sępi Płaszcz/.test(k), 'po wygranej napis: ' + k); G.takeItem(me, it); ok(me.gear.f === 38, 'po pokonaniu Sępa krawiec go wydaje');
ok(!/U krawca/.test(G.markDone()), 'drugi raz już nic nowego'); G.done = { grzybowylas: 0, roj: 0 }; ok(G.fitMissing(40).join() === 'bazyliszek' && !G.fitMissing(28).length && !G.fitMissing(26).length, 'Strój Łowcy czeka na wszystkich bossów Bagien i Moczarów');
G.done = { oboz: 1 }; ok(!G.fitMissing(38).length, 'dawny zapis Obozu Hien też się liczy');

// --- Arcykapłan
G.goHome(G.stageNo('kumaki')); ok(G.mayorName() === 'Arcykapłan Aksolotl' && G.mayorKind() === 17, 'w Kumakach rządzi ' + G.mayorName());

// --- towarzysze
G.done = {}; G.goHome(); me = G.players[0]; me.gear.h = 0; me.gear.f = me.gear.w = -1; G.applyGear(me);
var items = tavern(me).filter(function (q) { return q.k === 'hero'; }), h1 = items.filter(function (q) { return q.v !== 0; });
toItem(me, h1[0]); step(); tap('sp'); ok(G.players.length === 2 && G.players[1].mate && G.players[1].gear.h === h1[0].v && G.humans() === 1 && G.teamSize() === 1.5, 'kwadrat przy bohaterze: idzie z nami'); ok(sync(), 'towarzysz przechodzi do gościa');
tap('sp'); ok(G.players.length === 1, 'drugi raz: wraca do stołu');
for (k = 0; k < 4; k++) { toItem(me, h1[k]); step(); tap('sp'); } ok(G.players.length === 4, 'drużyna mieści trzech towarzyszy');
var own = items.filter(function (q) { return q.v === 0; })[0]; G.dropMates(); if (own) { toItem(me, own); step(); tap('sp'); } ok(G.players.length === 1, 'nie da się zaprosić samego siebie');
toItem(me, h1[0]); step(); tap('sp'); toItem(me, h1[1]); step(); tap('sp'); me.shop = ''; me.x = G.CITY.spawn.x; me.y = G.CITY.cy;
for (i = 0; i < 60 * 14; i++) step({ mx: me.x < G.CITY.gate.x - 60 ? 1 : 0 }); ok(G.state === 'play' && G.players.length === 3, 'brama liczy tylko graczy, a towarzysze wychodzą razem z drużyną');
// bot w tle: gracz stoi nieśmiertelny i nic nie robi, a towarzysze wygrywają walkę
function fight(n, sec, part) {
  G.raids = []; G.diff = 1; G.state = 'play'; G.enterStage(n, part); G.beginStage(); me = G.players[0]; var far = 0, cnt = 0, t0;
  for (t0 = 0; t0 < sec * 60 && G.waveState !== 'clear' && !G.gladeOut && G.state === 'play'; t0++) { me.hp = 5; me.down = false; me.inv = 1; step({ mx: Math.sin(t0 / 200) * 0.7, my: Math.cos(t0 / 170) * 0.7 }); cnt++; G.players.forEach(function (p) { if (p.x !== p.x || p.y !== p.y) throw new Error('NaN'); if (p.cpu && !p.down && Math.sqrt(G.dist2(p.x, p.y, me.x, me.y)) > 470) far++; }); }
  return { win: G.waveState === 'clear' || !!G.gladeOut, t: Math.round(t0 / 60), kills: G.players.map(function (p) { return p.kills; }).join('/'), far: far / cnt / 2 };
}
var bad = [], txt = []; G.done = { laki: 0 };
[['las', 150], ['bagna', 150], ['roj', 150, 1], ['bazyliszek', 150, 1], ['roj', 240], ['cmentarzysko', 150, 2]].forEach(function (q) { q[0] = G.stageNo(q[0]); G.dropMates(); G.makeMate(1, G.freeSlot()); G.makeMate(5, G.freeSlot()); var r = fight(q[0], q[1], q[2]); txt.push(G.land.name + ': ' + r.t + ' s, pokonani ' + r.kills); if (!r.win || r.far > 0.25) bad.push(G.land.name + JSON.stringify(r)); });
ok(!bad.length, 'towarzysze walczą i trzymają się gracza: ' + txt.join('; ') + ' ' + bad.join(' '));
// podnosi rannego
G.enterStage(7); G.beginStage(); G.waveState = 'fight'; G.spawnQueue = []; G.enemies = []; G.marks = []; me = G.players[0]; me.down = true; me.hp = 0; for (i = 0; i < 60 * 9 && me.down; i++) { G.spawnTimer = 9; G.waveState = 'fight'; G.enemies = [G.makeEnemy('dummy', 900, 100)]; step(); } ok(!me.down, 'towarzysz podnosi rannego gracza (' + (i / 60).toFixed(1) + ' s)');
// ławka i powrót, duża plansza, gracz za graczem
var names = G.players.filter(function (p) { return p.mate; }).map(function (p) { return p.gear.h; }).join();
G.enterStage(G.KITCHEN_NO); ok(G.players.length === 1 && G.bench.length === 2 && sync(), 'w przygodach towarzysze czekają na ławce'); G.goHome(); ok(G.players.filter(function (p) { return p.mate; }).map(function (p) { return p.gear.h; }).join() === names && !G.bench.length, 'po przygodzie wracają');
G.makeMate(8, G.freeSlot()); ok(G.players.length === 4, 'pełna drużyna'); for (i = 0; i < 3; i++) step({ atk: true }, 'pad1'); ok(G.players.length === 4 && G.humans() === 2, 'gdy dołącza żywy gracz, towarzysz ustępuje miejsca');
G.dropMates(); G.players = G.players.filter(function (p) { return p.src === 'pad0'; }); G.sources.pad1.connected = false; G.makeMate(1, G.freeSlot()); var bn = [];
['jeleniowo', 'wioska', 'zamek'].forEach(function (key) { var n = G.stageNo(key); if (!n) return; G.raids = []; G.state = 'play'; G.enterStage(n); G.beginStage(); G.waveState = 'fight'; me = G.players[0]; var mt = G.players[1], w = G.townMap(G.land).w, mx = 0; for (i = 0; i < 60 * 25; i++) { me.hp = 5; me.down = false; me.inv = 1; mt.inv = 1; mt.down = false; step({ mx: Math.sin(i / 160), my: Math.cos(i / 210) }); if (G.waveState === 'travel') break; if (G.state !== 'play') { bn.push(key + ' przerwane'); break; } mx = Math.max(mx, i > 120 ? Math.sqrt(G.dist2(mt.x, mt.y, me.x, me.y)) : 0); } if (mx > 720) bn.push(key + ' ' + Math.round(mx)); if (!sync()) bn.push('paczka ' + key); });
ok(!bn.length, 'w mieście, wiosce i zamku towarzysz nie zostaje w tyle ' + bn);

// --- sieci pająków
G.dropMates(); G.raids = []; G.state = 'play'; G.enterStage(7); G.beginStage(); G.obstacles = []; me = G.players[0]; G.spawnQueue = []; e = G.makeEnemy('spider', 700, 300); e.spawnT = 0; e.hp = e.maxhp = 999; e.speed = 0; G.enemies = [e]; var webs = 0, caught = 0;
for (i = 0; i < 60 * 40; i++) { me.x = 480; me.y = 300; me.face = Math.PI; me.hp = 5; me.down = false; G.spawnTimer = 9; G.waveState = 'fight'; var had = G.projectiles.length; step(); if (G.projectiles.length > had && G.projectiles[G.projectiles.length - 1].web) webs++; if (me.netT > 2) caught++; }
ok(webs >= 3 && webs <= 9 && caught, 'pająk od czasu do czasu rzuca sieć (' + webs + ' w 40 s), a sieć spowalnia');

// --- pożar na mapie każdej wioski: wszędzie da się dojść
bad = []; G.STAGES.forEach(function (s, n) {
  if (!s || !s.L.settle || !s.L.hamlet) return;
  G.raids = []; G.done = {}; G.startRaid(n, 'fire'); G.enterStage(n); G.beginStage(); var V = G.village, W0 = G.townMap(G.land);
  if (V.houses.length !== 5 || G.slows.length !== 7 || !G.obstacles.some(function (o) { return o.kind === 'tub'; }) || G.obstacles.some(function (o) { return o.kind === 'well'; })) bad.push(s.key + ' układ ' + V.houses.length + '/' + G.slows.length);
  var c = 10, C = Math.ceil(W0.w / c), R = Math.ceil(W0.h / c), seen = {}, Q = [[Math.floor(G.players[0].x / c), Math.floor(G.players[0].y / c)]]; // zalewanie planszy krokiem największego bohatera
  while (Q.length) { var q = Q.pop(), key = q[1] * C + q[0]; if (seen[key] || q[0] < 0 || q[1] < 0 || q[0] >= C || q[1] >= R || G.blockedAt(q[0] * c + 5, q[1] * c + 5, 18) && !(seen[key] === undefined && Q.start === undefined && (Q.start = 1))) continue; seen[key] = 1; Q.push([q[0] + 1, q[1]], [q[0] - 1, q[1]], [q[0], q[1] + 1], [q[0], q[1] - 1]); }
  function reach(x, y, m) { for (var a = -m; a <= m; a += c) for (var b = -m; b <= m; b += c) if (a * a + b * b <= m * m && seen[Math.floor((y + b) / c) * C + Math.floor((x + a) / c)]) return true; return false; }
  V.houses.forEach(function (h) { var D = G.doorOf(h); if (!reach(D.x, D.y, 20)) bad.push(s.key + ' drzwi'); }); G.slows.forEach(function (z) { if (!reach(z.x, z.y, 60)) bad.push(s.key + ' płomień'); });
  var near = 0; G.HEROES.forEach(function (h) { if (G.nearLake(V.lake.x, V.lake.y + G.TUB_R + h.r + 1, 26) && G.nearLake(V.lake.x + G.TUB_R + h.r + 1, V.lake.y, 26)) near++; }); if (near !== G.HEROES.length) bad.push(s.key + ' balia za mała ' + near);
  if (!sync()) bad.push(s.key + ' paczka');
});
ok(!bad.length, 'pożary: w każdej wiosce płoną prawdziwe domy, a do balii, drzwi i płomieni da się dojść ' + bad.slice(0, 6).join('; '));
console.log(fails ? '\n' + fails + ' błędów' : '\nwszystko działa'); process.exit(fails ? 1 : 0);
