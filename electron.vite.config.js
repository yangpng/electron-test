import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import * as dotenv from 'dotenv'
import path from 'path'
import tailwindcss from 'tailwindcss'

const mode = process.env.NODE_ENV_ELECTRON_VITE || process.env.NODE_ENV || 'development'
dotenv.config({ path: path.resolve(__dirname, `.env.${mode}`) })
const url = 'http://192.168.110.85:3000'
export default defineConfig({
  main: {
    // electron-updater 及其依赖不打成外部 require：cnpm 的 .store 结构下
    // electron-builder 只会拷贝直接依赖，传递依赖会缺失（运行时报 Cannot find module）
    plugins: [externalizeDepsPlugin({ exclude: ['electron-updater'] })]
  },
  define: {
    'process.env': process.env
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src')
      }
    },
    css: {
      postcss: {
        plugins: [tailwindcss({ config: path.resolve(__dirname, 'tailwind.config.js') })]
      }
    },
    plugins: [vue()],
    server: {
      host: 'localhost',
      port: 8080,
      proxy: {
        '/devApi': {
          target: url,
          changeOrigin: true,
          ws: false, // 需要websocket 开启
          rewrite: (path) => path.replace(/^\/devApi/, '/')
        }
        // 3.5 以后不需要再配置
      }
    }
  }
})
