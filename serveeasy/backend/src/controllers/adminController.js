import { database } from '../config/database.js'
import {
  countProviderApplications,
  countUsers,
  findAllAdminAccountsForUpdate,
  findProviderApplicationForUpdate,
  findProviderApplications,
  findUserForUpdate,
  findUsers,
  updateUserActiveStatus,
  updateProviderVerification,
} from '../models/adminModel.js'
import {
  countContactMessages,
  findContactMessages,
  markContactMessageRead,
} from '../models/contactMessageModel.js'
import { insertNotification } from '../models/notificationModel.js'
import { httpError } from '../utils/httpError.js'

const maximumPageSize = 50
const providerStatuses = ['pending', 'approved', 'rejected', 'all']
const userRoles = ['customer', 'provider', 'admin', 'all']
const userStatuses = ['active', 'inactive', 'all']

function readPositiveInteger(value, name, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw httpError(400, `${name} must be a positive whole number.`)
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw httpError(400, `${name} is outside the allowed range.`)
  }
  return parsed
}

export async function getProviderApplications(req, res) {
  const page = readPositiveInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readPositiveInteger(req.query.limit, 'Limit', 20, maximumPageSize)
  const status = req.query.status === undefined ? 'pending' : req.query.status
  if (typeof status !== 'string' || !providerStatuses.includes(status)) {
    throw httpError(400, 'Status must be pending, approved, rejected, or all.')
  }

  const options = { status, limit, offset: (page - 1) * limit }
  const [providers, total] = await Promise.all([
    findProviderApplications(database, options),
    countProviderApplications(database, status),
  ])
  res.json({
    providers,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function reviewProviderApplication(req, res) {
  const providerId = readPositiveInteger(req.params.id, 'Provider ID')
  const { status } = req.body ?? {}
  if (!['approved', 'rejected'].includes(status)) {
    throw httpError(400, 'Provider status must be approved or rejected.')
  }

  const connection = await database.getConnection()
  let transactionStarted = false
  try {
    await connection.beginTransaction()
    transactionStarted = true
    const provider = await findProviderApplicationForUpdate(connection, providerId)
    if (!provider || !provider.isActive) {
      throw httpError(404, 'Provider application not found.')
    }
    if (provider.verificationStatus === status) {
      await connection.commit()
      transactionStarted = false
      res.json({ providerId, verificationStatus: status })
      return
    }

    await updateProviderVerification(connection, providerId, status)
    await insertNotification(connection, {
      userId: provider.userId,
      type: `provider.${status}`,
      title: status === 'approved' ? 'Provider profile approved' : 'Provider profile rejected',
      message: status === 'approved'
        ? 'Your provider profile has been approved. You can now publish services for customers.'
        : 'Your provider profile was not approved. Please contact ServeEase support for details.',
      link: '/provider/dashboard',
    })
    await connection.commit()
    transactionStarted = false
    res.json({ providerId, verificationStatus: status })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`Provider review rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function getUsers(req, res) {
  const page = readPositiveInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readPositiveInteger(req.query.limit, 'Limit', 20, maximumPageSize)
  const role = req.query.role === undefined ? 'all' : req.query.role
  const status = req.query.status === undefined ? 'all' : req.query.status
  const search = req.query.q === undefined ? '' : req.query.q

  if (typeof role !== 'string' || !userRoles.includes(role)) {
    throw httpError(400, 'Role must be customer, provider, admin, or all.')
  }
  if (typeof status !== 'string' || !userStatuses.includes(status)) {
    throw httpError(400, 'Status must be active, inactive, or all.')
  }
  if (typeof search !== 'string' || search.trim().length > 100) {
    throw httpError(400, 'Search must not exceed 100 characters.')
  }

  const options = {
    role,
    status,
    search: search.trim(),
    limit,
    offset: (page - 1) * limit,
  }
  const [users, total] = await Promise.all([
    findUsers(database, options),
    countUsers(database, options),
  ])
  res.json({
    users,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function updateUserStatus(req, res) {
  const userId = readPositiveInteger(req.params.id, 'User ID')
  const { isActive } = req.body ?? {}
  if (typeof isActive !== 'boolean') {
    throw httpError(400, 'isActive must be true or false.')
  }

  if (userId === Number(req.user.id) && !isActive) {
    throw httpError(409, 'You cannot deactivate your own administrator account.')
  }

  const connection = await database.getConnection()
  let transactionStarted = false
  try {
    await connection.beginTransaction()
    transactionStarted = true

    const administrators = await findAllAdminAccountsForUpdate(connection)
    const user = await findUserForUpdate(connection, userId)
    if (!user) {
      throw httpError(404, 'User not found.')
    }
    if (!isActive && user.role === 'admin') {
      const activeAdministrators = administrators.filter((admin) => Boolean(admin.isActive))
      if (
        activeAdministrators.length <= 1
        || activeAdministrators.every((admin) => Number(admin.id) === userId)
      ) {
        throw httpError(409, 'The last active administrator account cannot be deactivated.')
      }
    }

    const statusChanged = Boolean(user.isActive) !== isActive
    await updateUserActiveStatus(connection, userId, isActive)
    if (statusChanged) {
      await insertNotification(connection, {
        userId,
        type: isActive ? 'account.reactivated' : 'account.deactivated',
        title: isActive ? 'Account reactivated' : 'Account deactivated',
        message: isActive
          ? 'An administrator reactivated your ServeEase account.'
          : 'An administrator deactivated your ServeEase account. Contact support if you believe this is a mistake.',
        link: '/notifications',
      })
    }
    await connection.commit()
    transactionStarted = false
    res.json({ userId, isActive })
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback()
      } catch (rollbackError) {
        console.error(`User status update rollback failed: ${rollbackError.message}`)
      }
    }
    throw error
  } finally {
    connection.release()
  }
}

export async function getContactMessages(req, res) {
  const page = readPositiveInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readPositiveInteger(req.query.limit, 'Limit', 20, maximumPageSize)
  const status = req.query.status === undefined ? 'new' : req.query.status
  if (typeof status !== 'string' || !['new', 'read', 'all'].includes(status)) {
    throw httpError(400, 'Status must be new, read, or all.')
  }

  const options = { status, limit, offset: (page - 1) * limit }
  const [messages, total] = await Promise.all([
    findContactMessages(database, options),
    countContactMessages(database, status),
  ])
  res.json({
    messages,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function markContactMessageAsRead(req, res) {
  const messageId = readPositiveInteger(req.params.id, 'Message ID')
  const updated = await markContactMessageRead(database, messageId)
  if (!updated) {
    throw httpError(404, 'Contact message not found.')
  }
  res.json({ messageId, status: 'read' })
}
