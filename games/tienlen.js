'use strict';
const { shuffle, fail } = require('./common');
// lá = rank*4 + suit; rank 0..12 = 3..A,2 ; suit 0..3 = ♠♣♦♥
const R = c => c >> 2;
const sortH = h => h.sort((a, b) => a - b);

function classify(cards) {
  const c = sortH(cards.slice()), n = c.length, r = c.map(R), top = c[n - 1];
  if (!n) return null;
  if (r.every(x => x === r[0]) && n <= 4) return { type: ['', 'single', 'pair', 'triple', 'quad'][n], len: n, top };
  if (n >= 3 && r[n - 1] < 12 && r.every((x, i) => !i || x === r[i - 1] + 1)) return { type: 'straight', len: n, top };
  if (n >= 6 && n % 2 === 0 && r[n - 1] < 12 && r.every((x, i) => i % 2 ? x === r[i - 1] : !i || x === r[i - 2] + 1)) return { type: 'pairs', len: n / 2, top };
  return null;
}
// trả về 0: không chặn được, 1: chặn thường, 2: chặt
function beats(a, b) {
  if (a.type === b.type && a.len === b.len && a.top > b.top) return (a.type === 'quad' || a.type === 'pairs') ? 2 : 1;
  const two = R(b.top) === 12, p3 = x => x.type === 'pairs' && x.len === 3, p4 = x => x.type === 'pairs' && x.len >= 4;
  if (two && b.type === 'single' && (p3(a) || a.type === 'quad' || p4(a))) return 2;
  if (two && b.type === 'pair' && (a.type === 'quad' || p4(a))) return 2;
  if (p3(b) && (a.type === 'quad' || p4(a))) return 2;
  if (b.type === 'quad' && p4(a)) return 2;
  return 0;
}
function instant(h) {
  const cnt = Array(13).fill(0);
  h.forEach(c => cnt[R(c)]++);
  if (cnt.slice(0, 12).every(x => x)) return 'Sảnh rồng';
  if (cnt[12] === 4) return 'Tứ quý heo';
  if (cnt.reduce((s, x) => s + Math.floor(x / 2), 0) >= 6) return '6 đôi';
  return null;
}
const active = (t, p) => t.s.hands[p].length > 0;
function nextFrom(t, pid, filter) {
  const i = t.seats.indexOf(pid);
  for (let k = 1; k <= t.seats.length; k++) { const p = t.seats[(i + k) % t.seats.length]; if (filter(p)) return p; }
  return null;
}
const TURN_MS = 20000;
const arm = t => { t.s.since = Date.now(); t.s.deadline = t.s.since + TURN_MS; };
function advance(t, from) {
  const s = t.s;
  const next = nextFrom(t, from, p => active(t, p) && !s.passed.includes(p));
  if (!s.last || (next && next !== s.last.by)) { s.turn = next; }
  else {
    s.turn = active(t, s.last.by) ? s.last.by : nextFrom(t, s.last.by, p => active(t, p));
    s.last = null; s.passed = [];
  }
  arm(t);
}
function end(t, ctx, order, note) {
  const stake = t.config.stake, n = order.length;
  // nhất ăn bét, nhì ăn ba
  if (note) order.slice(1).forEach(p => ctx.pay(p, order[0], stake * 2));
  else {
    ctx.pay(order[n - 1], order[0], stake * (n === 2 ? 1 : 2));
    if (n === 4) ctx.pay(order[2], order[1], stake);
  }
  t.s.prevWinner = order[0];
  ctx.finish([order[0]], note ? `Tới trắng: ${note}` : 'Tới nhất!', order.map((p, i) => `Hạng ${i + 1}: ${ctx.name(p)}`).join('\n'), null, order.map(p => ({ name: ctx.name(p) })));
}
function play(t, pid, cards, ctx) {
  const s = t.s, hand = s.hands[pid];
  if (!Array.isArray(cards) || new Set(cards).size !== cards.length || !cards.every(c => hand.includes(c))) fail('Bài không hợp lệ');
  const combo = classify(cards);
  if (!combo) fail('Không phải bộ bài hợp lệ');
  if (s.mustInclude != null && !cards.includes(s.mustInclude)) fail('Lượt đầu phải đánh kèm lá nhỏ nhất của bạn');
  let chop = false;
  if (s.last) {
    const k = beats(combo, s.last.combo);
    if (!k) fail('Không chặn được bài trên bàn');
    chop = k === 2;
  }
  if (chop) {
    const twos = s.last.cards.filter(c => R(c) === 12).length;
    ctx.pay(s.last.by, pid, t.config.stake * Math.max(1, twos));
    ctx.log(`${ctx.name(pid)} chặt ${ctx.name(s.last.by)}!`);
  }
  s.mustInclude = null;
  s.hands[pid] = hand.filter(c => !cards.includes(c));
  s.last = { by: pid, cards: sortH(cards.slice()), combo, n: ++s.seq, chop };
  if (!s.hands[pid].length) {
    s.order.push(pid);
    ctx.log(`${ctx.name(pid)} hết bài – hạng ${s.order.length}`);
    const left = t.seats.filter(p => active(t, p));
    if (left.length <= 1) return end(t, ctx, [...s.order, ...left]);
  }
  advance(t, pid);
}
function pass(t, pid) {
  if (!t.s.last) fail('Bạn đang cầm cái, phải đánh bài');
  t.s.passed.push(pid);
  advance(t, pid);
}

module.exports = {
  min: 2, max: 4,
  config: { stake: 1000 },
  init(t) { t.s = {}; },
  start(t, ctx) {
    const deck = shuffle([...Array(52).keys()]), hands = {};
    t.seats.forEach(p => { hands[p] = sortH(deck.splice(0, 13)); });
    const prev = t.seats.includes(t.s.prevWinner) ? t.s.prevWinner : null;
    let turn = prev, must = null;
    if (!turn) { must = Math.min(...t.seats.flatMap(p => hands[p])); turn = t.seats.find(p => hands[p].includes(must)); }
    t.s = { hands, turn, mustInclude: must, last: null, passed: [], order: [], since: Date.now(), prevWinner: prev, seq: 0 };
    arm(t);
    const w = t.seats.find(p => instant(hands[p]));
    if (w) end(t, ctx, [w, ...t.seats.filter(p => p !== w)], instant(hands[w]));
  },
  act(t, pid, m, ctx) {
    if (t.s.turn !== pid) fail('Chưa đến lượt bạn');
    if (m.a === 'play') play(t, pid, m.cards, ctx);
    else if (m.a === 'pass') pass(t, pid);
  },
  // hết 20 giây: coi như bỏ lượt (đang cầm cái thì cái chuyển sang người kế)
  tick(t, now, ctx) {
    const s = t.s, p = s.turn;
    if (now < s.deadline) return false;
    ctx.log(`${ctx.name(p)} hết giờ – bỏ lượt`);
    if (s.last) pass(t, p);
    else { s.mustInclude = null; s.passed = []; s.turn = nextFrom(t, p, x => active(t, x)); arm(t); }
    return true;
  },
  view(t, pid) {
    const s = t.s;
    if (!s.hands) return {};
    return { hand: s.hands[pid] || null, counts: Object.fromEntries(Object.entries(s.hands).map(([k, v]) => [k, v.length])), turn: s.turn, last: s.last && { by: s.last.by, cards: s.last.cards, n: s.last.n, chop: s.last.chop }, deadline: s.deadline, total: TURN_MS, passed: s.passed, order: s.order };
  },
  reset(t) { t.s = { prevWinner: t.s.prevWinner }; },
  _test: { classify, beats },
};
