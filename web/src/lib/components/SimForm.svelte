<script lang="ts">
  /** 注文の入力(基本設計書 §5.11、詳細設計書 §14.7)。
   *  PC は画面の右から出し、スマホ(768px 未満)は画面いっぱいに出す。入力の途中の値は保存しない。 */
  import { onMount } from 'svelte';
  import SimDots from './SimDots.svelte';
  import { api, ApiFailure, type SimInput, type SimNew, type SimOrder, type SimSnapshot } from '../api';
  import { int, monthDayWeekday, price, ratioPct } from '../format';
  import { SEGMENT_LABEL } from '../labels';
  import { shares as sharesFor } from '../shares';
  import { calc, LIMITS, parseNumber, round1, validate, type SimDraft } from '../sim';

  type Mode = { kind: 'new'; code: string } | { kind: 'edit'; order: SimOrder };
  let { mode, onclose, onsaved } = $props<{
    mode: Mode;
    onclose: () => void;
    /** 保存したとき(order)と、ほかの端末で直されていて開き直すとき(null) */
    onsaved: (order: SimOrder | null) => void;
  }>();

  let dialog: HTMLDialogElement;
  let info = $state<{ code: string; name: string; base_date: string; snapshot: SimSnapshot; min_start: string | null } | null>(null);
  let loadError = $state<string | null>(null);
  let text = $state({ entry: '', stop: '', target: '', shares: '', hold_days: '20', order_start: '', order_end: '', basis_note: '', reason_note: '' });
  let errors = $state<Record<string, string>>({});
  let message = $state<string | null>(null);
  let conflict = $state(false);
  let saving = $state(false);
  let capital = $state('');

  const editing = $derived(mode.kind === 'edit');

  onMount(() => {
    dialog.showModal();
    if (mode.kind === 'edit') {
      const o = mode.order;
      info = { code: o.code, name: o.name, base_date: o.base_date, snapshot: o.snapshot, min_start: null };
      text = {
        entry: String(o.entry), stop: String(o.stop), target: String(o.target), shares: String(o.shares),
        hold_days: String(o.hold_days), order_start: o.order_start, order_end: o.order_end,
        basis_note: o.basis_note, reason_note: o.reason_note
      };
    } else {
      api
        .simNew(mode.code)
        .then((n: SimNew) => {
          info = { code: n.code, name: n.name, base_date: n.base_date, snapshot: n.snapshot, min_start: n.min_start };
          text = { ...text, hold_days: String(n.defaults.hold_days), order_start: n.defaults.order_start, order_end: n.defaults.order_end };
        })
        .catch((e: ApiFailure) => {
          loadError = e.body?.error === 'not_in_latest' ? 'この銘柄は最新の判定表にありません' : failureText(e);
        });
    }
  });

  const draft = $derived<SimDraft>({
    entry: parseNumber(text.entry),
    stop: parseNumber(text.stop),
    target: parseNumber(text.target),
    shares: parseNumber(text.shares),
    hold_days: parseNumber(text.hold_days),
    order_start: text.order_start,
    order_end: text.order_end,
    basis_note: text.basis_note,
    reason_note: text.reason_note
  });
  const close = $derived(info?.snapshot.close ?? null);
  const c = $derived(calc(draft, close));
  const rr = $derived(c.rr == null ? null : round1(c.rr));
  const guide = $derived(sharesFor(parseNumber(capital), draft.entry, draft.stop));

  function failureText(e: ApiFailure): string {
    if (e.body?.error === 'sim_disabled') return '買いシミュレーションの設定がありません';
    return '保存できませんでした。時間をおいてもう一度押してください';
  }

  function focusField(key: string) {
    document.getElementById(`sim-${key}`)?.focus();
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!info || saving) return;
    message = null;
    conflict = false;
    errors = validate(draft, editing ? null : info.min_start);
    const first = Object.keys(errors)[0];
    if (first) return focusField(first);

    const values: SimInput = {
      entry: draft.entry!, stop: draft.stop!, target: draft.target!, shares: draft.shares!, hold_days: draft.hold_days!,
      order_start: draft.order_start, order_end: draft.order_end,
      basis_note: draft.basis_note.trim(), reason_note: draft.reason_note.trim()
    };
    saving = true;
    try {
      let saved: SimOrder;
      if (mode.kind === 'edit') {
        const before = mode.order;
        const changed = Object.fromEntries(
          (Object.keys(values) as (keyof SimInput)[]).filter((k) => values[k] !== before[k]).map((k) => [k, values[k]])
        ) as Partial<SimInput>;
        saved = Object.keys(changed).length ? await api.simEdit(before.id, before.version, changed) : before;
      } else {
        saved = await api.simCreate({ ...values, code: info.code, base_date: info.base_date });
      }
      onsaved(saved);
    } catch (e) {
      const f = e instanceof ApiFailure ? e : new ApiFailure(0, { error: 'network' });
      if (f.status === 400 && f.body.fields && Object.keys(f.body.fields).length) {
        errors = f.body.fields;
        focusField(Object.keys(errors)[0]);
      } else if (f.body.error === 'conflict') {
        conflict = true;
        message = 'ほかの端末で直されています。開き直してください';
      } else if (f.body.error === 'not_latest') {
        message = '判定表が新しい週に更新されました。開き直してください';
      } else {
        message = failureText(f);
      }
    } finally {
      saving = false;
    }
  }

  const pctText = (v: number | null) => (v == null ? '—' : ratioPct(v, 1, true));
</script>

<dialog bind:this={dialog} class="sheet" aria-labelledby="sim-title" onclose={onclose}>
  <form onsubmit={submit} novalidate>
    <header>
      <h2 id="sim-title">{editing ? '注文を直す' : '買いの注文を記録'}</h2>
      <button type="button" class="x" aria-label="閉じる" onclick={() => dialog.close()}>✕</button>
    </header>

    <div class="body">
      {#if loadError}
        <p class="notice notice--warn">{loadError}</p>
      {:else if !info}
        <p class="muted">読み込み中…</p>
      {:else}
        <!-- (1) 銘柄(入力しない) -->
        <section class="stock">
          <p><span class="code">{info.code}</span><b>{info.name}</b>
            <span class="muted">{SEGMENT_LABEL[info.snapshot.market ?? ''] ?? info.snapshot.market ?? ''}{#if info.snapshot.sector_name} ・ {info.snapshot.sector_name}{/if}</span></p>
          <p class="muted">基準日 {monthDayWeekday(info.base_date)} の終値 <b class="close">{close == null ? '—' : `${price(close)}円`}</b></p>
          <SimDots snapshot={info.snapshot} />
          {#if editing}<p class="muted">銘柄と、記録した時点の判定は変えられません。</p>{/if}
        </section>

        <!-- (2) 注文の値段 -->
        <section>
          <h3>注文の値段</h3>
          <div class="prices">
            <div class="f">
              <label for="sim-entry">買いの指値</label>
              <div class="box" class:bad={errors.entry}><input id="sim-entry" inputmode="decimal" autocomplete="off" bind:value={text.entry} aria-invalid={!!errors.entry} /><span>円</span></div>
              <span class="hint" class:err={errors.entry}>{errors.entry ?? `終値から ${pctText(c.fromClose)}`}</span>
            </div>
            <div class="f">
              <label for="sim-stop">損切り(逆指値)</label>
              <div class="box" class:bad={errors.stop}><input id="sim-stop" inputmode="decimal" autocomplete="off" bind:value={text.stop} aria-invalid={!!errors.stop} /><span>円</span></div>
              <span class="hint" class:err={errors.stop}>{errors.stop ?? `指値から ${pctText(c.stopFromEntry)}`}</span>
            </div>
            <div class="f">
              <label for="sim-target">目標(指値売り)</label>
              <div class="box" class:bad={errors.target}><input id="sim-target" inputmode="decimal" autocomplete="off" bind:value={text.target} aria-invalid={!!errors.target} /><span>円</span></div>
              <span class="hint" class:err={errors.target}>{errors.target ?? `指値から ${pctText(c.targetFromEntry)}`}</span>
            </div>
          </div>
          <div class="calc" class:low={rr != null && rr < LIMITS.rrGoal}>
            <span class="rr">{rr == null ? '—' : rr.toFixed(1)}<small>R:R</small></span>
            <p>リスク {c.risk == null ? '—' : ratioPct(c.risk, 1)} ・ リワード {c.reward == null ? '—' : ratioPct(c.reward, 1)}</p>
            {#if rr != null && rr >= LIMITS.rrGoal}<p class="good">✓ R:R は3以上です(本書の前提)</p>{/if}
          </div>
          {#if rr != null && rr < LIMITS.rrGoal}
            <p class="notice notice--warn">R:R が3未満です(本書の前提)。このままでも記録はできます。</p>
          {/if}
          {#if draft.entry != null && close != null && draft.entry > close}
            <p class="notice">指値が基準日の終値より上です。寄り付きですぐ買える値段です。</p>
          {/if}
        </section>

        <!-- 期間と株数 -->
        <section>
          <h3>期間と株数</h3>
          <div class="two">
            <div class="f">
              <label for="sim-order_start">注文の開始日</label>
              <input id="sim-order_start" type="date" class:bad={errors.order_start} bind:value={text.order_start} min={info.min_start ?? undefined} />
              {#if errors.order_start}<span class="hint err">{errors.order_start}</span>{/if}
            </div>
            <div class="f">
              <label for="sim-order_end">注文の終了日</label>
              <input id="sim-order_end" type="date" class:bad={errors.order_end} bind:value={text.order_end} min={text.order_start || undefined} />
              {#if errors.order_end}<span class="hint err">{errors.order_end}</span>{/if}
            </div>
            <div class="f">
              <label for="sim-hold_days">最長の保有</label>
              <div class="box" class:bad={errors.hold_days}><input id="sim-hold_days" inputmode="numeric" bind:value={text.hold_days} /><span>営業日</span></div>
              {#if errors.hold_days}<span class="hint err">{errors.hold_days}</span>{/if}
            </div>
            <div class="f">
              <label for="sim-shares">株数(100株単位)</label>
              <div class="box" class:bad={errors.shares}><input id="sim-shares" inputmode="numeric" autocomplete="off" bind:value={text.shares} /><span>株</span></div>
              <span class="hint" class:err={errors.shares}>{errors.shares ?? `損失の見込み ${c.loss == null ? '—' : `${int(c.loss)}円`}`}</span>
            </div>
          </div>
          <details class="fold guide">
            <summary>株数の目安を計算する(資金は保存しません)</summary>
            <div class="two">
              <div class="f">
                <label for="sim-capital">資金</label>
                <div class="box"><input id="sim-capital" inputmode="numeric" autocomplete="off" bind:value={capital} /><span>円</span></div>
              </div>
              <p class="guide-out">
                {#if guide.unitShares != null && guide.perShare}
                  上限 {int(guide.riskLimit)}円 ÷ {int(guide.perShare)}円<br /><b>= {int(guide.unitShares)}株</b> まで
                {:else}
                  <span class="muted">資金と、指値・損切りを入れると出ます</span>
                {/if}
              </p>
            </div>
          </details>
        </section>

        <!-- メモ -->
        <section class="two">
          <div class="f">
            <label for="sim-basis_note">値段の根拠(空欄でも可)</label>
            <textarea id="sim-basis_note" bind:value={text.basis_note} maxlength={LIMITS.noteMax}></textarea>
            {#if errors.basis_note}<span class="hint err">{errors.basis_note}</span>{/if}
          </div>
          <div class="f">
            <label for="sim-reason_note">選んだ理由(空欄でも可)</label>
            <textarea id="sim-reason_note" bind:value={text.reason_note} maxlength={LIMITS.noteMax}></textarea>
            {#if errors.reason_note}<span class="hint err">{errors.reason_note}</span>{/if}
          </div>
        </section>
      {/if}
    </div>

    <footer>
      {#if message}
        <p class="notice notice--warn msg" role="alert">
          {message}
          {#if conflict}<button type="button" onclick={() => onsaved(null)}>開き直す</button>{/if}
        </p>
      {/if}
      <div class="actions">
        <button type="submit" class="primary" disabled={!info || saving}>{saving ? '保存中…' : editing ? '直す' : '記録する'}</button>
        <button type="button" onclick={() => dialog.close()}>やめる</button>
        <span class="muted note">結果は毎週土曜に判定します</span>
      </div>
    </footer>
  </form>
</dialog>

<style>
  .sheet {
    margin: 0 0 0 auto;
    height: 100dvh;
    max-height: 100dvh;
    width: min(560px, 100vw);
    max-width: 100vw;
    padding: 0;
    border: 0;
    border-radius: 22px 0 0 22px;
    background: var(--surface);
    color: var(--text);
    box-shadow: -6px 0 30px rgba(31, 120, 109, 0.18);
  }
  .sheet::backdrop { background: rgba(43, 58, 53, 0.32); }
  form { display: flex; flex-direction: column; height: 100%; }
  header { display: flex; align-items: center; gap: 12px; padding: 18px 22px 10px; }
  header h2 { margin: 0; font-size: 20px; font-weight: 800; }
  .x { margin-left: auto; width: 44px; padding: 0; font-size: 17px; }
  .body { flex: 1; overflow-y: auto; padding: 0 22px 16px; display: grid; gap: 18px; align-content: start; }
  section { display: grid; gap: 8px; min-width: 0; }
  h3 { margin: 0; }
  .stock { background: var(--surface-alt); border-radius: var(--radius-s); padding: 12px 14px; gap: 6px; }
  .stock p { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
  .stock b { font-size: 16px; }
  .code { color: var(--text-muted); }
  .close { font-size: 15px !important; color: var(--text); }
  .prices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .f { display: grid; gap: 4px; min-width: 0; align-content: start; }
  .f label { font-size: 12px; color: var(--text-muted); }
  .box { display: flex; align-items: center; gap: 6px; min-height: 44px; border: 1px solid var(--border-strong); border-radius: var(--radius-s); padding: 0 12px; background: var(--surface); }
  .box:focus-within { outline: 2px solid var(--accent); outline-offset: 1px; }
  .box input { border: 0; padding: 0; min-height: 40px; width: 0; flex: 1; min-width: 0; text-align: right; font-weight: 700; font-size: 16px; background: transparent; border-radius: 0; }
  .box input:focus-visible { outline: none; }
  .box span { font-size: 12px; color: var(--text-muted); }
  .bad, .box.bad { border-color: var(--buy-fg) !important; }
  input[type='date'] { border-radius: var(--radius-s); width: 100%; }
  .hint { font-size: 12px; color: var(--text-sub); }
  .hint.err { color: var(--buy-fg); font-weight: 700; }
  .calc { display: grid; grid-template-columns: auto 1fr; gap: 2px 18px; align-items: center; background: var(--accent-soft); border-radius: var(--radius-s); padding: 12px 16px; }
  .calc p { margin: 0; font-size: 13px; }
  .rr { grid-row: span 2; font-size: 30px; font-weight: 800; line-height: 1.1; color: var(--accent); font-variant-numeric: tabular-nums; }
  .rr small { display: block; font-size: 12px; font-weight: 500; }
  .calc.low { background: var(--surface-alt); }
  .calc.low .rr { color: var(--buy-fg); }
  .good { color: var(--accent); font-weight: 700; }
  .notice { margin: 0; font-size: 13px; }
  .guide { border: 1px solid var(--border); border-radius: var(--radius-s); padding: 0 14px 4px; }
  .guide summary { font-weight: 700; font-size: 13px; }
  .guide .two { margin: 4px 0 10px; align-items: end; }
  .guide-out { margin: 0; font-size: 13px; }
  textarea { width: 100%; min-height: 64px; border: 1px solid var(--border-strong); border-radius: var(--radius-s); padding: 8px 12px; font: inherit; font-size: 14px; color: var(--text); resize: vertical; }
  footer { border-top: 1px solid var(--border); padding: 12px 22px 18px; display: grid; gap: 10px; }
  .msg { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .primary { background: var(--accent); color: #fff; border-color: var(--accent); font-weight: 700; padding: 0 26px; min-height: 48px; font-size: 15px; }
  .actions .note { margin-left: auto; }

  @media (max-width: 767px) {
    .sheet { width: 100vw; border-radius: 0; }
    header { padding: 12px 12px 8px 16px; }
    .body { padding: 0 16px 16px; }
    .prices { grid-template-columns: minmax(0, 1fr); }
    .box { min-height: 52px; }
    .box input { font-size: 18px; }
    textarea { font-size: 16px; }
    footer { padding: 10px 16px calc(14px + env(safe-area-inset-bottom, 0px)); box-shadow: 0 -2px 14px rgba(31, 120, 109, 0.1); }
    .actions { flex-wrap: nowrap; }
    .actions .primary { flex: 1; order: 2; }
    .actions .note { display: none; }
  }
</style>
