import { pool } from '../config/database.js';

export async function findFirstActiveSchedule(connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       id,
       title,
       DATE_FORMAT(schedule_date, '%Y-%m-%d') AS schedule_date,
       time_range,
       location_name,
       material_topic
     FROM schedules
     WHERE is_archived = 0
     ORDER BY schedule_date ASC, id ASC
     LIMIT 1`
  );
  return rows[0] || null;
}

export async function findScheduleAttendanceRows(scheduleId, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       m.id AS member_id,
       m.full_name AS member_name,
       m.nta,
       m.class_name,
       m.sangga_name,
       m.member_status,
       ar.id AS attendance_id,
       ar.attendance_status,
       ar.note_text,
       ar.updated_at
     FROM members m
     LEFT JOIN attendance_records ar
       ON ar.member_id = m.id AND ar.schedule_id = ?
     WHERE m.member_status = 'Aktif' OR ar.id IS NOT NULL
     ORDER BY m.id ASC`,
    [scheduleId]
  );
  return rows;
}

export async function findPersonalAttendanceRows(memberId, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       ar.id,
       ar.schedule_id,
       s.title AS schedule_title,
       DATE_FORMAT(s.schedule_date, '%Y-%m-%d') AS schedule_date,
       s.time_range,
       s.location_name,
       ar.attendance_status,
       ar.note_text,
       ar.updated_at
     FROM attendance_records ar
     INNER JOIN schedules s ON ar.schedule_id = s.id
     WHERE ar.member_id = ?
     ORDER BY s.schedule_date DESC, ar.id DESC`,
    [memberId]
  );
  return rows;
}

export async function findExistingMemberIds(memberIds, connection = pool) {
  if (!memberIds.length) {
    return new Set();
  }
  const placeholders = memberIds.map(() => '?').join(', ');
  const [rows] = await connection.execute(
    `SELECT id FROM members WHERE id IN (${placeholders})`,
    memberIds
  );
  return new Set(rows.map((r) => r.id));
}

export async function upsertAttendanceRecord(
  { scheduleId, memberId, status, note, recordedBy },
  connection
) {
  await connection.execute(
    `INSERT INTO attendance_records (schedule_id, member_id, attendance_status, note_text, recorded_by)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       attendance_status = VALUES(attendance_status),
       note_text = VALUES(note_text),
       recorded_by = VALUES(recorded_by)`,
    [scheduleId, memberId, status, note, recordedBy]
  );
}
