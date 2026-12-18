import { pool } from '../config/database.js';

export async function getMemberReportRows({ sangga = '' } = {}, connection = pool) {
  const params = [];
  let whereClause = '';
  if (sangga) {
    whereClause = 'WHERE sangga_name = ?';
    params.push(sangga);
  }

  const [rows] = await connection.execute(
    `SELECT
       id,
       full_name,
       nta,
       class_name,
       gender,
       phone_number,
       sangga_name,
       member_status
     FROM members
     ${whereClause}
     ORDER BY id ASC`,
    params
  );
  return rows;
}

export async function getAttendanceReportRows(
  { from = '', to = '', sangga = '' } = {},
  connection = pool
) {
  const joinConditions = ['ar.member_id = m.id'];
  const scheduleFilterConditions = ['s.is_archived = 0'];
  const params = [];

  if (from) {
    scheduleFilterConditions.push('s.schedule_date >= ?');
    params.push(from);
  }
  if (to) {
    scheduleFilterConditions.push('s.schedule_date <= ?');
    params.push(to);
  }

  const memberConditions = ["m.member_status = 'Aktif'"];
  if (sangga) {
    memberConditions.push('m.sangga_name = ?');
    params.push(sangga);
  }

  const [rows] = await connection.execute(
    `SELECT
       m.id AS member_id,
       m.full_name,
       m.nta,
       m.class_name,
       m.sangga_name,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Hadir' THEN 1 ELSE 0 END), 0) AS hadir,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Izin' THEN 1 ELSE 0 END), 0) AS izin,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Sakit' THEN 1 ELSE 0 END), 0) AS sakit,
       COALESCE(SUM(CASE WHEN ar.attendance_status = 'Alpa' THEN 1 ELSE 0 END), 0) AS alpa,
       COUNT(ar.id) AS total
     FROM members m
     LEFT JOIN (
       SELECT ar_inner.id, ar_inner.member_id, ar_inner.attendance_status
       FROM attendance_records ar_inner
       INNER JOIN schedules s ON ar_inner.schedule_id = s.id
       WHERE ${scheduleFilterConditions.join(' AND ')}
     ) ar ON ${joinConditions.join(' AND ')}
     WHERE ${memberConditions.join(' AND ')}
     GROUP BY m.id, m.full_name, m.nta, m.class_name, m.sangga_name
     ORDER BY m.id ASC`,
    params
  );
  return rows;
}

export async function getActivityReportRows({ from = '', to = '' } = {}, connection = pool) {
  const conditions = ["a.activity_status <> 'Arsip'"];
  const params = [];

  if (from) {
    conditions.push('a.activity_date >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('a.activity_date <= ?');
    params.push(to);
  }

  const [rows] = await connection.execute(
    `SELECT
       a.id,
       a.title,
       DATE_FORMAT(a.activity_date, '%Y-%m-%d') AS activity_date,
       a.place_name,
       a.activity_status,
       a.participant_count,
       COUNT(ap.id) AS photo_count
     FROM activities a
     LEFT JOIN activity_photos ap ON ap.activity_id = a.id
     WHERE ${conditions.join(' AND ')}
     GROUP BY a.id, a.title, a.activity_date, a.place_name, a.activity_status, a.participant_count
     ORDER BY a.activity_date DESC, a.id DESC`,
    params
  );
  return rows;
}

export async function getAssessmentReportRows({ sangga = '' } = {}, connection = pool) {
  const conditions = ["m.member_status = 'Aktif'"];
  const params = [];

  if (sangga) {
    conditions.push('m.sangga_name = ?');
    params.push(sangga);
  }

  const [rows] = await connection.execute(
    `SELECT
       m.id AS member_id,
       m.full_name,
       m.nta,
       m.class_name,
       m.sangga_name,
       COALESCE(ma.score_skill, 0) AS score_skill,
       COALESCE(ma.score_material, 0) AS score_material,
       COALESCE(ma.sku_percentage, 0) AS sku_percentage,
       COALESCE(ma.skk_percentage, 0) AS skk_percentage,
       COALESCE(ma.garuda_percentage, 0) AS garuda_percentage
     FROM members m
     LEFT JOIN member_assessments ma ON ma.member_id = m.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY m.id ASC`,
    params
  );
  return rows;
}
