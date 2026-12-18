import { env } from '../config/env.js';
import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';
import { requireNonEmptyString, requirePasswordString } from '../utils/validators.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/v1/auth',
    secure: env.cookieSecure,
    maxAge: env.jwt.refreshExpiresMs,
  };
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/v1/auth',
    secure: env.cookieSecure,
  });
}

export async function login(req, res, next) {
  try {
    const identifier = requireNonEmptyString(req.body?.identifier, 'Identifier');
    const password = requirePasswordString(req.body?.password, 'Password');

    const result = await authService.login(identifier, password);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login berhasil.',
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await authService.refreshAuthSession(incomingToken);

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Token berhasil diperbarui.',
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    });
  } catch (err) {
    clearRefreshCookie(res);
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logout(incomingToken);
    clearRefreshCookie(res);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logout berhasil.',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await authService.getCurrentUserProfile(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profil pengguna berhasil dimuat.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}
