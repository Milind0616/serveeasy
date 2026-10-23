import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatLocalDate,
  getAppointmentDay,
  getEndTime,
  validateAppointmentDate,
  validateBookingRequest,
} from '../src/utils/bookingValidation.js'

function validRequest(overrides = {}) {
  return {
    serviceId: 7,
    appointmentDate: formatLocalDate(new Date(Date.now() + 86400000)),
    startTime: '10:30',
    serviceAddress: '12 Main Street, Springfield',
    customerRequirements: 'Please call on arrival.',
    ...overrides,
  }
}

test('booking request validates and normalizes customer-provided fields', () => {
  const booking = validateBookingRequest(validRequest({
    serviceAddress: '  12 Main Street, Springfield  ',
    customerRequirements: '  Please call on arrival. ',
  }))

  assert.equal(booking.serviceId, 7)
  assert.equal(booking.startTime, '10:30:00')
  assert.equal(booking.serviceAddress, '12 Main Street, Springfield')
  assert.equal(booking.customerRequirements, 'Please call on arrival.')
  assert.equal('estimatedPrice' in booking, false)
  assert.equal('providerId' in booking, false)
})

test('booking validation rejects invalid dates, past appointments, and overnight slots', () => {
  assert.throws(() => validateBookingRequest(validRequest({
    appointmentDate: '2026-02-30',
  })), { statusCode: 400 })

  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  assert.throws(() => validateAppointmentDate(formatLocalDate(yesterday)), { statusCode: 400 })

  assert.throws(() => validateBookingRequest(validRequest({
    startTime: '23:30',
  })), { statusCode: 400 })
})

test('booking validation rejects invalid duration inputs and excessive requirements', () => {
  assert.throws(() => validateBookingRequest(validRequest({
    serviceId: true,
  })), { statusCode: 400 })
  assert.throws(() => validateBookingRequest(validRequest({
    startTime: '10:60',
  })), { statusCode: 400 })
  assert.throws(() => validateBookingRequest(validRequest({
    customerRequirements: 'a'.repeat(2001),
  })), { statusCode: 400 })
})

test('appointment helpers use local calendar days and one-hour slots', () => {
  const date = '2026-10-26'
  assert.equal(getAppointmentDay(date), 'Monday')
  assert.equal(getEndTime('09:30:00'), '10:30:00')
})
