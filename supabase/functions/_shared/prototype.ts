// Explicit operator-reviewed content hashes, never client assertions or ID prefixes.
export function prototypeEnabled() { return Deno.env.get('ENABLE_PROTOTYPE_AI') === 'true' }
export async function eligibleFixture(value: unknown): Promise<boolean> {
  if (!prototypeEnabled()) return false
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)))
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  return (Deno.env.get('PROTOTYPE_FIXTURE_HASHES') || '').split(',').map(s => s.trim()).includes(hash)
}
// Closed civic vocabulary: unknown tokens (including names/identifiers) stay records-only.
// Operators may add reviewed civic terms and multilingual equivalents, never personal names.
export function eligibleQuestion(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) || []
  const allowed = new Set(('what is the status of that this it issue complaint pothole road roads drainage garbage streetlight water in near at and or how when where why has been fixed resolved open progress acknowledged please tell me about any reports update latest bengaluru indiranagar jayanagar ' + (Deno.env.get('PROTOTYPE_CIVIC_VOCABULARY') || '')).toLowerCase().split(/\s+/))
  return words.length > 0 && !/[\d@]/.test(text) && words.every(w => allowed.has(w))
}
