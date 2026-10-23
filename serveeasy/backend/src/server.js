import 'dotenv/config'
import app from './app.js'
import { validateAuthConfiguration } from './config/auth.js'
import { connectDatabase } from './config/database.js'

const port = Number(process.env.PORT) || 5000

try {
  validateAuthConfiguration()
  await connectDatabase()
  app.listen(port, () => {
    console.log(`ServeEase API listening on http://localhost:${port}`)
  })
} catch (error) {
  console.error(`Server startup failed: ${error.message}`)
  process.exitCode = 1
}
