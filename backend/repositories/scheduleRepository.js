import { pool } from '../config/database.js';

const SCHEDULE_SELECT = `
  SELECT
    id,
    title,
    DATE_FORMAT(schedule_date, '%Y-%m-%d') AS schedule_date,
    time_range,
    location_name,
    material_topic,
    is_archived,
    created_by
  FROM schedules
`;

export async function findActiveSchedules(connection = pool) {
  const [rows] = await connection.execute(
    `${SCHEDULE_SELECT}
     WHERE is_archived = 0
     ORDER BY schedule_date ASC, id ASC`
  );
  return rows;
}

export async function findScheduleById(scheduleId, { includeArchived = false } = {}, connection = pool) {
  const archiveFilter = includeArchived ? '' : 'AND is_archived = 0';
  const [rows] = await connection.execute(
    `${SCHEDULE_SELECT}
     WHERE id = ? ${archiveFilter}
     LIMIT 1`,
    [scheduleId]
  );
  return rows[0] || null;
}

export async function insertSchedule(
  { title, date, time, location, material, createdBy },
  connection = pool
) {
  const [result] = await connection.execute(
    `INSERT INTO schedules (title, schedule_date, time_range, location_name, material_topic, created_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [title, date, time, location, material, createdBy]
  );
  return result.insertId;
}

export async function updateScheduleById(
  scheduleId,
  { title, date, time, location, material },
  connection = pool
) {
  const [result] = await connection.execute(
    `UPDATE schedules
     SET title = ?,
         schedule_date = ?,
         time_range = ?,
         location_name = ?,
         material_topic = ?
     WHERE id = ? AND is_archived = 0`,
    [title, date, time, location, material, scheduleId]
  );
  return result;
}

export async function archiveScheduleById(scheduleId, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE schedules
     SET is_archived = 1
     WHERE id = ? AND is_archived = 0`,
    [scheduleId]
  );
  return result;
}
