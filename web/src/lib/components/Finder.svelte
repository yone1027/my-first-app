<script lang="ts">
  /** 銘柄の検索(基本設計書 §4.5)。選ぶと判定表のその銘柄を開く(§8.6 の 4)。 */
  import { goto } from '$app/navigation';
  import { api, type SearchHit } from '../api';

  let query = $state('');
  let hits = $state<SearchHit[]>([]);
  let open = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function search() {
    clearTimeout(timer);
    const q = query.trim();
    if (!q) {
      hits = [];
      open = false;
      return;
    }
    timer = setTimeout(async () => {
      try {
        hits = await api.search(q);
        open = hits.length > 0;
      } catch {
        hits = [];
        open = false;
      }
    }, 150);
  }

  async function pick(hit: SearchHit) {
    open = false;
    query = '';
    await goto(`/weekly/verdicts?code=${hit.code}`);
  }
</script>

<div class="finder">
  <input
    type="search"
    placeholder="コード・社名で検索"
    aria-label="銘柄の検索"
    bind:value={query}
    oninput={search}
    onfocus={() => (open = hits.length > 0)}
  />
  {#if open}
    <ul class="hits">
      {#each hits as hit}
        <li>
          <button type="button" onclick={() => pick(hit)}>
            <span class="code">{hit.code}</span>
            <span class="name">{hit.name}</span>
            {#if !hit.in_universe}<span class="muted">対象外</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .finder { position: relative; width: 100%; }
  .finder input { width: 100%; min-width: 0; border-color: transparent; background: var(--surface-alt); }
  .finder input:focus { border-color: var(--accent); background: var(--surface); }
  .hits {
    position: absolute;
    left: 0;
    top: 50px;
    z-index: 30;
    margin: 0;
    padding: 6px;
    list-style: none;
    background: var(--surface);
    border-radius: var(--radius-s);
    min-width: 100%;
    width: max-content;
    max-width: min(360px, 90vw);
    box-shadow: 0 8px 28px rgba(31, 120, 109, 0.16);
  }
  .hits button {
    width: 100%;
    text-align: left;
    border: 0;
    border-radius: var(--radius-s);
    background: transparent;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .hits button:hover { background: var(--surface-alt); }
  .hits .code { font-variant-numeric: tabular-nums; color: var(--text-muted); }
</style>
