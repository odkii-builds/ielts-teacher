/*!
 * Полоса «Сайт разработан odkii builds · Хочу такой же сайт» для подвала клиентских сайтов.
 *
 * Подключение (одна строка перед </body>):
 *   <script src="https://www.odkii-builds.ru/badge.js" defer></script>
 *
 * Необязательные атрибуты тега <script>:
 *   data-theme="auto|light|dark"  auto (по умолчанию) смотрит на фон страницы;
 *                                 light: тёмный текст для светлого фона, dark: светлый текст для тёмного.
 *   data-target="#footer"         CSS-селектор места для полосы. По умолчанию #odkii-badge.
 *                                 Место может появиться позже (React, Vue): скрипт сам дождётся его.
 *                                 Если места на странице нет, полоса встанет в конец <body>.
 *   data-text="Сайт разработан"   подпись перед логотипом.
 *   data-cta="Хочу такой же сайт" текст кнопки (без стрелки).
 *   data-manual                   не ставить полосу в конец <body>, только в места #odkii-badge
 *                                 (или вручную: window.OdkiiBadge.mount(элемент, { theme, text, cta })).
 *
 * Стиль меняется здесь один раз и обновляется на всех сайтах сразу.
 */
(function () {
  'use strict'
  if (window.OdkiiBadge) return

  // Логотип обрезан точно по буквам, в нём нет нижних выносных элементов,
  // поэтому низ картинки совпадает с базовой линией текста.
  var LOGO_WHITE = 'data:image/png;base64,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'
  var LOGO_BLACK = 'data:image/png;base64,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'
  var SITE = 'https://www.odkii-builds.ru/'

  var script = document.currentScript
  var attr = function (name, def) {
    var v = script && script.getAttribute('data-' + name)
    return v == null || v === '' ? def : v
  }

  function luminance(color) {
    var m = String(color).match(/rgba?\(([^)]+)\)/)
    if (!m) return null
    var p = m[1].split(',').map(function (x) { return parseFloat(x) })
    if (p.length === 4 && p[3] === 0) return null
    return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255
  }

  function pageIsDark(host) {
    for (var el = host; el && el.nodeType === 1; el = el.parentElement) {
      var l = luminance(getComputedStyle(el).backgroundColor)
      if (l != null) return l < 0.5
    }
    var h = luminance(getComputedStyle(document.documentElement).backgroundColor)
    if (h != null) return h < 0.5
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  }

  function mount(target, o) {
    o = o || {}
    var opt = function (name, def) { return o[name] != null && o[name] !== '' ? o[name] : attr(name, def) }
    if (!target) return
    if (target.querySelector(':scope > [data-odkii-badge]')) return
    var host = document.createElement('div')
    host.setAttribute('data-odkii-badge', '')
    target.appendChild(host)

    var theme = opt('theme', 'auto')
    var dark = theme === 'dark' || (theme === 'auto' && pageIsDark(host))
    var label = opt('text', 'Сайт разработан')
    var cta = opt('cta', 'Хочу такой же сайт')
    var url = SITE + '?utm_source=badge&utm_medium=referral&utm_campaign=' +
      encodeURIComponent(location.hostname.replace(/^www\./, ''))

    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host
    root.innerHTML =
      '<style>' +
      ':host{all:initial;display:block;margin-top:16px}' +
      'a{display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:12px 16px;' +
      'box-sizing:border-box;width:100%;padding:16px 20px;border-top:1px solid var(--line);' +
      'color:var(--fg);text-decoration:none;text-align:center;' +
      'font:500 13px/16px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}' +
      '.l{white-space:nowrap;opacity:.72;transition:opacity .2s ease}' +
      '.l img{display:inline;height:14px;width:auto;margin-left:8px;vertical-align:baseline}' +
      '.btn{white-space:nowrap;font-weight:600;padding:9px 16px;border-radius:999px;' +
      'border:1px solid var(--line2);transition:border-color .2s ease,background-color .2s ease}' +
      'a:hover .l,a:focus-visible .l{opacity:1}' +
      'a:hover .btn,a:focus-visible .btn{border-color:var(--fg);background:var(--hover)}' +
      'a:focus-visible{outline:2px solid var(--line2);outline-offset:-2px}' +
      '.light{--fg:#1c1b1f;--line:rgba(0,0,0,.12);--line2:rgba(0,0,0,.3);--hover:rgba(0,0,0,.04)}' +
      '.dark{--fg:#f3f1f7;--line:rgba(255,255,255,.14);--line2:rgba(255,255,255,.35);--hover:rgba(255,255,255,.06)}' +
      '</style>' +
      '<a class="' + (dark ? 'dark' : 'light') + '" href="' + url + '" target="_blank" rel="noopener">' +
      '<span class="l"><span class="t"></span><img alt="odkii builds" width="97" height="14"></span>' +
      '<span class="btn"><span class="c"></span> →</span></a>'

    root.querySelector('.t').textContent = label
    root.querySelector('.c').textContent = cta
    root.querySelector('img').src = dark ? LOGO_WHITE : LOGO_BLACK
  }

  window.OdkiiBadge = { mount: mount }

  var selector = attr('target', '#odkii-badge')
  var manual = script && script.hasAttribute('data-manual')
  var placed = false
  function scan() {
    var slots = document.querySelectorAll(selector)
    for (var i = 0; i < slots.length; i++) { mount(slots[i]); placed = true }
  }
  function start() {
    scan()
    // Места для полосы в SPA появляются после отрисовки и при смене экранов.
    var queued = false
    new MutationObserver(function () {
      if (queued) return
      queued = true
      requestAnimationFrame(function () { queued = false; scan() })
    }).observe(document.body, { childList: true, subtree: true })
    if (!manual) {
      var fallback = function () { if (!placed && !document.querySelector(selector)) { mount(document.body); placed = true } }
      if (document.readyState === 'complete') setTimeout(fallback, 1500)
      else window.addEventListener('load', function () { setTimeout(fallback, 1500) })
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
})()
