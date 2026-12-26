'use strict';
/* Giao diện từng trò. Dùng App, act, setHTML, nm, money... từ app.js */
const SUIT = ['♠', '♣', '♦', '♥'];
const playerLine = (id, extra, turn) => `<span class="chip ${turn ? 'turn' : ''}">${nm(id)} ${extra}</span>`;
const btn = (a, label, args, cls = '', off = false) => `<button class="${cls}" data-act="${a}" data-args='${JSON.stringify(args || {})}' ${off ? 'disabled' : ''}>${label}</button>`;
const card = (face, suit, attrs = '', cls = '') => `<button class="pc ${suit >= 2 ? 'red' : ''} ${cls}" ${attrs}>${face}<span>${SUIT[suit]}</span></button>`;
const select = (key, cur, opts) => `<select data-cfg="${key}">${opts.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const check = (key, cur, label) => `<label><input type="checkbox" data-cfg="${key}" ${cur ? 'checked' : ''}> ${label}</label>`;
const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/* ---------- LÔ TÔ ---------- */
const pairColor = i => `hsl(${Math.round(i * 137.5) % 360} ${i % 2 ? 70 : 55}% ${[72, 62, 81][i % 3]}%)`;
const ticketName = id => `${Math.floor(id / 2) + 1}${id % 2 ? 'B' : 'A'}`;
function ticketHTML(id, called) {
  const rows = App.tickets[id];
  let h = `<div class="ticket" style="--c:${pairColor(id >> 1)}"><h4>Vé ${ticketName(id)}`;
  const need = Math.min(...rows.map(r => r.filter(n => n && !called.has(n)).length));
  if (called.size) h += need === 1 ? ' · 🔥 đang chờ!' : need === 0 ? ' · KINH!' : '';
  h += '</h4>';
  for (let b = 0; b < 3; b++) h += '<div class="tg">' + rows.slice(b * 3, b * 3 + 3).flat().map(n => n ? `<b class="${called.has(n) ? 'hit' : ''}"><span>${n}</span></b>` : '<i></i>').join('') + '</div>';
  return h + '</div>';
}
let lastCalled = 0;
function speak(v) {
  const n = v.called.at(-1);
  if (v.called.length === lastCalled) return;
  const fresh = v.called.length === lastCalled + 1;
  lastCalled = v.called.length;
  if (fresh && store.get('voice') !== 'off' && window.speechSynthesis) {
    const u = new SpeechSynthesisUtterance('Số ' + n); u.lang = 'vi-VN';
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
}
const loto = {
  icon: '🎱', name: 'Lô tô', ownSeat: true,
  config(t) {
    let h = ` <label>Gọi số ${select('mode', t.config.mode, [['auto', 'Máy tự gọi'], ['host', 'Chủ phòng bấm'], ['delegate', 'Giao người khác']])}</label>`;
    if (t.config.mode === 'auto') h += ` <label>mỗi ${select('seconds', t.config.seconds, [3, 5, 7, 10].map(s => [s, s + ' giây']))}</label>`;
    if (t.config.mode === 'delegate') h += ` <label>Người gọi ${select('caller', t.config.caller, [['', '— chọn —'], ...App.st.room.players.map(p => [p.id, esc(p.name)])])}</label>`;
    return h;
  },
  render(t) {
    const v = t.v, me = App.st.me, called = new Set(v.called), mine = v.picks[me] || [], playing = t.phase === 'playing';
    speak(v);
    let h = '';
    if (playing || v.called.length) {
      const caller = t.config.mode === 'delegate' && t.config.caller ? t.config.caller : App.st.room.host;
      h += `<div class="card"><div class="current">${v.called.at(-1) ?? '…'}</div>
      <p class="row center">Vừa gọi: ${v.called.slice(-6, -1).reverse().join(' · ') || '—'} <b>(${v.called.length}/90)</b></p>
      <div class="row center">${playing && t.config.mode !== 'auto' && (me === caller || isHost()) ? btn('call', '📣 Gọi số', {}, 'primary') : ''}
      <button data-ui="voice">${store.get('voice') === 'off' ? '🔇 Bật đọc số' : '🔊 Tắt đọc số'}</button><span>Hũ: 🍂 ${money(v.pot)}</span></div>
      <div class="board">${Array.from({ length: 90 }, (_, i) => `<span class="${called.has(i + 1) ? 'hit' : ''}">${i + 1}</span>`).join('')}</div></div>`;
    }
    if (mine.length) h += `<div class="tickets">${mine.map(id => ticketHTML(id, called)).join('')}</div>`;
    if (!playing) {
      const owner = {};
      for (const [p, ids] of Object.entries(v.picks)) ids.forEach(id => { owner[id] = p; });
      h += `<div class="card"><h3>Chọn vé (tối đa 2 vé, cùng màu hay khác màu đều được)</h3><p class="muted">Vé A và B cùng màu gộp lại đủ 90 số. Bấm lần nữa để trả vé.</p><div class="pairs">${Array.from({ length: 40 }, (_, i) =>
        `<div class="pair" style="--c:${pairColor(i)}">${[2 * i, 2 * i + 1].map(id => btn('pick', owner[id] ? (owner[id] === me ? '✓ ' + ticketName(id) : nm(owner[id])) : ticketName(id), { id }, owner[id] === me ? 'mine' : '', owner[id] && owner[id] !== me)).join('')}</div>`).join('')}</div></div>`;
    }
    setHTML('#play', h);
  },
  ui(name) { if (name === 'voice') { store.set('voice', store.get('voice') === 'off' ? 'on' : 'off'); App.html = {}; render(); } },
};

/* ---------- CÁ NGỰA ---------- */
const SEATS = ['Long', 'Lân', 'Quy', 'Phụng'];
const HCOL = ['#c62828', '#2e7d32', '#e09b00', '#1565c0'];
const PATH = (() => {   // 52 ô, ngược chiều kim đồng hồ, bắt đầu ở ô VÀO của Long
  const p = [[0, 7], [0, 8]];
  const line = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) p.push([x + dx * i, y + dy * i]); };
  line(1, 8, 1, 0, 5); line(6, 9, 0, 1, 6); p.push([7, 14]); line(8, 14, 0, -1, 6); line(9, 8, 1, 0, 6);
  p.push([14, 7]); line(14, 6, -1, 0, 6); line(8, 5, 0, -1, 6); p.push([7, 0]); line(6, 0, 0, 1, 6); line(5, 6, -1, 0, 6);
  return p;
})();
const HOME = [k => [k, 7], k => [7, 14 - k], k => [14 - k, 7], k => [7, k]];
const YARD = [[0, 9], [9, 9], [9, 0], [0, 0]];
function horseXY(s, i, h) {
  if (h.z === 'track') return PATH[(s * 13 + 1 + h.p) % 52];
  if (h.z === 'home') return HOME[s](h.k);
  return [YARD[s][0] + 1.5 + (i % 2) * 2, YARD[s][1] + 1.5 + (i >> 1) * 2];
}
function boardSVG(v, t) {
  const U = 40, mySeat = t.seats.indexOf(App.st.me);
  const rect = (x, y, fill, extra = '') => `<rect x="${x * U + 1}" y="${y * U + 1}" width="${U - 2}" height="${U - 2}" rx="6" fill="${fill}" stroke="#a5825a" ${extra}/>`;
  const text = (x, y, s, size = 13, fill = '#3a1c16') => `<text x="${x * U + U / 2}" y="${y * U + U / 2}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="800" fill="${fill}">${s}</text>`;
  let s = `<svg class="horseboard" viewBox="0 0 600 600"><rect width="600" height="600" rx="16" fill="#f6e7c4"/>`;
  YARD.forEach(([x, y], k) => {
    s += `<rect x="${x * U + 4}" y="${y * U + 4}" width="232" height="232" rx="24" fill="${HCOL[k]}" opacity="${t.seats[k] ? .25 : .1}"/>`;
    s += text(x + 2.5, y + .5, SEATS[k] + (t.seats[k] ? ' · ' + esc((P(t.seats[k])?.name || '').slice(0, 10)) : ''), 18, HCOL[k]);
  });
  PATH.forEach(([x, y], i) => {
    const seat = Math.floor(i / 13), off = i % 13;
    if (off === 1) s += rect(x, y, HCOL[seat], 'style="stroke:#fff;stroke-width:4"') + text(x, y, '★', 18, '#fff');
    else s += rect(x, y, off === 0 ? '#ffe9a8' : '#fffdf6') + (off === 0 ? text(x, y, 'VÀO', 12, HCOL[seat]) : '');
  });
  for (let k = 0; k < 4; k++) for (let n = 1; n <= 6; n++) { const [x, y] = HOME[k](n); s += rect(x, y, HCOL[k], 'fill-opacity=".35"') + text(x, y, n, 17, HCOL[k]); }
  s += text(7, 7, '🧧', 34);
  (v.horses || []).forEach((hs, k) => hs?.forEach((h, i) => {
    const [x, y] = horseXY(k, i, h);
    const n = v.turn === mySeat && k === mySeat && t.phase === 'playing' ? v.moves?.findIndex(m => m.i === i || (m.kind === 'exit' && h.z === 'yard')) ?? -1 : -1;
    s += `<g ${n >= 0 ? `class="pick" data-act="move" data-args='{"n":${n}}'` : ''}><circle cx="${x * U + 20}" cy="${y * U + 20}" r="16" fill="${HCOL[k]}" stroke="${n >= 0 ? '#111' : '#fff'}" stroke-width="3"/>${text(x, y, '♞', 20, '#fff')}</g>`;
  }));
  return s + '</svg>';
}
const cangua = {
  icon: '🐎', name: 'Cá ngựa', seatNames: SEATS,
  config: t => t.phase === 'playing' ? '' : [['payExit', 'Ăn lá khi xuất chuồng'], ['payEnter', 'Khi vào chuồng'], ['paySix', 'Khi lên ô 6'], ['payKick', 'Khi đá ngựa'], ['footDouble', 'Chân chuồng ×2']].map(([k, l]) => check(k, t.config[k], l)).join(' '),
  render(t) {
    const v = t.v;
    if (!v.horses) return setHTML('#play', `<div class="card">${boardSVG({}, t)}<p class="muted">Ngồi vào ghế, bấm Sẵn sàng. Cần 2–4 người.</p></div>`);
    const mine = t.seats[v.turn] === App.st.me, mySeat = t.seats.indexOf(App.st.me), playing = t.phase === 'playing';
    let h = '<div class="card">';
    if (playing) h += `<h3 style="color:${HCOL[v.turn]}">Lượt ${SEATS[v.turn]} – ${nm(t.seats[v.turn])}${v.deadline ? ` · tự tung sau <span data-deadline="${v.deadline}"></span>s` : ''}</h3>`;
    if (v.dice) h += `<div class="dice ${App.local.roll !== v.rollId ? 'shake' : ''}">${FACES[v.dice[0] - 1]} ${FACES[v.dice[1] - 1]} <small style="font-size:22px">= ${v.dice[0] + v.dice[1]}</small></div>`;
    App.local.roll = v.rollId;
    h += '<div class="row center">';
    if (playing && mine && !v.moves) h += btn('roll', '🎲 Tung xúc xắc', {}, 'primary');
    if (playing && mine && v.moves) h += v.moves.map((m, n) => {
      const hs = v.horses[v.turn][m.i];
      const label = m.kind === 'exit' ? 'Xuất chuồng' : m.kind === 'move' ? `Ngựa ${m.i + 1} đi ${v.dice[0] + v.dice[1]} ô` : m.kind === 'enter' ? `Ngựa ${m.i + 1} vào chuồng ô ${m.k}` : `Ngựa ${m.i + 1}: ô ${hs.k} → ${m.k}${m.kind === 'raise' ? ' (đôi)' : ''}`;
      return btn('move', label, { n }, 'primary');
    }).join('');
    if (playing && mySeat >= 0 && !v.out.includes(mySeat) && !v.rank.includes(mySeat)) h += '<button data-ui="surrender">Xin thua</button>';
    h += `</div>${boardSVG(v, t)}</div>`;
    setHTML('#play', h);
  },
  ui(name) { if (name === 'surrender' && confirm('Bạn chắc chắn xin thua?')) act('surrender'); },
};

/* ---------- TIẾN LÊN ---------- */
const TL = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const tlCard = (c, attrs, cls) => card(TL[c >> 2], c & 3, attrs, cls);
const tienlen = {
  icon: '🃏', name: 'Tiến lên miền Nam',
  render(t) {
    const v = t.v;
    if (!v.counts) return setHTML('#play', '<div class="card muted">2–4 người, mỗi người 13 lá. Ván đầu người giữ lá nhỏ nhất đi trước.</div>');
    for (const c of App.sel) if (!v.hand?.includes(c)) App.sel.delete(c);
    const playing = t.phase === 'playing', mine = playing && v.turn === App.st.me;
    let h = `<div class="card"><div class="people">${Object.entries(v.counts).map(([id, n]) => playerLine(id, `🂠 ${n}${v.passed.includes(id) ? ' · bỏ' : ''}`, playing && v.turn === id)).join('')}</div>
      <p style="text-align:center">${v.last ? nm(v.last.by) + ' đánh' : 'Vòng mới'}</p><div class="hand">${v.last ? v.last.cards.map(c => tlCard(c)).join('') : ''}</div></div>`;
    if (v.hand) h += `<div class="card"><div class="hand">${v.hand.map(c => tlCard(c, `data-ui="sel" data-c="${c}"`, App.sel.has(c) ? 'sel' : '')).join('')}</div>
      <div class="row center" style="margin-top:12px"><button class="primary" data-ui="play" ${mine && App.sel.size ? '' : 'disabled'}>Đánh</button>${btn('pass', 'Bỏ lượt', {}, '', !mine || !v.last)}<button data-ui="clear">Bỏ chọn</button></div></div>`;
    setHTML('#play', h);
  },
  ui(name, d) {
    if (name === 'sel') { const c = Number(d.c); App.sel.has(c) ? App.sel.delete(c) : App.sel.add(c); }
    if (name === 'clear') App.sel.clear();
    if (name === 'play') return act('play', { cards: [...App.sel] });
    render();
  },
};

/* ---------- XÌ DÁCH ---------- */
const XD = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const xidach = {
  icon: '♠️', name: 'Xì dách',
  config: t => t.phase === 'playing' ? '' : ` <label>Nhà cái ${select('dealer', t.config.dealer, [['', 'Người vào bàn đầu'], ...t.seats.map(id => [id, nm(id)])])}</label>`,
  render(t) {
    const v = t.v, me = App.st.me;
    if (!v.hands) return setHTML('#play', '<div class="card muted">2–10 người, một người làm cái. Con cần từ 16 điểm, cái từ 15 điểm mới được dằn.</div>');
    const ids = Object.keys(v.hands).sort((a, b) => (b === me) - (a === me));
    let h = '<div class="card">' + ids.map(id => `<div class="seat">${playerLine(id, (id === v.dealer ? '· 🎩 Cái' : '') + (id === me ? ` · ${v.myText}` : ''), v.turn === id)}<div class="hand">${v.hands[id].map(c => c < 0 ? '<span class="pc back"></span>' : card(XD[c >> 2], c & 3)).join('')}</div></div>`).join('');
    if (v.turn === me) h += `<div class="row center" style="margin-top:12px">${btn('hit', 'Rút bài', {}, 'primary')}${btn('stay', 'Dằn (đủ rồi)')}</div>`;
    setHTML('#play', h + '</div>');
  },
};

/* ---------- BẦU CUA ---------- */
const GOURD = '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M30 14c-9 0-13 9-9 17-10 4-15 12-15 21 0 11 11 16 24 16s24-5 24-16c0-9-5-17-15-21 4-8 0-17-9-17z" fill="#7cb342"/><path d="M30 14c0-6 3-9 9-10" stroke="#5d4037" stroke-width="4" fill="none"/></svg>';
const BC = [['Nai', '<i>🦌</i>'], ['Bầu', GOURD], ['Gà', '<i>🐓</i>'], ['Cá', '<i>🐟</i>'], ['Cua', '<i>🦀</i>'], ['Tôm', '<i>🦐</i>']];
const baucua = {
  icon: '🦀', name: 'Bầu cua', noStart: true,
  render(t) {
    const v = t.v, me = App.st.me, chip = App.local.chip || 1000;
    const mine = v.bets[me] || [];
    let h = `<div class="card"><div class="die3 ${App.local.roll !== undefined && App.local.roll !== v.rollId ? 'shake' : ''}">${(v.dice || [1, 4, 5]).map(d => `<div>${BC[d][1]}</div>`).join('')}</div>`;
    App.local.roll = v.rollId;
    h += `<p class="row center">Chọn mức: ${[1000, 5000, 10000, 20000].map(c => `<button class="${chip === c ? 'primary' : ''}" data-ui="chip" data-v="${c}">${money(c)}</button>`).join('')}</p>
    <div class="bc">${BC.map(([n, icon], f) => {
      const total = Object.values(v.bets).reduce((s, b) => s + b[f], 0);
      return `<button data-act="bet" data-args='{"face":${f},"amt":${chip}}'>${icon}<b>${n}</b><small>Bạn: ${money(mine[f] || 0)} · Cả bàn: ${money(total)}</small></button>`;
    }).join('')}</div>
    <div class="row center" style="margin-top:10px">${btn('clear', 'Rút lại cược')}${isHost() ? btn('roll', '🎲 Lắc!', {}, 'primary') : '<span class="muted">Chủ phòng làm cái, bấm lắc</span>'}</div>
    <div class="people">${Object.entries(v.bets).map(([id, b]) => playerLine(id, '🍂 ' + money(b.reduce((a, c) => a + c, 0)))).join('')}</div></div>`;
    setHTML('#play', h);
  },
  ui(name, d) { if (name === 'chip') { App.local.chip = Number(d.v); render(); } },
};

/* ---------- BÀI MÀU ---------- */
const UNOV = { skip: '⊘', rev: '⇄', wild: '★' };
const COLORS = ['Đỏ', 'Vàng', 'Xanh lá', 'Xanh dương'];
const unoCard = (c, attrs = '', cls = '') => `<button class="uc u${c.c} ${cls}" ${attrs}>${UNOV[c.v] || c.v}</button>`;
const mau = {
  icon: '🎴', name: 'Bài Màu (kiểu Uno)',
  render(t) {
    const v = t.v, me = App.st.me;
    if (!v.counts) return setHTML('#play', '<div class="card muted">2–10 người, mỗi người 7 lá. Đánh cùng màu hoặc cùng số. Còn 1 lá nhớ hô "Một lá!".</div>');
    const playing = t.phase === 'playing', mine = playing && v.turn === me;
    let h = `<div class="card"><div class="people">${Object.entries(v.counts).map(([id, n]) => playerLine(id, `🂠 ${n}`, playing && v.turn === id)).join('')}</div>
      <p style="text-align:center">Màu hiện tại: <b>${COLORS[v.color]}</b> · Chiều ${v.dir > 0 ? '→' : '←'}</p><div class="hand">${unoCard(v.top)}</div></div>`;
    if (v.hand) {
      h += '<div class="card">';
      if (App.local.wild != null && mine) h += `<div class="row center">Chọn màu: ${COLORS.map((c, i) => `<button class="u${i}" style="color:#fff" data-ui="color" data-v="${i}">${c}</button>`).join('')}</div>`;
      h += `<div class="hand">${v.hand.slice().sort((a, b) => a.c - b.c || a.v.localeCompare(b.v)).map(c => unoCard(c, `data-ui="card" data-id="${c.id}" data-w="${c.c === 4 ? 1 : ''}" ${playing && v.playable.includes(c.id) ? '' : 'disabled'}`, v.playable.includes(c.id) ? 'can' : '')).join('')}</div>
      <div class="row center" style="margin-top:10px">${v.drawn ? btn('pass', 'Giữ lá vừa rút, qua lượt') : btn('draw', 'Rút 1 lá', {}, 'primary', !mine)}
      ${btn('say', v.said ? '✓ Đã hô' : '☝️ Một lá!', {}, '', !playing || v.hand.length > 2 || v.said)}
      ${v.catchable && v.catchable !== me ? btn('catch', 'Bắt lỗi ' + nm(v.catchable) + '!', {}, 'primary') : ''}</div></div>`;
    }
    setHTML('#play', h);
  },
  ui(name, d) {
    if (name === 'card') {
      if (d.w) { App.local.wild = Number(d.id); return render(); }
      App.local.wild = null; act('play', { id: Number(d.id) });
    }
    if (name === 'color') { act('play', { id: App.local.wild, color: Number(d.v) }); App.local.wild = null; }
  },
};

/* ---------- Ô ĂN QUAN ---------- */
const oanquan = {
  icon: '🪨', name: 'Ô ăn quan',
  render(t) {
    const v = t.v, me = App.st.me;
    if (!v.dan) return setHTML('#play', '<div class="card muted">2 người. Mỗi ô dân 5 quân, mỗi ô quan 1 quan (10 điểm).</div>');
    const side = t.seats.indexOf(me), flip = side === 1, playing = t.phase === 'playing', mine = playing && side === v.turn;
    const cell = (i, quan) => `<button class="${quan ? 'quan' : ''} ${mine && !quan && (side === 0 ? i < 6 : i > 6) ? 'mine' : ''} ${App.local.cell === i ? 'sel' : ''} ${v.path.includes(i) ? 'path' : ''}" data-ui="cell" data-i="${i}">
      <b>${v.quan[i] ? '🟤' : ''}${v.dan[i]}</b><small>${'●'.repeat(Math.min(v.dan[i], 12))}</small></button>`;
    // người xem phía dưới luôn đi từ trái sang phải
    const bottom = flip ? [7, 8, 9, 10, 11] : [1, 2, 3, 4, 5], top = flip ? [5, 4, 3, 2, 1] : [11, 10, 9, 8, 7];
    let h = `<div class="card"><div class="people">${t.seats.map((id, i) => playerLine(id, `· ${v.score[i]} điểm`, playing && v.turn === i)).join('')}</div><p></p>
      <div class="oaq">${cell(flip ? 6 : 0, true)}${top.map(i => cell(i)).join('')}${cell(flip ? 0 : 6, true)}${bottom.map(i => cell(i)).join('')}</div>`;
    if (mine) h += App.local.cell != null
      ? `<div class="row center" style="margin-top:10px"><button class="primary" data-ui="dir" data-v="left">⬅ Rải sang trái</button><button class="primary" data-ui="dir" data-v="right">Rải sang phải ➡</button></div>`
      : '<p style="text-align:center">Chọn một ô vàng bên phía bạn</p>';
    setHTML('#play', h + '</div>');
  },
  ui(name, d) {
    const v = App.st.table.v, side = App.st.table.seats.indexOf(App.st.me);
    if (name === 'cell') {
      const i = Number(d.i);
      if (side === v.turn && (side === 0 ? i > 0 && i < 6 : i > 6) && v.dan[i]) { App.local.cell = i; render(); }
    }
    // ô ở hàng dưới tăng chỉ số từ trái sang phải với cả hai bên
    if (name === 'dir') { act('sow', { cell: App.local.cell, dir: d.v === 'right' ? 1 : -1 }); App.local.cell = null; }
  },
};

const GameUI = { loto, cangua, tienlen, xidach, baucua, mau, oanquan };
