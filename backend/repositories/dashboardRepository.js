import { pool } from '../config/database.js';

export async function getUpcomingSchedules(limit = 3, connection = pool) {
  const safeLimit = Math.max(1, Math.min(10, Number(limit) || 3));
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
     LIMIT ?`,
    [String(safeLimit)]
  );
  return rows;
}

export async function getLatestPublishedAnnouncements(limit = 3, connection = pool) {
  const safeLimit = Math.max(1, Math.min(10, Number(limit) || 3));
  const [rows] = await connection.execute(
    `SELECT
       id,
       title,
       announcement_category,
       display_date_label,
       body_text,
       publish_status
     FROM announcements
     WHERE publish_status = 'Terbit'
     ORDER BY id DESC
     LIMIT ?`,
    [String(safeLimit)]
  );
  return rows;
}

export async function getAdminAggregateStats(connection = pool) {
  const [[memberCountRow]] = await connection.execute(
    `SELECT COUNT(*) AS total_active_members
     FROM members
     WHERE member_status = 'Aktif'`
  );

  const [[attendanceAggRow]] = await connection.execute(
    `SELECT
       COUNT(*) AS total_records,
       COALESCE(SUM(CASE WHEN attendance_status = 'Hadir' THEN 1 ELSE 0 END), 0) AS hadir_count,
       COALESCE(SUM(CASE WHEN attendance_status = 'Izin' THEN 1 ELSE 0 END), 0) AS izin_count,
       COALESCE(SUM(CASE WHEN attendance_status = 'Sakit' THEN 1 ELSE 0 END), 0) AS sakit_count,
       COALESCE(SUM(CASE WHEN attendance_status = 'Alpa' THEN 1 ELSE 0 END), 0) AS alpa_count
     FROM attendance_records`
  );

  const [[activityAggRow]] = await connection.execute(
    `SELECT
       COUNT(*) AS total_activities,
       COALESCE(SUM(CASE WHEN activity_status = 'Akan datang' THEN 1 ELSE 0 END), 0) AS upcoming_count,
       COALESCE(SUM(CASE WHEN activity_status = 'Selesai' THEN 1 ELSE 0 END), 0) AS completed_count
     FROM activities
     WHERE activity_status <> 'Arsip'`
  );

  const [[assessmentAvgRow]] = await connection.execute(
    `SELECT
       COALESCE(ROUND(AVG(ma.score_skill), 1), 0) AS avg_skill,
       COALESCE(ROUND(AVG(ma.score_material), 1), 0) AS avg_material,
       COALESCE(ROUND(AVG(ma.sku_percentage), 1), 0) AS avg_sku,
       COALESCE(ROUND(AVG(ma.skk_percentage), 1), 0) AS avg_skk,
       COALESCE(ROUND(AVG(ma.garuda_percentage), 1), 0) AS avg_garuda
     FROM member_assessments ma
     INNER JOIN members m ON ma.member_id = m.id
     WHERE m.member_status = 'Aktif'`
  );

  const [weeklyAttendanceRows] = await connection.execute(
    `SELECT
       s.id AS schedule_id,
       s.title,
       DATE_FORMAT(s.schedule_date, '%Y-%m-%d') AS schedule_date,
       COUNT(ar.id) AS total_records,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Hadir' THEN 1 ELSE 0 END), 0) AS hadir_count,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Izin' THEN 1 ELSE 0 END), 0) AS izin_count,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Sakit' THEN 1 ELSE 0 END), 0) AS sakit_count,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Alpa' THEN 1 ELSE 0 END), 0) AS alpa_count
     FROM schedules s
     LEFT JOIN attendance_records ar ON s.id = ar.schedule_id
     WHERE s.is_archived = 0
     GROUP BY s.id, s.title, s.schedule_date
     ORDER BY s.schedule_date ASC, s.id ASC
     LIMIT 8`
  );

  return {
    memberCountRow,
    attendanceAggRow,
    activityAggRow,
    assessmentAvgRow,
    weeklyAttendanceRows,
  };
}

export async function getMemberPersonalSummaryData(memberId, connection = pool) {
  const [[memberRow]] = await connection.execute(
    `SELECT id, full_name, nta, class_name, sangga_name, member_status
     FROM members
     WHERE id = ?
     LIMIT 1`,
    [memberId]
  );

  const [[lastAttendanceRow]] = await connection.execute(
    `SELECT
       ar.schedule_id,
       s.title AS schedule_title,
       DATE_FORMAT(s.schedule_date, '%Y-%m-%d') AS schedule_date,
       ar.attendance_status,
       ar.note_text
     FROM attendance_records ar
     INNER JOIN schedules s ON ar.schedule_id = s.id
     WHERE ar.member_id = ?
     ORDER BY s.schedule_date DESC, ar.id DESC
     LIMIT 1`,
    [memberId]
  );

  const [[attendanceSummaryRow]] = await connection.execute(
    `SELECT
       COUNT(*) AS total_records,
       COALESCE(SUM(CASE WHEN attendance_status = 'Hadir' THEN 1 ELSE 0 END), 0) AS hadir_count,
       COALESCE(SUM(CASE WHEN attendance_status = 'Izin' THEN 1 ELSE 0 END), 0) AS izin_count,
       COALESCE(SUM(CASE WHEN attendance_status = 'Sakit' THEN 1 ELSE 0 END), 0) AS sakit_count,
       COALESCE(SUM(CASE WHEN attendance_status = 'Alpa' THEN 1 ELSE 0 END), 0) AS alpa_count
     FROM attendance_records
     WHERE member_id = ?`,
    [memberId]
  );

  const [[assessmentRow]] = await connection.execute(
    `SELECT
       score_skill,
       score_material,
       sku_percentage,
       skk_percentage,
       garuda_percentage
     FROM member_assessments
     WHERE member_id = ?
     LIMIT 1`,
    [memberId]
  );

  return {
    memberRow: memberRow || null,
    lastAttendanceRow: lastAttendanceRow || null,
    attendanceSummaryRow,
    assessmentRow: assessmentRow || null,
  };
}
