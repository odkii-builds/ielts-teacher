'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const D = require('../app/js/band-dial.js').core;
test('привязка: шаг 0.5, границы держат', () => {
  const o = { min: 4, max: 9, step: 0.5 };
  assert.equal(D.snap(6.74, o), 6.5); assert.equal(D.snap(6.76, o), 7); assert.equal(D.snap(2, o), 4); assert.equal(D.snap(99, o), 9); assert.equal(D.snap(NaN, o), 4);
});
test('бросок: быстрый уносит дальше медленного, но не за край', () => {
  const o = { min: 4, max: 9, step: 0.5 };
  assert.equal(D.settle(6, 0, o), 6); assert.ok(D.settle(6, 8, o) > D.settle(6, 3, o)); assert.equal(D.settle(6, 1e5, o), 9); assert.equal(D.settle(6, -1e5, o), 4);
});
test('за краем лента тянется всё туже', () => {
  const o = { min: 4, max: 9 };
  assert.equal(D.rubber(7, o), 7); const a = D.rubber(10, o) - 9, b = D.rubber(11, o) - 9;
  assert.ok(a > 0 && a < 1 && b > a && b - a < a && D.rubber(1e6, o) < 10); assert.ok(D.rubber(3, o) < 4 && D.rubber(-1e6, o) > 3);
});
test('барабан: целая часть крутится только между .5 и следующим целым', () => {
  assert.deepEqual(D.roll(6), { int: 6, half: 0 }); assert.deepEqual(D.roll(6.25), { int: 6, half: 0.5 }); assert.deepEqual(D.roll(6.5), { int: 6, half: 1 });
  assert.deepEqual(D.roll(6.75), { int: 6.5, half: 1.5 }); assert.deepEqual(D.roll(7), { int: 7, half: 0 });
});
test('пружина доходит до цели, не дрожит вечно и не взрывается при рывке кадров', () => {
  for (const dt of [8, 16, 33, 400]) {
    let s = { x: 5, v: 0 }, n = 0; while (!s.done && n++ < 600) s = D.spring(s, 8, dt);
    assert.equal(s.x, 8); assert.ok(n < 600); let m = 5, q = { x: 5, v: 0 }; for (let i = 0; i < 200; i++) { q = D.spring(q, 8, dt); m = Math.max(m, q.x); } assert.ok(m < 8.4, dt + ' ' + m);
  }
});
test('описание балла есть для каждого шага', () => { for (let b = 4; b <= 9; b += 0.5) assert.ok(D.about(b).length > 10); });
