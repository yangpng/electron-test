import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

window.ipcRenderer = ipcRenderer // 进程与主进程交互
// Custom APIs for renderer
const api = {
  updater: {
    // 当前应用版本
    getVersion: () => ipcRenderer.invoke('app:version'),
    // 检查更新（返回本次检查结果）
    check: () => ipcRenderer.invoke('update:check'),
    // 下载已发现的更新
    download: () => ipcRenderer.invoke('update:download'),
    // 退出并安装已下载的更新
    install: () => ipcRenderer.invoke('update:install'),
    // 订阅更新状态，返回取消订阅函数
    onStatus: (callback) => {
      const handler = (_event, payload) => callback(payload)
      ipcRenderer.on('update:status', handler)
      return () => ipcRenderer.removeListener('update:status', handler)
    }
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}
