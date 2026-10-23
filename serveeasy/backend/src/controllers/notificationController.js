import { database } from '../config/database.js'
import {
  countNotifications,
  deleteNotification,
  findNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../models/notificationModel.js'
import { httpError } from '../utils/httpError.js'

const maximumPageSize = 50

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

export async function getNotifications(req, res) {
  const page = readPositiveInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readPositiveInteger(req.query.limit, 'Limit', 20, maximumPageSize)
  const options = { limit, offset: (page - 1) * limit }
  const [notifications, counts] = await Promise.all([
    findNotifications(database, req.user.id, options),
    countNotifications(database, req.user.id),
  ])
  res.json({
    notifications,
    unreadCount: counts.unread,
    pagination: { page, limit, total: counts.total, totalPages: Math.ceil(counts.total / limit) },
  })
}

export async function markNotificationAsRead(req, res) {
  const notificationId = readPositiveInteger(req.params.id, 'Notification ID')
  const updated = await markNotificationRead(database, req.user.id, notificationId)
  if (!updated) {
    const [notifications] = await database.execute(
      'SELECT notification_id FROM notifications WHERE user_id = ? AND notification_id = ? LIMIT 1',
      [req.user.id, notificationId],
    )
    if (!notifications.length) {
      throw httpError(404, 'Notification not found.')
    }
  }
  res.json({ notificationId, read: true })
}

export async function markNotificationsAsRead(req, res) {
  const updatedCount = await markAllNotificationsRead(database, req.user.id)
  res.json({ updatedCount })
}

export async function dismissNotification(req, res) {
  const notificationId = readPositiveInteger(req.params.id, 'Notification ID')
  const deleted = await deleteNotification(database, req.user.id, notificationId)
  if (!deleted) {
    throw httpError(404, 'Notification not found.')
  }
  res.status(204).end()
}
