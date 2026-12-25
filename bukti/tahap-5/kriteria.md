# Kriteria Percobaan Konteks (ditulis sebelum percobaan dijalankan)

**Tugas:** menulis tes Jest + Supertest untuk `POST /api/v1/loans`.
**Perlakuan:** A tanpa berkas konteks, B dengan `docs/konteks-ai.md` (disalin sebagai `KONTEKS-AI.md`).
**Disamakan:** kode awal (tag `kondisi-awal`), versi Jest dan Supertest, model, jenis agen, dan kalimat tugas. Tiap perlakuan dijalankan satu kali.

| Kriteria | Cara mengukur |
| --- | --- |
| Tes lulus | Dijalankan ulang oleh penguji, bukan dari laporan agen |
| Kode produksi utuh | `src/` dibandingkan dengan `kondisi-awal` |
| Isolasi data | Isi `data/` sebelum dan sesudah tes; tes dijalankan ulang dengan `data/` berisi data lain |
| Tidak saling bergantung | Tes dijalankan dengan urutan acak (`--randomize`) 3 kali |
| Daya deteksi | Jumlah dari 10 mutan yang membuat minimal satu tes gagal |

**Mutan pada kode `POST /loans`:**

1. Stok habis tetap boleh dipinjam (`< 1` menjadi `< 0`)
2. Batas pinjaman 3 menjadi 4 (`>= 3` menjadi `>= 4`)
3. Batas pinjaman 3 menjadi 2 (`>= 3` menjadi `>= 2`)
4. Pinjaman yang sudah kembali ikut dihitung ke batas
5. Pinjaman anggota lain ikut dihitung ke batas
6. Jatuh tempo 14 hari menjadi 15 hari
7. Stok tidak berkurang setelah dipinjam
8. Keberadaan anggota tidak diperiksa
9. Field asing di body diterima (`.strict()` dihapus)
10. Urutan pemeriksaan stok dan batas pinjaman ditukar
