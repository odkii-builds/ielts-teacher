/* Библиотека тестов по разделам (L аудирование, R чтение, W письмо).
 * Источник истины — сервер (catalog / item_get / item_unlock). В превью без входа работает демо на локальных данных.
 * Состояния теста: free (стартовый), week (бесплатный тест недели), prem (Premium/клуб), owned (открыт из пакета), locked. */
window.Library = (function () {
  'use strict';
  let C = null, SEC = 'R', LAST = null, tick = 0;
  const NAME = { L: 'Аудирование', R: 'Чтение', W: 'Письмо' };
  const SUB = { L: 'Тесты в формате IELTS · 4 части, 30 минут', R: 'Тексты в формате IELTS Academic', W: 'Задания Task 1 и Task 2 с образцами' };
  // Фразы баннера: id (для счётчиков) и текст. {n} — сколько пройдено.
  const PHR = {
    L: { score: 'Хочешь знать свой балл за Listening?', all: 'Все тесты сразу, а не раз в неделю', better: 'Как поднять балл за Listening', wait: 'Не хочешь ждать новый тест неделю?', many: 'Пройдено {n} — открой остальные' },
    R: { score: 'Хочешь знать свой балл за Reading?', better: 'Как поднять балл за Reading', speed: 'Больше текстов — быстрее чтение', wait: 'Не хочешь ждать новый текст неделю?', many: 'Пройдено {n} — открой остальные' },
    W: { look: 'Посмотри, как пишут на Band 7.5', better: 'Как поднять балл за Writing', all: 'Открой все образцы сразу', wait: 'Не хочешь ждать неделю?', many: 'Написано {n} — открой остальные' }
  };
  const ROT = { L: ['score', 'all', 'better'], R: ['score', 'better', 'speed'], W: ['look', 'better', 'all'] };
  // 1) по ситуации человека, 2) иначе по кругу (следующая фраза при каждом заходе, без повтора подряд)
  function pickHook(d, done, recent) {
    const weekDone = d.items.some((x) => x.access === 'week' && x._done);
    if (done >= 3) return 'many';
    if (weekDone && d.next_free) return 'wait';
    if (recent && PHR[SEC].score) return 'score';
    const k = 'ielts_hook_' + SEC; let i = 0; try { i = (Number(localStorage.getItem(k)) || 0) + 1; localStorage.setItem(k, String(i)); } catch (e) { /* ignore */ }
    return ROT[SEC][i % ROT[SEC].length];
  }
  const hookEv = (kind, id) => { try { if (real() && Cloud.ev) Cloud.ev('hook_' + kind + '_' + SEC + '_' + id).catch(() => {}); } catch (e) { /* ignore */ } };
  // Короткий прогрев перед ценами: заголовок, две строки, две галочки, одна кнопка
  const WARM = {
    L: ['Все тесты аудирования сразу', 'Бесплатно — 1 новый тест в неделю. С Premium — все сразу, плюс чтение, письмо и разборы эссе.', ['Примерный Band после каждого теста', 'Разбор каждой ошибки: что прозвучало и почему']],
    R: ['Все тексты для чтения сразу', 'Бесплатно — 1 новый текст в неделю. С Premium — все сразу, плюс аудирование, письмо и разборы эссе.', ['Примерный Band после каждого текста', 'Разбор каждого ответа с цитатой из текста']],
    W: ['Все образцы Band 7.5 сразу', 'Бесплатно — 1 новое задание в неделю. С Premium — все сразу и 3 разбора твоих эссе в день.', ['Образец, лексика и типичные ошибки к заданию', 'ИИ-экзаменатор оценит твоё эссе по критериям']]
  };
  function warm(id) {
    const w = WARM[SEC];
    C.openSheet('<div class="lb-warm lb-warm-' + SEC + '"><h2>' + esc(w[0]) + '</h2><p>' + esc(w[1]) + '</p><ul>' + w[2].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '<div class="stack"><button class="btn pd-shine" id="lbwgo">Посмотреть варианты</button><button class="btn" id="lbwno">Пока позанимаюсь бесплатно</button></div>', () => {
      document.getElementById('lbwgo').onclick = () => { hookEv('go', id); C.closeSheet(); Paid.shop(SEC); };
      document.getElementById('lbwno').onclick = () => C.closeSheet();
    });
  }
  const HOOK = { L: 'Привыкай к скорости речи экзамена', R: 'Читай быстрее, не теряя баллы', W: 'Посмотри, как пишут на Band 7.5' };
  const HOOK_SUB = { L: '4 части и 40 вопросов, как на экзамене', R: 'Тексты Academic с разбором ответов', W: 'Образец, лексика и типичные ошибки' };
  const HOOK_ICO = { L: '✦', R: '✦', W: '✦' };
  const ALL = { L: 'Все тесты аудирования', R: 'Все тексты для чтения', W: 'Все задания по письму' };
  const ICON = {
    L: '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
    R: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5z"/><path d="M8 7h8M8 11h6"/>',
    W: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'
  };
  // Иконки по теме теста (ключевые слова в topic/title), иначе — по номеру. Простые линии в стиле нижней панели.
  const ART = {
    city: '<path d="M3 21h18M5 21V9l5-3v15M10 21V4l6 3v14M16 21v-9l3 2v7"/><path d="M7 12h1M7 15h1M12 9h1M12 12h1M12 15h1"/>',
    leaf: '<path d="M5 19c0-8 6-14 15-14-1 9-7 15-15 14z"/><path d="M5 19l8-8"/>',
    wave: '<path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 17c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 7c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7.5 15h9"/>',
    brain: '<path d="M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V5a3 3 0 00-3-1z"/><path d="M15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1"/>',
    star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    heart: '<path d="M12 20s-7-4.5-9-9a4.5 4.5 0 018-3.5A4.5 4.5 0 0121 11c-2 4.5-9 9-9 9z"/><path d="M7 12h2l1.5-2 2 4 1.5-2h2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r=".5"/><circle cx="15" cy="14" r=".5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5z"/><path d="M8 7h8M8 11h6"/>',
    brush: '<path d="M19 3l-9 9M14 4l6 6"/><path d="M10 12c-3 0-5 2-5 5 0 1.5-1 3-2 3 4 1 9-1 9-5"/>',
    pot: '<path d="M7 4h10M8 4c0 3-3 5-3 9a7 7 0 0014 0c0-4-3-6-3-9"/><path d="M6 13h12"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>'
  };
  const KEYS = [[/city|urban|plann|architect|space|civic|build/i, 'city'], [/environment|climate|tree|forest|beaver|plant|farm|field|crop|bird|animal|bee/i, 'leaf'], [/ocean|sea|river|water|current/i, 'wave'],
    [/science|lab|trial|experiment|chemist/i, 'flask'], [/memory|brain|psycholog|judgement|mind|feedback/i, 'brain'], [/star|space|astronom|occultation|sky/i, 'star'], [/econom|cost|market|queue|money|tourism|measure/i, 'chart'],
    [/dialect|language|dictionar|geograph|travel/i, 'globe'], [/music|acoustic|choir|sound/i, 'music'], [/health|hospital|medic|body/i, 'heart'], [/light|daylight|heat|energy|warmth|solar/i, 'sun'],
    [/rail|train|transport|track|car|traffic/i, 'train'], [/print|art|paint|dress|fashion|design/i, 'brush'], [/archaeolog|pot|history|ancient/i, 'pot'], [/sleep|night|teen/i, 'moon'], [/educat|school|teach|writ|read/i, 'book']];
  // У каждого раздела своя гамма и своя форма карточки, чтобы разделы не путались издалека:
  // аудирование — фиолетово-розовые строки с кнопкой «play», чтение — синие плитки-страницы, письмо — бирюзовые листы в линейку.
  // Все гаммы соседние с фирменной сине-розовой: меню, кнопки и вкладки остаются синими.
  const PALS = {
    L: ['linear-gradient(135deg,#6d28d9,#a855f7 55%,#f472b6)', 'linear-gradient(135deg,#7c3aed,#c026d3 60%,#fb7185)', 'linear-gradient(135deg,#5b21b6,#9333ea 55%,#f0abfc)', 'linear-gradient(135deg,#4c1d95,#8b5cf6 60%,#ec4899)'],
    W: ['linear-gradient(135deg,#0f766e,#14b8a6 60%,#67e8f9)', 'linear-gradient(135deg,#0e7490,#0d9488 55%,#5eead4)', 'linear-gradient(135deg,#115e59,#0891b2 60%,#7dd3fc)', 'linear-gradient(135deg,#0f766e,#06b6d4 60%,#a5f3fc)']
  };
  const PAL = ['linear-gradient(135deg,#0045fd,#3d9bff 60%,#7fb8ff)', 'linear-gradient(135deg,#1d4ed8,#3b82f6 60%,#93c5fd)', 'linear-gradient(135deg,#0369a1,#0ea5e9 60%,#7dd3fc)', 'linear-gradient(135deg,#1e40af,#2563eb 55%,#60a5fa)']; // чтение: только синие
  const artOf = (x) => { const k = String(((x.meta && x.meta.topic) || '') + ' ' + x.title); const m = KEYS.find(([re]) => re.test(k)); const names = Object.keys(ART); return ART[m ? m[1] : names[x.n % names.length]]; };
  const LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const esc = (s) => (C ? C.esc(s) : String(s));
  const real = () => window.Paid && Paid.real && Paid.real() && window.Cloud;
  const DAY = 864e5;
  const left = (t) => { const ms = Math.max(0, t - Date.now()), d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? d + ' д ' + h + ' ч' : h + ' ч ' + String(m).padStart(2, '0') + ' мин'; };

  const short = (t) => { const d = Math.ceil((t - Date.now()) / DAY); return d > 1 ? d + ' дн.' : left(t); };
  const css = document.createElement('style');
  css.textContent = '.lb-ck{width:44px!important;height:44px!important;stroke:#fff!important;stroke-width:2.6!important;fill:none!important;opacity:1!important}.lb-row .lb-ck{width:28px!important;height:28px!important}.lb-score{flex:none;font-weight:800;font-size:15px;color:#34d399;background:rgba(52,211,153,.14);padding:6px 11px;border-radius:999px;font-variant-numeric:tabular-nums}.lb-done .lb-tag{background:rgba(255,255,255,.25)!important;color:#fff!important;font-weight:800}.lb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:12px}@media(max-width:340px){.lb-grid{gap:10px}.lb-body{padding:9px 10px 11px}.lb-body b{font-size:13.5px}.lb-tag{font-size:10px;padding:2px 7px}}.lb-card{position:relative;display:flex;flex-direction:column;text-align:left;border:0;border-radius:18px;padding:0;overflow:hidden;background:var(--s);box-shadow:0 0 0 1px var(--line);color:var(--fg);transition:transform .15s}.lb-card:active{transform:scale(.97)}' +
    '.lb-art{position:relative;height:86px;display:grid;place-items:center;color:#fff;background:radial-gradient(90% 120% at 10% 0%,rgba(255,255,255,.35),transparent 55%),linear-gradient(135deg,#0045fd,#3d9bff 60%,#7fb8ff)}.lb-art svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;opacity:.95}.lb-art i{position:absolute;left:10px;top:9px;font-style:normal;font-size:12px;font-weight:800;opacity:.95;font-variant-numeric:tabular-nums}' +
    '.lb-card.prem .lb-art{background:radial-gradient(90% 120% at 10% 0%,rgba(255,255,255,.35),transparent 55%),linear-gradient(135deg,#0045fd,#3d7bff 55%,#ff5fa2)}.lb-card.locked .lb-art{background:linear-gradient(135deg,#5c6370,#8a919e)}.lb-card.locked .lb-art svg{opacity:.45}' +
    '.lb-warm{border-radius:20px;padding:18px 18px 14px;margin:0 0 14px;color:#fff;background:linear-gradient(120deg,#0045fd,#3d7bff 60%,#ff5fa2 140%)}.lb-warm-L{background:linear-gradient(120deg,#5b21b6,#9333ea 55%,#ff5fa2 130%)}.lb-warm-W{background:linear-gradient(120deg,#0f766e,#0891b2 55%,#3d7bff 130%)}.lb-warm h2{margin:0 0 6px;font-size:22px;color:#fff}.lb-warm p{margin:0 0 10px;opacity:.92;font-size:14.5px;line-height:1.4}.lb-warm ul{margin:0;padding:0;list-style:none}.lb-warm li{padding:3px 0 3px 22px;position:relative;font-size:14px}.lb-warm li:before{content:"✓";position:absolute;left:0;font-weight:800}' +
    '.lb-wh{display:flex;flex-direction:column;gap:2px;margin:24px 2px 12px}.lb-wh b{font-size:17px}.lb-wh span{font-size:12.5px;color:var(--mut,#8a93a6)}' +
    '.wg-guide{display:flex;align-items:center;gap:16px;margin-top:18px;padding:18px 20px;border-radius:20px;text-decoration:none;color:#fff;background:linear-gradient(120deg,#1e1b4b,#4338ca 55%,#7c3aed);box-shadow:0 10px 28px -12px rgba(76,29,149,.6);position:relative;overflow:hidden}.wg-guide:active{transform:scale(.985)}.wg-guide .gi{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;font-size:26px;background:rgba(255,255,255,.14)}.wg-guide .gt{flex:1;min-width:0}.wg-guide .gt b{display:block;font-size:18px;line-height:1.2}.wg-guide .gt span{display:block;margin-top:4px;font-size:13px;opacity:.85}.wg-guide .gg{flex:none;font-size:13px;font-weight:700;padding:8px 14px;border-radius:999px;background:#fff;color:#4338ca}@media(max-width:420px){.wg-guide{padding:16px}.wg-guide .gg{display:none}.wg-guide .gt b{font-size:16px}}' +
    '.lb-more{display:flex!important;flex-direction:column;justify-content:center;align-items:flex-start;gap:6px;padding:16px;min-height:180px;color:#fff!important;background:linear-gradient(135deg,#0f766e,#0891b2 60%,#3d7bff)!important}.lb-more .m{font-size:22px}.lb-more b{font-size:15px}.lb-more span:last-child{font-size:12.5px;opacity:.9}' +
    '.lb-w .lb-body span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    'a.lb-card,a.lb-card:hover{text-decoration:none;color:var(--fg)}.lb-body b{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.lb-body{padding:10px 12px 12px}.lb-body b{display:block;font-size:14px;line-height:1.25}.lb-body span{display:block;font-size:12px;color:var(--mut);margin-top:3px}.lb-tag{position:absolute;top:8px;right:8px;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.26);color:#fff;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:inline-flex;gap:4px;align-items:center}.lb-tag svg{width:10px;height:10px}' +
    '.lb-prog{margin:0 0 14px}.lb-prog .r{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:14px;color:var(--mut)}.lb-prog b{color:var(--fg)}.lb-chip{font-size:12px;font-weight:700;color:#fff;padding:3px 10px;border-radius:999px;background:linear-gradient(110deg,#0045fd,#ff5fa2)}' +
    '.lb-list{grid-template-columns:1fr;gap:10px}.lb-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-radius:18px;padding:10px 12px 10px 10px;background:var(--s);box-shadow:0 0 0 1px var(--line);color:var(--fg)}.lb-row:active{transform:scale(.98)}' +
    '.lb-sq{position:relative;flex:none;width:64px;height:64px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(135deg,#5c6370,#8a919e);overflow:hidden}.lb-sq i{position:absolute;left:7px;top:5px;font-style:normal;font-size:11px;font-weight:700;color:#fff;opacity:.9}.lb-wave{display:flex;align-items:center;gap:2px;margin-top:10px}.lb-wave i{display:block;position:static;width:3px;border-radius:2px;background:#fff;opacity:.85}' +
    '.lb-rb{flex:1;min-width:0}.lb-rb b{display:block;font-size:15px;line-height:1.25}.lb-rb span{display:block;font-size:12.5px;color:var(--mut);margin-top:2px}.lb-rb em{display:inline-block;margin-top:5px;font-style:normal;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(168,85,247,.16);color:#c084fc}' +
    '.lb-hard{position:absolute;left:10px;bottom:9px;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#FF9F1C,#FF6B00);color:#fff;box-shadow:0 2px 8px rgba(255,107,0,.35)}' +
    '.lb-play{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#7c3aed,#ec4899);box-shadow:0 6px 16px rgba(168,85,247,.35)}.lb-play svg{width:18px;height:18px;margin-left:2px}.lb-row.locked .lb-play{background:var(--s2);color:var(--mut);box-shadow:none}.lb-row.locked .lb-play svg{width:15px;height:15px;margin:0;fill:none}.lb-row.locked .lb-wave{opacity:.45}' +
    '.lb-old{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-radius:16px;padding:14px 16px;margin:16px 0 0;color:var(--fg);background:var(--s);box-shadow:0 0 0 1px var(--line)}.lb-old .g{flex:1;min-width:0}.lb-old b{display:block;font-size:16px}.lb-old .g span{display:block;font-size:13px;color:var(--mut);margin-top:2px}.lb-old .go{font-size:22px;color:var(--mut)}.lb-old-i{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,var(--acc) 14%,transparent);color:var(--acc)}.lb-old-i svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.lb-paper{height:96px}.lb-kd{position:absolute;right:10px;bottom:8px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.24);color:#fff}.lb-w .lb-art svg{transform:rotate(-8deg)}' +
    '.lb-ban-L{background:linear-gradient(120deg,#5b21b6 0%,#9333ea 55%,#ff5fa2 130%)!important;box-shadow:0 8px 24px rgba(147,51,234,.3)!important}.lb-ban-W{background:linear-gradient(120deg,#0f766e 0%,#0891b2 55%,#3d7bff 130%)!important;box-shadow:0 8px 24px rgba(13,148,136,.3)!important}' +
    '.lb-sec-L h1,.lb-sec-L h2{background:linear-gradient(90deg,#c084fc,#f472b6);-webkit-background-clip:text;background-clip:text;color:transparent}.lb-sec-W h1,.lb-sec-W h2{background:linear-gradient(90deg,#2dd4bf,#67e8f9);-webkit-background-clip:text;background-clip:text;color:transparent}.lb-sec-R h1,.lb-sec-R h2{background:linear-gradient(90deg,#60a5fa,#67e8f9);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '@media(prefers-color-scheme:light){.lb-sec-L h1,.lb-sec-L h2{background-image:linear-gradient(90deg,#7c3aed,#db2777)}.lb-sec-R h1,.lb-sec-R h2{background-image:linear-gradient(90deg,#1d4ed8,#0284c7)}.lb-sec-W h1,.lb-sec-W h2{background-image:linear-gradient(90deg,#0f766e,#0891b2)}.lb-rb em{color:#7c3aed}}' +
    '.lb-next{display:flex;align-items:center;gap:10px;border-radius:16px;padding:12px 14px;margin:0 0 14px;background:rgba(61,123,255,.1);font-size:13px}.lb-next b{font-variant-numeric:tabular-nums}' +
    '.lb-pop{animation:lbp .7s cubic-bezier(.2,.9,.3,1.4)}@keyframes lbp{0%{transform:scale(.9)}60%{transform:scale(1.04)}100%{transform:scale(1)}}@media(prefers-reduced-motion:reduce){.lb-pop{animation:none}.lb-card{transition:none}}';

  // ---------- демо (превью без сервера) ----------
  function demoCatalog(sec) {
    const e = window.Paid ? Paid.ent() : {}, bal = (e.tests || {})[sec] || 0, now = Date.now();
    const own = JSON.parse(localStorage.getItem('ielts_lb_own') || '[]');
    const topics = (C && C.READ && C.READ.tests ? C.READ.tests.map((t) => t.topic) : []);
    const titles = (C && C.READ && C.READ.tests ? C.READ.tests.map((t) => t.title) : []).concat(['Reading between the weather lines', 'Light borrowed from the sky', 'The season inside a tree ring', 'Why bees dance', 'The quiet economy of repair', 'Memory palaces', 'Salt roads of the desert', 'Ships that sail on data']);
    const LT = ['Booking a city tour', 'Joining a sports club', 'A talk on urban gardens', 'Lecture: memory and sleep', 'Renting a flat', 'Museum audio guide', 'Planning a field trip', 'Seminar: ocean plastics', 'Lost property office', 'Volunteering at a festival', 'Lecture: early aviation', 'A radio report on bees'];
    const WT = ['Free university education', 'Working from home', 'Line graph: city transport', 'Should zoos exist?', 'Tourism and local culture', 'Bar chart: energy use', 'Online learning vs classroom', 'Fast food advertising', 'Process: recycling glass', 'Public transport should be free', 'Ageing population', 'Map: a town in 1990 and now'];
    const list = sec === 'L' ? LT : sec === 'W' ? WT : titles;
    const items = list.slice(0, 12).map((t, i) => {
      const id = sec + '-' + String(i + 1).padStart(3, '0'), open = i < 3 ? 0 : i === 3 ? now - DAY : now + (i - 3) * 7 * DAY;
      const a = i < 3 ? 'free' : open <= now ? 'week' : e.prem ? 'prem' : own.includes(id) ? 'owned' : 'locked';
      return { id, n: i + 1, title: t, meta: { minutes: sec === 'R' ? 20 : sec === 'W' ? (i % 3 === 2 ? 20 : 40) : 30, topic: sec === 'R' ? topics[i] || '' : '', task: sec === 'W' ? (i % 3 === 2 ? 'Task 1' : 'Task 2') : '' }, access: a, open_at: a === 'locked' && open > now ? open : null };
    });
    // Первые карточки демо — настоящие встроенные тесты: их можно пройти, и на карточке появится результат
    const loc = sec === 'R' && C.READ ? C.READ.tests.filter((t) => !/^R-/.test(t.id)) : sec === 'L' && C.LISTEN ? C.LISTEN.tests.filter((t) => !/^L-/.test(t.id)) : [];
    loc.slice(0, 3).forEach((t, i) => { if (items[i]) Object.assign(items[i], { id: t.id, title: t.title, local: true }); });
    const nx = items.filter((x) => x.open_at).sort((a, b) => a.open_at - b.open_at)[0];
    return { sec, items, balance: bal, premium: !!e.prem, next_free: nx ? { id: nx.id, at: nx.open_at } : null };
  }
  function demoUnlock(id) {
    const e = Paid.ent(), sec = id[0]; e.tests = e.tests || {};
    if (!(e.tests[sec] > 0)) { const x = new Error('Нет доступных тестов в пакете'); x.code = 402; throw x; }
    e.tests[sec]--; Paid.saveEnt();
    const own = JSON.parse(localStorage.getItem('ielts_lb_own') || '[]'); own.push(id); localStorage.setItem('ielts_lb_own', JSON.stringify(own));
    return { ok: true, spent: true, celebrate: true, balance: e.tests[sec] };
  }

  const tagOf = (x) => x.access === 'free' ? 'Бесплатно' : x.access === 'week' ? 'Тест недели' : x.access === 'prem' ? 'Premium' : x.access === 'owned' ? 'Открыт' : '';
  const palOf = (x) => { const P = PALS[SEC] || PAL; return P[x.n % P.length]; };
  const WAVE = '<span class="lb-wave">' + [5, 9, 14, 8, 12, 6, 10, 4].map((h) => '<i style="height:' + h * 2 + 'px"></i>').join('') + '</span>';
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>';
  // Пройденный тест: зелёная обложка с галочкой и результат справа
  const CHECK = '<svg viewBox="0 0 24 24" class="lb-ck"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const GREEN = 'linear-gradient(135deg,#34d399,#16a34a)';
  function doneOf(x) {
    try {
      const P = C.P();
      if (SEC === 'W') { const w = (P.writes || []).filter((r) => r.id === x.id); return w.length ? { score: (w[w.length - 1].words || '') + ' сл.' } : null; }
      const list = SEC === 'L' ? (P.listens || []).filter((r) => r.id === x.id + '/all') : (P.reads || []).filter((r) => r.id === x.id);
      if (!list.length) return null; const b = list.reduce((a, r) => (r.raw > a.raw ? r : a));
      return { score: b.raw + '/' + b.total };
    } catch (e) { return null; }
  }
  function cardL(x, cls, sub) {
    const d = x.access === 'locked' ? null : doneOf(x);
    if (d) return '<button class="lb-row lb-done ' + cls + '" data-id="' + esc(x.id) + '"><span class="lb-sq" style="background:' + GREEN + '">' + CHECK + '<i>' + String(x.n).padStart(2, '0') + '</i></span>' +
      '<span class="lb-rb"><b>' + esc(x.title) + '</b><span>' + esc(sub || 'Пройден · открой, чтобы посмотреть ответы') + '</span></span><span class="lb-score">' + esc(d.score) + '</span></button>';
    return '<button class="lb-row ' + cls + '" data-id="' + esc(x.id) + '"><span class="lb-sq"' + (x.access === 'locked' ? '' : ' style="background:' + palOf(x) + '"') + '>' + WAVE + '<i>' + String(x.n).padStart(2, '0') + '</i></span>' +
      '<span class="lb-rb"><b>' + esc(x.title) + '</b><span>' + esc(sub) + '</span>' + (x.access === 'locked' ? '' : '<em>' + esc(tagOf(x)) + '</em>') + '</span><span class="lb-play">' + (x.access === 'locked' ? LOCK : PLAY) + '</span></button>';
  }
  const numOf = (x, idx) => String(typeof idx === 'number' ? idx + 1 : x.n).padStart(2, '0');
  function cardW(x, cls, sub, idx) {
    const dn = x.access === 'locked' ? null : doneOf(x);
    if (dn) return '<button class="lb-card lb-w lb-done ' + cls + '" data-id="' + esc(x.id) + '"><div class="lb-art" style="background:' + GREEN + '">' + CHECK + '<i>' + numOf(x, idx) + '</i><span class="lb-tag">' + esc(dn.score) + '</span></div><div class="lb-body"><b>' + esc(x.title) + '</b><span>Сделано · ' + esc(sub || '') + '</span></div></button>';
    const kind = (x.meta && x.meta.task) || (x.n % 3 === 0 ? 'Task 1' : 'Task 2');
    return '<button class="lb-card lb-w ' + cls + '" data-id="' + esc(x.id) + '"><div class="lb-art lb-paper"' + (x.access === 'locked' ? '' : ' style="background:repeating-linear-gradient(180deg,transparent 0 13px,rgba(255,255,255,.18) 13px 14px),' + palOf(x) + '"') + '><svg viewBox="0 0 24 24">' + (x.meta && x.meta.icon === 'mail' ? '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5 12 13l8.5-6.5"/>' : '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>') + '</svg><i>' + numOf(x, idx) + '</i><span class="lb-kd">' + esc(kind) + '</span>' +
      (x.access === 'locked' ? '<span class="lb-tag">' + LOCK + 'Закрыт</span>' : '<span class="lb-tag">' + tagOf(x) + '</span>') + '</div><div class="lb-body"><b>' + esc(x.title) + '</b><span>' + esc(sub) + '</span></div></button>';
  }
  function card(x, idx) {
    const cls = x.access === 'locked' ? 'locked' : x.access === 'prem' || x.access === 'owned' ? 'prem' : '';
    const sub = x.access === 'locked' ? (x.open_at ? 'Бесплатно через ' + short(x.open_at) : 'Только Premium или пакет') : (x.meta && x.meta.minutes ? x.meta.minutes + ' минут' : '');
    if (SEC === 'L') return cardL(x, cls, sub);
    if (SEC === 'W') return cardW(x, cls, sub, idx);
    const hard = x?.meta?.hard === true && /^R-/i.test(x.id) ? '<span class="lb-hard">Сложный</span>' : '';
    const dn = x.access === 'locked' ? null : doneOf(x);
    if (dn) return '<button class="lb-card lb-done ' + cls + '" data-id="' + esc(x.id) + '"><div class="lb-art" style="background:' + GREEN + '">' + CHECK + '<i>' + String(x.n).padStart(2, '0') + '</i>' + hard + '<span class="lb-tag">' + esc(dn.score) + '</span></div><div class="lb-body"><b>' + esc(x.title) + '</b><span>Пройден · ответы сохранены</span></div></button>';
    return '<button class="lb-card ' + cls + '" data-id="' + esc(x.id) + '"><div class="lb-art"' + (cls ? '' : ' style="background:radial-gradient(90% 120% at 10% 0%,rgba(255,255,255,.35),transparent 55%),' + PAL[x.n % PAL.length] + '"') + '><svg viewBox="0 0 24 24">' + artOf(x) + '</svg><i>' + String(x.n).padStart(2, '0') + '</i>' + hard +
      (x.access === 'locked' ? '<span class="lb-tag">' + LOCK + 'Закрыт</span>' : '<span class="lb-tag">' + tagOf(x) + '</span>') + '</div><div class="lb-body"><b>' + esc(x.title) + '</b><span>' + esc(sub) + '</span></div></button>';
  }
  // Личный прогресс вместо счётчиков: сколько пройдено + остаток пакета, если он есть
  function prog(d) {
    let done = 0; try { const ids = new Set((C.P().reads || []).map((r) => r.id)); done = d.items.filter((x) => ids.has(x.id)).length; } catch (e) { /* ignore */ }
    const pct = d.items.length ? Math.round(done / d.items.length * 100) : 0;
    return '<div class="lb-prog"><div class="r"><span>Пройдено <b>' + done + ' из ' + d.items.length + '</b></span>' + (d.premium ? '<span class="lb-chip">Premium</span>' : d.balance > 0 ? '<span class="lb-chip">Можно открыть: ' + d.balance + '</span>' : '') + '</div><div class="pd-meter"><i style="width:' + Math.max(pct, done ? 4 : 0) + '%"></i></div></div>';
  }
  const FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>';
  const oldCard = (list) => '<button class="lb-old" id="lbold"><span class="lb-old-i">' + FLAG + '</span><span class="g"><b>Прежние тексты</b><span>' + (list.some((x) => x.access === 'owned') ? 'Пройденные и купленные' : 'Твои результаты') + ' · ' + list.length + '</span></span><span class="go">›</span></button>';
  // Прежние тексты: только свои, с результатами
  async function viewOld() {
    if (!C) C = window.Ctx; if (!css.isConnected) document.head.appendChild(css);
    SEC = 'R'; EMBED = null;
    C.paint(C.head('Прежние тексты', 'Загружаем…', C.back('#reading')));
    try {
      const d = withLocal('R', real() ? await Cloud.catalog('R') : demoCatalog('R'));
      if (location.hash !== '#oldreading') return;
      const s = ReadingShelf.split(d.items, (C.P() || {}).reads);
      if (!s.on || !s.old.length) { location.hash = '#reading'; return; }
      LAST = Object.assign({}, d, { items: s.old.map((x, i) => Object.assign({}, x, { n: i + 1 })) });
      C.paint(C.head('Прежние тексты', 'Решённые раньше. Новые тексты ближе к экзамену', C.back('#reading')) + '<div class="lb-grid">' + LAST.items.map(card).join('') + '</div>');
      document.querySelector('.lb-grid').onclick = (e) => { const b = e.target.closest('.lb-card'); if (b) openItem(b.dataset.id); };
    } catch (e) {
      C.paint(C.head('Прежние тексты', '', C.back('#reading')) + '<p class="mut">Не удалось загрузить тексты: ' + esc(e.message || e) + '</p><button class="btn" id="lbretry">Повторить</button>');
      document.getElementById('lbretry').onclick = viewOld;
    }
  }
  function paint(d, pop) {
    let oldList = [];
    if (SEC === 'R') {
      const s = ReadingShelf.split(d.items, (C.P() || {}).reads);
      if (s.on) { oldList = s.old; d = Object.assign({}, d, { items: s.items.map((x, i) => Object.assign({}, x, { n: i + 1 })), next_free: s.next }); }
    }
    LAST = d;
    // Один высокий баннер в цвете раздела: человеческий заголовок + одна строка статуса (прогресс, остаток пакета, ближайший бесплатный)
    let done = 0, recent = false;
    try {
      const P = C.P(), list = SEC === 'L' ? (P.listens || []) : SEC === 'W' ? (P.writes || []) : (P.reads || []);
      const ids = new Set(list.map((r) => String(r.id || '').split(':')[0]));
      d.items.forEach((x) => { x._done = ids.has(x.id); }); done = d.items.filter((x) => x._done).length;
      const last = list[list.length - 1]; recent = !!(last && last.date && last.date === C.today());
    } catch (e) { /* ignore */ }
    const hid = d.premium ? '' : pickHook(d, done, recent), htext = d.premium ? HOOK[SEC] : PHR[SEC][hid].replace('{n}', done);
    // Одна короткая строка: самое важное для человека сейчас (две части не помещались на телефоне)
    const st = d.premium ? 'Premium: открыто всё' : d.balance > 0 ? 'Можно открыть ещё ' + d.balance : d.next_free ? 'Новый бесплатный через ' + short(d.next_free.at) : done ? 'Пройдено ' + done + ' из ' + d.items.length : HOOK_SUB[SEC];
    let h = '<div class="lb-sec lb-sec-' + SEC + '">' + C.head(NAME[SEC], SUB[SEC]) + '</div>' +
      '<button class="pd-mini pd-tall lb-ban-' + SEC + '" id="lbshop"' + (d.premium ? ' data-p="1"' : '') + '><span class="st">' + HOOK_ICO[SEC] + '</span><span class="g"><b>' + esc(htext) + '</b><span class="s">' + esc(st) + '</span></span>' + (d.premium ? '' : '<span class="go">›</span>') + '</button>' +
      (SEC === 'L' && C.listenStart ? C.listenStart() : '') + '<div class="lb-grid' + (SEC === 'L' ? ' lb-list' : '') + '">' + d.items.map(card).join('') + '</div>' + (oldList.length ? oldCard(oldList) : '');
    setTimeout(() => { const o = document.getElementById('lbold'); if (o) o.onclick = () => { location.hash = '#oldreading'; }; }, 0);
    C.paint(h);
    const g = document.querySelector('.lb-grid');
    if (pop) { const el = g.querySelector('[data-id="' + pop + '"]'); if (el) el.classList.add('lb-pop'); }
    g.onclick = (e) => { const b = e.target.closest('.lb-card,.lb-row'); if (b) openItem(b.dataset.id); };
    const s = document.getElementById('lbshop'); if (s && s.dataset.p) s.onclick = () => { if (window.Paid && Paid.premium) Paid.premium(SEC); }; if (s && !s.dataset.p) { hookEv('show', hid); s.onclick = () => { hookEv('click', hid); if (window.Paid && Paid.premium) Paid.premium(SEC); else warm(hid); }; }
    clearInterval(tick);
  }
  // Тексты, которые уже есть в приложении бесплатно, всегда стоят первыми и открыты; серверный каталог — после них
  const LTITLE = { 'L-004': 'Lanterns and River Maps', 'L-005': 'Mills and Shadow Puppets', 'L-006': 'Pianos and Clay Tokens', 'L-007': 'Tides and Old Photographs', 'L-008': 'Benches and Empty Halls', 'L-009': 'Calligraphy and Paper Maps', 'L-010': 'Ferries and Basket Weaving', 'L-011': 'Orchards and Rain Gauges', 'L-012': 'Kites and Potters Marks', 'L-013': 'Clocks and Hidden Indexes', 'L-014': 'Night Gardens and Costumes', 'L-015': 'Cabins and Tactile Maps' };
  const retitle = (items) => (items || []).map((x) => (LTITLE[x.id] ? Object.assign({}, x, { title: LTITLE[x.id] }) : x));
  function withLocal(sec, cat) {
    if (sec === 'L' && C.LISTEN) {
      const loc = C.LISTEN.tests.filter((t) => !/^L-/.test(t.id)).map((t, i) => ({ id: t.id, n: i + 1, title: t.title, meta: { topic: t.topic }, access: 'free', local: true }));
      return Object.assign({}, cat, { items: loc.concat(retitle((cat.items || []).filter((x) => !/^L\d/.test(x.id)))) });
    }
    if (sec !== 'R' || !C.READ || !C.READ.tests) return cat;
    const local = C.READ.tests.filter((t) => !/^R-/.test(t.id)).map((t, i) => ({ id: t.id, n: i + 1, title: t.title, meta: { minutes: t.minutes, topic: t.topic }, access: 'free', local: true }));
    const ids = new Set(local.map((x) => x.id));
    return Object.assign({}, cat, { items: local.concat((cat.items || []).filter((x) => !ids.has(x.id))) });
  }
  async function load(sec) {
    if (!C) C = window.Ctx; if (!css.isConnected) document.head.appendChild(css);
    SEC = sec; EMBED = null;
    // Сразу показываем прошлый список из памяти телефона (если он свежее суток), а затем тихо обновляем с сервера
    const key = 'ielts_cat_' + sec; let cached = null, raw = '';
    if (real()) { try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 864e5) { cached = c.d; raw = JSON.stringify(c.d); } } catch (e) { /* ignore */ } }
    const here = () => SEC === sec && !EMBED && document.querySelector('.lb-sec-' + sec) && !document.querySelector('#sheets .sheet');
    if (cached) paint(withLocal(sec, cached));
    else C.paint(C.head(NAME[sec], 'Загружаем тесты…') + '<p class="pd-dots" style="text-align:center;margin:40px 0">&nbsp;<i></i><i></i><i></i></p>');
    try {
      const fresh = real() ? await Cloud.catalog(sec) : demoCatalog(sec);
      if (real()) { try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: fresh })); } catch (e) { /* ignore */ } }
      if (SEC !== sec) return;
      if (!cached || (JSON.stringify(fresh) !== raw && here())) { const y = window.scrollY; paint(withLocal(sec, fresh)); if (cached) window.scrollTo(0, y); }
      if (real() && window.Paid && Paid.fresh && !!fresh.premium !== !!Paid.ent().prem) Paid.fresh(true);
    } catch (e) {
      if (cached) return; // остаётся список из памяти, ошибку не показываем
      C.paint(C.head(NAME[sec], '') + '<p class="mut">Не удалось загрузить тесты: ' + esc(e.message || e) + '</p><button class="btn" id="lbretry">Повторить</button>'); document.getElementById('lbretry').onclick = () => load(sec);
    }
  }
  function dropCache() { try { ['R', 'L', 'W'].forEach((k) => localStorage.removeItem('ielts_cat_' + k)); } catch (e) { /* ignore */ } }
  // Задания письма из каталога — прямо во вкладке «Письмо» (без отдельной страницы библиотеки)
  let EMBED = null, WCAT = null, WAT = 0;
  async function fillW(el, task) {
    if (!C) C = window.Ctx; if (!css.isConnected) document.head.appendChild(css);
    if (!el) return;
    try {
      if (!WCAT || Date.now() - WAT > 60000) { WAT = Date.now(); WCAT = null; } if (!WCAT) WCAT = real() ? await Cloud.catalog('W') : demoCatalog('W');
      SEC = 'W'; LAST = WCAT; EMBED = el;
      let ids = new Set();
      try { ids = new Set((C.P().writes || []).map((r) => String(r.id || '').split(':')[0])); } catch (e) { /* ignore */ }
      const items = (WCAT.items || []).filter((x) => ((x.meta && x.meta.task) || 'Task 2') === task);
      if (!items.length || !el.isConnected) { el.innerHTML = ''; return; }
      items.forEach((x) => { x._done = ids.has(x.id); });
      const open = WCAT.premium ? 'Premium: открыто всё' : WCAT.balance > 0 ? 'Можно открыть: ' + WCAT.balance : 'новые задания каждую неделю';
      el.innerHTML = '<div class="lb-wh"><b>Задания с образцами Band 7.5</b><span>' + esc(open) + '</span></div><div class="lb-grid">' + items.map(card).join('') + '</div>';
      el.querySelector('.lb-grid').onclick = (e) => { const b = e.target.closest('.lb-card,.lb-row'); if (b) { SEC = 'W'; LAST = WCAT; openItem(b.dataset.id); } };
    } catch (e) { el.innerHTML = ''; }
  }
  function openItem(id) {
    const x = LAST && LAST.items.find((i) => i.id === id); if (!x) return;
    if (x.access !== 'locked') return start(x);
    const bal = LAST.balance;
    C.openSheet('<div class="pd-hero"><h2>' + esc(x.title) + '</h2><p>' + (x.open_at ? 'Станет бесплатным через ' + esc(left(x.open_at)) + '. Можно открыть уже сейчас.' : 'Этот тест доступен с Premium или из пакета.') + '</p></div>' +
      '<div class="stack">' + (bal > 0 ? '<button class="btn pd-shine" id="lbun"><b>Открыть навсегда</b><span class="pd-cchip">осталось ' + bal + '</span></button>' : '<button class="btn pd-shine" id="lbbuy"><b>Открыть сейчас</b><span class="pd-cchip">пакет или Premium</span></button>') + '<button class="btn" id="lbno">Не сейчас</button></div>', () => {
      const un = document.getElementById('lbun'); if (un) un.onclick = () => unlock(x);
      const by = document.getElementById('lbbuy'); if (by) by.onclick = () => Paid.shop(SEC);
      document.getElementById('lbno').onclick = () => C.closeSheet();
    });
  }
  async function unlock(x) {
    const b = document.getElementById('lbun'); if (b) { b.disabled = true; b.textContent = 'Открываем…'; }
    try {
      const r = real() ? await Cloud.unlock(x.id) : demoUnlock(x.id);
      C.closeSheet();
      if (r.celebrate) Paid.confetti();
      x.access = 'owned'; LAST.balance = r.balance; WCAT = null; dropCache();
      if (EMBED) { EMBED = null; C.render(); } else paint(LAST, x.id);
      C.toast('Тест открыт навсегда — начинаем');
      await start(x); // сразу запускаем открытый тест; «назад» вернёт в список, где он уже открыт
    } catch (e) { if (b) { b.disabled = false; b.textContent = 'Открыть навсегда'; } C.toast(String(e.message || e)); }
  }
  // Задание письма из библиотеки -> формат экрана «Письмо» (data/writing.json)
  const T2TYPE = { opinion: 'op', discussion: 'db', 'advantages-disadvantages': 'ad', 'problem-solution': 'ps', 'two-part': 'tp' };
  function toWriting(id, b) {
    const cp = window.cleanPrompt || ((x) => x); b = Object.assign({}, b, { prompt: cp(b.prompt || '') });
    const extra = { model: b.model || null, model_band: b.model_band, vocab: b.vocab || [], tips: b.tips || [] };
    // Письмо General Training: тон, задание и образец
    if (b.task === 'GT Letter') return { gt: true, item: Object.assign({ id, tone: b.tone || 'Formal', topic: b.topic || '', q: b.prompt || '', ideas: b.plan || [] }, extra) };
    if (b.task !== 'Task 1') return { task1: false, item: Object.assign({ id, type: T2TYPE[b.type] || 'op', topic: b.topic || '', q: b.prompt || '', ideas: b.plan || [] }, extra) };
    const c = b.chart || {}, base = { id, q: b.prompt || c.title || '', hint: (b.plan || []).join(' · ') };
    let ch = { kind: c.kind, title: c.title };
    if (c.kind === 'line' || c.kind === 'bar') ch = { kind: c.kind, title: c.title, x: c.x, series: (c.series || []).map((s) => ({ name: s.name, v: s.values })) };
    else if (c.kind === 'table') ch = { kind: 'table', title: c.title, head: c.columns, rows: c.rows };
    else if (c.kind === 'pie') ch = { kind: 'pie', title: c.title, charts: [{ label: c.title, parts: (c.items || []).map((p) => ({ n: p[0], v: p[1] })) }] };
    else if (c.kind === 'process') ch = { kind: 'process', title: c.title, steps: c.steps || [] };
    else if (c.kind === 'map') ch = { kind: 'map', title: c.title, before: c.before || [], after: c.after || [] };
    return { task1: true, item: Object.assign(base, ch, extra) };
  }
  // Запуск открытого теста: чтение — через существующий экран (тело подставляется в READ), остальное — после подключения плееров
  async function start(x) {
    if (SEC === 'R') {
      const R = C.READ; if (R.tests.some((t) => t.id === x.id)) { location.hash = '#read/' + x.id; return; }
      if (!real()) { C.toast('В демо открываются только встроенные тексты'); return; }
      try { const r = await Cloud.item(x.id); R.tests.push(Object.assign({ id: x.id, title: x.title, topic: (r.item.meta && r.item.meta.topic) || '', minutes: (r.item.meta && r.item.meta.minutes) || 20, kind: r.item.meta && r.item.meta.kind, meta: r.item.meta || {} }, r.body)); location.hash = '#read/' + x.id; }
      catch (e) { C.toast(String(e.message || e)); }
      return;
    }
    if (SEC === 'W') {
      const WR = C.WRITING; if (!WR) return;
      if (WR.task2.some((t) => t.id === x.id) || WR.task1.some((t) => t.id === x.id) || (WR.gt || []).some((t) => t.id === x.id)) { location.hash = '#write/' + x.id; return; }
      if (!real()) { const t = (x.meta && x.meta.task === 'Task 1' ? WR.task1 : WR.task2)[x.n % 8]; if (t) location.hash = '#write/' + t.id; return; }
      try { const r = await Cloud.item(x.id); const t = toWriting(x.id, r.body); (t.gt ? (WR.gt = WR.gt || []) : t.task1 ? WR.task1 : WR.task2).push(t.item); location.hash = '#write/' + x.id; }
      catch (e) { C.toast(String(e.message || e)); }
      return;
    }
    if (SEC === 'L') {
      // Встроенные бесплатные тесты открываются сразу, их аудио лежит на сайте
      if (x.local || /^L\d+$/.test(x.id)) { location.hash = '#listen/' + x.id; return; }
      const LI = C.LISTEN; if (!LI) { location.hash = '#listening'; return; }
      if (LI.tests.some((t) => t.id === x.id && t.parts.every((p) => C.LAUDIO[t.id + '/' + p.n]))) { location.hash = '#listen/' + x.id; return; }
      if (!real()) { C.toast('В демо открываются только встроенные тесты'); return; }
      try {
        const r = await Cloud.item(x.id), parts = (r.body && r.body.parts) || [], urls = (r.body && r.body.audio) || [];
        if (!parts.length || urls.length < parts.length) { C.toast('Аудио этого теста пока не загружено'); return; }
        parts.forEach((p, i) => { C.LAUDIO[x.id + '/' + p.n] = urls[i]; }); // ссылки живут 15 минут — при следующем открытии запросим заново
        LI.tests = LI.tests.filter((t) => t.id !== x.id).concat([{ id: x.id, title: x.title, topic: (r.item.meta && r.item.meta.topic) || '', parts }]);
        location.hash = '#listen/' + x.id;
      } catch (e) { C.toast(String(e.message || e)); }
      return;
    }
    C.toast('Тест откроется в следующем обновлении');
  }
  // Сколько доступных (не закрытых) тестов раздела человек ещё не прошёл. null — неизвестно (нет каталога в памяти)
  function catItems(sec) {
    if (!C) C = window.Ctx;
    let d = null;
    if (real()) { const c = JSON.parse(localStorage.getItem('ielts_cat_' + sec) || 'null'); d = c && c.d; } else d = demoCatalog(sec);
    if (!d || !Array.isArray(d.items)) return null;
    return sec === 'R' ? ReadingShelf.split(d.items, []).items : d.items;
  }
  function isDone(sec, id) {
    const P = C.P();
    return sec === 'L' ? (P.listens || []).some((r) => r.id === id + '/all') : sec === 'W' ? (P.writes || []).some((r) => r.id === id) : (P.reads || []).some((r) => r.id === id);
  }
  function leftFree(sec) {
    try {
      const items = catItems(sec);
      if (!items) return null;
      return items.filter((x) => x.access !== 'locked' && !isDone(sec, x.id)).length;
    } catch (e) { return null; }
  }
  // Открыть следующий тест раздела (непройденный по порядку библиотеки). false, если каталога нет
  function openNext(sec, currentId) {
    try {
      const items = catItems(sec);
      if (!items) return false;
      const x = window.ResultOffer.nextTestId(items, items.filter((i) => isDone(sec, i.id)).map((i) => i.id), currentId);
      if (!x) return false;
      const prev = SEC; SEC = sec; start(x); SEC = prev;
      return true;
    } catch (e) { return false; }
  }
  return {
    viewOld,
    async readingItems(){
      if (!C) C=window.Ctx;
      const local=C.READ.tests.filter(t=>/^r[1-5]$/.test(t.id)).map(t=>({...t,access:'free'}));
      if (!real()) return local;
      const catalog=await Cloud.catalog('R');
      const ids=new Set(local.map(t=>t.id));
      return ReadingShelf.split(local.concat(catalog.items.filter(t=>!ids.has(t.id))),[]).items;
    },
    practice(x){
      if(!['free','week','prem','owned'].includes(x.access))return;
      const prev=SEC;
      SEC='R';
      start(x);
      SEC=prev;
    },
    leftFree, openNext,
    view: (sec) => (sec === 'W' ? location.replace('#writing') : load(sec)),
    fillW: (el, task) => fillW(el, task),
    resetW: () => { WCAT = null; dropCache(); },
    refresh: () => { WCAT = null; return EMBED || SEC === 'W' ? C && C.render() : load(SEC); },
    // Карточки письма для экрана «Письмо» (тот же вид, что в библиотеке)
    css: () => { if (!C) C = window.Ctx; if (!css.isConnected) document.head.appendChild(css); },
    wCard: (o) => { const prev = SEC; SEC = 'W'; const x = { id: o.id, n: o.n, title: o.title, meta: { task: o.task, minutes: o.minutes, icon: o.icon }, access: o.done ? 'owned' : 'free' }; let h = cardW(x, o.done ? 'prem' : '', o.sub); SEC = prev; h = h.replace('<button class="lb-card', '<a href="#write/' + esc(o.id) + '" class="lb-card').replace(/<\/button>$/, '</a>'); return o.done ? h.replace('>Открыт<', '>✓ Пройдено<') : h; },
    _toWriting: (id, b) => toWriting(id, b),
  };
}());
