export async function insertProviderProfile(connection, profile) {
  const [result] = await connection.execute(
    `INSERT INTO provider_profiles
      (user_id, description, experience_years, service_categories, services_offered,
       service_area, pricing, profile_image, availability)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      profile.userId,
      profile.description,
      profile.experience,
      JSON.stringify(profile.serviceCategories),
      JSON.stringify(profile.servicesOffered),
      profile.serviceArea,
      JSON.stringify(profile.pricing),
      profile.profileImage,
      JSON.stringify({}),
    ],
  )
  return result.insertId
}

export async function ensureServiceCategory(connection, name) {
  await connection.execute(
    'INSERT IGNORE INTO service_categories (category_name, is_active) VALUES (?, 1)',
    [name],
  )
  const [rows] = await connection.execute(
    'SELECT category_id AS id, category_name AS name FROM service_categories WHERE category_name = ? AND is_active = 1 LIMIT 1',
    [name],
  )
  return rows[0] ?? null
}

export async function findProviderProfileByUserId(connection, userId) {
  const [rows] = await connection.execute(
    `SELECT provider_id AS id, user_id, description, experience_years AS experience,
            service_categories, services_offered,
            service_area, pricing, verification_status, profile_image, availability,
            created_at, updated_at
     FROM provider_profiles WHERE user_id = ? LIMIT 1`,
    [userId],
  )

  const profile = rows[0]
  if (!profile) {
    return null
  }

  return {
    id: profile.id,
    userId: profile.user_id,
    description: profile.description,
    experience: profile.experience,
    serviceCategories: profile.service_categories ?? [],
    servicesOffered: profile.services_offered ?? [],
    serviceArea: profile.service_area,
    pricing: profile.pricing ?? {},
    verificationStatus: profile.verification_status,
    profileImage: profile.profile_image,
    availability: profile.availability ?? {},
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  }
}
