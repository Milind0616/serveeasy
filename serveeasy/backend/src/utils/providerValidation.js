import { httpError } from './httpError.js'

export const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const pricingTypes = ['fixed', 'hourly', 'starting_from']

function requiredText(value, name, maxLength, allowEmpty = false) {
  if (typeof value !== 'string') {
    throw httpError(400, `${name} must be text.`)
  }
  const normalized = value.trim()
  if ((!allowEmpty && !normalized) || normalized.length > maxLength) {
    throw httpError(400, `${name} must${allowEmpty ? ' not exceed' : ' be between 1 and'} ${maxLength} characters.`)
  }
  return normalized
}

function parseTime(value, name) {
  if (typeof value !== 'string' || !timePattern.test(value)) {
    throw httpError(400, `${name} must be a valid time in HH:MM format.`)
  }
  return value
}

export function validateWeeklySchedule(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray(body.days)) {
    throw httpError(400, 'A weekly schedule with seven days is required.')
  }
  if (body.days.length !== weekDays.length) {
    throw httpError(400, 'Provide exactly one schedule entry for each weekday.')
  }

  const byDay = new Map()
  for (const day of body.days) {
    if (!day || typeof day !== 'object' || !weekDays.includes(day.dayOfWeek) || byDay.has(day.dayOfWeek)) {
      throw httpError(400, 'Each weekday must appear exactly once in the schedule.')
    }
    if (typeof day.enabled !== 'boolean') {
      throw httpError(400, 'Each weekday must specify whether it is available.')
    }
    if (!day.enabled) {
      byDay.set(day.dayOfWeek, { dayOfWeek: day.dayOfWeek, enabled: false })
      continue
    }

    const startTime = parseTime(day.startTime, 'Start time')
    const endTime = parseTime(day.endTime, 'End time')
    if (startTime >= endTime) {
      throw httpError(400, 'Availability end time must be later than its start time.')
    }
    byDay.set(day.dayOfWeek, { dayOfWeek: day.dayOfWeek, enabled: true, startTime, endTime })
  }

  return weekDays.map((dayOfWeek) => {
    const day = byDay.get(dayOfWeek)
    if (!day) {
      throw httpError(400, 'Each weekday must appear exactly once in the schedule.')
    }
    return day
  })
}

export function validateProviderService(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }

  const serviceName = requiredText(body.name, 'Service name', 150)
  const description = body.description === undefined
    ? ''
    : requiredText(body.description, 'Description', 8000, true)
  const categoryId = typeof body.categoryId === 'number'
    ? body.categoryId
    : typeof body.categoryId === 'string' && /^\d+$/.test(body.categoryId)
      ? Number(body.categoryId)
      : NaN
  if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
    throw httpError(400, 'Select a valid service category.')
  }

  const price = typeof body.price === 'number'
    ? body.price
    : typeof body.price === 'string' && body.price.trim() !== ''
      ? Number(body.price)
      : NaN
  if (!Number.isFinite(price) || price < 0 || price > 99999999.99 || Math.round(price * 100) !== price * 100) {
    throw httpError(400, 'Price must be a non-negative amount with up to two decimal places.')
  }
  if (!pricingTypes.includes(body.pricingType)) {
    throw httpError(400, 'Choose fixed, hourly, or starting-from pricing.')
  }
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') {
    throw httpError(400, 'Service availability must be a boolean value.')
  }

  return {
    name: serviceName,
    description,
    categoryId,
    price,
    pricingType: body.pricingType,
    isActive: body.isActive ?? true,
  }
}

export function validateProviderBookingUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }
  if (!['confirmed', 'rejected', 'completed', 'cancelled'].includes(body.status)) {
    throw httpError(400, 'Choose a valid booking status.')
  }

  const reason = body.reason === undefined ? '' : requiredText(body.reason, 'Reason', 500, true)
  return { status: body.status, reason }
}

export { pricingTypes }
