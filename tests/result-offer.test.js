'use strict';
const test = require('node:test');
const assert = require('node:assert');
const O = require('../app/js/result-offer.js');

test('есть доступ: Premium или клуб', () => {
  assert.strictEqual(O.hasAccess({ prem: true }), true);
  assert.strictEqual(O.hasAccess({ club: 1 }), true);
  assert.strictEqual(O.hasAccess({}), false);
  assert.strictEqual(O.hasAccess(null), false);
});
test('оффер: Premium, ещё есть бесплатные, неизвестно, все пройдены', () => {
  ['R', 'L', 'W'].forEach((sec) => {
    assert.strictEqual(O.offerDue(sec, { prem: true }, 0), false);
    assert.strictEqual(O.offerDue(sec, { club: 2 }, 0), false);
    assert.strictEqual(O.offerDue(sec, {}, 2), false);
    assert.strictEqual(O.offerDue(sec, {}, null), false);
    assert.strictEqual(O.offerDue(sec, {}, undefined), false);
    assert.strictEqual(O.offerDue(sec, {}, 0), true);
  });
});
test('тексты оффера по разделам', () => {
  assert.match(O.offerCopy('R').title, /бесплатные тексты/);
  assert.match(O.offerCopy('L').title, /по аудированию/);
  assert.match(O.offerCopy('W').sub, /разбор эссе/);
  assert.strictEqual(O.offerCopy('R').cta, 'Открыть — 7 дней бесплатно');
});
test('следующий тест: первый непройденный после текущего, потом по кругу', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c', access: 'locked' }, { id: 'd' }];
  assert.strictEqual(O.nextTestId(items, ['a'], 'a').id, 'b');
  assert.strictEqual(O.nextTestId(items, ['a', 'b'], 'b').id, 'd');
  assert.strictEqual(O.nextTestId(items, ['b', 'd'], 'd').id, 'a');
});
test('следующий тест: всё пройдено, берём следующий по порядку', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.strictEqual(O.nextTestId(items, ['a', 'b', 'c'], 'a').id, 'b');
  assert.strictEqual(O.nextTestId(items, ['a', 'b', 'c'], 'c').id, 'a');
  assert.strictEqual(O.nextTestId([{ id: 'a' }], ['a'], 'a'), null);
  assert.strictEqual(O.nextTestId([], [], 'a'), null);
});
test('band: примерный, округление вниз до 0.5', () => {
  assert.strictEqual(O.approxBand(6.5, 40), 6.5);
  assert.strictEqual(O.approxBand(6.5, 14), 6.5);
  assert.strictEqual(O.approxBand(6.7, 14), 6.5);
  assert.strictEqual(O.approxBand(null, 14), null);
});
test('кольцо: длина дуги по доле верных', () => {
  assert.strictEqual(O.ringOffset(0, 10, 100), 100);
  assert.strictEqual(O.ringOffset(10, 10, 100), 0);
  assert.strictEqual(O.ringOffset(5, 10, 100), 50);
  assert.strictEqual(O.ringOffset(1, 0, 100), 100);
});
