-- =====================================================================
-- SOT Backend Database Schema & Seed Data
-- Proyek: Sistem Informasi Manajemen Kegiatan Ekstrakurikuler Pramuka
-- Sekolah: SMA Rimba Madya Kota Bogor (Ambalan Wana Kencana, Gudep 04.007 - 04.008)
-- Target DBMS: MySQL 8.0+ (InnoDB, utf8mb4)
-- Catatan Keamanan:
--   Password pada seed demo di bawah ini menggunakan placeholder bcrypt hash
--   hanya untuk referensi struktur seed pengembangan lokal, BUKAN kredensial produksi.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS pramuka_ambalan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pramuka_ambalan;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- 1. Konfigurasi Identitas Sekolah & Ambalan (src/data/mockData.js: SCHOOL_IDENTITY)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS school_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  school_name VARCHAR(180) NOT NULL,
  ambalan_name VARCHAR(120) NOT NULL,
  gugus_depan VARCHAR(60) NOT NULL,
  school_address TEXT NOT NULL,
  logo_ambalan_path VARCHAR(255) NOT NULL,
  logo_wosm_path VARCHAR(255) NOT NULL,
  logo_tunas_kelapa_path VARCHAR(255) NOT NULL,
  pembina_name VARCHAR(150) NOT NULL,
  mabigus_name VARCHAR(150) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Profil Anggota (src/data/mockData.js: initialMembers)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS members (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  nta VARCHAR(40) NOT NULL,
  class_name VARCHAR(50) NOT NULL,
  gender ENUM('Laki-laki', 'Perempuan') NOT NULL,
  phone_number VARCHAR(30) NULL,
  sangga_name VARCHAR(60) NOT NULL,
  member_status ENUM('Aktif', 'Arsip') NOT NULL DEFAULT 'Aktif',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_members_nta (nta),
  KEY idx_members_sangga (sangga_name),
  KEY idx_members_status (member_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Akun Autentikasi & Kepemilikan Data (Admin & Anggota)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  member_id INT UNSIGNED NULL,
  username VARCHAR(120) NOT NULL,
  email VARCHAR(160) NULL,
  password_hash VARCHAR(255) NOT NULL,
  user_role ENUM('Admin', 'Anggota') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_member_id (member_id),
  CONSTRAINT fk_users_member
    FOREIGN KEY (member_id) REFERENCES members (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. Sesi Refresh Token yang Dapat Dicabut (Revocable JWT Refresh Sessions)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_refresh_token_hash (token_hash),
  KEY idx_refresh_user_id (user_id),
  CONSTRAINT fk_refresh_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. Jadwal Latihan (src/data/mockData.js: initialSchedule)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schedules (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  schedule_date DATE NOT NULL,
  time_range VARCHAR(60) NOT NULL,
  location_name VARCHAR(180) NOT NULL,
  material_topic VARCHAR(255) NOT NULL,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_schedules_date (schedule_date),
  CONSTRAINT fk_schedules_creator
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. Absensi per Jadwal dan Anggota (src/App.jsx: attendance state)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  schedule_id INT UNSIGNED NOT NULL,
  member_id INT UNSIGNED NOT NULL,
  attendance_status ENUM('Hadir', 'Izin', 'Sakit', 'Alpa') NOT NULL DEFAULT 'Hadir',
  note_text VARCHAR(255) NULL,
  recorded_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attendance_schedule_member (schedule_id, member_id),
  KEY idx_attendance_member (member_id),
  CONSTRAINT fk_attendance_schedule
    FOREIGN KEY (schedule_id) REFERENCES schedules (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_attendance_member
    FOREIGN KEY (member_id) REFERENCES members (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_attendance_recorder
    FOREIGN KEY (recorded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. Pengumuman (src/data/mockData.js: initialAnnouncements)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  announcement_category ENUM('Informasi', 'Jadwal', 'Kegiatan', 'Pengingat') NOT NULL DEFAULT 'Informasi',
  display_date_label VARCHAR(40) NOT NULL,
  body_text TEXT NOT NULL,
  publish_status ENUM('Terbit', 'Arsip') NOT NULL DEFAULT 'Terbit',
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_announcements_status (publish_status),
  CONSTRAINT fk_announcements_creator
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 8. Kegiatan & Relasi Peserta & Foto Dokumentasi (src/data/mockData.js: initialActivities)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS activities (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  activity_date DATE NOT NULL,
  place_name VARCHAR(180) NOT NULL,
  activity_status ENUM('Akan datang', 'Selesai', 'Arsip') NOT NULL DEFAULT 'Akan datang',
  participant_count INT UNSIGNED NOT NULL DEFAULT 0,
  description_text TEXT NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_activities_date (activity_date),
  KEY idx_activities_status (activity_status),
  CONSTRAINT fk_activities_creator
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_participants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  activity_id INT UNSIGNED NOT NULL,
  member_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_activity_member (activity_id, member_id),
  CONSTRAINT fk_act_part_activity
    FOREIGN KEY (activity_id) REFERENCES activities (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_act_part_member
    FOREIGN KEY (member_id) REFERENCES members (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_photos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  activity_id INT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL,
  mime_type ENUM('image/jpeg', 'image/png') NOT NULL,
  file_size_bytes INT UNSIGNED NOT NULL,
  uploaded_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_activity_photos_activity (activity_id),
  CONSTRAINT fk_photos_activity
    FOREIGN KEY (activity_id) REFERENCES activities (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_photos_uploader
    FOREIGN KEY (uploaded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 9. Rekap Nilai Keterampilan & Materi Anggota (src/data/mockData.js: initialAssessments)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS member_assessments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  member_id INT UNSIGNED NOT NULL,
  score_skill TINYINT UNSIGNED NOT NULL DEFAULT 0,
  score_material TINYINT UNSIGNED NOT NULL DEFAULT 0,
  sku_percentage TINYINT UNSIGNED NOT NULL DEFAULT 0,
  skk_percentage TINYINT UNSIGNED NOT NULL DEFAULT 0,
  garuda_percentage TINYINT UNSIGNED NOT NULL DEFAULT 0,
  evaluated_by INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_assessment_member (member_id),
  CONSTRAINT fk_assessment_member
    FOREIGN KEY (member_id) REFERENCES members (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assessment_evaluator
    FOREIGN KEY (evaluated_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 10. Master Data Kecakapan Manual (src/data/skuData.js & src/data/competencyData.js)
--     SKU Penegak Bantara/Laksana, SKK, dan Pramuka Garuda (tanpa DKU/OCR)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS competency_requirements (
  id VARCHAR(80) NOT NULL PRIMARY KEY,
  requirement_type ENUM('sku', 'skk', 'garuda') NOT NULL,
  group_name VARCHAR(50) NULL,
  tier_name ENUM('Bantara', 'Laksana') NULL,
  category_name VARCHAR(120) NOT NULL,
  item_number VARCHAR(20) NOT NULL,
  requirement_text TEXT NOT NULL,
  is_demo TINYINT(1) NOT NULL DEFAULT 0,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  display_order INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_comp_type_tier (requirement_type, tier_name, is_archived),
  KEY idx_comp_category (category_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 11. Progres Kecakapan per Anggota dan Butir Master (terpisah dari Master)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS member_competency_progress (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  member_id INT UNSIGNED NOT NULL,
  requirement_id VARCHAR(80) NOT NULL,
  progress_status ENUM('Belum dinilai', 'Sedang diproses', 'Tercapai') NOT NULL DEFAULT 'Belum dinilai',
  note_text TEXT NULL,
  assessed_by INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_member_requirement (member_id, requirement_id),
  KEY idx_progress_requirement (requirement_id),
  CONSTRAINT fk_progress_member
    FOREIGN KEY (member_id) REFERENCES members (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_progress_requirement
    FOREIGN KEY (requirement_id) REFERENCES competency_requirements (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_progress_assessor
    FOREIGN KEY (assessed_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- SEED DATA DARI FRONTEND MOCK DATA
-- =====================================================================

-- 1. SCHOOL_IDENTITY
INSERT INTO school_settings (
  id, school_name, ambalan_name, gugus_depan, school_address,
  logo_ambalan_path, logo_wosm_path, logo_tunas_kelapa_path,
  pembina_name, mabigus_name
) VALUES (
  1,
  'SMA RIMBA MADYA KOTA BOGOR',
  'WANA KENCANA',
  '04.007 - 04.008',
  'Jl. Rimba Mulya II, RT 03/RW 03, Kelurahan Pasir Mulya, Kecamatan Bogor Barat, Kota Bogor, Jawa Barat 16118',
  '/logo-ambalan.png',
  '/logo-wosm.png',
  '/logo-tunas-kelapa.png',
  'M. Wahjudi, S.Pd',
  'Pajar Hariyanto, S.Pd'
) ON DUPLICATE KEY UPDATE
  school_name = VALUES(school_name),
  ambalan_name = VALUES(ambalan_name),
  gugus_depan = VALUES(gugus_depan),
  school_address = VALUES(school_address);

-- 2. initialMembers
INSERT INTO members (id, full_name, nta, class_name, gender, phone_number, sangga_name, member_status) VALUES
  (1, 'Alya Putri',     '240101', 'XI RPL 1', 'Perempuan', '0812-1100-2233', 'Melati', 'Aktif'),
  (2, 'Rafi Pratama',   '240102', 'XI RPL 1', 'Laki-laki', '0813-2200-3344', 'Garuda', 'Aktif'),
  (3, 'Nadia Safitri',  '240103', 'X DKV 2',  'Perempuan', '0812-3300-4455', 'Melati', 'Aktif'),
  (4, 'Fajar Ramadhan', '240104', 'X RPL 2',  'Laki-laki', '0857-4400-5566', 'Elang',  'Aktif'),
  (5, 'Dimas Saputra',  '240105', 'XI TKJ 1', 'Laki-laki', '0819-5500-6677', 'Garuda', 'Aktif'),
  (6, 'Salsabila Nur',  '240106', 'X DKV 1',  'Perempuan', '0821-6600-7788', 'Melati', 'Aktif')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  class_name = VALUES(class_name),
  sangga_name = VALUES(sangga_name);

-- 3. Akun Demo Awal (bcrypt placeholder hash - WAJIB diganti saat provisioning nyata)
INSERT INTO users (id, member_id, username, email, password_hash, user_role, is_active) VALUES
  (1, NULL, 'Administrator',  'admin@pramuka.local', '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0001', 'Admin',   1),
  (2, 1,    'Alya Putri',     NULL,                  '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0002', 'Anggota', 1),
  (3, 2,    'Rafi Pratama',   NULL,                  '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0003', 'Anggota', 1),
  (4, 3,    'Nadia Safitri',  NULL,                  '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0004', 'Anggota', 1),
  (5, 4,    'Fajar Ramadhan', NULL,                  '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0005', 'Anggota', 1),
  (6, 5,    'Dimas Saputra',  NULL,                  '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0006', 'Anggota', 1),
  (7, 6,    'Salsabila Nur',  NULL,                  '$2b$10$DEMO_PLACEHOLDER_HASH_DO_NOT_USE_IN_PRODUCTION_0007', 'Anggota', 1)
ON DUPLICATE KEY UPDATE
  username = VALUES(username),
  is_active = VALUES(is_active);

-- 4. initialSchedule
INSERT INTO schedules (id, title, schedule_date, time_range, location_name, material_topic, created_by) VALUES
  (1, 'Latihan Rutin Mingguan', '2026-10-10', '15.30–17.00', 'Lapangan Sekolah', 'PBB dan kedisiplinan',          1),
  (2, 'Materi Tali-temali',     '2026-10-14', '15.30–17.00', 'Aula Sekolah',     'Simpul dan ikatan',             1),
  (3, 'Persiapan Persami',      '2026-10-17', '08.00–11.00', 'Lapangan Utama',   'Perlengkapan dan pembagian regu', 1)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  schedule_date = VALUES(schedule_date);

-- 5. Simulasi absensi jadwal latihan rutin #1 (App.jsx state awal)
INSERT INTO attendance_records (schedule_id, member_id, attendance_status, recorded_by) VALUES
  (1, 1, 'Hadir', 1),
  (1, 2, 'Hadir', 1),
  (1, 3, 'Izin',  1),
  (1, 4, 'Hadir', 1),
  (1, 5, 'Sakit', 1),
  (1, 6, 'Hadir', 1)
ON DUPLICATE KEY UPDATE
  attendance_status = VALUES(attendance_status);

-- 6. initialAnnouncements
INSERT INTO announcements (id, title, announcement_category, display_date_label, body_text, publish_status, created_by) VALUES
  (1, 'Latihan Sabtu dimulai pukul 15.30', 'Jadwal',    '09 Okt 2026', 'Seluruh anggota hadir 15 menit sebelum latihan dimulai.',                    'Terbit', 1),
  (2, 'Persiapan kegiatan Persami',        'Kegiatan',  '08 Okt 2026', 'Bawa alat tulis, botol minum, dan perlengkapan pribadi.',                  'Terbit', 1),
  (3, 'Pengumpulan buku SKU',              'Pengingat', '07 Okt 2026', 'Buku SKU dikumpulkan kepada pembina saat latihan berikutnya.',             'Terbit', 1)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  body_text = VALUES(body_text);

-- 7. initialActivities
INSERT INTO activities (id, title, activity_date, place_name, activity_status, participant_count, description_text, created_by) VALUES
  (1, 'Persami Ceria',             '2026-10-24', 'Bumi Perkemahan Cibubur', 'Akan datang', 32, 'Perkemahan Sabtu-Minggu dengan kegiatan keterampilan dan kerja sama regu.', 1),
  (2, 'Lomba Ketangkasan Pramuka', '2026-09-12', 'Lapangan Kecamatan',      'Selesai',     18, 'Lomba ketangkasan dan pengetahuan kepramukaan antarsekolah.',               1),
  (3, 'Aksi Bersih Lingkungan',    '2026-08-22', 'Lingkungan Sekolah',      'Selesai',     27, 'Aksi gotong royong menjaga kebersihan lingkungan sekolah.',                 1)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  activity_status = VALUES(activity_status);

-- 8. initialAssessments
INSERT INTO member_assessments (id, member_id, score_skill, score_material, sku_percentage, skk_percentage, garuda_percentage, evaluated_by) VALUES
  (1, 1, 92, 88, 75, 50, 0, 1),
  (2, 2, 84, 91, 60, 40, 0, 1),
  (3, 3, 90, 86, 80, 65, 0, 1),
  (4, 4, 78, 82, 55, 30, 0, 1)
ON DUPLICATE KEY UPDATE
  score_skill = VALUES(score_skill),
  score_material = VALUES(score_material);

-- 9. Master Data Kecakapan (skuData.js & competencyData.js)
INSERT INTO competency_requirements (
  id, requirement_type, group_name, tier_name, category_name, item_number, requirement_text, is_demo, display_order
) VALUES
  ('demo-sku-bantara', 'sku',    'Penegak', 'Bantara', 'Contoh Data', '1', 'Data dummy untuk pengujian. Ganti dengan persyaratan SKU resmi yang telah diverifikasi.', 1, 1),
  ('demo-sku-laksana', 'sku',    'Penegak', 'Laksana', 'Contoh Data', '1', 'Data dummy untuk pengujian. Ganti dengan persyaratan SKU resmi yang telah diverifikasi.', 1, 2),
  ('demo-skk-1',       'skk',    NULL,      NULL,      'Contoh Data', '1', 'Data dummy SKK untuk pengujian. Ganti dengan persyaratan resmi yang telah diverifikasi.', 1, 3),
  ('demo-garuda-1',    'garuda', NULL,      NULL,      'Contoh Data', '1', 'Data dummy Pramuka Garuda untuk pengujian. Ganti dengan persyaratan resmi yang telah diverifikasi.', 1, 4)
ON DUPLICATE KEY UPDATE
  requirement_text = VALUES(requirement_text);
