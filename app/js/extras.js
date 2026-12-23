/* Экраны: набор в клуб, слова из Reading в карточки, диагностика слов. */
(function () {
  'use strict';
  const N = window.Next = { views: {}, more: [['diag', 'Диагностика слов', '🔍', 'Какие слова ты знаешь на самом деле']], after: function () {}, };

  const C = () => window.Ctx;
  const esc = (s) => C().esc(s);
  const CLUB = { spots: 3, dm: 'https://ig.me/m/odkii.builds' };
  const CLUB_CONFIRM_SECONDS = 15;
  const ST = { unk: 'Не знаю значение', pas: 'Понимаю, но не использую', str: 'Не понимаю конструкцию' };
  const DST = { use: 'Знаю и использую', some: 'Иногда использую', pas: 'Понимаю, но не употребляю', fgt: 'Забыл', new: 'Вижу впервые', unsure: 'Затрудняюсь' };
  const KIND = { t2: 'Task 2', t1: 'Task 1', gt: 'Письмо' };
  const S = () => { const p = C().P(); const n = p.nx = p.nx || {}; n.marks = n.marks || []; n.pens = n.pens || []; n.diag = n.diag || {}; n.hideW = n.hideW || 0; n.hideTg = n.hideTg || 0; return n; };
  const copy = (t, msg) => {
    const ok = () => C().toast(msg || 'Скопировано');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => C().toast('Не удалось скопировать'));
    else { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { C().toast('Не удалось скопировать'); } ta.remove(); }
  };
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rng = (o) => (o.low === o.high ? o.low.toFixed(1) : o.low.toFixed(1) + '–' + o.high.toFixed(1));


  // ---------- баннер набора в клуб ----------
  // Ник Telegram «@ник», без пробелов (5–32 символа: латиница, цифры, «_», первая — буква). Правило то же, что в backend/yc/tg.js.
  const tgNorm = (s) => { let t = String(s == null ? '' : s).trim().replace(/^(?:https?:\/\/)?t\.me\/([A-Za-z0-9_]+)\/?$/i, '$1'); if (!t) return ''; if (t[0] !== '@') t = '@' + t; return /^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(t) ? t : ''; };
  // В очереди, но Telegram ещё не указан: просим добавить (баннер и окно клуба)
  const needTg = () => { const s = S(); return !!s.wl && !(s.wls && s.wls.tg); };
  function bannerHtml() {
    const inq = S().wl, nt = needTg();
    const title = inq ? (nt ? 'Добавь свой Telegram' : 'Вы в листе ожидания') : 'Клуб тебе подходит?';
    const sub = inq ? (nt ? 'Чтобы мы могли написать тебе, когда появятся свободные места.' : 'Дадим знать, когда откроем места.') : 'Прочитай, как всё устроено, и подтверди участие.';
    const label = inq ? (nt ? 'Добавить Telegram' : 'Вы в очереди ✓') : 'Подтвердить участие';
    return '<div class="nbanner" id="nbn"><button class="nb-x" id="nbx" aria-label="Скрыть">×</button><img class="nb-i" src="img/club-w.jpg" alt="IELTS Teacher Club" width="768" height="512" decoding="async">' +
      '<div class="nb-c"><span class="nb-tag">Набор закрыт</span><b class="nb-t">' + title + '</b><span class="nb-s">' + sub + '</span>' +
      '<button class="btn sm nb-b" id="nbo" style="' + (inq && !nt ? '' : 'background:linear-gradient(110deg,#0045fd,#3d9bff,#ff5fa2);color:#fff;') + '">' + label + '</button></div></div>';
  }
  function clubSheet() {
    window.Usage?.screen('club');
    const mask = (em) => { const m = /^(.)[^@]*(@.+)$/.exec(String(em || '')); return m ? m[1] + '***' + m[2] : ''; };
    const row = (path, title, detail) => '<div class="rowi"><svg class="i" aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" style="flex:none;color:var(--acc)"><path d="' + path + '"/></svg><div class="grow"><b>' + title + '</b><div class="mut">' + detail + '</div></div></div>';
    const cst = (window.Paid && Paid.clubInfo && Paid.clubInfo()) || { k: 'soon', chip: 'Набор 11.12 в 12:00' };
    const cover = '<img src="img/club-cover.webp" alt="IELTS Teacher Club" width="960" height="540" style="display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:18px;margin:0 0 14px;background:#0b0b1a">';
    const now = Date.now(), OPEN = window.ClubState ? ClubState.OPEN_AT : 0, disc = OPEN + 2 * 864e5, sale = now < disc;
    const left = (cst.sub || '').match(/Осталось (\d+)/), price = sale ? 799 : 999;
    const shut = cst.k === 'closed' || (cst.k === 'list' || cst.k === 'tg') && window.ClubState && ClubState.CLOSE_AT && now >= ClubState.CLOSE_AT;
    const nextTxt = (window.ClubState && ClubState.NEXT) || '10 января';
    const head = cover + '<div class="mut" style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">IELTS Teacher Club · ' + (shut ? 'следующий поток ' + nextTxt : 'второй поток') + '</div><h2 style="margin:4px 0 12px">Месяц подготовки к IELTS вместе</h2><div class="list">' +
      row('M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z M20 5h-6 M20 5v13h-6', shut ? 'Каждый месяц — новый спринт' : 'Весь месяц — Reading', shut ? 'Месяц на один раздел IELTS. Сейчас идёт Reading, следующий поток стартует ' + nextTxt : 'Стратегии, ловушки TRUE / FALSE / NOT GIVEN, тексты каждый день') +
      row('M4 6h16v15H4z M8 3v5m8-5v5M4 10h16m-12 5 3 3 5-6', 'Задание каждый день', 'Небольшая порция и чек-ин в чате — утром и вечером') +
      row('M4 4h13v10H9l-5 4z M10 17h6l4 4V8', 'Созвон раз в неделю', 'Разбираем ошибки и стратегии вместе с Ваней') +
      row('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6', 'Чат в Telegram', 'Готовимся вместе — так проще не бросить через две недели') +
      row('M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h5', 'Материалы', 'PDF-конспекты созвонов и полезные подборки') +
      row('M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z', 'Premium на 30 дней', 'Все тесты и тексты в приложении открыты, отдельно покупать не нужно') +
      '</div>' + (cst.k === 'member' || shut ? '' :
      '<div class="card" style="margin-top:14px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px"><div><div style="display:flex;align-items:baseline;gap:8px"><b style="font-size:34px;line-height:1">' + price + ' ₽</b>' + (sale ? '<s class="mut" style="font-size:17px">999 ₽</s>' : '') + '</div><div class="mut" style="margin-top:4px">за 30 дней' + (sale ? ' · цена до 13.12, 12:00' : '') + '</div></div>' +
      '<div style="text-align:right"><b>' + (left ? left[1] : '30') + '</b><div class="mut" style="font-size:12px">мест из 30</div></div></div>');
    if (cst.k === 'member' || cst.k === 'open') {
      const body = cst.k === 'member'
        ? '<div class="card" style="margin-top:14px"><b>' + esc(cst.title) + '</b><div class="mut" style="margin-top:4px">Чат и созвоны — в Telegram. Приглашение в чат приходит сразу после оплаты. Если ты ещё не в чате, напиши Ване.</div></div>' +
          '<div class="stack" style="margin-top:12px"><a class="btn" href="' + CLUB.dm + '" target="_blank" rel="noopener">Написать Ване</a><button class="btn" id="nwc">Закрыть</button></div>'
        : '<div class="stack" style="margin-top:12px"><button class="btn p" id="nwbuy">Вступить в Клуб за ' + price + ' ₽</button><button class="btn" id="nwc">Не сейчас</button></div>' +
          '<p class="mut" style="margin:10px 0 0;font-size:12px">После оплаты пришлю приглашение в Telegram-чат.</p>';
      C().openSheet(head + body, (el) => {
        const c = el.querySelector('#nwc'), buy = el.querySelector('#nwbuy');
        if (c) c.onclick = () => C().closeSheet();
        if (buy) buy.onclick = () => { C().closeSheet(true); setTimeout(() => window.Paid.openClub(), 50); };
      });
      return;
    }
    const form = (val, btnId, btnLabel, timed) => '<div style="margin-top:14px"><label for="nwt" style="display:block;font-weight:600;margin-bottom:6px">Telegram</label>' +
      '<input id="nwt" type="text" placeholder="@nickname" value="' + esc(val || '') + '" maxlength="64" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done">' +
      '<div class="mut" id="nwe" style="min-height:18px;margin-top:6px">Введи @ник или ссылку t.me/ник.</div></div>' +
      '<div class="stack" style="margin-top:8px"><button class="btn p" id="' + btnId + '" disabled>' + (timed ? btnLabel + ' · ' + CLUB_CONFIRM_SECONDS + ' сек' : btnLabel) + '</button></div>';
    const draw = (st) => {
      const joined = !!(st && st.joined), tg = joined && st.tg ? st.tg : '', editing = !!(st && st.edit);
      let body;
      if (joined) {
        const card = '<div class="card" style="margin-top:14px"><b id="nwpos">' + (st.pos ? 'Вы в очереди · №' + st.pos + ' из ' + st.total : 'Вы в очереди') + '</b><div class="mut" style="margin-top:4px">' + (cst.k === 'full' || shut ? 'Следующий поток — ' + nextTxt + '. Позовём первым — напишем' : 'Набор 11 декабря в 12:00 — ссылку пришлём') + ' в приложении, на e-mail аккаунта' + (st.email ? ' (' + esc(st.email) + ')' : '') + ' и в Telegram.</div>' +
          (tg && !editing ? '<div style="margin-top:10px"><span class="mut">Telegram:</span> <b id="nwtg">' + esc(tg) + '</b> <button class="btn sm" id="nwed" style="margin-left:6px">Изменить</button></div>' : '') + '</div>';
        if (!tg) body = card + '<p class="mut" style="margin:14px 0 0">Добавь Telegram — без него не сможем прислать приглашение в чат клуба.</p>' + form('', 'nws', 'Сохранить') + '<div class="stack" style="margin-top:8px"><button class="btn" id="nwc">Закрыть</button></div>';
        else if (editing) body = card + form(tg, 'nws', 'Сохранить') + '<div class="stack" style="margin-top:8px"><button class="btn" id="nwx">Отмена</button></div>';
        else body = card + '<div class="stack" style="margin-top:12px"><button class="btn" id="nwc">Закрыть</button></div>';
      } else body = '<p class="mut" style="margin:14px 0 0">' + (shut ? 'Набор во второй поток закрыт. Следующий поток стартует ' + nextTxt + ' — запишись в лист ожидания, позову первым и с лучшей ценой.' : cst.k === 'full' ? 'В этом потоке мест нет. Запишись в лист — позову в следующий поток первым.' : 'Запишись в лист ожидания — в 12:00 11 декабря пришлю ссылку в Telegram первым.') + '</p>' + form('', 'nwj', 'Подтвердить участие', true) +
        '<p class="mut" style="margin:10px 0 0;font-size:12px">Подтверждая участие, ты соглашаешься, что мы напишем тебе в Telegram и на e-mail, когда откроется набор.</p>';
      C().openSheet(head + body, (el) => {
        const j = el.querySelector('#nwj'), sv = el.querySelector('#nws'), c = el.querySelector('#nwc'), x = el.querySelector('#nwx'), ed = el.querySelector('#nwed');
        const inp = el.querySelector('#nwt'), er = el.querySelector('#nwe'); const go = j || sv;
        let wait = j ? CLUB_CONFIRM_SECONDS : 0;
        const hint = er ? er.textContent : '';
        if (c) c.onclick = () => C().closeSheet();
        if (x) x.onclick = () => draw(Object.assign({}, st, { edit: false }));
        if (ed) ed.onclick = () => draw(Object.assign({}, st, { edit: true }));
        if (inp && go) {
          const fail = (m) => { er.textContent = m; er.style.color = '#dc2626'; };
          const countdown = () => {
            if (!j) return;
            j.textContent = wait > 0 ? 'Подтвердить участие · ' + wait + ' сек' : 'Подтвердить участие';
          };
          const check = () => {
            const v = inp.value.trim(), ok = !!tgNorm(v);
            go.disabled = !ok || wait > 0;
            if (!v || ok) { er.textContent = hint; er.style.color = ''; } else fail('Проверьте формат: @ник, 5–32 символа, латиница, цифры и «_», без пробелов');
            return ok;
          };
          inp.oninput = check; inp.onkeydown = (e) => { if (e.key === 'Enter' && !go.disabled) { e.preventDefault(); go.click(); } };
          if (j) {
            countdown();
            const timer = setInterval(() => {
              if (!document.body.contains(j)) { clearInterval(timer); return; }
              wait = Math.max(0, wait - 1); countdown(); check();
              if (!wait) clearInterval(timer);
            }, 1000);
          }
          check();
          if (editing || (joined && !tg)) setTimeout(() => inp.focus(), 380);
          go.onclick = async () => {
            if (wait > 0 || inp.disabled) return;
            const v = tgNorm(inp.value); if (!v) { check(); return; }
            const label = go.textContent; go.disabled = true; go.textContent = j ? 'Записываю…' : 'Сохраняю…'; inp.disabled = true;
            try {
              const r = await window.Cloud.clubWait(!!j, v);
              try { window.Paid && Paid.ev && Paid.ev(j ? 'club_wait_join' : 'club_wait_tg'); } catch (e) { /* ignore */ }
              if (!r.joined) { S().wl = 0; S().wls = null; C().save(); draw(null); return; }
              S().wl = 1; const u = await window.Cloud.session();
              S().wls = { pos: r.pos, total: r.total, email: u ? mask(u.user.email) : '', tg: r.tg || v }; C().save();
              draw(Object.assign({ joined: true }, S().wls));
            } catch (er2) {
              inp.disabled = false; go.disabled = false; go.textContent = label;
              fail(/Нет связи/.test(er2.message) ? 'Нет связи. Проверьте интернет и попробуйте ещё раз.' : (/Telegram/.test(er2.message) ? er2.message : 'Не получилось сохранить. Попробуйте чуть позже.'));
            }
          };
        }
      });
    };
    // уже в очереди: сразу рисуем итоговый вид (из кэша), без мигания «Встать в очередь»; цифры обновляем на месте
    draw(S().wl ? Object.assign({ joined: true }, S().wls || {}) : null);
    if (S().wl) window.Cloud.clubWait(false).then(async (r) => {
      if (!r.joined) { S().wl = 0; S().wls = null; C().save(); draw(null); return; }
      const had = !!(S().wls && S().wls.tg);
      const u = await window.Cloud.session(); S().wls = { pos: r.pos, total: r.total, email: u ? mask(u.user.email) : '', tg: r.tg || '' }; C().save();
      if (!had && r.tg) { draw(Object.assign({ joined: true }, S().wls)); return; } // Telegram уже есть на сервере (добавлен с другого устройства)
      const el = document.getElementById('nwpos'); if (el) el.textContent = 'Вы в очереди · №' + r.pos + ' из ' + r.total;
    }).catch(() => {});
  }
  function bindBanner(v) {
    const b = v.querySelector('#nbn'); if (!b) return;
    v.querySelector('#nbo').onclick = clubSheet;
    // «Добавь Telegram» скрываем на 2 дня, обычный баннер на 7
    v.querySelector('#nbx').onclick = () => { if (needTg()) S().hideTg = Date.now() + 2 * 864e5; else S().hideW = Date.now() + 7 * 864e5; C().save(); b.remove(); if (C().render) C().render(); };
  }

  // ---------- Reading: выделил слово — оно попало в карточки на повторение ----------
  const bar = document.createElement('div'); bar.className = 'selbar'; bar.hidden = true; document.body.appendChild(bar);
  function selInfo() {
    const sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0); const a = r.commonAncestorContainer; const el = a.nodeType === 1 ? a : a.parentElement;
    const host = el && el.closest && el.closest('.rtext'); if (!host) return null;
    const text = sel.toString().replace(/\s+/g, ' ').trim(); if (!text || text.length > 90 || text.split(' ').length > 8) return null;
    const para = (el.closest('p') || host).textContent.replace(/^[A-Z]\s+/, '');
    const sents = para.split(/(?<=[.!?])\s+/); const ctx = sents.find((s) => s.includes(text)) || para.slice(0, 200);
    return { text, ctx: ctx.trim() };
  }
  const markOf = (src, text) => S().marks.find((x) => x.src === src && x.text.toLowerCase() === text.toLowerCase());
  // карточка слова: по ссылке cid, а для старых меток без cid — по самому слову среди своих карточек
  function cardOf(mk) {
    const c = C(); const have = c.P().cards.some((x) => x.id === mk.cid);
    if (have) return mk.cid;
    const id = c.findCardId(mk.text); if (id) { mk.cid = id; c.save(); return id; }
    return null;
  }
  async function addMark(info, st) {
    const m = /^#read\/(.+)$/.exec(location.hash); if (!m) return;
    const s = S(); const key = info.text.toLowerCase();
    let mk = markOf(m[1], info.text);
    if (mk) mk.st = st; else { mk = { id: C().uid(), text: info.text, ctx: info.ctx, st, src: m[1], date: C().today() }; s.marks.push(mk); }
    window.getSelection().removeAllRanges(); bar.hidden = true; unpen(document.getElementById('view')); decorate(document.getElementById('view')); paintPens(document.getElementById('view'));
    const r = await C().addFromReading(info.text, info.ctx);
    if (r !== 'dup') { mk.cid = r; C().save(); showDel(mk); return; }
    if (cardOf(mk)) { C().toast('Уже есть в карточках'); showDel(mk); } else C().toast('Уже есть в карточках');
  }
  let delT = 0;
  function showDel(mk) {
    bar.dataset.mode = 'del'; bar.dataset.mid = mk.id;
    bar.innerHTML = '<div class="sb-w">«' + esc(mk.text) + '» добавлено в карточки</div><div class="sb-b"><button id="ndel">Удалить из карточек</button><button id="nkeep">Оставить</button></div>';
    bar.hidden = false; clearTimeout(delT); delT = setTimeout(hideDel, 8000);
    bar.querySelector('#nkeep').onclick = () => { window.getSelection().removeAllRanges(); hideDel(); };
    bar.querySelector('#ndel').onclick = () => {
      const s = S(); const cid = cardOf(mk); s.marks = s.marks.filter((x) => x.id !== mk.id); if (cid) C().removeCard(cid); C().save(); window.getSelection().removeAllRanges();
      repaint(); hideDel(); C().toast('Удалено из карточек');
    };
  }
  function repaint() {
    const v = document.getElementById('view'); const h = v && v.querySelector('.rtext'); if (!h) return;
    unpen(v); h.querySelectorAll('mark.hl').forEach((el) => el.replaceWith(...el.childNodes)); h.normalize(); decorate(v); paintPens(v);
  }
  function hideDel() { clearTimeout(delT); delete bar.dataset.mode; delete bar.dataset.mid; bar.hidden = true; }
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.rtext mark.hl'); if (!el || !/^#read\//.test(location.hash)) return;
    const m = /^#read\/(.+)$/.exec(location.hash); const mk = markOf(m[1], el.textContent);
    if (mk && cardOf(mk)) showDel(mk);
  });
  // Маркер: выделение любого куска текста жёлтым, без карточек; хранится по тесту
  function penInfo() {
    const sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0); const a = r.commonAncestorContainer; const el = a.nodeType === 1 ? a : a.parentElement;
    const host = el && el.closest && el.closest('.rtext'); if (!host || host.dataset.listenSource) return null;
    const raw = r.toString(); const text = raw.trim(); if (!text || text.length > 400) return null;
    const pre = r.cloneRange(); pre.selectNodeContents(host); pre.setEnd(r.startContainer, r.startOffset);
    const start = pre.toString().length + raw.search(/\S/);
    return { start, end: start + text.length };
  }
  /** Выделение всегда по целым словам: iOS часто не дотягивает до последней буквы. */
  function snapWords(t, a, b) {
    const w = (c) => !!c && /[\p{L}\p{N}'’-]/u.test(c);
    while (a < b && /\s/.test(t[a] || '')) a++;
    while (b > a && /\s/.test(t[b - 1] || '')) b--;
    while (a > 0 && w(t[a - 1]) && w(t[a])) a--;
    while (b < t.length && w(t[b - 1]) && w(t[b])) b++;
    return { start: a, end: b };
  }
  function addPen(src, kept) {
    const i = penInfo() || kept; if (!i) return;
    const s = S(); s.pens = s.pens.filter((x) => !(x.src === src && x.start < i.end && x.end > i.start));
    s.pens.push({ src, start: i.start, end: i.end }); C().save();
    window.getSelection().removeAllRanges(); bar.hidden = true; paintPens(document.getElementById('view'));
  }
  function unpen(v) { const h = v && v.querySelector('.rtext'); if (!h) return; h.querySelectorAll('mark.pen').forEach((el) => el.replaceWith(...el.childNodes)); h.normalize(); }
  function paintPens(v) {
    const m = /^#read\/(.+)$/.exec(location.hash); const host = v && v.querySelector('.rtext'); if (!m || !host) return;
    host.querySelectorAll('mark.pen').forEach((el) => el.replaceWith(...el.childNodes)); host.normalize();
    const pens = S().pens.filter((x) => x.src === m[1]); if (!pens.length) return;
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT); const nodes = []; let off = 0;
    while (walker.nextNode()) { const n = walker.currentNode; nodes.push({ n, off }); off += n.length; }
    const full = host.textContent;
    for (const p of pens.slice().sort((x, y) => y.start - x.start)) {
      const sn = snapWords(full, p.start, p.end);
      for (const { n, off: o } of nodes) {
        const a = Math.max(sn.start, o), b = Math.min(sn.end, o + n.length); if (a >= b || !n.parentNode) continue;
        if (!n.textContent.slice(a - o, b - o).trim()) continue;
        const r = document.createRange(); r.setStart(n, a - o); r.setEnd(n, b - o);
        const mk = document.createElement('mark'); mk.className = 'pen'; mk.dataset.ps = p.start;
        try { r.surroundContents(mk); } catch (e) { continue; }
      }
    }
  }
  function showPen(src, ps) {
    bar.dataset.mode = 'pen';
    bar.innerHTML = '<div class="sb-w">Выделение маркером</div><div class="sb-b"><button id="npen1">Убрать это</button><button id="npenall">Убрать все</button><button id="npenok">Готово</button></div>';
    bar.hidden = false;
    const done = () => { delete bar.dataset.mode; bar.hidden = true; paintPens(document.getElementById('view')); };
    bar.querySelector('#npen1').onclick = () => { const s = S(); s.pens = s.pens.filter((x) => !(x.src === src && String(x.start) === String(ps))); C().save(); done(); };
    bar.querySelector('#npenall').onclick = () => { const s = S(); s.pens = s.pens.filter((x) => x.src !== src); C().save(); done(); };
    bar.querySelector('#npenok').onclick = () => { delete bar.dataset.mode; bar.hidden = true; };
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.rtext mark.pen'); if (!el || e.target.closest('mark.hl')) return;
    const m = /^#read\/(.+)$/.exec(location.hash); if (!m) return;
    const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;
    showPen(m[1], el.dataset.ps);
  });
  let selT = 0; let hold = 0;
  ['pointerdown', 'touchstart'].forEach((ev) => bar.addEventListener?.(ev, () => { hold = Date.now() + 900; }, { passive: true }));
  const IC = (d) => '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC_PEN = IC('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>');
  const IC_PLUS = IC('<path d="M12 5v14M5 12h14"/>');
  const IC_X = IC('<path d="M18 6 6 18M6 6l12 12"/>');
  function closeBar() { window.getSelection().removeAllRanges(); bar.hidden = true; }
  function refreshBar() {
    if (Date.now() < hold) { clearTimeout(selT); selT = setTimeout(refreshBar, hold - Date.now() + 20); return; }
    if (!/^#read\//.test(location.hash)) { hideDel(); return; }
    if (bar.dataset.mode === 'pen') return;
    const i = selInfo();
    if (bar.dataset.mode === 'del' && !i) return;
    if (i) { const m = /^#read\/(.+)$/.exec(location.hash); const mk = m && markOf(m[1], i.text); if (mk && cardOf(mk)) { if (bar.dataset.mid !== mk.id || bar.hidden) showDel(mk); return; } }
    delete bar.dataset.mode; delete bar.dataset.mid;
    if (!i) {
      const pi = penInfo(); const pm = /^#read\/(.+)$/.exec(location.hash);
      if (pi && pm) {
        bar.innerHTML = '<div class="sb-b sb-2"><button class="pen-b">' + IC_PEN + '<span>Выделить маркером</span></button><button class="sb-x">' + IC_X + '<span>Отмена</span></button></div>'; bar.hidden = false;
        const pbs = bar.querySelectorAll('button'); pbs.forEach((b) => { b.onpointerdown = (e) => e.preventDefault(); });
        pbs[0].onclick = () => { hold = 0; addPen(pm[1], pi); }; pbs[1].onclick = () => { hold = 0; closeBar(); };
        return;
      }
      bar.hidden = true; return;
    }
    bar.innerHTML = '<div class="sb-w">«' + esc(i.text) + '»</div><div class="sb-b sb-3"><button class="pen-b" data-pen="1">' + IC_PEN + '<span>Маркер</span></button><button class="sb-add">' + IC_PLUS + '<span>В карточки</span></button><button class="sb-x" aria-label="Закрыть">' + IC_X + '</button></div>';
    bar.hidden = false;
    const kept = penInfo();
    bar.querySelectorAll('button').forEach((b) => { b.onpointerdown = (e) => e.preventDefault(); b.onclick = () => { hold = 0; if (b.dataset.pen) { const pm = /^#read\/(.+)$/.exec(location.hash); if (pm) addPen(pm[1], kept); return; } if (b.classList.contains('sb-x')) { closeBar(); return; } addMark(selInfo() || i, 'unk'); }; });
  }
  document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(refreshBar, 120); });
  ['touchend', 'pointerup', 'mouseup'].forEach((ev) => document.addEventListener(ev, () => { clearTimeout(selT); selT = setTimeout(refreshBar, 250); }, { passive: true }));
  function decorate(v) {
    const m = /^#read\/(.+)$/.exec(location.hash); const host = v.querySelector('.rtext'); if (!m || !host) return;
    const marks = S().marks.filter((x) => x.src === m[1]); if (!marks.length) return;
    const re = new RegExp('(' + marks.map((x) => reEsc(x.text)).sort((a, b) => b.length - a.length).join('|') + ')', 'gi');
    const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT); const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach((n) => {
      if (n.parentElement.closest('mark') || !re.test(n.nodeValue)) { re.lastIndex = 0; return; } re.lastIndex = 0;
      const f = document.createDocumentFragment(); n.nodeValue.split(re).forEach((part, i) => {
        if (i % 2) { const mk = document.createElement('mark'); mk.className = 'hl'; mk.textContent = part; f.appendChild(mk); } else f.appendChild(document.createTextNode(part));
      }); n.replaceWith(f);
    });
  }

  // Результаты чтения: блок «Слова из текста» — то, что выделено синим, с переводом и кнопкой «Добавить в карточки»
  function wordsBlock(v) {
    const host = v.querySelector('#rwordsHost'); const m = /^#read\/(.+)$/.exec(location.hash); if (!m || !host || v.querySelector('#rwords')) return;
    const c = C(); if (!c.E || !c.E.readWords || !c.wordKnown || !c.wordTr || !c.addFromReading) return; const ws = c.E.readWords(S().marks, m[1]);
    const box = document.createElement('div'); box.id = 'rwords'; box.className = 'card stack rwords'; host.replaceWith(box);
    if (!ws.length) { box.innerHTML = '<div class="mut">Выдели слова в тексте, чтобы добавить их в карточки</div>'; return; }
    const tr = {}; const have = (w) => c.wordKnown(w.text) || c.P().cards.some((x) => x.t && x.t.toLowerCase() === w.text.toLowerCase());
    const add = async (list) => { let n = 0; for (const w of list) { const r = await c.addFromReading(w.text, w.ctx); if (r !== 'dup') { w.cid = r; n++; } } c.save(); return n; };
    const draw = () => {
      box.innerHTML = '<h3 style="margin:0">Слова из текста</h3><div class="list rw-list">' + ws.map((w, i) => '<div class="rowi rw-row"><div class="grow"><b>' + esc(w.text) + '</b> <span class="mut">' + (tr[w.text] ? esc(tr[w.text]) : '…') + '</span></div>' +
        (have(w) ? '<span class="rw-in">✓ в карточках</span>' : '<button type="button" class="rw-plus" data-i="' + i + '" aria-label="Добавить в карточки">+</button>') + '</div>').join('') + '</div>' +
        '<button class="btn rw-fix" id="rwdrill">Закрепить слова</button>';
      box.querySelectorAll('.rw-plus').forEach((b) => { b.onclick = async () => { b.disabled = true; const w = ws[+b.dataset.i]; const n = await add([w]); c.toast(n ? 'Добавлено в карточки' : 'Это слово уже в карточках'); draw(); }; });
      box.querySelector('#rwdrill').onclick = async function () {
        this.disabled = true; await add(ws.filter((w) => !have(w)));
        const ids = ws.map((w) => c.findCardId(w.text)).filter(Boolean); this.disabled = false; draw();
        if (ids.length && c.drillWords) c.drillWords(ids); else c.toast('Пока нечего закреплять');
      };
    };
    draw(); Promise.all(ws.map(async (w) => { const k = c.P().cards.find((x) => x.t && x.t.toLowerCase() === w.text.toLowerCase() && x.ru); tr[w.text] = (k && k.ru) || await c.wordTr(w.text); })).then(() => { if (box.isConnected) draw(); });
  }

  // ---------- Диагностика слов ----------
  const dg = { dom: '', batch: [] };
  function nextBatch() {
    const c = C(); const s = S(); const pool = c.DECK.filter((w) => !s.diag[w.id] && (!dg.dom || w.dom === dg.dom) && (!w.cef || /^(B1|B2|C1)$/.test(w.cef)));
    const out = []; for (let i = 0; i < 10 && pool.length; i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); dg.batch = out;
  }
  const queued = () => Object.keys(S().diag).map((k) => S().diag[k]).filter((d) => d.s !== 'use' && !d.q);
  N.views.diag = function () {
    const c = C(); const s = S(); const doms = {}; c.DECK.forEach((w) => { if (w.dom) doms[w.dom] = (doms[w.dom] || 0) + 1; });
    if (!dg.batch.length) nextBatch();
    const nd = Object.keys(s.diag).length; const qn = queued().length;
    let h = c.head('Диагностика слов', 'Отметь, как ты на самом деле обращаешься со словом, и нужные попадут в повторение') +
      '<div class="chips" style="margin-bottom:12px"><button data-dom="" class="' + (dg.dom ? '' : 'on') + '">Все темы</button>' + Object.keys(doms).sort((a, b) => doms[b] - doms[a]).slice(0, 14).map((d) => '<button data-dom="' + esc(d) + '" class="' + (dg.dom === d ? 'on' : '') + '">' + esc(d) + '</button>').join('') + '</div>' +
      '<div class="stack">' + dg.batch.map((w) => {
        const cur = s.diag[w.id];
        return '<div class="card dw' + (cur ? ' done' : '') + '" data-w="' + w.id + '"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:19px">' + esc(w.t) + '</b><span class="chip">' + esc(w.pos || '') + '</span></div><div class="mut" style="margin:4px 0 10px">' + esc(String(w.ex || '').replace(/\[\[(.*?)\]\]/g, '$1')) + '</div>' +
          (cur ? '<div class="mut tr">' + esc(w.ru) + '</div>' : '') +
          '<div class="dst">' + Object.keys(DST).map((k) => '<button data-s="' + k + '" class="' + (cur && cur.s === k ? 'on' : '') + '">' + DST[k] + '</button>').join('') + '</div></div>';
      }).join('') + '</div>' +
      '<div class="stack" style="margin-top:14px"><button class="btn" id="nmore">Ещё 10 слов</button><button class="btn p" id="nrep"' + (qn ? '' : ' disabled') + '>' + (qn ? 'Добавить в повторение: ' + qn : 'Отметь слова, которые нужно повторить') + '</button></div>' +
      '<p class="mut" style="margin-top:12px">Отмечено слов: ' + nd + '. Повторение идёт в обычных карточках: слово, пример и ввод в предложении.</p>';
    c.paint(h);
    c.$$('[data-dom]').forEach((b) => { b.onclick = () => { dg.dom = b.dataset.dom; nextBatch(); N.views.diag(); }; });
    c.$$('.dw').forEach((card) => card.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => {
      const w = dg.batch.find((x) => x.id === card.dataset.w); const prev = s.diag[w.id]; s.diag[w.id] = { s: b.dataset.s, t: w.t, ex: w.ex, ru: w.ru, date: c.today(), q: prev && prev.s === b.dataset.s ? prev.q : 0 }; c.save();
      card.classList.add('done'); card.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b));
      if (!card.querySelector('.tr')) card.querySelector('.dst').insertAdjacentHTML('beforebegin', '<div class="mut tr">' + esc(w.ru) + '</div>');
      const n = queued().length; const nb = c.$('#nrep'); nb.disabled = !n; nb.textContent = n ? 'Добавить в повторение: ' + n : 'Отметь слова, которые нужно повторить';
    }; }));
    c.$('#nmore').onclick = () => { nextBatch(); N.views.diag(); window.scrollTo(0, 0); };
    c.$('#nrep').onclick = () => {
      const list = queued(); const n = c.addDiagWords(list.map((d) => ({ t: d.t, ru: d.ru, ex: String(d.ex || '').replace(/\[\[|\]\]/g, '') })));
      list.forEach((d) => { d.q = 1; }); c.save(); c.toast(n ? 'В карточки добавлено: ' + n : 'Эти слова уже есть в карточках'); N.views.diag();
    };
  };

  N.views['club-invite'] = async function () {
    const ctx = C();
    ctx.paint(ctx.head('Приглашение в клуб', 'IELTS Teacher Club') + '<p id="inviteStatus" role="status">Проверяем приглашение…</p><button id="acceptInvite" class="btn p" hidden>Подтвердить участие</button>');
    const status = document.querySelector('#inviteStatus'), button = document.querySelector('#acceptInvite');
    async function refresh(accept) {
      button.disabled = true;
      try {
        const {until,accepted} = await window.Cloud.clubInvitation(accept);
        const available = until > Date.now() && !accepted;
        status.textContent = accepted ? 'Ты подтвердил участие в клубе.' : available ? 'Подтверди участие до '+new Date(until).toLocaleString('ru-RU')+'.' : until ? 'Срок приглашения истёк.' : 'Приглашение ещё не выдано.';
        button.hidden = !available;
        if (accepted && accept && window.Paid) await window.Paid.fresh(true);
      } catch (error) {status.textContent = error.message;}
      finally {button.disabled = false;}
    }
    button.onclick = () => refresh(true);
    await refresh(false);
  };

  // Для ротации баннеров: 'join' — ещё не в очереди, 'tg' — в очереди без Telegram, 'queued' — всё есть
  N.clubState = () => { try { const x = S(); return !x.wl ? 'join' : needTg() ? 'tg' : 'queued'; } catch (e) { return 'join'; } };
  N.clubSheet = clubSheet;
  N.after = function (v) {
    const h = location.hash || '#today'; const p = C() && C().P(); if (!p) return; const s = S();
    // баннер клуба теперь в общей ротации на «Сегодня» (paid.js), отдельно не вставляем
    if (/^#read\//.test(h)) { decorate(v); paintPens(v); wordsBlock(v); } else bar.hidden = true;
  };
})();
