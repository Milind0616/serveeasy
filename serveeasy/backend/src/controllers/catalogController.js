import { database } from '../config/database.js'
import { findPublicServiceById } from '../models/bookingModel.js'
import { findReviewsByProvider } from '../models/reviewModel.js'
import { httpError } from '../utils/httpError.js'

const defaultPageSize = 9
const maximumPageSize = 50
const sortOptions = {
  'price-asc': 's.price ASC, s.service_id DESC',
  'price-desc': 's.price DESC, s.service_id DESC',
  'experience-asc': 'pp.experience_years ASC, s.service_id DESC',
  'experience-desc': 'pp.experience_years DESC, s.service_id DESC',
  newest: 's.service_id DESC',
}

function readInteger(value, name, defaultValue, maximum = Number.MAX_SAFE_INTEGER, minimum = 1) {
  if (value === undefined) {
    return defaultValue
  }

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw httpError(400, `${name} must be a positive whole number.`)
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw httpError(400, `${name} is outside the allowed range.`)
  }

  return parsed
}

function readPrice(value, name) {
  if (value === undefined || value === '') {
    return undefined
  }
  if (typeof value !== 'string') {
    throw httpError(400, `${name} must be a valid non-negative price.`)
  }

  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 99999999.99) {
    throw httpError(400, `${name} must be a valid non-negative price.`)
  }

  return parsed
}

function readSearchText(value, name) {
  if (value === undefined || value === '') {
    return undefined
  }

  if (typeof value !== 'string' || value.trim().length > 100) {
    throw httpError(400, `${name} must not exceed 100 characters.`)
  }

  return value.trim()
}

function buildCatalogFilters(query, options = {}) {
  const conditions = []
  const values = []
  const search = readSearchText(query.q, 'Search')
  const city = readSearchText(query.city, 'City')
  const categoryId = readInteger(query.category, 'Category', undefined)
  const minimumPrice = readPrice(query.minPrice, 'Minimum price')
  const maximumPrice = readPrice(query.maxPrice, 'Maximum price')
  const minimumExperience = query.minExperience === undefined
    ? undefined
    : readInteger(query.minExperience, 'Minimum experience', undefined, 70, 0)

  if (minimumPrice !== undefined && maximumPrice !== undefined && minimumPrice > maximumPrice) {
    throw httpError(400, 'Minimum price cannot exceed maximum price.')
  }
  if (search) {
    conditions.push('(s.service_name LIKE ? OR s.description LIKE ? OR u.full_name LIKE ? OR u.city LIKE ?)')
    const pattern = `%${search}%`
    values.push(pattern, pattern, pattern, pattern)
  }
  if (city) {
    conditions.push('u.city LIKE ?')
    values.push(`%${city}%`)
  }
  if (categoryId !== undefined) {
    conditions.push('s.category_id = ?')
    values.push(categoryId)
  }
  if (minimumPrice !== undefined) {
    conditions.push('s.price >= ?')
    values.push(minimumPrice)
  }
  if (maximumPrice !== undefined) {
    conditions.push('s.price <= ?')
    values.push(maximumPrice)
  }
  if (minimumExperience !== undefined) {
    conditions.push('pp.experience_years >= ?')
    values.push(minimumExperience)
  }
  if (options.providerId !== undefined) {
    conditions.push('pp.provider_id = ?')
    values.push(options.providerId)
  }

  return {
    where: conditions.length ? `AND ${conditions.join(' AND ')}` : '',
    values,
  }
}

export async function getCategories(req, res) {
  const [categories] = await database.execute(
    `SELECT category_id AS id, category_name AS name, description
     FROM service_categories
     WHERE is_active = 1
     ORDER BY category_name ASC`,
  )

  res.json({ categories })
}

export async function getServices(req, res) {
  const page = readInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readInteger(req.query.limit, 'Limit', defaultPageSize, maximumPageSize)
  const sort = req.query.sort ?? 'newest'
  if (typeof sort !== 'string' || !Object.hasOwn(sortOptions, sort)) {
    throw httpError(400, 'Sort must be price-asc, price-desc, experience-asc, experience-desc, or newest.')
  }

  const filters = buildCatalogFilters(req.query)
  const from = `
    FROM services s
    INNER JOIN provider_profiles pp ON pp.provider_id = s.provider_id
    INNER JOIN users u ON u.user_id = pp.user_id
    INNER JOIN service_categories sc ON sc.category_id = s.category_id
    WHERE s.is_active = 1
      AND pp.verification_status = 'approved'
      AND u.is_active = 1
      ${filters.where}`
  const [[countRow]] = await database.execute(
    `SELECT COUNT(*) AS total ${from}`,
    filters.values,
  )
  const offset = (page - 1) * limit
  const [services] = await database.execute(
    `SELECT s.service_id AS id, s.service_name AS name, s.description, s.price,
            s.pricing_type AS pricingType, sc.category_id AS categoryId,
            sc.category_name AS categoryName, pp.provider_id AS providerId,
            u.full_name AS providerName, u.city, pp.experience_years AS experience,
            pp.verification_status AS verificationStatus, pp.profile_image AS profileImage
     ${from}
     ORDER BY ${sortOptions[sort]}
     LIMIT ? OFFSET ?`,
    [...filters.values, limit, offset],
  )
  const total = Number(countRow.total)

  res.json({
    services,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
}

export async function getServiceById(req, res) {
  const serviceId = readInteger(req.params.id, 'Service ID')
  const service = await findPublicServiceById(database, serviceId)
  if (!service) {
    throw httpError(404, 'Service not found.')
  }

  res.json({ service })
}

export async function getProviders(req, res) {
  const page = readInteger(req.query.page, 'Page', 1, 1000000)
  const limit = readInteger(req.query.limit, 'Limit', defaultPageSize, maximumPageSize)
  const sort = req.query.sort ?? 'newest'
  if (typeof sort !== 'string' || !['newest', 'experience-asc', 'experience-desc'].includes(sort)) {
    throw httpError(400, 'Provider sort must be newest, experience-asc, or experience-desc.')
  }

  const filters = buildCatalogFilters(req.query)
  const from = `
    FROM provider_profiles pp
    INNER JOIN users u ON u.user_id = pp.user_id
    LEFT JOIN services s ON s.provider_id = pp.provider_id AND s.is_active = 1
    LEFT JOIN service_categories sc ON sc.category_id = s.category_id
    WHERE pp.verification_status = 'approved'
      AND u.is_active = 1
      ${filters.where}`
  const [[countRow]] = await database.execute(
    `SELECT COUNT(DISTINCT pp.provider_id) AS total ${from}`,
    filters.values,
  )
  const offset = (page - 1) * limit
  const orderBy = sort === 'newest'
    ? 'pp.provider_id DESC'
    : `pp.experience_years ${sort === 'experience-asc' ? 'ASC' : 'DESC'}, pp.provider_id DESC`
  const [providers] = await database.execute(
    `SELECT pp.provider_id AS id, u.full_name AS name, pp.description,
            pp.experience_years AS experience, u.city, pp.service_area AS serviceArea,
            pp.verification_status AS verificationStatus, pp.profile_image AS profileImage,
            GROUP_CONCAT(DISTINCT sc.category_name ORDER BY sc.category_name SEPARATOR ',') AS categories,
            COUNT(DISTINCT s.service_id) AS serviceCount
     ${from}
     GROUP BY pp.provider_id
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...filters.values, limit, offset],
  )
  const total = Number(countRow.total)

  res.json({
    providers: providers.map((provider) => ({
      ...provider,
      categories: provider.categories ? provider.categories.split(',') : [],
      serviceCount: Number(provider.serviceCount),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
}

export async function getProviderById(req, res) {
  const providerId = readInteger(req.params.id, 'Provider ID')
  const [providers] = await database.execute(
    `SELECT pp.provider_id AS id, u.full_name AS name, u.phone, u.city,
            u.address, pp.description, pp.experience_years AS experience,
            pp.service_area AS serviceArea, pp.verification_status AS verificationStatus,
            pp.profile_image AS profileImage
     FROM provider_profiles pp
     INNER JOIN users u ON u.user_id = pp.user_id
     WHERE pp.provider_id = ?
       AND pp.verification_status = 'approved'
       AND u.is_active = 1
     LIMIT 1`,
    [providerId],
  )

  const provider = providers[0]
  if (!provider) {
    throw httpError(404, 'Provider not found.')
  }

  const [services, reviews] = await Promise.all([
    database.execute(
    `SELECT s.service_id AS id, s.service_name AS name, s.description, s.price,
            s.pricing_type AS pricingType, sc.category_id AS categoryId,
            sc.category_name AS categoryName
     FROM services s
     INNER JOIN service_categories sc ON sc.category_id = s.category_id
     WHERE s.provider_id = ? AND s.is_active = 1
     ORDER BY sc.category_name, s.service_name`,
      [providerId],
    ).then(([rows]) => rows),
    findReviewsByProvider(database, providerId),
  ])

  res.json({ provider, services, reviews })
}
