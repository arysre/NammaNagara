import { buildGroundedChatPayload, deterministicFallbackAnswer, validateChatResponse } from './chat.ts'
import { buildModerationPayload, parseModerationResponse } from './moderation.ts'
import { callGeminiWithBudget, type AIProviderConfig, type BudgetReservation } from './aiBudget.ts'

const records = [{ id: '00000000-0000-4000-8000-000000000001', title: 'Synthetic demo: pothole on Example Road', category_id: 'roads', status: 'in_progress', similarity: 1 }]
export async function syntheticDemo(id: unknown, config: AIProviderConfig,
  reserveCall: () => Promise<BudgetReservation>, fetchImpl: typeof fetch = fetch) {
  if (id !== 'pothole' && id !== 'moderation') return null
  const moderation = id === 'moderation'
  const fallback = moderation ? 'Manual review recommended. Human approval is always required.' : deterministicFallbackAnswer(records)
  if (!(moderation ? config.moderationEnabled : config.chatEnabled) || !config.apiKey) {
    return { answer: `Synthetic demo (Gemini disabled): ${fallback}` }
  }
  const result = await callGeminiWithBudget({ config, model: moderation ? config.moderationModel : config.chatModel,
    purpose: moderation ? 'moderation' : 'chat', reserveCall, fetchImpl,
    payload: moderation ? buildModerationPayload(records[0].title, 'A synthetic pothole needs repair on Example Road.', 'roads')
      : buildGroundedChatPayload('What is the status of the synthetic pothole?', [], records) })
  const answer = !result.ok ? fallback : moderation
    ? `${parseModerationResponse(result.text).recommendation.replaceAll('_', ' ')}. Human approval is always required; no record was changed.`
    : validateChatResponse(result.text, records).answer
  return { answer: `Synthetic demo (${result.ok ? 'Gemini response' : 'Gemini unavailable; records fallback'}): ${answer}` }
}
