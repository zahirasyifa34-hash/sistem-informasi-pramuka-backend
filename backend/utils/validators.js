import { AppError } from '../utils/appError.js';

export function requireNonEmptyString(value, fieldLabel, maxLength = 255) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(`${fieldLabel} wajib diisi.`, 422, 'VALIDATION_ERROR');
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new AppError(`${fieldLabel} maksimal ${maxLength} karakter.`, 422, 'VALIDATION_ERROR');
  }
  return trimmed;
}

export function optionalString(value, fieldLabel, maxLength = 255) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    throw new AppError(`${fieldLabel} harus berupa teks.`, 422, 'VALIDATION_ERROR');
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > maxLength) {
    throw new AppError(`${fieldLabel} maksimal ${maxLength} karakter.`, 422, 'VALIDATION_ERROR');
  }
  return trimmed;
}

export function requirePasswordString(value, fieldLabel = 'Password', minLength = 1) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new AppError(`${fieldLabel} wajib diisi.`, 422, 'VALIDATION_ERROR');
  }
  if (value.length < minLength) {
    throw new AppError(`${fieldLabel} minimal ${minLength} karakter.`, 422, 'VALIDATION_ERROR');
  }
  return value;
}

export function requireEnumValue(value, allowedValues, fieldLabel) {
  if (typeof value !== 'string' || !allowedValues.includes(value)) {
    throw new AppError(
      `${fieldLabel} harus salah satu dari: ${allowedValues.join(', ')}.`,
      422,
      'VALIDATION_ERROR'
    );
  }
  return value;
}

export function parsePositiveIntId(rawId, label = 'ID') {
  const num = Number(rawId);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`${label} tidak valid.`, 400, 'BAD_REQUEST');
  }
  return num;
}

export function requireIsoDate(value, fieldLabel = 'Tanggal') {
  const trimmed = requireNonEmptyString(value, fieldLabel, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new AppError(`${fieldLabel} wajib berformat YYYY-MM-DD.`, 422, 'VALIDATION_ERROR');
  }
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new AppError(`${fieldLabel} bukan tanggal kalender yang valid.`, 422, 'VALIDATION_ERROR');
  }
  return trimmed;
}
