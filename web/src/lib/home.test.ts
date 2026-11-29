import { describe, expect, it } from 'vitest';
import type { VerdictRow } from './api';
import { countAtLeast, sparkPoints } from './home';

const row = (buys: number): VerdictRow => {
  const keys = ['granville', 'earnings-breakout', 'flag-pennant', 'bollinger-bands', 'macd'];
  return {
    code: '0000', name: 'テスト', market: 'prime', s33: '7050', market_cap_oku: 1000,
    v: Object.fromEntries(keys.map((k, i) => [k, [i < buys ? 'buy' : 'neutral', null]]))
  } as VerdictRow;
};

describe('今週のまとめ', () => {
  it('買い判定が3つ以上の銘柄を数える', () => {
    expect(countAtLeast([row(4), row(3), row(2), row(0)], 3)).toBe(2);
  });

  it('折れ線は一番高い値が上端、一番低い値が下端に来る', () => {
    const { points, last } = sparkPoints([10, 30, 20], 100, 40, 0);
    expect(points).toBe('0.0,40.0 50.0,0.0 100.0,20.0');
    expect(last).toEqual([100, 20]);
  });

  it('値の無い週は飛ばし、点が2つ未満なら描かない', () => {
    expect(sparkPoints([null, 5, null, 7], 30, 10, 0).points).toBe('10.0,10.0 30.0,0.0');
    expect(sparkPoints([null, 5], 30, 10).points).toBe('');
  });
});
