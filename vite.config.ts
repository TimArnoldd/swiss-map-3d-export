import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { licenses } from './licenses.ts'

export default defineConfig({
  base: './',
  plugins: [vue(), licenses()],
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
})
