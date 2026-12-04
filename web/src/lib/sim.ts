/** 買いシミュレーションの計算・入力のチェック・状態・集計(基本設計書 §5.10・§5.11・§6.11、詳細設計書 §14.7)。
 *  入力のチェックはクラウド版(cloud/lib/sim.js)と同じ決まり。ここでは画面の中ですぐ出すために使い、
 *  営業日の数など、カレンダーが要るものはクラウド版だけが確かめる。 */

import type { SimOrder } from './api';

export const LIMITS = { noteMax: 500, holdMin: 1, holdMax: 60, unit: 100, maxShares: 10_000_000, rrGoal: 3 };

/** 入力の途中の値(空欄は null)。 */
export type SimDraft = {
  entry: number | null;
  stop: number | null;
  target: number | null;
  order_start: string;
  order_end: string;
  hold_days: number | null;
  shares: number | null;
  basis_note: string;
  reason_note: string;
};

/** "3,290" や全角の数字も受け付ける。空や数でなければ null。 */
export function parseNumber(text: string): number | null {
  const cleaned = text.normalize('NFKC').replace(/[,\s円株]/g, '');
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

const ok = (v: number | null): v is number => v != null && Number.isFinite(v) && v > 0;

/** 小数1桁に四捨五入(R:R の表示。§6.11)。 */
export const round1 = (value: number) => Math.round(value * 10) / 10;

export type SimCalc = {
  rr: number | null; // (目標 − 指値)÷(指値 − 損切り)
  risk: number | null; // (指値 − 損切り)÷ 指値
  reward: number | null; // (目標 − 指値)÷ 指値
  loss: number | null; // (指値 − 損切り)× 株数
  fromClose: number | null; // 指値 ÷ 終値 − 1
  stopFromEntry: number | null; // 損切り ÷ 指値 − 1
  targetFromEntry: number | null; // 目標 ÷ 指値 − 1
};

export function calc(d: Pick<SimDraft, 'entry' | 'stop' | 'target' | 'shares'>, close: number | null): SimCalc {
  const { entry, stop, target, shares } = d;
  const valid = ok(entry);
  const perShare = valid && ok(stop) && stop < entry ? entry - stop : null;
  const gain = valid && ok(target) && target > entry ? target - entry : null;
  return {
    rr: perShare && gain ? gain / perShare : null,
    risk: perShare ? perShare / entry! : null,
    reward: gain ? gain / entry! : null,
    loss: perShare && ok(shares) ? perShare * shares : null,
    fromClose: valid && ok(close) ? entry / close - 1 : null,
    stopFromEntry: valid && ok(stop) ? stop / entry - 1 : null,
    targetFromEntry: valid && ok(target) ? target / entry - 1 : null
  };
}

/** 欄ごとの誤り。minStart は記録するときの開始日の下限(直すときは null。クラウド版で確かめる)。 */
export function validate(d: SimDraft, minStart: string | null): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!ok(d.entry)) fields.entry = '0 より大きい数を入れてください';
  if (!ok(d.stop)) fields.stop = '0 より大きい数を入れてください';
  else if (ok(d.entry) && d.stop >= d.entry) fields.stop = '指値より小さくしてください';
  if (!ok(d.target)) fields.target = '0 より大きい数を入れてください';
  else if (ok(d.entry) && d.target <= d.entry) fields.target = '指値より大きくしてください';
  if (d.shares == null || !Number.isInteger(d.shares) || d.shares < LIMITS.unit || d.shares % LIMITS.unit !== 0 || d.shares > LIMITS.maxShares) {
    fields.shares = '100株単位で入れてください';
  }
  if (d.hold_days == null || !Number.isInteger(d.hold_days) || d.hold_days < LIMITS.holdMin || d.hold_days > LIMITS.holdMax) {
    fields.hold_days = `${LIMITS.holdMin}〜${LIMITS.holdMax} の営業日で入れてください`;
  }
  if (!d.order_start) fields.order_start = '日付を入れてください';
  else if (minStart && d.order_start < minStart) fields.order_start = '記録した時点より前にはできません';
  if (!d.order_end) fields.order_end = '日付を入れてください';
  else if (d.order_start && d.order_end < d.order_start) fields.order_end = '開始日より後にしてください';
  for (const key of ['basis_note', 'reason_note'] as const) {
    if ([...d[key].trim()].length > LIMITS.noteMax) fields[key] = `${LIMITS.noteMax}字までにしてください`;
  }
  return fields;
}

// ---- 状態(§5.10 (3)・詳細設計書 §14.7)----

export type SimState = 'ordering' | 'holding' | 'win' | 'lose' | 'unfilled' | 'unknown' | 'canceled' | 'pending';

export const STATE_LABEL: Record<SimState, string> = {
  ordering: '注文中',
  holding: '保有中',
  win: '勝ち',
  lose: '負け',
  unfilled: '未約定',
  unknown: '判定できない',
  canceled: '取り消し',
  pending: '判定待ち'
};

/** 取り消し → 取り消し。結果がまだ無い → 注文中。直したあとまだ判定していない → 判定待ち。 */
export function stateOf(order: SimOrder): SimState {
  if (order.canceled_at) return 'canceled';
  if (!order.result) return 'ordering';
  if (order.result.order_version !== order.version) return 'pending';
  return order.result.status;
}

export type SimFilter = 'all' | 'ordering' | 'holding' | 'settled' | 'unfilled' | 'canceled';

export const FILTERS: { value: SimFilter; label: string }[] = [
  { value: 'all', label: 'すべて' },
  { value: 'ordering', label: '注文中' },
  { value: 'holding', label: '保有中' },
  { value: 'settled', label: '決済済み' },
  { value: 'unfilled', label: '未約定' },
  { value: 'canceled', label: '取り消し' }
];

export function matches(order: SimOrder, f: SimFilter): boolean {
  const s = stateOf(order);
  if (f === 'all') return true;
  if (f === 'settled') return s === 'win' || s === 'lose';
  if (f === 'ordering') return s === 'ordering' || s === 'pending';
  return s === f;
}

// ---- 集計(§5.10 (2))----

export type SimSummary = {
  active: number; // 取り消しを除いた件数
  canceled: number;
  decided: number; // 約定したかが決まった数(未約定・保有中・勝ち・負け)
  filled: number; // そのうち約定した数
  win: number;
  lose: number;
  reasons: { target: number; stop: number; time: number };
  meanRet: number | null; // 決済した注文の平均リターン
  settled: number;
  ordering: number; // 注文中(判定待ちを含む)
  holding: number;
};

/** 件数を数えるだけ。点数や順位は作らない(R1・R2・R5)。取り消しと判定できないものは数えない。 */
export function summarize(orders: SimOrder[]): SimSummary {
  const out: SimSummary = {
    active: 0, canceled: 0, decided: 0, filled: 0, win: 0, lose: 0,
    reasons: { target: 0, stop: 0, time: 0 }, meanRet: null, settled: 0, ordering: 0, holding: 0
  };
  let sum = 0;
  for (const order of orders) {
    const s = stateOf(order);
    if (s === 'canceled') {
      out.canceled++;
      continue;
    }
    out.active++;
    if (s === 'ordering' || s === 'pending') out.ordering++;
    if (s === 'holding') out.holding++;
    if (s === 'unfilled' || s === 'holding' || s === 'win' || s === 'lose') out.decided++;
    if (s === 'holding' || s === 'win' || s === 'lose') out.filled++;
    if (s === 'win' || s === 'lose') {
      out[s]++;
      out.settled++;
      const reason = order.result?.reason;
      if (reason) out.reasons[reason]++;
      sum += order.result?.ret ?? 0;
    }
  }
  out.meanRet = out.settled ? sum / out.settled : null;
  return out;
}

/** 取り消していない記録がある銘柄(判定表の「記録あり」)。 */
export function recordedCodes(orders: SimOrder[]): Set<string> {
  return new Set(orders.filter((o) => !o.canceled_at).map((o) => o.code));
}

/** 履歴の「直した」の中身: 「損切り 3,900 → 3,920」。 */
export const FIELD_LABEL: Record<string, string> = {
  entry: '指値',
  stop: '損切り',
  target: '目標',
  order_start: '開始日',
  order_end: '終了日',
  hold_days: '最長の保有',
  shares: '株数',
  basis_note: '値段の根拠',
  reason_note: '選んだ理由'
};
