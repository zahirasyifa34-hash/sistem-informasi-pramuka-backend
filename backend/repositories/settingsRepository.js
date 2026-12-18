import { pool } from '../config/database.js';

export async function findSchoolSettings(connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       school_name,
       ambalan_name,
       gugus_depan,
       school_address,
       logo_ambalan_path,
       logo_wosm_path,
       logo_tunas_kelapa_path,
       pembina_name,
       mabigus_name
     FROM school_settings
     WHERE id = 1
     LIMIT 1`
  );
  return rows[0] || null;
}
