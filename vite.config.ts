import { defineConfig } from 'vite-plus'

export default defineConfig({
  defaultPackage: {
    dev: './apps/playground',
    build: './apps/playground',
    preview: './apps/playground',
  },
})
