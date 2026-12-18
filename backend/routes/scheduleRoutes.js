import { Router } from 'express';
import * as scheduleController from '../controllers/scheduleController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', requireRole('Admin', 'Anggota'), scheduleController.listSchedules);
router.post('/', requireRole('Admin'), scheduleController.createSchedule);
router.put('/:id', requireRole('Admin'), scheduleController.updateSchedule);
router.delete('/:id', requireRole('Admin'), scheduleController.deleteSchedule);

export default router;
