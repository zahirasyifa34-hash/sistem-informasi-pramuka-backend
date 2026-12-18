import { pool } from '../config/database.js';

const MEMBER_SELECT = `
  SELECT
    m.id,
    m.full_name,
    m.nta,
    u.username,
    m.class_name,
    m.gender,
    m.phone_number,
    m.sangga_name,
    m.member_status,
    m.created_at,
    m.updated_at
  FROM members m
  LEFT JOIN users u ON u.member_id = m.id
`;

export async function findAllMembers({ search, status } = {}, connection = pool) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('m.member_status = ?');
    params.push(status);
  }

  if (search) {
    const escaped = search.replace(/[\\%_]/g, '\\$&');
    const pattern = `%${escaped}%`;
    conditions.push(
      "(m.full_name LIKE ? ESCAPE '\\\\' OR m.nta LIKE ? ESCAPE '\\\\' OR m.class_name LIKE ? ESCAPE '\\\\' OR m.sangga_name LIKE ? ESCAPE '\\\\' OR u.username LIKE ? ESCAPE '\\\\')"
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await connection.execute(
    `${MEMBER_SELECT}
     ${whereClause}
     ORDER BY m.id ASC`,
    params
  );
  return rows;
}

export async function findMemberById(memberId, connection = pool) {
  const [rows] = await connection.execute(
    `${MEMBER_SELECT}
     WHERE m.id = ?
     LIMIT 1`,
    [memberId]
  );
  return rows[0] || null;
}

export async function findMemberConflict({ nta, username, excludeMemberId = null }, connection = pool) {
  const params = [nta];
  let ntaSql = 'SELECT id FROM members WHERE nta = ?';
  if (excludeMemberId !== null) {
    ntaSql += ' AND id <> ?';
    params.push(excludeMemberId);
  }
  ntaSql += ' LIMIT 1';

  const [ntaRows] = await connection.execute(ntaSql, params);
  if (ntaRows.length > 0) {
    return 'NTA';
  }

  const userParams = [username];
  let userSql = 'SELECT id FROM users WHERE username = ?';
  if (excludeMemberId !== null) {
    userSql += ' AND (member_id IS NULL OR member_id <> ?)';
    userParams.push(excludeMemberId);
  }
  userSql += ' LIMIT 1';

  const [userRows] = await connection.execute(userSql, userParams);
  if (userRows.length > 0) {
    return 'USERNAME';
  }

  return null;
}

export async function insertMember(
  { name, nta, className, gender, phone, team, status },
  connection
) {
  const [result] = await connection.execute(
    `INSERT INTO members (full_name, nta, class_name, gender, phone_number, sangga_name, member_status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, nta, className, gender, phone, team, status]
  );
  return result.insertId;
}

export async function insertMemberUser(
  { memberId, username, passwordHash, isActive },
  connection
) {
  const [result] = await connection.execute(
    `INSERT INTO users (member_id, username, email, password_hash, user_role, is_active)
     VALUES (?, ?, NULL, ?, 'Anggota', ?)`,
    [memberId, username, passwordHash, isActive ? 1 : 0]
  );
  return result.insertId;
}

export async function updateMemberById(
  memberId,
  { name, nta, className, gender, phone, team, status },
  connection
) {
  await connection.execute(
    `UPDATE members
     SET full_name = ?,
         nta = ?,
         class_name = ?,
         gender = ?,
         phone_number = ?,
         sangga_name = ?,
         member_status = ?
     WHERE id = ?`,
    [name, nta, className, gender, phone, team, status, memberId]
  );
}

export async function syncMemberUserAccount(
  memberId,
  { username, isActive, passwordHash = null },
  connection
) {
  if (passwordHash) {
    await connection.execute(
      `UPDATE users
       SET username = ?, is_active = ?, password_hash = ?
       WHERE member_id = ?`,
      [username, isActive ? 1 : 0, passwordHash, memberId]
    );
  } else {
    await connection.execute(
      `UPDATE users
       SET username = ?, is_active = ?
       WHERE member_id = ?`,
      [username, isActive ? 1 : 0, memberId]
    );
  }
}

export async function archiveMemberAndDisableUser(memberId, connection) {
  await connection.execute(
    `UPDATE members SET member_status = 'Arsip' WHERE id = ?`,
    [memberId]
  );
  await connection.execute(
    `UPDATE users SET is_active = 0 WHERE member_id = ?`,
    [memberId]
  );
  await connection.execute(
    `UPDATE refresh_sessions rs
     INNER JOIN users u ON rs.user_id = u.id
     SET rs.revoked_at = NOW()
     WHERE u.member_id = ? AND rs.revoked_at IS NULL`,
    [memberId]
  );
}

export async function revokeRefreshSessionsByMemberId(memberId, connection) {
  await connection.execute(
    `UPDATE refresh_sessions rs
     INNER JOIN users u ON rs.user_id = u.id
     SET rs.revoked_at = NOW()
     WHERE u.member_id = ? AND rs.revoked_at IS NULL`,
    [memberId]
  );
}
