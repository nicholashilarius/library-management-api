# Konteks Proyek untuk AI

Baca berkas ini sebelum menulis dokumentasi atau tes. Rincian dan bukti ada di `docs/analisis-kode.md`.

## Proyek

REST API perpustakaan: Express 5, Zod 4, ES modules (`"type": "module"`), Node.js 20 ke atas, data di berkas JSON. Awalan path `/api/v1`.

- `src/app.js` mengekspor `app` tanpa membuka port. `src/server.js` membuka port, jangan diimpor dari tes.
- `src/routes/` -> `src/controllers/` (validasi) -> `src/services/library-service.js` (aturan bisnis) -> `src/data/` (berkas JSON).

## Batasan

1. Perilaku API tidak boleh berubah. Jangan mengubah berkas di `src/`, kecuali untuk memasang Swagger UI.
2. Jangan memperbaiki bug yang ditemukan. Dokumentasikan perilaku aktualnya.
3. Tes tidak boleh membaca atau menulis folder `data/`.

## Endpoint

| Endpoint | Sukses | Gagal |
| --- | --- | --- |
| GET /health | 200 | - |
| GET /books, GET /members, GET /loans | 200 | 400 parameter salah |
| POST /books, POST /members | 201 | 400, 409 duplikat |
| GET /books/:id, GET /members/:id | 200 | 404 |
| PATCH /books/:id, PATCH /members/:id | 200 | 400, 404, 409 |
| DELETE /books/:id, DELETE /members/:id | 204 tanpa isi | 404, 409 ada pinjaman aktif |
| POST /loans | 201 | 400, 404, 409 |
| POST /loans/:id/return | 200 | 404, 409 sudah kembali |

Bentuk respons: `{ success, data, error }`. Saat gagal: `data` null dan `error` berisi `{ message, details }`. Daftar memakai `data.items` dan `data.pagination`.

## Aturan bisnis dan jebakan

- Urutan pemeriksaan `POST /loans`: validasi 400, buku 404, anggota 404, stok habis 409, batas pinjaman 409.
- Stok habis dan batas 3 pinjaman sama-sama 409. Bedakan lewat `error.message`. Untuk menguji batas pinjaman, stok harus lebih dari 3.
- Hanya pinjaman berstatus `active` yang dihitung ke batas 3. Batas ini sama untuk semua `membershipType`.
- Anggota boleh meminjam buku yang sama lebih dari sekali selama stok ada.
- Meminjam mengurangi `availableCopies` 1, mengembalikan menambah 1. Jatuh tempo 14 hari setelah `issuedAt`.
- Denda 10 per hari penuh. `overdueDays` baru ada setelah pengembalian.
- Field yang tidak dikenal di body ditolak 400.
- Beberapa kesalahan klien dijawab 500 (body di atas 100 kb, `title` atau `order` ganda). Itu perilaku aktual.
- Permintaan tulis yang bersamaan bisa saling menimpa. Di tes, kirim permintaan satu per satu.

## Konvensi tes

- Jest dan Supertest, berkas di `tests/<sumber-daya>.test.js`, nama tes dalam bahasa Indonesia.
- Impor `describe`, `test`, `expect` dari `@jest/globals`. Jalankan Jest dengan `node --experimental-vm-modules`.
- Isolasi data: `booksRepository`, `membersRepository`, dan `loansRepository` dari `src/data/repositories.js` punya properti `filePath`. Arahkan ke folder sementara baru sebelum setiap tes, lalu hapus foldernya.
- Tiap tes menyiapkan datanya sendiri dan tidak bergantung pada tes lain.
- Untuk respons gagal, periksa status **dan** `error.message`, lalu pastikan data tidak berubah. Pesan JSON rusak berasal dari Node.js, jangan diperiksa kata per kata.
- Nilai yang diharapkan ditulis langsung, bukan dihitung ulang dengan rumus dari kode produksi.
