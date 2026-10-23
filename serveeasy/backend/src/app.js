import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import authRoutes from './routes/authRoutes.js'
import apiRoutes from './routes/apiRoutes.js'
import catalogRoutes from './routes/catalogRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import providerRoutes from './routes/providerRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import contactRoutes from './routes/contactRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

const app = express()
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

app.use(helmet())
app.use(cors({ origin: frontendUrl }))
app.use(express.json({ limit: '10kb' }))
app.use('/api/auth', authRoutes)
app.use('/api', bookingRoutes)
app.use('/api/provider', providerRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/contact', contactRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api', catalogRoutes)
app.use('/api', apiRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
