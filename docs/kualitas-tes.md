# Pemeriksaan Kualitas Tes (Tahap 7)

Dikerjakan 25 Desember 2026. Kode di `src/` tidak diubah. Mutasi dilakukan di salinan proyek.

## Cara memeriksa

`bukti/tahap-7/mutasi.mjs` merusak kode satu per satu, lalu menjalankan tes. Mutan "terdeteksi" bila minimal satu tes gagal. Mutannya dibuat otomatis dari struktur kode, supaya tidak hanya memilih kerusakan yang mudah tertangkap.

- **Dasar (413 mutan):** operator, angka, teks, dan kondisi diubah; pernyataan dan pemanggilan fungsi dihapus.
- **Tambahan (102 mutan):** properti objek dihapus, urutan pemeriksaan ditukar. Kelompok ini baru dibuat setelah tes diperkuat.

`server.js` dan `swagger.js` tidak dimutasi.

## Hasil

| | Sebelum diperkuat | Sesudah |
| --- | --- | --- |
| Jumlah test | 187 | 217 |
| Test yang menjalankan kode API | 119 | 149 |
| Mutan dasar terdeteksi | 377/413 (91,3%) | 410/413 (99,3%) |
| Mutan tambahan terdeteksi | Tidak diukur | 95/102, lalu 100/102 setelah 5 tes ditambah |
| Coverage baris | 98,67% | 98,67% |

**Coverage baris tidak berubah sama sekali**, padahal 33 mutan dasar yang semula lolos kini terdeteksi. Ini bukti bahwa coverage tidak menunjukkan kualitas tes.

Angka "sesudah" gabungan beberapa kali jalan. Hanya mutan yang lolos atau belum ternilai yang diulang (`ulang-dasar.txt`, `ulang-tambahan.txt`, `ulang-koma.txt`), karena menambah tes tidak bisa membuat mutan yang sudah terdeteksi menjadi lolos.

## Kelemahan tes yang ditemukan dan diperbaiki

| Kelemahan | Kerusakan yang semula lolos | Perbaikan |
| --- | --- | --- |
| Tidak ada tes mengganti ISBN atau email ke nilai baru | Semua penggantian ditolak 409 | Tes menerima ISBN dan email yang belum dipakai |
| Huruf besar pada ISBN hanya diuji satu arah | `toLowerCase()` dihapus di satu sisi | Diuji dua arah, untuk POST dan PATCH |
| Hanya `student` yang diuji saat menambah anggota | `standard` dan `premium` ditolak | Ketiga jenis diuji |
| `overdue` tidak diuji tepat pada jatuh tempo | `<` menjadi `<=` | Pinjaman yang jatuh tempo tepat saat itu |
| Pilihan `sortBy` pinjaman tidak diperiksa | Pilihan `lateFee` dan lainnya hilang | Pesan 400 diperiksa lengkap |
| Error mirip JSON rusak tidak diuji | Kesalahan server dijawab 400 | 3 kasus unit test |
| Lokasi `data/` tidak diuji, karena tes selalu mengalihkannya | Nama berkas data berubah | Unit test untuk lokasi bawaan |
| Pengurutan 0 dan null tidak diuji | Denda 0 dan null dianggap sama | 4 kasus unit test |
| Urutan pemeriksaan parameter dan `PATCH /books` tidak diuji | Dua pemeriksaan ditukar | 4 tes urutan |

## Lima mutan yang tetap lolos

| Mutan | Alasan dibiarkan |
| --- | --- |
| `schemas.js:13` `.trim()` pada email dihapus | Tidak ada efeknya, karena format email diperiksa lebih dulu. Ini memperkuat temuan T5: `trim()` itu tidak pernah berguna |
| `library-service.js:37` `input.email.toLowerCase()` dihapus | Email sudah diubah ke huruf kecil saat validasi |
| `app.js:8` `limit: '100kb'` dihapus | Sama dengan nilai bawaan Express |
| `library-service.js:77` filter `status` dan `overdue` ditukar | Hasil akhirnya sama |
| `json-repository.js:30` indentasi 2 menjadi 3 | Hanya tampilan berkas JSON, isinya sama |

## Pembacaan asersi

- Tes gagal memeriksa status, pesan, dan data yang tidak berubah.
- Satu pengaturan data yang tidak berguna dihapus dari tes `DELETE /books/:id`.
- Tes tidak saling bergantung: 217 lulus dengan 3 urutan acak.

## Keterbatasan

- Skrip mutasi tidak mencakup semua jenis kerusakan, misalnya penghapusan `await`.
- Permintaan yang bersamaan (T1 dan T2) tetap tidak dijaga tes otomatis.
- Mutan dan tes sama-sama dibuat AI. Pembacaan asersi oleh mahasiswa tetap diperlukan.
