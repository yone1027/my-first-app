<script lang="ts">
  /** G-25 買いシミュレーション(基本設計書 §5.10、詳細設計書 §14.7)。
   *  判定表から記録した買いの注文と、その後どうなったか。全期間の一覧なので基準日は選ばない。 */
  import { onMount } from 'svelte';
  import Cautions from '$lib/components/Cautions.svelte';
  import SimDots from '$lib/components/SimDots.svelte';
  import SimForm from '$lib/components/SimForm.svelte';
  import SimSwitch from '$lib/components/SimSwitch.svelte';
  import { api, ApiFailure, type SimOrder, type SimOrders } from '$lib/api';
  import { dateShort, int, monthDay, monthDayWeekday, price, ratioPct, stamp } from '$lib/format';
  import { REASON_LABEL } from '$lib/labels';
  import { calc, FIELD_LABEL, FILTERS, matches, round1, stateOf, STATE_LABEL, summarize, type SimFilter, type SimState } from '$lib/sim';

  let data = $state<SimOrders | null>(null);
  let failure = $state<string | null>(null);
  let filterBy = $state<SimFilter>('all');
  let openId = $state<string | null>(null);
  let editing = $state<SimOrder | null>(null);
  let toast = $state<string | null>(null);
  let busy = $state(false);

  async function load() {
    try {
      data = await api.simOrders();
      failure = null;
    } catch (e) {
      const f = e instanceof ApiFailure ? e : new ApiFailure(0, { error: 'network' });
      failure = f.body.error === 'sim_disabled' ? '買いシミュレーションの設定がありません' : '記録を読み込めませんでした';
    }
  }
  onMount(load);

  const orders = $derived(data?.orders ?? []);
  const summary = $derived(summarize(orders));
  const shown = $derived(orders.filter((o) => matches(o, filterBy)));

  function say(text: string) {
    toast = text;
    setTimeout(() => (toast = toast === text ? null : toast), 3000);
  }

  function resultText(o: SimOrder, s: SimState): string {
    const r = o.result;
    if (s === 'canceled') return `${monthDay(o.canceled_at?.slice(0, 10))} 取り消し`;
    if (s === 'pending') return '直したあと、まだ判定していません';
    if (s === 'ordering') return `${monthDay(o.order_end)} まで`;
    if (s === 'unfilled') return '指値に届かず';
    if (s === 'unknown') return r?.note ?? '判定できません';
    if (s === 'holding') return `${ratioPct(r?.ret, 1, true)} ・ ${r?.days_held ?? 0}日目`;
    return `${ratioPct(r?.ret, 1, true)} ・ ${REASON_LABEL[r?.reason ?? ''] ?? ''}`;
  }

  function settleText(o: SimOrder, s: SimState): string | null {
    const r = o.result;
    if (!r?.fill_date || s === 'pending' || s === 'canceled') return null;
    const fill = `${dateShort(r.fill_date)} に ${price(r.fill_price)}円で約定`;
    if (s === 'holding') return `${fill} ・ ${dateShort(r.last_date)} の終値 ${price(r.last_close)}円`;
    return `${fill} → ${dateShort(r.exit_date)} に ${price(r.exit_price)}円で${REASON_LABEL[r.reason ?? ''] ?? '決済'}(${r.days_held}営業日)`;
  }

  function changeText(changes: Record<string, unknown>): string {
    return Object.entries(changes)
      .map(([k, v]) => {
        const [before, after] = v as [unknown, unknown];
        const show = (x: unknown) => (typeof x === 'number' ? int(x) : typeof x === 'string' && /^\d{4}-/.test(x) ? monthDay(x) : String(x || '(空)'));
        return k.endsWith('_note') ? `${FIELD_LABEL[k]}を直した` : `${FIELD_LABEL[k] ?? k} ${show(before)} → ${show(after)}`;
      })
      .join('、');
  }

  const ACTION_LABEL = { create: '記録', edit: '直した', cancel: '取り消し', restore: '元に戻した' };

  async function toggleCancel(o: SimOrder) {
    if (busy) return;
    const cancel = !o.canceled_at;
    if (cancel && !confirm('この記録を取り消しますか。一覧と集計から外れます。記録は残ります。')) return;
    busy = true;
    try {
      await (cancel ? api.simCancel(o.id, o.version) : api.simRestore(o.id, o.version));
      say(cancel ? '取り消しました' : '元に戻しました');
    } catch (e) {
      const f = e instanceof ApiFailure ? e : new ApiFailure(0, { error: 'network' });
      say(f.body.error === 'conflict' ? 'ほかの端末で直されています。開き直しました' : '保存できませんでした。時間をおいてもう一度押してください');
    } finally {
      busy = false;
      await load();
    }
  }

  async function saved(order: SimOrder | null) {
    editing = null;
    if (order) say('直しました。次の土曜に判定し直します');
    await load();
  }
</script>

<SimSwitch at="sim" />

<div class="page-head">
  <h1>買いシミュレーション</h1>
  {#if data}<span class="muted">{summary.active} 件{#if summary.canceled}(取り消し {summary.canceled} 件を除く){/if}</span>{/if}
  <div class="grow"></div>
  {#if data}<span class="muted">結果の判定 {data.judged_at ? `${monthDayWeekday(data.judged_at.slice(0, 10))} ${data.judged_at.slice(11, 16)}` : 'まだありません'}</span>{/if}
</div>

{#if failure}
  <p class="notice notice--warn">{failure}</p>
{:else if !data}
  <p class="muted">読み込み中…</p>
{:else}
  <div class="sum">
    <section class="card">
      <h2>約定率</h2>
      <p class="big">{summary.decided ? Math.round((summary.filled / summary.decided) * 100) : '—'}<small>%</small></p>
      <p class="muted">約定したかが決まった {summary.decided} 件のうち {summary.filled} 件</p>
    </section>
    <section class="card">
      <h2>勝ち・負け</h2>
      <p class="big">{summary.win}<small>勝</small> {summary.lose}<small>敗</small></p>
      <p class="muted">目標 {summary.reasons.target} ・ 損切り {summary.reasons.stop} ・ 期限 {summary.reasons.time}</p>
    </section>
    <section class="card wide-only">
      <h2>平均リターン</h2>
      <p class="big" class:plus={(summary.meanRet ?? 0) > 0} class:minus={(summary.meanRet ?? 0) < 0}>{summary.meanRet == null ? '—' : ratioPct(summary.meanRet, 1, true).replace('%', '')}<small>%</small></p>
      <p class="muted">決済した {summary.settled} 件。手数料は含めない</p>
    </section>
    <section class="card wide-only">
      <h2>いま動いている注文</h2>
      <p class="big">{summary.ordering + summary.holding}<small>件</small></p>
      <p class="muted">注文中 {summary.ordering} ・ 保有中 {summary.holding}</p>
    </section>
  </div>

  <section class="card list">
    <div class="list-head">
      <div class="chips" role="group" aria-label="状態で絞り込む">
        {#each FILTERS as f}
          <button type="button" class="chip" aria-pressed={filterBy === f.value} onclick={() => (filterBy = f.value)}>{f.label}</button>
        {/each}
      </div>
      <span class="muted">新しい順</span>
    </div>

    {#if orders.length === 0}
      <p class="notice">まだ記録がありません。手法ごとの判定表で銘柄を開き、「＋ 買いの注文を記録する」から記録します。</p>
    {:else if shown.length === 0}
      <p class="notice">この状態の記録はありません。</p>
    {/if}

    {#if shown.length}
      <div class="thead" aria-hidden="true">
        <span>入力日</span><span>銘柄</span><span class="r">指値</span><span class="r">損切り</span><span class="r">目標</span>
        <span class="r">R:R</span><span class="r">株数</span><span>状態</span><span>結果</span><span></span>
      </div>
    {/if}
    <ul class="rows">
      {#each shown as o (o.id)}
        {@const s = stateOf(o)}
        {@const c = calc(o, o.snapshot.close)}
        <li class:open={openId === o.id} class:canceled={s === 'canceled'}>
          <button type="button" class="line" aria-expanded={openId === o.id} onclick={() => (openId = openId === o.id ? null : o.id)}>
            <span class="when">{monthDay(o.created_at.slice(0, 10))}</span>
            <span class="name"><span class="code">{o.code}</span><b>{o.name}</b></span>
            <span class="px"><small>指値</small>{price(o.entry)}</span>
            <span class="px"><small>損切り</small>{price(o.stop)}</span>
            <span class="px"><small>目標</small>{price(o.target)}</span>
            <span class="px"><small>R:R</small>{c.rr == null ? '—' : round1(c.rr).toFixed(1)}</span>
            <span class="px"><small>株数</small>{int(o.shares)}</span>
            <span class="state">
              <span class="st st-{s}">{STATE_LABEL[s]}</span>
              {#if o.edited_after_start}<span class="edited" title="注文が始まったあとに値段などを直した記録">直した</span>{/if}
            </span>
            <span class="res" class:plus={(o.result?.ret ?? 0) > 0 && (s === 'win' || s === 'holding')} class:minus={(o.result?.ret ?? 0) < 0 && (s === 'lose' || s === 'holding')}>{resultText(o, s)}</span>
            <span class="chev" aria-hidden="true">›</span>
          </button>

          {#if openId === o.id}
            <div class="detail">
              <div class="panel">
                <h3>結果</h3>
                <p>{settleText(o, s) ?? resultText(o, s)}</p>
                <h3>記録した時点の判定(基準日 {monthDayWeekday(o.base_date)})</h3>
                <SimDots snapshot={o.snapshot} size={24} />
                <p class="muted">終値 {price(o.snapshot.close)}円 ・ 指値は終値から {ratioPct(c.fromClose, 1, true)}</p>
                <h3>注文の条件</h3>
                <p>有効期間 {monthDay(o.order_start)}〜{monthDay(o.order_end)} ・ 最長 {o.hold_days}営業日 ・ 損失の見込み {c.loss == null ? '—' : `${int(c.loss)}円`}</p>
                {#if o.basis_note || o.reason_note}
                  <h3>メモ</h3>
                  {#if o.basis_note}<p class="memo"><span class="muted">根拠</span> {o.basis_note}</p>{/if}
                  {#if o.reason_note}<p class="memo"><span class="muted">理由</span> {o.reason_note}</p>{/if}
                {/if}
              </div>
              <div class="panel">
                <h3>直した履歴</h3>
                <ul class="hist">
                  {#each o.history as h}
                    <li>{stamp(h.at)} {ACTION_LABEL[h.action]}{#if h.action === 'edit'} ・ {changeText(h.changes)}{/if}<span class="muted">({h.via === 'mac' ? 'Mac' : 'クラウド'})</span></li>
                  {/each}
                </ul>
                <div class="acts">
                  {#if s !== 'canceled'}
                    <button type="button" class="edit" onclick={() => (editing = o)}>直す</button>
                    <button type="button" class="cancel" disabled={busy} onclick={() => toggleCancel(o)}>取り消す</button>
                  {:else}
                    <button type="button" disabled={busy} onclick={() => toggleCancel(o)}>元に戻す</button>
                  {/if}
                </div>
                <p class="muted">直すと、次の判定(土曜)で、直したあとの値段で判定し直します。</p>
              </div>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}

<Cautions extra={[
  '件数が少ないうちは、偶然の影響が大きく出ます。',
  '判定のルールは推奨銘柄の成績と同じです。同じ日に目標と損切りの両方に届いたら損切りとします。リターンは手数料を含みません。',
  '実際の発注はしていません。'
]} />

{#if editing}
  <SimForm mode={{ kind: 'edit', order: editing }} onclose={() => (editing = null)} onsaved={saved} />
{/if}

{#if toast}<p class="toast" role="status">{toast}</p>{/if}

<style>
  .sum { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--gap); margin-bottom: var(--gap); }
  .sum .card { margin: 0; display: grid; gap: 4px; align-content: start; }
  .sum p { margin: 0; }
  .plus { color: var(--up); }
  .minus { color: var(--down); }
  .list-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }
  .rows { list-style: none; margin: 0; padding: 0; }
  .thead, .line { grid-template-columns: 44px minmax(0, 1.6fr) repeat(5, minmax(0, 0.7fr)) 120px minmax(0, 1.4fr) 16px; }
  .thead { display: grid; gap: 10px; padding: 6px 8px; font-size: 12px; color: var(--text-muted); border-bottom: 1px solid var(--border); }
  .thead .r { text-align: right; }
  .rows > li { border-top: 1px solid var(--border); }
  .rows > li:first-child { border-top: 0; }
  .rows > li.open { background: var(--surface-alt); border-radius: var(--radius-s); border-top-color: transparent; }
  .rows > li.open + li { border-top-color: transparent; }
  .line {
    width: 100%;
    display: grid;
    align-items: center;
    gap: 10px;
    padding: 10px 8px;
    border: 0;
    border-radius: var(--radius-s);
    background: transparent;
    text-align: left;
    font-size: 13.5px;
  }
  .line:hover { background: var(--surface-alt); }
  .when { color: var(--text-muted); font-variant-numeric: tabular-nums; }
  .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .code { color: var(--text-muted); margin-right: 6px; }
  .px { text-align: right; font-variant-numeric: tabular-nums; }
  .px small { display: none; }
  .state { display: inline-flex; gap: 4px; align-items: center; }
  .st { display: inline-block; min-width: 64px; text-align: center; font-size: 12px; font-weight: 700; border-radius: var(--pill); padding: 2px 10px; }
  .st-ordering, .st-pending { background: var(--neutral-bg); color: var(--neutral-fg); }
  .st-holding { background: var(--accent-soft); color: var(--accent); }
  .st-win { background: var(--buy-bg); color: var(--buy-fg); }
  .st-lose { background: var(--sell-bg); color: var(--sell-fg); }
  .st-unfilled, .st-unknown { background: var(--surface); color: var(--unknown-fg); border: 1px solid var(--border-strong); }
  .st-canceled { background: var(--surface); color: var(--unknown-fg); border: 1px dashed var(--border-strong); font-weight: 500; }
  .edited { font-size: 11px; font-weight: 700; color: var(--conflict-fg); background: var(--conflict-bg); border-radius: var(--pill); padding: 1px 8px; }
  .res { color: var(--text-sub); font-size: 13px; }
  li.canceled .name b, li.canceled .px { text-decoration: line-through; color: var(--text-muted); }
  .chev { color: var(--text-muted); font-size: 18px; transition: transform 0.15s; }
  li.open .chev { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }

  .detail { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 12px; padding: 4px 12px 14px; overflow-wrap: anywhere; }
  .panel { background: var(--surface); border-radius: var(--radius-s); padding: 12px 14px; display: grid; gap: 6px; align-content: start; }
  .panel h3 { margin: 6px 0 0; font-size: 13px; }
  .panel h3:first-child { margin-top: 0; }
  .panel p { margin: 0; font-size: 13px; }
  .memo { white-space: pre-wrap; }
  .hist { list-style: none; margin: 0; padding: 0; font-size: 13px; }
  .hist li { padding: 4px 0; border-top: 1px solid var(--border); }
  .hist li:first-child { border-top: 0; }
  .hist .muted { margin-left: 4px; }
  .acts { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 6px; }
  .acts .edit { border-color: var(--accent); color: var(--accent); font-weight: 700; }
  .acts .cancel { color: var(--buy-fg); }
  .toast {
    position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 60;
    background: var(--text); color: #fff; border-radius: var(--pill); padding: 10px 20px; font-size: 14px; margin: 0;
  }

  @media (max-width: 1100px) {
    .sum { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 767px) {
    .sum { gap: 10px; margin-bottom: 12px; }
    .sum .wide-only { display: none; }
    /* 1件を1枚のカードに: 1行目に銘柄と状態、2行目に値段の3つ、3行目に記録した日と結果 */
    .thead { display: none; }
    .rows > li { border: 0; background: var(--surface-alt); border-radius: var(--radius-s); margin-bottom: 8px; }
    .line { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px 8px; padding: 12px; font-size: 14px; }
    .name { grid-column: 1 / 3; grid-row: 1; white-space: normal; }
    .name b { font-size: 16px; }
    .state { grid-column: 3; grid-row: 1; justify-self: end; }
    .px { text-align: left; background: var(--surface); border-radius: 10px; padding: 4px 8px; }
    .px small { display: block; color: var(--text-muted); font-size: 12px; }
    .px:nth-of-type(6), .px:nth-of-type(7) { display: none; }
    .when { grid-column: 1; grid-row: 3; font-size: 13px; }
    .res { grid-column: 2 / 4; grid-row: 3; text-align: right; }
    .chev { display: none; }
    .detail { grid-template-columns: minmax(0, 1fr); padding: 0 8px 10px; }
    .toast { bottom: 96px; }
  }
</style>
