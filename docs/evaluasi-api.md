# Evaluasi Kandidat API (Tahap 1)

Tanggal evaluasi: 25 Desember 2026. Ketiga repo di-clone ke folder sementara dan dijalankan tanpa mengubah kode sumbernya.
Keluaran asli ada di `bukti/tahap-1/`.

## Perbandingan

| Kriteria | library-management-api | booking-api | Badminton-Booking-API |
| --- | --- | --- | --- |
| Repo | github.com/Zenon-42/library-management-api | github.com/julianaastudillo08/booking-api | github.com/olekacak/Badminton-Booking-API |
| Commit yang dievaluasi | cc64b85 (18-10-2026) | d291c36 (26-09-2026) | 25ea5e8 (06-05-2025) |
| Lisensi (berkas LICENSE) | MIT | MIT | MIT |
| Domain | Perpustakaan: buku, anggota, peminjaman | Reservasi ruang/meja | Reservasi lapangan |
| Stack | Express 5, Zod 4, ES modules | Express 4, Zod 3, ES modules | Express 5, CommonJS |
| Penyimpanan | Berkas JSON | SQLite bawaan Node (`node:sqlite`) | SQLite (paket `sqlite3`) |
| Jumlah endpoint | 14 (13 + health) | 14 (13 + health) | 13 |
| Baris kode di `src/` | 294 | 384 | 655 |
| Jalan tanpa diubah | Ya | Ya, setelah `npm run init-db` | **Tidak**: server menyala, database gagal dibuka |
| Test yang ada | 0 | 0 | 0 |
| Coverage awal | Tidak dapat diukur, tidak ada test | Tidak dapat diukur, tidak ada test | Tidak dapat diukur, tidak ada test |
| OpenAPI/Swagger | Tidak ada | Tidak ada | Tidak ada |
| Dokumentasi lain | README lengkap dan koleksi Postman | README singkat | README tanpa daftar endpoint |
| `app` bisa diimpor test | Ya, `app.js` terpisah dari `server.js` | Tidak, `app` dan `listen` satu berkas | Tidak, `app` dan `listen` satu berkas |
| Perubahan kode agar bisa diuji | Kecil: lokasi data ditulis tetap di kode | Sedang: pisahkan `app`, atur lokasi database | Besar: path database absolut milik pembuatnya |

Jumlah endpoint ketiganya sedikit di atas kisaran "sekitar 6-12" pada kriteria awal.

## Perilaku tak terduga yang sudah dibuktikan

**library-management-api**
- 10 `POST /books` yang dikirim bersamaan semuanya dijawab 201, tetapi hanya 1 buku yang tersimpan.
- Email dengan spasi di awal/akhir ditolak 400, padahal skemanya memanggil `trim()`.

**booking-api**
- Menghapus resource yang punya booking menghasilkan 500 (`FOREIGN KEY constraint failed`).
- Slot dengan jam `99:99` sampai `08:00` diterima (201).
- Booking dengan tanggal `bukan-tanggal` diterima (201).

**Badminton-Booking-API**
- Database gagal dibuka (`SQLITE_CANTOPEN`), lalu permintaan GET menggantung tanpa respons sampai batas waktu 4 detik.

## Kandidat yang gugur saat penyaringan

- `mohit-gautam7/cinema-booking-api`, `abdelrahman-ahmed-eg/expense-tracker-api`, dan `Neos21/example-node-js-rest-api-sqlite-db`: sudah punya test.
- `mguilhermegomes/api-rest-faculdade-sqlite`: sudah punya Swagger.
- `gautam84/book-store-crud`: membutuhkan MongoDB.
- `Plug-org/plug-notes-api`: hanya 6 endpoint pada satu entitas, analisisnya akan tipis.

## Saran AI

`library-management-api`, karena `app` sudah terpisah sehingga perubahan kode produksi paling kecil, dan aturan bisnisnya (stok, batas 3 pinjaman, denda) memberi banyak kasus batas. Kekurangannya: README sudah lengkap, jadi selisih "sebelum dan sesudah" pada dokumentasi lebih kecil daripada booking-api.

## Keputusan mahasiswa

`library-management-api`, diputuskan 25 Desember 2026. Alasan mahasiswa (kutipan): "perubahan kodenya paling kecil".
