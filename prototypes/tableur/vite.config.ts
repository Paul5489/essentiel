import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Verrou réseau : le navigateur refuse tout contact avec une autre adresse que celle de l'appli.
const VERROU = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self' data: blob:",
  "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'none'",
].join('; ');

export default defineConfig({
  plugins: [
    react(),
    { name: 'verrou-reseau', apply: 'build',
      transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${VERROU}">`) },
  ],
  server: { port: 5191, strictPort: true, host: true },
  preview: { port: 5191, strictPort: true, host: true },
  build: { chunkSizeWarningLimit: 10000 },
  test: { include: ['tests/**/*.test.ts'] },
});
