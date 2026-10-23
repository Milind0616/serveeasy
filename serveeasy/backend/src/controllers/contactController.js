import { database } from '../config/database.js'
import { insertContactMessage } from '../models/contactMessageModel.js'
import { validateContactMessage } from '../utils/contactValidation.js'

export async function submitContactMessage(req, res) {
  const message = validateContactMessage(req.body)
  const messageId = await insertContactMessage(database, message)
  res.status(201).json({ messageId })
}
