import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { contentPlugin } from './content-plugin.ts';

export default defineConfig({
  plugins: [
    react(),
    // Serves/emits packages/bible-data/translations/<id>/*.json as /content/translations/<id>/*.json
    contentPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Tyndale Digital Bible',
        short_name: 'Tyndale Bible',
        description: 'An open-source Bible reader that works on phone, tablet and desktop.',
        theme_color: '#1f3a5f',
        background_color: '#faf7f0',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the app shell plus the small translation index and manifests.
        // Book text (~5 MB per translation) is cached on first read instead, so
        // installing the app stays light; full offline downloads arrive in M5.
        globPatterns: [
          '**/*.{js,css,html,svg,png,webmanifest}',
          'content/translations/index.json',
          'content/translations/*/manifest.json',
        ],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/content\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /^\/content\/translations\/[a-z0-9-]+\/[1-3A-Z][A-Z0-9]{2}\.json$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tyndale-bible-text',
              expiration: { maxEntries: 1000 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    allowedHosts: true,
  },
  preview: {
    allowedHosts: true,
  },
});
