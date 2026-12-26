'use strict';
const assert = require('assert');
const loto = require('../games/loto'), cn = require('../games/cangua')._test, tl = require('../games/tienlen')._test, xd = require('../games/xidach')._test;

for (let k = 0; k < 200; k++) {
  const t = {}; loto.init(t);
  for (let p = 0; p < 40; p++) {
    const two = [t.s.tickets[2 * p], t.s.tickets[2 * p + 1]];
    assert.strictEqual(new Set(two.flat(2).filter(Boolean)).size, 90);
    for (const tk of two) for (const row of tk) {
      assert.strictEqual(row.filter(Boolean).length, 5);
      row.forEach((n, c) => { if (n) assert.ok(c === 8 ? n >= 80 : Math.floor(n / 10) === c); });
    }
  }
}
const Y = () => ({ z: 'yard' }), T = p => ({ z: 'track', p }), H = k => ({ z: 'home', k });
const board = (a, b) => ({ s: { horses: [a, b || null, null, null] } });
const kinds = (t, d) => cn.moves(t, 0, d).map(m => m.kind);
assert.deepStrictEqual(kinds(board([Y(), Y(), Y(), Y()]), [3, 4]), []);
for (const d of [[1, 6], [6, 1], [2, 2]]) assert.deepStrictEqual(kinds(board([Y(), Y(), Y(), Y()]), d), ['exit']);
assert.ok(!cn.isExtra([6, 3]));
assert.deepStrictEqual(kinds(board([T(0), Y(), Y(), Y()]), [1, 1]), ['move']);           // ngựa mình chặn xuất quân
assert.deepStrictEqual(kinds(board([T(0), T(3), Y(), Y()]), [2, 3]), ['move']);          // không nhảy qua quân
assert.deepStrictEqual(cn.moves(board([T(52), Y(), Y(), Y()]), 0, [4, 5])[0], { i: 0, kind: 'enter', k: 6 });
assert.deepStrictEqual(kinds(board([T(52), Y(), Y(), Y()]), [5, 5]), ['exit']);           // quá ô 6
assert.deepStrictEqual(kinds(board([H(1), H(6), H(5), H(4)]), [1, 1]), ['step']);
assert.deepStrictEqual(kinds(board([H(2), H(6), H(5), H(4)]), [4, 4]), ['raise']);
assert.deepStrictEqual(kinds(board([H(3), H(6), H(5), H(4)]), [2, 2]), []);

assert.deepStrictEqual(cn.moves(board([T(50), Y(), Y(), Y()]), 0, [2, 3])[0], { i: 0, kind: 'move', np: 55 });   // ô VÀO

const c = (r, s) => r * 4 + s, two = [c(12, 0)], pair2 = [c(12, 0), c(12, 1)];
const p3 = [c(0, 0), c(0, 1), c(1, 0), c(1, 1), c(2, 0), c(2, 1)], quad = [c(4, 0), c(4, 1), c(4, 2), c(4, 3)];
const p4 = [...p3, c(3, 0), c(3, 1)];
const b = (x, y) => tl.beats(tl.classify(x), tl.classify(y));
assert.strictEqual(b(p3, two), 2); assert.strictEqual(b(p3, pair2), 0); assert.strictEqual(b(quad, pair2), 2);
assert.strictEqual(b(quad, p3), 2); assert.strictEqual(b(p4, quad), 2); assert.strictEqual(b(p3, [c(11, 3)]), 0);
assert.strictEqual(tl.classify([c(10, 0), c(11, 0), c(12, 0)]), null);
assert.strictEqual(xd.rank([0, 1]), 4); assert.strictEqual(xd.rank([0, 40]), 3);
assert.strictEqual(xd.score([0, 16]), 16);
assert.strictEqual(xd.rank([4, 5, 8, 9, 12]), 2);
console.log('Luật: đạt tất cả kiểm tra');
