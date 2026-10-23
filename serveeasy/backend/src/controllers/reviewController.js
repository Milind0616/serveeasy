import { database } from '../config/database.js'
import {
  findAppointmentReviewForUpdate,
  findReviewByAppointment,
  insertReview,
} from '../models/reviewModel.js'
import { httpError } from '../utils/httpError.js'
import { validateReview } from '../utils/reviewValidation.js'

function readBookingId(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw httpError(400, 'Booking ID must be a positive whole number.')
  }
  const bookingId = Number(value)
  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    throw httpError(400, 'Booking ID must be a positive whole number.')
  }
  return bookingId
}

export async function createBookingReview(req, res) {
  const appointmentId = readBookingId(req.params.id)
  const input = validateReview(req.body)
  const connection = await database.getConnection()
  let transactionStarted = false

  try {
    await connection.beginTransaction()
    transactionStarted = true
    const booking = await findAppointmentReviewForUpdate(connection, appointmentId, req.user.id)
    if (!booking) {
      throw httpError(404, 'Booking not found.')
    }
    if (booking.status !== 'completed') {
      throw httpError(409, 'You can review a booking after it has been completed.')
    }
    if (await findReviewByAppointment(connection, appointmentId)) {
      throw httpError(409, 'This booking already has a review.')
    }

    try {
      await insertReview(connection, {
        appointmentId,
        customerId: req.user.id,
        providerId: booking.providerId,
        ...input,
      })
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'This booking already has a review.')
      }
      throw error
    }

    await connection.commit()
    transactionStarted = false
    const review = await findReviewByAppointment(database, appointmentId)
    res.status(201).json({ review })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Review submission rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}
