/*
 * Jeleniowo Slash — przekaźnik do gry przez internet.
 *
 * Ten sam protokół co pokoje w serwer.js:
 *   gra:  wss://…/ws?host&room=ABCD&key=<klucz gospodarza>
 *   pad:  wss://…/ws?pad&room=ABCD&cid=<id urządzenia>
 * Każdy pokój (kod) to osobny Durable Object. Gra (gospodarz) wysyła {t:'info'} i stan gry {t:'st'}
 * (ten idzie tylko do gości, czyli padów z view = true). Pady i goście wysyłają {t:'in'} (s albo ss) i {t:'view'}.
 * Przekaźnik tylko je rozsyła, niczego nie zapisuje.
 * Używa WebSocket Hibernation API, więc pusty pokój nic nie kosztuje.
 */
import { DurableObject } from 'cloudflare:workers';

var MAX_PADS = 8;
var MAX_MSG = 512 * 1024;

export default {
  async fetch(req, env) {
    var url = new URL(req.url);
    if (url.pathname !== '/ws') {
      return new Response('Jeleniowo Slash — przekaźnik gry przez internet działa.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Potrzebny WebSocket', { status: 426 });
    var room = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (room.length < 4) return new Response('Zły kod gry', { status: 400 });
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(req);
  }
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); }

  open(tag, except) {
    return this.ctx.getWebSockets(tag).filter(function (w) { return w !== except && w.readyState === 1; });
  }
  att(ws) { return ws.deserializeAttachment() || {}; }
  host(except) { var h = this.open('host', except); return h[h.length - 1] || null; }
  toHost(obj, except) { var h = this.host(except); if (h) { try { h.send(JSON.stringify(obj)); } catch (e) {} } }
  viewers(except) { var self = this; return this.open('pad', except).filter(function (w) { return self.att(w).view; }).length; }

  async fetch(req) {
    var q = new URL(req.url).searchParams;
    var pair = new WebSocketPair(), client = pair[0], ws = pair[1];
    var i;
    if (q.has('host')) {
      var key = (q.get('key') || '').slice(0, 40);
      var old = this.open('host');
      this.ctx.acceptWebSocket(ws, ['host']);
      for (i = 0; i < old.length; i++) {
        if (this.att(old[i]).key !== key) { // kod zajęty przez inną grę
          ws.send(JSON.stringify({ t: 'taken' }));
          ws.close(4001, 'taken');
          return new Response(null, { status: 101, webSocket: client });
        }
      }
      ws.serializeAttachment({ role: 'host', key: key });
      for (i = 0; i < old.length; i++) { // ta sama gra z nowego okna albo po zerwaniu połączenia
        try { old[i].send(JSON.stringify({ t: 'replaced' })); old[i].close(4002, 'replaced'); } catch (e) {}
      }
      ws.send(JSON.stringify({ t: 'hello', urls: [], room: q.get('room') }));
      ws.send(JSON.stringify({ t: 'view', n: this.viewers() }));
    } else {
      var cid = (q.get('cid') || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || Math.random().toString(36).slice(2, 10);
      var pads = this.open('pad'), same = this.open('pad:' + cid);
      for (i = 0; i < same.length; i++) { try { same[i].send(JSON.stringify({ t: 'replaced' })); same[i].close(4003, 'again'); } catch (e) {} } // ten sam telefon ponownie — stare połączenie już się nie łączy
      if (pads.length - same.length >= MAX_PADS) {
        this.ctx.acceptWebSocket(ws, ['full']);
        ws.send(JSON.stringify({ t: 'full' }));
        ws.close(4004, 'full');
        return new Response(null, { status: 101, webSocket: client });
      }
      this.ctx.acceptWebSocket(ws, ['pad', 'pad:' + cid]);
      ws.serializeAttachment({ role: 'pad', cid: cid, view: false });
      ws.send(JSON.stringify({ t: 'hello', v: 'cf', host: !!this.host() }));
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) {
    var a = this.att(ws), i;
    if ((typeof msg === 'string' ? msg.length : msg.byteLength) > MAX_MSG) return;
    if (a.role === 'host') {
      if (ws !== this.host()) return;
      var pads = this.open('pad');
      if (typeof msg !== 'string') { // klatka obrazu (stara gra v0.2 — zostaje, dopóki ktoś ma ją w pamięci przeglądarki)
        for (i = 0; i < pads.length; i++) if (this.att(pads[i]).view) { try { pads[i].send(msg); } catch (e) {} }
        return;
      }
      if (msg.indexOf('{"t":"st"') === 0) { // stan gry dla gości: bez zmian
        for (i = 0; i < pads.length; i++) if (this.att(pads[i]).view) { try { pads[i].send(msg); } catch (e) {} }
        return;
      }
      var m; try { m = JSON.parse(msg); } catch (e) { return; }
      if (m.t === 'info') {
        for (i = 0; i < pads.length; i++) {
          var id = this.att(pads[i]).cid;
          try { pads[i].send(JSON.stringify({ t: 'me', st: m.st, diff: m.diff, hidden: !!m.hidden, cast: m.cast !== false, p: (m.pads && m.pads[id]) || null })); } catch (e) {}
        }
      }
      return;
    }
    if (a.role !== 'pad' || typeof msg !== 'string') return;
    var p; try { p = JSON.parse(msg); } catch (e) { return; }
    if (p.t === 'in') {
      var o = { t: 'in', id: a.cid };
      if (p.s && typeof p.s === 'object') o.s = p.s;
      if (p.ss && typeof p.ss === 'object') o.ss = p.ss;
      this.toHost(o);
    }
    else if (p.t === 'view') {
      a.view = !!p.on;
      ws.serializeAttachment(a);
      this.toHost({ t: 'view', n: this.viewers() });
    }
  }

  async webSocketClose(ws, code) {
    var a = this.att(ws);
    try { ws.close(1000, 'bye'); } catch (e) {}
    if (a.role === 'pad') {
      if (this.open('pad:' + a.cid, ws).length) return; // ten sam telefon już jest połączony od nowa
      this.toHost({ t: 'bye', id: a.cid }, ws);
      this.toHost({ t: 'view', n: this.viewers(ws) }, ws);
    }
  }

  async webSocketError(ws) { await this.webSocketClose(ws, 1006); }
}
