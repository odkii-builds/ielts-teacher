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
test('после закрытия набора: только лист ожидания на следующий поток', () => {
  const { CLOSE_AT } = require('../app/js/club-state.js');
  const now = CLOSE_AT + H;
  const s = clubStatus({ now, spots: 3 });
  assert.strictEqual(s.k, 'closed');
  assert.match(s.title, /17 января/);
  assert.strictEqual(clubStatus({ now, inList: true, hasTg: true }).k, 'list');
  assert.match(clubStatus({ now, inList: true, hasTg: true }).title, /17 января/);
  assert.strictEqual(clubStatus({ now, inList: true, hasTg: false }).k, 'tg');
  assert.strictEqual(clubStatus({ now, member: true, until: Date.UTC(2027, 0, 10, 9) }).k, 'member');
  assert.strictEqual(clubStatus({ now, spots: 3, payLink: true, discountUntil: 0 }).k, 'open');
});
test('сервер открыл продажи: набор открыт и без Reading', () => {
  const { CLOSE_AT } = require('../app/js/club-state.js');
  const now = CLOSE_AT + 30 * 24 * H;
  const s = clubStatus({ now, sales: true, spots: 0, inList: true, hasTg: true });
  assert.strictEqual(s.k, 'open');
  assert.match(s.sub, /Listening/);
});
