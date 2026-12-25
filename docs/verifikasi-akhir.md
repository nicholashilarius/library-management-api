# Verifikasi Akhir (Tahap 8)

Dikerjakan 25 Desember 2026 pada commit `2ea37f4`. Repo di-clone ke folder kosong, lalu dependensinya dipasang dari nol dengan `npm ci`. Semua pemeriksaan di bawah dijalankan pada clone itu.

## Hasil

| Pemeriksaan | Hasil | Bukti di `bukti/tahap-8/` |
| --- | --- | --- |
| Seluruh test | 217 lulus, 0 gagal | `tes-dan-coverage.txt` |
| Coverage | 98,67% baris, 99,44% cabang | `tes-dan-coverage.txt` |
| Perilaku API dibanding kode asli | 70 dari 70 respons identik | `bandingkan-baseline.txt` |
| "Try it out" di Swagger UI | 14 dari 14 endpoint dicoba, 18 permintaan | `swagger-try-it-out.json` |
| Kecocokan respons Swagger dengan skema dokumen | 18 dari 18 cocok | `cocokkan-swagger.txt` |
| Swagger UI menampilkan semua endpoint | 14 endpoint | `swagger-14-endpoint.png` |
| Perubahan kode asli di `src/` | 2 baris ditambah, 0 dihapus | `git-diff.txt` |

`server.js` tercatat 0% karena hanya membuka port dan tidak diimpor dari tes. Berkas itu tetap dipakai saat menjalankan server untuk uji Swagger.

## Sebelum dan sesudah

| Aspek | `kondisi-awal` | Akhir |
| --- | --- | --- |
| Jumlah test | 0 | 217 |
| Coverage baris | Tidak dapat diukur | 98,67% |
| Mutan dasar terdeteksi (Tahap 7) | Tidak dapat diukur | 410 dari 413 |
| OpenAPI | Tidak ada | 14 endpoint di `/api-docs` |

Dari 217 test, 68 hanya mencocokkan dokumen dengan rekaman dan tidak memanggil API. Jadi 149 test menjalankan kode proyek.

## Cara uji Swagger

Tombol "Try it out" dan "Execute" ditekan oleh skrip di browser, bukan dengan tangan. Alurnya: tambah buku dan anggota, pinjam, kembalikan, lalu hapus. Empat permintaan sengaja dibuat gagal: menghapus buku yang dipinjam (409), mengembalikan dua kali (409), mengubah dengan body kosong (400), dan melihat buku yang sudah dihapus (404).

Pemeriksa kecocokan diuji dengan merusak satu respons, dan kerusakan itu terdeteksi.

## Batas verifikasi

- "Perilaku tidak berubah" berarti 70 permintaan yang direkam di Tahap 3 dijawab sama. Satu perbedaan yang disengaja: `/api-docs` dulu dijawab 404, sekarang menampilkan Swagger UI.
- 12 temuan di `docs/analisis-kode.md` (T1 sampai T12) tidak diperbaiki, karena perilaku API tidak boleh berubah. Yang terberat: permintaan tulis yang bersamaan bisa menghilangkan data.
- `npm audit`: 1 kerentanan tinggi dan 18 sedang, sama seperti di Tahap 6.
- Verifikasi hanya dijalankan di satu laptop (Windows 11, Node.js 24).
