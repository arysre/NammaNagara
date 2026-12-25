import type { GroundedRecord } from './chat.ts'
const stop = new Set('is there any report reports regarding about in at near the a an of for on do does have has complaint complaints issue issues what which please tell me show are was were can you status update latest it that this and online'.split(' '))
export function queryTerms(query: string): string[] {
  return [...new Set((query.toLowerCase().match(/[\p{L}\p{M}]+/gu) || []).filter(t => t.length > 1 && !stop.has(t)))].slice(0, 8)
}
export function contextualQuery(query: string, history: string[]): string {
  return /\b(it|its|that|this|those|their|same|follow.?up)\b/i.test(query) || queryTerms(query).length === 0
    ? [...history.slice(-1), query].join(' ') : query
}
export function rankHybrid(query: string, semantic: GroundedRecord[], lexical: Array<GroundedRecord & { description?: string }>): GroundedRecord[] {
  const terms = queryTerms(query)
  const scores = new Map<string, { record: GroundedRecord; score: number }>()
  semantic.forEach((r, i) => scores.set(r.id, { record: r, score: 1 / (i + 2) }))
  for (const r of lexical) {
    const words = new Set((`${r.title} ${r.description || ''}`.toLowerCase().match(/[\p{L}\p{M}]+/gu) || []))
    const count = terms.filter(t => words.has(t)).length
    // Require all substantive terms: a different locality must not match merely on issue type.
    if (!terms.length || count !== terms.length) continue
    const prior = scores.get(r.id)
    const { description: _description, ...record } = r
    scores.set(r.id, { record, score: (prior?.score || 0) + 2 + count / terms.length })
  }
  return [...scores.values()].sort((a,b) => b.score - a.score || a.record.id.localeCompare(b.record.id)).slice(0, 5).map(r => r.record)
}
export function retrievalNotice(found: number, eligible: number): string {
  return found > 0 && eligible === 0 ? 'Matching approved records were found, but none are eligible for external AI processing. This does not mean no complaints exist.' : 'No eligible matching record was retrieved. This search is not proof that no complaints exist.'
}
