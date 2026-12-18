import * as attendanceService from '../services/attendanceService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import {
  optionalString,
  parsePositiveIntId,
  requireEnumValue,
} from '../utils/validators.js';

const ALLOWED_ATTENDANCE_STATUSES = ['Hadir', 'Izin', 'Sakit', 'Alpa'];

export async function getAttendance(req, res, next) {
  try {
    let scheduleId = null;
    if (req.query?.scheduleId !== undefined && req.query.scheduleId !== '') {
      scheduleId = parsePositiveIntId(req.query.scheduleId, 'scheduleId');
    }

    let status = '';
    if (typeof req.query?.status === 'string' && req.query.status.trim() !== '') {
      const trimmedStatus = req.query.status.trim();
      if (trimmedStatus !== 'Semua') {
        status = requireEnumValue(trimmedStatus, ALLOWED_ATTENDANCE_STATUSES, 'Status absensi');
      }
    }

    const data = await attendanceService.getScheduleAttendance({ scheduleId, status });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data absensi berhasil dimuat.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyAttendance(req, res, next) {
  try {
    const data = await attendanceService.getMyAttendance(req.user, req.query?.memberId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Riwayat absensi pribadi berhasil dimuat.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function putScheduleAttendance(req, res, next) {
  try {
    const scheduleId = parsePositiveIntId(req.params.scheduleId, 'ID jadwal');
    const rawRecords = req.body?.records;

    if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
      throw new AppError('Daftar records absensi wajib diisi.', 422, 'VALIDATION_ERROR');
    }

    const records = rawRecords.map((item, idx) => {
      if (!item || typeof item !== 'object') {
        throw new AppError(`Item absensi ke-${idx + 1} tidak valid.`, 422, 'VALIDATION_ERROR');
      }
      const memberId = parsePositiveIntId(item.memberId, `memberId pada item ke-${idx + 1}`);
      const status = requireEnumValue(
        item.status,
        ALLOWED_ATTENDANCE_STATUSES,
        `Status absensi pada item ke-${idx + 1}`
      );
      const note = optionalString(item.note ?? '', `Catatan pada item ke-${idx + 1}`, 255);
      return { memberId, status, note };
    });

    const data = await attendanceService.saveScheduleAttendanceBatch(
      scheduleId,
      records,
      req.user.id
    );

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data absensi jadwal berhasil disimpan.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
