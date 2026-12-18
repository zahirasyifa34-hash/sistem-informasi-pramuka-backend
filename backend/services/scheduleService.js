import {
  archiveScheduleById,
  findActiveSchedules,
  findScheduleById,
  insertSchedule,
  updateScheduleById,
} from '../repositories/scheduleRepository.js';
import { AppError } from '../utils/appError.js';

function formatSchedule(row) {
  return {
    id: row.id,
    title: row.title,
    date: row.schedule_date,
    time: row.time_range,
    location: row.location_name,
    material: row.material_topic,
  };
}

export async function listSchedules() {
  const rows = await findActiveSchedules();
  return rows.map(formatSchedule);
}

export async function createSchedule(payload, userId) {
  const insertId = await insertSchedule({
    ...payload,
    createdBy: userId,
  });
  const created = await findScheduleById(insertId);
  return formatSchedule(created);
}

export async function updateSchedule(scheduleId, payload) {
  const existing = await findScheduleById(scheduleId);
  if (!existing) {
    throw new AppError('Jadwal latihan tidak ditemukan.', 404, 'NOT_FOUND');
  }

  await updateScheduleById(scheduleId, payload);
  const updated = await findScheduleById(scheduleId);
  return formatSchedule(updated);
}

export async function archiveSchedule(scheduleId) {
  const result = await archiveScheduleById(scheduleId);
  if (result.affectedRows === 0) {
    throw new AppError('Jadwal latihan tidak ditemukan.', 404, 'NOT_FOUND');
  }

  return {
    id: scheduleId,
    isArchived: true,
  };
}
