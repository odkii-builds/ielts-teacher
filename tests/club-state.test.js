'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { clubStatus, OPEN_AT } = require('../app/js/club-state.js');
const H = 36e5;
test('до набора: лист ожидания, без Telegram, не в листе', () => {
  const now = OPEN_AT - 5 * H;
  assert.strictEqual(clubStatus({ now, inList: true, hasTg: true }).k, 'list');
  assert.strictEqual(clubStatus({ now, inList: true, hasTg: false }).k, 'tg');
  assert.strictEqual(clubStatus({ now }).k, 'soon');
});
test('участник клуба видит срок', () => {
  const s = clubStatus({ now: OPEN_AT, member: true, until: Date.UTC(2027, 0, 10, 9) });
  assert.strictEqual(s.k, 'member');
  assert.match(s.title, /10\.01/);
});
test('после открытия: места и цена со скидкой, потом без', () => {
  const s = clubStatus({ now: OPEN_AT + H, spots: 28, discountUntil: OPEN_AT + 48 * H });
  assert.strictEqual(s.k, 'open');
  assert.match(s.sub, /Осталось 2 места/);
  assert.match(s.sub, /799 ₽ до 13\.12 12:00/);
  assert.doesNotMatch(clubStatus({ now: OPEN_AT + 50 * H, spots: 5, discountUntil: OPEN_AT + 48 * H }).sub, /799/);
  assert.strictEqual(clubStatus({ now: OPEN_AT + H, spots: 30 }).k, 'full');
});
