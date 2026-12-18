import { pool } from '../config/database.js';

const ACTIVITY_SELECT = `
  SELECT
    id,
    title,
    DATE_FORMAT(activity_date, '%Y-%m-%d') AS activity_date,
    place_name,
    activity_status,
    participant_count,
    description_text,
    created_by
  FROM activities
`;

export async function findActiveActivities(connection = pool) {
  const [rows] = await connection.execute(
    `${ACTIVITY_SELECT}
     WHERE activity_status <> 'Arsip'
     ORDER BY activity_date DESC, id DESC`
  );
  return rows;
}

export async function findActivityById(activityId, connection = pool) {
  const [rows] = await connection.execute(
    `${ACTIVITY_SELECT}
     WHERE id = ? AND activity_status <> 'Arsip'
     LIMIT 1`,
    [activityId]
  );
  return rows[0] || null;
}

export async function findPhotosByActivityIds(activityIds, connection = pool) {
  if (!activityIds.length) {
    return [];
  }
  const placeholders = activityIds.map(() => '?').join(', ');
  const [rows] = await connection.execute(
    `SELECT
       id,
       activity_id,
       original_name,
       stored_filename,
       mime_type,
       file_size_bytes
     FROM activity_photos
     WHERE activity_id IN (${placeholders})
     ORDER BY id ASC`,
    activityIds
  );
  return rows;
}

export async function findParticipantsByActivityIds(activityIds, connection = pool) {
  if (!activityIds.length) {
    return [];
  }
  const placeholders = activityIds.map(() => '?').join(', ');
  const [rows] = await connection.execute(
    `SELECT activity_id, member_id
     FROM activity_participants
     WHERE activity_id IN (${placeholders})
     ORDER BY member_id ASC`,
    activityIds
  );
  return rows;
}

export async function insertActivity(
  { title, activityDate, place, status, participants, description, createdBy },
  connection
) {
  const [result] = await connection.execute(
    `INSERT INTO activities (
       title, activity_date, place_name, activity_status, participant_count, description_text, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [title, activityDate, place, status, participants, description, createdBy]
  );
  return result.insertId;
}

export async function updateActivityById(
  activityId,
  { title, activityDate, place, status, participants, description },
  connection
) {
  await connection.execute(
    `UPDATE activities
     SET title = ?,
         activity_date = ?,
         place_name = ?,
         activity_status = ?,
         participant_count = ?,
         description_text = ?
     WHERE id = ? AND activity_status <> 'Arsip'`,
    [title, activityDate, place, status, participants, description, activityId]
  );
}

export async function archiveActivityById(activityId, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE activities
     SET activity_status = 'Arsip'
     WHERE id = ? AND activity_status <> 'Arsip'`,
    [activityId]
  );
  return result;
}

export async function replaceActivityParticipants(activityId, memberIds, connection) {
  await connection.execute('DELETE FROM activity_participants WHERE activity_id = ?', [activityId]);

  for (const memberId of memberIds) {
    await connection.execute(
      'INSERT INTO activity_participants (activity_id, member_id) VALUES (?, ?)',
      [activityId, memberId]
    );
  }

  await connection.execute(
    'UPDATE activities SET participant_count = ? WHERE id = ?',
    [memberIds.length, activityId]
  );
}

export async function countPhotosForActivity(activityId, connection = pool) {
  const [[row]] = await connection.execute(
    'SELECT COUNT(*) AS total FROM activity_photos WHERE activity_id = ?',
    [activityId]
  );
  return Number(row?.total || 0);
}

export async function insertActivityPhoto(
  { activityId, originalName, storedFilename, mimeType, fileSizeBytes, uploadedBy },
  connection
) {
  const [result] = await connection.execute(
    `INSERT INTO activity_photos (
       activity_id, original_name, stored_filename, mime_type, file_size_bytes, uploaded_by
     ) VALUES (?, ?, ?, ?, ?, ?)`,
    [activityId, originalName, storedFilename, mimeType, fileSizeBytes, uploadedBy]
  );
  return result.insertId;
}

export async function findActivityPhotoById(activityId, photoId, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       ap.id,
       ap.activity_id,
       ap.original_name,
       ap.stored_filename,
       ap.mime_type,
       ap.file_size_bytes
     FROM activity_photos ap
     INNER JOIN activities a ON ap.activity_id = a.id
     WHERE ap.id = ? AND ap.activity_id = ? AND a.activity_status <> 'Arsip'
     LIMIT 1`,
    [photoId, activityId]
  );
  return rows[0] || null;
}

export async function updateActivityPhotoById(
  photoId,
  { originalName, storedFilename, mimeType, fileSizeBytes, uploadedBy },
  connection
) {
  await connection.execute(
    `UPDATE activity_photos
     SET original_name = ?,
         stored_filename = ?,
         mime_type = ?,
         file_size_bytes = ?,
         uploaded_by = ?
     WHERE id = ?`,
    [originalName, storedFilename, mimeType, fileSizeBytes, uploadedBy, photoId]
  );
}

export async function deleteActivityPhotoById(photoId, connection) {
  const [result] = await connection.execute('DELETE FROM activity_photos WHERE id = ?', [photoId]);
  return result;
}
