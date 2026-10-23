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
const customerOnly = [authenticate, authorize('customer')]

router.get('/providers/:id/availability', getProviderAvailability)
router.post('/bookings', ...customerOnly, createBooking)
router.get('/bookings/my', ...customerOnly, getMyBookings)
router.get('/bookings/:id', ...customerOnly, getMyBookingById)
router.patch('/bookings/:id/cancel', ...customerOnly, cancelMyBooking)
router.post('/bookings/:id/review', ...customerOnly, createBookingReview)

export default router
