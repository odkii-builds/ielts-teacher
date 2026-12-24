/* Подарить Premium: выбор срока, сертификат-картинка, «Мои подарки», включение по ссылке /?gift=CODE.
 * Продажа включена (GIFT_ON); реально продаём, только пока на сервере GIFT_SALES=1.
 * Включить уже купленный подарок можно всегда. Имена «Кому / От кого» рисуются на картинке и на сервер не уходят. */
window.Gift = (function () {
  'use strict';
  const GIFT_ON = true;
  // Продажа идёт, пока сервер отдаёт цены подарков (offer.gifts при GIFT_SALES=1); в демо — всегда
  const on = () => GIFT_ON && Paid.enabled && (!A().real() || !!A().offer().gifts);
  const PAY = 'https://pay.odkii-builds.ru', SITE = 'ielts.odkii-builds.ru', MAIL = '<a href="mailto:contact@odkii-builds.ru">contact@odkii-builds.ru</a>';
  const SKUS = [['gift1', 1], ['gift3', 3], ['gift6', 6]];
  const MASK = 'GIFT-••••-••••-••••';
  const A = () => Paid.giftApi();
  const $ = (id) => document.getElementById(id);
  const esc = (s) => A().H.esc(String(s));
  const term = (m) => m + (m === 1 ? ' месяц' : m < 5 ? ' месяца' : ' месяцев');
  const date = (t) => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, '');
  function norm(v) {
    const m = /^GIFT([A-HJKMNP-Z2-9]{12})$/.exec(String(v || '').toUpperCase().replace(/[\s—–-]/g, ''));
    return m ? 'GIFT-' + m[1].match(/.{4}/g).join('-') : '';
  }
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } return null; };
  // В превью ссылка ведёт на это же превью, в проде — на сайт
  const linkOf = (code) => (Paid.preview ? location.origin : 'https://' + SITE) + '/?gift=' + code;
  // Сообщение другу. Тот же текст без имени приходит покупателю на почту (backend/yc/gift.js, forward)
  const textOf = (g, n) => (n.to ? n.to + ', дарю' : 'Дарю') + ' тебе ' + term(g.months) + ' Premium в IELTS Teacher 🎁\nОткрой ссылку, войди или зарегистрируйся, и Premium включится:\n' + linkOf(g.code) + '\nЕсли ссылка не откроется, код: ' + g.code + ' (Настройки → Ввести код подарка)';

  // ---------- имена: только в этом браузере ----------
  const MAX = 20;
  const clean = (s) => Array.from(String(s || '').replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, MAX).join('').trim();
  const names = (inv) => { const n = (store('ielts_gift_names') || {})[inv] || {}; return { to: clean(n.to), from: clean(n.from) }; };
  function saveNames(inv, n) { const all = store('ielts_gift_names') || {}; all[inv] = n; store('ielts_gift_names', all); }

  // ---------- демо (превью без сервера) ----------
  const demo = () => store('ielts_gift_demo') || [];
  const inDemo = (code) => Paid.preview && demo().find((g) => g.code === code);
  function demoAdd(months) {
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', c = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => abc[x % 31]).join('');
    const g = { code: 'GIFT-' + c.match(/.{4}/g).join('-'), inv: Date.now(), months, ts: Date.now(), exp: Date.now() + 61 * 864e5, status: 'active' };
    store('ielts_gift_demo', [g].concat(demo())); return g;
  }

  // ---------- картинка ----------
  const IMG = {};
  const art = (m) => IMG[m] || (IMG[m] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { delete IMG[m]; rej(new Error('Картинка не загрузилась')); }; i.src = 'img/gift-' + m + '.webp?v=2'; }));
  // Файл 1296×1920: центральные 1080×1920 — сторис, 1296×1620 — пост 4:5. Плашка для текста в координатах файла.
  const PLATE = { x: 157, y: 1445, w: 982, h: 246 };
  async function draw(canvas, o) {
    const id = canvas._draw = (canvas._draw || 0) + 1;
    const [img] = await Promise.all([art(o.months), document.fonts.load('800 60px Inter', 'GIFT Кому IELTS Teacher')]);
    if (canvas._draw !== id) return false;
    const post = o.format === 'post', W = 1080, H = post ? 1350 : 1920, k = post ? 1080 / 1296 : 1, sx = post ? 0 : 108, sy = post ? 150 : 0;
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, sx, sy, W / k, H / k, 0, 0, W, H);
    const px = (PLATE.x - sx) * k, py = (PLATE.y - sy) * k, pw = PLATE.w * k, ph = PLATE.h * k, cx = px + pw / 2, max = pw - 84 * k;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(4,12,48,.45)'; c.shadowBlur = 10 * k; c.shadowOffsetY = 2 * k;
    const line = (t, y, size, weight, color, sp) => {
      if ('letterSpacing' in c) c.letterSpacing = (sp || 0) * k + 'px';
      let s = size * k; c.font = weight + ' ' + s + 'px Inter';
      const w = c.measureText(t).width; if (w > max) { s *= max / w; c.font = weight + ' ' + s + 'px Inter'; if (sp && 'letterSpacing' in c) c.letterSpacing = sp * k * max / w + 'px'; }
      c.fillStyle = color; c.fillText(t, cx, py + y * k);
    };
    // Логотип — правило бренда: Inter 800 italic, одна строка, −0.02em, белый, 58 px на ширину 1080
    const LOGO = 58;
    c.font = 'italic 800 ' + LOGO + 'px Inter'; if ('letterSpacing' in c) c.letterSpacing = -0.02 * LOGO + 'px';
    c.fillStyle = '#fff'; c.fillText('IELTS Teacher', (656 - sx) * k, (239 - sy) * k + LOGO * .36);
    const list = [clean(o.to) && 'Кому: ' + clean(o.to), clean(o.from) && 'От кого: ' + clean(o.from)].filter(Boolean), who = list.join('   ·   ');
    c.font = '600 ' + 36 * k + 'px Inter'; if ('letterSpacing' in c) c.letterSpacing = '0px';
    if (list.length === 2 && c.measureText(who).width > max) { // оба имени длинные: две строки, а не мелкий текст
      line(list[0], 52, 34, 600, '#fff'); line(list[1], 94, 34, 600, '#fff'); line(o.code || MASK, 166, 64, 800, '#fff', 1); line(SITE, 216, 31, 500, 'rgba(255,255,255,.88)');
    } else if (who) { line(who, 66, 36, 600, '#fff'); line(o.code || MASK, 148, 68, 800, '#fff', 1); line(SITE, 210, 34, 500, 'rgba(255,255,255,.88)'); }
    else { line(o.code || MASK, 124, 72, 800, '#fff', 1); line(SITE, 191, 37, 500, 'rgba(255,255,255,.88)'); }
    canvas.setAttribute('aria-label', ['Сертификат: ' + term(o.months) + ' Premium в подарок', who, o.code].filter(Boolean).join('. '));
    return true;
  }

  // ---------- вид ----------
  const css = document.createElement('style');
  css.textContent = '.gf-hero{position:relative;margin:0 auto 14px;width:min(100%,292px);border-radius:22px;overflow:hidden;background:#07133f;box-shadow:0 18px 40px -14px rgba(9,24,96,.55),0 0 0 1px rgba(120,150,255,.18);aspect-ratio:4/5}.gf-hero.st{width:min(64%,232px);aspect-ratio:9/16}.gf-hero canvas{display:block;width:100%;height:100%;opacity:0;transition:opacity .25s ease}.gf-hero.ok canvas{opacity:1}.gf-hero.off canvas{filter:grayscale(.85) brightness(.7)}' +
    '.gf-terms{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 12px}.gf-terms button{border:1.5px solid var(--line);background:var(--s);color:var(--fg);border-radius:16px;padding:10px 4px 9px;text-align:center;font:inherit;cursor:pointer;transition:border-color .2s,background .2s}.gf-terms button.on{border-color:var(--acc);background:rgba(79,134,255,.1)}.gf-terms span{display:block;font-size:13px;color:var(--mut)}.gf-terms button.on span{color:var(--fg)}.gf-terms b{display:block;font-size:18px;margin-top:2px;font-variant-numeric:tabular-nums}.gf-terms s{display:block;min-height:16px;font-size:12px;line-height:16px;color:var(--mut)}' +
    '.gf-names{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 8px}.gf-names label{position:relative;display:block;min-width:0;margin:0}.gf-names input{width:100%;margin:0;color:var(--fg)}.gf-names i{position:absolute;right:10px;bottom:3px;font:500 11px/1 Inter,system-ui,sans-serif;color:var(--mut);font-variant-numeric:tabular-nums;pointer-events:none}.gf-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gf-two .btn{margin:0!important;padding:0 8px;font-size:15px}.pd-recover{background:rgba(245,158,11,.14);color:var(--fg);border-radius:14px;padding:12px 14px;margin:0 0 14px;font-size:14.5px;line-height:1.4}' +
    '.ny-sale.gf-ban{padding:54px 18px 20px;background:radial-gradient(ellipse at 0 110%,rgba(61,123,255,.55) 0,transparent 62%),linear-gradient(100deg,#0b2a8a 0,#050f3c 62%,#040c34 100%)}.gf-ban .bx{position:absolute;z-index:-1;right:-10px;bottom:-12px;width:196px;height:155px;background:url(img/gift-ban.webp?v=1) center/contain no-repeat}.gf-ban strong{font-size:27px}.gf-ban .ny-sub{max-width:150px}button.pd-ban.pd-rb-gift{background:linear-gradient(100deg,#0b2a8a 0,#050f3c 62%,#040c34 100%);box-shadow:0 10px 22px -8px rgba(6,17,61,.5),0 2px 6px rgba(15,23,42,.14)}.pd-rb-gift:before{display:none}.pd-rb-gift .bx{position:absolute;right:-4px;top:-4px;width:132px;height:104px;background:url(img/gift-ban.webp?v=1) center/contain no-repeat}.pd-ban.pd-rb-gift b,.pd-ban.pd-rb-gift .s{max-width:calc(100% - 112px)}.pd-ban.pd-rb-gift .s{white-space:normal}@media(prefers-color-scheme:dark){button.pd-ban.pd-rb-gift{box-shadow:0 0 0 1px rgba(255,255,255,.1),0 12px 26px -8px rgba(0,0,0,.85)}}.gf-note{font-size:13px;color:var(--mut);margin:0 0 4px;text-align:center;line-height:1.4}.gf-legal{font-size:12px;color:var(--mut);text-align:center;margin:10px 0 0;line-height:1.45}.gf-c{text-align:center}.gf-c h2{margin:2px 0 6px;font-size:22px;line-height:1.2;text-wrap:balance}.gf-c h2::before{display:none!important}.gf-c p{margin:0 0 14px;color:var(--mut);text-wrap:pretty}' +
    '.gf-links{display:flex;justify-content:center;gap:18px;margin:12px 0 0}.gf-links button,.gf-link{background:none;border:0;color:var(--acc);font:inherit;font-size:14px;padding:6px;cursor:pointer}.gf-seg{max-width:232px;margin:0 auto 12px!important}.gf-code{width:100%;text-align:center;font-weight:700;letter-spacing:.04em;text-transform:uppercase}.gf-err{min-height:20px;margin:8px 0 0;color:#dc2626;font-size:14px;text-align:center}.gf-status{min-height:18px;margin:8px 0 0;font-size:13px;color:var(--mut);text-align:center}' +
    '.gf-row .th{flex:none;width:40px;height:50px;border-radius:9px;background:#07133f center/cover}.gf-row b,.gf-row .cd{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gf-row{gap:10px!important;padding:12px!important}.gf-row .cd{font-size:12.5px;letter-spacing:-.01em;color:var(--mut);font-variant-numeric:tabular-nums}.gf-tag{flex:none;font-size:12px;font-weight:600;padding:4px 8px;border-radius:999px;background:var(--s2);color:var(--mut)}.gf-tag.active{background:rgba(79,134,255,.15);color:var(--acc)}.gf-tag.used{background:rgba(34,197,94,.15);color:var(--ok)}' +
    '.gf-q{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;color:var(--fg);font:inherit;font-size:14.5px;text-align:left;padding:12px 2px;margin:0 0 8px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);cursor:pointer}.gf-q span{flex:1}.gf-q i{font-style:normal;color:var(--mut)}.gf-ok{width:64px;height:64px;margin:6px auto 14px;border-radius:50%;display:grid;place-items:center;background:var(--acc);color:#fff}.gf-ok svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.gf-hello{background:rgba(79,134,255,.12);border-radius:14px;padding:12px 14px;margin:14px 0 0;font-size:14.5px;text-align:left}' +
    '@media(max-width:350px){.gf-names{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.gf-hero canvas{transition:none}}';
  document.head.appendChild(css);
  const hero = (cls) => '<div class="gf-hero ' + (cls || '') + '" id="gfh"><canvas id="gfc" role="img"></canvas></div>';
  const paint = (o) => { const c = $('gfc'); if (!c) return Promise.resolve(false); return draw(c, o).then((ok) => { if (ok) $('gfh')?.classList.add('ok'); return ok; }); };
  const softPaint = (o) => paint(o).catch(() => { A().H.toast('Не удалось нарисовать сертификат. Проверь связь'); return false; });
  const inputs = (n) => '<div class="gf-names">' + [['gfto', 'Кому'], ['gffrom', 'От кого']].map(([id, t]) => '<label><input id="' + id + '" maxlength="' + MAX + '" autocomplete="off" placeholder="' + t + '" aria-label="' + t + '"><i></i></label>').join('') + '</div>';
  function bindNames(n, change) {
    const t = $('gfto'), f = $('gffrom'); if (!t) return; t.value = n.to; f.value = n.from;
    const count = () => [t, f].forEach((x) => { x.nextElementSibling.textContent = x.value.length >= 15 ? x.value.length + '/' + MAX : ''; });
    count(); t.oninput = f.oninput = () => { n.to = clean(t.value); n.from = clean(f.value); count(); change(); };
  }
  const dots = (h) => A().H.openSheet('<h2>' + h + '</h2><p class="pd-dots" style="text-align:center;margin:30px 0">&nbsp;<i></i><i></i><i></i></p>');
  function message(title, text, btn, act, extra) {
    A().H.openSheet('<div class="gf-c"><h2>' + esc(title) + '</h2><p>' + text + '</p></div><div class="stack"><button class="btn p" id="gfm">' + esc(btn) + '</button>' + (extra ? '<button class="btn" id="gfm2">' + esc(extra[0]) + '</button>' : '') + '</div>', () => {
      $('gfm').onclick = act || (() => A().H.closeSheet()); if (extra) $('gfm2').onclick = extra[1];
    });
  }

  // ---------- покупка ----------
  // Цены приходят с сервера (offer.gifts). В демо считаем их из цен Premium того же предложения.
  function prices() {
    const { offer, planOf } = A(), o = offer(); if (o.gifts) return o.gifts;
    const nine = (x) => Math.floor((x + 1) / 10) * 10 - 1;
    return SKUS.map(([sku, months]) => { const p = planOf(months === 1 ? 'prem' : 'prem3'), n = months === 6 ? 2 : 1; return { sku, months, price: nine(p.price * n), base: nine(p.base * n) }; });
  }
  const N0 = { to: '', from: '' }; // имена, введённые до оплаты
  // rec — вернулись без оплаты: тот же срок и имена, сверху короткая строка
  async function buy(sku, rec) {
    if (!GIFT_ON || !Paid.enabled) return;
    const { H, real, cta, loadOffer, ev } = A(); ev('gift_view');
    if (real()) await loadOffer(true);
    if (!on()) return H.toast('Сейчас сертификаты не продаются');
    if (rec && rec.inv) Object.assign(N0, names(rec.inv));
    const G = prices(); let sel = G.find((g) => g.sku === sku) || G[1];
    const terms = () => G.map((g) => '<button type="button" data-k="' + g.sku + '" class="' + (g === sel ? 'on' : '') + '" aria-pressed="' + (g === sel) + '"><span>' + term(g.months) + '</span><b>' + g.price + ' ₽</b>' + (G.some((x) => x.price < x.base) ? '<s>' + (g.price < g.base ? g.base + ' ₽' : '') + '</s>' : '') + '</button>').join('');
    H.openSheet((rec ? Paid.recoverNote : '') + '<h2>Подарить Premium</h2>' + hero() + '<div class="gf-terms" id="gft">' + terms() + '</div>' + inputs() +
      '<p class="gf-note">Имена необязательны, они появятся только на картинке. Сертификат с кодом придёт сразу после оплаты, включить его можно в течение 2 месяцев.</p>' +
      '<div class="pd-payw"><button class="btn pd-shine" id="gfpay">' + cta('Оплатить', sel.price + ' ₽') + '</button></div>' +
      '<div class="gf-links"><button type="button" id="gfmine">Мои подарки</button><button type="button" id="gfcode">У меня есть код</button></div>' +
      '<p class="gf-legal">Оплата через Robokassa, чек на e-mail. Промокоды на подарки не действуют. Нажимая «Оплатить», вы принимаете <a href="' + PAY + '/premium-info/#oferta" target="_blank" rel="noopener">оферту</a> и <a href="' + PAY + '/premium-info/#policy" target="_blank" rel="noopener">политику</a>.</p>', () => {
      const show = () => softPaint({ months: sel.months, format: 'post', ...N0 });
      show(); bindNames(N0, show);
      setTimeout(() => SKUS.forEach(([, m]) => art(m).catch(() => {})), 400);
      $('gft').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; sel = G.find((g) => g.sku === b.dataset.k); $('gft').innerHTML = terms(); $('gfpay').innerHTML = cta('Оплатить', sel.price + ' ₽'); show(); };
      $('gfmine').onclick = mine; $('gfcode').onclick = () => enter();
      $('gfpay').onclick = () => pay(sel);
    });
  }
  async function pay(g) {
    const { H, real, cta, ev } = A(), b = $('gfpay'); b.disabled = true;
    if (!real()) return H.openSheet('<h2>Демо-оплата</h2><p class="mut">В демо деньги не списываются. В реальной версии здесь откроется Robokassa.</p><div class="stack"><button class="btn p" id="gfd">Имитировать успешную оплату</button><button class="btn" id="gfx">Отмена</button></div>', () => {
      $('gfx').onclick = () => buy(g.sku, {});
      $('gfd').onclick = () => { const d = demoAdd(g.months); saveNames(d.inv, { ...N0 }); Paid.confetti(); cert(d, true); };
    });
    b.textContent = 'Открываем оплату…';
    try {
      if (await A().alreadyPaid()) return;
      const r = await Cloud.checkout(g.sku, '', { expected: g.price });
      saveNames(r.inv, { ...N0 }); store('ielts_pd_before', { gift: true, sku: g.sku, inv: r.inv, ts: Date.now() }); ev('gift_pay');
      A().leave(r.url, () => { b.disabled = false; b.innerHTML = cta('Оплатить', g.price + ' ₽'); });
    } catch (e) {
      const m = String(e.message || e); H.toast(m);
      if (/Цена изменилась/.test(m)) return buy(g.sku);
      b.disabled = false; b.innerHTML = cta('Оплатить', g.price + ' ₽');
    }
  }
  // Возврат с оплаты. Код создаёт сервер по уведомлению Robokassa, поэтому ждём его появления в «Моих подарках».
  const find = async (inv) => (await Cloud.giftMine()).gifts.find((g) => g.inv === inv);
  function got(g) { store('ielts_pd_before', null); A().ev('gift_paid'); Paid.confetti(); cert(g, true); }
  async function afterPay(before) {
    dots('Готовим сертификат');
    for (const t0 = Date.now(); Date.now() - t0 < 30000;) {
      try { const g = await find(before.inv); if (g) return got(g); } catch (e) { /* ещё раз */ }
      await new Promise((r) => setTimeout(r, 2000));
    }
    message('Оплата обрабатывается', 'Подтверждение от банка ещё не пришло. Сертификат придёт на почту и появится в «Моих подарках», обычно за несколько минут. Если через 15 минут его нет, напиши на ' + MAIL + ', номер заказа ' + Number(before.inv) + '.', 'Понятно');
  }

  // ---------- мой сертификат ----------
  const TAG = { active: 'Не включён', used: 'Включён', expired: 'Срок истёк', void: 'Отменён' };
  function cert(g, fresh) {
    const { H } = A(), n = names(g.inv), live = g.status === 'active'; let format = 'story', blob = null, seq = 0;
    H.openSheet('<div class="gf-c"><h2>' + (fresh ? 'Сертификат готов' : term(g.months) + ' Premium') + '</h2><p>' + (live ? 'Отправь его другу. Включить можно до ' + date(g.exp) + '.' : g.status === 'used' ? 'Подарок включён' + (g.used_ts ? ' ' + date(g.used_ts) : '') + '.' : g.status === 'void' ? 'Сертификат отменён. Вопросы: ' + MAIL + '.' : 'Срок закончился ' + date(g.exp) + '.') + '</p></div>' +
      hero('st' + (live ? '' : ' off')) + (live ? '<div class="seg gf-seg" id="gff"><button type="button" data-f="story" class="on">Вертикально</button><button type="button" data-f="post">Квадратнее</button></div>' + inputs() +
      '<div class="stack"><button class="btn p" id="gfsend" disabled>Отправить</button><div class="gf-two"><button class="btn" id="gfcopy">Скопировать текст</button><button class="btn" id="gfsave" disabled>Скачать картинку</button></div></div><p class="gf-status" id="gfs" role="status"></p><p class="gf-note">Код сработает один раз: не выкладывай картинку в открытый доступ.</p>' : '') +
      '<div class="gf-links"><button type="button" id="gfmine">Мои подарки</button></div>', () => {
      $('gfmine').onclick = mine;
      // PNG готовим заранее: iOS открывает «Поделиться» только сразу после нажатия
      const show = async () => {
        const id = ++seq, send = $('gfsend'); blob = null; if (send) send.disabled = $('gfsave').disabled = true;
        if (!await softPaint({ months: g.months, code: g.code, format, ...n }) || !live) return;
        $('gfc')?.toBlob((b) => { if (id !== seq || !b) return; blob = b; send.disabled = $('gfsave').disabled = false; }, 'image/png');
      };
      show(); if (!live) return;
      let t; bindNames(n, () => { saveNames(g.inv, n); clearTimeout(t); $('gfsend').disabled = $('gfsave').disabled = true; blob = null; t = setTimeout(show, 200); });
      $('gff').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; format = b.dataset.f; [...$('gff').children].forEach((x) => x.classList.toggle('on', x === b)); $('gfh').classList.toggle('st', format === 'story'); show(); };
      $('gfsend').onclick = () => send(g, blob, textOf(g, n));
      $('gfcopy').onclick = async () => { A().ev('gift_share'); say(await copy(textOf(g, n)) ? 'Текст со ссылкой и кодом скопирован' : textOf(g, n)); };
      $('gfsave').onclick = () => { if (blob) { download(g, blob); say('Картинка скачана'); } };
    });
  }
  const say = (t) => { const s = $('gfs'); if (s) s.textContent = t; };
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } }
  const fileName = (g) => 'ielts-premium-' + g.months + '.png';
  function download(g, png) { const a = document.createElement('a'), href = URL.createObjectURL(png); a.href = href; a.download = fileName(g); a.click(); setTimeout(() => URL.revokeObjectURL(href), 60000); }
  async function send(g, png, text) {
    if (!png) return;
    A().ev('gift_share');
    if (navigator.share && typeof File === 'function') {
      const files = [new File([png], fileName(g), { type: 'image/png' })];
      if (!navigator.canShare || navigator.canShare({ files })) {
        try { await navigator.share({ files, text }); say('Если картинка пришла без текста, скопируй его и отправь следом'); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
    }
    const copied = await copy(text); download(g, png);
    say(copied ? 'Картинка скачана, текст скопирован: вставь его в сообщение' : 'Картинка скачана. ' + text);
  }
  async function mine() {
    const { H, real } = A(); let L = [];
    if (real()) { dots('Мои подарки'); try { L = (await Cloud.giftMine()).gifts; } catch (e) { return message('Мои подарки', esc(e.message || e), 'Повторить', mine); } } else L = demo();
    const foot = '<div class="stack" style="margin-top:14px">' + (on() ? '<button class="btn' + (L.length ? '' : ' p') + '" id="gfnew">Подарить Premium</button>' : '') + '<button class="btn" id="gfx">Закрыть</button></div>';
    H.openSheet('<h2>Мои подарки</h2>' + (L.length ? '<div class="list">' + L.map((g, i) => { const n = names(g.inv); return '<button class="rowi gf-row" data-i="' + i + '"><span class="th" style="background-image:url(img/gift-' + Number(g.months) + '.webp?v=2)"></span><span class="grow"><b>' + term(g.months) + (n.to ? ' · ' + esc(n.to) : '') + '</b><span class="cd">' + esc(g.code) + '</span></span><span class="gf-tag ' + g.status + '">' + TAG[g.status] + '</span></button>'; }).join('') + '</div>' : '<p class="mut">Здесь появятся сертификаты, которые ты купишь: с кодом, ссылкой и отметкой, включил ли друг подарок.</p>') + foot, (el) => {
      el.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => cert(L[Number(b.dataset.i)]); });
      $('gfx').onclick = () => H.closeSheet(); if ($('gfnew')) $('gfnew').onclick = () => buy();
    });
  }

  // ---------- получатель ----------
  function enter(err, val) {
    A().H.openSheet('<div class="gf-c"><h2>Включить подарок</h2><p>Введи код с сертификата.</p></div><form id="gfform"><input id="gfi" class="gf-code" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="GIFT-XXXX-XXXX-XXXX" aria-label="Код сертификата"><p class="gf-err" id="gfe" role="alert"></p><button class="btn p" type="submit">Продолжить</button></form>', () => {
      $('gfi').value = val || ''; $('gfe').textContent = err || '';
      $('gfform').onsubmit = (e) => { e.preventDefault(); const c = norm($('gfi').value); if (!c) { $('gfe').textContent = 'Проверь код: GIFT и ещё 12 букв и цифр'; return; } open(c); };
    });
  }
  const signed = () => !!A().H.userId();
  async function open(raw) {
    if (!Paid.enabled) return;
    const { H, ev } = A(), code = norm(raw); if (!code) { Cloud.giftClear(); return message('Код не распознан', 'Проверь ссылку или введи код с сертификата вручную.', 'Ввести код', () => (signed() ? enter() : H.closeSheet())); }
    dots('Открываем подарок');
    let g; try { g = inDemo(code) || await Cloud.giftInfo(code); } catch (e) {
      const m = String(e.message || e);
      if (/Такого сертификата нет/.test(m)) { Cloud.giftClear(); return message('Такого сертификата нет', 'Проверь код: возможно, в нём опечатка. Если код верный, попроси друга прислать ссылку ещё раз.', signed() ? 'Ввести код' : 'Понятно', signed() ? () => enter('', code) : null); }
      return message('Не получилось открыть подарок', esc(m) + '. Код не потеряется.', 'Повторить', () => open(code));
    }
    if (g.status !== 'active') { Cloud.giftClear(); return stop(g); }
    if (signed()) ev('gift_open');
    H.openSheet('<div class="gf-c"><h2>Тебе подарили Premium</h2><p>' + term(g.months) + ': все тесты IELTS и до 3 разборов эссе в день.</p></div>' + hero() +
      '<div class="stack"><button class="btn pd-shine" id="gfon"><b>Включить Premium</b></button></div><p class="gf-err" id="gfe" role="alert"></p>' +
      '<p class="gf-note">' + (signed() ? 'Включится на аккаунте ' + esc(H.userEmail() || '') + '. Если Premium уже есть, дни прибавятся.' : 'Сначала войди или создай аккаунт, подарок сохранится.') + '</p>', () => {
      softPaint({ months: g.months, code, format: 'post' });
      $('gfon').onclick = () => (signed() ? redeem(g, code) : toAuth(g, code));
    });
  }
  function stop(g) {
    const used = g.status === 'used', T = used ? ['Подарок уже включён', 'Код срабатывает один раз. Если его включил не ты, спроси у того, кто прислал сертификат.'] : g.status === 'void' ? ['Сертификат отменён', 'Вопросы можно задать здесь: ' + MAIL + '.'] : ['Срок сертификата закончился', 'Включить его можно было до ' + date(g.exp) + '. Вопросы: ' + MAIL + '.'];
    A().H.openSheet('<div class="gf-c"><h2>' + T[0] + '</h2><p>' + T[1] + '</p></div>' + hero('off') + '<div class="stack"><button class="btn p" id="gfx">Понятно</button></div>', () => { softPaint({ months: g.months, code: g.code, format: 'post' }); $('gfx').onclick = () => A().H.closeSheet(); });
  }
  async function redeem(g, code) {
    const { H, real, fresh, ev, ent } = A(), b = $('gfon'); b.disabled = true; b.textContent = 'Включаем…';
    try {
      let r;
      if (inDemo(code)) { // демо: только в этом браузере
        const e = ent(), until = Math.max(Date.now(), Date.parse(e.premium_until || '') || 0) + g.months * 30 * 864e5;
        e.prem = true; e.premium_until = new Date(until).toISOString(); Paid.saveEnt(); store('ielts_gift_demo', demo().map((x) => (x.code === code ? { ...x, status: 'used', used_ts: Date.now() } : x)));
        r = { premium_until: e.premium_until };
      } else { if (!real()) throw new Error('В демо можно включить только демо-сертификат. Войди в аккаунт'); r = await Cloud.giftRedeem(code); }
      Cloud.giftClear(); ev('gift_on');
      if (real()) await fresh(true);
      H.openSheet('<div class="gf-c"><div class="gf-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><h2>Premium включён</h2><p>Доступ открыт до <b style="color:var(--fg)">' + date(r.premium_until) + '</b>. Все тесты чтения, аудирования и письма уже твои.</p></div><div class="stack"><button class="btn p" id="gfgo">Начать заниматься</button></div>', () => {
        $('gfgo').onclick = () => { H.closeSheet(); window.dispatchEvent(new HashChangeEvent('hashchange')); };
      });
      if (!r.already) Paid.confetti();
    } catch (e) { const err = $('gfe'); if (err) err.textContent = String(e.message || e); if ($('gfon')) { b.disabled = false; b.innerHTML = '<b>Включить Premium</b>'; } }
  }
  // Без аккаунта: код запоминаем (переживает вход, регистрацию с кодом из письма и другую вкладку), экран подарка вернётся после входа
  function toAuth(g, code) {
    Cloud.giftWant(code);
    hello('Подарок ждёт: ' + term(g.months) + ' Premium. Создай аккаунт или войди, и его можно будет включить.');
  }
  function hello(text) {
    A().H.closeSheet();
    const f = $('af'), tog = $('atog'); if (!f) return;
    if (!$('gfhello')) { const n = document.createElement('div'); n.id = 'gfhello'; n.className = 'gf-hello'; f.before(n); }
    $('gfhello').textContent = text;
    if (tog && /Создать/.test(tog.textContent)) tog.click();
  }
  let shown = false;
  function guest() {
    if (shown || !Paid.enabled) return;
    const c = Cloud.giftCode(), shop = !c && GIFT_ON && Cloud.destination && Cloud.destination() === 'gifts';
    if (!c && !shop) return;
    shown = true; setTimeout(() => (c ? open(c) : look()), 250);
  }
  // Ссылка на покупку без аккаунта: показываем сертификат и цены, вход просим только по кнопке.
  // Сервер отдаёт цены после входа, поэтому здесь новогодние цены до конца скидки, дальше обычные. Списываем всегда по цене сервера.
  const NY_END = Date.parse('2027-01-07T20:59:00Z'), LIST = [['gift1', 1, 349, 499], ['gift3', 3, 699, 999], ['gift6', 6, 1389, 1989]];
  const listed = (now) => LIST.map(([sku, months, ny, base]) => ({ sku, months, price: now < NY_END ? ny : base, base }));
  function look() {
    const { H } = A(), G = listed(Date.now()); let sel = G[1];
    const terms = () => G.map((g) => '<button type="button" data-k="' + g.sku + '" class="' + (g === sel ? 'on' : '') + '" aria-pressed="' + (g === sel) + '"><span>' + term(g.months) + '</span><b>' + g.price + ' ₽</b>' + (g.price < g.base ? '<s>' + g.base + ' ₽</s>' : '') + '</button>').join('');
    H.openSheet('<h2>Подарить Premium</h2>' + hero() + '<div class="gf-terms" id="gft">' + terms() + '</div>' +
      '<p class="gf-note">Внутри все тесты Listening и Reading, задания Writing и до 3 разборов эссе в день. Друг включит подарок, когда захочет, в течение 2 месяцев.</p>' +
      '<div class="stack"><button class="btn pd-shine" id="gfgo"><b>Подарить</b></button></div>' +
      '<p class="gf-note" style="margin-top:12px">Дальше попросим войти или создать аккаунт: сертификат придёт туда.</p>', () => {
      const show = () => softPaint({ months: sel.months, format: 'post', ...N0 });
      show();
      $('gft').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; sel = G.find((g) => g.sku === b.dataset.k); $('gft').innerHTML = terms(); show(); };
      $('gfgo').onclick = () => { store('ielts_gift_sku', sel.sku); hello('Подарок выбран: ' + term(sel.months) + ' Premium. Войди или создай аккаунт, и можно будет его оплатить.'); };
    });
  }

  // Новый человек: подарок поверх анкеты, один раз за загрузку
  let greeted = false;
  function welcome() { const c = Cloud.giftCode(); if (!c || greeted || !Paid.enabled) return; greeted = true; setTimeout(() => open(c), 400); }

  return {
    on, buy, mine, open, enter, cert, afterPay, norm, clean, textOf, welcome, guest, prices, _listed: listed, _draw: draw,
    // #gift — подарок из ссылки, #gifts — покупка
    route(tab) { if (tab === 'gifts') { const k = store('ielts_gift_sku'); store('ielts_gift_sku', null); return buy(k); } const c = Cloud.giftCode(); return c ? open(c) : enter(); },
    // Строки в «Настройках»: купить (пока продаётся) и ввести код (всегда)
    settingsHtml() {
      const row = (id, t, d) => '<button class="rowi" id="' + id + '"><span class="grow">' + t + '<div class="mut" style="margin-top:2px">' + d + '</div></span><svg class="i chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>';
      return !Paid.enabled ? '' : '<div class="list" style="margin-top:10px">' + (on() ? row('giftrow', 'Подарить Premium', 'Сертификат другу на 1, 3 или 6 месяцев') : '') + row('giftcode', 'Ввести код подарка', 'Если тебе прислали сертификат') + '</div>';
    },
    settings(el) {
      if (!el) return;
      const show = () => { if (!el.isConnected) return; el.innerHTML = this.settingsHtml(); if ($('giftrow')) $('giftrow').onclick = () => buy(); if ($('giftcode')) $('giftcode').onclick = () => enter(); };
      show(); if (Paid.enabled) A().loadOffer().then(show);
    },
    // Баннеры ротации: большой на «Сегодня», маленький на разделах
    banner: (where) => (where === 'today' ? '<button class="ny-sale gf-ban" data-pdb="today" data-rot="gift"><span class="bx" aria-hidden="true"></span>' + Paid.nyFx() + '<strong>Подари Premium</strong><span class="ny-sub">Другу, который готовится к IELTS</span><span class="ny-go">Выбрать подарок</span></button>'
      : '<button class="pd-ban pd-rb pd-rb-gift" data-pdb="' + where + '" data-rot="gift"><span class="bx" aria-hidden="true"></span><b>Подари Premium</b><span class="s">Другу, который готовится к IELTS</span></button>'),
    paywallRow: () => (on() ? '<button type="button" class="gf-q" id="pdgift"><span>Подарить Premium другу</span><i>1, 3 или 6 месяцев ›</i></button>' : ''),
  };
}());
