'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { rnd, START_COINS, STEP } = require('./games/common');

const GAMES = {
  loto: require('./games/loto'), cangua: require('./games/cangua'), tienlen: require('./games/tienlen'),
  xidach: require('./games/xidach'), baucua: require('./games/baucua'), mau: require('./games/mau'),
  oanquan: require('./games/oanquan'),
};
const MAX_PLAYERS = 20;
const EMOTES = ['😂', '👏', '🎉', '😱', '😭', '😡', '🧧', '❤️'];
const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (p === '/health') { res.end('ok'); return; }
  if (p === '/') p = '/index.html';
  const file = path.join(PUB, path.normalize(p));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Không tìm thấy'); }
    res.writeHead(200, { 'Content-Type': (MIME[path.extname(file)] || 'application/octet-stream') + (/\.(html|js|css|json|svg)$/.test(file) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const rooms = new Map();

function newTable(id) {
  const g = GAMES[id];
  const t = { id, seats: [], ready: new Set(), phase: 'lobby', result: null, deltas: {}, config: { ...g.config }, s: {}, log: [] };
  if (g.init) g.init(t);
  return t;
}
function newRoom() {
  let code;
  do code = String(100000 + rnd(900000)); while (rooms.has(code));
  const room = { code, host: null, players: new Map(), tables: {}, chat: [], touched: Date.now() };
  for (const id in GAMES) room.tables[id] = newTable(id);
  rooms.set(code, room);
  return room;
}

function context(room, t) {
  const P = id => room.players.get(id);
  const move = (from, to, amt) => {
    if (!amt) return;
    for (const [id, v] of [[from, -amt], [to, amt]]) {
      if (id && P(id)) { P(id).coins += v; t.deltas[id] = (t.deltas[id] || 0) + v; }
    }
  };
  return {
    pay: move,                                  // from/to = null => ngân hàng
    coins: id => P(id)?.coins ?? 0,
    name: id => P(id)?.name ?? '?',
    online: id => !!P(id)?.ws,
    host: room.host,
    anyWatching: () => [...room.players.values()].some(p => p.ws),
    log: msg => { t.log.push(msg); if (t.log.length > 40) t.log.shift(); },
    finish(winners, title, detail, losers, podium) {
      t.phase = 'ended';
      t.ready.clear();
      t.result = { id: crypto.randomUUID(), winners, losers: losers || t.seats.filter(i => i && !winners.includes(i)), title, detail: detail || '', names: winners.map(i => this.name(i)), podium: podium || null };
      t.deltas = {};
    },
  };
}

function sit(t, pid, seat) {
  const g = GAMES[t.id];
  if (t.phase === 'playing') throw new Error('Ván đang diễn ra, chờ ván sau nhé');
  if (g.namedSeats) {
    if (!Number.isInteger(seat) || seat < 0 || seat >= g.max) throw new Error('Hãy chọn một ghế');
    if (t.seats[seat] && t.seats[seat] !== pid) throw new Error('Ghế đã có người');
    const old = t.seats.indexOf(pid);
    if (old >= 0) t.seats[old] = null;
    t.seats[seat] = pid;
  } else if (!t.seats.includes(pid)) {
    if (t.seats.length >= g.max) throw new Error('Bàn đã đủ người');
    t.seats.push(pid);
  }
}
function stand(t, pid) {
  const i = t.seats.indexOf(pid);
  if (i < 0) return;
  if (GAMES[t.id].namedSeats) t.seats[i] = null; else t.seats.splice(i, 1);
  t.ready.delete(pid);
}
const seated = t => t.seats.filter(Boolean);

function cancel(room, t) {
  for (const id in t.deltas) if (room.players.has(id)) room.players.get(id).coins -= t.deltas[id];
  t.deltas = {};
  t.phase = 'lobby';
  t.ready.clear();
  t.result = null;
  const g = GAMES[t.id];
  if (g.reset) g.reset(t);
}

function handle(room, pid, m) {
  const me = room.players.get(pid);
  const isHost = room.host === pid;
  const needHost = () => { if (!isHost) throw new Error('Chỉ chủ phòng làm được việc này'); };

  if (m.type === 'watch') { me.watch = GAMES[m.game] && Object.hasOwn(GAMES, m.game) ? m.game : null; return; }
  if (m.type === 'chat') {
    const text = String(m.text || '').trim().slice(0, 120);
    if (text) { room.chat.push({ name: me.name, text }); if (room.chat.length > 30) room.chat.shift(); }
    return;
  }
  if (m.type === 'emote') {
    if (!EMOTES.includes(m.e) || Date.now() - (me.emoteAt || 0) < 800) return;
    me.emoteAt = Date.now();
    for (const p of room.players.values()) send(p.ws, { type: 'emote', e: m.e, name: me.name });
    return;
  }
  if (m.type === 'lixi') {
    needHost();
    if (Date.now() - (room.lixiAt || 0) < 60000) throw new Error('Mỗi phút chỉ phát lì xì một lần');
    room.lixiAt = Date.now();
    for (const p of room.players.values()) {
      const amt = (1 + rnd(20)) * STEP;
      p.coins += amt;
      send(p.ws, { type: 'lixi', amt });
    }
    return;
  }
  if (m.type === 'resetCoins') { needHost(); for (const p of room.players.values()) p.coins = START_COINS; return; }

  if (typeof m.game !== 'string' || !Object.hasOwn(GAMES, m.game)) throw new Error('Trò chơi không tồn tại');
  const g = GAMES[m.game];
  const t = room.tables[m.game];
  const ctx = context(room, t);

  switch (m.type) {
    case 'sit': sit(t, pid, m.seat); break;
    case 'stand':
      if (t.phase === 'playing') throw new Error('Đang trong ván, chưa rời ghế được');
      stand(t, pid); if (g.onStand) g.onStand(t, pid); break;
    case 'ready':
      if (t.phase === 'playing') return;
      if (!t.seats.includes(pid)) throw new Error('Bạn chưa vào bàn');
      t.ready.has(pid) ? t.ready.delete(pid) : t.ready.add(pid);
      break;
    case 'config':
      needHost();
      if (t.phase === 'playing' && !g.liveConfig?.includes(m.key)) throw new Error('Không đổi được khi đang chơi');
      if (!Object.hasOwn(t.config, m.key)) return;
      if (m.key === 'stake') {
        const v = Math.round(Number(m.value) / STEP) * STEP;
        t.config.stake = Number.isFinite(v) ? Math.min(100000, Math.max(0, v)) : STEP;
      } else if (typeof t.config[m.key] === 'boolean') t.config[m.key] = !!m.value;
      else if (typeof t.config[m.key] === 'number') t.config[m.key] = Math.min(20, Math.max(2, Number(m.value) || 5));
      else t.config[m.key] = String(m.value).slice(0, 40);
      break;
    case 'start': {
      needHost();
      if (t.phase === 'playing') return;
      const list = seated(t);
      if (list.length < g.min) throw new Error(`Cần ít nhất ${g.min} người vào bàn`);
      const waiting = list.filter(id => id !== pid && !t.ready.has(id));
      if (waiting.length) throw new Error('Còn chờ sẵn sàng: ' + waiting.map(ctx.name).join(', '));
      t.phase = 'playing'; t.result = null; t.deltas = {}; t.log = [];
      try { g.start(t, ctx); } catch (e) { t.phase = 'lobby'; throw e; }
      break;
    }
    case 'cancel':
      needHost();
      if (t.phase !== 'playing') return;
      cancel(room, t); break;
    case 'skip':
      needHost();
      if (t.phase !== 'playing' || !g.skip) return;
      g.skip(t, ctx); break;
    case 'act':
      if (t.phase !== 'playing' && !g.anyPhase?.includes(m.a)) throw new Error('Ván chưa bắt đầu');
      g.act(t, pid, m, ctx); break;
  }
}

function snapshot(room, pid) {
  const me = room.players.get(pid);
  const players = [...room.players].map(([id, p]) => ({ id, name: p.name, coins: p.coins, online: !!p.ws }));
  const summary = {};
  for (const id in room.tables) {
    const t = room.tables[id];
    summary[id] = { phase: t.phase, n: seated(t).length, mine: t.seats.includes(pid) };
  }
  let table = null;
  if (me.watch) {
    const t = room.tables[me.watch];
    const g = GAMES[me.watch];
    table = {
      id: t.id, seats: t.seats.slice(), ready: [...t.ready], phase: t.phase, result: t.result, config: t.config, log: t.log.slice(-8),
      min: g.min, max: g.max, v: g.view(t, pid),
    };
  }
  return { type: 'state', now: Date.now(), me: pid, room: { code: room.code, host: room.host, players, chat: room.chat.slice(-15) }, summary, table };
}

const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
function broadcast(room) {
  for (const [id, p] of room.players) if (p.ws) send(p.ws, snapshot(room, id));
}

const wss = new WebSocketServer({ server, maxPayload: 4096 });
wss.on('connection', ws => {
  const RATE = Number(process.env.RATE) || 40;
  let room = null, pid = null, budget = RATE;
  const refill = setInterval(() => { budget = RATE; }, 2000);
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    if (--budget < 0) return;
    try {
      const m = JSON.parse(raw);
      if (!m || typeof m !== 'object') return;
      if (m.type === 'create' || m.type === 'join' || m.type === 'resume') {
        if (room) return;
        const name = String(m.name || '').trim().slice(0, 16);
        let target;
        if (m.type === 'create') {
          if (!name) throw new Error('Hãy nhập tên hiển thị');
          if (rooms.size >= 500) throw new Error('Máy chủ đang đầy phòng');
          target = newRoom();
        } else target = rooms.get(String(m.code));
        if (!target) return send(ws, { type: 'gone', msg: 'Không tìm thấy phòng này' });
        let found = m.token && [...target.players].find(([, p]) => p.token === m.token);
        if (found) {
          pid = found[0];
          const p = found[1];
          if (p.ws && p.ws !== ws) { send(p.ws, { type: 'gone', msg: 'Bạn đã mở phòng ở một tab khác' }); p.ws.close(); }
          p.ws = ws; p.since = null;
        } else {
          if (m.type === 'resume') return send(ws, { type: 'gone', msg: 'Phiên chơi đã hết hạn' });
          if (!name) throw new Error('Hãy nhập tên hiển thị');
          if (target.players.size >= MAX_PLAYERS) throw new Error(`Phòng đã đủ ${MAX_PLAYERS} người`);
          if ([...target.players.values()].some(p => p.name.toLowerCase() === name.toLowerCase())) throw new Error('Tên này đã có người dùng trong phòng');
          pid = crypto.randomUUID().slice(0, 8);
          target.players.set(pid, { name, token: crypto.randomUUID(), coins: START_COINS, ws, watch: null });
        }
        room = target;
        if (!room.host) room.host = pid;
        send(ws, { type: 'joined', code: room.code, token: room.players.get(pid).token, tickets: GAMES.loto.tickets(room.tables.loto) });
        broadcast(room);
        return;
      }
      if (!room || room.players.get(pid)?.ws !== ws) return;
      room.touched = Date.now();
      if (m.type === 'leave') {
        const playing = Object.values(room.tables).some(t => t.phase === 'playing' && t.seats.includes(pid));
        if (!playing) {
          for (const t of Object.values(room.tables)) { stand(t, pid); GAMES[t.id].onStand?.(t, pid); }
          room.players.delete(pid);
          if (room.host === pid) room.host = [...room.players].find(([, p]) => p.ws)?.[0] || [...room.players.keys()][0] || null;
        } else room.players.get(pid).ws = null;
        send(ws, { type: 'gone', msg: '' });
        broadcast(room);
        room = null;
        return;
      }
      handle(room, pid, m);
      broadcast(room);
    } catch (e) {
      if (!(e instanceof SyntaxError)) send(ws, { type: 'error', msg: e.message });
      if (room) send(ws, snapshot(room, pid));
    }
  });
  ws.on('close', () => {
    clearInterval(refill);
    const p = room?.players.get(pid);
    if (p && p.ws === ws) { p.ws = null; p.since = Date.now(); broadcast(room); }
  });
  ws.on('error', () => {});
});

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    let changed = false;
    const online = [...room.players].filter(([, p]) => p.ws);
    if (online.length) room.touched = now;
    else if (now - room.touched > 2 * 3600e3) { rooms.delete(code); continue; }
    const h = room.players.get(room.host);
    if (online.length && (!h || (!h.ws && now - h.since > 60000))) { room.host = online[0][0]; changed = true; }
    for (const t of Object.values(room.tables)) {
      const g = GAMES[t.id];
      if (t.phase === 'playing' && g.tick && online.length) {
        try { if (g.tick(t, now, context(room, t))) changed = true; } catch (e) { console.error(e); }
      }
    }
    if (changed) broadcast(room);
  }
}, 500);
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
}, 25000);

server.listen(PORT, () => {
  console.log(`Sảnh Tết đang chạy: http://localhost:${PORT}`);
  for (const list of Object.values(require('os').networkInterfaces()))
    for (const i of list) if (i.family === 'IPv4' && !i.internal) console.log(`  Điện thoại cùng Wi-Fi mở: http://${i.address}:${PORT}`);
});
