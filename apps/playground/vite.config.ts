import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite-plus'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@dy-kit/yuque-rich-text': fileURLToPath(new URL('../../packages/lib/src/index.ts', import.meta.url)),
    },
  },
  server: { port: 5173 },
})
