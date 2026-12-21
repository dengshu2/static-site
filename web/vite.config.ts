import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const surface = process.env.VITE_SURFACE // 'archive' | 'admin' | undefined (dev)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
      '/covers': 'http://127.0.0.1:8080',
      '/s': 'http://127.0.0.1:8080',
      '/fonts': 'http://127.0.0.1:8080',
    },
  },
  build: {
    outDir:
      surface === 'admin'
        ? path.resolve(__dirname, 'dist/admin')
        : path.resolve(__dirname, 'dist/public'),
    emptyOutDir: true,
    rollupOptions: {
      input:
        surface === 'admin'
          ? path.resolve(__dirname, 'admin.html')
          : path.resolve(__dirname, 'archive.html'),
    },
  },
})
