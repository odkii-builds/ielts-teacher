/* Состояние клуба для плашки на «Сегодня» и окна клуба. Чистая функция: проверяется тестом. */
(function (root) {
  'use strict';
  const OPEN_AT = Date.UTC(2026, 11, 11, 9); // 11 декабря 2026, 12:00 МСК — набор во второй поток
  const LIMIT = 30;
  // Набор во второй поток закрыт 14 декабря 2026, 08:00 МСК; следующий поток стартует 17 января
  const CLOSE_AT = Date.UTC(2026, 11, 14, 5);
  const NEXT = '17 января';
  const ddmm = (ts) => new Date(ts + 3 * 36e5).toISOString().slice(5, 10).split('-').reverse().join('.');
  const hhmm = (ts) => new Date(ts + 3 * 36e5).toISOString().slice(11, 16);
  const left = (n) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'место' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'места' : 'мест');

  // s: { now, member, until, inList, hasTg, spots, discountUntil, sales }  sales: сервер открыл продажи
  // k: member | soon | list | tg | open | full
  function clubStatus(s) {
    const now = s.now || Date.now();
    if (s.member) return { k: 'member', chip: 'Ты в клубе', title: s.until > now ? 'Ты в клубе до ' + ddmm(s.until) : 'Ты в клубе',
      sub: (now < Date.UTC(2027, 0, 17, 9) ? 'Reading' : 'Listening') + '-спринт · чат и созвоны в Telegram' };
    if (now < OPEN_AT && !s.forceOpen && !s.sales) {
      if (s.inList && !s.hasTg) return { k: 'tg', chip: 'Набор 11.12 в 12:00', title: 'Добавь Telegram для клуба', sub: 'Иначе не сможем прислать приглашение' };
      if (s.inList) return { k: 'list', chip: 'Набор 11.12 в 12:00', title: 'Набор в Клуб 11 декабря в 12:00', sub: 'Ты в листе ожидания — пришлю ссылку первым' };
      if (now >= OPEN_AT - 3 * 36e5) { const m = Math.ceil((OPEN_AT - now) / 6e4); return { k: 'soon', chip: 'Набор 11.12 в 12:00', title: 'Набор в Клуб через ' + (m >= 60 ? Math.floor(m / 60) + ' ч ' : '') + (m % 60) + ' мин', sub: 'Reading-спринт и Premium внутри · 30 мест' }; }
      return { k: 'soon', chip: 'Набор 11.12 в 12:00', title: 'Клуб: набор 11 декабря в 12:00', sub: 'Reading-спринт и Premium внутри · 30 мест' };
    }
    if (now >= CLOSE_AT && !s.payLink && !s.sales) {
      if (s.inList && !s.hasTg) return { k: 'tg', chip: 'Поток ' + NEXT, title: 'Добавь Telegram для клуба', sub: 'Иначе не сможем прислать приглашение' };
      if (s.inList) return { k: 'list', chip: 'Поток ' + NEXT, title: 'Следующий поток Клуба — ' + NEXT, sub: 'Ты в листе ожидания — позову первым' };
      return { k: 'closed', chip: 'Набор закрыт', title: 'Следующий поток Клуба — ' + NEXT, sub: 'Встань в лист ожидания — позову первым' };
    }
    const spots = typeof s.spots === 'number' ? Math.max(0, LIMIT - s.spots) : null;
    if (spots === 0) return { k: 'full', chip: 'Мест нет', title: 'Места в Клубе закончились', sub: 'Запишись в лист — позову в следующий поток' };
    const sale = s.discountUntil > now;
    return { k: 'open', chip: 'Набор открыт', title: 'Набор в Клуб открыт',
      sub: (spots != null ? 'Осталось ' + left(spots) + ' · ' : '') + (sale ? '799 ₽ до ' + ddmm(s.discountUntil) + ' ' + hhmm(s.discountUntil) : 'Listening-спринт и Premium внутри') };
  }
  const api = { clubStatus, OPEN_AT, CLOSE_AT, NEXT, LIMIT };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.ClubState = api;
})(typeof window !== 'undefined' ? window : this);
