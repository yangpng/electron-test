<template>
    <div class="d-flex flex-row w-100" style="height: 100%">
        <!-- 左侧：数组遍历 -->
        <div class="w-30 flex-sh0 d-flex flex-column bg-light border-right p-2">
            <el-button type="primary" @click="hanldClick">返回</el-button>
            <div class="flex-1 overflow-a">
                <div
                    v-for="item in menuList"
                    :key="item.id"
                    class="d-flex a-center j-sb p-1 mb rounded bg-white cu-p"
                >
                    <span class="font text-dark">{{ item.name }}</span>
                    <span class="font-sm text-black-vague">{{ item.desc }}</span>
                </div>
            </div>
            <!-- 版本校验 / 自动更新 -->
            <div class="pt-1 mt border-top">
                <div class="d-flex a-center j-sb font-sm text-black-vague mb">
                    <span>当前版本</span>
                    <span>v{{ appVersion }}</span>
                </div>
                <div v-if="updateTip" class="font-sm text-black-shallow mb">{{ updateTip }}</div>
                <div class="update-actions d-flex flex-column">
                    <el-button size="small" :loading="updateChecking" @click="checkUpdate">检查更新</el-button>
                    <el-button v-if="canDownload" size="small" type="primary" @click="downloadUpdate">下载更新</el-button>
                    <el-button v-if="canInstall" size="small" type="success" @click="installUpdate">重启并安装</el-button>
                </div>
            </div>
        </div>

        <!-- 右侧：占满剩余空间 -->
        <div class="flex-1 d-flex flex-column">
            <div class="d-flex flex-1 overflow-a p-2" ref="articleRef" style="min-height: 0" @click="onContentClick">
                <article class="prose designate prose-headings:my-2 prose-li:my-0 prose-ul:my-1 prose-hr:my-1 prose-p:my-1 prose-table:my-1 prose-pre:my-2 prose-blockquote:my-3">
                    <vue-markdown :source="relust" :plugins="[hljsPlugin, codeToolsPlugin]"></vue-markdown>
                </article >
            </div>
            <div class="d-flex a-center selete p-2">
                <img :src="imageUrls" alt="" class="images" v-if="imageUrls">
                <label class="upload-btn" title="上传图片">
                    <input type="file" accept="image/*" class="upload-input" @change="handleFileChange" />
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 21" />
                    </svg>
                </label>
                <el-input
                    v-model="inputText"
                    class="flex-1 mr-2"
                    placeholder="请输入内容"
                    clearable
                    type="textarea"
                />
                <el-button type="primary" @click="send">发送</el-button>
                <el-button type="primary" @click="hanldSend">数据保存</el-button>
                <el-select v-model="selectValue" style="width: 140px" placeholder="请选择">
                    <el-option
                        v-for="opt in selectOptions"
                        :key="opt.value"
                        :label="opt.label"
                        :value="opt.value"
                    />
                </el-select>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import OpenAI from 'openai';
import { db } from '@/utils/db';
import dbList from '@/data/db'
import VueMarkdown from 'vue-markdown-render'
import highlightjs from 'markdown-it-highlightjs'
import hljs from 'highlight.js'
import 'highlight.js/styles/github-dark.min.css'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'

const router = useRouter()
const imageUrls = ref('')
const articleRef = ref('')
const menuList = ref([
    { id: 1, name: '账号登录', desc: '账号' },
    { id: 2, name: '手机验证', desc: '短信' },
    { id: 3, name: '扫码登录', desc: '二维码' },
    { id: 1, name: '账号登录', desc: '账号' },
    { id: 2, name: '手机验证', desc: '短信' },
    { id: 3, name: '扫码登录', desc: '二维码' },
    { id: 1, name: '账号登录', desc: '账号' },
    { id: 2, name: '手机验证', desc: '短信' },
    { id: 3, name: '扫码登录', desc: '二维码' },
    { id: 1, name: '账号登录', desc: '账号' },
    { id: 2, name: '手机验证', desc: '短信' },
    { id: 3, name: '扫码登录', desc: '二维码' },
    { id: 1, name: '账号登录', desc: '账号' },
    { id: 2, name: '手机验证', desc: '短信' },
    { id: 3, name: '扫码登录', desc: '二维码' },
    { id: 1, name: '账号登录', desc: '账号' },
    { id: 2, name: '手机验证', desc: '短信' },
    { id: 3, name: '扫码登录', desc: '二维码' }
])
const messagesList = ref([])
const relust = ref('')
const inputText = ref('')
const selectValue = ref('account')
const selectOptions = [
    { label: '百度云千帆', value: 'account' },
    { label: '千问', value: 'sms' },
    { label: '二维码', value: 'qrcode' }
]

const hanldClick = () => {
    router.go(-1)
}

const hljsPlugin = (md) =>
  highlightjs(md, {
    hljs,
    // highlight.js 没有 vue 语法，复用 xml 语法来高亮 .vue 单文件组件
    registerAliases: { xml: ['vue'] }
  })

// 复制 / 下载 图标
const ICON_COPY = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
const ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>'

// 在代码块外层包一层容器，右上角放操作按钮（必须在 hljs 插件之后注册，才能包住高亮后的 html）
const codeToolsPlugin = (md) => {
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const html = fence(tokens, idx, options, env, self)
    return `<div class="code-block">
      <div class="code-tools">
        <button class="code-btn" type="button" data-action="copy" title="复制代码">${ICON_COPY}</button>
        <button class="code-btn" type="button" data-action="download" title="下载代码">${ICON_DOWNLOAD}</button>
      </div>
      ${html}
    </div>`
  }
}

const EXT_MAP = {
  js: 'js', javascript: 'js', jsx: 'jsx', ts: 'ts', typescript: 'ts',
  vue: 'vue', html: 'html', xml: 'html', css: 'css', scss: 'scss',
  json: 'json', bash: 'sh', sh: 'sh', shell: 'sh', python: 'py', py: 'py',
  java: 'java', go: 'go', sql: 'sql', md: 'md', markdown: 'md'
}

const onContentClick = async (e) => {
  const btn = e.target.closest('[data-action]')
  if (!btn) return
  const codeEl = btn.closest('.code-block')?.querySelector('code')
  if (!codeEl) return
  const code = codeEl.innerText

  if (btn.dataset.action === 'copy') {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = code
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    ElMessage.success('代码已复制')
    return
  }

  // 下载
  const lang = (codeEl.className.match(/language-([\w-]+)/) || [])[1] || ''
  const ext = EXT_MAP[lang] || lang || 'txt'
  const url = URL.createObjectURL(new Blob([code], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `code.${ext}`
  a.click()
  URL.revokeObjectURL(url)
}

// 内容区滚动到底部（流式生成时每追加一段就贴底）
const scrollToBottom = async () => {
  await nextTick()
  const el = articleRef.value
  if (el) el.scrollTop = el.scrollHeight
}

// 消息发送
const send = async () => {
    // 如果是千问
    if (selectValue.value === 'sms') {
        relust.value = ''
        const client = new OpenAI({
            apiKey: 'sk-ws-H.XIRHXDY.f5Sr.MEYCIQCbza--Rha0BHXKoLy9ZSKsFi0DbS3eMlYW9Yk3z1eB4QIhAIFOeju9egca6Hq-B78hNVeaAf-ksG8Zo2VRSfk6Ba5j', // 替换示例中参数，将your_APIKey替换为真实值，如何获取API Key请查看：https://console.bce.baidu.com/iam/#/iam/apikey/list
            baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', // 千帆ModelBuilder平台地址
            dangerouslyAllowBrowser: true, // 渲染进程调用必须显式开启，否则 SDK 拒绝运行
        });
        if(inputText.value) {
            messagesList.value.push({ role: 'user', content: inputText.value })
        }
        const stream = await client.chat.completions.create({
            messages: [
                // role: system, user, assistant。 system为系统添加角色。  user用户， assistant为回答
                { role: 'user', content: inputText.value }
            ],
            model: 'qwen3.7-plus', //模型对应的model值，请查看支持的模型列表：https://cloud.baidu.com/doc/qianfan-docs/s/7m95lyy43
            stream: true, // true是流式输入， false是接口返回
        });
        for await (const chunk of stream) {
             const content = chunk.choices[0]?.delta?.content || '';
             console.log(content)
            if (content) {
                relust.value += content
                await scrollToBottom()
            }
        }
    }else if(selectValue.value === 'account') {
        relust.value = ''
        const client = new OpenAI({
            apiKey: 'bce-v3/ALTAK-qNgO6uSiK95amV0ov5AED/7c295a82a19e7a8aafc82ba5ab33efbac09d08ff', // 替换示例中参数，将your_APIKey替换为真实值，如何获取API Key请查看：https://console.bce.baidu.com/iam/#/iam/apikey/list
            baseURL: 'https://qianfan.baidubce.com/v2', // 千帆ModelBuilder平台地址
            dangerouslyAllowBrowser: true, // 渲染进程调用必须显式开启，否则 SDK 拒绝运行
        }); 
        const stream = await client.chat.completions.create({
            messages: [{ role: 'user', content: inputText.value }], 
            model: 'ernie-5.5-flash-preview', //模型对应的model值，请查看支持的模型列表：https://cloud.baidu.com/doc/qianfan-docs/s/7m95lyy43
            stream: true, // true是流式输入， false是接口返回
        });
        for await (const chunk of stream) {
            // chunk 是流式返回的每一个数据块
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) {
                relust.value += content
                await scrollToBottom()
            }
        }
    }
}

// 图片上传
const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (e) => {
        const imageUrl = e.target.result
        imageUrls.value = imageUrl
    }
}

const hanldSend = async () => {
    // 添加数据
    await db.providers.add(dbList[0])
}

// 版本校验 / 自动更新
const appVersion = ref('')
const updateTip = ref('')
const updateChecking = ref(false)
const canDownload = ref(false)
const canInstall = ref(false)
let unsubscribeUpdate = null

const applyUpdateStatus = (payload) => {
    if (!payload) return
    if (payload.message) updateTip.value = payload.message
    if (payload.status === 'available') {
        canDownload.value = true
        updateChecking.value = false
    } else if (payload.status === 'downloaded') {
        canDownload.value = false
        canInstall.value = true
        updateChecking.value = false
    } else if (payload.status === 'not-available' || payload.status === 'error') {
        canDownload.value = false
        updateChecking.value = false
    }
}

const checkUpdate = async () => {
    const updater = window.api?.updater
    if (!updater) {
        updateTip.value = '更新模块未加载，请重启应用'
        return
    }
    updateChecking.value = true
    updateTip.value = '正在检查更新...'
    const res = await updater.check()
    if (res?.message) updateTip.value = res.message
    updateChecking.value = false
}

const downloadUpdate = async () => {
    const updater = window.api?.updater
    if (!updater) return
    updateTip.value = '开始下载更新...'
    const res = await updater.download()
    if (res?.status === 'error') updateTip.value = res.message
}

const installUpdate = () => {
    window.api?.updater?.install()
}

onMounted(async () => {
    const updater = window.api?.updater
    if (!updater) return
    appVersion.value = await updater.getVersion()
    unsubscribeUpdate = updater.onStatus(applyUpdateStatus)
})

onUnmounted(() => {
    if (unsubscribeUpdate) unsubscribeUpdate()
})
</script>

<style lang="scss" scoped>
.selete {
    width: 100%;
    height: 100px;
    border-top: 1px solid #f5f5f5;
}
/* 图片上传按钮：隐藏原生输入框，只显示图标 */
.upload-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    margin-right: 8px;
    border-radius: 4px;
    background: #f5f7fa;
    color: #606266;
    cursor: pointer;
}
.upload-btn:hover {
    background: #e9eef5;
}
.upload-input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
}
.designate {
    display: contents;
    /* 允许在 Markdown 区域用鼠标选中复制（全局 #app 设了 user-select: none） */
    user-select: text;
}
/* 统一 pre 与 code.hljs 背景，消除代码块边缘的双色边框 */
.designate :deep(pre) {
    background-color: #0d1117;
}
.designate :deep(pre code.hljs) {
    background: transparent;
}
/* 代码块右上角的复制 / 下载按钮 */
.designate :deep(.code-block) {
    position: relative;
}
.designate :deep(.code-tools) {
    position: absolute;
    top: 6px;
    right: 6px;
    display: flex;
    gap: 4px;
}
.designate :deep(.code-btn) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.08);
    color: #c9d1d9;
    cursor: pointer;
}
.designate :deep(.code-btn:hover) {
    background: rgba(255, 255, 255, 0.2);
}
.images {
    width: 100px;
    height: 100px;
    border-radius: 4px;
}
/* 更新按钮纵向排列，去掉 Element Plus 相邻按钮的左边距 */
.update-actions {
    gap: 8px;
}
.update-actions :deep(.el-button + .el-button) {
    margin-left: 0;
}
</style>
