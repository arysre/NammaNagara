// Explicit operator-reviewed content hashes, never client assertions or ID prefixes.
export function prototypeEnabled() { return Deno.env.get('ENABLE_PROTOTYPE_AI') === 'true' }
export async function eligibleFixture(value: unknown): Promise<boolean> {
  if (!prototypeEnabled()) return false
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)))
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  return (Deno.env.get('PROTOTYPE_FIXTURE_HASHES') || '').split(',').map(s => s.trim()).includes(hash)
}
// Conservative detection only: never a proof of anonymization. No vocabulary/language gate.
export function eligibleQuestion(text: string): boolean {
  return text.length <= 500 && !/(?:@|https?:|\b\d[\d\s()+.-]{7,}\d\b|\b[A-Z]{5}\d{4}[A-Z]\b|\b(?:my name|my address|password|api.?key|medical record|bank account|aadhaar|passport|confidential)\b)/i.test(text)
}
