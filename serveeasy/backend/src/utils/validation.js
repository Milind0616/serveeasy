import { httpError } from './httpError.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^\+?[0-9\s().-]{7,20}$/

function requiredText(value, field, maxLength) {
  if (typeof value !== 'string') {
    throw httpError(400, `${field} is required.`)
  }

  const normalized = value.trim()
  if (normalized.length === 0 || normalized.length > maxLength) {
    throw httpError(400, `${field} must be between 1 and ${maxLength} characters.`)
  }

  return normalized
}

function validateCommonFields(body) {
  const name = requiredText(body.name, 'Name', 100)
  const email = requiredText(body.email, 'Email', 150).toLowerCase()
  const phone = requiredText(body.phone, 'Phone', 15)
  const password = body.password
  const confirmPassword = body.confirmPassword

  if (!emailPattern.test(email)) {
    throw httpError(400, 'Enter a valid email address.')
  }
  if (!phonePattern.test(phone)) {
    throw httpError(400, 'Enter a valid phone number.')
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw httpError(400, 'Password must be at least 8 characters and no more than 72 bytes.')
  }
  if (typeof confirmPassword !== 'string' || confirmPassword !== password) {
    throw httpError(400, 'Password and confirmation must match.')
  }

  return { name, email, phone, password }
}

export function validateRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }

  const common = validateCommonFields(body)
  const role = body.role

  if (role === 'customer') {
    const address = requiredText(body.address, 'Address', 255)
    const city = requiredText(body.city, 'City', 100)
    const pincode = requiredText(body.pincode, 'Pincode', 10)
    if (pincode.length < 3) {
      throw httpError(400, 'Pincode must be at least 3 characters.')
    }

    return { ...common, role, address, city, pincode }
  }

  if (role === 'provider') {
    const city = requiredText(body.city, 'City', 100)
    const address = requiredText(body.address, 'Address', 255)
    const serviceCategory = requiredText(body.serviceCategory, 'Service category', 100)
    const customServiceCategory = body.customServiceCategory
      ? requiredText(body.customServiceCategory, 'Custom service category', 100)
      : null
    if (serviceCategory.toLowerCase() === 'other' && !customServiceCategory) {
      throw httpError(400, 'Custom service category is required when category is Other.')
    }
    const description = requiredText(body.description, 'Description', 2000)
    const servicesOffered = body.servicesOffered
    const experience = body.experience
    const servicePricing = body.servicePricing
    let profileImage = null

    if (!Array.isArray(servicesOffered) || servicesOffered.length === 0 || servicesOffered.length > 20) {
      throw httpError(400, 'Provide between 1 and 20 services offered.')
    }
    const normalizedServices = servicesOffered.map((service) => requiredText(service, 'Service name', 100))
    if (typeof experience !== 'number' || !Number.isInteger(experience) || experience < 0 || experience > 70) {
      throw httpError(400, 'Experience must be a whole number between 0 and 70.')
    }
    if (typeof servicePricing !== 'number' || !Number.isFinite(servicePricing) || servicePricing < 0 || servicePricing > 99999999.99) {
      throw httpError(400, 'Service pricing must be a valid non-negative amount.')
    }
    if (body.profileImage !== undefined && body.profileImage !== '') {
      profileImage = requiredText(body.profileImage, 'Profile image URL', 500)
      try {
        const imageUrl = new URL(profileImage)
        if (!['http:', 'https:'].includes(imageUrl.protocol)) {
          throw new Error('Invalid URL scheme.')
        }
      } catch {
        throw httpError(400, 'Profile image must be a valid HTTP or HTTPS URL.')
      }
    }

    return {
      ...common,
      role,
      address,
      city,
      pincode: null,
      description,
      experience,
      serviceCategories: [customServiceCategory || serviceCategory],
      servicesOffered: normalizedServices,
      serviceArea: city,
      pricing: { amount: servicePricing, currency: 'INR', pricingType: 'starting_at' },
      profileImage,
    }
  }

  throw httpError(400, 'Role must be customer or provider.')
}

export function validateLogin(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A JSON request body is required.')
  }

  const email = requiredText(body.email, 'Email', 150).toLowerCase()
  if (!emailPattern.test(email)) {
    throw httpError(400, 'Enter a valid email address.')
  }
  if (typeof body.password !== 'string' || body.password.length === 0 || Buffer.byteLength(body.password, 'utf8') > 72) {
    throw httpError(400, 'Password is required and must not exceed 72 bytes.')
  }

  return { email, password: body.password }
}
