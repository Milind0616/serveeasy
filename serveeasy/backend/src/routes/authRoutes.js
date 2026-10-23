import { rateLimit } from 'express-rate-limit'
import { Router } from 'express'
import { getCurrentUser, login, register } from '../controllers/authController.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorize } from '../middleware/authorize.js'

const router = Router()
const rateLimitWindow = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000
const rateLimitMax = Number(process.env.AUTH_RATE_LIMIT_MAX) || 10
const authRateLimit = rateLimit({
  windowMs: rateLimitWindow,
  limit: rateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again later.' },
})

router.post('/register', authRateLimit, register)
router.post('/login', authRateLimit, login)
router.get('/me', authenticate, authorize('customer', 'provider', 'admin'), getCurrentUser)

export default router
