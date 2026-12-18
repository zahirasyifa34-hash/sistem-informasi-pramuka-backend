import crypto from 'node:crypto';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

export function requestIdMiddleware(req, res, next) {
  const incomingId = req.get('X-Request-Id');
  const requestId =
    incomingId && SAFE_REQUEST_ID_PATTERN.test(incomingId)
      ? incomingId
      : `req-${crypto.randomUUID().slice(0, 8)}`;

  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  next();
}
