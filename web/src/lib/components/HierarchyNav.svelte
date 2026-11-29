<script lang="ts">
  /** お金の流れの階層ナビ(要件 F1-6)。①日本市場 → ②市場区分 → ③業種。 */
  let { at = 1, period = '13w', scope = 'all' } = $props();
  const steps = $derived([
    { n: 1, label: '① 日本市場', href: `/market?period=${period}` },
    { n: 2, label: '② 市場区分', href: `/market/segments?period=${period}` },
    { n: 3, label: '③ 業種', href: `/market/sectors?period=${period}&scope=${scope}` }
  ]);
</script>

<nav class="seg steps" aria-label="お金の流れの階層">
  {#each steps as step}
    <a href={step.href} class:on={step.n === at} aria-current={step.n === at ? 'step' : undefined}>{step.label}</a>
  {/each}
</nav>

<style>
  .steps { margin-bottom: 4px; }
</style>
