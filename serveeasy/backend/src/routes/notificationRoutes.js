import { Router } from 'express'
import {
  dismissNotification,
  getNotifications,
  markNotificationAsRead,
  markNotificationsAsRead,
} from '../controllers/notificationController.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'

const router = Router()
router.use(authenticate, authorize('customer', 'provider', 'admin'))

router.get('/', getNotifications)
router.patch('/read-all', markNotificationsAsRead)
router.patch('/:id/read', markNotificationAsRead)
router.delete('/:id', dismissNotification)

export default router
