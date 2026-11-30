import { database } from '../config/database.js'
import { insertNotification } from '../models/notificationModel.js'
import {
  cancelCustomerBooking,
  countBookingsByCustomer,
  findAvailableWindows,
  findBookableService,
  findBookingById,
  findBookingsByCustomer,
  findConflictingBookings,
  findCustomerBookingForUpdate,
  insertBooking,
} from '../models/bookingModel.js'
import { httpError } from '../utils/httpError.js'
import {
  getAppointmentDay,
  getEndTime,
  formatLocalDate,
  validateAppointmentDate,
  validateBookingRequest,
} from '../utils/bookingValidation.js'

const appointmentDurationMinutes = 60
const maximumPageSize = 50

function readPositiveInteger(value, name, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw httpError(400, `${name} must be a positive whole number.`)
  }

  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
    throw httpError(400, `${name} is outside the allowed range.`)
  }
  return number
}

function timeToMinutes(value) {
  const match = /^(\d{2}):(\d{2})/.exec(String(value))
  return Number(match[1]) * 60 + Number(match[2])
}

function isWithinAvailability(startTime, endTime, windows) {
  const requestedStart = timeToMinutes(startTime)
  const requestedEnd = timeToMinutes(endTime)
  return windows.some((window) => (
    timeToMinutes(window.startTime) <= requestedStart
    && timeToMinutes(window.endTime) >= requestedEnd
  ))
}

function overlaps(startTime, endTime, booking) {
  const requestedStart = timeToMinutes(startTime)
  const requestedEnd = timeToMinutes(endTime)
  return requestedStart < timeToMinutes(booking.endTime)
    && timeToMinutes(booking.startTime) < requestedEnd
}

function assertFutureStart(appointmentDate, startTime) {
  const start = new Date(`${appointmentDate}T${startTime}`)
  if (start.getTime() <= Date.now()) {
    throw httpError(400, 'Choose a future appointment time.')
  }
}

function isFutureStart(appointmentDate, startTime) {
  return new Date(`${appointmentDate}T${startTime}`).getTime() > Date.now()
}

async function getSlots(connection, providerId, appointmentDate) {
  const dayOfWeek = getAppointmentDay(appointmentDate)
  const [windows, conflicts] = await Promise.all([
    findAvailableWindows(connection, providerId, dayOfWeek),
    findConflictingBookings(connection, providerId, appointmentDate),
  ])
  const slots = new Set()

  for (const window of windows) {
    const firstStart = timeToMinutes(window.startTime)
    const latestStart = timeToMinutes(window.endTime) - appointmentDurationMinutes

    for (let start = firstStart; start <= latestStart; start += appointmentDurationMinutes) {
      const startTime = `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}:00`
      const endTime = getEndTime(startTime)
      if (
        isFutureStart(appointmentDate, startTime)
        && !conflicts.some((booking) => overlaps(startTime, endTime, booking))
      ) {
        slots.add(startTime.slice(0, 5))
      }
    }
  }

  return [...slots].sort()
}

export async function getProviderAvailability(req, res) {
  const providerId = readPositiveInteger(req.params.id, 'Provider ID')
  const serviceId = readPositiveInteger(req.query.serviceId, 'Service ID')
  const appointmentDate = validateAppointmentDate(req.query.date)
  const service = await findBookableService(database, serviceId)
  if (!service || Number(service.providerId) !== providerId) {
    throw httpError(404, 'Service not found for this approved provider.')
  }

  const slots = await getSlots(database, providerId, appointmentDate)
  res.json({
    providerId,
    serviceId,
    appointmentDate,
    durationMinutes: appointmentDurationMinutes,
    slots,
  })
}

export async function createBooking(req, res) {
  const request = validateBookingRequest(req.body)
  const endTime = getEndTime(request.startTime)
  assertFutureStart(request.appointmentDate, request.startTime)
  const connection = await database.getConnection()
  let transactionStarted = false

  try {
    await connection.beginTransaction()
    transactionStarted = true

    const service = await findBookableService(connection, request.serviceId)
    if (!service) {
      throw httpError(404, 'This service is no longer available for booking.')
    }
    if (Number(service.providerUserId) === Number(req.user.id)) {
      throw httpError(403, 'You cannot book a service from your own provider profile.')
    }

    const [providerLocks] = await connection.execute(
      `SELECT provider_id FROM provider_profiles
       WHERE provider_id = ? AND verification_status = 'approved'
       FOR UPDATE`,
      [service.providerId],
    )
    if (providerLocks.length === 0) {
      throw httpError(404, 'This provider is no longer available for booking.')
    }

    const currentService = await findBookableService(connection, request.serviceId)
    if (!currentService || Number(currentService.providerId) !== Number(service.providerId)) {
      throw httpError(404, 'This service is no longer available for booking.')
    }

    const windows = await findAvailableWindows(
      connection,
      currentService.providerId,
      getAppointmentDay(request.appointmentDate),
      true,
    )
    if (!isWithinAvailability(request.startTime, endTime, windows)) {
      throw httpError(409, 'That time is outside the provider’s current availability.')
    }

    const conflicts = await findConflictingBookings(
      connection,
      currentService.providerId,
      request.appointmentDate,
      true,
    )
    if (conflicts.some((booking) => overlaps(request.startTime, endTime, booking))) {
      throw httpError(409, 'That provider time has just been booked. Choose another available slot.')
    }

    const bookingId = await insertBooking(connection, {
      customerId: req.user.id,
      providerId: currentService.providerId,
      serviceId: currentService.serviceId,
      appointmentDate: request.appointmentDate,
      startTime: request.startTime,
      endTime,
      serviceAddress: request.serviceAddress,
      customerRequirements: request.customerRequirements,
      estimatedPrice: currentService.price,
    })
    await insertNotification(connection, {
      userId: currentService.providerUserId,
      type: 'booking.created',
      title: 'New booking request',
      message: `${req.user.name} requested ${currentService.serviceName} for ${request.appointmentDate} at ${request.startTime.slice(0, 5)}.`,
      link: '/provider/dashboard/bookings',
    })

    await connection.commit()
    transactionStarted = false

    const booking = await findBookingById(database, bookingId, req.user.id)
    res.status(201).json({
      booking,
      durationMinutes: appointmentDurationMinutes,
    })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Booking rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function getMyBookings(req, res) {
  const page = readPositiveInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readPositiveInteger(req.query.limit, 'Limit', 20, maximumPageSize)
  const offset = (page - 1) * limit

  const [bookings, total] = await Promise.all([
    findBookingsByCustomer(database, req.user.id, { limit, offset }),
    countBookingsByCustomer(database, req.user.id),
  ])

  res.json({
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
}

export async function getMyBookingById(req, res) {
  const bookingId = readPositiveInteger(req.params.id, 'Booking ID')
  const booking = await findBookingById(database, bookingId, req.user.id)
  if (!booking) {
    throw httpError(404, 'Booking not found.')
  }

  res.json({ booking })
}

export async function cancelMyBooking(req, res) {
  const bookingId = readPositiveInteger(req.params.id, 'Booking ID')
  const reason = req.body?.cancellationReason
  if (reason !== undefined && (typeof reason !== 'string' || reason.trim().length > 500)) {
    throw httpError(400, 'Cancellation reason must not exceed 500 characters.')
  }

  const connection = await database.getConnection()
  let transactionStarted = false
  try {
    await connection.beginTransaction()
    transactionStarted = true

    const booking = await findCustomerBookingForUpdate(connection, bookingId, req.user.id)
    if (!booking) {
      throw httpError(404, 'Booking not found.')
    }
    if (!['pending', 'confirmed'].includes(booking.status)) {
      throw httpError(409, `A ${booking.status} booking cannot be cancelled.`)
    }
    assertFutureStart(
      typeof booking.appointmentDate === 'string'
        ? booking.appointmentDate.slice(0, 10)
        : formatLocalDate(booking.appointmentDate),
      String(booking.startTime).slice(0, 5),
    )

    await cancelCustomerBooking(connection, bookingId, req.user.id, reason?.trim() || '')
    await insertNotification(connection, {
      userId: booking.providerUserId,
      type: 'booking.cancelled',
      title: 'Booking cancelled',
      message: `${req.user.name} cancelled the ${booking.serviceName} booking${reason?.trim() ? `: ${reason.trim()}` : '.'}`,
      link: '/provider/dashboard/bookings',
    })
    await connection.commit()
    transactionStarted = false

    const cancelledBooking = await findBookingById(database, bookingId, req.user.id)
    res.json({ booking: cancelledBooking })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Booking cancellation rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}
