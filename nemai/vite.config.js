import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/*
 * Apple Smart App Banner: added to the page only once the app is live and the App Store ID is set
 * (VITE_APP_STATUS=live, VITE_APP_STORE_ID=...). Safari reads it at page load, so it lives in the HTML.
 */
function smartAppBanner(env) {
  return {
    name: 'nemai-smart-app-banner',
    transformIndexHtml(html) {
      if (env.VITE_APP_STATUS !== 'live' || !/^\d+$/.test(env.VITE_APP_STORE_ID || '')) return html
      return html.replace(
        '</head>',
        `  <meta name="apple-itunes-app" content="app-id=${env.VITE_APP_STORE_ID}" />\n</head>`,
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [
      react({
        babel: {
          plugins: [['babel-plugin-react-compiler']],
        },
      }),
      smartAppBanner(env),
    ],
  }
})
