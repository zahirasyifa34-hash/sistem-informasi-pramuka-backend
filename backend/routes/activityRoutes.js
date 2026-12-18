import { Router } from 'express';
import * as activityController from '../controllers/activityController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import {
  uploadMultipleActivityPhotos,
  uploadSingleActivityPhoto,
} from '../middleware/uploadPhoto.js';

const router = Router();

router.use(authenticate);

router.get('/', requireRole('Admin', 'Anggota'), activityController.listActivities);
router.post('/', requireRole('Admin'), activityController.createActivity);
router.put('/:id', requireRole('Admin'), activityController.updateActivity);
router.put('/:id/participants', requireRole('Admin'), activityController.updateParticipants);
router.delete('/:id', requireRole('Admin'), activityController.deleteActivity);

router.post(
  '/:id/photos',
  requireRole('Admin'),
  uploadMultipleActivityPhotos,
  activityController.uploadPhotos
);
router.put(
  '/:id/photos/:photoId',
  requireRole('Admin'),
  uploadSingleActivityPhoto,
  activityController.replacePhoto
);
router.delete('/:id/photos/:photoId', requireRole('Admin'), activityController.deletePhoto);
router.get(
  '/:id/photos/:photoId/file',
  requireRole('Admin', 'Anggota'),
  activityController.streamPhotoFile
);

export default router;
