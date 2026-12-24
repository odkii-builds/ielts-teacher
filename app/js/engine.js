/* IELTS Teacher — движок плана. Чистые функции, работает в браузере и в Node (тесты). */
(function (root) {
  'use strict';
  const Rules = typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./rules.js') : root.Rules;
  const SK = ['L', 'R', 'W', 'S'];
  const PHASES = [
    { id: 'P0', name: 'Диагностика', from: 1, to: 2, goal: 'стартовый профиль' },
    { id: 'P1', name: 'Фундамент', from: 3, to: 18, goal: '~5.5–6.0' },
    { id: 'P2', name: 'Навыки', from: 19, to: 34, goal: '~6.5' },
    { id: 'P3', name: 'Точность 7+', from: 35, to: 48, goal: '~7.0–7.5' },
    { id: 'P4', name: 'Финиш/тест', from: 49, to: 52, goal: 'тест' },
    { id: 'BUF', name: 'Буфер/пересдача', from: 53, to: 78, goal: '7.5–8.0' },
  ];

  const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const fmt = (d) => d.toISOString().slice(0, 10);
  const addDays = (s, n) => fmt(new Date(pd(s).getTime() + n * 86400000));
  const daysBetween = (a, b) => Math.floor((pd(b) - pd(a)) / 86400000);
  const weekNo = (start, date) => Math.max(1, Math.floor(daysBetween(start, date) / 7) + 1);
  const phaseFor = (w) => PHASES.find((p) => w >= p.from && w <= p.to) || PHASES[PHASES.length - 1];
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);

  /** Оценка тяжести ошибок по журналу (последние 30 дней): тег -> 0..1 */
  function errorSeverity(errors, today) {
    const cut = addDays(today, -30);
    const c = {};
    (errors || []).forEach((e) => { if (e.date >= cut) c[e.tag] = (c[e.tag] || 0) + 1; });
    const max = Math.max(1, ...Object.values(c));
    const out = {};
    Object.keys(c).forEach((k) => { out[k] = c[k] / max; });
    return out;
  }

  /** Веса навыков (сумма = 1). Правила из docs/01 §4. */
  function weights(profile, sev) {
    sev = sev || {};
    const tgt = profile.target.overall;
    const gaps = SK.map((s) => Math.max(0, tgt - profile.skills[s]));
    const sum = gaps.reduce((a, b) => a + b, 0);
    let w = gaps.map((g) => (sum === 0 ? 0.25 : 0.10 + 0.60 * g / sum));
    SK.forEach((s, i) => {
      const heavy = Object.keys(sev).filter((t) => t.startsWith(s + '-') && sev[t] > 0.6).length;
      if (heavy >= 2) w[i] += 0.05;
      if (s === 'W' || s === 'S') w[i] += 0.05;
    });
    const tot = w.reduce((a, b) => a + b, 0);
    const res = {};
    SK.forEach((s, i) => { res[s] = w[i] / tot; });
    return res;
  }

  const pick = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];

  function resFor(key, content, resources, i) {
    const ids = (content.resourceMap[key] || []).filter((id) => {
      const r = resources.find((x) => x.id === id);
      return r && r.ru_risk !== true && r.status !== 'dead';
    });
    if (!ids.length) return null;
    const r = resources.find((x) => x.id === pick(ids, i));
    return { id: r.id, name: r.name, url: r.url, search: r.search_query || null, status: r.status };
  }

  function weakTag(sev, skill) {
    const t = Object.keys(sev).filter((k) => k.startsWith(skill + '-') && sev[k] > 0.5).sort((a, b) => sev[b] - sev[a]);
    return t[0] || null;
  }

  const L_TAG = {
    'L-SPELL': 'Диктант на орфографию и числа (имена, даты, телефоны)',
    'L-PLURAL': 'Диктант: окончания -s/-ed, единственное/множественное число',
    'L-NUM': 'Диктант на числа, даты, цены',
    'L-DISTR': 'Тренировка «ловушек»: исправления и отрицания по ходу записи',
    'L-MAP': 'Подписи к плану или карте: направления и предлоги места',
    'L-LIMIT': 'Практика лимита слов: считать слова в ответе',
  };
  const R_TAG = {
    'R-TFNG': 'Только «Верно / Неверно / Не указано» (True/False/Not Given): 3 коротких отрывка, обоснуй каждый ответ цитатой',
    'R-MH': 'Подбор заголовков к абзацам: сначала главная мысль абзаца, потом заголовок',
    'R-MI': 'Поиск абзаца по информации: поиск по перефразам, не по словам',
    'R-COMP': 'Заполнение пропусков: слова из текста, лимит слов, форма слова',
    'R-MCQ': 'Выбор ответа из вариантов: исключай неверные варианты с доказательством',
    'R-TIME': 'Время: 20 минут на текст, жёсткий таймер',
  };

  function skillTask(skill, ctx) {
    const { phase, idx, minutes, profile, content, resources, sev } = ctx;
    const p = phase.id;
    const early = p === 'P0' || p === 'P1';
    const mid = p === 'P2';
    const t = { skill, minutes, resource: null };
    const tag = weakTag(sev, skill);
    if (skill === 'L') {
      if (tag && L_TAG[tag] && idx % 2 === 0) {
        t.title = 'Аудирование: ' + L_TAG[tag];
        t.resource = resFor('L:basic', content, resources, idx);
      } else if (early) {
        t.title = 'Аудирование: диктант 5 предложений + слушание со скриптом';
        t.desc = 'Послушай отрывок 2–3 раза без текста, запиши, сверь со скриптом, выпиши 5 непонятных слов или словосочетаний в карточки.';
        t.resource = resFor('L:basic', content, resources, idx);
      } else if (mid) {
        t.title = 'Аудирование: лекция/монолог + конспект';
        t.desc = 'Слушай один раз, делай заметки по ключевым словам; затем сверка со скриптом/субтитрами. Раз в 3 дня — одна секция официального теста.';
        t.resource = resFor(idx % 3 === 0 ? 'L:test' : 'L:academic', content, resources, idx);
      } else {
        t.title = 'Аудирование: секция по таймеру (секция ' + (3 + (idx % 2)) + ') + разбор ошибок';
        t.desc = 'Один проход, как на экзамене. Каждую ошибку запиши на вкладке «Ошибки».';
        t.resource = resFor('L:test', content, resources, idx);
      }
    } else if (skill === 'R') {
      if (tag && R_TAG[tag] && idx % 2 === 0) {
        t.title = 'Чтение: ' + R_TAG[tag];
        t.resource = resFor('R:test', content, resources, idx);
      } else if (early) {
        t.title = 'Чтение: статья B1–B2, поиск перефразов';
        t.desc = 'Читай 15–20 минут. Подчеркни 8 перефразов (то же самое другими словами) и 8 новых словосочетаний; перескажи абзац своими словами.';
        t.resource = resFor('R:basic', content, resources, idx);
      } else if (mid) {
        const qt = pick(content.questionTypes, idx);
        t.title = 'Чтение: тип вопросов — ' + qt;
        t.desc = '2–3 задания именно этого типа, затем разбор логики ошибок.';
        t.resource = resFor('R:test', content, resources, idx);
      } else {
        t.title = 'Чтение: один текст за 20 минут (строго) + разбор';
        t.resource = resFor('R:test', content, resources, idx);
      }
    } else if (skill === 'W') {
      const isT1day = idx % 2 === 1;
      if (early) {
        const q = pick(content.writingPrompts, idx);
        t.title = 'Письмо: два связных абзаца (80–120 слов)';
        t.desc = 'Тема: «' + q.text + '». Один абзац — одна идея + пример. Проверь по чек-листу, исправь, отправь на проверку (вкладка «Проверка»).';
      } else if (isT1day) {
        if (profile.module === 'general') {
          const l = pick(content.letterPrompts, idx);
          t.title = 'Письмо, задание 1 (General): письмо — ' + l.tone;
          t.desc = l.text + ' 20 минут, 150+ слов.';
        } else {
          t.title = 'Письмо, задание 1 (Academic): ' + pick(content.task1Types, idx);
          t.desc = 'Возьми задание 1 нужного типа из официальных/открытых тестов. Сначала Overview (общий вывод: главные тренды без цифр), затем 2 абзаца с деталями. 20 минут, 150+ слов.';
        }
      } else {
        const q = pick(content.writingPrompts, idx);
        t.title = 'Письмо, задание 2: эссе (' + q.type + ')' + (early || mid ? '' : ' — по таймеру 40 мин');
        t.desc = 'Вопрос: «' + q.text + '». План 5 мин → текст 250+ слов → самопроверка по чек-листу → проверка → перепиши слабый абзац.';
      }
      t.resource = resFor('W', content, resources, idx);
    } else if (skill === 'S') {
      if (early) {
        const tp = pick(content.speakingTopics, idx);
        t.title = 'Говорение, часть 1: тема «' + tp + '» — 6 вопросов, запись';
        t.desc = 'Отвечай 2–3 предложениями: ответ + причина + пример. Прослушай запись, отметь паузы и ошибки.';
      } else if (mid) {
        const c = pick(content.cueCards, idx);
        t.title = 'Говорение, часть 2: «' + c + '»';
        t.desc = '1 минута на заметки (ключевые слова), 2 минуты речи, запись. Повтори тему на следующий день, улучшив концовку.';
      } else {
        const c = pick(content.cueCards, idx + 3);
        t.title = 'Говорение: полный прогон частей 1–3 (11–14 мин) — «' + c + '»';
        t.desc = 'В паре: один экзаменатор, один кандидат, затем обмен. Оценка по 4 критериям, ошибки в журнал.';
      }
      t.resource = resFor('S', content, resources, idx);
    }
    t.id = '';
    return t;
  }

  function fixedTask(skill, title, minutes, desc, resKey, ctx) {
    return { skill, title, minutes, desc: desc || '', resource: resKey ? resFor(resKey, ctx.content, ctx.resources, ctx.idx) : null, id: '' };
  }

  /* Занятия с честной длительностью. block берёт самое большое, что влезает в оставшиеся минуты; время не растягиваем. */
  const early_ = (ctx) => ctx.phase.id === 'P0' || ctx.phase.id === 'P1';
  function block(skill, room, ctx) {
    const { idx, sev } = ctx, tag = weakTag(sev, skill), T = (minutes, title, desc, res) => fixedTask(skill, title, minutes, desc, res, ctx);
    if (skill === 'L') {
      if (tag && L_TAG[tag] && idx % 2 === 0 && room >= 15) return T(15, 'Аудирование: ' + L_TAG[tag], 'Это слабое место по журналу ошибок. Одна часть теста, потом разбор.', 'L:basic');
      if (room >= 40) return T(40, 'Аудирование: полный тест, 4 части', 'Запись звучит один раз, как на экзамене. Потом сверь ошибки с текстом записи.', 'L:test');
      if (room >= 25) return T(25, 'Аудирование: две части теста и разбор', 'Запись один раз. После сдачи найди в тексте записи место каждой ошибки.', 'L:test');
      if (room >= 15) return T(15, 'Аудирование: одна часть теста и разбор', 'Запись один раз. После сдачи найди в тексте записи место каждой ошибки.', 'L:test');
      if (room >= 10) return T(10, 'Аудирование: диктант, 5 предложений', 'Слушай, записывай, сверяй. Непонятные слова добавь в карточки.', 'L:basic');
    } else if (skill === 'R') {
      if (tag && R_TAG[tag] && idx % 2 === 0 && room >= 20) return T(20, 'Чтение: ' + R_TAG[tag], 'Это слабое место по журналу ошибок. Один текст, смотри на этот тип заданий.', 'R:test');
      if (room >= 60) return T(60, 'Чтение: полный тест, три текста', '60 минут без пауз, как на экзамене.', 'R:test');
      if (room >= 45) return T(45, 'Чтение: два текста и разбор', 'По 20 минут на текст. Потом найди в тексте доказательство для каждой ошибки.', 'R:test');
      if (room >= 30) return T(30, 'Чтение: текст за 20 минут и разбор', 'Потом найди в тексте доказательство для каждой ошибки.', 'R:test');
      if (room >= 20) return T(20, 'Чтение: один текст по таймеру', '20 минут, как на экзамене.', 'R:test');
    } else if (skill === 'W') {
      if (!early_(ctx) && room >= 20) {
        const essay = idx % 2 === 0 && room >= 40, minutes = essay ? (room >= 50 ? 50 : 40) : (room >= 30 ? 30 : 20);
        return skillTask('W', Object.assign({}, ctx, { idx: essay ? idx : idx % 2 ? idx : idx + 1, minutes }));
      }
      const q = pick(ctx.content.writingPrompts, idx);
      if (room >= 25) return T(25, 'Письмо: два связных абзаца', 'Тема: «' + q.text + '». Один абзац — одна идея и пример, 80–120 слов. Проверь по чек-листу и исправь.', 'W');
      if (room >= 15) return T(15, 'Письмо: один абзац', 'Тема: «' + q.text + '». Одна идея и пример, 50–70 слов. Перечитай и исправь ошибки.', 'W');
    }
    return null;
  }
  const cardsTask = (m) => ({ skill: 'V', title: m > 5 ? 'Карточки: повтори слова и выучи новые' : 'Карточки: повтори слова', minutes: m, desc: 'Приложение само покажет, что пора повторить. Учи слово вместе с примером.', resource: null, id: '' });
  /** Занятия ровно на budget минут: карточки, главное занятие дня, потом то, что влезло. */
  function compose(budget, order, ctx) {
    let cards = budget <= 25 ? 5 : budget <= 45 ? 10 : 15, left = budget - cards;
    const main = [], used = new Set();
    const add = (s, room) => { const b = block(s, room, ctx); if (!b || used.has(b.title)) return false; main.push(b); used.add(b.title); left -= b.minutes; return true; };
    // на главное занятие не хватило из-за карточек: в этот день обходимся без них
    if (!add(order[0], left) && block(order[0], budget, ctx)) { left = budget; cards = 0; add(order[0], left); }
    for (const s of order.slice(1).concat(order)) if (left >= 10) add(s, left);
    const err = left >= 5 && (cards || left >= 5) ? Math.min(10, left) : 0; left -= err;
    if (cards) { const more = Math.min(10, left); cards += more; left -= more; }
    const tasks = (cards ? [cardsTask(cards)] : []).concat(main);
    if (left >= 5) tasks.push(fixedTask('V', 'Закрепление слов: свои предложения', left, 'Возьми новые сочетания слов и придумай с каждым предложение.', 'V', ctx));
    if (err) tasks.push({ skill: 'ALL', title: 'Разбор ошибок', minutes: err, desc: 'Вкладка «Ошибки»: что написал и как правильно.', resource: null, id: '' });
    return tasks;
  }

  /** Задания на конкретную дату. Детерминированно (одинаковый вход → одинаковый выход). */
  function dayTasks(profile, date, content, resources, errors) {
    const week = weekNo(profile.start, date);
    const phase = phaseFor(week);
    const dow = pd(date).getUTCDay(); // 0 вс .. 6 сб
    const idx = Math.max(0, daysBetween(profile.start, date));
    const sev = errorSeverity(errors, date);
    const w = weights(profile, sev);
    const H = profile.hours;
    const lighten = week % 4 === 0 ? 0.7 : 1;
    const ctx = { phase, idx, profile, content, resources, sev, content_: content };
    const tasks = [];
    const srs = () => ({ skill: 'V', title: 'Карточки: повтори старые слова и выучи новые', minutes: 15, desc: 'Вкладка «Карточки». Приложение само покажет, что пора повторить, и добавит новые слова. Учи слово вместе с примером, а не отдельно.', resource: null, id: '' });
    const recap = () => ({ skill: 'ALL', title: 'Недельный обзор: прогресс, топ-3 ошибки, план на неделю', minutes: 20, desc: 'Вкладка «Прогресс». Один вывод и одно изменение на следующую неделю.', resource: null, id: '' });

    // Главное занятие дня. Второе — то, что по весам отстаёт сильнее; говорение не предлагаем: в приложении его не потренировать
    const mainOf = { 1: 'L', 2: 'R', 3: 'W', 4: 'L', 5: 'W', 6: ['L', 'R', 'W'][week % 3], 0: week % 2 ? 'R' : 'L' }[dow];
    const order = [mainOf].concat(SK.filter((x) => x !== mainOf && x !== 'S').sort((a, b) => w[b] - w[a]));
    if (profile.daily) {
      tasks.push(...compose(Math.max(15, r5(profile.daily)), order, ctx));
    } else if (phase.id === 'P0') {
      const round = week;
      const m = { 1: ['L', 'Стартовая проверка Аудирование: полный официальный тест, без пауз', 'L:test'], 2: ['R', 'Стартовая проверка Чтение: полный официальный тест (60 мин)', 'R:test'], 3: ['W', 'Стартовая проверка письма: задание 1 (20 мин) + задание 2 (40 мин)', 'W'], 4: ['S', 'Стартовая проверка говорения: запись ответов на части 1–3', 'S'] };
      if (m[dow]) {
        const [s, title, key] = m[dow];
        tasks.push(fixedTask(s, title + ' (раунд ' + round + '/2)', 70, 'Результат внеси: «Ещё» → «Прогресс» → «Новый мок» (мок — пробный экзамен); ошибки добавь на вкладке «Ошибки».', key, ctx));
        tasks.push(srs());
      } else if (dow === 5) {
        tasks.push(srs());
        tasks.push(fixedTask('ALL', 'Разбор стартовой проверки: ошибки и обновление уровня', 45, 'Для аудирования и чтения переведи число верных ответов в оценку IELTS (band) — вкладка «Прогресс». Для письма и говорения нажми «Загрузить отчёт ИИ»: вставь ответ проверяющего, и оценки с ошибками сохранятся.', null, ctx));
      } else if (dow === 6) {
        tasks.push(fixedTask('L', 'Лёгкое слушание для удовольствия (подкаст или 6 Minute English)', 45, 'Без напряжения: понимать общий смысл.', 'L:basic', ctx));
        tasks.push(fixedTask('R', 'Лёгкое чтение для удовольствия: статья по интересной теме', 45, '', 'R:basic', ctx));
      } else {
        tasks.push(fixedTask('L', 'Лёгкий день: слушание на интересную тему', 30, '', 'L:basic', ctx));
        tasks.push(recap());
      }
    } else {
      const dayMin = (dow === 6 ? 0.25 : dow === 0 ? 0.15 : 0.12) * H * 60 * lighten;
      if (dow >= 1 && dow <= 5) {
        const rest = dayMin - 15;
        const primaryMap = { 1: 'L', 2: 'R', 3: 'W', 4: 'S', 5: 'W' };
        const primary = primaryMap[dow];
        const pm = r5(rest * 0.6);
        const sm = r5(rest * 0.4);
        tasks.push(srs());
        const pt = skillTask(primary, Object.assign({}, ctx, { minutes: pm, idx: dow === 5 ? idx + 1 : idx }));
        tasks.push(pt);
        if (dow === 1) tasks.push(fixedTask('G', 'Грамматика: одна тема из журнала ошибок + 10 упражнений', sm, 'Справочник/учебник: Cambridge Dictionary Grammar или Murphy / Grammar for IELTS. Затем 3 своих предложения.', 'G', ctx));
        else if (dow === 2) tasks.push(fixedTask('V', 'Закрепление слов: 8 новых словосочетаний → 8 своих предложений', sm, 'Сегодняшние словосочетания используй в письме и речи в течение 3 дней.', 'V', ctx));
        else {
          const others = SK.filter((s) => s !== primary).sort((a, b) => w[b] - w[a]);
          const sec = dow === 4 && w.L < 0.3 ? 'L' : others[0];
          tasks.push(skillTask(sec, Object.assign({}, ctx, { minutes: sm, idx: idx + 2 })));
          if (dow === 4) tasks.push(fixedTask('S', 'Повторяй за диктором: 3 раза один отрывок и запиши себя', 10, '', 'S', ctx));
        }
        if (primary === 'W' || primary === 'S') tasks.push({ skill: 'ALL', title: 'Разбор ошибок → журнал (вкладка «Ошибки»)', minutes: 10, desc: 'Каждая ошибка: что написал → как правильно.', resource: null, id: '' });
      } else if (dow === 6) {
        const k = week % 4;
        if (k === 0) {
          tasks.push(fixedTask('ALL', 'ПРОБНЫЙ ЭКЗАМЕН (часть 1): аудирование + чтение подряд, как на экзамене', 100, 'Официальный тест нужного модуля. Результат внеси: «Ещё» → «Прогресс» → «Новый мок» (мок — пробный экзамен).', 'L:test', ctx));
          tasks.push(fixedTask('W', 'ПРОБНЫЙ ЭКЗАМЕН (часть 2): Письмо: задание 1 + задание 2, 60 мин', 60, '', 'W', ctx));
          tasks.push({ skill: 'ALL', title: 'Разбор пробного экзамена: все ошибки в журнал, 3 вывода', minutes: 45, desc: '', resource: null, id: '' });
        } else {
          const sec = { 1: ['L', 'Аудирование: полный тест по таймеру', 'L:test'], 2: ['R', 'Чтение: полный тест, 60 мин', 'R:test'], 3: ['W', 'Письмо: задание 1 + задание 2 по таймеру', 'W'] }[k];
          tasks.push(fixedTask(sec[0], 'Пробный экзамен, часть: ' + sec[1], r5(dayMin * 0.65), '', sec[2], ctx));
          tasks.push({ skill: 'ALL', title: 'Разбор: ошибки в журнал и повтор слабых типов заданий', minutes: r5(dayMin * 0.35), desc: '', resource: null, id: '' });
        }
      } else {
        tasks.push(srs());
        tasks.push(fixedTask('L', 'Лёгкое слушание или чтение по интересам (отдых)', r5(dayMin - 35), 'Подкаст или лекция; 5 минут повторения за диктором (shadowing).', 'L:academic', ctx));
        tasks.push(fixedTask('S', 'Говорение в паре (если есть партнёр): 10 мин, части 2–3 с обратной связью', 10, '', 'S', ctx));
        tasks.push(recap());
      }
    }
    tasks.forEach((t, i) => { t.id = date + '#' + i; });
    return { date, week, phase: phase.id, phaseName: phase.name, weights: w, tasks, total: tasks.reduce((a, t) => a + t.minutes, 0) };
  }

  // ---------- SRS (упрощённый SM-2) ----------
  function newCard(f, b, id) { return { id: id || ('c' + Math.random().toString(36).slice(2, 9)), f, b, ease: 2.5, interval: 0, reps: 0, due: null, seen: false }; }
  function dueCards(cards, today, newLimit, newShownToday) {
    const due = cards.filter((c) => c.seen && c.due <= today);
    const fresh = cards.filter((c) => !c.seen).slice(0, Math.max(0, newLimit - (newShownToday || 0)));
    return { due, fresh };
  }
  /** q: 0 again, 1 hard, 2 good, 3 easy. Меняет карту и возвращает её. */
  function review(c, q, today) {
    c.seen = true;
    if (q === 0) { c.reps = 0; c.interval = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = today; return c; }
    if (q === 1) { c.interval = Math.max(1, Math.round(Math.max(c.interval, 1) * 1.2)); c.ease = Math.max(1.3, c.ease - 0.15); }
    else if (q === 2) { c.interval = c.reps === 0 ? 1 : c.reps === 1 ? 4 : Math.round(c.interval * c.ease); }
    else { c.interval = c.reps === 0 ? 3 : Math.round(Math.max(c.interval, 1) * c.ease * 1.3); c.ease += 0.15; }
    c.reps += 1;
    c.due = addDays(today, c.interval);
    return c;
  }


  // ---------- Заучивание (как в Quizlet): карточка не закрывается, пока её не отметят «Выучил» ----------
  const GAPS = [2, 5, 10, 20]; // через сколько показов вернётся карточка при оценке again/hard/good/easy
  const exAll = (c) => [c.ex].concat(c.ex2 || []);
  const exIdx = (c) => (c.ex2 && c.ex2.length ? (c.rv || 0) % (1 + c.ex2.length) : 0);
  const exOf = (c) => exAll(c)[exIdx(c)];
  const exTr = (c) => { const i = exIdx(c); return i === 0 ? c.exr : (c.ex2r && c.ex2r[i - 1]); };
  const isWord = (c) => !!(c && c.t && c.ex);
  /** Слово, которого касались хоть как-то: показано, выучено, повторялось, закреплялось. */
  /** Слово, добавленное из текста для чтения (метка rd): в «Закрепить» идёт первым, даже если ещё не учили. */
  const fromRead = (c) => !!(c && c.rd);
  const touched = (c) => isWord(c) && !!(c.seen || c.mastered || c.reps > 0 || c.lv > 0 || c.ls || c.fs || c.due || c.rv > 0);
  const MARK = /\[\[([^\[\]]+)\]\]/;
  const plain = (ex) => String(ex).replace(/\[\[([^\[\]]+)\]\]/g, '$1');
  /** Режим показа: flip → mcq → write по мере роста уровня; выученные повторяются обычной карточкой. */
  function lrMode(c) {
    if (!isWord(c) || c.mastered || (c.lv || 0) <= 0) return 'flip';
    return c.lv <= 2 ? 'mcq' : 'write';
  }
  /** Оценка во время заучивания. Возвращает, через сколько показов вернуть карточку. */
  function lrRate(c, q) {
    c.seen = true; c.lv = c.lv || 0;
    if (q === 0) c.lv = 0; else if (q === 2) c.lv = Math.min(5, c.lv + 1); else if (q === 3) c.lv = Math.min(5, c.lv + 2);
    return GAPS[q];
  }
  /** Пользователь сам отметил «Выучил»: дальше — повторение через 3 дня, потом по SM-2. */
  function master(c, today) { c.seen = true; c.mastered = true; c.lv = 5; c.reps = 1; c.interval = 3; c.ease = c.ease || 2.5; c.due = addDays(today, 3); return c; }
  function unmaster(c) { c.mastered = false; c.lv = 0; c.reps = 0; c.interval = 0; c.due = null; return c; }
  /** Повторение выученной карточки. again возвращает её в заучивание. */
  function reviewMastered(c, q, today) {
    if (q === 0) { unmaster(c); c.seen = true; return 'relearn'; }
    review(c, q, today); return 'scheduled';
  }
  const strHash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const seeded = (seed) => { let a = strHash(String(seed)) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /** n новых карточек: колода уже упорядочена «на ступень выше уровня → свой уровень → …», берём случайные из начала (окно 4×n), чтобы набор менялся день ото дня. */
  function pickFresh(unseen, n, seed) {
    if (n <= 0) return [];
    const win = unseen.slice(0, Math.max(n * 4, n)); const rnd = seeded(seed);
    for (let i = win.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [win[i], win[j]] = [win[j], win[i]]; }
    return win.slice(0, n);
  }
  const RECENT = 10, OLDEST = 5;
  /** Набор дня: новые + 10 «вчерашних» (последние введённые) + 5 самых давних из невыученных; плюс выученные к повторению.
   *  Карточки, которых уже касались сегодня (ls === today), остаются в наборе — состав не меняется от перезагрузки. */
  function buildSession(cards, today, cap, newLeft) {
    const unm = cards.filter((c) => c.seen && !c.mastered);
    const touched = unm.filter((c) => c.ls === today);
    const older = unm.filter((c) => c.ls !== today);
    const touchedOld = touched.filter((c) => (c.fs || '') < today).length;
    const quota = Math.max(0, RECENT + OLDEST - touchedOld);
    const recent = older.slice().sort((a, b) => (b.fs || '').localeCompare(a.fs || '') || (a.lv || 0) - (b.lv || 0)).slice(0, Math.min(RECENT, quota));
    const rid = new Set(recent.map((c) => c.id));
    const oldest = older.filter((c) => !rid.has(c.id)).sort((a, b) => (a.ls || '').localeCompare(b.ls || '') || (a.fs || '').localeCompare(b.fs || '')).slice(0, Math.min(OLDEST, quota - recent.length));
    const fresh = pickFresh(cards.filter((c) => !c.seen), newLeft, today);
    const mdue = cards.filter((c) => c.mastered && c.due && c.due <= today);
    const ids = []; touched.concat(recent, oldest, fresh).forEach((c) => { if (!ids.includes(c.id)) ids.push(c.id); });
    return { active: ids, mdue: mdue.map((c) => c.id), due: {}, last: null, counter: 0, doneM: {} };
  }
  /** Следующая карточка сессии или null. Сначала повторение выученных, затем самая «ранняя» из заучиваемых. */
  function pickNext(cards, sess) {
    const byId = (id) => cards.find((c) => c.id === id);
    const m = sess.mdue.find((id) => !sess.doneM[id] && id !== sess.last);
    if (m) return m;
    const act = sess.active.filter((id) => { const c = byId(id); return c && !c.mastered; });
    if (!act.length) { const m2 = sess.mdue.find((id) => !sess.doneM[id]); return m2 || null; }
    const pool = act.length > 1 ? act.filter((id) => id !== sess.last) : act;
    pool.sort((x, y) => ((sess.due[x] || 0) - (sess.due[y] || 0)) || ((byId(x).lv || 0) - (byId(y).lv || 0)));
    return pool[0];
  }
  /** Тест с пропуском: 4 варианта-леммы. Дистракторы — того же типа (pos) и по возможности из другой темы. */
  function mcq(c, cards, rnd) {
    rnd = rnd || Math.random;
    const same = cards.filter((x) => isWord(x) && x.id !== c.id && x.pos === c.pos && x.t.toLowerCase() !== c.t.toLowerCase());
    const other = same.filter((x) => x.dom !== c.dom);
    const pool = (other.length >= 3 ? other : same).slice();
    const opts = [];
    while (opts.length < 3 && pool.length) { const i = Math.floor(rnd() * pool.length); const t = pool.splice(i, 1)[0].t; if (!opts.includes(t)) opts.push(t); }
    opts.push(c.t);
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return { text: String(exOf(c)).replace(MARK, '_____'), form: (String(exOf(c)).match(MARK) || [0, ''])[1], opts, answer: opts.indexOf(c.t) };
  }
  // ---------- Группы карточек ----------
  const GROUPS = [['w', 'Слова'], ['coll', 'Сочетания слов'], ['phv', 'Фразовые глаголы'], ['idiom', 'Идиомы'], ['link', 'Связки и обороты'], ['t1', 'Задание 1: графики'], ['t2', 'Задание 2: эссе'], ['sp', 'Говорение'], ['let', 'Письма'], ['par', 'Пересказ другими словами']];
  const GROUP_LABEL = Object.fromEntries(GROUPS);
  const MAIN_GROUPS = ['w', 'coll', 'phv', 'idiom', 'link'];
  /** Группа карточки: что именно сейчас учим. */
  function group(c) {
    if (!isWord(c)) {
      const f = String(c.f || '');
      if (/^Task 1/.test(f)) return 't1'; if (/^Task 2/.test(f)) return 't2';
      if (/^collocation/i.test(f)) return 'coll'; if (/^paraphrase/i.test(f)) return 'par';
      if (/^Letter/i.test(f)) return 'let'; return 'sp';
    }
    if (c.dom === 't1') return 't1';
    if (c.pos === 'coll') return 'coll'; if (c.pos === 'phv') return 'phv'; if (c.pos === 'idiom') return 'idiom';
    if (c.pos === 'hedge' || c.dom === 'link') return 'link';
    return 'w';
  }
  const inGroup = (c, g) => (g === 'main' || !g ? MAIN_GROUPS.includes(group(c)) : g === 'all' ? true : group(c) === g);
  // ---------- Мини-задания ----------
  const form = (c) => (String(exOf(c)).match(MARK) || [0, c.t])[1];
  function shuffled(a, rnd) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
  /** 4 варианта по полю field ('t' — английское слово, 'ru' — перевод); дистракторы того же типа и той же группы. */
  function choices(c, cards, field, rnd) {
    rnd = rnd || Math.random; const g = group(c);
    const norm = (x) => String(x[field]).toLowerCase();
    const base = cards.filter((x) => isWord(x) && x.id !== c.id && norm(x) !== norm(c));
    const pool = shuffled(base.filter((x) => x.pos === c.pos && group(x) === g), rnd).concat(shuffled(base.filter((x) => group(x) === g), rnd), shuffled(base, rnd));
    const opts = [c[field]]; for (const x of pool) { if (opts.length >= 4) break; if (!opts.some((o) => String(o).toLowerCase() === norm(x))) opts.push(x[field]); }
    const out = shuffled(opts, rnd); return { opts: out, answer: out.indexOf(c[field]) };
  }
  const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const clean = (x) => String(x).toLowerCase().replace(/[^a-z\s'-]/g, '').replace(/\s+/g, ' ').trim();
  /** Проверка введённого слова: 'ok' — верно (форма из примера или лемма), 'near' — опечатка в одну букву, 'bad'. */
  function typeCheck(c, input) {
    const a = clean(input); if (!a) return 'bad';
    const targets = [clean(form(c)), clean(c.t)];
    if (targets.includes(a)) return 'ok';
    return targets.some((t) => t.length >= 5 && lev(a, t) <= 1) ? 'near' : 'bad';
  }
  function recallPrompt(translation) {
    return translation.replace(/\s*\([^()]*\p{Script=Latin}[^()]*\)/gu, '').trim();
  }
  function recallHint(card, level) {
    if (!level) return '';
    const target = String(card.t || '').split(/[,/;]/).map(v => v.trim()).find(Boolean) || '';
    const letters = target.match(/\p{L}/gu) || [];
    const visible = level === 1 ? 1 : Math.ceil(letters.length / 2);
    let index = 0;
    return Array.from(target.replace(/\s+/g, ' '), ch =>
      /\p{L}/u.test(ch) && ++index > visible ? '_' : ch
    ).join(' ');
  }
  function checkRecall(input, card) {
    const variants = String(card.t || '').split(/[,/;]/);
    const verb = card.pos === 'v' || card.pos === 'phv' || (!card.pos && variants.some(v => /^\s*to\s+/i.test(v)));
    const normalize = value => {
      const phrase = value.trim().toLowerCase().replace(/\s+/g, ' ');
      return (verb ? phrase.replace(/^to /, '') : phrase).replace(/^(?:a|an|the) /, '');
    };
    const answer = normalize(String(input || ''));
    if (!answer) return 'bad';
    const targets = variants.map(normalize).filter(Boolean);
    if (targets.includes(answer)) return 'ok';
    const words = answer.split(' ');
    const near = targets.some(target => {
      const expected = target.split(' ');
      if (expected.length !== words.length) return false;
      const i = expected.findIndex((word, index) => word !== words[index]);
      if (i < 0 || !/^[a-z]{5,}$/.test(expected[i]) || Math.abs(words[i].length - expected[i].length) > 1) return false;
      return expected.slice(i + 1).every((word, j) => word === words[i + 1 + j]) && lev(words[i], expected[i]) === 1;
    });
    return near ? 'near' : 'bad';
  }
  /** Подсказка: первая буква каждого слова формы и длина. */
  const hintOf = (c) => clean(form(c)).split(' ').map((w) => w[0] + '_'.repeat(Math.max(0, w.length - 1))).join(' ');
  /** Разбить предложение примера на 4–8 блоков (фраза-цель остаётся одним блоком). null, если предложение слишком короткое/длинное. */
  function orderChunks(c, rnd) {
    rnd = rnd || Math.random;
    const txt = plain(exOf(c)).trim(); const toks = txt.split(/\s+/).filter(Boolean);
    if (toks.length < 6 || toks.length > 18) return null;
    const tr = String(exTr(c) || '').replace(/\[\[|\]\]/g, '').trim();
    if (tr.split(/\s+/).filter(Boolean).length < 3) return null;
    toks[toks.length - 1] = toks[toks.length - 1].replace(/[.!?…]+$/, '');
    if (!/^I(\b|')/.test(toks[0]) && !/^[A-Z]{2,}/.test(toks[0])) toks[0] = toks[0].charAt(0).toLowerCase() + toks[0].slice(1);
    const norm = (w) => String(w).toLowerCase().replace(/[^a-z'-]/g, '');
    const tf = form(c).split(/\s+/).map(norm).filter(Boolean); let at = -1;
    for (let i = 0; i + tf.length <= toks.length && at < 0 && tf.length; i++) if (tf.every((w, k) => norm(toks[i + k]) === w)) at = i;
    const size = toks.length > 12 ? 3 : 2; const out = []; let cur = [];
    const flush = () => { if (cur.length) out.push(cur.join(' ')); cur = []; };
    for (let i = 0; i < toks.length; i++) {
      if (at >= 0 && i === at) { flush(); out.push(toks.slice(at, at + tf.length).join(' ')); i += tf.length - 1; continue; }
      cur.push(toks[i]); if (cur.length >= size || /[,;:]$/.test(toks[i])) flush();
    }
    flush();
    if (out.length < 4 || out.length > 8) return null;
    let mix = shuffled(out, rnd); for (let k = 0; k < 6 && mix.join(' ') === out.join(' '); k++) mix = shuffled(out, rnd);
    return { answer: out, blocks: mix, text: txt };
  }
  /** Набор «сопоставь»: слова и переводы в разном порядке. Только карточки с уникальными переводами. */
  function pairSet(cards, rnd) {
    rnd = rnd || Math.random; const seen = new Set(); const items = [];
    for (const c of cards) { const k = String(c.ru).toLowerCase(); if (!isWord(c) || !c.ru || seen.has(k)) continue; seen.add(k); items.push(c); }
    if (items.length < 3) return null;
    return { left: shuffled(items, rnd).map((c) => ({ id: c.id, text: c.t })), right: shuffled(items, rnd).map((c) => ({ id: c.id, text: c.ru })) };
  }
  /** Очередь мини-заданий: 3 раунда (вставь слово → выбери по переводу/слову → впиши), слабые карточки первыми. */
  function drillQueue(cards, today, max, rnd, mode) {
    rnd = rnd || Math.random; mode = mode || 'mix';
    // В пуле все слова, которых хоть как-то касались (в т.ч. выученные). Первыми идут давно не повторявшиеся,
    // слова, уже прогнанные сегодня, уходят в конец: раунды не крутят одни и те же слова.
    const rr = new Map(); cards.forEach((c) => rr.set(c.id, rnd()));
    const ok = cards.filter((c) => touched(c) || (fromRead(c) && isWord(c))).sort((a, b) => ((fromRead(b) ? 1 : 0) - (fromRead(a) ? 1 : 0)) || ((a.ls === today ? 1 : 0) - (b.ls === today ? 1 : 0)) || String(a.ls || '').localeCompare(String(b.ls || '')) || (a.lv || 0) - (b.lv || 0) || rr.get(a.id) - rr.get(b.id));
    const recallable = c => c.mastered && c.ru && c.ru.trim();
    if (mode === 'rev') return shuffled(cards.filter((c) => c.ru && c.ru.trim() && c.t).slice(0, Math.min(max ?? 10, 10)), rnd).map((c) => ({ id: c.id, type: 'recall' }));
    if (mode === 'recall') return shuffled(ok.filter(recallable).slice(0, Math.min(max ?? 10, 10)), rnd).map(c => ({ id: c.id, type: 'recall' }));
    const pick = ok.slice(0, max);
    if (mode === 'gap') return shuffled(pick, rnd).map((c) => ({ id: c.id, type: 'gap' }));
    if (mode === 'order') return shuffled(ok.filter((c) => orderChunks(c, rnd)).slice(0, 8), rnd).map((c) => ({ id: c.id, type: 'order' }));
    if (mode === 'pair') {
      const sh0 = shuffled(pick.filter((c) => c.ru), rnd), out = [];
      for (let i = 0; i + 4 <= sh0.length; i += 4) out.push({ id: sh0[i].id, ids: sh0.slice(i, i + 4).map((c) => c.id), type: 'pair' });
      return out;
    }
    const q = []; shuffled(pick, rnd).forEach((c) => q.push({ id: c.id, type: 'gap' }));
    const sh = shuffled(pick, rnd);
    for (let i = 0; i + 4 <= sh.length; i += 4) q.push({ id: sh[i].id, ids: sh.slice(i, i + 4).map((c) => c.id), type: 'pair' });
    shuffled(pick, rnd).forEach((c, i) => q.push({ id: c.id, type: i % 2 ? 'ru2en' : 'en2ru' }));
    shuffled(pick, rnd).filter((c) => orderChunks(c, rnd)).slice(0, 5).forEach((c) => q.push({ id: c.id, type: 'order' }));
    shuffled(pick, rnd).forEach((c) => q.push({ id: c.id, type: 'type' }));
    shuffled(pick.filter(recallable), rnd).forEach(c => q.push({ id: c.id, type: 'recall' }));
    return q;
  }
  /** Другие предложения колоды с этим словом — чтобы увидеть его в контексте. */
  function contexts(c, cards, n) {
    const toks = String(c.t).toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z-]/g, '')).filter((w) => w && !STOP.has(w));
    if (!toks.length) return [];
    const w = toks.slice().sort((a, b) => b.length - a.length)[0];
    const base = w.replace(/-/g, '\\-'); const f = new Set([w, w + 's', w + 'es', w + 'ed', w + 'd', w + 'ing', w + 'er', w + 'est']);
    if (/[^aeiou]y$/.test(w)) { const y = w.slice(0, -1); ['ies', 'ied', 'ier', 'iest'].forEach((e) => f.add(y + e)); }
    if (/e$/.test(w)) f.add(w.slice(0, -1) + 'ing');
    if (/[^aeiou][aeiou][^aeiouwxy]$/.test(w)) { f.add(w + w.slice(-1) + 'ed'); f.add(w + w.slice(-1) + 'ing'); }
    const re = new RegExp('\\b(' + Array.from(f).map((x) => x.replace(/-/g, '\\-')).join('|') + ')\\b', 'i');
    const out = [];
    for (const x of cards) {
      if (out.length >= n) break;
      if (!isWord(x) || x.id === c.id || x.t.toLowerCase() === c.t.toLowerCase() || (c.pos && x.pos !== c.pos)) continue;
      const t = plain(x.ex); if (!re.test(t)) continue;
      out.push(t.replace(re, (m) => '[[' + m + ']]'));
    }
    return out;
  }
  const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'for', 'with', 'by', 'at', 'be', 'is', 'as', 'or', 'and', 'from', 'up', 'out']);
  const stem = (w) => (w.length > 6 ? w.slice(0, w.length - 3) : w.length > 4 ? w.slice(0, w.length - 2) : w.length > 3 ? w.slice(0, w.length - 1) : w);
  /** Грубая самопроверка своего предложения: есть ли слово/фраза, длина, заглавная буква и точка. */
  function checkSentence(c, s) {
    const txt = String(s || '').trim(); const low = txt.toLowerCase();
    const words = txt.split(/\s+/).filter(Boolean);
    const toks = c.t.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z-]/g, '')).filter((w) => w && !STOP.has(w));
    const key = toks.length ? toks : [c.t.toLowerCase()];
    const hit = key.filter((w) => new RegExp('\\b' + stem(w).replace(/[-]/g, '\\-') + '[a-z]*').test(low)).length;
    const used = hit / key.length >= 0.7;
    const tips = [];
    if (!used) tips.push('используй «' + c.t + '» в предложении');
    if (words.length < 5) tips.push('сделай предложение подробнее (минимум 5 слов)');
    if (txt && !/[.!?]$/.test(txt)) tips.push('поставь точку в конце');
    const issues = Rules ? Rules.check(txt) : [];
    return { used, words: words.length, ok: used && tips.length === 0 && issues.length === 0, tips, issues };
  }


  // ---------- Анализ текста Writing (простые эвристики, не оценка) ----------
  const LINKERS = ['however', 'moreover', 'furthermore', 'in addition', 'for example', 'for instance', 'as a result', 'consequently', 'therefore', 'nevertheless', 'on the other hand', 'by contrast', 'whereas', 'while', 'although', 'despite', 'in conclusion', 'to sum up', 'overall', 'admittedly', 'in contrast', 'similarly', 'firstly', 'secondly', 'finally', 'in particular', 'as well as', 'because of', 'due to', 'thus'];
  const COMMON = new Set('the a an and or but of to in on for with by at from is are was were be been being it this that these those they their there as not have has had will would can could should may might also more most than such which who whom what when where while people very much many some any all one two three'.split(' '));
  function analyseText(text, kind) {
    const t = String(text || '').trim();
    const words = t ? t.split(/\s+/).filter(Boolean) : [];
    const paras = t ? t.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean).length : 0;
    const sentences = (t.match(/[^.!?]+[.!?]+/g) || (t ? [t] : [])).length;
    const low = t.toLowerCase();
    const freq = {};
    (low.match(/[a-z][a-z'-]{3,}/g) || []).forEach((w) => { if (!COMMON.has(w)) freq[w] = (freq[w] || 0) + 1; });
    const repeats = Object.keys(freq).filter((w) => freq[w] >= 4).sort((a, b) => freq[b] - freq[a]).slice(0, 5).map((w) => [w, freq[w]]);
    const linkers = LINKERS.filter((l) => new RegExp('\\b' + l + '\\b').test(low));
    const minWords = kind === 't2' ? 250 : 150;
    return {
      words: words.length, minWords, short: words.length < minWords, paras, sentences, avgLen: sentences ? Math.round(10 * words.length / sentences) / 10 : 0,
      repeats, linkers, hasConclusion: /\b(in conclusion|to sum up|to conclude|in summary|overall)\b/.test(low),
      hasOverview: /\b(overall|in general|it is clear|the most striking|generally)\b/.test(low),
    };
  }
  /** Проверка ответа: регистр, пробелы, дефис, апострофы, акценты, числа цифрами и словами, британское и американское написание. */
  const NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const NUMLIM = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const OUR = 'colour honour favour behaviour neighbour labour flavour harbour humour rumour savour vapour odour armour endeavour rigour vigour glamour fervour clamour parlour valour tumour splendour'.split(' ');
  const RE = 'centre metre litre fibre theatre calibre spectre sabre lustre meagre manoeuvre kilometre centimetre millimetre'.split(' ');
  const IZE = 'organis realis recognis analys apologis civilis criticis emphasis finalis minimis maximis modernis specialis summaris utilis standardis urbanis industrialis globalis categoris authoris capitalis customis digitis memoris normalis optimis prioritis socialis sympathis visualis characteris colonis familiaris harmonis legalis localis mobilis privatis revolutionis stabilis symbolis synchronis computeris criminalis democratis economis equalis generalis hospitalis idealis immunis individualis institutionalis internationalis legitimis materialis neutralis personalis polaris popularis randomis rationalis regularis sanitis scrutinis sensitis subsidis terroris theoris tokenis unionis westernis'.split(' ');
  const BRIT = { programme: 'program', grey: 'gray', defence: 'defense', offence: 'offense', licence: 'license', tyre: 'tire', jewellery: 'jewelry', aluminium: 'aluminum', catalogue: 'catalog', ageing: 'aging', plough: 'plow', mould: 'mold', sceptic: 'skeptic', sceptical: 'skeptical', travelling: 'traveling', travelled: 'traveled', traveller: 'traveler', cancelled: 'canceled', cancelling: 'canceling', labelled: 'labeled', modelling: 'modeling', modelled: 'modeled', levelled: 'leveled', fuelled: 'fueled', counselling: 'counseling', towards: 'toward', cosy: 'cozy', draught: 'draft', kerb: 'curb', pyjamas: 'pajamas', sulphur: 'sulfur', enrol: 'enroll', fulfil: 'fulfill', skilful: 'skillful', judgement: 'judgment', acknowledgement: 'acknowledgment', analogue: 'analog', dialogue: 'dialog', artefact: 'artifact', anaemia: 'anemia', oestrogen: 'estrogen', paediatric: 'pediatric', encyclopaedia: 'encyclopedia', mum: 'mom', maths: 'math', whilst: 'while', amongst: 'among' };
  const SPELL = {};
  OUR.forEach((w) => { SPELL[w] = w.replace(/our$/, 'or'); SPELL[w + 's'] = SPELL[w] + 's'; SPELL[w + 'ed'] = SPELL[w] + 'ed'; });
  RE.forEach((w) => { const u = w.replace(/re$/, 'er'); SPELL[w] = u; SPELL[w + 's'] = u + 's'; });
  IZE.forEach((w) => { const z = w === 'analys' ? 'analyz' : w.replace(/s$/, 'z'); ['e', 'ed', 'es', 'ing', 'ation', 'ations', 'er', 'ers'].forEach((x) => { SPELL[w + x] = z + x; }); });
  Object.keys(BRIT).forEach((w) => { SPELL[w] = BRIT[w]; });
  const wordsToDigits = (toks) => {
    const out = [];
    let prevWord = false;
    toks.forEach((t) => {
      if (Object.prototype.hasOwnProperty.call(NUMW, t)) {
        const v = NUMW[t];
        const last = out[out.length - 1];
        if (prevWord && v >= 1 && v <= 9 && /^[2-9]0$/.test(last)) out[out.length - 1] = String(Number(last) + v); else out.push(String(v));
        prevWord = true; return;
      }
      if (t === 'hundred' || t === 'thousand') {
        const m = t === 'hundred' ? 100 : 1000;
        const last = out[out.length - 1];
        if (prevWord && /^\d+$/.test(last) && Number(last) < m) out[out.length - 1] = String(Number(last) * m); else if (/^\d+$/.test(last || '') && Number(last) < m) out[out.length - 1] = String(Number(last) * m); else out.push(String(m));
        prevWord = true; return;
      }
      out.push(t); prevWord = false;
    });
    return out;
  };
  const normAns = (s) => {
    let t = String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    t = t.replace(/[‐‑–—−\-_]/g, ' ').replace(/[’‘`´']/g, '');
    t = t.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
    t = t.replace(/[£$€%]/g, '');
    t = t.replace(/(\d)([.:])(?=\d)/g, '$1\u0001').replace(/[^a-z0-9 \u0001]/g, '').replace(/\u0001/g, '.');
    const toks = t.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).map((w) => SPELL[w] || w);
    return wordsToDigits(toks).join(' ');
  };
  const ARTICLE = /^(a|an|the) /;
  /** Лимит слов из задания: «NO MORE THAN TWO WORDS» → 2, «ONE WORD ONLY» → 1; нет лимита → 0. */
  function wordLimit(instr) {
    const m = String(instr || '').match(/\b(?:no more than\s+)?(one|two|three|four|five|\d)\s+words?\b/i);
    if (!m) return 0;
    const w = m[1].toLowerCase();
    const n = NUMLIM[w] || Number(w) || 0;
    return n && /and\/or a number/i.test(m.input) ? n + 1 : n;
  }
  const EXACT = /^(?:t|f|ng|y|n|[a-h]|[ivx]{1,5})$/i;
  const wordCount = (g) => g.trim().split(/\s+/).filter(Boolean).length;
  function checkAnswer(item, given) {
    const g = String(given == null ? '' : given).trim();
    if (!g) return false;
    const raw = [].concat(item.a);
    if (!Array.isArray(item.a) && EXACT.test(String(item.a).trim())) return String(item.a).trim().toLowerCase() === g.toLowerCase();
    const keys = [];
    raw.forEach((k) => { const sk = String(k).trim(); if (/^\d+\/\d+$/.test(sk)) keys.push(sk); else sk.split(/\s*\/\s*/).forEach((x) => { if (x) keys.push(x); }); });
    const ng = normAns(g);
    if (!ng) return false;
    const limit = Number(item.limit) || 0;
    const hit = keys.some((k) => {
      const nk = normAns(k);
      if (!nk) return false;
      if (/^[\d ]{7,}$/.test(nk) && nk.replace(/ /g, '') === ng.replace(/ /g, '')) return true;
      if (nk === ng) return !limit || wordCount(g) <= limit || /\d/.test(nk) || !keys.some((x) => wordCount(x) <= limit);
      if (!ARTICLE.test(nk) && ARTICLE.test(ng) && ng.replace(ARTICLE, '') === nk) return !limit || wordCount(g.replace(/^\s*(a|an|the)\s+/i, '')) <= limit;
      return false;
    });
    return hit;
  }
  /** Задания группы для проверки: у completion добавляется лимит слов, у «choose TWO/THREE» — все верные буквы группы. */
  function groupItems(g) {
    const keys = g.type === 'mcm' ? Array.from(new Set(g.items.reduce((a, i) => a.concat(i.a), []).map((x) => String(x).trim().toUpperCase()))) : null;
    const limit = g.type === 'sc' ? wordLimit(g.instr) : 0;
    return g.items.map((i) => Object.assign({ type: g.type }, i, keys ? { a: keys } : {}, limit ? { limit } : {}));
  }

  // ---------- Разбор ответа ИИ-экзаменатора ----------
  const CRIT = [['c1', /(task response|task achievement|fluency and coherence)/i], ['c2', /(coherence and cohesion|lexical resource)/i], ['c3', /(lexical resource|grammatical range)/i], ['c4', /(grammatical range and accuracy|pronunciation)/i]];
  const unq = (x) => String(x || '').replace(/^[\s"'“”‘’«»]+|[\s"'“”‘’«»]+$/g, '').trim();
  /** Из свободного текста ответа ИИ достаёт оценки, ошибки с кодами, коллокации, советы и переписанный абзац. */
  function parseFeedback(text) {
    const t = String(text || '').replace(/\r/g, '');
    const out = { scores: null, kind: null, errors: [], collocations: [], fixes: [], rewrite: '', overallRange: '' };
    const j = t.match(/\{[^{}]*["']?c1["']?\s*:\s*[\d.]+[^{}]*\}/i);
    if (j) {
      const g = (k) => { const m = j[0].match(new RegExp('["\']?' + k + '["\']?\\s*:\\s*([\\d.]+)', 'i')); return m ? parseFloat(m[1]) : NaN; };
      const sc = [g('c1'), g('c2'), g('c3'), g('c4')];
      if (sc.every((v) => v >= 1 && v <= 9)) out.scores = sc;
    }
    if (!out.scores) { // запасной путь: нижние границы диапазонов по названиям критериев
      const names = [/task response|task achievement|fluency and coherence/i, /coherence and cohesion|lexical resource/i, /lexical resource|grammatical range/i, /grammatical range and accuracy|pronunciation/i];
      const found = [];
      t.split('\n').forEach((ln) => { const m = ln.match(/(task response|task achievement|coherence and cohesion|lexical resource|grammatical range and accuracy|fluency and coherence|pronunciation)[^\d\n]{0,30}(\d(?:\.\d)?)\s*(?:[–—-]\s*(\d(?:\.\d)?))?/i); if (m && found.length < 4) found.push(parseFloat(m[2])); });
      if (found.length === 4) out.scores = found;
    }
    out.kind = /task achievement/i.test(t) ? 't1' : /fluency and coherence/i.test(t) ? 'sp' : /task response/i.test(t) ? 't2' : null;
    const om = t.match(/overall range[\s\S]{0,40}?(\d(?:\.\d)?\s*[–—-]\s*\d(?:\.\d)?)/i); if (om) out.overallRange = om[1].replace(/\s/g, '');
    const seen = new Set(); const re = /^[\s·•*\-–>]*\**\s*((?:W|S|L|R)-[A-Z]{2,6})\s*\**\s*[:：]\s*(.+)$/gm; let m;
    while ((m = re.exec(t))) {
      let body = m[2].trim(); let ctx = '';
      const bar = body.split(/\s*\|\|\s*/); if (bar.length > 1) { ctx = unq(bar[0]); body = bar.slice(1).join(' '); }
      const parts = body.split(/\s*(?:→|->|⇒|=>)\s*/);
      const snippet = unq(parts[0]); const fix = parts.length > 1 ? unq(parts.slice(1).join(' → ')) : '';
      if (!snippet) continue; const key = m[1] + '|' + snippet.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
      const er = { tag: m[1], snippet: snippet.slice(0, 160), fix: fix.slice(0, 160) };
      if (ctx && ctx.toLowerCase().indexOf(snippet.toLowerCase()) >= 0) er.ctx = ctx.slice(0, 400);
      out.errors.push(er);
    }
    const sec = (head, stop) => { const i = t.search(head); if (i < 0) return ''; const rest = t.slice(i); const k = rest.slice(5).search(stop); return k < 0 ? rest : rest.slice(0, k + 5); };
    const colBlock = sec(/collocations? to learn/i, /\n\s*(?:6\)|6\.|list of errors|errors? with codes)/i);
    colBlock.split('\n').slice(1).forEach((ln) => { const b = ln.match(/^\s*(?:[·•*\-–]|\d+[.)])\s*(.+)$/); if (b && unq(b[1])) out.collocations.push(unq(b[1])); });
    const fixBlock = sec(/highest[- ]impact fixes/i, /\n\s*(?:4\)|4\.|rewritten paragraph)/i);
    fixBlock.split('\n').slice(1).forEach((ln) => { const b = ln.match(/^\s*(?:\d+[.)]|[·•*\-–])\s*(.+)$/); if (b) out.fixes.push(b[1].trim().slice(0, 300)); });
    const rwBlock = sec(/rewritten paragraph/i, /\n\s*(?:5\)|5\.|three collocations|collocations? to learn)/i);
    out.rewrite = rwBlock.split('\n').slice(1).join('\n').replace(/^\s*\(.*?\)\s*$/m, '').trim().slice(0, 1200);
    return out;
  }


  // ---------- Исправление своих ошибок с интервальными повторениями ----------
  const EI = [1, 3, 7]; // дни до следующего показа после 1-го, 2-го, 3-го верного исправления
  /** Нормализация для сравнения: без пунктуации; регистр важен только для W-PUNCT. Апострофы и кавычки унифицируются. */
  function normFix(s, tag) {
    let t = String(s || '').replace(/[’‘`´]/g, "'").replace(/[“”«»"]/g, '').replace(/[.,;:!?()]/g, ' ').replace(/\s+/g, ' ').trim();
    return tag === 'W-PUNCT' ? t : t.toLowerCase();
  }
  /** Предложение целиком с выделенным фрагментом: {a, bad, b} или null. */
  function ctxParts(e, useFix) {
    const c = e && e.ctx, sn = e && e.snippet; if (!c || !sn) return null;
    const i = c.toLowerCase().indexOf(sn.toLowerCase()); if (i < 0) return null;
    return { a: c.slice(0, i), bad: useFix ? (e.fix || sn) : c.slice(i, i + sn.length), b: c.slice(i + sn.length) };
  }
  /** Находит в текстах предложение, где встречается фрагмент ошибки. */
  function findCtx(texts, snippet) {
    const low = String(snippet || '').toLowerCase(); if (!low) return '';
    for (const t of texts) {
      const sents = String(t || '').split(/(?<=[.!?])\s+|\n+/);
      const hit = sents.find((x) => x.toLowerCase().indexOf(low) >= 0); if (hit) return hit.trim();
    }
    return '';
  }
  const errDrillable = (e) => !!(e && e.fix && e.snippet && !e.nodrill);
  /** Подготовка записи к повторениям: первый показ завтра. */
  function errInit(e, today) { if (errDrillable(e) && !e.due) { e.n = 0; e.done = false; e.due = addDays(today, 1); } return e; }
  function errDue(errors, today) { return errors.filter((e) => errDrillable(e) && e.due && e.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0)); }
  function errCheck(e, given) { return normFix(given, e.tag) === normFix(e.fix, e.tag); }
  /** Результат попытки. Ошибка «закрыта» после 3 верных исправлений подряд (и раз в месяц проверяется снова). */
  function errRate(e, correct, today) {
    if (!correct) { e.n = 0; e.done = false; e.due = today; e.miss = (e.miss || 0) + 1; return 'again'; }
    if (e.done) { e.due = addDays(today, 60); return 'kept'; }
    e.n = (e.n || 0) + 1;
    if (e.n >= 3) { e.done = true; e.due = addDays(today, 30); return 'closed'; }
    e.due = addDays(today, EI[e.n - 1]); return 'next';
  }

  // ---------- Уровни CEFR для карточек ----------
  const CEF = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  /** Уровень по среднему баллу IELTS: <5.5 → B1, <7 → B2, <8.5 → C1, иначе C2 */
  function cefOf(skills) {
    const v = ['L', 'R', 'W', 'S'].map((k) => Number(skills && skills[k]) || 0); const a = v.reduce((x, y) => x + y, 0) / 4;
    return a < 5.5 ? 'B1' : a < 7 ? 'B2' : a < 8.5 ? 'C1' : 'C2';
  }
  /** Приоритет карточки: 0 — на ступень выше уровня ученика, 1 — его уровень, 2 — на две выше, 3 — ниже, 4 — слишком сложные */
  function cefRank(user, card) {
    if (!card || CEF.indexOf(card) < 0) return 1; // уровень не подтверждён официальными списками — нейтрально
    const d = CEF.indexOf(card) - CEF.indexOf(user || 'B2');
    return d === 1 ? 0 : d === 0 ? 1 : d === 2 ? 2 : d < 0 ? 3 : 4;
  }


  // ---------- Входной тест (placement) ----------
  /** Оригинальные грамматические вопросы: [уровень, тема, вопрос с ___, варианты, индекс верного] */
  const PL_GRAM = [
    ['A2', 'tenses', 'She ___ to work by bus every day.', ['go', 'goes', 'going', 'is go'], 1],
    ['A2', 'prepositions', 'We arrived ___ the airport at six.', ['to', 'at', 'in', 'on'], 1],
    ['A2', 'tenses', 'Yesterday I ___ a very interesting film.', ['see', 'seen', 'saw', 'was seeing'], 2],
    ['B1', 'tenses', 'I ___ in this city since 2019.', ['live', 'am living', 'have lived', 'lived'], 2],
    ['B1', 'articles', 'He plays ___ guitar very well.', ['a', 'the', '—', 'an'], 1],
    ['B1', 'conditionals', 'If it rains tomorrow, we ___ at home.', ['stay', 'would stay', 'will stay', 'stayed'], 2],
    ['B1', 'agreement', 'Neither of the answers ___ correct.', ['are', 'is', 'were', 'be'], 1],
    ['B1', 'modals', 'You ___ wear a seat belt. It is the law.', ['might', 'must', 'would', 'can'], 1],
    ['B2', 'conditionals', 'If I ___ more time last year, I would have finished the course.', ['had', 'have had', 'had had', 'would have'], 2],
    ['B2', 'passive', 'The bridge ___ by the time we get there.', ['will repair', 'will be repaired', 'will have been repaired', 'is repairing'], 2],
    ['B2', 'collocations', 'The government must ___ urgent action to reduce emissions.', ['do', 'make', 'take', 'hold'], 2],
    ['B2', 'relative', 'The researcher, ___ study was published last month, won an award.', ['who', 'whom', 'whose', 'which'], 2],
    ['B2', 'tenses', 'By next June she ___ here for ten years.', ['works', 'will work', 'will have worked', 'has worked'], 2],
    ['C1', 'inversion', 'Not only ___ the exam, but she also got the top mark.', ['she passed', 'did she pass', 'she did pass', 'passed she'], 1],
    ['C1', 'conditionals', '___ you need any help, please let me know.', ['Should', 'Would', 'Might', 'Did'], 0],
    ['C1', 'collocations', 'The new policy has had a profound ___ on small businesses.', ['effect', 'affect', 'influence of', 'result to'], 0],
    ['C1', 'subjunctive', 'The committee insisted that he ___ the report by Friday.', ['submits', 'submitted', 'submit', 'would submit'], 2],
    ['C1', 'linking', '___ the heavy traffic, we reached the venue on time.', ['Despite', 'Although', 'However', 'Because'], 0],
  ];
  const PL_LV = ['A2', 'B1', 'B2', 'C1'];
  /** Вопросы по словам: из колоды берём слова с официальным уровнем CEFR и переводом, 4 варианта перевода. */
  function placementVocab(deck, perLevel, rnd) {
    const r = rnd || Math.random; const out = [];
    PL_LV.forEach((lv) => {
      const pool = deck.filter((c) => c.cef === lv && c.ru && c.t && !/\s/.test(c.t) && String(c.ru).length < 28);
      const poolAll = deck.filter((c) => c.ru && String(c.ru).length < 28);
      const pick = new Set();
      let guard = 0;
      while (pick.size < Math.min(perLevel, pool.length) && guard++ < 500) pick.add(Math.floor(r() * pool.length));
      pick.forEach((i) => {
        const c = pool[i]; const first = (x) => String(x).split(/[,;]/)[0].trim();
        const ans = first(c.ru); const opts = new Set([ans]); let g = 0;
        while (opts.size < 4 && g++ < 300) { const d = poolAll[Math.floor(r() * poolAll.length)]; if (d.pos === c.pos || g > 100) opts.add(first(d.ru)); }
        const o = [...opts].sort(() => r() - 0.5);
        out.push({ k: 'v', lv, topic: 'vocab', q: c.t, opts: o, a: o.indexOf(ans), id: c.id });
      });
    });
    return out;
  }
  function placementItems(deck, rnd) {
    const g = PL_GRAM.map((x, i) => ({ k: 'g', lv: x[0], topic: x[1], q: x[2], opts: x[3], a: x[4], id: 'g' + i }));
    const all = g.concat(placementVocab(deck, 4, rnd));
    return PL_LV.reduce((a, lv) => a.concat(all.filter((x) => x.lv === lv)), []); // от лёгких к сложным
  }
  /** answers: [{lv, topic, ok}] → {cefr, band, byLv, weak} */
  function placementScore(answers) {
    const byLv = {}; const wk = {};
    PL_LV.forEach((l) => { byLv[l] = { n: 0, ok: 0 }; });
    answers.forEach((a) => { const b = byLv[a.lv]; if (!b) return; b.n++; if (a.ok) b.ok++; else wk[a.topic] = (wk[a.topic] || 0) + 1; });
    const acc = (l) => (byLv[l].n ? byLv[l].ok / byLv[l].n : 0);
    let idx = -1; // -1 — ниже A2
    for (let i = 0; i < PL_LV.length; i++) { if (acc(PL_LV[i]) >= 0.6 && (i === 0 || acc(PL_LV[i - 1]) >= 0.5)) idx = i; else break; }
    const bands = [3.5, 4.0, 5.0, 6.0, 7.0]; // idx -1..3
    const cefr = ['A1', 'A2', 'B1', 'B2', 'C1'][idx + 1];
    const weak = Object.keys(wk).sort((a, b) => wk[b] - wk[a]).slice(0, 4);
    return { cefr, band: bands[idx + 1], byLv, weak };
  }
  /** Оценка навыков: R/W опираются на тест, L/S — на 0.5 ниже (в тесте не проверяются) */
  function placementSkills(band) { const lo = Math.max(1, band - 0.5); return { L: lo, R: band, W: band, S: lo }; }

  // ---------- Таймер учёбы ----------
  const STUDY_IDLE = 30;
  /** Один тик в секунду: считаем, только если вкладка видна и с последнего касания прошло ≤ 30 с. Возвращает новое число секунд. */
  function studyTick(sec, lastTouchMs, nowMs, visible, idleSec) {
    return visible && nowMs - lastTouchMs <= (idleSec || STUDY_IDLE) * 1000 ? sec + 1 : sec;
  }

  // ---------- Разнообразие предложений (для Task 2) ----------
  const SUBORD = ['although', 'though', 'even though', 'while', 'whilst', 'whereas', 'because', 'since', 'unless', 'whenever', 'when', 'after', 'before', 'until', 'so that', 'provided that', 'as long as', 'which', 'whose', 'who', 'where', 'if'];
  const IRR_PP = 'made|done|seen|given|taken|shown|known|built|held|paid|found|brought|kept|left|sold|told|written|chosen|driven|spent|lost|held|set|put|cut|begun|grown|thrown|worn|forgotten|broken|taught|caught|thought|understood';
  /** Делит текст на предложения и считает, какие из шести типов в нём есть */
  function sentenceTypes(text) {
    const sents = String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z"“‘'])/).map((x) => x.trim()).filter((x) => x.split(' ').length >= 2);
    const t = { simple: 0, compound: 0, complex: 0, passive: 0, question: 0, conditional: 0 }; const marks = new Set();
    const rePass = new RegExp('\\b(is|are|was|were|be|been|being)\\s+(?:\\w+ly\\s+)?(?:\\w+(?:ed)|' + IRR_PP + ')\\b', 'i');
    sents.forEach((x) => {
      const low = x.toLowerCase(); let any = false;
      if (/\?\s*["”’']?$/.test(x)) { t.question++; any = true; }
      if (/\b(if|unless|provided that|as long as)\b/.test(low) && !/\?\s*$/.test(x)) { t.conditional++; any = true; }
      const ms = SUBORD.filter((m) => new RegExp('(^|[^a-z])' + m + '([^a-z]|$)').test(low)); ms.forEach((m) => marks.add(m));
      if (ms.length) { t.complex++; any = true; }
      if (/,\s*(and|but|or|so|yet|nor)\s+\w+/i.test(x) || /;\s/.test(x)) { t.compound++; any = true; }
      if (rePass.test(x)) { t.passive++; any = true; }
      if (!any && x.split(' ').length <= 12) t.simple++;
    });
    return { n: sents.length, types: t, markers: Array.from(marks) };
  }

  // ---------- Баллы ----------
  function overall(L, R, W, S) {
    const a = (L + R + W + S) / 4;
    return Math.round(a * 2) / 2; // .25→.5, .75→1.0
  }
  // Приближённые таблицы raw→band (у конкретного теста могут отличаться на ±1 вопрос)
  const TABLES = {
    listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4]],
    reading_academic: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4]],
    reading_general: [[40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5], [19, 4.5], [15, 4]],
  };
  function rawToBand(kind, raw) {
    const t = TABLES[kind];
    for (const [min, band] of t) if (raw >= min) return band;
    return 3.5;
  }

  // Прогресс по секциям: первый результат → лучший из трёх последних. Баллы не меняем.
  function progressRows(p, module) {
    const rk = module === 'general' ? 'reading_general' : 'reading_academic';
    const sec = (name, list, bandOf) => {
      const b = (list || []).map(bandOf).filter((x) => typeof x === 'number');
      if (!b.length) return null;
      const to = Math.max.apply(null, b.slice(-3));
      return { sec: name, from: b[0], to, up: to > b[0] };
    };
    return [
      sec('Reading', p && p.reads, (r) => typeof r.band === 'number' ? r.band : (r.total ? rawToBand(rk, Math.round(r.raw / r.total * 40)) : null)),
      sec('Writing', p && p.reviews, (r) => { const b = Number(r && r.band); return b > 0 && b <= 9 ? b : null; }),
      sec('Listening', p && p.listens, (r) => typeof r.band === 'number' ? r.band : (r.band === null || r.total !== 40 ? null : rawToBand('listening', r.raw))),
    ].filter(Boolean);
  }
  /** Часть речи слова в записи не должна противоречить карточке: «well» в «Quite well» — наречие, а не «колодец». По предыдущему слову отсекаем явные несовпадения. */
  const NOUN_NO = new Set(['quite', 'very', 'so', 'too', 'really', 'as', 'how', 'pretty', 'fairly', 'rather', 'not', 'just', 'only', 'still', 'also', 'to', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must', 'do', 'does', 'did', 'i', 'you', 'we', 'they', 'he', 'she', 'it']);
  const VERB_NO = new Set(['the', 'a', 'an', 'this', 'that', 'my', 'your', 'his', 'her', 'our', 'their', 'its', 'some', 'any', 'no', 'of', 'very', 'quite', 'so', 'too', 'more', 'most']);
  /** Частые многозначные слова: в записи почти всегда другое значение, чем в карточке («fine» — «в порядке», а не «штраф»), поэтому их не предлагаем. */
  const NO_LISTEN = new Set(['fine', 'back', 'very', 'but', 'just', 'even', 'way', 'time', 'free', 'about', 'that', 'now', 'well', 'top', 'found', 'being', 'leave', 'round', 'make', 'stand', 'medium', 'means', 'project', 'price', 'map', 'water', 'spot', 'centre', 'center', 'novel', 'wise', 'academic', 'opening', 'present', 'close', 'like', 'right', 'mean', 'bear', 'state', 'last', 'order', 'order', 'set', 'case', 'point', 'light', 'plant', 'rest', 'stage', 'will', 'can', 'may', 'work', 'part', 'play', 'matter', 'fair', 'key', 'cover']);
  const senseFits = (pos, prev) => !prev || !((pos === 'n' && NOUN_NO.has(prev)) || (pos === 'v' && VERB_NO.has(prev)));
  /** Подходит ли слово term (карточка с частью речи pos) к реплике ctx: тот же смысл, что у карточки. */
  function listenSenseOk(term, pos, ctx) {
    const toks = String(ctx || '').toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) || [], i = toks.indexOf(String(term || '').toLowerCase());
    return !NO_LISTEN.has(String(term).toLowerCase()) && (i < 0 || senseFits(pos, toks[i - 1]));
  }
  function listeningWords(parts, deck) {
    const terms = new Map();
    for (const card of deck) {
      const term = card.t.toLowerCase();
      if (!terms.has(term) || card.cef > (terms.get(term).cef || '')) terms.set(term, card);
    }
    const candidates = new Map();
    for (const part of parts) {
      for (const [speaker, ctx] of part.script || []) {
        if (speaker === '_' || speaker === 'N') continue;
        const toks = ctx.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) || [];
        toks.forEach((text, i) => {
          const card = terms.get(text);
          if (!card || !card.ru || text.length < 5 || !/^(B2|C1|C2)$/.test(card.cef || '') || candidates.has(text) || NO_LISTEN.has(text) || !senseFits(card.pos, toks[i - 1])) return;
          candidates.set(text, { text, ctx, ru: card.ru, level: card.cef || 'B1' });
        });
      }
    }
    return [...candidates.values()].sort((a, b) => b.level.localeCompare(a.level) || b.text.length - a.text.length).slice(0, 8);
  }
  // Слова, выделенные в тексте чтения (без повторов), для блока «Слова из текста»
  function readWords(marks, src) {
    const seen = {}; const out = [];
    (marks || []).forEach((m) => { if (!m || m.src !== src || !m.text) return; const tx = String(m.text).trim(); if (tx.split(/\s+/).length > 4 || /[.!?;:]/.test(tx)) return; const k = String(m.text).toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(m); });
    return out;
  }
  const api = { listenSenseOk, listeningWords, readWords, progressRows, touched, orderChunks, pairSet, ctxParts, findCtx, exAll, exIdx, exOf, exTr, SK, PHASES, pd, fmt, addDays, daysBetween, weekNo, phaseFor, errorSeverity, weights, dayTasks, newCard, dueCards, review, overall, rawToBand, isWord, plain, lrMode, lrRate, master, unmaster, reviewMastered, contexts, buildSession, pickFresh, GROUPS, GROUP_LABEL, MAIN_GROUPS, group, inGroup, choices, typeCheck, recallPrompt, recallHint, checkRecall, hintOf, drillQueue, form, pickNext, mcq, checkSentence, GAPS, analyseText, checkAnswer, normAns, wordLimit, groupItems, parseFeedback, errDrillable, normFix, errInit, errDue, errCheck, errRate, EI, CEF, cefOf, cefRank, PL_GRAM, placementItems, placementScore, placementSkills, studyTick, STUDY_IDLE, sentenceTypes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
