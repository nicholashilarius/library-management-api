| Endpoint | Kasus | Status | Pesan error |
| --- | --- | --- | --- |
| GET /health | sukses | 200 |  |
| POST /books | sukses | 201 |  |
| POST /books | sukses, stok 1 | 201 |  |
| POST /books | sukses, stok 5 | 201 |  |
| POST /books | ISBN duplikat | 409 | A book with this ISBN already exists |
| POST /books | body kosong {} | 400 | Request validation failed |
| POST /books | tanpa body | 400 | Request validation failed |
| POST /books | field asing | 400 | Request validation failed |
| POST /books | totalCopies 0 | 400 | Request validation failed |
| POST /books | ISBN 9 karakter | 400 | Request validation failed |
| POST /books | JSON rusak | 400 | Unexpected end of JSON input |
| POST /books | body di atas 100 kb | 500 | An unexpected error occurred |
| GET /books | sukses | 200 |  |
| GET /books | filter category | 200 |  |
| GET /books | urut title desc, limit 1, page 2 | 200 |  |
| GET /books | page melewati akhir | 200 |  |
| GET /books | limit 0 | 400 | Invalid query parameters |
| GET /books | limit 101 | 400 | Invalid query parameters |
| GET /books | sortBy tidak dikenal | 400 | Invalid query parameters |
| GET /books | order tidak dikenal | 400 | Invalid query parameters |
| GET /books | title ditulis dua kali | 500 | An unexpected error occurred |
| GET /books | order ditulis dua kali | 500 | An unexpected error occurred |
| GET /books/:id | sukses | 200 |  |
| GET /books/:id | id tidak ada | 404 | Book not found |
| GET /books/:id | id bukan UUID | 404 | Book not found |
| GET /books/:id | encoding URL rusak | 500 | An unexpected error occurred |
| PATCH /books/:id | sukses | 200 |  |
| PATCH /books/:id | body kosong {} | 400 | Request validation failed |
| PATCH /books/:id | ISBN milik buku lain | 409 | A book with this ISBN already exists |
| PATCH /books/:id | id tidak ada | 404 | Book not found |
| POST /members | sukses, email huruf besar | 201 |  |
| POST /members | sukses | 201 |  |
| POST /members | email duplikat | 409 | A member with this email already exists |
| POST /members | email diapit spasi | 400 | Request validation failed |
| POST /members | membershipType tidak dikenal | 400 | Request validation failed |
| GET /members | sukses | 200 |  |
| GET /members | filter name (tidak didukung) | 200 |  |
| GET /members | sortBy tidak dikenal | 400 | Invalid query parameters |
| GET /members/:id | sukses | 200 |  |
| GET /members/:id | id tidak ada | 404 | Member not found |
| PATCH /members/:id | sukses | 200 |  |
| PATCH /members/:id | email milik anggota lain | 409 | A member with this email already exists |
| PATCH /members/:id | body kosong {} | 400 | Request validation failed |
| PATCH /members/:id | id tidak ada | 404 | Member not found |
| POST /loans | sukses, menghabiskan stok buku 2 | 201 |  |
| POST /loans | stok habis | 409 | No copies of this book are available |
| POST /loans | sukses, pinjaman ke-2 | 201 |  |
| POST /loans | sukses, pinjaman ke-3, buku sama | 201 |  |
| POST /loans | pinjaman ke-4 | 409 | A member cannot have more than 3 active loans |
| POST /loans | bookId bukan UUID | 400 | Request validation failed |
| POST /loans | buku tidak ada | 404 | Book not found |
| POST /loans | anggota tidak ada | 404 | Member not found |
| PATCH /books/:id | totalCopies di bawah jumlah dipinjam | 409 | Total copies cannot be less than the number currently on loan |
| PATCH /books/:id | totalCopies dinaikkan saat dipinjam | 200 |  |
| GET /loans | sukses | 200 |  |
| GET /loans | overdue=true | 200 |  |
| GET /loans | status=returned, belum ada | 200 |  |
| GET /loans | status tidak dikenal | 200 |  |
| POST /loans/:id/return | terlambat 2,5 hari | 200 |  |
| POST /loans/:id/return | tepat waktu | 200 |  |
| POST /loans/:id/return | dikembalikan dua kali | 409 | This loan has already been returned |
| POST /loans/:id/return | id tidak ada | 404 | Loan not found |
| DELETE /books/:id | masih dipinjam | 409 | A book with active loans cannot be deleted |
| DELETE /books/:id | sukses, punya riwayat pinjaman selesai | 204 |  |
| DELETE /books/:id | id tidak ada | 404 | Book not found |
| DELETE /members/:id | masih meminjam | 409 | A member with active loans cannot be deleted |
| DELETE /members/:id | sukses | 204 |  |
| DELETE /members/:id | id tidak ada | 404 | Member not found |
| (rute tidak terdaftar) | GET satu pinjaman | 404 | Route GET /api/v1/loans/71fd95c5-bfdc-4d75-8b28-8c6b619fecc3 not found |
| (rute tidak terdaftar) | PUT buku | 404 | Route PUT /api/v1/books/1ad4a773-f51f-44de-ae7b-5a6e65a45e29 not found |
