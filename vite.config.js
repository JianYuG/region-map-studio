import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  cacheDir: 'D:/workbuddy_tool/vite-cache/region-map-studio',
  server: {
    // 监听所有网卡，允许局域网设备通过 http://<本机IP>:5173 访问
    host: '0.0.0.0',
    port: 5173,
  },
  preview: {
    // 生产构建预览同样允许局域网访问
    host: '0.0.0.0',
    port: 4173,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
})
