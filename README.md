# AI 路由控制 Demo

独立于正式项目的最小验证：语音转文字 → 模型工具调用 → 指令校验 → Vue Router 跳转 → 显示实际结果。

只有三个文字页面：`/home`（首页）、`/monitoring`（监测页面）、`/emergency`（应急页面）。导航和 AI 面板始终保留。

## 启动

需要 Node.js 22.12+（建议使用当前机器的 Node.js 24）和 npm。

在 PowerShell 中：

```powershell
cd C:\luodongyang\ai-route-demo
npm install
Copy-Item .env.example .env
```

编辑 `.env`：

```dotenv
LLM_BASE_URL=https://你的模型服务地址/v1
LLM_API_KEY=你的接口密钥
LLM_MODEL=你的模型名称
PORT=5178
```

- 地址填写 Chat Completions 的基础路径。程序追加 `/chat/completions`，不要重复填写这个后缀。
- 模型服务必须兼容 OpenAI Chat Completions 并支持工具调用。默认发送 `tool_choice: required` 和 `parallel_tool_calls: false`；硅基流动官方国内/国际端点自动改用 `tool_choice: auto` 并省略并行参数。返回仍必须通过单工具调用及白名单校验。
- 使用本地且不鉴权的兼容服务时，密钥可填非空占位值，例如 `local`。
- `.env` 仅供后端读取，已加入忽略清单。修改后重启服务。
- 不使用现有业务项目的配置和密钥，也不连接其后端。
- 没有配置时仍可打开页面、手动导航；AI 面板明确显示“待配置”，不会用关键词规则冒充模型。

```powershell
npm run dev
```

访问 <http://127.0.0.1:5178>。一个命令同时启动前端和后端，仅监听本机。

构建并运行构建产物：

```powershell
npm run build
npm start
```

## 使用

1. 先用键盘输入“打开监测页面”，点击发送或按 Enter。
2. 模型返回 `navigateTo`，前端跳转后确认实际路由，并记录结果与总耗时。展开“模型指令”查看返回内容。
3. 再测试“我想看看应急模块”“回到首页”“我现在在哪个页面？”和“打开财务页面”。
4. 点击示例只填入文字，不会自动发送。
5. 接上遥控器与 SayAll、配套语音识别工具，把文字听写到同一个输入框。等待识别稳定后按确认键提交；确认键需配置为合适的键盘按键。
6. Enter 发送，Shift + Enter 换行，Alt + I 聚焦输入框。中文输入法组合输入期间的 Enter 不会提交。
7. 请求期间可取消。等待期间手动切页会使原指令作废，避免延迟返回的指令覆盖手动操作。发送完成后恢复输入框焦点。
8. 记录仅保留在当前页面内存（最近 20 条），刷新清空。后端无数据库，不记录语音或指令内容。

此 Demo 不直接采集遥控器音频，不内置语音识别。系统听写把文字写入网页，是独立的输入环节。浏览器原生语音识别未作为依赖。

## 内置能力

所有自然语言均交给模型，不进行本地关键词跳转。预置两个工具：

- `navigateTo({ page: "home" | "monitoring" | "emergency" })`：切换到白名单页面。
- `reply({ message: "..." })`：回答、说明不支持的能力或澄清。不会修改路由。

每次请求携带当前页面。第一版不保存多轮聊天，不支持返回上一页、多步骤计划或业务操作。
前后端共用指令白名单，不执行模型生成的 JS、HTML 或外部 URL。
执行记录中的成功提示由网页实际路由生成，模型文字答复与跳转指令分别处理。

## 检查

```powershell
npm test
npm run build
```

接口测试使用替代模型响应验证协议、参数校验、异常和超时，不能证明真实模型理解准确率。
真实模型效果与遥控器输入需要填写自己的模型配置并使用实物验收。

| 输入 | 预期 |
| --- | --- |
| 打开监测页面 | 路由为 /monitoring |
| 我想看看应急模块 | 路由为 /emergency |
| 回首页 | 路由为 /home |
| 我现在在哪个页面 | 根据当前页面答复，不跳转 |
| 打开财务页面 | 说明不支持，不跳转 |
| 不要打开应急页面 | 不跳转 |
| 打开应急，不对，去监测页面 | 最终进入 /monitoring |

## 目录

- `src/App.vue`：公共外壳、导航与路由出口。
- `src/pages/TextPage.vue`：三个路由复用的文字说明页面。
- `src/components/AiPanel.vue`：输入、模型请求、路由执行及结果记录。
- `shared/protocol.mjs`：前后端共用的页面清单与指令校验。
- `server/app.mjs`：健康检查、模型调用、工具定义与返回校验。
- `server/index.mjs`：本地服务、Vite 开发中间件或构建产物托管。

接口参考：[Chat Completions](https://developers.openai.com/api/reference/resources/chat)；[Vite JavaScript API](https://vite.dev/guide/api-javascript.html)。



## 硅基流动配置

国内站在 `.env` 中填写：

```dotenv
LLM_BASE_URL=https://api.siliconflow.cn/v1
LLM_API_KEY=替换为自己的完整密钥
LLM_MODEL=从模型广场复制支持工具调用的完整模型ID
PORT=5178
```

密钥直接填原文，不加 Bearer。基础地址不要追加 /chat/completions。
国际站使用 https://api.siliconflow.com/v1，并使用对应站点的密钥。
模型 ID 保留完整组织名前缀、大小写及 Pro/ 前缀（如有）。以控制台当前可用且支持 Tools / Function Calling 的模型为准。
保存后停止旧服务，再运行 npm run dev，刷新网页。页面“模型已配置”仅表示配置项齐全；实际发送指令成功才证明模型可调用。

官方文档：[快速上手](https://docs.siliconflow.cn/docs/userguide/quickstart)、[Function Calling](https://docs.siliconflow.cn/docs/userguide/guides/function-calling)、[API 参数](https://docs.siliconflow.cn/docs/api/chat-completions-post)。
