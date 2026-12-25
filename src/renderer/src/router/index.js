import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
    // 打包后页面以 file:// 加载，必须用 hash 模式，否则路由匹配不到导致白屏
    history: createWebHashHistory(),
    routes: [
        {
            path: '/login',
            name: 'login',
            component: () => import('@/views/login/index.vue'),
            meta: {
                title: '登录页面'
            }
        },
        {
            path: '/',
            name: 'home',
            component: () => import('@/views/home/index.vue'),
            meta: {
                title: '首页'
            }
        },
    ]
})

export default router