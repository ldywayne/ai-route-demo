<script setup lang="ts">
defineProps<{ page: { id: string; path: string; title: string; description: string } }>()
</script>

<template>
  <section class="page-card" :aria-label="page.title">
    <p class="eyebrow">当前页面</p>
    <h2 data-testid="page-title">{{ page.title }}</h2>
    <code class="route-path">{{ page.path }}</code>
    <p class="description">{{ page.description }}</p>
    <div class="page-note">看到这里的标题与地址变化，就说明页面跳转已实际完成。</div>
  </section>
</template>

