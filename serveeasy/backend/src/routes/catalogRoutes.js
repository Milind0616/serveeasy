import { Router } from 'express'
import {
  getCategories,
  getProviderById,
  getProviders,
  getServiceById,
  getServices,
} from '../controllers/catalogController.js'

const router = Router()

router.get('/categories', getCategories)
router.get('/services/:id', getServiceById)
router.get('/services', getServices)
router.get('/providers', getProviders)
router.get('/providers/:id', getProviderById)

export default router
