import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Only Next.js has these two; the stand-ins let tests import src/app/_lib (MON-146).
      'server-only': fileURLToPath(
        new URL('./src/server/test/server-only.ts', import.meta.url),
      ),
      'next/root-params': fileURLToPath(
        new URL('./src/server/test/root-params.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'seeds/**/*.test.ts'],
    // Subfloor's React components import their own CSS, which Node cannot load (consumer-rules.md).
    // A component test under jsdom also needs `addTestStyles()` and `addTestStandIns()` from
    // `@subfloor/core/testing` in a setup file; none exists yet (ADR 0007).
    server: { deps: { inline: [/@subfloor\//] } },
  },
})
