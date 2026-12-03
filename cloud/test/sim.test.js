// 買いシミュレーションの記録(詳細設計書 §14.9)。D1 の代わりに node:sqlite を使う。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import {
  basisOf,
  buildSnapshot,
  businessDays,
  defaultEnd,
  handleSim,
  identify,
  jst,
  makeCalendar,
  minStart,
  validate
} from '../lib/sim.js';

/** D1 の prepare / bind / first / all / run / batch だけをまねる。 */
function fakeD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_sim.sql', import.meta.url), 'utf8'));
  const exec = (sql, args) => {
    const stmt = sqlite.prepare(sql);
    if (/^\s*select/i.test(sql)) return { results: stmt.all(...args), meta: { changes: 0 } };
    const info = stmt.run(...args);
    return { results: [], meta: { changes: Number(info.changes) } };
  };
  const statement = (sql, args = []) => ({
    sql,
    args,
    bind: (...next) => statement(sql, next),
    first: async () => exec(sql, args).results[0] ?? null,
    all: async () => exec(sql, args),
    run: async () => exec(sql, args)
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        const out = statements.map((s) => exec(s.sql, s.args));
        sqlite.exec('COMMIT');
        return out;
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    }
  };
}

// 2026-12 の営業日(12/31 は休み)
const CAL_DATA = {
  known_until: '2027-01-08',
  days: [
    '2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
    '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11',
    '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18',
    '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25',
    '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'
  ]
};
const cal = makeCalendar(CAL_DATA);
const at = (text) => new Date(text); // '2026-12-03T08:59:00+09:00' など

const METHODS = ['granville', 'earnings-breakout', 'flag-pennant', 'bollinger-bands', 'macd'].map((key) => ({ key, label: key }));
const VERDICTS = {
  date: '2026-11-27',
  methods: METHODS,
  sectors: [{ s33: '3700', name: '輸送用機器' }],
  rows: [
    {
      code: '7203', name: 'トヨタ自動車', market: 'prime', s33: '3700', market_cap_oku: 493894, close: 3384,
      v: { granville: ['buy', '買い③'], 'earnings-breakout': ['unknown', null], 'flag-pennant': ['conflict', null], 'bollinger-bands': ['buy', 'レンジ'], macd: ['neutral', null] }
    }
  ]
};
const DETAIL = {
  '7203': {
    code: '7203',
    methods: {
      granville: {
        verdict: 'buy',
        signals: [
          { name: '買い③', direction: 'buy', date: '2026-11-06' },
          { name: '売り②', direction: 'sell', date: '2026-11-20' },
          { name: '買い③', direction: 'buy', date: '2026-09-11' }
        ]
      },
      'flag-pennant': { 'flag-pattern': { verdict: 'buy', signals: [{ name: 'フラッグ', direction: 'buy', date: '2026-11-25' }] } },
      'bollinger-bands': { verdict: 'buy', signals: [{ name: '押し目', direction: 'buy', date: '2026-11-24' }] }
    }
  }
};
const FILES = {
  'weekly/dates.json': { latest: '2026-11-27', dates: [{ date: '2026-11-27' }] },
  'calendar.json': CAL_DATA,
  'weekly/2026-11-27/verdicts.json': VERDICTS,
  'weekly/2026-11-27/detail/72.json': DETAIL
};

const ENV_BASE = { SIM_CLIENT_ID: 'abc.access' };
const ORIGIN = 'https://stockportal-3i5.pages.dev';
const USER = { email: 'me@example.com' };
const MAC = { common_name: 'abc.access' };

function request(method, path, { body, origin = ORIGIN, via, type = 'application/json' } = {}) {
  const headers = new Headers();
  if (body !== undefined) headers.set('content-type', type);
  if (origin) headers.set('origin', origin);
  if (via) headers.set('x-sim-via', via);
  return new Request(`${ORIGIN}/api/sim/${path}`, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
}

function app(now = at('2026-11-29T10:00:00+09:00')) {
  const db = fakeD1();
  const env = { ...ENV_BASE, SIM_DB: db };
  const call = (method, path, opts = {}) =>
    handleSim({
      request: request(method, path, opts),
      env,
      path,
      claims: opts.claims ?? USER,
      now: opts.now ?? now,
      readJson: async (key) => FILES[key] ?? null
    });
  return { db, call };
}

const ORDER = {
  code: '7203', base_date: '2026-11-27', entry: 3290, stop: 3180, target: 3620,
  order_start: '2026-11-30', order_end: '2026-12-04', hold_days: 20, shares: 300,
  basis_note: ' 指値は +1σ ', reason_note: ''
};

// ---- 営業日 ----

test('開始日の下限は、営業日の 9:00 より前ならその日、そうでなければ次の営業日', () => {
  assert.equal(minStart(at('2026-12-03T08:59:00+09:00'), cal), '2026-12-03');
  assert.equal(minStart(at('2026-12-03T09:00:00+09:00'), cal), '2026-12-04');
  assert.equal(minStart(at('2026-12-04T20:00:00+09:00'), cal), '2026-12-07'); // 金曜の夜 → 月曜
  assert.equal(minStart(at('2026-12-06T08:00:00+09:00'), cal), '2026-12-07'); // 日曜
  assert.equal(minStart(at('2026-12-30T10:00:00+09:00'), cal), '2027-01-04'); // 年末年始
});

test('終了日の既定は、その週の最後の営業日。開始日がその日なら次の週', () => {
  assert.equal(defaultEnd('2026-12-01', cal), '2026-12-04');
  assert.equal(defaultEnd('2026-12-04', cal), '2026-12-11');
  assert.equal(defaultEnd('2026-12-28', cal), '2026-12-30'); // 12/31 は休み
  assert.equal(defaultEnd('2026-12-30', cal), '2027-01-08');
});

test('カレンダーの先は平日を営業日とみなす', () => {
  assert.equal(makeCalendar(CAL_DATA).isBusiness('2027-02-01'), true);
  assert.equal(makeCalendar(CAL_DATA).isBusiness('2027-02-06'), false);
  assert.equal(businessDays('2026-12-28', '2027-01-08', cal), 8);
});

test('日本時間の時刻', () => {
  assert.deepEqual(jst(new Date('2026-12-02T15:30:00Z')), { date: '2026-12-03', time: '00:30', iso: '2026-12-03T00:30:00+09:00' });
});

// ---- 入力のチェック ----

test('入力のチェック', () => {
  const ok = { ...ORDER, basis_note: '', reason_note: '' };
  const v = (o) => validate({ ...ok, ...o }, { minStart: '2026-11-30', cal });
  assert.deepEqual(v({}), {});
  assert.ok(v({ stop: 3290 }).stop);
  assert.ok(v({ target: 3290 }).target);
  assert.ok(v({ entry: 0 }).entry);
  assert.ok(v({ entry: '3290' }).entry);
  assert.ok(v({ shares: 150 }).shares);
  assert.ok(v({ shares: 0 }).shares);
  assert.ok(v({ hold_days: 0 }).hold_days);
  assert.ok(v({ hold_days: 61 }).hold_days);
  assert.ok(v({ order_start: '2026-11-27' }).order_start);
  assert.ok(v({ order_end: '2026-11-29' }).order_end);
  assert.ok(v({ order_end: '2026-12-14' }).order_end); // 11営業日
  assert.deepEqual(v({ order_end: '2026-12-11' }), {}); // 10営業日
  assert.ok(v({ order_start: '2026-02-30' }).order_start);
  assert.ok(v({ basis_note: 'あ'.repeat(501) }).basis_note);
});

// ---- 記録した時点の判定 ----

test('判定のもとは、判定と同じ向きのいちばん新しいシグナル。買い・売り以外は null', () => {
  assert.deepEqual(basisOf(DETAIL['7203'].methods.granville, 'buy'), { name: '買い③', date: '2026-11-06' });
  assert.deepEqual(basisOf(DETAIL['7203'].methods.granville, 'sell'), { name: '売り②', date: '2026-11-20' });
  assert.equal(basisOf(DETAIL['7203'].methods.granville, 'conflict'), null);
  assert.deepEqual(basisOf(DETAIL['7203'].methods['flag-pennant'], 'buy'), { name: 'フラッグ', date: '2026-11-25' });
});

test('snapshot は判定表の行から作る。食い違いも買いに数える', () => {
  const made = buildSnapshot(VERDICTS, DETAIL, '7203');
  assert.equal(made.name, 'トヨタ自動車');
  assert.equal(made.snapshot.close, 3384);
  assert.equal(made.snapshot.sector_name, '輸送用機器');
  assert.equal(made.snapshot.buy_count, 3);
  assert.deepEqual(made.snapshot.methods.granville, { verdict: 'buy', phase: '買い③', basis: { name: '買い③', date: '2026-11-06' } });
  assert.equal(made.snapshot.methods['flag-pennant'].basis, null);
  assert.equal(buildSnapshot(VERDICTS, DETAIL, '9999'), null);
});

// ---- 呼んだ人 ----

test('呼んだ人の見分け方', () => {
  const req = (via, client) => {
    const h = new Headers();
    if (via) h.set('x-sim-via', via);
    if (client) h.set('cf-access-client-id', client);
    return new Request(ORIGIN, { headers: h });
  };
  assert.deepEqual(identify(USER, ENV_BASE, req()), { role: 'user', via: 'cloud' });
  assert.deepEqual(identify(MAC, ENV_BASE, req('mac')), { role: 'user', via: 'mac' });
  assert.deepEqual(identify(MAC, ENV_BASE, req()), { role: 'batch', via: 'mac' });
  assert.equal(identify({ common_name: 'other.access' }, ENV_BASE, req('mac')), null);
  assert.equal(identify(MAC, {}, req()), null);
  assert.deepEqual(identify({}, ENV_BASE, req(null, 'abc.access')), { role: 'batch', via: 'mac' }); // common_name が無いとき
  assert.equal(identify(null, ENV_BASE, req()), null);
});

// ---- API ----

test('記録 → 一覧 → 直す → 取り消す → 元に戻す', async () => {
  const { call } = app();
  const created = await call('POST', 'orders', { body: ORDER });
  assert.equal(created.status, 201);
  const order = created.body;
  assert.equal(order.name, 'トヨタ自動車');
  assert.equal(order.version, 1);
  assert.equal(order.basis_note, '指値は +1σ');
  assert.equal(order.snapshot.buy_count, 3);
  assert.equal(order.created_at, '2026-11-29T10:00:00+09:00');
  assert.equal(order.history[0].action, 'create');
  assert.equal(order.history[0].via, 'cloud');

  const list = await call('GET', 'orders');
  assert.equal(list.body.orders.length, 1);
  assert.equal(list.body.judged_at, null);

  // 始まる前に直す → 札は付かない
  const edited = await call('PATCH', `orders/${order.id}`, { body: { version: 1, stop: 3200 } });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.version, 2);
  assert.equal(edited.body.stop, 3200);
  assert.equal(edited.body.edited_after_start, false);
  assert.deepEqual(edited.body.history[1].changes, { stop: [3180, 3200] });

  // 古い version → 食い違い。履歴は増えない
  const stale = await call('PATCH', `orders/${order.id}`, { body: { version: 1, stop: 3100 } });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error, 'conflict');
  assert.equal(stale.body.order.history.length, 2);

  const canceled = await call('POST', `orders/${order.id}/cancel`, { body: { version: 2 } });
  assert.equal(canceled.status, 200);
  assert.equal(canceled.body.canceled_at, '2026-11-29T10:00:00+09:00');
  const restored = await call('POST', `orders/${order.id}/restore`, { body: { version: 3 } });
  assert.equal(restored.body.canceled_at, null);
  assert.deepEqual(restored.body.history.map((h) => h.action), ['create', 'edit', 'cancel', 'restore']);
});

test('注文が始まったあとに値段を直すと「直した」の札が付く', async () => {
  const { call } = app();
  const { body: order } = await call('POST', 'orders', { body: ORDER });
  const later = at('2026-12-01T20:00:00+09:00');
  const memo = await call('PATCH', `orders/${order.id}`, { body: { version: 1, reason_note: 'メモ' }, now: later });
  assert.equal(memo.body.edited_after_start, false); // メモだけなら付かない
  const price = await call('PATCH', `orders/${order.id}`, { body: { version: 2, target: 3700 }, now: later });
  assert.equal(price.status, 200);
  assert.equal(price.body.edited_after_start, true);
});

test('記録できないとき', async () => {
  const { call } = app();
  assert.equal((await call('POST', 'orders', { body: { ...ORDER, base_date: '2026-11-20' } })).body.error, 'not_latest');
  assert.equal((await call('POST', 'orders', { body: { ...ORDER, code: '9999' } })).body.error, 'not_in_latest');
  const bad = await call('POST', 'orders', { body: { ...ORDER, stop: 3300 } });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.fields.stop);
  assert.equal((await call('POST', 'orders', { body: ORDER, origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('POST', 'orders', { body: ORDER, origin: null })).status, 403);
  assert.equal((await call('POST', 'orders', { body: ORDER, type: 'text/plain' })).status, 415);
  assert.equal((await call('POST', 'orders', { body: { ...ORDER, basis_note: 'x'.repeat(9000) } })).status, 413);
  assert.equal((await call('POST', 'orders', { body: '[1]' })).status, 400);
  assert.equal((await call('PATCH', 'orders/nope', { body: { version: 1 } })).status, 404);
  // Mac の取り次ぎは Origin を見ない(Mac の側で確かめる)
  assert.equal((await call('POST', 'orders', { body: ORDER, origin: null, claims: MAC, via: 'mac' })).status, 201);
});

test('バッチだけが export と results を呼べる', async () => {
  const { call } = app();
  const { body: order } = await call('POST', 'orders', { body: ORDER });
  assert.equal((await call('GET', 'export')).status, 403);
  assert.equal((await call('GET', 'export', { claims: MAC, via: 'mac' })).status, 403);
  assert.equal((await call('GET', 'orders', { claims: MAC })).status, 403); // バッチは本人の操作を呼べない

  const exported = await call('GET', 'export', { claims: MAC });
  assert.equal(exported.status, 200);
  assert.equal(exported.body.orders.length, 1);
  assert.equal(exported.body.history.length, 1);

  const results = {
    judged_at: '2026-12-05T06:10:00+09:00',
    as_of: '2026-12-04',
    results: [
      { order_id: order.id, order_version: 1, status: 'holding', fill_date: '2026-12-01', fill_price: 3290, ret: 0.02, days_held: 3, last_date: '2026-12-04', last_close: 3356 },
      { order_id: 'gone', order_version: 1, status: 'unfilled' } // 無い記録は入れない
    ]
  };
  assert.equal((await call('POST', 'results', { body: results, claims: MAC })).status, 200);
  const list = await call('GET', 'orders');
  assert.equal(list.body.judged_at, '2026-12-05T06:10:00+09:00');
  assert.equal(list.body.judged_as_of, '2026-12-04');
  assert.equal(list.body.orders[0].result.status, 'holding');
  assert.equal(list.body.orders[0].result.order_version, 1);

  // 入れ替え: 2回目で前の結果は消える
  assert.equal((await call('POST', 'results', { body: { ...results, results: [] }, claims: MAC })).status, 200);
  assert.equal((await call('GET', 'orders')).body.orders[0].result, null);
});

test('D1 が無ければ sim_disabled、知らない人は 403', async () => {
  const r = await handleSim({ request: request('GET', 'orders'), env: { ...ENV_BASE }, path: 'orders', claims: USER, now: new Date(), readJson: async () => null });
  assert.equal(r.status, 503);
  const f = await handleSim({ request: request('GET', 'orders'), env: { SIM_DB: fakeD1() }, path: 'orders', claims: { common_name: 'x' }, now: new Date(), readJson: async () => null });
  assert.equal(f.status, 403);
});

test('新しい記録の既定と snapshot', async () => {
  const r = await handleSim({
    request: new Request(`${ORIGIN}/api/sim/new?code=7203`),
    env: { ...ENV_BASE, SIM_DB: fakeD1() },
    path: 'new',
    claims: USER,
    now: at('2026-12-03T08:30:00+09:00'),
    readJson: async (key) => FILES[key] ?? null
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.base_date, '2026-11-27');
  assert.deepEqual(r.body.defaults, { order_start: '2026-12-03', order_end: '2026-12-04', hold_days: 20 });
  assert.equal(r.body.min_start, '2026-12-03');
  assert.equal(r.body.snapshot.close, 3384);
});
