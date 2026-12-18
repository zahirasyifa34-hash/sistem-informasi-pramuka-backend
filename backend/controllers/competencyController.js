import * as competencyService from '../services/competencyService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import {
  optionalString,
  parsePositiveIntId,
  requireEnumValue,
  requireNonEmptyString,
} from '../utils/validators.js';

const ALLOWED_TYPES = ['sku', 'skk', 'garuda'];
const ALLOWED_TIERS = ['Bantara', 'Laksana'];
const ALLOWED_PROGRESS_STATUSES = ['Belum dinilai', 'Sedang diproses', 'Tercapai'];
const CUSTOM_ID_PATTERN = /^[a-zA-Z0-9_-]{2,80}$/;

function parseOptionalDisplayOrder(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1) {
    throw new AppError('displayOrder harus berupa bilangan bulat >= 1.', 422, 'VALIDATION_ERROR');
  }
  return num;
}

export async function listMaster(req, res, next) {
  try {
    let type = '';
    if (typeof req.query?.type === 'string' && req.query.type.trim() !== '') {
      type = requireEnumValue(req.query.type.trim(), ALLOWED_TYPES, 'type');
    }

    let tier = '';
    if (typeof req.query?.tier === 'string' && req.query.tier.trim() !== '') {
      tier = requireEnumValue(req.query.tier.trim(), ALLOWED_TIERS, 'tier');
    }

    const items = await competencyService.listMasterRequirements({ type, tier });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Master kecakapan berhasil dimuat.',
      data: { items },
      meta: { total: items.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMaster(req, res, next) {
  try {
    const type = requireEnumValue(req.body?.type, ALLOWED_TYPES, 'Jenis kecakapan');
    let tier = null;
    if (type === 'sku') {
      tier = requireEnumValue(req.body?.tier, ALLOWED_TIERS, 'Tingkat SKU');
    } else if (req.body?.tier !== undefined && req.body?.tier !== null && req.body?.tier !== '') {
      throw new AppError('Tier hanya berlaku untuk jenis sku.', 422, 'VALIDATION_ERROR');
    }

    const group = optionalString(req.body?.group, 'Golongan', 50);
    const category = requireNonEmptyString(req.body?.category, 'Kategori', 120);
    const number = requireNonEmptyString(String(req.body?.number ?? ''), 'Nomor butir', 20);
    const text = requireNonEmptyString(req.body?.text, 'Uraian persyaratan', 5000);
    const displayOrder = parseOptionalDisplayOrder(req.body?.displayOrder);

    let customId = null;
    if (req.body?.id !== undefined && req.body?.id !== null && String(req.body.id).trim() !== '') {
      customId = String(req.body.id).trim();
      if (!CUSTOM_ID_PATTERN.test(customId)) {
        throw new AppError(
          'ID persyaratan hanya boleh berisi huruf, angka, -, atau _ (2-80 karakter).',
          422,
          'VALIDATION_ERROR'
        );
      }
    }

    const item = await competencyService.createMasterRequirement({
      id: customId,
      type,
      group,
      tier,
      category,
      number,
      text,
      demo: Boolean(req.body?.demo),
      displayOrder,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Butir master kecakapan berhasil ditambahkan.',
      data: { item },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMaster(req, res, next) {
  try {
    const id = requireNonEmptyString(req.params.id, 'ID persyaratan', 80);
    const group =
      req.body?.group !== undefined ? optionalString(req.body.group, 'Golongan', 50) : undefined;
    const tier =
      req.body?.tier !== undefined && req.body?.tier !== null && req.body?.tier !== ''
        ? requireEnumValue(req.body.tier, ALLOWED_TIERS, 'Tingkat SKU')
        : undefined;
    const category = requireNonEmptyString(req.body?.category, 'Kategori', 120);
    const number = requireNonEmptyString(String(req.body?.number ?? ''), 'Nomor butir', 20);
    const text = requireNonEmptyString(req.body?.text, 'Uraian persyaratan', 5000);
    const displayOrder = parseOptionalDisplayOrder(req.body?.displayOrder);
    const demo = req.body?.demo !== undefined ? Boolean(req.body.demo) : undefined;

    const item = await competencyService.updateMasterRequirement(id, {
      group,
      tier,
      category,
      number,
      text,
      demo,
      displayOrder,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Butir master kecakapan berhasil diperbarui.',
      data: { item },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMaster(req, res, next) {
  try {
    const id = requireNonEmptyString(req.params.id, 'ID persyaratan', 80);
    const result = await competencyService.archiveMasterRequirement(id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Butir master kecakapan berhasil diarsipkan tanpa menghapus progres anggota.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getProgress(req, res, next) {
  try {
    let type = '';
    if (typeof req.query?.type === 'string' && req.query.type.trim() !== '') {
      type = requireEnumValue(req.query.type.trim(), ALLOWED_TYPES, 'type');
    }

    const items = await competencyService.getCompetencyProgress(req.user, {
      type,
      requestedMemberId: req.query?.memberId,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Progres kecakapan berhasil dimuat.',
      data: { items },
      meta: { total: items.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function putProgress(req, res, next) {
  try {
    const memberId = parsePositiveIntId(req.body?.memberId, 'memberId');
    const requirementId = requireNonEmptyString(req.body?.requirementId, 'requirementId', 80);
    const status = requireEnumValue(req.body?.status, ALLOWED_PROGRESS_STATUSES, 'Status progres');
    const note = optionalString(req.body?.note ?? '', 'Catatan penilaian', 2000);

    const result = await competencyService.saveCompetencyProgress(
      { memberId, requirementId, status, note },
      req.user.id
    );

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Progres kecakapan anggota berhasil disimpan.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
