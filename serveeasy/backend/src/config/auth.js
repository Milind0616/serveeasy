import jwt from 'jsonwebtoken'

export function validateAuthConfiguration() {
  const { JWT_SECRET } = process.env
  if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET, 'utf8') < 32) {
    throw new Error('JWT_SECRET is required and must be at least 32 characters long. Set it in backend/.env.')
  }
}

export function createAuthToken(user) {
  validateAuthConfiguration()
  return jwt.sign(
    { role: user.role },
    process.env.JWT_SECRET,
    {
      subject: String(user.id),
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
      algorithm: 'HS256',
    },
  )
}

export function verifyAuthToken(token) {
  validateAuthConfiguration()
  return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
}
