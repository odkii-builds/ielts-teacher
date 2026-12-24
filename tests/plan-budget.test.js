'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const E = require('../app/js/engine.js');
const J = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/' + f), 'utf8'));
const C = J('content.json'), R = J('resources.json');
const prof = (o) => Object.assign({ module: 'academic', target: { overall: 7, min: 6.5 }, hours: 5.5, start: '2026-12-10', skills: { L: 5, R: 5.5, W: 5, S: 5 } }, o);
const days = (p, n = 370) => Array.from({ length: n }, (_, i) => E.dayTasks(p, E.addDays(p.start, i), C, R, []));

test('минут в плане ровно столько, сколько человек выбрал, каждый день года', () => {
  for (const module of ['academic', 'general']) for (let m = 15; m <= 150; m += 5) for (const d of days(prof({ daily: m, module }))) {
    assert.equal(d.total, m, m + ' ' + d.date + ' ' + d.tasks.map((t) => t.title + ' ' + t.minutes).join(' | '));
    assert.equal(d.tasks.reduce((a, t) => a + t.minutes, 0), m); assert.ok(d.tasks.every((t) => t.minutes >= 5 && t.title && t.id));
  }
});
test('больше времени — другие занятия, а не те же с большими минутами', () => {
  for (let i = 0; i < 14; i++) {
    const t = [20, 40, 60].map((daily) => { const p = prof({ daily }); return E.dayTasks(p, E.addDays(p.start, 14 + i), C, R, []).tasks.filter((x) => x.skill !== 'V').map((x) => x.title).join('|'); });
    assert.equal(new Set(t).size, 3, 'день ' + i + ': ' + t.join('  ///  '));
  }
});
test('в одном дне нет двух одинаковых занятий', () => {
  for (const daily of [15, 20, 30, 40, 60, 90, 120]) for (const d of days(prof({ daily }), 120)) assert.equal(new Set(d.tasks.map((t) => t.title)).size, d.tasks.length, daily + ' ' + d.date);
});
test('время занятия реальное: текст не меньше 20 минут, эссе не меньше 40, полный тест аудирования не меньше 40', () => {
  for (const daily of [15, 20, 25, 40, 60, 90, 120]) for (const d of days(prof({ daily }))) d.tasks.forEach((t) => {
    if (/один текст|Чтение: текст/.test(t.title)) assert.ok(t.minutes >= 20, t.title + t.minutes);
    if (/два текста/.test(t.title)) assert.ok(t.minutes >= 45); if (/три текста/.test(t.title)) assert.ok(t.minutes >= 60);
    if (/задание 2/.test(t.title)) assert.ok(t.minutes >= 40, t.title + t.minutes); if (/задание 1/.test(t.title)) assert.ok(t.minutes >= 20);
    if (/полный тест, 4 части/.test(t.title)) assert.ok(t.minutes >= 40); if (/две части/.test(t.title)) assert.ok(t.minutes >= 25);
  });
});
test('за неделю есть аудирование, чтение, письмо и карточки', () => {
  for (const daily of [15, 20, 40, 60]) { const w = days(prof({ daily }), 7).flatMap((d) => d.tasks.map((t) => t.skill)); for (const s of ['L', 'W', 'V'].concat(daily >= 20 ? ['R'] : [])) assert.ok(w.includes(s), daily + ' нет ' + s); }
});
