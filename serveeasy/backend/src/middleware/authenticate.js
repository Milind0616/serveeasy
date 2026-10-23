import { verifyAuthToken } from '../config/auth.js'
import { database } from '../config/database.js'
import { findUserById } from '../models/userModel.js'

export async function authenticate(req, res, next) {
  const authorization = req.get('authorization')
  const bearerMatch = authorization?.match(/^Bearer\s+(.+)$/i)
  if (!bearerMatch) {
    return res.status(401).json({ message: 'A bearer token is required.' })
  }

  try {
    const token = bearerMatch[1].trim()
    const payload = verifyAuthToken(token)
    if (typeof payload.sub !== 'string' || !/^\d+$/.test(payload.sub)) {
      return res.status(401).json({ message: 'The authentication token is invalid or expired.' })
    }

    const user = await findUserById(database, payload.sub)
    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'The account is unavailable.' })
    }

    req.user = {
      id: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    }
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'The authentication token is invalid or expired.' })
    }
    return next(error)
  }
}
