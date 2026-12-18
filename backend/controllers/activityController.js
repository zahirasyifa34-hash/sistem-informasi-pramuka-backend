import * as activityService from '../services/activityService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import {
  optionalString,
  parsePositiveIntId,
  requireEnumValue,
  requireIsoDate,
  requireNonEmptyString,
} from '../utils/validators.js';

const ALLOWED_ACTIVITY_STATUSES = ['Akan datang', 'Selesai', 'Arsip'];

function parseParticipantIds(rawParticipantIds) {
  if (rawParticipantIds === undefined) {
    return undefined;
  }
  if (!Array.isArray(rawParticipantIds)) {
    throw new AppError('participantIds harus berupa array ID anggota.', 422, 'VALIDATION_ERROR');
  }
  const parsed = rawParticipantIds.map((val, idx) =>
    parsePositiveIntId(val, `participantIds[${idx}]`)
  );
  const unique = [...new Set(parsed)];
  if (unique.length !== parsed.length) {
    throw new AppError('Terdapat duplikasi memberId pada participantIds.', 422, 'VALIDATION_ERROR');
  }
  return unique;
}

function parseParticipantsCount(rawCount, defaultValue = 0) {
  if (rawCount === undefined || rawCount === null || rawCount === '') {
    return defaultValue;
  }
  const num = Number(rawCount);
  if (!Number.isInteger(num) || num < 0) {
    throw new AppError('Jumlah peserta harus berupa bilangan bulat >= 0.', 422, 'VALIDATION_ERROR');
  }
  return num;
}

export async function listActivities(req, res, next) {
  try {
    const activities = await activityService.listActivities();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar kegiatan berhasil dimuat.',
      data: { activities },
      meta: { total: activities.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createActivity(req, res, next) {
  try {
    const title = requireNonEmptyString(req.body?.title, 'Judul kegiatan', 180);
    const activityDate = requireIsoDate(req.body?.activityDate, 'Tanggal kegiatan');
    const place = optionalString(req.body?.place ?? '', 'Lokasi kegiatan', 180) ?? '';
    const description = optionalString(req.body?.description ?? '', 'Deskripsi kegiatan', 5000);
    const status = req.body?.status
      ? requireEnumValue(req.body.status, ALLOWED_ACTIVITY_STATUSES, 'Status kegiatan')
      : 'Akan datang';
    const participantIds = parseParticipantIds(req.body?.participantIds);
    const participants = parseParticipantsCount(req.body?.participants, 0);

    const activity = await activityService.createActivity(
      {
        title,
        activityDate,
        place,
        description,
        status,
        participants,
        participantIds,
      },
      req.user.id
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Kegiatan berhasil dibuat.',
      data: { activity },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateActivity(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const title = requireNonEmptyString(req.body?.title, 'Judul kegiatan', 180);
    const activityDate = requireIsoDate(req.body?.activityDate, 'Tanggal kegiatan');
    const place = optionalString(req.body?.place ?? '', 'Lokasi kegiatan', 180) ?? '';
    const description =
      req.body?.description !== undefined
        ? optionalString(req.body.description, 'Deskripsi kegiatan', 5000)
        : undefined;
    const status = req.body?.status
      ? requireEnumValue(req.body.status, ALLOWED_ACTIVITY_STATUSES, 'Status kegiatan')
      : undefined;
    const participantIds = parseParticipantIds(req.body?.participantIds);
    const participants =
      req.body?.participants !== undefined
        ? parseParticipantsCount(req.body.participants)
        : undefined;

    const activity = await activityService.updateActivity(activityId, {
      title,
      activityDate,
      place,
      description,
      status,
      participants,
      participantIds,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Kegiatan berhasil diperbarui.',
      data: { activity },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateParticipants(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const participantIds = parseParticipantIds(req.body?.participantIds);
    if (!participantIds) {
      throw new AppError('participantIds wajib diisi.', 422, 'VALIDATION_ERROR');
    }

    const activity = await activityService.updateActivityParticipants(activityId, participantIds);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar peserta kegiatan berhasil diperbarui.',
      data: { activity },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteActivity(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const result = await activityService.archiveActivity(activityId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Kegiatan berhasil diarsipkan.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadPhotos(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const result = await activityService.addActivityPhotos(activityId, req.files, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Foto dokumentasi kegiatan berhasil diunggah.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function replacePhoto(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const photoId = parsePositiveIntId(req.params.photoId, 'ID foto');
    const result = await activityService.replaceActivityPhoto(
      activityId,
      photoId,
      req.file,
      req.user.id
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Foto dokumentasi kegiatan berhasil diganti.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deletePhoto(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const photoId = parsePositiveIntId(req.params.photoId, 'ID foto');
    const result = await activityService.removeActivityPhoto(activityId, photoId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Foto dokumentasi kegiatan berhasil dihapus.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function streamPhotoFile(req, res, next) {
  try {
    const activityId = parsePositiveIntId(req.params.id, 'ID kegiatan');
    const photoId = parsePositiveIntId(req.params.photoId, 'ID foto');
    const fileInfo = await activityService.getActivityPhotoFile(activityId, photoId);

    res.setHeader('Content-Type', fileInfo.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.sendFile(fileInfo.filePath, (err) => {
      if (err && !res.headersSent) {
        next(err);
      }
    });
  } catch (err) {
    return next(err);
  }
}
