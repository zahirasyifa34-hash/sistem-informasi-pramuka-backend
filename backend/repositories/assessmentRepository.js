import { pool } from '../config/database.js';

export async function findAssessments({ memberId = null } = {}, connection = pool) {
  const conditions = [];
  const params = [];

  if (memberId !== null) {
    conditions.push('m.id = ?');
    params.push(memberId);
  } else {
    conditions.push("m.member_status = 'Aktif'");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await connection.execute(
    `SELECT
       m.id AS member_id,
       m.full_name AS name,
       m.nta,
       m.class_name,
       m.sangga_name AS team,
       m.member_status AS status,
       COALESCE(ma.score_skill, 0) AS skill,
       COALESCE(ma.score_material, 0) AS material,
       COALESCE(ma.sku_percentage, 0) AS sku,
       COALESCE(ma.skk_percentage, 0) AS skk,
       COALESCE(ma.garuda_percentage, 0) AS garuda,
       ma.updated_at
     FROM members m
     LEFT JOIN member_assessments ma ON ma.member_id = m.id
     ${whereClause}
     ORDER BY m.id ASC`,
    params
  );
  return rows;
}

export async function upsertMemberScores(
  { memberId, skill, material, evaluatedBy },
  connection = pool
) {
  await connection.execute(
    `INSERT INTO member_assessments (member_id, score_skill, score_material, evaluated_by)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       score_skill = VALUES(score_skill),
       score_material = VALUES(score_material),
       evaluated_by = VALUES(evaluated_by)`,
    [memberId, skill, material, evaluatedBy]
  );
}
