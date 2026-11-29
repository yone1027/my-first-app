<script lang="ts">
  /** 週次の画面で共通の見出し(基本設計書 §5.4 (1))。ページ名・件数・基準日の選択。
   *  画面の切り替えは左のメニュー(スマホは下のタブバー)に移した(2026-11-29 レイアウト案2)。
   *  推奨銘柄だけは「来週の推奨銘柄」と「推奨銘柄の成績」をここで切り替える(2026-10-13 決定)。 */
  import { goto } from '$app/navigation';
  import { dateWithWeekday } from '../format';
  import type { Dates } from '../api';

  let {
    dates = null as Dates | null,
    date = '',
    tab = 'verdicts',
    counts = {} as Record<string, number | null>
  } = $props();

  const list = $derived(dates?.dates ?? []);
  const index = $derived(list.findIndex((d) => d.date === date));
  const newest = $derived(index === 0);
  const oldest = $derived(index >= 0 && index === list.length - 1);

  const TITLES: Record<string, { title: string; unit: string }> = {
    verdicts: { title: '手法ごとの判定表', unit: '銘柄' },
    picks: { title: '推奨銘柄', unit: '件' },
    evaluation: { title: '推奨銘柄', unit: '件' },
    candidates: { title: 'テクニカルスクリーニング', unit: '件' }
  };
  const PATHS: Record<string, string> = {
    verdicts: '/weekly/verdicts',
    picks: '/weekly/picks',
    evaluation: '/weekly/evaluation',
    candidates: '/weekly/candidates'
  };
  const isRecommend = $derived(tab === 'picks' || tab === 'evaluation');
  // 成績は全期間の一覧なので基準日を持たない(G-24)
  const datedTab = $derived(tab !== 'evaluation');
  const count = $derived(counts[tab]);

  function to(next: string) {
    goto(`${PATHS[tab]}?date=${next}`);
  }

  function move(step: number) {
    const next = list[index + step];
    if (next) to(next.date);
  }
</script>

<div class="page-head">
  <h1>{TITLES[tab].title}</h1>
  {#if count != null && !isRecommend}<span class="count">{count.toLocaleString('ja-JP')} {TITLES[tab].unit}</span>{/if}
  <div class="grow"></div>
  {#if datedTab}
    <div class="dates" role="group" aria-label="基準日">
      <button type="button" class="step" onclick={() => move(1)} disabled={oldest || index < 0} aria-label="前の基準日">‹</button>
      <select aria-label="基準日の選択" value={date} onchange={(e) => to((e.currentTarget as HTMLSelectElement).value)}>
        {#each list as d, i}
          <option value={d.date}>基準日 {dateWithWeekday(d.date)}{i === 0 ? '(最新)' : ''}</option>
        {/each}
      </select>
      <button type="button" class="step" onclick={() => move(-1)} disabled={newest || index < 0} aria-label="次の基準日">›</button>
    </div>
  {/if}
</div>

{#if isRecommend}
  <nav class="seg recommend" aria-label="推奨銘柄の切り替え">
    <a href={date ? `/weekly/picks?date=${date}` : '/weekly/picks'} class:on={tab === 'picks'}>
      来週の推奨銘柄{#if counts.picks != null}({counts.picks}){/if}
    </a>
    <a href="/weekly/evaluation" class:on={tab === 'evaluation'}>
      推奨銘柄の成績{#if counts.evaluation != null}({counts.evaluation}){/if}
    </a>
  </nav>
{/if}

<style>
  .count { font-size: 13px; color: var(--accent); background: var(--accent-soft); padding: 3px 12px; border-radius: var(--pill); font-weight: 700; }
  .dates { display: inline-flex; align-items: center; gap: 4px; background: var(--surface); border-radius: var(--pill); padding: 4px; box-shadow: var(--shadow); }
  .dates select { border: 0; background: transparent; font-weight: 700; min-height: 38px; }
  .dates .step { border: 0; min-width: 38px; min-height: 38px; padding: 0; font-size: 20px; line-height: 1; color: var(--accent); background: var(--accent-soft); }
  .recommend { margin-bottom: var(--gap); }
  @media (max-width: 767px) {
    .dates { width: 100%; justify-content: space-between; }
    .dates select { flex: 1 1 auto; text-align: center; }
  }
</style>
