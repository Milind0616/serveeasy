export async function findUserByEmail(connection, email) {
  const [rows] = await connection.execute(
    `SELECT user_id AS id, full_name AS name, email, phone, password_hash, role, address, city, pincode, is_active, created_at
     FROM users WHERE email = ? LIMIT 1`,
    [email],
  )

  return rows[0] ?? null
}

export async function findUserById(connection, id) {
  const [rows] = await connection.execute(
    `SELECT user_id AS id, full_name AS name, email, phone, role, address, city, pincode, is_active, created_at
     FROM users WHERE user_id = ? LIMIT 1`,
    [id],
  )

  return rows[0] ?? null
}

export async function insertUser(connection, user) {
  const [result] = await connection.execute(
    `INSERT INTO users
      (full_name, email, phone, password_hash, role, address, city, pincode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.name,
      user.email,
      user.phone,
      user.passwordHash,
      user.role,
      user.address,
      user.city,
      user.pincode,
    ],
  )

  return result.insertId
}

export function toPublicUser(user) {
  if (!user) {
    return null
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    address: user.address,
    city: user.city,
    pincode: user.pincode,
    isActive: Boolean(user.is_active),
    createdAt: user.created_at,
  }
}
