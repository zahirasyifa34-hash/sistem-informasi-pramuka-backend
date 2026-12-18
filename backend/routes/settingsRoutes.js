import { Router } from 'express';
import * as settingsController from '../controllers/settingsController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/identity', authenticate, settingsController.getIdentity);

export default router;
