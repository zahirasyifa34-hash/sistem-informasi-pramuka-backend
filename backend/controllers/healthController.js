import { getHealthStatus } from '../services/healthService.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function getHealth(req, res, next) {
  try {
    const result = await getHealthStatus();

    if (result.healthy) {
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Layanan backend dan database berjalan normal.',
        data: result.data,
      });
    }

    return sendError(res, {
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Koneksi database sedang tidak tersedia.',
      data: result.data,
    });
  } catch (err) {
    return next(err);
  }
}
