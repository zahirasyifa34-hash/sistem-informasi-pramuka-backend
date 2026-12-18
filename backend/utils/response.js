function buildMeta(res, extraMeta = {}) {
  const requestId = res.locals?.requestId || res.req?.requestId || 'req-unknown';
  return {
    ...extraMeta,
    requestId,
    timestamp: new Date().toISOString(),
  };
}

export function sendSuccess(
  res,
  { statusCode = 200, message = 'Permintaan berhasil diproses.', data = null, meta = {} } = {}
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta: buildMeta(res, meta),
  });
}

export function sendError(
  res,
  {
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    message = 'Terjadi kesalahan internal pada server.',
    data = null,
    meta = {},
  } = {}
) {
  return res.status(statusCode).json({
    success: false,
    message,
    data,
    meta: buildMeta(res, meta),
    error: {
      code,
      message,
    },
  });
}
