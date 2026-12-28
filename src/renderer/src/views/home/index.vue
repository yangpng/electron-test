<template>
    <div class="d-flex flex-column">
        <span>我是首页</span>
        <span>我是首页558</span>
        <span>s首页添加驱动</span>
        <span>测试自动更新功能</span>
        <span>测试自动更新功能000000000000000000</span>
        <div class="d-flex">
            <el-input v-model="input" style="width: 240px" placeholder="Please input" />
            <el-button type="primary" @click="hanldClick">修改标题</el-button>
            <el-button type="primary" @click="hanldChange">双向通信</el-button>
            <el-button type="primary" @click="hanldInput">跳转</el-button>
        </div>
    </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const input = ref('')

const hanldClick = () => {
    // 子进程向主进程发送消息
    window.ipcRenderer.send('set-title', input.value)
}

const hanldChange = () => {
    // 子进程发送消息到主进程，主进程返回值到子进程
    window.ipcRenderer.invoke('change-title', input.value).then((res) => {
        console.log('res', res)
    })
}

const hanldInput = () => {
    router.push('/login')
}
</script>