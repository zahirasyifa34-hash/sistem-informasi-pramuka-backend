import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envFilePath = process.env.ENV_FILE
  ? path.resolve(process.env.ENV_FILE)
  : path.resolve(__dirname, '..', '.env');

dotenv.config({ path: envFilePath });

const ALLOWED_NODE_ENVS = new Set(['development', 'production', 'test']);
const DURATION_MULTIPLIERS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function parsePositiveInt(rawValue, min = 1, max = Number.MAX_SAFE_INTEGER) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return null;
  }
  const trimmed = String(rawValue).trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    return null;
  }
  return num;
}

function parseDurationToMs(rawValue) {
  if (typeof rawValue !== 'string') {
    return null;
  }
  const match = /^(\d+)([smhd])$/.exec(rawValue.trim());
  if (!match) {
    return null;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return null;
  }
  return amount * DURATION_MULTIPLIERS_MS[unit];
}

function parseBoolean(rawValue) {
  if (typeof rawValue !== 'string') {
    return null;
  }
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return null;
}

function isValidHttpOrigin(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') {
    return false;
  }
  const trimmed = rawValue.trim();
  if (trimmed === '*' || trimmed.includes('*')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    return isHttp && parsed.origin === trimmed;
  } catch {
    return false;
  }
}

export function validateEnv(source = process.env) {
  const errors = [];

  const port = parsePositiveInt(source.PORT, 1, 65535);
  if (port === null) {
    errors.push('PORT (wajib berupa angka 1-65535)');
  }

  const nodeEnv = typeof source.NODE_ENV === 'string' ? source.NODE_ENV.trim() : '';
  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    errors.push('NODE_ENV (wajib bernilai development, production, atau test)');
  }

  const frontendOrigin =
    typeof source.FRONTEND_ORIGIN === 'string' ? source.FRONTEND_ORIGIN.trim() : '';
  if (!isValidHttpOrigin(frontendOrigin)) {
    errors.push('FRONTEND_ORIGIN (wajib berupa URL origin http/https valid dan bukan *)');
  }

  const dbHost = typeof source.DB_HOST === 'string' ? source.DB_HOST.trim() : '';
  if (!dbHost) {
    errors.push('DB_HOST (wajib diisi)');
  }

  const dbPort = parsePositiveInt(source.DB_PORT, 1, 65535);
  if (dbPort === null) {
    errors.push('DB_PORT (wajib berupa angka 1-65535)');
  }

  const dbUser = typeof source.DB_USER === 'string' ? source.DB_USER.trim() : '';
  if (!dbUser) {
    errors.push('DB_USER (wajib diisi)');
  }

  if (!Object.prototype.hasOwnProperty.call(source, 'DB_PASSWORD') || source.DB_PASSWORD === undefined) {
    errors.push('DB_PASSWORD (wajib didefinisikan di environment/.env)');
  }

  const dbName = typeof source.DB_NAME === 'string' ? source.DB_NAME.trim() : '';
  if (!dbName) {
    errors.push('DB_NAME (wajib diisi)');
  }

  const dbConnectionLimit = parsePositiveInt(source.DB_CONNECTION_LIMIT, 1, 100);
  if (dbConnectionLimit === null) {
    errors.push('DB_CONNECTION_LIMIT (wajib berupa angka 1-100)');
  }

  const jwtAccessSecret =
    typeof source.JWT_ACCESS_SECRET === 'string' ? source.JWT_ACCESS_SECRET.trim() : '';
  if (jwtAccessSecret.length < 32 || jwtAccessSecret.startsWith('replace_with_')) {
    errors.push('JWT_ACCESS_SECRET (wajib diisi minimal 32 karakter acak)');
  }

  const jwtRefreshSecret =
    typeof source.JWT_REFRESH_SECRET === 'string' ? source.JWT_REFRESH_SECRET.trim() : '';
  if (
    jwtRefreshSecret.length < 32 ||
    jwtRefreshSecret.startsWith('replace_with_') ||
    jwtRefreshSecret === jwtAccessSecret
  ) {
    errors.push('JWT_REFRESH_SECRET (wajib diisi minimal 32 karakter dan berbeda dari JWT_ACCESS_SECRET)');
  }

  const jwtAccessExpiresIn =
    typeof source.JWT_ACCESS_EXPIRES_IN === 'string' ? source.JWT_ACCESS_EXPIRES_IN.trim() : '';
  if (parseDurationToMs(jwtAccessExpiresIn) === null) {
    errors.push('JWT_ACCESS_EXPIRES_IN (wajib format durasi valid, mis. 15m)');
  }

  const jwtRefreshExpiresIn =
    typeof source.JWT_REFRESH_EXPIRES_IN === 'string' ? source.JWT_REFRESH_EXPIRES_IN.trim() : '';
  const jwtRefreshExpiresMs = parseDurationToMs(jwtRefreshExpiresIn);
  if (jwtRefreshExpiresMs === null) {
    errors.push('JWT_REFRESH_EXPIRES_IN (wajib format durasi valid, mis. 7d)');
  }

  const cookieSecure = parseBoolean(source.COOKIE_SECURE);
  if (cookieSecure === null) {
    errors.push('COOKIE_SECURE (wajib bernilai true atau false)');
  }

  if (errors.length > 0) {
    console.error(
      `[ENV_VALIDATION_ERROR] Konfigurasi environment tidak lengkap atau tidak valid: ${errors.join('; ')}`
    );
    process.exit(1);
  }

  return Object.freeze({
    port,
    nodeEnv,
    frontendOrigin,
    cookieSecure,
    jwt: Object.freeze({
      accessSecret: jwtAccessSecret,
      refreshSecret: jwtRefreshSecret,
      accessExpiresIn: jwtAccessExpiresIn,
      refreshExpiresIn: jwtRefreshExpiresIn,
      refreshExpiresMs: jwtRefreshExpiresMs,
    }),
    db: Object.freeze({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: String(source.DB_PASSWORD),
      name: dbName,
      connectionLimit: dbConnectionLimit,
      timezone: '+07:00',
    }),
  });
}

export const env = validateEnv();
