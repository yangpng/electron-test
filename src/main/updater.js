import electronUpdater from 'electron-updater'
import { app, ipcMain, BrowserWindow } from 'electron'
import { readFileSync } from 'fs'
import { join } from 'path'

const { autoUpdater } = electronUpdater

const STATUS_CHANNEL = 'update:status'

// 读取打包时写入的 app-update.yml，判断是否已配置真实的更新服务器
function isUpdateConfigured() {
  const file = join(process.resourcesPath || '', 'app-update.yml')
  try {
    const text = readFileSync(file, 'utf8')
    // 占位 generic（example.com）视为未配置；github provider 不需要 url
    if (/provider:\s*github/i.test(text)) return true
    const matched = text.match(/^url:\s*(.+)$/m)
    if (matched && !/example\.com/i.test(matched[1])) return true
  } catch {
    // 开发环境没有该文件，忽略
  }
  return false
}

const UPDATE_CONFIGURED = isUpdateConfigured()

// 错误信息只保留首行，避免把整段堆栈渲染到界面
function toShortMessage(error) {
  const raw = error?.message || String(error || '')
  return raw.split('\n')[0].slice(0, 200)
}

// 把更新状态推给渲染进程
function sendStatus(payload) {
  const win = BrowserWindow.getAllWindows()[0]
  if (win && !win.isDestroyed()) {
    win.webContents.send(STATUS_CHANNEL, payload)
  }
}

// 统一处理 autoUpdater 事件
function bindUpdaterEvents() {
  autoUpdater.on('checking-for-update', () => {
    sendStatus({ status: 'checking', message: '正在检查更新...' })
  })

  autoUpdater.on('update-available', (info) => {
    sendStatus({
      status: 'available',
      version: info.version,
      message: `发现新版本 v${info.version}`
    })
  })

  autoUpdater.on('update-not-available', (info) => {
    sendStatus({
      status: 'not-available',
      version: info.version,
      message: `当前已是最新版本 v${app.getVersion()}`
    })
  })

  autoUpdater.on('download-progress', (progress) => {
    sendStatus({
      status: 'downloading',
      percent: Math.round(progress.percent),
      transferred: progress.transferred,
      total: progress.total,
      message: `正在下载更新 ${Math.round(progress.percent)}%`
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    sendStatus({
      status: 'downloaded',
      version: info.version,
      message: `新版本 v${info.version} 已下载，重启后安装`
    })
  })

  autoUpdater.on('error', (error) => {
    sendStatus({
      status: 'error',
      message: `更新检查失败：${toShortMessage(error)}`
    })
  })
}

// 注册 IPC：版本校验 / 检查 / 下载 / 安装
function bindIpc() {
  ipcMain.handle('app:version', () => app.getVersion())

  ipcMain.handle('update:check', async () => {
    // 未打包时 electron-updater 不允许检查，直接返回开发环境提示
    if (!app.isPackaged && process.env.UPDATE_DEV_CHECK !== '1') {
      return {
        status: 'dev',
        currentVersion: app.getVersion(),
        message: `开发环境不执行更新检查（当前 v${app.getVersion()}）`
      }
    }
    // 未配置真实更新服务器时直接返回提示，避免 404 堆栈抛到界面
    if (!UPDATE_CONFIGURED) {
      return {
        status: 'disabled',
        currentVersion: app.getVersion(),
        message: '未配置更新服务器，请在 electron-builder.yml 的 publish.url 填写地址后重新打包'
      }
    }
    try {
      const result = await autoUpdater.checkForUpdates()
      return {
        status: 'ok',
        currentVersion: app.getVersion(),
        latestVersion: result?.updateInfo?.version || ''
      }
    } catch (error) {
      return {
        status: 'error',
        currentVersion: app.getVersion(),
        message: toShortMessage(error)
      }
    }
  })

  ipcMain.handle('update:download', async () => {
    try {
      await autoUpdater.downloadUpdate()
      return { status: 'ok' }
    } catch (error) {
      return { status: 'error', message: toShortMessage(error) }
    }
  })

  ipcMain.handle('update:install', () => {
    // 第二个参数 true 表示静默安装后自动重启
    autoUpdater.quitAndInstall(true, true)
    return { status: 'ok' }
  })
}

export function registerUpdater() {
  // 不自动下载，发现新版本后由用户确认；退出应用时自动安装已下载的更新
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true

  // 开发环境手动验证更新链路时，使用项目根目录的 dev-app-update.yml
  if (!app.isPackaged && process.env.UPDATE_DEV_CHECK === '1') {
    autoUpdater.forceDevUpdateConfig = true
  }

  bindUpdaterEvents()
  bindIpc()

  // 打包环境且已配置真实更新地址时，启动后自动检查一次
  if (app.isPackaged && UPDATE_CONFIGURED) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((error) => {
        sendStatus({ status: 'error', message: toShortMessage(error) })
      })
    }, 3000)
  }
}
