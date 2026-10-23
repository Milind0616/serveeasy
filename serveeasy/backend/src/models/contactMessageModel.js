export async function insertContactMessage(connection, message) {
  const [result] = await connection.execute(
    `INSERT INTO contact_messages (name, email, subject, message)
     VALUES (?, ?, ?, ?)`,
    [message.name, message.email, message.subject, message.message],
  )
  return result.insertId
}

export async function findContactMessages(connection, options) {
  const statusFilter = options.status === 'all' ? '' : 'WHERE status = ?'
  const values = options.status === 'all'
    ? [options.limit, options.offset]
    : [options.status, options.limit, options.offset]
  const [rows] = await connection.execute(
    `SELECT message_id AS id, name, email, subject, message, status,
            created_at AS createdAt, read_at AS readAt
     FROM contact_messages
     ${statusFilter}
     ORDER BY FIELD(status, 'new', 'read'), created_at DESC, message_id DESC
     LIMIT ? OFFSET ?`,
    values,
  )
  return rows
}

export async function countContactMessages(connection, status) {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS total FROM contact_messages${status === 'all' ? '' : ' WHERE status = ?'}`,
    status === 'all' ? [] : [status],
  )
  return Number(rows[0].total)
}

export async function markContactMessageRead(connection, messageId) {
  const [result] = await connection.execute(
    `UPDATE contact_messages
     SET status = 'read', read_at = CURRENT_TIMESTAMP
     WHERE message_id = ?`,
    [messageId],
  )
  return result.affectedRows > 0
}
