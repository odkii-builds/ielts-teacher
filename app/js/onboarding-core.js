/* Онбординг без экрана: подстройка вопросов, примерный балл, перенос гостя в аккаунт. Балл — ориентир, не официальная оценка. */
(function (root) {
  'use strict';
  const LV = ['A2', 'B1', 'B2', 'C1'], N = 6, TTL = 7 * 864e5;
  const Q = (id, lv, topic, q, o, a, why) => ({ id, lv, topic, q, o, a, why });
  const BANK = [
    Q('a1', 'A2', 'tenses', 'My brother ___ football every Saturday.', ['play', 'plays', 'playing'], 1, 'Каждую субботу — привычка, это Present Simple. С he добавляем -s.'),
    Q('a2', 'A2', 'prepositions', 'The shop opens ___ nine o’clock.', ['in', 'on', 'at'], 2, 'С точным временем на часах всегда at.'),
    Q('a3', 'A2', 'tenses', 'We ___ to Spain last summer.', ['went', 'go', 'have gone'], 0, 'Last summer — законченное прошлое, нужен Past Simple.'),
    Q('a4', 'A2', 'comparison', 'This book is ___ than the film.', ['good', 'better', 'best'], 1, 'Сравниваем две вещи через than: good → better.'),
    Q('a5', 'A2', 'articles', 'She has ___ interesting job.', ['a', 'an', '—'], 1, 'Перед гласным звуком ставим an.'),
    Q('b1', 'B1', 'tenses', 'I ___ my keys, so I can’t open the door.', ['lost', 'have lost', 'was losing'], 1, 'Результат важен сейчас: дверь не открыть. Это Present Perfect.'),
    Q('b2', 'B1', 'conditionals', 'If she ___ the bus, she will be late.', ['misses', 'will miss', 'missed'], 0, 'После if о будущем говорим в Present Simple.'),
    Q('b3', 'B1', 'collocations', 'I need to ___ a decision by Friday.', ['do', 'make', 'have'], 1, 'Решение по-английски «делают» словом make: make a decision.'),
    Q('b4', 'B1', 'linking', '___ it was raining, they went for a walk.', ['Although', 'Despite', 'However'], 0, 'Дальше идёт полное предложение, поэтому although. После despite было бы the rain.'),
    Q('c1', 'B2', 'passive', 'The results ___ next week.', ['will announce', 'will be announced', 'are announcing'], 1, 'Результаты не объявляют сами: нужен пассив will be announced.'),
    Q('c2', 'B2', 'conditionals', 'If I ___ about the meeting, I would have come.', ['knew', 'have known', 'had known'], 2, 'Сожаление о прошлом: if + had known, would have come.'),
    Q('c3', 'B2', 'collocations', 'The new law had a major ___ on small firms.', ['impact', 'result', 'reason'], 0, 'Have an impact on — «сильно повлиять на». Часто встречается в Writing.'),
    Q('c4', 'B2', 'relative', 'Students ___ first language is not English often need extra time.', ['who', 'which', 'whose'], 2, 'Чей язык? Whose показывает принадлежность.'),
    Q('d1', 'C1', 'inversion', 'Rarely ___ such a clear explanation.', ['I have heard', 'have I heard', 'I heard'], 1, 'После rarely в начале предложения порядок слов как в вопросе.'),
    Q('d2', 'C1', 'collocations', 'The study ___ light on how children learn.', ['throws', 'opens', 'puts'], 0, 'Throw light on — «прояснить». Устойчивое выражение из научных текстов.'),
    Q('d3', 'C1', 'subjunctive', 'It is essential that every applicant ___ on time.', ['arrives to', 'arrive', 'arriving'], 1, 'После it is essential that глагол стоит без -s: arrive.'),
    Q('d4', 'C1', 'linking', 'The plan was approved, ___ with some changes.', ['albeit', 'despite', 'whereas'], 0, 'Albeit = «хотя и»: можно ставить перед короткой фразой, а не целым предложением.'),
  ];
  const READ = {
    text: 'The museum began opening at night in 2015. Tickets cost the same as during the day, but most of those who come after dark are local residents rather than tourists.',
    claim: 'The museum opened at night in order to attract more tourists.', o: ['True', 'False', 'Not given'], a: 2,
    why: 'Год, цена и посетители в тексте есть, а зачем музей открыли ночью, не сказано. Это Not given, а не False. Частая ловушка в Reading.',
  };
  const TOPICS = { tenses: 'времена', prepositions: 'предлоги', articles: 'артикли', comparison: 'сравнения', conditionals: 'условные предложения', collocations: 'сочетания слов', linking: 'слова-связки', passive: 'пассив', relative: 'who, which, whose', inversion: 'порядок слов', subjunctive: 'сложная грамматика' };
  const byId = Object.fromEntries(BANK.map((q) => [q.id, q]));

  function nextQuestion(answers) {
    if (answers.length >= N) return null;
    let lv = 1;
    answers.forEach((a) => { const i = LV.indexOf(byId[a.id].lv); lv = Math.max(0, Math.min(3, i + (a.ok ? 1 : -1))); });
    const used = new Set(answers.map((a) => a.id));
    // если на уровне вопросы кончились, берём ближайший уровень
    const order = [0, 1, 2, 3].sort((x, y) => Math.abs(x - lv) - Math.abs(y - lv));
    for (const i of order) { const q = BANK.find((x) => x.lv === LV[i] && !used.has(x.id)); if (q) return q; }
    return null;
  }
  // Самый правдоподобный уровень по сетке: у каждого вопроса своя сложность и шанс угадать
  function estimate(answers, read) {
    const items = answers.map((a) => [LV.indexOf(byId[a.id].lv) + 0.5, a.ok]);
    if (typeof read === 'boolean') items.push([2, read]);
    let sum = 0, w = 0;
    for (let t = -0.5; t <= 4.5; t += 0.05) {
      let l = Math.exp(-((t - 1.9) ** 2) / (2 * 1.5 ** 2));
      items.forEach(([b, ok]) => { const p = 1 / 3 + (2 / 3) / (1 + Math.exp(-2.2 * (t - b))); l *= ok ? p : 1 - p; });
      sum += t * l; w += l;
    }
    const t = sum / w;
    const band = Math.max(3.5, Math.min(7, Math.round((3.2 + 1.08 * t) * 2) / 2));
    const miss = {};
    answers.forEach((a) => { if (!a.ok) { const k = byId[a.id].topic; miss[k] = (miss[k] || 0) + 1; } });
    return { band, cefr: band >= 7 ? 'C1' : band >= 5.5 ? 'B2' : band >= 4.5 ? 'B1' : 'A2', weak: Object.keys(miss).sort((x, y) => miss[y] - miss[x]).slice(0, 3) };
  }
  const STEPS = ['start', 'why', 'target', 'when', 'q', 'read', 'report', 'plan', 'save'];
  const WHY = ['study', 'work', 'home', 'self'], WHEN = ['3m', '6m', 'later', 'none'], MIN = [20, 40, 60];
  const blank = (now) => ({ v: 1, ts: now, step: 'start', why: '', target: 6.5, when: '', answers: [], read: null, minutes: 20 });
  function resume(raw, now) {
    let s; try { s = JSON.parse(raw); } catch (e) { s = null; }
    if (!s || s.v !== 1 || !(now - s.ts < TTL) || !STEPS.includes(s.step)) return blank(now);
    const o = blank(s.ts);
    o.step = s.step;
    if (WHY.includes(s.why)) o.why = s.why;
    if (WHEN.includes(s.when)) o.when = s.when;
    if (MIN.includes(s.minutes)) o.minutes = s.minutes;
    if (s.target >= 4 && s.target <= 9 && s.target * 2 % 1 === 0) o.target = s.target;
    if (Array.isArray(s.answers)) o.answers = s.answers.filter((a) => a && byId[a.id]).slice(0, N).map((a) => ({ id: a.id, ok: a.ok === true }));
    if (typeof s.read === 'boolean') o.read = s.read;
    if (s.test === true) o.test = true;
    if (STEPS.indexOf(o.step) > 4 && o.answers.length < N) o.step = 'q';
    else if (STEPS.indexOf(o.step) > 5 && o.read === null) o.step = 'read';
    return o;
  }
  const HOURS = { 20: 2.5, 40: 4.5, 60: 7 }, WORDS = { 20: 8, 40: 12, 60: 15 };
  function profilePatch(s, today) {
    const e = estimate(s.answers, s.read), lo = Math.max(1, e.band - 0.5);
    // Две недели «стартовых проверок» по 70 минут пропускаем: уровень уже примерно известен, а человек выбрал своё время
    const start = new Date(Date.parse(today + 'T00:00:00Z') - 14 * 864e5).toISOString().slice(0, 10);
    return { target: { overall: s.target, min: Math.max(4, s.target - 0.5) }, daily: s.minutes, hours: HOURS[s.minutes], newPerDay: WORDS[s.minutes], start, test_date: '',
      skills: { L: lo, R: e.band, W: lo, S: lo }, why: s.why, when: s.when, placement: { cefr: e.cefr, band: e.band, byLv: {}, weak: e.weak, date: today, quick: true, ans: Object.fromEntries(s.answers.map((a) => [a.id, a.ok ? 1 : 0]).concat([['read', s.read ? 1 : 0]])) } };
  }
  function gapText(band, target) {
    const d = target - band;
    if (d <= 0) return 'По этим вопросам ты уже около цели. Дальше нужно закрепить уровень на полных тестах.';
    const n = d === 0.5 ? 'полбалла' : d === 1 ? '1 балл' : String(d).replace('.', ',') + (d % 1 ? ' балла' : d < 5 ? ' балла' : ' баллов');
    return 'До цели примерно ' + n + '.';
  }
  function adopt(db, guest, offline) {
    const has = (d) => !!(d && d.profiles && Object.keys(d.profiles).length);
    if (!has(guest) || offline) return { db, adopted: false, drop: false };
    return has(db) ? { db, adopted: false, drop: true } : { db: guest, adopted: true, drop: true };
  }
  const wall = (since, today) => since !== today;
  const api = { BANK, READ, TOPICS, STEPS, N, byId, nextQuestion, estimate, resume, blank, profilePatch, gapText, adopt, wall };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OnboardingCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
