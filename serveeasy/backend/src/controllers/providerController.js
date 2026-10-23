import { database } from '../config/database.js'
import { insertNotification } from '../models/notificationModel.js'
import {
  countProviderBookings,
  findActiveCategory,
  findProviderAvailability,
  findProviderBookingById,
  findProviderBookingForUpdate,
  findProviderBookings,
  findProviderForUser,
  findProviderServices,
  insertProviderService,
  replaceProviderAvailability,
  updateProviderBookingStatus,
  updateProviderService,
} from '../models/providerDashboardModel.js'
import { httpError } from '../utils/httpError.js'
import {
  validateProviderBookingUpdate,
  validateProviderService,
  validateWeeklySchedule,
  weekDays,
} from '../utils/providerValidation.js'

const maximumPageSize = 50
const bookingStatuses = ['pending', 'confirmed', 'completed', 'cancelled', 'rejected']

function readPositiveInteger(value, name, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw httpError(400, `${name} must be a positive whole number.`)
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw httpError(400, `${name} is outside the allowed range.`)
  }
  return parsed
}

async function requireProvider(connection, userId) {
  const provider = await findProviderForUser(connection, userId)
  if (!provider) {
    throw httpError(404, 'Provider profile not found.')
  }
  return provider
}

export async function getProviderDashboard(req, res) {
  const provider = await requireProvider(database, req.user.id)
  const [bookings, services, availability] = await Promise.all([
    countProviderBookings(database, provider.id, 'pending'),
    findProviderServices(database, provider.id),
    findProviderAvailability(database, provider.id),
  ])
  res.json({
    provider,
    pendingBookings: bookings,
    services,
    availability,
  })
}

export async function getProviderAvailability(req, res) {
  const provider = await requireProvider(database, req.user.id)
  const windows = await findProviderAvailability(database, provider.id)
  const days = weekDays.map((dayOfWeek) => {
    const window = windows.find((item) => item.dayOfWeek === dayOfWeek)
    return window
      ? {
          dayOfWeek,
          enabled: true,
          startTime: String(window.startTime).slice(0, 5),
          endTime: String(window.endTime).slice(0, 5),
        }
      : { dayOfWeek, enabled: false, startTime: '09:00', endTime: '17:00' }
  })
  res.json({ days })
}

export async function saveProviderAvailability(req, res) {
  const schedule = validateWeeklySchedule(req.body)
  const connection = await database.getConnection()
  let transactionStarted = false
  try {
    await connection.beginTransaction()
    transactionStarted = true
    const provider = await findProviderForUser(connection, req.user.id, true)
    if (!provider) {
      throw httpError(404, 'Provider profile not found.')
    }
    await replaceProviderAvailability(connection, provider.id, schedule)
    await connection.commit()
    transactionStarted = false
    res.json({ days: schedule })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Availability update rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function getProviderServices(req, res) {
  const provider = await requireProvider(database, req.user.id)
  const [services, categories] = await Promise.all([
    findProviderServices(database, provider.id),
    database.execute(
      `SELECT category_id AS id, category_name AS name
       FROM service_categories WHERE is_active = 1 ORDER BY category_name`,
    ).then(([rows]) => rows),
  ])
  res.json({ services, categories })
}

export async function createProviderService(req, res) {
  const service = validateProviderService(req.body)
  const provider = await requireProvider(database, req.user.id)
  const category = await findActiveCategory(database, service.categoryId)
  if (!category) {
    throw httpError(400, 'Choose an active service category.')
  }
  const id = await insertProviderService(database, provider.id, service)
  const services = await findProviderServices(database, provider.id)
  res.status(201).json({ service: services.find((item) => item.id === id) })
}

export async function updateProviderServiceEntry(req, res) {
  const service = validateProviderService(req.body)
  const serviceId = readPositiveInteger(req.params.id, 'Service ID')
  const connection = await database.getConnection()
  let transactionStarted = false
  let provider
  try {
    await connection.beginTransaction()
    transactionStarted = true
    provider = await findProviderForUser(connection, req.user.id, true)
    if (!provider) {
      throw httpError(404, 'Provider profile not found.')
    }
    const category = await findActiveCategory(connection, service.categoryId)
    if (!category) {
      throw httpError(400, 'Choose an active service category.')
    }
    const updated = await updateProviderService(connection, provider.id, serviceId, service)
    if (!updated) {
      throw httpError(404, 'Service not found.')
    }
    await connection.commit()
    transactionStarted = false
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Service update rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
  const services = await findProviderServices(database, provider.id)
  res.json({ service: services.find((item) => item.id === serviceId) })
}

export async function getProviderBookings(req, res) {
  const page = readPositiveInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readPositiveInteger(req.query.limit, 'Limit', 20, maximumPageSize)
  const status = req.query.status
  if (status !== undefined && (typeof status !== 'string' || !bookingStatuses.includes(status))) {
    throw httpError(400, 'Choose a valid booking status filter.')
  }
  const provider = await requireProvider(database, req.user.id)
  const options = { status, limit, offset: (page - 1) * limit }
  const [bookings, total] = await Promise.all([
    findProviderBookings(database, provider.id, options),
    countProviderBookings(database, provider.id, status),
  ])
  res.json({
    bookings,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function updateProviderBooking(req, res) {
  const bookingId = readPositiveInteger(req.params.id, 'Booking ID')
  const update = validateProviderBookingUpdate(req.body)
  const connection = await database.getConnection()
  let transactionStarted = false
  try {
    await connection.beginTransaction()
    transactionStarted = true
    const provider = await findProviderForUser(connection, req.user.id, true)
    if (!provider) {
      throw httpError(404, 'Provider profile not found.')
    }
    const booking = await findProviderBookingForUpdate(connection, provider.id, bookingId)
    if (!booking) {
      throw httpError(404, 'Booking not found.')
    }
    const transitions = {
      pending: ['confirmed', 'rejected', 'cancelled'],
      confirmed: ['completed', 'cancelled'],
    }
    if (!transitions[booking.status]?.includes(update.status)) {
      throw httpError(409, `A ${booking.status} booking cannot be changed to ${update.status}.`)
    }
    if (
      update.status === 'completed'
      && new Date(`${booking.appointmentDate}T${booking.endTime}`).getTime() > Date.now()
    ) {
      throw httpError(409, 'An appointment can only be marked complete after its scheduled end time.')
    }
    if (
      update.status === 'cancelled'
      && new Date(`${booking.appointmentDate}T${booking.endTime}`).getTime() <= Date.now()
    ) {
      throw httpError(409, 'A past appointment cannot be cancelled.')
    }
    if (['rejected', 'cancelled'].includes(update.status) && !update.reason) {
      throw httpError(400, 'Provide a reason when rejecting or cancelling a booking.')
    }
    await updateProviderBookingStatus(
      connection,
      provider.id,
      bookingId,
      update.status,
      update.reason,
    )
    const statusLabels = {
      confirmed: 'confirmed',
      rejected: 'declined',
      cancelled: 'cancelled',
      completed: 'marked complete',
    }
    await insertNotification(connection, {
      userId: booking.customerId,
      type: `booking.${update.status}`,
      title: `Booking ${statusLabels[update.status]}`,
      message: `Your ${booking.serviceName} booking was ${statusLabels[update.status]} by the provider.${update.reason ? ` Reason: ${update.reason}` : ''}`,
      link: '/my-bookings',
    })
    await connection.commit()
    transactionStarted = false
    const updated = await findProviderBookingById(database, provider.id, bookingId)
    res.json({ booking: updated })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Booking status update rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}
