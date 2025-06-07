import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'icons/*.png',
        'icons/*.svg',
        'og.png',
        'robots.txt',
        'sitemap.xml',
        'assets/ASSET_MANIFEST.json',
      ],
      manifest: {
        name: 'Pizza Atelier',
        short_name: 'Pizza Atelier',
        description: 'Build, bake, slice, and share a pizza in the browser. Offline-ready PWA with no backend.',
        lang: 'en',
        dir: 'ltr',
        categories: ['games', 'food', 'entertainment'],
        theme_color: '#171717',
        background_color: '#171717',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Files under assets/<category>/ keep stable names when art is replaced, so they are
        // cached at runtime (stale-while-revalidate) instead of being precached by name only.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['assets/{crusts,sauces,cheeses,toppings,baking,backgrounds}/**'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(crusts|sauces|cheeses|toppings|baking|backgrounds)\/.*\.(webp|png)$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'pizza-art', expiration: { maxEntries: 200 } },
          },
        ],
      },
    }),
  ],
  build: { target: 'es2022', sourcemap: false },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
