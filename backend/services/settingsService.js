import { findSchoolSettings } from '../repositories/settingsRepository.js';
import { AppError } from '../utils/appError.js';

export async function getSchoolIdentity() {
  const row = await findSchoolSettings();
  if (!row) {
    throw new AppError('Konfigurasi identitas sekolah tidak ditemukan.', 404, 'NOT_FOUND');
  }

  return {
    schoolName: row.school_name,
    ambalanName: row.ambalan_name,
    gugusDepan: row.gugus_depan,
    address: row.school_address,
    logoAmbalan: row.logo_ambalan_path,
    logoWosm: row.logo_wosm_path,
    logoTunasKelapa: row.logo_tunas_kelapa_path,
    pembina: row.pembina_name,
    mabigus: row.mabigus_name,
  };
}
