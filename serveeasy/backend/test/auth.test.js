import test from 'node:test'
import assert from 'node:assert/strict'
import { createAuthToken, verifyAuthToken } from '../src/config/auth.js'
import { authorize } from '../src/middleware/authorize.js'
import { validateLogin, validateRegistration } from '../src/utils/validation.js'

const validCustomer = {
  name: '  Jamie Customer ',
  email: 'JAMIE@example.com',
  phone: '+1 555 123 4567',
  password: 'a-safe-password',
  confirmPassword: 'a-safe-password',
  role: 'customer',
  address: '12 Main Street',
  city: 'Springfield',
  pincode: '12345',
}

test('customer registration normalizes allowed values and ignores client-supplied privilege fields', () => {
  const registration = validateRegistration({
    ...validCustomer,
    userId: 999,
    isActive: false,
  })

  assert.equal(registration.name, 'Jamie Customer')
  assert.equal(registration.email, 'jamie@example.com')
  assert.equal(registration.role, 'customer')
  assert.equal('userId' in registration, false)
  assert.equal('isActive' in registration, false)
  assert.equal('confirmPassword' in registration, false)
})

test('provider registration validates and maps provider profile fields', () => {
  const registration = validateRegistration({
    ...validCustomer,
    role: 'provider',
    address: '34 Oak Avenue',
    city: 'Springfield',
    serviceCategory: 'Electrical',
    servicesOffered: ['  Wiring ', 'Repairs'],
    experience: 4,
    description: 'Home electrical repairs and installations.',
    servicePricing: 500,
    profileImage: 'https://example.com/provider.png',
  })

  assert.deepEqual(registration.serviceCategories, ['Electrical'])
  assert.deepEqual(registration.servicesOffered, ['Wiring', 'Repairs'])
  assert.equal(registration.experience, 4)
  assert.equal(registration.pricing.amount, 500)
})

test('provider registration requires and maps a custom category for Other', () => {
  const registration = validateRegistration({
    ...validCustomer,
    role: 'provider',
    address: '34 Oak Avenue',
    city: 'Springfield',
    serviceCategory: 'Other',
    customServiceCategory: '  Pest Control ',
    servicesOffered: ['General pest treatment'],
    experience: 3,
    description: 'Pest-control services.',
    servicePricing: 700,
  })

  assert.deepEqual(registration.serviceCategories, ['Pest Control'])
  assert.throws(
    () => validateRegistration({
      ...validCustomer,
      role: 'provider',
      address: '34 Oak Avenue',
      city: 'Springfield',
      serviceCategory: 'Other',
      servicesOffered: ['General pest treatment'],
      experience: 3,
      description: 'Pest-control services.',
      servicePricing: 700,
    }),
    { statusCode: 400 },
  )
})

test('registration rejects public admin role and mismatched confirmation', () => {
  assert.throws(
    () => validateRegistration({ ...validCustomer, role: 'admin' }),
    { statusCode: 400 },
  )
  assert.throws(
    () => validateRegistration({ ...validCustomer, confirmPassword: 'different-password' }),
    { statusCode: 400 },
  )
})

test('login requires a valid email and password', () => {
  assert.deepEqual(
    validateLogin({ email: 'JAMIE@example.com', password: 'secret' }),
    { email: 'jamie@example.com', password: 'secret' },
  )
  assert.throws(() => validateLogin({ email: 'not-an-email', password: 'secret' }), { statusCode: 400 })
})

test('JWT contains the user subject and role and rejects an invalid signature', () => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'phase-two-test-secret-that-is-at-least-32-bytes'

  try {
    const token = createAuthToken({ id: 42, role: 'customer' })
    const payload = verifyAuthToken(token)
    const [header, body, signature] = token.split('.')
    const modifiedSignature = `${signature[0] === 'a' ? 'b' : 'a'}${signature.slice(1)}`

    assert.equal(payload.sub, '42')
    assert.equal(payload.role, 'customer')
    assert.throws(() => verifyAuthToken(`${header}.${body}.${modifiedSignature}`))
  } finally {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = previousSecret
    }
  }
})

test('authorization middleware rejects missing users and disallowed roles', () => {
  const middleware = authorize('admin')
  const responses = []
  const res = {
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      responses.push({ statusCode: this.statusCode, payload })
      return this
    },
  }
  let nextCalled = false

  middleware({ user: { role: 'customer' } }, res, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, false)
  assert.equal(responses[0].statusCode, 403)

  middleware({}, res, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, false)
  assert.equal(responses[1].statusCode, 401)
})

test('authorization middleware allows providers to use customer booking access', () => {
  const middleware = authorize('customer', 'provider')
  let nextCalled = false

  middleware({ user: { role: 'provider' } }, {}, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, true)
})
