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
  // Защита от накруток: по экрану, языку и часовому поясу сервер отличает толпу с одного адреса от одного человека с десятью почтами
  const FP = ['signup_code', 'yandex_login', 'trial_start', 'review'];
  const print = () => { try { return [screen.width, screen.height, window.devicePixelRatio, navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.hardwareConcurrency].join('|'); } catch (e) { return ''; } };
  async function call(a, body) {
    if (FP.includes(a)) body = Object.assign({ fp: print() }, body);
    let r, j;
    // Облако отказало до запуска функции (много людей сразу): запрос не выполнялся, его можно спокойно повторить
    for (let i = 0; ; i++) {
      try { r = await fetch(API, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(Object.assign({ a }, body)) }); }
      catch (e) { throw new Error('Нет связи'); }
      j = {}; try { j = await r.json(); } catch (e) { /* ignore */ }
      if (r.status !== 429 || j.error || i >= 6) break;
      await new Promise((ok) => setTimeout(ok, 300 * 2 ** i * (0.5 + Math.random())));
    }
    if (r.status === 429 && !j.error) throw new Error('Сейчас очень много людей. Попробуй через минуту');
    if (r.status === 401 && body && body.token) { out(); }
    if (!r.ok || !j.ok) throw new Error(j.error || 'Ошибка ' + r.status);
    if (j.ent && j.ent.nostats === true) setEventFlag('1');
    return j;
  }
  function out() { try { localStorage.removeItem(TK); } catch (e) { /* ignore */ } subs.forEach((f) => f('SIGNED_OUT', null)); }
  const source = (query.get('src') || query.get('utm_source') || (query.get('gift') ? 'gift' : '')).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
  const destinations = ['today','placement','listening','reading','writing','review','recap','cards','premium','trial','club','gift','gifts'];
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
  // Метка чата из ссылки бота: после входа бот узнаёт, чей это аккаунт
  if (/^[a-f0-9]{16}$/.test(query.get('tg') || '')) { try { localStorage.setItem('ielts_tg', query.get('tg')); } catch (e) { /* ignore */ } }
  if (query.has('go')) link.go = destinations.includes(query.get('go')) ? query.get('go') : '';
  // Старые ссылки из директа приходят до загрузки профиля и онбординга.
  if (!query.has('go') && location.hash === '#trial') {
    link.go = 'trial';
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  // Подарок (?gift=КОД): код переживает вход и регистрацию; ielts_gift_want — человек уже нажал «Включить» и пошёл входить (в том числе в другой вкладке)
  if (query.get('gift')) { link.gift = query.get('gift').slice(0, 32); link.go = 'gift'; }
  saveLink();
  const giftWanted = () => { try { const o = JSON.parse(localStorage.getItem('ielts_gift_want') || 'null'); return o && o.t > Date.now() - 7 * 864e5 ? String(o.c) : ''; } catch (e) { return ''; } };
  const giftCode = () => link.gift || giftWanted();
  function giftWant(code) { link.gift = code; link.go = 'gift'; saveLink(); try { localStorage.setItem('ielts_gift_want', JSON.stringify({ c: code, t: Date.now() })); } catch (e) { /* ignore */ } }
  function giftClear() {
    link.gift = ''; if (link.go === 'gift') link.go = ''; saveLink();
    try { localStorage.removeItem('ielts_gift_want'); } catch (e) { /* ignore */ }
    dropParam('gift');
  }
  function dropParam(name) {
    if (!query.has(name) || typeof history === 'undefined') return;
    try { const url = new URL(location.href); url.searchParams.delete(name); history.replaceState(history.state, '', url.href); } catch (e) { /* адрес останется прежним */ }
  }
  // Ответы из знакомства сохраняем вместе с аккаунтом: один раз и снова, если изменились
  async function sendAnswers(p) {
    let tg = '', old = '', fresh = false;
    const uid = (who(tok()) || {}).id || '', key = 'ielts_oba_' + uid;
    try { tg = localStorage.getItem('ielts_tg') || ''; fresh = !!uid && localStorage.getItem('ielts_mailok') === uid; old = localStorage.getItem(key) || ''; } catch (e) { return; }
    const q = p && p.placement && p.placement.quick ? p.placement : null;
    const ob = p && (p.why || p.when) ? { why: p.why, when: p.when, target: p.target && p.target.overall, minutes: p.daily, band: q ? q.band : null, weak: q ? q.weak : [], ans: q ? q.ans : {} } : null;
    const sign = ob ? JSON.stringify(ob) : '';
    if (!tg && !fresh && (!ob || sign === old)) return;
    await call('ob_save', { token: tok(), ob: ob || undefined, tg: tg || undefined, mail: fresh ? 1 : undefined });
    try { localStorage.setItem(key, sign); if (fresh) localStorage.removeItem('ielts_mailok'); if (tg) localStorage.removeItem('ielts_tg'); } catch (e) { /* ignore */ }
  }
  const destination = () => link.go; // куда ведёт ссылка: можно посмотреть до входа, переход не тратится
  function takeDestination() {
    const go = link.go || (giftWanted() ? 'gift' : '');
    if (!go) return '';
    link.go = '';
    saveLink();
    if (go === 'gift') { link.gift = giftCode(); saveLink(); try { localStorage.removeItem('ielts_gift_want'); } catch (e) { /* ignore */ } dropParam('gift'); }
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
  // Вход через Яндекс ID: код + PKCE. Проверочные строки живут 10 минут, ответ с чужим state отбрасываем
  const YK = 'ielts_ya';
  const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rnd = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
  let yaId = null;
  const yandexId = () => yaId || (yaId = call('yandex_cfg', {}).then((j) => String(j.id || '')).catch((e) => { yaId = null; throw e; }));
  async function yandexStart(consent) {
    const id = await yandexId(); if (!id) throw new Error('Вход через Яндекс пока не включён');
    const state = rnd(), verifier = rnd();
    const hash = b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    localStorage.setItem(YK, JSON.stringify({ state, verifier, consent: !!consent, t: Date.now() }));
    const u = new URL('https://oauth.yandex.ru/authorize');
    u.search = new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: location.origin + '/', state, code_challenge: hash, code_challenge_method: 'S256' }).toString();
    location.assign(u.href);
  }
  async function yandexReturn() {
    const code = query.get('code'), state = query.get('state');
    if (!state || !(code || query.get('error'))) return null;
    let k = null; try { k = JSON.parse(localStorage.getItem(YK) || 'null'); localStorage.removeItem(YK); } catch (e) { /* ignore */ }
    const url = new URL(location.href); ['code', 'state', 'error', 'error_description', 'cid', 'scope'].forEach((x) => url.searchParams.delete(x));
    history.replaceState(history.state, '', url.href);
    if (!code) return { error: new Error('Вход через Яндекс отменён') };
    if (!k || k.state !== state || !(Date.now() - k.t < 6e5)) return { error: new Error('Вход через Яндекс не завершён. Попробуй ещё раз') };
    const r = await auth('yandex_login', { code, verifier: k.verifier, consent: k.consent });
    return r.error ? { error: r.error } : { user: r.data.session.user, passReset: !!r.data.passReset };
  }
  async function auth(a, email, password, code) {
    try {
      const ya = a === 'yandex_login', fresh = ya || a === 'signup';
      const j = await call(a, Object.assign(ya ? { ...email } : { email, password, code }, fresh ? { src: srcTag(), ref: refTag(), ob: (window.Usage && Usage.variant(null)) || undefined } : {}));
      try { localStorage.setItem(TK, j.token); } catch (e) { /* ignore */ }
      const session = { user: j.user, access_token: j.token };
      if (fresh && j.created === true) {
        // Новый аккаунт принял политику, где сказано о письмах про скидки и подарки: сообщим об этом серверу
        try { localStorage.setItem('ielts_mailok', j.user.id); } catch (e) { /* ignore */ }
        link.signup = link.pending[link.pending.length - 1] || ''; saveLink();
      }
      subs.forEach((f) => f('SIGNED_IN', session));
      return { data: { session, passReset: j.passReset === true }, error: null };
    } catch (e) { return { data: { session: null }, error: e }; }
  }
  return {
    yandexId, yandexStart, yandexReturn,
    // Знак Яндекса для кнопки входа
    yaMark: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fc3f1d"/><path d="M13.6 18.5h2.2V5.5h-3.2c-3.1 0-4.8 1.6-4.8 4 0 1.9.9 3 2.6 4.2l-2.9 4.8h2.4l3.2-5.4-1.1-.8c-1.4-.9-2-1.6-2-3.1 0-1.3.9-2.2 2.6-2.2h1z" fill="#fff"/></svg>',
    // Есть ли прямая цель у ссылки (?go=, подарок): тогда онбординг не показываем
    hasDestination: () => !!(link.go || giftCode()),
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
    async reviewPrompt() { return call('review_prompt', { token: tok() }); },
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
    // Состояние одного своего заказа: 'paid' | 'new' | null (не найден)
    async orderStatus(inv) { const o = (await call('my_orders', { token: tok(), inv })).orders.find((x) => x.inv === Number(inv)); return o ? o.status : null; },
    shouldSendEvent,
    sendVisits, sendAnswers, destination, takeDestination, giftCode, giftWant, giftClear,
    // Подарочные сертификаты: карточка по коду (и без входа), мои купленные, включить на своём аккаунте
    async giftInfo(code) { return call('gift_info', { code }); },
    async giftMine() { return call('gift_mine', { token: tok() }); },
    async giftRedeem(code) { return call('gift_redeem', { token: tok(), code }); },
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
// Кнопки PDF-плана (?src=pdf_...): обезличенный счётчик нажатий, работает и без входа
if (/^pdf_[a-z0-9_]{1,20}$/.test(comebackSource)) {
  window.Cloud.track([{ k: 'p', n: comebackSource }]).catch(() => console.warn('Не удалось учесть переход из плана'));
}
if (/^mail_back_[abc]$/.test(comebackSource)) {
  window.Cloud.ev(comebackSource).catch(() => console.warn('Не удалось учесть переход из письма'));
}
