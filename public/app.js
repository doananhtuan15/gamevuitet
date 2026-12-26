'use strict';
const $ = s => document.querySelector(s);
const store = {
  get: k => { try { return localStorage.getItem('tet_' + k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem('tet_' + k) : localStorage.setItem('tet_' + k, v); } catch {} },
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n).toLocaleString('vi-VN');
const App = { st: null, game: null, tickets: [], session: null, skew: 0, sel: new Set(), local: {}, seen: new Set(), html: {} };
let ws, retry;

function connect(first) {
  clearTimeout(retry);
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => {
    if (first) send(first);
    else if (App.session) send({ type: 'resume', ...App.session });
  };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === 'joined') {
      App.session = { code: m.code, token: m.token };
      store.set('session', JSON.stringify(App.session));
      App.tickets = m.tickets;
      $('#home').hidden = true; $('#room').hidden = false; $('#top').hidden = false;
      send({ type: 'watch', game: App.game });
    } else if (m.type === 'state') { App.st = m; App.skew = m.now - Date.now(); render(); }
    else if (m.type === 'error') toast(m.msg);
    else if (m.type === 'gone') leaveLocal(m.msg);
  };
  ws.onclose = () => { if (App.session) { toast('Mất kết nối, đang nối lại…'); retry = setTimeout(() => connect(), 1500); } };
}
function send(o) { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); else toast('Chưa kết nối được máy chủ'); }
const act = (a, extra) => send({ type: 'act', game: App.game, a, ...extra });
function leaveLocal(msg) {
  App.session = null; App.game = null; App.st = null; store.set('session', null);
  clearTimeout(retry); ws?.close();
  $('#home').hidden = false; $('#room').hidden = true; $('#top').hidden = true;
  if (msg) toast(msg);
}
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2800); }
function setHTML(id, html) { if (App.html[id] !== html) { App.html[id] = html; $(id).innerHTML = html; } }

const P = id => App.st.room.players.find(p => p.id === id);
const nm = id => esc(P(id)?.name ?? '—');
const isHost = () => App.st.room.host === App.st.me;

function open(game) {
  App.game = game; App.sel.clear(); App.local = {}; App.html = {};
  $('#play').innerHTML = $('#controls').innerHTML = '';
  if (App.st) { App.st.table = null; render(); }
  send({ type: 'watch', game });
  scrollTo(0, 0);
}

function render() {
  const st = App.st;
  if (!st) return;
  const me = P(st.me);
  setHTML('#meinfo', `<b>${esc(me.name)}</b>${isHost() ? ' 👑' : ''}<br>🍂 ${money(me.coins)} · Phòng ${st.room.code}`);
  $('#back').hidden = !App.game;
  $('#lobby').hidden = !!App.game;
  $('#table').hidden = !App.game;
  const last = st.room.chat.at(-1);
  setHTML('#chatlist', st.room.chat.map(c => `<div><b>${esc(c.name)}:</b> ${esc(c.text)}</div>`).join(''));
  $('#chatnew').textContent = last && !$('.chat').open ? `· ${last.name}: ${last.text.slice(0, 30)}` : '';
  if (!App.game) return renderLobby();
  const t = st.table;
  if (!t || t.id !== App.game) return;
  setHTML('#controls', controls(t));
  GameUI[t.id].render(t);
  setHTML('#logbox', t.log.map(esc).slice(-4).join('<br>'));
  showResult(t);
}

function renderLobby() {
  const st = App.st;
  setHTML('#lobby', `<div class="card">
    <div class="roomcode">Mã phòng – gửi cho mọi người<b>${st.room.code}</b>
      <div class="row center"><button data-ui="copy">Sao chép link mời</button>${isHost() ? '<button data-ui="coins">Đặt lại Lá vàng</button>' : ''}<button data-ui="leave">Rời phòng</button></div></div>
    <div class="people">${st.room.players.map(p => `<span class="chip ${p.online ? '' : 'off'}">${p.id === st.room.host ? '👑 ' : ''}${esc(p.name)} · 🍂${money(p.coins)}</span>`).join('')}</div>
  </div>
  <div class="games">${Object.entries(GameUI).map(([id, g]) => {
    const s = st.summary[id];
    return `<button class="game ${s.phase === 'playing' ? 'live' : ''}" data-open="${id}"><i>${g.icon}</i>${g.name}<small>${s.phase === 'playing' ? 'Đang chơi' : s.n ? s.n + ' người trong bàn' : 'Bàn trống'}${s.mine ? ' · có bạn' : ''}</small></button>`;
  }).join('')}</div>`);
}

function controls(t) {
  const st = App.st, ui = GameUI[t.id], me = st.me, mine = t.seats.includes(me), playing = t.phase === 'playing', host = isHost();
  let h = `<div class="card"><h3>${ui.icon} ${ui.name}</h3>`;
  h += `<div class="people">${t.seats.map((id, i) => id ? `<span class="chip ${t.ready.includes(id) ? 'ok' : ''} ${P(id)?.online ? '' : 'off'}">${ui.seatNames ? ui.seatNames[i] + ': ' : ''}${nm(id)}${!playing && t.ready.includes(id) ? ' ✓' : ''}</span>` : '').join('') || '<span class="muted">Chưa ai vào bàn</span>'}</div><div class="row" style="margin-top:10px">`;
  if (!playing && !ui.noStart) {
    if (ui.seatNames) h += ui.seatNames.map((n, i) => t.seats[i] ? '' : `<button data-sit="${i}">Ngồi ghế ${n}</button>`).join('');
    else if (!mine && !ui.ownSeat) h += `<button class="primary" data-ui="sit">Vào bàn</button>`;
    if (mine) {
      h += `<button class="${t.ready.includes(me) ? '' : 'primary'}" data-ui="ready">${t.ready.includes(me) ? 'Bỏ sẵn sàng' : '✓ Sẵn sàng'}</button>`;
      if (!ui.ownSeat) h += `<button data-ui="stand">Rời bàn</button>`;
    }
    h += host ? `<button class="primary" data-ui="start">▶ Bắt đầu</button>` : '<span class="muted">Chủ phòng sẽ bấm bắt đầu</span>';
  }
  if (playing && host) h += `<button data-ui="skip">Bỏ lượt người vắng</button><button data-ui="cancel">Huỷ ván</button>`;
  h += '</div>';
  if (host) {
    h += `<div class="row" style="margin-top:8px"><label>Mức cược <select data-cfg="stake" ${playing ? 'disabled' : ''}>${[0, 1000, 2000, 5000, 10000, 20000].map(v => `<option value="${v}" ${t.config.stake === v ? 'selected' : ''}>${money(v)}</option>`).join('')}</select></label>${ui.config ? ui.config(t) : ''}</div>`;
  } else h += `<div class="muted" style="margin-top:6px">Mức cược: ${money(t.config.stake)} Lá vàng</div>`;
  return h + '</div>';
}

function showResult(t) {
  const r = t.result;
  if (!r || App.seen.has(r.id)) return;
  App.seen.add(r.id);
  const me = App.st.me, won = r.winners.includes(me), lost = r.losers.includes(me);
  $('#modalicon').textContent = won ? '🎉' : lost ? '😢' : '🧧';
  $('#modaltitle').textContent = won ? 'Chúc mừng, bạn thắng!' : lost ? 'Bạn thua ván này rồi' : r.title;
  $('#modalwho').textContent = (r.names.length ? '🏆 Người thắng: ' + r.names.join(', ') : 'Không ai thắng') + (won || lost ? ` · ${r.title}` : '');
  $('#modaltext').textContent = r.detail;
  $('#modal').hidden = false;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-open],[data-sit],[data-ui],[data-act]');
  if (!b || b.disabled) return;
  const d = b.dataset, game = App.game;
  if (d.open) return open(d.open);
  if (d.sit) return send({ type: 'sit', game, seat: Number(d.sit) });
  if (d.act) return act(d.act, d.args ? JSON.parse(d.args) : {});
  if (d.ui === 'copy') {
    const url = `${location.origin}/?phong=${App.st.room.code}`;
    navigator.clipboard?.writeText(url).then(() => toast('Đã sao chép link'), () => prompt('Link mời:', url)) ?? prompt('Link mời:', url);
  } else if (d.ui === 'leave') { send({ type: 'leave' }); }
  else if (d.ui === 'coins') { if (confirm('Đặt lại Lá vàng của mọi người về 100.000?')) send({ type: 'resetCoins' }); }
  else if (['sit', 'ready', 'stand', 'start', 'skip'].includes(d.ui)) send({ type: d.ui, game });
  else if (d.ui === 'cancel') { if (confirm('Huỷ ván và hoàn lại Lá vàng?')) send({ type: 'cancel', game }); }
  else GameUI[game]?.ui?.(d.ui, d, b);
});
document.addEventListener('change', e => {
  const c = e.target.closest('[data-cfg]');
  if (c) send({ type: 'config', game: App.game, key: c.dataset.cfg, value: c.type === 'checkbox' ? c.checked : c.value });
});
$('#back').onclick = () => open(null);
$('#modalok').onclick = () => { $('#modal').hidden = true; };
$('#chatform').onsubmit = e => { e.preventDefault(); send({ type: 'chat', text: $('#chattext').value }); $('#chattext').value = ''; };
function enter(type) {
  const name = $('#name').value.trim(), code = $('#code').value.trim();
  if (!name) return toast('Hãy đặt tên trước nhé');
  if (type === 'join' && !/^\d{6}$/.test(code)) return toast('Mã phòng gồm 6 chữ số');
  store.set('name', name);
  App.game = null; App.html = {};
  if (ws) { ws.onclose = null; ws.close(); }
  connect({ type, name, code });
}
$('#create').onclick = () => enter('create');
$('#joinform').onsubmit = e => { e.preventDefault(); enter('join'); };
setInterval(() => {
  for (const el of document.querySelectorAll('[data-deadline]'))
    el.textContent = Math.max(0, Math.ceil((Number(el.dataset.deadline) - Date.now() - App.skew) / 1000));
}, 250);

$('#name').value = store.get('name') || '';
const invited = new URLSearchParams(location.search).get('phong');
if (invited) $('#code').value = invited;
try {
  const s = JSON.parse(store.get('session'));
  if (s && (!invited || invited === s.code)) { App.session = s; connect(); }
} catch {}
