import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.get(
  '/summary',
  authenticate,
  requireRole('Admin', 'Anggota'),
  dashboardController.getSummary
);

export default router;
