export async function findReviewsByProvider(connection, providerId) {
  const [rows] = await connection.execute(
    `SELECT r.review_id AS id, r.rating, r.comment, r.created_at AS createdAt
     FROM reviews r
     INNER JOIN appointments a ON a.appointment_id = r.appointment_id
     WHERE r.provider_id = ?
       AND a.status = 'completed'
     ORDER BY r.created_at DESC, r.review_id DESC
     LIMIT 50`,
    [providerId],
  )
  return rows
}

export async function findAppointmentReviewForUpdate(connection, appointmentId, customerId) {
  const [rows] = await connection.execute(
    `SELECT appointment_id AS id, provider_id AS providerId, status
     FROM appointments
     WHERE appointment_id = ? AND customer_id = ?
     FOR UPDATE`,
    [appointmentId, customerId],
  )
  return rows[0] ?? null
}

export async function findReviewByAppointment(connection, appointmentId) {
  const [rows] = await connection.execute(
    `SELECT review_id AS id, rating, comment, created_at AS createdAt
     FROM reviews WHERE appointment_id = ? LIMIT 1`,
    [appointmentId],
  )
  return rows[0] ?? null
}

export async function insertReview(connection, review) {
  const [result] = await connection.execute(
    `INSERT INTO reviews (appointment_id, customer_id, provider_id, rating, comment)
     VALUES (?, ?, ?, ?, ?)`,
    [
      review.appointmentId,
      review.customerId,
      review.providerId,
      review.rating,
      review.comment,
    ],
  )
  return result.insertId
}
