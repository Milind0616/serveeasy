import { Router } from 'express'
import {
  cancelMyBooking,
  createBooking,
  getMyBookingById,
  getMyBookings,
  getProviderAvailability,
} from '../controllers/bookingController.js'
import { createBookingReview } from '../controllers/reviewController.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'

const router = Router()
const bookingUserOnly = [authenticate, authorize('customer', 'provider')]

router.get('/providers/:id/availability', getProviderAvailability)
router.post('/bookings', ...bookingUserOnly, createBooking)
router.get('/bookings/my', ...bookingUserOnly, getMyBookings)
router.get('/bookings/:id', ...bookingUserOnly, getMyBookingById)
router.patch('/bookings/:id/cancel', ...bookingUserOnly, cancelMyBooking)
router.post('/bookings/:id/review', ...bookingUserOnly, createBookingReview)

export default router
