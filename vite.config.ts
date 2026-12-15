import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/apple-touch-icon.png',
        'fonts/Carlito-Regular.ttf',
        'fonts/Carlito-Bold.ttf',
      ],
      manifest: {
        name: 'Council 施工照片报告生成器',
        short_name: '施工照片报告',
        description: '纯本地离线运行的 A4 横向 Council 施工照片报告生成器（支持 PDF / Excel 导出）',
        theme_color: '#0f3d66',
        background_color: '#f4f6f9',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,ttf,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  optimizeDeps: {
    include: ['pdf-lib', '@pdf-lib/fontkit', 'exceljs'],
  },
  server: {
    cors: true,
  },
  build: {
    target: 'es2020',
  },
})
