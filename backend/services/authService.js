import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { withTransaction } from '../config/database.js';
import { env } from '../config/env.js';
import {
  createRefreshSession,
  findRefreshSessionByTokenHash,
  findUserById,
  findUserByIdentifier,
  revokeAllUserRefreshSessions,
  revokeRefreshSessionById,
  revokeRefreshSessionByTokenHash,
  updateLastLogin,
} from '../repositories/authRepository.js';
import { AppError } from '../utils/appError.js';

export function isUserAccountActive(row) {
  if (!row || Number(row.is_active) !== 1) {
    return false;
  }
  if (row.user_role === 'Anggota') {
    return Boolean(row.m_id) && row.m_member_status === 'Aktif';
  }
  return true;
}

export function formatUserProfile(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.user_role,
    anggota: row.m_id
      ? {
          id: row.m_id,
          nama: row.m_full_name,
          nta: row.m_nta,
          className: row.m_class_name,
          team: row.m_sangga_name,
        }
      : null,
  };
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function issueTokenPair(userRow) {
  const accessToken = jwt.sign(
    {
      sub: String(userRow.id),
      role: userRow.user_role,
      memberId: userRow.member_id ?? null,
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );

  const refreshToken = jwt.sign(
    {
      sub: String(userRow.id),
      sid: crypto.randomUUID(),
      type: 'refresh',
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );

  const expiresAt = new Date(Date.now() + env.jwt.refreshExpiresMs);

  return { accessToken, refreshToken, expiresAt };
}

export async function login(identifier, password) {
  const userRow = await findUserByIdentifier(identifier);
  if (!userRow) {
    throw new AppError('Kredensial login tidak valid.', 401, 'INVALID_CREDENTIALS');
  }

  const passwordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!passwordValid) {
    throw new AppError('Kredensial login tidak valid.', 401, 'INVALID_CREDENTIALS');
  }

  if (!isUserAccountActive(userRow)) {
    throw new AppError('Akun tidak aktif atau telah diarsipkan.', 401, 'ACCOUNT_INACTIVE');
  }

  const { accessToken, refreshToken, expiresAt } = issueTokenPair(userRow);

  await withTransaction(async (connection) => {
    await updateLastLogin(userRow.id, connection);
    await createRefreshSession(
      {
        userId: userRow.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt,
      },
      connection
    );
  });

  return {
    accessToken,
    refreshToken,
    user: formatUserProfile(userRow),
  };
}

export async function refreshAuthSession(refreshToken) {
  if (!refreshToken || typeof refreshToken !== 'string') {
    throw new AppError('Refresh token tidak ditemukan.', 401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch {
    throw new AppError('Refresh token tidak valid atau kedaluwarsa.', 401, 'UNAUTHORIZED');
  }

  if (decoded?.type !== 'refresh' || !decoded?.sub) {
    throw new AppError('Refresh token tidak valid.', 401, 'UNAUTHORIZED');
  }

  const tokenHash = hashRefreshToken(refreshToken);

  return withTransaction(async (connection) => {
    const sessionRow = await findRefreshSessionByTokenHash(tokenHash, connection);
    if (!sessionRow) {
      throw new AppError('Sesi refresh tidak ditemukan.', 401, 'UNAUTHORIZED');
    }

    if (sessionRow.revoked_at !== null) {
      await revokeAllUserRefreshSessions(sessionRow.user_id, connection);
      throw new AppError('Sesi refresh telah dicabut.', 401, 'SESSION_REVOKED');
    }

    if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
      throw new AppError('Sesi refresh telah kedaluwarsa.', 401, 'SESSION_EXPIRED');
    }

    if (!isUserAccountActive(sessionRow)) {
      throw new AppError('Akun tidak aktif atau telah diarsipkan.', 401, 'ACCOUNT_INACTIVE');
    }

    const revokeResult = await revokeRefreshSessionById(sessionRow.session_id, connection);
    if (revokeResult.affectedRows !== 1) {
      throw new AppError('Sesi refresh sudah tidak berlaku.', 401, 'SESSION_REVOKED');
    }

    const { accessToken, refreshToken: nextRefreshToken, expiresAt } = issueTokenPair(sessionRow);

    await createRefreshSession(
      {
        userId: sessionRow.user_id,
        tokenHash: hashRefreshToken(nextRefreshToken),
        expiresAt,
      },
      connection
    );

    return {
      accessToken,
      refreshToken: nextRefreshToken,
      user: formatUserProfile(sessionRow),
    };
  });
}

export async function logout(refreshToken) {
  if (refreshToken && typeof refreshToken === 'string') {
    await revokeRefreshSessionByTokenHash(hashRefreshToken(refreshToken));
  }
}

export async function getCurrentUserProfile(userId) {
  const userRow = await findUserById(userId);
  if (!userRow || !isUserAccountActive(userRow)) {
    throw new AppError('Sesi pengguna tidak valid atau tidak aktif.', 401, 'UNAUTHORIZED');
  }
  return formatUserProfile(userRow);
}
