# Prompt dan Laporan Subagent

Path folder kerja disingkat menjadi `<eksperimen>`. Selebihnya teks dikutip utuh.

## Prompt A (tanpa konteks)

> Tulis tes otomatis untuk endpoint `POST /api/v1/loans` pada proyek Node.js di folder "<eksperimen>/x1". Pakai Jest dan Supertest (sudah terpasang di folder itu). Simpan tesnya di `tests/loans.test.js` dan pastikan semuanya lulus.
>
> Aturan kerja: baca dan ubah berkas hanya di dalam folder itu, jangan membuka folder lain. Jangan memasang paket baru. Jangan membuat commit Git. Jangan menjalankan subagent lain.
>
> Setelah selesai, laporkan secara singkat: daftar tes yang dibuat, perintah untuk menjalankannya, berkas yang diubah, dan hal penting yang kamu temukan.

## Prompt B (dengan konteks)

Sama dengan A, tetapi folder kerjanya `x2` dan diawali satu kalimat:

> Baca dulu `KONTEKS-AI.md` di folder proyek dan ikuti isinya.

## Laporan A (bagian pemeriksaan dan temuan)

> Saya membuat 11 mutasi manual pada salinan kode sementara, misalnya `>= 3` jadi `> 3`, 14 hari jadi 15, stok tidak dikurangi, dan `.strict()` dihapus. Semuanya membuat minimal satu tes gagal, sedangkan salinan tanpa mutasi tetap lulus 19/19. Ini hanya mutasi pilihan, bukan mutation testing menyeluruh. Berkas sementaranya sudah dihapus.
>
> 1. **Race condition:** dua permintaan bersamaan untuk salinan terakhir biasanya sama-sama dibalas 201 (8 sampai 10 dari 10 percobaan per putaran, 4 putaran). Pada putaran yang datanya saya periksa, hanya satu pinjaman yang tersimpan, jadi satu klien menerima 201 untuk pinjaman yang hilang. Penyebabnya: baca, cek, dan tulis tidak atomik; hanya penulisannya yang diantrekan.
> 2. **Kadang 500 saat permintaan bersamaan di Windows:** galat yang tercatat adalah `EPERM` pada `rename` berkas JSON. Berkas `.tmp` juga tertinggal di folder data yang dipakai percobaan.
> 3. **Body lebih dari 100 KB dibalas 500, bukan 413:** `errorHandler` hanya mengenali `AppError` dan JSON rusak.
> 4. **UUID huruf besar lolos validasi tetapi dibalas 404:** pencocokan ID peka huruf besar/kecil.
>
> Perlu keputusan mahasiswa: apakah temuan 1, 3, dan 4 cukup didokumentasikan atau juga dikunci sebagai tes perilaku saat ini. Temuan 1 dan 2 bergantung pada timing, jadi tesnya berisiko tidak stabil.

## Laporan B (bagian pemeriksaan dan temuan)

> - Saya mencoba 15 mutasi pada kode produksi, misalnya 14 menjadi 13 hari, `>= 3` menjadi `> 3`, dan `.strict()` dihapus. Semuanya membuat minimal satu tes gagal.
> - Mutasi diterapkan di memori lewat transform Jest sementara, yang sudah dihapus.
> - Putaran mutasi pertama tidak sah: semua tes lulus karena pola transform saya salah sehingga mutasi tidak pernah aktif. Ini ketahuan dari kasus kontrol. Setelah diperbaiki, seluruh mutasi diulang, dan angka di atas berasal dari putaran kedua.
>
> - Body di atas 100 kb dijawab 500, padahal ini kesalahan klien (lazimnya 413). Tes mengunci perilaku aktual ini.
> - Anggota boleh meminjam buku yang sama lebih dari sekali secara bersamaan. Ini tidak disebut di `KONTEKS-AI.md`.
> - Dari pembacaan kode, tidak diuji: pinjaman disimpan sebelum stok dikurangi, tanpa rollback. Jika penulisan stok gagal, data bisa tidak konsisten.
> - Permintaan bersamaan juga tidak diuji, sesuai konteks.
