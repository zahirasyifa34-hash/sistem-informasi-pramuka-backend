import * as settingsService from '../services/settingsService.js';
import { sendSuccess } from '../utils/response.js';

export async function getIdentity(req, res, next) {
  try {
    const identity = await settingsService.getSchoolIdentity();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Identitas sekolah dan ambalan berhasil dimuat.',
      data: identity,
    });
  } catch (err) {
    return next(err);
  }
}
