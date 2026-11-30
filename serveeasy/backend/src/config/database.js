import mysql from 'mysql2/promise'

const requiredSettings = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_DATABASE']

for (const setting of requiredSettings) {
  if (!process.env[setting]) {
    throw new Error(`${setting} is required. Set it in backend/.env.`)
  }
}

const port = Number(process.env.MYSQL_PORT || 3306)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('MYSQL_PORT must be a valid port number.')
}

export const database = mysql.createPool({
  host: process.env.MYSQL_HOST,
  port,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

export async function connectDatabase() {
  await database.query('SELECT 1')
  await initializeSchema()
  console.log('Connected to MySQL.')
}

async function initializeSchema() {
  await database.query(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INT NOT NULL AUTO_INCREMENT,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(15) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('customer', 'provider', 'admin') NOT NULL DEFAULT 'customer',
      address VARCHAR(255) NULL,
      city VARCHAR(100) NULL,
      pincode VARCHAR(10) NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id),
      UNIQUE KEY users_email_unique (email),
      KEY users_role_active_index (role, is_active)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS provider_profiles (
      provider_id INT NOT NULL AUTO_INCREMENT,
      user_id INT NOT NULL,
      description TEXT NULL,
      experience_years INT NOT NULL DEFAULT 0,
      verification_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
      profile_image VARCHAR(500) NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (provider_id),
      UNIQUE KEY provider_profiles_user_unique (user_id),
      CONSTRAINT fk_provider_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS service_categories (
      category_id INT NOT NULL AUTO_INCREMENT,
      category_name VARCHAR(100) NOT NULL,
      description TEXT NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (category_id),
      UNIQUE KEY service_categories_name_unique (category_name)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS services (
      service_id INT NOT NULL AUTO_INCREMENT,
      provider_id INT NOT NULL,
      category_id INT NOT NULL,
      service_name VARCHAR(150) NOT NULL,
      description TEXT NULL,
      price DECIMAL(10,2) NOT NULL,
      pricing_type ENUM('fixed', 'hourly', 'starting_from') NOT NULL DEFAULT 'fixed',
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (service_id),
      KEY services_provider_active_index (provider_id, is_active),
      KEY services_category_index (category_id),
      CONSTRAINT fk_service_provider
        FOREIGN KEY (provider_id) REFERENCES provider_profiles (provider_id),
      CONSTRAINT fk_service_category
        FOREIGN KEY (category_id) REFERENCES service_categories (category_id)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS provider_availability (
      availability_id INT NOT NULL AUTO_INCREMENT,
      provider_id INT NOT NULL,
      day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday') NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      is_available TINYINT(1) NOT NULL DEFAULT 1,
      PRIMARY KEY (availability_id),
      UNIQUE KEY provider_availability_day_unique (provider_id, day_of_week),
      CONSTRAINT fk_availability_provider
        FOREIGN KEY (provider_id) REFERENCES provider_profiles (provider_id)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS appointments (
      appointment_id INT NOT NULL AUTO_INCREMENT,
      customer_id INT NOT NULL,
      provider_id INT NOT NULL,
      service_id INT NOT NULL,
      appointment_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      service_address VARCHAR(255) NOT NULL,
      customer_requirements TEXT NULL,
      estimated_price DECIMAL(10,2) NOT NULL,
      status ENUM('pending', 'confirmed', 'completed', 'cancelled', 'rejected') NOT NULL DEFAULT 'pending',
      cancellation_reason TEXT NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (appointment_id),
      KEY idx_customer_appointments (customer_id, appointment_date),
      KEY idx_provider_appointments (provider_id, appointment_date),
      KEY idx_appointment_status (status),
      CONSTRAINT fk_appointment_customer
        FOREIGN KEY (customer_id) REFERENCES users (user_id),
      CONSTRAINT fk_appointment_provider
        FOREIGN KEY (provider_id) REFERENCES provider_profiles (provider_id),
      CONSTRAINT fk_appointment_service
        FOREIGN KEY (service_id) REFERENCES services (service_id)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      review_id INT NOT NULL AUTO_INCREMENT,
      appointment_id INT NOT NULL,
      customer_id INT NOT NULL,
      provider_id INT NOT NULL,
      rating TINYINT UNSIGNED NOT NULL,
      comment TEXT NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (review_id),
      UNIQUE KEY reviews_appointment_unique (appointment_id),
      KEY reviews_provider_created_index (provider_id, created_at),
      CONSTRAINT fk_review_appointment
        FOREIGN KEY (appointment_id) REFERENCES appointments (appointment_id),
      CONSTRAINT fk_review_customer
        FOREIGN KEY (customer_id) REFERENCES users (user_id),
      CONSTRAINT fk_review_provider
        FOREIGN KEY (provider_id) REFERENCES provider_profiles (provider_id),
      CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      message_id INT NOT NULL AUTO_INCREMENT,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) NOT NULL,
      subject VARCHAR(150) NOT NULL,
      message TEXT NOT NULL,
      status ENUM('new', 'read') NOT NULL DEFAULT 'new',
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      read_at TIMESTAMP NULL DEFAULT NULL,
      PRIMARY KEY (message_id),
      KEY contact_messages_status_created_index (status, created_at)
    ) ENGINE=InnoDB
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      notification_id INT NOT NULL AUTO_INCREMENT,
      user_id INT NOT NULL,
      type VARCHAR(50) NOT NULL,
      title VARCHAR(150) NOT NULL,
      message VARCHAR(1000) NOT NULL,
      link VARCHAR(255) NULL,
      created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
      read_at TIMESTAMP NULL DEFAULT NULL,
      PRIMARY KEY (notification_id),
      KEY notifications_user_read_created_index (user_id, read_at, created_at),
      CONSTRAINT fk_notification_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `)

  await database.query(`
    INSERT IGNORE INTO service_categories (category_name) VALUES
      ('Appliance Repair'), ('Beauty Services'), ('Bike Repair'), ('Car Repair'),
      ('Driver'), ('Electrician'), ('Home Cleaning'), ('Home Tutor'),
      ('Medical Assistance'), ('Plumber'), ('Other')
  `)

  const [providerCategories] = await database.query(
    'SELECT service_categories FROM provider_profiles WHERE service_categories IS NOT NULL',
  )
  for (const row of providerCategories) {
    let categories = []
    try {
      categories = typeof row.service_categories === 'string'
        ? JSON.parse(row.service_categories)
        : row.service_categories
    } catch {
      categories = []
    }
    if (Array.isArray(categories)) {
      for (const categoryName of categories) {
        if (typeof categoryName === 'string' && categoryName.trim()) {
          await database.execute(
            'INSERT IGNORE INTO service_categories (category_name, is_active) VALUES (?, 1)',
            [categoryName.trim()],
          )
        }
      }
    }

    const [providersToMigrate] = await database.query(`
      SELECT pp.provider_id, pp.services_offered, pp.pricing, pp.service_categories
      FROM provider_profiles pp
      INNER JOIN users u ON u.user_id = pp.user_id
      LEFT JOIN services s ON s.provider_id = pp.provider_id AND s.is_active = 1
      WHERE pp.verification_status = 'approved' AND u.is_active = 1
      GROUP BY pp.provider_id
      HAVING COUNT(s.service_id) = 0
    `)
    for (const provider of providersToMigrate) {
      let offered = []
      let categories = []
      let pricing = {}
      try {
        offered = typeof provider.services_offered === 'string'
          ? JSON.parse(provider.services_offered)
          : provider.services_offered
        categories = typeof provider.service_categories === 'string'
          ? JSON.parse(provider.service_categories)
          : provider.service_categories
        pricing = typeof provider.pricing === 'string'
          ? JSON.parse(provider.pricing)
          : provider.pricing
      } catch {
        offered = []
      }
      const categoryName = Array.isArray(categories) && categories[0]
        ? String(categories[0]).trim()
        : ''
      if (!categoryName || !Array.isArray(offered) || offered.length === 0) continue

      await database.execute(
        'INSERT IGNORE INTO service_categories (category_name, is_active) VALUES (?, 1)',
        [categoryName],
      )
      const [categoryRows] = await database.execute(
        'SELECT category_id FROM service_categories WHERE category_name = ? AND is_active = 1 LIMIT 1',
        [categoryName],
      )
      if (categoryRows.length === 0) continue

      const amount = Number(pricing?.amount)
      const price = Number.isFinite(amount) ? amount : 0
      for (const offeredName of offered) {
        if (typeof offeredName !== 'string' || !offeredName.trim()) continue
        await database.execute(
          `INSERT INTO services
            (provider_id, category_id, service_name, description, price, pricing_type, is_active)
           VALUES (?, ?, ?, NULL, ?, 'starting_from', 1)`,
          [provider.provider_id, categoryRows[0].category_id, offeredName.trim(), price],
        )
      }
    }
  }

  await ensureProviderProfileColumn('service_categories', 'JSON NULL')
  await ensureProviderProfileColumn('services_offered', 'JSON NULL')
  await ensureProviderProfileColumn('service_area', 'VARCHAR(100) NULL')
  await ensureProviderProfileColumn('pricing', 'JSON NULL')
  await ensureProviderProfileColumn('availability', 'JSON NULL')
  await ensureProviderProfileColumn(
    'updated_at',
    'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
  )
}

async function ensureProviderProfileColumn(columnName, definition) {
  const [columns] = await database.query('SHOW COLUMNS FROM provider_profiles')
  if (!columns.some((column) => column.Field === columnName)) {
    await database.query(`ALTER TABLE provider_profiles ADD COLUMN \`${columnName}\` ${definition}`)
  }
}
