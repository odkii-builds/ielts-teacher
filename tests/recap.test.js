'use strict';
const test = require('node:test'), a = require('node:assert/strict');
const R = require('../app/js/recap.js');
const full = { target: { overall: 7 }, study: { '2026-12-14': 4000, '2026-12-15': 30, '2027-01-02': 900 }, done: { '2026-12-16': { x: true }, '2026-12-17': { x: false } },
  reads: [{ date: '2026-12-14', raw: 5, band: 5 }, { date: '2026-12-20', raw: 9, band: 6.3 }, { date: '2027-01-03', raw: 13, band: 9 }], listens: [{ date: '2026-12-21', raw: 7, band: null }],
  writes: [{ date: '2026-12-22', words: 260 }], cards: [{ mastered: true }, { mastered: false }, null], errors: [{ tag: 'R-TFNG' }, { tag: 'R-TFNG' }, { tag: 'R-TFNG' }, { tag: 'чужой' }] };

test('считает только 2026 год и только сделанное', () => {
  const d = R.build(full);
  a.equal(d.days, 5); a.equal(d.first, '2026-12-14'); a.equal(d.right, 21); a.equal(d.tests, 3); a.equal(d.words, 1); a.equal(d.written, 260);
  a.deepEqual(d.grow, { name: 'Reading', from: 5, to: 6 }); a.equal(d.rival, 'False и Not Given'); a.equal(d.type, 'R'); a.equal(d.target, 7);
});
test('пустой и битый профиль: не падает и не показывается', () => {
  for (const p of [null, {}, { reads: 'x', study: null, cards: [null] }, { study: { '2026-12-31': 90 } }]) { const d = R.build(p); a.equal(R.enough(d), false); a.doesNotMatch(JSON.stringify(R.slides(d)), /NaN|undefined|null/); }
});
test('спад балла не показываем, нулевых экранов нет', () => {
  const d = R.build({ reads: [{ date: '2026-12-01', raw: 9, band: 7 }, { date: '2026-12-02', raw: 4, band: 5 }] });
  a.equal(d.grow, null); a.deepEqual(R.slides(d).map((s) => s.k), ['cover', 'num', 'num', 'type', 'card']);
});
test('окно показа и склонения', () => {
  a.equal(R.open('2026-12-30'), false); a.equal(R.open('2026-12-31'), true); a.equal(R.open('2027-01-10'), true); a.equal(R.open('2027-01-11'), false);
  a.deepEqual([1, 2, 5, 11, 21, 112].map((n) => R.plural(n, 'день', 'дня', 'дней')), ['день', 'дня', 'дней', 'дней', 'день', 'дней']);
});
