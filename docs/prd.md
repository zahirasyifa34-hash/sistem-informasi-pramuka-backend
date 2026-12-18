# Backend Product Requirements Document (`prd.md`)

## 1. Product Vision
Menyediakan layanan backend REST API (`/api/v1`) yang aman, modular, dan persisten berbasis **Node.js + Express.js + MySQL 8+ (`mysql2/promise`)** untuk mendukung penuh **Sistem Informasi Manajemen Kegiatan Ekstrakurikuler Pramuka — Ambalan Wana Kencana, SMA Rimba Madya Kota Bogor (Gudep 04.007 - 04.008)** tanpa mengubah pengalaman UI yang telah disetujui.

## 2. Problem Statement
Saat ini antarmuka React + Vite pada sebagian modul masih mengandalkan data dummy lokal (`src/data/mockData.js`) dan `localStorage` browser (`src/utils/skuStorage.js`). Akibatnya:
- Perubahan data jadwal, absensi, pengumuman, master kecakapan, dan penilaian tidak tersimpan lintas perangkat maupun sesi.
- Autentikasi dan pembatasan akses per anggota membutuhkan validasi server-side yang sesungguhnya (bukan penyembunyian menu UI).
- Dokumentasi foto kegiatan perlu disimpan secara terotorisasi di server alih-alih state sementara browser.

## 3. Goals & Non-Goals

### Goals
1. Menyediakan persistensi MySQL 8+ (melalui Laragon) sebagai *single source of truth* untuk seluruh modul yang disetujui.
2. Menegakkan autentikasi `bcrypt` + JWT Access Token + revocable Refresh Sessions (HttpOnly cookie) serta otorisasi berbasis peran (`Admin`, `Anggota`) dan kepemilikan data anggota (*row-level ownership*).
3. Menyatukan transaksi pembuatan profil anggota dan akun login Anggota dalam satu transaksi SQL atomik.
4. Menyediakan manajemen manual Master Kecakapan (**SKU Penegak Bantara/Laksana**, **SKK**, **Pramuka Garuda**) serta status pencapaian per anggota yang terpisah dan tidak menghapus progres saat master diarsipkan.
5. Menyediakan penyimpanan foto kegiatan lokal di backend yang terotorisasi dan tervalidasi MIME/ukuran.
6. Menjaga seluruh kontrak nama entitas, field, dan endpoint tetap 100% selaras dengan frontend React + Vite (`src/utils/apiClient.js`, `src/App.jsx`).

### Non-Goals (Out of Scope)
1. **DKU** dalam bentuk apa pun.
2. **OCR atau ekstraksi otomatis dokumen** (PDF/DOCX/gambar); master kecakapan diinput manual oleh Admin.
3. **ORM** (Prisma, Sequelize, TypeORM, Knex) — seluruh akses database memakai `mysql2/promise` dengan parameterized query.
4. Autentikasi pihak ketiga / OAuth, notifikasi WhatsApp/Email otomatis, maupun generator PDF server-side (cetak laporan tetap memakai dialog `window.print()` browser).

## 4. Target Consumer / Actor
1. **Admin (Pembina / Pengurus):**
   - Login menggunakan email Admin atau username + password.
   - Mengelola penuh seluruh modul: Data Anggota & Akun Anggota, Jadwal Latihan, Absensi, Kegiatan & Foto Dokumentasi, Nilai Keterampilan/Materi, Master Data & Penilaian SKU/SKK/Pramuka Garuda, Pengumuman, serta Laporan & Rekapitulasi.
2. **Anggota:**
   - Login menggunakan username (nama anggota) atau NTA + password yang ditetapkan Admin.
   - Melihat informasi bersama (Jadwal Latihan, Kegiatan & Foto Dokumentasi, Pengumuman Terbit).
   - Melihat data pribadi **miliknya sendiri saja** (Dashboard pribadi, Absensi pribadi, Penilaian & Progres SKU/SKK/Garuda pribadi). Dilarang mengakses data anggota lain melalui manipulasi parameter ID.

## 5. Database Schema Overview
Mengacu penuh pada `sot_backend/database/demoData.sql` (InnoDB, `utf8mb4_unicode_ci`):
- `school_settings`: Menyimpan identitas sekolah, nama Ambalan, Gugus Depan, alamat, path logo (`/logo-ambalan.png`, `/logo-wosm.png`, `/logo-tunas-kelapa.png`), nama Pembina, dan Kak Mabigus.
- `members`: Profil anggota (`full_name`, `nta` unik, `class_name`, `gender`, `phone_number`, `sangga_name`, `member_status` `Aktif`/`Arsip`).
- `users`: Akun autentikasi (`member_id` FK opsional ke `members`, `username` unik, `email` unik opsional, `password_hash`, `user_role` `Admin`/`Anggota`, `is_active`).
- `refresh_sessions`: Menyimpan `token_hash` sesi refresh JWT yang dapat dicabut (`revoked_at`) saat logout atau saat anggota diarsipkan.
- `schedules`: Jadwal latihan (`title`, `schedule_date`, `time_range`, `location_name`, `material_topic`, `is_archived`).
- `attendance_records`: Absensi unik per pasangan `(schedule_id, member_id)` dengan `attendance_status` (`Hadir`, `Izin`, `Sakit`, `Alpa`) dan `note_text`.
- `announcements`: Pengumuman (`title`, `announcement_category`, `display_date_label`, `body_text`, `publish_status`).
- `activities`, `activity_participants`, `activity_photos`: Kegiatan beserta peserta anggota dan metadata foto (`original_name`, `stored_filename`, `mime_type`, `file_size_bytes`).
- `member_assessments`: Nilai keterampilan (`score_skill`), materi (`score_material`), serta ringkasan persentase (`sku_percentage`, `skk_percentage`, `garuda_percentage`).
- `competency_requirements`: Master data manual untuk `sku` (`Penegak` + `Bantara`/`Laksana`), `skk`, dan `garuda`.
- `member_competency_progress`: Status pencapaian terpisah per `(member_id, requirement_id)` dengan status `Belum dinilai`, `Sedang diproses`, atau `Tercapai`, dan `note_text`.

## 6. Functional Requirements
- **FR-01 Autentikasi & Sesi (`auth`):** Login Admin/Anggota menerima `identifier` (email/username/NTA) dan `password`, memverifikasi `bcrypt`, menerbitkan JWT access token (memori client) dan refresh token (HttpOnly cookie) yang tersimpan hash-nya di `refresh_sessions`, mendukung `POST /auth/refresh`, `POST /auth/logout`, dan `GET /auth/me`.
- **FR-02 Manajemen Anggota & Akun (`members`):** Hanya Admin. Pembuatan anggota wajib menerima `password` awal, menyelaraskan `username` dengan `full_name`, menolak tabrakan `nta`/`username`, dan menyimpan ke `members` + `users` dalam **satu transaksi SQL**. Perubahan nama menyelaraskan `username`; pengarsipan mengubah `member_status = 'Arsip'`, menonaktifkan `users.is_active = 0`, dan mencabut `refresh_sessions`. Password/hash tidak pernah dikembalikan di respons.
- **FR-03 Dashboard & Data Pribadi (`dashboard`):** Admin menerima statistik agregat seluruh anggota aktif, tingkat kehadiran, kegiatan, dan rata-rata penilaian; Anggota hanya menerima ringkasan pribadi dan agenda bersama.
- **FR-04 Jadwal Latihan (`schedules`):** Admin melakukan CRUD jadwal latihan; semua role terautentikasi dapat melihat jadwal aktif.
- **FR-05 Absensi (`attendance`):** Admin mencatat/memperbarui status `Hadir/Izin/Sakit/Alpa` untuk pasangan `schedule_id` + `member_id` (batch maupun satuan); Anggota hanya dapat melihat riwayat absensi miliknya sendiri.
- **FR-06 Kegiatan & Foto Dokumentasi (`activities`):** Admin CRUD kegiatan dan mengunggah/mengganti/menghapus maksimal 5 foto JPG/PNG (`<= 5 MB` per file) ke penyimpanan lokal backend. File foto diakses melalui endpoint terotorisasi (`GET /api/v1/activities/:id/photos/:photoId/file`).
- **FR-07 Penilaian & Master Kecakapan (`assessments`, `competencies`):**
  - Admin mengelola master `sku` (Penegak Bantara/Laksana), `skk`, dan `garuda` secara manual; nomor duplikat dalam kategori/tingkat yang sama ditolak (`409`).
  - Admin menilai status tiap butir (`Belum dinilai`, `Sedang diproses`, `Tercapai`) dan catatan per anggota, serta memperbarui nilai keterampilan/materi.
  - Penghapusan/pengarsipan master tidak menghapus historis progres yang sudah ada; Anggota hanya membaca penilaian dan progres miliknya sendiri.
- **FR-08 Pengumuman & Laporan (`announcements`, `reports`):** Admin CRUD pengumuman dan mengakses rekap laporan (`anggota`, `absensi`, `kegiatan`, `penilaian`); Anggota hanya membaca pengumuman berstatus `Terbit`.

## 7. Non-Functional Requirements
1. **Keamanan SQL:** Seluruh query wajib menggunakan *parameterized queries* (`?`) melalui `mysql2/promise`; dilarang keras string concatenation pada SQL.
2. **Transaksi SQL:** Operasi multi-tabel (`POST /members`, `PUT /members/:id`, `DELETE /members/:id`, batch absensi, update progres + rekap persentase) wajib memakai `connection.beginTransaction()`, `commit()`, dan `rollback()`.
3. **Format Respons Seragam:** Semua endpoint mengembalikan envelope `{ success, message, data, meta }` (dengan objek `error: { code, message }` tambahan saat gagal agar kompatibel dengan `src/utils/apiClient.js`).
4. **Penanganan Error Aman:** Error produksi tidak boleh membocorkan stack trace, query SQL, kredensial DB, atau detail koneksi.
5. **CORS & Environment:** CORS dibatasi ketat ke `FRONTEND_ORIGIN` dengan `credentials: true`; seluruh konfigurasi sensitif disimpan di `.env` (hanya `.env.example` yang boleh dikomit).
