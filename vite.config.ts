import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Set BASE_PATH=/repo-name/ when hosting under a sub-path (e.g. GitHub Pages).
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022' },
  // Room tests do real work; shared CI machines need more than the default five seconds.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 20_000 },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Babi: căn gác của bà',
        short_name: 'Babi',
        description: 'Dọn dẹp, sơn sửa và trang trí lại căn gác cũ của bà.',
        lang: 'vi',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#f3e4cf',
        theme_color: '#f3e4cf',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,glb,json,woff2,mp3}'] },
    }),
  ],
});
