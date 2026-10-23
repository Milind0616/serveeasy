import test from 'node:test'
import assert from 'node:assert/strict'
import { validateContactMessage } from '../src/utils/contactValidation.js'

test('contact validation trims and normalizes message fields', () => {
  assert.deepEqual(validateContactMessage({
    name: '  Jordan Smith ',
    email: ' JORDAN@example.com ',
    subject: '  Account help ',
    message: '  Please contact me. ',
  }), {
    name: 'Jordan Smith',
    email: 'jordan@example.com',
    subject: 'Account help',
    message: 'Please contact me.',
  })
})

test('contact validation rejects invalid email and oversized messages', () => {
  assert.throws(() => validateContactMessage({
    name: 'Jordan Smith',
    email: 'not-an-email',
    subject: 'Account help',
    message: 'Please contact me.',
  }), { statusCode: 400 })
  assert.throws(() => validateContactMessage({
    name: 'Jordan Smith',
    email: 'jordan@example.com',
    subject: 'Account help',
    message: 'a'.repeat(5001),
  }), { statusCode: 400 })
})
