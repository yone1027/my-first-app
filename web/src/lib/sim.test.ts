import { describe, expect, it } from 'vitest';
import type { SimOrder, SimResult } from './api';
import { calc, matches, parseNumber, recordedCodes, round1, stateOf, summarize, validate, type SimDraft } from './sim';

const DRAFT: SimDraft = {
  entry: 3290, stop: 3180, target: 3620, order_start: '2026-11-30', order_end: '2026-12-04',
  hold_days: 20, shares: 300, basis_note: '', reason_note: ''
};

function order(over: Partial<SimOrder> = {}, result: Partial<SimResult> | null = null): SimOrder {
  return {
    id: 'o', code: '7203', name: 'トヨタ自動車', base_date: '2026-11-27', created_at: '', updated_at: '',
    canceled_at: null, version: 1, edited_after_start: false,
    snapshot: { close: 3384, market: 'prime', s33: '3700', sector_name: null, market_cap_oku: null, buy_count: 3, methods: {} },
    history: [], ...DRAFT, entry: 3290, stop: 3180, target: 3620, hold_days: 20, shares: 300,
    result: result && {
      order_version: 1, status: 'ordering', reason: null, fill_date: null, fill_price: null, exit_date: null,
      exit_price: null, ret: null, days_held: null, last_date: null, last_close: null, note: null, ...result
    },
    ...over
  };
}

describe('計算(基本設計書 §6.11)', () => {
  it('R:R・リスク・リワード・損失の見込み・終値からの差', () => {
    const c = calc(DRAFT, 3384);
    expect(round1(c.rr!)).toBe(3.0);
    expect(c.risk).toBeCloseTo(110 / 3290);
    expect(c.reward).toBeCloseTo(330 / 3290);
    expect(c.loss).toBe(33000);
    expect(c.fromClose).toBeCloseTo(3290 / 3384 - 1);
    expect(c.stopFromEntry).toBeCloseTo(3180 / 3290 - 1);
  });
  it('R:R は小数1桁に四捨五入', () => {
    expect(round1(2.95)).toBe(3);
    expect(round1(230 / 110)).toBe(2.1);
  });
  it('値段の順が違えば計算しない', () => {
    const c = calc({ ...DRAFT, stop: 3300 }, null);
    expect(c.rr).toBeNull();
    expect(c.loss).toBeNull();
    expect(c.fromClose).toBeNull();
  });
  it('数の読み取り', () => {
    expect(parseNumber('3,290')).toBe(3290);
    expect(parseNumber('３２９０')).toBe(3290);
    expect(parseNumber(' ')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
  });
});

describe('入力のチェック(基本設計書 §5.11 (2))', () => {
  const v = (o: Partial<SimDraft>, min: string | null = '2026-11-30') => validate({ ...DRAFT, ...o }, min);
  it('正しい入力', () => expect(v({})).toEqual({}));
  it('値段の順', () => {
    expect(v({ stop: 3290 }).stop).toBeTruthy();
    expect(v({ target: 3290 }).target).toBeTruthy();
    expect(v({ entry: null }).entry).toBeTruthy();
  });
  it('株数と保有日数', () => {
    expect(v({ shares: 150 }).shares).toBeTruthy();
    expect(v({ shares: null }).shares).toBeTruthy();
    expect(v({ hold_days: 61 }).hold_days).toBeTruthy();
  });
  it('期間', () => {
    expect(v({ order_start: '2026-11-27' }).order_start).toBeTruthy();
    expect(v({ order_start: '2026-11-27' }, null)).toEqual({}); // 直すときはクラウド版で確かめる
    expect(v({ order_end: '2026-11-29' }).order_end).toBeTruthy();
  });
  it('メモは500字まで', () => expect(v({ basis_note: 'あ'.repeat(501) }).basis_note).toBeTruthy());
});

describe('状態と集計(基本設計書 §5.10)', () => {
  it('状態の決め方', () => {
    expect(stateOf(order())).toBe('ordering');
    expect(stateOf(order({ canceled_at: 'x' }, { status: 'win' }))).toBe('canceled');
    expect(stateOf(order({ version: 2 }, { status: 'win' }))).toBe('pending');
    expect(stateOf(order({}, { status: 'holding' }))).toBe('holding');
  });
  it('絞り込み', () => {
    expect(matches(order({}, { status: 'win' }), 'settled')).toBe(true);
    expect(matches(order({ version: 2 }, { status: 'win' }), 'ordering')).toBe(true);
    expect(matches(order({ canceled_at: 'x' }), 'all')).toBe(true);
  });
  it('取り消しと判定できないものは数えない', () => {
    const s = summarize([
      order({}, { status: 'win', reason: 'target', ret: 0.098 }),
      order({}, { status: 'lose', reason: 'stop', ret: -0.032 }),
      order({}, { status: 'holding', ret: 0.02 }),
      order({}, { status: 'unfilled' }),
      order(),
      order({ canceled_at: 'x' }, { status: 'win', ret: 0.5 }),
      order({}, { status: 'unknown' })
    ]);
    expect(s.active).toBe(6);
    expect(s.canceled).toBe(1);
    expect(s.decided).toBe(4);
    expect(s.filled).toBe(3);
    expect([s.win, s.lose, s.settled]).toEqual([1, 1, 2]);
    expect(s.reasons).toEqual({ target: 1, stop: 1, time: 0 });
    expect(s.meanRet).toBeCloseTo(0.033);
    expect([s.ordering, s.holding]).toEqual([1, 1]);
  });
  it('記録あり', () => {
    expect([...recordedCodes([order(), order({ code: '6758', canceled_at: 'x' })])]).toEqual(['7203']);
  });
});
