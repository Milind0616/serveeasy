import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { validateAuthConfiguration } from '../src/config/auth.js'
import { connectDatabase, database } from '../src/config/database.js'
import { findUserByEmail, insertUser } from '../src/models/userModel.js'

const requiredSettings = ['ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PHONE', 'ADMIN_PASSWORD']

try {
  validateAuthConfiguration()
  for (const setting of requiredSettings) {
    if (!process.env[setting]) {
      throw new Error(`${setting} is required in backend/.env to seed an admin account.`)
    }
  }
  if (process.env.ADMIN_PASSWORD.length < 8 || Buffer.byteLength(process.env.ADMIN_PASSWORD, 'utf8') > 72) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters and no more than 72 bytes.')
  }
  const name = process.env.ADMIN_NAME.trim()
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
  const phone = process.env.ADMIN_PHONE.trim()
  if (name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    throw new Error('ADMIN_NAME or ADMIN_EMAIL is invalid.')
  }
  if (phone.length > 15 || !/^\+?[0-9\s().-]{7,15}$/.test(phone)) {
    throw new Error('ADMIN_PHONE is invalid.')
  }

  await connectDatabase()
  const existingUser = await findUserByEmail(database, email)
  if (existingUser) {
    throw new Error('An account with ADMIN_EMAIL already exists. No account was changed.')
  }

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)
  await insertUser(database, {
    name,
    email,
    phone,
    passwordHash,
    role: 'admin',
    address: null,
    city: null,
    pincode: null,
  })
  console.log(`Admin account created for ${email}.`)
} catch (error) {
  console.error(`Admin seed failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await database.end()
}
