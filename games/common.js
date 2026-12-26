'use strict';
const { randomInt } = require('crypto');
const rnd = n => randomInt(n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const die = () => 1 + rnd(6);
const fail = m => { throw new Error(m); };
module.exports = { rnd, shuffle, die, fail, START_COINS: 100000, STEP: 1000 };
