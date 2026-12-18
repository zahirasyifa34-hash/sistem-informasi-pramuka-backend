import { pool } from '../config/database.js';

const ANNOUNCEMENT_SELECT = `
  SELECT
    id,
    title,
    announcement_category,
    display_date_label,
    body_text,
    publish_status,
    created_by
  FROM announcements
`;

export async function findAnnouncements({ status = '' } = {}, connection = pool) {
  const params = [];
  let whereClause = '';

  if (status) {
    whereClause = 'WHERE publish_status = ?';
    params.push(status);
  }

  const [rows] = await connection.execute(
    `${ANNOUNCEMENT_SELECT}
     ${whereClause}
     ORDER BY id DESC`,
    params
  );
  return rows;
}

export async function findAnnouncementById(announcementId, connection = pool) {
  const [rows] = await connection.execute(
    `${ANNOUNCEMENT_SELECT}
     WHERE id = ?
     LIMIT 1`,
    [announcementId]
  );
  return rows[0] || null;
}

export async function insertAnnouncement(
  { title, category, dateLabel, text, publishStatus, createdBy },
  connection = pool
) {
  const [result] = await connection.execute(
    `INSERT INTO announcements (
       title, announcement_category, display_date_label, body_text, publish_status, created_by
     ) VALUES (?, ?, ?, ?, ?, ?)`,
    [title, category, dateLabel, text, publishStatus, createdBy]
  );
  return result.insertId;
}

export async function updateAnnouncementById(
  announcementId,
  { title, category, dateLabel, text, publishStatus },
  connection = pool
) {
  await connection.execute(
    `UPDATE announcements
     SET title = ?,
         announcement_category = ?,
         display_date_label = ?,
         body_text = ?,
         publish_status = ?
     WHERE id = ?`,
    [title, category, dateLabel, text, publishStatus, announcementId]
  );
}

export async function archiveAnnouncementById(announcementId, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE announcements
     SET publish_status = 'Arsip'
     WHERE id = ?`,
    [announcementId]
  );
  return result;
}
