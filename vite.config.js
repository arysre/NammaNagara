import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function resolveSupabaseOrigin(rawUrl) {
  const trimmed = (rawUrl || '').trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    const isLocalHttp = parsed.protocol === 'http:'
      && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    if (parsed.protocol === 'https:' || isLocalHttp) {
      return parsed.origin
    }
  } catch {
    // Invalid URLs are omitted from the CSP allowlist.
  }
  return ''
}

function buildProductionCsp(supabaseOrigin) {
  const supabaseDirective = supabaseOrigin ? ` ${supabaseOrigin}` : ''
  // Note: <meta http-equiv="Content-Security-Policy"> cannot enforce
  // frame-ancestors, X-Frame-Options, X-Content-Type-Options, or
  // Permissions-Policy. Those require HTTP headers on a header-capable host.
  // style-src keeps 'unsafe-inline' for Leaflet marker/popup inline styles.
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' https://*.tile.openstreetmap.org${supabaseDirective} blob: data:`,
    "font-src 'self'",
    `connect-src 'self'${supabaseDirective}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

function productionCspPlugin(rawSupabaseUrl) {
  const csp = buildProductionCsp(resolveSupabaseOrigin(rawSupabaseUrl))
  return {
    name: 'nammanagara-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const metaTag = `<meta http-equiv="Content-Security-Policy" content="${csp}" />`
      if (html.includes('<meta charset="UTF-8" />')) {
        return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${metaTag}`)
      }
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: csp,
          },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const rawSupabaseUrl = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL || ''
  return {
    base: '/NammaNagara/',
    plugins: [react(), productionCspPlugin(rawSupabaseUrl)],
  }
})
