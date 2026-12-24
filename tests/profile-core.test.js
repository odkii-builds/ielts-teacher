'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../app/js/profile-core.js');
test('общий балл округляется как в IELTS', () => {
  assert.equal(C.overall({ L: 6.5, R: 6.5, W: 5, S: 7 }), 6.5); assert.equal(C.overall({ L: 4, R: 3.5, W: 4, S: 4 }), 4);
  assert.equal(C.overall({ L: 6.5, R: 6.5, W: 5.5, S: 6 }), 6); assert.equal(C.overall({ L: 4.5, R: 4.5, W: 4.5, S: 4.5 }), 4.5); assert.equal(C.overall({}), 0); assert.equal(C.overall({ L: 'x', R: 6, W: 6, S: 6 }), 0);
});
test('сколько до экзамена', () => {
  assert.equal(C.exam(null), 'Не выбрана'); assert.equal(C.exam(0), 'Сегодня'); assert.equal(C.exam(1), 'Через 1 день'); assert.equal(C.exam(3), 'Через 3 дня'); assert.equal(C.exam(11), 'Через 11 дней'); assert.equal(C.exam(21), 'Через 21 день'); assert.equal(C.exam(112), 'Через 112 дней'); assert.equal(C.exam(-2), 'Прошёл');
});
test('время и буква на аватаре', () => {
  assert.equal(C.hours(5.5), '5,5 ч в неделю'); assert.equal(C.hours(13), '13 ч в неделю');
  assert.equal(C.initial('  иван', 'a@b.ru'), 'И'); assert.equal(C.initial('Я', 'demo@x.ru'), 'Я'); assert.equal(C.initial('', 'maria@x.ru'), 'M'); assert.equal(C.initial('👩‍🎓 Аня', ''), 'А'); assert.equal(C.initial('', ''), '');
});
test('путь к цели', () => {
  assert.equal(C.path(4.5, 7.5), 'Осталось 3 балла'); assert.equal(C.path(6.5, 7), 'Осталось полбалла'); assert.equal(C.path(6, 7), 'Остался 1 балл'); assert.equal(C.path(5, 6.5), 'Осталось 1,5 балла'); assert.equal(C.path(4, 9), 'Осталось 5 баллов'); assert.equal(C.path(7, 7), 'Ты на уровне цели'); assert.equal(C.path(8, 7), 'Ты на уровне цели');
});
