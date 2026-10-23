import { Router } from 'express'
import {
  createProviderService,
  getProviderAvailability,
  getProviderBookings,
  getProviderDashboard,
  getProviderServices,
  saveProviderAvailability,
  updateProviderBooking,
  updateProviderServiceEntry,
} from '../controllers/providerController.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'

const router = Router()
router.use(authenticate, authorize('provider'))

router.get('/dashboard', getProviderDashboard)
router.get('/availability', getProviderAvailability)
router.put('/availability', saveProviderAvailability)
router.get('/services', getProviderServices)
router.post('/services', createProviderService)
router.put('/services/:id', updateProviderServiceEntry)
router.get('/bookings', getProviderBookings)
router.patch('/bookings/:id/status', updateProviderBooking)

export default router
