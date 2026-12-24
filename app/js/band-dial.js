/* Выбор балла: лента тянется пальцем под неподвижной отметкой, цифры крутятся вместе с ней.
 * Лента и цифры двигаются только через transform, один цикл кадров на весь виджет. */
(function (root) {
  'use strict';
  const clamp = (x, o) => Math.max(o.min, Math.min(o.max, x));
  const core = {
    snap: (x, o) => clamp(Math.round((Number.isFinite(x) ? x : o.min) / o.step) * o.step, o),
    // Куда докатится лента: скорость в баллах за секунду
    settle: (x, v, o) => core.snap(x + v * 0.18, o),
    rubber(x, o) { const lim = 0.6; if (x > o.max) { const d = x - o.max; return o.max + lim * d / (d + lim * 2); } if (x < o.min) { const d = o.min - x; return o.min - lim * d / (d + lim * 2); } return x; },
    roll(x) { const s = x * 2, w = Math.floor(x + 1e-9), f = s - w * 2; return { int: w + Math.max(0, f - 1), half: Math.max(0, f) }; },
    // Пружина почти без отскока; длинный кадр режем на куски по 8 мс
    spring(s, to, dt) {
      let x = s.x, v = s.v, left = Math.min(dt, 64);
      while (left > 0) { const h = Math.min(left, 8) / 1000; v += (-230 * (x - to) - 27 * v) * h; x += v * h; left -= 8; }
      return Math.abs(x - to) < 0.002 && Math.abs(v) < 0.02 ? { x: to, v: 0, done: true } : { x, v, done: false };
    },
    // Пересказ официальной шкалы IELTS своими словами; у половинок описание нижнего балла
    about: (b) => ({ 4: 'Хватает на знакомые темы, сложное пока трудно', 5: 'Общий смысл понятен, но ошибок много', 6: 'Язык рабочий, хотя неточности бывают', 7: 'Уверенный язык, ошибки редкие', 8: 'Почти свободно, сбои только в непривычном', 9: 'Полностью свободный английский' }[Math.floor(b)]),
  };
  const digits = (n) => Array.from({ length: n }, (_, i) => i);

  // Табло: number(el).set(6.75) показывает цифры на полпути
  function number(el) {
    el.classList.add('bd-num');
    el.innerHTML = '<span class="bd-w"><i>' + digits(10).map((d) => '<b>' + d + '</b>').join('') + '</i></span><span class="bd-dot">.</span><span class="bd-w"><i><b>0</b><b>5</b><b>0</b></i></span>';
    const [a, b] = el.querySelectorAll('i');
    return { set(x) { const r = core.roll(Math.max(0, Math.min(9, x))); a.style.transform = 'translateY(' + -r.int * 10 + '%)'; b.style.transform = 'translateY(' + -r.half * 100 / 3 + '%)'; } };
  }

  function mount(el, opt) {
    const o = Object.assign({ min: 4, max: 9, step: 0.5, value: 6.5, gap: 44, label: 'Нужный балл' }, opt);
    const still = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let st = { x: core.snap(o.value, o), v: 0, done: true }, to = st.x, shown = to, raf = 0, last = 0, drag = null;
    el.classList.add('bd');
    let t = '';
    for (let b = o.min, i = 0; b <= o.max + 1e-9; b += o.step, i++) t += '<i class="' + (b % 1 ? '' : 'big') + '" style="left:' + i * o.gap + 'px">' + (b % 1 ? '' : '<em>' + b + '</em>') + '</i>';
    el.innerHTML = '<div class="bd-glow" aria-hidden="true"></div><div aria-hidden="true" class="bd-out"></div><p class="bd-about" aria-hidden="true"></p><div class="bd-tape" role="slider" tabindex="0" aria-label="' + o.label + '" aria-valuemin="' + o.min + '" aria-valuemax="' + o.max + '"><div class="bd-strip">' + t + '</div><span class="bd-pin"></span></div>';
    const num = number(el.querySelector('.bd-out')), tape = el.querySelector('.bd-tape'), strip = el.querySelector('.bd-strip'), about = el.querySelector('.bd-about'), glow = el.querySelector('.bd-glow');
    const px = o.gap / o.step;
    function mark(v, first) {
      shown = v; const s = v.toFixed(1), txt = core.about(v);
      tape.setAttribute('aria-valuenow', v); tape.setAttribute('aria-valuetext', s + '. ' + txt);
      if (about.textContent !== txt) { about.textContent = txt; if (!first && about.animate) about.animate(still ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' }); }
      if (!first) { try { if (navigator.vibrate) navigator.vibrate(6); } catch (e) { /* нет вибрации */ } if (o.onChange) o.onChange(v); }
    }
    function paint() {
      const x = st.x; num.set(x); strip.style.transform = 'translateX(' + -(x - o.min) * px + 'px)';
      const k = (clamp(x, o) - o.min) / (o.max - o.min); glow.style.opacity = 0.35 + k * 0.65; glow.style.transform = 'scale(' + (0.75 + k * 0.45) + ')';
      const n = core.snap(x, o); if (n !== shown) mark(n);
    }
    function loop(now) {
      raf = 0; if (!el.isConnected) return;
      const dt = Math.min(64, now - last || 16); last = now;
      if (!drag) st = core.spring(st, to, dt);
      paint(); if (drag || !st.done) raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    function go(v, jump) { to = core.snap(v, o); if (still || jump) { st = { x: to, v: 0, done: true }; paint(); } else { st.done = false; kick(); } }
    tape.addEventListener('pointerdown', (e) => {
      if (e.button) return; try { tape.setPointerCapture(e.pointerId); } catch (x) { /* старый браузер */ }
      drag = { id: e.pointerId, x0: e.clientX, from: st.x, moved: false, log: [[e.timeStamp, e.clientX]] }; st.v = 0; el.classList.add('bd-drag'); kick();
    });
    tape.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0; if (Math.abs(dx) > 4) drag.moved = true;
      drag.log.push([e.timeStamp, e.clientX]); while (drag.log.length > 2 && e.timeStamp - drag.log[0][0] > 90) drag.log.shift();
      st.x = core.rubber(drag.from - dx / px, o);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; el.classList.remove('bd-drag');
      if (!d.moved && e.type === 'pointerup') { const r = tape.getBoundingClientRect(); return go(st.x + (e.clientX - r.left - r.width / 2) / px); }
      const a = d.log[0], b = d.log[d.log.length - 1], dt = b[0] - a[0];
      const v = dt > 0 && e.timeStamp - b[0] < 60 ? -(b[1] - a[1]) / dt * 1000 / px : 0;
      st.v = Math.max(-12, Math.min(12, v)); go(core.settle(st.x, v, o));
    };
    tape.addEventListener('pointerup', end); tape.addEventListener('pointercancel', end);
    tape.addEventListener('keydown', (e) => {
      const d = { ArrowRight: o.step, ArrowUp: o.step, ArrowLeft: -o.step, ArrowDown: -o.step, PageUp: 1, PageDown: -1 }[e.key];
      const v = d ? to + d : e.key === 'Home' ? o.min : e.key === 'End' ? o.max : null; if (v === null) return; e.preventDefault(); go(v, true);
    });
    mark(to, true); paint();
    return { value: () => core.snap(to, o), set: (v) => go(v), jump: (v) => go(v, true) };
  }
  const api = { core, mount, number };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BandDial = api;
})(typeof window !== 'undefined' ? window : globalThis);
