import * as reportService from '../services/reportService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';
import { requireEnumValue, requireIsoDate } from '../utils/validators.js';

const ALLOWED_REPORT_TYPES = ['anggota', 'absensi', 'kegiatan', 'penilaian'];

export async function getReport(req, res, next) {
  try {
    const type = requireEnumValue(req.params.type, ALLOWED_REPORT_TYPES, 'Jenis laporan');
    const from =
      typeof req.query?.from === 'string' && req.query.from.trim() !== ''
        ? requireIsoDate(req.query.from, 'Parameter from')
        : '';
    const to =
      typeof req.query?.to === 'string' && req.query.to.trim() !== ''
        ? requireIsoDate(req.query.to, 'Parameter to')
        : '';
    if (from && to && from > to) {
      throw new AppError('Tanggal from tidak boleh lebih besar dari tanggal to.', 422, 'VALIDATION_ERROR');
    }
    const sangga =
      typeof req.query?.sangga === 'string' ? req.query.sangga.trim() : '';

    const report = await reportService.generateReport(type, { from, to, sangga });
    return sendSuccess(res, {
      statusCode: 200,
      message: `Laporan ${type} berhasil dimuat.`,
      data: report,
    });
  } catch (err) {
    return next(err);
  }
}
