import { httpError } from './httpError.js'

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export function validateAppointmentDate(appointmentDate) {
  if (
    typeof appointmentDate !== 'string'
    || !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)
  ) {
    throw httpError(400, 'Choose a valid appointment date.')
  }

  const [year, month, day] = appointmentDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    throw httpError(400, 'Choose a valid appointment date.')
  }

  const today = formatLocalDate(new Date())
  if (appointmentDate < today) {
    throw httpError(400, 'Appointment date must be today or later.')
  }

  return appointmentDate
}

export function formatLocalDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function validateBookingRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }

  const serviceId = typeof body.serviceId === 'number'
    ? body.serviceId
    : typeof body.serviceId === 'string' && /^\d+$/.test(body.serviceId)
      ? Number(body.serviceId)
      : NaN
  if (!Number.isSafeInteger(serviceId) || serviceId < 1) {
    throw httpError(400, 'Select a valid service.')
  }

  const appointmentDate = validateAppointmentDate(body.appointmentDate)

  if (typeof body.startTime !== 'string' || !timePattern.test(body.startTime)) {
    throw httpError(400, 'Choose a valid appointment time.')
  }
  if (body.startTime.startsWith('23:')) {
    throw httpError(400, 'The selected appointment must finish before midnight.')
  }

  if (typeof body.serviceAddress !== 'string') {
    throw httpError(400, 'Service address is required.')
  }
  const serviceAddress = body.serviceAddress.trim()
  if (serviceAddress.length < 5 || serviceAddress.length > 255) {
    throw httpError(400, 'Service address must be between 5 and 255 characters.')
  }

  const customerRequirements = body.customerRequirements === undefined
    ? ''
    : body.customerRequirements
  if (typeof customerRequirements !== 'string' || customerRequirements.trim().length > 2000) {
    throw httpError(400, 'Additional requirements must not exceed 2000 characters.')
  }

  const cancellationReason = body.cancellationReason === undefined
    ? ''
    : body.cancellationReason
  if (typeof cancellationReason !== 'string' || cancellationReason.trim().length > 500) {
    throw httpError(400, 'Cancellation reason must not exceed 500 characters.')
  }

  return {
    serviceId,
    appointmentDate,
    startTime: `${body.startTime}:00`,
    endTime: `${body.startTime}:00`,
    serviceAddress,
    customerRequirements: customerRequirements.trim(),
    cancellationReason: cancellationReason.trim(),
  }
}

export function getAppointmentDay(appointmentDate) {
  const [year, month, day] = appointmentDate.split('-').map(Number)
  return dayNames[new Date(year, month - 1, day).getDay()]
}

export function getEndTime(startTime) {
  const [hours, minutes] = startTime.split(':').map(Number)
  return `${String(hours + 1).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`
}
