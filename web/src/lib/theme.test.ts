import { describe, expect, it } from 'vitest';
import { contrast, CSS_VARS, INVESTOR_VARS } from './theme';

describe('テーマ(基本設計書 §4.8)', () => {
  it('基本設計書に並ぶ色が CSS 変数に対応している', () => {
    for (const key of [
      'bg', 'surface', 'text', 'text_sub', 'text_muted', 'border', 'font_family',
      'buy_bg', 'buy_fg', 'sell_bg', 'sell_fg', 'neutral_bg', 'neutral_fg',
      'unknown_bg', 'unknown_fg', 'conflict_bg', 'conflict_fg', 'prime', 'standard', 'growth', 'accent', 'accent_soft'
    ]) {
      expect(CSS_VARS[key]).toBeTruthy();
    }
    expect(INVESTOR_VARS).toHaveLength(6);
  });

  it('コントラスト比が基本設計書の表と一致する(「やわらか」の配色。2026-11-29)', () => {
    expect(contrast('#FDE9E4', '#B5432F')).toBeCloseTo(4.71, 1);
    expect(contrast('#E5EFFA', '#2F68A6')).toBeCloseTo(4.95, 1);
    expect(contrast('#EEF3F1', '#55645E')).toBeCloseTo(5.56, 1);
    expect(contrast('#FFFFFF', '#66756F')).toBeCloseTo(4.84, 1);
    expect(contrast('#F3E7F1', '#7A4B72')).toBeCloseTo(5.69, 1);
    expect(contrast('#1D786D', '#FFFFFF')!).toBeGreaterThanOrEqual(4.5);
  });

  it('見本の淡い文字の色(#84938C)は基準に届かない(濃くした理由)', () => {
    expect(contrast('#FFFFFF', '#84938C')!).toBeLessThan(4.5);
  });

  it('色でない文字列は null', () => {
    expect(contrast('赤', '#FFFFFF')).toBeNull();
  });
});
