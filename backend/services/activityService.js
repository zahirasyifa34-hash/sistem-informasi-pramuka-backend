import fs from 'node:fs/promises';
import { withTransaction } from '../config/database.js';
import {
  MAX_ACTIVITY_PHOTOS,
  cleanupUploadedFiles,
  resolveSafePhotoPath,
  safeDeleteStoredFile,
  sanitizeOriginalFilename,
  validateUploadedImageMagicBytes,
} from '../middleware/uploadPhoto.js';
import {
  archiveActivityById,
  countPhotosForActivity,
  deleteActivityPhotoById,
  findActiveActivities,
  findActivityById,
  findActivityPhotoById,
  findParticipantsByActivityIds,
  findPhotosByActivityIds,
  insertActivity,
  insertActivityPhoto,
  replaceActivityParticipants,
  updateActivityById,
  updateActivityPhotoById,
} from '../repositories/activityRepository.js';
import { findExistingMemberIds } from '../repositories/attendanceRepository.js';
import { AppError } from '../utils/appError.js';

function formatPhoto(row) {
  return {
    id: row.id,
    name: row.original_name,
    url: `/api/v1/activities/${row.activity_id}/photos/${row.id}/file`,
  };
}

function formatActivity(row, photos = [], participantIds = []) {
  return {
    id: row.id,
    title: row.title,
    activityDate: row.activity_date,
    place: row.place_name,
    status: row.activity_status,
    participants: row.participant_count,
    participantIds,
    description: row.description_text ?? '',
    photos: photos.map(formatPhoto),
  };
}

async function hydrateActivities(activityRows, connection) {
  if (!activityRows.length) {
    return [];
  }
  const activityIds = activityRows.map((a) => a.id);
  const [photoRows, participantRows] = await Promise.all([
    findPhotosByActivityIds(activityIds, connection),
    findParticipantsByActivityIds(activityIds, connection),
  ]);

  const photosByActivity = new Map();
  for (const photo of photoRows) {
    const list = photosByActivity.get(photo.activity_id) || [];
    list.push(photo);
    photosByActivity.set(photo.activity_id, list);
  }

  const participantsByActivity = new Map();
  for (const part of participantRows) {
    const list = participantsByActivity.get(part.activity_id) || [];
    list.push(part.member_id);
    participantsByActivity.set(part.activity_id, list);
  }

  return activityRows.map((row) =>
    formatActivity(
      row,
      photosByActivity.get(row.id) || [],
      participantsByActivity.get(row.id) || []
    )
  );
}

async function hydrateSingleActivity(activityId, connection) {
  const row = await findActivityById(activityId, connection);
  if (!row) {
    throw new AppError('Data kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
  }
  const [hydrated] = await hydrateActivities([row], connection);
  return hydrated;
}

export async function listActivities() {
  const rows = await findActiveActivities();
  return hydrateActivities(rows);
}

export async function createActivity(payload, userId) {
  return withTransaction(async (connection) => {
    const participantIds = payload.participantIds ?? null;
    if (participantIds && participantIds.length > 0) {
      const existing = await findExistingMemberIds(participantIds, connection);
      if (existing.size !== participantIds.length) {
        throw new AppError('Satu atau lebih ID anggota peserta tidak ditemukan.', 404, 'NOT_FOUND');
      }
    }

    const activityId = await insertActivity(
      {
        title: payload.title,
        activityDate: payload.activityDate,
        place: payload.place,
        status: payload.status,
        participants: participantIds ? participantIds.length : payload.participants,
        description: payload.description,
        createdBy: userId,
      },
      connection
    );

    if (participantIds) {
      await replaceActivityParticipants(activityId, participantIds, connection);
    }

    return hydrateSingleActivity(activityId, connection);
  });
}

export async function updateActivity(activityId, payload) {
  return withTransaction(async (connection) => {
    const existing = await findActivityById(activityId, connection);
    if (!existing) {
      throw new AppError('Data kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
    }

    const participantIds = payload.participantIds ?? null;
    if (participantIds && participantIds.length > 0) {
      const existingMembers = await findExistingMemberIds(participantIds, connection);
      if (existingMembers.size !== participantIds.length) {
        throw new AppError('Satu atau lebih ID anggota peserta tidak ditemukan.', 404, 'NOT_FOUND');
      }
    }

    const nextParticipantsCount = participantIds
      ? participantIds.length
      : payload.participants ?? existing.participant_count;

    await updateActivityById(
      activityId,
      {
        title: payload.title,
        activityDate: payload.activityDate,
        place: payload.place,
        status: payload.status ?? existing.activity_status,
        participants: nextParticipantsCount,
        description: payload.description ?? existing.description_text,
      },
      connection
    );

    if (participantIds) {
      await replaceActivityParticipants(activityId, participantIds, connection);
    }

    return hydrateSingleActivity(activityId, connection);
  });
}

export async function updateActivityParticipants(activityId, participantIds) {
  return withTransaction(async (connection) => {
    const existing = await findActivityById(activityId, connection);
    if (!existing) {
      throw new AppError('Data kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
    }

    if (participantIds.length > 0) {
      const existingMembers = await findExistingMemberIds(participantIds, connection);
      if (existingMembers.size !== participantIds.length) {
        throw new AppError('Satu atau lebih ID anggota peserta tidak ditemukan.', 404, 'NOT_FOUND');
      }
    }

    await replaceActivityParticipants(activityId, participantIds, connection);
    return hydrateSingleActivity(activityId, connection);
  });
}

export async function archiveActivity(activityId) {
  const result = await archiveActivityById(activityId);
  if (result.affectedRows === 0) {
    throw new AppError('Data kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return { id: activityId, status: 'Arsip' };
}

export async function addActivityPhotos(activityId, files, uploadedByUserId) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new AppError('Minimal satu file foto JPG/PNG wajib diunggah.', 422, 'VALIDATION_ERROR');
  }

  try {
    for (const file of files) {
      await validateUploadedImageMagicBytes(file);
    }

    return await withTransaction(async (connection) => {
      const activity = await findActivityById(activityId, connection);
      if (!activity) {
        throw new AppError('Data kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
      }

      const currentCount = await countPhotosForActivity(activityId, connection);
      if (currentCount + files.length > MAX_ACTIVITY_PHOTOS) {
        throw new AppError(
          `Maksimal ${MAX_ACTIVITY_PHOTOS} foto dokumentasi per kegiatan.`,
          422,
          'VALIDATION_ERROR'
        );
      }

      const insertedIds = [];
      for (const file of files) {
        const photoId = await insertActivityPhoto(
          {
            activityId,
            originalName: sanitizeOriginalFilename(file.originalname),
            storedFilename: file.filename,
            mimeType: file.mimetype,
            fileSizeBytes: file.size,
            uploadedBy: uploadedByUserId,
          },
          connection
        );
        insertedIds.push(photoId);
      }

      const updatedActivity = await hydrateSingleActivity(activityId, connection);
      const uploadedPhotos = updatedActivity.photos.filter((p) => insertedIds.includes(p.id));
      return {
        photos: uploadedPhotos,
        activity: updatedActivity,
      };
    });
  } catch (err) {
    await cleanupUploadedFiles(files);
    throw err;
  }
}

export async function replaceActivityPhoto(activityId, photoId, file, uploadedByUserId) {
  if (!file) {
    throw new AppError('File foto JPG/PNG wajib diunggah.', 422, 'VALIDATION_ERROR');
  }

  let oldStoredFilename = null;
  try {
    await validateUploadedImageMagicBytes(file);

    const result = await withTransaction(async (connection) => {
      const existingPhoto = await findActivityPhotoById(activityId, photoId, connection);
      if (!existingPhoto) {
        throw new AppError('Foto kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
      }
      oldStoredFilename = existingPhoto.stored_filename;

      await updateActivityPhotoById(
        photoId,
        {
          originalName: sanitizeOriginalFilename(file.originalname),
          storedFilename: file.filename,
          mimeType: file.mimetype,
          fileSizeBytes: file.size,
          uploadedBy: uploadedByUserId,
        },
        connection
      );

      const updatedActivity = await hydrateSingleActivity(activityId, connection);
      const photo = updatedActivity.photos.find((p) => p.id === photoId) || null;
      return { photo, activity: updatedActivity };
    });

    if (oldStoredFilename && oldStoredFilename !== file.filename) {
      await safeDeleteStoredFile(oldStoredFilename);
    }

    return result;
  } catch (err) {
    await safeDeleteStoredFile(file.filename);
    throw err;
  }
}

export async function removeActivityPhoto(activityId, photoId) {
  let deletedStoredFilename = null;

  await withTransaction(async (connection) => {
    const existingPhoto = await findActivityPhotoById(activityId, photoId, connection);
    if (!existingPhoto) {
      throw new AppError('Foto kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
    }
    deletedStoredFilename = existingPhoto.stored_filename;
    await deleteActivityPhotoById(photoId, connection);
  });

  await safeDeleteStoredFile(deletedStoredFilename);
  return { id: photoId, activityId };
}

export async function getActivityPhotoFile(activityId, photoId) {
  const photo = await findActivityPhotoById(activityId, photoId);
  if (!photo) {
    throw new AppError('Foto kegiatan tidak ditemukan.', 404, 'NOT_FOUND');
  }

  const filePath = resolveSafePhotoPath(photo.stored_filename);
  try {
    await fs.access(filePath);
  } catch {
    throw new AppError('File foto tidak ditemukan di penyimpanan server.', 404, 'NOT_FOUND');
  }

  return {
    filePath,
    mimeType: photo.mime_type,
    originalName: photo.original_name,
  };
}
