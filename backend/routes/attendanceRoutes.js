import { Router } from 'express';
import * as attendanceController from '../controllers/attendanceController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/me', requireRole('Anggota', 'Admin'), attendanceController.getMyAttendance);
router.get('/', requireRole('Admin'), attendanceController.getAttendance);
router.put('/schedules/:scheduleId', requireRole('Admin'), attendanceController.putScheduleAttendance);

export default router;
