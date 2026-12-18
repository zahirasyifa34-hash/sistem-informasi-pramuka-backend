import * as assessmentService from '../services/assessmentService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import { parsePositiveIntId } from '../utils/validators.js';

function parseScore(value, fieldLabel) {
  if (value === undefined || value === null || value === '') {
    throw new AppError(`${fieldLabel} wajib diisi.`, 422, 'VALIDATION_ERROR');
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0 || num > 100) {
    throw new AppError(`${fieldLabel} harus berupa bilangan bulat antara 0 dan 100.`, 422, 'VALIDATION_ERROR');
  }
  return num;
}

export async function listAssessments(req, res, next) {
  try {
    const assessments = await assessmentService.listAssessments(req.user, req.query?.memberId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data penilaian anggota berhasil dimuat.',
      data: { assessments },
      meta: { total: assessments.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAssessment(req, res, next) {
  try {
    const memberId = parsePositiveIntId(req.params.memberId, 'memberId');
    const skill = parseScore(req.body?.skill, 'Nilai keterampilan (skill)');
    const material = parseScore(req.body?.material, 'Nilai materi (material)');

    const assessment = await assessmentService.updateMemberAssessment(
      memberId,
      { skill, material },
      req.user.id
    );

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Penilaian anggota berhasil diperbarui.',
      data: { assessment },
    });
  } catch (err) {
    return next(err);
  }
}
