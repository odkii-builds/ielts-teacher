/* Новая полка Reading: на главной только тексты в формате экзамена (meta.fmt 2), прежние видят те, кто их решал или купил.
 * Полный тест собирается из трёх текстов одного набора (meta.set, части A, B, C). Чистые функции: проверяются тестом. */
(function (root) {
  'use strict';
  const MIN = 3;
  const isNew = (x) => !!(x && x.meta && Number(x.meta.fmt) === 2);
  const isClub = (x) => !!(x && x.meta && x.meta.club);
  function split(items, reads) {
    const all = items || [], fresh = all.filter(isNew);
    if (fresh.length < MIN) return { on: false, items: all, old: [], next: null };
    const tried = new Set((reads || []).map((r) => r && r.id));
    const nx = fresh.filter((x) => x.open_at).sort((a, b) => a.open_at - b.open_at)[0];
    return {
      on: true,
      items: all.filter((x) => isNew(x) || isClub(x)),
      old: all.filter((x) => !isNew(x) && !isClub(x) && (x.access === 'owned' || tried.has(x.id))),
      next: nx ? { id: nx.id, at: nx.open_at } : null
    };
  }
  /** Полные наборы A+B+C: [{ set, items, open }] — open, если доступны все три текста. */
  function sets(items) {
    const by = new Map();
    (items || []).filter((x) => isNew(x) && x.meta.set).forEach((x) => { const k = Number(x.meta.set); by.set(k, (by.get(k) || []).concat(x)); });
    return [...by.keys()].sort((a, b) => a - b).map((k) => {
      const list = ['A', 'B', 'C'].map((c) => by.get(k).find((x) => x.meta.kind === c));
      return list.every(Boolean) ? { set: k, items: list, open: list.every((x) => x.access !== 'locked') } : null;
    }).filter(Boolean);
  }
  function compose(tests, set) {
    const order = tests.slice().sort((a, b) => (a.meta.kind < b.meta.kind ? -1 : 1));
    let next = 1;
    const parts = order.map((t) => {
      const map = new Map();
      t.groups.forEach((g) => g.items.forEach((i) => map.set(i.n, next++)));
      const m = (n) => (map.has(Number(n)) ? map.get(Number(n)) : Number(n));
      const groups = t.groups.map((g) => {
        const items = g.items.map((i) => Object.assign({}, i, { n: m(i.n) }, /^Gap \d+$/.test(i.q || '') ? { q: 'Gap ' + m(i.n) } : {}));
        const a = items[0].n, b = items[items.length - 1].n;
        const o = Object.assign({}, g, { items, title: a === b ? 'Question ' + a : b === a + 1 ? 'Questions ' + a + ' and ' + b : 'Questions ' + a + '–' + b });
        if (g.text) o.text = g.text.replace(/\((\d+)\) _____/g, (_, d) => '(' + m(d) + ') _____');
        if (g.diagram) o.diagram = Object.assign({}, g.diagram, { shapes: g.diagram.shapes.map((s) => (s.t === 'num' ? Object.assign({}, s, { n: m(s.n) }) : s)) });
        return o;
      });
      return { id: t.id, title: t.title, standfirst: (t.meta && t.meta.standfirst) || '', paras: t.paras, groups };
    });
    if (parts.length !== 3 || next !== 41) throw new Error('В полном тесте должно быть 3 текста и 40 вопросов, найдено ' + (next - 1));
    return { id: 'full-' + set, title: 'Полный тест ' + set, minutes: 60, parts };
  }
  const api = { split, sets, compose, isNew };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ReadingShelf = api;
}(typeof window !== 'undefined' ? window : globalThis));
