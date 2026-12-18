import mysql from 'mysql2/promise';
import { env } from './env.js';

let poolClosed = false;

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: env.db.timezone,
});

export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    try {
      await connection.rollback();
    } catch {
      // Ignore rollback errors on closed connection
    }
    throw err;
  } finally {
    connection.release();
  }
}

export async function pingDatabase() {
  await pool.execute('SELECT 1 AS ok');
  return true;
}

export async function closePool() {
  if (poolClosed) {
    return;
  }
  poolClosed = true;
  await pool.end();
}
