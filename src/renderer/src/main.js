import { createApp } from 'vue'
import App from './App.vue'
import '@/styles/tailwind.css'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import router from './router'
import '@/styles/common.scss'

const app = createApp(App)
// 注册小图标
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}
// 注册组件
const components = import.meta.glob('./components/*.vue')
for (const key in components) {
  app.component(key.split('components/')[1].split('.vue')[0], components[key])
}

app.use(router)
app.use(ElementPlus)
app.mount('#app')
