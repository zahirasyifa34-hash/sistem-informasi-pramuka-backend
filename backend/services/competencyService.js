import crypto from 'node:crypto';
import { withTransaction } from '../config/database.js';
import {
  archiveMasterRequirementById,
  computeTypeCompletionStats,
  findCompetencyProgress,
  findDuplicateRequirementNumber,
  findMasterRequirementById,
  findMasterRequirements,
  getNextDisplayOrder,
  insertMasterRequirement,
  syncAssessmentTypePercentage,
  updateMasterRequirementById,
  upsertCompetencyProgress,
} from '../repositories/competencyRepository.js';
import { findMemberById } from '../repositories/memberRepository.js';
import { AppError } from '../utils/appError.js';

function formatMasterItem(row) {
  return {
    id: row.id,
    type: row.requirement_type,
    group: row.group_name ?? null,
    tier: row.tier_name ?? null,
    category: row.category_name,
    number: row.item_number,
    text: row.requirement_text,
    demo: Boolean(row.is_demo),
    displayOrder: row.display_order,
  };
}

function formatProgressItem(row) {
  return {
    id: row.id,
    memberId: row.member_id,
    memberName: row.member_name,
    requirementId: row.requirement_id,
    type: row.requirement_type,
    group: row.group_name ?? null,
    tier: row.tier_name ?? null,
    category: row.category_name,
    number: row.item_number,
    text: row.requirement_text,
    requirementArchived: Boolean(row.is_archived),
    status: row.progress_status,
    note: row.note_text ?? '',
    updatedAt: row.updated_at,
  };
}

function buildRequirementId(type, tier, number) {
  const tierPart = tier ? `-${tier.toLowerCase()}` : '';
  const numPart = String(number)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 12);
  const rand = crypto.randomUUID().slice(0, 8);
  return `${type}${tierPart}-${numPart || 'item'}-${rand}`.slice(0, 80);
}

export async function listMasterRequirements({ type = '', tier = '' } = {}) {
  const rows = await findMasterRequirements({ type, tier });
  return rows.map(formatMasterItem);
}

export async function createMasterRequirement(payload) {
  const normalizedTier = payload.type === 'sku' ? payload.tier : null;
  const normalizedGroup = payload.type === 'sku' ? payload.group || 'Penegak' : payload.group ?? null;

  return withTransaction(async (connection) => {
    const duplicate = await findDuplicateRequirementNumber(
      {
        type: payload.type,
        tier: normalizedTier,
        category: payload.category,
        number: payload.number,
      },
      connection
    );
    if (duplicate) {
      throw new AppError(
        'Nomor persyaratan sudah terdaftar pada kategori dan tingkat yang sama.',
        409,
        'CONFLICT'
      );
    }

    const id = payload.id || buildRequirementId(payload.type, normalizedTier, payload.number);
    const existingById = await findMasterRequirementById(id, { includeArchived: true }, connection);
    if (existingById) {
      throw new AppError('ID persyaratan kecakapan sudah digunakan.', 409, 'CONFLICT');
    }

    const displayOrder = payload.displayOrder ?? (await getNextDisplayOrder(connection));

    await insertMasterRequirement(
      {
        id,
        type: payload.type,
        group: normalizedGroup,
        tier: normalizedTier,
        category: payload.category,
        number: payload.number,
        text: payload.text,
        isDemo: Boolean(payload.demo),
        displayOrder,
      },
      connection
    );

    const created = await findMasterRequirementById(id, {}, connection);
    return formatMasterItem(created);
  });
}

export async function updateMasterRequirement(id, payload) {
  return withTransaction(async (connection) => {
    const existing = await findMasterRequirementById(id, {}, connection);
    if (!existing) {
      throw new AppError('Butir master kecakapan tidak ditemukan.', 404, 'NOT_FOUND');
    }

    const reqType = existing.requirement_type;
    if (reqType !== 'sku' && payload.tier) {
      throw new AppError('Tier hanya berlaku untuk jenis sku.', 422, 'VALIDATION_ERROR');
    }
    const nextTier = reqType === 'sku' ? payload.tier ?? existing.tier_name : null;
    const nextGroup =
      reqType === 'sku'
        ? payload.group ?? existing.group_name ?? 'Penegak'
        : payload.group !== undefined
          ? payload.group
          : existing.group_name;

    const duplicate = await findDuplicateRequirementNumber(
      {
        type: reqType,
        tier: nextTier,
        category: payload.category,
        number: payload.number,
        excludeId: id,
      },
      connection
    );
    if (duplicate) {
      throw new AppError(
        'Nomor persyaratan sudah terdaftar pada kategori dan tingkat yang sama.',
        409,
        'CONFLICT'
      );
    }

    await updateMasterRequirementById(
      id,
      {
        group: nextGroup,
        tier: nextTier,
        category: payload.category,
        number: payload.number,
        text: payload.text,
        isDemo: payload.demo !== undefined ? Boolean(payload.demo) : Boolean(existing.is_demo),
        displayOrder: payload.displayOrder ?? existing.display_order,
      },
      connection
    );

    const updated = await findMasterRequirementById(id, {}, connection);
    return formatMasterItem(updated);
  });
}

export async function archiveMasterRequirement(id) {
  const result = await archiveMasterRequirementById(id);
  if (result.affectedRows === 0) {
    throw new AppError('Butir master kecakapan tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return { id, isArchived: true };
}

export async function getCompetencyProgress(user, { type = '', requestedMemberId = undefined } = {}) {
  let targetMemberId = null;

  if (user.role === 'Anggota') {
    if (requestedMemberId !== undefined && requestedMemberId !== '') {
      const parsed = Number(requestedMemberId);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new AppError('Parameter memberId tidak valid.', 400, 'BAD_REQUEST');
      }
      if (parsed !== Number(user.memberId)) {
        throw new AppError(
          'Akses ditolak. Anggota hanya dapat melihat progres miliknya sendiri.',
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

  const rows = await findCompetencyProgress({ memberId: targetMemberId, type });
  return rows.map(formatProgressItem);
}

export async function saveCompetencyProgress(payload, assessedByUserId) {
  return withTransaction(async (connection) => {
    const member = await findMemberById(payload.memberId, connection);
    if (!member) {
      throw new AppError('Data anggota tidak ditemukan.', 404, 'NOT_FOUND');
    }

    const requirement = await findMasterRequirementById(payload.requirementId, {}, connection);
    if (!requirement) {
      throw new AppError('Butir persyaratan kecakapan tidak ditemukan.', 404, 'NOT_FOUND');
    }

    const progressRow = await upsertCompetencyProgress(
      {
        memberId: payload.memberId,
        requirementId: payload.requirementId,
        status: payload.status,
        note: payload.note,
        assessedBy: assessedByUserId,
      },
      connection
    );

    const stats = await computeTypeCompletionStats(
      payload.memberId,
      requirement.requirement_type,
      connection
    );

    await syncAssessmentTypePercentage(
      {
        memberId: payload.memberId,
        requirementType: requirement.requirement_type,
        percentage: stats.percentage,
        evaluatedBy: assessedByUserId,
      },
      connection
    );

    return {
      progress: formatProgressItem(progressRow),
      recalculated: {
        memberId: payload.memberId,
        type: requirement.requirement_type,
        achieved: stats.achieved,
        totalActive: stats.total,
        percentage: stats.percentage,
      },
    };
  });
}
