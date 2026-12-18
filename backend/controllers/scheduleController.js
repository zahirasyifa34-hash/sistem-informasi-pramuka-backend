import * as scheduleService from '../services/scheduleService.js';
import { sendSuccess } from '../utils/response.js';
import {
  parsePositiveIntId,
  requireIsoDate,
  requireNonEmptyString,
} from '../utils/validators.js';

export async function listSchedules(req, res, next) {
  try {
    const schedules = await scheduleService.listSchedules();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar jadwal latihan berhasil dimuat.',
      data: { schedules },
      meta: { total: schedules.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createSchedule(req, res, next) {
  try {
    const title = requireNonEmptyString(req.body?.title, 'Judul latihan', 180);
    const date = requireIsoDate(req.body?.date, 'Tanggal latihan');
    const time = requireNonEmptyString(req.body?.time, 'Waktu latihan', 60);
    const location = requireNonEmptyString(req.body?.location, 'Lokasi latihan', 180);
    const material = requireNonEmptyString(req.body?.material, 'Materi latihan', 255);

    const schedule = await scheduleService.createSchedule(
      { title, date, time, location, material },
      req.user.id
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Jadwal latihan berhasil dibuat.',
      data: { schedule },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateSchedule(req, res, next) {
  try {
    const scheduleId = parsePositiveIntId(req.params.id, 'ID jadwal');
    const title = requireNonEmptyString(req.body?.title, 'Judul latihan', 180);
    const date = requireIsoDate(req.body?.date, 'Tanggal latihan');
    const time = requireNonEmptyString(req.body?.time, 'Waktu latihan', 60);
    const location = requireNonEmptyString(req.body?.location, 'Lokasi latihan', 180);
    const material = requireNonEmptyString(req.body?.material, 'Materi latihan', 255);

    const schedule = await scheduleService.updateSchedule(scheduleId, {
      title,
      date,
      time,
      location,
      material,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Jadwal latihan berhasil diperbarui.',
      data: { schedule },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteSchedule(req, res, next) {
  try {
    const scheduleId = parsePositiveIntId(req.params.id, 'ID jadwal');
    const result = await scheduleService.archiveSchedule(scheduleId);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Jadwal latihan berhasil diarsipkan.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
