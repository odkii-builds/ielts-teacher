/* Обезличенная статистика: какие экраны и тесты открывают. Без id, почт и текстов; отправляется пачкой, не чаще раза в 30 секунд.
 * Не считаем демо, админа и устройства с ?nostats=1. Ошибки никогда не мешают приложению. */
(function (root) {
  'use strict';
  const EVERY = 30000, MAX = 50, KEY = 'ielts_usage';
  const TESTS = { read: 1, listen: 1, write: 1, mock: 1 };
  const SCREENS = ['today', 'reading', 'listening', 'writing', 'cards', 'speaking', 'progress', 'plan', 'errors', 'res', 'set', 'diag', 'study', 'placement', 'dictation', 'read', 'listen', 'write', 'mock', 'club-invite'];
  const ALIAS = { fix: 'errors', vw: 'cards', t2: 'writing' };
  // hash -> { screen, test }. club не считаем здесь: его считает открытие самого окна
  function parse(hash) {
    const [tab, sub] = String(hash || '').replace(/^#/, '').split('/');
    if (tab === 'club') return { screen: null, test: null };
    let screen = ALIAS[tab] || tab;
    if (tab === 'lib') screen = { R: 'reading', L: 'listening', W: 'writing' }[sub] || 'today';
    if (!SCREENS.includes(screen)) screen = 'today';
    return { screen, test: TESTS[tab] && sub && sub !== 'free' ? sub : null };
  }
  function create({ send, store, now = Date.now, later = setTimeout, user = () => null, off = () => false }) {
    let screens = new Map(), tests = new Map(), days = new Set(), steps = [], timer = null, sentAt = 0, route = '', test = null, started = false;
    const disabled = () => user() === 'demo-preview' || off();
    // первый раз за сутки (МСК) на этом устройстве; гости считаются отдельно
    const first = (name) => {
      const d = new Date(now() + 108e5).toISOString().slice(0, 10);
      let s = null; try { s = JSON.parse(store.getItem(KEY)); } catch (e) { /* нет хранилища */ }
      if (!s || s.d !== d) s = { d, n: [] };
      if (s.n.includes(name)) return false;
      s.n.push(name); try { store.setItem(KEY, JSON.stringify(s)); } catch (e) { return false; }
      return true;
    };
    function plan() { if (!timer) timer = later(flush, Math.max(EVERY - (now() - sentAt), 5000)); }
    function flush() {
      try {
        timer = null;
        if (disabled()) { screens.clear(); tests.clear(); days.clear(); steps = []; return; }
        const items = [];
        for (const k of days) { if (items.length >= MAX) break; items.push({ k: 'day' }); days.delete(k); }
        for (const [n, v] of screens) { if (items.length >= MAX) break; items.push({ k: 's', n, c: v.c, f: v.f }); screens.delete(n); }
        for (const [k, c] of tests) { if (items.length >= MAX) break; const [id, e] = k.split('|'); items.push({ k: 't', id, e, c }); tests.delete(k); }
        while (steps.length && items.length < MAX) items.push(steps.shift());
        if (!items.length) return;
        sentAt = now();
        Promise.resolve(send(items)).catch(() => {});
        if (screens.size || tests.size || steps.length) plan();
      } catch (e) { /* статистика не должна ломать приложение */ }
    }
    function screen(name) {
      try {
        if (disabled()) return;
        const g = user() ? '' : 'g:';
        const v = screens.get(name) || { c: 0, f: false };
        v.c++; v.f = first(g + name) || v.f; screens.set(name, v);
        if (first(g + 'day')) days.add(g + 'day');
        plan();
      } catch (e) { /* ignore */ }
    }
    function event(id, e) {
      try { if (disabled() || !id) return; const k = id + '|' + e; tests.set(k, (tests.get(k) || 0) + 1); plan(); } catch (x) { /* ignore */ }
    }
    // Знакомство: вариант первого экрана выбирается один раз на устройство, каждый шаг считается один раз
    const FK = 'ielts_ob_v', msk = () => new Date(now() + 108e5).toISOString().slice(0, 10);
    const ob = () => { try { const o = JSON.parse(store.getItem(FK)); return o && /^[abx]$/.test(o.v) && Array.isArray(o.n) ? o : null; } catch (e) { return null; } };
    function variant(rnd) {
      let o = ob();
      if (!o && rnd) { o = { v: rnd === 'x' ? 'x' : rnd() < 0.5 ? 'a' : 'b', d: msk(), n: [] }; try { store.setItem(FK, JSON.stringify(o)); } catch (e) { /* без хранилища не считаем, иначе будут повторы */ } }
      return o ? o.v : '';
    }
    function funnel(n) {
      try {
        const o = ob(); if (!o || disabled() || o.n.includes(n)) return;
        o.n.push(n); store.setItem(FK, JSON.stringify(o)); steps.push({ k: 'f', v: o.v, n }); plan();
      } catch (e) { /* ignore */ }
    }
    return {
      screen, flush, variant, funnel,
      // смена экрана; повторная отрисовка того же адреса не считается
      route(hash) {
        if (hash === route) return;
        route = hash;
        const o = ob(); if (o && o.d < msk()) funnel('back');
        const p = parse(hash);
        test = p.test; started = false;
        if (p.screen) screen(p.screen);
        if (test) event(test, 'open');
      },
      start() { if (test && !started) { started = true; event(test, 'start'); } },
      done(id) { event(id, 'done'); started = false; funnel('task'); },
    };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { create, parse }; return; }
  const u = create({
    send: (items) => root.Cloud && root.Cloud.track(items),
    store: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
    user: () => ((id) => (id === 'guest' ? null : id))((root.Ctx && root.Ctx.userId()) || null),
    off: () => { const e = root.Paid && root.Paid.ent && root.Paid.ent(); if (e && (e.admin || e.nostats)) return true; try { return localStorage.getItem('ev_off') === '1'; } catch (x) { return false; } },
  });
  // первый ответ в тесте: выбор варианта, ввод в поле или в текст эссе
  const answered = (ev) => { const t = ev.target; if (t && t.closest && t.closest('[data-q],[data-mcm],#wt')) u.start(); };
  ['input', 'change', 'click'].forEach((n) => document.addEventListener(n, answered, true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') u.flush(); });
  root.Usage = u;
})(typeof window !== 'undefined' ? window : globalThis);
