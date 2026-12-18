import { pool } from '../config/database.js';

const REQUIREMENT_SELECT = `
  SELECT
    id,
    requirement_type,
    group_name,
    tier_name,
    category_name,
    item_number,
    requirement_text,
    is_demo,
    is_archived,
    display_order
  FROM competency_requirements
`;

export async function findMasterRequirements({ type = '', tier = '' } = {}, connection = pool) {
  const conditions = ['is_archived = 0'];
  const params = [];

  if (type) {
    conditions.push('requirement_type = ?');
    params.push(type);
  }
  if (tier) {
    conditions.push('tier_name = ?');
    params.push(tier);
  }

  const [rows] = await connection.execute(
    `${REQUIREMENT_SELECT}
     WHERE ${conditions.join(' AND ')}
     ORDER BY display_order ASC, id ASC`,
    params
  );
  return rows;
}

export async function findMasterRequirementById(id, { includeArchived = false } = {}, connection = pool) {
  const archiveCond = includeArchived ? '' : 'AND is_archived = 0';
  const [rows] = await connection.execute(
    `${REQUIREMENT_SELECT}
     WHERE id = ? ${archiveCond}
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findDuplicateRequirementNumber(
  { type, tier, category, number, excludeId = null },
  connection = pool
) {
  const params = [type, tier || '', category, number];
  let sql = `
    SELECT id
    FROM competency_requirements
    WHERE is_archived = 0
      AND requirement_type = ?
      AND COALESCE(tier_name, '') = ?
      AND category_name = ?
      AND item_number = ?
  `;
  if (excludeId) {
    sql += ' AND id <> ?';
    params.push(excludeId);
  }
  sql += ' LIMIT 1';

  const [rows] = await connection.execute(sql, params);
  return rows[0] || null;
}

export async function getNextDisplayOrder(connection = pool) {
  const [[row]] = await connection.execute(
    'SELECT COALESCE(MAX(display_order), 0) + 1 AS next_order FROM competency_requirements'
  );
  return Number(row?.next_order || 1);
}

export async function insertMasterRequirement(
  { id, type, group, tier, category, number, text, isDemo, displayOrder },
  connection = pool
) {
  await connection.execute(
    `INSERT INTO competency_requirements (
       id, requirement_type, group_name, tier_name, category_name, item_number,
       requirement_text, is_demo, is_archived, display_order
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [id, type, group, tier, category, number, text, isDemo ? 1 : 0, displayOrder]
  );
}

export async function updateMasterRequirementById(
  id,
  { group, tier, category, number, text, isDemo, displayOrder },
  connection = pool
) {
  await connection.execute(
    `UPDATE competency_requirements
     SET group_name = ?,
         tier_name = ?,
         category_name = ?,
         item_number = ?,
         requirement_text = ?,
         is_demo = ?,
         display_order = ?
     WHERE id = ? AND is_archived = 0`,
    [group, tier, category, number, text, isDemo ? 1 : 0, displayOrder, id]
  );
}

export async function archiveMasterRequirementById(id, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE competency_requirements
     SET is_archived = 1
     WHERE id = ? AND is_archived = 0`,
    [id]
  );
  return result;
}

export async function findCompetencyProgress({ memberId = null, type = '' } = {}, connection = pool) {
  const conditions = [];
  const params = [];

  if (memberId !== null) {
    conditions.push('p.member_id = ?');
    params.push(memberId);
  }
  if (type) {
    conditions.push('r.requirement_type = ?');
    params.push(type);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await connection.execute(
    `SELECT
       p.id,
       p.member_id,
       m.full_name AS member_name,
       p.requirement_id,
       r.requirement_type,
       r.group_name,
       r.tier_name,
       r.category_name,
       r.item_number,
       r.requirement_text,
       r.is_archived,
       p.progress_status,
       p.note_text,
       p.updated_at
     FROM member_competency_progress p
     INNER JOIN competency_requirements r ON p.requirement_id = r.id
     INNER JOIN members m ON p.member_id = m.id
     ${whereClause}
     ORDER BY p.member_id ASC, r.display_order ASC, p.id ASC`,
    params
  );
  return rows;
}

export async function upsertCompetencyProgress(
  { memberId, requirementId, status, note, assessedBy },
  connection
) {
  await connection.execute(
    `INSERT INTO member_competency_progress (
       member_id, requirement_id, progress_status, note_text, assessed_by
     ) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       progress_status = VALUES(progress_status),
       note_text = VALUES(note_text),
       assessed_by = VALUES(assessed_by)`,
    [memberId, requirementId, status, note, assessedBy]
  );

  const [rows] = await connection.execute(
    `SELECT
       p.id,
       p.member_id,
       m.full_name AS member_name,
       p.requirement_id,
       r.requirement_type,
       r.group_name,
       r.tier_name,
       r.category_name,
       r.item_number,
       r.requirement_text,
       r.is_archived,
       p.progress_status,
       p.note_text,
       p.updated_at
     FROM member_competency_progress p
     INNER JOIN competency_requirements r ON p.requirement_id = r.id
     INNER JOIN members m ON p.member_id = m.id
     WHERE p.member_id = ? AND p.requirement_id = ?
     LIMIT 1`,
    [memberId, requirementId]
  );
  return rows[0] || null;
}

export async function computeTypeCompletionStats(memberId, requirementType, connection) {
  const [[totalRow]] = await connection.execute(
    `SELECT COUNT(*) AS total_active
     FROM competency_requirements
     WHERE requirement_type = ? AND is_archived = 0`,
    [requirementType]
  );

  const [[achievedRow]] = await connection.execute(
    `SELECT COUNT(*) AS achieved_count
     FROM member_competency_progress p
     INNER JOIN competency_requirements r ON p.requirement_id = r.id
     WHERE p.member_id = ?
       AND r.requirement_type = ?
       AND r.is_archived = 0
       AND p.progress_status = 'Tercapai'`,
    [memberId, requirementType]
  );

  const total = Number(totalRow?.total_active || 0);
  const achieved = Number(achievedRow?.achieved_count || 0);
  const percentage = total > 0 ? Math.min(100, Math.round((achieved / total) * 100)) : 0;

  return { total, achieved, percentage };
}

export async function syncAssessmentTypePercentage(
  { memberId, requirementType, percentage, evaluatedBy },
  connection
) {
  const columnMap = {
    sku: 'sku_percentage',
    skk: 'skk_percentage',
    garuda: 'garuda_percentage',
  };
  const col = columnMap[requirementType];
  if (!col) {
    throw new Error(`Unsupported requirementType: ${requirementType}`);
  }

  await connection.execute(
    `INSERT INTO member_assessments (member_id, ${col}, evaluated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       ${col} = VALUES(${col}),
       evaluated_by = VALUES(evaluated_by)`,
    [memberId, percentage, evaluatedBy]
  );
}
