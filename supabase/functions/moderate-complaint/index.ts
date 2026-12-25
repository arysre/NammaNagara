import { authenticatedRequest } from '../_shared/auth.ts'
import { handlePreflight, jsonResponse } from '../_shared/cors.ts'
import {
  buildModerationPayload,
  parseModerationResponse,
  type ModerationAssessment,
} from '../_shared/moderation.ts'

interface ModerationResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

const GEMINI_TIMEOUT_MS = 10_000

async function recommend(
  title: string,
  description: string,
  categoryId: string,
): Promise<{ assessment: ModerationAssessment; configured: boolean; unavailable?: boolean }> {
  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) {
    return {
      assessment: { recommendation: 'recommend_review', flags: ['unclassified'] },
      configured: false,
    }
  }
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite'
  const payload = buildModerationPayload(title, description, categoryId)

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    },
  )
  if (!response.ok) {
    return {
      assessment: { recommendation: 'recommend_review', flags: ['unclassified'] },
      configured: true,
      unavailable: true,
    }
  }
  const body = await response.json() as ModerationResponse
  const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('')
  return {
    assessment: parseModerationResponse(text),
    configured: true,
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return handlePreflight(request)
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, request)

  const authenticated = await authenticatedRequest(request)
  if (!authenticated) return jsonResponse({ error: 'Authentication required.' }, 401, request)

  const { data: profile, error: profileError } = await authenticated.client
    .from('profiles')
    .select('role')
    .eq('id', authenticated.user.id)
    .single()
  if (profileError || profile?.role !== 'admin') {
    return jsonResponse({ error: 'Admin access required.' }, 403, request)
  }

  let body: { complaintId?: unknown; expectedUpdatedAt?: unknown }
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400, request)
  }
  if (!isUuid(body.complaintId)) return jsonResponse({ error: 'Invalid complaint ID.' }, 400, request)
  if (typeof body.expectedUpdatedAt !== 'string' || !body.expectedUpdatedAt) {
    return jsonResponse({ error: 'Complaint version is required. Reload the queue and try again.' }, 400, request)
  }

  // Recommendation-only: reads with the signed-in admin's JWT and never publishes
  // or mutates complaint records. Explicit human admin approval is always required.
  const { data: complaint, error: complaintError } = await authenticated.client
    .from('complaints')
    .select('id,title,description,category_id,moderation_status,updated_at')
    .eq('id', body.complaintId)
    .in('moderation_status', ['pending', 'held'])
    .maybeSingle()
  if (complaintError) return jsonResponse({ error: 'Could not load the complaint for review.' }, 500, request)
  if (!complaint) return jsonResponse({ error: 'Pending complaint not found.' }, 404, request)
  if (complaint.updated_at !== body.expectedUpdatedAt) {
    return jsonResponse({ error: 'This complaint changed since you loaded it. Reload the queue and review it again.' }, 409, request)
  }

  let outcome: { assessment: ModerationAssessment; configured: boolean; unavailable?: boolean }
  try {
    outcome = await recommend(complaint.title, complaint.description, complaint.category_id)
  } catch {
    outcome = {
      assessment: { recommendation: 'recommend_review', flags: ['unclassified'] },
      configured: Boolean(Deno.env.get('GEMINI_API_KEY')),
      unavailable: true,
    }
  }

  return jsonResponse({
    complaint_id: complaint.id,
    expected_updated_at: complaint.updated_at,
    recommendation: outcome.assessment.recommendation,
    flags: outcome.assessment.flags,
    configured: outcome.configured,
    unavailable: Boolean(outcome.unavailable),
    requires_human_approval: true,
  }, 200, request)
})
