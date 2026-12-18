# Execution Prompt — Backend Phase 1: Project Foundation & Database Setup

Gunakan prompt ini **hanya setelah project owner memberi persetujuan eksplisit** untuk memulai **Phase 1**. Prompt ini **tidak** mengizinkan pengerjaan Phase 2 (Auth/Dashboard), pembuatan tabel ke database produksi, atau eksekusi seed `demoData.sql` tanpa persetujuan terpisah.

## Source of Truth yang Wajib Dibaca
Sebelum menulis atau mengubah satu baris kode pun, baca seluruh dokumen berikut:
1. `sot_backend/agent.md`
2. `sot_backend/docs/prd.md`
3. `sot_backend/docs/implementation_plan.md`
4. `sot_backend/docs/API_SPECH.md`
5. `sot_backend/database/demoData.sql`
6. `AGENTS.md`, `docs/PRD.md`, `docs/IMPLEMENTATION_PLAN.md`, dan `src/utils/apiClient.js`.

Jika terdapat konflik antar dokumen atau perubahan yang di luar ruang lingkup Phase 1, berhenti dan minta arahan project owner.

## Misi Phase 1
Membangun fondasi proyek backend Express.js yang modular dan koneksi database pool `mysql2/promise` yang aman tanpa ORM, serta menyediakan endpoint publik `GET /api/v1/health`.

## Langkah Kerja

1. **Inspect Lingkungan & Struktur**
   - Periksa status Git, `.gitignore`, versi Node.js terpasang, serta apakah folder `backend/` sudah ada.
   - Jangan memodifikasi file frontend (`src/`, `index.html`, `package.json` di root) dan jangan menimpa pekerjaan lokal yang ada.
   - Pastikan struktur folder backend mengikuti SOT: `backend/config/`, `backend/middleware/`, `backend/repositories/`, `backend/services/`, `backend/controllers/`, `backend/routes/`, `backend/utils/`.

2. **Setup Package Backend**
   - Buat `backend/package.json` dengan `"type": "module"` (atau sesuai pola proyek) dan script `start` / `dev`.
   - Pasang hanya dependency inti Phase 1: `express`, `mysql2`, `dotenv`, `cors`.
   - Dilarang memasang ORM atau library yang belum disetujui untuk Phase 1.

3. **Konfigurasi Environment & Database Pool**
   - Buat `backend/.env.example` berisi daftar variabel tanpa rahasia: `PORT`, `NODE_ENV`, `FRONTEND_ORIGIN`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_CONNECTION_LIMIT`.
   - Pastikan `.env` diabaikan pada `.gitignore`.
   - Di `backend/config/env.js`: validasi eksplisit variabel wajib saat startup; jika hilang/tidak valid, hentikan proses dengan pesan aman (tanpa mencetak nilai secret) dan exit code non-zero.
   - Di `backend/config/database.js`: buat pool `mysql2/promise` dengan `waitForConnections: true`, `connectionLimit`, `charset: 'utf8mb4'`, timezone konsisten, serta helper `pingDatabase()` (`SELECT 1`) dan `closePool()`.

4. **Middleware Dasar, Envelope & Graceful Shutdown**
   - Buat `backend/utils/response.js` dan `backend/utils/appError.js` untuk menghasilkan format envelope seragam:
     - Sukses: `{ success: true, message, data, meta: { requestId, timestamp } }`
     - Gagal: `{ success: false, message, data: null, meta: { requestId, timestamp }, error: { code, message } }` (selaras dengan `src/utils/apiClient.js`).
   - Di `backend/middleware/`: implementasikan `requestId.js`, CORS allowlist ketat ke `FRONTEND_ORIGIN` (`credentials: true`, dilarang `*`), JSON body parser dengan batas wajar (`100kb`), handler `404`, dan `errorHandler.js` terpusat tanpa membocorkan stack trace, query SQL, atau kredensial.
   - Di `backend/server.js`: pastikan sinyal `SIGINT`/`SIGTERM` menutup HTTP server dan `pool.end()` secara bersih.

5. **Endpoint Health Check (`GET /api/v1/health`)**
   - Pisahkan sesuai layer (`healthRoutes.js` -> `healthController.js` -> `healthService.js` -> `healthRepository.js`).
   - Query `SELECT 1` dilakukan di `healthRepository.js` (bukan di controller).
   - Jika koneksi DB berhasil: HTTP `200`, `data: { status: "ok", database: "ok", uptimeSeconds }`.
   - Jika koneksi DB gagal: HTTP `503`, `data: { status: "degraded", database: "error" }`, pesan aman tanpa detail host/user/error SQL.
   - Endpoint tidak boleh membuat tabel, memodifikasi skema, atau mengimpor `demoData.sql`.

6. **Verifikasi Phase 1**
   - Jalankan server dengan env valid dan uji error startup saat env wajib tidak tersedia.
   - Uji `GET /api/v1/health` (status `200` bila MySQL lokal Laragon aktif, atau verifikasi respons `503` yang aman bila MySQL mati).
   - Uji header CORS untuk `FRONTEND_ORIGIN` vs origin lain yang tidak diizinkan.
   - Uji respons `404` pada endpoint tak dikenal dan pastikan formatnya sesuai envelope SOT.
   - Pastikan tidak ada file `.env` yang terlacak Git dan tidak ada kebocoran secret.

## Checklist Verifikasi Phase 1
- [ ] Struktur folder `config/`, `middleware/`, `repositories/`, `services/`, `controllers/`, `routes/`, `utils/` terbentuk rapi di `backend/`.
- [ ] `backend/.env.example` tersedia tanpa secret dan `.env` terabaikan oleh `.gitignore`.
- [ ] Startup gagal secara eksplisit (exit non-zero) jika env wajib hilang/invalid.
- [ ] `GET /api/v1/health` mengembalikan `200` saat DB terhubung dan `503` aman saat DB gagal.
- [ ] CORS hanya mengizinkan `FRONTEND_ORIGIN` terkonfigurasi.
- [ ] `404` dan error handler memakai envelope SOT dan tidak membocorkan stack trace / SQL.
- [ ] Graceful shutdown menutup pool `mysql2/promise`.
- [ ] Tidak ada ORM, route auth/CRUD domain, modifikasi frontend, maupun eksekusi seed SQL.

## Stop Condition
Setelah seluruh langkah dan checklist Phase 1 selesai diverifikasi, laporkan daftar file yang dibuat, perintah pengujian yang benar-benar dijalankan beserta hasilnya, serta status koneksi MySQL lokal. **Berhenti dan tunggu persetujuan eksplisit dari project owner sebelum melanjutkan ke Phase 2 (Auth & Dashboard).**
