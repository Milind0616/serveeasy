export async function findProviderApplications(connection, options) {
  const statusFilter = options.status === 'all' ? '' : 'AND pp.verification_status = ?'
  const values = options.status === 'all'
    ? [options.limit, options.offset]
    : [options.status, options.limit, options.offset]
  const [rows] = await connection.execute(
    `SELECT pp.provider_id AS id, pp.user_id AS userId,
            pp.verification_status AS verificationStatus,
            pp.description, pp.experience_years AS experience,
            pp.service_area AS serviceArea, pp.profile_image AS profileImage,
            pp.created_at AS createdAt,
            u.full_name AS name, u.email, u.phone, u.city,
            COUNT(DISTINCT s.service_id) AS serviceCount,
            COUNT(DISTINCT CASE WHEN s.is_active = 1 THEN s.service_id END) AS activeServiceCount
     FROM provider_profiles pp
     INNER JOIN users u ON u.user_id = pp.user_id
     LEFT JOIN services s ON s.provider_id = pp.provider_id
     WHERE u.is_active = 1 ${statusFilter}
     GROUP BY pp.provider_id
     ORDER BY FIELD(pp.verification_status, 'pending', 'approved', 'rejected'),
              pp.provider_id DESC
     LIMIT ? OFFSET ?`,
    values,
  )
  return rows.map((provider) => ({
    ...provider,
    serviceCount: Number(provider.serviceCount),
    activeServiceCount: Number(provider.activeServiceCount),
  }))
}

export async function countProviderApplications(connection, status) {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM provider_profiles pp
     INNER JOIN users u ON u.user_id = pp.user_id
     WHERE u.is_active = 1${status === 'all' ? '' : ' AND pp.verification_status = ?'}`,
    status === 'all' ? [] : [status],
  )
  return Number(rows[0].total)
}

export async function findProviderApplicationForUpdate(connection, providerId) {
  const [rows] = await connection.execute(
    `SELECT pp.provider_id AS id, pp.user_id AS userId,
            pp.verification_status AS verificationStatus, u.is_active AS isActive
     FROM provider_profiles pp
     INNER JOIN users u ON u.user_id = pp.user_id
     WHERE pp.provider_id = ?
     FOR UPDATE`,
    [providerId],
  )
  return rows[0] ?? null
}

export async function updateProviderVerification(connection, providerId, status) {
  await connection.execute(
    'UPDATE provider_profiles SET verification_status = ? WHERE provider_id = ?',
    [status, providerId],
  )
}

export async function findUsers(connection, options) {
  const conditions = []
  const values = []
  if (options.role !== 'all') {
    conditions.push('u.role = ?')
    values.push(options.role)
  }
  if (options.status !== 'all') {
    conditions.push('u.is_active = ?')
    values.push(options.status === 'active' ? 1 : 0)
  }
  if (options.search) {
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)')
    const search = `%${options.search}%`
    values.push(search, search, search)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const [rows] = await connection.execute(
    `SELECT u.user_id AS id, u.full_name AS name, u.email, u.phone, u.role,
            u.city, u.is_active AS isActive, u.created_at AS createdAt,
            pp.provider_id AS providerId,
            pp.verification_status AS verificationStatus,
            (SELECT COUNT(*) FROM appointments a
             WHERE a.customer_id = u.user_id OR a.provider_id = pp.provider_id) AS bookingCount
     FROM users u
     LEFT JOIN provider_profiles pp ON pp.user_id = u.user_id
     ${where}
     ORDER BY u.user_id DESC
     LIMIT ? OFFSET ?`,
    [...values, options.limit, options.offset],
  )
  return rows.map((user) => ({
    ...user,
    isActive: Boolean(user.isActive),
    bookingCount: Number(user.bookingCount),
  }))
}

export async function countUsers(connection, options) {
  const conditions = []
  const values = []
  if (options.role !== 'all') {
    conditions.push('role = ?')
    values.push(options.role)
  }
  if (options.status !== 'all') {
    conditions.push('is_active = ?')
    values.push(options.status === 'active' ? 1 : 0)
  }
  if (options.search) {
    conditions.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)')
    const search = `%${options.search}%`
    values.push(search, search, search)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS total FROM users ${where}`,
    values,
  )
  return Number(rows[0].total)
}

export async function findAllAdminAccountsForUpdate(connection) {
  const [rows] = await connection.execute(
    `SELECT user_id AS id, is_active AS isActive
     FROM users WHERE role = 'admin'
     ORDER BY user_id
     FOR UPDATE`,
  )
  return rows
}

export async function findUserForUpdate(connection, userId) {
  const [rows] = await connection.execute(
    `SELECT user_id AS id, role, is_active AS isActive
     FROM users WHERE user_id = ? FOR UPDATE`,
    [userId],
  )
  return rows[0] ?? null
}

export async function updateUserActiveStatus(connection, userId, isActive) {
  await connection.execute(
    'UPDATE users SET is_active = ? WHERE user_id = ?',
    [isActive ? 1 : 0, userId],
  )
}
