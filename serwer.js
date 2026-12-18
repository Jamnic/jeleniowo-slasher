// Prosty serwer do grania na PS4: uruchom na komputerze (node serwer.js),
// a w przeglądarce PS4 wpisz adres pokazany poniżej. Komputer i PS4 muszą być w tej samej sieci.
var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');

var PORT = 8080;
var ROOT = __dirname;
var TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

http.createServer(function (req, res) {
  var url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  var file = path.normalize(path.join(ROOT, url));
  if (file.indexOf(ROOT) !== 0) { res.writeHead(403); return res.end(); }
  fs.readFile(file, function (err, data) {
    if (err) { res.writeHead(404); return res.end('Nie ma takiego pliku'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, function () {
  console.log('Jeleniowo Slash działa! Wpisz w przeglądarce PS4:');
  var nets = os.networkInterfaces();
  Object.keys(nets).forEach(function (name) {
    nets[name].forEach(function (n) {
      if (n.family === 'IPv4' && !n.internal) console.log('   http://' + n.address + ':' + PORT + '    (' + name + ')');
    });
  });
  console.log('Na tym komputerze: http://localhost:' + PORT);
  console.log('Zamknij to okno, żeby wyłączyć serwer.');
});
