<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { pages } from '../shared/protocol.mjs'
import AiPanel from './components/AiPanel.vue'

const route = useRoute()
const currentTitle = computed(() => pages.find((page) => page.path === route.path)?.title ?? '首页')
</script>

<template>
  <div class="shell">
    <header class="header">
      <div>
        <p class="eyebrow">AI CONTROL DEMO</p>
        <h1>用一句话，切换页面。</h1>
        <p class="muted">三个文字页面，只测试 AI 理解与页面控制。</p>
      </div>
      <span class="current">当前：{{ currentTitle }}</span>
    </header>
    <nav class="navigation" aria-label="页面导航">
      <RouterLink v-for="page in pages" :key="page.id" :to="page.path">{{ page.title }}</RouterLink>
    </nav>
    <main class="content">
      <RouterView />
      <AiPanel />
    </main>
    <footer class="footer">语音由遥控器与配套听写工具转成文字；本 Demo 接收文字并执行 AI 指令。</footer>
  </div>
</template>

