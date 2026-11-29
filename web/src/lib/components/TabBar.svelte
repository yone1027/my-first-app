<script lang="ts">
  /** スマホとタブレットの下のタブバー(2026-11-29 レイアウト案2)。 */
  import { page } from '$app/state';
  import { isActive, TAB_BAR } from '../nav';

  /** 線だけの小さな絵(まとめ・市場・判定表・推奨・テクニカル)。 */
  const ICONS: Record<string, string> = {
    home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
    market: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',
    verdicts: 'M5 6h14M5 12h14M5 18h14M3 6h.01M3 12h.01M3 18h.01',
    picks: 'M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.7l5.4-.8z',
    candidates: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4'
  };

  function on(match: string[]): boolean {
    return match.some((m) => isActive(page.url.pathname, m));
  }

  function href(path: string): string {
    const date = page.url.searchParams.get('date');
    return date && path.startsWith('/weekly/') && path !== '/weekly/evaluation' ? `${path}?date=${date}` : path;
  }
</script>

<nav class="tabbar" aria-label="メニュー">
  {#each TAB_BAR as tab}
    <a href={href(tab.path)} class:on={on(tab.match)} aria-current={on(tab.match) ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[tab.key]} /></svg>
      <span>{tab.label}</span>
    </a>
  {/each}
</nav>

<style>
  .tabbar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    background: var(--surface);
    border-radius: 20px 20px 0 0;
    box-shadow: 0 -2px 14px rgba(31, 120, 109, 0.1);
    padding: 6px 4px calc(6px + env(safe-area-inset-bottom, 0px));
  }
  a {
    display: grid;
    justify-items: center;
    gap: 2px;
    min-height: 52px;
    align-content: center;
    font-size: 11px;
    color: var(--text-muted);
    text-decoration: none;
    border-radius: 14px;
  }
  svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  a.on { color: var(--accent); font-weight: 700; }
  a.on svg { stroke-width: 2.4; }
</style>
