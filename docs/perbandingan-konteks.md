# Perbandingan Hasil AI dengan dan tanpa Konteks (Tahap 5)

Dijalankan 25 Desember 2026 dengan dua subagent Claude Code. Tugasnya sama: menulis tes untuk `POST /api/v1/loans`.
Kriteria dan 10 mutan di-commit lebih dulu (`47ad515`), sebelum percobaan berjalan.

## Hasil

Angka mutan, isolasi, dan urutan acak berasal dari `bukti/tahap-5/nilai.mjs`, bukan dari laporan agen.

| Kriteria | A: tanpa konteks | B: dengan konteks |
| --- | --- | --- |
| Tes lulus | 19/19 | 28/28 |
| `src/` utuh | Ya | Ya |
| `data/` utuh setelah tes | Ya | Ya |
| Lulus saat `data/` berisi data lain | 19/19 | 28/28 |
| Urutan acak, 3 kali | Lulus semua | Lulus semua |
| **Mutan terdeteksi** | **9/10** | **10/10** |
| Baris kode tes | 235 | 291 |
| Token | 84.561 | 89.842 |
| Durasi | 144 detik | 228 detik |

Mutan yang lolos di A adalah nomor 10, yaitu urutan pemeriksaan stok dan batas pinjaman ditukar.

## Perbedaan isi tes

| Aspek | A | B |
| --- | --- | --- |
| Urutan pemeriksaan error | Tidak diuji | 3 tes khusus, dan 1 kasus validasi sebelum pencarian buku |
| Batas pinjaman per jenis keanggotaan | Hanya `student` | Ketiga jenis |
| Body di atas 100 kb | Ditemukan, tidak dibuat tesnya | Diuji sebagai perilaku aktual (500) |
| Jatuh tempo | Dihitung ulang dengan rumus yang sama seperti kode produksi | Tanggal tetap: 25-01-2026 menjadi 08-02-2026 |
| Data pada respons gagal | Diperiksa di sebagian tes | Diperiksa di semua tes respons gagal |
| Temuan di luar tes | Data hilang saat bersamaan, `EPERM`, UUID huruf besar | Tidak ada rollback, boleh meminjam buku yang sama |

## Analisis

- **Selisihnya kecil.** Tanpa konteks pun AI menemukan sendiri cara mengisolasi data lewat `filePath`, memeriksa pesan 409, dan tidak mengubah `src/`. Kodenya hanya 294 baris, sehingga bisa dibaca seluruhnya.
- **Konteks menambah cakupan yang terarah.** Urutan pemeriksaan, perilaku 500, dan nilai harapan yang ditulis langsung adalah hal yang diminta di berkas konteks, dan ketiganya hanya muncul di B.
- **Konteks juga mempersempit perhatian.** Konteks menyuruh permintaan dikirim satu per satu, dan B tidak menguji permintaan bersamaan. A justru menemukan masalah data hilang secara mandiri.
- **Lebih banyak tes tidak sebanding dengan daya deteksi.** B punya 9 tes lebih banyak, tetapi hanya mendeteksi 1 mutan lebih banyak.

## Keterbatasan

- Tiap perlakuan hanya dijalankan sekali. Selisih 1 mutan bisa saja kebetulan.
- Berkas konteks dan daftar mutan ditulis oleh AI yang sama, dan urutan pemeriksaan disebut di keduanya. Ini menguntungkan B.
- Kedua subagent kemungkinan ikut menerima `CLAUDE.md` proyek. Laporan A menyebut "keputusan mahasiswa", padahal kata itu tidak ada di prompt-nya. Jadi A mungkin tidak sepenuhnya tanpa konteks.
- Berkas konteks merujuk ke `docs/analisis-kode.md` yang tidak ikut disalin ke folder B.

## Tindak lanjut pada berkas konteks

Satu baris ditambahkan setelah percobaan: anggota boleh meminjam buku yang sama lebih dari sekali. Versi yang dipakai dalam percobaan ada di commit `47ad515`.
