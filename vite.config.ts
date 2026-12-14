import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Verrou réseau : le navigateur refuse tout contact avec une autre adresse que celle de l'appli
// (aucune statistique, police ou script venu d'internet, même si une bibliothèque essayait).
const VERROU = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self' data:", "connect-src 'self' data: blob:", "worker-src 'self' blob:", "manifest-src 'self'",
  "object-src 'none'", "base-uri 'self'", "form-action 'none'",
].join('; ');

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export default defineConfig({
  base: process.env.BASE_URL ?? '/',
  plugins: [
    react(),
    { name: 'verrou-reseau', apply: 'build',
      transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${VERROU}">`) },
    VitePWA({
      registerType: 'prompt', // on propose la mise à jour, on ne l'impose pas en plein travail
      injectRegister: false,
      manifest: {
        name: 'Essentiel', short_name: 'Essentiel', lang: 'fr', dir: 'ltr',
        description: 'Un traitement de texte et un tableur simples, qui fonctionnent sans connexion.',
        start_url: './', scope: './', display: 'standalone', background_color: '#eef0f3', theme_color: '#2357c6',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512-masquable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Chrome/Edge sur Mac : « Ouvrir avec Essentiel » et double-clic dans le Finder.
        file_handlers: [{ action: './', accept: { [DOCX]: ['.docx'], [XLSX]: ['.xlsx'] } }],
      } as never,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,aff,dic}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { port: 5192, strictPort: true, host: true },
  preview: { port: 5192, strictPort: true, host: true },
  build: { chunkSizeWarningLimit: 10000 },
});
