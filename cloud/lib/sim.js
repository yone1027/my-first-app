/**
 * 買いシミュレーションの記録(詳細設計書 §14.3・§14.5)。
 *
 * D1(binding SIM_DB)に読み書きするのはここだけ。Mac のポータルと土曜のバッチも、ここを呼ぶ。
 * 入力のチェック・記録した時点の判定(snapshot)・既定の期間も、ここだけで決める。
 */

import { detailShard, pickDetail } from './portal.js';

export const LIMITS = {
  maxBody: 8192,
  noteMax: 500,
  holdMin: 1,
  holdMax: 60,
  holdDefault: 20,
  unit: 100,
  maxShares: 10_000_000,
  maxPeriod: 10, // 有効期間は開始日から10営業日まで
  openAt: '09:00' // 営業日のこの時刻より前に記録したら、その日から注文できる
};

const PRICE_FIELDS = ['entry', 'stop', 'target'];
// 注文が始まったあとに変わったら「直した」の札を付ける欄(§14.5)
const ORDER_FIELDS = ['entry', 'stop', 'target', 'order_start', 'order_end', 'hold_days'];
const EDITABLE = [...ORDER_FIELDS, 'shares', 'basis_note', 'reason_note'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// ---- 時刻と営業日 ----

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 日本時間の { date: 'YYYY-MM-DD', time: 'HH:MM', iso: 'YYYY-MM-DDTHH:MM:SS+09:00' }。 */
export function jst(now) {
  const text = new Date(now.getTime() + JST_OFFSET_MS).toISOString();
  return { date: text.slice(0, 10), time: text.slice(11, 16), iso: `${text.slice(0, 19)}+09:00` };
}

export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const weekday = (day) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // 月=0 … 日=6

const isDay = (value) => typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/**
 * 営業日の判定。calendar.json(§14.8)の `days` に入っていれば営業日。
 * `known_until` より先は分からないので、平日を営業日とみなす。
 */
export function makeCalendar(data) {
  const days = new Set(data?.days ?? []);
  const knownUntil = data?.known_until ?? '';
  const isBusiness = (day) => (day <= knownUntil ? days.has(day) : weekday(day) < 5);
  const next = (day) => {
    let d = addDays(day, 1);
    for (let i = 0; i < 30 && !isBusiness(d); i++) d = addDays(d, 1);
    return d;
  };
  return { isBusiness, next };
}

/** 開始日の下限: 営業日の 9:00 より前ならその日、そうでなければ次の営業日(基本設計書 §5.11 (5))。 */
export function minStart(now, cal) {
  const t = jst(now);
  if (cal.isBusiness(t.date) && t.time < LIMITS.openAt) return t.date;
  return cal.next(t.date);
}

/** その日を含む週(月〜日)の最後の営業日。 */
function lastOfWeek(day, cal) {
  const sunday = addDays(day, 6 - weekday(day));
  let last = null;
  for (let d = addDays(sunday, -6); d <= sunday; d = addDays(d, 1)) if (cal.isBusiness(d)) last = d;
  return last;
}

/** 終了日の既定: 開始日と同じ週の最後の営業日。開始日がその日なら、次の週の最後の営業日。 */
export function defaultEnd(start, cal) {
  const end = lastOfWeek(start, cal);
  if (end && end > start) return end;
  return lastOfWeek(addDays(start, 7 - weekday(start)), cal) ?? start;
}

/** start〜end(両端を含む)の営業日の数。 */
export function businessDays(start, end, cal) {
  let n = 0;
  for (let d = start; d <= end && n <= 400; d = addDays(d, 1)) if (cal.isBusiness(d)) n++;
  return n;
}

// ---- 入力のチェック(基本設計書 §5.11 (2)。画面の lib/sim.ts と同じ決まり)----

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/** 欄ごとの誤りを返す(誤りが無ければ空)。order は全部の欄がそろった形。 */
export function validate(order, { minStart: lower, cal }) {
  const fields = {};
  for (const key of PRICE_FIELDS) {
    if (!isNumber(order[key]) || order[key] <= 0) fields[key] = '0 より大きい数を入れてください';
  }
  if (!fields.entry && !fields.stop && order.stop >= order.entry) fields.stop = '指値より小さくしてください';
  if (!fields.entry && !fields.target && order.target <= order.entry) fields.target = '指値より大きくしてください';

  if (!Number.isInteger(order.shares) || order.shares < LIMITS.unit || order.shares % LIMITS.unit !== 0 || order.shares > LIMITS.maxShares) {
    fields.shares = '100株単位で入れてください';
  }
  if (!Number.isInteger(order.hold_days) || order.hold_days < LIMITS.holdMin || order.hold_days > LIMITS.holdMax) {
    fields.hold_days = `${LIMITS.holdMin}〜${LIMITS.holdMax} の営業日で入れてください`;
  }

  if (!isDay(order.order_start)) fields.order_start = '日付を入れてください';
  else if (order.order_start < lower) fields.order_start = `${lower} より前にはできません`;
  if (!isDay(order.order_end)) fields.order_end = '日付を入れてください';
  else if (!fields.order_start) {
    if (order.order_end < order.order_start) fields.order_end = '開始日より後にしてください';
    else if (businessDays(order.order_start, order.order_end, cal) > LIMITS.maxPeriod) {
      fields.order_end = `開始日から${LIMITS.maxPeriod}営業日までにしてください`;
    }
  }

  for (const key of ['basis_note', 'reason_note']) {
    if (typeof order[key] !== 'string') fields[key] = '文字で入れてください';
    else if ([...order[key]].length > LIMITS.noteMax) fields[key] = `${LIMITS.noteMax}字までにしてください`;
  }
  return fields;
}

/** 送られた本文から、入力の欄だけを取り出す。メモは前後の空白を除く。 */
function pickFields(body, keys) {
  const out = {};
  for (const key of keys) {
    if (!(key in body)) continue;
    out[key] = typeof body[key] === 'string' && key.endsWith('_note') ? body[key].trim() : body[key];
  }
  return out;
}

// ---- 記録した時点の判定(§14.5)----

/** 判定のもと: 判定と同じ向きのシグナルのうち、日付がいちばん新しいもの(G-21 の「判定のもと」と同じ)。 */
export function basisOf(result, verdict) {
  if (!result || (verdict !== 'buy' && verdict !== 'sell')) return null;
  const parts = 'verdict' in result ? [result] : Object.values(result);
  let best = null;
  for (const part of parts) {
    for (const sig of part?.signals ?? []) {
      if (sig.direction === verdict && (!best || (sig.date ?? '') > (best.date ?? ''))) best = sig;
    }
  }
  return best ? { name: best.name ?? null, date: best.date ?? null } : null;
}

/** 判定表の行と根拠から、記録した時点の判定を作る。行が無ければ null。 */
export function buildSnapshot(verdicts, details, code) {
  const row = (verdicts?.rows ?? []).find((r) => r.code === code);
  if (!row) return null;
  const detail = pickDetail(details, code);
  const methods = {};
  let buyCount = 0;
  for (const m of verdicts.methods ?? []) {
    const [verdict = 'unknown', phase = null] = row.v?.[m.key] ?? [];
    if (verdict === 'buy' || verdict === 'conflict') buyCount++; // 食い違いも買いに数える(基本設計書 §6.9)
    methods[m.key] = { verdict, phase, basis: detail.status === 200 ? basisOf(detail.body.methods?.[m.key], verdict) : null };
  }
  const sector = (verdicts.sectors ?? []).find((s) => s.s33 === row.s33);
  return {
    name: row.name,
    snapshot: {
      close: row.close ?? null,
      market: row.market ?? null,
      s33: row.s33 ?? null,
      sector_name: sector?.name ?? null,
      market_cap_oku: row.market_cap_oku ?? null,
      buy_count: buyCount,
      methods
    }
  };
}

// ---- 呼んだ人(§14.5)----

/**
 * Access の証明の中身から、呼んだ人を決める。
 *   { role: 'user', via: 'cloud' }  本人(ブラウザ。メールアドレスがある)
 *   { role: 'user', via: 'mac' }    Mac のポータルが取り次いだ本人の操作
 *   { role: 'batch', via: 'mac' }   土曜のバッチ
 *   null                            知らない人
 */
export function identify(claims, env, request) {
  if (!claims) return null;
  if (claims.email) return { role: 'user', via: 'cloud' };
  const id = env?.SIM_CLIENT_ID;
  // サービストークンの証明には Client ID が common_name として入る。入っていなければ、Access を通った要求の見出しで見る
  const client = claims.common_name ?? request.headers.get('cf-access-client-id');
  if (!id || client !== id) return null;
  return request.headers.get('x-sim-via') === 'mac' ? { role: 'user', via: 'mac' } : { role: 'batch', via: 'mac' };
}

// ---- D1 ----

const ORDER_COLUMNS = [
  'id', 'code', 'name', 'base_date', 'created_at', 'updated_at', 'canceled_at', 'version',
  'entry', 'stop', 'target', 'order_start', 'order_end', 'hold_days', 'shares',
  'basis_note', 'reason_note', 'edited_after_start', 'snapshot'
];
const RESULT_COLUMNS = [
  'order_id', 'order_version', 'status', 'reason', 'fill_date', 'fill_price', 'exit_date', 'exit_price',
  'ret', 'days_held', 'last_date', 'last_close', 'note'
];

function orderOut(row, results, history) {
  const { snapshot, edited_after_start, ...rest } = row;
  const result = results.get(row.id) ?? null;
  return {
    ...rest,
    edited_after_start: Boolean(edited_after_start),
    snapshot: JSON.parse(snapshot),
    result: result && (({ order_id, ...r }) => r)(result),
    history: (history.get(row.id) ?? []).map(({ order_id, changes, ...h }) => ({ ...h, changes: JSON.parse(changes) }))
  };
}

async function readAll(db) {
  const [orders, history, results, meta] = await db.batch([
    db.prepare('SELECT * FROM sim_orders ORDER BY created_at DESC, id'),
    db.prepare('SELECT * FROM sim_history ORDER BY id'),
    db.prepare('SELECT * FROM sim_results'),
    db.prepare('SELECT * FROM sim_meta')
  ]);
  return { orders: orders.results, history: history.results, results: results.results, meta: meta.results };
}

async function listOrders(db) {
  const all = await readAll(db);
  const results = new Map(all.results.map((r) => [r.order_id, r]));
  const history = new Map();
  for (const h of all.history) {
    if (!history.has(h.order_id)) history.set(h.order_id, []);
    history.get(h.order_id).push(h);
  }
  const meta = Object.fromEntries(all.meta.map((m) => [m.key, m.value]));
  return {
    judged_at: meta.judged_at ?? null,
    judged_as_of: meta.judged_as_of ?? null,
    orders: all.orders.map((o) => orderOut(o, results, history))
  };
}

async function getOrder(db, id) {
  return db.prepare('SELECT * FROM sim_orders WHERE id = ?').bind(id).first();
}

/** 1件を API の形で返す(書き込みのあと)。 */
async function oneOrder(db, id) {
  const row = await getOrder(db, id);
  if (!row) return null;
  const [results, history] = await db.batch([
    db.prepare('SELECT * FROM sim_results WHERE order_id = ?').bind(id),
    db.prepare('SELECT * FROM sim_history WHERE order_id = ? ORDER BY id').bind(id)
  ]);
  return orderOut(row, new Map(results.results.map((r) => [r.order_id, r])), new Map([[id, history.results]]));
}

/** 直す・取り消す・元に戻すの共通部分。version が違えば conflict(§14.5)。 */
async function update(db, id, version, sets, action, changes, via, at) {
  const columns = Object.keys(sets);
  const assign = [...columns.map((c) => `${c} = ?`), 'version = version + 1', 'updated_at = ?'].join(', ');
  const [changed] = await db.batch([
    db.prepare(`UPDATE sim_orders SET ${assign} WHERE id = ? AND version = ?`).bind(...columns.map((c) => sets[c]), at, id, version),
    // UPDATE が当たったときだけ履歴を書く(同じ batch の中なので、片方だけ書かれることはない)
    db
      .prepare('INSERT INTO sim_history (order_id, at, action, changes, via) SELECT ?, ?, ?, ?, ? WHERE changes() = 1')
      .bind(id, at, action, JSON.stringify(changes), via)
  ]);
  return changed.meta.changes === 1;
}

// ---- 要求の受け付け ----

const reply = (status, body) => ({ status, body });
const invalid = (fields) => reply(400, { error: 'invalid', fields });

async function readBody(request, claims) {
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) return { error: reply(415, { error: 'forbidden' }) };
  // ブラウザからの書き込みは、自分のサイトの画面からだけ受け付ける
  if (claims?.email) {
    const origin = request.headers.get('origin');
    if (!origin || origin !== new URL(request.url).origin) return { error: reply(403, { error: 'forbidden' }) };
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > LIMITS.maxBody) return { error: reply(413, { error: 'forbidden' }) };
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
    return { body };
  } catch {
    return { error: reply(400, { error: 'invalid', fields: {} }) };
  }
}

/**
 * /api/sim/<path> を受ける。戻り値は { status, body }。
 * ctx = { request, env, path, claims, now, readJson(key) }
 */
export async function handleSim(ctx) {
  const { request, env, path, now, readJson } = ctx;
  const who = identify(ctx.claims, env, request);
  if (!who) return reply(403, { error: 'forbidden' });
  const db = env.SIM_DB;
  if (!db) return reply(503, { error: 'sim_disabled' });

  const parts = path.split('/').filter(Boolean);
  const method = request.method;
  const at = jst(now).iso;

  // バッチだけが呼べる
  if (parts[0] === 'export' || parts[0] === 'results') {
    if (who.role !== 'batch') return reply(403, { error: 'forbidden' });
    if (parts.length === 1 && parts[0] === 'export' && method === 'GET') return reply(200, await readAll(db));
    if (parts.length === 1 && parts[0] === 'results' && method === 'POST') return writeResults(db, request, ctx.claims);
    return reply(404, { error: 'not_found' });
  }
  if (who.role !== 'user') return reply(403, { error: 'forbidden' });

  const context = async () => {
    const dates = await readJson('weekly/dates.json');
    const latest = dates?.latest ?? dates?.dates?.[0]?.date ?? null;
    const cal = makeCalendar(await readJson('calendar.json'));
    return { latest, cal, lower: minStart(now, cal) };
  };

  if (parts[0] === 'new' && parts.length === 1 && method === 'GET') {
    const code = new URL(request.url).searchParams.get('code') ?? '';
    const { latest, cal, lower } = await context();
    const made = latest ? await snapshotFor(readJson, latest, code) : null;
    if (!made) return reply(404, { error: 'not_in_latest', latest });
    return reply(200, {
      base_date: latest,
      code,
      name: made.name,
      snapshot: made.snapshot,
      defaults: { order_start: lower, order_end: defaultEnd(lower, cal), hold_days: LIMITS.holdDefault },
      min_start: lower
    });
  }

  if (parts[0] !== 'orders') return reply(404, { error: 'not_found' });

  if (parts.length === 1 && method === 'GET') return reply(200, await listOrders(db));

  if (parts.length === 1 && method === 'POST') {
    const { body, error } = await readBody(request, ctx.claims);
    if (error) return error;
    const { latest, cal, lower } = await context();
    if (!latest || body.base_date !== latest) return reply(409, { error: 'not_latest', latest });
    const code = typeof body.code === 'string' ? body.code : '';
    const made = await snapshotFor(readJson, latest, code);
    if (!made) return reply(404, { error: 'not_in_latest', latest });
    const order = { basis_note: '', reason_note: '', ...pickFields(body, EDITABLE) };
    const fields = validate(order, { minStart: lower, cal });
    if (Object.keys(fields).length) return invalid(fields);

    const row = {
      id: crypto.randomUUID(),
      code,
      name: made.name,
      base_date: latest,
      created_at: at,
      updated_at: at,
      canceled_at: null,
      version: 1,
      ...Object.fromEntries(EDITABLE.map((k) => [k, order[k]])),
      edited_after_start: 0,
      snapshot: JSON.stringify(made.snapshot)
    };
    await db.batch([
      db.prepare(`INSERT INTO sim_orders (${ORDER_COLUMNS.join(', ')}) VALUES (${ORDER_COLUMNS.map(() => '?').join(', ')})`).bind(...ORDER_COLUMNS.map((c) => row[c])),
      db.prepare('INSERT INTO sim_history (order_id, at, action, changes, via) VALUES (?, ?, ?, ?, ?)').bind(row.id, at, 'create', JSON.stringify(Object.fromEntries(EDITABLE.map((k) => [k, order[k]]))), who.via)
    ]);
    return reply(201, await oneOrder(db, row.id));
  }

  const id = parts[1];
  if (!id) return reply(404, { error: 'not_found' });
  const action = parts[2] ?? null;
  const isEdit = parts.length === 2 && method === 'PATCH';
  const isFlag = parts.length === 3 && method === 'POST' && (action === 'cancel' || action === 'restore');
  if (!isEdit && !isFlag) return reply(404, { error: 'not_found' });

  const { body, error } = await readBody(request, ctx.claims);
  if (error) return error;
  const current = await getOrder(db, id);
  if (!current) return reply(404, { error: 'not_found' });
  if (body.version !== current.version) return reply(409, { error: 'conflict', order: await oneOrder(db, id) });

  if (isFlag) {
    const cancel = action === 'cancel';
    if (cancel === Boolean(current.canceled_at)) return reply(200, await oneOrder(db, id)); // もうその状態
    const ok = await update(db, id, body.version, { canceled_at: cancel ? at : null }, action, {}, who.via, at);
    if (!ok) return reply(409, { error: 'conflict', order: await oneOrder(db, id) });
    return reply(200, await oneOrder(db, id));
  }

  // 直す
  const { cal, lower } = await context();
  const input = pickFields(body, EDITABLE);
  const merged = { ...Object.fromEntries(EDITABLE.map((k) => [k, current[k]])), ...input };
  const bound = current.order_start < lower ? current.order_start : lower;
  const fields = validate(merged, { minStart: bound, cal });
  if (Object.keys(fields).length) return invalid(fields);

  const changes = {};
  for (const key of EDITABLE) if (merged[key] !== current[key]) changes[key] = [current[key], merged[key]];
  if (Object.keys(changes).length === 0) return reply(200, await oneOrder(db, id));
  const sets = Object.fromEntries(Object.keys(changes).map((k) => [k, merged[k]]));
  const started = jst(now).date >= current.order_start;
  if (started && ORDER_FIELDS.some((k) => k in changes)) sets.edited_after_start = 1;
  const ok = await update(db, id, body.version, sets, 'edit', changes, who.via, at);
  if (!ok) return reply(409, { error: 'conflict', order: await oneOrder(db, id) });
  return reply(200, await oneOrder(db, id));
}

async function snapshotFor(readJson, latest, code) {
  if (!/^[0-9A-Z]{4,5}$/.test(code)) return null;
  const verdicts = await readJson(`weekly/${latest}/verdicts.json`);
  const details = await readJson(`weekly/${latest}/detail/${detailShard(code)}.json`);
  return buildSnapshot(verdicts, details, code);
}

/** 土曜のバッチの結果で sim_results を入れ替える(§14.5)。本文が大きくなるので、ここだけ上限を変える。 */
async function writeResults(db, request) {
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) return reply(415, { error: 'forbidden' });
  let body;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return reply(400, { error: 'invalid', fields: {} });
  }
  if (!Array.isArray(body?.results) || typeof body.judged_at !== 'string' || !isDay(body.as_of)) {
    return reply(400, { error: 'invalid', fields: {} });
  }
  const statements = [db.prepare('DELETE FROM sim_results')];
  for (const r of body.results) {
    statements.push(
      db.prepare(`INSERT INTO sim_results (${RESULT_COLUMNS.join(', ')}) SELECT ${RESULT_COLUMNS.map(() => '?').join(', ')} WHERE EXISTS (SELECT 1 FROM sim_orders WHERE id = ?)`)
        .bind(...RESULT_COLUMNS.map((c) => r[c] ?? null), r.order_id ?? null)
    );
  }
  statements.push(
    db.prepare("INSERT INTO sim_meta (key, value) VALUES ('judged_at', ?), ('judged_as_of', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
      .bind(body.judged_at, body.as_of)
  );
  await db.batch(statements);
  return reply(200, { ok: true, count: body.results.length });
}
