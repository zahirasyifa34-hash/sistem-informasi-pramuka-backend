import * as memberService from '../services/memberService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import {
  optionalString,
  parsePositiveIntId,
  requireEnumValue,
  requireNonEmptyString,
  requirePasswordString,
} from '../utils/validators.js';

const ALLOWED_GENDERS = ['Laki-laki', 'Perempuan'];
const ALLOWED_STATUSES = ['Aktif', 'Arsip'];

export async function listMembers(req, res, next) {
  try {
    const search =
      typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    const rawStatus =
      typeof req.query?.status === 'string' ? req.query.status.trim() : '';

    let status = '';
    if (rawStatus && rawStatus !== 'Semua') {
      if (!ALLOWED_STATUSES.includes(rawStatus)) {
        throw new AppError('Filter status harus bernilai Aktif atau Arsip.', 422, 'VALIDATION_ERROR');
      }
      status = rawStatus;
    }

    const members = await memberService.listMembers({ search, status });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar anggota berhasil dimuat.',
      data: { members },
      meta: { total: members.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMemberById(req, res, next) {
  try {
    const memberId = parsePositiveIntId(req.params.id, 'ID anggota');
    const member = await memberService.getMemberDetail(memberId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail anggota berhasil dimuat.',
      data: { member },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMember(req, res, next) {
  try {
    const name = requireNonEmptyString(req.body?.name, 'Nama lengkap', 120);
    const nta = requireNonEmptyString(req.body?.nta, 'NTA', 40);
    const password = requirePasswordString(req.body?.password, 'Password awal', 6);
    const className = requireNonEmptyString(req.body?.className, 'Kelas', 50);
    const gender = requireEnumValue(req.body?.gender, ALLOWED_GENDERS, 'Jenis kelamin');
    const phone = optionalString(req.body?.phone, 'Nomor telepon', 30);
    const team = requireNonEmptyString(req.body?.team, 'Sangga', 60);
    const status = req.body?.status
      ? requireEnumValue(req.body.status, ALLOWED_STATUSES, 'Status anggota')
      : 'Aktif';

    const member = await memberService.createMember({
      name,
      nta,
      password,
      className,
      gender,
      phone,
      team,
      status,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Anggota dan akun login berhasil dibuat.',
      data: { member },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMember(req, res, next) {
  try {
    const memberId = parsePositiveIntId(req.params.id, 'ID anggota');
    const name = requireNonEmptyString(req.body?.name, 'Nama lengkap', 120);
    const nta = requireNonEmptyString(req.body?.nta, 'NTA', 40);
    const className = requireNonEmptyString(req.body?.className, 'Kelas', 50);
    const gender = requireEnumValue(req.body?.gender, ALLOWED_GENDERS, 'Jenis kelamin');
    const phone = optionalString(req.body?.phone, 'Nomor telepon', 30);
    const team = requireNonEmptyString(req.body?.team, 'Sangga', 60);
    const status = req.body?.status
      ? requireEnumValue(req.body.status, ALLOWED_STATUSES, 'Status anggota')
      : undefined;

    let password = null;
    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      password = requirePasswordString(req.body.password, 'Password', 6);
    }

    const member = await memberService.updateMember(memberId, {
      name,
      nta,
      password,
      className,
      gender,
      phone,
      team,
      status,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data anggota berhasil diperbarui.',
      data: { member },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMember(req, res, next) {
  try {
    const memberId = parsePositiveIntId(req.params.id, 'ID anggota');
    const result = await memberService.archiveMember(memberId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Anggota diarsipkan dan akun login dinonaktifkan.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
