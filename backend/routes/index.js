import { Router } from 'express';
import activityRoutes from './activityRoutes.js';
import announcementRoutes from './announcementRoutes.js';
import assessmentRoutes from './assessmentRoutes.js';
import attendanceRoutes from './attendanceRoutes.js';
import authRoutes from './authRoutes.js';
import competencyRoutes from './competencyRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import healthRoutes from './healthRoutes.js';
import memberRoutes from './memberRoutes.js';
import reportRoutes from './reportRoutes.js';
import scheduleRoutes from './scheduleRoutes.js';
import settingsRoutes from './settingsRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/settings', settingsRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/members', memberRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/activities', activityRoutes);
router.use('/announcements', announcementRoutes);
router.use('/competencies', competencyRoutes);
router.use('/assessments', assessmentRoutes);
router.use('/reports', reportRoutes);

export default router;
