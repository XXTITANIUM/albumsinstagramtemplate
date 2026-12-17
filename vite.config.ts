import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base so the production bundle loads correctly from Electron's file:// URL.
// A very high inline limit embeds the bundled fonts and demo artwork as data URLs,
// which keeps the app fully offline and lets html-to-image export without CORS issues.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 5000,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    coverage: {
      reporter: ['text', 'html'],
    },
  },
});
