import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/tsionERP/', // served from https://kaleabteferi.github.io/tsionERP/
  plugins: [react(), tailwindcss()],
  server: {
    port: 5183,
    strictPort: true,
    host: true, // listen on the LAN too, so phones on the same Wi-Fi can open it
  },
})
