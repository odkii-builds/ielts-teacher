const test = require('node:test');
const assert = require('node:assert/strict');
const Shelf2 = require('../app/js/reading-shelf.js');

const nw = (id, access = 'free', extra = {}) => ({ id, access, meta: { fmt: 2, ...extra } });
const old = (id, access = 'free', meta = {}) => ({ id, access, meta });
const three = [nw('R-101'), nw('R-102'), nw('R-103')];

test('пока новых меньше трёх, страница не переключается', () => {
  const items = [old('r1'), old('R-001'), nw('R-101'), nw('R-102')];
  const s = Shelf2.split(items, []);
  assert.equal(s.on, false);
  assert.deepEqual(s.items, items);
  assert.deepEqual(s.old, []);
});
test('новый человек старых текстов не видит', () => {
  const s = Shelf2.split([old('r1'), old('R-001', 'week'), ...three], []);
  assert.equal(s.on, true);
  assert.deepEqual(s.items.map((x) => x.id), ['R-101', 'R-102', 'R-103']);
  assert.deepEqual(s.old, []);
});
test('в прежних только те, что человек решал или купил', () => {
  const s = Shelf2.split([old('r1'), old('r2'), old('R-001', 'owned'), old('R-002', 'prem'), ...three], [{ id: 'r2', raw: 5, total: 13 }]);
  assert.deepEqual(s.old.map((x) => x.id), ['r2', 'R-001']);
});
test('клубный пробник остаётся на главной', () => {
  const s = Shelf2.split([old('R-mock-1', 'club', { club: true }), ...three], []);
  assert.ok(s.items.some((x) => x.id === 'R-mock-1'));
});
test('ближайшее бесплатное считается только по новым', () => {
  const items = [{ ...old('R-009', 'locked'), open_at: 100 }, ...three, { ...nw('R-105', 'locked'), open_at: 900 }, { ...nw('R-104', 'locked'), open_at: 500 }];
  assert.deepEqual(Shelf2.split(items, []).next, { id: 'R-104', at: 500 });
  assert.equal(Shelf2.split([...three], []).next, null);
});

const passage = (id, kind, groups) => ({ id, title: id, meta: { kind }, paras: [{ k: 'A', t: 'x' }], groups });
const g = (type, from, to, extra = {}) => ({ type, title: 'Questions ' + from + '–' + to, instr: 'Do it.', items: Array.from({ length: to - from + 1 }, (_, i) => ({ n: from + i, q: 'Q', a: 'T' })), ...extra });
test('полный тест: сквозные номера, заголовки, пропуски и подписи', () => {
  const a = passage('a', 'A', [g('tfng', 1, 6), g('sc', 7, 13, { text: 'one (7) _____ two (13) _____', items: Array.from({ length: 7 }, (_, i) => ({ n: 7 + i, q: 'Gap ' + (7 + i), a: ['x'] })) })]);
  const b = passage('b', 'B', [g('mi', 1, 11), g('mcm', 12, 13, { title: 'Questions 12 and 13' })]);
  const c = passage('c', 'C', [g('mcq', 1, 13), g('ynng', 14, 14, { title: 'Question 14' })]);
  const src = JSON.stringify([a, b, c]);
  const m = Shelf2.compose([c, a, b], 2);
  assert.equal(JSON.stringify([a, b, c]), src, 'исходники не меняются');
  assert.equal(m.id, 'full-2');
  assert.equal(m.minutes, 60);
  assert.deepEqual(m.parts.map((p) => p.id), ['a', 'b', 'c']);
  const ns = m.parts.flatMap((p) => p.groups.flatMap((x) => x.items.map((i) => i.n)));
  assert.deepEqual(ns, Array.from({ length: 40 }, (_, i) => i + 1));
  assert.equal(m.parts[0].groups[1].text, 'one (7) _____ two (13) _____');
  assert.equal(m.parts[1].groups[1].title, 'Questions 25 and 26');
  assert.equal(m.parts[2].groups[1].title, 'Question 40');
  assert.equal(m.parts[2].groups[0].title, 'Questions 27–39');
});
test('в пропусках второй части номера сдвигаются вместе с подписями', () => {
  const a = passage('a', 'A', [g('tfng', 1, 13)]);
  const b = passage('b', 'B', [{ ...g('sc', 1, 2), text: '(1) _____ and (2) _____', items: [{ n: 1, q: 'Gap 1', a: ['x'] }, { n: 2, q: 'Gap 2', a: ['y'] }] }, g('mi', 3, 13)]);
  const c = passage('c', 'C', [g('ynng', 1, 14)]);
  const x = Shelf2.compose([a, b, c], 1).parts[1].groups[0];
  assert.equal(x.text, '(14) _____ and (15) _____');
  assert.equal(x.items[1].q, 'Gap 15');
});
test('не сорок вопросов — ошибка', () => {
  assert.throws(() => Shelf2.compose([passage('a', 'A', [g('tfng', 1, 13)]), passage('b', 'B', [g('tfng', 1, 13)]), passage('c', 'C', [g('tfng', 1, 13)])], 1), /40/);
});
test('наборы собираются по meta.set, неполные не показываем', () => {
  const S = (id, set, kind, access) => nw(id, access, { set, kind });
  const items = [S('1', 1, 'A', 'free'), S('2', 1, 'B', 'free'), S('3', 1, 'C', 'free'), S('4', 2, 'A', 'week'), S('5', 2, 'B', 'locked'), S('6', 2, 'C', 'locked'), S('7', 3, 'A', 'locked')];
  const r = Shelf2.sets(items);
  assert.deepEqual(r.map((x) => [x.set, x.open]), [[1, true], [2, false]]);
});
