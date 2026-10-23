import test from 'node:test'
import assert from 'node:assert/strict'
import { validateReview } from '../src/utils/reviewValidation.js'

test('review validation normalizes customer feedback', () => {
  assert.deepEqual(validateReview({ rating: 5, comment: '  Great service.  ' }), {
    rating: 5,
    comment: 'Great service.',
  })
})

test('review validation rejects invalid ratings and comments', () => {
  for (const rating of [0, 6, 2.5, '5']) {
    assert.throws(() => validateReview({ rating, comment: 'Good.' }), { statusCode: 400 })
  }
  assert.throws(() => validateReview({ rating: 5, comment: '  ' }), { statusCode: 400 })
  assert.throws(() => validateReview({ rating: 5, comment: 'a'.repeat(2001) }), { statusCode: 400 })
})
