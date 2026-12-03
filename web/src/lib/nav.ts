/** メニューの項目(左のメニューとスマホの下のタブバーで共通。2026-11-29)。 */

export type NavItem = { key: string; label: string; path: string; keepDate?: boolean; keepPeriod?: boolean };

export const NAV_GROUPS: { title: string | null; items: NavItem[] }[] = [
  { title: null, items: [{ key: 'home', label: '今週のまとめ', path: '/' }] },
  {
    title: '市場概況',
    items: [
      { key: 'japan', label: '日本市場', path: '/market', keepPeriod: true },
      { key: 'segments', label: '市場区分', path: '/market/segments', keepPeriod: true },
      { key: 'sectors', label: '業種', path: '/market/sectors', keepPeriod: true }
    ]
  },
  {
    title: '週次の分析',
    items: [
      { key: 'verdicts', label: '手法ごとの判定表', path: '/weekly/verdicts', keepDate: true },
      { key: 'picks', label: '推奨銘柄', path: '/weekly/picks', keepDate: true },
      // 成績は全期間の一覧なので基準日を持たない(G-24)
      { key: 'evaluation', label: '推奨銘柄の成績', path: '/weekly/evaluation' },
      { key: 'candidates', label: 'テクニカルスクリーニング', path: '/weekly/candidates', keepDate: true }
    ]
  },
  // 2026-12-03 追加(基本設計書 §4.1)
  { title: 'シミュレーション', items: [{ key: 'sim', label: '買いシミュレーション', path: '/sim' }] }
];

/** スマホの下のタブバー。成績は推奨銘柄の中で切り替える。 */
export const TAB_BAR: { key: string; label: string; path: string; match: string[] }[] = [
  { key: 'home', label: 'まとめ', path: '/', match: ['/'] },
  { key: 'market', label: '市場', path: '/market', match: ['/market'] },
  // 買いシミュレーションは判定表のタブの中で切り替える(基本設計書 §4.2)
  { key: 'verdicts', label: '判定表', path: '/weekly/verdicts', match: ['/weekly/verdicts', '/sim'] },
  { key: 'picks', label: '推奨', path: '/weekly/picks', match: ['/weekly/picks', '/weekly/evaluation'] },
  { key: 'candidates', label: 'テクニカル', path: '/weekly/candidates', match: ['/weekly/candidates'] }
];

/** いま開いている画面か。'/' は完全一致、ほかは前方一致。 */
export function isActive(pathname: string, match: string): boolean {
  if (match === '/') return pathname === '/';
  return pathname === match || pathname.startsWith(match + '/');
}

/** 移るときに期間(?period=)や基準日(?date=)を引き継ぐ。 */
export function navHref(item: NavItem, params: URLSearchParams): string {
  const keep = new URLSearchParams();
  const period = params.get('period');
  const date = params.get('date');
  if (item.keepPeriod && period) keep.set('period', period);
  if (item.keepDate && date) keep.set('date', date);
  const query = keep.toString();
  return query ? `${item.path}?${query}` : item.path;
}
