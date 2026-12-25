# Implementasi (Tahap 6)

Dikerjakan 25 Desember 2026.

Angka di berkas ini adalah keadaan akhir Tahap 6. Angka terakhir ada di `docs/verifikasi-akhir.md`.

## Sebelum dan sesudah

| Aspek | Sebelum (`kondisi-awal`) | Sesudah |
| --- | --- | --- |
| Jumlah test | 0 | 187, semua lulus |
| Coverage | Tidak dapat diukur | 98,67% baris, 98,87% cabang |
| OpenAPI | Tidak ada | 14 dari 14 endpoint, di `/api-docs` |
| Respons API | 70 rekaman baseline | 70 rekaman identik |

## Susunan 187 test

| Kelompok | Jumlah | Yang diuji |
| --- | --- | --- |
| Unit | 19 | `paginateAndSort`, `JsonRepository`, `errorHandler`, dipanggil langsung |
| Endpoint | 96 | Buku 42, anggota 19, peminjaman 35, lewat HTTP dengan Supertest |
| Rute lain | 3 | `/health`, rute tidak terdaftar, `/api-docs` |
| Kelengkapan dokumen | 1 | Endpoint di OpenAPI sama dengan yang terdaftar di kode |
| Kecocokan dokumen | 68 | Respons rekaman baseline dicocokkan dengan skema OpenAPI |

68 test kecocokan dokumen membaca rekaman Tahap 3 dan **tidak memanggil API**. Test itu menjaga dokumennya, bukan perilaku API. Untuk menilai pengujian API, angka yang relevan adalah 119.

## Perubahan pada kode produksi

- `src/app.js`: 2 baris, untuk mengimpor dan memasang Swagger UI.
- `src/openapi/`: berkas baru.
- Berkas lain di `src/` tidak berubah.

Satu perilaku memang bertambah: `/api-docs` sebelumnya dijawab 404.

## Catatan tentang coverage

- `src/server.js` 0%, karena berkas itu membuka port dan tidak diimpor dari tes.
- Spesifikasi `openapi.yaml` tidak dihitung dalam coverage.
- Coverage hanya menunjukkan baris yang dijalankan. Daya deteksi tes diperiksa di Tahap 7.

## Pemeriksaan yang sudah dilakukan

- Urutan acak dengan 3 seed: 187 lulus semuanya.
- Dokumen OpenAPI sengaja dirusak dengan 4 cara di salinan proyek, dan tiap kerusakan membuat minimal 1 test gagal (`bukti/tahap-6/uji-rusak-dokumen.txt`).
- Swagger UI dibuka di browser: 14 endpoint tampil, dan "Try it out" pada `GET /books` menjawab 200.

## Yang belum diuji otomatis

- Permintaan tulis yang bersamaan. Hasilnya berubah-ubah, jadi tesnya tidak akan stabil. Buktinya ada di `bukti/tahap-3/paralel.txt`.
- Charset yang tidak didukung dan encoding URL yang rusak. Keduanya baru direkam di Tahap 3 dan 4.

## Dependensi

- Produksi: `swagger-ui-express`, `yaml`.
- Pengembangan: `jest`, `supertest`, `ajv`, `ajv-formats`, `@apidevtools/swagger-parser`.
- Pemasangan ini ikut menaikkan `qs` dari 6.16.1 ke 6.17.2. Paket awal lainnya tidak berubah versi.
- `npm audit`: 1 kerentanan tinggi pada `body-parser`, sudah ada sejak awal. Ada 18 kerentanan sedang yang datang dari alat pengembangan dan tidak ikut terpasang dengan `npm install --omit=dev`.
