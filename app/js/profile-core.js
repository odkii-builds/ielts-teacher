/* Тексты и числа страницы профиля, без экрана. */
(function (root) {
  'use strict';
  const plural = (n, a, b, c) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
  const ru = (x) => String(x).replace('.', ',');
  const api = {
    // Средний балл по правилу IELTS: до ближайшей половины, .25 и .75 вверх
    overall(s) { const v = ['L', 'R', 'W', 'S'].map((k) => Number(s && s[k])); if (v.some((x) => !(x > 0))) return 0; return Math.floor((v[0] + v[1] + v[2] + v[3]) / 4 * 2 + 0.5) / 2; },
    exam(d) { return d === null || d === undefined ? 'Не выбрана' : d < 0 ? 'Прошёл' : d === 0 ? 'Сегодня' : 'Через ' + d + ' ' + plural(d, 'день', 'дня', 'дней'); },
    // Минуты в день: у старых профилей считаем из часов в неделю, как это делает план в будни
    daily: (p) => Math.min(120, Math.max(15, p.daily || Math.round((p.hours || 0) * 60 * 0.12 / 5) * 5)),
    week: (m) => Math.round(m * 7 / 30) / 2,
    hours: (h) => ru(h) + ' ч в неделю',
    initial(name, mail) { const m = /\p{L}/u.exec(String(name || '')) || /\p{L}/u.exec(String(mail || '')); return m ? m[0].toUpperCase() : ''; },
    path(now, goal) {
      const d = goal - now; if (d <= 0) return 'Ты на уровне цели';
      return d === 0.5 ? 'Осталось полбалла' : d === 1 ? 'Остался 1 балл' : 'Осталось ' + ru(d) + ' ' + (d % 1 ? 'балла' : plural(d, 'балл', 'балла', 'баллов'));
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ProfileCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
