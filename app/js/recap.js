/* Итоги года: экраны «как в сторис» по настоящим данным профиля и картинка 1080×1920, чтобы поделиться.
 * Считаем только то, что человек сделал в приложении. Нет данных: экрана нет, цифр не придумываем. */
(function (root) {
  'use strict';
  const YEAR = 2026, FROM = '2026-12-31', TO = '2027-01-10';
  const SITE = 'ielts.odkii-builds.ru', LINK = 'https://' + SITE + '/?src=recap26';
  const RIVAL = { 'L-SPELL': 'Орфография', 'L-PLURAL': 'Окончание -s', 'L-NUM': 'Числа и даты', 'L-DISTR': 'Ловушки в записи', 'L-MAP': 'Карты в Listening', 'L-LIMIT': 'Лимит слов', 'R-TFNG': 'False и Not Given', 'R-MH': 'Заголовки', 'R-MI': 'Поиск информации', 'R-COMP': 'Пропуски в тексте', 'R-MCQ': 'Выбор ответа', 'R-TIME': 'Время', 'W-TR': 'Ответ на вопрос', 'W-CC': 'Логика и связки', 'W-LR': 'Подбор слов', 'W-GRA': 'Грамматика', 'W-ART': 'Артикли', 'W-WF': 'Формы слов', 'W-SVA': 'He have или he has', 'W-PUNCT': 'Запятые', 'W-COLL': 'Сочетания слов', 'W-REP': 'Повторы' };
  const TYPES = {
    R: ['Детектив', 'Ищешь доказательства в тексте'],
    L: ['Суперслух', 'Слышишь даже то, что глотают британцы'],
    W: ['Автор', 'Пишешь эссе, пока другие ищут первую фразу'],
    V: ['Ходячий словарь', 'Карточки узнают тебя в лицо'],
    N: ['Тёмная лошадка', 'Всё самое интересное в следующем сезоне'],
  };
  const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const arr = (x) => (Array.isArray(x) ? x.filter(Boolean) : []);
  const inY = (d) => typeof d === 'string' && d.slice(0, 5) === YEAR + '-' && d.length >= 10;
  const human = (d) => Number(d.slice(8, 10)) + ' ' + MON[Number(d.slice(5, 7)) - 1];

  function build(p) {
    const q = p || {}, days = new Set(), reads = arr(q.reads).filter((x) => inY(x.date)), listens = arr(q.listens).filter((x) => inY(x.date)), writes = arr(q.writes).filter((x) => inY(x.date));
    let sec = 0;
    Object.entries(q.study || {}).forEach(([d, v]) => { if (inY(d)) { sec += num(v); if (num(v) >= 60) days.add(d); } });
    Object.entries(q.done || {}).forEach(([d, v]) => { if (inY(d) && Object.values(v || {}).some(Boolean)) days.add(d); });
    [reads, listens, writes].forEach((l) => l.forEach((x) => days.add(x.date.slice(0, 10))));
    const words = arr(q.cards).filter((c) => c.mastered).length, right = reads.concat(listens).reduce((n, x) => n + num(x.raw), 0), written = writes.reduce((n, x) => n + num(x.words), 0);
    // Рост: первый результат раздела и лучший из следующих. Нет роста: молчим
    const grow = [['Reading', reads], ['Listening', listens]].map(([name, l]) => {
      const b = l.filter((x) => typeof x.band === 'number' && x.band > 0).sort((x, y) => x.date.localeCompare(y.date)).map((x) => Math.floor(x.band * 2) / 2);
      return b.length > 1 ? { name, from: b[0], to: Math.max(...b.slice(1)) } : null;
    }).filter((g) => g && g.to > g.from).sort((a, b) => (b.to - b.from) - (a.to - a.from))[0] || null;
    const tags = {}; arr(q.errors).forEach((e) => { if (RIVAL[e.tag]) tags[e.tag] = (tags[e.tag] || 0) + 1; });
    const top = Object.keys(tags).sort((a, b) => tags[b] - tags[a])[0];
    const score = { R: reads.length * 3, L: listens.length * 3, W: writes.length * 4, V: words / 8 }, best = Object.keys(score).sort((a, b) => score[b] - score[a])[0];
    return { days: days.size, first: [...days].sort()[0] || '', min: Math.round(sec / 60), words, right, tests: reads.length + listens.length, essays: writes.length, written, grow, rival: top && tags[top] >= 3 ? RIVAL[top] : '', type: score[best] >= 2 ? best : 'N', target: num(q.target && q.target.overall) };
  }
  // Есть ли что показать: одно открытое приложение ещё не итоги
  const enough = (d) => d.days >= 2 || d.right >= 5 || d.words >= 5 || d.essays > 0;
  const open = (today) => today >= FROM && today <= TO;

  const daysLine = (n) => (n < 2 ? 'Легенды тоже начинали с одного' : n < 7 ? 'Уже больше, чем «начну с понедельника»' : n < 21 ? 'Английский начал что-то подозревать' : 'Это называется характер');
  // Факты для картинки: самое сильное первым, не больше четырёх
  function facts(d) {
    return [
      d.right ? [fmt(d.right), plural(d.right, 'верный ответ', 'верных ответа', 'верных ответов')] : null,
      d.words ? [fmt(d.words), plural(d.words, 'слово выучено', 'слова выучено', 'слов выучено')] : null,
      d.written ? [fmt(d.written), plural(d.written, 'слово в эссе', 'слова в эссе', 'слов в эссе')] : null,
      d.min >= 60 ? [fmt(Math.floor(d.min / 60)), plural(Math.floor(d.min / 60), 'час занятий', 'часа занятий', 'часов занятий')] : null,
    ].filter(Boolean);
  }
  function slides(d) {
    const t = TYPES[d.type];
    return [
      { k: 'cover', small: 'Твой год с IELTS', big: String(YEAR), text: d.first ? 'Всё началось ' + human(d.first) : 'Смотри, что получилось' },
      d.days ? { k: 'num', small: 'С английским', big: fmt(d.days), unit: plural(d.days, 'день', 'дня', 'дней'), text: daysLine(d.days) } : null,
      d.right ? { k: 'num', small: d.tests + ' ' + plural(d.tests, 'тест', 'теста', 'тестов') + ', и в них', big: fmt(d.right), unit: plural(d.right, 'верный ответ', 'верных ответа', 'верных ответов'), text: 'Столько раз вы с IELTS друг друга поняли' } : null,
      d.words ? { k: 'num', small: 'В голове поселилось', big: fmt(d.words), unit: plural(d.words, 'новое слово', 'новых слова', 'новых слов'), text: 'Вставь одно в эссе и сделай вид, что так и было' } : null,
      d.written ? { k: 'num', small: d.essays + ' ' + plural(d.essays, 'работа', 'работы', 'работ') + ' по Writing', big: fmt(d.written), unit: plural(d.written, 'слово', 'слова', 'слов') + ' на английском', text: d.written >= 250 ? 'Экзаменатору хватит 250, но кто считает' : 'Первые слова самые тяжёлые' } : null,
      d.grow ? { k: 'num', small: d.grow.name + ', примерный балл', big: d.grow.from.toFixed(1) + ' → ' + d.grow.to.toFixed(1), unit: '', text: 'Ещё полбалла, и можно собой гордиться. Хотя уже можно' } : null,
      { k: 'type', small: 'В этом году ты', big: t[0], text: t[1] + (d.rival ? '. Главный соперник: ' + d.rival : '') },
      { k: 'card' },
    ].filter(Boolean);
  }

  // ---------- Картинка ----------
  let fonts = null;
  // Только прямое начертание: наклон для курсива браузер делает сам, в файле шрифта его нет
  const loadFont = () => (fonts = fonts || new FontFace('Inter Recap', 'url(vendor/inter/InterVariable.woff2)', { weight: '100 900' }).load().then((f) => { document.fonts.add(f); }).catch(() => { fonts = null; }));
  function draw(canvas, d) {
    const W = 1080, H = 1920, X = 84; canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'), font = (w, s, it) => { c.font = (it ? 'italic ' : '') + w + ' ' + s + 'px "Inter Recap", system-ui, sans-serif'; };
    const fit = (text, w, size, max, it) => { let s = size; do { font(w, s, it); s -= 4; } while (c.measureText(text).width > max && s > 30); };
    const g = c.createLinearGradient(0, 0, W * .7, H); g.addColorStop(0, '#5b2bff'); g.addColorStop(.55, '#a92be0'); g.addColorStop(1, '#ff5fa2'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // снег: места заданы, чтобы картинка всегда была одной и той же
    c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { c.globalAlpha = .1 + (i % 4) * .07; c.beginPath(); c.arc((i * 383 + 97) % W, (i * 607 + 41) % H, 4 + (i * 7) % 9, 0, 7); c.fill(); } c.globalAlpha = 1;
    c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; font(800, 44, true); c.fillText('IELTS Teacher', X, 164);
    c.globalAlpha = .85; font(600, 46); c.fillText('Мой год с IELTS', X, 356); c.globalAlpha = 1;
    font(900, 340, true); if ('letterSpacing' in c) c.letterSpacing = '-15px'; c.fillText(String(YEAR), X - 14, 640); if ('letterSpacing' in c) c.letterSpacing = '0px';
    const list = facts(d).slice(0, d.days ? 3 : 4); if (d.days) list.unshift([fmt(d.days), plural(d.days, 'день занятий', 'дня занятий', 'дней занятий')]);
    const cw = (W - X * 2 - 28) / 2, ch = 226; let y = 730;
    list.forEach((f, i) => {
      const wide = list.length % 2 && i === list.length - 1, x = X + (i % 2) * (cw + 28), w = wide ? W - X * 2 : cw, yy = y + Math.floor(i / 2) * (ch + 28);
      c.fillStyle = 'rgba(255,255,255,.17)'; c.beginPath(); c.roundRect ? c.roundRect(x, yy, w, ch, 44) : c.rect(x, yy, w, ch); c.fill();
      c.fillStyle = '#fff'; fit(f[0], 900, 112, w - 72, true); c.fillText(f[0], x + 36, yy + 122); fit(f[1], 500, 38, w - 72); c.fillText(f[1], x + 38, yy + 182);
    });
    y += Math.ceil(list.length / 2) * (ch + 28) + 92;
    c.globalAlpha = .85; font(600, 42); c.fillText('В этом году я', X, y); c.globalAlpha = 1; fit(TYPES[d.type][0], 800, 104, W - X * 2); c.fillText(TYPES[d.type][0], X, y + 112);
    if (d.target) { font(500, 46); c.fillText('В 2027 иду за ' + d.target.toFixed(1), X, y + 212); }
    c.globalAlpha = .9; font(600, 40); c.fillText(SITE, X, H - 190); c.globalAlpha = 1;
    return canvas;
  }
  async function picture(d) { await loadFont(); return new Promise((ok, no) => draw(document.createElement('canvas'), d).toBlob((b) => (b ? ok(b) : no(new Error('Картинка не получилась'))), 'image/png')); }

  // ---------- Показ ----------
  // o: ev(имя), toast(текст), offer: null | { text, go }, onClose
  function show(d, o) {
    const list = slides(d), el = document.createElement('div'), before = document.activeElement; let i = 0, file = null, url = '', timer = 0, closed = false;
    el.className = 'rc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Итоги ' + YEAR); el.tabIndex = -1;
    el.innerHTML = '<div class="rc-in"><div class="rc-bars">' + list.map(() => '<i><u></u></i>').join('') + '</div><div class="rc-top"><b>IELTS Teacher</b><button type="button" class="rc-x" aria-label="Закрыть">×</button></div><div class="rc-body" aria-live="polite"></div><button type="button" class="rc-prev" aria-label="Назад"></button><button type="button" class="rc-next" aria-label="Дальше"></button></div>';
    const body = el.querySelector('.rc-body'), $ = (q) => el.querySelector(q);
    const close = () => { if (closed) return; closed = true; clearTimeout(timer); document.removeEventListener('keydown', key, true); window.removeEventListener('hashchange', close); if (url) setTimeout(() => URL.revokeObjectURL(url), 3000); document.body.classList.remove('lock'); el.remove(); if (before && before.isConnected && before.focus) before.focus(); if (o.onClose) o.onClose(); };
    const go = (n) => { if (n < 0 || n >= list.length) return; i = n; paint(); };
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); }
    const ready = picture(d).then((b) => { file = b; url = URL.createObjectURL(b); }).catch(() => {});
    function paint() {
      clearTimeout(timer); const s = list[i], last = s.k === 'card';
      el.className = 'rc rc-c' + (i % 3) + (last ? ' rc-last' : '');
      el.querySelectorAll('.rc-bars i').forEach((b, n) => { b.className = n < i ? 'full' : n === i ? (last ? 'full' : 'run') : ''; });
      if (!last) {
        body.innerHTML = '<div class="rc-s rc-' + s.k + '"><p class="rc-small">' + esc(s.small) + '</p><div class="rc-big' + (s.big.length > 6 ? ' long' : '') + '">' + esc(s.big) + '</div>' + (s.unit ? '<div class="rc-unit">' + esc(s.unit) + '</div>' : '') + '<p class="rc-text">' + esc(s.text) + '</p></div>';
        timer = setTimeout(() => go(i + 1), 5200); return;
      }
      body.innerHTML = '<div class="rc-s rc-fin"><div class="rc-pic"><span>Рисую карточку…</span></div><div class="rc-act"><button type="button" class="rc-share" disabled>Поделиться</button>' + (o.offer ? '<button type="button" class="rc-offer">' + esc(o.offer.text) + '</button>' : '') + '</div></div>';
      const of = $('.rc-offer'); if (of) of.onclick = () => { const f = o.offer.go; close(); f(); };
      ready.then(() => {
        const pic = $('.rc-pic'), btn = $('.rc-share'); if (closed || !pic) return;
        if (!file) { pic.innerHTML = '<span>Картинка не получилась. Открой итоги ещё раз</span>'; return; }
        pic.innerHTML = '<img alt="Карточка с итогами года" src="' + url + '">'; btn.disabled = false;
        btn.onclick = async () => {
          o.ev('share_card_click'); const f = new File([file], 'ielts-' + YEAR + '.png', { type: 'image/png' });
          try {
            if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: 'Мой год с IELTS ' + LINK }); o.ev('share_card_done'); return; }
          } catch (e) { if (e && e.name === 'AbortError') return; }
          const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); o.ev('share_card_done'); o.toast('Картинка сохранена. Не нашлась? Зажми её и сохрани');
        };
      });
    }
    $('.rc-x').onclick = close; $('.rc-next').onclick = () => go(i + 1); $('.rc-prev').onclick = () => go(i - 1);
    document.addEventListener('keydown', key, true); window.addEventListener('hashchange', close);
    document.body.appendChild(el); document.body.classList.add('lock'); paint(); el.focus({ preventScroll: true }); o.ev('share_card_show');
    return close;
  }
  const banner = () => '<button type="button" class="rc-ban" id="rcban"><span aria-hidden="true">🎄</span><span><b>Твой ' + YEAR + ' с IELTS</b><small>Посмотри, что получилось за год</small></span><i aria-hidden="true">›</i></button>';

  const api = { YEAR, build, enough, open, facts, slides, draw, picture, show, banner, plural };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Recap = api;
})(typeof window !== 'undefined' ? window : this);
