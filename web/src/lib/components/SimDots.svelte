<script lang="ts">
  /** 記録した時点の5つの丸と買いの数(G-21 の丸と同じ見た目。詳細設計書 §14.7)。 */
  import type { SimSnapshot } from '../api';
  import { METHOD_INITIAL, METHOD_NAME, METHOD_ORDER, VERDICT_LABEL, VERDICT_VARS } from '../labels';

  let { snapshot, size = 26 } = $props<{ snapshot: SimSnapshot; size?: number }>();

  function title(key: string): string {
    const m = snapshot.methods[key];
    const verdict = VERDICT_LABEL[m?.verdict ?? 'unknown'] ?? '判定不能';
    return `${METHOD_NAME[key]}: ${verdict}${m?.phase ? `(${m.phase})` : ''}`;
  }
  const colors = (key: string) => VERDICT_VARS[snapshot.methods[key]?.verdict ?? 'unknown'] ?? VERDICT_VARS.unknown;
</script>

<span class="dots" style="--size: {size}px">
  {#each METHOD_ORDER as key}
    {@const c = colors(key)}
    <i title={title(key)} aria-label={title(key)} class:unknown={(snapshot.methods[key]?.verdict ?? 'unknown') === 'unknown'} style="background: {c.bg}; color: {c.fg}">{METHOD_INITIAL[key]}</i>
  {/each}
  <span class="count" class:many={snapshot.buy_count >= 3}>買い {snapshot.buy_count}</span>
</span>

<style>
  .dots { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 5px; }
  i {
    width: var(--size);
    height: var(--size);
    border-radius: 50%;
    display: inline-grid;
    place-items: center;
    font-style: normal;
    font-size: 11px;
    font-weight: 700;
  }
  i.unknown { border: 1px solid var(--border-strong); }
  .count { margin-left: 4px; font-size: 12px; font-weight: 700; border-radius: var(--pill); padding: 1px 10px; background: var(--surface-alt); color: var(--text-sub); }
  .count.many { background: var(--buy-bg); color: var(--buy-fg); }
</style>
