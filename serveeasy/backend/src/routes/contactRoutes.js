import { rateLimit } from 'express-rate-limit'
import { Router } from 'express'
import { submitContactMessage } from '../controllers/contactController.js'

const router = Router()
const contactRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many messages have been sent. Please try again later.' },
})

router.post('/messages', contactRateLimit, submitContactMessage)

export default router
