# Backend Implementation Plan (`implementation_plan.md`)

## 1. Prinsip Arsitektur
- **Backend Stack:** Node.js, Express.js, `mysql2/promise`, `dotenv`, `cors`, `bcrypt`, `jsonwebtoken`, `cookie-parser`, `multer` (untuk upload foto kegiatan).
- **Database:** MySQL 8.0+ (Laragon) menggunakan engine `InnoDB` dan charset `utf8mb4_unicode_ci`.
- **Tanpa ORM:** Seluruh akses basis data ditulis menggunakan SQL eksplisit dengan *prepared statements / parameterized queries*.
- **Phase-Gated Execution:** Setiap phase hanya dikerjakan setelah persetujuan eksplisit dari pemilik proyek, dan berhenti setelah checklist verifikasi phase selesai.

## 2. Struktur Arsitektur Folder Modular
```text
backend/
  config/
    env.js            # Validasi environment variables & konfigurasi runtime
    database.js       # Pool mysql2/promise + helper ping & transaction
  middleware/
    requestId.js      # Penyemat X-Request-Id unik per request
    errorHandler.js   # 404 & global error handler (envelope SOT, tanpa stack trace)
    authMiddleware.js # Verifikasi JWT Bearer & status aktif akun
    roleMiddleware.js # Validasi role (Admin / Anggota) & ownership memberId
    uploadPhoto.js    # Multer config: JPG/PNG max 5MB, nama file acak aman
  repositories/
    healthRepository.js
    authRepository.js
    memberRepository.js
    scheduleRepository.js
    attendanceRepository.js
    activityRepository.js
    assessmentRepository.js
    competencyRepository.js
    announcementRepository.js
    reportRepository.js
  services/
    authService.js
    memberService.js
    scheduleService.js
    attendanceService.js
    activityService.js
    assessmentService.js
    competencyService.js
    announcementService.js
    reportService.js
  controllers/
    healthController.js
    authController.js
    memberController.js
    scheduleController.js
    attendanceController.js
    activityController.js
    assessmentController.js
    competencyController.js
    announcementController.js
    reportController.js
  routes/
    index.js          # Pendaftaran semua route di bawah /api/v1
    healthRoutes.js
    authRoutes.js
    memberRoutes.js
    scheduleRoutes.js
    attendanceRoutes.js
    activityRoutes.js
    assessmentRoutes.js
    competencyRoutes.js
    announcementRoutes.js
    reportRoutes.js
  utils/
    response.js       # Helper envelope { success, message, data, meta } & error
    appError.js       # Custom AppError dengan statusCode & errorCode
    validators.js     # Validasi payload input server-side
  storage/
    activity-photos/  # Penyimpanan file foto kegiatan terotorisasi (di-gitignore)
  app.js              # Konfigurasi Express, CORS, JSON parser, routes, error handler
  server.js           # Entry point, validasi env, start server, graceful shutdown
  .env.example        # Template env tanpa nilai rahasia
  package.json
```

## 3. Tahapan Implementasi (Phase-Gated)

### Phase 0 — Source of Truth & Persiapan Skema (Tahap Dokumen Saat Ini)
- Penyusunan `sot_backend/database/demoData.sql`, `sot_backend/docs/prd.md`, `sot_backend/docs/implementation_plan.md`, `sot_backend/docs/API_SPECH.md`, `sot_backend/agent.md`, dan `sot_backend/EXECUTION_PROMPT_BACKEND_PHASE_1.md`.
- **Output:** Hanya dokumen desain & SQL; belum ada kode runtime backend yang ditulis.
- **Gate:** Menunggu review dan persetujuan pemilik proyek untuk memulai Phase 1.

### Phase 1 — Project Foundation & Database Setup
- Inisialisasi `backend/package.json` (`express`, `mysql2`, `dotenv`, `cors`), `backend/.env.example`, dan struktur folder modular (`config/`, `middleware/`, `repositories/`, `services/`, `controllers/`, `routes/`, `utils/`).
- Implementasi validasi env (`config/env.js`), pool `mysql2/promise` (`config/database.js`), CORS allowlist (`FRONTEND_ORIGIN`), `requestId`, 404, global error handler, dan graceful shutdown.
- Implementasi endpoint publik `GET /api/v1/health` (menguji `SELECT 1`, HTTP 200 bila sehat, HTTP 503 aman bila gagal).
- **Gate:** Verifikasi start server, CORS, envelope 404/error, dan health check, lalu berhenti menunggu persetujuan Phase 2.

### Phase 2 — Autentikasi, Sesi Refresh & Dashboard
- Penerapan skema `demoData.sql` pada MySQL lokal (dengan akun Admin & Anggota yang di-hash `bcrypt` aman).
- Implementasi `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, middleware JWT & role/ownership.
- Implementasi `GET /api/v1/dashboard/summary` dan `GET /api/v1/settings/identity` sesuai role.
- **Gate:** Uji login Admin/Anggota, refresh cookie, logout revoking session, penolakan akses lintas anggota, lalu tunggu persetujuan Phase 3.

### Phase 3 — Master Data Anggota, Jadwal & Absensi
- Implementasi CRUD `members` (transaksi atomik `members` + `users`, sinkronisasi `username`, validasi duplikasi `nta`/`username`, arsip menonaktifkan akun & mencabut refresh sessions).
- Implementasi CRUD `schedules` dan endpoint `attendance` (batch per jadwal oleh Admin, serta `GET /api/v1/attendance/me` untuk Anggota).
- **Gate:** Verifikasi kompatibilitas dengan modul Data Anggota frontend (`src/App.jsx`), uji otorisasi, lalu tunggu persetujuan Phase 4.

### Phase 4 — Kegiatan, Dokumentasi Foto & Pengumuman
- Implementasi CRUD `activities`, manajemen `activity_participants`, dan upload/ganti/hapus/stream foto JPG/PNG (`<= 5 MB`) ke `storage/activity-photos/` dengan akses terotorisasi.
- Implementasi CRUD `announcements` (Admin) dan baca pengumuman `Terbit` (Anggota).
- **Gate:** Verifikasi integrasi penuh dengan komponen `Activities` & `Announcements` di frontend, lalu tunggu persetujuan Phase 5.

### Phase 5 — Master Kecakapan, Penilaian & Laporan
- Implementasi CRUD manual Master `competencies/master` (`sku` Bantara/Laksana, `skk`, `garuda`) dengan pencegahan duplikasi nomor per kategori/tingkat.
- Implementasi `competencies/progress` dan `assessments` per anggota (sinkronisasi persentase SKU/SKK/Garuda dalam transaksi SQL) serta proteksi ownership Anggota.
- Implementasi endpoint rekap `GET /api/v1/reports/:type` (`anggota`, `absensi`, `kegiatan`, `penilaian`).
- **Gate:** Verifikasi migrasi state frontend dari `localStorage` (`src/utils/skuStorage.js`) ke REST API backend, lalu tunggu persetujuan Phase 6.

### Phase 6 — Final Integration, Security & Quality Pass
- Uji end-to-end seluruh role (`Admin`, `Anggota`), uji penolakan IDOR (Anggota mencoba mengakses data anggota lain), uji upload foto, uji validasi input & error handling, dan verifikasi `npm run build` frontend + test suite backend tanpa data dummy fallback.
