<script lang="ts">
  /** G-22 週次 来週の推奨銘柄(基本設計書 §5.5)。 */
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Cautions from '$lib/components/Cautions.svelte';
  import CardState from '$lib/components/CardState.svelte';
  import WeeklyTabs from '$lib/components/WeeklyTabs.svelte';
  import { shownDate, wantedDate } from '$lib/weekly';
  import { api, ApiFailure, type Dates, type Outcome, type Pick, type Picks } from '$lib/api';
  import { datesInText, dec, monthDay, monthDayWeekday, int, pct, price, ratioPct } from '$lib/format';
  import { OUTCOME_COLOR, outcomeText, tradingViewUrl } from '$lib/labels';
  import { loadCapital, saveCapital, shares } from '$lib/shares';

  const wanted = $derived(wantedDate(page.url.searchParams.get('date')));
  let dates = $state<Dates | null>(null);
  let data = $state<Picks | null>(null);
  let failure = $state<string | null>(null);
  let capital = $state<number | null>(null);

  onMount(() => {
    capital = loadCapital();
  });

  $effect(() => {
    api.dates().then((d) => (dates = d)).catch(() => (dates = null));
  });

  $effect(() => {
    const want = wanted;
    api
      .picks(want)
      .then((body) => {
        data = body;
        failure = null;
      })
      .catch((e: ApiFailure) => {
        data = null;
        if (e.body?.error === 'no_such_date' && e.body.latest) {
          goto(`/weekly/picks?date=${e.body.latest}`, { replaceState: true });
        } else {
          failure = e.body?.error === 'no_data' ? 'この週のデータはありません' : `読み込みに失敗しました(${e.status})`;
        }
      });
  });

  function onCapital(value: number | null) {
    capital = value;
    saveCapital(value);
  }

  /** 注文の値段は md の(実際に注文する)値段。CSV は丸める前の値なので1円ずれることがある(§6.11) */
  const order = (p: Pick) => ({
    entry: p.entry_md ?? p.entry,
    stop: p.stop_md ?? p.stop,
    target: p.target_md ?? p.target
  });

  /** 「結果」の行。例: 勝ち(目標)10/15(木) 決済 +9.9% */
  function outcomeDetail(o: Outcome): string {
    const day = (iso: string | null) => (iso ? monthDayWeekday(iso) : '');
    if (o.status === 'holding') return `${day(o.fill_date)} 約定 / ${day(o.last_date)} 時点 ${ratioPct(o.ret, 1, true)}(含み)`;
    if (o.status === 'win' || o.status === 'lose') return `${day(o.exit_date)} 決済 ${ratioPct(o.ret, 1, true)}`;
    if (o.status === 'unknown') return o.note ?? '';
    return '';
  }

  const columns = (rows: Record<string, unknown>[]) => (rows.length ? Object.keys(rows[0]) : []);

  /** md の「注文の有効期間: …」の行から、見出しの重複を取る。 */
  function validityText(v: { start?: string; end?: string; text?: string }): string {
    const text = v.text ?? (v.start && v.end ? `${monthDay(v.start)}〜${monthDay(v.end)}` : '');
    return datesInText(text).replace(/^注文の有効期間:\s*/, '');
  }

  /** 結論の段に出す有効期間(11/30〜12/4)。 */
  function validityShort(v: { start?: string; end?: string; text?: string }): string {
    if (v.start && v.end) return `${monthDay(v.start)}〜${monthDay(v.end)}`;
    return validityText(v).split('(')[0];
  }

  /** Markdown の表を読むときに % を外して数にしているので、表示で付け直す(§7.2)。 */
  const PERCENT_COLUMNS = new Set([
    '終値から', '下がる確率', '約定後の損切り確率', '約定時の期待', '注文の期待',
    '約定確率', '損切り確率', '平均リターン', '同じ期間の TOPIX', '超過',
    '予測の損切り確率', '実際の損切り率', '予測の目標到達確率', '実際の目標到達率'
  ]);

  function cellText(column: string, value: unknown): string {
    if (value == null || value === '') return '—';
    if (typeof value === 'number' && PERCENT_COLUMNS.has(column)) {
      return `${value.toLocaleString('ja-JP')}%`.replace('-', '−');
    }
    if (typeof value === 'number') return value.toLocaleString('ja-JP').replace('-', '−');
    return String(value);
  }
</script>

<WeeklyTabs {dates} date={shownDate(data?.date, wanted, dates)} tab="picks" counts={{ picks: data?.picks.length ?? null }} />
<CardState error={failure} />

{#if data}
  <!-- 結論を最初に(2026-11-29 レイアウト案1・本 第1章 No.03 の視線誘導) -->
  <section class="card hero" class:rest={data.picks.length === 0}>
    <div>
      <p class="eyebrow">来週の推奨銘柄 ・ 基準日 {monthDayWeekday(data.date)}</p>
      {#if data.picks.length === 0}
        <p class="verdict">今週は見送り</p>
        <p class="sub">基準を満たす銘柄がなかったため、今週の推奨銘柄はありません。件数を揃えるために基準は緩めません。</p>
      {:else}
        <p class="verdict">{data.picks.length} 銘柄</p>
        <p class="sub">{data.picks.map((p) => `${p.code} ${p.name}`).join('、')}</p>
      {/if}
    </div>
    <div class="facts">
      {#if data.header.validity}<div><small>注文の有効期間</small><b>{validityShort(data.header.validity)}</b></div>{/if}
      <div><small>前提を満たした銘柄</small><b>{int(data.header.universe)}</b></div>
      <div><small>推奨</small><b>{data.picks.length} 件</b></div>
    </div>
    {#if data.header.validity_calendar}
      <p class="notice notice--warn">
        取引カレンダーでは {monthDay(data.header.validity_calendar.start)}〜{monthDay(data.header.validity_calendar.end)} です。
        表示は分析の出力(md)に合わせています。
      </p>
    {/if}
  </section>

  {#each data.picks as p}
    {@const o = order(p)}
    <section class="card">
      <h2>{p.rank ?? ''}. {p.code} {p.name}{#if p.sector_name}<span class="muted">({p.sector_name})</span>{/if}</h2>
      <div class="scroll-x">
        <table class="kv">
          <tbody>
            {#if p.outcome}
              <tr>
                <th>結果(<a href="/weekly/evaluation">成績の一覧</a>)</th>
                <td style:color={OUTCOME_COLOR[p.outcome.status]}>
                  <strong>{outcomeText(p.outcome.status, p.outcome.reason)}</strong>
                  {outcomeDetail(p.outcome)}
                </td>
              </tr>
            {/if}
            <tr><th>基準日の終値</th><td class="num">{price(p.close)} 円</td></tr>
            <tr><th>買いの指値(この値段まで下がったら買う)</th><td class="num"><strong>{price(o.entry)} 円</strong>({p.close && o.entry ? pct((o.entry / p.close - 1) * 100, 1, true) : '—'})</td></tr>
            <tr><th>損切り(逆指値)</th><td class="num">{price(o.stop)} 円({o.entry && o.stop ? pct((o.stop / o.entry - 1) * 100, 1, true) : '—'})</td></tr>
            <tr><th>目標(指値売り)</th><td class="num">{price(o.target)} 円({o.entry && o.target ? pct((o.target / o.entry - 1) * 100, 1, true) : '—'})</td></tr>
            <tr><th>リワード ÷ リスク</th><td class="num">{dec(p.rr, 2)}</td></tr>
            <tr><th>指値の根拠(重なる支持線 {int(p.confluence)} 本)</th><td>{p.confluence_names ?? '—'}</td></tr>
            <tr><th>翌週この指値まで下がる確率</th><td class="num">{ratioPct(p.p_fill)}</td></tr>
            <tr><th>約定後: 目標到達 / 損切り / 期限</th><td class="num">{ratioPct(p.p_target)} / {ratioPct(p.p_stop)} / {ratioPct(p.p_time)}</td></tr>
            <tr><th>約定したときの期待リターン</th><td class="num">{ratioPct(p.ev_fill)}</td></tr>
            <tr><th>注文1件あたりの期待リターン(買えない場合の0を含む)</th><td class="num">{ratioPct(p.ev_order)}</td></tr>
          </tbody>
        </table>
      </div>

      {#if p.ladder.length}
        <h3>同じ銘柄の指値の段</h3>
        <p class="muted">来週どこまで下がりそうか。各段で期待値が最大の損切り・目標の組み合わせ。</p>
        <div class="scroll-x">
          <table class="stack">
            <thead><tr>{#each columns(p.ladder) as c}<th class:num={c !== '支持線'}>{c}</th>{/each}</tr></thead>
            <tbody>
              {#each p.ladder as step}
                <tr>{#each columns(p.ladder) as c}<td class:num={c !== '支持線'} data-label={c}>{cellText(c, step[c])}</td>{/each}</tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <h3>株数の目安</h3>
      <div class="row">
        <label>投資資金(円)
          <input
            type="text"
            inputmode="numeric"
            value={capital ? capital.toLocaleString('ja-JP') : ''}
            oninput={(e) => {
              const digits = (e.currentTarget as HTMLInputElement).value.replace(/[^\d]/g, '');
              onCapital(digits ? Number(digits) : null);
            }}
            style="width: 140px"
          />
        </label>
        {#if capital}
          {@const s = shares(capital, o.entry, o.stop)}
          <span>
            1回のリスク上限(資金の5%){int(s.riskLimit)} 円 ÷ 指値と損切りの差 {int(s.perShare)} 円 =
            {#if s.unitShares === 0}
              <strong>0 株(資金が足りません)</strong>
            {:else}
              <strong>{int(s.shares)} 株</strong> → 単元(100株)で <strong>{int(s.unitShares)} 株</strong>
            {/if}
          </span>
        {/if}
      </div>
      <p class="muted">同じ週に複数買う場合は、合計のリスクも資金の5%以内に抑える。入力した資金はこの端末に保存されます。</p>
      <p><a href={tradingViewUrl(p.code)} target="_blank" rel="noopener noreferrer">TradingView で開く ›</a></p>
    </section>
  {/each}

  {#if data.reference.length}
    <section class="card">
      <h2>あと一歩だった銘柄 <span class="muted">期待値の上位と、基準で落ちた理由</span></h2>
      <div class="scroll-x wide-only">
        <table>
          <thead><tr>{#each columns(data.reference) as c}<th class:num={typeof data.reference[0][c] === 'number'}>{c}</th>{/each}</tr></thead>
          <tbody>
            {#each data.reference as r}<tr>{#each columns(data.reference) as c}<td class:num={typeof r[c] === 'number'}>{cellText(c, r[c])}</td>{/each}</tr>{/each}
          </tbody>
        </table>
      </div>
      <!-- スマホは1銘柄を3行に詰める(銘柄と R:R / 値段と確率 / 落ちた理由。2026-11-29) -->
      <ul class="near narrow-only">
        {#each data.reference as r}
          <li>
            <div class="near-head"><b>{cellText('銘柄', r['銘柄'])}</b><span class="rr">R:R <b>{cellText('R:R', r['R:R'])}</b></span></div>
            <div class="muted">
              {r['注文'] ?? '指値'} {cellText('値段', r['値段'])} ・ 約定 {cellText('約定確率', r['約定確率'])} ・ 損切り {cellText('損切り確率', r['損切り確率'])} ・ 支持線 {cellText('支持線の重なり', r['支持線の重なり'])}本
            </div>
            {#if r['基準で落ちた理由']}<div class="why">{r['基準で落ちた理由']}</div>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <details class="card fold">
    <summary><h2>注文の前提と選び方の条件</h2></summary>
    {#if data.header.validity}
      <p><strong>注文の有効期間:</strong> {validityText(data.header.validity)}</p>
    {/if}
    {#if data.header.settlement}<p><strong>決済:</strong> {data.header.settlement}</p>{/if}
    <p class="sub">前提を満たした銘柄 {int(data.header.universe)} / 計画 {int(data.header.plans)} 件</p>
    <div class="chips">
      {#each data.header.criteria_badges as badge}<span class="badge">{badge}</span>{/each}
    </div>
    {#if data.header.model}<p class="muted">{datesInText(data.header.model)}</p>{/if}
  </details>

  {#if data.limits.bullets.length || data.limits.table.length}
    <section class="card">
      <h2>この数値の読み方(検証で分かっている限界)</h2>
      <ul>{#each data.limits.bullets as line}<li>{line}</li>{/each}</ul>
      {#if data.limits.table.length}
        <div class="scroll-x">
          <table class="stack">
            <thead><tr>{#each columns(data.limits.table) as c}<th>{c}</th>{/each}</tr></thead>
            <tbody>
              {#each data.limits.table as r}<tr>{#each columns(data.limits.table) as c, i}<td class:num={typeof r[c] === 'number'} class:lead={i === 0} data-label={i === 0 ? undefined : c}>{cellText(c, r[c])}</td>{/each}</tr>{/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {/if}

  <Cautions />
{/if}

<style>
  .badge { background: var(--surface-alt); border-radius: 999px; padding: 4px 12px; font-size: 12px; color: var(--text-sub); }
  .hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--gap) var(--gap-l); align-items: center; }
  .hero.rest { grid-template-columns: 64px minmax(0, 1fr) auto; }
  .hero.rest::before { content: '休'; width: 64px; height: 64px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; font-weight: 800; font-size: 26px; }
  .hero .notice { grid-column: 1 / -1; margin: 0; }
  .eyebrow { margin: 0; font-size: 12px; color: var(--text-muted); }
  .verdict { margin: 2px 0 4px; font-size: 32px; font-weight: 800; line-height: 1.25; }
  .hero .sub { margin: 0; }
  .facts { display: grid; grid-template-columns: repeat(3, auto); gap: 8px; }
  .facts div { background: var(--surface-alt); border-radius: var(--radius-s); padding: 8px 14px; }
  .facts small { display: block; font-size: 12px; color: var(--text-muted); }
  .facts b { font-size: 17px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  label { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-sub); }
  th { white-space: normal; }
  .near { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .near li { background: var(--surface-alt); border-radius: var(--radius-s); padding: 10px 14px; display: grid; gap: 2px; }
  .near-head { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; }
  .near .rr { white-space: nowrap; color: var(--text-sub); font-size: 13px; }
  .near .rr b { font-size: 17px; color: var(--text); }
  .near .why { font-size: 13px; color: var(--buy-fg); }
  .narrow-only { display: none; }
  @media (max-width: 767px) {
    .wide-only { display: none; }
    .narrow-only { display: grid; }
    /* 銘柄ごとの表(項目 | 値)は2列のまま。項目の列を細めにして値を読みやすく */
    .kv th { width: 45%; font-weight: 400; background: transparent; }
    .kv td { white-space: normal; }
    label { font-size: 14px; }
    .hero, .hero.rest { grid-template-columns: minmax(0, 1fr); }
    .hero.rest { grid-template-columns: 52px minmax(0, 1fr); column-gap: 14px; }
    .hero.rest::before { width: 52px; height: 52px; font-size: 22px; }
    .hero.rest .facts { grid-column: 1 / -1; }
    .verdict { font-size: 26px; }
    .facts { grid-template-columns: 1fr 1fr; }
    .facts div:first-child { grid-column: 1 / -1; }
  }
</style>
