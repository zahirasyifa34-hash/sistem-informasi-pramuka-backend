import {
  archiveAnnouncementById,
  findAnnouncementById,
  findAnnouncements,
  insertAnnouncement,
  updateAnnouncementById,
} from '../repositories/announcementRepository.js';
import { AppError } from '../utils/appError.js';

function formatAnnouncement(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.announcement_category,
    dateLabel: row.display_date_label,
    text: row.body_text,
    publishStatus: row.publish_status,
  };
}

export async function listAnnouncements(user, { status = '' } = {}) {
  const effectiveStatus = user.role === 'Anggota' ? 'Terbit' : status;
  const rows = await findAnnouncements({ status: effectiveStatus });
  return rows.map(formatAnnouncement);
}

export async function createAnnouncement(payload, userId) {
  const insertId = await insertAnnouncement({
    ...payload,
    createdBy: userId,
  });
  const created = await findAnnouncementById(insertId);
  return formatAnnouncement(created);
}

export async function updateAnnouncement(announcementId, payload) {
  const existing = await findAnnouncementById(announcementId);
  if (!existing) {
    throw new AppError('Pengumuman tidak ditemukan.', 404, 'NOT_FOUND');
  }

  await updateAnnouncementById(announcementId, {
    title: payload.title,
    category: payload.category,
    dateLabel: payload.dateLabel,
    text: payload.text,
    publishStatus: payload.publishStatus ?? existing.publish_status,
  });

  const updated = await findAnnouncementById(announcementId);
  return formatAnnouncement(updated);
}

export async function archiveAnnouncement(announcementId) {
  const existing = await findAnnouncementById(announcementId);
  if (!existing) {
    throw new AppError('Pengumuman tidak ditemukan.', 404, 'NOT_FOUND');
  }

  await archiveAnnouncementById(announcementId);
  return {
    id: announcementId,
    publishStatus: 'Arsip',
  };
}
