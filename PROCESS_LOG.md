# Log Proses Penggunaan AI

## 25 Desember 2026 - Tahap 1: Pemilihan produk

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> baca Claude.md difolder tersebut dan bantu saya mengerjakan tugasnya sampai selesai

**Yang dikerjakan AI:**
1. Membaca `CLAUDE.md` dan memeriksa versi perangkat lunak di laptop.
2. Mencari repo lewat API pencarian GitHub dan pencarian web. Sebagian pencarian gagal karena batas permintaan GitHub (HTTP 403).
3. Memeriksa daftar berkas repo yang menjanjikan, lalu memilih 3 finalis.
4. Clone, instal dependensi, membaca kode, dan menjalankan ketiganya tanpa mengubah kode sumber.
5. Menulis `docs/evaluasi-api.md`.

**Ringkasan keluaran AI:** tabel perbandingan 3 kandidat, daftar perilaku tak terduga, dan saran memilih `library-management-api`.

**Kesalahan atau asumsi keliru dari AI:**
- Skrip uji pertama tidak memakai batas waktu. Permintaan ke Badminton-Booking-API menggantung dan perintah melewati batas 100 detik. AI menghentikan prosesnya, menambahkan batas 4 detik, lalu mengulang uji dari data bersih. Ditemukan oleh AI dari daftar proses dan port yang masih terbuka.
- AI menyatakan sudah membaca kode ketiga kandidat, padahal keluaran untuk Badminton-Booking-API terpotong. AI mengoreksinya sendiri dan membaca sisanya.

**Keputusan mahasiswa:** saran AI diterima, `library-management-api` dipilih. Alasan (kutipan): "perubahan kodenya paling kecil".

### Lingkungan yang terdeteksi

| Komponen | Nilai |
| --- | --- |
| CPU | Intel Core i5-12450HX generasi ke-12, 8 core / 12 thread |
| RAM | 11,7 GB terbaca sistem |
| Penyimpanan | SSD 477 GB |
| Sistem operasi | Windows 11 Home Single Language, build 26300 |
| Node.js / npm | v24.18.0 / 11.16.0 |
| Git | 2.55.0.windows.3 |
| Editor | Visual Studio Code 1.151.1 |

## 25 Desember 2026 - Tahap 2: Menyalin repo

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> library-management-api
> Saya lanjut ke Tahap 2 dengan API perpustakaan; perubahan kodenya paling kecil

**Yang dikerjakan AI:**
1. Menjadikan folder proyek repo Git dan mengambil riwayat asli (2 commit) dari repo sumber.
2. Memberi tag `kondisi-awal` pada commit `cc64b85`, sebagai pembanding `git diff` di tahap akhir.
3. Menamai repo asli `upstream` dan mematikan push ke sana.
4. Menginstal dependensi dengan `npm ci --ignore-scripts` (66 paket), lalu menjalankan server. `GET /health`, `/books`, `/members`, dan `/loans` menjawab 200.
5. Menambahkan catatan atribusi di `README.md`. Kode di `src/` tidak diubah.

**Temuan:** `npm audit` melaporkan 1 kerentanan tingkat tinggi pada `body-parser` (GHSA-27r3-jxmh-p828). Belum diperbaiki agar kondisi awal tetap utuh.

**Prompt lanjutan mahasiswa:**

> Pakai email noreply
> Anda kirim nama dan alamat noreply, lalu saya commit tanpa push

Pesan berikutnya hanya berisi alamat noreply GitHub (tidak disalin ke log ini).

**Keputusan mahasiswa:** commit memakai alamat noreply GitHub dan tidak di-push. Nama lengkap tidak disebutkan, jadi AI memakai username GitHub dari alamat itu sebagai nama penulis commit. Repo GitHub tujuan belum ditentukan.

## 25 Desember 2026 - Tahap 3: Baseline

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Kerjakan langkah 3, lalu berhenti: Baseline: jalankan 14 endpoint, simpan respons asli, commit lokal

**Yang dikerjakan AI:**
1. Menulis `bukti/tahap-3/rekam-baseline.mjs`, yang menjalankan server asli dan merekam 70 permintaan berurutan serta 5 putaran uji paralel.
2. Menjalankannya 3 kali. Respons berurutan yang sudah dinormalkan (UUID dan waktu diganti penanda) identik di ketiganya.
3. Menulis `docs/baseline.md`. `src/`, `data/`, dan `package.json` tidak berubah dari tag `kondisi-awal`.

**Ringkasan keluaran AI:** 0 test, tidak ada OpenAPI, dan 8 perilaku tak terduga. Yang terberat adalah data hilang saat penulisan bersamaan.

**Kesalahan atau asumsi keliru dari AI:**
- Versi pertama skrip membocorkan path pribadi di `log-server.txt`. Ditemukan lewat pencarian teks sebelum commit, lalu diperbaiki.
- Versi pertama skrip meninggalkan 4 berkas `.tmp` di `data/`. Git tidak menampilkannya karena masuk `.gitignore`. Isinya diperiksa (data uji), lalu dihapus, dan skrip kini membersihkannya sendiri.
- Di Tahap 1, uji paralel hanya dijalankan sekali dan disimpulkan "hanya 1 buku tersimpan". Setelah diulang, hasilnya 1 atau 2 buku dan kadang muncul 500.

**Keputusan mahasiswa:** meminta Tahap 3 dikerjakan lalu berhenti. Hasil baseline belum ditinjau.

## 25 Desember 2026 - Tahap 4: Analisis read-only

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Kerjakan langkah 4, lalu berhenti: Analisis read-only: susun temuan dari kode sumber tanpa mengubah berkas kode

**Yang dikerjakan AI:**
1. Membaca kode di `src/` dan menyusun dugaan.
2. Menguji dugaan di salinan terpisah, lalu mengulangnya dari `bukti/tahap-4/cek-dugaan.mjs` dengan data di folder sementara.
3. Menjalankan 30 permintaan koleksi Postman secara berurutan dengan skrip.
4. Menulis `docs/analisis-kode.md`. `src/`, `data/`, dan `package.json` tidak berubah.

**Ringkasan keluaran AI:** kontrak 14 endpoint, aturan bisnis beserta nomor baris, 12 temuan, dan ketidakcocokan README serta Postman dengan kode.

**Kesalahan atau asumsi keliru dari AI:**
- Di Tahap 1, AI menilai lokasi data yang ditulis tetap di kode perlu diubah agar API bisa diuji. Ternyata `filePath` bisa diganti dari tes, jadi perubahan itu tidak perlu.
- Pernyataan yang belum diuji diberi label [K] di dokumen analisis.

**Keputusan mahasiswa:** meminta Tahap 4 dikerjakan lalu berhenti. Hasil analisis belum ditinjau.

## 25 Desember 2026 - Tahap 5: Context engineering

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6, dan dua subagent jenis general-purpose tanpa penggantian model.

**Prompt mahasiswa (utuh):**

> Kerjakan langkah 5, lalu berhenti: Context engineering: siapkan berkas konteks, bandingkan hasil dengan dan tanpa konteks

**Yang dikerjakan AI:**
1. Menulis `docs/konteks-ai.md` dan kriteria penilaian dengan 10 mutan, lalu meng-commit keduanya sebelum percobaan.
2. Memberi tugas yang sama kepada dua subagent di dua salinan proyek. Prompt dan kutipan laporannya ada di `bukti/tahap-5/prompt-dan-laporan.md`.
3. Menilai kedua hasil dengan `bukti/tahap-5/nilai.mjs`, bukan dari laporan subagent.

**Ringkasan keluaran AI:** tanpa konteks 19 tes dan 9/10 mutan terdeteksi, dengan konteks 28 tes dan 10/10. Selisihnya kecil dan percobaan hanya dijalankan sekali. Rinciannya di `docs/perbandingan-konteks.md`.

**Kesalahan atau asumsi keliru dari AI:**
- Satu perintah AI ditolak pemeriksaan izin karena berisi baris `cp` yang tidak perlu. Perintahnya disederhanakan.
- Subagent B melaporkan putaran mutasi pertamanya tidak sah karena mutasinya tidak pernah aktif. Ini diketahui dari kasus kontrol, lalu diulang.
- Rancangan percobaan AI tidak sepenuhnya memisahkan konteks: `CLAUDE.md` kemungkinan ikut terbaca oleh kedua subagent.

**Keputusan mahasiswa:** meminta Tahap 5 dikerjakan lalu berhenti. Hasil perbandingan belum ditinjau.

## 25 Desember 2026 - Tahap 6: Implementasi

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Kerjakan langkah 6, lalu berhenti: Implementasi: OpenAPI 14 endpoint di ／api-docs dan unit test, perilaku API tetap

**Yang dikerjakan AI:**
1. Menulis `src/openapi/openapi.yaml` dari hasil analisis Tahap 4, dan memasang Swagger UI dengan 2 baris di `src/app.js`.
2. Menulis 187 test. Tes `POST /loans` dikembangkan dari hasil percobaan B di Tahap 5.
3. Merekam ulang 70 respons API. Hasilnya identik dengan baseline Tahap 3.
4. Memeriksa tes dokumen dengan sengaja merusak OpenAPI, dan membuka Swagger UI di browser.

**Ringkasan keluaran AI:** 187 test lulus, coverage 98,67% baris, dan 14 endpoint terdokumentasi. Rinciannya di `docs/implementasi.md`, keluaran aslinya di `bukti/tahap-6/`.

**Kesalahan atau hal yang perlu diwaspadai:**
- Semua tes lulus pada percobaan pertama. Itu belum membuktikan tesnya berguna, jadi pemeriksaan mutasi tetap diperlukan di Tahap 7.
- Angka 187 mudah disalahartikan: 68 di antaranya mencocokkan dokumen dengan rekaman, bukan memanggil API.
- Pemasangan paket ikut menaikkan versi `qs`. Ditemukan dengan membandingkan `package-lock.json` sebelum dan sesudah.

**Keputusan mahasiswa:** menyetujui rencana Tahap 6 dan meminta berhenti setelahnya. Hasil implementasi belum ditinjau.

## 25 Desember 2026 - Tahap 7: Pemeriksaan kualitas tes

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Kerjakan langkah 7, lalu berhenti: Periksa kualitas tes: mutasi kode di salinan, perbaiki tes yang lemah, commit lokal

**Yang dikerjakan AI:**
1. Menulis skrip mutasi otomatis dan mengukur 187 tes dari Tahap 6: 36 dari 413 mutan lolos.
2. Menelaah mutan yang lolos, lalu menambah 30 tes. Kode di `src/` tidak diubah.
3. Mengukur ulang: 410/413 mutan dasar dan 100/102 mutan tambahan terdeteksi. Lima sisanya dijelaskan di `docs/kualitas-tes.md`.
4. Membatasi Jest ke 2 pekerja di `package.json`, karena memori laptop habis saat banyak proses berjalan.

**Kesalahan atau asumsi keliru dari AI:**
- Tes buatan AI di Tahap 6 lulus semua dan coverage-nya 98,67%, tetapi tidak akan tahu bila semua penggantian ISBN atau email ditolak. Ditemukan lewat mutasi.
- Skrip mutasi pertama menjalankan 6 proses sekaligus, sehingga Jest kehabisan memori dan berhenti paksa. Diturunkan menjadi 3, dan proses yang berhenti diulang.
- Empat mutan sempat tercatat lolos padahal belum ternilai. Setelah diulang, keempatnya terdeteksi.
- Enam mutan tambahan ternyata salah sintaks, sehingga "terdeteksi" tanpa alasan yang sah. Ditemukan dari catatan "berkas gagal dimuat", diperbaiki, lalu dinilai ulang.
- Satu pemeriksaan urutan acak hanya menjalankan 166 tes, tetapi barisnya tetap berbunyi "166 passed". Ditemukan karena jumlahnya tidak 217.

**Keputusan mahasiswa:** meminta Tahap 7 dikerjakan lalu berhenti. Hasilnya belum ditinjau.

## 25 Desember 2026 - Tahap 8: Verifikasi akhir

**Alat dan model:** Claude Code (aplikasi desktop, tab Code) dengan browser bawaannya, model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Kerjakan langkah 8, lalu berhenti: Verifikasi akhir: semua tes dan coverage, cocokkan Swagger, simpan git diff, commit lokal

**Yang dikerjakan AI:**
1. Meng-clone repo ke folder kosong, memasang dependensi dari nol, lalu menjalankan semua tes: 217 lulus, coverage baris 98,67%.
2. Membandingkan respons dengan rekaman kode asli: 70 dari 70 identik.
3. Mencoba 14 endpoint lewat "Try it out" di Swagger UI (18 permintaan) dan mencocokkannya dengan skema dokumen: semua cocok.
4. Menyimpan `git diff` dan screenshot Swagger UI. Kode asli hanya bertambah 2 baris di `src/app.js`.

**Kesalahan atau asumsi keliru dari AI:**
- Skrip uji Swagger gagal dua kali sebelum berhasil. Pertama, tulisan tombol "Download" ikut terbaca sebagai isi respons. Kedua, id yang diisi tidak terpakai, sehingga permintaan memakai id contoh dari dokumen dan dijawab 404. Ini terlihat dari URL yang terekam. Skrip lalu diberi jeda serta pemeriksaan id dan status, dan data uji dikosongkan sebelum diulang.
- Kedua kegagalan itu berasal dari skrip uji, bukan dari API atau dokumennya.

**Keputusan mahasiswa:** meminta Tahap 8 dikerjakan lalu berhenti. Hasilnya belum ditinjau.

## 25 Desember 2026 - Penyusunan draf laporan

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Susun draf laporan
> Saya tulis semua bab di Word; bagian yang menunggu data Anda didaftar terpisah

**Yang dikerjakan AI:**
1. Menulis semua bab, daftar pustaka, dan lampiran dari log proses dan berkas bukti.
2. Mencari 17 rujukan. Data terbit makalah dicocokkan lewat pencarian web, dan isi artikel Anthropic, blog AWS, serta spesifikasi OpenAPI dibuka langsung.
3. Membuat dua diagram dan mengambil dua screenshot Swagger UI dari salinan proyek.
4. Memeriksa tampilan setiap halaman dan mendaftar data yang masih ditunggu.

**Kesalahan atau hal yang perlu diwaspadai:**
- Draf pertama memuat kalimat yang melebihi bukti, misalnya "ketelitian AI" sebagai manfaat dan "kehabisan memori" sebagai penyebab pasti. Keduanya diubah.
- Makalah dirujuk dari abstrak dan data terbitnya, tidak dibaca seluruhnya.

**Keputusan mahasiswa:** meminta semua bab ditulis dalam format Word. Isi draf belum ditinjau.

## 26-27 Desember 2026 - Tinjauan mahasiswa dan perbaikan body-parser

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt dan jawaban mahasiswa yang membentuk tinjauan (utuh):**

> Pandu tinjauan saya / Saya ajukan pertanyaan per tahap, Anda menjawab, lalu jawabannya masuk Tabel 8

> Data hilang (pilihan atas pertanyaan masalah mana yang paling mengganggu)

> disistem terlihat bukunya berhasil disimpan, pas dicari ga ada datanya hilang. ada masalahkan?

> Saya kurang yakin (mengganti jawaban sebelumnya, "Cukup", tentang 70 rekaman)

> kamu yang buat aja lah, bisa?

> 1. A masih kurang lengkap 2. setuju 3. membantu 4. percaya 5. harusnya diperbaiki

> Perbarui body-parser / Saya naikkan satu paket itu, lalu ulangi 217 tes dan 70 perbandingan

> Mudah dipahami (jawaban untuk Tahap 6, dengan alasan yang dipilih dari daftar AI: "A. Endpoint dikelompokkan: Sistem, Buku, Anggota, Peminjaman")

**Yang dikerjakan AI:**
1. Menjelaskan temuan Tahap 3 dan menjalankan ulang masalah data hilang di salinan proyek: 10 buku dikirim bersamaan dan semua dijawab 201, tetapi hanya 1 tersimpan, pada 5 dari 5 putaran.
2. Menolak mengarang pendapat mahasiswa, lalu memberi pilihan jawaban singkat per tahap. Lima jawaban bernomor dipasangkan AI ke Tahap 3, 4, 5, 7, dan 8 berdasarkan pilihannya. Tahap 6 dijawab terpisah. Kalimatnya disusun AI.
3. Menaikkan `body-parser` dari 2.3.0 ke 2.4.0. Setelah itu 217 tes lulus dan 70 respons identik.

**Kesalahan atau kendala:**
- AI membiarkan kerentanan tinggi itu sampai verifikasi akhir. Mahasiswa yang menilai seharusnya diperbaiki.
- Percobaan uji pertama gagal karena memori komputer habis saat `npm ci`. Uji diulang dalam satu proses dengan salinan `node_modules`.

**Keputusan mahasiswa:** data hilang adalah masalah yang paling mengganggu; 70 rekaman masih kurang lengkap; setuju 12 temuan hanya dicatat; konteks membantu; dokumentasi mudah dipahami karena endpoint dikelompokkan; percaya pada tes setelah diperkuat; kerentanan tinggi harus diperbaiki.

## 27 Desember 2026 - Pengunggahan ke GitHub

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> Ya, unggah semuanya / Saya unggah setelah Anda mengirim tautan repo kosong; laporan Word tidak ikut

**Yang dikerjakan AI:** memeriksa riwayat commit pengerjaan untuk email pribadi, NIM, nama folder laptop, dan token (tidak ditemukan), lalu menyiapkan pengunggahan ke https://github.com/nicholashilarius/library-management-api, repo kosong yang dibuat mahasiswa.

**Keputusan mahasiswa:** menyetujui semua commit diunggah, termasuk `CLAUDE.md` dan log ini. Laporan Word tidak diunggah.

## 27 Desember 2026 - Alasan tinjauan Tahap 4, 5, dan 7

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Jawaban mahasiswa (utuh), dipilih dari tiga pilihan yang diberikan AI untuk setiap tahap:**

> 4. A. Tugasnya membuat dokumentasi dan tes, bukan memperbaiki API
> 5. A. Dengan konteks, 10 dari 10 kerusakan ketahuan. Tanpa konteks 9 dari 10
> 7. A. Kerusakan yang ketahuan naik dari 377 menjadi 410 dari 413

**Yang dikerjakan AI:** menyusun jawaban itu menjadi kalimat di Tabel 8 laporan, dan menulis di laporan bahwa sebagian jawaban dipilih dari pilihan yang diberikan AI.

**Keputusan mahasiswa:** alasan di atas dipakai untuk tinjauan Tahap 4, 5, dan 7.

## 27 Desember 2026 - Screenshot untuk laporan

**Alat dan model:** Claude Code (aplikasi desktop, tab Code), model Claude Opus 5.6.

**Prompt mahasiswa (utuh):**

> kamu siapkan ss an nya dong

**Yang dikerjakan:** AI menjalankan `npm run test:coverage` di terminal (217 lulus) dan menunjukkan bagian yang perlu dipotret. Mahasiswa mengambil sendiri tiga screenshot. AI memotong bagian yang memuat nama folder pribadi dan tampilan aplikasi, lalu menyisipkannya ke laporan.

**Kendala:**
- AI tidak dapat merekam jendela aplikasi Claude sendiri, sehingga screenshot diambil mahasiswa.
- Screenshot tes yang pertama memuat baris ganda karena gangguan tampilan terminal. AI menemukannya dengan membandingkan gambar dan keluaran asli, lalu tes dijalankan dan dipotret ulang.
