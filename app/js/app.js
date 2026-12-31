/* IELTS Teacher — интерфейс. Без сборки. Данные: Supabase (аккаунт) + локальный кэш. */
(function () {
  'use strict';
  const E = window.Engine;
  const LEGACY = 'ielts_lab_v1';
  const TAGS = ['L-SPELL', 'L-PLURAL', 'L-NUM', 'L-DISTR', 'L-MAP', 'L-LIMIT', 'R-TFNG', 'R-MH', 'R-MI', 'R-COMP', 'R-MCQ', 'R-TIME', 'W-TR', 'W-CC', 'W-LR', 'W-GRA', 'W-ART', 'W-WF', 'W-SVA', 'W-PUNCT', 'W-COLL', 'W-REP', 'S-FC', 'S-LR', 'S-GRA', 'S-P'];
  const whyText = (w) => String(w || '').replace(/^([A-K]): /, 'абзац $1: ');
  const keyText = (g, a) => (g.type === 'tfng' || g.type === 'ynng' ? { T: 'True', F: 'False', Y: 'Yes', N: 'No', NG: 'Not given' }[a] || a : a);
  const SKN = { L: 'Аудирование', R: 'Чтение', W: 'Письменная часть', S: 'Говорение', V: 'Лексика', G: 'Грамматика', M: 'Мок', ALL: 'Разное' };
  let CONTENT, RES, DB = { profiles: {}, active: null }, user = null, session = null;

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = (n) => String(n).padStart(2, '0');
  const localDate = (d) => { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const today = () => localDate();
  const uid = () => 'p' + Math.random().toString(36).slice(2, 9);
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? d : n; };
  const fmtD = (s, o) => E.pd(s).toLocaleDateString('ru-RU', Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' }));
  const P = () => DB.profiles[DB.active];

  // ---------- иконки ----------
  const IC = {
    listening: '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
    writing: '<path d="m4 20 4-1 12-12-3-3L5 16zM14 7l3 3"/>',
    today: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
    plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    cards: '<rect x="3.5" y="7" width="14" height="13" rx="3"/><path d="M7 4h12a1.5 1.5 0 0 1 1.5 1.5V16"/>',
    errors: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
    more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    bell: '<path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6 2 6.5H4c0-.5 2-1.5 2-6.5z"/><path d="M10 19.5a2.200 2.200 0 0 0 4 0"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20"/>',
    chart: '<path d="M4 20h16M7 16v-4M12 16V7M17 16V4"/>',
    stack: '<path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8zM3.5 12.5l8.5 4.5 8.5-4.5M3.5 16.5l8.5 4.5 8.5-4.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.300-4.300"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-3.8 3.8-5.8 7.5-5.8s6.7 2 7.5 5.8"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    star: '<path d="M12 4l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>',
    gift: '<rect x="4" y="10" width="16" height="10.5" rx="2"/><path d="M3.5 10h17M12 10v10.5M12 10c-4.5 0-5.5-5-2.5-5 2 0 2.5 5 2.5 5zM12 10c4.5 0 5.5-5 2.5-5-2 0-2.5 5-2.5 5z"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.7a2.4 2.4 0 114 1.8c-.9.7-1.7 1.1-1.7 2.2M12 16.5v.1"/>',
    gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  };
  const ico = (n, cls) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';

  // ---------- хранение и синхронизация ----------
  // Гость прошёл знакомство без аккаунта: данные только в этом браузере
  const isGuest = () => !!user && user.id === 'guest';
  let ver = 0, pushTimer = null, lastErr = 0, syncState = 'ok';
  const lkey = () => 'ielts_v2_' + (user ? user.id : 'anon');
  function writeLocal(dirty) { try { localStorage.setItem(lkey(), JSON.stringify({ db: pack(), dirty: !!dirty })); } catch (e) { /* ignore */ } }
  function readLocal() { try { return JSON.parse(localStorage.getItem(lkey())); } catch (e) { return null; } }
  // iOS Safari: после закрытия клавиатуры нижняя панель иногда «зависает» на её высоте. Пока клавиатура открыта — прячем панель,
  // после закрытия заставляем браузер пересчитать раскладку.
  (function kbFix() {
    const vv = window.visualViewport; if (!vv) return;
    let open = false;
    const sync = () => {
      const now = vv.height < window.innerHeight * 0.78 && /^(TEXTAREA|INPUT)$/.test((document.activeElement || {}).tagName || '');
      if (now === open) return; open = now;
      document.body.classList.toggle('kb-open', open);
      if (!open) setTimeout(() => { window.scrollTo(window.scrollX, window.scrollY + 1); window.scrollTo(window.scrollX, window.scrollY - 1); }, 60);
    };
    vv.addEventListener('resize', sync);
    document.addEventListener('focusout', () => setTimeout(sync, 120));
    document.addEventListener('focusin', () => setTimeout(sync, 300));
  })();
  // Сделали разбор эссе — задание считается выполненным (как «Сохранить попытку»), без дублей одного и того же текста
  window.addEventListener('ielts:reviewed', (e) => {
    try {
      const d = e.detail || {}, p = P(); if (!d.wid || !p) return;
      p.writes = p.writes || [];
      const text = String(d.text || '').slice(0, 6000);
      if (p.writes.some((w) => w.id === d.wid && w.text === text)) return;
      window.Usage?.done(d.wid);
      p.writes.push({ id: d.wid, date: today(), words: (text.match(/[A-Za-z’'-]+/g) || []).length, text });
      save();
    } catch (x) { /* ignore */ }
  });
  function save() {
    if (!user) return;
    ver++; syncState = 'pending'; writeLocal(true);
    clearTimeout(pushTimer); pushTimer = setTimeout(push, 30000); // реже пишем в облако: локально сохраняется сразу
  }
  async function push() {
    clearTimeout(pushTimer);
    if (!user || isGuest() || !window.Cloud) return;
    const v = ver;
    try {
      await Cloud.push(user.id, pack());
      if (v === ver) { writeLocal(false); syncState = 'ok'; } else pushTimer = setTimeout(push, 300);
    } catch (e) {
      syncState = 'error';
      if (Date.now() - lastErr > 15000) { lastErr = Date.now(); toast('Нет связи — сохранено на устройстве'); }
      pushTimer = setTimeout(push, 20000);
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && syncState !== 'ok') push(); });
  window.addEventListener('pagehide', () => { if (syncState !== 'ok') push(); });

  // ---------- UI-примитивы ----------
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 350); }, 2300);
  }
  // Колбэк «человек сам закрыл окно» (Не сейчас / тап мимо / свайп вниз). При открытии другого окна сбрасывается.
  let sheetOnClose = null;
  const onSheetClose = (fn) => { sheetOnClose = fn; };
  function closeSheet(instant) {
    const f = sheetOnClose; sheetOnClose = null;
    if (!instant && f) setTimeout(f, 400);
    const r = $('#sheets'); r.classList.remove('open'); document.body.classList.remove('lock');
    const sh = r.querySelector('.sheet'); if (sh) sh.style.transform = '';
    if (instant) r.innerHTML = ''; else setTimeout(() => { if (!r.classList.contains('open')) r.innerHTML = ''; }, 360);
  }
  function openSheet(html, mount) {
    closeSheet(true);
    const r = $('#sheets');
    r.innerHTML = '<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div class="sbody">' + html + '</div></div>';
    document.body.classList.add('lock');
    requestAnimationFrame(() => requestAnimationFrame(() => r.classList.add('open')));
    r.querySelector('.scrim').onclick = () => closeSheet();
    const sh = r.querySelector('.sheet'), g = r.querySelector('.grab'); let y0 = null, dy = 0;
    g.onpointerdown = (e) => { y0 = e.clientY; dy = 0; g.setPointerCapture(e.pointerId); sh.style.transition = 'none'; };
    g.onpointermove = (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = 'translateY(' + dy + 'px)'; };
    const end = () => { if (y0 == null) return; y0 = null; sh.style.transition = ''; if (dy > 110) closeSheet(); else sh.style.transform = ''; };
    g.onpointerup = end; g.onpointercancel = end;
    if (mount) mount(r.querySelector('.sbody'));
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  // ---------- Итоги года ----------
  // С 1 января берём первый снимок, чтобы новые занятия не попадали в прошлый год
  function recapData() {
    const p = P(); if (!window.Recap || !p || !user || isGuest() || !Recap.open(today())) return null;
    p.recap = p.recap || {};
    if (p.recap.d) return p.recap.d;
    const d = Recap.build(p); if (!Recap.enough(d)) return null;
    if (today() > Recap.YEAR + '-12-31') { p.recap.d = d; save(); }
    return d;
  }
  function openRecap() {
    const d = recapData(), p = P(); if (!d) { toast('Для итогов пока мало занятий'); return false; }
    if (!p.recap.seen) { p.recap.seen = Recap.YEAR; save(); }
    const ny = window.Paid && Paid.nyOffer && Paid.nyOffer();
    Recap.show(d, { toast, ev: (k) => Cloud.ev(k).catch(() => {}), offer: ny ? { text: 'Premium со скидкой ' + (Number(ny.pct) || 30) + '%', go: () => setTimeout(() => Paid.openPremium(''), 60) } : null });
    return true;
  }
  // Сами открываем один раз, только на «Сегодня» и если экран свободен
  function autoRecap() {
    setTimeout(() => { const p = P(); if (!user || !p || !/^#?(today)?$/.test(location.hash) || document.body.classList.contains('lock') || (p.recap && p.recap.seen) || !recapData()) return; openRecap(); }, 1300);
  }

  // ---------- Оценка приложения: через пару секунд после теста, эссе или карточек. Сервер решает, можно ли показать: не чаще раза в 14 дней, всего дважды, после оценки никогда ----------
  const ASK = 'ielts_review_ask';
  let askTimer = 0;
  function askReview(wait) {
    clearTimeout(askTimer);
    if (!user || isGuest() || user.id === 'demo-preview') return;
    const owner = user.id, place = location.hash;
    const free = () => user && user.id === owner && location.hash === place && !document.body.classList.contains('lock') && !document.body.classList.contains('drilling') && document.visibilityState === 'visible';
    const later = () => { try { localStorage.setItem(ASK, owner + '|' + (Date.now() + 864e5)); } catch (e) { /* ignore */ } };
    try { const [who, till] = (localStorage.getItem(ASK) || '').split('|'); if (who === owner && Number(till) > Date.now()) return; } catch (e) { /* ignore */ }
    askTimer = setTimeout(async () => {
      if (!free()) return;
      try { const { show } = await Cloud.reviewPrompt(); later(); if (show && free()) reviewSheet(owner); } catch (e) { /* нет связи: спросим в другой раз */ }
    }, wait);
  }
  function reviewSheet(owner) {
    openSheet('<div class="rate"><h2 id="rtq">Как тебе приложение?</h2><p class="mut" id="rts">Буду благодарен за честную оценку. Ваня</p><div class="rate-stars" role="radiogroup" aria-labelledby="rtq">' +
      [1, 2, 3, 4, 5].map((n) => '<button type="button" role="radio" aria-checked="false" data-star="' + n + '" aria-label="' + n + ' из 5"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg></button>').join('') +
      '</div><form id="rtf" hidden><textarea id="rtt" maxlength="500" rows="3" aria-labelledby="rtq"></textarea><button class="btn p" type="submit">Отправить</button></form><p class="rate-err" id="rte" role="alert"></p><button class="link" type="button" id="rtx">Не сейчас</button></div>', (root) => {
      const $r = (q) => root.querySelector(q), form = $r('#rtf'), btn = form.querySelector('button');
      let stars = 0, queue = Promise.resolve(), counted = false;
      // Оценка сохраняется сразу после нажатия на звезду, комментарий по желанию; запросы идут по очереди, последний главный
      const send = (n, text) => (queue = queue.catch(() => {}).then(() => { if (!user || user.id !== owner) throw new Error('Войди в аккаунт ещё раз'); return Cloud.review({ kind: 'app_feedback', stars: n, text }); }).then(() => { if (!counted) { counted = true; Cloud.ev('review_sent').catch(() => {}); } }));
      const fail = (e) => { $r('#rte').textContent = (e && e.message) || 'Не получилось отправить. Попробуй ещё раз.'; };
      root.querySelectorAll('[data-star]').forEach((b) => { b.onclick = () => {
        stars = +b.dataset.star; $r('#rte').textContent = '';
        root.querySelectorAll('[data-star]').forEach((x) => { x.classList.toggle('on', +x.dataset.star <= stars); x.setAttribute('aria-checked', +x.dataset.star === stars); });
        $r('#rtq').textContent = stars > 3 ? 'Спасибо! 🤗' : 'Спасибо за честность';
        $r('#rts').textContent = stars > 3 ? 'Что нравится больше всего?' : 'Что мне исправить в первую очередь?';
        $r('#rtt').placeholder = 'По желанию'; form.hidden = false; $r('#rtx').textContent = 'Без комментария';
        send(stars, $r('#rtt').value).catch(fail);
      }; });
      form.onsubmit = async (e) => {
        e.preventDefault(); if (btn.disabled) return; btn.disabled = true; $r('#rte').textContent = '';
        try { await send(stars, $r('#rtt').value); if (form.isConnected) { closeSheet(); toast('Спасибо за отзыв'); } } catch (x) { fail(x); btn.disabled = false; }
      };
      $r('#rtx').onclick = () => closeSheet();
    });
    Cloud.ev('review_show').catch(() => {});
  }
  // Платные функции (в проде выключены до решения владельца). Отсюда paid.js получает доступ к профилю: цель, дата экзамена, журнал ошибок, карточки, сохранённые разборы.
  if (window.Paid) Paid.init({ openSheet, closeSheet, onSheetClose, toast, esc, userId: () => user && user.id, userEmail: () => user && user.email,
    target: () => { const q = P(); return q && q.target ? q.target.overall : 7; },
    testDays: () => { const q = P(); return q && q.test_date ? E.daysBetween(today(), q.test_date) : null; },
    archiveOwner: () => JSON.stringify([user && user.id, DB.active]),
    reviews: () => { const q = P(); return (q && q.reviews) || []; },
    // Эссе человека для окна «Расширенный разбор»: черновики заданий от 80 слов, свежие первыми
    essays: () => { const q = P(), W = WRITING; if (!q || !W) return [];
      return Object.keys(q.drafts || {}).map((id) => { const text = String(q.drafts[id] || ''); let t, kind, title;
        if ((t = W.task2.find((x) => x.id === id))) { kind = 't2'; title = t.topic || 'Эссе'; } else if ((t = W.task1.find((x) => x.id === id))) { kind = 't1'; title = t.topic || t.title || 'График'; } else if ((t = (W.gt || []).find((x) => x.id === id))) { kind = 'gt'; title = t.topic || t.title || 'Письмо'; } else return null;
        const question = (t.q || t.title) + (kind === 't1' ? '\nDATA (' + t.kind + '): ' + dataText(t) : '');
        return { id, kind, title, question, text, words: (text.match(/[A-Za-z’'-]+/g) || []).length, ts: (q.dts || {})[id] || 0 };
      }).filter((e) => e && e.words >= 80).sort((x, y) => y.ts - x.ts); },
    addReview: (r) => { const q = P(); if (!q) return; q.reviews = ((q.reviews || []).concat([r])).slice(-10); save(); },
    addErrors: (list) => { const q = P(); if (!q) return 0; const t0 = today(), have = new Set(q.errors.map((e) => (e.snippet || '').toLowerCase())); let n = 0;
      list.forEach((e) => { if (have.has(e.snippet.toLowerCase())) return; const ne = { id: uid(), date: t0, tag: e.tag, snippet: e.snippet, fix: e.fix, ctx: E.findCtx(userTexts(q), e.snippet) || undefined, src: 'ai' }; E.errInit(ne, t0); q.errors.push(ne); have.add(e.snippet.toLowerCase()); n++; });
      if (n) { delete q.days[t0]; save(); } return n; },
    addWords: (pairs) => { const q = P(); if (!q) return 0; const have = new Set(q.cards.map((c) => String(c.t || c.f || '').toLowerCase())); let n = 0;
      (pairs || []).forEach((v) => { const t = String(v[1] || '').split('/')[0].trim(); if (!t || have.has(t.toLowerCase())) return; addWordCard(q, t, 'вместо: ' + String(v[0] || '').slice(0, 80)); have.add(t.toLowerCase()); n++; });
      if (n) save(); return n; } });
  function confirmSheet(text, okLabel, fn) {
    openSheet('<h2>' + esc(text) + '</h2><div class="stack"><button class="btn danger" id="cfok">' + esc(okLabel) + '</button><button class="btn" id="cfno">Отмена</button></div>', () => {
      $('#cfok').onclick = () => { closeSheet(); fn(); }; $('#cfno').onclick = () => closeSheet();
    });
  }
  const seg = (id, opts, val) => '<div class="seg" id="' + id + '" data-v="' + esc(val) + '">' + opts.map(([v, n]) => '<button type="button" data-v="' + esc(v) + '" class="' + (v === val ? 'on' : '') + '">' + esc(n) + '</button>').join('') + '</div>';
  function bindSeg(id, fn) {
    const s = $('#' + id); if (!s) return;
    s.querySelectorAll('button').forEach((b) => { b.onclick = () => { s.dataset.v = b.dataset.v; s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); if (fn) fn(b.dataset.v); }; });
  }
  const segVal = (id) => $('#' + id).dataset.v;
  const head = (title, sub, acts) => '<div class="head"><div><h1>' + esc(title) + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div><div class="acts">' + (acts || '') + '</div></div>';
  const dtopH = (i, n) => '<div class="dtop"><span class="dcnt">' + (i + 1) + ' из ' + n + '</span><button class="ib" id="dr_x" aria-label="Выйти">' + ico('x') + '</button></div>';
  const dh = (t) => '<h2 class="dh">' + esc(t) + '</h2>';
  const plusBtn = (id, label) => '<button class="ib" id="' + id + '" aria-label="' + esc(label) + '">' + ico('plus') + '</button>';
  function paint(html, animate) {
    const pb = document.querySelector('#proof-back'); if (pb) pb.remove();
    document.body.classList.remove('drilling');
    const v = $('#view'); v.innerHTML = html; v.classList.remove('enter', 'first');
    window.Onboarding?.tint(!!v.querySelector('.auth') || document.body.classList.contains('ob-on'));
    const bootEl = document.getElementById('boot'); if (bootEl && !bootEl.classList.contains('out')) { bootEl.classList.add('out'); setTimeout(() => bootEl.remove(), 600); animate = true; v.classList.add('first'); }
    if (animate !== false) { void v.offsetWidth; v.classList.add('enter'); }
    const ai = v.querySelector('[data-ai]'); if (ai) ai.onclick = () => importSheet(P(), 't2', '');
    window.Paid?.rotSlot?.(v);
    if (window.Next) Next.after(v);
    backBottom(v);
  }
  // Длинный экран с кнопкой «назад» наверху — дублируем выход внизу, чтобы не листать вверх
  const BACK_RU = { '#listening': 'К тестам аудирования', '#reading': 'К тестам чтения', '#writing': 'К заданиям письма', '#cards': 'К карточкам', '#errors': 'К журналу ошибок' };
  let backRO = null;
  function backBottom(v) {
    if (backRO) { backRO.disconnect(); backRO = null; }
    const top = v.querySelector('.head .acts a.ib[aria-label="Назад"]'); if (!top || v.querySelector('.rbar')) return;
    const href = top.getAttribute('href'), a = document.createElement('a');
    a.className = 'btn backbot'; a.href = href; a.textContent = '← ' + (BACK_RU[href] || 'Назад'); a.hidden = true;
    v.appendChild(a);
    const fit = () => { a.hidden = v.scrollHeight - (a.hidden ? 0 : a.offsetHeight) < window.innerHeight * 1.4; };
    fit();
    if (window.ResizeObserver) { backRO = new ResizeObserver(fit); backRO.observe(v); }
  }

  // ---------- профиль ----------
  function mondayOf(dateStr) { const d = E.pd(dateStr); const dow = d.getUTCDay(); return E.addDays(dateStr, -(dow === 0 ? 6 : dow - 1)); }
  function nextMonday(dateStr) { return E.pd(dateStr).getUTCDay() === 1 ? dateStr : E.addDays(mondayOf(dateStr), 7); }
  function newProfile(f) {
    const p = {
      id: uid(), name: f.name || 'Я', module: f.module, target: { overall: f.overall, min: f.min }, test_date: f.test_date || '', hours: f.hours, start: f.start,
      skills: { L: f.L, R: f.R, W: f.W, S: f.S }, cards: CONTENT.cards.map((c, i) => E.newCard(c.f, c.b, 's' + i)),
      errors: [], days: {}, done: {}, mocks: [], subs: [], study: {}, placement: f.placement || null, newPerDay: f.newPerDay || 10, newToday: { date: '', n: 0 },
    };
    DB.profiles[p.id] = p; DB.active = p.id; syncDeck(p); ensureP(p); save();
  }
  function profileForm(p, label) {
    const v = p || { name: '', module: 'academic', target: { overall: 7.5, min: 7 }, hours: 13, start: nextMonday(today()), skills: { L: 4.5, R: 4.5, W: 4.5, S: 4.5 }, newPerDay: 15, test_date: '' };
    const band = (id, val) => '<input id="' + id + '" type="number" inputmode="decimal" step="0.5" min="1" max="9" value="' + val + '">';
    return '<form id="pf"><label>Имя</label><input id="f_name" value="' + esc(v.name) + '" autocomplete="off">' +
      '<label>Экзамен</label>' + seg('f_module', [['academic', 'Academic'], ['general', 'General']], v.module) +
      '<div class="grid2"><div><label>Цель overall</label>' + band('f_overall', v.target.overall) + '</div><div><label>Минимум по навыку</label>' + band('f_min', v.target.min) + '</div></div>' +
      '<label>Твой текущий уровень по каждой части экзамена</label><p class="mut" style="margin:0 0 8px;font-size:14px">Оценка IELTS от 1 до 9. Не знаешь — оставь 4.5, уточнится после тестов и заданий.</p><div class="grid2">' + [['L', 'Аудирование'], ['R', 'Чтение'], ['W', 'Письменная часть'], ['S', 'Говорение']].map((x) => '<div><div class="mut" style="margin-bottom:4px">' + x[1] + '</div>' + band('f_' + x[0], v.skills[x[0]]) + '</div>').join('') + '</div>' +
      '<div class="grid2"><div><label>Часов в неделю</label><input id="f_hours" type="number" inputmode="numeric" min="3" max="40" value="' + v.hours + '"></div>' +
      '<div><label>Новых карточек/день</label><input id="f_new" type="number" inputmode="numeric" min="0" max="40" value="' + v.newPerDay + '"></div></div>' +
      '<div class="grid2"><div><label>Старт плана</label><input id="f_start" type="date" value="' + v.start + '"></div>' +
      '<div><label>Дата теста</label><input id="f_test" type="date" value="' + (v.test_date || '') + '"></div></div>' +
      '<div style="margin-top:20px"><button class="btn p" type="submit">' + label + '</button></div></form>';
  }
  function readProfileForm() {
    return {
      name: $('#f_name').value.trim(), module: segVal('f_module'), overall: num($('#f_overall').value, 7.5), min: num($('#f_min').value, 7),
      L: num($('#f_L').value, 4.5), R: num($('#f_R').value, 4.5), W: num($('#f_W').value, 4.5), S: num($('#f_S').value, 4.5),
      hours: num($('#f_hours').value, 13), newPerDay: num($('#f_new').value, 10), start: $('#f_start').value || nextMonday(today()), test_date: $('#f_test').value,
    };
  }

  // ---------- таймер учёбы ----------
  let lastTouch = Date.now(), studyDirty = 0;
  ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'].forEach((ev) => window.addEventListener(ev, () => { lastTouch = Date.now(); }, { passive: true, capture: true }));
  const studySec = () => { const p = P(); return (p && p.study && p.study[today()]) || 0; };
  function showStudy() {
    const el = document.getElementById('stm'), es = document.getElementById('sts'); if (!el) return;
    const t = studySec(); const m = Math.floor(t / 60), s2 = t % 60;
    if (el.update) { el.update(m); es.update(s2); } else { el.textContent = p2(m); es.textContent = p2(s2); }
  }
  setInterval(() => {
    if (!user || !DB.active || !P()) return;
    const p = P(); p.study = p.study || {}; const d = today(); const cur = p.study[d] || 0;
    const nx = E.studyTick(cur, lastTouch, Date.now(), !document.hidden, /^#(read|write|t2)\b/.test(location.hash) ? 1800 : 0);
    if (nx === cur) return;
    p.study[d] = nx; studyDirty++; showStudy();
    if (studyDirty >= 20) { studyDirty = 0; save(); }
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && studyDirty) { studyDirty = 0; save(); push(); } });
  function studyRow() {
    const nf = (id, v) => '<number-flow id="' + id + '" class="nf" data-v="' + v + '"></number-flow>';
    const t = studySec();
    return '<div class="studyrow"><span>Ты сегодня учишься уже</span><b class="stime">' + nf('stm', Math.floor(t / 60)) + '<i>:</i>' + nf('sts', t % 60) + '</b></div>';
  }
  function initStudy() {
    ['stm', 'sts'].forEach((id) => {
      const el = document.getElementById(id); if (!el) return;
      if (el.update) { el.format = { minimumIntegerDigits: 2, useGrouping: false }; el.trend = 1; el.update(Number(el.dataset.v)); } else el.textContent = p2(el.dataset.v);
    });
  }

  // ---------- входной тест ----------
  let placeDone = null; // результат теста до создания профиля
  function viewPlacement(onDone) {
    $('#tabs').hidden = true;
    const items = E.placementItems(DECK); const ans = []; let i = 0;
    const intro = () => {
      paint(head('Входной тест', 'Определим твой уровень') + '<div class="card stack"><p>' + items.length + ' коротких вопросов: грамматика и слова (уровни A2 → C1, по официальным спискам Oxford). Идут от лёгких к сложным. Занимает около 5 минут.</p>' +
        '<p class="mut">По результату подберу уровень карточек, задания и слабые темы. Если не уверен — выбирай «не знаю», это честнее, чем угадывать.</p></div>' +
        '<div style="margin-top:16px"><button class="btn p" id="pgo">Начать</button></div>' + '');
      $('#pgo').onclick = step;
    };
    const step = () => {
      if (i >= items.length) return fin();
      const it = items[i];
      const q = it.k === 'v' ? 'Что значит слово <b>' + esc(it.q) + '</b>?' : esc(it.q).replace('___', '<mark class="gap">&nbsp;&nbsp;&nbsp;&nbsp;</mark>');
      paint(head('Вопрос ' + (i + 1) + ' из ' + items.length, it.k === 'v' ? 'Слова' : 'Грамматика') + '<div class="bar" style="margin-bottom:16px"><i style="width:' + Math.round(100 * i / items.length) + '%"></i></div>' +
        '<div class="card" style="font-size:18px;margin-bottom:12px">' + q + '</div><div class="list">' + it.opts.map((o, k) => '<button class="rowi" data-k="' + k + '"><span class="grow">' + esc(o) + '</span></button>').join('') +
        '<button class="rowi" data-k="-1"><span class="grow mut">Не знаю</span></button></div><div style="text-align:center;margin-top:8px"><button class="link" id="pback">← ' + (i ? 'Назад к предыдущему вопросу' : 'Назад') + '</button></div>', false);
      $('#pback').onclick = () => { if (i) { ans.pop(); i--; step(); } else intro(); };
      $$('.rowi[data-k]').forEach((b) => { b.onclick = () => { ans.push({ lv: it.lv, topic: it.topic, ok: Number(b.dataset.k) === it.a }); i++; step(); }; });
    };
    const fin = () => {
      const r = E.placementScore(ans); r.date = today(); r.n = ans.length; r.ok = ans.filter((a) => a.ok).length;
      const tn = { tenses: 'времена', prepositions: 'предлоги', articles: 'артикли', conditionals: 'условные', agreement: 'согласование', modals: 'модальные', passive: 'пассив', collocations: 'коллокации', relative: 'относительные', inversion: 'инверсия', subjunctive: 'сослагательное', linking: 'связки', vocab: 'словарь' };
      const pp = P(); const goal = pp && pp.target ? Number(pp.target.overall) : NaN;
      const gap = goal > r.band ? Math.round((goal - r.band) * 2) / 2 : 0;
      const trial = !!(window.Paid && Paid.canTrial && Paid.canTrial());
      paint(head('Твой уровень', 'Входной тест пройден') + '<div class="card stack" style="text-align:center"><div style="font-size:44px;font-weight:700">' + r.cefr + '</div><div class="mut">примерно IELTS ' + r.band + ' · верно ' + r.ok + ' из ' + r.n + '</div>' + (gap ? '<div class="mut">До цели ' + goal + ' не хватает ' + gap.toFixed(1) + '</div>' : '') + '</div>' +
        '<div class="card stack" style="margin-top:12px">' + ['A2', 'B1', 'B2', 'C1'].map((l) => '<div class="sum"><span>' + l + '</span><span>' + r.byLv[l].ok + ' / ' + r.byLv[l].n + '</span></div>').join('') + '</div>' +
        (r.weak.length ? '<p class="mut" style="margin-top:12px">Слабые темы: ' + r.weak.map((t) => esc(tn[t] || t)).join(', ') + '. Они попадут в приоритет заданий.</p>' : '') +
        '<p class="mut">Тест проверяет грамматику и слова. Аудирование и говорение уточнятся по ходу занятий и пробных тестов.</p><div style="margin-top:16px">' + (trial ? '<button class="btn" id="ptrial" style="margin-bottom:8px">✦ 7 дней Premium бесплатно</button>' : '') + '<button class="btn p" id="pok">Дальше</button></div>');
      if (trial) $('#ptrial').onclick = () => Paid.openTrial('placement');
      $('#pok').onclick = () => onDone(r);
    };
    intro();
  }

  function glossarySheet() {
    const G = [
      ['Аудирование, Чтение, Письменная часть, Говорение', 'Четыре части экзамена: понимание речи на слух, чтение, письмо и говорение. За каждую дают оценку от 1 до 9.'],
      ['Band (бэнд)', 'Оценка IELTS по шкале 1–9 с шагом 0.5. Общий балл — среднее четырёх частей. Цель в приложении — твой целевой балл, например 7.5.'],
      ['Задание 1 и Задание 2', 'Два задания письменной части. Задание 1: описать график, таблицу (или написать письмо в General), 150+ слов, 20 минут. Задание 2: эссе-рассуждение, 250+ слов, 40 минут. Задание 2 весит больше.'],
      ['Пробный экзамен', 'Тренировочный тест целиком в условиях экзамена, чтобы честно увидеть свой уровень.'],
      ['Карточки', 'Слова и фразы, которые приложение показывает тебе по расписанию: как раз перед тем, как ты их забудешь. Так они запоминаются надолго.'],
      ['Сочетание слов (коллокация)', 'Слова, которые носители ставят рядом: make a decision (а не do a decision). Правильные сочетания сильно поднимают оценку за лексику.'],
      ['Перефраз', 'Та же мысль другими словами. Нужен в письменной части (пересказать тему) и в чтении (в тексте всё перефразировано).'],
      ['Общий вывод (Overview)', 'Общий вывод в задании 1: главные тренды или различия без мелких цифр.'],
      ['Уровень A1–C2', 'Шкала знания языка (CEFR). Для IELTS 6.5–7.5 нужен примерно B2–C1.'],
      ['Журнал ошибок', 'В журнале собраны твои собственные ошибки, которые приложение заставит исправить несколько раз, пока ты не перестанешь их делать.'],
    ];
    openSheet('<h2>Что значат слова</h2><div class="stack">' + G.map((g) => '<div><b>' + esc(g[0]) + '</b><div class="mut" style="margin-top:2px">' + esc(g[1]) + '</div></div>').join('') + '</div>');
  }
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-gl]')) glossarySheet(); });

  // ---------- Task 2 на 8+ ----------
  const T2TYPES = [
    ['simple', 'Простое', 'Подлежащее + сказуемое + дополнение.', 'Remote work saves time.', 'Короткий «удар»: итог мысли или конец абзаца.'],
    ['compound', 'Сложносочинённое', 'Мысль А, + and / but / so / yet / or + мысль Б.', 'Commutes are long, so many employees arrive exhausted.', 'Связать две равноценные мысли.'],
    ['complex', 'Сложноподчинённое', 'Although / While / Whereas / Because / Since / Unless + часть 1, часть 2.', 'Although offices build teamwork, many tasks are done better alone.', 'Главный «поднимающий» тип: уступка, причина, контраст.'],
    ['passive', 'Пассив', 'Предмет + to be + третья форма глагола.', 'Remote teams are often judged by results rather than by hours.', 'Академичный тон, когда важен предмет, а не кто действует.'],
    ['question', 'Вопрос', 'Один риторический вопрос на эссе.', 'Yet can a company keep its culture when everyone works online?', 'Оживить абзац, подвести к аргументу. Не злоупотребляй: одного достаточно.'],
    ['conditional', 'Условное', 'If + условие, + результат.', 'If firms offer flexible hours, they will keep talented staff.', 'Логика «если… то…»: последствия и прогнозы.'],
  ];
  function typesHtml(text) {
    const r = E.sentenceTypes(text); if (r.n < 3) return '';
    const row = (ok, t) => '<div class="rowi" style="padding:10px 0"><span style="color:var(--' + (ok ? 'ok' : 'warn') + ')">' + (ok ? '✓' : '!') + '</span><span class="grow">' + t + '</span></div>';
    return '<h3>Разнообразие предложений</h3><div class="list" style="padding:0 16px">' + T2TYPES.map((t) => row(r.types[t[0]] > 0, esc(t[1]) + ' — ' + r.types[t[0]])).join('') +
      row(r.markers.length >= 5, 'Разных связок и союзов: ' + r.markers.length + ' (нужно 5+)' + (r.markers.length ? ': ' + esc(r.markers.slice(0, 8).join(', ')) : '')) + '</div><p class="mut">Подсчёт приблизительный: программа ищет типичные признаки. Качество и естественность оценит ИИ.</p>';
  }
  function viewT2() {
    let h = head('Эссе на 8+', 'Как писать эссе с разнообразной грамматикой', back('#writing'));
    h += '<div class="card stack"><p style="margin:0"><b>Главная идея.</b> За грамматику (четверть оценки за задание 2) проверяют две вещи сразу: насколько разные конструкции ты используешь и насколько часто предложения без ошибок. Если писать только короткими простыми предложениями, потолок около 6–6.5. Для 7 и выше нужны сложные конструкции, а для 8 — чтобы большинство предложений были безошибочными.</p><p class="mut" style="margin:0">Поэтому тренируем и то и другое: смелые, но контролируемые предложения. Идея шести типов предложений взята из гайда E2 Test Prep (E2Language.com); примеры и объяснения здесь написаны заново.</p></div>';
    h += '<h3>Шесть типов предложений</h3><div class="list">' + T2TYPES.map((t, i) => '<div class="rowi" style="align-items:flex-start"><div class="grow"><b>' + (i + 1) + '. ' + esc(t[1]) + '</b><div class="mut" style="margin-top:2px">' + esc(t[2]) + '</div><div style="margin-top:6px"><i>' + esc(t[3]) + '</i></div><div class="mut" style="margin-top:4px">' + esc(t[4]) + '</div></div></div>').join('') + '</div>';
    h += '<h3>План за 5 минут</h3><div class="card"><ol style="margin:0;padding-left:20px;display:grid;gap:8px"><li><b>Введение.</b> 1-е предложение — перефраз темы своими словами. 2-е — твоя позиция в сложноподчинённом (Although… / While…).</li><li><b>Абзац 1 (довод А).</b> Тема абзаца → пример или факт в пассиве → контраст с «Although».</li><li><b>Абзац 2 (довод Б).</b> Тема абзаца → один риторический вопрос → условное «If… then…» с последствием.</li><li><b>Вывод.</b> Повтори позицию другими словами → заверши коротким простым предложением.</li></ol></div>';
    h += '<h3>Проверка перед сдачей</h3><div class="card"><ul style="margin:0;padding-left:20px;display:grid;gap:6px"><li>Использовал минимум 5 разных связок (although, while, whereas, because, since, unless…)?</li><li>Есть все шесть типов предложений?</li><li>Четыре абзаца: введение, два основных, вывод?</li><li>Проверил окончание -s у множественного числа (governments, а не government)?</li><li>Проверил артикли a / an / the?</li><li>Ответил на каждую часть вопроса?</li></ul></div>';
    h += '<p class="mut" style="margin-top:12px">Если сомневаешься в сложной конструкции — лучше упрости одну фразу, чем делать ошибки в каждом предложении. Но совсем без сложных не пиши.</p>';
    h += '<div style="margin-top:12px"><a class="btn p" href="#writing" >Выбрать задание 2</a></div>';
    paint(h);
  }

  // ---------- Сегодня ----------
  let viewDate = null;
  function dayFor(date) { const p = P(); if (!p.days[date]) p.days[date] = E.dayTasks(p, date, CONTENT, RES, p.errors); return p.days[date]; }
  function resLine(r) {
    if (!r) return '';
    const warn = r.status === 'user_provided' || r.status === 'to_verify' ? ' <span class="mut">· не проверено</span>' : '';
    if (r.url) return '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.name) + ' ↗</a>' + warn;
    return '<span class="mut">' + esc(r.name) + (r.search ? ' — поиск: «' + esc(r.search) + '»' : '') + '</span>';
  }
  // таймер (глобальный, переживает смену экранов)
  const timer = { end: 0, owner: '', idle: '25 мин' };
  setInterval(() => {
    if (!timer.end) return;
    const el = $('#tmt'); const s = Math.max(0, Math.round((timer.end - Date.now()) / 1000));
    if (el && el.dataset.owner === timer.owner) el.textContent = p2(Math.floor(s / 60)) + ':' + p2(s % 60);
    if (s <= 0) { timer.end = 0; toast('Время вышло'); try { navigator.vibrate && navigator.vibrate(300); } catch (e) { /* ignore */ } if (el && el.dataset.owner === timer.owner) el.textContent = timer.idle || '25 мин'; }
  }, 500);

  function progressCard(p) {
    const rows = E.progressRows(p, p.module);
    if (!rows.length) return '';
    return '<div class="card stack" style="margin-bottom:12px"><b>Твой прогресс</b>' + rows.map((r) => '<div class="sum"><span>' + r.sec + '</span><span>' + (r.from === r.to ? r.to.toFixed(1) : r.from.toFixed(1) + ' → ' + r.to.toFixed(1)) + (r.up ? ' <span style="color:var(--ok)">↑</span>' : '') + '</span></div>').join('') +
'</div>';
  }
  function viewToday() {
    const p = P(); const date = viewDate || today(); const isToday = date === today();
    const d = dayFor(date); const done = (p.done[date] = p.done[date] || {});
    const sum = () => { const tot = d.total || 1; const dn = d.tasks.filter((t) => done[t.id]).reduce((a, t) => a + t.minutes, 0); return { dn, tot, pct: Math.round(100 * dn / tot) }; };
    const s0 = sum();
    const sub = esc(fmtD(date, { day: 'numeric', month: 'long' })) + '<br>Этап: ' + esc(d.phaseName);
    const nav = '<button class="ib" id="dprev" aria-label="Вчера">' + ico('left') + '</button><button class="ib" id="dnext" aria-label="Завтра">' + ico('right') + '</button>';
    let h = head(isToday ? 'Сегодня' : fmtD(date), sub, nav).replace('<div><h1>', '<div class="hl"><img class="logo" src="img/logo.png?v=2" alt="" width="40" height="40"><div><h1>').replace('</div><div class="acts">', '</div></div><div class="acts">');
    h += '<div class="sum"><span id="sdn">' + s0.dn + ' из ' + d.total + ' мин</span><span id="spc">' + s0.pct + '%</span></div><div class="bar" style="margin-bottom:16px"><i id="sbar" style="width:' + s0.pct + '%"></i></div>' + (isToday && recapData() ? Recap.banner() : '') + (window.Paid ? '<div id="todayBanner">' + Paid.banner('today') + '</div>' : '');
    const fdue = isToday ? E.errDue(p.errors, today()).length : 0;
    if (isToday) h += studyRow();
    if (isToday) h += progressCard(p);
    h += '<div class="list">' + d.tasks.map((t) => {
      const more = (t.desc ? '<p>' + esc(t.desc) + '</p>' : '') + (t.resource ? '<div>' + resLine(t.resource) + '</div>' : '');
      return '<div class="task' + (done[t.id] ? ' done' : '') + '" data-id="' + esc(t.id) + '"><button class="cb" aria-label="Готово" aria-pressed="' + !!done[t.id] + '"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>' +
        '<div><button class="tbody"><div class="ttl">' + esc(t.title) + '</div><div class="tmeta">' + t.minutes + ' мин · ' + esc(SKN[t.skill] || t.skill) + '</div></button>' + (more ? '<div class="more"><div>' + more + '</div></div>' : '') + '</div></div>';
    }).join('') + '</div>';
    if (isToday) h += '<div class="tools">' + (fdue ? '<a class="tl" href="#fix"><span class="ti ti-f">' + ico('errors') + '</span><span class="grow"><b>Исправь свои ошибки</b><span class="mut">Повтор фраз из твоих эссе</span></span><span class="tb">' + fdue + '</span>' + ico('chev', 'chev') + '</a>' : '') +
      '<button class="tl" data-ai="1"><span class="ti ti-a">' + ico('plus') + '</span><span class="grow"><b>Загрузить отчёт ИИ</b><span class="mut">Вставь ответ проверяющего — баллы сохранятся</span></span>' + ico('chev', 'chev') + '</button></div>';
    h += '<div style="text-align:center;margin-top:8px"><button class="link" data-gl="1">Что значат слова и буквы?</button></div>';
    paint(h); if ($('#rcban')) $('#rcban').onclick = openRecap; if (window.Paid) Paid.bindBanner(); if (isToday) window.Paid?.nyBanner?.($('#todayBanner')); if (isToday) initStudy();
    $('#dprev').onclick = () => { viewDate = E.addDays(date, -1); route(); };
    $('#dnext').onclick = () => { const n = E.addDays(date, 1); viewDate = n === today() ? null : n; route(); };
    $$('.task').forEach((row) => {
      const id = row.dataset.id;
      row.querySelector('.cb').onclick = () => {
        if (done[id]) delete done[id]; else done[id] = true;
        row.classList.toggle('done', !!done[id]); row.querySelector('.cb').setAttribute('aria-pressed', !!done[id]);
        const s = sum(); $('#sdn').textContent = s.dn + ' из ' + d.total + ' мин'; $('#spc').textContent = s.pct + '%'; $('#sbar').style.width = s.pct + '%';
        if (done[id] && s.dn >= d.total) { toast('День закрыт'); askReview(2500); }
        save();
      };
      row.querySelector('.tbody').onclick = () => { if (row.querySelector('.more')) row.classList.toggle('open'); };
    });
  }

  // ---------- План ----------
  function viewPlan() {
    const p = P(); const t0 = today(); const week = E.weekNo(p.start, t0);
    const sev = E.errorSeverity(p.errors, t0); const w = E.weights(p, sev); const ph = E.phaseFor(week);
    let h = head('План', 'Неделя ' + week + ' из 52 · ' + esc(ph.name) + (p.test_date ? ' · до теста ' + Math.max(0, E.daysBetween(t0, p.test_date)) + ' дн.' : ''));
    h += '<h3>Время по навыкам · ' + p.hours + ' ч/нед</h3><div class="card stack">' + E.SK.map((s) =>
      '<div><div class="sum" style="margin-bottom:6px"><span><b style="color:var(--fg)">' + esc(SKN[s]) + '</b> · ' + p.skills[s] + ' → ' + p.target.overall + '</span><span>' + (w[s] * p.hours).toFixed(1) + ' ч · ' + Math.round(w[s] * 100) + '%</span></div><div class="bar"><i style="width:' + Math.round(w[s] * 100) + '%"></i></div></div>').join('') + '</div>';
    h += '<h3>Ближайшие дни</h3><div class="list">';
    for (let i = 0; i < 7; i++) {
      const dd = E.addDays(t0, i); const d = dayFor(dd);
      h += '<a class="rowi" href="#today" data-go="' + dd + '"><div class="grow"><b>' + esc(i === 0 ? 'Сегодня' : fmtD(dd, { weekday: 'short', day: 'numeric', month: 'short' })) + '</b><div class="mut" style="margin-top:2px">' + d.tasks.map((t) => esc(t.title.split(':')[0])).join(' · ') + '</div></div><span class="mut">' + d.total + ' мин</span>' + ico('chev', 'chev') + '</a>';
    }
    h += '</div><h3>Этапы</h3><div class="list">' + E.PHASES.map((f) =>
      '<div class="rowi"><div class="grow"><b' + (f.name === ph.name ? ' style="color:var(--acc)"' : '') + '>' + esc(f.name) + '</b><div class="mut" style="margin-top:2px">' + esc(f.goal) + '</div></div><span class="mut" style="text-align:right">' + fmtD(E.addDays(p.start, (f.from - 1) * 7)) + ' – ' + fmtD(E.addDays(p.start, f.to * 7 - 1)) + '</span></div>').join('') + '</div>';
    paint(h);
    $$('[data-go]').forEach((a) => { a.onclick = () => { viewDate = a.dataset.go === today() ? null : a.dataset.go; }; });
  }

  // ---------- Карточки ----------
  let DECK = [], READ = [], WRITING = null;
  const trLine = (c) => '<div class="exr">' + (E.exTr(c) ? hl(E.exTr(c)) : '<mark>' + esc(c.t) + '</mark> — ' + esc(c.ru)) + '</div>';
  const tapW = (t) => t.replace(/([A-Za-z][A-Za-z'’-]*)|([^A-Za-z]+)/g, (m, w, o) => w ? '<span class="w" data-w="' + esc(w.toLowerCase()) + '">' + esc(w) + '</span>' : esc(o));
  const hl = (ex) => String(ex == null ? '' : ex).split(/(\[\[[^\[\]]+\]\])/).map((x) => /^\[\[/.test(x) ? '<mark>' + tapW(x.slice(2, -2)) + '</mark>' : tapW(x)).join('');
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (ev) => ev.preventDefault())); // iOS: без щипкового зума
  // ---------- Попап слова: перевод + транскрипция ----------
  let LEX = null, lexP = null;
  const lexLoad = () => lexP || (lexP = fetch('data/lex.json?v=3').then((r) => { if (!r.ok) throw Error('dictionary'); return r.json(); }).then((j) => (LEX = j)).catch(() => { lexP = null; return {}; }));
  const onlineTr = async (w) => {
    const k = 'tr_' + w; try { const c = localStorage.getItem(k); if (c && /[а-яё]/i.test(c)) return c; } catch (e) { /* */ }
    try { const j = await (await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(w) + '&langpair=en|ru')).json(); const t = j && j.responseData && j.responseData.translatedText; if (t && /[а-яё]/i.test(t) && !/MYMEMORY|INVALID|QUERY/i.test(t)) { try { localStorage.setItem(k, t); } catch (e) { /* */ } return t.toLowerCase(); } } catch (e) { /* */ }
    return '';
  };
  const speak = (w) => { try { const u = new SpeechSynthesisUtterance(w); u.lang = 'en-US'; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* */ } };
  async function wordPop(el) {
    const w = el.dataset.w; let pop = $('#wpop'); if (pop) pop.remove();
    pop = document.createElement('div'); pop.id = 'wpop'; pop.className = 'wpop'; document.body.appendChild(pop);
    const r = el.getBoundingClientRect(), W = Math.min(260, innerWidth - 20);
    pop.style.width = W + 'px'; pop.style.left = Math.max(10, Math.min(innerWidth - W - 10, r.left + r.width / 2 - W / 2)) + 'px';
    const place = () => { const h = pop.offsetHeight; pop.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px'; };
    pop.innerHTML = '<div class="wp1"><b>' + esc(w) + '</b><button class="link" id="wsp" aria-label="Произношение">🔊</button></div><div class="mut" id="wpr">…</div>'; place();
    $('#wsp').onclick = (e) => { e.stopPropagation(); speak(w); };
    const lx = await lexLoad(); const e = lx[w] || lx[w.replace(/['’]s$/, '')] || [];
    let tr = e[1] || '', online = false; if (!tr) { tr = await onlineTr(w); online = !!tr; }
    if (!$('#wpop') || $('#wpop') !== pop) return;
    pop.innerHTML = '<div class="wp1"><b>' + esc(w) + '</b>' + (e[0] ? ' <span class="mut">' + esc(e[0]) + '</span>' : '') + '<button class="link" id="wsp" aria-label="Произношение">🔊</button></div><div class="wtr">' + (tr ? esc(tr) : '<span class="mut">Не удалось получить перевод. Нажми на слово ещё раз.</span>') + '</div>' + (online ? '<div class="mut" style="font-size:12px;margin-top:2px">машинный перевод, без учёта контекста</div>' : '');
    $('#wsp').onclick = (ev) => { ev.stopPropagation(); speak(w); }; place();
  }
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest && ev.target.closest('.w'); const pop = $('#wpop');
    if (el) { ev.preventDefault(); wordPop(el); } else if (pop && !pop.contains(ev.target)) pop.remove();
  });
  // ---------- Проверка ошибок в своих предложениях (LanguageTool) ----------
  const LT_CAT = { TYPOS: 'Опечатка', GRAMMAR: 'Грамматика', COLLOCATIONS: 'Сочетание слов', CONFUSED_WORDS: 'Путаница слов', PUNCTUATION: 'Пунктуация', CASING: 'Регистр', STYLE: 'Стиль', REDUNDANCY: 'Лишнее', SEMANTICS: 'Смысл', TYPOGRAPHY: 'Оформление', MISC: 'Ошибка' };
  async function ltCheck(text) {
    try { const r = await fetch('https://api.languagetool.org/v2/check', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'language=en-GB&text=' + encodeURIComponent(text) }); if (!r.ok) return null; return (await r.json()).matches || []; } catch (e) { return null; }
  }
  function ltHtml(text, ms) {
    if (ms === undefined) return '<div class="mut" style="margin-top:8px">Проверяю ошибки…</div>';
    if (ms === null) return '<div class="mut" style="margin-top:8px">Проверка ошибок недоступна (нет сети)</div>';
    if (!ms.length) return '<div style="margin-top:8px;color:var(--ok);font-weight:600">Ошибок по правилам не найдено ✓</div>';
    let out = '', pos = 0; ms.slice().sort((a, b) => a.offset - b.offset).forEach((m) => { if (m.offset < pos) return; out += esc(text.slice(pos, m.offset)) + '<u class="err">' + esc(text.slice(m.offset, m.offset + m.length)) + '</u>'; pos = m.offset + m.length; }); out += esc(text.slice(pos));
    return '<div style="margin-top:8px;font-weight:600;color:var(--warn)">Найдено: ' + ms.length + '</div><div style="font-size:16px;margin:4px 0;line-height:1.6">' + out + '</div><ul style="margin:6px 0 0;padding-left:18px">' + ms.map((m) => {
      const rp = (m.replacements || []).slice(0, 3).map((x) => x.value).join(' / '); const cat = LT_CAT[m.rule && m.rule.category && m.rule.category.id] || 'Ошибка';
      return '<li style="margin-bottom:6px"><b>' + cat + ':</b> «' + esc(text.substr(m.offset, m.length)) + '»' + (rp ? ' → <b>' + esc(rp) + '</b>' : '') + '<div class="mut" style="font-size:14px">' + esc(m.message) + '</div></li>';
    }).join('') + '</ul>';
  }
  const POS = { n: 'сущ.', v: 'глагол', adj: 'прил.', adv: 'нареч.', phr: 'выражение', coll: 'сочетание слов', phv: 'фразовый глагол', idiom: 'идиома', hedge: 'оборот', prep: 'предлог', conj: 'союз' };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; };
  const CAP = 12;
  let sess = null; const cst = { tab: 'learn', cur: null, step: 'q', mq: null, pick: null };

  const userCef = (p) => (p.cefMode && p.cefMode !== 'auto') ? p.cefMode : E.cefOf(p.skills);
  // Колода лежит в app/data/deck.json, а не в базе пользователя: в облако уходит только прогресс по начатым карточкам.
  const STATIC = ['t', 'ru', 'ex', 'pos', 'dom', 'cef', 'src', 'acl', 'rec', 'exr', 'ex2', 'ex2r', 'f', 'b'];
  let DECKIDS = new Set();
  // Объединить журналы (чтение, аудирование, письмо, разборы) и черновики из другой копии данных. true — если что-то добавилось.
  function mergeLogs(into, from) {
    let added = false;
    Object.keys(into.profiles || {}).forEach((k) => {
      const a = into.profiles[k], b = from.profiles && from.profiles[k]; if (!a || !b) return;
      ['reads', 'listens', 'writes', 'reviews'].forEach((f) => {
        if (!Array.isArray(b[f]) || !b[f].length) return; a[f] = Array.isArray(a[f]) ? a[f] : [];
        const seen = new Set(a[f].map((x) => JSON.stringify(x)));
        b[f].forEach((x) => { const key = JSON.stringify(x); if (!seen.has(key)) { seen.add(key); a[f].push(x); added = true; } });
      });
      if (b.drafts) { a.drafts = a.drafts || {}; a.dts = a.dts || {}; const bt = b.dts || {}; Object.keys(b.drafts).forEach((id) => { if (b.drafts[id] && (!a.drafts[id] || (bt[id] || 0) > (a.dts[id] || 0))) { a.drafts[id] = b.drafts[id]; if (bt[id]) a.dts[id] = bt[id]; added = true; } }); }
    });
    return added;
  }
  function pack() {
    const out = { active: DB.active, profiles: {} };
    Object.keys(DB.profiles).forEach((k) => {
      const p = DB.profiles[k]; const q = Object.assign({}, p);
      q.cards = p.cards.filter((c) => !DECKIDS.has(c.id) || c.seen || c.fav).map((c) => {
        if (!DECKIDS.has(c.id)) return c;
        const o = {}; Object.keys(c).forEach((key) => { if (!STATIC.includes(key)) o[key] = c[key]; }); return o;
      });
      out.profiles[k] = q;
    });
    return out;
  }
  /** Возвращает true, если пришлось менять сохранённые данные (миграция id) — тогда их нужно выгрузить. */
  function syncDeck(p) {
    const byId = {}, byKey = {}; DECK.forEach((d) => { byId[d.id] = d; byKey[d.t.toLowerCase() + '|' + d.pos] = d; });
    let changed = false;
    // старые id вида d001 → стабильные id по содержимому
    p.cards.forEach((c) => { if (/^d\d+$/.test(c.id) && c.t) { const d = byKey[c.t.toLowerCase() + '|' + c.pos]; if (d) { c.id = d.id; changed = true; } } });
    const before = p.cards.length;
    const uniq = new Map(); p.cards.forEach((c) => { const o = uniq.get(c.id); if (!o || (c.seen && !o.seen)) uniq.set(c.id, c); });
    p.cards = Array.from(uniq.values()).filter((c) => c.f || c.t || byId[c.id]);
    if (p.cards.length !== before) changed = true;
    p.cards.forEach((c) => { if (!c.seen && E.touched(c)) { c.seen = true; changed = true; } }); // слова, которых касались, но без отметки «показано»
    p.cards.forEach((c) => { const d = byId[c.id]; if (d) { c.t = d.t; c.ru = d.ru; c.ex = d.ex; c.pos = d.pos; c.dom = d.dom; c.cef = d.cef; c.src = d.src; c.acl = d.acl; c.rec = d.rec; c.exr = d.exr; c.ex2 = d.ex2; c.ex2r = d.ex2r; } });
    const ids = new Set(p.cards.map((c) => c.id));
    DECK.forEach((d) => { if (!ids.has(d.id)) p.cards.push(Object.assign(E.newCard('', '', d.id), { t: d.t, ru: d.ru, ex: d.ex, pos: d.pos, dom: d.dom, cef: d.cef, src: d.src, acl: d.acl, rec: d.rec, exr: d.exr, ex2: d.ex2, ex2r: d.ex2r, lv: 0 })); });
    const seen = p.cards.filter((c) => c.seen); const lvl = userCef(p); const rk = (c) => E.cefRank(lvl, c.cef);
    const rest = p.cards.filter((c) => !c.seen).sort((a, b) => ((b.rec ? 1 : 0) - (a.rec ? 1 : 0)) || (rk(a) - rk(b)) || (hash(a.id) - hash(b.id))); p.cards = seen.concat(rest);
    return changed;
  }
  function ensureP(p) { p.errors.forEach((e) => E.errInit(e, today())); p.drafts = p.drafts || {}; p.study = p.study || {}; p.writes = p.writes || []; p.reads = p.reads || []; p.listens = p.listens || []; if (!p.newToday) p.newToday = { date: '', n: 0, extra: 0 }; }
  const grpOf = (p) => p.cgrp || 'main';
  // Лимит «в работе»: новые слова добавляются, только пока незакрытых меньше, чем «карточек за раз» (+ добавленные вручную «ещё»)
  const inWork = (p) => p.cards.filter((c) => c.seen && !c.mastered).length;
  const wipCap = (p) => Math.max(1, Number(p.newPerDay) || 10) + ((p.newToday && p.newToday.extra) || 0);
  // Партиями: берём N новых слов и учим их до конца; следующая партия — только когда в работе не осталось ни одного слова
  const batchSize = (p) => Math.max(1, Number(p.newPerDay) || 10);
  function batchLeft(p) {
    if (!(p.batchLeft > 0) && inWork(p) === 0) p.batchLeft = batchSize(p);
    return Math.max(0, p.batchLeft || 0);
  }
  const newLeft = (p) => Math.max(0, Math.min(batchLeft(p) + (p.newToday.extra || 0), wipCap(p) - inWork(p)));
  const takeNew = (p) => { p.newToday.n += 1; if (p.batchLeft > 0) p.batchLeft -= 1; else if (p.newToday.extra > 0) p.newToday.extra -= 1; };
  // Разгрузить: лишние «в работе» (меньше всего натренированные, взятые последними) возвращаются в новые
  function unload(p) {
    const cap = Math.max(1, Number(p.newPerDay) || 10), work = p.cards.filter((c) => c.seen && !c.mastered);
    if (work.length <= cap) return 0;
    const extra = work.slice().sort((a, b) => (a.lv || 0) - (b.lv || 0) || (b.fs || '').localeCompare(a.fs || '')).slice(0, work.length - cap);
    p.batchLeft = 0;
    extra.forEach((c) => { c.seen = false; c.lv = 0; c.reps = 0; c.interval = 0; c.due = null; delete c.ls; delete c.fs; delete c.rv; });
    return extra.length;
  }
  function ensureSess(p) {
    const t0 = today();
    if (p.newToday.date !== t0) p.newToday = { date: t0, n: 0, extra: 0 };
    if (!sess || sess.date !== t0 || sess.pid !== p.id || sess.grp !== grpOf(p)) { sess = E.buildSession(p.cards.filter((c) => E.inGroup(c, grpOf(p))), t0, CAP, newLeft(p)); sess.date = t0; sess.pid = p.id; sess.grp = grpOf(p); cst.cur = null; }
  }
  function refill(p) {
    const left = newLeft(p) - sess.active.map((id) => p.cards.find((x) => x.id === id)).filter((c) => c && !c.seen).length;
    if (left <= 0) return;
    E.pickFresh(p.cards.filter((c) => !c.seen && !sess.active.includes(c.id) && E.inGroup(c, grpOf(p))), left, t0r()).forEach((c) => sess.active.push(c.id));
  }
  const t0r = () => today();
  function addWordCard(p, term, ru, ex) {
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); let c;
    if (ex && re.test(ex)) { c = E.newCard('', '', uid()); Object.assign(c, { t: term, ru, ex: ex.replace(re, (m) => '[[' + m + ']]'), pos: 'phr', dom: 'my', lv: 0 }); }
    else c = E.newCard(term, ru + (ex ? ' — ' + ex : ''));
    p.cards.push(c); return c;
  }
  /** Один раз чинит старые карточки из аудирования, у которых перевод и пример разошлись по смыслу («well» — «колодец» с «Quite well»): пример берём из колоды. */
  function fixLxCards(p) {
    if (p.lxfix || !DECK.length) return;
    p.lxfix = 1; let n = 0;
    p.cards.forEach((c) => {
      if (!c.rd || !c.source || /^R/i.test(c.source) || DECKIDS.has(c.id) || !c.t || !c.ex) return;
      const d = DECK.find((x) => x.t.toLowerCase() === c.t.toLowerCase() && x.ru === c.ru && x.ex);
      if (!d || E.listenSenseOk(c.t, d.pos, String(c.ex).replace(/\[\[|\]\]/g, ''))) return;
      c.ex = d.ex; c.exr = d.exr || ''; c.ex2 = d.ex2; c.ex2r = d.ex2r; c.pos = d.pos; n++;
    });
    save();
  }
  function viewCards() {
    const p = P(); fixLxCards(p); ensureSess(p); refill(p);
    const mastered = p.cards.filter((c) => c.mastered).length, work = p.cards.filter((c) => c.seen && !c.mastered).length;
    paint(head('Карточки', '<span id="csub"></span>', plusBtn('cplus', 'Добавить')) + seg('ctab', [['learn', 'Учить'], ['drill', 'Закрепить'], ['deck', 'Колода']], cst.tab) + '<div id="cbody" style="margin-top:16px"></div>');
    bindSeg('ctab', (v) => { cst.tab = v; cst.only = null; if (v === 'drill') { cst.dr = null; cst.dmode = null; try { localStorage.setItem('ielts_new_drill', '1'); } catch (e) { /* ignore */ } $$('#ctab .nw, #tabs .ndot').forEach((e) => e.remove()); } drawCards(); });
    try { if (cst.tab === 'drill') { localStorage.setItem('ielts_new_drill', '1'); $$('#tabs .ndot').forEach((e) => e.remove()); } else if (!localStorage.getItem('ielts_new_drill')) { const b = $('#ctab button[data-v="drill"]'); if (b) b.insertAdjacentHTML('beforeend', '<span class="nw">Новое</span>'); } } catch (e) { /* ignore */ }
    $('#cplus').onclick = () => openSheet('<h2>Новая карточка</h2><div class="stack"><input id="cf" placeholder="Слово или фраза (English)" autocomplete="off"><input id="cb" placeholder="Перевод" autocomplete="off"><input id="cx" placeholder="Предложение с этим словом" autocomplete="off"><button class="btn p" id="cadd">Добавить</button></div>' +
      '<h3>Импорт</h3><textarea id="csv" placeholder="слово;перевод;пример — по одной на строку (или front;back)"></textarea><div style="margin-top:10px"><button class="btn" id="cimp">Импортировать</button></div>', () => {
      $('#cadd').onclick = () => { const f = $('#cf').value.trim(), b = $('#cb').value.trim(); if (!f || !b) { toast('Заполни слово и перевод'); return; } addWordCard(p, f, b, $('#cx').value.trim()); sess = null; save(); closeSheet(); toast('Добавлено'); route(); };
      $('#cimp').onclick = () => {
        let n = 0; $('#csv').value.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => { const a = l.split(';').map((x) => x.trim()); if (a.length >= 3 && a[0] && a[1]) { addWordCard(p, a[0], a[1], a.slice(2).join('; ')); n++; } else if (a.length === 2 && a[0] && a[1]) { p.cards.push(E.newCard(a[0], a[1])); n++; } });
        sess = null; save(); closeSheet(); toast('Добавлено: ' + n); route();
      };
    });
    drawCards();
  }
  function updSub() {
    const p = P(); const el = $('#csub'); if (!el) return;
    const w = inWork(p), cap = Math.max(1, Number(p.newPerDay) || 10);
    el.innerHTML = esc(p.cards.filter((c) => c.mastered).length + ' выучено из ' + p.cards.length + ' · в работе ' + w) +
      (w > cap ? ' <button class="chip" id="cunl" style="margin-left:6px">Разгрузить до ' + cap + '</button>' : w > 0 && !(p.batchLeft > 0) ? '<br><span class="mut" style="font-size:12.5px">Новые ' + cap + ' слов появятся, когда выучишь все текущие (осталось ' + w + ')</span>' : '');
    const u = $('#cunl'); if (u) u.onclick = () => {
      if (!confirm('В работе ' + w + ' слов. Оставить ' + cap + ' самых натренированных, а остальные ' + (w - cap) + ' вернуть в новые? Они придут позже, по одному.')) return;
      const n = unload(p); sess = null; cst.cur = null; save(); ensureSess(p); toast('Вернули в новые: ' + n); drawCards();
    };
  }
  function drawCards() { updSub(); if (cst.tab === 'deck') drawDeck(); else if (cst.tab === 'drill') drawDrill(); else drawLearn(); }
  const RATES = [['0', 'Снова'], ['1', 'Трудно'], ['2', 'Хорошо'], ['3', 'Легко']];
  const rateRow = () => '<div class="grid4" style="margin-top:14px">' + RATES.map(([q, n]) => '<button class="btn' + (q === '2' ? ' p' : '') + '" style="padding:0" data-q="' + q + '">' + n + '</button>').join('') + '</div>';

  // Выучил всю текущую порцию слов: карточки «закрыты», дальше подгрузятся новые
  const batchClosed = (p, was) => { if (!was && !inWork(p)) askReview(900); };
  function applyRate(p, c, q) {
    const was = !!c.mastered;
    c.rv = (c.rv || 0) + 1;
    const t0 = today();
    if (!c.seen) takeNew(p);
    if (!c.fs) c.fs = t0; c.ls = t0;
    if (c.mastered) {
      const r = E.reviewMastered(c, q, t0); sess.doneM[c.id] = true;
      if (r === 'relearn') { if (!sess.active.includes(c.id)) sess.active.push(c.id); sess.due[c.id] = sess.counter + E.GAPS[0]; }
    } else {
      const wasWrite = E.lrMode(c) === 'write';
      sess.due[c.id] = sess.counter + E.lrRate(c, q);
      // Правильно написал по памяти на верхнем уровне — слово выучено, дальше повтор через 3 дня
      if (wasWrite && q >= 2 && (c.lv || 0) >= 5) { E.master(c, t0); toast('Выучено! Повторю через 3 дня'); }
    }
    if (p.firstDay !== t0) { p.firstDay = t0; p.firstN = 0; }
    p.firstN += 1; if (p.firstN === 5) window.Usage?.funnel('task');
    sess.counter += 1; sess.last = c.id; save(); cst.cur = null; if (c.mastered) batchClosed(p, was); refill(p);
    if (isGuest() && p.firstCard) { delete p.firstCard; save(); window.Usage?.funnel('first'); return showOnboarding({ step: 'save', wall: true }); }
    drawCards();
  }
  function drawLearn() {
    const p = P(); const body = $('#cbody'); const id = E.pickNext(p.cards, sess);
    if (!id) {
      body.innerHTML = grpBar(p) + '<div class="card enter" style="text-align:center;padding:30px 16px"><div class="big">✓</div><div class="mut" style="margin:6px 0 16px">На сейчас всё. Новых сегодня: ' + p.newToday.n + '</div><button class="btn p" id="cdrill">Закрепить мини-заданиями</button><div style="height:10px"></div><button class="btn" id="cmore">Ещё 10 новых слов</button></div>';
      $$('#gf button').forEach((b) => { b.onclick = () => { p.cgrp = b.dataset.g; sess = null; cst.cur = null; save(); ensureSess(p); refill(p); drawCards(); }; });
      $('#cdrill').onclick = () => { cst.tab = 'drill'; cst.dr = null; cst.dmode = null; viewCards(); };
      $('#cmore').onclick = () => { p.newToday.extra = (p.newToday.extra || 0) + 10; save(); sess = null; ensureSess(p); refill(p); drawCards(); };
      if (sess && sess.counter > 0) askReview(2000);
      return;
    }
    const c = p.cards.find((x) => x.id === id);
    if (cst.cur !== id) { cst.cur = id; cst.step = 'q'; cst.pick = null; cst.hint = false; cst.mq = E.isWord(c) && !c.mastered && E.lrMode(c) === 'mcq' ? E.mcq(c, p.cards) : null; }
    const word = E.isWord(c); const review = !!c.mastered; const mode = review ? 'flip' : E.lrMode(c);
    const gl = E.GROUP_LABEL[E.group(c)];
    const lvl = grpBar(p) + '<div class="mut" style="text-align:center;margin-bottom:8px"><span class="chip on">' + esc(gl) + '</span> ' + (review ? 'Повторение выученного' : 'Уровень ' + (c.lv || 0) + ' из 5') + (word ? ' <button class="link favb" id="favb" aria-label="Избранное" aria-pressed="' + (c.fav ? 'true' : 'false') + '">' + (c.fav ? '★' : '☆') + '</button>' : '') + '</div>';
    const how = (t) => '<p class="mut" style="text-align:center;margin:0 0 10px;font-size:14px">' + t + '</p>';
    const mst = review ? '' : '<div style="text-align:center;margin-top:6px"><button class="link" id="mst">Выучил — больше не заучивать</button></div>';
    let h = '<div class="enter">' + lvl;
    if (mode === 'flip') {
      h += how(word ? 'Прочитай слово и пример, вспомни перевод. Потом нажми «Показать перевод» и честно оцени.' : 'Это шаблонная фраза (' + esc(gl) + '). Вспомни, как сказать по-английски, затем открой ответ.');
      if (word) h += '<div class="flash"><small>' + (POS[c.pos] || '') + (c.cef ? ' · ' + c.cef : '') + '</small><div class="term">' + esc(c.t) + '</div><div class="exm">' + hl(E.exOf(c)) + '</div></div>' + (cst.step === 'a' ? '<div class="flash back"><div><b>' + esc(c.ru) + '</b>' + trLine(c) + '</div></div>' : '');
      else h += '<div class="flash">' + esc(c.f) + '</div>' + (cst.step === 'a' ? '<div class="flash back">' + esc(c.b) + '</div>' : '');
      h += cst.step === 'a' ? '<p class="mut" style="text-align:center;margin:10px 0 0;font-size:13px">Снова — вернётся через 2 карточки · Трудно — через 5 · Хорошо — через 10 · Легко — через 20</p>' + rateRow() + mst : '<div style="margin-top:14px"><button class="btn p" id="show">Показать перевод</button></div>';
    } else if (mode === 'mcq') {
      const q = cst.mq; h += how('Выбери слово, которое подходит в пропуск.');
      h += '<div class="flash"><small>' + (cst.hint ? 'перевод: ' + esc(c.ru) : 'Выбери слово') + '</small><div class="exm" style="font-size:19px">' + esc(q.text) + '</div></div><div class="opts">' +
        q.opts.map((o, i) => '<button class="opt' + (cst.pick != null ? (i === q.answer ? ' ok' : i === cst.pick ? ' bad' : '') : '') + '" data-o="' + i + '"' + (cst.pick != null ? ' disabled' : '') + '>' + esc(o) + '</button>').join('') + '</div>';
      if (cst.pick == null && !cst.hint) h += '<div style="text-align:center;margin-top:8px"><button class="link" id="hint">Взять подсказку</button></div>';
      if (cst.pick != null) h += '<div class="flash back" style="font-size:17px"><div>' + hl(E.exOf(c)) + trLine(c) + '</div></div><div style="margin-top:14px"><button class="btn p" id="next">Дальше</button></div>' + (cst.pick === q.answer ? mst : '');
    } else {
      h += how('Составь своё предложение с этим словом — так оно запомнится надёжнее всего.');
      h += '<div class="flash"><small>Напиши своё предложение</small><div class="term">' + esc(c.t) + '</div><div class="mut">' + esc(c.ru) + '</div></div>';
      if (cst.step === 'q') h += '<textarea id="mys" style="margin-top:12px;min-height:90px" placeholder="Предложение со словом «' + esc(c.t) + '»" spellcheck="false" autocapitalize="sentences"></textarea><div style="margin-top:12px"><button class="btn p" id="chk">Проверить</button></div>';
      else {
        const r = cst.res; h += '<div class="card" style="margin-top:12px"><div class="mut">Твоё предложение:</div><div style="font-size:16px;margin:2px 0 10px">' + esc(cst.mine || '') + '</div><div style="font-weight:600;color:var(--' + (r.ok ? 'ok' : 'warn') + ')">' + (r.ok ? 'Хорошее предложение' : 'Можно лучше') + '</div>' + (r.tips.length ? '<ul class="mut" style="margin:6px 0 0;padding-left:18px">' + r.tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
          ltHtml(cst.mine || '', cst.lt) + '<div class="mut" style="margin-top:10px">Примеры в контексте:</div>' + E.exAll(c).concat(E.contexts(c, p.cards, 3)).map((x) => '<div class="exm" style="font-size:15px;margin-top:4px">' + hl(x) + '</div>').join('') + trLine(c) + '</div>' + rateRow() + mst;
      }
    }
    body.innerHTML = h + '</div>';
    $$('#gf button').forEach((b) => { b.onclick = () => { p.cgrp = b.dataset.g; sess = null; cst.cur = null; save(); ensureSess(p); refill(p); drawCards(); }; });
    const ht = $('#hint'); if (ht) ht.onclick = () => { cst.hint = true; drawLearn(); };
    const sh = $('#show'); if (sh) sh.onclick = () => { cst.step = 'a'; drawLearn(); };
    $$('button[data-q]').forEach((b) => { b.onclick = () => applyRate(p, c, +b.dataset.q); });
    $$('.opt').forEach((b) => { b.onclick = () => { cst.pick = +b.dataset.o; drawLearn(); }; });
    const nx = $('#next'); if (nx) nx.onclick = () => applyRate(p, c, cst.pick === cst.mq.answer ? 2 : 0);
    const ck = $('#chk'); if (ck) ck.onclick = () => {
      const s = $('#mys').value.trim(); if (!s) { toast('Напиши предложение'); return; }
      cst.res = E.checkSentence(c, s); cst.mine = s; cst.lt = cst.res.issues.length ? cst.res.issues.slice() : undefined; c.my = (c.my || []).concat([s]).slice(-3); save(); cst.step = 'a'; drawLearn();
      ltCheck(s).then((ms) => { if (cst.mine === s && cst.step === 'a') { const own = (cst.res.issues || []).filter((x) => !(ms || []).some((m) => m.offset < x.offset + x.length && x.offset < m.offset + m.length)); cst.lt = ms === null && !own.length ? null : (ms || []).concat(own); drawLearn(); } });
    };
    const fb = $('#favb'); if (fb) fb.onclick = () => { c.fav = !c.fav; if (!c.fav) delete c.fav; save(); fb.textContent = c.fav ? '★' : '☆'; fb.setAttribute('aria-pressed', c.fav ? 'true' : 'false'); toast(c.fav ? 'Добавлено в избранное' : 'Убрано из избранного'); };
    const m = $('#mst'); if (m) m.onclick = () => { if (!c.seen) takeNew(p); E.master(c, today()); sess.last = c.id; save(); cst.cur = null; toast('Выучено — повторю через 3 дня'); batchClosed(p, false); refill(p); drawCards(); };
  }
  const grpBar = (p) => '<div class="chips" id="gf" style="margin:0 -18px 12px">' + [['main', 'Основное'], ...E.GROUPS, ['all', 'Все']].map(([k, n]) => '<button data-g="' + k + '" class="' + (k === grpOf(p) ? 'on' : '') + '">' + esc(n) + '</button>').join('') + '</div>';
  // ---------- Закрепление: мини-задания ----------
  const MODES = [['mix', '🎲', 'Вперемешку', 'Все типы заданий подряд'], ['order', '🧩', 'Собрать предложение', 'Расставь блоки в правильном порядке'], ['pair', '🔗', 'Сопоставить перевод', 'Слова и переводы парами'], ['gap', '✏️', 'Вставить в предложение', 'Пропущенное слово в примере'], ['recall', '💬', 'Обратный перевод', 'С русского на английский']];
  function drawModes() {
    cst.only = null;
    document.body.classList.remove('drilling');
    $('#cbody').innerHTML = '<div class="enter"><h2 style="margin:4px 0 12px;font-size:20px">Как закрепим слова?</h2><div class="stack">' + MODES.map(([k, ic, n, d]) => '<button class="card mode" data-m="' + k + '"><span class="mic">' + ic + '</span><span><b>' + n + '</b><span class="mut">' + d + '</span></span></button>').join('') + '</div></div>';
    $$('.mode').forEach((b) => { b.onclick = () => { cst.dmode = b.dataset.m; cst.dr = null; drawDrill(); }; });
  }
  function startDrill(p) {
    const q = E.drillQueue(cst.only ? p.cards.filter((c) => cst.only.includes(c.id)) : p.cards, today(), 12, null, cst.dmode);
    cst.dr = { q, i: 0, bad: {}, ids: Array.from(new Set(q.map((x) => x.id))), done: false };
  }
  function drawDrill() {
    const p = P(); const body = $('#cbody'); if (!cst.dr && !cst.dmode) return drawModes(); if (!cst.dr) startDrill(p); const d = cst.dr;
    document.body.classList.remove('drilling');
    if (!d.q.length) { body.innerHTML = '<div class="card" style="text-align:center;padding:26px 16px"><div class="big">📚</div><div class="mut" style="margin:8px 0 16px">' + (cst.dmode === 'recall' ? 'Пока нет выученных слов для обратного перевода.' : 'Пока нечего закреплять: сначала пройди несколько карточек на вкладке «Учить».') + '</div><button class="btn p" id="gol">К карточкам</button></div>'; $('#gol').onclick = () => { cst.tab = 'learn'; viewCards(); }; return; }
    const it = d.q[d.i];
    if (!it) {
      if (!d.done) {
        d.done = true;
        if (d.q.some(item => item.type === 'recall')) window.Paid?.ev('drill_recall_done');
        const t0 = today(); d.ids.forEach((id) => { const c = p.cards.find((x) => x.id === id); if (!c) return; c.fs = c.fs || t0; c.ls = t0; c.lv = d.bad[id] ? Math.max(0, (c.lv || 0) - 1) : Math.min(5, (c.lv || 0) + 1);
          if (cst.dmode === 'rev' && !d.bad[id] && !c.mastered) E.master(c, t0); }); save(); askReview(2000); }
      const weak = d.ids.filter((id) => d.bad[id]).map((id) => p.cards.find((x) => x.id === id)).filter(Boolean);
      body.innerHTML = '<div class="card enter" style="text-align:center;padding:22px 16px"><div class="big">' + (weak.length ? '👍' : '🎉') + '</div><div style="font-weight:600;margin:6px 0">Верно с первого раза: ' + (d.ids.length - weak.length) + ' из ' + d.ids.length + '</div>' +
        (weak.length ? '<div class="mut" style="margin:6px 0 4px">Эти слова ещё стоит повторить:</div><div class="stack" style="text-align:left">' + weak.map((c) => '<div class="card" style="padding:10px 12px"><b>' + esc(c.t) + '</b> — ' + esc(c.ru) + '</div>').join('') + '</div>' : '<div class="mut">Уровень слов повышен.</div>') +
        '<div style="margin-top:16px"><button class="btn p" id="again">Ещё раунд</button></div><div style="margin-top:8px"><button class="btn" id="gmode">Другой режим</button></div><div style="margin-top:8px"><button class="btn" id="gol">К карточкам</button></div></div>';
      $('#again').onclick = () => { cst.dr = null; drawDrill(); }; $('#gmode').onclick = () => { cst.dr = null; cst.dmode = null; drawDrill(); }; $('#gol').onclick = () => { cst.tab = 'learn'; sess = null; viewCards(); };
      return;
    }
    document.body.classList.add('drilling');
    const c = p.cards.find((x) => x.id === it.id);
    const ent = it.shown ? '' : ' enter'; it.shown = true;
    const dtop = dtopH(d.i, d.q.length);
    const bindX = () => { $('#dr_x').onclick = () => { cst.tab = 'learn'; cst.dr = null; viewCards(); }; };
    if (it.type === 'pair') {
      if (!it.ps) { it.ps = E.pairSet(it.ids.map((id) => p.cards.find((x) => x.id === id)).filter(Boolean)); it.mt = {}; it.sel = null; }
      if (!it.ps) { d.i += 1; drawDrill(); return; }
      const ps = it.ps;
      const btn = (x, side) => '<button class="opt" data-s="' + side + '" data-id="' + esc(x.id) + '">' + esc(x.text).replace(/ (\S{1,3})$/, '\u00a0$1') + '</button>';
      body.innerHTML = '<div class="drill' + ent + '">' + dtop + dh('Сопоставь слова и переводы') + '<div class="pair">' + ps.left.map((l, i) => btn(l, 'l') + btn(ps.right[i], 'r')).join('') + '</div><div id="pnext" style="margin-top:12px;min-height:52px"></div></div>';
      bindX();
      // всё обновляется на месте, без перерисовки: ничего не прыгает
      const refresh = () => {
        $$('.pair .opt').forEach((b) => { const id = b.dataset.id, m = !!it.mt[id]; b.classList.toggle('ok', m); b.classList.toggle('sel', !m && b.dataset.s === 'l' && it.sel === id); b.disabled = m; });
        $('#pnext').innerHTML = Object.keys(it.mt).length === ps.left.length ? '<button class="btn p" id="dr_next">Дальше</button>' : '';
        const nx = $('#dr_next'); if (nx) nx.onclick = () => { d.i += 1; drawDrill(); };
      };
      $$('.pair .opt').forEach((b) => { b.onclick = () => {
        const id = b.dataset.id;
        if (b.dataset.s === 'l') { it.sel = it.sel === id ? null : id; refresh(); return; }
        if (!it.sel) { toast('Сначала выбери слово слева'); return; }
        if (it.sel === id) { it.mt[id] = 1; it.sel = null; refresh(); return; }
        d.bad[it.sel] = true; b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 450);
      }; });
      refresh();
      return;
    }
    if (it.type === 'order') {
      if (!it.o) { it.o = E.orderChunks(c); it.pl = []; it.ex = E.exOf(c); it.exr = E.exTr(c); }
      if (!it.o) { d.i += 1; drawDrill(); return; }
      const o = it.o, n = o.blocks.length, answered = it.res != null;
      const line = it.pl.map((i) => '<button class="opt' + (answered ? (it.res === 'ok' ? ' ok' : ' bad') : '') + '" data-r="' + i + '"' + (answered ? ' disabled' : '') + '>' + esc(o.blocks[i]) + '</button>').join('');
      const pool = o.blocks.map((b, i) => '<button class="opt" data-a="' + i + '"' + (it.pl.includes(i) || answered ? ' style="visibility:hidden" disabled' : '') + '>' + esc(b) + '</button>').join('');
      const hint = String(it.exr || '').replace(/\[\[|\]\]/g, '');
      body.innerHTML = '<div class="drill' + ent + '">' + dtop + dh('Собери предложение') + '<div class="flash" style="min-height:0;padding:16px 18px"><div style="font-size:16px;color:var(--mut)">' + esc(hint) + '</div></div>' +
        '<div class="blkline">' + (line || '<span class="mut">Нажимай на блоки по порядку</span>') + '</div><div class="blks">' + pool + '</div>' +
        (answered ? '<div class="flash back" style="min-height:0;padding:14px 16px;font-size:17px"><div>' + hl(it.ex) + '</div></div><div style="margin-top:10px"><button class="btn p" id="dr_next">Дальше</button></div>'
          : '<div style="margin-top:12px">' + (it.pl.length === n ? '<button class="btn p" id="dr_ok">Проверить</button>' : '') + (it.pl.length ? '<div style="text-align:center;margin-top:8px"><button class="link" id="dr_rs">Сбросить</button></div>' : '') + '</div>') + '</div>';
      bindX();
      $$('.blks .opt').forEach((b) => { b.onclick = () => { it.pl.push(+b.dataset.a); drawDrill(); }; });
      $$('.blkline .opt').forEach((b) => { b.onclick = () => { it.pl = it.pl.filter((x) => x !== +b.dataset.r); drawDrill(); }; });
      const rs = $('#dr_rs'); if (rs) rs.onclick = () => { it.pl = []; drawDrill(); };
      const ok = $('#dr_ok'); if (ok) ok.onclick = () => { it.res = it.pl.map((i) => o.blocks[i]).join(' ') === o.answer.join(' ') ? 'ok' : 'bad'; if (it.res === 'bad') { d.bad[c.id] = true; if (!it.retry) d.q.push({ id: c.id, type: 'order', retry: true }); } drawDrill(); };
      const nx = $('#dr_next'); if (nx) nx.onclick = () => { c.rv = (c.rv || 0) + 1; d.i += 1; drawDrill(); };
      return;
    }
    if (it.type === 'recall') {
      const feedback = { ok: '✓ Верно', near: 'Почти', bad: '✕ Неверно' };
      const color = it.h ? 'var(--warn)' : { ok: 'var(--ok)', near: 'var(--warn)', bad: '#dc2626' }[it.res];
      body.innerHTML = '<div class="drill' + ent + '">' + dtop + dh('Обратный перевод') +
        '<div class="flash"><div class="term">' + esc(it.res ? c.ru : E.recallPrompt(c.ru)) + '</div></div>' +
        '<form class="stack" id="dr_recall" style="margin-top:12px"><input id="dr_in" aria-label="Перевод на английский" placeholder="По-английски" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text"' +
        (it.res ? ' readonly style="border:2px solid ' + color + '"' : '') + '>' +
        (it.res ? '</form><div class="flash back enter" role="status"><div><strong style="font-size:22px">' + feedback[it.res] + '</strong>' +
          (it.h ? '<div class="mut">С подсказкой · на повторение</div>' : '') + '<div><b>' + esc(c.t) + '</b></div><div class="exm">' + hl(E.exOf(c)) + '</div></div></div><button class="btn p" id="dr_next">Дальше</button>' :
          '<div id="dr_clue" aria-live="polite" style="white-space:pre-wrap">' + esc(E.recallHint(c, it.h)) + '</div><button class="btn p">Проверить</button>' +
          '<div style="display:flex;justify-content:space-evenly"><button type="button" class="link" id="dr_hint"' + (it.h >= 2 ? ' disabled' : '') + '>Подсказка</button><button type="button" class="link" id="dr_forget">Не помню</button></div></form>') + '</div>';
      bindX();
      const input = $('#dr_in');
      if (it.res) {
        input.value = it.answer;
        $('#dr_recall').onsubmit = event => event.preventDefault();
        $('#dr_next').onclick = () => { c.rv = (c.rv || 0) + 1; d.i += 1; drawDrill(); };
      } else {
        const hintButton = $('#dr_hint');
        hintButton.onclick = () => {
          it.h = (it.h || 0) + 1;
          $('#dr_clue').textContent = E.recallHint(c, it.h);
          hintButton.disabled = it.h >= 2;
        };
        const finish = result => {
          it.answer = input.value;
          it.res = result;
          if (it.h || result === 'bad') d.bad[c.id] = true;
          drawDrill();
        };
        $('#dr_recall').onsubmit = event => {
          event.preventDefault();
          const answer = input.value.trim();
          if (!answer) { input.focus(); return; }
          finish(E.checkRecall(answer, c));
        };
        $('#dr_forget').onclick = () => finish('bad');
      }
      return;
    }
    if (!it.m) { if (it.type === 'gap') it.m = E.mcq(c, p.cards); else if (it.type === 'ru2en') it.m = E.choices(c, p.cards, 't'); else if (it.type === 'en2ru') it.m = E.choices(c, p.cards, 'ru'); }
    it.h = it.h || 0;
    const optsH = (m) => '<div class="opts">' + m.opts.map((o, i) => '<button class="opt' + (it.pick != null ? (i === m.answer ? ' ok' : i === it.pick ? ' bad' : '') : '') + '" data-o="' + i + '"' + (it.pick != null ? ' disabled' : '') + '>' + esc(o) + '</button>').join('') + '</div>';
    const maxH = it.type === 'type' ? 2 : it.type === 'gap' ? 1 : 0;
    const answered = it.type === 'type' ? it.res != null : it.pick != null;
    const tr = (it.h >= 1 || answered) && (it.type === 'gap' || it.type === 'type') ? '<small>перевод: ' + esc(c.ru) + '</small>' : '';
    const lab = esc(E.GROUP_LABEL[E.group(c)]);
    let card = '';
    if (it.type === 'gap') card = dh('Вставь слово в пропуск') + '<div class="flash">' + tr + '<div class="exm">' + (answered ? hl(E.exOf(c)) + trLine(c) : esc(it.m.text)) + '</div></div>' + optsH(it.m);
    else if (it.type === 'ru2en') card = dh('Как это по-английски?') + '<div class="flash"><small>' + lab + '</small><div class="term" style="font-size:24px">' + esc(c.ru) + '</div>' + (answered ? '<div class="exm" style="font-size:16px">' + hl(E.exOf(c)) + trLine(c) + '</div>' : '') + '</div>' + optsH(it.m);
    else if (it.type === 'en2ru') card = dh('Выбери перевод') + '<div class="flash"><small>' + lab + '</small><div class="term">' + esc(c.t) + '</div><div class="exm" style="font-size:16px">' + hl(E.exOf(c)) + (answered ? trLine(c) : '') + '</div></div>' + optsH(it.m);
    else card = dh('Впиши пропущенное слово') + '<div class="flash">' + tr + '<div class="exm">' + (answered ? hl(E.exOf(c)) + trLine(c) : esc(String(E.exOf(c)).replace(/\[\[[^\[\]]+\]\]/, '_____'))) + '</div>' + (!answered && it.h >= 2 ? '<div class="mut" style="letter-spacing:2px;margin-top:6px">' + esc(E.hintOf(c)) + '</div>' : '') + '</div>' +
      (it.res == null ? '<input id="dr_in" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="слово" style="margin-top:10px">'
        : '<input id="dr_in" readonly aria-label="Твой ответ" value="' + esc(it.answer || '') + '" style="margin-top:10px;border:2px solid ' + ({ ok: 'var(--ok)', near: 'var(--warn)', bad: '#dc2626' }[it.res]) + '"><div class="flash back enter" role="status"><div><strong style="font-size:22px">' + ({ ok: '✓ Верно', near: '✓ Почти — опечатка', bad: '✕ Неверно' }[it.res]) + '</strong>' + (it.res === 'ok' ? '' : '<div class="mut">Верный ответ</div>') + '<div><b>' + esc(E.form(c)) + '</b></div></div></div>');
    let act = '';
    if (answered) act = '<button class="btn p" id="dr_next">Дальше</button>';
    else {
      if (it.type === 'type') act += '<button class="btn p" id="dr_ok">Проверить</button>';
      if (it.h < maxH) act += '<div style="text-align:center;margin-top:8px"><button class="link" id="dr_hint">' + (it.type === 'type' && it.h === 1 ? 'Ещё подсказка: первая буква' : 'Взять подсказку') + '</button></div>';
    }
    body.innerHTML = '<div class="drill enter">' + dtopH(d.i, d.q.length) + card + '<div style="margin-top:10px">' + act + '</div></div>';
    const fin = (ok) => { if (!ok) { d.bad[c.id] = true; if (!it.retry) d.q.push({ id: c.id, type: it.type, retry: true }); } };
    $$('.opt').forEach((b) => { b.onclick = () => { it.pick = +b.dataset.o; fin(it.pick === it.m.answer); drawDrill(); }; });
    const ok = $('#dr_ok'); if (ok) { const go = () => { const v = $('#dr_in').value.trim(); if (!v) { toast('Впиши слово'); return; } it.answer = v; it.res = E.typeCheck(c, v); fin(it.res !== 'bad'); drawDrill(); }; ok.onclick = go; $('#dr_in').onkeydown = (e) => { if (e.key === 'Enter') go(); }; }
    const ht = $('#dr_hint'); if (ht) ht.onclick = () => { const v = $('#dr_in') ? $('#dr_in').value : ''; it.h += 1; drawDrill(); if (v && $('#dr_in')) $('#dr_in').value = v; };
    const nx = $('#dr_next'); if (nx) nx.onclick = () => { c.rv = (c.rv || 0) + 1; d.i += 1; drawDrill(); };
    $('#dr_x').onclick = () => { cst.tab = 'learn'; cst.dr = null; viewCards(); };
  }
  let deckF = 'all', deckQ = '', deckG = 'all';
  function drawDeck() {
    const p = P();
    $('#cbody').innerHTML = '<input id="dq" type="search" placeholder="Поиск по слову или переводу" value="' + esc(deckQ) + '" autocomplete="off"><div class="chips" id="df" style="margin:12px -18px 14px">' +
      [['all', 'Все'], ['work', 'В работе'], ['done', 'Выучено'], ['new', 'Новые'], ['fav', '★ Избранное']].map(([k, n]) => '<button data-f="' + k + '" class="' + (k === deckF ? 'on' : '') + '">' + n + '</button>').join('') + '</div><div class="chips" id="dgp" style="margin:-6px -18px 14px">' + [['all', 'Все группы'], ...E.GROUPS].map(([k, n]) => '<button data-g="' + k + '" class="' + (k === deckG ? 'on' : '') + '">' + esc(n) + '</button>').join('') + '</div><div id="dl"></div>';
    const draw = () => {
      const q = deckQ.toLowerCase();
      const list = p.cards.filter((c) => (deckF === 'all' || (deckF === 'done' && c.mastered) || (deckF === 'work' && c.seen && !c.mastered) || (deckF === 'new' && !c.seen) || (deckF === 'fav' && c.fav)) &&
        (deckG === 'all' || E.group(c) === deckG) && (!q || ((c.t || c.f || '') + ' ' + (c.ru || c.b || '')).toLowerCase().includes(q)));
      $('#dl').innerHTML = (list.length ? '<div class="list">' + list.slice(0, 80).map((c) => '<button class="rowi" data-c="' + esc(c.id) + '"><div class="grow"><b>' + (c.fav ? '★ ' : '') + esc(c.t || c.f) + '</b><div class="mut" style="margin-top:2px">' + esc(E.GROUP_LABEL[E.group(c)]) + ' · ' + esc(c.ru || String(c.b).slice(0, 60)) + '</div></div><span class="chip' + (c.mastered ? ' on' : '') + '">' + (c.mastered ? 'выучено' : c.seen ? 'ур. ' + (c.lv || 0) : 'новое') + '</span></button>').join('') + '</div>' : '<div class="mut" style="text-align:center">Ничего не найдено</div>') +
        (list.length > 80 ? '<p class="mut" style="text-align:center">Показаны первые 80 из ' + list.length + ' — уточни поиск</p>' : '');
      $$('[data-c]').forEach((b) => b.onclick = () => {
        const c = p.cards.find((x) => x.id === b.dataset.c);
        openSheet('<h2>' + esc(c.t || c.f) + '</h2>' + (E.isWord(c) ? '<p class="mut">' + (POS[c.pos] || '') + (c.cef ? ' · ' + c.cef : '') + ' · ' + esc(c.ru) + '</p><div class="card exm" style="font-size:16px">' + E.exAll(c).map(hl).join('<br>') + '</div>' : '<div class="card">' + esc(c.b) + '</div>') +
          (c.my && c.my.length ? '<h3>Мои предложения</h3><div class="stack">' + c.my.map((s) => '<div class="card" style="font-size:15px">' + esc(s) + '</div>').join('') + '</div>' : '') +
          '<div style="margin-top:16px"><button class="btn" id="dfav" style="margin-bottom:8px">' + (c.fav ? '★ Убрать из избранного' : '☆ В избранное') + '</button><button class="btn' + (c.mastered ? '' : ' p') + '" id="dm">' + (c.mastered ? 'Вернуть в заучивание' : 'Отметить выученной') + '</button></div>', () => {
          $('#dfav').onclick = () => { c.fav = !c.fav; if (!c.fav) delete c.fav; save(); closeSheet(); toast(c.fav ? 'Добавлено в избранное' : 'Убрано из избранного'); draw(); };
          $('#dm').onclick = () => { if (c.mastered) E.unmaster(c); else E.master(c, today()); sess = null; save(); closeSheet(); toast(c.mastered ? 'Выучено' : 'Снова в работе'); viewCards(); };
        });
      });
    };
    $('#dq').oninput = (e) => { deckQ = e.target.value; draw(); };
    $$('#dgp button').forEach((b) => b.onclick = () => { deckG = b.dataset.g; $$('#dgp button').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
    $$('#df button').forEach((b) => b.onclick = () => { deckF = b.dataset.f; $$('#df button').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
    draw();
  }

  // ---------- Ошибки ----------
  const aiRow = () => '<div class="list cta" style="margin-bottom:14px"><button class="rowi" data-ai="1"><div class="grow"><b>Загрузить отчёт ИИ</b><div class="mut" style="margin-top:2px">Вставь ответ проверяющего — баллы и ошибки сохранятся</div></div></button></div>';
  const fixBanner = (n) => '<div class="list cta" style="margin-bottom:14px"><a class="rowi" href="#fix"><div class="grow"><b>Исправь свои ошибки</b><div class="mut" style="margin-top:2px">' + n + ' фраз на сегодня</div></div>' + ico('chev', 'chev') + '</a></div>';
  const errDots = (e) => (E.errDrillable && !E.errDrillable(e)) ? '' : ' <span class="mut" style="letter-spacing:2px;color:var(--acc)">' + (e.done ? '✓' : '●'.repeat(e.n || 0) + '○'.repeat(3 - (e.n || 0))) + '</span>';
  // ---------- Исправь свои ошибки ----------
  let fixQ = null;
  function viewFix() {
    const p = P(); const t0 = today();
    if (!fixQ || fixQ.date !== t0 || fixQ.fresh) fixQ = { date: t0, ids: E.errDue(p.errors, t0).map((e) => e.id), ok: 0, bad: 0, step: 'q', res: null, total: 0 };
    if (!fixQ.total) fixQ.total = fixQ.ids.length;
    const e = fixQ.ids.length ? p.errors.find((x) => x.id === fixQ.ids[0]) : null;
    if (e && !e.ctx) { const c = E.findCtx(userTexts(p), e.snippet); if (c) { e.ctx = c; save(); } }
    let h = head('Исправь', fixQ.total ? 'Сделано ' + (fixQ.ok + fixQ.bad) + ' из ' + fixQ.total : '', back('#errors'));
    if (!e) {
      const next = p.errors.filter((x) => E.errDrillable(x) && x.due).map((x) => x.due).sort()[0];
      h += '<div class="card" style="text-align:center;padding:32px 16px"><div class="big">✓</div><div style="margin-top:6px">' + (fixQ.total ? 'Верно: ' + fixQ.ok + ' · ошибок: ' + fixQ.bad : 'На сегодня исправлять нечего') + '</div><div class="mut" style="margin-top:6px">' + (next ? 'Следующее повторение: ' + esc(fmtD(next)) : 'Загрузи оценку ИИ в письменной части — ошибки появятся здесь') + '</div></div>';
      paint(h); return;
    }
    const dots = e.done ? '✓ закрыта' : '●'.repeat(e.n || 0) + '○'.repeat(3 - (e.n || 0));
    h += '<div class="flash" style="min-height:0"><small><span class="chip">' + esc(e.tag) + '</span> <span style="letter-spacing:2px;color:var(--acc)">' + dots + '</span></small>' + (E.ctxParts(e) ? '<div class="mut">Исправь выделенную часть предложения</div><div class="term" style="font-size:19px;line-height:1.45;margin-top:8px;font-weight:600">' + esc(E.ctxParts(e).a) + '<mark class="gap">' + esc(E.ctxParts(e).bad) + '</mark>' + esc(E.ctxParts(e).b) + '</div>' : '<div class="mut">Перепиши без ошибки</div><div class="term" style="font-size:22px;margin-top:8px">«' + esc(e.snippet) + '»</div>') + '</div>';
    if (fixQ.step === 'q') h += '<input id="fx" style="margin-top:12px" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Правильный вариант"><div style="margin-top:12px"><button class="btn p" id="fchk">Проверить</button></div><div style="text-align:center"><button class="link" id="fskip">Не помню — показать ответ</button></div>';
    else h += '<div class="card" style="margin-top:12px"><div style="font-weight:600;color:var(--' + (fixQ.res.ok ? 'ok' : 'warn') + ')">' + (fixQ.res.ok ? (fixQ.res.r === 'closed' ? 'Верно — ошибка закрыта' : 'Верно') : 'Не совсем') + '</div><div style="margin-top:6px">Правильно: <b>' + esc(e.fix) + '</b></div>' + (E.ctxParts(e, true) ? '<div class="exm" style="font-size:16px">' + esc(E.ctxParts(e, true).a) + '<b>' + esc(E.ctxParts(e, true).bad) + '</b>' + esc(E.ctxParts(e, true).b) + '</div>' : '') + '<div style="margin-top:8px"><button class="link" id="fedit">Эталон неверный? Исправить запись</button></div>' + (fixQ.res.ok ? '<div class="mut" style="margin-top:6px">Следующий показ: ' + esc(fmtD(e.due)) + '</div>' : '<div class="mut" style="margin-top:6px">Вернётся в этой же серии</div>') + '</div><div style="margin-top:12px"><button class="btn p" id="fnext">Дальше</button></div>';
    paint(h, fixQ.step === 'q' && fixQ.ok + fixQ.bad === 0);
    const fin = (ok) => { const r = E.errRate(e, ok, t0); fixQ.res = { ok, r }; if (ok) fixQ.ok++; else fixQ.bad++; fixQ.step = 'a'; save(); viewFix(); };
    const c = $('#fchk'); if (c) c.onclick = () => { const v = $('#fx').value.trim(); if (!v) { toast('Напиши исправленный вариант'); return; } fin(E.errCheck(e, v)); };
    const fe = $('#fedit'); if (fe) fe.onclick = () => editErr(p, e, () => viewFix());
    const sk = $('#fskip'); if (sk) sk.onclick = () => fin(false);
    const fx = $('#fx'); if (fx) fx.onkeydown = (ev) => { if (ev.key === 'Enter') c.click(); };
    const nx = $('#fnext'); if (nx) nx.onclick = () => { const id = fixQ.ids.shift(); if (!fixQ.res.ok) fixQ.ids.push(id); fixQ.step = 'q'; fixQ.res = null; viewFix(); };
  }


  const userTexts = (p) => [].concat((p.writes || []).map((w) => w.text), (p.vwrites || []).map((w) => w.text), Object.keys(p.drafts || {}).map((k) => p.drafts[k]), p.cards.reduce((a, c) => a.concat(c.my || []), []));
  function editErr(p, e, done) {
    openSheet('<h2>Запись об ошибке</h2><div class="stack"><label>Предложение целиком</label><textarea id="eec" style="min-height:70px">' + esc(e.ctx || '') + '</textarea><label>Фрагмент с ошибкой</label><input id="ees" value="' + esc(e.snippet) + '"><label>Правильно (только этот фрагмент)</label><input id="eef" value="' + esc(e.fix || '') + '"><button class="btn p" id="eesv">Сохранить</button><button class="btn" id="eedl">Удалить запись</button></div>', () => {
      $('#eesv').onclick = () => { const sn = $('#ees').value.trim(); if (!sn) { toast('Укажи фрагмент'); return; } e.snippet = sn; e.fix = $('#eef').value.trim(); e.ctx = $('#eec').value.trim(); if (e.ctx && e.ctx.toLowerCase().indexOf(sn.toLowerCase()) < 0) { toast('Фрагмент должен входить в предложение'); return; } e.n = 0; e.done = false; save(); closeSheet(); toast('Сохранено'); (done || route)(); };
      $('#eedl').onclick = () => { p.errors = p.errors.filter((x) => x.id !== e.id); if (fixQ && fixQ.ids) fixQ.ids = fixQ.ids.filter((x) => x !== e.id); save(); closeSheet(); toast('Удалено'); route(); };
    });
  }
  function viewErrors() {
    const p = P(); const t0 = today(); const sev = E.errorSeverity(p.errors, t0);
    const top = Object.keys(sev).sort((a, b) => sev[b] - sev[a]).slice(0, 5);
    let h = head('Ошибки', p.errors.length ? 'Записей: ' + p.errors.length : 'Пока пусто', plusBtn('eplus', 'Добавить'));
    const dueN = E.errDue(p.errors, t0).length;
    h += aiRow();
    if (dueN) h += fixBanner(dueN);
    if (top.length) h += '<div class="chips" style="margin-bottom:14px">' + top.map((t) => '<span class="chip on" style="flex:none">' + esc(t) + ' · ' + p.errors.filter((e) => e.tag === t && e.date >= E.addDays(t0, -30)).length + '</span>').join('') + '</div>';
    if (p.errors.length) h += '<div class="list">' + p.errors.slice().reverse().slice(0, 100).map((e) => '<button class="rowi" data-e="' + esc(e.id) + '"><div class="grow"><div><span class="chip">' + esc(e.tag) + '</span> <span class="mut">' + esc(fmtD(e.date)) + '</span>' + errDots(e) + '</div><div style="margin-top:6px">' + esc(e.snippet) + (e.fix ? ' <span class="mut">→</span> <b>' + esc(e.fix) + '</b>' : '') + '</div>' + (e.ctx ? '<div class="mut" style="margin-top:4px;font-size:14px">' + esc(e.ctx) + '</div>' : '') + '</div></button>').join('') + '</div>';
    else h += '<div class="card mut" style="text-align:center;padding:28px">Записывай ошибки из тестов и проверок: самые частые попадут в задания.</div>';
    paint(h);
    $('#eplus').onclick = () => openSheet('<h2>Новая ошибка</h2><div class="stack"><select id="etag">' + TAGS.map((t) => '<option>' + t + '</option>').join('') + '</select><input id="esn" placeholder="Фрагмент с ошибкой" autocomplete="off"><input id="efx" placeholder="Правильно" autocomplete="off"><textarea id="ecx" placeholder="Всё предложение целиком (лучше с ним)" style="min-height:70px"></textarea><button class="btn p" id="eadd">Добавить</button></div>', () => {
      $('#eadd').onclick = () => { const s = $('#esn').value.trim(); if (!s) { toast('Укажи фрагмент'); return; } const ne = { id: uid(), date: t0, tag: $('#etag').value, snippet: s, fix: $('#efx').value.trim() }; const cx = $('#ecx').value.trim(); if (cx && cx.toLowerCase().indexOf(s.toLowerCase()) >= 0) ne.ctx = cx; E.errInit(ne, t0); p.errors.push(ne); delete p.days[t0]; save(); closeSheet(); toast('Записано'); route(); };
    });
    $$('[data-e]').forEach((b) => b.onclick = () => {
      const e = p.errors.find((x) => x.id === b.dataset.e);
      if (!e.ctx) { const c = E.findCtx(userTexts(p), e.snippet); if (c) e.ctx = c; }
      editErr(p, e);
    });
  }

  // ---------- Проверка ----------
  const RUBRIC = {
    t2: 'Task 2 (Writing). Criteria: Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Penalise: unanswered parts of the question, over-generalisation, unclear position, weak paragraphing, over-used linkers, memorised phrases/clichés, imprecise collocations, word-form errors, spelling, errors in simple and complex sentences, punctuation.',
    t1: 'Task 1 Academic (Writing). Criteria: Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Check: clear overview, accurate key features, no opinions, correct data language, 150+ words.',
    gt: 'Task 1 General Training letter (Writing). Criteria: Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Check: all bullet points covered, purpose clear, tone consistent and appropriate, 150+ words.',
    sp: 'Speaking (judging from a transcript only — say that Pronunciation cannot be judged from text). Criteria: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation.',
  };
  function buildPrompt(kind, q, text) {
    return 'You are a strict, experienced IELTS examiner. Use the public IELTS band descriptors for this task type. Be conservative: if unsure, choose the LOWER band. Do not inflate scores.\n\n' + RUBRIC[kind] +
      '\n\nQUESTION:\n' + q + '\n\nCANDIDATE ' + (kind === 'sp' ? 'TRANSCRIPT' : 'RESPONSE') + ' (' + text.trim().split(/\s+/).filter(Boolean).length + ' words):\n' + text +
      (kind === 't2' ? '\n\nFor Grammatical Range and Accuracy, also state which sentence types the candidate used (simple, compound, complex, passive, question, conditional), how many are error-free, and which structure to attempt next.' : '') + '\n\nReturn:\n1) A band RANGE for each of the 4 criteria (e.g. 6.0–6.5), one short comment each.\n2) An overall range.\n3) The 3 highest-impact fixes.\n4) A list of errors, ONE per line, in EXACTLY this format: CODE: <the complete original sentence containing the error, copied verbatim> || <wrong fragment, copied verbatim from that sentence> → <corrected fragment>. Codes: W-ART, W-WF, W-SVA, W-PUNCT, W-COLL, W-REP, W-TR, W-CC; for speaking S-FC, S-LR, S-GRA. Example: W-TR: Did you ever needed a break? || Did you ever needed → Have you ever needed.\n\nACCURACY RULES for every correction: (a) put the corrected fragment back into the full sentence and re-read it: the sentence must be fully correct, natural English with the SAME meaning; (b) check tense and aspect carefully: present perfect with ever/never/already/yet/just/since/for/so far, past simple only with finished-time markers, no future will after if/when/as soon as in time or conditional clauses, correct sequence of tenses; (c) check subject-verb agreement, articles, countable/uncountable nouns, prepositions, word forms and collocations; (d) include enough words in the fragment (e.g. the auxiliary verb) so the whole fix is visible; (e) if you are not 100% sure, SEARCH THE WEB (Cambridge Dictionary and Cambridge Grammar, Oxford Collocations Dictionary, British Council LearnEnglish) and follow them; never invent a rule; (f) if a sentence is acceptable, do not list it as an error.\nFinish with one JSON line: {"c1":x,"c2":x,"c3":x,"c4":x} using the LOWER end of each range.';
  }
  const KINDS = [['t2', 'Задание 2 (эссе)'], ['t1', 'Задание 1 (график)'], ['gt', 'Письмо'], ['sp', 'Говорение']];
  const back = (href) => '<a class="ib" href="' + href + '" aria-label="Назад">' + ico('left') + '</a>';
  const avgOf = (arr) => arr.reduce((a, b) => a + b, 0) / (arr.length || 1);

  // ----- таймер для страниц практики -----
  function timerRow(minutes, owner) {
    return '<div class="list" style="margin:14px 0"><button class="rowi" id="tmw" data-owner="' + owner + '"><span class="grow">Таймер</span><b id="tmt" data-owner="' + owner + '">' + (timer.end && timer.owner === owner ? '…' : minutes + ' мин') + '</b></button></div>';
  }
  function bindTimer(minutes, owner) {
    const b = $('#tmw'); if (!b) return;
    b.onclick = () => {
      if (timer.end && timer.owner === owner) { timer.end = 0; $('#tmt').textContent = minutes + ' мин'; return; }
      timer.end = Date.now() + minutes * 60000; timer.owner = owner; timer.idle = minutes + ' мин'; $('#tmt').textContent = p2(minutes) + ':00';
    };
  }

  // ----- графики Task 1 (SVG из данных) -----
  const COL = ['#0045fd', '#16a34a', '#d97706', '#db2777', '#0891b2'];
  function niceMax(v) { const s = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]; return s.find((x) => x >= v) || Math.ceil(v / 100) * 100; }
  const legend = (names) => '<div class="legend">' + names.map((n, i) => '<span><i style="background:' + COL[i % COL.length] + '"></i>' + esc(n) + '</span>').join('') + '</div>';
  function chartHtml(d) {
    const W = 340, H = 210, L = 40, R = 24, T = 12, B = 30; const iw = W - L - R, ih = H - T - B;
    if (d.kind === 'table') return '<div class="tbl"><table><tr>' + d.head.map((x) => '<th>' + esc(x) + '</th>').join('') + '</tr>' + d.rows.map((r) => '<tr>' + r.map((x) => '<td>' + esc(x) + '</td>').join('') + '</tr>').join('') + '</table></div>';
    // Процесс и карта (задания Task 1 из библиотеки): простая схема без координат
    if (d.kind === 'process') return '<ol class="w1steps">' + d.steps.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>';
    if (d.kind === 'map') return '<div class="grid2 w1map"><div><b>' + esc(d.beforeLabel || 'Before') + '</b><ul>' + d.before.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div><div><b>' + esc(d.afterLabel || 'Now') + '</b><ul>' + d.after.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div></div>';
    if (d.kind === 'pie') {
      const pie = (ch) => {
        let a0 = -Math.PI / 2; const tot = ch.parts.reduce((s, x) => s + x.v, 0); const cx = 80, cy = 80, r = 70;
        return '<div style="text-align:center"><svg viewBox="0 0 160 160" width="150" role="img" aria-label="' + esc(ch.label) + '">' + ch.parts.map((x, i) => {
          const a1 = a0 + 2 * Math.PI * x.v / tot; const large = a1 - a0 > Math.PI ? 1 : 0;
          const pth = '<path d="M' + cx + ' ' + cy + ' L' + (cx + r * Math.cos(a0)).toFixed(1) + ' ' + (cy + r * Math.sin(a0)).toFixed(1) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + (cx + r * Math.cos(a1)).toFixed(1) + ' ' + (cy + r * Math.sin(a1)).toFixed(1) + ' Z" fill="' + COL[i % COL.length] + '" stroke="var(--s)" stroke-width="2"/>';
          const am = (a0 + a1) / 2; a0 = a1;
          return pth + '<text x="' + (cx + r * 0.62 * Math.cos(am)).toFixed(1) + '" y="' + (cy + r * 0.62 * Math.sin(am) + 4).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">' + x.v + '</text>';
        }).join('') + '</svg><div class="mut"><b>' + esc(ch.label) + '</b></div></div>';
      };
      return '<div style="display:flex;gap:6px;justify-content:center">' + d.charts.map(pie).join('') + '</div>' + legend(d.charts[0].parts.map((x) => x.n));
    }
    const all = d.series.reduce((a, s) => a.concat(s.v), []); const mx = niceMax(Math.max.apply(null, all));
    const y = (v) => T + ih - ih * v / mx;
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = mx * i / 4; g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" opacity=".12"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">' + Math.round(v) + '</text>'; }
    let body = '';
    if (d.kind === 'line') {
      const xs = d.x.map((_, i) => L + iw * (d.x.length === 1 ? 0.5 : i / (d.x.length - 1)));
      body = d.series.map((s, k) => '<polyline fill="none" stroke="' + COL[k % COL.length] + '" stroke-width="2.4" stroke-linejoin="round" points="' + s.v.map((v, i) => xs[i].toFixed(1) + ',' + y(v).toFixed(1)).join(' ') + '"/>' + s.v.map((v, i) => '<circle cx="' + xs[i].toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3" fill="' + COL[k % COL.length] + '"/>').join('')).join('') +
        d.x.map((lb, i) => '<text x="' + xs[i].toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10" fill="currentColor" opacity=".7">' + esc(lb) + '</text>').join('');
    } else {
      const gw = iw / d.cats.length, bw = Math.min(26, (gw - 10) / d.series.length);
      body = d.cats.map((c, i) => d.series.map((s, k) => { const x = L + gw * i + (gw - bw * d.series.length) / 2 + bw * k; return '<rect x="' + x.toFixed(1) + '" y="' + y(s.v[i]).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + (T + ih - y(s.v[i])).toFixed(1) + '" rx="2" fill="' + COL[k % COL.length] + '"/>'; }).join('') +
        '<text x="' + (L + gw * i + gw / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10" fill="currentColor" opacity=".7">' + esc(c) + '</text>').join('');
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + esc(d.title) + '" style="color:var(--fg)">' + g + body + '</svg>' + legend(d.series.map((s) => s.name));
  }

  const dataText = (d) => d.kind === 'process' ? d.steps.join(' → ') : d.kind === 'map' ? 'before: ' + d.before.join('; ') + ' | now: ' + d.after.join('; ') : d.kind === 'table' ? d.head.join(' | ') + '; ' + d.rows.map((r) => r.join(' | ')).join('; ') : d.kind === 'pie' ? d.charts.map((c) => c.label + ': ' + c.parts.map((x) => x.n + ' ' + x.v).join(', ')).join('; ') : (d.x || d.cats).join(', ') + ' → ' + d.series.map((x) => x.name + ': ' + x.v.join(', ')).join('; ');
  // ----- Writing -----
  let wGroup = 't2', fKind = 't2';
  const WNAME = { t2: 'Задание 2', t1: 'Задание 1', gt: 'Письмо', free: 'Своя тема' };
  function viewWriting() {
    const p = P(); const W = WRITING;
    const doneIds = new Set(p.writes.map((w) => w.id));
    const NEW = window.Paid && Paid.enabled && window.Library; if (NEW) Library.css();
    let h = (NEW ? '<div class="lb-sec lb-sec-W">' : '') + head(NEW ? 'Письмо' : 'Письменная часть', 'Задания в формате IELTS', (window.Paid && Paid.enabled ? '<button id="writingPremium" class="writing-premium" hidden style="display:none" aria-label="Мои разборы и Premium"></button>' : '') + '<button class="btn sm" id="wimp">Оценка ИИ</button>') + (NEW ? '</div>' : '') + (window.Paid ? Paid.banner('writing') : '') + '' + seg('wg', [['t2', 'Эссе'], ['t1', 'График'], ['gt', 'Письма'], ['free', 'Своё']], wGroup) + '<div id="wl" style="margin-top:16px"></div>';
    if (window.Paid && Paid.enabled) h += '<button class="btn" id="reviewHistory" style="width:100%;margin-top:16px">Мои разборы</button>';
    if (p.subs.length) h += '<h3>Оценки</h3><div class="list">' + p.subs.slice().reverse().slice(0, 15).map((s) => '<div class="rowi"><div class="grow"><b>' + esc((KINDS.find((k) => k[0] === s.kind) || [0, s.kind])[1]) + '</b> <span class="mut">· ' + esc(fmtD(s.date)) + (s.note ? ' · ' + esc(s.note) : '') + '</span></div><b>' + esc(s.avg) + '</b></div>').join('') + '</div>';
    paint(h); if (window.Paid) { Paid.bindBanner(); Paid.bindWritingPremium(); Paid.seenWriting(); }
    if ($('#reviewHistory')) $('#reviewHistory').onclick = Paid.reviewHistory;
    $('#wimp').onclick = () => importSheet(p, wGroup === 't1' ? 't1' : wGroup === 'gt' ? 'gt' : 't2', '');
    const row = (t, title, sub) => '<a class="rowi" href="#write/' + t.id + '"><div class="grow"><b>' + esc(title) + '</b><div class="mut" style="margin-top:2px">' + esc(sub) + '</div></div>' + (doneIds.has(t.id) ? '<span class="chip on">✓</span>' : ico('chev', 'chev')) + '</a>';
    const KT1 = { table: 'таблица', pie: 'круговая', bar: 'столбцы', line: 'график', process: 'процесс', map: 'карта' };
    // В конце сетки — вход в задания с образцами ответов (библиотека письма)
    const guide = '<a class="wg-guide" href="#t2"><span class="gi">✦</span><span class="gt"><b>Как писать эссе на 8+</b><span>план за 5 минут, структура абзацев и чек-лист перед сдачей</span></span><span class="gg">Открыть гайд ›</span></a>';
    const cards = (list, task, title, sub, mins, icon) => '<div class="lb-grid">' + list.map((t, i) => Library.wCard({ id: t.id, n: i + 1, task: typeof task === 'function' ? task(t) : task, title: title(t), sub: sub(t), minutes: mins, done: doneIds.has(t.id), icon })).join('') + '</div><div id="wcat"></div>' + (task === 'Task 2' ? guide : '');
    const draw = () => {
      let html;
      if (NEW && wGroup === 't2') html = cards(W.task2, 'Task 2', (t) => t.topic, (t) => W.types[t.type] || '', 40);
      else if (NEW && wGroup === 't1') html = cards(W.task1, 'Task 1', (t) => t.title, (t) => KT1[t.kind] || '', 20);
      else if (NEW && wGroup === 'gt') {
        // Письма: кому пишем — заголовок, ситуация — подпись, тон — метка; иконка конверта
                const to = (t) => { const m = /letter to ((?:an? |the |your )?[^.]+?)\./i.exec(t.q); return m ? 'To ' + m[1] : 'Letter'; };
        const sit = (t) => t.q.split('.')[0];
        html = cards(W.gt, (t) => t.tone, to, sit, 20, 'mail');
      }
      else if (wGroup === 't2') html = '<div class="list">' + W.task2.map((t) => row(t, t.topic + ' · ' + W.types[t.type], t.q.slice(0, 90) + '…')).join('') + '</div>';
      else if (wGroup === 't1') html = '<div class="list">' + W.task1.map((t) => row(t, t.title, t.kind === 'table' ? 'таблица' : t.kind === 'pie' ? 'круговые диаграммы' : t.kind === 'bar' ? 'столбчатая диаграмма' : 'линейный график')).join('') + '</div>';
      else if (wGroup === 'gt') html = '<div class="list">' + W.gt.map((t) => row(t, t.tone + ' letter', t.q.slice(0, 90) + '…')).join('') + '</div>';
      else html = '<div class="card"><p style="margin:0 0 12px" class="mut">Свой вопрос или тема (из учебника, пробного теста, запись речи в тексте): получишь анализ текста и промпт для ИИ-проверки.</p><a class="btn p" href="#write/free" style="display:grid;place-items:center;text-decoration:none">Открыть редактор</a></div>';
      $('#wl').innerHTML = html;
      const lib = { t2: 'Task 2', t1: 'Task 1', gt: 'GT Letter' }[wGroup];
      if (NEW && lib && window.Library && Library.fillW) Library.fillW($('#wcat'), lib);
    };
    bindSeg('wg', (v) => { wGroup = v; draw(); });
    draw();
  }
  function scoreSheet(p, kind, ref) {
    openSheet('<h2>Оценка</h2>' + seg('sk', KINDS, kind) + '<label>Четыре критерия</label><div class="grid4">' + [1, 2, 3, 4].map((i) => '<input id="sc' + i + '" type="number" inputmode="decimal" step="0.5" min="1" max="9">').join('') + '</div><label>Заметка</label><input id="snote" autocomplete="off"><div style="margin-top:16px"><button class="btn p" id="ssave">Сохранить</button></div>', () => {
      bindSeg('sk');
      $('#ssave').onclick = () => {
        const sc = [1, 2, 3, 4].map((i) => num($('#sc' + i).value, NaN)); if (sc.some(isNaN)) { toast('Заполни 4 оценки'); return; }
        p.subs.push({ id: uid(), date: today(), kind: segVal('sk'), sc, avg: E.overall(sc[0], sc[1], sc[2], sc[3]), note: $('#snote').value.trim(), ref: ref || '' }); save(); closeSheet(); toast('Сохранено'); route();
      };
    });
  }
  const guessKind = (t) => (/task\s*1|graph|chart|overview/i.test(t) && !/task\s*2/i.test(t) ? 't1' : /task\s*2|essay/i.test(t) ? 't2' : /letter|salutation|dear /i.test(t) ? 'gt' : '');
  function importSheet(p, kind0, ref) {
    openSheet('<h2>Оценка от ИИ</h2><p class="mut" style="margin-top:-6px">Вставь весь ответ ИИ целиком — оценки, ошибки и сочетания слов разберутся сами.</p><textarea id="ai" style="min-height:150px" placeholder="Вставь ответ ИИ"></textarea><div style="margin-top:12px"><button class="btn p" id="aip">Разобрать</button></div><div id="aiout"></div><div style="text-align:center;margin-top:6px"><button class="link" id="aiman">Ввести оценки вручную</button></div>', () => {
      $('#aiman').onclick = () => scoreSheet(p, kind0, ref);
      $('#aip').onclick = () => {
        const text0 = $('#ai').value; const r = E.parseFeedback(text0);
        if (!r.scores && !r.errors.length) { toast('Не нашёл оценок и ошибок — вставь ответ целиком'); return; }
        const sc = r.scores || ['', '', '', ''];
        const tags = {}; r.errors.forEach((e) => { tags[e.tag] = (tags[e.tag] || 0) + 1; });
        const known = new Set(p.errors.map((e) => e.tag + '|' + e.snippet.toLowerCase()));
        const fresh = r.errors.filter((e) => !known.has(e.tag + '|' + e.snippet.toLowerCase()));
        $('#aiout').innerHTML = '<div class="enter"><h3>Нашёл</h3>' + seg('aik', KINDS, r.kind || guessKind(text0) || kind0) + '<label>Четыре критерия' + (r.overallRange ? ' · ИИ: ' + esc(r.overallRange) : '') + '</label><div class="grid4">' + sc.map((v, i) => '<input id="as' + (i + 1) + '" type="number" inputmode="decimal" step="0.5" min="1" max="9" value="' + v + '">').join('') + '</div>' +
          '<div class="chips" style="margin:14px -18px 0">' + Object.keys(tags).map((t) => '<span class="chip on" style="flex:none">' + esc(t) + ' ×' + tags[t] + '</span>').join('') + '</div>' +
          '<label style="display:flex;gap:10px;align-items:center;margin:14px 0 0"><input type="checkbox" id="aie" checked style="width:20px;height:20px"> Записать ошибки в журнал: ' + fresh.length + (r.errors.length - fresh.length ? ' (ещё ' + (r.errors.length - fresh.length) + ' уже есть)' : '') + '</label>' +
          (r.collocations.length ? '<label style="display:flex;gap:10px;align-items:center;margin:10px 0 0"><input type="checkbox" id="aic" checked style="width:20px;height:20px"> Сохранить сочетания слов: ' + r.collocations.length + '</label>' : '') +
          '<div style="margin-top:16px"><button class="btn p" id="ais">Сохранить</button></div></div>';
        bindSeg('aik');
        $('#ais').onclick = () => {
          const v = [1, 2, 3, 4].map((i) => num($('#as' + i).value, NaN));
          if (v.some(isNaN)) { toast('Укажи 4 оценки'); return; }
          const avg = E.overall(v[0], v[1], v[2], v[3]);
          p.subs.push({ id: uid(), date: today(), kind: segVal('aik'), sc: v, avg, note: r.overallRange ? 'ИИ ' + r.overallRange : '', ref: ref || '', src: 'ai', fixes: r.fixes, rewrite: r.rewrite, colls: r.collocations });
          let n = 0;
          if ($('#aie') && $('#aie').checked) { fresh.forEach((e) => { const ne = { id: uid(), date: today(), tag: e.tag, snippet: e.snippet, fix: e.fix, ctx: e.ctx || E.findCtx(userTexts(p), e.snippet) || undefined, src: 'ai', ref: ref || '' }; E.errInit(ne, today()); p.errors.push(ne); n++; }); delete p.days[today()]; }
          if ($('#aic') && $('#aic').checked) { p.colls = p.colls || []; r.collocations.forEach((c) => { if (!p.colls.some((x) => x.t.toLowerCase() === c.toLowerCase())) p.colls.push({ t: c, date: today() }); }); }
          save(); closeSheet(); toast('Оценка ' + avg + ' · ошибок записано: ' + n); route();
        };
      };
    });
  }
  function copyText(t) {
    const ok = () => toast('Промпт скопирован');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, legacy);
    else legacy();
    function legacy() { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; ta.select(); try { if (document.execCommand('copy')) ok(); else toast('Не удалось скопировать'); } catch (e) { toast('Не удалось скопировать'); } ta.remove(); }
  }
  function viewWrite(id) {
    const p = P(); const W = WRITING; let task = null, kind = 't2', title = '';
    if (id === 'free') { kind = fKind; title = 'Своя тема'; task = { id: 'free', q: '' }; }
    else if ((task = W.task2.find((t) => t.id === id))) { kind = 't2'; title = 'Задание 2 · ' + task.topic; }
    else if ((task = W.task1.find((t) => t.id === id))) { kind = 't1'; title = 'Задание 1'; }
    else if ((task = W.gt.find((t) => t.id === id))) { kind = 'gt'; title = 'Письмо · ' + task.tone; }
    else { location.hash = '#writing'; return; }
    const mins = kind === 't2' || kind === 'sp' ? 40 : 20;
    let h = head(title, id === 'free' ? '' : (kind === 't2' ? esc(W.types[task.type]) : kind === 't1' ? 'минимум 150 слов · 20 минут' : 'минимум 150 слов · 20 минут'), back('#writing'));
    if (id === 'free') h += seg('fk', KINDS, kind) + '<label>Задание</label><textarea id="wq" style="min-height:70px" placeholder="Вставь вопрос или тему"></textarea>';
    else {
      h += '<div class="card"><p style="margin:0">' + esc(task.q || task.title) + '</p>' + (kind === 't1' ? '<div style="margin-top:12px">' + chartHtml(task) + '<p class="mut" style="margin:8px 0 0">Данные вымышленные, составлены для тренировки.</p></div>' : '') + '</div>';
      const plan = kind === 't2' ? W.skeleton[task.type].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul><div class="mut" style="margin-top:8px">Идеи: ' + task.ideas.map(esc).join(' · ') + '</div>' :
        kind === 't1' ? '<li>Intro: перефразируй заголовок графика</li><li>Общий вывод (overview): 2 главных тренда/различия, без цифр</li><li>Details 1 и 2: сгруппируй данные и сравни</li><li>Не пиши мнение и причины, которых нет в данных</li></ul>' :
          '<li>Обращение и цель письма в первом абзаце</li><li>Раскрой все три пункта задания</li><li>Тон: ' + esc(task.tone) + ' — выдерживай до конца</li><li>Завершение и подпись по стилю</li></ul>';
      h += '<div class="list" style="margin-top:12px"><div class="task" id="wplan" style="grid-template-columns:1fr"><div><button class="tbody" aria-expanded="false"><div class="ttl"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>План и подсказки</div></button><div class="more"><div><ul class="mut" style="margin:8px 0 0;padding-left:18px">' + plan + '</div></div></div></div></div>';
      // Задания из библиотеки: образец ответа, словарь и типичные ошибки (раскрываются по нажатию)
      if (task.model) h += '<div class="list" style="margin-top:10px"><div class="task" id="wmodel" style="grid-template-columns:1fr"><div><button class="tbody" aria-expanded="false"><div class="ttl"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>Образец ответа · Band ' + esc(String(task.model_band || 7.5)) + '</div><div class="mut" style="padding-left:26px">Лучше открыть после своей попытки</div></button><div class="more"><div style="margin:8px 0">' + task.model.map((x) => '<p>' + esc(x) + '</p>').join('') + '</div>' +
        (task.vocab && task.vocab.length ? '<h3>Полезная лексика</h3><div class="tbl"><table>' + task.vocab.map((v) => '<tr><td><b>' + esc(v[0]) + '</b></td><td class="mut">' + esc(v[1]) + '</td></tr>').join('') + '</table></div>' : '') +
        (task.tips && task.tips.length ? '<h3>Типичные ошибки</h3><ul class="mut">' + task.tips.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</div></div></div></div>';
    }
    h += timerRow(mins, 'w' + id) + '<textarea id="wt" style="min-height:260px" spellcheck="false" autocapitalize="sentences" placeholder="Пиши здесь. Черновик сохраняется сам.">' + esc(p.drafts[id] || '') + '</textarea>' +
      '<div class="sum" style="margin:8px 0 14px"><span id="wc"></span><span id="wp"></span></div><button class="btn p" id="wchk">Проверить текст</button>';
    paint(h);
    bindSeg('fk', (v) => { fKind = v; });
    bindTimer(mins, 'w' + id);
    ['#wplan', '#wmodel'].forEach((sel) => { const el = $(sel); if (!el) return; const b = el.querySelector('.tbody');
      b.onclick = () => { el.classList.toggle('open'); b.setAttribute('aria-expanded', el.classList.contains('open')); }; });
    const cnt = () => { const a = E.analyseText($('#wt').value, id === 'free' ? segVal('fk') : kind); $('#wc').textContent = a.words + ' слов · цель ' + a.minWords + '+'; $('#wc').style.color = a.words && a.short ? 'var(--warn)' : ''; $('#wp').textContent = a.paras + ' абз.'; };
    const bk = 'ielts_wd_' + (user ? user.id : 'anon') + '_' + id; try { const b0 = JSON.parse(localStorage.getItem(bk) || 'null'); if (b0 && b0.t && b0.ts > ((p.dts || {})[id] || 0) && b0.t !== $('#wt').value) $('#wt').value = b0.t; } catch (e) { /* ignore */ }
    let dt = null; $('#wt').oninput = () => { cnt(); clearTimeout(dt); const dv = $('#wt').value; try { localStorage.setItem(bk, JSON.stringify({ t: dv, ts: Date.now() })); } catch (e) { /* ignore */ } dt = setTimeout(() => { p.drafts[id] = dv; (p.dts = p.dts || {})[id] = Date.now(); save(); }, 800); };
    cnt();
    $('#wchk').onclick = () => {
      const text = $('#wt').value; if (!text.trim()) { toast('Сначала напиши текст'); return; }
      p.drafts[id] = text; (p.dts = p.dts || {})[id] = Date.now(); save();
      const k = id === 'free' ? segVal('fk') : kind; const q = id === 'free' ? $('#wq').value : ((task.q || task.title) + (kind === 't1' ? '\nDATA (' + task.kind + '): ' + dataText(task) : '')); const a = E.analyseText(text, k);
      const row = (ok, t) => '<div class="rowi" style="padding:10px 0"><span style="color:var(--' + (ok ? 'ok' : 'warn') + ')">' + (ok ? '✓' : '!') + '</span><span class="grow">' + t + '</span></div>';
      openSheet('<h2>Анализ текста</h2>' + (window.Paid && Paid.enabled ? Paid.button() : '') + '<div class="list" style="padding:0 16px">' +
        row(!a.short, a.words + ' слов (минимум ' + a.minWords + ')') + row(a.paras >= (k === 't2' ? 4 : 3), a.paras + ' абзац(а)' + (k === 't2' ? ' — нужно 4–5' : '')) +
        row(a.avgLen >= 14 && a.avgLen <= 28, 'Средняя длина предложения: ' + a.avgLen + ' слов') + row(a.linkers.length >= 4, 'Связки: ' + (a.linkers.length ? a.linkers.slice(0, 8).join(', ') : 'нет') + ' (' + a.linkers.length + ')') +
        row(!a.repeats.length, a.repeats.length ? 'Повторы: ' + a.repeats.map((r) => r[0] + ' ×' + r[1]).join(', ') : 'Сильных повторов нет') +
        (k === 't2' ? row(a.hasConclusion, a.hasConclusion ? 'Есть вывод' : 'Нет явного вывода (in conclusion…)') : k === 't1' ? row(a.hasOverview, a.hasOverview ? 'Есть общий вывод (overview)' : 'Нет общего вывода (начни с Overall, …)') : '') + '</div>' + (k === 't2' ? typesHtml(text) : '') +
        '<h3>Ошибки и сочетания слов</h3><div id="ltb">' + ltHtml(text, undefined) + '</div><p class="mut">Это проверка формы, не оценка балла.</p>'+(window.Paid && !Paid.enabled ? Paid.button() : '')+(window.Paid&&Paid.enabled?'<div class="stack"><button class="btn" id="wsv">Сохранить попытку</button></div><p class="wsmall"><button class="link" id="wcp">Скопировать промпт для своего ИИ</button> · <button class="link" id="wsc">Вставить ответ ИИ</button></p>':'<div class="stack"><button class="btn p" id="wcp">Скопировать промпт для ИИ</button><button class="btn" id="wsv">Сохранить попытку</button><button class="btn" id="wsc">Вставить ответ ИИ</button></div>'), () => {
        ltCheck(text).then((ms) => { const b = $('#ltb'); if (b) b.innerHTML = ltHtml(text, ms); });
        $('#wcp').onclick = () => { copyText(buildPrompt(k, q, text)); };
        if (window.Paid) Paid.bind({ kind: k, question: q, text, wid: id });
        $('#wsv').onclick = () => { window.Usage?.done(id); p.writes.push({ id, date: today(), words: a.words, text: text.slice(0, 6000) }); save(); closeSheet(); toast('Попытка сохранена'); askReview(2500); };
        $('#wsc').onclick = () => importSheet(p, k, id);
      });
    };
  }

  // ----- Reading -----
  const RS = { id: null, ans: {}, done: false };
  const RTAG = { mh: 'R-MH', mi: 'R-MI', tfng: 'R-TFNG', mcq: 'R-MCQ', sc: 'R-COMP' };
  const readingWeek = 7 * 86400000;
  let previewPremium = false, readingRefresh;
  function releaseTime(index) {
    return Date.parse('2026-11-30T00:00:00+03:00') + index * readingWeek;
  }
  function readingUnlocked(index) {
    return Paid.enabled && (previewPremium || Paid.readingPremium() || Date.now() >= releaseTime(index));
  }
  function viewListeningPreview() {
    const plans = [
      ['Premium', 'Вся библиотека', 'Все готовые тесты и новые выпуски на время действия Premium.'],
      ['Пакет на выбор', '3 теста', 'Любые три готовых теста с вопросами, транскриптами и объяснениями ответов.'],
      ['Один тест', 'Разово', 'Одна выбранная запись с заданиями и разбором сложных фрагментов.']
    ];
    const titles = ['Спортцентр · музей · проект · зелёные крыши', 'Прокат велосипедов · ферма-парк · сон · пчёлы', 'Общежитие · сад · роман · коралловые рифы'];
    paint(head('Аудирование', 'Формат IELTS · 4 части · 40 вопросов') +
      '<h3>Бесплатные тесты</h3><div class="list">' + titles.map((title,i) => '<div class="rowi"><div><b>' + ['Booking by Phone', 'Bikes, Bees and Sleep', 'From Halls to Reefs'][i] + '</b><div class="mut">' + title + '</div></div></div>').join('') + '</div>' +
      '<button class="pd-ban" id="audioOffer" style="margin-top:16px"><b>Новые выпуски аудиотеки</b><span class="s">Каждую неделю один тест пополняет бесплатную коллекцию. С Premium доступны все выпуски.</span><span class="go">›</span></button>' +
      '<h3>Следующая подборка · превью</h3><div class="list">' +
      [['A place to stay','Аренда жилья','Бесплатный выпуск'],['City in motion','Городской транспорт','Premium'],['On campus','Учёба в кампусе','Premium']].map(([title,topic,access]) => '<div class="rowi"><div class="grow"><b>' + title + '</b><div class="mut">' + topic + '</div></div><span class="pd-hp">' + access + '</span></div>').join('') + '</div>' +
      '<h3>Отдельные части</h3><div class="list">' + ['Бытовой разговор','Монолог','Обсуждение','Лекция'].map((title,i) => '<div class="rowi"><b>Part ' + (i+1) + ' · ' + title + '</b></div>').join('') + '</div>');
    $('#audioOffer').onclick = () => openSheet('<h2>Доступ к аудиотеке</h2><p class="mut">Превью тарифов · заранее подготовленные записи</p>' +
      plans.map(([title,amount,detail],i) => '<section class="pd-card" style="padding:16px;margin-top:10px"><div class="pd-head"><b>' + title + '</b><span class="pd-hp">' + amount + '</span></div><p class="mut" style="margin-bottom:0">' + detail + '</p></section>').join(''));
  }
  function qInput(g, it, ans, done) {
    let inp = '';
    if (g.type === 'tfng' || g.type === 'ynng') inp = '<div class="seg" style="margin-top:8px">' + (g.type === 'ynng' ? ['Y', 'N', 'NG'] : ['T', 'F', 'NG']).map((v) => '<button type="button" data-q="' + it.n + '" data-v="' + v + '" class="' + (ans[it.n] === v ? 'on' : '') + '"' + (done ? ' disabled' : '') + '>' + ({ T: 'True', F: 'False', Y: 'Yes', N: 'No', NG: 'Not given' }[v]) + '</button>').join('') + '</div>';
    else if (g.type === 'mh' || g.type === 'mi' || g.type === 'mf') inp = '<select data-q="' + it.n + '" style="margin-top:8px"' + (done ? ' disabled' : '') + '><option value="">—</option>' + g.options.map((o) => '<option value="' + esc(o[0]) + '"' + (ans[it.n] === o[0] ? ' selected' : '') + '>' + esc(o[0]) + '</option>').join('') + '</select>';
    else if (g.type === 'mcq') inp = '<div class="opts" style="margin-top:8px">' + it.opts.map((o) => '<button type="button" class="opt' + (ans[it.n] === o[0] ? ' sel' : '') + '" data-q="' + it.n + '" data-v="' + o[0] + '"' + (done ? ' disabled' : '') + '>' + esc(o) + '</button>').join('') + '</div>';
    else inp = '<input data-q="' + it.n + '" style="margin-top:8px" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(ans[it.n] || '') + '"' + (done ? ' disabled' : '') + '>';
    return inp;
  }
  /* Пропуски прямо в тексте, как в компьютерном IELTS. Первая строка — заголовок, строки без маркера — подзаголовки. */
  const gapW = (v) => Math.min(20, Math.max(8, String(v || '').length * 1.12 + 1.5)).toFixed(1) + 'ch'; // поле растёт вместе с ответом
  document.addEventListener('input', (e) => { if (e.target.classList && e.target.classList.contains('gapin')) { e.target.style.width = gapW(e.target.value); e.target.classList.toggle('f', !!e.target.value); } });
  function gapText(g, ans, done, ok) {
    const by = {}; E.groupItems(g).forEach((it) => { by[it.n] = it; });
    // Номер стоит на линии пропуска, ответ встаёт на его место. После сдачи номер уходит перед ответом: по нему ищут разбор ниже.
    const field = (n) => '<span class="gp">' + (done ? '<sup>' + n + '</sup>' : '') + '<input class="gapin' + (done ? (ok(by[n]) ? ' ok' : ' bad') : (ans[n] ? ' f' : '')) + '" style="width:' + gapW(ans[n]) + '" data-q="' + n + '" placeholder="' + (done ? '' : n) + '" aria-label="Ответ ' + n + '" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(ans[n] || '') + '"' + (done ? ' disabled' : '') + '>';
    const row = (t) => '<p>' + esc(t).replace(/\((\d+)\) _____( ?[.,;:!?])?/g, (m, n, z) => (by[n] ? field(n) + (z || '').trim() + '</span>' : m)) + '</p>';
    let tbl = [];
    const flush = () => { if (!tbl.length) return ''; const [head, ...rows] = tbl; tbl = []; const cells = (l) => l.split(' | '); const gap = (c) => row(c).slice(3, -4); return '<div class="tbl gtbl"><table><tr>' + cells(head).map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr>' + rows.map((l) => '<tr>' + cells(l).map((c) => '<td>' + gap(c) + '</td>').join('') + '</tr>').join('') + '</table></div>'; };
    return g.text.split('\n').map((line, k) => {
      if (line.includes(' | ')) { tbl.push(line); return ''; }
      const before = flush();
      if (line === '↓') return before + '<div class="gs" style="text-align:center">↓</div>';
      const has = /_____/.test(line), bullet = /^•/.test(line);
      if (!has && !bullet && line.length <= 60) return before + '<div class="' + (k === 0 ? 'gh' : 'gs') + '">' + esc(line) + '</div>';
      return before + row(line.replace(/^• /, ''));
    }).join('') + flush();
  }
  function mcmInput(g, ans, done) {
    const ns = g.items.map((i) => i.n), pick = Number(g.pick) || g.items.length;
    const chosen = ns.map((n) => String(ans[n] || '').toUpperCase()).filter(Boolean);
    const full = chosen.length >= pick;
    return '<div class="opts" data-mcm="' + ns.join(',') + '" data-pick="' + pick + '" style="margin-top:8px">' + g.opts.map((o) => { const v = String(o).trim()[0].toUpperCase(); const on = chosen.includes(v); return '<label class="opt opt-in' + (on ? ' sel' : '') + '"><input type="checkbox" value="' + esc(v) + '"' + (on ? ' checked' : '') + (done || (full && !on) ? ' disabled' : '') + '><span>' + esc(o) + '</span></label>'; }).join('') + '</div>';
  }
  function bindQ(ans) {
    $$('.opts[data-mcm]').forEach((box) => {
      const ns = box.dataset.mcm.split(','), pick = Number(box.dataset.pick) || ns.length;
      const boxes = Array.from(box.querySelectorAll('input[type=checkbox]'));
      boxes.forEach((c) => { c.onchange = () => {
        const on = boxes.filter((x) => x.checked).map((x) => x.value);
        ns.forEach((n, k) => { ans[n] = on[k] || ''; });
        boxes.forEach((x) => { x.parentNode.classList.toggle('sel', x.checked); x.disabled = on.length >= pick && !x.checked; });
      }; });
    });
    $$('button[data-q]').forEach((b) => { b.onclick = () => { ans[b.dataset.q] = b.dataset.v; $$('button[data-q="' + b.dataset.q + '"]').forEach((x) => x.classList.toggle('on', x === b)); $$('button.opt[data-q="' + b.dataset.q + '"]').forEach((x) => x.classList.toggle('sel', x === b)); }; });
    $$('select[data-q]').forEach((s) => { s.onchange = () => { ans[s.dataset.q] = s.value; }; });
    $$('input[data-q]').forEach((s) => { s.oninput = () => { ans[s.dataset.q] = s.value; }; });
  }
  function viewReading() {
    const p = P();
    const items = READ.tests.map((t, i) => {
      const n = t.groups.reduce((a, g) => a + g.items.length, 0); const rs = p.reads.filter((r) => r.id === t.id); const best = rs.length ? rs.reduce((a, r) => (r.raw > a.raw ? r : a)) : null;
      return { id: t.id, n: i + 1, title: t.title, href: '#read/' + t.id, tag: best ? best.raw + '/' + best.total : '', sub: n + ' вопросов · ' + t.minutes + ' мин', meta: { topic: t.topic } };
    });
    const done = items.filter((x) => x.tag).length;
    let h = '<div class="lb-sec lb-sec-R">' + head('Чтение', READ.tests.length + ' текстов в формате Academic' + (done ? ' · пройдено ' + done : '')) + '</div>' + Shelf.grid('R', items) +
      '<p class="mut" style="margin-top:14px">' + esc(READ.note) + ' Реальные тесты — в Cambridge IELTS и на ielts.org.</p>';
    paint(h);
    clearTimeout(readingRefresh);
    if (document.querySelector('.weekly-lock')) {
      const delay = (releaseTime(0) - Date.now()) % 3600000;
      readingRefresh = setTimeout(() => {
        if (location.hash === '#reading') viewReading();
      }, (delay > 0 ? delay : delay + 3600000) + 10);
    }
    if ($('#readingOffer')) $('#readingOffer').onclick = () => {
      openSheet('<h2>Библиотека Premium</h2><p>В каждом выпуске — короткий текст, вопрос и объяснение ответа. Проходи выпуски в любом порядке или жди следующего бесплатного открытия.</p><button class="btn p" id="readingDemo">' + (previewPremium ? 'Вернуться к расписанию' : 'Посмотреть Premium в демо') + '</button>', () => {
        $('#readingDemo').onclick = () => { previewPremium = !previewPremium; closeSheet(); viewReading(); };
      });
    };
  }
  // Оффер Premium в конце результата: только без Premium и когда все бесплатные тесты раздела пройдены
  function resultOffer(sec) {
    try {
      if (!window.ResultOffer || !window.Paid || !Paid.enabled || !window.Library || !Library.leftFree) return '';
      if (!ResultOffer.offerDue(sec, Paid.ent(), Library.leftFree(sec))) return '';
      const o = ResultOffer.offerCopy(sec);
      return '<section class="roffer"><b>' + esc(o.title) + '</b><span>' + esc(o.sub) + '</span><button class="btn" id="rofferbtn">' + esc(o.cta) + '</button></section>';
    } catch (e) { return ''; }
  }
  function bindResultOffer() { const b = $('#rofferbtn'); if (b) b.onclick = () => { if (Paid.canTrial()) Paid.openTrial('result'); else Paid.openPremium(); }; }
  const CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const NUMW = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'], TENW = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const numWords = (n) => n < 20 ? NUMW[n] : n < 100 ? TENW[Math.floor(n / 10)] + (n % 10 ? '-' + NUMW[n % 10] : '') : '';
  // Строки текста записи с подсветкой ответов: ответы идут по порядку вопросов, ищем каждый дальше предыдущего
  function ansRows(pt) {
    const lines = pt.script || [], its = [];
    (pt.groups || []).forEach((g) => (g.items || []).forEach((it) => its.push(it)));
    its.sort((x, y) => x.n - y.n);
    const marks = lines.map(() => []); let li = 0, ci = 0;
    const isW = (c) => /[A-Za-z0-9]/.test(c || '');
    const find = (low, v, from) => { let i = low.indexOf(v, from); while (i >= 0 && (isW(low[i - 1]) || isW(low[i + v.length]))) i = low.indexOf(v, i + 1); return i; };
    for (const it of its) {
      const alts = (Array.isArray(it.a) ? it.a : [it.a]).map((x) => String(x == null ? '' : x).trim()).filter((x) => x.length > 1 || /\d/.test(x));
      if (!alts.length) continue;
      const vars = []; alts.forEach((a) => { vars.push(a.toLowerCase()); if (/^\d{1,2}$/.test(a)) vars.push(numWords(+a)); });
      let hit = null;
      for (let l = li; l < lines.length && !hit; l++) {
        if (lines[l][0] === '_') continue;
        const low = String(lines[l][1]).toLowerCase(), from = l === li ? ci : 0;
        for (const v of vars) { const i = v ? find(low, v, from) : -1; if (i >= 0 && (!hit || i < hit.s)) hit = { l, s: i, e: i + v.length, n: it.n }; }
      }
      if (hit) { marks[hit.l].push(hit); li = hit.l; ci = hit.e; }
    }
    return lines.map(([speaker, text], line) => {
      if (speaker === '_') return '';
      const t = String(text); let out = '', pos = 0;
      marks[line].sort((x, y) => x.s - y.s).forEach((m) => { out += esc(t.slice(pos, m.s)) + '<mark class="ans">' + esc(t.slice(m.s, m.e)) + '<sup>' + m.n + '</sup></mark>'; pos = m.e; });
      return '<p data-lline="' + pt.n + '-' + line + '"><b>' + esc(speaker) + '</b> <span>' + out + esc(t.slice(pos)) + '</span></p>';
    }).join('');
  }
  function transcriptBlock(parts, id) {
    const have = parts.filter((pt) => (pt.script || []).length);
    const rowsOf = (pt) => ansRows(pt);
    const gated = !!(window.Paid && Paid.enabled && !(Paid.isPrem && Paid.isPrem()));
    if (!gated && !have.length) return '';
    if (gated) {
      return '<button class="txpeek" data-txlock="1"><span class="txpeek-t" aria-hidden="true"><i>Good morning, you have reached the accommodation office.</i><i>Could I take your name and student number, please?</i><i>Of course, the room is on the second floor of the east wing.</i></span><span class="txpeek-o"><span class="txic">' + LOCK + '</span><b>Тексты записи</b><span class="mut">Читай, что сказано в записи, и находи свои ошибки</span><span class="txgo">Открыть с Premium</span></span></button>';
    }
    return '<div class="list txs" id="ltx" style="margin-top:14px"><div class="task" style="grid-template-columns:1fr"><div><button class="tbody" aria-expanded="false"><div class="ttl">' + CHEV + 'Тексты записи</div><div class="tmeta">Все ' + have.length + ' части, нажми на нужную</div></button><div class="more"><div>' +
      have.map((pt) => '<div class="task txp" style="grid-template-columns:1fr;padding:12px 0 4px"><div><button class="tbody" aria-expanded="false"><div class="ttl">' + CHEV + esc(/^Part\s*\d/i.test(pt.title || '') ? pt.title : 'Part ' + pt.n + ' · ' + (pt.title || '')) + '</div></button><div class="more"><div><div class="rtext" data-listen-source="' + esc(id) + '">' + rowsOf(pt) + '</div></div></div></div></div>').join('') + '</div></div></div></div></div>';
  }
  function bindTranscripts() {
    $$('[data-txlock]').forEach((b) => { b.onclick = () => { if (window.Paid && Paid.openPremium) Paid.openPremium('LT'); }; });
    $$('#ltx .task').forEach((el) => { const b = el.querySelector(':scope > div > .tbody'); if (!b) return; b.onclick = () => { el.classList.toggle('open'); b.setAttribute('aria-expanded', el.classList.contains('open')); }; });
  }
  function readingRing(raw, total, band) {
    const R = 76, C2 = Math.round(2 * Math.PI * R * 100) / 100, off = window.ResultOffer ? ResultOffer.ringOffset(raw, total, C2) : C2;
    return '<div class="rring"><svg viewBox="0 0 170 170" width="170" height="170" aria-hidden="true"><circle cx="85" cy="85" r="' + R + '" fill="none" stroke="var(--s2)" stroke-width="10"/><circle cx="85" cy="85" r="' + R + '" fill="none" stroke="var(--acc)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + C2 + '" stroke-dashoffset="' + off + '" transform="rotate(-90 85 85)"/></svg>' +
      '<div class="rring-c" role="img" aria-label="Результат: ' + raw + ' из ' + total + '"><div><span class="rring-n">' + raw + '</span><span class="rring-t">/' + total + '</span></div>' + (band ? '<div class="rring-b">≈ Band ' + band + '</div>' : '') + '</div></div>';
  }
  function nextReadingTest(id) {
    if (window.Paid && Paid.enabled && window.Library && Library.openNext && Library.openNext('R', id)) return;
    const tests = READ.tests, i = tests.findIndex((x) => x.id === id), done = (x) => (P().reads || []).some((r) => r.id === x.id);
    const order = tests.slice(i + 1).concat(tests.slice(0, i)); const x = order.find((t) => !done(t)) || order[0];
    if (x) location.hash = '#read/' + x.id; else location.hash = '#reading';
  }
  function viewRead(id) {
    const p = P(); const t = READ.tests.find((x) => x.id === id) || (READ.weekly || []).find((x,i) => x.id === id && readingUnlocked(i)); if (!t) { location.hash = '#reading'; return; }
    if (RS.id !== id) { RS.id = id; RS.ans = {}; RS.done = false; const last = (p.reads || []).filter((r) => r.id === id && r.ans && ReadingReview.fits(t, r)).pop(); if (last) { RS.ans = Object.assign({}, last.ans); RS.done = true; } }
    const ans = RS.ans; const done = RS.done;
    const items = []; t.groups.forEach((g) => E.groupItems(g).forEach((it) => items.push(it)));
    const ok = (it) => E.checkAnswer(it, ans[it.n]);
    let h = head(t.title, esc(t.topic), back('#reading')) + (done ? '' : timerRow(t.minutes, 'r' + id));
    if (t.meta && t.meta.standfirst) h += '<p class="mut" style="margin:0 2px 12px;font-size:15px;line-height:1.45">' + esc(t.meta.standfirst) + '</p>';
    h += '<div class="card stack rtext">' + t.paras.map((x) => '<p style="margin:0"><b style="color:var(--acc)">' + x.k + '</b>&nbsp; ' + esc(x.t) + '</p>').join('') + '</div>';
    t.groups.forEach((g) => {
      h += '<h3>' + esc(g.title) + '</h3><p class="mut" style="margin:-4px 0 10px">' + esc(g.instr) + '</p>';
      const inline = !!g.text && g.type === 'sc' && g.items.every((it) => g.text.includes('(' + it.n + ') _____'));
      if (inline) h += '<div class="card rgap">' + gapText(g, ans, done, ok) + '</div>';
      else if (g.text) h += '<div class="card rgap rgap-t">' + esc(g.text) + '</div>';
      if (inline && !done) return;
      if (g.type === 'mh' || g.type === 'mf' || (g.type === 'mi' && (g.options || []).some((o) => o[1] !== o[0]))) h += '<div class="card mut" style="margin-bottom:10px">' + g.options.map((o) => '<div><b>' + esc(o[0]) + '</b>&nbsp; ' + esc(o[1]) + '</div>').join('') + '</div>';
      if (g.type === 'mcm') {
        const its = E.groupItems(g), got = its.filter(ok).length, first = g.items[0].n;
        h += '<div class="list"><div class="rowi" style="display:block"' + (done ? ' data-proof="' + first + '"' : '') + '><div><b>' + first + '–' + g.items[g.items.length - 1].n + '.</b> ' + esc(g.q && g.q !== g.instr ? g.q : '') + '</div>' + mcmInput(g, ans, done) +
          (done ? '<div class="mut" style="margin-top:8px;color:var(--' + (got === its.length ? 'ok' : 'warn') + ')">' + (got === its.length ? '✓ Верно' : '✗ Верные ответы: <b>' + esc(its[0].a.join(', ')) + '</b>') + ' · ' + got + '/' + its.length + ' — ' + esc(whyText(g.items.map((x) => x.why).filter(Boolean)[0] || '')) + '</div>' : '') + '</div></div>';
        return;
      }
      h += '<div class="list">' + E.groupItems(g).map((it) => {
        const inp = inline ? '' : qInput(g, it, ans, done);
        const fb = done ? '<div class="mut" style="margin-top:8px;color:var(--' + (ok(it) ? 'ok' : 'warn') + ')">' + (ok(it) ? '✓ Верно' : '✗ Верный ответ: <b>' + esc(keyText(g, Array.isArray(it.a) ? it.a[0] : it.a)) + '</b>') + ' — ' + esc(whyText(it.why)) + '</div>' : '';
        return '<div class="rowi" ' + (done ? 'data-proof="' + it.n + '"' : '') + ' style="display:block"><div><b>' + it.n + '.</b> ' + esc(inline ? (ans[it.n] || 'нет ответа') : it.q) + '</div>' + inp + fb + '</div>';
      }).join('') + '</div>';
    });
    if (done) {
      const raw = items.filter(ok).length; const scaled = Math.round(raw / items.length * 40);
      const band = E.rawToBand(p.module === 'general' ? 'reading_general' : 'reading_academic', scaled);
      const shownBand = window.ResultOffer ? ResultOffer.approxBand(Number(band), items.length) : null;
      const offer = resultOffer('R');
      h += readingRing(raw, items.length, shownBand) + '<div id="readingTypes"></div><div id="rwordsHost"></div>' + (offer || '') + '<div class="rbar-sp"></div><div class="rbar"><div class="rbar-in">' + (offer ? '' : '<button class="btn p" id="rnext">Следующий тест →</button><button class="btn" id="rlist">К тестам</button>') + (offer ? '<button class="btn rbar-re rbar-wide" id="rretry">↻ Пройти заново</button>' : '<button class="btn rbar-re" id="rretry" aria-label="Пройти заново">↻</button>') + '</div></div>';
    } else h += '<div style="margin-top:18px"><button class="btn p" id="rsub">Сдать</button></div>';
    paint(h, !RS.painted); RS.painted = true; if (window.Paid && Paid.wowBind) Paid.wowBind();
    if (done) {
      bindResultOffer();
      if (typeof ReadingReview !== 'undefined') {
        try { ReadingReview.bind(t, items); } catch (e) { /* ignore */ }
        try { ReadingReview.progress($('#readingTypes'), p, READ, E.checkAnswer, save).catch(() => {}); } catch (e) { /* ignore */ }
      }
    }
    const rnx = $('#rnext'); if (rnx) rnx.onclick = () => nextReadingTest(id); const rls = $('#rlist'); if (rls) rls.onclick = () => { location.hash = '#reading'; };
    if (!done) bindTimer(t.minutes, 'r' + id);
    bindQ(ans);
    const sub = $('#rsub'); if (sub) sub.onclick = () => {
      const un = items.filter((it) => !String(ans[it.n] || '').trim()).length;
      const fin = () => { window.Usage?.done(id); RS.done = true; const raw = items.filter(ok).length; const scaled = Math.round(raw / items.length * 40); let types; try { types = typeof ReadingReview !== 'undefined' ? ReadingReview.breakdown(t, ans, E.checkAnswer) : undefined; } catch (e) { types = undefined; }
        p.reads.push({ id, rev: ReadingReview.revision(t) || undefined, types, date: today(), raw, total: items.length, ans: Object.assign({}, ans), band: E.rawToBand(p.module === 'general' ? 'reading_general' : 'reading_academic', scaled) }); save(); RS.painted = false; viewRead(id); requestAnimationFrame(() => { const ring = document.querySelector('.rring'); if (ring) ring.scrollIntoView({ block: 'center', behavior: 'smooth' }); else window.scrollTo(0, 0); }); askReview(6000); };
      if (un) confirmSheet('Без ответа: ' + un + '. Сдать всё равно?', 'Сдать', fin); else fin();
    };
    const again = () => { RS.ans = {}; RS.done = false; RS.painted = false; viewRead(id); window.scrollTo(0, 0); };
    ['#rretry', '#rretry2'].forEach((q) => { const b = $(q); if (b) b.onclick = again; });
  }

  // ---------- Аудирование ----------
  let LISTEN = { tests: [], note: '' }; let LAUDIO = {};
  const LS = { key: '', ans: {}, done: false, exam: true, rate: 1, played: {}, playing: 0, painted: false };
  const tts = { run: 0 };
  const speechOk = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
  function stopSpeech() { tts.run++; LS.playing = 0; if (LS.audio) { try { LS.audio.pause(); } catch (e) { /* ignore */ } LS.audio = null; } if (speechOk()) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } } }
  function enVoices() {
    if (!speechOk()) return [];
    const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
    return vs.sort((a, b) => (/GB/i.test(b.lang) - /GB/i.test(a.lang)) || (b.localService - a.localService));
  }
  /** Читает реплики по очереди: у каждого говорящего свой голос (или своя высота тона). */
  function speakLines(lines, rate, onLine, onEnd) {
    stopSpeech(); lines = lines.filter((l) => l[0] !== '_'); const run = tts.run; const spk = {}; const vs = enVoices(); let i = 0;
    const next = () => {
      if (run !== tts.run) return;
      if (i >= lines.length) { if (onEnd) onEnd(); return; }
      const sp = lines[i][0]; const text = lines[i][1]; if (onLine) onLine(i); i++;
      if (!(sp in spk)) spk[sp] = Object.keys(spk).length;
      const slot = spk[sp]; const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB'; u.rate = rate;
      if (vs.length) u.voice = vs[slot % vs.length];
      u.pitch = vs.length > 1 ? 1 : [1, 1.3, 0.8, 1.15][slot % 4];
      u.onend = () => setTimeout(next, 350);
      u.onerror = () => { if (run === tts.run) setTimeout(next, 60); };
      speechSynthesis.speak(u);
    };
    setTimeout(next, 80);
  }
  const LPART = [['Бытовой разговор', 'Заполни форму: имена, числа, адреса'], ['Монолог', 'Рассказ о месте или услуге: выбор ответа, план, сопоставление'], ['Обсуждение', 'Студенты и преподаватель: мнения и задачи'], ['Лекция', 'Академическая лекция, заметки с пропусками']];
  const newSeen = (k) => { try { return !!localStorage.getItem('ielts_new_' + k); } catch (e) { return true; } };
  function viewListening() {
    try { localStorage.setItem('ielts_new_listen', '1'); } catch (e) { /* ignore */ } $$('#tmore .ndot').forEach((e) => e.remove());
    const p = P(); const best = (k) => { const rs = (p.listens || []).filter((r) => r.id === k); return rs.length ? rs.reduce((x, r) => (r.raw > x.raw ? r : x)) : null; };
    const row = (href, title, desc, tail) => '<a class="rowi" href="' + href + '"><div class="grow"><b>' + esc(title) + '</b><div class="mut" style="margin-top:2px">' + esc(desc) + '</div></div>' + (tail ? '<span class="mut">' + esc(tail) + '</span>' : '') + ico('chev', 'chev') + '</a>';
    let h = '<div class="lb-sec lb-sec-L">' + head('Аудирование', 'Как на экзамене: 4 части, 40 вопросов, запись звучит один раз') + '</div>';
    const more = window.Paid && Paid.enabled && window.Library ? '<a class="lb-card lb-more" href="#lib/L" style="margin-top:10px"><span class="m">✦</span><b>Новые тесты с британским, австралийским и американским акцентом</b><span>каждую неделю один открывается бесплатно ›</span></a>' : '';
    h += '<h3>Полные тесты</h3>' + Shelf.grid('L', LISTEN.tests.map((t, i) => { const b = best(t.id + '/all'); return { id: t.id, n: i + 1, title: t.title, sub: t.topic, href: '#listen/' + t.id, tag: b ? b.raw + '/' + b.total : '4 части · 30 мин' }; })); h += more;
    const t0 = LISTEN.tests[0];
    if (t0) h += '<h3>Отдельные части</h3><div class="list">' + t0.parts.map((pt, i) => '<a class="rowi" href="#" data-lpart="' + pt.n + '"><div class="grow"><b>Part ' + pt.n + ' · ' + LPART[i][0] + '</b><div class="mut" style="margin-top:2px">' + LPART[i][1] + '</div></div>' + ico('chev', 'chev') + '</a>').join('') + '</div>';
    h += '<h3>Как устроен экзамен</h3><div class="card stack"><div><b>30 минут</b> записи и ещё 10 минут на перенос ответов (на бумаге).</div><div><b>4 части по 10 вопросов</b>: разговор, монолог, обсуждение, лекция — от простого к сложному.</div><div>Запись звучит <b>один раз</b>. Перед каждой частью — 30 секунд на вопросы, после — 30 секунд на проверку.</div><div>Считаются <b>орфография</b> и лимит слов: «two» и «2» засчитываются, «teh» — нет.</div></div>';
    h += '<p class="mut" style="margin-top:14px">' + esc(LISTEN.note) + ' Реальные тесты — в Cambridge IELTS и на ielts.org.</p>';
    paint(h);
    $$('[data-lpart]').forEach((a) => {
      a.onclick = (e) => {
        e.preventDefault(); const n = a.dataset.lpart;
        openSheet('<h3 style="margin:4px 0 12px">Part ' + n + ' — из какого теста?</h3><div class="stack">' + LISTEN.tests.map((t) => { const b = best(t.id + '/' + n); const pt = t.parts.find((x) => String(x.n) === n); return '<a class="card mode" href="#listen/' + t.id + '/' + n + '"><span class="grow"><b>' + esc(t.title) + '</b><span class="mut">' + esc(pt ? pt.kind : '') + (b ? ' · лучший результат ' + b.raw + '/' + b.total : '') + '</span></span></a>'; }).join('') + '</div>', (el) => { el.querySelectorAll('a').forEach((x) => { x.onclick = () => closeSheet(); }); });
      };
    });
  }
  function planSvg(pl) {
    const tx = (o, t, c) => '<text class="' + c + '" x="' + (o.x + o.w / 2) + '" y="' + (o.y + o.h / 2) + '" dy=".35em">' + esc(t) + '</text>';
    let s = '<svg class="plan" viewBox="0 0 ' + pl.w + ' ' + pl.h + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="План здания">';
    pl.fixed.forEach((o) => { s += '<rect class="' + (o.corridor ? 'pc' : 'pf') + '" x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" rx="6"/>' + (o.t ? tx(o, o.t, 'pt') : ''); });
    pl.spots.forEach((o) => { s += '<rect class="ps" x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" rx="6"/>' + tx(o, o.l, 'pl'); });
    if (pl.entrance) { const e = pl.entrance; s += '<text class="pt" x="' + (e.x + e.w / 2) + '" y="' + (pl.h - 5) + '">▲ ' + esc(e.t) + '</text>'; }
    return s + '</svg>';
  }
  function viewListen(id, pn) {
    const p = P(); const t = LISTEN.tests.find((x) => x.id === id);
    const parts = t ? (pn ? t.parts.filter((x) => String(x.n) === pn) : t.parts) : [];
    if (!parts.length) { location.hash = '#listening'; return; }
    const key = id + '/' + (pn || 'all');
    if (LS.key !== key) {
      stopSpeech(); Object.assign(LS, { key, ans: {}, done: false, played: {}, painted: false });
      const last = LS.fresh ? null : (p.listens || []).filter((r) => r.id === key && r.ans).pop(); LS.fresh = false;
      if (last) { LS.ans = Object.assign({}, last.ans); LS.done = true; }
    }
    const ans = LS.ans; const done = LS.done;
    const items = []; parts.forEach((pt) => pt.groups.forEach((g) => g.items.forEach((it) => items.push(Object.assign({ type: g.type, plan: !!g.plan }, it)))));
    const ok = (it) => E.checkAnswer(it, ans[it.n]);
    let h = head(pn ? parts[0].title : t.title, esc(pn ? parts[0].kind : t.topic), back(Paid.enabled && window.Library ? '#listening' : '#listening')) + (done ? '<button class="btn retry-top" id="lretry2">↻ Пройти заново</button>' : '');
    if (!speechOk()) h += '<div class="card" style="margin-top:12px">На этом устройстве нет озвучки. Открой приложение в Safari или Chrome — или читай скрипт после сдачи ответов.</div>';
    parts.forEach((pt) => {
      h += '<h3>' + esc(pt.title) + '</h3><div class="card stack"><p class="mut" style="margin:0">' + esc(pt.intro) + '</p><div class="lrow"><button class="btn p" data-lp="' + pt.n + '"></button><button class="btn lgear" type="button" data-gear aria-label="Настройки записи">' + ico('gear') + '</button></div><div class="lbar"><i data-lb="' + pt.n + '"></i></div><div class="mut" data-ls="' + pt.n + '"></div></div>';
      pt.groups.forEach((g) => {
        h += '<h3 style="margin-top:18px">' + esc(g.title) + '</h3><p class="mut" style="margin:-4px 0 10px">' + esc(g.instr) + '</p>';
        if (g.plan) h += '<div class="card">' + planSvg(g.plan) + '</div><div style="height:10px"></div>';
        else if (g.type === 'mi') h += '<div class="card mut" style="margin-bottom:10px">' + g.options.map((o) => '<div><b>' + esc(o[0]) + '</b>&nbsp; ' + esc(o[1]) + '</div>').join('') + '</div>';
        if (g.example) h += '<div class="card" style="margin-bottom:10px"><b>Example</b>&nbsp; ' + esc(g.example.q.replace('________', '')) + '<u>' + esc(g.example.a) + '</u></div>';
        h += '<div class="list">' + g.items.map((it) => {
          const fb = done ? '<div class="mut" style="margin-top:8px;color:var(--' + (ok(it) ? 'ok' : 'warn') + ')">' + (ok(it) ? '✓ Верно' : '✗ Верный ответ: <b>' + esc(Array.isArray(it.a) ? it.a[0] : it.a) + '</b>') + ' — ' + esc(it.why) + '</div>' : '';
          return '<div class="rowi" style="display:block"><div><b>' + it.n + '.</b> ' + esc(it.q) + '</div>' + qInput(g, it, ans, done) + fb + '</div>';
        }).join('') + '</div>';
      });
    });
    if (done) {
      const raw = items.filter(ok).length; const full = !pn;
      h += readingRing(raw, items.length, full ? E.rawToBand('listening', raw) : null) + (full ? '' : '<div class="mut" style="text-align:center;margin-top:-6px">Одна часть — band не считаем. Пройди все четыре части, чтобы оценить уровень.</div>') + (resultOffer('L') ? '' : (window.Paid && Paid.wowHtml ? Paid.wowHtml('L') : '')) + '<div class="stack" style="margin-top:12px"><button class="btn retry-top" id="lretry">↻ Пройти заново</button></div>';
      const words = E.listeningWords(parts, DECK);
      if (words.length) {
        h += '<section class="card stack rwords"><h3>Слова из записи</h3>' + words.map(w => '<div><b>' + esc(w.text) + '</b> · ' + esc(w.ru) + '</div>').join('') + '<button class="btn" id="ldrill">Закрепить слова</button></section>';
      }
      h += transcriptBlock(parts, id);
      h += resultOffer('L');
    } else h += '<div style="margin-top:18px"><button class="btn p" id="lsub">Сдать</button></div>';
    paint(h, !LS.painted); LS.painted = true; if (window.Paid && Paid.wowBind) Paid.wowBind();
    if (done) bindResultOffer();
    if (done) bindTranscripts();
    const drill = $('#ldrill');
    if (drill) drill.onclick = async () => {
      drill.disabled = true;
      const ids = [];
      try {
        for (const w of E.listeningWords(parts, DECK)) {
          if (!drill.isConnected) return;
          const added = await addFromReading(w.text, w.ctx, id, w.ru);
          const cid = added === 'dup' ? p.cards.find(c => c.t?.toLowerCase() === w.text && (c.rd || c.seen))?.id : added;
          if (cid) ids.push(cid);
        }
        if (drill.isConnected && ids.length) drillWords(ids);
      } finally { drill.disabled = false; }
    };
    bindQ(ans);
    const refresh = () => {
      $$('[data-lp]').forEach((b) => {
        const n = +b.dataset.lp; const on = LS.playing === n; const used = LS.exam && LS.played[n] && !done;
        b.textContent = on ? '⏹ Остановить' : used ? '✓ Запись прозвучала' : (LS.played[n] ? '▶ Послушать ещё раз' : '▶ Слушать ' + (parts.find((x) => x.n === n).title.split(' · ')[0]));
        b.disabled = !speechOk() || used;
      });
      $$('[data-ls]').forEach((s) => { if (LS.playing !== +s.dataset.ls) s.textContent = LS.exam ? 'Звучит один раз — ответы пиши по ходу.' : 'Можно слушать сколько угодно раз.'; });
    };
    refresh();
    $$('[data-lp]').forEach((b) => {
      b.onclick = () => {
        const n = +b.dataset.lp; const pt = parts.find((x) => x.n === n);
        if (LS.playing === n) { stopSpeech(); LS.played[n] = true; refresh(); return; }
        LS.playing = n; refresh();
        const st = $('[data-ls="' + n + '"]'); const bar = $('[data-lb="' + n + '"]');
        const src = LAUDIO[id + '/' + n];
        const end = () => { LS.playing = 0; LS.audio = null; LS.played[n] = true; if (bar) bar.style.width = '0'; refresh(); };
        if (src) {
          stopSpeech(); const au = new Audio(src); au.playbackRate = LS.rate; au.preservesPitch = true; LS.audio = au; LS.playing = n; refresh();
          const mm = (x) => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
          au.ontimeupdate = () => { if (au.duration) { if (bar) bar.style.width = (100 * au.currentTime / au.duration) + '%'; if (st) st.textContent = mm(au.currentTime) + ' / ' + mm(au.duration); } };
          au.onended = end;
          au.onerror = () => { LS.audio = null; LS.playing = 0; refresh(); if (st) st.textContent = 'Не удалось загрузить запись. Проверь интернет и нажми ещё раз.'; };
          au.play().catch(() => { LS.audio = null; LS.playing = 0; refresh(); if (st) st.textContent = 'Браузер не дал включить звук. Нажми ещё раз.'; });
        } else {
          speakLines(pt.script, LS.rate, (i) => { if (st) st.textContent = 'Реплика ' + (i + 1) + ' из ' + pt.script.length; }, end);
          LS.playing = n; // speakLines сбрасывает флаг через stopSpeech
        }
      };
    });
    $$('[data-gear]').forEach((b) => {
      b.onclick = () => openSheet('<h3 style="margin:4px 0 14px">Настройки записи</h3><div class="stack"><div><div class="mut" style="margin-bottom:6px">Прослушивание</div><div class="seg" id="lmode"><button type="button" data-v="1" class="' + (LS.exam ? 'on' : '') + '">Один раз</button><button type="button" data-v="0" class="' + (LS.exam ? '' : 'on') + '">Можно повторять</button></div></div><div><div class="mut" style="margin-bottom:6px">Скорость</div><div class="seg" id="lrate">' + [[0.85, 'Медленнее'], [1, 'Обычно'], [1.15, 'Быстрее']].map((r) => '<button type="button" data-v="' + r[0] + '" class="' + (LS.rate === r[0] ? 'on' : '') + '">' + r[1] + '</button>').join('') + '</div></div><button class="btn p" type="button" id="lok">Готово</button></div>', () => {
        bindSeg('lmode', (v) => { LS.exam = v === '1'; refresh(); });
        bindSeg('lrate', (v) => { LS.rate = parseFloat(v); if (LS.audio) LS.audio.playbackRate = LS.rate; });
        $('#lok').onclick = () => closeSheet();
      });
    });
    const sub = $('#lsub'); if (sub) sub.onclick = () => {
      const un = items.filter((it) => !String(ans[it.n] || '').trim()).length;
      const fin = () => {
        stopSpeech(); LS.done = true; const raw = items.filter(ok).length;
        p.listens.push({ id: key, date: today(), raw, total: items.length, ans: Object.assign({}, ans), band: pn ? null : E.rawToBand('listening', raw) });
        window.Usage?.done(id); save(); LS.painted = false; viewListen(id, pn); window.scrollTo(0, 0); askReview(6000);
      };
      if (un) confirmSheet('Без ответа: ' + un + '. Сдать всё равно?', 'Сдать', fin); else fin();
    };
    ['#lretry', '#lretry2'].forEach((q) => { const b = $(q); if (b) b.onclick = () => { stopSpeech(); LS.key = ''; LS.fresh = true; viewListen(id, pn); window.scrollTo(0, 0); }; });
  }
  const LTAG = { sc: 'L-SPELL', mcq: 'L-DISTR', mi: 'L-DISTR' };

  // ----- Диктант из своих карточек -----
  const DT = { q: [], i: 0, ok: 0, shown: false };
  function dictStart() {
    const p = P(); const pool = p.cards.filter((c) => c.seen && E.exOf(c) && String(E.exOf(c)).split(/\s+/).length <= 18);
    const src = pool.length >= 5 ? pool : p.cards.filter((c) => E.exOf(c) && String(E.exOf(c)).split(/\s+/).length <= 18);
    const a = src.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
    DT.q = a.slice(0, 8).map((c) => ({ id: c.id, text: E.plain(E.exOf(c)), ru: c.ru })); DT.i = 0; DT.ok = 0; DT.shown = false;
  }
  const wordsOf = (s) => String(s).toLowerCase().replace(/[^a-z0-9'’ -]/g, ' ').replace(/[’]/g, "'").split(/\s+/).filter(Boolean);
  function viewDictation() {
    if (!DT.q.length) dictStart();
    if (!DT.q.length) { paint(head('Диктант', 'Сначала добавь слова в карточки', back('#listening'))); return; }
    if (DT.i >= DT.q.length) {
      paint(head('Диктант', 'Готово', back('#listening')) + '<div class="card" style="text-align:center"><div class="big">' + DT.ok + ' / ' + DT.q.length + '</div><div class="mut">предложений записано без ошибок</div></div><div class="stack" style="margin-top:12px"><button class="btn p" id="dnew">Ещё раз</button></div>');
      $('#dnew').onclick = () => { dictStart(); viewDictation(); }; return;
    }
    const q = DT.q[DT.i];
    paint(head('Диктант', (DT.i + 1) + ' из ' + DT.q.length, back('#listening')) + '<div class="card stack"><button class="btn p" id="dplay">▶ Слушать</button><input id="dans" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Напиши, что услышал"><div id="dfb"></div></div><div class="stack" style="margin-top:12px"><button class="btn p" id="dchk">Проверить</button></div>', false);
    const say = () => speakLines([['A', q.text]], 0.9, null, null);
    $('#dplay').onclick = say; if (!DT.shown) setTimeout(say, 200);
    $('#dchk').onclick = () => {
      if (DT.shown) { DT.i++; DT.shown = false; stopSpeech(); viewDictation(); return; }
      const got = wordsOf($('#dans').value); const want = wordsOf(q.text); const good = got.join(' ') === want.join(' ');
      if (good) DT.ok++; DT.shown = true;
      $('#dfb').innerHTML = '<div style="color:var(--' + (good ? 'ok' : 'warn') + ')">' + (good ? '✓ Верно' : '✗ Правильно:') + '</div><div style="margin-top:6px">' + esc(q.text) + '</div><div class="mut" style="margin-top:6px">' + esc(q.ru || '') + '</div>';
      $('#dchk').textContent = DT.i + 1 >= DT.q.length ? 'Результат' : 'Дальше';
    };
  }

  // ---------- Прогресс ----------
  function viewProgress() {
    const p = P(); const t0 = today();
    let h = head('Прогресс', p.mocks.length ? 'Последний мок: ' + p.mocks[p.mocks.length - 1].overall : 'Моков пока нет', plusBtn('mplus', 'Новый мок'));
    h += aiRow() + '<div class="grid4">' + E.SK.map((s) => '<div class="card tile"><div class="mut">' + esc(SKN[s]) + '</div><b>' + p.skills[s] + '</b><div class="mut">→ ' + p.target.overall + '</div></div>').join('') + '</div>';
    if (p.mocks.length) h += '<h3>Моки</h3><div class="list">' + p.mocks.slice().reverse().map((m) => '<div class="rowi"><div class="grow"><b>' + esc(fmtD(m.date, { day: 'numeric', month: 'long' })) + '</b><div class="mut" style="margin-top:2px">L ' + m.L + ' · R ' + m.R + ' · W ' + m.W + ' · S ' + m.S + '</div></div><span class="big" style="font-size:22px">' + m.overall + '</span></div>').join('') + '</div>';
    const wk = {}; Object.keys(p.days).forEach((d) => { const dd = p.days[d]; const dn = p.done[d] || {}; const k = dd.week; wk[k] = wk[k] || { plan: 0, done: 0 }; dd.tasks.forEach((t) => { wk[k].plan += t.minutes; if (dn[t.id]) wk[k].done += t.minutes; }); });
    const ks = Object.keys(wk).map(Number).sort((a, b) => b - a).slice(0, 8);
    if (ks.length) h += '<h3>Выполнение по неделям</h3><div class="card stack">' + ks.map((k) => { const pc = Math.round(100 * wk[k].done / Math.max(1, wk[k].plan)); return '<div><div class="sum" style="margin-bottom:6px"><span>Неделя ' + k + '</span><span>' + wk[k].done + ' / ' + wk[k].plan + ' мин</span></div><div class="bar"><i style="width:' + pc + '%"></i></div></div>'; }).join('') + '</div>';
    if (p.reads.length) h += '<h3>Чтение</h3><div id="readingTypes"></div><div class="list">' + p.reads.slice().reverse().slice(0, 6).map((r) => { const t = READ.tests.find((x) => x.id === r.id); return '<div class="rowi"><div class="grow"><b>' + esc(t ? t.title : r.id) + '</b><div class="mut" style="margin-top:2px">' + esc(fmtD(r.date)) + '</div></div><span>' + r.raw + '/' + r.total + ' · ≈' + r.band + '</span></div>'; }).join('') + '</div>';
    if ((p.listens || []).length) h += '<h3>Аудирование</h3><div class="list">' + p.listens.slice().reverse().slice(0, 6).map((r) => { const t = LISTEN.tests.find((x) => x.id === r.id.split('/')[0]); return '<div class="rowi"><div class="grow"><b>' + esc(t ? t.title : r.id) + (r.id.split('/')[1] !== 'all' ? ' · Part ' + r.id.split('/')[1] : '') + '</b><div class="mut" style="margin-top:2px">' + esc(fmtD(r.date)) + '</div></div><span>' + r.raw + '/' + r.total + (r.band ? ' · ≈' + r.band : '') + '</span></div>'; }).join('') + '</div>';
    paint(h);
    if (typeof ReadingReview !== 'undefined') { try { ReadingReview.progress($('#readingTypes'), p, READ, E.checkAnswer, save).catch(() => {}); } catch (e) { /* ignore */ } }
    $('#mplus').onclick = () => openSheet('<h2>Новый пробный экзамен</h2><div class="grid4">' + E.SK.map((s) => '<div><input id="m_' + s + '" type="number" inputmode="decimal" step="0.5" min="1" max="9"><div class="mut" style="text-align:center;margin-top:4px">' + esc(SKN[s]) + '</div></div>').join('') + '</div>' +
      '<label style="display:flex;gap:10px;align-items:center;margin:16px 0"><input type="checkbox" id="m_up" checked style="width:20px;height:20px"> Обновить уровни в профиле</label><button class="btn p" id="msave">Сохранить</button>' +
      '<h3>Верные ответы → band</h3><div class="grid2"><select id="rk"><option value="listening">Аудирование</option><option value="reading_' + p.module + '">Чтение</option></select><input id="rr" type="number" inputmode="numeric" min="0" max="40" placeholder="Верных /40"></div><p class="mut" id="rout"></p>', () => {
      const calc = () => { const v = num($('#rr').value, NaN); $('#rout').textContent = isNaN(v) ? '' : '≈ band ' + E.rawToBand($('#rk').value, v) + ' (по таблице конкретного теста может отличаться)'; };
      $('#rr').oninput = calc; $('#rk').onchange = calc;
      $('#msave').onclick = () => {
        const v = {}; for (const s of E.SK) { v[s] = num($('#m_' + s).value, NaN); if (isNaN(v[s])) { toast('Заполни все 4 навыка'); return; } }
        p.mocks.push({ id: uid(), date: t0, L: v.L, R: v.R, W: v.W, S: v.S, overall: E.overall(v.L, v.R, v.W, v.S) });
        if ($('#m_up').checked) { E.SK.forEach((s) => { p.skills[s] = v[s]; }); Object.keys(p.days).forEach((d) => { if (d >= t0) delete p.days[d]; }); }
        save(); closeSheet(); toast('Мок сохранён'); route();
      };
    });
  }

  // ---------- Ресурсы ----------
  let resSkill = 'ALL', resQ = '', resRisk = false;
  function viewRes() {
    let h = head('Ресурсы', 'Бесплатные материалы') + '<input id="rq" type="search" placeholder="Поиск" value="' + esc(resQ) + '" autocomplete="off"><div class="chips" id="rs" style="margin:12px -18px 14px">' +
      ['ALL', 'L', 'R', 'W', 'S', 'V', 'G'].map((s) => '<button data-s="' + s + '" class="' + (s === resSkill ? 'on' : '') + '">' + (s === 'ALL' ? 'Все' : esc(SKN[s])) + '</button>').join('') + '</div><div id="rl"></div><div style="text-align:center"><button class="link" id="rrisk"></button></div>';
    paint(h);
    const draw = () => {
      const q = resQ.toLowerCase();
      const list = RES.filter((r) => (resSkill === 'ALL' || (r.skills || []).includes(resSkill) || (r.skills || []).includes('ALL')) && (resRisk || r.ru_risk !== true) && (!q || (r.name + ' ' + (r.tags || []).join(' ')).toLowerCase().includes(q)));
      $('#rl').innerHTML = '<div class="list">' + list.map((r) => {
        const inner = '<div class="grow"><b>' + esc(r.name) + '</b><div class="mut" style="margin-top:2px">' + esc((r.skills || []).join(' ')) + ' · ' + esc(r.level) + ' · ' + esc(r.cost) + (r.status === 'user_provided' || r.status === 'to_verify' ? ' · не проверено' : '') + (r.ru_risk ? ' · ограничен в РФ' : '') + '</div>' + (r.notes ? '<div class="mut" style="margin-top:4px">' + esc(String(r.notes).slice(0, 140)) + '</div>' : '') + '</div>';
        return r.url ? '<a class="rowi" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : '<div class="rowi">' + inner + '</div>';
      }).join('') + '</div>';
      $('#rrisk').textContent = resRisk ? 'Скрыть недоступные в РФ' : 'Показать недоступные в РФ';
    };
    $('#rq').oninput = (e) => { resQ = e.target.value; draw(); };
    $$('#rs button').forEach((b) => b.onclick = () => { resSkill = b.dataset.s; $$('#rs button').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
    $('#rrisk').onclick = () => { resRisk = !resRisk; draw(); };
    draw();
  }

  async function installApp(ios) {
    const prompt = deferredInstall;
    deferredInstall = null;
    if (prompt) {
      try { await prompt.prompt(); return; }
      catch (error) { console.warn('Браузер не открыл окно установки'); }
    }
    toast(ios ? 'Safari → Поделиться → На экран «Домой»' : 'Меню браузера → Установить приложение');
  }

  // ---------- профиль: сверху путь к цели, ниже короткие строки, каждая открывает свою шторку ----------
  function viewSet() {
    const p = P(), C = ProfileCore, goal = p.target.overall, now = C.overall(p.skills), name = (p.name || '').trim() || 'Мой профиль', mail = user && !isGuest() ? user.email || '' : '';
    const left = p.test_date ? E.daysBetween(today(), p.test_date) : null;
    const row = (id, ic, title, val, tag) => '<' + (tag || 'button') + ' class="rowi prow" ' + (tag ? '' : 'type="button" ') + 'id="' + id + '">' + ico(ic) + '<span class="grow">' + title + '</span><span class="pval">' + (val || '') + '</span>' + ico('chev', 'chev') + '</' + (tag || 'button') + '>';
    const steps = Math.max(0, Math.round((goal - now) * 2));
    let h = '<header class="pf-top"><span class="pf-av" aria-hidden="true">' + (C.initial(p.name, mail) ? esc(C.initial(p.name, mail)) : ico('user')) + '</span><div class="grow"><h1>' + esc(name) + '</h1>' + (mail ? '<p>' + esc(mail) + '</p>' : '') + '</div><button class="link" type="button" id="pName">Изменить</button></header>';
    h += '<button type="button" class="pf-way" id="pGoal" aria-label="' + (now ? 'Сейчас примерно ' + now.toFixed(1) + ', цель ' : 'Цель ') + goal.toFixed(1) + '. Изменить цель"><span class="pf-ends">' + (now ? '<span><small>Сейчас примерно</small><b>' + now.toFixed(1) + '</b></span>' : '') + '<span class="to"><small>Цель</small><b>' + goal.toFixed(1) + '</b></span></span>' +
      '<span class="pf-dots" aria-hidden="true">' + Array.from({ length: Math.min(16, steps) + 1 }, (_, k) => '<i class="' + (k === 0 ? 'me' : k === Math.min(16, steps) ? 'go' : '') + '"></i>').join('') + '</span><span class="pf-cap">' + (now ? C.path(now, goal) : 'Пройди тест уровня, и здесь появится твой путь') + '</span></button>';
    h += '<div class="list">' + row('pDate', 'plan', 'Экзамен', left === null ? 'Выбрать дату' : C.exam(left)) + row('pTime', 'clock', 'Время на учёбу', p.daily ? p.daily + ' мин в день' : C.hours(p.hours)) + row('pSkills', 'chart', 'Уровень по частям', '') + row('pCards', 'cards', 'Карточки', p.newPerDay + ' новых в день') + '</div>';
    h += '<div class="list" id="pPlan"></div>';
    h += '<div class="list">' + (window.Paid?.tgOpen ? row('tgnotify', 'bell', 'Напоминания в Telegram', '') : '') + row('pHelp', 'help', 'Помощь', '') + row('pData', 'gear', 'Приложение и данные', syncState === 'error' ? '<span class="pf-bad">Нет связи</span>' : '') + '</div>';
    h += '<button type="button" class="pf-out" id="out">Выйти</button>';
    paint(h);

    const change = (patch, msg) => {
      Object.assign(p, patch);
      Object.keys(p.days).forEach((d) => { if (d >= today()) delete p.days[d]; });
      sess = null; save(); closeSheet(); viewSet(); toast(msg || 'Сохранено');
    };
    const sheet = (title, body, btn, on) => openSheet('<h2>' + title + '</h2>' + body + (btn ? '<button class="btn p" type="button" id="pOk" style="margin-top:20px">' + btn + '</button>' : ''), on);
    const step = (key, title, val) => '<div class="pf-step" data-k="' + key + '"><span class="grow">' + title + '</span><button type="button" data-d="-1" aria-label="' + title + ': меньше">−</button><output>' + val + '</output><button type="button" data-d="1" aria-label="' + title + ': больше">+</button></div>';
    const bindSteps = (root, v, by, lo, hi, fmt) => root.querySelectorAll('.pf-step').forEach((r) => {
      const k = r.dataset.k, out = r.querySelector('output'), b = r.querySelectorAll('button');
      const show = () => { out.textContent = fmt(v[k]); b[0].disabled = v[k] <= lo; b[1].disabled = v[k] >= hi; };
      b.forEach((x) => { x.onclick = () => { v[k] = Math.max(lo, Math.min(hi, v[k] + by * Number(x.dataset.d))); show(); }; }); show();
    });

    $('#pName').onclick = () => sheet('Имя', '<input id="pn" value="' + esc(p.name || '') + '" maxlength="40" autocomplete="given-name" aria-label="Имя">', 'Сохранить', () => {
      $('#pOk').onclick = () => { p.name = $('#pn').value.trim() || p.name; save(); closeSheet(); viewSet(); };
    });
    $('#pGoal').onclick = () => sheet('Твоя цель', '<div id="pDial"></div><details class="pf-more"><summary>Минимум по каждой части</summary>' + step('min', 'Не ниже', '') + '</details>', 'Сохранить', (root) => {
      const v = { min: p.target.min }, dial = BandDial.mount($('#pDial'), { value: Math.max(4, goal), min: 4, max: 9 }); bindSteps(root, v, 0.5, 4, 9, (x) => x.toFixed(1));
      $('#pOk').onclick = () => { const g = dial.value(); change({ target: { overall: g, min: Math.min(g, v.min) } }, 'Цель ' + g.toFixed(1)); };
    });
    $('#pDate').onclick = () => sheet('Экзамен', '<label for="pd">Дата</label><input id="pd" type="date" min="' + today() + '" value="' + (p.test_date || '') + '"><label>Модуль</label>' + seg('pm', [['academic', 'Academic'], ['general', 'General']], p.module) + '<p class="mut" style="margin:12px 0 0">Academic нужен для учёбы, General чаще просят для работы и переезда.</p>', 'Сохранить', () => {
      bindSeg('pm'); $('#pOk').onclick = () => change({ test_date: $('#pd').value, module: segVal('pm') });
    });
    $('#pTime').onclick = () => sheet('Время на учёбу', '<output class="pf-big" id="ph"></output><input type="range" id="phr" min="15" max="120" step="5" value="' + C.daily(p) + '" aria-label="Минут в день"><ul class="pf-day" id="pd1"></ul><label for="ps" style="margin-top:18px">План идёт с</label><input id="ps" type="date" value="' + p.start + '">', 'Сохранить', () => {
      const r = $('#phr'), next = () => ({ daily: +r.value, hours: C.week(+r.value), start: $('#ps').value || p.start });
      const show = () => { $('#ph').textContent = r.value + ' мин в день'; r.setAttribute('aria-valuetext', r.value + ' минут в день'); $('#pd1').innerHTML = E.dayTasks(Object.assign({}, p, next()), today(), CONTENT, RES, p.errors).tasks.map((t) => '<li><span>' + esc(t.title) + '</span><b>' + t.minutes + ' мин</b></li>').join(''); };
      r.oninput = show; $('#ps').onchange = show; show();
      $('#pOk').onclick = () => change(next());
    });
    $('#pSkills').onclick = () => sheet('Уровень по частям', '<p class="mut" style="margin:0 0 8px">Не знаешь точно, оставь как есть: уточнится после тестов.</p>' + [['L', 'Аудирование'], ['R', 'Чтение'], ['W', 'Письмо'], ['S', 'Говорение']].map(([k, t]) => step(k, t, '')).join('') + '<button class="btn" type="button" id="retest" style="margin-top:14px">Пройти тест уровня</button><div id="readingTypes" style="margin-top:14px"></div>', 'Сохранить', (root) => {
      const v = Object.assign({}, p.skills); bindSteps(root, v, 0.5, 1, 9, (x) => Number(x).toFixed(1));
      try { ReadingReview.progress($('#readingTypes'), p, READ, E.checkAnswer, save).catch(() => {}); } catch (e) { /* ignore */ }
      $('#retest').onclick = () => { closeSheet(true); viewPlacement((r) => { p.placement = r; p.skills = E.placementSkills(r.band); p.days = {}; syncDeck(p); sess = null; save(); }); };
      $('#pOk').onclick = () => change({ skills: v });
    });
    $('#pCards').onclick = () => sheet('Карточки', step('n', 'Новых слов в день', '') + '<label style="margin-top:14px">Уровень слов</label>' + seg('cefm', [['auto', 'Авто'], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['C2', 'C2']], p.cefMode || 'auto') + '<p class="mut" style="margin:12px 0 0">Авто подбирает слова на ступень выше твоего уровня. Сейчас ' + userCef(p) + '.</p>', 'Сохранить', (root) => {
      const v = { n: p.newPerDay }; bindSteps(root, v, 1, 0, 40, String); bindSeg('cefm');
      $('#pOk').onclick = () => { p.cefMode = segVal('cefm'); p.newPerDay = v.n; syncDeck(p); change({}); };
    });
    const plan = $('#pPlan');
    const showPlan = () => {
      if (!plan.isConnected) return;
      const st = window.Paid?.enabled ? Paid.planStatus() : null; plan.hidden = !st;
      if (!st) return;
      plan.innerHTML = row('pPrem', 'star', 'Premium', st.trial ? '<span class="pf-acc">7 дней бесплатно</span>' : st.label) + (window.Gift ? row('pGift', 'gift', 'Подарки', '') : '');
      $('#pPrem').onclick = () => (st.trial ? Paid.openTrial('profile') : Paid.openPremium(''));
      if ($('#pGift')) $('#pGift').onclick = () => sheet('Подарки', '<div id="giftrows"></div>', '', () => window.Gift.settings($('#giftrows')));
    };
    showPlan(); if (window.Paid?.enabled) Paid.fresh().then(showPlan);
    const tgn = $('#tgnotify'); if (tgn) tgn.onclick = () => Paid.tgOpen({ direct: true });
    $('#pHelp').onclick = () => sheet('Помощь', '<div class="list"><button class="rowi" type="button" data-gl="1"><span class="grow">Что значат слова и буквы</span>' + ico('chev', 'chev') + '</button><a class="rowi" href="mailto:contact@odkii-builds.ru"><span class="grow">Написать нам</span><span class="pval">contact@odkii-builds.ru</span></a><a class="rowi" href="https://pay.odkii-builds.ru/#policy" target="_blank" rel="noopener"><span class="grow">Политика конфиденциальности</span>' + ico('chev', 'chev') + '</a></div><p class="mut">IELTS Teacher не связан с IELTS, IDP, British Council, Cambridge и Oxford. Материалы написаны самостоятельно, списки слов по открытым данным Oxford.</p>');
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    $('#pData').onclick = () => {
      const dot = { ok: '#16a34a', pending: '#d97706', error: '#dc2626' }[syncState] || '#16a34a';
      sheet('Приложение и данные', '<div class="list"><div class="rowi"><span class="grow">Сохранение</span><span class="pval" id="sst"><i class="sd" style="background:' + dot + '"></i>' + ({ ok: 'всё сохранено', pending: 'сохраняю…', error: 'нет связи' }[syncState]) + '</span></div>' + (standalone ? '' : '<button class="rowi" type="button" id="inst"><span class="grow">Добавить на экран телефона</span>' + ico('chev', 'chev') + '</button>') + '<button class="rowi" type="button" id="regen"><span class="grow">Собрать план на сегодня заново</span></button><button class="rowi" type="button" id="exp"><span class="grow">Скачать копию данных</span></button><a class="rowi" href="mailto:contact@odkii-builds.ru?subject=' + encodeURIComponent('Удалить аккаунт ' + mail) + '"><span class="grow">Удалить аккаунт</span><span class="pval">письмом</span></a></div>', '', () => {
        const ib = $('#inst'); if (ib) ib.onclick = () => installApp(ios);
        $('#regen').onclick = () => { delete p.days[today()]; save(); closeSheet(); toast('План обновлён'); };
        $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(pack())], { type: 'application/json' })); a.download = 'ielts-teacher-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
      });
    };
    $('#out').onclick = () => confirmSheet('Выйти из аккаунта?', 'Выйти', async () => { await push(); try { ['R', 'L', 'W'].forEach((k) => localStorage.removeItem('ielts_cat_' + k)); } catch (e) { /* ignore */ } await Cloud.signOut(); });
  }

  // ---------- знакомство до регистрации (Onboarding) ----------
  const GKEY = 'ielts_v2_guest';
  const readGuest = () => { try { const o = JSON.parse(localStorage.getItem(GKEY)); return o && o.db; } catch (e) { return null; } };
  const guestDay = () => { try { return localStorage.getItem('ielts_guest_day') || ''; } catch (e) { return ''; } };
  const dropGuest = () => { try { localStorage.removeItem(GKEY); localStorage.removeItem('ielts_guest_day'); } catch (e) { /* ignore */ } };
  const obForce = !!(window.Paid && Paid.preview && /[?&]ob=1(?:&|$)/.test(location.search));
  let skipOb = false;
  // На этом устройстве уже входили: показываем обычный вход, а не знакомство
  const knownDevice = () => { try { return Object.keys(localStorage).some((k) => /^ielts_v2_[0-9a-f-]{16,}$/i.test(k)); } catch (e) { return false; } };
  // Ссылка на раздел с нового телефона: сначала знакомство и регистрация, потом сам раздел
  const toSection = () => !Cloud.giftCode() && ['reading', 'listening', 'writing', 'review', 'cards', 'recap'].includes(Cloud.destination());
  const wantOnboarding = () => !!window.Onboarding && !skipOb && (!Cloud.hasDestination() || toSection()) && (obForce || !knownDevice());
  function showOnboarding(o) {
    $('#tabs').hidden = true; closeSheet(true); stopSpeech();
    if (!Onboarding.open()) paint('');
    Onboarding.show(o);
  }
  function quickProfile(s) { return OnboardingCore.profilePatch(s, today()); }
  function guestProfile(s) { return Object.assign({ name: '', module: 'academic', target: { overall: 7.5, min: 7 }, hours: 13, start: nextMonday(today()), skills: { L: 4.5, R: 4.5, W: 4.5, S: 4.5 }, newPerDay: 15, test_date: '' }, quickProfile(s)); }
  function initOnboarding() {
    if (!window.Onboarding) return;
    Onboarding.init({
      login() { skipOb = true; user = null; Onboarding.close(); route(); },
      tasks(s) { const p = guestProfile(s); return E.dayTasks(p, today(), CONTENT, RES, []); },
      // План сохраняем в телефоне сразу, до регистрации: он переживает уход в почту или в Яндекс
      keep(s) {
        user = { id: 'guest' }; DB = { profiles: {}, active: null };
        const q = guestProfile(s);
        newProfile({ module: q.module, overall: q.target.overall, min: q.target.min, hours: q.hours, start: q.start, L: 4.5, R: 4.5, W: 4.5, S: 4.5 }); Object.assign(P(), quickProfile(s), { firstCard: true }); syncDeck(P()); save();
        clearTimeout(pushTimer); user = null; DB = { profiles: {}, active: null };
        try { if (!guestDay()) localStorage.setItem('ielts_guest_day', today()); } catch (e) { /* ignore */ }
      },
      guest() { Onboarding.close(); if (isGuest()) return toCards(); return start({ id: 'guest', email: '' }); },
      toCards() { Onboarding.close(); toCards(); },
      done: (u) => start(u),
    });
  }
  function toCards() { if (location.hash === '#cards') route(); else location.hash = '#cards'; }
  function viewOnboarding() {
    if (placeDone === null) return viewPlacement((r) => { placeDone = r; viewOnboarding(); }, () => { placeDone = false; viewOnboarding(); });
    const pre = placeDone ? E.placementSkills(placeDone.band) : null;
    const f0 = pre ? { name: '', module: 'academic', target: { overall: 7.5, min: 7 }, hours: 13, start: nextMonday(today()), skills: pre, newPerDay: 15, test_date: '' } : null;
    paint(head('Привет', 'Заполни анкету — план соберётся сам') + (pre ? '<p class="mut">Уровень из теста: ' + placeDone.cefr + ' (≈ IELTS ' + placeDone.band + '). Навыки ниже уже заполнены — поправь, если знаешь точнее.</p>' : '') + profileForm(f0, 'Создать план'));
    bindSeg('f_module');
    $('#pf').onsubmit = (e) => { e.preventDefault(); const f = readProfileForm(); if (placeDone) f.placement = placeDone; newProfile(f); placeDone = null; sess = null; location.hash = '#today'; route(); };
  }

  const passwordEyeIcon = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M4 4l16 16"/></svg>';
  // Шаг 2 регистрации: код из письма
  const LATE = 'Сейчас много писем. Код придёт в течение 5–10 минут, не закрывай страницу. Или вернись назад и войди через Яндекс.';
  function codeStep(em, pw, reset = false) {
    $('.auth')?.classList.add('code'); if ($('#ahead')) $('#ahead').textContent = 'Введи код из письма';
    if (reset) {
      $('#af').innerHTML = `
        <p class="recovery-address">Если аккаунт существует, код придёт на <strong>${esc(em)}</strong></p>
        <button class="link edit-address" id="aback" type="button">Изменить почту</button>
        <label for="acode">Код из письма</label>
        <input id="acode" class="recovery-code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required>
        <label for="resetPassword">Новый пароль</label>
        <div class="pw"><input id="resetPassword" type="password" autocomplete="new-password" minlength="6" maxlength="200" placeholder="Минимум 6 символов" required>
          <button id="showReset" type="button" class="eye" aria-label="Показать пароль" aria-pressed="false">${passwordEyeIcon}</button></div>
        <div class="err" id="aerr" role="status"></div>
        <button class="btn p" id="asub" type="submit">Сохранить и войти</button>
        <button class="link recovery-resend" id="ares" type="button" disabled></button>`;
      $('#showReset').onclick = () => {
        const field = $('#resetPassword'), button = $('#showReset');
        const visible = field.type === 'password';
        field.type = visible ? 'text' : 'password';
        button.classList.toggle('on', visible);
        button.setAttribute('aria-pressed', String(visible));
        button.setAttribute('aria-label', visible ? 'Скрыть пароль' : 'Показать пароль');
      };
    } else {
      $('#af').innerHTML = '<p style="font-size:17px;margin:0 0 6px">Мы отправили код на <b>' + esc(em) + '</b></p><p class="mut" style="margin:0 0 14px">Введите 6 цифр из письма. Не пришло? Проверьте «Спам».</p><input id="acode" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" placeholder="000000" style="text-align:center;font-size:24px;letter-spacing:8px" required><div class="err" id="aerr"></div><button class="btn p" id="asub" type="submit">Подтвердить</button><div style="text-align:center;margin-top:8px"><button class="link" id="ares" type="button" disabled></button></div><div style="text-align:center;margin-top:4px"><button class="link" id="aback" type="button">Изменить почту</button></div>';
    }
    const inp = $('#acode'); inp.focus();
    const resend = $('#ares');
    let t = 60, iv = null;
    const tick = () => { const r = resend; if (!r.isConnected) { clearInterval(iv); return; } if (t > 0) { r.disabled = true; r.textContent = 'Отправить код ещё раз через ' + t + ' с'; t--; } else { clearInterval(iv); r.disabled = false; r.textContent = 'Отправить код ещё раз'; } };
    iv = setInterval(tick, 1000); tick();
    $('#ares').onclick = async () => { t = 60; iv = setInterval(tick, 1000); tick(); try { const sc = await (reset ? Cloud.resetCode(em) : Cloud.signupCode(em)); $('#aerr').style.color = ''; $('#aerr').textContent = sc && sc.queued ? LATE : 'Код отправлен ещё раз'; } catch (e) { $('#aerr').textContent = String(e.message || e); } };
    $('#aback').onclick = () => { clearInterval(iv); if (reset) recoverPassword(em); else viewAuth(); };
    inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); };
    $('#af').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#asub'); b.disabled = true; $('#aerr').textContent = '';
      try {
        const r = reset ? await Cloud.resetPassword(em, $('#resetPassword').value, inp.value) : await Cloud.signUp(em, pw, inp.value);
        if (r.error) throw r.error;
        clearInterval(iv); await start(r.data.session.user);
      } catch (err) { $('#aerr').style.color = ''; $('#aerr').textContent = /fetch|network|Нет связи/i.test(String(err.message)) ? 'Нет связи с сервером' : String(err.message || err); b.disabled = false; }
    };
  }

  function recoverPassword(email) {
    paint(`<div class="auth recovery">
      <button class="link recovery-back" type="button" id="backLogin">${ico('left')} Ко входу</button>
      <img class="logo" src="img/logo.png?v=2" alt="IELTS Teacher" width="56" height="56">
      <h1>Восстановить пароль</h1>
      <form id="af"><label for="ae">Почта аккаунта</label>
        <input id="ae" type="email" autocomplete="email" placeholder="name@example.com" required>
        <div class="err" id="aerr" role="status"></div>
        <button class="btn p" type="submit" id="asub">Получить код</button>
      </form></div>`);
    $('#ae').value = email;
    $('#backLogin').onclick = viewAuth;
    const form = $('#af');
    form.onsubmit = async event => {
      event.preventDefault();
      const address = $('#ae').value.trim();
      $('#asub').disabled = true;
      try {
        await Cloud.resetCode(address);
        if (form.isConnected) codeStep(address, '', true);
      } catch (error) {
        if (form.isConnected) { $('#aerr').textContent = error.message; $('#asub').disabled = false; }
      }
    };
  }

  // ---------- вход ----------
  let authNotice = '';
  async function yandexButton() {
    let id = ''; try { id = await Cloud.yandexId(); } catch (e) { return; }
    const f = $('#yaSlot'); if (!id || !f || $('#yaGo')) return;
    const b = document.createElement('button'); b.className = 'ya-btn'; b.type = 'button'; b.id = 'yaGo'; b.innerHTML = Cloud.yaMark + '<span>Войти с Яндекс ID</span>';
    b.onclick = async () => {
      const reg = !$('#anote').hidden, yes = $('#acons').checked;
      if (reg && !yes) { $('#anote').classList.add('bad'); $('#anote').scrollIntoView({ block: 'center' }); $('#aerr').textContent = 'Отметь согласие на обработку данных, без него аккаунт не создать'; return; }
      b.disabled = true;
      try { await Cloud.yandexStart(reg && yes); } catch (e) { $('#aerr').textContent = e.message; b.disabled = false; }
    };
    f.innerHTML = '<p class="auth-or">или по почте</p>'; f.prepend(b);
  }
  function viewAuth() {
    $('#tabs').hidden = true;
    let signup = false;
    paint('<div class="auth"><p class="auth-mark">IELTS Teacher</p><h1 id="ahead">С возвращением</h1><p class="sub" id="ahint">Твой прогресс откроется на любом устройстве.</p><label class="ob-cons" id="anote" hidden><input id="acons" type="checkbox"><span>Даю согласие на <a href="https://pay.odkii-builds.ru/#consent" target="_blank" rel="noopener">обработку персональных данных</a> и принимаю <a href="https://pay.odkii-builds.ru/#policy" target="_blank" rel="noopener">политику конфиденциальности</a>. Данные хранятся в России.</span></label><div id="yaSlot"></div><form id="af"><label for="ae">Почта</label><input id="ae" type="email" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" placeholder="name@example.com" required><label for="ap">Пароль</label><div class="pw"><input id="ap" type="password" autocomplete="current-password" placeholder="Минимум 6 символов" minlength="6" required><button type="button" id="aeye" class="eye" aria-label="Показать пароль" aria-pressed="false">' + passwordEyeIcon + '</button></div><div class="err" id="aerr" role="alert"></div><button class="btn p" id="asub" type="submit">Войти</button></form><div class="auth-links"><button class="link" id="forgot" type="button">Забыли пароль?</button><button class="link" id="atog" type="button">Нет аккаунта? Создать</button></div></div>');
    yandexButton();
    $('#forgot').onclick = () => recoverPassword($('#ae').value.trim());
    $('#atog').onclick = () => { signup = !signup; $('#forgot').hidden = signup; $('#asub').textContent = signup ? 'Создать аккаунт' : 'Войти'; $('#atog').textContent = signup ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Создать'; $('#ap').autocomplete = signup ? 'new-password' : 'current-password'; $('#aerr').textContent = ''; $('#anote').hidden = !signup; $('#ahead').textContent = signup ? 'Создай аккаунт' : 'С возвращением'; $('#ahint').textContent = signup ? 'Прогресс не пропадёт и откроется на любом устройстве.' : 'Твой прогресс откроется на любом устройстве.'; };
    if (authNotice) { const m = authNotice; authNotice = ''; if (/пока нет/.test(m)) $('#atog').click(); $('#aerr').textContent = m; } // аккаунта нет: сразу показываем создание с согласием
    $('#aeye').onclick = () => { const i = $('#ap'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; $('#aeye').classList.toggle('on', on); $('#aeye').setAttribute('aria-pressed', on); $('#aeye').setAttribute('aria-label', on ? 'Скрыть пароль' : 'Показать пароль'); };
    if (window.Paid && Paid.preview) { const d = document.createElement('button'); d.className = 'btn'; d.type = 'button'; d.textContent = 'Демо без входа (только превью)'; d.onclick = () => start({ id: 'demo-preview', email: 'demo@preview.local' }); $('#af').appendChild(d); }
    $('#af').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#asub'); b.disabled = true; $('#aerr').textContent = '';
      try {
        const em = $('#ae').value.trim(), pw = $('#ap').value;
        if (signup && !$('#acons').checked) $('#anote').classList.add('bad'); else $('#anote')?.classList.remove('bad');
        if (signup && !$('#acons').checked) throw new Error('Для регистрации нужно согласие на обработку данных');
        if (signup) { const sc = await Cloud.signupCode(em); if (sc.required) { b.disabled = false; codeStep(em, pw); if (sc.queued) { $('#aerr').style.color = ''; $('#aerr').textContent = LATE; } return; } }
        const r = signup ? await Cloud.signUp(em, pw) : await Cloud.signIn(em, pw);
        if (r.error) throw r.error;
        if (!r.data.session) { $('#af').innerHTML = '<p style="font-size:17px">Письмо отправлено на <b>' + esc(em) + '</b>.</p><p class="mut">Открой его и перейди по ссылке, чтобы подтвердить аккаунт. После перехода ты сразу окажешься в приложении — входить заново не нужно. Не пришло? Проверь «Спам».</p>'; return; }
        await start(r.data.session.user);
      } catch (err) {
        const m = String(err.message || err);
        $('#aerr').style.color = ''; $('#aerr').textContent = /Invalid login/i.test(m) ? 'Неверный email или пароль' : /rate limit/i.test(m) ? 'Слишком много запросов на отправку писем. Подожди час и попробуй снова. Мы уже чиним это.' : /already registered/i.test(m) ? 'Этот email уже зарегистрирован — нажми «Войти».' : /not confirmed/i.test(m) ? 'Сначала подтверди email по ссылке из письма' : /already registered/i.test(m) ? 'Такой аккаунт уже есть — войди' : /fetch|network/i.test(m) ? 'Нет связи с сервером' : m;
        b.disabled = false;
      }
    };
  }

  // ---------- маршрутизация ----------
  const TABS = [['today', 'Сегодня'], ['listening', 'Аудирование'], ['writing', 'Письмо'], ['cards', 'Карточки']];
  const MORE = [['reading', 'Чтение', 'book', 'Тексты и вопросы как на экзамене'], ['progress', 'Прогресс', 'chart', ''], ['plan', 'План', 'plan', ''], ['errors', 'Ошибки', 'errors', ''], ['res', 'Ресурсы', 'stack', 'Материалы для подготовки'], ['set', 'Профиль', 'user', '']];
  const MORE_ALIAS = { write: 'writing', read: 'reading', oldreading: 'reading', listen: 'listening', dictation: 'listening' };
  function renderTabs(tab0) {
    let tab = tab0;
    const t = $('#tabs'); t.hidden = false;
    tab = MORE_ALIAS[tab] || (tab === 'fix' ? 'errors' : tab === 'vw' ? 'cards' : tab === 't2' ? 'writing' : tab); const inMore = MORE.some((m) => m[0] === tab);
    t.innerHTML = TABS.map(([k, n]) => '<a href="#' + k + '" class="' + (k === tab ? 'on' : '') + '">' + ico(k) + n + (k === 'cards' && !newSeen('drill') ? '<i class="ndot"></i>' : '') + '</a>').join('') + '<button id="tmore" class="' + (inMore ? 'on' : '') + '">' + ico('more') + (inMore ? MORE.find((m) => m[0] === tab)[1] : 'Ещё') + '</button>';
    $('#tmore').onclick = () => openSheet('<nav class="mlist" aria-label="Разделы">' + MORE.map(([k, n, ic, d]) => '<a class="mrow' + (k === 'reading' ? ' hl' : '') + '" href="#' + k + '"' + (k === tab ? ' aria-current="page"' : '') + '><span class="mic">' + (IC[ic] ? ico(ic) : ic) + '</span><span class="grow"><b>' + n + '</b>' + (d ? '<span class="mut">' + d + '</span>' : '') + '</span><i class="chev" aria-hidden="true"></i></a>').join('') + '</nav>', (el) => { el.querySelectorAll('a').forEach((a) => { a.onclick = () => closeSheet(); }); if (window.OdkiiBadge) OdkiiBadge.mount(el); });
  }
  function route(animate) {
    // Ссылка «Пройти тест уровня» без входа: сразу вопросы, регистрация не нужна
    if (!user && window.Onboarding && Cloud.destination && Cloud.destination() === 'placement') { Cloud.takeDestination(); return showOnboarding({ step: 'test' }); }
    if (!user && wantOnboarding()) return showOnboarding();
    if (!user) { window.Usage?.screen('auth'); viewAuth(); window.Gift?.guest(); return; }
    if (isGuest()) {
      // Гостей больше не заводим; кто остался с прошлой версии, сохраняет прогресс в аккаунт
      return showOnboarding({ step: 'save', wall: true });
    }
    closeSheet(true); stopSpeech();
    const parts = (location.hash || '#today').slice(1).split('/'); const tab = parts[0];
    if (!DB.active || !P()) { $('#tabs').hidden = true; window.Usage?.screen('onboarding'); viewOnboarding(); window.Gift?.welcome(); return; } // подарок можно включить сразу, до анкеты
    const destination = (user.id !== 'demo-preview' || Cloud.giftCode?.()) && Cloud.takeDestination();
    if (destination && location.hash !== '#' + destination) {
      location.hash = '#' + destination;
      return;
    }
    // Ссылка ?go=review: «Письмо» и сразу лист расширенного разбора
    if (tab === 'review') {
      history.replaceState(history.state, '', location.pathname + location.search + '#writing');
      route(animate);
      if (window.Paid && Paid.enabled) setTimeout(() => Paid.openReview(), 300);
      return;
    }
    renderTabs(tab);
    window.Usage?.route(location.hash || '#today');
    if (tab === 'club' && window.Paid && Paid.enabled) {
      history.replaceState(history.state, '', location.pathname + location.search + '#today');
      renderTabs('today');
      viewToday();
      return setTimeout(() => (window.Next && Next.clubSheet ? Next.clubSheet() : Paid.openClub()), 300);
    }
    if (tab === 'recap') {
      history.replaceState(history.state, '', location.pathname + location.search + '#today');
      renderTabs('today'); viewToday(); if (P()) setTimeout(openRecap, 300);
      return;
    }
    if ((tab === 'gift' || tab === 'gifts') && window.Gift && Paid.enabled) {
      history.replaceState(history.state, '', location.pathname + location.search + '#today');
      renderTabs('today');
      viewToday();
      return setTimeout(() => Gift.route(tab), 300);
    }
    if (tab === 'placement') {
      const profile = P();
      return viewPlacement(result => {
        profile.placement = result;
        profile.skills = E.placementSkills(result.band);
        syncDeck(profile);
        sess = null;
        save();
        location.hash = '#today';
      }, () => { location.hash = '#today'; });
    }
    (Object.assign({ today: viewToday, plan: viewPlan, cards: viewCards, errors: viewErrors, fix: viewFix, vw: viewCards, t2: viewT2, writing: viewWriting, write: viewWrite, reading: (Paid.enabled && window.Library ? () => Library.view('R') : viewReading), oldreading: () => Library.viewOld(), lib: (sec) => (window.Library && /^[LRW]$/.test(sec || '') ? Library.view(sec) : viewToday()), read: viewRead, listening: (Paid.enabled && window.Library ? () => Library.view('L') : viewListening), listen: viewListen, dictation: viewDictation, progress: viewProgress, res: viewRes, set: viewSet }, window.Next && Next.views)[tab] || viewToday)(parts[1], parts[2]);
    if (animate === false) $('#view').classList.remove('enter');
    window.scrollTo(0, 0);
  }

  async function start(u) {
    user = u; sess = null;
    const local = readLocal(); let remote = null, offline = false;
    if (!isGuest()) try { remote = await Cloud.pull(u.id); } catch (e) { offline = true; }
    let legacy = null; try { legacy = JSON.parse(localStorage.getItem(LEGACY)); } catch (e) { /* ignore */ }
    const has = (d) => d && d.profiles && Object.keys(d.profiles).length;
    let upload = false;
    if (local && local.dirty && has(local.db)) { DB = local.db; upload = true; }
    else if (!offline && remote && has(remote.data)) DB = remote.data;
    else if (local && has(local.db)) { DB = local.db; upload = !offline && !(remote && has(remote.data)); }
    else if (has(legacy)) { DB = legacy; upload = true; }
    else DB = { profiles: {}, active: null };
    let adopted = false;
    if (!isGuest() && u.id !== 'demo-preview' && window.OnboardingCore) {
      const g = OnboardingCore.adopt(DB, readGuest(), offline);
      DB = g.db; adopted = g.adopted; if (adopted) upload = true;
      if (g.drop) { dropGuest(); Onboarding.forget(); }
    }
    if (window.Onboarding) Onboarding.close();
    // Копии с разных устройств (и с превью) не затирают друг друга: журналы результатов объединяются
    const other = DB === (remote && remote.data) ? local && local.db : remote && remote.data;
    if (has(other) && other !== DB && mergeLogs(DB, other)) upload = true;
    if (!DB.active || !DB.profiles[DB.active]) DB.active = Object.keys(DB.profiles)[0] || null;
    Object.keys(DB.profiles).forEach((k) => { ensureP(DB.profiles[k]); if (syncDeck(DB.profiles[k])) upload = true; });
    writeLocal(upload || offline); syncState = upload ? 'pending' : 'ok';
    if (upload) push();
    if (offline) toast('Нет связи — работаю с кэшем');
    if (u.id !== 'demo-preview' && !isGuest()) { Cloud.sendVisits().catch(() => console.warn('Не удалось учесть переход по ссылке')); Cloud.sendAnswers(P()).catch(() => { /* повторим при следующем входе */ }); }
    if ((adopted || isGuest()) && P() && !Cloud.hasDestination()) toCards(); else route();
    if (window.Paid && !isGuest()) Paid.resume(); // возврат с оплаты
    if (adopted && !Cloud.hasDestination() && !Cloud.giftCode?.()) setTimeout(() => { if (user) Paid.welcomeTrial().catch(() => {}); }, 900);
    if (!adopted && !Cloud.hasDestination()) autoRecap();
  }

  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  async function init() {
    try {
      const J = (u) => fetch(u).then((x) => x.json());
      const [c, r, d, rd, wr, ls] = await Promise.all([J('data/content.json'), J('data/resources.json'), J('data/deck.json'), J('data/reading.json'), J('data/writing.json'), J('data/listening.json?v=20261218t').catch(() => LISTEN)]);
      try { LAUDIO = await J('data/listening_audio.json'); } catch (e) { LAUDIO = {}; }
      CONTENT = c; RES = r; DECK = d; DECKIDS = new Set(d.map((x) => x.id)); READ = rd; WRITING = wr; LISTEN = ls;
      if (wr && window.cleanPrompt) ['task1', 'task2', 'gt'].forEach((k) => (wr[k] || []).forEach((t) => { if (t.q) t.q = cleanPrompt(t.q); }));
      { const full = (ls.tests || []).filter((t) => t.parts.every((x) => LAUDIO[t.id + '/' + x.n])); if (full.length) LISTEN = Object.assign({}, ls, { tests: full }); } // тест показываем, только когда у всех его частей есть живая озвучка
    } catch (e) { $('#view').textContent = 'Не удалось загрузить данные: ' + e.message; return; }
    window.addEventListener('hashchange', () => route());
    if (!Cloud.available()) { $('#view').textContent = 'Не загрузилась библиотека входа. Обнови страницу.'; return; }
    Cloud.onAuth((ev) => { if (ev === 'SIGNED_OUT') { user = null; DB = { profiles: {}, active: null }; route(); } });
    initOnboarding();
    const ya = Cloud.yandexReturn ? await Cloud.yandexReturn() : null;
    if (ya && ya.user) { await start(ya.user); if (ya.passReset) toast('Вход через Яндекс подключён. Старый пароль больше не действует, новый можно задать через «Забыли пароль?»', 7000); return; }
    if (ya && ya.error) { if (readGuest() && window.Onboarding) return showOnboarding({ step: 'save', notice: ya.error.message }); skipOb = true; authNotice = ya.error.message; }
    try { session = await Cloud.session(); } catch (e) { session = null; }
    if (session && !obForce) await start(session.user);
    else if (!session && !Cloud.hasDestination() && guestDay() && readGuest() && window.OnboardingCore && OnboardingCore.wall(guestDay(), today())) showOnboarding({ step: 'save', wall: true });
    else route();
  }
  function writeInfo(id) {
    if (id === 'free') return { kind: segVal('fk'), q: ($('#wq') || {}).value || '' };
    let t; if ((t = WRITING.task2.find((x) => x.id === id))) return { kind: 't2', q: t.q || t.title };
    if ((t = WRITING.task1.find((x) => x.id === id))) return { kind: 't1', q: (t.q || t.title) + '\nDATA (' + t.kind + '): ' + dataText(t) };
    t = WRITING.gt.find((x) => x.id === id); return { kind: 'gt', q: t ? (t.q || t.title) : '' };
  }
  const wordKnown = (term) => { const k = term.toLowerCase(); return P().cards.some((c) => c.t && c.t.toLowerCase() === k && (c.seen || !DECKIDS.has(c.id))); };
  // Перевод слова: словарь приложения, затем онлайн (для блока «Слова из текста»)
  async function wordTr(term) {
    const lx = await lexLoad(); const w = term.toLowerCase();
    const forms = [w, w.replace(/ies$/, 'y'), w.replace(/(ch|sh|x|ss)es$/, '$1'), w.length > 3 && !/(ss|us|is|ws)$/.test(w) ? w.replace(/s$/, '') : w];
    const hit = forms.map((f) => lx[f] && lx[f][1]).find(Boolean); if (hit) return hit;
    try { return (await onlineTr(term)) || ''; } catch (er) { return ''; }
  }
  async function addFromReading(term, ctx) {
    const p = P(); if (wordKnown(term)) return 'dup';
    const tr = await wordTr(term);
    if (p !== P() || wordKnown(term)) return 'dup';
    const nc = addWordCard(p, term, tr || 'перевод не найден', ctx); nc.rd = 1; sess = null; save(); return nc.id;
  }
  function addDiagWords(list) {
    const p = P(); let n = 0;
    list.forEach((w) => { if (wordKnown(w.t)) return; addWordCard(p, w.t, w.ru, w.ex); n++; });
    if (n) { sess = null; save(); } return n;
  }
  const drillWords = (ids) => { cst.only = ids.slice(); cst.tab = 'drill'; cst.dmode = 'rev'; cst.dr = null; if (location.hash === '#cards') route(); else location.hash = '#cards'; };
  window.Ctx = { userId: () => user && user.id, drillWords, wordKnown, wordTr, writeInfo, addFromReading, findCardId: (term) => { const k = term.toLowerCase(); const c = P().cards.find((x) => x.t && x.t.toLowerCase() === k && !DECKIDS.has(x.id)); return c ? c.id : null; }, removeCard: (id) => { const p = P(); p.cards = p.cards.filter((c) => c.id !== id); sess = null; save(); }, addDiagWords, userId: () => user && user.id, P, save, paint, render: () => route(), head, back, esc, ico, toast, openSheet, closeSheet, today, uid, $, $$, E, route, get DECK() { return DECK; }, get READ() { return READ; }, get WRITING() { return WRITING; }, get LISTEN() { return LISTEN; }, get LAUDIO() { return LAUDIO; } };
  if (window.Next && Next.more.length) MORE.splice(MORE.length - 1, 0, ...Next.more);
  init();
})();
