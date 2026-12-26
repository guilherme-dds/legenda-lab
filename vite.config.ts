import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { localFonts } from './dev/local-fonts';

// Cross-origin isolation enables SharedArrayBuffer, which multi-threaded WASM needs.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};

export default defineConfig({
  plugins: [react(), tailwindcss(), localFonts()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  // Only workers import these, so Vite would find them late and reload the page mid-task.
  optimizeDeps: { include: ['mediabunny', '@huggingface/transformers'] },
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  test: { include: ['src/**/*.test.ts'] },
});
