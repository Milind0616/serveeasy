export async function findProviderForUser(connection, userId, lock = false) {
  const [rows] = await connection.execute(
    `SELECT pp.provider_id AS id, pp.verification_status AS verificationStatus,
            pp.description, pp.experience_years AS experience, pp.service_area AS serviceArea,
            pp.profile_image AS profileImage, u.full_name AS name, u.email, u.phone,
            u.address, u.city
     FROM provider_profiles pp
     INNER JOIN users u ON u.user_id = pp.user_id
     WHERE pp.user_id = ? AND u.is_active = 1
     LIMIT 1${lock ? ' FOR UPDATE' : ''}`,
    [userId],
  )
  return rows[0] ?? null
}

export async function findProviderAvailability(connection, providerId) {
  const [rows] = await connection.execute(
    `SELECT day_of_week AS dayOfWeek, start_time AS startTime, end_time AS endTime
     FROM provider_availability
     WHERE provider_id = ? AND is_available = 1
     ORDER BY FIELD(day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'),
              start_time`,
    [providerId],
  )
  return rows
}

export async function replaceProviderAvailability(connection, providerId, schedule) {
  await connection.execute('DELETE FROM provider_availability WHERE provider_id = ?', [providerId])
  for (const day of schedule) {
    if (day.enabled) {
      await connection.execute(
        `INSERT INTO provider_availability
          (provider_id, day_of_week, start_time, end_time, is_available)
         VALUES (?, ?, ?, ?, 1)`,
        [providerId, day.dayOfWeek, `${day.startTime}:00`, `${day.endTime}:00`],
      )
    }
  }
}

export async function findProviderServices(connection, providerId) {
  const [rows] = await connection.execute(
    `SELECT s.service_id AS id, s.service_name AS name, s.description, s.price,
            s.pricing_type AS pricingType, s.category_id AS categoryId,
            sc.category_name AS categoryName, s.is_active AS isActive
     FROM services s
     INNER JOIN service_categories sc ON sc.category_id = s.category_id
     WHERE s.provider_id = ?
     ORDER BY s.is_active DESC, sc.category_name, s.service_name`,
    [providerId],
  )
  return rows.map((service) => ({ ...service, isActive: Boolean(service.isActive) }))
}

export async function findActiveCategory(connection, categoryId) {
  const [rows] = await connection.execute(
    'SELECT category_id AS id, category_name AS name FROM service_categories WHERE category_id = ? AND is_active = 1 LIMIT 1',
    [categoryId],
  )
  return rows[0] ?? null
}

export async function insertProviderService(connection, providerId, service) {
  const [result] = await connection.execute(
    `INSERT INTO services
      (provider_id, category_id, service_name, description, price, pricing_type, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      providerId,
      service.categoryId,
      service.name,
      service.description || null,
      service.price,
      service.pricingType,
      service.isActive ? 1 : 0,
    ],
  )
  return result.insertId
}

export async function updateProviderService(connection, providerId, serviceId, service) {
  const [matches] = await connection.execute(
    'SELECT service_id FROM services WHERE service_id = ? AND provider_id = ? LIMIT 1',
    [serviceId, providerId],
  )
  if (matches.length === 0) {
    return false
  }

  const [result] = await connection.execute(
    `UPDATE services
     SET category_id = ?, service_name = ?, description = ?, price = ?,
         pricing_type = ?, is_active = ?
     WHERE service_id = ? AND provider_id = ?`,
    [
      service.categoryId,
      service.name,
      service.description || null,
      service.price,
      service.pricingType,
      service.isActive ? 1 : 0,
      serviceId,
      providerId,
    ],
  )
  return result.affectedRows > 0 || result.changedRows === 0
}

export async function findProviderBookings(connection, providerId, options) {
  const statusFilter = options.status ? 'AND a.status = ?' : ''
  const values = options.status
    ? [providerId, options.status, options.limit, options.offset]
    : [providerId, options.limit, options.offset]
  const [rows] = await connection.execute(
    `SELECT a.appointment_id AS id, a.customer_id AS customerId,
            a.service_id AS serviceId, DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointmentDate,
            TIME_FORMAT(a.start_time, '%H:%i:%s') AS startTime,
            TIME_FORMAT(a.end_time, '%H:%i:%s') AS endTime,
            a.service_address AS serviceAddress, a.customer_requirements AS customerRequirements,
            a.estimated_price AS estimatedPrice, a.status,
            a.cancellation_reason AS cancellationReason, a.created_at AS createdAt,
            s.service_name AS serviceName, u.full_name AS customerName, u.phone AS customerPhone
     FROM appointments a
     INNER JOIN services s ON s.service_id = a.service_id
     INNER JOIN users u ON u.user_id = a.customer_id
     WHERE a.provider_id = ? ${statusFilter}
     ORDER BY a.appointment_date DESC, a.start_time DESC, a.appointment_id DESC
     LIMIT ? OFFSET ?`,
    values,
  )
  return rows
}

export async function countProviderBookings(connection, providerId, status) {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS total FROM appointments
     WHERE provider_id = ?${status ? ' AND status = ?' : ''}`,
    status ? [providerId, status] : [providerId],
  )
  return Number(rows[0].total)
}

export async function findProviderBookingForUpdate(connection, providerId, bookingId) {
  const [rows] = await connection.execute(
    `SELECT a.appointment_id AS id, a.customer_id AS customerId,
            DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointmentDate,
            TIME_FORMAT(a.end_time, '%H:%i:%s') AS endTime, a.status,
            a.service_id AS serviceId, s.service_name AS serviceName
     FROM appointments a
     INNER JOIN services s ON s.service_id = a.service_id
     WHERE a.provider_id = ? AND a.appointment_id = ?
     FOR UPDATE`,
    [providerId, bookingId],
  )
  return rows[0] ?? null
}

export async function updateProviderBookingStatus(connection, providerId, bookingId, status, reason) {
  await connection.execute(
    `UPDATE appointments
     SET status = ?, cancellation_reason = ?
     WHERE provider_id = ? AND appointment_id = ?`,
    [status, reason || null, providerId, bookingId],
  )
}

export async function findProviderBookingById(connection, providerId, bookingId) {
  const [rows] = await connection.execute(
    `SELECT a.appointment_id AS id, a.customer_id AS customerId,
            a.service_id AS serviceId, DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS appointmentDate,
            TIME_FORMAT(a.start_time, '%H:%i:%s') AS startTime,
            TIME_FORMAT(a.end_time, '%H:%i:%s') AS endTime,
            a.service_address AS serviceAddress, a.customer_requirements AS customerRequirements,
            a.estimated_price AS estimatedPrice, a.status,
            a.cancellation_reason AS cancellationReason, a.created_at AS createdAt,
            s.service_name AS serviceName, u.full_name AS customerName, u.phone AS customerPhone
     FROM appointments a
     INNER JOIN services s ON s.service_id = a.service_id
     INNER JOIN users u ON u.user_id = a.customer_id
     WHERE a.provider_id = ? AND a.appointment_id = ? LIMIT 1`,
    [providerId, bookingId],
  )
  return rows[0] ?? null
}
