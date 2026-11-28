import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

// The Keymotion engine (engine/, Python) runs on port 8787. The browser only ever talks to this server:
// Deezer's login accepts no address but http://localhost:3000/callback, and no secret may reach the browser.
const ENGINE = process.env.KEYMOTION_ENGINE ?? 'http://localhost:8787'

const proxy: Record<string, ProxyOptions> = {
  '/api': { target: ENGINE, rewrite: (path) => path.replace(/^\/api/, '') },
  '/callback': { target: ENGINE },
}

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true, host: 'localhost', proxy },
  preview: { port: 3000, strictPort: true, host: 'localhost', proxy },
})
