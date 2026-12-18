import { findAssessments, upsertMemberScores } from '../repositories/assessmentRepository.js';
import { findMemberById } from '../repositories/memberRepository.js';
import { AppError } from '../utils/appError.js';

function formatAssessment(row) {
  return {
    memberId: row.member_id,
    name: row.name,
    nta: row.nta,
    className: row.class_name,
    team: row.team,
    status: row.status,
    skill: Number(row.skill),
    material: Number(row.material),
    sku: Number(row.sku),
    skk: Number(row.skk),
    garuda: Number(row.garuda),
    updatedAt: row.updated_at ?? null,
  };
}

export async function listAssessments(user, requestedMemberId) {
  let targetMemberId = null;

  if (user.role === 'Anggota') {
    if (requestedMemberId !== undefined && requestedMemberId !== '') {
      const parsed = Number(requestedMemberId);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new AppError('Parameter memberId tidak valid.', 400, 'BAD_REQUEST');
      }
      if (parsed !== Number(user.memberId)) {
        throw new AppError(
          'Akses ditolak. Anggota hanya dapat melihat penilaian miliknya sendiri.',
          403,
          'FORBIDDEN'
        );
      }
    }
    targetMemberId = user.memberId;
  } else if (requestedMemberId !== undefined && requestedMemberId !== '') {
    const parsed = Number(requestedMemberId);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new AppError('Parameter memberId tidak valid.', 400, 'BAD_REQUEST');
    }
    targetMemberId = parsed;
  }

  const rows = await findAssessments({ memberId: targetMemberId });
  return rows.map(formatAssessment);
}

export async function updateMemberAssessment(memberId, { skill, material }, evaluatedByUserId) {
  const member = await findMemberById(memberId);
  if (!member) {
    throw new AppError('Data anggota tidak ditemukan.', 404, 'NOT_FOUND');
  }

  await upsertMemberScores({
    memberId,
    skill,
    material,
    evaluatedBy: evaluatedByUserId,
  });

  const [updated] = await findAssessments({ memberId });
  return formatAssessment(updated);
}
