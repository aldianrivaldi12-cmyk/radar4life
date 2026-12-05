import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Two pages: the public site (index.html) and the private Office (office.html, own bundle).
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: { main: 'index.html', office: 'office.html' } } },
})
