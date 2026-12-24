'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../app/js/onboarding-core.js');
const run = (f) => { const a = []; let q; while ((q = C.nextQuestion(a))) a.push({ id: q.id, ok: f(q, a.length) }); return a; };

test('банк вопросов: ответ среди вариантов, объяснение есть, id не повторяются', () => {
  assert.equal(new Set(C.BANK.map((q) => q.id)).size, C.BANK.length);
  for (const q of C.BANK) { assert.ok(q.o[q.a] !== undefined, q.id); assert.equal(new Set(q.o).size, q.o.length, q.id); assert.ok(q.why.length > 10, q.id); assert.ok(q.q.includes('___'), q.id); }
});
test('подстройка: начинаем с B1, шесть вопросов без повторов, верно — сложнее, ошибка — легче', () => {
  assert.equal(C.nextQuestion([]).lv, 'B1');
  for (const f of [() => true, () => false, (q, i) => i % 2 === 0]) { const a = run(f); assert.equal(a.length, 6); assert.equal(new Set(a.map((x) => x.id)).size, 6); }
  const first = C.nextQuestion([]);
  assert.equal(C.nextQuestion([{ id: first.id, ok: true }]).lv, 'B2');
  assert.equal(C.nextQuestion([{ id: first.id, ok: false }]).lv, 'A2');
});
test('оценка растёт вместе с ответами и не выходит за границы', () => {
  const hi = C.estimate(run(() => true), true), lo = C.estimate(run(() => false), false), mid = C.estimate(run((q) => q.lv === 'A2' || q.lv === 'B1'), true);
  assert.ok(hi.band >= 6.5 && hi.band <= 7.5, 'hi ' + hi.band); assert.ok(lo.band >= 3.5 && lo.band <= 4, 'lo ' + lo.band);
  assert.ok(mid.band >= 4.5 && mid.band <= 5.5, 'mid ' + mid.band);
  for (const e of [hi, lo, mid]) { assert.equal(e.band * 2 % 1, 0); assert.ok(['A2', 'B1', 'B2', 'C1'].includes(e.cefr)); }
  assert.deepEqual(hi.weak, []); assert.ok(lo.weak.length >= 1 && lo.weak.length <= 3);
});
test('чтение: верный ответ не понижает оценку', () => {
  const a = run((q, i) => i < 3);
  assert.ok(C.estimate(a, true).band >= C.estimate(a, false).band);
});
test('возобновление: битое, старое и чужое состояние не ломают экран', () => {
  const now = 1e12;
  for (const x of [null, 'x', '{', '[]', JSON.stringify({ v: 9 }), JSON.stringify({ v: 1, ts: now - 8 * 864e5, step: 'why' })]) assert.equal(C.resume(x, now).step, 'start');
  const s = C.resume(JSON.stringify({ v: 1, ts: now, step: 'q', answers: [{ id: C.BANK[0].id, ok: true }, { id: 'zzz', ok: true }], target: 99, why: 'study' }), now);
  assert.equal(s.step, 'q'); assert.equal(s.answers.length, 1); assert.equal(s.target, 6.5); assert.equal(s.why, 'study');
  // отчёт без ответов показать нельзя
  assert.equal(C.resume(JSON.stringify({ v: 1, ts: now, step: 'report', answers: [] }), now).step, 'q');
});
test('профиль: часы под выбранное время, цель и уровень', () => {
  const p = C.profilePatch({ target: 7, minutes: 20, why: 'study', when: '3m', answers: run(() => true), read: true }, '2026-12-23');
  assert.equal(p.target.overall, 7); assert.equal(p.target.min, 6.5); assert.equal(p.hours, 2.5); assert.equal(p.daily, 20); assert.equal(p.start, '2026-12-09');
  assert.equal(p.placement.band, C.estimate(run(() => true), true).band); assert.equal(p.placement.quick, true); assert.equal(p.test_date, '');
});
test('подпись пути: ниже цели, на цели, выше цели', () => {
  assert.match(C.gapText(5.5, 7), /1,5 балла/); assert.match(C.gapText(6, 6.5), /полбалла/); assert.match(C.gapText(6, 7), /1 балл/);
  assert.match(C.gapText(7, 7), /уже/); assert.match(C.gapText(7, 5), /уже/);
});
test('гость: переносится один раз и только в пустой аккаунт', () => {
  const g = { profiles: { a: { id: 'a' } }, active: 'a' }, own = { profiles: { b: { id: 'b' } }, active: 'b' }, empty = { profiles: {}, active: null };
  assert.deepEqual(C.adopt(empty, g, false), { db: g, adopted: true, drop: true });
  assert.deepEqual(C.adopt(own, g, false), { db: own, adopted: false, drop: true });
  assert.deepEqual(C.adopt(empty, g, true), { db: empty, adopted: false, drop: false });
  assert.deepEqual(C.adopt(empty, null, false), { db: empty, adopted: false, drop: false });
});
test('гостю после первого дня нужна регистрация', () => {
  assert.equal(C.wall('2026-12-23', '2026-12-23'), false); assert.equal(C.wall('2026-12-23', '2026-12-24'), true); assert.equal(C.wall('', '2026-12-24'), true);
});
