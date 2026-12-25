import { syntheticDemo } from './demo.ts'
import { loadAIProviderConfig } from './aiBudget.ts'
function assert(value: unknown) { if (!value) throw new Error('Assertion failed') }
Deno.test('synthetic demo isolates payloads, flags, success and provider failure', async () => {
 const config = { ...loadAIProviderConfig(() => undefined), apiKey: 'mock', chatEnabled: true, moderationEnabled: true }
 const reserve = async () => ({ allowed: true, reason: 'ok' })
 let calls = 0
 const mock: typeof fetch = async (_url, init) => {
  calls++
  const body = String(init?.body)
  assert(body.includes('Synthetic demo') || body.includes('synthetic pothole'))
  assert(!body.includes('private-input'))
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: 'The synthetic pothole is in progress.', cited_complaint_ids: ['00000000-0000-4000-8000-000000000001'], recommendation: 'recommend_review', flags: [] }) }] } }] }))
 }
 assert(await syntheticDemo('private-input', config, reserve, mock) === null)
 assert((await syntheticDemo('pothole', { ...config, chatEnabled: false }, reserve, mock))?.answer.includes('disabled'))
 assert(calls === 0)
 assert((await syntheticDemo('pothole', config, reserve, mock))?.answer.includes('in progress'))
 assert((await syntheticDemo('moderation', config, reserve, mock))?.answer.includes('Human approval'))
 assert((await syntheticDemo('moderation', { ...config, moderationEnabled: false }, reserve, mock))?.answer.includes('disabled'))
 assert((await syntheticDemo('pothole', config, reserve, async () => new Response('', { status: 429 })))?.answer.includes('fallback'))
})
