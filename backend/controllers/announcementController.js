import * as announcementService from '../services/announcementService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import {
  parsePositiveIntId,
  requireEnumValue,
  requireNonEmptyString,
} from '../utils/validators.js';

const ALLOWED_CATEGORIES = ['Informasi', 'Jadwal', 'Kegiatan', 'Pengingat'];
const ALLOWED_PUBLISH_STATUSES = ['Terbit', 'Arsip'];

export async function listAnnouncements(req, res, next) {
  try {
    let status = '';
    if (typeof req.query?.status === 'string' && req.query.status.trim() !== '') {
      const rawStatus = req.query.status.trim();
      if (rawStatus !== 'Semua') {
        if (!ALLOWED_PUBLISH_STATUSES.includes(rawStatus)) {
          throw new AppError('Filter publishStatus harus bernilai Terbit atau Arsip.', 422, 'VALIDATION_ERROR');
        }
        status = rawStatus;
      }
    }

    const announcements = await announcementService.listAnnouncements(req.user, { status });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pengumuman berhasil dimuat.',
      data: { announcements },
      meta: { total: announcements.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createAnnouncement(req, res, next) {
  try {
    const title = requireNonEmptyString(req.body?.title, 'Judul pengumuman', 200);
    const category = req.body?.category
      ? requireEnumValue(req.body.category, ALLOWED_CATEGORIES, 'Kategori pengumuman')
      : 'Informasi';
    const dateLabel = requireNonEmptyString(req.body?.dateLabel, 'Label tanggal', 40);
    const text = requireNonEmptyString(req.body?.text, 'Isi pengumuman', 10000);
    const publishStatus = req.body?.publishStatus
      ? requireEnumValue(req.body.publishStatus, ALLOWED_PUBLISH_STATUSES, 'Status terbit')
      : 'Terbit';

    const announcement = await announcementService.createAnnouncement(
      { title, category, dateLabel, text, publishStatus },
      req.user.id
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Pengumuman berhasil dibuat.',
      data: { announcement },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAnnouncement(req, res, next) {
  try {
    const announcementId = parsePositiveIntId(req.params.id, 'ID pengumuman');
    const title = requireNonEmptyString(req.body?.title, 'Judul pengumuman', 200);
    const category = requireEnumValue(
      req.body?.category,
      ALLOWED_CATEGORIES,
      'Kategori pengumuman'
    );
    const dateLabel = requireNonEmptyString(req.body?.dateLabel, 'Label tanggal', 40);
    const text = requireNonEmptyString(req.body?.text, 'Isi pengumuman', 10000);
    const publishStatus = req.body?.publishStatus
      ? requireEnumValue(req.body.publishStatus, ALLOWED_PUBLISH_STATUSES, 'Status terbit')
      : undefined;

    const announcement = await announcementService.updateAnnouncement(announcementId, {
      title,
      category,
      dateLabel,
      text,
      publishStatus,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengumuman berhasil diperbarui.',
      data: { announcement },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAnnouncement(req, res, next) {
  try {
    const announcementId = parsePositiveIntId(req.params.id, 'ID pengumuman');
    const result = await announcementService.archiveAnnouncement(announcementId);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengumuman berhasil diarsipkan.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
