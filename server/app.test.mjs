import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { createApp } from './app.mjs'

const env = { LLM_BASE_URL: 'https://provider.example/v1/', LLM_API_KEY: 'test-secret', LLM_MODEL: 'test-model' }
const toolResult = (name, args) => ({
  choices: [{ message: { tool_calls: [{ type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }],
})

async function withServer(options, run) {
  const server = createServer(createApp(options)).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  try { await run(base) } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
}
const post = (base, body = { text: '打开应急页面', currentPage: 'home' }) =>
  fetch(base + '/api/command', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

test('未配置模型时返回明确错误，健康检查不暴露密钥', async () => {
  await withServer({ env: {} }, async (base) => {
    assert.deepEqual(await (await fetch(base + '/api/health')).json(), { configured: false, model: null })
    assert.equal((await post(base)).status, 503)
  })
  await withServer({ env }, async (base) => {
    const body = await (await fetch(base + '/api/health')).text()
    assert.ok(!body.includes('test-secret'))
    assert.ok(!body.includes('provider.example'))
  })
})

test('调用真实协议的模型端点，传入当前页面并校验路由工具', async () => {
  await withServer({ env, fetchImpl: async (url, options) => {
    assert.equal(url, 'https://provider.example/v1/chat/completions')
    assert.equal(options.headers.Authorization, 'Bearer test-secret')
    const body = JSON.parse(options.body)
    assert.equal(JSON.parse(body.messages[1].content).currentPage, 'home')
    assert.equal(body.tool_choice, 'required')
    return Response.json(toolResult('navigateTo', { page: 'emergency' }))
  } }, async (base) => {
    const response = await post(base)
    assert.equal(response.status, 200)
    assert.deepEqual((await response.json()).command, { action: 'navigateTo', args: { page: 'emergency' } })
  })
})

test('不支持的页面可以作为 reply 返回，不会生成跳转', async () => {
  await withServer({ env, fetchImpl: async () => Response.json(toolResult('reply', { message: '当前没有财务页面。' })) }, async (base) => {
    const data = await (await post(base, { text: '打开财务页面', currentPage: 'monitoring' })).json()
    assert.deepEqual(data.command, { action: 'reply', message: '当前没有财务页面。' })
  })
})

test('拒绝任意路由、未知工具、额外参数以及多个工具调用', async () => {
  const multi = toolResult('navigateTo', { page: 'home' })
  multi.choices[0].message.tool_calls.push(toolResult('navigateTo', { page: 'emergency' }).choices[0].message.tool_calls[0])
  for (const payload of [
    toolResult('navigateTo', { page: 'https://example.com' }),
    toolResult('eval', { code: 'alert(1)' }),
    toolResult('navigateTo', { page: 'home', code: 'alert(1)' }),
    toolResult('reply', { message: 'ok', code: 'alert(1)' }),
    multi,
    { choices: [{ message: { content: '跳转成功' } }] },
  ]) {
    await withServer({ env, fetchImpl: async () => Response.json(payload) }, async (base) => {
      const response = await post(base)
      assert.equal(response.status, 502)
      assert.equal((await response.json()).command, undefined)
    })
  }
})

test('无效输入不调用模型', async () => {
  await withServer({ env, fetchImpl: () => { throw new Error('不应该调用') } }, async (base) => {
    for (const body of [
      { text: '', currentPage: 'home' },
      { text: '打开首页', currentPage: 'invalid' },
      { text: 'a'.repeat(1001), currentPage: 'home' },
    ]) assert.equal((await post(base, body)).status, 400)
    const malformed = await fetch(base + '/api/command', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })
    assert.equal(malformed.status, 400)
  })
})

test('鉴权失败不透传供应商响应或密钥', async () => {
  await withServer({ env, fetchImpl: async () => new Response('test-secret upstream details', { status: 401 }) }, async (base) => {
    const response = await post(base)
    assert.equal(response.status, 502)
    const body = await response.text()
    assert.ok(body.includes('鉴权失败'))
    assert.ok(!body.includes('test-secret'))
  })
})

test('上游超时返回错误，不产生操作', async () => {
  await withServer({ env, timeoutMs: 10, fetchImpl: async (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
  }) }, async (base) => {
    const response = await post(base)
    assert.equal(response.status, 504)
    assert.equal((await response.json()).command, undefined)
  })
})



test('硅基流动使用 auto 工具选择且不发送并行参数', async () => {
  for (const host of ['api.siliconflow.cn', 'api.siliconflow.com']) {
    await withServer({
      env: { ...env, LLM_BASE_URL: 'https://' + host + '/v1' },
      fetchImpl: async (url, options) => {
        assert.equal(url, 'https://' + host + '/v1/chat/completions')
        const body = JSON.parse(options.body)
        assert.equal(body.tool_choice, 'auto')
        assert.equal(Object.hasOwn(body, 'parallel_tool_calls'), false)
        return Response.json(toolResult('navigateTo', { page: 'monitoring' }))
      },
    }, async (base) => {
      const response = await post(base)
      assert.equal(response.status, 200)
      assert.deepEqual((await response.json()).command, { action: 'navigateTo', args: { page: 'monitoring' } })
    })
  }
})
