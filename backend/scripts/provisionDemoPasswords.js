import bcrypt from 'bcrypt';
import { closePool, pool } from '../config/database.js';
import { env } from '../config/env.js';

const BCRYPT_ROUNDS = 10;

async function main() {
  if (env.nodeEnv === 'production') {
    console.error('[SEED_ERROR] Script provisioning demo dilarang dijalankan di mode production.');
    process.exit(1);
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const memberPassword = process.env.SEED_MEMBER_PASSWORD;

  if (!adminPassword || adminPassword.length < 8 || !memberPassword || memberPassword.length < 8) {
    console.error(
      '[SEED_ERROR] SEED_ADMIN_PASSWORD dan SEED_MEMBER_PASSWORD (min 8 karakter) wajib disediakan lewat environment saat menjalankan script ini.'
    );
    process.exit(1);
  }

  const adminHash = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);
  const memberHash = await bcrypt.hash(memberPassword, BCRYPT_ROUNDS);

  const [adminResult] = await pool.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE user_role = 'Admin' AND password_hash LIKE ?`,
    [adminHash, '$2b$10$DEMO_PLACEHOLDER_HASH%']
  );

  const [memberResult] = await pool.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE user_role = 'Anggota' AND password_hash LIKE ?`,
    [memberHash, '$2b$10$DEMO_PLACEHOLDER_HASH%']
  );

  console.log(
    `[SEED_OK] Provisioned bcrypt hashes: admin=${adminResult.affectedRows}, anggota=${memberResult.affectedRows}`
  );
}

main()
  .catch((err) => {
    console.error('[SEED_ERROR] Gagal memprovision password demo:', err.code || err.name);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
