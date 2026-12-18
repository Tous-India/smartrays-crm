import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { vercelHeaders } from './vercelHeaders.js'
import { swBuildId } from './swBuildId.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), vercelHeaders(), swBuildId()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    globals: true,
    // The multi-step form tests (customer wizard, lead call log, user form) take
    // 4-6 s on a slower laptop and failed intermittently at the 5 s default.
    testTimeout: 30000,
  },
})
