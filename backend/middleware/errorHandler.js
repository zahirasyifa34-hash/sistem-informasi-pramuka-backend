import multer from 'multer';
import { AppError } from '../utils/appError.js';
import { sendError } from '../utils/response.js';

export function notFoundHandler(req, res, next) {
  next(new AppError('Endpoint tidak ditemukan.', 404, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      data: err.data ?? null,
    });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, {
        statusCode: 413,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Ukuran file foto melebihi batas maksimum 5 MB.',
        data: null,
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return sendError(res, {
        statusCode: 422,
        code: 'VALIDATION_ERROR',
        message: 'Jumlah foto maksimal 5 file per unggahan.',
        data: null,
      });
    }
    return sendError(res, {
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'Unggahan file foto tidak valid.',
      data: null,
    });
  }

  if (
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err?.status === 400) ||
    (typeof err?.message === 'string' &&
      (err.message.includes('Multipart:') || err.message.includes('Unexpected end of form')))
  ) {
    return sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Format payload permintaan tidak valid.',
      data: null,
    });
  }

  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return sendError(res, {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Ukuran payload melebihi batas maksimum 100 KB.',
      data: null,
    });
  }

  const requestId = res.locals?.requestId || req?.requestId || 'req-unknown';
  console.error(`[${requestId}] Unhandled server error`);

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan internal pada server.',
    data: null,
  });
}
