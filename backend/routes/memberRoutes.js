import { Router } from 'express';
import * as memberController from '../controllers/memberController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireMemberOwnership, requireRole } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', requireRole('Admin'), memberController.listMembers);
router.get('/:id', requireRole('Admin', 'Anggota'), requireMemberOwnership('id'), memberController.getMemberById);
router.post('/', requireRole('Admin'), memberController.createMember);
router.put('/:id', requireRole('Admin'), memberController.updateMember);
router.delete('/:id', requireRole('Admin'), memberController.deleteMember);

export default router;
