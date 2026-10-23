import { Router } from 'express'
import {
  getContactMessages,
  getUsers,
  getProviderApplications,
  markContactMessageAsRead,
  reviewProviderApplication,
  updateUserStatus,
} from '../controllers/adminController.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'

const router = Router()
router.use(authenticate, authorize('admin'))

router.get('/providers', getProviderApplications)
router.patch('/providers/:id/verification', reviewProviderApplication)
router.get('/users', getUsers)
router.put('/users/:id/status', updateUserStatus)
router.get('/contact-messages', getContactMessages)
router.patch('/contact-messages/:id/read', markContactMessageAsRead)

export default router
