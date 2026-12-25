# Analisis Kode Sumber (Tahap 4, read-only)

Dianalisis 25 Desember 2026 pada kode tag `kondisi-awal`. Tidak ada berkas di `src/`, `data/`, atau `package.json` yang diubah.
Label bukti: **[B]** terekam di baseline (`bukti/tahap-3/`), **[C]** diuji di `bukti/tahap-4/cek-dugaan.txt`, **[P]** dari `bukti/tahap-4/jalankan-postman.txt`, **[K]** hanya dari membaca kode, belum diuji.

## 1. Alur permintaan

`app.js` (parser JSON, batas 100 kb) -> `library-routes.js` -> `library-controller.js` (validasi Zod) -> `library-service.js` (aturan bisnis) -> `json-repository.js` (berkas JSON). Error ditangani `error-handler.js`.

Semua respons berbentuk `{ success, data, error }`, kecuali 204 yang tanpa isi. Tidak ada autentikasi di rute mana pun.

## 2. Kontrak endpoint

Awalan semua path: `/api/v1`. Status 500 dibahas di bagian 4.

| Endpoint | Masukan | Sukses | Gagal |
| --- | --- | --- | --- |
| GET /health | - | 200 | - |
| GET /books | `page`, `limit`, `sortBy`, `order`, `title`, `author`, `category` | 200 | 400 |
| POST /books | body buku lengkap | 201 | 400, 409 ISBN |
| GET /books/:id | - | 200 | 404 |
| PATCH /books/:id | minimal 1 field buku | 200 | 400, 404, 409 ISBN atau stok |
| DELETE /books/:id | - | 204 | 404, 409 masih dipinjam |
| GET /members | `page`, `limit`, `sortBy`, `order` | 200 | 400 |
| POST /members | body anggota lengkap | 201 | 400, 409 email |
| GET /members/:id | - | 200 | 404 |
| PATCH /members/:id | minimal 1 field anggota | 200 | 400, 404, 409 email |
| DELETE /members/:id | - | 204 | 404, 409 masih meminjam |
| GET /loans | `page`, `limit`, `sortBy`, `order`, `status`, `overdue` | 200 | 400 |
| POST /loans | `bookId`, `memberId` | 201 | 400, 404 buku atau anggota, 409 stok atau batas |
| POST /loans/:id/return | - | 200 | 404, 409 sudah kembali |

### Aturan masukan (`src/validation/schemas.js`)

- **Buku:** `title`, `author`, `category` teks tidak kosong; `isbn` 10 sampai 17 karakter; `totalCopies` bilangan bulat minimal 1.
- **Anggota:** `name`, `phone` teks tidak kosong; `email` valid, disimpan huruf kecil; `membershipType` `standard`, `premium`, atau `student`.
- **Pinjaman:** `bookId` dan `memberId` harus UUID.
- Field yang tidak dikenal ditolak 400 (`.strict()`).

### Parameter daftar (`src/utils/pagination.js`)

- `page` minimal 1, bawaan 1. `limit` 1 sampai 100, bawaan 10. `order` `asc` atau `desc`, tidak peka huruf besar.
- `sortBy` bawaan `createdAt`. Pilihan lain:
  - buku: `title`, `author`, `category`, `isbn`, `totalCopies`, `availableCopies`
  - anggota: `name`, `email`, `membershipType`
  - pinjaman: `issuedAt`, `dueAt`, `returnedAt`, `status`, `lateFee`

## 3. Aturan bisnis

| Aturan | Lokasi | Bukti |
| --- | --- | --- |
| ISBN unik, tidak peka huruf besar | `library-service.js:16,21` | [B] duplikat persis, [K] beda huruf besar |
| Email unik | `library-service.js:37,42` | [B] |
| `totalCopies` tidak boleh di bawah jumlah dipinjam; `availableCopies` ikut dihitung ulang | `library-service.js:22-26` | [B] |
| Buku atau anggota dengan pinjaman aktif tidak bisa dihapus | `library-service.js:31,47` | [B] |
| Maksimal 3 pinjaman aktif, sama untuk semua jenis keanggotaan | `library-service.js:55` | [B], [C] premium |
| Jatuh tempo 14 hari setelah pinjam | `library-service.js:58` | [C] |
| Denda 10 per hari penuh; terlambat setengah hari dendanya 0 | `library-service.js:68-69` | [B] 2,5 hari = 20, [C] |

**Urutan pemeriksaan** menentukan error mana yang muncul:
- `POST /loans`: validasi 400, buku 404, anggota 404, stok habis 409, batas pinjaman 409.
- `PATCH`: body diperiksa lebih dulu daripada keberadaan id, jadi body salah pada id yang tidak ada menghasilkan 400 [C].

## 4. Temuan

| No | Temuan | Penyebab | Bukti |
| --- | --- | --- | --- |
| T1 | Data hilang dan stok salah saat penulisan bersamaan | `json-repository.js:37-65`: antrean hanya mengurutkan penulisan. Pembacaan sebelumnya di luar antrean, jadi permintaan lain menimpa dengan data lama | [B] |
| T2 | Kadang 500 `EPERM` dan `.tmp` tertinggal | `json-repository.js:31`: `rename` gagal saat berkas tujuan dibaca (dugaan penyebab, teramati di Windows); tidak ada pembersihan | [B] |
| T3 | Kesalahan klien dijawab 500: body terlalu besar, charset tidak didukung, encoding URL rusak | `error-handler.js:10` hanya mengenal `AppError` dan JSON rusak; status 4xx dari Express diabaikan | [B], [C] |
| T4 | `title` atau `order` yang ditulis dua kali dijawab 500 | Nilainya menjadi array: `library-service.js:6`, `pagination.js:7` | [B] |
| T5 | Email yang diapit spasi ditolak | `schemas.js:13`: format email diperiksa sebelum `trim()` | [B] |
| T6 | ISBN yang sama dengan dan tanpa tanda hubung dianggap berbeda; `abcdefghij` diterima | `schemas.js:6` hanya memeriksa panjang | [C] |
| T7 | UUID huruf besar lolos validasi lalu dijawab 404 | Pencocokan id peka huruf besar: `json-repository.js:45` | [C] |
| T8 | `status` tidak dikenal menghasilkan daftar kosong; `overdue=TRUE` diabaikan | `library-service.js:77-78` tidak memvalidasi | [B], [C] |
| T9 | `limit=0x10` diterima | `pagination.js:4-5` memakai `Number()` | [C] |
| T10 | Pinjaman dan stok ditulis ke dua berkas tanpa transaksi. Jika penulisan kedua gagal, datanya tidak cocok | `library-service.js:59-60,71-72` | [K] |
| T11 | Pinjaman yang selesai tetap menyimpan id buku atau anggota yang sudah dihapus | `library-service.js:29-33,45-49` | [B] penghapusan berhasil, [K] rujukannya |
| T12 | `overdueDays` baru ada setelah pengembalian | `library-service.js:59,71` | [B] |

## 5. Dokumentasi bawaan dibanding kode

- Tabel endpoint di README cocok dengan ke-14 rute.
- README tidak menyebut nilai `sortBy` yang sah dan tidak memuat status gagal per endpoint.
- README menyuruh `dueAt` diubah lebih dari 14 hari ke belakang untuk menguji denda. Mundur 2,5 hari sudah cukup [B].
- Koleksi Postman berisi 30 permintaan tanpa satu pun `pm.test`, jadi tidak memeriksa hasil. Dijalankan berurutan, 10 status tidak sesuai namanya, karena buku dan anggota terhapus sebelum bagian Loans [P].
- README menyebut ada permintaan "no available copy" di koleksi itu, tetapi tidak ada yang bernama demikian. Permintaan "Fourth active loan" memakai buku berstok 3, sehingga menurut urutan pemeriksaan yang muncul adalah error stok, bukan batas pinjaman [K].

## 6. Dampak untuk Tahap 5 dan 6

- `app` sudah diekspor dan `filePath` pada repository bisa diganti dari luar [C]. Tes bisa memakai folder sementara **tanpa mengubah kode produksi**. Satu-satunya perubahan yang diperkirakan perlu di `src/` adalah memasang Swagger UI.
- Untuk menguji batas 3 pinjaman, stok harus lebih dari 3. Kalau tidak, yang teruji adalah aturan stok meskipun statusnya sama-sama 409. Tes harus memeriksa pesan, bukan hanya status.
- Pesan "JSON rusak" berasal dari Node.js dan bisa berubah antarversi, jadi jangan diperiksa kata per kata.
- OpenAPI perlu mencantumkan T3 dan T4 sebagai perilaku aktual, bukan mengklaim 413 atau 400.
