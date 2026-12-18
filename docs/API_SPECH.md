# REST API Specification (`API_SPECH.md`)

Base Path: `/api/v1`  
Content-Type: `application/json` (kecuali upload foto: `multipart/form-data`, dan stream file gambar: `image/jpeg` / `image/png`)

---

## 1. Standard Response Envelope

Seluruh endpoint wajib mengembalikan struktur JSON yang seragam:

### Sukses (`200`, `201`)
```json
{
  "success": true,
  "message": "Pesan ringkas berbahasa Indonesia",
  "data": {},
  "meta": {
    "requestId": "req-9f2a1c4b",
    "timestamp": "2026-10-09T09:30:00.000Z"
  }
}
```
> Catatan kompatibilitas frontend (`src/utils/apiClient.js`): klien membaca `payload.data` untuk hasil sukses, dan saat error membaca `payload.error.message` & `payload.error.code` (serta `payload.message`).

### Gagal (`4xx`, `5xx`)
```json
{
  "success": false,
  "message": "Data tidak ditemukan.",
  "data": null,
  "meta": {
    "requestId": "req-9f2a1c4b",
    "timestamp": "2026-10-09T09:30:00.000Z"
  },
  "error": {
    "code": "NOT_FOUND",
    "message": "Data tidak ditemukan."
  }
}
```

### HTTP Status Codes
| Kode | Makna | Penggunaan |
|---|---|---|
| `200` | OK | Request GET/PUT/DELETE/POST login/refresh berhasil |
| `201` | Created | Pembuatan resource baru berhasil |
| `204` | No Content | Opsional bila tidak mengembalikan body |
| `400` | Bad Request | JSON invalid atau parameter sintaks salah |
| `401` | Unauthorized | Token tidak ada, tidak valid, kedaluwarsa, atau kredensial salah |
| `403` | Forbidden | Role tidak berhak atau Anggota mengakses data milik anggota lain |
| `404` | Not Found | Resource atau route tidak ditemukan |
| `409` | Conflict | Duplikasi unik (`nta`, `username`, nomor persyaratan dalam kategori) |
| `413` | Payload Too Large | Ukuran foto melebihi 5 MB |
| `422` | Unprocessable Entity | Validasi field bisnis gagal |
| `500` | Internal Server Error | Kesalahan server tak terduga (tanpa detail SQL/stack trace) |
| `503` | Service Unavailable | Koneksi database MySQL tidak tersedia pada health check |

### Autentikasi & Keamanan
- Access Token dikirim pada header: `Authorization: Bearer <accessToken>`
- Refresh Token disimpan pada **HttpOnly Cookie** (`SameSite=Lax`, path `/api/v1/auth`) dan dicatat hash-nya pada tabel `refresh_sessions`.

---

## 2. Health & Identitas

### `GET /api/v1/health` (Publik)
- **Response `200`:**
```json
{
  "success": true,
  "message": "Layanan backend dan database berjalan normal.",
  "data": {
    "status": "ok",
    "database": "ok",
    "uptimeSeconds": 124
  },
  "meta": { "requestId": "req-101", "timestamp": "2026-10-09T09:30:00.000Z" }
}
```
- **Response `503` (DB gagal):**
```json
{
  "success": false,
  "message": "Koneksi database sedang tidak tersedia.",
  "data": { "status": "degraded", "database": "error" },
  "meta": { "requestId": "req-102", "timestamp": "2026-10-09T09:30:00.000Z" },
  "error": { "code": "DATABASE_UNAVAILABLE", "message": "Koneksi database sedang tidak tersedia." }
}
```

### `GET /api/v1/settings/identity` (Terautentikasi)
- Mengembalikan identitas sekolah & ambalan dari `school_settings` (`schoolName`, `ambalanName`, `gugusDepan`, `address`, `logoAmbalan`, `logoWosm`, `logoTunasKelapa`, `pembina`, `mabigus`).

---

## 3. Autentikasi (`/api/v1/auth`)

### `POST /api/v1/auth/login` (Publik)
- **Request:**
```json
{
  "identifier": "admin@pramuka.local",
  "password": "kataSandiRahasia"
}
```
> Untuk Anggota, `identifier` menerima `username` atau `nta`.
- **Response `200`:**
```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "accessToken": "<jwt-access-token>",
    "user": {
      "id": 2,
      "username": "Alya Putri",
      "role": "Anggota",
      "anggota": {
        "id": 1,
        "nama": "Alya Putri",
        "nta": "240101",
        "className": "XI RPL 1",
        "team": "Melati"
      }
    }
  },
  "meta": { "requestId": "req-103", "timestamp": "2026-10-09T09:30:00.000Z" }
}
```

### `POST /api/v1/auth/refresh` (Cookie Refresh Token)
- **Response `200`:** Struktur sama dengan `POST /auth/login` (`data.accessToken`, `data.user`).
- **Response `401`:** Jika cookie tidak ada, token dicabut, kedaluwarsa, atau `is_active = 0`.

### `POST /api/v1/auth/logout` (Terautentikasi / Cookie)
- Mencabut `refresh_sessions` dan menghapus cookie.
- **Response `200`:** `{ "success": true, "message": "Logout berhasil.", "data": null, "meta": { ... } }`

### `GET /api/v1/auth/me` (Terautentikasi)
- Mengembalikan profil `user` & relasi `anggota` milik pengguna saat ini.

---

## 4. Dashboard (`/api/v1/dashboard`)

### `GET /api/v1/dashboard/summary` (Admin & Anggota)
- **Admin** menerima statistik agregat seluruh anggota aktif, kehadiran, kegiatan, rata-rata penilaian, grafik kehadiran mingguan, 3 jadwal terdekat, dan 3 pengumuman terbaru.
- **Anggota** menerima ringkasan pribadi (`status`, `attendanceLast`, `skillScore`, jadwal terdekat, pengumuman terbit terbaru).

---

## 5. Data Anggota (`/api/v1/members`) — Khusus `Admin`

### `GET /api/v1/members?search=&status=`
- **Response `200`:**
```json
{
  "success": true,
  "message": "Daftar anggota berhasil dimuat.",
  "data": {
    "members": [
      {
        "id": 1,
        "name": "Alya Putri",
        "nta": "240101",
        "username": "Alya Putri",
        "className": "XI RPL 1",
        "gender": "Perempuan",
        "phone": "0812-1100-2233",
        "team": "Melati",
        "status": "Aktif"
      }
    ]
  },
  "meta": { "total": 6, "requestId": "req-201", "timestamp": "2026-10-09T09:30:00.000Z" }
}
```

### `GET /api/v1/members/:id`
- `Admin` dapat membaca siapa saja; `Anggota` hanya boleh mengakses jika `Number(params.id) === req.user.memberId` (selain itu `403 FORBIDDEN`).

### `POST /api/v1/members` (Khusus `Admin`)
- Membuat profil `members` + akun `users` (`role = 'Anggota'`, `username = name`) dalam satu transaksi SQL.
- **Request:**
```json
{
  "name": "Bima Pratama",
  "nta": "240107",
  "password": "PasswordAwal123",
  "className": "X RPL 1",
  "gender": "Laki-laki",
  "phone": "0812-0000-1111",
  "team": "Garuda",
  "status": "Aktif"
}
```
- **Response `201`:** Mengembalikan objek `member` (tanpa password/hash). Error `409` bila `nta` atau `username` sudah terdaftar.

### `PUT /api/v1/members/:id` (Khusus `Admin`)
- Memperbarui profil anggota dan menyelaraskan `users.username` (serta mengganti hash password hanya jika `password` diisi).
- **Response `200`:** Mengembalikan objek `member` terbaru.

### `DELETE /api/v1/members/:id` (Khusus `Admin`)
- Mengarsipkan anggota (`member_status = 'Arsip'`), menonaktifkan akun (`is_active = 0`), dan mencabut seluruh `refresh_sessions` anggota tersebut.
- **Response `200`:** `{ "success": true, "message": "Anggota diarsipkan dan akun login dinonaktifkan.", "data": { "id": 1, "status": "Arsip" }, "meta": { ... } }`

---

## 6. Jadwal Latihan (`/api/v1/schedules`)

- `GET /api/v1/schedules` (`Admin`, `Anggota`): Daftar jadwal aktif urut tanggal.
- `POST /api/v1/schedules` (`Admin`): `{ "title", "date": "2026-10-18", "time": "15.30–17.00", "location": "Lapangan Sekolah", "material": "..." }` -> `201`.
- `PUT /api/v1/schedules/:id` (`Admin`) -> `200`.
- `DELETE /api/v1/schedules/:id` (`Admin`) -> `200` (soft archive `is_archived = 1`).

---

## 7. Absensi (`/api/v1/attendance`)

- `GET /api/v1/attendance?scheduleId=&status=` (`Admin`): Daftar status absensi anggota untuk jadwal terkait + ringkasan hitung `Hadir`, `Izin`, `Sakit`, `Alpa` dan persentase hadir.
- `GET /api/v1/attendance/me` (`Anggota`, `Admin`): Riwayat absensi milik akun anggota yang sedang login.
- `PUT /api/v1/attendance/schedules/:scheduleId` (`Admin`):
  - **Request:**
```json
{
  "records": [
    { "memberId": 1, "status": "Hadir", "note": "" },
    { "memberId": 3, "status": "Izin", "note": "Lomba sekolah" }
  ]
}
```
  - **Response `200`:** Mengembalikan ringkasan absensi jadwal tersebut.

---

## 8. Kegiatan & Foto Dokumentasi (`/api/v1/activities`)

### `GET /api/v1/activities` (`Admin`, `Anggota`)
- **Response `200`:**
```json
{
  "success": true,
  "message": "Daftar kegiatan berhasil dimuat.",
  "data": {
    "activities": [
      {
        "id": 1,
        "title": "Persami Ceria",
        "activityDate": "2026-10-24",
        "place": "Bumi Perkemahan Cibubur",
        "status": "Akan datang",
        "participants": 32,
        "description": "Perkemahan Sabtu-Minggu dengan kegiatan keterampilan dan kerja sama regu.",
        "photos": [
          { "id": 10, "name": "persami-1.jpg", "url": "/api/v1/activities/1/photos/10/file" }
        ]
      }
    ]
  },
  "meta": { "requestId": "req-301", "timestamp": "2026-10-09T09:30:00.000Z" }
}
```

- `POST /api/v1/activities` (`Admin`): `{ "title", "activityDate", "place", "description", "status" }` -> `201` (`data.activity`).
- `PUT /api/v1/activities/:id` (`Admin`) -> `200` (`data.activity`).
- `DELETE /api/v1/activities/:id` (`Admin`) -> `200` (arsipkan).
- `POST /api/v1/activities/:id/photos` (`Admin`, `multipart/form-data` field `photos`, maks 5 file JPG/PNG `<= 5 MB`) -> `201`.
- `PUT /api/v1/activities/:id/photos/:photoId` (`Admin`, `multipart/form-data` field `photo`) -> `200`.
- `DELETE /api/v1/activities/:id/photos/:photoId` (`Admin`) -> `200`.
- `GET /api/v1/activities/:id/photos/:photoId/file` (`Admin`, `Anggota` terautentikasi): Mengalirkan file gambar dengan `Content-Type` yang sesuai.

---

## 9. Penilaian & Master Kecakapan (`/api/v1/assessments`, `/api/v1/competencies`)

### Master Kecakapan Manual (Khusus `Admin` untuk tulis, `Admin`/`Anggota` untuk baca)
- `GET /api/v1/competencies/master?type=sku|skk|garuda&tier=Bantara|Laksana`
  - **Response `200`:**
```json
{
  "success": true,
  "message": "Master kecakapan berhasil dimuat.",
  "data": {
    "items": [
      {
        "id": "demo-sku-bantara",
        "type": "sku",
        "group": "Penegak",
        "tier": "Bantara",
        "category": "Contoh Data",
        "number": "1",
        "text": "Data dummy untuk pengujian. Ganti dengan persyaratan SKU resmi yang telah diverifikasi.",
        "demo": true
      }
    ]
  },
  "meta": { "requestId": "req-401", "timestamp": "2026-10-09T09:30:00.000Z" }
}
```
- `POST /api/v1/competencies/master` (`Admin`): Menambah persyaratan manual (`type`, `group`, `tier`, `category`, `number`, `text`). Menolak duplikasi nomor pada jenis/tingkat/kategori yang sama (`409`).
- `PUT /api/v1/competencies/master/:id` (`Admin`): Mengubah butir master tanpa menghapus progres anggota.
- `DELETE /api/v1/competencies/master/:id` (`Admin`): Mengarsipkan butir (`is_archived = 1`) sehingga historis progres di `member_competency_progress` tetap utuh.

### Progres Pencapaian & Penilaian Anggota
- `GET /api/v1/competencies/progress?type=sku|skk|garuda&memberId=`
  - `Admin` boleh membaca semua/per `memberId`; `Anggota` otomatis dibatasi ke `req.user.memberId` (`403` jika meminta `memberId` lain).
- `PUT /api/v1/competencies/progress` (`Admin`):
```json
{
  "memberId": 1,
  "requirementId": "demo-sku-bantara",
  "status": "Tercapai",
  "note": "Lulus uji praktik di lapangan"
}
```
  - Menyimpan status ke `member_competency_progress` dan menghitung ulang persentase jenis terkait pada `member_assessments` dalam transaksi SQL.
- `GET /api/v1/assessments` (`Admin`: semua; `Anggota`: hanya miliknya): Mengembalikan `skill`, `material`, `sku`, `skk`, `garuda`, beserta profil anggota.
- `PUT /api/v1/assessments/:memberId` (`Admin`): Memperbarui nilai `skill` dan `material` (`0..100`).

---

## 10. Pengumuman (`/api/v1/announcements`)
- `GET /api/v1/announcements` (`Admin`, `Anggota`): Mengembalikan daftar pengumuman (`Anggota` hanya melihat `publish_status = 'Terbit'`).
- `POST /api/v1/announcements` (`Admin`): `{ "title", "category", "dateLabel", "text", "publishStatus" }` -> `201`.
- `PUT /api/v1/announcements/:id` (`Admin`) -> `200`.
- `DELETE /api/v1/announcements/:id` (`Admin`) -> `200`.

---

## 11. Laporan & Rekapitulasi (`/api/v1/reports`) — Khusus `Admin`
- `GET /api/v1/reports/:type` (`type`: `anggota`, `absensi`, `kegiatan`, `penilaian`; opsional query `?from=&to=&sangga=`):
  - Mengembalikan ringkasan statistik + baris data siap render untuk pratinjau dokumen formal dan cetak browser (`window.print()`).
