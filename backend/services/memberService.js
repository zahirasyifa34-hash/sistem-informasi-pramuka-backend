import bcrypt from 'bcrypt';
import { withTransaction } from '../config/database.js';
import {
  archiveMemberAndDisableUser,
  findAllMembers,
  findMemberById,
  findMemberConflict,
  insertMember,
  insertMemberUser,
  revokeRefreshSessionsByMemberId,
  syncMemberUserAccount,
  updateMemberById,
} from '../repositories/memberRepository.js';
import { AppError } from '../utils/appError.js';

const BCRYPT_ROUNDS = 10;

function formatMember(row) {
  return {
    id: row.id,
    name: row.full_name,
    nta: row.nta,
    username: row.username ?? row.full_name,
    hasAccount: Boolean(row.username),
    className: row.class_name,
    gender: row.gender,
    phone: row.phone_number ?? '',
    team: row.sangga_name,
    status: row.member_status,
  };
}

function mapConflictError(conflictType) {
  if (conflictType === 'NTA') {
    return new AppError('NTA sudah terdaftar pada anggota lain.', 409, 'CONFLICT');
  }
  return new AppError('Nama/username anggota sudah terdaftar.', 409, 'CONFLICT');
}

export async function listMembers({ search, status } = {}) {
  const rows = await findAllMembers({ search, status });
  return rows.map(formatMember);
}

export async function getMemberDetail(memberId) {
  const row = await findMemberById(memberId);
  if (!row) {
    throw new AppError('Data anggota tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return formatMember(row);
}

export async function createMember(payload) {
  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);

  return withTransaction(async (connection) => {
    const conflict = await findMemberConflict(
      { nta: payload.nta, username: payload.name },
      connection
    );
    if (conflict) {
      throw mapConflictError(conflict);
    }

    let memberId;
    try {
      memberId = await insertMember(
        {
          name: payload.name,
          nta: payload.nta,
          className: payload.className,
          gender: payload.gender,
          phone: payload.phone,
          team: payload.team,
          status: payload.status,
        },
        connection
      );

      await insertMemberUser(
        {
          memberId,
          username: payload.name,
          passwordHash,
          isActive: payload.status === 'Aktif',
        },
        connection
      );
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        throw new AppError('NTA atau nama/username anggota sudah terdaftar.', 409, 'CONFLICT');
      }
      throw err;
    }

    const created = await findMemberById(memberId, connection);
    return formatMember(created);
  });
}

export async function updateMember(memberId, payload) {
  const passwordHash = payload.password
    ? await bcrypt.hash(payload.password, BCRYPT_ROUNDS)
    : null;

  return withTransaction(async (connection) => {
    const existing = await findMemberById(memberId, connection);
    if (!existing) {
      throw new AppError('Data anggota tidak ditemukan.', 404, 'NOT_FOUND');
    }

    const conflict = await findMemberConflict(
      { nta: payload.nta, username: payload.name, excludeMemberId: memberId },
      connection
    );
    if (conflict) {
      throw mapConflictError(conflict);
    }

    const nextStatus = payload.status ?? existing.member_status;

    try {
      await updateMemberById(
        memberId,
        {
          name: payload.name,
          nta: payload.nta,
          className: payload.className,
          gender: payload.gender,
          phone: payload.phone,
          team: payload.team,
          status: nextStatus,
        },
        connection
      );

      await syncMemberUserAccount(
        memberId,
        {
          username: payload.name,
          isActive: nextStatus === 'Aktif',
          passwordHash,
        },
        connection
      );

      if (nextStatus === 'Arsip') {
        await revokeRefreshSessionsByMemberId(memberId, connection);
      }
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        throw new AppError('NTA atau nama/username anggota sudah terdaftar.', 409, 'CONFLICT');
      }
      throw err;
    }

    const updated = await findMemberById(memberId, connection);
    return formatMember(updated);
  });
}

export async function archiveMember(memberId) {
  return withTransaction(async (connection) => {
    const existing = await findMemberById(memberId, connection);
    if (!existing) {
      throw new AppError('Data anggota tidak ditemukan.', 404, 'NOT_FOUND');
    }

    await archiveMemberAndDisableUser(memberId, connection);

    return {
      id: existing.id,
      status: 'Arsip',
    };
  });
}
