import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

// Live records lack verified synthetic provenance and an approved external-processing basis.
// Keep all live Gemini paths closed; synthetic payloads are exercised with mocked calls in tests.
export const LIVE_AI_PROCESSING_ALLOWED = false

export type AIBudgetPurpose = 'chat' | 'moderation' | 'complex'

export interface AIProviderConfig {
  chatEnabled: boolean
  moderationEnabled: boolean
  apiKey: string
  baseUrl: string
  chatModel: string
  moderationModel: string
  complexModelEnabled: boolean
  complexModel: string
  timeoutMs: number
  userHourlyLimit: number
  globalRpm: number
  globalRpd: number
  chatRpdReserve: number
  moderationRpdReserve: number
  complexRpdReserve: number
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

function resolveApiBaseUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim().replace(/\/$/, '')
  if (!trimmed) return 'https://generativelanguage.googleapis.com'
  // Allow loopback/container-internal mock URLs ONLY when explicitly configured server-side.
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed
    }
  } catch {
    // Fall back to default below.
  }
  return 'https://generativelanguage.googleapis.com'
}

export function loadAIProviderConfig(envGet: (key: string) => string | undefined = (k) => Deno.env.get(k)): AIProviderConfig {
  const defaultModel = (envGet('GEMINI_MODEL') || 'gemini-3.5-flash-lite').trim()
  return {
    chatEnabled: (envGet('ENABLE_GEMINI_CHAT') || 'false').trim().toLowerCase() === 'true',
    moderationEnabled: (envGet('ENABLE_GEMINI_MODERATION') || 'false').trim().toLowerCase() === 'true',
    apiKey: (envGet('GEMINI_API_KEY') || '').trim(),
    baseUrl: resolveApiBaseUrl(envGet('GEMINI_API_BASE_URL')),
    chatModel: (envGet('GEMINI_CHAT_MODEL') || defaultModel).trim(),
    moderationModel: defaultModel,
    complexModelEnabled: (envGet('ENABLE_COMPLEX_AI_MODEL') || 'false').trim().toLowerCase() === 'true',
    complexModel: (envGet('GEMINI_COMPLEX_MODEL') || '').trim(),
    timeoutMs: Math.min(parsePositiveInt(envGet('AI_TIMEOUT_MS'), 10_000), 15_000),
    userHourlyLimit: parsePositiveInt(envGet('AI_USER_HOURLY_LIMIT'), 20),
    globalRpm: parsePositiveInt(envGet('AI_GLOBAL_RPM'), 15),
    globalRpd: parsePositiveInt(envGet('AI_GLOBAL_RPD'), 500),
    chatRpdReserve: parsePositiveInt(envGet('AI_CHAT_RPD_RESERVE'), 400),
    moderationRpdReserve: parsePositiveInt(envGet('AI_MODERATION_RPD_RESERVE'), 80),
    complexRpdReserve: parsePositiveInt(envGet('AI_COMPLEX_RPD_RESERVE'), 20),
  }
}

export interface BudgetReservation {
  allowed: boolean
  reason: string
  unavailable?: boolean
}

export async function reserveAIProviderCall(
  client: SupabaseClient,
  purpose: AIBudgetPurpose,
  config: AIProviderConfig,
): Promise<BudgetReservation> {
  const maxPurposeRpd = purpose === 'chat'
    ? config.chatRpdReserve
    : purpose === 'moderation'
      ? config.moderationRpdReserve
      : config.complexRpdReserve

  const { data, error } = await client.rpc('consume_ai_provider_call', {
    target_purpose: purpose,
    max_global_rpm: config.globalRpm,
    max_global_rpd: config.globalRpd,
    max_purpose_rpd: maxPurposeRpd,
  })
  if (error || !data || typeof data !== 'object') {
    return { allowed: false, reason: 'budget_unavailable', unavailable: true }
  }
  const result = data as { allowed?: unknown; reason?: unknown }
  return {
    allowed: result.allowed === true,
    reason: typeof result.reason === 'string' ? result.reason : 'budget_denied',
  }
}

export interface ProviderCallResult {
  ok: boolean
  status?: number
  text?: string
  attempts: number
  budgetExhausted?: boolean
  errorReason?: string
}

// Issues a Gemini-compatible generateContent call while reserving 1 global budget
// slot for EVERY actual outbound HTTP request (including a bounded retry on 502/503).
export async function callGeminiWithBudget(options: {
  config: AIProviderConfig
  model: string
  payload: unknown
  purpose: AIBudgetPurpose
  reserveCall: () => Promise<BudgetReservation>
  fetchImpl?: typeof fetch
}): Promise<ProviderCallResult> {
  const fetchFn = options.fetchImpl ?? fetch
  const endpoint = `${options.config.baseUrl}/v1beta/models/${encodeURIComponent(options.model)}:generateContent`
  let attempts = 0

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const reservation = await options.reserveCall()
    if (!reservation.allowed) {
      return {
        ok: false,
        attempts,
        budgetExhausted: !reservation.unavailable,
        errorReason: reservation.reason,
      }
    }

    attempts += 1
    try {
      const response = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': options.config.apiKey,
        },
        body: JSON.stringify(options.payload),
        signal: AbortSignal.timeout(options.config.timeoutMs),
      })

      if (response.ok) {
        const body = await response.json() as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
        }
        const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || ''
        return { ok: true, status: response.status, text, attempts }
      }

      // Never retry 429, 4xx, or other non-transient statuses (avoids quota amplification).
      if ((response.status !== 502 && response.status !== 503) || attempt === 1) {
        return { ok: false, status: response.status, attempts, errorReason: `http_${response.status}` }
      }
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError'
      // Do not retry timed-out requests (provider may still have processed and counted them).
      if (isTimeout || attempt === 1) {
        return { ok: false, attempts, errorReason: isTimeout ? 'timeout' : 'network_error' }
      }
    }

    // Small bounded pause before single transient retry.
    await new Promise((resolve) => setTimeout(resolve, 250))
  }

  return { ok: false, attempts, errorReason: 'exhausted' }
}
