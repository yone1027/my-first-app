<script lang="ts">
  /** 左のメニュー(PC。2026-11-29 レイアウト案2)。3段のタブをここにまとめる。
   *  データの時点(基準日・最終更新)は常に出す(基本設計書 §3・§4.3)。 */
  import { page } from '$app/state';
  import Finder from './Finder.svelte';
  import { shared } from '../status.svelte';
  import { dateWithWeekday, stamp } from '../format';
  import { NAV_GROUPS, navHref } from '../nav';

  const status = $derived(shared.status);
  const delayed = $derived(Boolean(status && (status.market.delayed || status.weekly.delayed)));
</script>

<aside class="side">
  <a class="logo" href="/"><i aria-hidden="true"></i>株価ポータル</a>
  <Finder />

  <nav aria-label="メニュー">
    {#each NAV_GROUPS as group}
      <div class="group">
        {#if group.title}<p class="title">{group.title}</p>{/if}
        {#each group.items as item}
          <a
            href={navHref(item, page.url.searchParams)}
            class:on={page.url.pathname === item.path}
            aria-current={page.url.pathname === item.path ? 'page' : undefined}
          >{item.label}</a>
        {/each}
      </div>
    {/each}
  </nav>

  <div class="foot">
    {#if status}
      <p class:warn={delayed}>
        <i aria-hidden="true"></i>
        {delayed ? '更新が遅れています' : '最新のデータです'}
      </p>
      <p class="muted">基準日 {dateWithWeekday(status.weekly.latest_date)}<br />最終更新 {stamp(status.weekly.last_updated ?? status.market.last_updated)}</p>
    {/if}
    <a class="settings" href="/settings" class:on={page.url.pathname === '/settings'}>設定</a>
  </div>
</aside>

<style>
  .side {
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 22px 16px 18px;
    background: var(--surface);
    border-radius: 0 24px 24px 0;
    box-shadow: var(--shadow);
  }
  .logo { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 18px; color: var(--text); text-decoration: none; padding: 0 6px; }
  .logo i { width: 24px; height: 24px; border-radius: 8px; background: var(--accent); display: inline-block; }
  nav { display: grid; gap: 14px; }
  .group { display: grid; gap: 2px; }
  .title { margin: 0 0 2px; padding: 0 12px; font-size: 12px; color: var(--text-muted); }
  .group a, .settings {
    display: flex;
    align-items: center;
    min-height: 40px;
    padding: 0 12px;
    border-radius: var(--radius-s);
    color: var(--text-sub);
    text-decoration: none;
    font-size: 14px;
  }
  .group a:hover, .settings:hover { background: var(--surface-alt); color: var(--text); }
  .group a.on, .settings.on { background: var(--accent); color: #fff; font-weight: 700; }
  .foot { margin-top: auto; display: grid; gap: 6px; padding: 0 6px; }
  .foot p { margin: 0; font-size: 12px; }
  .foot p:first-child { display: flex; align-items: center; gap: 6px; color: var(--accent); font-weight: 700; }
  .foot p:first-child i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; display: inline-block; }
  .foot p.warn { color: var(--buy-fg); }
  .settings { padding: 0 6px; min-height: 36px; font-size: 13px; }
</style>
