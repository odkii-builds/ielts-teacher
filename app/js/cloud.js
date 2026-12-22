/* Облако: собственный API (Yandex Cloud Function + YDB, серверы в РФ). Токен — в localStorage.
 * Интерфейс совместим с прежним: signIn/signUp/signOut/session/onAuth/pull/push. Запросы — простые POST (text/plain), без preflight. */
window.Cloud = (function () {
  'use strict';
  const API = 'https://functions.yandexcloud.net/d4ea11hmfpfku2eldtqo';
  const TK = 'ielts_tok';
  const subs = [];
  let lastSent = '';
  const shouldSendEvent = flag => flag !== '1';
  let pageEventFlag;
  function setEventFlag(flag) {
    try {
      if (flag === '1') localStorage.setItem('ev_off', flag);
      else localStorage.removeItem('ev_off');
      pageEventFlag = undefined;
    } catch (e) { pageEventFlag = flag; }
  }
  function eventFlag() {
    if (pageEventFlag !== undefined) return pageEventFlag;
    try { return localStorage.getItem('ev_off'); } catch (e) { return null; }
  }
  const query = new URLSearchParams(location.search);
  const nostats = query.get('nostats');
  if (nostats === '1' || nostats === '0') setEventFlag(nostats);
  const tok = () => { try { return localStorage.getItem(TK); } catch (e) { return null; } };
  function who(t) {
    try { const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.exp > Date.now() ? { id: p.sub, email: p.em } : null; } catch (e) { return null; }
  }
  async function call(a, body) {
    let r;
    try { r = await fetch(API, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(Object.assign({ a }, body)) }); }
    catch (e) { throw new Error('Нет связи'); }
    let j = {}; try { j = await r.json(); } catch (e) { /* ignore */ }
    if (r.status === 401 && body && body.token) { out(); }
    if (!r.ok || !j.ok) throw new Error(j.error || 'Ошибка ' + r.status);
    if (j.ent && j.ent.nostats === true) setEventFlag('1');
    return j;
  }
  function out() { try { localStorage.removeItem(TK); } catch (e) { /* ignore */ } subs.forEach((f) => f('SIGNED_OUT', null)); }
  const source = (query.get('src') || query.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
  const destinations = ['today','placement','listening','reading','writing','cards','premium','trial','club'];
  let link = { pending: [], sent: [], signup: '', go: '' };
  try {
    const saved = JSON.parse(sessionStorage.getItem('ielts_link') || 'null');
    if (saved && Array.isArray(saved.pending) && Array.isArray(saved.sent)) link = saved;
  } catch (e) { /* Хранилище недоступно: используем состояние страницы. */ }
  function saveLink() {
    try { sessionStorage.setItem('ielts_link', JSON.stringify(link)); } catch (e) { /* Состояние остаётся в памяти. */ }
  }
  if (source && !link.sent.includes(source)) {
    link.pending = link.pending.filter(tag => tag !== source).concat(source);
  }
  if (query.has('go')) link.go = destinations.includes(query.get('go')) ? query.get('go') : '';
  // Старые ссылки из директа приходят до загрузки профиля и онбординга.
  if (!query.has('go') && location.hash === '#trial') {
    link.go = 'trial';
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  saveLink();
  function takeDestination() {
    const go = link.go;
    if (!go) return '';
    link.go = '';
    saveLink();
    if (query.has('go') && typeof history !== 'undefined') {
      try {
        const url = new URL(location.href);
        url.searchParams.delete('go');
        history.replaceState(history.state, '', url.href);
      } catch (e) { /* Переход доступен и без History API. */ }
    }
    return destinations.includes(go) ? go : '';
  }
  let sending = false;
  async function sendVisits() {
    if (sending || !tok()) return;
    sending = true;
    try {
      while (link.pending.length && tok()) {
        const tag = link.pending[0];
        if (shouldSendEvent(eventFlag())) await call('ev', {token: tok(), k: 'visit_' + tag, signup: tag === link.signup});
        link.pending.shift();
        link.sent.push(tag);
        if (tag === link.signup) link.signup = '';
        saveLink();
      }
    } finally { sending = false; }
  }
  // Метка источника из ссылки (?src=ig_teacher): запоминаем первую на 30 дней, отправляем при регистрации
  try { const old = JSON.parse(localStorage.getItem('ielts_src') || 'null');
    if (source && !(old && old.t > Date.now() - 30 * 864e5)) localStorage.setItem('ielts_src', JSON.stringify({ s: source, t: Date.now() })); } catch (e) { /* ignore */ }
  // Приглашение друга (?ref=код): тоже 30 дней, отправляем при регистрации
  try { const r = /[?&]ref=([a-z0-9]{8})(?:&|$)/i.exec(location.search); if (r) localStorage.setItem('ielts_ref', JSON.stringify({ s: r[1].toLowerCase(), t: Date.now() })); } catch (e) { /* ignore */ }
  const refTag = () => { try { const o = JSON.parse(localStorage.getItem('ielts_ref') || 'null'); return o && o.t > Date.now() - 30 * 864e5 ? o.s : ''; } catch (e) { return ''; } };
  const srcTag = () => { try { const o = JSON.parse(localStorage.getItem('ielts_src') || 'null'); return o && o.t > Date.now() - 30 * 864e5 ? o.s : ''; } catch (e) { return ''; } };
  async function auth(a, email, password, code) {
    try {
      const j = await call(a, a === 'signup' ? { email, password, code, src: srcTag(), ref: refTag() } : { email, password, code });
      try { localStorage.setItem(TK, j.token); } catch (e) { /* ignore */ }
      const session = { user: j.user, access_token: j.token };
      if (a === 'signup' && j.created === true) { link.signup = link.pending[link.pending.length - 1] || ''; saveLink(); }
      subs.forEach((f) => f('SIGNED_IN', session));
      return { data: { session }, error: null };
    } catch (e) { return { data: { session: null }, error: e }; }
  }
  return {
    available: () => true,
    async session() { const t = tok(), u = t && who(t); return u ? { user: u, access_token: t } : null; },
    resetCode: email => call('reset_code', { email }),
    resetPassword: (email, password, code) => auth('reset_password', email, password, code),
    signIn: (email, password) => auth('login', email, password),
    signUp: (email, password, code) => auth('signup', email, password, code),
    // Шаг 1 регистрации: сервер сам решает, нужен ли код (required) и отправляет письмо
    async signupCode(email) { return call('signup_code', { email }); },
    async signOut() { out(); },
    onAuth: (fn) => { subs.push(fn); },
    // Права и баланс ИИ-проверок — всегда с сервера (источник истины)
    async me() { return (await call('me', { token: tok() })).ent; },
    // Расширенный разбор эссе (сервер: проверка прав, списание, Groq, возврат при ошибке)
    async review(p) { return call('review', Object.assign({ token: tok() }, p)); },
    // Покупки: предложение и цены с сервера, проверка промокода, заказ (возвращает ссылку на оплату), мои покупки, счётчики воронки
    async offer(code) { return call('offer', { token: tok(), code: code || undefined }); },
    // Закрытые тесты: каталог раздела (L/R/W), тело теста при доступе, открыть тест за единицу пакета
    async catalog(sec) { return call('catalog', { token: tok(), sec }); },
    async item(id) { return call('item_get', { token: tok(), id }); },
    async unlock(id) { return call('item_unlock', { token: tok(), id }); },
    async promoCheck(code, sku) { return call('promo_check', { token: tok(), code, sku }); },
    async checkout(sku, promo, club) { return call('checkout', { token: tok(), sku, ...club, promo: promo || undefined }); },
    async myOrders() { return call('my_orders', { token: tok() }); },
    shouldSendEvent,
    sendVisits, takeDestination,
    async ev(k) {
      if (!shouldSendEvent(eventFlag())) return { ok: true, skipped: true };
      return call('ev', { token: tok(), k });
    },
    // Обезличенная статистика: ответ не читаем, ошибки не мешают приложению
    async track(items) {
      await fetch(API, { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ a: 'track', token: tok() || undefined, items }) });
    },
    async trial(dev) { return call('trial_start', { token: tok(), dev }); },
    async refInfo() { return call('ref_info', { token: tok() }); },
    async tgLink() { return call('tg_link', { token: tok() }); },
    // Лист ожидания клуба: join=true встаёт в очередь (повтор безопасен), join=false только статус.
    // tg: ник Telegram «@ник» (при join обязателен; уже записанным его можно добавить или поменять)
    async clubWait(join, tg) { return call('club_wait', { token: tok(), join: !!join, tg: tg || undefined }); },
    async clubInvitation(accept) { return call('club_invitation', {token: tok(), accept}); },
    async pull() {
      const j = await call('pull', { token: tok() });
      return j.row || null;
    },
    async push(uid, obj) {
      const s = JSON.stringify(obj);
      if (s === lastSent) return; // ничего не изменилось — не тратим запрос
      await call('push', { token: tok(), data: obj });
      lastSent = s;
    },
  };
})();
const comebackSource = new URLSearchParams(location.search).get('src');
if (/^mail_back_[abc]$/.test(comebackSource)) {
  window.Cloud.ev(comebackSource).catch(() => console.warn('Не удалось учесть переход из письма'));
}
