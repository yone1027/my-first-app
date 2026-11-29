/** 今週のまとめ(G-10。2026-11-29 レイアウト案3)で使う計算。 */

import type { VerdictRow } from './api';
import { buyCount } from './verdicts';

/** 買い判定が n 以上の銘柄の数(判定表の「買い判定の数」と同じ数え方)。 */
export function countAtLeast(rows: VerdictRow[], n: number): number {
  return rows.reduce((sum, row) => sum + (buyCount(row) >= n ? 1 : 0), 0);
}

/** 小さな折れ線の点(SVG の points)。値の無い週は飛ばす。最後の点も返す。 */
export function sparkPoints(
  series: (number | null)[],
  width: number,
  height: number,
  pad = 4
): { points: string; last: [number, number] | null } {
  const values = series.filter((v): v is number => v != null && Number.isFinite(v));
  if (values.length < 2) return { points: '', last: null };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const step = (width - 2 * pad) / (series.length - 1);
  const pts: [number, number][] = [];
  series.forEach((v, i) => {
    if (v == null || !Number.isFinite(v)) return;
    pts.push([pad + i * step, height - pad - ((v - lo) / span) * (height - 2 * pad)]);
  });
  return {
    points: pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '),
    last: pts.at(-1) ?? null
  };
}
