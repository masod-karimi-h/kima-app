import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'KIMA – Digitale Betriebsplattform',
        short_name: 'KIMA',
        description: 'Zeiterfassung, Kontrollen, Mängel und Berichte für Hausmeisterdienste',
        lang: 'de',
        theme_color: '#731358',
        background_color: '#f6f4f7',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        runtimeCaching: [{
          urlPattern: ({ url }) => url.hostname.endsWith('supabase.co') && url.pathname.startsWith('/rest/'),
          handler: 'NetworkFirst',
          options: { cacheName: 'kima-api', networkTimeoutSeconds: 5 }
        }]
      }
    })
  ]
})
