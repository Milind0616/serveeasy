export async function insertProviderProfile(connection, profile) {
  await connection.execute(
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
