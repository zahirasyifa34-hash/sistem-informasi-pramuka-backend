import { AppError } from '../utils/appError.js';

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Anda tidak memiliki izin untuk mengakses resource ini.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}

export function requireMemberOwnership(paramName = 'id') {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Autentikasi diperlukan.', 401, 'UNAUTHORIZED'));
    }

    if (req.user.role === 'Admin') {
      return next();
    }

    if (req.user.role === 'Anggota') {
      const targetMemberId = Number(req.params?.[paramName]);
      if (!Number.isInteger(targetMemberId) || targetMemberId <= 0) {
        return next(new AppError('Parameter ID anggota tidak valid.', 400, 'BAD_REQUEST'));
      }
      if (Number(req.user.memberId) !== targetMemberId) {
        return next(
          new AppError(
            'Akses ditolak. Anggota hanya dapat mengakses data miliknya sendiri.',
            403,
            'FORBIDDEN'
          )
        );
      }
      return next();
    }

    return next(
      new AppError('Anda tidak memiliki izin untuk mengakses resource ini.', 403, 'FORBIDDEN')
    );
  };
}
