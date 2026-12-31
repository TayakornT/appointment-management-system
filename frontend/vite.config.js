import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { assetsInlineLimit: 0 }, // fonts stay separate files, which the security policy of the page needs
  // Only for programming (npm run dev). start_app.command uses the finished build from the backend.
  server: { host: '127.0.0.1', port: 5175, strictPort: true, proxy: { '/api': { target: 'http://127.0.0.1:4002', changeOrigin: false } } },
});
