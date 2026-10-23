import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateProviderBookingUpdate,
  validateProviderService,
  validateWeeklySchedule,
  weekDays,
} from '../src/utils/providerValidation.js'

function validSchedule() {
  return {
    days: weekDays.map((dayOfWeek, index) => ({
      dayOfWeek,
      enabled: index < 5,
      startTime: '09:00',
      endTime: '17:00',
    })),
  }
}

test('weekly availability validates all weekdays and leaves disabled days closed', () => {
  const schedule = validateWeeklySchedule(validSchedule())
  assert.equal(schedule.length, 7)
  assert.equal(schedule[0].enabled, true)
  assert.deepEqual(schedule[6], { dayOfWeek: 'Sunday', enabled: false })
})

test('weekly availability rejects missing or duplicate days and invalid time ranges', () => {
  assert.throws(() => validateWeeklySchedule({ days: validSchedule().days.slice(0, 6) }), { statusCode: 400 })
  assert.throws(() => validateWeeklySchedule({
    days: [...validSchedule().days.slice(0, 6), { ...validSchedule().days[0] }],
  }), { statusCode: 400 })
  assert.throws(() => validateWeeklySchedule({
    days: validSchedule().days.map((day, index) => index === 0
      ? { ...day, startTime: '17:00', endTime: '09:00' }
      : day),
  }), { statusCode: 400 })
})

test('provider services normalize valid fields and reject bad categories or prices', () => {
  const service = validateProviderService({
    name: '  Home cleaning ',
    description: '  Weekly home cleaning. ',
    categoryId: '3',
    price: '1250.50',
    pricingType: 'hourly',
  })
  assert.equal(service.name, 'Home cleaning')
  assert.equal(service.description, 'Weekly home cleaning.')
  assert.equal(service.categoryId, 3)
  assert.equal(service.price, 1250.5)
  assert.equal(service.isActive, true)

  assert.throws(() => validateProviderService({
    name: 'Repair',
    categoryId: 3,
    price: -1,
    pricingType: 'fixed',
  }), { statusCode: 400 })
  assert.throws(() => validateProviderService({
    name: 'Repair',
    categoryId: 3,
    price: 1,
    pricingType: 'unlimited',
  }), { statusCode: 400 })
})

test('provider booking updates allow only supported statuses and bounded reasons', () => {
  assert.deepEqual(
    validateProviderBookingUpdate({ status: 'rejected', reason: 'Outside service area.' }),
    { status: 'rejected', reason: 'Outside service area.' },
  )
  assert.throws(() => validateProviderBookingUpdate({ status: 'pending' }), { statusCode: 400 })
  assert.throws(() => validateProviderBookingUpdate({
    status: 'cancelled',
    reason: 'x'.repeat(501),
  }), { statusCode: 400 })
})
