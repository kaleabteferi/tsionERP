import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/tsionERP/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5183,
    strictPort: true, // fail loudly on a port clash instead of silently drifting and breaking CORS
  },
})
