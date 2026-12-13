import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // './' makes the built files work from any sub-folder (e.g. GitHub Pages /CleanNest/).
  // Safe for us because routing uses the URL #hash, not real paths.
  base: './',
  // Vitest (test runner only, not an app framework)
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: false,
    clearMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html'],
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.{js,jsx}', 'src/test/**', 'src/main.jsx'],
    },
  },
})
