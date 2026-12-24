'use strict';
/* Подарок на клиенте: код из ссылки переживает вход и другую вкладку; продажа выключена в проде. */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const read = (f) => fs.readFileSync(__dirname + '/../app/js/' + f, 'utf8');
const CODE = 'GIFT-K7MP-3XRA-9TWD';
const mem = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
function cloud(store, tab, search = '') {
  const window = {};
  vm.runInNewContext(read('cloud.js'), { window, location: { search, hash: '' }, Date, URLSearchParams, localStorage: mem(store), sessionStorage: mem(tab), fetch: async () => ({ ok: true, json: async () => ({ ok: true }) }) });
  return window.Cloud;
}
test('код подарка ждёт входа: в той же вкладке, после перезагрузки и в новой вкладке', () => {
  const store = new Map(), tab = new Map();
  let c = cloud(store, tab, '?gift=' + CODE + '&src=gift'); assert.equal(c.giftCode(), CODE);
  c.giftWant(CODE);
  c = cloud(store, tab); assert.equal(c.takeDestination(), 'gift'); assert.equal(c.giftCode(), CODE); assert.equal(c.takeDestination(), '');
  c.giftClear(); assert.equal(c.giftCode(), '');
  c = cloud(store, new Map(), '?gift=' + CODE); c.giftWant(CODE);
  c = cloud(store, new Map()); assert.equal(c.takeDestination(), 'gift'); assert.equal(c.giftCode(), CODE);
  assert.equal(cloud(store, new Map()).takeDestination(), '');
});
function gift(preview, offer) {
  const ctx = { document: { createElement: () => ({}), head: { appendChild() {} } } }; ctx.window = ctx;
  ctx.Paid = { preview, enabled: true, giftApi: () => ({ real: () => !!offer, offer: () => offer, planOf: (k) => ({ prem: { price: 349, base: 499 }, prem3: { price: 699, base: 999 } }[k]) }) };
  vm.runInNewContext(read('gift.js'), ctx); return ctx.Gift;
}
test('прод: продажа видна, пока сервер отдаёт цены подарков; ссылка ведёт на сайт', () => {
  assert.equal(gift(false, {}).on(), false); assert.equal(gift(false, {}).paywallRow(), ''); assert.equal(gift(false, { gifts: [] }).on(), true);
  assert.equal(gift(false).norm('gift k7mp 3xra—9twd'), CODE); assert.equal(gift(false).norm('GIFT2026'), '');
});
test('имена: не длиннее 20 знаков, без переносов; текст другу со ссылкой и кодом', () => {
  const G = gift(true); assert.equal(G.clean('  Аня\n\u202eБ  '), 'Аня Б'); assert.equal([...G.clean('🎁'.repeat(30))].length, 20);
  const t = gift(false).textOf({ months: 3, code: CODE }, { to: 'Маша' });
  assert.equal(t, 'Маша, дарю тебе 3 месяца Premium в IELTS Teacher 🎁\nОткрой ссылку, войди или зарегистрируйся, и Premium включится:\nhttps://ielts.odkii-builds.ru/?gift=' + CODE + '\nЕсли ссылка не откроется, код: ' + CODE + ' (Настройки → Ввести код подарка)');
});
test('ссылка на покупку без входа: назначение видно и не тратится, цены до и после скидки', () => {
  const c = cloud(new Map(), new Map(), '?go=gifts&src=st_2412'); assert.equal(c.destination(), 'gifts'); assert.equal(c.destination(), 'gifts'); assert.equal(c.takeDestination(), 'gifts'); assert.equal(c.destination(), '');
  const G = gift(false, {}), at = (d) => [...G._listed(Date.parse(d)).map((x) => x.price)];
  assert.deepEqual(at('2027-01-07T20:58:00Z'), [349, 699, 1389]); assert.deepEqual(at('2027-01-07T21:00:00Z'), [499, 999, 1989]);
});
