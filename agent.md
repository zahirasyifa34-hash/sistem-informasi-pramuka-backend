# `agent.md` — Kontrak Kerja Backend Agent

## 1. Project Identity
- **Nama Sistem:** Sistem Informasi Manajemen Kegiatan Ekstrakurikuler Pramuka
- **Instansi / Ambalan:** SMA Rimba Madya Kota Bogor · Ambalan Wana Kencana · Gugus Depan `04.007 - 04.008`
- **Stack Backend:** Node.js + Express.js + MySQL 8+ (Laragon) menggunakan `mysql2/promise`, `dotenv`, `cors`, `bcrypt`, `jsonwebtoken`, `cookie-parser`, dan `multer` (untuk upload foto kegiatan).
- **Frontend Pasangan:** React + Vite (`src/`), bahasa antarmuka Indonesia.

## 2. Urutan Prioritas Source of Truth (SOT)
Agent backend wajib membaca dan mematuhi dokumen berikut sesuai urutan prioritas sebelum melakukan perubahan apa pun:
1. `sot_backend/agent.md` (kontrak & batasan keras)
2. `sot_backend/database/demoData.sql` (skema tabel, tipe kolom, relasi FK, dan seed data)
3. `sot_backend/docs/API_SPECH.md` (kontrak endpoint, status HTTP, dan format envelope)
4. `sot_backend/docs/prd.md` (kebutuhan fungsional, non-fungsional, dan batas ruang lingkup)
5. `sot_backend/docs/implementation_plan.md` (arsitektur folder dan phase gates)
6. Dokumen root proyek (`AGENTS.md`, `docs/PRD.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/UI-GUIDELINE.md`) serta kode frontend terkait (`src/utils/apiClient.js`, `src/App.jsx`).

Jika ditemukan pertentangan antar dokumen atau ketidaksesuaian dengan kontrak frontend yang tidak tercakup SOT, **hentikan implementasi dan laporkan kepada project owner**; jangan menebak atau memperluas ruang lingkup secara diam-diam.

## 3. Aturan Wajib (Mandatory Rules)
1. **Pisahkan Layer Arsitektur Secara Ketat:**
   - `routes/`: Pemetaan HTTP route dan pemasangan middleware auth/role/upload.
   - `controllers/`: Parsing input HTTP, pemanggilan service, dan pengiriman respons envelope SOT `{ success, message, data, meta }`. **Dilarang menulis query SQL atau logika bisnis di controller.**
   - `services/`: Aturan bisnis, otorisasi kepemilikan data, orkestrasi transaksi SQL (`beginTransaction` / `commit` / `rollback`), dan pemetaan error bisnis.
   - `repositories/`: Eksekusi query `mysql2/promise` murni.
2. **Parameterized Queries:** Semua query SQL wajib memakai placeholder `?` (`pool.execute` / `connection.execute`).
3. **Otorisasi Server-Side:** Setiap endpoint terproteksi wajib memverifikasi JWT Access Token, status aktif pengguna, role (`Admin` / `Anggota`), serta kepemilikan `memberId` sehingga `Anggota` tidak pernah bisa membaca/mengubah data anggota lain.
4. **Keamanan Kredensial & Error:**
   - Hash seluruh password dengan `bcrypt` dan hash seluruh refresh token sebelum disimpan ke `refresh_sessions`.
   - Jangan pernah mengembalikan `password`, `password_hash`, `token_hash`, stack trace, query SQL, atau konfigurasi DB ke respons API maupun log console.
   - Gunakan `.env` untuk konfigurasi sensitif dan sediakan hanya `.env.example` tanpa nilai rahasia.
5. **Phase-Gated Workflow:**
   - Kerjakan **hanya satu phase** yang telah disetujui secara eksplisit.
   - Setelah menyelesaikan checklist verifikasi phase tersebut, laporkan hasil nyata (perintah test yang dijalankan, file berubah, hal yang belum teruji karena ketiadaan MySQL/lingkungan) dan **berhenti menunggu persetujuan project owner** sebelum memulai phase berikutnya.

## 4. Larangan Keras (Hard Prohibitions)
- **DILARANG** menggunakan ORM apa pun (Prisma, Sequelize, TypeORM, Drizzle, Knex).
- **DILARANG** melakukan string concatenation atau template literal untuk menyisipkan nilai input ke dalam query SQL.
- **DILARANG** menggunakan `cors()` wildcard (`*`) atau mengizinkan origin di luar `FRONTEND_ORIGIN` yang dikonfigurasi.
- **DILARANG** menambahkan fitur di luar PRD yang disetujui (termasuk DKU, OCR/ekstraksi otomatis PDF/DOCX di backend, OAuth, notifikasi email/WA, atau generator PDF server-side).
- **DILARANG** menghapus data master atau historis progres anggota secara destruktif saat pengarsipan anggota atau pengarsipan master kecakapan.
- **DILARANG** mengklaim tes atau integrasi MySQL lulus apabila belum benar-benar dijalankan terhadap database aktif.
