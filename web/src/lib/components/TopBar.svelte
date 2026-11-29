<script lang="ts">
  /** スマホとタブレットの上の帯(2026-11-29 レイアウト案2)。名前・設定・検索・データの時点。 */
  import Finder from './Finder.svelte';
  import { shared } from '../status.svelte';
  import { dateWithWeekday, stamp } from '../format';

  const status = $derived(shared.status);
</script>

<header class="top">
  <div class="line">
    <a class="logo" href="/"><i aria-hidden="true"></i>株価ポータル</a>
    <a class="settings" href="/settings">設定</a>
  </div>
  <Finder />
  {#if status}
    <p class="muted">基準日 {dateWithWeekday(status.weekly.latest_date)} ・ 最終更新 {stamp(status.weekly.last_updated ?? status.market.last_updated)}</p>
  {/if}
</header>

<style>
  .top { display: grid; gap: 8px; padding: 12px 12px 4px; }
  .line { display: flex; align-items: center; justify-content: space-between; }
  .logo { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 17px; color: var(--text); text-decoration: none; }
  .logo i { width: 22px; height: 22px; border-radius: 8px; background: var(--accent); display: inline-block; }
  .settings { min-height: 44px; display: inline-flex; align-items: center; padding: 0 6px; color: var(--text-sub); text-decoration: none; font-size: 14px; }
  p { margin: 0; }
</style>
