<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef } from 'vue'
import { isNavigationFailure, useRoute, useRouter } from 'vue-router'
import { findPage, validateCommand } from '../../shared/protocol.mjs'

interface Entry {
  id: number
  text: string
  command: string
  result: string
  elapsed: number
  failed: boolean
}

const route = useRoute()
const router = useRouter()
const input = useTemplateRef<HTMLTextAreaElement>('input')
const text = shallowRef('')
const busy = shallowRef(false)
const configured = shallowRef(false)
const configMessage = shallowRef('正在检查模型配置…')
const entries = shallowRef<Entry[]>([])
const error = shallowRef('')
const composing = shallowRef(false)
const examples = ['打开监测页面', '我想看看应急模块', '回到首页', '我现在在哪个页面？', '打开财务页面']
const canSubmit = computed(() => configured.value && !busy.value && !!text.value.trim() && !composing.value)
let request: AbortController | undefined
let mounted = true
let sequence = 0

function focusInput() {
  input.value?.focus()
}

async function checkConfig() {
  try {
    const response = await fetch('/api/health', { signal: AbortSignal.timeout(5000) })
    const data = await response.json()
    if (!response.ok) throw new Error()
    configured.value = data.configured === true
    configMessage.value = configured.value ? '模型已配置 · ' + data.model : '请填写 .env 中的模型地址、密钥和模型名称，然后重启服务。'
  } catch {
    configured.value = false
    configMessage.value = '无法连接 Demo 后端，请检查终端服务。'
  }
}

function fillExample(value: string) {
  text.value = value
  focusInput()
}

function handleEnter(event: KeyboardEvent) {
  if (event.isComposing || composing.value || event.keyCode === 229 || event.shiftKey) return
  event.preventDefault()
  void submit()
}

async function submit() {
  if (!canSubmit.value) return
  const original = text.value.trim()
  const currentPage = findPage(String(route.name))
  if (!currentPage) return
  const started = performance.now()
  const startedPath = route.fullPath
  let commandText = ''
  busy.value = true
  error.value = ''
  request = new AbortController()
  const timer = window.setTimeout(() => request?.abort(), 35000)
  try {
    const response = await fetch('/api/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: original, currentPage: currentPage.id }),
      signal: request.signal,
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || '模型请求失败。')
    const command = validateCommand(data.command)
    commandText = JSON.stringify(command, null, 2)
    if (route.fullPath !== startedPath) throw new Error('等待期间页面已被手动切换，本次指令已作废，请重新发送。')
    let result: string
    if (command.action === 'navigateTo') {
      const target = findPage(command.args!.page)!
      const failure = await router.push(target.path)
      if (isNavigationFailure(failure) && route.path !== target.path) throw new Error('页面跳转未完成。')
      if (route.path !== target.path) throw new Error('页面跳转未完成。')
      result = startedPath === target.path ? '已经在' + target.title + '。' : '已进入' + target.title + '。'
    } else {
      result = command.message!
    }
    entries.value = [{ id: ++sequence, text: original, command: commandText, result, elapsed: Math.round(performance.now() - started), failed: false }, ...entries.value].slice(0, 20)
    text.value = ''
  } catch (cause) {
    const message = cause instanceof Error && cause.name === 'AbortError'
      ? '请求已取消或超时，未执行页面操作。'
      : cause instanceof Error ? cause.message : '请求失败，请重试。'
    error.value = message
    entries.value = [{ id: ++sequence, text: original, command: commandText, result: message, elapsed: Math.round(performance.now() - started), failed: true }, ...entries.value].slice(0, 20)
  } finally {
    window.clearTimeout(timer)
    busy.value = false
    request = undefined
    await nextTick()
    if (mounted) focusInput()
  }
}

function handleShortcut(event: KeyboardEvent) {
  if (event.altKey && event.key.toLowerCase() === 'i') {
    event.preventDefault()
    focusInput()
  }
}

onMounted(() => {
  void checkConfig()
  focusInput()
  window.addEventListener('keydown', handleShortcut)
})
onUnmounted(() => {
  mounted = false
  request?.abort()
  window.removeEventListener('keydown', handleShortcut)
})
</script>

<template>
  <section class="ai-card" aria-labelledby="ai-title">
    <div class="panel-heading">
      <h2 id="ai-title">AI 指令</h2>
      <span class="badge" :class="{ ready: configured }">{{ configured ? '真实模型' : '待配置' }}</span>
    </div>
    <p class="config-message" role="status">{{ configMessage }}</p>
    <form @submit.prevent="submit">
      <label class="input-label" for="instruction">输入或通过遥控器听写一句话</label>
      <textarea
        id="instruction"
        ref="input"
        v-model="text"
        rows="3"
        maxlength="1000"
        :readonly="busy"
        placeholder="例如：帮我打开监测页面"
        @keydown.enter="handleEnter"
        @compositionstart="composing = true"
        @compositionend="composing = false"
      ></textarea>
      <div class="form-actions">
        <span class="hint">Enter 发送 · Shift + Enter 换行 · Alt + I 聚焦</span>
        <button v-if="busy" class="secondary" type="button" @click="request?.abort()">取消</button>
        <button class="primary" type="submit" :disabled="!canSubmit">{{ busy ? 'AI 理解中…' : '发送指令' }}</button>
      </div>
    </form>
    <div class="examples" aria-label="示例指令">
      <button v-for="example in examples" :key="example" class="example" type="button" :disabled="busy" @click="fillExample(example)">{{ example }}</button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="history-heading">
      <h3>执行记录</h3>
      <button v-if="entries.length" class="text-button" type="button" @click="entries = []">清空</button>
    </div>
    <p v-if="!entries.length" class="empty">发送一条指令，查看模型返回和实际执行结果。</p>
    <ol v-else class="history" aria-label="执行记录">
      <li v-for="entry in entries" :key="entry.id" class="history-entry" :class="{ failed: entry.failed }">
        <div class="entry-top"><strong>{{ entry.text }}</strong><span>{{ entry.elapsed }} ms</span></div>
        <p class="entry-result" role="status">{{ entry.result }}</p>
        <details v-if="entry.command"><summary>模型指令</summary><pre>{{ entry.command }}</pre></details>
      </li>
    </ol>
  </section>
</template>

