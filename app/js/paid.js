/* Платный ИИ-разбор. В проде (ielts.odkii-builds.ru) выключен, пока LIVE = false: включается только после «да» владельца
 * (Robokassa активна, уведомление РКН принято, оферта актуальна). См. docs/RELEASE-GATE.md.
 * Превью (закрытый адрес, localhost): демо-пример без запросов либо «Реальный ИИ» (сервер, Groq, оплата Robokassa в тестовом режиме).
 * Цены, права, списание и начисление считает только сервер; клиент показывает. */
window.Paid = (function () {
  'use strict';
  const host = location.hostname;
  const LIVE = true; // включение в проде: только по явному решению владельца (release gate)
  const PROD = /(^|\.)odkii-builds\.ru$/.test(host);
  // Превью: закрытые предпросмотры приватного репозитория (вход только для участников workspace), localhost
  const PREVIEW = /^ielts-pay-info-[a-z0-9-]+\.onreza\.app$/.test(host) || /\.vercel\.app$/.test(host) || host === 'localhost' || host === '127.0.0.1';
  const enabled = PROD ? LIVE : PREVIEW;
  const KEY = 'ielts_demo_ent';
  const DEF = { free: 1, credits: 0, prem: false, ban: false, used: 0 };
  let H = null, ent = Object.assign({}, DEF);
  try { const s = localStorage.getItem(KEY); if (s) ent = Object.assign({}, DEF, JSON.parse(s)); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ent)); updateBadge(); } catch (e) { /* ignore */ } };
  const PAY = 'https://pay.odkii-builds.ru';
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } return null; };
  const DAY = 864e5, PROMO_DAYS = 7;

  // ---------- демо-пример разбора (не от реального ИИ) ----------
  const SAMPLE_Q = 'Some people believe that university education should be free for everyone. To what extent do you agree or disagree?';
  const SAMPLE = [
    'Nowadays, many people argue that university education must be free for everyone. In my opinion, I partly agree with this statement, because free education has some advantages, but it also have disadvantages.',
    'Firstly, free universities would help poor families. Many talented students can not study because tuition fees are very expensive, and their parents has not enough money. If the government pay for education, this students will get a chance to improve their life and later bring more benefit to the society.',
    'However, there is a problem too. Government budget is limited, so free education may reduce the quality of teaching. For example, in some countries where universities are free, classes are overcrowded and there are not enough modern equipment.',
    'In conclusion, I think that education should be free only for the best students, and others should pay a part of the cost.',
  ];
  const CRIT = [['Task Response', 6.0], ['Coherence & Cohesion', 6.0], ['Lexical Resource', 5.5], ['Grammatical Range & Accuracy', 5.5]];
  const FIX2 = [
    ['can not', 'cannot', 'Пишется слитно.'],
    ['very expensive', 'too high', 'Про цену обучения говорят tuition fees are high; expensive сочетается с вещами и услугами, а very — слабое усиление.'],
    ['their parents has not enough money', 'their parents do not have enough money', 'Подлежащее parents во множественном числе: do have. Отрицание строится через do not have, а не has not.'],
    ['If the government pay', 'If the government pays', 'После the government глагол в 3-м лице единственного числа: pays.'],
    ['this students', 'these students', 'Множественное число: these.'],
    ['improve their life', 'improve their lives', 'У their (мн. число) жизни — во мн. числе: lives.'],
    ['bring more benefit to the society', 'contribute more to society', 'Устойчивое сочетание: contribute to society, без the.'],
  ];
  const FIX2_TEXT = 'Firstly, free universities would help low-income families. Many talented students cannot study because tuition fees are too high and their parents do not have enough money. If the government pays for education, these students will get a chance to improve their lives and later contribute more to society.';
  const ALLFIX = [
    ['it also have disadvantages', 'it also has disadvantages', 'GRA', 'Абзац 1'],
    ['In my opinion, I partly agree', 'I partly agree', 'LR', 'Абзац 1: «In my opinion» и «I agree» дублируют друг друга'],
    ['Government budget is limited', 'A government’s budget is finite', 'GRA', 'Абзац 3: нужен артикль и притяжательная форма'],
    ['there are not enough modern equipment', 'there is not enough modern equipment', 'GRA', 'Абзац 3: equipment — неисчисляемое'],
    ['pay a part of the cost', 'pay part of the cost', 'GRA', 'Абзац 4'],
  ];
  const BAND7 = [
    'Nowadays, many people argue that university education should be free for everyone. I partly agree with this view, since free tuition has clear advantages, but it also has serious drawbacks.',
    'Firstly, free universities would support low-income families. Many talented students cannot study because tuition fees are too high and their parents cannot afford them. If the government pays for higher education, these students will have a chance to improve their lives and later contribute more to society.',
    'However, there is a drawback. A government’s budget is finite, so free education may lower the quality of teaching. For example, in some countries where universities are free, classes are overcrowded and there is not enough modern equipment.',
    'In conclusion, I believe that education should be free only for the strongest students, while the others should pay part of the cost.',
  ];
  const VOCAB = [['help', 'support / assist'], ['very expensive', 'prohibitively high'], ['bring benefit', 'contribute'], ['problem', 'drawback / downside'], ['limited', 'finite / restricted'], ['good students', 'academically strong students']];

  let DAILY = 3; const MONTHLY = 40; // Premium: в сутки и за календарный месяц (по Москве); источник истины — сервер
  // Предложение (цены и фаза) в реальном режиме приходит с сервера (Cloud.offer). Демо повторяет серверные правила этапа 1:
  // базовые цены, скидка запуска выключена; в демо-панели её можно включить, чтобы посмотреть вид.
  const BASE = { prem: 499, prem3: 999, one: 99, five: 299, l5: 149, l10: 249, r5: 149, r10: 249, w5: 149, w10: 249 }, LAUNCH = { prem: 299, prem3: 899, one: 59, five: 179, l5: 89, l10: 149, r5: 89, r10: 149, w5: 89, w10: 149 };
  let OFFER = null; // { phase, ends, plans:[{sku, price, base}] }
  const promoStart = () => { let v = Number(LS('ielts_pd_promo')); if (!v) { v = Date.now(); LS('ielts_pd_promo', String(v)); } return v; };
  const demoOffer = () => { const on = LS('ielts_pd_force') === 'launch' && Date.now() < promoStart() + PROMO_DAYS * DAY; return { phase: on ? 'launch' : 'base', ends: on ? promoStart() + PROMO_DAYS * DAY : null, plans: Object.keys(BASE).map((k) => { const first = /^[lrw]5$/.test(k) && !ent.firstp && !on; return { sku: k, price: first ? 99 : on ? LAUNCH[k] : BASE[k], base: BASE[k], why: first ? 'first' : on ? 'launch' : 'base' }; }), personal: on ? null : { code: 'DEMO_PROMO', pct: 30, ends: Date.now() + 3 * DAY, applied: LS('ielts_pd_pers') === '1' } }; };
  // Цены с сервера держим заранее (и в памяти телефона), чтобы любая кнопка сразу показывала цену со скидкой запуска
  try { const c = JSON.parse(LS('ielts_pd_offer') || 'null'); if (c && c.t > Date.now() - 6 * 36e5 && c.o && (!c.o.ends || c.o.ends > Date.now())) OFFER = c.o; } catch (e) { /* ignore */ }
  let offerAt = 0;
  async function loadOffer(force) {
    if (!real() || !window.Cloud || !Cloud.offer) return;
    if (!force && Date.now() - offerAt < 60000) return;
    try { const o = (await Cloud.offer(LS('ielts_pd_pcode') || '')).offer; if (o) { OFFER = o; offerAt = Date.now(); LS('ielts_pd_offer', JSON.stringify({ t: Date.now(), o })); } } catch (e) { /* ignore */ }
  }
  const offer = () => OFFER?.ny && Date.now() >= Date.parse(OFFER.ny.until) ? demoOffer() : (OFFER && OFFER.ends && OFFER.ends < Date.now() && OFFER.phase === 'launch' ? demoOffer() : OFFER || demoOffer());
  const phase = () => offer().phase;
  const planOf = (k) => offer().plans.find((x) => x.sku === k) || { sku: k, price: BASE[k], base: BASE[k] };
  let PROMO = null; // { code, sku, price } после проверки на сервере
  const demoPers = (k) => (!real() && LS('ielts_pd_pers') === '1' && phase() !== 'launch' ? Math.min(planOf(k).price, Math.floor((BASE[k] * 0.7 + 1) / 10) * 10 - 1) : null);
  const price = (k) => {
    const plan = planOf(k);
    if (k === 'club' && offer().club_discount_until && Date.now() >= offer().club_discount_until) return plan.base;
    return PROMO && PROMO.sku === k ? PROMO.price : demoPers(k) || plan.price;
  };
  const off = (k) => Math.round(100 - price(k) / planOf(k).base * 100);
  const leftTxt = () => { let ms = (offer().ends || 0) - Date.now(); if (ms < 0) ms = 0; const d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4), sc = Math.floor(ms % 6e4 / 1e3); const z = (n) => String(n).padStart(2, '0'); return (d ? d + ' д ' : '') + z(h) + ':' + z(m) + ':' + z(sc); };
  // Честный таймер: только когда сервер вернул действующую скидку запуска с датой окончания
  const promoPill = () => (phase() === 'launch' && offer().ends ? '<span class="pd-promo" data-t="1">Цена запуска · ещё <b>' + leftTxt() + '</b></span>' : '');
  let tick = null;
  function startTick() { clearInterval(tick); tick = setInterval(() => { const e = document.querySelector('[data-t] b'); if (!e) { clearInterval(tick); return; } e.textContent = leftTxt(); }, 1000); }
  const goal = () => { const g = Number(H && H.target && H.target()); return g >= 4 && g <= 9 ? g : 7; };
  const gs = () => goal().toFixed(1);
  const TYPES = [['Грамматика', 8], ['Лексика', 3], ['Орфография', 1]];
  const PARAS = [
    ['Абзац 1 · вступление', 'Позиция названа сразу, это плюс. Но «In my opinion, I partly agree» дублирует мысль, а «free education has some advantages» слишком общо: назовите, какие именно.'],
    ['Абзац 2 · довод «за»', 'Хороший довод про семьи с низким доходом. Не хватает конкретики: цифра или пример сделали бы его на уровень убедительнее.'],
    ['Абзац 3 · довод «против»', 'Мысль про качество обучения понятна, но пример «in some countries» размыт. Назовите тип страны или систему.'],
    ['Абзац 4 · вывод', 'Здесь появляется идея «бесплатно только для лучших», которой не было в основной части. Эксперт заметит это как нелогичность.']
  ];
  const STEPS = [['Согласование подлежащего и сказуемого', 'ещё +0.5 к Grammatical Range & Accuracy', '15 минут'], ['Развернуть идею из вывода в основной части', 'до +0.5 к Task Response', '20 минут'], ['Заменить 6 слабых слов на сильные', '+0.5 к Lexical Resource', '10 минут']];
  const BAND8 = 'While free tuition would widen access for low-income families, it carries a hidden cost: when funding is spread across every student, per-student resources shrink, and the quality of teaching is the first casualty. Countries with fee-free systems often report overcrowded lecture halls and outdated laboratories, which suggests that access without quality is only a partial victory.';
  const LOCKS = [['Все 12 ошибок', 'по всем абзацам, с объяснением правила'], ['Ваш текст, переписанный сильнее', 'ваши идеи на уровне Band 7'], ['Разбор аргументации', 'где мысль не доведена и что добавить'], ['Образец сильного абзаца', 'под ваш вопрос, на Band 8'], ['План на неделю', '3 шага, которые дают +0.5 band'], ['Словарь для карточек', 'слабые слова и замены в один клик']];

  // ---------- стили ----------
  const css = document.createElement('style');
  css.textContent = '.pd-band{font-size:44px;font-weight:700;letter-spacing:-.02em;line-height:1}.pd-row{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;margin:10px 0}.pd-row .bar{grid-column:1/3;height:6px;background:var(--s2);border-radius:3px;overflow:hidden}.pd-row .bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#3d7bff,#ff5fa2)}.pd-del{background:#dc262622;text-decoration:line-through;border-radius:4px;padding:0 2px}.pd-ins{background:#16a34a22;border-radius:4px;padding:0 2px}' +
    '.pd-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 14px}.pd-head h2{margin:0}.pd-hp{font-size:12px;font-weight:600;padding:5px 11px;border-radius:999px;background:rgba(79,134,255,.16);color:var(--acc);white-space:nowrap}' +
    '.btn.pd-shine{display:flex;align-items:center;justify-content:center;gap:10px;color:#fff;background:linear-gradient(110deg,#0045fd,#3d9bff,#ff5fa2,#3d7bff,#0045fd);background-size:300% 100%;animation:pds 6s linear infinite;box-shadow:0 8px 22px rgba(0,69,253,.28)}@keyframes pds{to{background-position:-300% 0}}.pd-pill{font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.24);white-space:nowrap}' +
    '.pd-lk{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(120,120,135,.3);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.1);font-size:12px;font-weight:600;color:var(--fg);white-space:nowrap}.pd-lk svg{width:12px;height:12px}.pd-lk.s{padding:3px 8px;font-size:11px}' +
    '.pd-lock{position:relative;border-radius:16px;margin:10px 0;overflow:hidden;background:var(--s);box-shadow:0 0 0 1px var(--line)}.pd-lock .pd-blur{padding:14px;filter:blur(6px);opacity:.6;user-select:none;pointer-events:none}.pd-lock .pd-tag{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(180deg,transparent,rgba(0,0,0,.12))}' +
    '.pd-feat{display:flex;align-items:center;gap:12px;padding:11px 0}.pd-feat+.pd-feat{border-top:1px solid var(--line)}.pd-feat b{display:block;font-size:15px}.pd-feat span.d{display:block;font-size:12.5px;color:var(--mut)}.pd-feat .g{flex:1}' +
    '.pd-meter{height:8px;border-radius:4px;background:var(--s2);overflow:hidden;margin:8px 0 4px}.pd-meter i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#3d7bff,#ff5fa2)}' +
    '.pd-card{background:var(--s);border-radius:18px;box-shadow:0 0 0 1px var(--line);padding:14px 16px;margin:10px 0}.pd-hero{margin:0 0 8px;padding:18px 16px 16px;border-radius:20px;background:radial-gradient(120% 120% at 0% 0%,rgba(61,123,255,.3),transparent 60%),radial-gradient(100% 100% at 100% 0%,rgba(255,95,162,.22),transparent 62%),var(--s2)}.pd-hero h2{margin:0 0 6px;font-size:22px;line-height:1.2}.pd-hero p{margin:0;color:var(--mut);font-size:14px}' +
    '.pd-plan{position:relative;display:grid;grid-template-columns:1fr auto;gap:2px 12px;align-items:start;text-align:left;width:100%;border:1.5px solid var(--line);background:var(--s);border-radius:18px;padding:14px 16px;margin:10px 0;color:var(--fg)}.pd-plan.on{border-color:var(--acc);background:rgba(79,134,255,.09)}.pd-plan.best{border:1.5px solid transparent;background:linear-gradient(var(--s),var(--s)) padding-box,linear-gradient(110deg,#0045fd,#3d9bff,#ff5fa2) border-box}.pd-plan.best.on{background:linear-gradient(rgba(79,134,255,.12),rgba(79,134,255,.12)),linear-gradient(var(--s),var(--s)) padding-box,linear-gradient(110deg,#0045fd,#3d9bff,#ff5fa2) border-box;background-clip:padding-box,padding-box,border-box}' +
    '.pd-dot{width:20px;height:20px;border-radius:50%;border:2px solid var(--line);margin-top:2px;grid-row:1/3}.pd-plan.on .pd-dot{border-color:var(--acc);background:radial-gradient(circle,var(--acc) 0 4px,transparent 5px)}.pd-plan b{font-size:16px}.pd-plan .pr{grid-column:2;grid-row:1;font-weight:700;font-size:18px;text-align:right}.pd-plan .pr small{display:block;font-size:11px;font-weight:500;color:var(--mut)}.pd-plan ul{grid-column:1/-1;margin:4px 0 0;padding:0;list-style:none;font-size:13px;color:var(--mut)}.pd-plan li{padding:1px 0}.pd-plan li:before{content:"✓ ";color:var(--ok);font-weight:700}.pd-badge{position:absolute;top:-10px;right:14px;font-size:11px;font-weight:700;color:#fff;padding:3px 10px;border-radius:999px;background:linear-gradient(110deg,#0045fd,#ff5fa2)}' +
    '.pd-demo{position:fixed;left:12px;bottom:calc(var(--tab,64px) + 12px);z-index:50;background:var(--fg);color:var(--bg);border:0;border-radius:999px;padding:8px 12px;font-size:12px;font-weight:600;opacity:.9}.lock .pd-demo{display:none}.pd-demo.pd-ghost{opacity:0}.pd-note{background:var(--s2);border-radius:12px;padding:10px 12px;font-size:13px;color:var(--mut);margin:10px 0}.pd-dots i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--acc);margin:0 2px;animation:pdd 1s infinite}.pd-dots i:nth-child(2){animation-delay:.15s}.pd-dots i:nth-child(3){animation-delay:.3s}@keyframes pdd{0%,100%{opacity:.25}50%{opacity:1}}.pd-cf{position:fixed;inset:0;width:100%;height:100%;z-index:200;pointer-events:none}@media(prefers-reduced-motion:reduce){.btn.pd-shine{animation:none}}' +
    '.pd-promo{display:inline-block;margin-top:10px;font-size:12px;font-weight:600;padding:5px 11px;border-radius:999px;background:rgba(255,95,162,.16);color:#e0457f}.pd-promo b{font-variant-numeric:tabular-nums}@media(prefers-color-scheme:dark){.pd-promo{color:#ff8fbd}}' +
    '.pd-ready{display:block;width:100%;text-align:left;border:0;border-radius:18px;padding:16px;margin:0 0 12px;color:#fff;background:linear-gradient(120deg,#0045fd,#3d7bff 60%,#8a5cff);font:inherit}.pd-ready .l{display:block;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;opacity:.8}.pd-ready b{display:block;font-size:19px;margin:4px 0 2px}.pd-ready .d{font-size:13.5px;opacity:.85}' +
    '.pd-hint{font-size:14px;color:var(--mut);margin:0 0 12px}.pd-links{display:flex;justify-content:center;gap:18px;margin:10px 0 0}.pd-pick .rowi small{display:block;color:var(--mut);font-size:13px}.pd-st{flex:none;font-size:13px;font-weight:600;padding:4px 10px;border-radius:999px;background:rgba(79,134,255,.15);color:var(--acc)}.pd-st.ok{background:rgba(74,222,128,.14);color:var(--ok)}' +
    '.pd-plan{display:flex!important;align-items:flex-start;gap:12px;padding:12px 14px!important;margin:8px 0!important;border-radius:16px!important}.pd-plan.best:not(.on){border:1.5px solid var(--line)!important;background:var(--s)!important}' +
    '.pd-rd{flex:none;width:20px;height:20px;margin-top:1px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center}.pd-plan.on .pd-rd{border-color:var(--acc);background:var(--acc)}.pd-plan.on .pd-rd:after{content:"";width:9px;height:5px;border:2px solid #fff;border-top:0;border-right:0;transform:translateY(-1px) rotate(-45deg)}' +
    '.pd-pg{flex:1;min-width:0}.pd-pg b{display:block;font-size:16px;line-height:1.25}.pd-plan.on{box-shadow:none!important}.pd-tg{white-space:nowrap;display:inline-block;font-style:normal;font-size:11px;font-weight:700;vertical-align:2px;margin-left:4px;padding:2px 7px;border-radius:999px;color:#fff;background:linear-gradient(110deg,#0045fd,#ff5fa2)}.pd-l1{display:block;font-size:13px;color:var(--mut);margin-top:2px}.pd-pg ul{margin:6px 0 0;padding-left:16px;font-size:13px;color:var(--mut)}.pd-pg li{padding:1px 0}' +
    '.pd-pp{flex:none;text-align:right;display:flex;flex-direction:column;align-items:flex-end}.pd-pp b{font-size:18px;line-height:1.2}.pd-pp s{font-size:12px;color:var(--mut)}.pd-pp b.pd-shut{font-size:13px;color:var(--mut);font-weight:700;white-space:nowrap}.pd-pp small{font-size:11.5px;color:var(--mut);margin-top:1px;white-space:nowrap}' +
    '.pd-prog{margin:26px 0 18px}.pd-pbar{height:10px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}.pd-pbar i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,#0045fd,#3d9bff,#ff5fa2)}.pd-prow2{display:flex;justify-content:space-between;align-items:baseline;margin-top:8px}.pd-prow2 b{font-size:22px;font-variant-numeric:tabular-nums}.pd-prow2 span{font-size:13px;color:var(--mut)}' +
    '.pd-shine{background:linear-gradient(110deg,#1f5bff,#3d8bff 45%,#6aa8ff 55%,#3d8bff 65%,#1f5bff)!important;background-size:250% 100%!important;animation:pds 7s linear infinite!important;box-shadow:0 6px 18px rgba(31,91,255,.25)!important;min-height:54px;border-radius:18px!important;white-space:nowrap;gap:12px}.pd-shine>b{font-weight:700;overflow:hidden;text-overflow:ellipsis}' +
    '.pd-cchip{flex:none;font-size:14px;font-weight:600;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.18);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);white-space:nowrap}' +
    '.pd-wow{display:flex;align-items:center;gap:8px;width:100%;margin:12px 0 0;padding:13px 16px;border-radius:16px;border:0;cursor:pointer;color:#fff;background:linear-gradient(120deg,#1d4ed8,#2563eb 55%,#7c3aed);font-size:15px;text-align:left;white-space:nowrap;overflow:hidden}.pd-wow b{font-weight:800}.pd-wow i{font-style:normal;margin-left:auto;font-size:12.5px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.2);flex:0 0 auto}' +
    '.pd-two{display:flex;justify-content:center;align-items:center;gap:10px;flex-wrap:nowrap;white-space:nowrap}.pd-two .pd-link{display:inline-block;width:auto;margin:0;padding:4px 0}.pd-two span{opacity:.5}' +
    '.pd-ref{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;font-size:14.5px;text-align:center}' +
    '.pd-term{display:inline-flex;gap:4px;margin:6px 0 2px;padding:3px;border-radius:999px;background:rgba(127,127,127,.14)}.pd-term i{font-style:normal;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;cursor:pointer;white-space:nowrap}.pd-term i.on{background:#2563eb;color:#fff}' +
    '.pd-rb b,.pd-rb .s{display:block;max-width:calc(100% - 64px)}.pd-rb .pd-stk{position:absolute;right:16px;top:50%;transform:translateY(-50%) rotate(-10deg);font-size:44px;line-height:1;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}' +
    '.pd-rb{height:96px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding:12px 16px}.pd-rb b{margin:0 0 4px;font-size:17px;display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pd-rb .s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:0!important}.pd-mini.pd-tall{min-height:96px}.pd-rslot>.pd-ban{margin:0 0 12px}.pd-ban.pd-rb-ny{isolation:isolate;padding:28px 16px 6px;background:radial-gradient(ellipse at 100% 100%,rgba(236,72,153,.45) 0,transparent 60%),linear-gradient(180deg,#0a1b5c 0,#0b2a9e 70%,#0045fd 120%);box-shadow:0 10px 22px -8px rgba(6,17,61,.5),0 2px 6px rgba(15,23,42,.14)}.pd-rb-ny:before{display:none}.pd-rb-ny:after{content:"";position:absolute;left:0;right:0;top:0;height:6px;background:linear-gradient(180deg,rgba(15,23,42,.2),rgba(15,23,42,0));pointer-events:none;z-index:1}.pd-rb-ny .ny-snow{top:0;height:17px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))}.pd-rb-ny .ny-gs{position:absolute;left:0;top:13px;width:100%;height:18px;pointer-events:none;z-index:-1}.pd-rb-ny .ny-fall i{animation-name:nyFallS;box-shadow:0 0 4px rgba(255,255,255,.6)}.pd-rb-ny b em{font-style:normal;color:#ff9ccc}.pd-rb-ny .ny-mb{position:absolute;right:8px;top:20px;width:84px;height:62px;pointer-events:none}.pd-ban.pd-rb-friend{background:linear-gradient(120deg,#0f766e,#14b8a6 60%,#a3e635 140%)}.pd-ban.pd-rb-club{background:linear-gradient(110deg,#0045fd,#3d9bff 55%,#ff5fa2 140%)}.pd-ban.pd-rb-tg{background:linear-gradient(120deg,#0369a1,#0ea5e9 60%,#67e8f9 140%)}.pd-ban.pd-rb-renew{background:linear-gradient(120deg,#9a3412,#f97316 60%,#fbbf24 140%)}' +
    '.pd-trial{display:block;width:100%;margin:10px 0 0;padding:13px 16px;border-radius:16px;border:1.5px dashed rgba(139,92,246,.7);background:rgba(124,58,237,.12);color:#8b5cf6;font-weight:800;font-size:15.5px;text-align:center;cursor:pointer}' +
    '.pd-tr{text-align:center}.pd-tr .pd-tr-b{display:inline-block;font-size:12.5px;font-weight:800;letter-spacing:.04em;padding:5px 12px;border-radius:999px;color:#fff;background:linear-gradient(120deg,#1d4ed8,#7c3aed)}.pd-tr h2{font-size:28px;line-height:1.15;margin:14px 0 6px}.pd-tr .pd-tr-s{font-size:16px;color:#16a34a;font-weight:700;margin:0 0 18px}' +
    '.pd-steps{position:relative;text-align:left;margin:0 0 18px;padding:4px 0 4px 6px}.pd-step{position:relative;display:flex;gap:14px;padding:0 0 16px}.pd-step:last-child{padding:0}.pd-step i{flex:0 0 30px;width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:#ede9fe;color:#6d28d9;font-style:normal;font-weight:800;display:grid;place-items:center;font-size:13px;line-height:1;padding:0;text-align:center;font-variant-numeric:tabular-nums;z-index:1}.pd-step.on i{background:linear-gradient(120deg,#2563eb,#7c3aed);color:#fff}.pd-step:not(:last-child):before{content:"";position:absolute;left:14px;top:30px;bottom:0;width:2px;background:#e9e5fb}.pd-step b{display:block;font-size:15.5px}.pd-step span{display:block;font-size:14px;color:var(--mut,#6b7280);margin-top:2px}' +
    '.pd-prem-h{margin:0 0 12px}.pd-prem-h>span{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.04em;padding:4px 10px;border-radius:999px;color:#fff;background:linear-gradient(110deg,#1f5bff,#7a6bff)}.pd-prem-h h2{margin:10px 0 4px}' +
    '.pd-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:min(92vw,420px);background:#111827;color:#fff;padding:14px 18px;border-radius:16px;font:600 15px/1.35 inherit;box-shadow:0 10px 30px rgba(0,0,0,.25);z-index:9999;text-align:center}' +
    '.pd-hot{background:linear-gradient(100deg,#0045fd,#3d9bff,#ff5fa2,#3d9bff,#0045fd);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:pds 3.5s linear infinite}@media(prefers-reduced-motion:reduce){.pd-hot{animation:none}}' +
    '.pd-prow{display:flex;align-items:center;gap:12px;border-radius:16px;padding:12px 14px;margin:6px 0 8px;background:var(--s);box-shadow:0 0 0 1px var(--line);cursor:pointer;transition:box-shadow .2s,background .2s}.pd-payw{position:sticky;bottom:0;z-index:3;margin:12px -18px 8px;padding:10px 18px;background:linear-gradient(to top,var(--bg) 72%,transparent)}.pd-prow.dis{cursor:default;opacity:.75}.pd-prow.on{background:rgba(255,95,162,.07);box-shadow:0 0 0 1.5px #ff5fa2}.pd-prow .g{flex:1;min-width:0}.pd-prow .t{display:block;font-size:12px;color:var(--mut)}.pd-prow .c{display:block;font-size:16px;letter-spacing:.04em;margin:2px 0;overflow-wrap:anywhere}.pd-prow .pd-off{margin:0;vertical-align:0}' +
    '.pd-sw{appearance:none;-webkit-appearance:none;flex:none;width:51px;height:31px;border-radius:999px;background:var(--s2);box-shadow:inset 0 0 0 1px var(--line);position:relative;cursor:pointer;transition:background .25s;margin:0}.pd-sw:after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .25s cubic-bezier(.3,1.4,.5,1)}.pd-sw:checked{background:linear-gradient(110deg,#0045fd,#ff5fa2);box-shadow:none}.pd-sw:checked:after{transform:translateX(20px)}.pd-sw:focus-visible{outline:2px solid var(--acc);outline-offset:2px}' +
    '.pd-tall{min-height:86px;padding:14px 16px;align-items:center}.pd-tall .g{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.pd-tall b{font-size:17px;white-space:normal!important;overflow:visible!important;line-height:1.25}.pd-tall .s{margin:0!important;font-size:13px;white-space:normal!important}.pd-tall .st{font-size:18px}.pd-tall .go{font-size:18px;opacity:.85}' +
    '.pd-stay{border-radius:20px;padding:18px;margin:0 0 14px;color:#fff;background:linear-gradient(120deg,#0045fd,#3d7bff 55%,#ff5fa2 140%)}.pd-stay h2{margin:0 0 6px;font-size:21px;color:#fff}.pd-stay p{margin:0 0 10px;opacity:.92;font-size:14.5px}.pd-stay ul{margin:0 0 10px;padding:0;list-style:none}.pd-stay li{padding:4px 0 4px 22px;position:relative;font-size:14px}.pd-stay li:before{content:"✓";position:absolute;left:0;font-weight:800}.pd-stay .pd-stay-s{font-size:12.5px;opacity:.8;margin:0}' +
    '.pd-why{text-align:center;font-size:13px;color:var(--mut);margin:12px 0 4px}.pd-why button{font-size:12.5px;margin:4px 3px 0;padding:5px 10px;border-radius:999px;border:1px solid var(--line);background:var(--s);color:var(--fg)}' +
    '.pd-mini{display:flex;align-items:center;gap:8px;width:100%;border:0;border-radius:14px;padding:10px 14px;margin:0 0 10px;color:#fff;text-align:left;background:linear-gradient(110deg,#0045fd,#3d7bff 60%,#ff5fa2 140%)}.pd-mini b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pd-mini .s{margin-left:auto;font-size:12px;opacity:.9;white-space:nowrap}.pd-mini .st{flex:none}' +
    '.pd-cta.pd-shine{background:linear-gradient(110deg,#1f5bff,#3d8bff 45%,#6aa8ff 55%,#3d8bff 65%,#1f5bff);background-size:250% 100%;animation:pds 7s linear infinite;box-shadow:0 6px 18px rgba(31,91,255,.25)}' +
    '.pd-cta{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;min-height:56px;height:auto!important;padding:10px 12px 10px 20px!important;margin:4px 0 2px;border-radius:18px!important}.pd-cta b{font-size:17px;font-weight:700;letter-spacing:-.01em}.pd-cchip{flex:none;font-size:14px;font-weight:600;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.18);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);white-space:nowrap}.pd-cnote{display:block;text-align:center;font-size:13px;color:var(--mut);margin:8px 0 -2px}.pd-hero-w .go{font-size:18px}' +
    '.pd-link{display:block;margin:0 auto 12px;background:none;border:0;color:var(--acc);font-size:14px;padding:6px}' +
    '.pd-pcode{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;width:100%;text-align:left;border:1.5px dashed #ff5fa2;background:rgba(255,95,162,.08);color:var(--fg);border-radius:16px;padding:12px 14px;margin:0 0 6px}.pd-pcode span:first-child{font-size:12px;color:var(--mut)}.pd-pcode b{grid-column:1;font-size:16px;letter-spacing:.04em;font-variant-numeric:tabular-nums}.pd-pcode .pd-off{grid-column:2;grid-row:1;justify-self:end}.pd-pcode em{grid-column:2;grid-row:2;font-style:normal;font-weight:700;font-size:13px;color:#fff;padding:6px 12px;border-radius:999px;background:linear-gradient(110deg,#0045fd,#ff5fa2)}' +
    '.pd-old{text-decoration:line-through;color:var(--mut);font-weight:500;font-size:13px;margin-right:6px}.pd-off{display:inline-block;font-size:11px;font-weight:700;color:#fff;padding:1px 7px;border-radius:999px;background:#e0457f;margin-left:4px;vertical-align:2px}' +
    '.pd-ban{position:relative;display:block;width:100%;text-align:left;color:#fff;border:0;border-radius:20px;padding:16px 16px 14px;margin:0 0 16px;overflow:hidden;background:linear-gradient(120deg,#0045fd 0%,#3d7bff 55%,#ff5fa2 130%);box-shadow:0 8px 24px rgba(0,69,253,.26)}.pd-ban:before{content:"";position:absolute;right:-40px;top:-60px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28),transparent 70%)}.pd-ban b{display:block;font-size:18px;line-height:1.2;margin:8px 0 4px;position:relative}.pd-ban span.s{display:block;font-size:13px;opacity:.92;position:relative;padding-right:28px}.pd-ban .go{position:absolute;right:14px;bottom:14px;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.22);display:grid;place-items:center;font-size:16px}.pd-ban .pp{position:relative;display:inline-block;margin-top:10px;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.22)}.pd-ban .pp b{display:inline;font-size:12px;margin:0;font-variant-numeric:tabular-nums}' +
    '.pd-chip{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.02em;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.26);color:#fff;position:relative}.pd-chip.n{background:#e5484d;margin:0 8px 0 auto;font-size:11px}#tmore{position:relative}.pd-nd{position:absolute;top:7px;left:calc(50% + 7px);width:10px;height:10px;border-radius:50%;background:#e5484d;box-shadow:0 0 0 2px var(--bg)}.btn.pd-shine{position:relative}.pd-new{position:absolute;top:-8px;right:12px;font-size:10px;font-weight:700;color:#fff;padding:2px 8px;border-radius:999px;background:#e0457f}';

  const esc = (s) => (H ? H.esc(s) : String(s));
  const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const lk = (t, sm) => '<span class="pd-lk' + (sm ? ' s' : '') + '">' + LOCK_SVG + esc(t) + '</span>';
  const monthLeft = () => (ent.mleft == null ? MONTHLY : Math.max(0, ent.mleft));
  const dailyLeft = () => Math.min(Math.max(0, DAILY - (ent.used || 0)), monthLeft());
  // короткая надпись про остаток (для пилюль)
  function pill() {
    if (ent.ban) return 'Доступ закрыт';
    if (ent.prem) return 'Сегодня: ' + dailyLeft() + ' из ' + DAILY;
    if (ent.credits > 0) return 'Разборов: ' + ent.credits + (ent.free ? ' + 1 бесплатный' : '');
    if (ent.free) return '1 бесплатный';
    return 'Полный разбор'; // цены только в пейволле и в блоке «Что ещё в полном разборе» (paid-phase1.md)
  }
  const freeNext = () => { if (ent.free > 0 || !ent.fnext) return ''; const d = Math.max(1, Math.ceil((ent.fnext - Date.now()) / 864e5)); return 'Бесплатный разбор снова через ' + d + ' ' + (d % 10 === 1 && d % 100 !== 11 ? 'день' : d % 10 >= 2 && d % 10 <= 4 && (d % 100 < 10 || d % 100 >= 20) ? 'дня' : 'дней'); };
  function giftNote() { try { if (localStorage.getItem('pd_gift')) return; localStorage.setItem('pd_gift', '1'); } catch (_) { return; }
    setTimeout(() => { const t = document.createElement('div'); t.className = 'pd-toast'; t.textContent = '🎁 Спасибо, что с нами с самого начала — полный разбор эссе в подарок'; document.body.appendChild(t); confetti(); setTimeout(() => t.remove(), 6000); }, 800); }
  const canRun = () => !ent.ban && ((ent.prem && dailyLeft() > 0) || ent.credits > 0 || ent.free > 0);

  const seenW = () => LS('ielts_pd_seen_w') === '1', seenAi = () => LS('ielts_pd_seen_ai') === '1';
  // Клуб: участник (ent.club > 0), клуб не оплачен или кончается в ближайшие 5 дней
  const clubDue = () => { if (!(ent.club > 0)) return false; const u = Date.parse(ent.club_until || '') || 0; return u <= Date.now() + 5 * DAY; };
  const ddmm = (t) => { const d = new Date(t); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0'); };
  function banner(where) {
    if (H && H.userId && H.userId() === 'guest') return ''; // подарки и бонусы работают только с аккаунтом
    if (!enabled || ent.ban) return '';
    if (where === 'writing') {
      // Экран заданий: не продаём, а зовём написать эссе. Продажа — только когда эссе уже написано (лист «Анализ текста»).
      const t = ent.prem ? 'Сегодня можно разобрать ' + dailyLeft() + ' из ' + DAILY + ' эссе' : ent.credits > 0 ? 'У тебя ' + ent.credits + ' ' + plural5(ent.credits) + ' — выбери тему ниже' : ent.free > 0 ? 'Бесплатный разбор этого месяца доступен. Выбери тему ниже и напиши эссе' : 'Выбери тему ниже, напиши эссе — и узнаешь свой балл по критериям IELTS';
      const s = ent.prem ? 'Сегодня доступно ' + dailyLeft() + ' из ' + DAILY + ' разборов' : ent.credits > 0 ? 'У тебя ' + ent.credits + ' ' + plural5(ent.credits) : ent.free > 0 ? 'Бесплатный разбор: доступен' : freeNext() || 'Оценка по критериям IELTS';
      // Два вида баннера чередуются при каждом заходе; у каждого свой текст и своё действие, они не смешиваются:
      // «разбор» → окно разбора эссе, «образцы» → окно Premium с заданиями. Premium-пользователю — всегда «разбор».
      let kind = 'review';
      if (!ent.prem) { let i = 0; try { i = (Number(localStorage.getItem('ielts_wban')) || 0) + 1; localStorage.setItem('ielts_wban', String(i)); } catch (e) { /* ignore */ } kind = i % 2 ? 'review' : 'samples'; }
      if (kind === 'samples') return '<button class="pd-mini pd-tall" data-pdb="writing" data-wk="samples"><span class="st">✦</span><span class="g"><b>Все образцы Band 7.5 — сразу</b><span class="s">С Premium — без ожидания</span></span><span class="go">›</span></button>';
      return '<button class="pd-mini pd-tall" data-pdb="writing" data-wk="review"><span class="st">✦</span><span class="g"><b>Как поднять балл за Writing</b><span class="s">' + esc(s) + '</span></span><span class="go">›</span></button>';
    }
    if (where === 'today') { const ny = nyNow(); if (ny) return todayKind() === 'gift' ? Gift.banner('today') : nyBig(ny); const r = rotBanner(); if (r) return r; }
    const sub = ent.prem ? 'Сегодня осталось ' + dailyLeft() + ' из ' + DAILY + ' разборов' : (ent.credits > 0 || ent.free > 0) ? (ent.free ? 'Бесплатный разбор этого месяца: оценка band, ошибки и текст на уровне выше' : 'У вас ' + ent.credits + ' оплаченных разборов') : 'Band, ошибки, текст на Band 7 и план на неделю';
    return '<button class="pd-ban" data-pdb="' + where + '">' + (seenAi() ? '' : '<span class="pd-chip">Новое</span>') + '<b>Расширенный разбор эссе</b><span class="s">' + esc(sub) + '</span>' + (!ent.prem && !ent.credits && phase() === 'launch' ? promoPill().replace('class="pd-promo"', 'class="pp"').replace('pd-promo" data-t', 'pp" data-t') : '') + '<span class="go">›</span></button>';
  }
  // ---------- Один баннер на «Сегодня»: при каждом новом входе в приложение — следующий по очереди ----------
  // У каждого свой цвет и наклейка справа, размер как у обычного баннера. Закрыть нельзя — просто меняются.
  let ROT_I = 0;
  const rotNext = () => { try { ROT_I = (Number(localStorage.getItem('ielts_rot')) || 0) + 1; localStorage.setItem('ielts_rot', String(ROT_I)); } catch (e) { ROT_I++; } };
  rotNext();
  // Кто сидит в приложении, не выходя, тоже видит новые баннеры: после перехода между экранами «Сегодня» покажет следующий
  let rotMoved = false, todMoved = true, todN = 0;
  if (typeof window.addEventListener === 'function') window.addEventListener('hashchange', () => { rotMoved = todMoved = true; });
  // «Сегодня» во время акции: первой новогодняя скидка, в следующий заход — подарки, дальше по очереди
  const giftNow = () => !!(window.Gift && Gift.on());
  function todayKind() {
    if (!giftNow()) return 'ny';
    if (todMoved) { todMoved = false; todN = Number(LS('ielts_tod')) || 0; LS('ielts_tod', String(todN + 1)); }
    return todN % 2 ? 'gift' : 'ny';
  }
  // Новый сервер (с тарифом на 3 месяца, другом и напоминаниями) — иначе эти функции не показываем
  const srvNew = () => offer().plans.some((p) => p.sku === 'prem3');
  // Состояние клуба для плашки и окна клуба (club-state.js): участник, до набора, набор открыт, мест нет
  let clubSpots = null;
  function clubInfo() {
    if (!window.ClubState) return null;
    const cs = window.Next && Next.clubState ? Next.clubState() : 'join', now = Date.now();
    const o = OFFER || {}, spots = typeof o.club_spots === 'number' ? o.club_spots : clubSpots;
    const disc = o.club_discount_until || (now >= ClubState.OPEN_AT ? ClubState.OPEN_AT + 2 * DAY : 0);
    const until = Date.parse(ent.club_until || '') || 0;
    let payLink = false;
    try { if (/[?&]clubpay=1/.test(location.search)) sessionStorage.setItem('clubpay', '1'); payLink = sessionStorage.getItem('clubpay') === '1'; } catch (e) { payLink = false; }
    return ClubState.clubStatus({ now, member: ent.club > 0 && until > now, until, inList: cs !== 'join', hasTg: cs === 'queued', spots, discountUntil: disc, payLink });
  }
  function rotQueue() {
    const q = [], left = ent.premium_until ? (Date.parse(ent.premium_until) - Date.now()) / DAY : 0;
    if (srvNew() && ent.prem && !ent.club && !ent.trial && left > 0 && left <= 5) return [['renew', 'Premium скоро закончится', '3 месяца — выгоднее, чем каждый месяц', '⏳']]; // важнее остального
    if (nyNow()) { const ny = nyNow(); q.push(['ny', '−' + (Number(ny.pct) || 30) + '% на Premium', 'Новогодняя скидка до ' + nyDate(ny), '🎄']); }
    if (giftNow()) q.push(['gift']);
    if (trialOk()) q.push(['trial', '7 дней Premium бесплатно', 'Все тесты и разбор эссе. Без карты', '✨']);
    if (srvNew()) q.push(['friend', '+7 дней Premium за друга', 'Дни получите оба', '🎁']);
    if (srvNew()) q.push(['tg', 'Напоминания в Telegram', 'Раз в день, если не занимался', '🔔']);
    q.push(['review']); // обычный баннер разбора эссе
    return q;
  }
  // where = 'today' или экран раздела; на разделах вместо обычного разбора эссе в очереди стоит свой баннер раздела ('native')
  function rotPick(native) {
    if (rotMoved) { rotMoved = false; rotNext(); }
    let q = rotQueue();
    if (native !== undefined) { q = q.filter((x) => x[0] !== 'review' && x[0] !== 'invite'); if (native) q.push(['native']); }
    return q[ROT_I % q.length] || null;
  }
  function rotHtml(x, where) {
    if (H && H.userId && H.userId() === 'guest') return ''; // подарки и бонусы работают только с аккаунтом
    if (!x || x[0] === 'review' || x[0] === 'native') return '';
    if (x[0] === 'ny') return nySmall(nyNow(), where);
    if (x[0] === 'gift') return Gift.banner(where);
    return '<button class="pd-ban pd-rb pd-rb-' + x[0] + '" data-pdb="' + where + '" data-rot="' + x[0] + '"><b>' + esc(x[1]) + '</b><span class="s">' + esc(x[2]) + '</span><span class="pd-stk" aria-hidden="true">' + x[3] + '</span></button>';
  }
  function rotBanner() { return rotHtml(rotPick(), 'today'); }
  function rotGo(k) { ev('ban_' + k); if (k === 'ny') paywall('prem'); else if (k === 'gift') Gift.buy(); else if (k === 'trial') trialScreen(); else if (k === 'renew') paywall('prem3'); else if (k === 'friend') refSheet(); else if (k === 'tg') tgOpen(); else if (k === 'club' && window.Next && Next.clubSheet) Next.clubSheet(); }
  const plural5 = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'разбор' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'разбора' : 'разборов');
  function bindBanner() { const b = document.querySelector('[data-pdb]'); if (!b) return; if (phase() === 'launch') startTick();
    if (b.dataset.rot) { b.onclick = () => rotGo(b.dataset.rot); return; }
    b.onclick = () => {
    if (b.dataset.pdc) paywall(); else if (b.dataset.pdb === 'today') start();
    else if (b.dataset.pdb === 'writing') { if (b.dataset.wk === 'samples') premium('W'); else start(); }
    else start(); }; }
  function privacy() { return '<div class="pd-note">Не пишите в тексте имя, контакты, адреса и другие персональные данные. Текст уходит на разбор во внешний ИИ-сервис.</div>'; }

  function confetti() {
    try {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const c = document.createElement('canvas'); c.className = 'pd-cf'; document.body.appendChild(c);
      const dpr = Math.min(window.devicePixelRatio || 1, 2), W = c.width = innerWidth * dpr, Hh = c.height = innerHeight * dpr, x = c.getContext('2d');
      const col = ['#0045fd', '#3d9bff', '#ff5fa2', '#ffd166', '#ffffff'];
      const P = Array.from({ length: 140 }, () => { const a = (Math.random() * 0.9 + 0.05) * Math.PI; const v = (6 + Math.random() * 9) * dpr; return { x: W / 2 + (Math.random() - .5) * W * .3, y: Hh * .62, vx: Math.cos(a) * v * (Math.random() < .5 ? -1 : 1), vy: -Math.sin(a) * v, w: (5 + Math.random() * 6) * dpr, h: (3 + Math.random() * 4) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: col[Math.floor(Math.random() * col.length)] }; });
      const t0 = performance.now();
      (function f(t) { const k = (t - t0) / 2600; x.clearRect(0, 0, W, Hh); if (k >= 1) { c.remove(); return; }
        P.forEach((q) => { q.vy += .28 * dpr; q.vx *= .992; q.x += q.vx; q.y += q.vy; q.r += q.vr; x.save(); x.globalAlpha = Math.min(1, (1 - k) * 2); x.translate(q.x, q.y); x.rotate(q.r); x.fillStyle = q.c; x.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); x.restore(); });
        requestAnimationFrame(f); }(t0));
    } catch (e) { /* ignore */ }
  }

  // Сохранённые результаты (profile.reviews): последние 10, без исходного текста
  const reviews = () => (H && H.reviews ? H.reviews() : []);
  const prevFor = (ctx) => { if (!ctx) return null; const q = String(ctx.question || '').slice(0, 160); return reviews().filter((r) => r.kind === ctx.kind && r.q === q).sort((a, b) => b.ts - a.ts)[0] || null; };
  // В реальном режиме права всегда берём с сервера перед показом (локальная копия могла устареть)
  async function start() {
    if (real() && window.Cloud) { try { syncEnt(await Cloud.me()); } catch (e) { H.toast(String(e.message || e)); return; } }
    show();
  }
  async function archiveStore(mode, operation) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('ielts-writing-history', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('reviews', { keyPath: 'id', autoIncrement: true }).createIndex('owner', 'owner');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('reviews', mode);
        const request = operation(tx.objectStore('reviews'));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }
  const archived = () => archiveStore('readonly', store => store.index('owner').getAll(H.archiveOwner()));
  async function reviewHistory() {
    try {
      const rows = (await archived()).reverse();
      const legacy = reviews().filter(r => !rows.some(x => x.ts === r.ts)).slice().reverse();
      H.openSheet('<h2>Мои разборы</h2><p class="mut">Полные результаты сохраняются на этом устройстве.</p>' +
        (rows.length || legacy.length ? '<div class="list">' + rows.map((r,i) =>
          '<button class="rowi" data-review="' + i + '"><span class="grow"><b>' + esc(r.question || r.text.slice(0,80)) + '</b><small>' + esc(new Date(r.ts).toLocaleDateString('ru')) + ' · Band ' + esc(r.result.band) + '</small></span>›</button>').join('') +
          legacy.map(r => '<div class="rowi"><div><b>' + esc(r.q || r.kind) + '</b><p>Band ' + esc(r.band) + ' · ' + esc(r.total_errors) + ' ' + plural(r.total_errors) + '</p>' + (r.errors || []).map(e => esc(e.wrong) + ' → ' + esc(e.right)).join('<br>') + '</div></div>').join('') + '</div>' : '<div class="review-quota"><b>Пока нет разборов</b><span>Проверьте эссе в письменной части. Здесь можно будет вернуться к ошибкам и исправлениям.</span></div>'),
        el => el.querySelectorAll('[data-review]').forEach(button => button.onclick = () => {
          const row = rows[Number(button.dataset.review)];
          render(row.result, row.text, row.prev);
        }));
    } catch { H.toast('Не удалось открыть историю на устройстве'); }
  }
  // Окно «Расширенный разбор» (баннер, чип Premium). Само ничего не разбирает: показывает, ЧТО будет разобрано.
  // Есть написанный и не разобранный текст — он первым с кнопкой «Разобрать». Нет — объясняем и ведём к темам.
  const shortT = (t) => (t.length > 22 ? t.slice(0, 21) + '…' : t);
  async function essaysState() {
    const list = H.essays ? H.essays() : [];
    let rows = []; try { rows = await archived(); } catch (e) { /* нет архива — всё считаем неразобранным */ }
    const byText = new Map(rows.map((r) => [r.text, r]));
    return list.map((e) => Object.assign({}, e, { done: byText.get(e.text) || null }));
  }
  function toWriting() { H.closeSheet(); if (location.hash !== '#writing') location.hash = '#writing'; setTimeout(() => { const l = document.getElementById('wl'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 350); }
  function choose(e) {
    CTX = { kind: e.kind, question: e.question, text: e.text };
    const exhausted = ent.prem && !dailyLeft() && !ent.ban;
    if (canRun()) run(); else { ev('pay_from_essay'); paywall(exhausted ? 'one' : undefined); }
  }
  async function show() {
    LS('ielts_pd_seen_ai', '1');
    const all = await essaysState(), ready = all.filter((e) => !e.done), top = ready[0];
    const exhausted = ent.prem && !dailyLeft() && !ent.ban;
    const features = [
      ['M4 19h16M6 15v-4m6 4V5m6 10V8', 'Балл по четырём критериям', 'Итоговый Band и оценка каждого навыка'],
      ['m4 16 6-6 4 3 6-8m-5 0h5v5', 'Что мешает следующему Band', 'Ошибки из твоего текста с объяснением'],
      ['M5 5h14v14H5zM8 9h8m-8 4h5', 'Твой текст на Band 7', 'С твоими же идеями']
    ];
    H.openSheet('<div class="pd-head"><h2>Расширенный разбор</h2><span class="pd-hp">' + esc(pill()) + '</span></div>' +
      (exhausted ? '<div class="review-quota"><b>На сегодня разборы Premium закончились</b><span>Завтра снова ' + DAILY + '. Можно докупить разовый.</span></div>' : '') +
      (top ? '<button class="pd-ready" id="pdtop"><span class="l">Готово к разбору</span><b>' + esc(top.title) + '</b><span class="d">' + top.words + ' слов · ' + (top.kind === 't1' ? 'Задание 1' : top.kind === 'gt' ? 'Письмо' : 'Задание 2') + '</span></button>'
        : '<div class="pd-card review-features">' + features.map(([path, title, detail]) => '<div class="pd-feat"><span class="review-symbol"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg></span><div class="g"><b>' + title + '</b><span class="d">' + detail + '</span></div></div>').join('') + '</div>' +
          '<p class="pd-hint">Напиши эссе на любую тему — разбор покажет балл и что исправить именно в твоём тексте.</p>') +
      (real() ? '' : '<p class="review-demo">Демо · результат будет примерным</p>') +
      '<div class="stack">' + (ent.ban ? '' : top ? '<button class="btn pd-shine" id="pdgo">' + cta('Разобрать', canRun() ? (ent.prem && dailyLeft() > 0 ? dailyLeft() + ' из ' + DAILY + ' сегодня' : ent.credits > 0 ? 'осталось ' + ent.credits : 'бесплатно') : ent.prem ? 'на сегодня всё' : 'от ' + Math.min(price('one'), 99) + ' ₽') + '</button><button class="btn" id="pdpick">Выбрать другой текст или тему</button>'
        : '<button class="btn pd-shine" id="pdnew">Выбрать тему и написать</button>' + (all.length ? '<button class="btn" id="pdpick">Мои тексты</button>' : '')) +
      '<button class="btn" id="pdsm">Посмотреть пример разбора</button></div>' +
      '<p class="pd-links"><button class="pd-link" id="pdhist">Мои разборы</button>' + (real() ? '<button class="pd-link" id="pdmy">Мои покупки</button>' : '') + '</p>', () => {
      const go = document.getElementById('pdgo'); if (go) go.onclick = () => choose(top);
      const tp = document.getElementById('pdtop'); if (tp) tp.onclick = () => choose(top);
      const nw = document.getElementById('pdnew'); if (nw) nw.onclick = toWriting;
      const pk = document.getElementById('pdpick'); if (pk) pk.onclick = () => pick(all);
      document.getElementById('pdsm').onclick = () => { ev('sample_view'); render(Object.assign(demoData('paid'), { sample: true })); };
      document.getElementById('pdhist').onclick = reviewHistory;
      const my = document.getElementById('pdmy'); if (my) my.onclick = myOrders;
    });
  }
  function pick(all) {
    H.openSheet('<h2>Что разобрать?</h2><div class="list pd-pick">' + all.map((e, i) => '<button class="rowi" data-i="' + i + '"><span class="grow"><b>' + esc(e.title) + '</b><small>' + e.words + ' слов</small></span>' +
      (e.done ? '<span class="pd-st ok">Band ' + esc(String(e.done.result.band)) + '</span>' : '<span class="pd-st">Разобрать</span>') + '</button>').join('') + '</div>' +
      '<div class="stack"><button class="btn" id="pdnew2">Новое эссе</button></div>', (el) => {
      el.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { const e = all[Number(b.dataset.i)]; if (e.done) render(e.done.result, e.done.text, e.done.prev); else choose(e); }; });
      document.getElementById('pdnew2').onclick = toWriting;
    });
  }
  const SKU_NAME = { one: 'Один полный разбор', five: 'Пакет из 5 разборов', prem: 'Premium · 30 дней', prem3: 'Premium · 3 месяца', club: 'Клуб · 30 дней', gift1: 'Подарок: Premium · 1 месяц', gift3: 'Подарок: Premium · 3 месяца', gift6: 'Подарок: Premium · 6 месяцев' };
  async function myOrders() {
    H.openSheet('<h2>Мои покупки</h2><p class="pd-dots" style="text-align:center;margin:24px 0">&nbsp;<i></i><i></i><i></i></p>');
    let L = []; try { L = (await Cloud.myOrders()).orders; } catch (e) { H.closeSheet(); H.toast(String(e.message || e)); return; }
    const d = (t) => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    H.openSheet('<h2>Мои покупки</h2>' + (L.length ? '<div class="list" style="padding:4px 16px">' + L.map((o) => '<div class="rowi" style="padding:10px 0"><span class="grow"><b>' + esc(SKU_NAME[o.sku] || o.sku) + '</b><div class="mut" style="font-size:13px">' + d(o.paid_ts || o.ts) + ' · заказ № ' + o.inv + '</div></span><b>' + o.amount + ' ₽</b></div>').join('') + '</div>' : '<p class="mut">Покупок пока нет.</p>') +
      '<p class="mut" style="font-size:13px">Чек приходит на e-mail, указанный при оплате. Вопросы и возврат: <a href="mailto:contact@odkii-builds.ru">contact@odkii-builds.ru</a>.</p><div class="stack"><button class="btn" id="pdx">Закрыть</button></div>', () => { document.getElementById('pdx').onclick = () => H.closeSheet(); });
  }

  // Прогресс разбора. Сервер отвечает одним ответом, поэтому шкала идёт по ожидаемому времени:
  // оно считается по прошлым разборам на этом устройстве (среднее последних 5) с поправкой на длину текста.
  // До ожидаемого времени — линейно до 90%, дальше медленно к 98%; по ответу — 100%.
  const DUR_DEF = { paid: 25000, free: 12000 };
  const durKey = (tier) => 'ielts_pd_dur_' + tier;
  function expectMs(tier, words) {
    let a = []; try { a = JSON.parse(LS(durKey(tier)) || '[]'); } catch (e) { a = []; }
    const base = a.length ? a.reduce((x, y) => x + y, 0) / a.length : DUR_DEF[tier] || 20000;
    return Math.round(base * Math.min(1.6, Math.max(0.7, (words || 250) / 250)));
  }
  function learnMs(tier, ms, words) {
    if (!(ms > 1500 && ms < 180000)) return;
    let a = []; try { a = JSON.parse(LS(durKey(tier)) || '[]'); } catch (e) { a = []; }
    a.push(Math.round(ms / Math.min(1.6, Math.max(0.7, (words || 250) / 250)))); LS(durKey(tier), JSON.stringify(a.slice(-5)));
  }
  function progress(title, steps, expect) {
    const t0 = Date.now(), at = [0, 25, 55, 80];
    H.openSheet('<h2>' + esc(title) + '</h2><p class="mut" id="pdst" style="margin-top:-6px">' + esc(steps[0]) + '</p>' +
      '<div class="pd-prog"><div class="pd-pbar"><i id="pdpb"></i></div><div class="pd-prow2"><b id="pdpc">0%</b><span id="pdpl"></span></div></div>' +
      '<p class="mut" style="text-align:center;font-size:13px">Не закрывай экран — разбор сохранится автоматически.</p>');
    let pc = 0, stop = false;
    const paint = (v) => { const b = document.getElementById('pdpb'), c = document.getElementById('pdpc'), st = document.getElementById('pdst'), l = document.getElementById('pdpl'); if (!b) return;
      b.style.width = v + '%'; c.textContent = Math.floor(v) + '%';
      let k = 0; at.forEach((x, i) => { if (v >= x) k = i; }); if (st) st.textContent = steps[Math.min(k, steps.length - 1)];
      const left = Math.ceil((expect - (Date.now() - t0)) / 1000); if (l) l.textContent = v >= 100 ? 'Готово' : left > 1 ? 'осталось ~' + left + ' сек' : 'почти готово…'; };
    const tick = () => { if (stop) return; const t = Date.now() - t0; pc = t < expect ? 90 * t / expect : 90 + 8 * (1 - Math.exp(-(t - expect) / (expect * 0.6))); paint(pc); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    return {
      ms: () => Date.now() - t0,
      done: (cb) => { stop = true; const from = pc, s0 = Date.now(); const fin = () => { const k = Math.min(1, (Date.now() - s0) / 350); paint(from + (100 - from) * k); if (k < 1) requestAnimationFrame(fin); else setTimeout(cb, 150); }; requestAnimationFrame(fin); },
      fail: () => { stop = true; }
    };
  }
  function loading(title, steps, ms, done) {
    H.openSheet('<h2>' + esc(title) + '</h2><p class="mut" id="pdst" style="margin-top:-6px">' + esc(steps[0]) + '</p><p class="pd-dots" style="text-align:center;margin:30px 0">&nbsp;<i></i><i></i><i></i></p>', () => {
      steps.forEach((t, i) => setTimeout(() => { const e = document.getElementById('pdst'); if (e) e.textContent = t; }, (ms / steps.length) * i));
      setTimeout(done, ms);
    });
  }

  // ---------- запуск разбора ----------
  // Реальный режим: ответ приходит с сервера (Groq), права и списание тоже на сервере. Включается кнопкой в демо-панели и только при входе в аккаунт.
  // Реальный режим (сервер, ИИ, тестовая оплата Robokassa): в проде всегда; в превью — для настоящего аккаунта, если не включён «Демо-пример».
  // Пользователь «Демо без входа» всегда в демо.
  const realUser = () => { const id = H && H.userId ? H.userId() : null; return !!id && id !== 'demo-preview' && id !== 'guest'; };
  const real = () => LIVE || (realUser() && LS('ielts_pd_real') !== '0');
  // Счётчики воронки на сервере (без персональных данных). Только в реальном режиме, ошибки не мешают.
  const ev = (k) => { if (real() && window.Cloud && Cloud.ev) Cloud.ev(k).catch(() => {}); };
  // Запомнить результат в профиле: оценки и ошибки, без исходного текста
  function remember(d, ctx, ts) {
    if (!H || !H.addReview || !d || d.demo) return;
    H.addReview({ ts, kind: ctx.kind, q: String(ctx.question || '').slice(0, 160), band: d.band, criteria: d.criteria, tier: d.tier, total_errors: d.total_errors, errors: (d.errors || []).slice(0, 25).map((e) => ({ para: e.para, wrong: e.wrong, right: e.right, type: e.type, rule: String(e.rule || '').slice(0, 200) })) });
  }
  // «Не сейчас» после написанного эссе: один экран, который напоминает, что человек получит именно по своему тексту.
  // Без давления: одна кнопка покупки, пример, короткий вопрос «что остановило» (обезличенные счётчики) и «Нет, спасибо».
  function stay() {
    ev('stay_view');
    setTimeout(() => offerTrialOnClose('stay'), 0);
    const w = (String((CTX && CTX.text) || '').match(/[A-Za-z’'-]+/g) || []).length, p1 = price('one');
    H.openSheet('<div class="pd-stay"><h2>Твоё эссе уже готово к разбору</h2><p>' + w + ' слов написано. Осталось узнать, на какой балл.</p><ul>' +
      '<li><b>Твой Band по 4 критериям</b> — как поставит экзаменатор</li><li><b>Какие ошибки стоят баллов</b>, а какие нет</li><li><b>Твой же текст на Band 7</b> — с твоими идеями</li></ul>' +
      '<p class="pd-stay-s">Если разбор не получится, он вернётся на баланс автоматически.</p></div>' +
      '<div class="stack"><button class="btn pd-shine" id="pdsgo">' + cta('Узнать балл', p1 + ' ₽') + '</button><button class="btn" id="pdssm">Посмотреть пример разбора</button></div>' +
      '<p class="pd-why">Что остановило? <button data-w="price">Дорого</button><button data-w="trust">Не уверен в качестве</button><button data-w="think">Подумаю</button></p>' +
      '<button class="pd-link" id="pdsno">Нет, спасибо</button>', () => {
      document.getElementById('pdsgo').onclick = () => { ev('stay_buy'); paywall('one'); };
      document.getElementById('pdssm').onclick = () => { ev('sample_view'); render(Object.assign(demoData('paid'), { sample: true })); };
      document.getElementById('pdsno').onclick = () => H.closeSheet();
      document.querySelector('.pd-why').onclick = (e) => { const b = e.target.closest('[data-w]'); if (!b) return; ev('why_' + b.dataset.w); H.closeSheet();
        H.toast(b.dataset.w === 'price' ? 'Понимаем. Следи за промокодами — они бывают' : b.dataset.w === 'trust' ? 'Посмотри пример разбора — там видно, что ты получишь' : 'Эссе сохранено, вернуться можно в любой момент'); };
    });
  }
  let CTX = null; // { kind, question, text } из листа «Анализ текста»
  const STEPS_TXT = ['Проверяю структуру и аргументы…', 'Оцениваю по критериям IELTS…', 'Ищу ошибки и слабые места…', 'Собираю разбор…'];
  function syncEnt(v) { if (!v) return; ent.tests = v.tests || ent.tests || {}; ent.credits = v.credits; ent.free = v.free_left; ent.fnext = v.free_next ? (typeof v.free_next === 'number' ? v.free_next : Date.parse(v.free_next) || 0) : 0; if (v.gift) giftNote(); ent.prem = !!v.premium_until; ent.premium_until = v.premium_until || ''; ent.ban = !!v.banned; ent.used = DAILY - (v.daily_left || 0);
    ent.mleft = v.month_left == null ? null : v.month_left; ent.club = v.club || 0; ent.club_until = v.club_until || ''; ent.trial = !!v.trial; ent.trial_ok = !!v.trial_ok; DAILY = v.daily_cap || 3; ent.used = DAILY - (v.daily_left || 0); save(); }
  // Разбор сделан — сообщаем приложению, чтобы задание отметилось выполненным
  function reviewed(ctx) { try { if (ctx && ctx.wid) window.dispatchEvent(new CustomEvent('ielts:reviewed', { detail: { wid: ctx.wid, text: ctx.text } })); } catch (e) { /* ignore */ } }
  function run(opt) {
    if (real() && CTX && window.Cloud && Cloud.review) return runReal(opt);
    let tier;
    if (ent.prem && dailyLeft() > 0) { ent.used = (ent.used || 0) + 1; if (ent.mleft != null) ent.mleft--; tier = 'paid'; } else if (ent.credits > 0) { ent.credits--; tier = 'paid'; } else { ent.free--; tier = 'free'; }
    save();
    const pr = progress('Читаю текст', STEPS_TXT, 3000); setTimeout(() => { reviewed(CTX); pr.done(() => render(demoData(tier))); }, 3000);
  }
  async function runReal(opt) {
    const ctx = { ...CTX }, owner = H.archiveOwner();
    if (!opt) {
      try {
        const saved = (await archived()).reverse().find(r => r.result.tier === 'paid' && r.kind === ctx.kind && r.question === ctx.question && r.text === ctx.text);
        if (saved) { reviewed(ctx); render(saved.result, saved.text, saved.prev); return; }
      } catch { /* A new review can still be generated. */ }
    }
    const words = (ctx.text.match(/[A-Za-z’'-]+/g) || []).length;
    const guess = (ent.prem && dailyLeft() > 0) || ent.credits > 0 ? 'paid' : 'free';
    const pr = progress('Читаю текст', STEPS_TXT, expectMs(guess, words));
    try {
      const r = await Cloud.review(Object.assign({ kind: ctx.kind, question: ctx.question, text: ctx.text, goal: goal() }, opt || {}));
      const took = pr.ms(); learnMs((r.result && r.result.tier) || guess, took, words); syncEnt(r.ent);
      const prev = prevFor(ctx), ts = Date.now();
      if (owner !== H.archiveOwner()) return;
      remember(r.result, ctx, ts);
      reviewed(ctx);
      try { await archiveStore('readwrite', store => store.add({ ...ctx, owner, ts, result: r.result, prev: prev && { band: prev.band } })); }
      catch { H.toast('Не удалось сохранить полный разбор на устройстве'); }
      pr.done(() => render(r.result, ctx.text, prev));
    } catch (e) {
      pr.fail(); H.closeSheet(); H.toast(String(e.message || e));
      try { syncEnt(await Cloud.me()); } catch (e2) { /* ignore */ }
      if (/Нет доступных/.test(String(e.message))) setTimeout(paywall, 300);
    }
  }

  const blurBox = (inner, label) => '<div class="pd-lock"><div class="pd-blur">' + inner + '</div><div class="pd-tag">' + lk(label) + '</div></div>';

  // Демо-данные в том же виде, в каком их отдаёт сервер
  function demoData(tier) {
    const e2 = (f, i) => ({ para: 2, wrong: f[0], right: f[1], rule: f[2], type: 'Грамматика' });
    const base = { band: 6, range: [5.5, 6], criteria: { TR: 6, CC: 6, LR: 5.5, GRA: 5.5 }, weakest_para: 2, weakest_fixed: FIX2_TEXT, demo: true,
      pull_down: [{ title: 'Грамматика', text: 'Согласование подлежащего и сказуемого сломано почти в каждом абзаце (it also have, parents has, government pay). Это держит Grammatical Range & Accuracy на 5.5.' }, { title: 'Позиция', text: 'Вы пишете «partly agree», но идея из вывода (бесплатно только для лучших студентов) нигде не раскрыта в основной части. Это снижает Task Response.' }] };
    if (tier !== 'paid') return Object.assign(base, { tier: 'free', errors: FIX2.map(e2), total_errors: 12, shown_errors: 7, locked: { errors: 5, paras: 4, band7: true, band8: true, vocab: 6, plan: 5 } });
    return Object.assign(base, { tier: 'paid', errors: FIX2.map(e2).concat(ALLFIX.map((f) => ({ para: 1, wrong: f[0], right: f[1], rule: f[3], type: f[2] === 'LR' ? 'Лексика' : 'Грамматика' }))), total_errors: 12,
      error_types: TYPES.map((t) => ({ name: t[0], count: t[1] })), paras: PARAS.map((x) => ({ title: x[0], note: x[1] })), band7_text: BAND7, band8_para: BAND8, vocab: VOCAB, plan: STEPS.map((x) => ({ title: x[0], gain: x[1], time: x[2] })) });
  }

  // Подсветка ошибок в исходном абзаце (всё экранируется, подсвечиваются только дословные цитаты)
  function mark(par, errs) {
    let h = esc(par);
    errs.forEach((e) => { const w = esc(e.wrong); if (w && h.indexOf(w) >= 0) h = h.replace(w, '<span class="pd-del">' + w + '</span>'); });
    return h;
  }
  const paragraphs = (t) => String(t || '').split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);

  function render(d, essay, prev) {
    const full = d.tier === 'paid', crit = [['Task Response', d.criteria.TR], ['Coherence & Cohesion', d.criteria.CC], ['Lexical Resource', d.criteria.LR], ['Grammatical Range & Accuracy', d.criteria.GRA]];
    const band = d.band, gap = goal() - band, n = d.total_errors;
    let h = '<div class="pd-head"><h2>Расширенный разбор</h2><span class="pd-hp">' + (full ? 'Полный' : 'Бесплатная часть') + '</span></div><p class="mut" style="margin:-6px 0 12px">' + (d.sample ? 'Пример на демо-тексте · ' : d.demo ? 'Демо-пример · ' : '') + 'оценка приблизительная, это не официальный результат</p>';
    const was = d.recheck && d.prev_band != null ? d.prev_band : prev && prev.band != null ? prev.band : null;
    if (was != null && !d.demo) h += '<div class="pd-card"><b>' + (band > was ? 'Band вырос: ' : band < was ? 'Band изменился: ' : 'Band тот же: ') + Number(was).toFixed(1) + ' → ' + band.toFixed(1) + '</b><div class="mut" style="margin-top:4px;font-size:13px">По сравнению с прошлым разбором этой темы.</div></div>';
    h += '<div style="display:flex;align-items:flex-end;gap:12px"><div class="pd-band">≈ ' + band.toFixed(1) + '</div><div class="mut" style="padding-bottom:6px">диапазон ' + d.range[0].toFixed(1) + '–' + d.range[1].toFixed(1) + '</div></div>';
    h += crit.map((c) => '<div class="pd-row"><span>' + esc(c[0]) + '</span><b>' + c[1].toFixed(1) + '</b><div class="bar"><i style="width:' + Math.round(c[1] / 9 * 100) + '%"></i></div></div>').join('');
    h += gap > 0 ? '<div class="pd-card"><b>До вашей цели Band ' + gs() + ' не хватает ≈ ' + gap.toFixed(1) + '</b><div class="mut" style="margin-top:4px">Это достижимо: ' + (n ? 'найдено ' + n + ' ' + plural(n) + ', и каждая закрывает часть разрыва.' : 'главное закрыть слабые места ниже.') + '</div></div>'
      : '<div class="pd-card"><b>Ваша цель Band ' + gs() + ' уже в зоне досягаемости</b><div class="mut" style="margin-top:4px">Закрепите результат' + (n ? ': ' + n + ' ' + plural(n) + ' могут стоить вам баллов в день экзамена.' : '.') + '</div></div>';
    if (d.examiner_view) h += '<h3>Глазами экзаменатора</h3><p style="margin:0 0 8px">' + esc(d.examiner_view) + '</p>';
    if (full && d.crit_notes && Object.keys(d.crit_notes).length) h += '<h3>Оценка по критериям IELTS</h3><div class="list" style="padding:4px 16px">' + ['TR', 'CC', 'LR', 'GRA'].filter((k) => d.crit_notes[k]).map((k) => '<div class="rowi" style="padding:10px 0;align-items:flex-start"><span class="grow"><b>' + k + ' · ' + (d.criteria && d.criteria[k] != null ? Number(d.criteria[k]).toFixed(1) : '') + '.</b> ' + esc(d.crit_notes[k]) + '</span></div>').join('') + '</div>';
    if (full && d.goal_gap) h += '<h3>Что отделяет от цели Band ' + gs() + '</h3><p style="margin:0 0 8px">' + esc(d.goal_gap) + '</p>';
    if (d.pull_down.length) h += '<h3>Что тянет балл вниз</h3><div class="list" style="padding:4px 16px">' + d.pull_down.map((x) => '<div class="rowi" style="padding:10px 0"><span style="color:var(--warn)">!</span><span class="grow"><b>' + esc(x.title) + '.</b> ' + esc(x.text) + '</span></div>').join('') + '</div>';
    const wp = d.weakest_para, orig = essay ? paragraphs(essay)[wp - 1] : (d.demo ? SAMPLE[1] : '');
    h += '<h3>Разбор самого слабого абзаца (абзац ' + wp + ')</h3>' + (orig ? '<p style="margin:0 0 8px">' + mark(orig, d.errors.filter((e) => e.para === wp)) + '</p>' : '') +
      (d.weakest_fixed ? '<p class="mut" style="margin:0 0 4px">Исправлено:</p><p style="margin:0 0 10px"><span class="pd-ins">' + esc(d.weakest_fixed) + '</span></p>' : '');
    const fixRow = (f, tail) => '<div class="rowi" style="padding:10px 0;align-items:flex-start"><span class="grow"><span class="pd-del">' + esc(f.wrong) + '</span> → <span class="pd-ins">' + esc(f.right) + '</span><div class="mut" style="margin-top:2px;font-size:13px">' + esc(f.rule) + (tail || '') + '</div></span></div>';
    const wpErr = d.errors.filter((e) => e.para === wp);
    if (wpErr.length) h += '<div class="list" style="padding:4px 16px">' + wpErr.map((f) => fixRow(f)).join('') + '</div>';
    if (full) {
      const rest = d.errors.filter((e) => e.para !== wp);
      if (d.error_types && d.error_types.length) h += '<h3>Количество ошибок по темам</h3><div class="pd-card">' + d.error_types.map((t) => '<div class="pd-row" style="margin:6px 0"><span>' + esc(t.name) + '</span><b>' + t.count + ' ' + plural(t.count) + '</b><div class="bar"><i style="width:' + Math.round(t.count / Math.max(1, n) * 100) + '%"></i></div></div>').join('') + '</div>';
      if (rest.length) h += '<h3>Остальные ошибки</h3><div class="list" style="padding:4px 16px">' + rest.map((f) => fixRow(f, ' · Абзац ' + f.para)).join('') + '</div>';
      if (d.paras && d.paras.length) h += '<h3>Разбор аргументации по абзацам</h3><div class="list" style="padding:4px 16px">' + d.paras.map((x) => '<div class="rowi" style="padding:10px 0;align-items:flex-start"><span class="grow"><b>' + esc(x.title) + '</b><div class="mut" style="margin-top:2px;font-size:13px">' + esc(x.note) + '</div></span></div>').join('') + '</div>';
      if (d.band7_text && d.band7_text.length) h += '<h3>Ваш текст на уровне Band 7</h3>' + d.band7_text.map((p) => '<p style="margin:0 0 8px"><span class="pd-ins">' + esc(p) + '</span></p>').join('');
      if (d.band8_para) h += '<h3>Образец сильного абзаца (Band 8)</h3><p style="margin:0 0 8px"><span class="pd-ins">' + esc(d.band8_para) + '</span></p><p class="mut" style="margin:0">Образец написан под ваш вопрос. Не заучивайте, а возьмите структуру.</p>';
      if (d.vocab && d.vocab.length) h += '<h3>Словарь: что заменить</h3><div class="list" style="padding:4px 16px">' + d.vocab.map((v) => '<div class="rowi" style="padding:8px 0"><span class="grow">' + esc(v[0]) + ' → <b>' + esc(v[1]) + '</b></span></div>').join('') + '</div>';
      if (d.plan && d.plan.length) h += '<h3>План на неделю</h3><div class="list" style="padding:4px 16px">' + d.plan.map((x, i) => '<div class="rowi" style="padding:10px 0;align-items:flex-start"><span style="font-weight:700;color:var(--acc)">' + (i + 1) + '</span><span class="grow"><b>' + esc(x.title) + '</b><div class="mut" style="margin-top:2px;font-size:13px">' + esc(x.gain) + (x.time ? ' · ' + esc(x.time) : '') + '</div></span></div>').join('') + '</div>';
      if (!d.demo && H.addErrors) h += '<div class="stack" style="margin-top:12px"><button class="btn" id="pderr">Добавить ошибки в журнал (' + d.errors.length + ')</button>' + (d.vocab && d.vocab.length ? '<button class="btn" id="pdvoc">Добавить слова в карточки (' + d.vocab.length + ')</button>' : '') + '</div>';
      if (!ent.prem) h += '<div class="pd-card" style="display:flex;align-items:center;gap:12px"><div style="flex:1"><b>Проверка исправленной версии</b><div class="mut" style="font-size:13px">Перепишите текст и получите новый band. Входит в Premium.</div></div>' + lk('Premium', true) + '</div>';
    } else {
      const L = d.locked || {}, pct = Math.round(d.shown_errors / Math.max(1, d.total_errors) * 100);
      h += '<h3>Что ещё в полном разборе</h3>' +
        (d.total_errors ? '<div class="pd-card"><b>Найдено ' + d.total_errors + ' ' + plural(d.total_errors) + ', открыто ' + d.shown_errors + '</b><div class="pd-meter"><i style="width:' + pct + '%"></i></div><div class="mut" style="font-size:12.5px">Бесплатно разобран 1 абзац. Остальные ' + (L.errors || 0) + ' и логика других абзацев скрыты.</div></div>' : '') +
        '<div class="pd-card" style="padding:4px 16px">' + [['Все ' + d.total_errors + ' ' + plural(d.total_errors), 'по всем абзацам, с объяснением правила'], ['Ваш текст, переписанный сильнее', 'ваши идеи на уровне Band 7 и образец Band 8'], ['Разбор аргументации по абзацам', 'где мысль слабая и как её усилить'], ['План на неделю', 'что тренировать и сколько band это даст']].map((f) => '<div class="pd-feat"><div class="g"><b>' + esc(f[0]) + '</b><span class="d">' + esc(f[1]) + '</span></div>' + lk('закрыто', true) + '</div>').join('') + '</div>' +
        '<div class="stack" style="margin-top:14px"><button class="btn pd-shine" id="pdup">Открыть полный разбор</button></div><p class="mut" style="text-align:center;margin:8px 0 0">Один разбор ' + planOf('one').price + ' ₽ · пакет из 5 за ' + planOf('five').price + ' ₽</p>' +
        '<p class="mut" style="text-align:center;margin:8px 0 0">Premium: до ' + DAILY + ' разборов в день (' + MONTHLY + ' в месяц)</p>';
    }
    const wOffer = window.ResultOffer && window.Library && Library.leftFree && ResultOffer.offerDue('W', ent, Library.leftFree('W')) ? ResultOffer.offerCopy('W') : null;
    if (wOffer) h += '<section class="roffer"><b>' + esc(wOffer.title) + '</b><span>' + esc(wOffer.sub) + '</span><button class="btn" id="rofferbtn">' + esc(wOffer.cta) + '</button></section>';
    h += '<div class="stack" style="margin-top:10px"><button class="btn" id="pdx">Закрыть</button></div>';
    H.openSheet(h, () => {
      const ob = document.getElementById('rofferbtn'); if (ob) ob.onclick = () => { if (trialOk()) { H.closeSheet(); trialScreen(); } else { H.closeSheet(); premium('W'); } };
      const u = document.getElementById('pdup'); if (u) u.onclick = paywall; document.getElementById('pdx').onclick = () => H.closeSheet();
      const er = document.getElementById('pderr'); if (er) er.onclick = () => { const n = H.addErrors(errorsToLog(d)); er.disabled = true; er.textContent = n ? 'Добавлено в журнал: ' + n : 'Эти ошибки уже в журнале'; };
      const vo = document.getElementById('pdvoc'); if (vo) vo.onclick = () => { const n = H.addWords(d.vocab); vo.disabled = true; vo.textContent = n ? 'Добавлено карточек: ' + n : 'Эти слова уже в карточках'; };
      if (!d.sample) setTimeout(confetti, 250);
    });
  }
  const plural = (n) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? 'ошибок' : k === 1 ? 'ошибка' : k >= 2 && k <= 4 ? 'ошибки' : 'ошибок'; };

  // Ошибки разбора в формате журнала ошибок приложения (тег по критерию, фрагмент, исправление, правило)
  const TAG = { GRA: 'W-GRA', LR: 'W-LR', SP: 'W-LR', CC: 'W-CC', TR: 'W-TR', 'Грамматика': 'W-GRA', 'Лексика': 'W-LR' };
  function errorsToLog(d) {
    return (d.errors || []).filter((e) => e && e.wrong && e.right).slice(0, 25).map((e) => ({ tag: TAG[e.type] || 'W-GRA', snippet: String(e.wrong).slice(0, 200), fix: String(e.right).slice(0, 240) + (e.rule ? ' — ' + String(e.rule).slice(0, 200) : ''), src: 'ai' }));
  }

  const SEC = { L: 'аудирования', R: 'чтения', W: 'письма' };
  const PACK_NAME = (k) => (k[1] === '1' ? '10' : '5') + ' тестов ' + SEC[k[0].toUpperCase()];
  const PREM_OPT_BASE = ['prem', 'Premium · 30 дней', ['Все тесты аудирования, чтения и письма сразу', 'До ' + DAILY + ' расширенных разборов эссе в день', 'Проверка исправленной версии', 'Все новые функции'], true];
  // Premium на 3 месяца: те же права, 90 дней; скидка запуска не действует
  const PREM3_OPT = ['prem3', 'Premium · 3 месяца', ['Все тесты аудирования, чтения и письма сразу', 'До ' + DAILY + ' расширенных разборов эссе в день', 'Проверка исправленной версии', 'Все новые функции'], true];
  const PREM_OPT_X = () => (ent.prem && !ent.club ? [PREM_OPT_BASE[0], 'Продлить Premium · +30 дней'].concat(PREM_OPT_BASE.slice(2)) : PREM_OPT_BASE);
  const REVIEW_OPTS = [
    ['five', 'Пакет из 5 разборов', ['5 полных разборов', 'Не сгорают, тратьте когда удобно'], false],
    ['one', 'Один полный разбор', ['Все ошибки, текст на Band 7, план'], false]
  ];
  const packOpts = (sec) => { const l = sec.toLowerCase(); return [[l + '10', PACK_NAME(l + '10'), ['Любые 10 тестов на выбор', 'Остаются навсегда'], false], [l + '5', PACK_NAME(l + '5'), ['Любые 5 тестов на выбор', 'Остаются навсегда'], false]]; };
  // Клуб показывается первым, только если сервер включил его в предложение (участникам); тогда отметка «Выгоднее всего» только у клуба
  const CLUB_OPT = ['club', 'Клуб · 30 дней', ['Premium входит', 'Reading-спринт: задание каждый день', 'Созвон раз в неделю и чат в Telegram'], true];
  const isMember = () => ent.club > 0 && (Date.parse(ent.club_until || '') || 0) > Date.now();
  const CLUB_OPEN = false; // набор в Клуб закрыт: строка видна, цены и оплаты нет, только лист ожидания (включить к 3-му потоку)
  const hasClub = () => CLUB_OPEN && !isMember() && offer().plans.some((x) => x.sku === 'club');
  const clubClosed = () => !hasClub() && !isMember();
  const clubClosedOpt = () => ['club', 'Клуб · 30 дней', ['Premium входит', 'Reading-спринт: задание каждый день', 'Созвон раз в неделю и чат в Telegram'], false];
  let SHOPSEC = ''; // '' — разборы эссе; L/R/W — пакеты раздела
  // Premium уже есть, а разборы на сегодня/месяц кончились: продлевать Premium бессмысленно — предлагаем только разовые разборы
  const capHit = () => !!(CTX && !SHOPSEC && ent.prem && dailyLeft() <= 0);
  // Срок Premium выбирается переключателем внутри одной строки (30 дней / 3 месяца), чтобы не добавлять строк в список
  const premRow = (cur) => (cur === 'prem3' ? PREM3_OPT : PREM_OPT_X());
  const opts = (cur) => { const base = (capHit() ? [] : [premRow(cur)]).concat(SHOPSEC ? packOpts(SHOPSEC) : REVIEW_OPTS); return hasClub() ? [CLUB_OPT].concat(base.map((o) => [o[0], o[1], o[2], false])) : clubClosed() ? base.concat([clubClosedOpt()]) : base; };
  const firstTag = (k) => /^[lrw]5$/.test(k) && planOf(k).why === 'first' ? 'Первый пакет' : '';
  const noteFor = (k) => k === 'prem3' ? '≈ ' + Math.round(price(k) / 3) + ' ₽ в месяц' : k === 'club' || k === 'prem' ? '≈ ' + Math.round(price(k) / 30) + ' ₽ в день' : k === 'five' ? Math.round(price('five') / 5) + ' ₽ за разбор' : /^[lrw]\d+$/.test(k) ? Math.round(price(k) / (k.length === 3 ? 10 : 5)) + ' ₽ за тест' : 'разово';
  const examLine = () => { const d = H && H.testDays ? H.testDays() : null; return d != null && d >= 0 ? ' До экзамена ' + d + ' ' + (d % 10 === 1 && d % 100 !== 11 ? 'день' : d % 10 >= 2 && d % 10 <= 4 && (d % 100 < 10 || d % 100 >= 20) ? 'дня' : 'дней') + '.' : ''; };
  // Окно Premium из баннеров разделов: что откроется, цена и выбор — Premium или пакет тестов раздела
  const PREM_HEAD = { R: 'Все тексты для чтения — сразу', L: 'Все тесты аудирования — сразу', W: 'Все задания с образцами — сразу' };
  // Уже есть Premium (или клуб): показываем статус и куда идти, а не продаём заново
  function premiumActive(sec) {
    const until = ent.premium_until || ent.club_until || '', d = until ? new Date(until) : null, left = d ? Math.max(0, Math.ceil((d - Date.now()) / DAY)) : 0;
    const go = (h) => { H.closeSheet(); if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
    H.openSheet('<div class="pd-prem-h"><span>✦ Premium активен</span><h2>Всё уже открыто</h2><p class="mut">' + (d ? 'До ' + fmtDate(until) + ' · осталось ' + left + ' дн.' : 'Premium подключён') + (ent.club ? ' · входит в клуб' : '') + '</p></div>' +
      '<div class="pd-card review-features"><div class="pd-feat"><div class="g"><b>Разборы эссе сегодня</b><span class="d">' + dailyLeft() + ' из ' + DAILY + '</span></div></div>' +
      '<div class="pd-feat"><div class="g"><b>Тесты чтения, аудирования и письма</b><span class="d">Все открыты, новые — сразу в день выхода</span></div></div></div>' +
      '<div class="stack"><button class="btn pd-shine" id="pago">' + (sec === 'W' ? cta('Разобрать эссе', dailyLeft() + ' из ' + DAILY) : cta('К тестам ' + SEC_RU[sec], 'всё открыто')) + '</button>' +
      '</div>', () => {
      document.getElementById('pago').onclick = () => (sec === 'W' ? show() : go(SEC_GO[sec]));
    });
  }
  // Свежие права с сервера: перед показом Premium/магазина и при возврате во вкладку (не чаще раза в 20 с без force)
  let freshAt = 0, freshP = null;
  const sig = () => JSON.stringify([!!ent.prem, ent.premium_until || '', ent.club_until || '', ent.credits || 0, ent.tests || {}, !!ent.ban]);
  function fresh(force) {
    if (!real() || !window.Cloud || !Cloud.me) return Promise.resolve(false);
    if (freshP) return freshP;
    if (!force && Date.now() - freshAt < 20000) return Promise.resolve(false);
    const before = sig();
    freshP = Cloud.me().then((v) => { freshAt = Date.now(); if (typeof v.club_spots === 'number') clubSpots = v.club_spots; syncEnt(v); try { updateBadge(); } catch (e) { /* ignore */ } return sig() !== before; })
      .catch(() => false).finally(() => { freshP = null; });
    return freshP;
  }
  // ---------- Возврат с оплаты без страницы «оплата прошла»: отмена, «назад», закрытая вкладка, СБП, приложение банка ----------
  // ielts_pd_before — последний заказ (сутки): rec — окно уже возвращали, ok — вернулись по Success URL.
  // Решает только сервер: заказ оплачен → итог покупки, не оплачен → то же окно оплаты, один раз на возврат.
  const pendGet = () => { try { const b = JSON.parse(LS('ielts_pd_before') || 'null'); return b && b.inv && b.ts > Date.now() - DAY ? b : null; } catch (e) { return null; } };
  const recoverNote = '<div class="pd-recover" id="pdrec" role="status">Оплата не прошла. Всё сохранили, можно попробовать ещё раз</div>';
  let leaving = null, settleP = null;
  function leave(url, unlock) { leaving = unlock; location.href = url; setTimeout(() => { if (leaving === unlock) unlock(); }, 10000); }
  function settle(how) {
    const b = pendGet();
    if (!b || !real() || !realUser() || (PAYRET && how !== 'fail')) return Promise.resolve('');
    if (how !== 'fail' && how !== 'back' && leaving && Date.now() - b.ts < 5000) return Promise.resolve(''); // ещё уходим на оплату
    if (settleP) return settleP;
    settleP = (async () => {
      let st; try { st = await Cloud.orderStatus(b.inv); } catch (e) { if (leaving) leaving(); leaving = null; return 'error'; }
      const now = pendGet(); if (!now || now.inv !== b.inv) return '';
      const sheet = document.querySelector('#sheets .sheet'), own = !!leaving || !!document.getElementById('pdrec');
      if (st === 'paid') { if (sheet && !own && how !== 'fail') return 'busy'; leaving = null; PAYRET = 'paid'; afterPay(); return 'paid'; }
      if (st !== 'new') return '';
      if (how !== 'fail' && (now.rec || now.ok)) { if (leaving) leaving(); leaving = null; return 'seen'; }
      if (sheet && !own && how !== 'fail') return 'busy';
      leaving = null; now.rec = 1; LS('ielts_pd_before', JSON.stringify(now)); ev('pay_restore');
      await recover(now); return 'shown';
    })().finally(() => { settleP = null; });
    return settleP;
  }
  async function recover(b) {
    if (b.gift) { if (window.Gift) await Gift.buy(b.sku, b); } else {
      if (b.essay) { try { const d = JSON.parse(LS('ielts_pd_draft') || 'null'); if (d && d.text) CTX = d; } catch (e) { /* без эссе */ } }
      await paywall(undefined, b.sec || (/^[lrw]\d+$/.test(b.sku) ? b.sku[0].toUpperCase() : ''), b);
    }
    // Подтверждение банка могло задержаться: пока окно открыто, перепроверяем заказ
    let n = 0; const t = setInterval(() => { if (++n > 36 || !document.getElementById('pdrec') || !pendGet()) return clearInterval(t); if (!leaving && document.visibilityState !== 'hidden') settle(); }, 5000);
  }
  // Перед повторной оплатой: если прошлый заказ всё-таки оплачен, второй раз деньги не берём
  async function alreadyPaid() {
    const b = pendGet(); if (!b || !b.rec) return false;
    if (await Cloud.orderStatus(b.inv) !== 'paid') return false;
    PAYRET = 'paid'; afterPay(); return true;
  }
  function onBack() {
    if (document.visibilityState === 'hidden') return;
    const pend = !!pendGet();
    (pend ? fresh(true) : fresh()).then((ch) => {
      if (pend) settle(); if (ch && window.Library && Library.resetW) Library.resetW(); if (ch && window.Ctx && Ctx.render && !document.querySelector('#sheets .sheet')) Ctx.render(); });
  }
  if (document.addEventListener) document.addEventListener('visibilitychange', onBack); if (window.addEventListener) window.addEventListener('pageshow', (e) => { if (e.persisted) settle('back'); }); if (window.addEventListener) window.addEventListener('focus', onBack);
  // ---------- Пригласи друга: +7 дней Premium обоим после его первой оплаты ----------
  const refBtn = (id) => '<p class="pd-links pd-two"><button class="pd-link" id="' + id + '">🎁 +7 дней за друга</button><span>·</span><button class="pd-link" id="' + id + 'tg">🔔 Напоминания</button></p>';
  // Привязка Telegram: одноразовая ссылка t.me/<бот>?start=L…, бот присылает 1 напоминание в день, если не занимался
  function tgDeep(url) {
    const match = typeof url === 'string' && /^https:\/\/t\.me\/([A-Za-z][A-Za-z0-9_]{0,31})\?start=([A-Za-z0-9_-]{1,64})$/.exec(url);
    return match ? 'tg://resolve?domain=' + match[1] + '&start=' + match[2] : null;
  }
  // Открыть чат с ботом. Внутри Telegram (мини-приложение) ссылки tg:// и window.open не работают:
  // просим сам Telegram открыть ссылку и закрыть мини-приложение. Снаружи — обычная ссылка tg://.
  function tgGo(url, deep) {
    let path = '';
    try { const u = new URL(url); path = u.pathname + u.search; } catch (e) { /* ignore */ }
    const send = (type, data) => {
      const d = JSON.stringify(data || {});
      if (window.TelegramWebviewProxy && window.TelegramWebviewProxy.postEvent) { window.TelegramWebviewProxy.postEvent(type, d); return true; }
      if (window.external && typeof window.external.notify === 'function') { window.external.notify(JSON.stringify({ eventType: type, eventData: data || {} })); return true; }
      if (window.parent && window.parent !== window) { window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data || {} }), '*'); return true; }
      return false;
    };
    const inTg = !!(window.TelegramWebviewProxy || /Telegram/i.test(navigator.userAgent) || (window.parent !== window && /telegram/i.test(document.referrer)));
    if (inTg && path && send('web_app_open_tg_link', { path_full: path })) { setTimeout(() => send('web_app_close'), 400); return 'tg'; }
    location.href = deep || url; return 'link';
  }
  async function tgOpen() {
    ev('tg_link');
    const demo = !real();
    const unavailable = 'Напоминания в Telegram скоро появятся';
    let r;
    if (!demo) {
      try { r = await Cloud.tgLink(); }
      catch (e) { H.toast(e.message || unavailable); return; }
    }
    const deep = tgDeep(r && r.url);
    const linked = r && r.linked;
    if (!demo && !linked && !deep) { H.toast(unavailable); return; }
    H.openSheet('<div class="pd-tr"><h2>Напоминания в Telegram</h2><p class="mut">Раз в день, если не занимался</p>' +
      (linked ? '<p>Напоминания уже включены ✓</p>' :
        '<div class="stack"><button class="btn pd-shine" id="tgapp">Открыть Telegram</button><button class="btn" id="tgweb">Открыть в браузере</button></div>') + '</div>', () => {
      if (linked) return;
      const demoToast = () => H.toast('Демо: привязка Telegram доступна в аккаунте');
      // Видимый отклик: человек понимает, что Telegram открывается, и что делать, если нет
      const opening = () => { const box = document.querySelector('.pd-tr'); if (box) box.innerHTML = '<h2>Открываю Telegram…</h2><p class="mut">В чате с ботом нажми «Запустить» (Start) — и напоминания включатся.</p><p class="mut" style="font-size:13px">Не открылось? Найди в Telegram бота и отправь ему /start — или нажми кнопку ещё раз через пару секунд.</p><button class="btn" id="tgretry">Попробовать ещё раз</button>'; const rb = document.getElementById('tgretry'); if (rb) rb.onclick = () => tgGo(r.url, deep); };
      document.getElementById('tgapp').onclick = () => {
        ev('tg_open_app');
        if (demo) { demoToast(); return; }
        tgGo(r.url, deep); opening();
      };
      document.getElementById('tgweb').onclick = () => {
        ev('tg_open_web');
        if (demo) { demoToast(); return; }
        if (tgGo(r.url, r.url) === 'link') { /* ссылка открывается */ } opening();
      };
    });
  }

  const bindRef = (id) => { const b = document.getElementById(id); if (b) b.onclick = () => { ev('ref_open'); refSheet(); }; const t = document.getElementById(id + 'tg'); if (t) t.onclick = tgOpen; };
  async function refSheet() {
    let r = { link: 'https://ielts.odkii-builds.ru/?ref=demo0000', invited: 0, rewarded: 0 };
    if (real()) { try { r = await Cloud.refInfo(); } catch (e) { H.toast(String(e.message || e)); return; } }
    H.openSheet('<div class="pd-tr"><span class="pd-tr-b">🎁 Пригласи друга</span><h2>+7 дней Premium вам обоим</h2>' +
      '<p class="mut" style="margin:0 0 14px">Друг регистрируется по твоей ссылке. Когда он впервые оплатит Premium, вы оба получите 7 дней Premium.</p>' +
      '<input class="pd-ref" id="refl" readonly value="' + esc(r.link) + '">' +
      '<div class="stack" style="margin-top:12px"><button class="btn pd-shine" id="refsh"><b>' + (navigator.share ? 'Поделиться ссылкой' : 'Скопировать ссылку') + '</b></button><button class="btn" id="refno">Закрыть</button></div>' +
      (r.invited ? '<p class="mut" style="margin:12px 0 0">Пришло по ссылке: ' + r.invited + ' · получили бонус: ' + r.rewarded + '</p>' : '') + '</div>', () => {
      document.getElementById('refno').onclick = () => H.closeSheet();
      document.getElementById('refsh').onclick = async () => {
        ev('ref_share');
        const text = 'Готовлюсь к IELTS здесь: тесты, карточки и разбор эссе. По моей ссылке тебе +7 дней Premium после первой оплаты';
        try { if (navigator.share) { await navigator.share({ title: 'IELTS Teacher', text, url: r.link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(r.link); H.toast('Ссылка скопирована'); } catch (e) { const i = document.getElementById('refl'); i.select(); document.execCommand('copy'); H.toast('Ссылка скопирована'); }
      };
    });
  }
  // ---------- Пробный Premium на 7 дней (без карты) ----------
  const trialOk = () => !ent.prem && !ent.ban && (real() ? !!ent.trial_ok : LS('ielts_pd_trial') !== '1');
  const trialBtn = (id) => (trialOk() ? '<button class="pd-trial" id="' + id + '">Попробовать 7 дней бесплатно</button>' : '');
  const bindTrial = (id, from) => { const b = document.getElementById(id); if (b) b.onclick = () => { ev('trial_view_' + from); trialScreen(); }; };
  const devId = () => { let d = LS('ielts_dev'); if (!d || !/^[A-Za-z0-9_-]{16,64}$/.test(d)) { const a = new Uint8Array(16); crypto.getRandomValues(a); d = 'd' + Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); LS('ielts_dev', d); } return d; };
  const dayFmt = (ms) => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  // Отказался от оплаты (закрыл окно тарифов или Premium) — предлагаем пробный. Не чаще раза в день.
  function offerTrialOnClose(from) {
    if (!H.onSheetClose || !trialOk()) return;
    H.onSheetClose(() => { const d = String(Math.floor(Date.now() / DAY)); if (LS('ielts_trial_offer') === d || !trialOk()) return; LS('ielts_trial_offer', d); ev('trial_view_' + from); trialScreen(); });
  }
  // Первый день: сразу после регистрации с планом один раз предлагаем пробный. Поверх другого окна не лезем
  async function welcomeTrial() {
    if (LS('ielts_trial_hello')) return;
    await fresh(true);
    if (!trialOk() || document.querySelector('.sheet, .ob')) return;
    LS('ielts_trial_hello', '1'); LS('ielts_trial_offer', String(Math.floor(Date.now() / DAY)));
    ev('trial_view_placement'); trialScreen(true);
  }
  function trialScreen(hello) { // hello: человек только что пришёл и слова Premium ещё не знает
    const now = Date.now(), D = 864e5;
    const steps = [['1', 'Сегодня', 'Открываются все тесты и разбор эссе (1 в день)', true], ['5', dayFmt(now + 4 * D), 'Напомним письмом, что пробный скоро закончится'], ['7', dayFmt(now + 7 * D), 'Premium выключится сам. Продлить можно, если понравится']];
    H.openSheet('<div class="pd-tr"><span class="pd-tr-b">✦ Premium</span><h2>' + (hello ? 'Открой всё на 7 дней бесплатно' : '7 дней Premium бесплатно') + '</h2><p class="pd-tr-s">' + (hello ? 'Premium: любой тест сразу, без недельного ожидания, и разбор эссе каждый день. Без карты, ничего не спишется' : 'Без карты. Ничего не спишется') + '</p>' +
      '<div class="pd-steps">' + steps.map(([n, t, d, on]) => '<div class="pd-step' + (on ? ' on' : '') + '"><i>' + n + '</i><div><b>' + esc(t) + '</b><span>' + esc(d) + '</span></div></div>').join('') + '</div>' +
      '<div class="stack"><button class="btn pd-shine" id="trgo"><b>Начать 7 дней бесплатно</b></button><button class="btn" id="trno">Не сейчас</button></div></div>', () => {
      document.getElementById('trno').onclick = () => H.closeSheet();
      document.getElementById('trgo').onclick = async () => {
        const b = document.getElementById('trgo'); b.disabled = true; b.textContent = 'Включаем…';
        try {
          if (real()) syncEnt((await Cloud.trial(devId())).ent);
          else { ent.prem = true; ent.trial = true; ent.trial_ok = false; ent.used = 0; DAILY = 1; ent.premium_until = new Date(Date.now() + 7 * 864e5).toISOString(); LS('ielts_pd_trial', '1'); save(); }
          ev('trial_start'); H.closeSheet(); confetti(); H.toast('Premium включён на 7 дней');
          try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) { /* ignore */ }
        } catch (e) { b.disabled = false; b.innerHTML = '<b>Начать 7 дней бесплатно</b>'; H.toast(String(e.message || e)); }
      };
    });
  }
  async function premium(sec) {
    window.Usage?.screen('premium');
    const tx = sec === 'LT', any = !tx && !/^[LRW]$/.test(sec || ''); sec = tx ? 'L' : any ? 'R' : sec; ev(tx ? 'prem_sheet_tx' : any ? 'prem_sheet_any' : 'prem_sheet_' + sec);
    await Promise.all([fresh(true), loadOffer()]);
    if (ent.prem) return premiumActive(sec);
    const pk = srvNew() ? 'prem3' : 'prem'; // тот же срок, что будет выбран в окне оплаты
    const pts = tx ? [
      ['M5 5h14v14H5zM8 9h8m-8 4h5', 'Тексты всех записей', 'Читай, что сказано, ответы подсвечены'],
      ['M4 19h16M6 15v-4m6 4V5m6 10V8', 'Все тесты аудирования', 'Открыты сразу, без ожидания'],
      ['m4 16 6-6 4 3 6-8m-5 0h5v5', 'Новые тесты каждую неделю', 'В день выхода']
    ] : [
      ['M4 19h16M6 15v-4m6 4V5m6 10V8', 'Чтение, аудирование и письмо', 'Все тесты открыты, не нужно ждать неделю'],
      ['M5 5h14v14H5zM8 9h8m-8 4h5', '3 полных разбора эссе в день', 'Band по 4 критериям и твой текст на Band 7'],
      ['m4 16 6-6 4 3 6-8m-5 0h5v5', 'Новые тесты каждую неделю', 'Попадают к тебе сразу, в день выхода']
    ];
    H.openSheet('<div class="pd-prem-h"><span>✦ Premium</span><h2>' + esc(tx ? 'Читай, что звучит в записи' : any ? 'Все тесты и разборы — сразу' : PREM_HEAD[sec]) + '</h2><p class="mut">' + (tx ? 'Тексты записей и все тесты — с Premium.' : 'Бесплатно — один новый тест в неделю. С Premium открыто всё, плюс разборы эссе.') + '</p></div>' +
      '<div class="pd-card review-features">' + pts.map(([path, t, d]) => '<div class="pd-feat"><span class="review-symbol"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg></span><div class="g"><b>' + t + '</b><span class="d">' + d + '</span></div></div>').join('') + '</div>' +
      (nyPrice(pk) ? '<div class="pd-pr"><s>'+planOf(pk).base+' ₽</s> <b>'+price(pk)+' ₽</b> <i class="pd-tg">−30%</i></div>' : '') +
      '<div class="stack"><button class="btn pd-shine" id="pmgo">' + cta('Открыть всё', price(pk) + (pk === 'prem3' ? ' ₽ / 3 мес' : ' ₽ / 30 дн')) + '</button>' +
      '<button class="btn" id="pmpk">Или пакет тестов</button>' + '</div><p class="pd-links"><button class="pd-link" id="pmno">Пока позанимаюсь бесплатно</button></p>', () => {
      document.getElementById('pmgo').onclick = () => { ev('prem_sheet_go'); paywall(undefined, sec); };
      document.getElementById('pmpk').onclick = () => { ev('prem_sheet_pack'); paywall('pack', sec); };
      document.getElementById('pmno').onclick = () => H.closeSheet();
      offerTrialOnClose('prem');
    });
  }
  function nyPrice(k) {
    return planOf(k).why === 'ny' && price(k) === planOf(k).price;
  }
  const NY_SNOW = '<svg class="ny-snow" viewBox="0 0 360 44" preserveAspectRatio="none" aria-hidden="true"><path class="ny-snow2" d="M0 0H360V30C350 38 336 40 322 34C306 27 296 38 276 37C256 36 248 25 228 28C208 31 198 41 176 38C156 35 146 27 126 30C106 33 98 42 76 39C56 36 48 27 30 30C18 32 8 38 0 35Z"/><path d="M0 0H360V22C352 31 338 35 324 29C310 22 298 31 280 30C262 29 254 18 234 21C214 24 204 34 182 31C162 28 154 17 132 20C112 23 104 33 84 32C64 31 56 20 38 22C24 24 12 31 0 27Z"/><g class="ny-glint"><circle cx="58" cy="14" r="1.3"/><circle cx="150" cy="10" r="1"/><circle cx="214" cy="15" r="1.3"/><circle cx="300" cy="12" r="1"/></g></svg>';
  const NY_FLAKES = [[6,0,7,4],[15,-3,9,5],[24,-5,6,3],[33,-1,8,4],[44,-6,10,6],[52,-2,7,3],[61,-4,8,4],[70,-7,9,5],[78,-1,6,3],[87,-5,8,4],[95,-3,7,5],[40,-8,11,3],[66,-9,10,4],[11,-8,8,3],[29,-4,9,4],[57,-6,7,5],[83,-2,10,3],[20,-7,8,5]];
  const nyFall = (h) => NY_FLAKES.map(([x,d,t,r],i) => '<i style="left:' + x + '%;width:' + r + 'px;height:' + r + 'px;animation-duration:' + t + 's;animation-delay:' + d + 's;--y:' + (h ? 14 + i * 37 % h : 60 + i * 37 % 130) + 'px"></i>').join('');
  // Густой снег для маленького баннера: 30 хлопьев разного размера, прозрачности, скорости и сноса (детерминированно)
  function nySnowS() {
    let out = '', r = 7;
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    for (let i = 0; i < 30; i++) {
      const sz = (1.4 + rnd() * 3.2).toFixed(1), op = (.45 + rnd() * .5).toFixed(2), t = (4 + rnd() * 6).toFixed(1), d = (-rnd() * 10).toFixed(1), dx = Math.round(-22 + rnd() * 30);
      out += '<i style="left:' + (rnd() * 100).toFixed(1) + '%;width:' + sz + 'px;height:' + sz + 'px;opacity:' + op + ';animation-duration:' + t + 's;animation-delay:' + d + 's;--dx:' + dx + 'px;--y:' + Math.round(8 + rnd() * 80) + 'px"></i>';
    }
    return out;
  }
  function nyArt() {
    const fall = nyFall(0);
    const seg = [[0,30,45,52,90,33],[90,33,135,54,180,34],[180,34,225,53,270,33],[270,33,315,52,360,31]];
    const col = ['#EF4444','#FBBF24','#22C55E','#3B82F6'];
    let lights = '', n = 0, wire = 'M0 30';
    for (let k = 0; k < 4; k++) seg.forEach(([x0,y0,cx,cy,x1,y1]) => {
      const o = k * 360; wire += 'Q' + (cx + o) + ' ' + cy + ' ' + (x1 + o) + ' ' + y1;
      [.17,.34,.5,.66,.83].forEach((t) => {
        const x = ((1-t)*(1-t)*(x0+o) + 2*(1-t)*t*(cx+o) + t*t*(x1+o)).toFixed(1), y = ((1-t)*(1-t)*y0 + 2*(1-t)*t*cy + t*t*y1 + 3).toFixed(1), c = col[n % 4];
        lights += '<g class="ny-l" style="animation-delay:' + (-(n % 4) * .6) + 's"><circle cx="' + x + '" cy="' + y + '" r="6" fill="' + c + '" opacity=".25"/><circle cx="' + x + '" cy="' + y + '" r="3.2" fill="' + c + '"/></g>'; n++;
      });
    });
    const bauble = (x, top, len, c) => '<path d="M' + x + ' 0V' + (top + len) + '" stroke="rgba(255,255,255,.55)" stroke-width="1"/><rect x="' + (x - 2.5) + '" y="' + (top + len - 2) + '" width="5" height="4" rx="1" fill="#D4D4D8"/><circle cx="' + x + '" cy="' + (top + len + 9) + '" r="8" fill="' + c + '"/><circle cx="' + (x - 3) + '" cy="' + (top + len + 6) + '" r="2.2" fill="#fff" opacity=".55"/>';
    return '<span class="ny-fall" aria-hidden="true">' + fall + '</span>' +
      '<svg class="ny-garland" viewBox="0 0 1440 120" preserveAspectRatio="xMinYMin slice" aria-hidden="true"><path d="' + wire + '" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="1"/>' + lights + '</svg>' +
      '<svg class="ny-garland" viewBox="0 0 360 120" preserveAspectRatio="xMaxYMin meet" aria-hidden="true">' +
      bauble(292, 43, 18, '#EC4899') + bauble(318, 42, 34, '#FBBF24') + bauble(342, 39, 12, '#7DD3FC') + '</svg>' +
      NY_SNOW;
  }
  // Новогодняя акция: одни правила для большого баннера на «Сегодня» и маленького в ротации на разделах. Крестика нет.
  const nyNow = () => { const ny = offer().ny; return ny && ny.on === true && !ent.prem && !isMember() && Date.now() < Date.parse(ny.until) ? ny : null; };
  const nyDate = (ny) => new Date(ny.until).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' });
  const nyPct = (ny) => Number(ny.pct) || 30;
  // Большой: на «Сегодня» стоит в слоте ротации, пока идёт акция
  function nyBig(ny) {
    return '<button class="ny-sale" data-pdb="today" data-rot="ny">' + nyArt() +
      '<strong><em>−' + nyPct(ny) + '%</em> на Premium</strong><span class="ny-sub">Новогодняя скидка до ' + esc(nyDate(ny)) + '</span><span class="ny-go">Забрать скидку</span></button>';
  }
  // Маленький: того же размера, что и остальные баннеры ротации
  function nySmall(ny, where) {
    if (!ny) return '';
    const bauble = (x, len, c) => '<path d="M' + x + ' 0V' + len + '" stroke="rgba(255,255,255,.6)" stroke-width="1"/><circle cx="' + x + '" cy="' + (len + 7) + '" r="7" fill="' + c + '"/><circle cx="' + (x - 2.5) + '" cy="' + (len + 4.5) + '" r="1.8" fill="#fff" opacity=".6"/>';
    const col = ['#EF4444','#FBBF24','#22C55E','#3B82F6'];
    let lights = '';
    for (let n = 0; n < 22; n++) {
      const x = 8 + n * 16, y = (6 + 4.5 * Math.abs(Math.sin((x / 360) * Math.PI * 4))).toFixed(1), c = col[n % 4];
      lights += '<g class="ny-l" style="animation-delay:' + (-(n % 4) * .6) + 's"><circle cx="' + x + '" cy="' + y + '" r="4.6" fill="' + c + '" opacity=".35"/><circle cx="' + x + '" cy="' + y + '" r="2.1" fill="' + c + '"/></g>';
    }
    const wire = '<path d="M0 5Q45 16 90 5Q135 16 180 5Q225 16 270 5Q315 16 360 5" fill="none" stroke="rgba(255,255,255,.4)" stroke-width=".8"/>';
    return '<button class="pd-ban pd-rb pd-rb-ny" data-pdb="' + where + '" data-rot="ny"><span class="ny-fall" aria-hidden="true">' + nySnowS() + '</span>' + NY_SNOW +
      '<svg class="ny-gs" viewBox="0 0 360 18" preserveAspectRatio="xMidYMin slice" aria-hidden="true">' + wire + lights + '</svg>' +
      '<svg class="ny-mb" viewBox="0 0 80 60" aria-hidden="true">' + bauble(18, 22, '#EC4899') + bauble(42, 34, '#FBBF24') + bauble(64, 16, '#7DD3FC') + '</svg>' +
      '<b><em>−' + nyPct(ny) + '%</em> на Premium</b><span class="s">Новогодняя скидка до ' + esc(nyDate(ny)) + '</span></button>';
  }
  // На «Сегодня»: дождаться свежих цен и, если акция идёт, поставить большой баннер в слот ротации
  async function nyBanner(slot) {
    if (!slot) return;
    await Promise.all([fresh(), loadOffer()]);
    const ny = nyNow();
    if (!slot.isConnected || !ny || slot.querySelector('.ny-sale[data-rot="' + todayKind() + '"]')) return;
    slot.innerHTML = banner('today');
    bindBanner();
  }
  // Слот ротации на списках разделов (не внутри теста и не на результате): тот же баннер, что ходит по кругу на всех экранах.
  // Если на экране есть свой баннер раздела, он — один из пунктов ротации, и на его месте показывается следующий по очереди.
  const ROT_TABS = /^#(listening|writing|cards|reading|lib\/[LRW])$/;
  let rotSeq = 0;
  function rotSlot(v) {
    if (!v || !enabled || ent.ban) return;
    const hash = location.hash || '';
    if (!ROT_TABS.test(hash)) return;
    let x = null; const seq = ++rotSeq;
    const draw = () => {
      if (seq !== rotSeq) return;
      const tabs = document.getElementById('tabs');
      if (location.hash !== hash || !v.isConnected || !tabs || tabs.hidden || document.body.classList.contains('drilling')) return;
      const old = v.querySelector('.pd-rslot'), native = v.querySelector('#lbshop,[data-pdb="writing"]:not([data-rot])');
      if (!x) x = rotPick(!!native);
      const html = rotHtml(x, 'tab');
      if (old) { if (!html) old.remove(); else if (old.dataset.k !== x[0] || x[0] === 'ny') { old.innerHTML = html; old.dataset.k = x[0]; bindRot(old); } return; }
      if (!html) return;
      const el = document.createElement('div'); el.className = 'pd-rslot'; el.dataset.k = x[0]; el.innerHTML = html; bindRot(el);
      if (native) { native.hidden = true; native.style.display = 'none'; native.before(el); return; }
      const h = v.querySelector('.lb-sec') || v.querySelector('.head'); if (h) h.after(el); else v.prepend(el);
    };
    draw();
    Promise.all([fresh(), loadOffer()]).then(() => { if (seq !== rotSeq) return; if (x && x[0] === 'ny' && !nyNow()) { const o = v.querySelector('.pd-rslot'); if (o) o.remove(); const n = v.querySelector('#lbshop,[data-pdb="writing"]'); if (n) { n.hidden = false; n.style.display = ''; } return; } draw(); }).catch(() => {});
  }
  function bindRot(el) { const b = el.querySelector('[data-rot]'); if (b) b.onclick = () => (b.dataset.rot === 'invite' ? (location.hash = '#club-invite') : rotGo(b.dataset.rot)); }
  async function paywall(initial, sec, rec) {
    window.Usage?.screen('paywall');
    let sel = 'prem'; PROMO = null; SHOPSEC = /^[LRW]$/.test(sec || '') ? sec : '';
    if (real()) {
      const pc = LS('ielts_pd_pcode') || '';
      try { OFFER = (await Cloud.offer(pc)).offer; offerAt = Date.now(); LS('ielts_pd_offer', JSON.stringify({ t: Date.now(), o: OFFER })); } catch (e) {
        // Личный код истёк: забываем его и показываем обычные цены
        if (pc) { LS('ielts_pd_pcode', null); try { OFFER = (await Cloud.offer()).offer; } catch (e2) { H.toast(String(e2.message || e2)); return; } } else { H.toast(String(e.message || e)); return; }
      }
      ev('paywall_view');
    }
    // Готовятся обычно 2–3 месяца, поэтому сразу выбран срок 3 месяца; 30 дней — в один тап
    if (srvNew() && initial !== 'prem') sel = 'prem3';
    if (initial === 'one' || (CTX && !SHOPSEC && !initial) || capHit()) sel = 'one'; else if (hasClub() && offer().club_spots == null) sel = 'club';
    if (initial === 'club') {
      if (!hasClub() && !clubClosed()) return H.toast(offer().club_spots >= 30 ? 'Все места в новом потоке заняты' : 'Набор пока закрыт');
      sel = 'club';
    }
    if (initial === 'pack' && SHOPSEC) sel = SHOPSEC.toLowerCase() + '5';
    if (initial === 'prem3' && !capHit()) sel = 'prem3';
    const kept = !!rec && opts(rec.sku).some((o) => o[0] === rec.sku) && (rec.sku !== 'club' || hasClub());
    if (kept) sel = rec.sku;
    // Зачёркнутая цена только при настоящей скидке (серверная фаза launch) или по проверенному промокоду
    const priceHtml = (k) => { const d = price(k) < planOf(k).base; return (d ? '<span class="pd-old">' + planOf(k).base + ' ₽</span>' : '') + '<span class="' + (d ? 'pd-hot' : '') + '">' + price(k) + ' ₽</span>' + (d ? '<span class="pd-off">−' + off(k) + '%</span>' : ''); };
    // Компактная строка тарифа: кружок выбора · название (+ короткая метка) и одна строка пользы · цена. Полный список пользы — только у выбранного.
    const draw = () => opts(sel).map((o) => { const shut = o[0] === 'club' && !hasClub(); const on = sel === o[0], tag = shut ? '' : (nyPrice(o[0]) || (price(o[0]) < planOf(o[0]).base && /^(ny|personal|promo)$/.test(planOf(o[0]).why || ''))) ? '−' + off(o[0]) + '%' : o[3] ? 'Выгоднее' : firstTag(o[0]), d = shut ? false : price(o[0]) < planOf(o[0]).base;
      return '<button class="pd-plan' + (o[3] ? ' best' : '') + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-k="' + o[0] + '"><span class="pd-rd" aria-hidden="true"></span>' +
        '<span class="pd-pg"><b>' + esc(o[1]) + (tag ? ' <i class="pd-tg">' + esc(tag) + '</i>' : '') + '</b><span class="pd-l1">' + esc(o[2][0] || '') + '</span>' + (/^prem3?$/.test(o[0]) && srvNew() ? termHtml() : '') +
        (on && o[2].length > 1 ? '<ul>' + o[2].slice(1).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</span>' +
        '<span class="pd-pp">' + (shut ? '<b class="pd-shut">Набор закрыт</b>' : (d ? '<s>' + planOf(o[0]).base + ' ₽</s>' : '') + '<b class="' + (d ? 'pd-hot' : '') + '">' + price(o[0]) + ' ₽</b><small>' + esc(noteFor(o[0])) + '</small>') + '</span></button>'; }).join('');
    const label = () => (sel === 'club' && !hasClub() ? cta('В лист ожидания') : cta('Оплатить', price(sel) + ' ₽'));
    // Переключатель срока; «−N%» только если 3 месяца правда дешевле трёх по 30 дней
    function termHtml() { const save = Math.round((1 - price('prem3') / (price('prem') * 3)) * 100);
      return '<span class="pd-term" role="group"><i data-t="prem" class="' + (sel !== 'prem3' ? 'on' : '') + '">30 дней</i><i data-t="prem3" class="' + (sel === 'prem3' ? 'on' : '') + '">3 месяца' + (save > 0 ? ' −' + save + '%' : '') + '</i></span>'; }
    const pers = null; // личный промокод убран: новогодняя скидка выгоднее, и они не суммируются
    const persRow = () => (pers ? '<label class="pd-prow' + (pers.applied ? ' on' : '') + '"><span class="g"><span class="t">Мой промокод · <b class="pd-off">−' + pers.pct + '%</b></span><b class="c">' + esc(pers.code) + '</b><span class="t">Действует до ' + esc(new Date(pers.ends).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) + '</span></span><input type="checkbox" class="pd-sw" id="pdpers"' + (pers.applied ? ' checked' : '') + ' aria-label="Применить мой промокод"></label>' : '');
    H.openSheet((rec ? kept ? recoverNote : recoverNote.replace(/Всё.*(?=<)/, 'Этот тариф сейчас недоступен, выбери другой') : '') + '<div class="pd-hero"><h2>' + (CTX && !SHOPSEC ? 'Узнай свой балл' : 'Выберите доступ') + '</h2><p>' + (SHOPSEC ? 'Пакет тестов ' + SEC[SHOPSEC] + ' навсегда или Premium: открыто всё сразу.' : CTX ? (capHit() ? (monthLeft() <= 0 ? 'Premium: разборы на этот месяц закончились (' + MONTHLY + ' из ' + MONTHLY + '). Эссе сохранено — можно разобрать разово.' : 'Premium: на сегодня использованы все ' + DAILY + ' разбора, завтра снова ' + DAILY + '. Эссе сохранено — если нужно сейчас, разбери разово.') : 'Эссе сохранено. После оплаты нажми «Разобрать» — эссе не потеряется.') : 'Один разбор для текущего эссе или Premium для регулярной практики.') + '</p>' + promoPill() + '</div>' +
      '<div id="pdopts">' + draw() + '</div>' +
      '<div id="pdpersw">' + persRow() + '</div>' +
      '<div id="pdpc"><button class="pd-link" id="pdpcb">' + (pers ? 'Ввести другой промокод' : 'У меня есть промокод') + '</button></div>' + (window.Gift ? Gift.paywallRow() : '') +
      (offer().club_spots != null && !offer().club_has_tg ? '<label id="pdclubcontact"' + (sel === 'club' ? '' : ' hidden') + ' style="display:block;margin:8px 0 10px">Telegram для приглашения в чат<input id="pdclubtg" placeholder="@ник" maxlength="33" autocapitalize="off" autocomplete="off" style="display:block;width:100%;margin-top:6px"></label>' : '') +
      '<div class="pd-payw"><button class="btn pd-shine" id="pdpay">' + label() + '</button></div><div class="stack"><button class="btn" id="pdback">Не сейчас</button></div>' +
      '<p class="mut" style="text-align:center;margin:12px 0 0">Оплата через Robokassa · чек на e-mail · без подписки и автопродления. Нажимая «Оплатить», вы принимаете <a href="' + PAY + '/premium-info/#oferta" target="_blank" rel="noopener">оферту</a> и <a href="' + PAY + '/premium-info/#policy" target="_blank" rel="noopener">политику</a>. Вопросы: <a href="mailto:contact@odkii-builds.ru">contact@odkii-builds.ru</a></p>', () => {
      if (phase() === 'launch') startTick();
      const wrap = document.getElementById('pdopts'), upd = () => { wrap.innerHTML = draw(); const contact = document.getElementById('pdclubcontact'); if (contact) contact.hidden = sel !== 'club'; document.getElementById('pdpay').innerHTML = label(); };
      wrap.onclick = (e) => { const t = e.target.closest('[data-t]'); const b = e.target.closest('.pd-plan'); if (!b) return; sel = t ? t.dataset.t : (/^prem3?$/.test(b.dataset.k) && /^prem3?$/.test(sel) ? sel : b.dataset.k); if (PROMO && PROMO.sku !== sel) recheckPromo(sel, upd); ev('plan_select'); if (sel === 'prem3') ev('plan_prem3'); upd(); };
      const gr = document.getElementById('pdgift'); if (gr) gr.onclick = () => Gift.buy();
      document.getElementById('pdpcb').onclick = () => {
        document.getElementById('pdpc').innerHTML = '<div style="display:flex;gap:8px;margin:2px 0 10px"><input id="pdpci" placeholder="Промокод" autocomplete="off" autocapitalize="characters" maxlength="32" style="flex:1"><button class="btn sm" id="pdpcok">Применить</button></div><p class="mut" id="pdpcm" style="margin:-4px 0 8px;font-size:13px"></p>';
        document.getElementById('pdpcok').onclick = () => applyPromo(document.getElementById('pdpci').value, sel, upd);
      };
      if (kept && rec.tg && document.getElementById('pdclubtg')) document.getElementById('pdclubtg').value = rec.tg;
      if (kept && rec.promo) { document.getElementById('pdpcb').click(); document.getElementById('pdpci').value = rec.promo; applyPromo(rec.promo, sel, upd); }
      const pb = document.getElementById('pdpers');
      if (pb) pb.onchange = async () => {
        const on = pb.checked; pb.disabled = true;
        if (real()) {
          try { OFFER = (await Cloud.offer(on ? pers.code : '')).offer; LS('ielts_pd_pcode', on ? pers.code : null); }
          catch (e) { pb.checked = !on; pb.disabled = false; H.toast(String(e.message || e)); return; }
        } else LS('ielts_pd_pers', on ? '1' : null);
        pers.applied = on; PROMO = null; pb.disabled = false; pb.closest('.pd-prow').classList.toggle('on', on); upd(); if (on) confetti();
      };
      document.getElementById('pdback').onclick = () => (!SHOPSEC && CTX && !rec ? stay() : H.closeSheet());
      let paying = false;
      document.getElementById('pdpay').onclick = () => { if (sel === 'club' && !hasClub()) { paying = true; H.closeSheet(); setTimeout(() => { if (window.Next && Next.clubSheet) Next.clubSheet(); }, 80); return; } paying = true; return real() ? pay(sel) : demoPay(sel); };
      // Тап мимо окна, свайп вниз и Esc ведут себя как «Не сейчас»
      if (rec) { /* после неудачной оплаты закрытие ничего больше не предлагает */ }
      else if (!SHOPSEC && CTX && H.onSheetClose) H.onSheetClose(() => { if (!paying) stay(); });
      else offerTrialOnClose('pay');
    });
  }
  async function applyPromo(code, sku, upd) {
    const m = document.getElementById('pdpcm'), c = String(code || '').trim();
    if (!c) return;
    if (window.Gift && Gift.norm(c)) return Gift.open(c); // код подарка ввели в поле промокода
    if (nyNow()) { if (m) m.textContent = 'Новогодняя скидка уже применяется — промокоды с ней не суммируются'; return; }
    if (!real()) { if (m) m.textContent = 'В демо промокоды не проверяются'; return; }
    try { const r = await Cloud.promoCheck(c, sku); PROMO = { code: c, sku, price: r.price }; if (m) m.textContent = 'Промокод применён'; }
    catch (e) { PROMO = null; if (m) m.textContent = String(e.message || e); }
    upd();
  }
  // Код привязан к тарифу: при смене тарифа проверяем его заново
  function recheckPromo(sku, upd) { const c = PROMO.code; PROMO = null; applyPromo(c, sku, upd); }
  // Перед уходом на оплату сохраняем черновик (только на этом устройстве), чтобы после оплаты сразу запустить разбор
  async function pay(sku) {
    const b = document.getElementById('pdpay'); if (b) { b.disabled = true; b.textContent = 'Открываем оплату…'; }
    try {
      const club = sku === 'club' && offer().club_spots != null ? { expected: price(sku), tg: (document.getElementById('pdclubtg') || {}).value } : undefined;
      if (await alreadyPaid()) return;
      const r = await Cloud.checkout(sku, PROMO && PROMO.sku === sku ? PROMO.code : (offer().personal && offer().personal.applied ? offer().personal.code : ''), club);
      LS('ielts_pd_before', JSON.stringify({ sku, credits: ent.credits, prem: ent.prem ? 1 : 0, premium_until: ent.premium_until || '', club_until: ent.club_until || '', tests: ent.tests || {}, sec: SHOPSEC, inv: r.inv, ts: Date.now(), promo: PROMO && PROMO.sku === sku ? PROMO.code : '', tg: club?.tg || '', essay: !!(CTX && CTX.text) }));
      if (CTX && CTX.text) LS('ielts_pd_draft', JSON.stringify({ kind: CTX.kind, question: CTX.question, text: CTX.text, ts: Date.now() }));
      ev('checkout_start');
      leave(r.url, () => { if (b) { b.disabled = false; b.innerHTML = cta('Оплатить', price(sku) + ' ₽'); } });
    } catch (e) { if (b) { b.disabled = false; b.innerHTML = cta('Оплатить', price(sku) + ' ₽'); } H.toast(String(e.message || e)); }
  }
  function balanceText() {
    return ent.prem ? 'Сегодня осталось: ' + dailyLeft() + ' из ' + DAILY : 'Полных разборов: ' + ent.credits;
  }
  // Плашка в шапке «Письма»: только если есть Premium или купленные разборы (иначе не показываем вовсе)
  function updateBadge() {
    const badge = document.getElementById('writingPremium'); if (!badge) return;
    const has = ent.prem || ent.credits > 0;
    badge.hidden = !has; badge.style.display = has ? '' : 'none';
    badge.textContent = ent.prem ? 'Premium · ' + dailyLeft() + '/' + DAILY : 'Разборов: ' + ent.credits;
  }
  function bindWritingPremium() {
    const badge = document.getElementById('writingPremium');
    if (!badge) return;
    updateBadge();
    badge.onclick = () => start();
    if (real() && window.Cloud) Cloud.me().then((v) => { syncEnt(v); updateBadge(); }).catch(() => {});
  }
  // Итог покупки: показываем то, что купили, и ведём туда, где это пригодится.
  // what: { kind: 'prem' | 'club' | 'pack' | 'credits', sec, n }
  const SEC_RU = { R: 'чтения', L: 'аудирования', W: 'письма' }, SEC_GO = { R: '#reading', L: '#listening', W: '#writing' };
  const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
  function purchaseSummary(demo, what) {
    try { if (window.Library && Library.resetW) Library.resetW(); } catch (e) { /* ignore */ }
    what = what || { kind: 'credits', n: 0 };
    const sec = what.sec || '', go = (h) => { H.closeSheet(); if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
    const hasDraft = !!(CTX && CTX.text);
    let title, body, main, mainGo, alt = null, altGo = null;
    if (what.kind === 'prem' || what.kind === 'club') {
      const until = fmtDate(ent.premium_until || ent.club_until || '');
      title = what.kind === 'club' ? 'Добро пожаловать в клуб' : 'Premium активен';
      body = (what.kind === 'club' ? 'Premium уже входит в клуб. ' : '') + 'Все тесты чтения, аудирования и письма открыты' + (until ? ' до ' + until : '') + ', и каждый день доступно до ' + DAILY + ' полных разборов эссе.';
      if (hasDraft) { main = cta('Разобрать моё эссе', DAILY + ' в день'); mainGo = () => run(); }
      else if (sec) { main = cta('К тестам ' + SEC_RU[sec], 'всё открыто'); mainGo = () => go(SEC_GO[sec]); alt = 'Разобрать эссе'; altGo = () => show(); }
      else { main = cta('Разобрать эссе', DAILY + ' в день'); mainGo = () => show(); alt = 'К тестам чтения'; altGo = () => go('#reading'); }
    } else if (what.kind === 'pack') {
      const n = (ent.tests || {})[sec] || what.n || 0;
      title = (what.n ? '+' + what.n + ' ' : '') + 'тестов ' + (SEC_RU[sec] || '');
      body = 'Можно открыть ещё ' + n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'тест' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'теста' : 'тестов') + '. Нажми на любой тест с замком и выбери «Открыть навсегда» — он останется у тебя насовсем.';
      main = cta('Выбрать тест', 'осталось ' + n); mainGo = () => go(SEC_GO[sec] || '#reading');
    } else {
      title = what.n ? '+' + what.n + ' ' + (what.n === 1 ? 'полный разбор' : 'полных разборов') : 'Разборы добавлены';
      body = 'Сейчас на счету: ' + ent.credits + '. Разбор не сгорает — используй, когда будет готово эссе.';
      if (hasDraft) { main = cta('Разобрать моё эссе', 'осталось ' + ent.credits); mainGo = () => run(); }
      else { main = cta('Выбрать текст', 'осталось ' + ent.credits); mainGo = () => show(); }
    }
    H.openSheet('<div class="pd-head"><h2>' + (demo ? 'Демо: ' : '') + esc(title) + '</h2></div><div class="pd-card" style="padding:16px"><p style="margin:0">' + esc(body) + '</p>' +
      (hasDraft && what.kind !== 'pack' ? '<p class="mut" style="margin:8px 0 0">Твоё эссе сохранено — разбор займёт около минуты.</p>' : '') + '</div>' +
      '<div class="stack"><button class="btn pd-shine" id="pdsm1">' + main + '</button>' + (alt ? '<button class="btn" id="pdsm2">' + esc(alt) + '</button>' : '') + '</div>' +
      (real() ? '<p class="pd-links"><button class="pd-link" id="pdsm3">Мои покупки</button></p>' : ''), () => {
      document.getElementById('pdsm1').onclick = mainGo;
      const a = document.getElementById('pdsm2'); if (a) a.onclick = altGo;
      const mo = document.getElementById('pdsm3'); if (mo) mo.onclick = myOrders;
    });
  }
  // Что изменилось после оплаты — по этому понимаем, что купили (страница перезагружалась, раздел берём из сохранённого «до»)
  function boughtWhat(before, v) {
    const tb = before.tests || {}, tv = (v && v.tests) || {};
    const k = ['L', 'R', 'W'].find((x) => (tv[x] || 0) > (tb[x] || 0));
    if (k) return { kind: 'pack', sec: k, n: (tv[k] || 0) - (tb[k] || 0) };
    if (v && v.club_until && v.club_until !== before.club_until) return { kind: 'club', sec: before.sec || '' };
    if (v && v.premium_until && v.premium_until !== before.premium_until) return { kind: 'prem', sec: before.sec || '' };
    return { kind: 'credits', n: Math.max(0, ((v && v.credits) || 0) - (before.credits || 0)) };
  }
  // Возврат с оплаты (#paid). Доступ даёт только уведомление ResultURL на сервере, поэтому ждём изменения прав с сервера.
  let PAYRET = '';
  async function afterPay() {
    const ret = PAYRET; PAYRET = '';
    if (!ret || !window.Cloud) return;
    if (ret === 'payfail') {
      ev('pay_fail'); if (/^(shown|paid)$/.test(await settle('fail'))) return;
      const bf = pendGet() || {};
      H.openSheet('<div class="pd-tr"><h2>Оплата не прошла</h2><p class="mut" style="margin:0 0 16px">Повторить можно за минуту. Если деньги всё же списались, доступ появится сам.</p>' +
        '<div class="stack"><button class="btn pd-shine" id="pfagain"><b>Попробовать ещё раз</b></button>' + trialBtn('pftr') + '</div>' +
        '<p class="pd-links"><button class="pd-link" id="pdorders">Мои покупки</button></p></div>', () => {
        document.getElementById('pfagain').onclick = () => { ev('pay_fail_retry'); bf.inv ? recover(bf) : paywall(undefined, ''); };
        document.getElementById('pdorders').onclick = myOrders;
        bindTrial('pftr', 'fail');
      });
      return;
    }
    ev('pay_return');
    { const g = pendGet(); if (g) { g.ok = 1; LS('ielts_pd_before', JSON.stringify(g)); if (g.gift && window.Gift) return Gift.afterPay(g); } }
    let before = {}; try { before = JSON.parse(LS('ielts_pd_before') || '{}'); } catch (e) { /* ignore */ }
    H.openSheet('<h2>Подтверждаем оплату</h2><p class="mut" style="margin-top:-6px">Ждём подтверждение от банка. Обычно это несколько секунд.</p><p class="pd-dots" style="text-align:center;margin:30px 0">&nbsp;<i></i><i></i><i></i></p>');
    const t0 = Date.now(); let v = null;
    while (Date.now() - t0 < 30000) {
      try { v = await Cloud.me(); } catch (e) { v = null; }
      const tb = before.tests || {}, tv = (v && v.tests) || {};
      if (v && (v.credits > (before.credits || 0) || (v.premium_until && v.premium_until !== before.premium_until) || (v.club_until && v.club_until !== before.club_until) || ['L', 'R', 'W'].some((k) => (tv[k] || 0) > (tb[k] || 0)))) break;
      v = null; await new Promise((r) => setTimeout(r, 2000));
    }
    if (!v) { H.openSheet('<h2>Оплата обрабатывается</h2><p>Подтверждение от банка ещё не пришло. Доступ появится автоматически, обычно в течение нескольких минут: откройте «Расширенный разбор» позже.</p><p class="mut">Если через 15 минут доступа нет, напишите на <a href="mailto:contact@odkii-builds.ru">contact@odkii-builds.ru</a>' + (before.inv ? ', номер заказа ' + Number(before.inv) : '') + '.</p><div class="stack"><button class="btn" id="pdx">Закрыть</button></div>', () => { document.getElementById('pdx').onclick = () => H.closeSheet(); }); return; }
    const what = boughtWhat(before, v); syncEnt(v); LS('ielts_pd_before', null); ev('pay_confirmed'); confetti();
    let draft = null; try { draft = JSON.parse(LS('ielts_pd_draft') || 'null'); } catch (e) { /* ignore */ }
    LS('ielts_pd_draft', null);
    if (draft && draft.text && Date.now() - draft.ts < 864e5) CTX = draft; else if (what.kind === 'pack') CTX = null;
    purchaseSummary(false, what);
  }
  function demoPay(sel) {
    H.openSheet('<h2>Демо-оплата</h2><p class="mut" style="margin-top:-6px">В превью реальная оплата отключена, деньги не списываются. В реальной версии здесь откроется Robokassa, а после оплаты вы вернётесь в приложение.</p><div class="stack"><button class="btn p" id="pdok">Имитировать успешную оплату</button><button class="btn" id="pdcancel">Отмена</button></div>', () => {
      document.getElementById('pdcancel').onclick = () => paywall(undefined, SHOPSEC, { sku: sel });
      document.getElementById('pdok').onclick = () => {
        loading('Подтверждаем оплату', ['Ждём подтверждение от банка…', 'Начисляем доступ…'], 2200, () => {
          let what;
          if (sel === 'one' || sel === 'five') { const n = sel === 'one' ? 1 : 5; ent.credits += n; what = { kind: 'credits', n }; }
          else if (/^[lrw]\d+$/.test(sel)) { ent.tests = ent.tests || {}; const k = sel[0].toUpperCase(), n = sel.length === 3 ? 10 : 5; ent.tests[k] = (ent.tests[k] || 0) + n; ent.firstp = 1; what = { kind: 'pack', sec: k, n }; }
          else { ent.prem = true; ent.used = 0; ent.mleft = MONTHLY; ent.premium_until = new Date(Date.now() + (sel === 'prem3' ? 90 : 30) * DAY).toISOString(); if (sel === 'club') { ent.club = 1; ent.club_until = ent.premium_until; } what = { kind: sel === 'club' ? 'club' : 'prem', sec: SHOPSEC }; }
          confetti();
          save(); purchaseSummary(true, what);
        });
      };
    });
  }

  const cta = (label, pill) => '<b>' + esc(label) + '</b>' + (pill ? '<span class="pd-cchip">' + esc(pill) + '</span>' : '');
  function chip() { const b = document.getElementById('pddemo'); if (b) { b.textContent = 'ПРЕВЬЮ · ' + (real() ? 'тест-оплата' : 'демо'); b.classList.toggle('pd-ghost', LS('ielts_pd_chip') === '0'); } }
  // Съёмка видео (только превью): отметить тесты пройденными на нужный балл и спрятать плашку
  const filmGet = () => { try { return JSON.parse(LS('ielts_film') || 'null') || {}; } catch (e) { return {}; } };
  const filmHtml = () => { const f = filmGet(); const n = (f.R || []).length + (f.L || []).length; return '<h3>Съёмка видео</h3><p class="mut" style="margin-top:-6px">Отметки видны только в этом браузере и не попадают в аккаунт.</p><div class="stack"><label class="mut" for="pdband">Балл для отмеченных тестов</label><input id="pdband" type="number" inputmode="decimal" step="0.5" min="4" max="9" value="' + esc(String(f.band || 7)) + '">' +
    '<button class="btn' + (f.tap ? ' p' : '') + '" data-f="tap">' + (f.tap ? 'Выключить отметки тапом' : 'Включить: тап по тексту или аудированию отмечает его пройденным') + '</button>' +
    '<button class="btn" data-f="clear">Снять все отметки' + (n ? ' (' + n + ')' : '') + '</button>' +
    '<button class="btn" data-f="chip">' + (LS('ielts_pd_chip') === '0' ? 'Показать плашку «Превью»' : 'Спрятать плашку «Превью»') + '</button></div>' +
    '<p class="mut">Спрятанная плашка остаётся на месте: нажми слева внизу над меню, и эта панель откроется.</p>'; };
  function filmClick(b) {
    const f = filmGet(), v = b.dataset.f, bi = document.getElementById('pdband'), band = bi ? parseFloat(bi.value) : NaN;
    if (band >= 1 && band <= 9) f.band = Math.round(band * 2) / 2;
    if (v === 'tap') f.tap = !f.tap;
    if (v === 'clear') { f.R = []; f.L = []; }
    if (v === 'chip') LS('ielts_pd_chip', LS('ielts_pd_chip') === '0' ? null : '0');
    LS('ielts_film', JSON.stringify(f)); chip(); H.closeSheet();
    H.toast(v === 'tap' ? (f.tap ? 'Тапай по тестам, чтобы отметить' : 'Отметки тапом выключены') : v === 'clear' ? 'Отметки сняты' : v === 'chip' ? (LS('ielts_pd_chip') === '0' ? 'Плашка спрятана' : 'Плашка видна') : 'Готово');
    if (window.Ctx && Ctx.render) Ctx.render();
  }
  function demoPanel() {
    H.openSheet('<h2>Демо-состояние</h2><p class="mut" style="margin-top:-6px">Только в превью. Так будет выглядеть приложение у разных пользователей.</p>' + filmHtml() + '<h3>Состояние аккаунта</h3><div class="stack">' +
      '<button class="btn" data-s="new">Новый пользователь (1 бесплатный)</button><button class="btn" data-s="used">Бесплатный использован</button><button class="btn" data-s="paid">Есть 5 оплаченных разборов</button><button class="btn" data-s="prem">Premium активен (использовано 2 из 3)</button><button class="btn" data-s="ban">Доступ к ИИ запрещён админом</button></div><h3>Режим</h3><div class="stack"><button class="btn" data-r="1">Реальный режим: сервер, ИИ, тестовая оплата Robokassa</button><button class="btn" data-r="0">Демо-пример</button></div><h3>Скидка запуска (демо)</h3><div class="stack"><button class="btn" data-p="launch">Включить на 7 дней</button><button class="btn" data-p="none">Без скидки (как на сервере по умолчанию)</button><button class="btn" data-p="reset">Сбросить: таймер и «Новое»</button></div>', (el) => {
      const bi = el.querySelector('#pdband'); if (bi) bi.onchange = () => { const f = filmGet(), v = parseFloat(bi.value); if (v >= 1 && v <= 9) { f.band = Math.round(v * 2) / 2; LS('ielts_film', JSON.stringify(f)); } };
      el.onclick = (e) => { const fb = e.target.closest('[data-f]'); if (fb) { filmClick(fb); return; } const rb = e.target.closest('[data-r]'); if (rb) { LS('ielts_pd_real', rb.dataset.r === '1' ? '1' : '0'); setTimeout(chip, 0); H.toast(rb.dataset.r === '1' ? 'Реальный ИИ включён' : 'Демо-пример'); H.closeSheet(); return; } const pb = e.target.closest('[data-p]'); if (pb) { const v = pb.dataset.p; if (v === 'reset') { ['ielts_pd_promo', 'ielts_pd_force', 'ielts_pd_seen_w', 'ielts_pd_seen_ai'].forEach((k) => LS(k, null)); } else { LS('ielts_pd_force', v === 'launch' ? 'launch' : null); if (v === 'launch') LS('ielts_pd_promo', String(Date.now())); } H.toast('Готово'); H.closeSheet(); return; }
        const b = e.target.closest('[data-s]'); if (!b) return; const s = b.dataset.s;
        if (s === 'new') LS('ielts_pd_trial', null); DAILY = 3; ent = { free: s === 'new' ? 1 : 0, credits: s === 'paid' ? 5 : 0, prem: s === 'prem', ban: s === 'ban', used: s === 'prem' ? 2 : 0 }; save(); H.toast('Состояние: ' + b.textContent); H.closeSheet(); };
    });
  }

  return {
    giftApi: () => ({ H, offer, planOf, loadOffer, real, cta, ev, fresh, ent: () => ent, alreadyPaid, leave }), recoverNote, nyFx: () => '<span class="ny-fall" aria-hidden="true">' + nyFall(0) + '</span>' + NY_SNOW,
    enabled, ent: () => ent, openReview: () => start(), preview: PREVIEW, nyBanner, rotSlot, reviewHistory, bindWritingPremium, readingPremium: () => !!ent.prem, confetti, real, shop: async (sec) => { await fresh(true); paywall(undefined, sec); }, premium, fresh, ent: () => ent, saveEnt: save,
    init(h) {
      H = { ...h, openSheet(html, mount) {
        h.openSheet(html, el => {
          el.classList.add('premium-sheet');
          if (mount) mount(el);
        });
      } };
      if (!enabled) return;
      // Возврат с Robokassa: Success URL …/?pay=ok, Fail URL …/?pay=fail (метод GET; Robokassa допишет свои параметры).
      // Запоминаем и убираем параметры из адреса до первого показа экрана. Доступ при этом не выдаётся: его даёт только ResultURL.
      const m = /[?&]pay=(ok|fail)\b/.exec(location.search || '') || /^#(paid|payfail)\b/.exec(location.hash || '');
      if (m) { PAYRET = m[1] === 'ok' || m[1] === 'paid' ? 'paid' : 'payfail'; try { history.replaceState(null, '', location.pathname + '#today'); } catch (e) { location.hash = '#today'; } }
      document.head.appendChild(css);
      // Ссылка из писем …/#premium: открыть окно Premium поверх «Сегодня»
      const goPrem = () => {
        const trial = location.hash === '#trial', club = location.hash === '#club';
        if (!trial && !club && location.hash !== '#premium') return;
        try { history.replaceState(null, '', location.pathname + '#today'); } catch (e) { location.hash = '#today'; }
        setTimeout(async () => {
          if (club) { try { await Promise.all([fresh(true), loadOffer(true)]); } catch (e) { /* ignore */ } return window.Next && Next.clubSheet ? Next.clubSheet() : null; }
          if (trial) {
            await fresh(true);
            if (trialOk()) return window.Paid.openTrial('other');
          }
          return premium('');
        }, 900);
      };
      goPrem(); window.addEventListener('hashchange', goPrem);
      if (!m) { setTimeout(onBack, 2500); setTimeout(onBack, 8000); setTimeout(() => loadOffer(true), 1500); } // вдруг оплата прошла, а вернулись мимо страницы «оплата прошла»
      if (PREVIEW) { const b = document.createElement('button'); b.className = 'pd-demo'; b.id = 'pddemo'; b.onclick = demoPanel; document.body.appendChild(b); chip(); setTimeout(chip, 1500); setTimeout(chip, 5000); }
    },
    // HTML кнопки для листа «Анализ текста»
    button() {
      if (!enabled || ent.ban) return '';
      // Коротко: что сделает кнопка и одна строка про цену/остаток
      const fd = freeNext() ? Math.max(1, Math.ceil((ent.fnext - Date.now()) / 864e5)) : 0;
      // Одна строка: действие слева, цена или остаток справа в «таблетке». Срок бесплатного — мелко под кнопкой.
      const chip = canRun() ? (ent.prem && dailyLeft() > 0 ? dailyLeft() + ' из ' + DAILY + ' сегодня' : ent.credits > 0 ? 'осталось ' + ent.credits : 'бесплатно') : ent.prem ? 'на сегодня всё' : 'от ' + Math.min(price('one'), 99) + ' ₽';
      const note = !canRun() && fd ? '<span class="pd-cnote">Бесплатный разбор снова через ' + fd + ' ' + (fd % 10 === 1 && fd % 100 !== 11 ? 'день' : fd % 10 >= 2 && fd % 10 <= 4 && (fd % 100 < 10 || fd % 100 >= 20) ? 'дня' : 'дней') + '</span>' : '';
      return '<button class="btn pd-shine pd-cta" id="pdai"><b>✦ Узнать мой балл</b><span class="pd-cchip">' + esc(chip) + '</span></button>' + note + '<button class="pd-link" id="pdwhat">Что будет в разборе?</button>';
    },
    banner, bindBanner, newDot: () => (enabled && !seenAi() ? '<i class="pd-nd"></i>' : ''), newChip: () => (enabled && !seenAi() ? '<span class="pd-chip n">Новое</span>' : ''), seenWriting: () => LS('ielts_pd_seen_w', '1'),
    async bind(ctx) {
      CTX = ctx || null;
      const button = document.getElementById('pdai');
      if (!button || !ctx) return;
      button.onclick = async () => {
        if (real() && window.Cloud) { try { syncEnt(await Cloud.me()); } catch (e) { /* покажем по локальным данным */ } }
        if (canRun()) run(); else { ev('pay_from_essay'); paywall(); }
      };
      const what = document.getElementById('pdwhat'); if (what) what.onclick = () => { ev('sample_view'); render(Object.assign(demoData('paid'), { sample: true })); };
      try {
        const saved = (await archived()).reverse().find(r => r.kind === ctx.kind && r.text === ctx.text && r.question === ctx.question && r.result.tier === 'paid');
        if (saved && button.isConnected) {
          button.innerHTML = '<b>Посмотреть полный отчёт</b><span>Разбор этого текста уже готов</span>';
          button.onclick = () => render(saved.result, saved.text, saved.prev);
        }
      } catch { /* Basic analysis remains usable without local storage. */ }
    },
    // после входа и первого показа экрана (app.js)
    resume() { if (!enabled || !real()) return; if (PAYRET) setTimeout(afterPay, 300); else if (pendGet()) setTimeout(settle, 600); },
    // Строка после результата теста: следующий тест сразу (Premium или пробный). Без Premium и без бана.
    wowHtml(sec) {
      if (!enabled || ent.prem || ent.ban) return '';
      // Только когда доступные тесты раздела закончились — тогда «следующий сейчас» к месту
      if (!window.Library || !Library.leftFree || Library.leftFree(sec) !== 0) return '';
      const d = String(Math.floor(Date.now() / 864e5)); if (LS('ielts_wow_day') !== d) { LS('ielts_wow_day', d); ev('wow_show'); }
      return '<button class="pd-wow" id="pdwow" data-sec="' + esc(sec || '') + '"><span>✦</span><b>Следующий тест — сейчас</b><i>' + (trialOk() ? '7 дней 0 ₽' : 'без ожидания') + '</i></button>';
    },
    // Для других экранов (оценка уровня, прогресс): доступен ли пробный, открыть пробный или окно Premium
    canTrial() { return enabled && trialOk(); },
    isPrem() { return !!ent.prem; },
    planStatus() {
      if (window.Paid.canTrial()) return { trial: true, label: '' };
      if (!ent.prem) return { trial: false, label: '' };
      const end = new Date(ent.premium_until || ent.club_until || '');
      return { trial: false, label: Number.isFinite(end.getTime()) ? 'до ' + end.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : 'Активен' };
    },
    tgOpen,
    welcomeTrial,
    nyOffer: () => nyNow(),
    openTrial(from) { ev('trial_view_' + (from || 'other')); trialScreen(); },
    openPremium(sec) { return premium(sec || ''); },
        wowBind() { const b = document.getElementById('pdwow'); if (b) b.onclick = () => { ev('wow_click'); if (trialOk()) trialScreen(); else premium(b.dataset.sec); }; },
    ev(k) { ev(k); }, openClub() { return paywall('club'); }, clubInfo() { return clubInfo(); },
    _state: () => ent, _render: render, _demo: demoData, errorsToLog,
  };
}());
