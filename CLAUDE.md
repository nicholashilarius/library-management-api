# CLAUDE.md — UAS Pemrograman Web (Pemanfaatan AI dalam Pemrograman Web)

Berkas ini adalah konteks proyek. Baca seluruhnya sebelum mengerjakan apa pun.

## 1. Tentang tugas

- Mata kuliah: Pemrograman Web, UAS, **tugas individu**.
- Batas pengumpulan: **2 Januari 2027**.
- Kasus yang dipilih: **Kasus 11 — Dokumentasi dan Pengujian Otomatis API yang Sudah Ada**.
- Lingkup minimum kasus ini: dokumentasi OpenAPI/Swagger dan **minimal 10 unit test**.
- Jenis pemanfaatan AI: **AI-Driven Development dan Context Engineering** (kode sumber diberikan ke AI sebagai konteks untuk menghasilkan dokumentasi dan tes, lalu **kualitas tes diperiksa**).
- Penilaian utama BUKAN kecanggihan aplikasi, melainkan **penjelasan detail proses pengembangan**: dari penentuan produk, penggunaan AI, sampai analisis hasil dan pengujian akhir.

### Ralat dosen (PENTING)

API contoh dari dosen dibatalkan. Mahasiswa harus **mencari/memilih API sendiri**.
Teks ralat resmi (tempel di sini, jangan ditebak):

```
"Baiknya dibuat sendiri, atau mencari data yang ada, bukan dari saya"
```

Jika teks ralat memuat syarat tambahan (jumlah endpoint, bahasa, API harus buatan sendiri, dll.), syarat itu menggantikan kriteria di bawah.

## 2. Luaran yang diminta

1. **Laporan akhir**: cover; judul tugas; deskripsi produk; dasar teoretis (teori produk dan jenis pemanfaatan AI); lingkungan pengembangan (perangkat keras, serta daftar dan fungsi perangkat lunak); deskripsi penggunaan AI (daftar fungsi setiap alat AI, dokumentasi proses seperti prompt); analisis hasil (pengujian produk, manfaat dan kekurangan AI); dokumentasi produk (source code dan screenshot).
2. **Video penjelasan**: maksimal 10 menit, wajah mahasiswa dan produk tampil. Dibuat sendiri oleh mahasiswa, bukan tugas AI.

## 3. Kriteria memilih API

Pilih satu API yang sudah ada (open source) dengan syarat:
- Lisensi mengizinkan modifikasi (MIT/Apache/BSD). Pertahankan lisensi dan atribusi.
- Bisa jalan lokal tanpa layanan eksternal atau kredensial berbayar (in-memory atau SQLite aman).
- Sekitar 6–12 endpoint. Jangan terlalu kecil (analisis jadi tipis) dan jangan terlalu besar.
- Awalnya **tidak punya OpenAPI dan tidak punya/hampir tidak punya test**, supaya ada kondisi "sebelum" dan "sesudah".
- Hindari framework yang membuat OpenAPI otomatis (misalnya FastAPI), karena bagian dokumentasi jadi tidak bermakna.
- Pakai bahasa/stack yang sudah siap di laptop. Utamakan Node.js + Express (Jest + Supertest).

Cara memilih: kumpulkan 3 kandidat, **evaluasi tanpa mengubah apa pun** (clone, install, jalankan, hitung endpoint, cek ada tidaknya test dan docs, ukur coverage awal bila ada), buat tabel perbandingan, lalu mahasiswa yang memutuskan. Proses ini harus tercatat (lihat bagian 5).

## 4. Tahapan kerja

1. **Pemilihan produk**: sesuai bagian 3. Simpan hasil evaluasi.
2. **Fork/salin** repo terpilih ke repo GitHub milik mahasiswa. Repo inilah yang ditautkan di laporan, bukan repo asli.
3. **Baseline (sebelum diubah)**: jalankan aplikasi, catat daftar endpoint dan perilaku aktual, jalankan test yang ada (jika ada) beserta coverage. Simpan keluaran dan screenshot. Commit kondisi awal.
4. **Analisis read-only**: AI membaca kode sumber dan menyusun temuan (endpoint, parameter, status respons, perilaku tak terduga). **Dilarang mengubah berkas** pada tahap ini.
5. **Context engineering**: siapkan berkas konteks (struktur proyek, daftar endpoint hasil analisis, konvensi penamaan, batasan). Idealnya bandingkan hasil AI **dengan** dan **tanpa** konteks itu pada satu tugas kecil, lalu catat perbedaannya.
6. **Implementasi**: tulis OpenAPI/Swagger (UI di `/api-docs` atau setara) dan unit test (minimal 10, target lebih banyak termasuk kasus batas). Perilaku API yang sudah ada **tidak boleh berubah**. Perubahan pada kode produksi dibatasi pada hal yang perlu agar bisa diuji (misalnya mengekspor `app`).
7. **Periksa kualitas tes** (bagian ini disyaratkan kasus 11): jangan hanya mengandalkan "semua lulus". Contoh cara: ubah kode secara sengaja (mutasi manual kecil) dan pastikan ada test yang gagal; baca asersi satu per satu; cek tes tidak saling bergantung. Catat temuan.
8. **Verifikasi akhir**: jalankan seluruh test dan coverage, cocokkan Swagger dengan perilaku asli (misalnya lewat "Try it out"), tampilkan `git diff` untuk bukti perilaku tidak berubah.

Commit di setiap tahap dengan pesan yang jelas, supaya riwayat Git menjadi bukti proses.

## 5. Aturan pencatatan proses AI (paling penting)

Buat dan perbarui terus `PROCESS_LOG.md` di akar proyek. Untuk setiap interaksi penting catat:
- tanggal dan tahap;
- alat dan model AI yang dipakai (nama, versi/model bila terlihat);
- prompt (utuh) dan ringkasan keluaran AI;
- keputusan mahasiswa: diterima / ditolak / diubah, **beserta alasannya**;
- kesalahan atau asumsi keliru dari AI dan cara mahasiswa menemukannya.

Aturan jujur:
- Catat apa yang benar-benar terjadi. **Jangan mengarang, merapikan, atau menambahkan proses yang tidak terjadi.**
- Jangan menyatakan test lulus atau coverage tertentu tanpa benar-benar menjalankannya dan menempelkan keluarannya.
- Keputusan penting (pilihan API, ruang lingkup, menerima/menolak saran) dibuat oleh mahasiswa. AI hanya menyarankan dan mengerjakan.
- Sarankan mahasiswa mengambil screenshot sesi Claude Code di momen penting (analisis, implementasi, hasil test).

## 6. Struktur laporan dan standar format

Bab: Pendahuluan; Deskripsi Produk (termasuk **kriteria dan alasan pemilihan API**); Dasar Teoretis; Lingkungan Pengembangan; Deskripsi Penggunaan AI; Hasil Implementasi; Pengujian dan Analisis Hasil; Kesimpulan dan Saran; Daftar Pustaka; Lampiran.

Perbaikan dari review laporan sebelumnya yang harus dihindari/dipenuhi:
- Sertakan **source code**: tautan repo milik sendiri (bukan repo asli) dan/atau cuplikan berkas utama serta diff.
- Deskripsi penggunaan AI harus rinci: tabel alat AI (nama, versi/model, fungsi, tahap), prompt, **keluaran AI yang ditampilkan**, koreksi mahasiswa.
- Tunjukkan kondisi **sebelum dan sesudah** (jumlah test, coverage, kelengkapan dokumentasi).
- Jelaskan bagaimana kualitas tes diperiksa dan temuannya.
- Analisis manfaat dan kekurangan AI memakai **contoh nyata dari proyek ini**, bukan pernyataan umum.
- Jangan menyisakan teks template/petunjuk ("Sisipkan tangkapan layar…", catatan daftar isi, dsb.).
- Daftar isi otomatis, nomor halaman, sitasi dalam teks, dan pustaka untuk AI-Driven Development, Context Engineering, dan alat yang dipakai.
- Lingkungan pengembangan lengkap: CPU/RAM/penyimpanan, versi OS, Node, npm, editor, library, dan alat AI. Hindari path pribadi di lampiran.
- Screenshot Swagger harus menampilkan semua endpoint.
- Coverage 100% pada berkas spesifikasi statis tidak bermakna. Jangan dijadikan argumen kualitas.

## 7. Cara bekerja dengan mahasiswa

- Bahasa: Indonesia.
- Sebelum mengubah berkas di luar tahap yang sedang berjalan, tanyakan dulu.
- Setelah tiap tahap, tampilkan ringkasan singkat dan bukti (keluaran perintah), lalu tunggu persetujuan sebelum lanjut.
