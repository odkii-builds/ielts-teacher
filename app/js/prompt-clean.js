/* Убирает из текста задания служебные строки экзамена (время, минимум слов, «Give reasons…»),
   чтобы на экране осталось только само задание. Используется в приложении и в библиотеке Premium. */
(function (root) {
  'use strict';
  const BOILER = [
    /You should spend about \d+ minutes on this task\.?/gi,
    /Write at least \d+ words\.?/gi,
    /Give reasons for your answer and include any relevant examples from your own knowledge or experience\.?/gi,
    /Summari[sz]e the information by selecting and reporting the main features,? and make comparisons where relevant\.?/gi,
    /You do NOT need to write any addresses\.?/gi,
    /Write about the following topic:?/gi,
  ];
  function cleanPrompt(s) {
    let t = String(s == null ? '' : s);
    for (const re of BOILER) t = t.replace(re, ' ');
    return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  }
  if (typeof module === 'object' && module.exports) module.exports = { cleanPrompt }; else root.cleanPrompt = cleanPrompt;
})(typeof window !== 'undefined' ? window : this);
