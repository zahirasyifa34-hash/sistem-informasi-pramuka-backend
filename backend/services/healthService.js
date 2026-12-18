import { checkDatabaseConnection } from '../repositories/healthRepository.js';

export async function getHealthStatus() {
  try {
    await checkDatabaseConnection();
    return {
      healthy: true,
      data: {
        status: 'ok',
        database: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
      },
    };
  } catch {
    return {
      healthy: false,
      data: {
        status: 'degraded',
        database: 'error',
      },
    };
  }
}
