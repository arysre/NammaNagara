import { similarityInputError } from '../supabase/functions/_shared/similarity.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { escapeIlikePattern, oauthCallbackErrorMessage, sanitizeNextPath } from '../src/lib/validation.ts'

test('sanitizeNextPath permits local paths and blocks redirects', () => {
  assert.equal(sanitizeNextPath('/feed'), '/feed')
  assert.equal(sanitizeNextPath('/admin'), '/admin')
  assert.equal(sanitizeNextPath('/feed?post=123'), '/feed?post=123')
  assert.equal(sanitizeNextPath('//evil.example'), '/feed')
  assert.equal(sanitizeNextPath('/\\evil.example'), '/feed')
  assert.equal(sanitizeNextPath('https://evil.example'), '/feed')
  assert.equal(sanitizeNextPath('javascript:alert(1)'), '/feed')
  assert.equal(sanitizeNextPath('/feed\\bad'), '/feed')
  assert.equal(sanitizeNextPath('/feed\r\nSet-Cookie: a=b'), '/feed')
  assert.equal(sanitizeNextPath(null), '/feed')
})

test('escapeIlikePattern escapes SQL LIKE wildcards and backslashes', () => {
  assert.equal(escapeIlikePattern('100%_road\\lane'), '100\\%\\_road\\\\lane')
  assert.equal(escapeIlikePattern('pothole near metro'), 'pothole near metro')
})

test('oauthCallbackErrorMessage maps allowlisted codes and hides arbitrary text', () => {
  assert.equal(oauthCallbackErrorMessage(null, null, false), '')
  assert.match(oauthCallbackErrorMessage('access_denied', null, true), /cancelled or denied/i)
  assert.match(oauthCallbackErrorMessage(null, 'pkce_code_verifier_not_found', false), /same browser/i)
  assert.equal(
    oauthCallbackErrorMessage('unknown_err', null, true),
    'Sign-in could not be completed. Please try again.',
  )
  assert.equal(
    oauthCallbackErrorMessage('Call +91-9999999999 support now', null, false),
    'Sign-in could not be completed. Please try again.',
  )
})

test('similarity validation shares trimmed frontend and backend limits', () => {
  assert.match(similarityInputError('road', 'Long enough description', 'roads'), /title/)
  assert.match(similarityInputError('Valid title', 'short', 'roads'), /description/)
  assert.match(similarityInputError('Valid title', 'Long enough description', ''), /category/)
  assert.equal(similarityInputError(' 12345 ', ' 1234567890 ', 'roads'), '')
  assert.equal(similarityInputError('a'.repeat(120), 'b'.repeat(5000), 'roads'), '')
  assert.match(similarityInputError('a'.repeat(121), 'b'.repeat(10), 'roads'), /title/)
  assert.match(similarityInputError('Valid title', 'b'.repeat(5001), 'roads'), /description/)
  assert.match(similarityInputError(null, [], 'roads'), /title/)
})
