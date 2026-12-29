/*
 * Jeleniowo Slash — wersja na komputer z graniem przez sieć domową.
 *
 *   node serwer.js [port] [--no-open]     (albo dwuklik na uruchom.bat)
 *
 * Komputer otwiera grę w przeglądarce (http://localhost:8080/). Telefony, tablety albo inne komputery
 * w tej samej sieci wchodzą na http://<adres-komputera>:8080/pad i stają się padami: dołączają do gry
 * jak kolejni gracze.
 * Ten sam adres (http://<adres-komputera>:8080/) można otworzyć w przeglądarce PS4 — wtedy telefony sterują grą na PS4.
 * Pady z sieci trafiają do okna gry otwartego jako ostatnie.
 *
 * Tylko wbudowane moduły Node.js (bez npm install). WebSocket napisany ręcznie.
 */
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var os = require('os');
var cp = require('child_process');

var BUILD = String(Date.now()); // pady przeładowują się, gdy serwer ruszy od nowa (nowa wersja strony)
var PORT = parseInt(process.argv[2] || process.env.PORT || '8080', 10);
var NO_OPEN = process.argv.indexOf('--no-open') >= 0;
var DIR = __dirname;

// Tylko te pliki są udostępniane (bez przechodzenia po dysku)
var FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/game.js': ['game.js', 'application/javascript; charset=utf-8'],
  '/config.js': ['config.js', 'application/javascript; charset=utf-8'],
  '/logika.js': ['logika.js', 'application/javascript; charset=utf-8'],
  '/pad': ['pad.html', 'text/html; charset=utf-8'],
  '/pad.html': ['pad.html', 'text/html; charset=utf-8']
};

function lanAddresses() {
  var out = [], ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (name) {
    (ifs[name] || []).forEach(function (a) {
      var fam = a.family === 4 ? 'IPv4' : a.family;
      if (fam === 'IPv4' && !a.internal && a.address.indexOf('169.254.') !== 0) out.push(a.address);
    });
  });
  // najpierw typowe adresy sieci domowej
  out.sort(function (a, b) { return rank(a) - rank(b); });
  return out;
  function rank(ip) { return ip.indexOf('192.168.') === 0 ? 0 : (ip.indexOf('10.') === 0 ? 1 : 2); }
}
function padUrls() { return lanAddresses().map(function (ip) { return 'http://' + ip + (PORT === 80 ? '' : ':' + PORT) + '/pad'; }); }

var server = http.createServer(function (req, res) {
  var url = (req.url || '/').split('?')[0];
  var f = FILES[url] || (/^\/[A-Za-z]{4}$/.test(url) ? FILES['/'] : null); // /ABCD = gość w grze o kodzie ABCD
  if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Nie ma takiej strony'); return; }
  fs.readFile(path.join(DIR, f[0]), function (err, data) {
    if (err) { res.writeHead(500); res.end('Brak pliku ' + f[0]); return; }
    if (f[0] === 'index.html') { // gra wie, że działa przez serwer i może przyjmować pady z sieci
      data = Buffer.from(String(data).replace('<script src="game.js', '<script>window.JELENIOWO_LAN = 1;</script>\n<script src="game.js'));
    }
    res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

// ---------------------------------------------------------------------------
// WebSocket (RFC 6455) — tylko tyle, ile potrzeba
// ---------------------------------------------------------------------------
var GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function wsFrame(op, payload) {
  var n = payload.length, h;
  if (n < 126) { h = Buffer.alloc(2); h[1] = n; }
  else if (n < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[1] = 127; h.writeUInt32BE(Math.floor(n / 4294967296), 2); h.writeUInt32BE(n >>> 0, 6); }
  h[0] = 0x80 | op;
  return Buffer.concat([h, payload]);
}
function wsAccept(req, socket, onMsg, onClose) {
  var key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return null; }
  var acc = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  socket.setNoDelay(true);
  var buf = Buffer.alloc(0), frag = null, fragOp = 0, closed = false;
  var c = {
    socket: socket,
    send: function (data) {
      if (closed) return;
      var bin = Buffer.isBuffer(data);
      try { socket.write(wsFrame(bin ? 2 : 1, bin ? data : Buffer.from(data))); } catch (e) {}
    },
    close: function () {
      if (closed) return;
      closed = true;
      try { socket.end(wsFrame(8, Buffer.alloc(0))); } catch (e) {}
      onClose(c);
    }
  };
  socket.on('data', function (d) {
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (buf.length >= 2) {
      var b0 = buf[0], b1 = buf[1], fin = b0 & 0x80, op = b0 & 0x0f, len = b1 & 0x7f, off = 2, mk = null;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = buf.readUInt32BE(2) * 4294967296 + buf.readUInt32BE(6); off = 10; }
      if (len > 8 * 1024 * 1024) { socket.destroy(); return; }
      if (b1 & 0x80) { if (buf.length < off + 4) return; mk = buf.slice(off, off + 4); off += 4; }
      if (buf.length < off + len) return;
      var pl = Buffer.from(buf.slice(off, off + len));
      buf = buf.slice(off + len);
      if (mk) for (var i = 0; i < pl.length; i++) pl[i] ^= mk[i & 3];
      if (op === 8) { c.close(); return; }
      if (op === 9) { try { socket.write(wsFrame(10, pl)); } catch (e) {} continue; }
      if (op === 10) continue;
      if (op === 0) {
        if (!frag) continue;
        frag.push(pl);
        if (fin) { var all = Buffer.concat(frag); frag = null; onMsg(c, all, fragOp === 2); }
        continue;
      }
      if (!fin) { frag = [pl]; fragOp = op; continue; }
      onMsg(c, pl, op === 2);
    }
  });
  socket.on('close', function () { if (!closed) { closed = true; onClose(c); } });
  socket.on('error', function () {});
  return c;
}

// ---------------------------------------------------------------------------
// Gra (host) i pady
// ---------------------------------------------------------------------------
// Pokoje: '' to sieć domowa (pady trafiają do okna gry otwartego jako ostatnie).
// Pokój z kodem (/ws?host&room=ABCD&key=…, /ws?pad&room=ABCD&cid=…) działa tak samo jak przekaźnik
// w internecie (przekaznik/worker.js) — dzięki temu grę przez internet można sprawdzić na jednym komputerze:
// http://localhost:8080/?relay=ws://localhost:8080
var rooms = {};      // kod -> { hosts: [{c, key}], pads: { cid: {c, view} } }

function getRoom(code) { return rooms[code] || (rooms[code] = { hosts: [], pads: {} }); }
function dropRoom(code) { var R = rooms[code]; if (R && !R.hosts.length && !Object.keys(R.pads).length) delete rooms[code]; }
function mainHost(R) { var h = R.hosts[R.hosts.length - 1]; return h ? h.c : null; }
function toHosts(R, obj) { var h = mainHost(R); if (h) h.send(JSON.stringify(obj)); } // tylko do ostatnio otwartego okna gry
function viewers(R) { var n = 0; for (var k in R.pads) if (R.pads[k].view) n++; return n; }
function roomName(code) { return code ? 'pokój ' + code : 'sieć domowa'; }

// Wspólny świat (/ws?world&room=SWIAT): każdy rozgłasza, gdzie jest ({t:'w', p}), i pisze do jednego ({t:'to', to, m}). Tak samo w przekaznik/worker.js
var worlds = {}, WORLD_MAX = 60, WORLD_MSG = 4096, WORLD_RATE = 25;
function joinWorld(req, socket, code) {
  var A = worlds[code] || (worlds[code] = {}), id = crypto.randomBytes(5).toString('hex'), sec = 0, n = 0;
  function all(o) { for (var k in A) if (k !== id) A[k].send(JSON.stringify(o)); }
  var c = wsAccept(req, socket, function (c2, data, bin) {
    var m, t = Math.floor(Date.now() / 1000); if (bin || data.length > WORLD_MSG || A[id] !== c2) return;
    if (t !== sec) { sec = t; n = 0; } if (++n > WORLD_RATE) return;
    try { m = JSON.parse(String(data)); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'w') all({ t: 'w', id: id, p: m.p });
    else if (m.t === 'to' && typeof m.to === 'string' && A.hasOwnProperty(m.to) && m.to !== id) A[m.to].send(JSON.stringify({ t: 'msg', id: id, m: m.m }));
  }, function () { if (!A[id]) return; delete A[id]; all({ t: 'bye', id: id }); if (!Object.keys(A).length) delete worlds[code]; });
  if (!c) return;
  if (Object.keys(A).length >= WORLD_MAX) { c.send(JSON.stringify({ t: 'full' })); c.close(); return; }
  A[id] = c; c.send(JSON.stringify({ t: 'hello', world: 1, id: id })); all({ t: 'join', id: id });
  console.log('Wspólny świat: ' + Object.keys(A).length + ' drużyn.');
}

server.on('upgrade', function (req, socket) {
  var q = (req.url || '').split('?');
  if (q[0] !== '/ws') { socket.destroy(); return; }
  var params = {};
  (q[1] || '').split('&').forEach(function (kv) { var p = kv.split('='); params[p[0]] = decodeURIComponent(p[1] || ''); });
  var code = String(params.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if ('world' in params) { joinWorld(req, socket, code || 'SWIAT'); return; }
  var R = getRoom(code);

  if ('host' in params) {
    var key = String(params.key || '').slice(0, 40);
    var hc = wsAccept(req, socket, function (c, data, bin) {
      if (bin || c !== mainHost(R)) return;
      var txt = String(data);
      if (txt.indexOf('{"t":"st"') === 0) { // stan gry dla gości (gra przez internet): przekazujemy bez zmian
        var fr = wsFrame(1, Buffer.from(txt));
        for (var k in R.pads) {
          var P = R.pads[k];
          if (P.view && P.c.socket.writableLength < 400000) { try { P.c.socket.write(fr); } catch (e) {} }
        }
        return;
      }
      var m; try { m = JSON.parse(txt); } catch (e) { return; }
      if (m.t === 'info') {
        for (var id in R.pads) R.pads[id].c.send(JSON.stringify({ t: 'me', st: m.st, diff: m.diff, hidden: !!m.hidden, p: (m.pads && m.pads[id]) || null }));
      }
    }, function (c) {
      for (var i = 0; i < R.hosts.length; i++) if (R.hosts[i].c === c) { R.hosts.splice(i, 1); console.log('Okno gry zamknięte (' + roomName(code) + ').'); break; }
      dropRoom(code);
    });
    if (!hc) return;
    // pokój ma jednego gospodarza: inny klucz = kod zajęty, ten sam = to samo okno połączyło się ponownie
    var old = R.hosts.slice(), i;
    if (code) {
      for (i = 0; i < old.length; i++) {
        if (old[i].key !== key) { hc.send(JSON.stringify({ t: 'taken' })); hc.close(); return; }
      }
    }
    R.hosts.push({ c: hc, key: key }); // najpierw nowe okno, potem zamykamy stare (pusty pokój znika)
    if (code) for (i = 0; i < old.length; i++) { old[i].c.send(JSON.stringify({ t: 'replaced' })); old[i].c.close(); }
    hc.send(JSON.stringify({ t: 'hello', urls: code ? [] : padUrls(), room: code }));
    hc.send(JSON.stringify({ t: 'view', n: viewers(R) }));
    console.log('Okno gry połączone (' + roomName(code) + ').');
    return;
  }

  var cid = String(params.cid || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || crypto.randomBytes(4).toString('hex');
  if (R.pads[cid]) { var oldPad = R.pads[cid].c; delete R.pads[cid]; oldPad.send(JSON.stringify({ t: 'replaced' })); oldPad.close(); } // ten sam telefon połączył się ponownie (bez "bye" do gry)
  var pc = wsAccept(req, socket, function (c, data, bin) {
    if (bin) return;
    var m; try { m = JSON.parse(String(data)); } catch (e) { return; }
    var P = R.pads[cid];
    if (!P || P.c !== c) return;
    if (m.t === 'in') { // pad: s; gość: ss (kilka źródeł naraz)
      var o = { t: 'in', id: cid };
      if (m.s && typeof m.s === 'object') o.s = m.s;
      if (m.ss && typeof m.ss === 'object') o.ss = m.ss;
      toHosts(R, o);
    }
    else if (m.t === 'view') { P.view = !!m.on; toHosts(R, { t: 'view', n: viewers(R) }); } // view = gość chce stan gry
  }, function (c) {
    if (R.pads[cid] && R.pads[cid].c === c) {
      delete R.pads[cid];
      toHosts(R, { t: 'bye', id: cid });
      toHosts(R, { t: 'view', n: viewers(R) });
      console.log('Pad ' + cid + ' rozłączony (' + roomName(code) + ').');
    }
    dropRoom(code);
  });
  if (pc) {
    pc.send(JSON.stringify({ t: 'hello', v: BUILD, host: R.hosts.length > 0 }));
    R.pads[cid] = { c: pc, view: false };
    console.log('Pad ' + cid + ' połączony (' + roomName(code) + ', ' + (req.socket.remoteAddress || '') + ').');
  }
});

server.on('error', function (e) {
  if (e.code === 'EADDRINUSE') console.log('Port ' + PORT + ' jest zajęty. Może gra już działa? Spróbuj: node serwer.js 8081');
  else console.log('Błąd serwera: ' + e.message);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', function () {
  var local = 'http://localhost:' + PORT + '/';
  console.log('');
  console.log('  JELENIOWO SLASH — gra działa!');
  console.log('');
  console.log('  Na tym komputerze:          ' + local);
  lanAddresses().forEach(function (ip) { console.log('  Na PS4 (przeglądarka):      http://' + ip + ':' + PORT + '/'); });
  var urls = padUrls();
  if (urls.length) {
    console.log('  Pad na telefonie / innym');
    console.log('  komputerze w tej samej sieci: ' + urls[0]);
    for (var i = 1; i < urls.length; i++) console.log('                               ' + urls[i]);
  } else console.log('  (Nie widzę sieci — pady z telefonów nie połączą się.)');
  console.log('');
  console.log('  Jeśli Windows zapyta o zaporę, zezwól na dostęp w sieci prywatnej.');
  console.log('  Zamknij to okno, żeby wyłączyć grę.');
  console.log('');
  if (!NO_OPEN) {
    var cmd = process.platform === 'win32' ? 'start "" "' + local + '"' : (process.platform === 'darwin' ? 'open "' + local + '"' : 'xdg-open "' + local + '"');
    cp.exec(cmd, function () {});
  }
});
