<script lang="ts">
  /** 画面の骨組み(2026-11-29 レイアウト案2)。PC は左のメニュー、スマホとタブレットは上の帯と下のタブバー。 */
  import '@fontsource/m-plus-rounded-1c/400.css';
  import '@fontsource/m-plus-rounded-1c/700.css';
  import '@fontsource/m-plus-rounded-1c/800.css';
  import '$lib/app.css';
  import { onMount } from 'svelte';
  import Sidebar from '$lib/components/Sidebar.svelte';
  import TabBar from '$lib/components/TabBar.svelte';
  import TopBar from '$lib/components/TopBar.svelte';
  import { api } from '$lib/api';
  import { shared } from '$lib/status.svelte';
  import * as theme from '$lib/theme';

  let { children } = $props();
  const status = $derived(shared.status);

  onMount(async () => {
    await theme.init();
    // この API はページを開くたびに1回だけ呼ぶ。自動では呼び直さない(§5.7)
    try {
      shared.status = await api.status();
    } catch {
      shared.status = null;
    }
  });
</script>

<div class="shell">
  <div class="for-wide"><Sidebar /></div>
  <div class="for-narrow"><TopBar /></div>
  <main class="page">
    {#if status && (status.market.delayed || status.weekly.delayed)}
      <p class="notice notice--warn">更新が遅れています({status.delayed_after} を過ぎても前の週のままです)</p>
    {/if}
    {@render children()}
  </main>
  <div class="for-narrow"><TabBar /></div>
</div>

<style>
  .shell { min-height: 100vh; }
  .for-wide { display: none; }
  /* 960px 以上は左のメニュー。それより狭いと上の帯と下のタブバー */
  @media (min-width: 960px) {
    .shell { display: grid; grid-template-columns: var(--sidebar) minmax(0, 1fr); align-items: start; }
    .for-wide { display: contents; }
    .for-narrow { display: none; }
  }
  @media (min-width: 768px) and (max-width: 959px) {
    .shell :global(.page) { padding-bottom: 96px; }
  }
</style>
