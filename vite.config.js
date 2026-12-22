import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const packageMetadata = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
)

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    'globalThis.__DOCTORYA_APP_VERSION__': JSON.stringify(packageMetadata.version)
  },
  build: { target: 'es2017', sourcemap: false },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'favicon.ico',
        'apple-touch-icon.png',
        'mask-icon.svg',
        'login_brand_panel.jpeg',
        'signup_step1_banner.jpeg',
        'signup_step2_banner.jpeg',
        'signup_step3_banner_optimized.jpg',
      ],
      manifest: {
        name: 'Doctorya-RX',
        short_name: 'Doctorya',
        description: 'Smart Electronic Prescription System',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        prefer_related_applications: false,
        theme_color: '#ffffff',
        background_color: '#f8fafc',
        icons: [
          {
            src: 'pwa-192x192-v2.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512-v2.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512-v2.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html}'],
        globIgnores: [
          '**/ClinicalPrintTemplate-*.js',
          '**/SignaturePrintTemplate-*.js',
          '**/PulsePrintTemplate-*.js'
        ],
        // Keep offline app-shell deterministic for deploy updates + Ctrl+Shift+R offline reloads.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/api\//,
          /\/[^/?]+\.[^/]+$/
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false
      }
    })
  ],
})
