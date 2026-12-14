export const pages = Object.freeze([
  { id: 'home', path: '/home', title: '首页', description: '这里是首页。试着让 AI 打开监测页面或应急页面。' },
  { id: 'monitoring', path: '/monitoring', title: '监测页面', description: '这里是监测页面。此页只有说明文字，用于验证 AI 能否进入监测模块。' },
  { id: 'emergency', path: '/emergency', title: '应急页面', description: '这里是应急页面。此页只有说明文字，用于验证 AI 能否进入应急模块。' },
])

export function findPage(id) {
  return pages.find((page) => page.id === id)
}

// 前后端共用白名单。模型只能返回业务指令，不能返回任意代码或 URL。
export function validateCommand(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('模型返回的指令格式不正确。')
  const keys = Object.keys(value)
  if (value.action === 'navigateTo' && keys.length === 2 && keys.includes('args')) {
    const args = value.args
    if (args && typeof args === 'object' && !Array.isArray(args) &&
        Object.keys(args).length === 1 && findPage(args.page)) {
      return { action: 'navigateTo', args: { page: args.page } }
    }
  }
  if (value.action === 'reply' && keys.length === 2 && keys.includes('message') &&
      typeof value.message === 'string' && value.message.trim() && value.message.length <= 2000) {
    return { action: 'reply', message: value.message.trim() }
  }
  throw new Error('模型返回了不支持的操作或参数，未执行。')
}

