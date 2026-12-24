/* Если страница упала у человека, приложение сообщает об этом серверу: текст ошибки и файл, без почты и ответов.
 * Не больше трёх сообщений за открытие. Чужие расширения и обрывы связи не считаем. */
(function (root) {
  'use strict';
  const API = 'https://functions.yandexcloud.net/d4ea11hmfpfku2eldtqo';
  const SKIP = /^Script error|ResizeObserver|Нет связи|Failed to fetch|Load failed|NetworkError|AbortError|aborted|NotAllowedError/i;
  function make(send, origin) {
    const seen = new Set();
    return (message, file, line) => {
      const m = String(message || '').slice(0, 160), f = String(file || '');
      if (!m || SKIP.test(m) || (f && !f.startsWith(origin)) || seen.has(m) || seen.size >= 3) return false;
      seen.add(m); send({ a: 'client_error', m, at: (f.slice(origin.length).split('?')[0] + (line ? ':' + line : '')).slice(0, 80) }); return true;
    };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { make }; return; }
  if (/^(localhost|127\.|192\.168\.)/.test(location.hostname)) return;
  const report = make((o) => { fetch(API, { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify(o) }).catch(() => {}); }, location.origin);
  root.addEventListener('error', (e) => { if (e.message) report(e.message, e.filename, e.lineno); });
  root.addEventListener('unhandledrejection', (e) => {
    const r = e.reason, at = /(https?:\/\/[^\s)]+?):(\d+):\d+/.exec(String((r && r.stack) || ''));
    if (r instanceof TypeError || r instanceof ReferenceError || r instanceof SyntaxError || r instanceof RangeError) report(r.message, at && at[1], at && at[2]);
  });
})(typeof window !== 'undefined' ? window : globalThis);
