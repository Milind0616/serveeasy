import bcrypt from 'bcryptjs'
import { database } from '../config/database.js'
import { createAuthToken } from '../config/auth.js'
import { ensureServiceCategory, findProviderProfileByUserId, insertProviderProfile } from '../models/providerProfileModel.js'
import { insertProviderService } from '../models/providerDashboardModel.js'
import { findUserByEmail, findUserById, insertUser, toPublicUser } from '../models/userModel.js'
import { httpError } from '../utils/httpError.js'
import { validateLogin, validateRegistration } from '../utils/validation.js'

const passwordCost = 12

export async function register(req, res) {
  const registration = validateRegistration(req.body)
  const passwordHash = await bcrypt.hash(registration.password, passwordCost)
  const connection = await database.getConnection()
  let transactionStarted = false

  try {
    await connection.beginTransaction()
    transactionStarted = true

    const userId = await insertUser(connection, {
      ...registration,
      passwordHash,
    })

    if (registration.role === 'provider') {
      const category = await ensureServiceCategory(connection, registration.serviceCategories[0])
      const providerId = await insertProviderProfile(connection, {
        userId,
        description: registration.description,
        experience: registration.experience,
        serviceCategories: registration.serviceCategories,
        servicesOffered: registration.servicesOffered,
        serviceArea: registration.serviceArea,
        pricing: registration.pricing,
        profileImage: registration.profileImage,
      })
      if (category) {
        for (const serviceName of registration.servicesOffered) {
          await insertProviderService(connection, providerId, {
            categoryId: category.id,
            name: serviceName,
            description: registration.description,
            price: registration.pricing.amount,
            pricingType: 'starting_from',
            isActive: true,
          })
        }
      }
    }

    await connection.commit()
    transactionStarted = false

    const user = toPublicUser(await findUserById(database, userId))
    const providerProfile = registration.role === 'provider'
      ? await findProviderProfileByUserId(database, userId)
      : undefined

    res.status(201).json({
      user,
      ...(providerProfile ? { providerProfile } : {}),
      token: createAuthToken(user),
    })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Registration rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function login(req, res) {
  const { email, password } = validateLogin(req.body)
  const userRecord = await findUserByEmail(database, email)

  if (!userRecord || !(await bcrypt.compare(password, userRecord.password_hash))) {
    throw httpError(401, 'Email or password is incorrect.')
  }
  if (!userRecord.is_active) {
    throw httpError(403, 'This account is inactive. Contact support for assistance.')
  }

  const user = toPublicUser(userRecord)
  const providerProfile = user.role === 'provider'
    ? await findProviderProfileByUserId(database, user.id)
    : undefined

  res.json({
    user,
    ...(providerProfile ? { providerProfile } : {}),
    token: createAuthToken(user),
  })
}

export async function getCurrentUser(req, res) {
  const userRecord = await findUserById(database, req.user.id)
  if (!userRecord) {
    throw httpError(401, 'The account is unavailable.')
  }

  const user = toPublicUser(userRecord)
  const providerProfile = user.role === 'provider'
    ? await findProviderProfileByUserId(database, user.id)
    : undefined

  res.json({
    user,
    ...(providerProfile ? { providerProfile } : {}),
  })
}
