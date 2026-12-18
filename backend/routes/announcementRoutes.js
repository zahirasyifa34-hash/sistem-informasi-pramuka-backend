import { Router } from 'express';
import * as announcementController from '../controllers/announcementController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', requireRole('Admin', 'Anggota'), announcementController.listAnnouncements);
router.post('/', requireRole('Admin'), announcementController.createAnnouncement);
router.put('/:id', requireRole('Admin'), announcementController.updateAnnouncement);
router.delete('/:id', requireRole('Admin'), announcementController.deleteAnnouncement);

export default router;
