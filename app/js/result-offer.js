/* Экран результата: когда показывать оффер Premium, какой тест следующий, примерный band. Чистые функции: проверяются тестом. */
(function (root) {
  'use strict';
  const COPY = {
    R: { title: '🎉 Ты прошёл все бесплатные тексты', sub: 'В Premium ещё 50 текстов в формате экзамена' },
    L: { title: '🎉 Ты прошёл все бесплатные тесты по аудированию', sub: 'В Premium ещё полные тесты в формате экзамена' },
    W: { title: '🎉 Ты выполнил все бесплатные задания', sub: 'В Premium ещё задания и разбор эссе по критериям IELTS' }
  };
  const hasAccess = (ent) => !!(ent && (ent.prem || ent.club > 0));
  // leftFree: сколько бесплатных тестов раздела ещё не пройдено; null или undefined — неизвестно
  const offerDue = (sec, ent, leftFree) => !hasAccess(ent) && leftFree === 0;
  const offerCopy = (sec) => Object.assign({ cta: 'Открыть — 7 дней бесплатно' }, COPY[sec] || COPY.R);
  // items в порядке библиотеки; закрытые пропускаем. Сначала непройденный после текущего (по кругу), иначе просто следующий
  function nextTestId(items, doneIds, currentId) {
    const open = (items || []).filter((x) => x && x.access !== 'locked');
    const i = open.findIndex((x) => x.id === currentId);
    const order = open.slice(i + 1).concat(open.slice(0, i + 1)).filter((x) => x.id !== currentId);
    if (!order.length) return null;
    const done = new Set(doneIds || []);
    return order.find((x) => !done.has(x.id)) || order[0];
  }
  // band только примерный: вниз до 0.5
  const approxBand = (band, total) => (typeof band === 'number' && isFinite(band) ? (total === 40 ? band : Math.floor(band * 2) / 2) : null);
  const ringOffset = (raw, total, circ) => (total > 0 ? Math.round(circ * (1 - Math.min(1, raw / total)) * 100) / 100 : circ);
  const api = { hasAccess, offerDue, offerCopy, nextTestId, approxBand, ringOffset };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.ResultOffer = api;
})(typeof window !== 'undefined' ? window : this);
