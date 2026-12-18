import { withTransaction } from '../config/database.js';
import {
  findExistingMemberIds,
  findFirstActiveSchedule,
  findPersonalAttendanceRows,
  findScheduleAttendanceRows,
  upsertAttendanceRecord,
} from '../repositories/attendanceRepository.js';
import { findScheduleById } from '../repositories/scheduleRepository.js';
import { AppError } from '../utils/appError.js';

function summarizeAttendance(rows, statusField = 'attendance_status') {
  let hadir = 0;
  let izin = 0;
  let sakit = 0;
  let alpa = 0;

  for (const row of rows) {
    const st = row[statusField];
    if (st === 'Hadir') hadir += 1;
    else if (st === 'Izin') izin += 1;
    else if (st === 'Sakit') sakit += 1;
    else if (st === 'Alpa') alpa += 1;
  }

  const total = hadir + izin + sakit + alpa;
  const attendanceRate = total > 0 ? Math.round((hadir / total) * 100) : 0;

  return { hadir, izin, sakit, alpa, total, attendanceRate };
}

function formatScheduleBrief(row) {
  return {
    id: row.id,
    title: row.title,
    date: row.schedule_date,
    time: row.time_range,
    location: row.location_name,
    material: row.material_topic,
  };
}

export async function getScheduleAttendance({ scheduleId = null, status = '' } = {}) {
  const targetSchedule = scheduleId
    ? await findScheduleById(scheduleId)
    : await findFirstActiveSchedule();

  if (scheduleId && !targetSchedule) {
    throw new AppError('Jadwal latihan tidak ditemukan.', 404, 'NOT_FOUND');
  }

  if (!targetSchedule) {
    return {
      schedule: null,
      records: [],
      summary: { hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0, attendanceRate: 0 },
    };
  }

  const rows = await findScheduleAttendanceRows(targetSchedule.id);
  const summary = summarizeAttendance(rows);

  const filteredRows = status
    ? rows.filter((row) => row.attendance_status === status)
    : rows;

  return {
    schedule: formatScheduleBrief(targetSchedule),
    records: filteredRows.map((row) => ({
      memberId: row.member_id,
      memberName: row.member_name,
      nta: row.nta,
      className: row.class_name,
      team: row.sangga_name,
      memberStatus: row.member_status,
      scheduleId: targetSchedule.id,
      status: row.attendance_status ?? null,
      note: row.note_text ?? '',
    })),
    summary,
  };
}

export async function getMyAttendance(user, requestedMemberId) {
  if (requestedMemberId !== undefined && requestedMemberId !== '') {
    const parsed = Number(requestedMemberId);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new AppError('Parameter memberId tidak valid.', 400, 'BAD_REQUEST');
    }
    if (user.role === 'Anggota' && parsed !== Number(user.memberId)) {
      throw new AppError(
        'Akses ditolak. Anggota hanya dapat mengakses riwayat absensi miliknya sendiri.',
        403,
        'FORBIDDEN'
      );
    }
  }

  if (!user.memberId) {
    return {
      records: [],
      summary: { hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0, attendanceRate: 0 },
    };
  }

  const rows = await findPersonalAttendanceRows(user.memberId);
  const summary = summarizeAttendance(rows);

  return {
    records: rows.map((row) => ({
      id: row.id,
      scheduleId: row.schedule_id,
      scheduleTitle: row.schedule_title,
      date: row.schedule_date,
      time: row.time_range,
      location: row.location_name,
      status: row.attendance_status,
      note: row.note_text ?? '',
    })),
    summary,
  };
}

export async function saveScheduleAttendanceBatch(scheduleId, records, recordedByUserId) {
  await withTransaction(async (connection) => {
    const schedule = await findScheduleById(scheduleId, {}, connection);
    if (!schedule) {
      throw new AppError('Jadwal latihan tidak ditemukan.', 404, 'NOT_FOUND');
    }

    const uniqueMemberIds = [...new Set(records.map((r) => r.memberId))];
    if (uniqueMemberIds.length !== records.length) {
      throw new AppError('Terdapat duplikasi memberId dalam satu batch absensi.', 422, 'VALIDATION_ERROR');
    }

    const existingIds = await findExistingMemberIds(uniqueMemberIds, connection);
    const missingIds = uniqueMemberIds.filter((id) => !existingIds.has(id));
    if (missingIds.length > 0) {
      throw new AppError('Satu atau lebih anggota tidak ditemukan.', 404, 'NOT_FOUND');
    }

    for (const record of records) {
      await upsertAttendanceRecord(
        {
          scheduleId,
          memberId: record.memberId,
          status: record.status,
          note: record.note,
          recordedBy: recordedByUserId,
        },
        connection
      );
    }
  });

  return getScheduleAttendance({ scheduleId });
}
