import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

export default defineConfig({
  // En GitHub Pages la app vive en una subcarpeta.
  base: process.env.RAIZ_BASE ?? '/',
  define: { __VERSION__: JSON.stringify(process.env.RAIZ_VERSION ?? version) },
  plugins: [
    preact(),
    VitePWA({
      // La versión nueva espera: src/ui/update.ts decide cuándo entra.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg'],
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg,png}'], cleanupOutdatedCaches: true },
      manifest: {
        name: 'Raíz', short_name: 'Raíz', lang: 'es-AR', description: 'Matemática de a 10 minutos, desde lo más básico hasta el parcial.',
        display: 'standalone', orientation: 'portrait', background_color: '#f3f5f8', theme_color: '#1f7a57',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], exclude: ['tests/e2e/**', 'node_modules/**'] },
});
