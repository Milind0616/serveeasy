import { httpError } from './httpError.js'

export function validateReview(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }
  if (typeof body.rating !== 'number' || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    throw httpError(400, 'Rating must be a whole number from 1 to 5.')
  }
  if (typeof body.comment !== 'string') {
    throw httpError(400, 'Review comment is required.')
  }

  const comment = body.comment.trim()
  if (comment.length === 0 || comment.length > 2000) {
    throw httpError(400, 'Review comment must be between 1 and 2000 characters.')
  }

  return { rating: body.rating, comment }
}
