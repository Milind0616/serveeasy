import { database } from '../config/database.js'

export async function getHealth(req, res) {
  try {
    await database.query('SELECT 1')

    res.status(200).json({
      status: 'ok',
      database: 'connected',
    })
  } catch (error) {
    console.error(`Database health check failed: ${error.message}`)
    res.status(503).json({
      status: 'unavailable',
      database: 'disconnected',
    })
  }
}
