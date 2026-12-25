const DEFAULT_ALLOWED_ORIGINS = ['https://arysre.github.io']

function configuredOrigins(): Set<string> {
  const raw = typeof Deno !== 'undefined' ? Deno.env.get('ALLOWED_ORIGINS') : undefined
  const entries = (raw ? raw.split(',') : DEFAULT_ALLOWED_ORIGINS)
    .map((entry) => entry.trim().replace(/\/$/, ''))
    .filter(Boolean)
  return new Set(entries.length ? entries : DEFAULT_ALLOWED_ORIGINS)
}

export function resolveAllowedOrigin(request?: Request): string | null {
  if (!request) return null
  const origin = request.headers.get('Origin')?.trim().replace(/\/$/, '')
  if (!origin) return null
  return configuredOrigins().has(origin) ? origin : null
}

export function corsHeadersFor(request?: Request): Record<string, string> {
  const headers: Record<string, string> = {
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
  const allowedOrigin = resolveAllowedOrigin(request)
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin
  }
  return headers
}

export function handlePreflight(request: Request): Response {
  const origin = request.headers.get('Origin')
  if (origin && !resolveAllowedOrigin(request)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed.' }), {
      status: 403,
      headers: { 'Vary': 'Origin', 'Content-Type': 'application/json' },
    })
  }
  return new Response('ok', { status: 200, headers: corsHeadersFor(request) })
}

export function jsonResponse(
  body: unknown,
  status = 200,
  request?: Request,
  extraHeaders?: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(request), ...extraHeaders, 'Content-Type': 'application/json' },
  })
}
