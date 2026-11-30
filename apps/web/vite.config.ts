import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { contentPlugin } from './content-plugin.ts';

export default defineConfig({
  plugins: [
    react(),
    // Serves/emits packages/bible-data/translations/*.json as /content/translations/*.json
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
        // App shell plus the (small, sample) translation files are precached so
        // the reader works offline. Per-translation downloads arrive in M5.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,json}'],
        navigateFallback: '/index.html',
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
