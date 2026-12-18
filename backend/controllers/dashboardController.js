import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

export async function getSummary(req, res, next) {
  try {
    const summary = await dashboardService.getDashboardSummary(req.user, req.query?.memberId);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Ringkasan dashboard berhasil dimuat.',
      data: summary,
    });
  } catch (err) {
    return next(err);
  }
}
