/* Онбординг до регистрации: цель, 7 вопросов, примерный балл, план и только потом почта. Показывается, пока человек не вошёл. */
(function () {
  'use strict';
  const C = window.OnboardingCore, KEY = 'ielts_ob';
  const REDUCE = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const n1 = (x) => Number(x).toFixed(1);
  let H = null, S = null, el = null, ya = null, notice = '', opt = {}, raf = 0;
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
    set() { S.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* без хранилища шаги живут до закрытия вкладки */ } },
    clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } },
  };
  const mark = (n) => window.Usage && Usage.funnel(n);
  const back = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';

  const preview = () => !!(window.Paid && Paid.preview);
  const line = (d) => '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  // Эмодзи над вопросом показывает о чём он. Рисует сам телефон: на iPhone это эмодзи Apple
  const EMO = { a1: '⚽', a2: '🏪', a3: '✈️', a4: '🎬', a5: '💼', b1: '🔑', b2: '🚌', b3: '📅', b4: '☔', c1: '📊', c2: '🤝', c3: '⚖️', c4: '🌍', d1: '💡', d2: '🔬', d3: '📝', d4: '🗺️', read: '🏛️', why: '🧳', when: '🗓️', go: '🚀', study: '🎓', work: '💼', home: '🏫', self: '✨' };
  const pic = (k, cls) => '<span class="' + (cls || 'ob-pic') + '" aria-hidden="true">' + EMO[k] + '</span>';
  const WHYI = { study: pic('study', 'ob-mini'), work: pic('work', 'ob-mini'), home: pic('home', 'ob-mini'), self: pic('self', 'ob-mini') };
  const WHYS = [['study', 'Учёба за границей', WHYI.study], ['work', 'Работа или переезд', WHYI.work], ['home', 'Школа или вуз здесь', WHYI.home], ['self', 'Для себя', WHYI.self]];
  /* Маршрут от текущего балла к цели. Кривая одна и та же, это рисунок, а не прогноз по дням */
  const CURVE = 'M12 128 C 122 128 178 38 324 38';
  // Баллы стоят над точками, подписи под осью: линия их не пересекает. Кружок едет сам (animateMotion), размер любой
  const route = (a, b, l1, l2) => '<div class="ob-route" aria-hidden="true"><div class="top"><svg viewBox="0 0 336 150"><defs><linearGradient id="obFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path class="area" d="' + CURVE + ' V150 H12 Z" fill="url(#obFill)"/><path class="drop" d="M324 54V150"/><path class="axis" d="M0 150H336"/><path class="run" pathLength="1" d="' + CURVE + '"/><circle class="p1" cx="12" cy="128" r="7"/><g transform="translate(324 38)"><g class="ride"><circle class="halo" r="17"/><circle class="p2" r="9"/><animateMotion dur="1.2s" begin="indefinite" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".77 0 .175 1" path="M-312 90 C -202 90 -146 0 0 0"/></g></g></svg>' + (a ? '<b class="r1">' + a + '</b>' : '') + '<b class="r2">' + b + '</b></div><div class="cap"><span>' + l1 + '</span><span>' + l2 + '</span></div></div>';
  const reveal = (r) => { if (REDUCE()) return; r.classList.add('ob-reveal'); const m = r.querySelector('animateMotion'); if (m && m.beginElementAt) m.beginElementAt(0.25); };
  const WHENT = { '3m': 'экзамен до 3 месяцев', '6m': 'экзамен через 3–6 месяцев', later: 'экзамен через полгода и позже', none: 'цель' };
  let timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  // Линейка баллов 4–9: одна и та же на старте, при выборе цели и в отчёте
  const X = (b) => (Math.max(3.5, Math.min(9, b)) - 3.5) / 5.5 * 100;
  function ruler(now, goal) {
    let t = '';
    for (let b = 4; b <= 9; b += 0.5) t += '<i class="' + (b % 1 ? '' : 'big') + '" style="left:' + X(b) + '%">' + (b % 1 ? '' : '<em>' + b + '</em>') + '</i>';
    const path = now && goal > now ? '<b class="ob-path" style="left:' + X(now) + '%;width:' + (X(goal) - X(now)) + '%"></b>' : '';
    return '<div class="ob-ruler" aria-hidden="true">' + t + path + (now ? '<b class="ob-dot" style="left:' + X(now) + '%"></b>' : '') + (goal ? '<b class="ob-goal" style="left:' + X(goal) + '%"></b>' : '') + '</div>';
  }
  const opts = (name, list, cur) => '<div class="ob-opts" role="group">' + list.map(([k, t, d]) => '<button type="button" class="ob-opt' + (k === cur ? ' on' : '') + '" data-' + name + '="' + k + '">' + (d || '') + '<b>' + t + '</b>' + '</button>').join('') + '</div>';
  const cta = (id, t, cls) => '<button type="button" class="ob-cta' + (cls ? ' ' + cls : '') + '" id="' + id + '">' + t + '</button>';

  function progress() {
    const base = { target: 1, why: 2, when: 3, q: 4 + S.answers.length, read: 10, report: 11, plan: 12, save: 13 };
    if (S.test) Object.assign(base, { q: S.answers.length, read: 6, why: 7, target: 8, when: 9, report: 10, plan: 11, save: 12 });
    return S.step === 'start' ? 0 : base[S.step] / 13;
  }
  function draw(dir) {
    cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = [];
    const v = SCREENS[S.step]();
    const shell = el.querySelector('.ob-main');
    el.dataset.step = S.step;
    el.querySelector('.ob-bar i').style.transform = 'scaleX(' + progress() + ')';
    el.querySelector('.ob-top').classList.toggle('hide', S.step === 'start');
    const old = shell.lastElementChild;
    shell.querySelectorAll('.ob-old').forEach((x) => x.remove());
    if (old && dir && old.animate && !REDUCE()) { // прежний экран уходит в сторону движения, новый приезжает следом
      old.classList.add('ob-old'); old.inert = true; old.setAttribute('aria-hidden', 'true'); old.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      const gone = () => old.remove(); later(gone, 320);
      old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + dir * -36 + 'px)' }], { duration: 160, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' }).onfinish = gone;
    } else if (old) old.remove();
    shell.insertAdjacentHTML('beforeend', '<div class="ob-screen">' + v.html + '</div>');
    el.querySelector('.ob-foot').innerHTML = v.foot || '';
    el.classList.remove('ob-answered');
    const sheet = el.querySelector('.ob-sheet'); sheet.classList.remove('show'); sheet.inert = true;
    const scr = shell.lastElementChild;
    if (dir && scr.animate) scr.animate(REDUCE() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateX(' + dir * 36 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: REDUCE() ? 160 : 320, easing: 'cubic-bezier(.23,1,.32,1)' });
    if (dir && !REDUCE()) scr.querySelectorAll('.ob-opt').forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 60 + i * 45, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }));
    el.style.setProperty('--ob-p', progress());
    el.scrollTop = 0;
    const h = scr.querySelector('h1'); if (h) { h.tabIndex = -1; if (dir) h.focus({ preventScroll: true }); }
    if (v.on) v.on(scr);
  }
  function go(step, dir) { S.step = step; store.set(); draw(dir || 1); }
  function goBack() {
    if (S.test && S.step === 'q' && !S.answers.length) { S.test = false; return go('start', -1); }
    if (S.test && S.step === 'why') { S.read = null; return go('read', -1); }
    if (S.test && S.step === 'report') return go('when', -1);
    if (S.step === 'q' && S.answers.length) { S.answers.pop(); store.set(); return draw(-1); }
    if (S.step === 'read') { S.answers.pop(); return go('q', -1); }
    if (S.step === 'report') { S.read = null; return go('read', -1); }
    if (!S.test && (S.step === 'target' || S.step === 'why')) return go('start', -1);
    if (!S.test && S.step === 'when') return go('why', -1);
    const i = C.STEPS.indexOf(S.step); go(C.STEPS[Math.max(0, i - 1)], -1);
  }
  const pick = (root, attr, fn) => root.querySelectorAll('[data-' + attr + ']').forEach((b) => { b.onclick = () => { root.querySelectorAll('[data-' + attr + ']').forEach((x) => { x.classList.toggle('on', x === b); x.disabled = true; }); setTimeout(() => fn(b.dataset[attr]), REDUCE() ? 0 : 160); }; });

  // Ответ на вопрос: сразу верно или нет и короткое объяснение
  function answer(root, right, why, next) {
    let done = false;
    const show = (i) => {
      if (done) return; done = true;
      const ok = i === right, list = root.querySelectorAll('[data-a]');
      list.forEach((b, k) => { b.disabled = true; if (k === right) b.classList.add('ok'); else if (k === i) b.classList.add('no'); });
      const sheet = el.querySelector('.ob-sheet');
      sheet.innerHTML = '<div class="ob-in"><h2 class="' + (ok ? 'ok' : '') + '">' + (ok ? 'Верно' : i < 0 ? 'Правильный ответ: ' + esc(list[right].textContent) : 'Не совсем. Верно: ' + esc(list[right].textContent)) + '</h2><p>' + esc(why) + '</p>' + cta('obNext', 'Дальше') + '</div>';
      sheet.inert = false; el.classList.add('ob-answered'); void sheet.offsetWidth; sheet.classList.add('show');
      const b = sheet.querySelector('#obNext'); b.focus({ preventScroll: true });
      b.onclick = () => { b.disabled = true; next(ok); };
    };
    root.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => show(+b.dataset.a); });
    el.querySelector('#obSkip').onclick = () => show(-1);
  }
  const answers = (o) => '<div class="ob-opts">' + o.map((t, i) => '<button type="button" class="ob-opt" data-a="' + i + '"><b>' + esc(t) + '</b></button>').join('') + '</div>';

  // Табло докручивается до балла; читалка экрана слышит только итог
  function rollTo(box, from, to, ms, wait) {
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', n1(to));
    const n = BandDial.number(box); if (REDUCE()) return n.set(to);
    n.set(from); let t0 = 0;
    const tick = (t) => { if (!box.isConnected) return; if (!t0) t0 = t; const k = Math.min(1, (t - t0) / ms), z = 1 - (1 - k) ** 4; n.set(k < 1 ? from + (to - from) * z : to); if (k < 1) raf = requestAnimationFrame(tick); };
    later(() => { raf = requestAnimationFrame(tick); }, wait);
  }

  const SCREENS = {
    // Первый экран: маршрут и один вопрос о цели. На месте цели знак вопроса, ответ встаёт туда сам
    start: () => ({
      html: '<div class="ob-hero ob-first">' + route('', '?', 'сейчас', 'цель') + '<h1>Какой балл IELTS тебе нужен?</h1><p>Покажем, сколько до него осталось. 2&nbsp;минуты, без&nbsp;регистрации</p><div class="ob-goals" role="group" aria-label="Балл">' + [6.5, 7, 7.5, 8].map((v) => '<button type="button" class="ob-opt" data-goal="' + v + '"><b>' + n1(v) + '</b></button>').join('') + '</div><button type="button" class="ob-link ob-other" id="obOther">Другой балл или пока не знаю</button></div>',
      foot: '<button type="button" class="ob-link" id="obHave">У меня есть аккаунт</button>',
      on(r) {
        mark('start'); reveal(r);
        r.querySelectorAll('[data-goal]').forEach((x) => { x.onclick = () => {
          r.querySelectorAll('button').forEach((y) => { y.disabled = true; }); x.classList.add('on');
          S.target = +x.dataset.goal; mark('target'); r.querySelector('.r2').textContent = n1(S.target); r.classList.add('ob-set');
          later(() => go('why'), REDUCE() ? 0 : 420);
        }; });
        r.querySelector('#obOther').onclick = () => go('target');
        el.querySelector('#obHave').onclick = () => { mark('have'); H.login(); };
      },
    }),
    why: () => ({
      html: pic('why') + '<h1>Зачем тебе IELTS?</h1>' + opts('why', WHYS, S.why),
      on(r) { pick(r, 'why', (k) => { S.why = k; mark('why'); go(S.test ? 'target' : 'when'); }); },
    }),
    target: () => ({
      html: '<h1>Какой балл нужен?</h1><div class="ob-dial" id="obDial"></div><p class="ob-note ob-c">Потяни шкалу. Цель можно поменять в любой момент.</p>',
      foot: cta('obGo', 'Дальше') + '<button type="button" class="ob-link" id="obUnk">Пока не знаю</button>',
      on(r) {
        const d = BandDial.mount(r.querySelector('#obDial'), { value: S.target, onChange(v) { S.target = v; } });
        const next = () => { store.set(); mark('target'); go(S.test ? 'when' : 'why'); };
        el.querySelector('#obGo').onclick = () => { S.target = d.value(); next(); };
        el.querySelector('#obUnk').onclick = () => { S.target = 6.5; next(); };
      },
    }),
    when: () => ({
      html: pic('when') + '<h1>Когда экзамен?</h1>' + opts('when', [['3m', 'В ближайшие 3 месяца'], ['6m', 'Через 3–6 месяцев'], ['later', 'Больше чем через полгода'], ['none', 'Дату ещё не выбрал(а)']], S.when),
      on(r) { pick(r, 'when', (k) => { S.when = k; mark('when'); go(S.test ? 'report' : 'q'); }); },
    }),
    q: () => {
      const q = C.nextQuestion(S.answers);
      if (!q) { S.step = 'read'; return SCREENS.read(); }
      return {
        html: pic(q.id) + '<p class="ob-kick">Вопрос ' + (S.answers.length + 1) + ' из 7</p><h1 class="ob-q" lang="en">' + esc(q.q).replace('___', '<span class="ob-gap" role="img" aria-label="пропуск"></span>') + '</h1>' + answers(q.o),
        foot: '<button type="button" class="ob-link" id="obSkip">Не знаю</button>',
        on(r) { answer(r, q.a, q.why, (ok) => { S.answers.push({ id: q.id, ok }); mark('q' + S.answers.length); go(S.answers.length < C.N ? 'q' : 'read'); }); },
      };
    },
    read: () => ({
      html: pic('read', 'ob-pic sm') + '<p class="ob-kick">Вопрос 7 из 7. Как на экзамене</p><blockquote lang="en">' + esc(C.READ.text) + '</blockquote><h1 class="ob-q sm" lang="en">' + esc(C.READ.claim) + '</h1>' + answers(C.READ.o),
      foot: '<button type="button" class="ob-link" id="obSkip">Не знаю</button>',
      on(r) { answer(r, C.READ.a, C.READ.why, (ok) => { S.read = ok; mark('q7'); go(S.test ? 'why' : 'report'); }); },
    }),
    report: () => {
      const e = C.estimate(S.answers, S.read), right = S.answers.filter((a) => a.ok).length + (S.read ? 1 : 0);
      return {
        html: '<h1 class="ob-lead">Твой примерный уровень</h1><div class="ob-roll" id="obBand"></div><p class="ob-gaptext">' + C.gapText(e.band, S.target) + '</p>' + (S.target > e.band ? route('', n1(S.target), 'сейчас', WHENT[S.when] || 'цель') : ruler(e.band, S.target)) +
          '<dl class="ob-facts"><div><dt>Верных ответов</dt><dd>' + right + ' из 7</dd><span class="ob-pips" aria-hidden="true">' + Array.from({ length: 7 }, (_, k) => '<i' + (k < right ? ' class="on"' : '') + '></i>').join('') + '</span></div><div><dt>Подтянуть</dt><dd class="ob-chips">' + (e.weak.length ? e.weak.map((k) => C.TOPICS[k]) : [S.read ? 'скорость на полных тестах' : 'Not given в Reading']).map((t) => '<span>' + t + '</span>').join('') + '</dd></div></dl><p class="ob-note">Это ориентир по 7 вопросам, а не официальный балл. Точнее покажет полный тест.</p>',
        foot: cta('obGo', 'Составить план'),
        on(r) {
          mark('report');
          el.querySelector('#obGo').onclick = () => go('plan');
          rollTo(r.querySelector('#obBand'), Math.max(3.5, e.band - 2), e.band, 1300, 250);
          reveal(r);
        },
      };
    },
    plan: () => {
      const rows = () => { const d = H.tasks(S); return d.tasks.map((t) => '<li><b>' + esc(t.title) + '</b><span>' + t.minutes + ' мин</span></li>').join('') + '<li class="tot"><b>Всего</b><span>' + d.total + ' мин</span></li>'; };
      return {
        html: '<h1>Сколько времени есть в день?</h1><div class="ob-min" role="group">' + [20, 40, 60].map((m) => '<button type="button" data-min="' + m + '" aria-pressed="' + (m === S.minutes) + '"><b>' + m + '</b> мин</button>').join('') + '</div><h2>План на сегодня</h2><ol class="ob-plan" id="obPlan">' + rows() + '</ol><p class="ob-note">Завтра будет другое занятие. Время можно поменять в профиле.</p>',
        foot: cta('obGo', 'Сохранить план'),
        on(r) {
          mark('plan'); r.querySelectorAll('[data-min]').forEach((b) => { b.onclick = () => { S.minutes = +b.dataset.min; store.set(); r.querySelectorAll('[data-min]').forEach((x) => x.setAttribute('aria-pressed', x === b)); const list = r.querySelector('#obPlan'); list.innerHTML = rows(); if (!REDUCE()) list.querySelectorAll('li').forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: i * 40, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' })); }; });
          el.querySelector('#obGo').onclick = () => { H.keep(S); go('save'); };
        },
      };
    },
    save: () => {
      const e = C.estimate(S.answers, S.read), up = S.target > e.band;
      return {
        html: '<div class="ob-savetop">' + (up ? route(n1(e.band), n1(S.target), 'сейчас', 'цель') : pic('go')) + '<h1>' + (opt.wall ? 'Сохрани свой прогресс' : up ? 'Сохрани свой путь к ' + n1(S.target) : 'Сохрани свой план') + '</h1><p>План, цель и ответы останутся с тобой. Это бесплатно.</p></div>' +
          '<label class="ob-cons"><input type="checkbox" id="obCons"><span>Даю согласие на <a href="https://pay.odkii-builds.ru/#consent" target="_blank" rel="noopener">обработку данных</a> и принимаю <a href="https://pay.odkii-builds.ru/#policy" target="_blank" rel="noopener">политику</a></span></label><p class="ob-err ob-need" id="obNeed" role="alert" hidden>Поставь галочку, без неё аккаунт не создать.</p><div id="obYa"></div><button type="button" class="ob-cta" id="obByMail" hidden>Продолжить по почте</button>' +
          '<form id="obForm" novalidate hidden><input id="obMail" type="email" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" aria-label="Почта" placeholder="Твоя почта"><button class="ob-cta" type="submit">Начать учиться</button></form>' +
          '<p class="ob-err" id="obErr" role="alert"></p>',
        foot: '<button type="button" class="ob-link" id="obHave">У меня есть аккаунт</button>',
        on(r) { mark('save'); save(r); },
      };
    },
  };

  function say(r, m) { const e = r.querySelector('#obErr'); if (e) e.textContent = m; }
  const errText = (e) => /Нет связи|fetch|network/i.test(String(e && e.message)) ? 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.' : String((e && e.message) || 'Не получилось. Попробуй ещё раз.');
  function consent(r) {
    const c = r.querySelector('#obCons'), need = r.querySelector('#obNeed');
    need.hidden = c.checked; c.parentElement.classList.toggle('bad', !c.checked);
    if (c.checked) return true;
    say(r, ''); c.onchange = () => { need.hidden = c.checked; c.parentElement.classList.toggle('bad', !c.checked); };
    c.focus({ preventScroll: true }); c.parentElement.scrollIntoView({ block: 'center', behavior: REDUCE() ? 'auto' : 'smooth' });
    return false;
  }
  function save(r) {
    if (notice) { say(r, notice); notice = ''; }
    reveal(r);
    const by = r.querySelector('#obByMail'), form = r.querySelector('#obForm');
    const byMail = (focus) => { by.hidden = true; form.hidden = false; if (focus) r.querySelector('#obMail').focus({ preventScroll: true }); };
    by.onclick = () => byMail(true);
    el.querySelector('#obHave').onclick = () => { mark('have'); H.login(); };
    Cloud.yandexId().then((id) => {
      const slot = r.querySelector('#obYa'); if (!slot) return; if (!id) return byMail(); if (form.hidden) by.hidden = false;
      slot.innerHTML = '<button type="button" class="ya-btn" id="obYaGo">' + Cloud.yaMark + '<span>Войти с Яндекс ID</span></button>';
      slot.querySelector('#obYaGo').onclick = async (x) => { if (!consent(r)) return; x.currentTarget.disabled = true; mark('reg_ya'); try { await Cloud.yandexStart(true); } catch (e) { say(r, errText(e)); const b = r.querySelector('#obYaGo'); if (b) b.disabled = false; } };
    }).catch(() => byMail());
    r.querySelector('#obForm').onsubmit = async (x) => {
      x.preventDefault(); const mail = r.querySelector('#obMail').value.trim(), b = x.target.querySelector('button');
      if (!consent(r)) return;
      if (!/^\S+@\S+\.\S{2,}$/.test(mail)) { say(r, 'Проверь почту: похоже, в адресе ошибка.'); return r.querySelector('#obMail').focus(); }
      b.disabled = true; say(r, ''); mark('reg_mail');
      try { const s = await Cloud.signupCode(mail); if (s.required) return code(r, mail); await finish(mail, ''); }
      catch (e) { say(r, errText(e)); if (/уже зарегистрирован/i.test(String(e.message))) say(r, 'Такой аккаунт уже есть. Нажми «У меня есть аккаунт» внизу.'); b.disabled = false; }
    };
  }
  // Пароль человеку не нужен: ставим случайный, свой можно задать через «Забыли пароль?»
  function randomPass() { const a = new Uint8Array(24); crypto.getRandomValues(a); return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); }
  async function finish(mail, c) { const x = await Cloud.signUp(mail, randomPass(), c); if (x.error) throw x.error; await H.done(x.data.session.user); }
  function code(r, mail) {
    r.innerHTML = '<h1>Введи код из письма</h1><p>Отправили на ' + esc(mail) + '. Если письма нет, проверь «Спам».</p><form id="obCode" novalidate><label for="obC">Код, 6 цифр</label><input id="obC" class="ob-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"><button class="ob-cta" type="submit">Начать учиться</button></form><p class="ob-err" id="obErr" role="alert"></p><p class="ob-note">Пароль придумывать не нужно. Задать его можно позже через «Забыли пароль?».</p>';
    el.querySelector('.ob-foot').innerHTML = '<button type="button" class="ob-link" id="obAgain" disabled></button><button type="button" class="ob-link" id="obMailBack">Изменить почту</button>';
    const i = r.querySelector('#obC'), again = el.querySelector('#obAgain'); i.focus();
    let t = 60; const tick = () => { if (!again.isConnected) return clearInterval(iv); again.disabled = t > 0; again.textContent = t > 0 ? 'Отправить ещё раз через ' + t-- + ' с' : 'Отправить ещё раз'; };
    const iv = setInterval(tick, 1000); tick();
    again.onclick = async () => { t = 60; tick(); try { await Cloud.signupCode(mail); } catch (e) { say(r, errText(e)); } };
    el.querySelector('#obMailBack').onclick = () => { clearInterval(iv); draw(-1); };
    let busy = false;
    const send = async () => { if (busy) return; if (i.value.length !== 6) return say(r, 'В коде 6 цифр.'); busy = true; say(r, ''); try { await finish(mail, i.value); clearInterval(iv); } catch (e) { say(r, errText(e)); } busy = false; };
    i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); if (i.value.length === 6) send(); };
    r.querySelector('#obCode').onsubmit = (x) => { x.preventDefault(); send(); };
  }

  // Полоса статуса на телефоне красится в цвет экрана
  function tint(on) { document.querySelectorAll('meta[name=theme-color]').forEach((m) => { m.dataset.was = m.dataset.was || m.content; m.content = on ? '#0045fd' : m.dataset.was; }); }

  function mount() {
    if (el) return;
    el = document.createElement('div'); el.id = 'ob'; el.className = 'ob';
    el.innerHTML = '<div class="ob-top"><button type="button" class="ob-back" aria-label="Назад">' + back + '</button><div class="ob-bar" aria-hidden="true"><i></i></div></div><div class="ob-main"></div><div class="ob-foot"></div><div class="ob-sheet" role="status"></div>';
    el.querySelector('.ob-back').onclick = goBack;
    document.body.appendChild(el); document.body.classList.add('ob-on'); tint(true);
    el.dataset.look = document.body.dataset.look = 'c';
    if (window.Usage) Usage.variant(preview() ? 'x' : Math.random); // без варианта шаги знакомства не считаются
  }
  function close() { cancelAnimationFrame(raf); if (el) el.remove(); el = null; timers.forEach(clearTimeout); timers = []; document.body.classList.remove('ob-on'); tint(false); delete document.body.dataset.look; }
  window.Onboarding = {
    tint,
    init(h) { H = h; },
    show(o) { opt = o || {}; S = C.resume(store.get(), Date.now()); if (opt.step === 'test') { if (C.STEPS.indexOf(S.step) < C.STEPS.indexOf('q') && !S.test) { S.step = 'q'; S.test = !S.when; } store.set(); } else if (opt.step) S.step = opt.step; if (opt.notice) notice = opt.notice; mount(); draw(0); },
    close, started: () => !!store.get(), forget: store.clear, open: () => !!el,
  };
})();
