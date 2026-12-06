import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // The browser only talks to this Vite server. Anything under /api is passed on to Flask,
    // so the login cookie belongs to this site and no CORS is needed while developing.
    proxy: { '/api': { target: 'http://127.0.0.1:5000' } },
  },
})