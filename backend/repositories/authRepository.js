import { pool } from '../config/database.js';

const USER_WITH_MEMBER_SELECT = `
  SELECT
    u.id,
    u.member_id,
    u.username,
    u.email,
    u.password_hash,
    u.user_role,
    u.is_active,
    m.id AS m_id,
    m.full_name AS m_full_name,
    m.nta AS m_nta,
    m.class_name AS m_class_name,
    m.sangga_name AS m_sangga_name,
    m.member_status AS m_member_status
  FROM users u
  LEFT JOIN members m ON u.member_id = m.id
`;

const SAFE_USER_WITH_MEMBER_SELECT = `
  SELECT
    u.id,
    u.member_id,
    u.username,
    u.email,
    u.user_role,
    u.is_active,
    m.id AS m_id,
    m.full_name AS m_full_name,
    m.nta AS m_nta,
    m.class_name AS m_class_name,
    m.sangga_name AS m_sangga_name,
    m.member_status AS m_member_status
  FROM users u
  LEFT JOIN members m ON u.member_id = m.id
`;

export async function findUserByIdentifier(identifier, connection = pool) {
  const [rows] = await connection.execute(
    `${USER_WITH_MEMBER_SELECT}
     WHERE u.email = ? OR u.username = ? OR m.nta = ?
     LIMIT 1`,
    [identifier, identifier, identifier]
  );
  return rows[0] || null;
}

export async function findUserById(userId, connection = pool) {
  const [rows] = await connection.execute(
    `${SAFE_USER_WITH_MEMBER_SELECT}
     WHERE u.id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

export async function updateLastLogin(userId, connection = pool) {
  await connection.execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [userId]);
}

export async function createRefreshSession({ userId, tokenHash, expiresAt }, connection = pool) {
  await connection.execute(
    `INSERT INTO refresh_sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [userId, tokenHash, expiresAt]
  );
}

export async function findRefreshSessionByTokenHash(tokenHash, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       rs.id AS session_id,
       rs.user_id,
       rs.expires_at,
       rs.revoked_at,
       u.id,
       u.member_id,
       u.username,
       u.email,
       u.user_role,
       u.is_active,
       m.id AS m_id,
       m.full_name AS m_full_name,
       m.nta AS m_nta,
       m.class_name AS m_class_name,
       m.sangga_name AS m_sangga_name,
       m.member_status AS m_member_status
     FROM refresh_sessions rs
     INNER JOIN users u ON rs.user_id = u.id
     LEFT JOIN members m ON u.member_id = m.id
     WHERE rs.token_hash = ?
     LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

export async function revokeRefreshSessionById(sessionId, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE refresh_sessions
     SET revoked_at = NOW()
     WHERE id = ? AND revoked_at IS NULL`,
    [sessionId]
  );
  return result;
}

export async function revokeRefreshSessionByTokenHash(tokenHash, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE refresh_sessions
     SET revoked_at = NOW()
     WHERE token_hash = ? AND revoked_at IS NULL`,
    [tokenHash]
  );
  return result;
}

export async function revokeAllUserRefreshSessions(userId, connection = pool) {
  const [result] = await connection.execute(
    `UPDATE refresh_sessions
     SET revoked_at = NOW()
     WHERE user_id = ? AND revoked_at IS NULL`,
    [userId]
  );
  return result;
}
