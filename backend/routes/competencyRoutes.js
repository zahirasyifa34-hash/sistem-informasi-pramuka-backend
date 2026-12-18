import { Router } from 'express';
import * as competencyController from '../controllers/competencyController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/master', requireRole('Admin', 'Anggota'), competencyController.listMaster);
router.post('/master', requireRole('Admin'), competencyController.createMaster);
router.put('/master/:id', requireRole('Admin'), competencyController.updateMaster);
router.delete('/master/:id', requireRole('Admin'), competencyController.deleteMaster);

router.get('/progress', requireRole('Admin', 'Anggota'), competencyController.getProgress);
router.put('/progress', requireRole('Admin'), competencyController.putProgress);

export default router;
