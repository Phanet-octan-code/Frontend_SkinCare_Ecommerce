import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

/**
 * Ensure GitHub Pages SPA fallback (404.html) and .nojekyll are emitted on every build,
 * whether deployed via `npm run deploy` (gh-pages) or GitHub Actions.
 */
function githubPagesSpaPlugin() {
  return {
    name: 'github-pages-spa',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist')
      const indexHtml = path.join(distDir, 'index.html')
      if (fs.existsSync(indexHtml)) {
        fs.copyFileSync(indexHtml, path.join(distDir, '404.html'))
        fs.writeFileSync(path.join(distDir, '.nojekyll'), '')
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/Frontend_SkinCare_Ecommerce/',
  plugins: [
    tailwindcss(),
    react(),
    githubPagesSpaPlugin(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/axios')) {
            return 'vendor-http';
          }
        },
      },
    },
    chunkSizeWarningLimit: 800,
  },
})
