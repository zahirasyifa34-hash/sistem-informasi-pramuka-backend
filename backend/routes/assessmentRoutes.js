import { Router } from 'express';
import * as assessmentController from '../controllers/assessmentController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', requireRole('Admin', 'Anggota'), assessmentController.listAssessments);
router.put('/:memberId', requireRole('Admin'), assessmentController.updateAssessment);

export default router;
