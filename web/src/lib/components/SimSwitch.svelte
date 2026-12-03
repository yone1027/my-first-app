<script lang="ts">
  /** スマホの「判定表|買いシミュレーション」の切り替え(基本設計書 §4.2。960px 未満だけ出す)。 */
  let { at } = $props<{ at: 'verdicts' | 'sim' }>();
</script>

<nav class="seg sim-switch" aria-label="判定表の切り替え">
  <a href="/weekly/verdicts" class:on={at === 'verdicts'} aria-current={at === 'verdicts' ? 'page' : undefined}>判定表</a>
  <a href="/sim" class:on={at === 'sim'} aria-current={at === 'sim' ? 'page' : undefined}>買いシミュレーション</a>
</nav>

<style>
  .sim-switch { display: none; }
  @media (max-width: 959px) {
    .sim-switch { display: flex; width: 100%; margin-bottom: 12px; }
    .sim-switch > a { flex: 1; justify-content: center; font-size: 14px; }
  }
</style>
