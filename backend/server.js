import { closePool } from './config/database.js';
import { env } from './config/env.js';
import app from './app.js';

const server = app.listen(env.port, () => {
  console.log(`[SERVER] Backend berjalan pada port ${env.port} (${env.nodeEnv})`);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`[SERVER] Menerima sinyal ${signal}, menutup server dan pool database...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[SERVER] Timeout penutupan graceful, keluar secara paksa.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  server.close(async (serverErr) => {
    let poolErr = null;
    try {
      await closePool();
    } catch (err) {
      poolErr = err;
    }

    clearTimeout(forceExitTimer);

    if (serverErr || poolErr) {
      console.error('[SERVER] Terjadi kesalahan saat menutup resource.');
      process.exit(1);
    }

    console.log('[SERVER] Server HTTP dan pool database berhasil ditutup.');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
