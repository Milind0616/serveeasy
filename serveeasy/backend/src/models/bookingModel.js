export async function findBookableService(connection, serviceId) {
  const [rows] = await connection.execute(
    `SELECT s.service_id AS serviceId, s.provider_id AS providerId,
            pp.user_id AS providerUserId,
            s.service_name AS serviceName, s.description AS serviceDescription,
            s.price, s.pricing_type AS pricingType,
            pp.verification_status AS verificationStatus,
            u.full_name AS providerName, u.city AS providerCity
     FROM services s
     INNER JOIN provider_profiles pp ON pp.provider_id = s.provider_id
     INNER JOIN users u ON u.user_id = pp.user_id
     WHERE s.service_id = ?
       AND s.is_active = 1
       AND pp.verification_status = 'approved'
       AND u.is_active = 1
     LIMIT 1`,
    [serviceId],
  )

  return rows[0] ?? null
}

export async function findPublicServiceById(connection, serviceId) {
  const [rows] = await connection.execute(
    `SELECT s.service_id AS id, s.provider_id AS providerId,
            s.service_name AS name, s.description, s.price,
            s.pricing_type AS pricingType, sc.category_name AS categoryName,
            pp.experience_years AS experience, pp.service_area AS serviceArea,
            u.full_name AS providerName, u.city AS city
     FROM services s
     INNER JOIN service_categories sc ON sc.category_id = s.category_id
     INNER JOIN provider_profiles pp ON pp.provider_id = s.provider_id
     INNER JOIN users u ON u.user_id = pp.user_id
     WHERE s.service_id = ?
       AND s.is_active = 1
       AND pp.verification_status = 'approved'
       AND u.is_active = 1
     LIMIT 1`,
    [serviceId],
  )

  return rows[0] ?? null
}

export async function findAvailableWindows(connection, providerId, dayOfWeek, lock = false) {
  const [rows] = await connection.execute(
    `SELECT start_time AS startTime, end_time AS endTime
     FROM provider_availability
     WHERE provider_id = ? AND day_of_week = ? AND is_available = 1
     ORDER BY start_time${lock ? ' FOR UPDATE' : ''}`,
    [providerId, dayOfWeek],
  )

  return rows
}

export async function findConflictingBookings(connection, providerId, appointmentDate, lock = false) {
  const [rows] = await connection.execute(
    `SELECT start_time AS startTime, end_time AS endTime
     FROM appointments
     WHERE provider_id = ?
       AND appointment_date = ?
       AND status IN ('pending', 'confirmed')${lock ? ' FOR UPDATE' : ''}`,
    [providerId, appointmentDate],
  )

  return rows
}

export async function insertBooking(connection, booking) {
  const [result] = await connection.execute(
    `INSERT INTO appointments
      (customer_id, provider_id, service_id, appointment_date, start_time,
       end_time, service_address, customer_requirements, estimated_price, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      booking.customerId,
      booking.providerId,
      booking.serviceId,
      booking.appointmentDate,
      booking.startTime,
      booking.endTime,
      booking.serviceAddress,
      booking.customerRequirements || null,
      booking.estimatedPrice,
    ],
  )

  return result.insertId
}

const bookingSelect = `
  SELECT a.appointment_id AS id, a.customer_id AS customerId,
         a.provider_id AS providerId, a.service_id AS serviceId,
         a.appointment_date AS appointmentDate, a.start_time AS startTime,
         a.end_time AS endTime, a.service_address AS serviceAddress,
         a.customer_requirements AS customerRequirements,
         a.estimated_price AS estimatedPrice, a.status,
         a.cancellation_reason AS cancellationReason, a.created_at AS createdAt,
         s.service_name AS serviceName, s.pricing_type AS pricingType,
         u.full_name AS providerName, u.city AS providerCity,
         r.review_id AS reviewId, r.rating AS reviewRating,
         r.comment AS reviewComment, r.created_at AS reviewCreatedAt
  FROM appointments a
  INNER JOIN services s ON s.service_id = a.service_id
  INNER JOIN provider_profiles pp ON pp.provider_id = a.provider_id
  INNER JOIN users u ON u.user_id = pp.user_id
  LEFT JOIN reviews r ON r.appointment_id = a.appointment_id`

function withReview(booking) {
  if (!booking) return null
  const { reviewId, reviewRating, reviewComment, reviewCreatedAt, ...bookingFields } = booking
  return {
    ...bookingFields,
    review: reviewId === null
      ? null
      : {
          id: reviewId,
          rating: reviewRating,
          comment: reviewComment,
          createdAt: reviewCreatedAt,
        },
  }
}

export async function findBookingById(connection, bookingId, customerId) {
  const [rows] = await connection.execute(
    `${bookingSelect} WHERE a.appointment_id = ? AND a.customer_id = ? LIMIT 1`,
    [bookingId, customerId],
  )

  return withReview(rows[0] ?? null)
}

export async function findBookingsByCustomer(connection, customerId, options) {
  const [rows] = await connection.execute(
    `${bookingSelect}
     WHERE a.customer_id = ?
     ORDER BY a.appointment_date DESC, a.start_time DESC, a.appointment_id DESC
     LIMIT ? OFFSET ?`,
    [customerId, options.limit, options.offset],
  )

  return rows.map(withReview)
}

export async function countBookingsByCustomer(connection, customerId) {
  const [[row]] = await connection.execute(
    'SELECT COUNT(*) AS total FROM appointments WHERE customer_id = ?',
    [customerId],
  )
  return Number(row.total)
}

export async function findCustomerBookingForUpdate(connection, bookingId, customerId) {
  const [rows] = await connection.execute(
    `SELECT a.appointment_id AS id, a.appointment_date AS appointmentDate,
            a.start_time AS startTime, a.status, a.provider_id AS providerId,
            pp.user_id AS providerUserId, s.service_name AS serviceName
     FROM appointments a
     INNER JOIN provider_profiles pp ON pp.provider_id = a.provider_id
     INNER JOIN services s ON s.service_id = a.service_id
     WHERE a.appointment_id = ? AND a.customer_id = ?
     FOR UPDATE`,
    [bookingId, customerId],
  )

  return rows[0] ?? null
}

export async function cancelCustomerBooking(connection, bookingId, customerId, reason) {
  await connection.execute(
    `UPDATE appointments
     SET status = 'cancelled', cancellation_reason = ?
     WHERE appointment_id = ? AND customer_id = ?`,
    [reason || null, bookingId, customerId],
  )
}
