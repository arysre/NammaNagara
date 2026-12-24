import './edge-runtime.d.ts'
import { removeContactIdentifiers } from './sanitize.ts'

const embeddingDimensions = 384

export async function embedText(text: string) {
  const model = new Supabase.ai.Session('gte-small')
  const result = await model.run(removeContactIdentifiers(text), { mean_pool: true, normalize: true })
  const embedding = Array.from(result, Number)
  if (embedding.length !== embeddingDimensions || embedding.some((value) => !Number.isFinite(value))) {
    throw new Error('Embedding model returned an invalid vector.')
  }
  return embedding
}

export function toPgVector(embedding: number[]) {
  return `[${embedding.join(',')}]`
}
