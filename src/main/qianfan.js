import { ChatCompletion } from '@baiducloud/qianfan'
import { ipcMain, app } from 'electron'
import { join } from 'path'
import dotenv from 'dotenv'

/**
 * 主进程运行时加载 .env（dev 下为项目根目录）。
 * 说明：electron-vite 的 main.define 对 process.env.XXX 的替换在本项目不生效，
 * 因此这里显式加载，避免依赖构建期注入。
 */
function loadEnv() {
  const mode = process.env.NODE_ENV || 'development'
  const roots = [app.getAppPath(), process.resourcesPath].filter(Boolean)
  for (const root of roots) {
    dotenv.config({ path: join(root, `.env.${mode}`) })
    dotenv.config({ path: join(root, '.env') })
  }
}

const defaultModel = () => process.env.QIANFAN_MODEL || 'ernie-light-dt-1.0'

let client = null
function getClient() {
  const bearerToken = process.env.QIANFAN_API_KEY
  if (!bearerToken) {
    throw new Error('QIANFAN_API_KEY 未配置，请检查 .env.development / .env.production')
  }
  // v2 模式 + Bearer Token；SDK 的 v2 仅支持 node 环境，所以必须在主进程调用
  if (!client) {
    client = new ChatCompletion({
      version: 'v2',
      QIANFAN_BEARER_TOKEN: bearerToken
    })
  }
  return client
}

/**
 * 注册千帆对话 IPC（主进程发起网络请求）
 *
 * 渲染进程 -> 主进程:  ipcRenderer.send('qianfan:chat', { messages, model?, stream?, requestId? })
 * 主进程 -> 渲染进程:  qianfan:chat:chunk  { requestId, content }
 *                     qianfan:chat:done   { requestId, content }
 *                     qianfan:chat:error  { requestId, message }
 */
export function registerQianfanIpc() {
  loadEnv()

  ipcMain.on('qianfan:chat', async (event, payload = {}) => {
    const { messages, model = defaultModel(), stream = true, requestId = Date.now() } = payload
    const sender = event.sender
    const send = (channel, data) => {
      if (!sender.isDestroyed()) sender.send(channel, { requestId, ...data })
    }

    try {
      const c = getClient()

      if (!stream) {
        const res = await c.chat({ messages }, model)
        const content = res?.choices?.[0]?.message?.content ?? ''
        send('qianfan:chat:done', { content })
        return
      }

      const resp = await c.chat({ messages, stream: true }, model)
      let full = ''
      for await (const chunk of resp) {
        if (sender.isDestroyed()) break
        const delta = chunk?.choices?.[0]?.delta?.content ?? ''
        if (delta) {
          full += delta
          send('qianfan:chat:chunk', { content: delta })
        }
      }
      send('qianfan:chat:done', { content: full })
    } catch (err) {
      send('qianfan:chat:error', {
        message: err?.message || String(err),
        status: err?.status,
        code: err?.code
      })
    }
  })
}
