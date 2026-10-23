export async function insertNotification(connection, notification) {
  await connection.execute(
    `INSERT INTO notifications (user_id, type, title, message, link)
     VALUES (?, ?, ?, ?, ?)`,
    [
      notification.userId,
      notification.type,
      notification.title,
      notification.message,
      notification.link || null,
    ],
  )
}

export async function findNotifications(connection, userId, options) {
  const [rows] = await connection.execute(
    `SELECT notification_id AS id, type, title, message, link,
            created_at AS createdAt, read_at AS readAt
     FROM notifications
     WHERE user_id = ?
     ORDER BY (read_at IS NULL) DESC, created_at DESC, notification_id DESC
     LIMIT ? OFFSET ?`,
    [userId, options.limit, options.offset],
  )
  return rows
}

export async function countNotifications(connection, userId) {
  const [[row]] = await connection.execute(
    `SELECT COUNT(*) AS total,
            SUM(read_at IS NULL) AS unread
     FROM notifications WHERE user_id = ?`,
    [userId],
  )
  return { total: Number(row.total), unread: Number(row.unread || 0) }
}

export async function markNotificationRead(connection, userId, notificationId) {
  const [result] = await connection.execute(
    `UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
     WHERE user_id = ? AND notification_id = ?`,
    [userId, notificationId],
  )
  return result.affectedRows > 0
}

export async function markAllNotificationsRead(connection, userId) {
  const [result] = await connection.execute(
    `UPDATE notifications SET read_at = CURRENT_TIMESTAMP
     WHERE user_id = ? AND read_at IS NULL`,
    [userId],
  )
  return result.affectedRows
}

export async function deleteNotification(connection, userId, notificationId) {
  const [result] = await connection.execute(
    'DELETE FROM notifications WHERE user_id = ? AND notification_id = ?',
    [userId, notificationId],
  )
  return result.affectedRows > 0
}
