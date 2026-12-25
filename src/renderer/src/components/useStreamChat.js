import { ref } from 'vue'

export function useStreamChat() {
  // 输出文本
  const content = ref('')
  // 状态：idle | streaming | paused | finished | error | aborted
  const status = ref('idle')

  let buffer = ''
  let reader = null
  let decoder = new TextDecoder('utf-8')
  let abortController = null

  // 保存当前请求信息，恢复续写用
  let lastRequestInfo = null

  function resetBuffer() {
    buffer = ''
  }

  // 终止当前流 + 请求
  function cancelCurrent() {
    if (reader) {
      reader.cancel().catch(() => {})
      reader = null
    }
    if (abortController) {
      abortController.abort()
      abortController = null
    }
    resetBuffer()
  }

  /**
   * 解析 SSE 分片，处理半包
   * @param {string} text
   * @param {Function} onDelta
   */
  function parseSSE(text, onDelta) {
    buffer += text
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      const trim = line.trim()
      if (!trim) continue
      if (trim.startsWith('data: ')) {
        const dataStr = trim.slice(6)
        if (dataStr === '[DONE]') continue
        try {
          const json = JSON.parse(dataStr)
          // 根据你后端返回增量字段调整，主流是 delta.content
          const delta = json?.delta?.content || ''
          if (delta) onDelta(delta)
        } catch {
          // 不是 JSON 就直接输出原始内容
          onDelta(dataStr)
        }
      }
    }
  }

  /**
   * 消费可读流
   */
  async function consumeStream(stream, onDelta) {
    reader = stream.getReader()
    while (true) {
      let result
      try {
        result = await reader.read()
      } catch (err) {
        if (err.name === 'AbortError') {
          status.value = 'aborted'
        } else {
          status.value = 'error'
        }
        return
      }

      if (result.done) {
        // 流关闭，把剩余缓存再解析一遍
        parseSSE('', onDelta)
        status.value = 'finished'
        reader = null
        return
      }

      const chunkText = decoder.decode(result.value, { stream: true })
      parseSSE(chunkText, onDelta)
    }
  }

  /**
   * 发起流式请求
   * @param {string} url
   * @param {Array} messages 对话历史
   */
  async function startStream(url, messages) {
    cancelCurrent()
    status.value = 'streaming'
    abortController = new AbortController()

    // 保存本次请求信息，暂停恢复使用
    lastRequestInfo = { url, messages }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages,
          stream: true
        }),
        signal: abortController.signal
      })

      if (!res.ok || !res.body) {
        status.value = 'error'
        return
      }

      await consumeStream(res.body, (delta) => {
        content.value += delta
      })
    } catch (err) {
      if (err.name === 'AbortError') {
        status.value = 'aborted'
      } else {
        status.value = 'error'
      }
    }
  }

  // 暂停：直接断掉当前流，状态标记 paused
  function pause() {
    if (status.value !== 'streaming') return
    cancelCurrent()
    status.value = 'paused'
  }

  // 恢复续写：把已经输出的内容追加进消息列表，重新请求
  async function resume() {
    if (status.value !== 'paused' || !lastRequestInfo) return
    const { url, messages } = lastRequestInfo
    // 给消息追加已经生成的 assistant 内容，让后端接着写
    const newMessages = [
      ...messages,
      { role: 'assistant', content: content.value }
    ]
    await startStream(url, newMessages)
  }

  // 用户主动停止（不再保留恢复入口）
  function stop() {
    cancelCurrent()
    status.value = 'aborted'
  }

  // 清空全部，回到空闲
  function clearAll() {
    cancelCurrent()
    content.value = ''
    lastRequestInfo = null
    status.value = 'idle'
  }

  return {
    content,
    status,
    startStream,
    pause,
    resume,
    stop,
    clearAll
  }
}
