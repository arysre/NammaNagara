import { buildGroundedChatPayload } from './chat.ts'
import { eligibleFixture } from './prototype.ts'

const record = {
  id: '81fa293d-3e76-4201-a16d-a9a3bf42f8a7',
  title: 'Bad Weather',
  category_id: 'drainage',
  status: 'open',
  description: 'A very bad weather storm in koramangala',
  similarity: 0,
}

Deno.test('Gemini receives the reviewed complaint description', () => {
  const payload = buildGroundedChatPayload(
    'What complaints are in Koramangala?',
    [],
    [record],
  )

  if (!JSON.stringify(payload).includes(record.description)) {
    throw new Error('Complaint description missing from Gemini payload')
  }
})

Deno.test('Full-content fingerprint rejects modified descriptions', async () => {
  const previousFlag = Deno.env.get('ENABLE_PROTOTYPE_AI')
  const previousHashes = Deno.env.get('PROTOTYPE_FIXTURE_HASHES')

  try {
    const tuple = [
      record.id,
      record.title,
      record.category_id,
      record.status,
      record.description,
    ]

    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(JSON.stringify(tuple)),
    )

    const hash = Array.from(
      new Uint8Array(digest),
      b => b.toString(16).padStart(2, '0'),
    ).join('')

    Deno.env.set('ENABLE_PROTOTYPE_AI', 'true')
    Deno.env.set('PROTOTYPE_FIXTURE_HASHES', hash)

    if (!(await eligibleFixture(tuple))) {
      throw new Error('Reviewed complaint incorrectly rejected')
    }

    if (await eligibleFixture([
      ...tuple.slice(0, 4),
      'Unreviewed description',
    ])) {
      throw new Error('Modified description incorrectly accepted')
    }
  } finally {
    if (previousFlag === undefined) {
      Deno.env.delete('ENABLE_PROTOTYPE_AI')
    } else {
      Deno.env.set('ENABLE_PROTOTYPE_AI', previousFlag)
    }

    if (previousHashes === undefined) {
      Deno.env.delete('PROTOTYPE_FIXTURE_HASHES')
    } else {
      Deno.env.set('PROTOTYPE_FIXTURE_HASHES', previousHashes)
    }
  }
})
