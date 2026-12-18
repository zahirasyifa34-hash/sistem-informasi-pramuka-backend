import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findUserById } from '../repositories/authRepository.js';
import { isUserAccountActive } from '../services/authService.js';
import { AppError } from '../utils/appError.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Token autentikasi tidak ditemukan.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token autentikasi tidak valid.', 401, 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwt.accessSecret);
    } catch {
      throw new AppError('Token autentikasi tidak valid atau kedaluwarsa.', 401, 'UNAUTHORIZED');
    }

    const userId = Number(decoded?.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new AppError('Token autentikasi tidak valid.', 401, 'UNAUTHORIZED');
    }

    const userRow = await findUserById(userId);
    if (!userRow || !isUserAccountActive(userRow)) {
      throw new AppError('Akun tidak ditemukan atau tidak aktif.', 401, 'UNAUTHORIZED');
    }

    req.user = {
      id: userRow.id,
      username: userRow.username,
      role: userRow.user_role,
      memberId: userRow.member_id ?? null,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
