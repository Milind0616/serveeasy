import { httpError } from './httpError.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readText(value, field, maximum) {
  if (typeof value !== 'string') {
    throw httpError(400, `${field} is required.`)
  }

  const normalized = value.trim()
  if (normalized.length === 0 || normalized.length > maximum) {
    throw httpError(400, `${field} must be between 1 and ${maximum} characters.`)
  }
  return normalized
}

export function validateContactMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }

  const name = readText(body.name, 'Name', 100)
  const email = readText(body.email, 'Email', 150).toLowerCase()
  const subject = readText(body.subject, 'Subject', 150)
  const message = readText(body.message, 'Message', 5000)

  if (!emailPattern.test(email)) {
    throw httpError(400, 'Enter a valid email address.')
  }

  return { name, email, subject, message }
}
