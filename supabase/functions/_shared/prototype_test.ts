import { eligibleFixture, eligibleQuestion } from './prototype.ts'
Deno.test('prototype eligibility fails closed and requires exact reviewed content', async () => {
 const keys = ['ENABLE_PROTOTYPE_AI', 'PROTOTYPE_FIXTURE_HASHES']
 const previous = keys.map(k => Deno.env.get(k))
 try {
 Deno.env.delete(keys[0]); Deno.env.delete(keys[1])
 if (await eligibleFixture(['fictional'])) throw Error('default enabled')
 Deno.env.set(keys[0], 'true')
 const value = ['fictional']
 const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)))
 Deno.env.set(keys[1], Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''))
 if (!await eligibleFixture(value) || await eligibleFixture(['changed'])) throw Error('fingerprint isolation failed')
 if (!eligibleQuestion('? ?????? ???? ????????????') || !eligibleQuestion('sadak mein pothol hai kya kare?')) throw Error('free form rejected')
 if (!eligibleQuestion('what is the status of that pothole?') || eligibleQuestion('contact arun@example.com') || eligibleQuestion('my name is Arun') || eligibleQuestion('phone 9876543210')) throw Error('query isolation failed')
 } finally { keys.forEach((k,i) => previous[i] === undefined ? Deno.env.delete(k) : Deno.env.set(k, previous[i]!)) }
})
