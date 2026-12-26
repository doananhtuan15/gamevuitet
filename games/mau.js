'use strict';
const { shuffle, fail } = require('./common');
// Bài Màu (luật kiểu UNO). lá: {id,c:0..3|4,v:'0'..'9'|'skip'|'rev'|'+2'|'wild'|'+4'}
function deck() {
  const d = []; let id = 0;
  for (let c = 0; c < 4; c++) for (const v of ['0', ...[...'123456789', 'skip', 'rev', '+2'].flatMap(x => [x, x])]) d.push({ id: id++, c, v });
  for (let i = 0; i < 4; i++) d.push({ id: id++, c: 4, v: 'wild' }, { id: id++, c: 4, v: '+4' });
  return shuffle(d);
}
function draw(t, pid, n) {
  const s = t.s; let got = null;
  for (let i = 0; i < n; i++) {
    if (!s.draw.length) { const top = s.pile.pop(); s.draw = shuffle(s.pile); s.pile = [top]; }
    got = s.draw.pop();
    if (!got) break;
    s.hands[pid].push(got);
  }
  s.said.delete(pid);
  return got;
}
const step = (t, from, k = 1) => t.seats[(((t.seats.indexOf(from) + k * t.s.dir) % t.seats.length) + t.seats.length) % t.seats.length];
function turnTo(t, p) { t.s.turn = p; t.s.drawn = null; t.s.since = Date.now(); }
const can = (t, pid, card) => {
  const s = t.s, top = s.pile[s.pile.length - 1];
  if (s.drawn != null && card.id !== s.drawn) return false;
  if (card.v === '+4') return !s.hands[pid].some(x => x.c === s.color);
  return card.c === 4 || card.c === s.color || card.v === top.v;
};
function play(t, pid, m, ctx) {
  const s = t.s, hand = s.hands[pid], card = hand.find(c => c.id === m.id);
  if (!card || !can(t, pid, card)) fail(card?.v === '+4' ? 'Chỉ đánh +4 khi không còn lá cùng màu' : 'Lá này không đánh được');
  if (card.c === 4 && ![0, 1, 2, 3].includes(m.color)) fail('Hãy chọn màu');
  hand.splice(hand.indexOf(card), 1);
  s.pile.push(card);
  s.color = card.c === 4 ? m.color : card.c;
  s.catchable = hand.length === 1 && !s.said.has(pid) ? pid : null;
  if (!hand.length) {
    const points = c => c.c === 4 ? 50 : c.v.length > 1 ? 20 : Number(c.v);
    const lines = t.seats.filter(p => p !== pid).map(p => { ctx.pay(p, pid, t.config.stake); return `${ctx.name(p)}: còn ${s.hands[p].length} lá (${s.hands[p].reduce((a, c) => a + points(c), 0)} điểm)`; });
    return ctx.finish([pid], 'Hết bài!', lines.join('\n'));
  }
  let k = 1;
  if (card.v === 'rev') { s.dir *= -1; if (t.seats.length === 2) k = 2; }
  if (card.v === 'skip') k = 2;
  if (card.v === '+2' || card.v === '+4') { const v = step(t, pid); draw(t, v, card.v === '+2' ? 2 : 4); ctx.log(`${ctx.name(v)} phải rút ${card.v.slice(1)} lá`); k = 2; }
  turnTo(t, step(t, pid, k));
}
module.exports = {
  min: 2, max: 10,
  config: { stake: 1000 },
  init(t) { t.s = {}; },
  start(t) {
    const d = deck(), hands = {};
    t.seats.forEach(p => { hands[p] = d.splice(0, 7); });
    const first = d.findIndex(c => c.c < 4 && c.v.length === 1);
    const top = d.splice(first, 1)[0];
    t.s = { draw: d, pile: [top], color: top.c, hands, dir: 1, said: new Set(), catchable: null };
    turnTo(t, t.seats[0]);
  },
  act(t, pid, m, ctx) {
    const s = t.s;
    if (!s.hands[pid]) fail('Bạn đang xem, không ở trong ván');
    if (m.a === 'say') {
      if (s.hands[pid].length <= 2) { s.said.add(pid); if (s.catchable === pid) s.catchable = null; ctx.log(`${ctx.name(pid)} hô "MỘT LÁ!"`); }
      return;
    }
    if (m.a === 'catch') {
      const v = s.catchable;
      if (v && v !== pid) { draw(t, v, 2); s.catchable = null; ctx.log(`${ctx.name(pid)} bắt lỗi ${ctx.name(v)}: rút 2 lá`); }
      return;
    }
    if (s.turn !== pid) fail('Chưa đến lượt bạn');
    if (s.catchable && s.catchable !== pid) s.catchable = null;
    if (m.a === 'play') play(t, pid, m, ctx);
    else if (m.a === 'draw') {
      if (s.drawn != null) fail('Bạn đã rút rồi');
      const c = draw(t, pid, 1);
      if (c && can(t, pid, c)) { s.drawn = c.id; s.since = Date.now(); } else turnTo(t, step(t, pid));
    } else if (m.a === 'pass' && s.drawn != null) turnTo(t, step(t, pid));
  },
  skip(t, ctx) {
    if (ctx.online(t.s.turn) || Date.now() - t.s.since < 30000) fail('Chỉ bỏ lượt khi người đó mất kết nối trên 30 giây');
    turnTo(t, step(t, t.s.turn));
  },
  view(t, pid) {
    const s = t.s;
    if (!s.hands) return {};
    const hand = s.hands[pid];
    return {
      hand: hand || null, playable: hand && s.turn === pid ? hand.filter(c => can(t, pid, c)).map(c => c.id) : [],
      counts: Object.fromEntries(Object.entries(s.hands).map(([k, v]) => [k, v.length])),
      top: s.pile[s.pile.length - 1], color: s.color, dir: s.dir, turn: s.turn, drawn: s.turn === pid && s.drawn != null,
      catchable: s.catchable, said: hand ? s.said.has(pid) : false,
    };
  },
  reset(t) { t.s = {}; },
};
