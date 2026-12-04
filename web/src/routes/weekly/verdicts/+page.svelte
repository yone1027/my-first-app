<script lang="ts">
  /** G-21 週次 手法ごとの判定表(基本設計書 §5.4)。
   *  2026-11-29 レイアウト案4: PC は左で絞り込み、右に一覧。1銘柄1行で、5手法の判定を丸で並べ、
   *  買いの数を右端に出す。局面の説明と根拠は、行を開いたときに出す。 */
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Cautions from '$lib/components/Cautions.svelte';
  import CardState from '$lib/components/CardState.svelte';
  import SimForm from '$lib/components/SimForm.svelte';
  import SimSwitch from '$lib/components/SimSwitch.svelte';
  import Tag from '$lib/components/Tag.svelte';
  import WeeklyTabs from '$lib/components/WeeklyTabs.svelte';
  import { shownDate, wantedDate } from '$lib/weekly';
  import { api, ApiFailure, type Dates, type MethodResult, type VerdictDetail, type VerdictRow, type Verdicts } from '$lib/api';
  import { dateShort, oku } from '$lib/format';
  import { METHOD_INITIAL, SEGMENT_LABEL, tradingViewUrl, VERDICT_LABEL, VERDICT_VARS } from '$lib/labels';
  import {
    BUY_COUNTS, buyCount, compare, DEFAULT_FILTERS, filter, PAGE_SIZE, SORT_MODES, sortKeyFor,
    type Filters, type SortMode
  } from '$lib/verdicts';
  import { recordedCodes } from '$lib/sim';

  const INITIAL = METHOD_INITIAL;
  const VERDICT_CHOICES = ['buy', 'neutral', 'sell', 'unknown', 'conflict'];

  const wanted = $derived(wantedDate(page.url.searchParams.get('date')));
  const wantedCode = $derived(page.url.searchParams.get('code'));

  let dates = $state<Dates | null>(null);
  let data = $state<Verdicts | null>(null);
  let failure = $state<string | null>(null);
  let filters = $state<Filters>({ ...DEFAULT_FILTERS });
  let sortMode = $state<SortMode>('buys');
  let pageNo = $state(1);
  let openCode = $state<string | null>(null);
  let detail = $state<VerdictDetail | null>(null);
  let detailMethod = $state<string>('granville');
  // 絞り込みは、広い画面では開いたまま、スマホでは畳んでおく(一覧をすぐ見られるように。2026-10-19)
  let filtersOpen = $state(true);

  // 買いシミュレーション(基本設計書 §5.4 (4))。記録が読めなくても判定表は出す
  let recorded = $state<Set<string>>(new Set());
  let simOff = $state(false);
  let recording = $state<string | null>(null);
  let toast = $state<string | null>(null);
  const isLatest = $derived(!!data && !!dates?.latest && data.date === dates.latest);

  async function loadRecorded() {
    try {
      recorded = recordedCodes((await api.simOrders()).orders);
    } catch (e) {
      simOff = e instanceof ApiFailure && e.body?.error === 'sim_disabled';
    }
  }

  function recordedNow() {
    recording = null;
    toast = '記録しました。結果は土曜に判定します';
    setTimeout(() => (toast = null), 3000);
    loadRecorded();
  }

  onMount(() => {
    filtersOpen = window.innerWidth >= 1100;
    loadRecorded();
  });

  $effect(() => {
    api.dates().then((d) => (dates = d)).catch(() => (dates = null));
  });

  $effect(() => {
    const want = wanted;
    api
      .verdicts(want)
      .then((body) => {
        data = body;
        failure = null;
        pageNo = 1;
      })
      .catch((e: ApiFailure) => {
        data = null;
        if (e.body?.error === 'no_such_date' && e.body.latest) {
          failure = '指定した基準日のデータはありません。最新の基準日で開きます';
          goto(`/weekly/verdicts?date=${e.body.latest}`, { replaceState: true });
        } else {
          failure = e.body?.error === 'no_data' ? 'この週のデータはありません' : `読み込みに失敗しました(${e.status})`;
        }
      });
  });

  // 検索から来たとき: 絞り込みを既定にし、その行を開く(§8.6 の 4)。
  // 同じ銘柄では1回だけ(2回動くと開いた行がまた閉じる)
  let handled = '';
  $effect(() => {
    const code = wantedCode;
    if (!code || !data || handled === `${data.date}:${code}`) return;
    handled = `${data.date}:${code}`;
    filters = { ...DEFAULT_FILTERS, capMin: null };
    const at = sorted.findIndex((r) => r.code === code);
    if (at >= 0) {
      pageNo = Math.floor(at / PAGE_SIZE) + 1;
      open(code, false);
    }
  });

  // 並べ替えのキーは、基準日のデータか並び順が変わったときに1回だけ作る(§8.6)
  const keys = $derived.by(() => {
    const map = new Map<string, number[]>();
    for (const row of data?.rows ?? []) map.set(row.code, sortKeyFor(row, sortMode));
    return map;
  });
  const sorted = $derived(
    [...(data?.rows ?? [])].sort((a, b) => compare(keys.get(a.code) ?? [], keys.get(b.code) ?? []))
  );
  const shown = $derived(filter(sorted, filters));
  const pages = $derived(Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const slice = $derived(shown.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE));
  const phaseChoices = $derived(filters.method ? (data?.phases[filters.method] ?? []) : []);
  const methodLabel = $derived(new Map((data?.methods ?? []).map((m) => [m.key, m.label])));

  /** 畳んだときの見出しに出す、選んでいる条件。 */
  const active = $derived.by(() => {
    const list: string[] = [];
    if (filters.buyCount) list.push(`買い ${filters.buyCount} 以上`);
    if (filters.method) list.push(methodLabel.get(filters.method) ?? filters.method);
    if (filters.verdict) list.push(VERDICT_LABEL[filters.verdict]);
    if (filters.phases.length) list.push(`局面 ${filters.phases.length}`);
    if (filters.market) list.push(SEGMENT_LABEL[filters.market]);
    if (filters.s33) list.push(data?.sectors.find((s) => s.s33 === filters.s33)?.name ?? filters.s33);
    if (filters.capMin != null || filters.capMax != null) {
      list.push(`${filters.capMin != null ? oku(filters.capMin) : ''}〜${filters.capMax != null ? oku(filters.capMax) : ''}億円`);
    }
    return list;
  });

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    filters = { ...filters, [key]: value };
    pageNo = 1;
  }

  function pickMethod(key: string) {
    filters = { ...filters, method: key, verdict: '', phases: [] };
    pageNo = 1;
  }

  function togglePhase(phase: string) {
    const next = filters.phases.includes(phase) ? filters.phases.filter((p) => p !== phase) : [...filters.phases, phase];
    set('phases', next);
  }

  async function open(code: string, toggle = true) {
    if (openCode === code && !toggle) return;
    if (openCode === code) {
      openCode = null;
      detail = null;
      return;
    }
    openCode = code;
    detail = null;
    detailMethod = filters.method || 'granville';
    try {
      detail = await api.verdictDetail(data!.date, code);
    } catch {
      detail = null;
    }
  }

  function reset() {
    filters = { ...DEFAULT_FILTERS };
    pageNo = 1;
  }

  /** 丸の説明(読み上げと、指を置いたときに出す)。 */
  function dotTitle(row: VerdictRow, key: string): string {
    const [verdict, phase] = row.v[key] ?? [null, null];
    return `${methodLabel.get(key) ?? key}: ${VERDICT_LABEL[verdict ?? 'unknown'] ?? '判定不能'}${phase ? `(${phase})` : ''}`;
  }

  function dotColors(row: VerdictRow, key: string): { bg: string; fg: string } {
    const verdict = row.v[key]?.[0];
    return VERDICT_VARS[verdict && VERDICT_VARS[verdict] ? verdict : 'unknown'];
  }

  /** 判定のもとになったシグナル: 判定と同じ向きで、いちばん新しいもの。
   *  判定は直近のシグナルで決め(売りを優先)、局面は今の状態なので、2つが食い違うことがある
   *  (例: 10/30 に売り②が出て判定は売り、今週は買い③の局面。TechnicalAnalysis の決まり)。 */
  function basisOf(key: string, verdict: string | null | undefined) {
    const result = detail?.methods[key];
    if (!result || !verdict) return null;
    let best: { date: string | null; name: string | null } | null = null;
    for (const [, r] of parts(result)) {
      for (const sig of r.signals) {
        if (sig.direction === verdict && (!best || (sig.date ?? '') > (best.date ?? ''))) best = sig;
      }
    }
    return best;
  }

  /** フラッグ/ペナントは2つの結果を並べる(§5.4)。 */
  function parts(result: MethodResult | Record<string, MethodResult>): [string, MethodResult][] {
    if (result && 'verdict' in result) return [['', result as MethodResult]];
    return Object.entries(result as Record<string, MethodResult>);
  }
</script>

<SimSwitch at="verdicts" />
<WeeklyTabs {dates} date={shownDate(data?.date, wanted, dates)} tab="verdicts" counts={{ verdicts: data?.rows.length ?? null }} />
<CardState error={failure} />

{#if data}
  <div class="layout">
    <!-- 絞り込み(PC は左。スマホは畳む) -->
    <details class="card fold rail" bind:open={filtersOpen}>
      <summary>
        <h2>絞り込み</h2>
        <span class="muted">{active.length ? active.join(' ・ ') : '条件なし'}</span>
      </summary>
      <div class="rail-body">

      <div class="field">
        <p class="label">買い判定の数(以上)</p>
        <div class="chips">
          {#each BUY_COUNTS as c}
            <button type="button" class="chip" aria-pressed={filters.buyCount === c.value} onclick={() => set('buyCount', c.value)}>{c.label}</button>
          {/each}
        </div>
      </div>

      <div class="field">
        <p class="label">市場</p>
        <div class="chips">
          <button type="button" class="chip" aria-pressed={filters.market === ''} onclick={() => set('market', '')}>すべて</button>
          {#each ['prime', 'standard', 'growth'] as m}
            <button type="button" class="chip" aria-pressed={filters.market === m} onclick={() => set('market', m)}>{SEGMENT_LABEL[m]}</button>
          {/each}
        </div>
      </div>

      <div class="field">
        <p class="label">手法</p>
        <div class="chips">
          <button type="button" class="chip" aria-pressed={filters.method === ''} onclick={() => pickMethod('')}>すべて</button>
          {#each data.methods as m}
            <button type="button" class="chip" aria-pressed={filters.method === m.key} onclick={() => pickMethod(m.key)}>{m.label}</button>
          {/each}
        </div>
      </div>

      {#if filters.method}
        <div class="field">
          <p class="label">{methodLabel.get(filters.method)}の判定</p>
          <div class="chips">
            <button type="button" class="chip" aria-pressed={filters.verdict === ''} onclick={() => set('verdict', '')}>すべて</button>
            {#each VERDICT_CHOICES as v}
              <button type="button" class="chip" aria-pressed={filters.verdict === v} onclick={() => set('verdict', v)}>{VERDICT_LABEL[v]}</button>
            {/each}
          </div>
        </div>
        {#if phaseChoices.length}
          <div class="field">
            <p class="label">局面(複数選べる)</p>
            <div class="chips">
              {#each phaseChoices as p}
                <button type="button" class="chip phase" aria-pressed={filters.phases.includes(p)} onclick={() => togglePhase(p)}>{p}</button>
              {/each}
            </div>
          </div>
        {/if}
      {/if}

      <div class="field">
        <label class="label" for="s33">業種</label>
        <select id="s33" value={filters.s33} onchange={(e) => set('s33', (e.currentTarget as HTMLSelectElement).value)}>
          <option value="">すべて</option>
          {#each data.sectors as s}<option value={s.s33}>{s.name}</option>{/each}
        </select>
      </div>

      <div class="field">
        <p class="label">時価総額(億円)</p>
        <div class="cap">
          <input type="number" inputmode="numeric" placeholder="下限なし" aria-label="時価総額の下限(億円)" bind:value={filters.capMin} onchange={() => (pageNo = 1)} />
          <span>〜</span>
          <input type="number" inputmode="numeric" placeholder="上限なし" aria-label="時価総額の上限(億円)" bind:value={filters.capMax} onchange={() => (pageNo = 1)} />
        </div>
      </div>

      <button type="button" class="clear" onclick={reset}>条件をクリア</button>
      </div>
    </details>

    <!-- 一覧 -->
    <section class="card list">
      <div class="list-head">
        <p class="hits"><b>{shown.length.toLocaleString('ja-JP')}</b> <span class="muted">/ {data.rows.length.toLocaleString('ja-JP')} 銘柄</span></p>
        <label class="sort">
          <span class="muted">並び順</span>
          <select bind:value={sortMode} onchange={() => (pageNo = 1)}>
            {#each SORT_MODES as m}<option value={m.value}>{m.label}</option>{/each}
          </select>
        </label>
      </div>
      <p class="legend muted">
        {#each data.methods as m}<span><b>{INITIAL[m.key]}</b> {m.label}{#if m.timeframe}({m.timeframe}){/if}</span>{/each}
      </p>

      {#if shown.length === 0}
        <p class="notice">条件に合う銘柄はありません。条件を減らしてください。</p>
      {/if}

      <ul class="rows">
        {#each slice as row (row.code)}
          {@const n = buyCount(row)}
          <li class:open={openCode === row.code}>
            <button type="button" class="line" onclick={() => open(row.code)} aria-expanded={openCode === row.code}>
              <span class="name">
                <span class="code">{row.code}</span><b>{row.name}</b>{#if recorded.has(row.code)}<span class="rec">記録あり</span>{/if}
                <small>{SEGMENT_LABEL[row.market] ?? row.market} ・ {oku(row.market_cap_oku)}億円</small>
              </span>
              <span class="dots">
                {#each data.methods as m}
                  {@const c = dotColors(row, m.key)}
                  <i title={dotTitle(row, m.key)} aria-label={dotTitle(row, m.key)} style="background: {c.bg}; color: {c.fg}">{INITIAL[m.key]}</i>
                {/each}
              </span>
              <span class="count" class:zero={n === 0} class:many={n >= 3} aria-label="買い判定 {n} つ">{n}</span>
              <span class="chev" aria-hidden="true">›</span>
            </button>

            {#if openCode === row.code}
              <div class="detail">
                {#if !simOff}
                  <div class="sim-act">
                    {#if isLatest}
                      <button type="button" class="primary" onclick={() => (recording = row.code)}>＋ 買いの注文を記録する</button>
                      <p class="muted">指値・損切り・目標を入れて、その後どうなるかを記録します。いま見えている判定と局面も一緒に残ります。</p>
                    {:else}
                      <p class="muted">買いの注文は、最新の基準日の判定表でだけ記録できます。</p>
                    {/if}
                  </div>
                {/if}
                <div class="phases">
                  {#each data.methods as m}
                    {@const basis = basisOf(m.key, row.v[m.key]?.[0])}
                    <div class="ph">
                      <span class="ph-name">{m.label}{#if m.timeframe}<small>{m.timeframe}</small>{/if}</span>
                      <Tag verdict={row.v[m.key]?.[0]} />
                      <span class="ph-text">
                        <span class="ph-label">局面</span>{row.v[m.key]?.[1] ?? '—'}
                        {#if basis}<br /><span class="ph-label">判定のもと</span>{dateShort(basis.date)} {basis.name}{/if}
                      </span>
                    </div>
                  {/each}
                  <p class="muted">判定は直近のシグナルで決め、売りと買いの両方があるときは売りを優先します。局面は今の状態です。そのため、判定と局面の向きが違うことがあります。</p>
                </div>

                {#if !detail}
                  <p class="muted">根拠を読み込み中…</p>
                {:else}
                  <h3>根拠</h3>
                  <div class="seg" role="group" aria-label="根拠を見る手法">
                    {#each data.methods as m}
                      {#if detail.methods[m.key]}
                        <button type="button" aria-pressed={detailMethod === m.key} onclick={() => (detailMethod = m.key)}>{m.label}</button>
                      {/if}
                    {/each}
                  </div>
                  {#if detail.methods[detailMethod]}
                    {#each parts(detail.methods[detailMethod]) as [name, result]}
                      <div class="part">
                        {#if name}<h3>{name}</h3>{/if}
                        <p>
                          <Tag verdict={result.verdict} /> {result.phase_label ?? ''}
                          <span class="muted">({result.timeframe ?? ''})</span>
                        </p>
                        {#each result.signals as sig}
                          <div class="signal">
                            <div><strong>{dateShort(sig.date)}</strong> <Tag verdict={sig.direction} /> {sig.name}</div>
                            <div class="muted">典拠: {sig.basis}{#if sig.provisional}(仮置き){/if}</div>
                            {#each sig.evidence as ev}
                              <div class="muted">
                                {ev.label ?? ''}{#if ev.date} / {dateShort(ev.date)}{/if}
                                {#if ev.values}
                                  {#each Object.entries(ev.values) as [k, v]}<span class="kv">{k}={v}</span>{/each}
                                {/if}
                              </div>
                            {/each}
                          </div>
                        {/each}
                        {#if result.notes.length}
                          <ul class="muted">{#each result.notes as note}<li>{note}</li>{/each}</ul>
                        {/if}
                      </div>
                    {/each}
                  {/if}
                {/if}
                <p><a class="tv" href={tradingViewUrl(row.code)} target="_blank" rel="noopener noreferrer">TradingView でチャートを見る ›</a></p>
              </div>
            {/if}
          </li>
        {/each}
      </ul>

      <div class="pager">
        <span class="muted">
          {shown.length === 0 ? 0 : (pageNo - 1) * PAGE_SIZE + 1}〜{Math.min(pageNo * PAGE_SIZE, shown.length)} / {shown.length} 銘柄
        </span>
        <div class="grow"></div>
        <button type="button" onclick={() => (pageNo = Math.max(1, pageNo - 1))} disabled={pageNo <= 1}>前へ</button>
        <span>{pageNo} / {pages}</span>
        <button type="button" onclick={() => (pageNo = Math.min(pages, pageNo + 1))} disabled={pageNo >= pages}>次へ</button>
      </div>
      <p class="muted">
        {#if sortMode === 'buys'}並び順: 買い判定の数が多い順。同じ数の中は、手法の判定の順と時価総額の大きい順。{:else}
        並び順: グランビル → 決算ブレイクアウト → フラッグ/ペナント → ボリンジャーバンド → MACD の判定の順
        (各手法の中は 買い → 中立 → 判定不能 → 売り。食い違いは判定不能と同じ位置)、最後に時価総額の大きい順。{/if}
        買い判定の数では、食い違いも買いに数える。
      </p>
    </section>
  </div>

  {#if data.failed.length}
    <section class="card">
      <h2>失敗した銘柄: {data.failed.length}件</h2>
      <ul class="muted failed">
        {#each data.failed as f}<li>{f.code} {f.name ?? ''} — {f.reason ?? ''}</li>{/each}
      </ul>
    </section>
  {/if}

  {#if recording}
    <SimForm mode={{ kind: 'new', code: recording }} onclose={() => (recording = null)} onsaved={(o) => (o ? recordedNow() : (recording = null))} />
  {/if}
  {#if toast}<p class="toast" role="status">{toast}</p>{/if}

  <p class="muted source">TechnicalAnalysis の一括分析(土曜 3:00 に自動実行)。対象は基準日時点の {data.universe_count} 銘柄。</p>
  <Cautions />
{/if}

<style>
  .layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); align-items: start; }
  @media (min-width: 1100px) {
    .layout { grid-template-columns: 290px minmax(0, 1fr); }
    .rail { position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow-y: auto; }
  }
  .rail { margin-bottom: 0; min-width: 0; }
  .rail-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; margin-top: 10px; }
  .rail summary { flex-wrap: wrap; row-gap: 2px; }
  .rail summary .muted { flex: 1 1 100%; order: 3; }
  .field { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .label { margin: 0; font-size: 12px; color: var(--text-muted); }
  .chip.phase { min-height: 32px; font-size: 12px; text-align: left; }
  .cap { display: flex; align-items: center; gap: 6px; }
  .cap input { flex: 1 1 0; min-width: 0; width: 0; }
  .rail select { width: 100%; }
  .clear { justify-self: start; }

  .list { margin-bottom: 0; }
  .list-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .hits { margin: 0; }
  .hits b { font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .sort { display: inline-flex; align-items: center; gap: 8px; }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 6px 0 4px; }
  .legend b { color: var(--text-sub); }

  .rows { list-style: none; margin: 0; padding: 0; }
  .rows li { border-top: 1px solid var(--border); }
  .rows li:first-child { border-top: 0; }
  .rows li.open { background: var(--surface-alt); border-radius: var(--radius-s); border-top-color: transparent; }
  .rows li.open + li { border-top-color: transparent; }
  .line {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 40px 16px;
    align-items: center;
    gap: 14px;
    padding: 10px 8px;
    border: 0;
    border-radius: var(--radius-s);
    background: transparent;
    text-align: left;
    font-size: 14px;
  }
  .line:hover { background: var(--surface-alt); }
  .name { min-width: 0; }
  .name .code { color: var(--text-muted); margin-right: 8px; font-variant-numeric: tabular-nums; }
  .name small { display: block; color: var(--text-muted); font-size: 12px; }
  .dots { display: inline-flex; gap: 5px; }
  .dots i { width: 28px; height: 28px; border-radius: 50%; display: inline-grid; place-items: center; font-style: normal; font-size: 11.5px; font-weight: 700; }
  .count {
    width: 40px;
    height: 40px;
    border-radius: 14px;
    display: grid;
    place-items: center;
    font-weight: 800;
    font-size: 18px;
    background: var(--surface-alt);
    color: var(--text-sub);
    font-variant-numeric: tabular-nums;
  }
  .count.many { background: var(--buy-bg); color: var(--buy-fg); }
  .count.zero { color: var(--text-muted); font-weight: 500; }
  .chev { color: var(--text-muted); font-size: 18px; transition: transform 0.15s; }
  li.open .chev { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }

  .rec { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; color: var(--accent); background: var(--accent-soft); border-radius: var(--pill); padding: 0 8px; vertical-align: 2px; }
  .sim-act { display: flex; align-items: center; gap: 8px 16px; flex-wrap: wrap; background: var(--surface); border-radius: var(--radius-s); padding: 12px 14px; }
  .sim-act p { margin: 0; flex: 1 1 260px; }
  .sim-act .primary { background: var(--accent); color: #fff; border-color: var(--accent); font-weight: 700; padding: 0 20px; }
  .toast {
    position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 60;
    background: var(--text); color: #fff; border-radius: var(--pill); padding: 10px 20px; font-size: 14px; margin: 0;
  }
  @media (max-width: 767px) { .toast { bottom: 96px; } }
  .detail { padding: 4px 12px 14px; display: grid; gap: 10px; overflow-wrap: anywhere; }
  .phases { display: grid; gap: 6px; }
  .ph { display: grid; grid-template-columns: 170px auto minmax(0, 1fr); gap: 10px; align-items: center; background: var(--surface); border-radius: var(--radius-s); padding: 8px 12px; }
  .ph-name { font-weight: 700; font-size: 13px; }
  .ph-name small { display: block; font-weight: 400; color: var(--text-muted); font-size: 11.5px; }
  .ph-text { color: var(--text-sub); font-size: 13px; }
  .ph-label { display: inline-block; min-width: 5.5em; color: var(--text-muted); font-size: 12px; }
  .phases > p { margin: 2px 0 0; }
  .detail h3 { margin: 6px 0 0; }
  .part { background: var(--surface); border-radius: var(--radius-s); padding: 10px 14px; }
  .part p { margin: 0 0 6px; }
  .signal { border-left: 3px solid var(--accent-soft); padding-left: 10px; margin: 8px 0; }
  .kv { margin-right: 8px; font-variant-numeric: tabular-nums; }
  .tv { font-weight: 700; }

  .pager { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 12px; }
  .source { margin: var(--gap) 0 0; }
  .failed { overflow-wrap: anywhere; }

  @media (max-width: 767px) {
    /* 1銘柄を2行にする(1行目: 名前と買いの数、2行目: 5つの丸) */
    .line { grid-template-columns: minmax(0, 1fr) 40px; row-gap: 8px; padding: 12px 6px; }
    .dots { grid-column: 1; grid-row: 2; }
    .count { grid-column: 2; grid-row: 1 / span 2; }
    .chev { display: none; }
    .ph { grid-template-columns: minmax(0, 1fr) auto; }
    .ph-text { grid-column: 1 / -1; }
    .legend { font-size: 12px; }
    .sort select { max-width: 60vw; }
  }
</style>
