<script lang="ts">
  /** G-10 今週のまとめ(2026-11-29 レイアウト案3)。最初に開く画面。
   *  各画面の要点を大きさの違うカードで並べ、押すとその画面へ進む。
   *  カードごとに読み込み、1つ欠けても他は出す(§8.2)。 */
  import { onMount } from 'svelte';
  import Cautions from '$lib/components/Cautions.svelte';
  import { tryGet, type Candidates, type Evaluation, type Japan, type Picks, type Verdicts } from '$lib/api';
  import { cho, dec, monthDay, monthDayWeekday, ratioPct, weekRange } from '$lib/format';
  import { countAtLeast, sparkPoints } from '$lib/home';
  import { INVESTOR_LABEL } from '$lib/labels';
  import { shared } from '$lib/status.svelte';

  let picks = $state<Picks | null>(null);
  let japan = $state<Japan | null>(null);
  let evaluation = $state<Evaluation | null>(null);
  let verdicts = $state<Verdicts | null>(null);
  let candidates = $state<Candidates | null>(null);
  let loaded = $state(false);

  onMount(async () => {
    const [p, j, e, v, c] = await Promise.all([
      tryGet<Picks>('/api/weekly/latest/picks'),
      tryGet<Japan>('/api/market/japan?period=13w'),
      tryGet<Evaluation>('/api/weekly/evaluation'),
      tryGet<Verdicts>('/api/weekly/latest/verdicts'),
      tryGet<Candidates>('/api/weekly/latest/candidates')
    ]);
    picks = p.data;
    japan = j.data;
    evaluation = e.data;
    verdicts = v.data;
    candidates = c.data;
    loaded = true;
  });

  const status = $derived(shared.status);
  const baseDate = $derived(picks?.date ?? verdicts?.date ?? status?.weekly.latest_date ?? null);
  const validity = $derived(picks?.header.validity ?? null);
  const near = $derived(
    (picks?.reference ?? []).slice(0, 3).map((r) => ({ name: String(r['銘柄'] ?? ''), rr: r['R:R'] }))
  );
  const spark = $derived(sparkPoints(japan?.turnover.series ?? [], 280, 56));
  const buys3 = $derived(verdicts ? countAtLeast(verdicts.rows, 3) : null);
  const buys4 = $derived(verdicts ? countAtLeast(verdicts.rows, 4) : null);
  const summary = $derived(evaluation?.summary ?? null);
  const date = $derived(baseDate ? `?date=${baseDate}` : '');
</script>

<div class="page-head">
  <h1>今週のまとめ</h1>
  {#if baseDate}<span class="pill">基準日 {monthDayWeekday(baseDate)}</span>{/if}
  {#if status && !(status.market.delayed || status.weekly.delayed)}<span class="ok">最新のデータです</span>{/if}
</div>

<div class="bento">
  <!-- 推奨銘柄(いちばん大きく) -->
  <a class="card tile main" href={`/weekly/picks${date}`}>
    {#if picks}
      <div class="hero" class:rest={picks.picks.length === 0}>
        <div>
          <p class="eyebrow">来週の推奨銘柄{#if validity?.start && validity?.end} ・ 有効期間 {monthDay(validity.start)}〜{monthDay(validity.end)}{/if}</p>
          {#if picks.picks.length === 0}
            <p class="verdict">今週は見送り</p>
            <p class="sub">基準を満たす銘柄がありませんでした。</p>
          {:else}
            <p class="verdict">{picks.picks.length} 銘柄</p>
            <p class="sub">{picks.picks.map((p) => `${p.code} ${p.name}`).join('、')}</p>
          {/if}
        </div>
      </div>
      {#if picks.picks.length === 0 && near.length}
        <div class="mini">
          <p class="muted">あと一歩だった銘柄</p>
          {#each near as r}
            <div><span>{r.name}</span><b class="num">R:R {r.rr ?? '—'}</b></div>
          {/each}
        </div>
      {/if}
    {:else if loaded}
      <p class="sub">推奨銘柄を読み込めませんでした</p>
    {:else}
      <p class="muted">読み込み中…</p>
    {/if}
    <span class="more">推奨銘柄を見る ›</span>
  </a>

  <!-- 売買代金 -->
  <a class="card tile wide" href="/market">
    <h2>売買代金 {#if japan}<small>{weekRange(japan.as_of_week.start, japan.as_of_week.end)}</small>{/if}</h2>
    {#if japan}
      <div class="row-line">
        <span class="big">{cho(japan.turnover.latest)}</span>
        {#if japan.turnover.ratio13 != null}
          <span class="tag" class:down={japan.turnover.ratio13 < 1} class:up={japan.turnover.ratio13 >= 1}>13週平均の {dec(japan.turnover.ratio13, 2)}倍</span>
        {/if}
      </div>
      {#if spark.points}
        <svg class="spark" viewBox="0 0 280 56" role="img" aria-label="13週の売買代金の推移">
          <polyline points={spark.points} />
          {#if spark.last}<circle cx={spark.last[0]} cy={spark.last[1]} r="4" />{/if}
        </svg>
      {/if}
      <p class="muted">13週の推移 ・ 期間の中での位置 {japan.turnover.percentile ?? '—'} / 100</p>
    {:else if loaded}
      <p class="sub">市場概況を読み込めませんでした</p>
    {/if}
  </a>

  <!-- 成績 -->
  <a class="card tile" href="/weekly/evaluation">
    <h2>推奨銘柄の成績</h2>
    {#if summary}
      <div class="row-line">
        <span class="big">{summary.count.win}<small>勝</small></span>
        <span class="big">{summary.count.lose}<small>敗</small></span>
      </div>
      <p class="muted">
        平均 <b class:plus={(summary.mean_ret ?? 0) > 0} class:minus={(summary.mean_ret ?? 0) < 0}>{ratioPct(summary.mean_ret, 1, true)}</b>
        ・ 未約定 {summary.count.unfilled} ・ 保有中 {summary.count.holding}
      </p>
    {:else if loaded}
      <p class="sub">成績を読み込めませんでした</p>
    {/if}
  </a>

  <!-- 判定表 -->
  <a class="card tile" href={`/weekly/verdicts${date}`}>
    <h2>手法ごとの判定表</h2>
    {#if verdicts}
      <span class="big">{buys3}<small>銘柄</small></span>
      <p class="muted">買いが3つ以上(うち4つ以上 {buys4})・ 全 {verdicts.rows.length} 銘柄</p>
    {:else if loaded}
      <p class="sub">判定表を読み込めませんでした</p>
    {/if}
  </a>

  <!-- テクニカル -->
  <a class="card tile wide" href={`/weekly/candidates${date}`}>
    <h2>テクニカルスクリーニング {#if candidates}<small>{candidates.rows.length} 件</small>{/if}</h2>
    {#if candidates}
      <div class="mini">
        {#each candidates.rows.slice(0, 3) as r}
          <div><span>{r.code} {r.name} <span class="muted">{r.method}</span></span><b class="num">R:R {dec(r.rr, 1)}</b></div>
        {/each}
      </div>
    {:else if loaded}
      <p class="sub">テクニカルスクリーニングを読み込めませんでした</p>
    {/if}
  </a>

  <!-- 主体別売買動向 -->
  <a class="card tile wide" href="/market">
    <h2>主体別売買動向 {#if japan?.investors.latest_published}<small>{monthDay(japan.investors.latest_published.end)} までの週</small>{/if}</h2>
    {#if japan?.investors.summary}
      <div class="mini">
        <div><span>買い越しが期間平均より増えている</span><b class="plus">{japan.investors.summary.up.map((k) => INVESTOR_LABEL[k]).join('・') || '—'}</b></div>
        <div><span>減っている</span><b class="minus">{japan.investors.summary.down.map((k) => INVESTOR_LABEL[k]).join('・') || '—'}</b></div>
      </div>
    {:else if loaded}
      <p class="sub">主体別売買動向はまだありません</p>
    {/if}
  </a>
</div>

<Cautions />

<style>
  .pill { font-size: 13px; background: var(--surface); padding: 4px 14px; border-radius: var(--pill); box-shadow: var(--shadow); font-weight: 700; }
  .ok { font-size: 12px; color: var(--accent); background: var(--accent-soft); padding: 3px 12px; border-radius: var(--pill); }
  .bento { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--gap); }
  .tile { display: grid; gap: 8px; align-content: start; margin: 0; color: inherit; text-decoration: none; transition: box-shadow 0.15s; }
  .tile:hover { box-shadow: 0 6px 22px rgba(31, 120, 109, 0.16); }
  .tile h2 { margin: 0; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
  .tile h2 small { font-size: 12px; font-weight: 400; color: var(--text-muted); }
  .tile p { margin: 0; }
  .main { grid-column: span 2; grid-row: span 2; gap: 14px; }
  .wide { grid-column: span 2; }
  .hero { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: center; }
  .hero.rest { grid-template-columns: 60px minmax(0, 1fr); }
  .hero.rest::before { content: '休'; width: 60px; height: 60px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; font-weight: 800; font-size: 24px; }
  .eyebrow { font-size: 12px; color: var(--text-muted); }
  .verdict { font-size: 32px; font-weight: 800; line-height: 1.25; margin: 2px 0 4px !important; }
  .mini { display: grid; gap: 6px; background: var(--surface-alt); border-radius: var(--radius-s); padding: 10px 14px; }
  .mini > div { display: flex; justify-content: space-between; gap: 10px; font-size: 13.5px; }
  .mini > div > span { min-width: 0; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .more { color: var(--accent); font-weight: 700; font-size: 13px; margin-top: auto; }
  .row-line { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
  .tag.down { background: var(--sell-bg); color: var(--sell-fg); }
  .tag.up { background: var(--buy-bg); color: var(--buy-fg); }
  .spark { width: 100%; height: auto; max-height: 90px; display: block; }
  .spark polyline { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
  .spark circle { fill: var(--accent); }
  .plus { color: var(--up); }
  .minus { color: var(--down); }
  @media (prefers-reduced-motion: reduce) { .tile { transition: none; } }
  @media (max-width: 1100px) {
    .bento { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .main, .wide { grid-column: 1 / -1; grid-row: auto; }
  }
  @media (max-width: 767px) {
    .bento { gap: 12px; }
    .verdict { font-size: 26px; }
    .hero.rest { grid-template-columns: 52px minmax(0, 1fr); }
    .hero.rest::before { width: 52px; height: 52px; font-size: 22px; }
  }
</style>
