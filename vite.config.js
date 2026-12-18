import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: resolve('D:\\FS\\Development\\ReactProject\\FHBuild'),
    emptyOutDir: true,
  },
})
