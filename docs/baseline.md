# Baseline (Tahap 3)

Direkam 25 Desember 2026 dari kode asli (tag `kondisi-awal`, commit `cc64b85`), di Windows 11 dengan Node.js v24.18.0.
Ulangi dengan `node bukti/tahap-3/rekam-baseline.mjs <folder-keluaran>`.

## Kondisi sebelum

| Aspek | Nilai |
| --- | --- |
| Jumlah test | 0 (`npm test` gagal: `Missing script: "test"`) |
| Coverage | Tidak dapat diukur, tidak ada test |
| OpenAPI/Swagger | Tidak ada |
| Dokumentasi yang ada | README dan koleksi Postman |

## Cakupan rekaman

70 permintaan berurutan: 68 ke 14 endpoint dan 2 ke rute yang tidak terdaftar. Tabel lengkap ada di `bukti/tahap-3/tabel-respons.md`.

| Endpoint | Status yang teramati |
| --- | --- |
| GET /health | 200 |
| GET /books | 200, 400, 500 |
| POST /books | 201, 400, 409, 500 |
| GET /books/:id | 200, 404, 500 |
| PATCH /books/:id | 200, 400, 404, 409 |
| DELETE /books/:id | 204, 404, 409 |
| GET /members | 200, 400 |
| POST /members | 201, 400, 409 |
| GET /members/:id | 200, 404 |
| PATCH /members/:id | 200, 400, 404, 409 |
| DELETE /members/:id | 204, 404, 409 |
| GET /loans | 200 |
| POST /loans | 201, 400, 404, 409 |
| POST /loans/:id/return | 200, 404, 409 |

Status di atas hanya yang teramati, bukan semua yang mungkin. Contoh: `GET /loans` dengan `limit=0` belum direkam.

## Perilaku tak terduga

1. **Data hilang saat ditulis bersamaan.** Dalam 5 putaran 10 `POST /books` paralel, hanya 1 atau 2 buku yang tersimpan, padahal 9 sampai 10 permintaan dijawab 201.
2. **Buku stok 1 bisa "dipinjam" beberapa kali.** Dari 3 `POST /loans` paralel, 1 sampai 3 dijawab 201, tetapi hanya 1 pinjaman tersimpan.
3. **Error 500 saat ditulis bersamaan.** `rename` kadang gagal dengan `EPERM`, dan berkas `.tmp` tertinggal di `data/`. Teramati di Windows, belum diuji di sistem operasi lain.
4. **Kesalahan klien dijawab 500, bukan 4xx:** body di atas 100 kb, parameter `title` atau `order` yang ditulis dua kali, dan encoding URL yang rusak.
5. **Email yang diapit spasi ditolak 400**, padahal skemanya memanggil `trim()`.
6. **`GET /loans?status=ngawur` dijawab 200 dengan daftar kosong**, bukan 400.
7. **`GET /members?name=...` mengabaikan filter** dan mengembalikan semua anggota. README memang tidak menjanjikan filter ini.
8. **`overdueDays` baru muncul setelah buku dikembalikan.** Pinjaman aktif tidak punya field itu.

Perilaku ini didokumentasikan apa adanya. Perbaikan bug di luar lingkup karena perilaku API tidak boleh berubah.

## Berkas bukti (`bukti/tahap-3/`)

- `respons-asli.json`: respons lengkap apa adanya.
- `respons-normal.json`: sama, dengan UUID dan waktu diganti penanda. Dipakai untuk membandingkan perilaku di Tahap 8.
- `tabel-respons.md`, `paralel.txt`, `log-server.txt` (path pribadi disamarkan), `kondisi-awal.txt`.
