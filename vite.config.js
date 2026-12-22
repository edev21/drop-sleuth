import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative file paths, so the built game works in any folder: on GitHub Pages it is /drop-sleuth/.
  base: './',
  plugins: [react()],
})
