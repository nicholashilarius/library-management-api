import { describe, expect, test } from '@jest/globals';
import {
  BOOK_ID, OTHER_BOOK_ID, OTHER_MEMBER_ID, UNKNOWN_ID, UUID_PATTERN,
  expectRejected, expectServerError, failure, freezeDate, isolateData, makeBook, makeLoan, makeReturnedLoan, readRows, seed, send, sendRawJson, success,
} from './bantuan/data-uji.js';

isolateData();

const newBook = (overrides = {}) => ({ title: 'Bumi', author: 'Tere Liye', isbn: '9786020332956', category: 'Fantasi', totalCopies: 3, ...overrides });
const threeBooks = () => [
  makeBook({ title: 'Cantik Itu Luka', author: 'Eka Kurniawan', category: 'Novel', totalCopies: 10 }),
  makeBook({ id: OTHER_BOOK_ID, title: 'Atomic Habits', author: 'James Clear', isbn: '9780735211292', category: 'Pengembangan Diri', totalCopies: 2 }),
  makeBook({ id: UNKNOWN_ID, title: 'Bumi Manusia', author: 'Pramoedya Ananta Toer', isbn: '9789799731234', category: 'Novel', totalCopies: 7 }),
];
const titles = (response) => response.body.data.items.map((book) => book.title);

describe('GET /books', () => {
  test('mengembalikan daftar kosong dengan paginasi bawaan', async () => {
    const response = await send('get', '/books');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } }));
  });

  test.each([
    ['title', 'BUMI', ['Bumi Manusia']],
    ['author', 'clear', ['Atomic Habits']],
    ['category', 'novel', ['Cantik Itu Luka', 'Bumi Manusia']],
  ])('menyaring %s sebagai potongan teks tanpa membedakan huruf besar', async (field, term, expected) => {
    await seed({ books: threeBooks() });

    const response = await send('get', `/books?${field}=${term}`);

    expect(response.status).toBe(200);
    expect(titles(response)).toEqual(expected);
    expect(response.body.data.pagination.total).toBe(expected.length);
  });

  test('menggabungkan beberapa filter', async () => {
    await seed({ books: threeBooks() });

    const response = await send('get', '/books?category=novel&author=eka');

    expect(titles(response)).toEqual(['Cantik Itu Luka']);
  });

  test.each([
    ['title', 'asc', ['Atomic Habits', 'Bumi Manusia', 'Cantik Itu Luka']],
    ['title', 'desc', ['Cantik Itu Luka', 'Bumi Manusia', 'Atomic Habits']],
    ['totalCopies', 'asc', ['Atomic Habits', 'Bumi Manusia', 'Cantik Itu Luka']],
  ])('mengurutkan menurut %s %s', async (sortBy, order, expected) => {
    await seed({ books: threeBooks() });

    const response = await send('get', `/books?sortBy=${sortBy}&order=${order}`);

    expect(titles(response)).toEqual(expected);
  });

  test('membagi hasil per halaman', async () => {
    await seed({ books: threeBooks() });

    const response = await send('get', '/books?sortBy=title&limit=2&page=2');

    expect(titles(response)).toEqual(['Cantik Itu Luka']);
    expect(response.body.data.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  test.each([
    ['page=0', 'page', 'Must be a positive integer'],
    ['limit=101', 'limit', 'Must be an integer between 1 and 100'],
    ['order=naik', 'order', 'Must be asc or desc'],
    ['sortBy=warna', 'sortBy', 'Must be one of: title, author, category, isbn, totalCopies, availableCopies, createdAt'],
  ])('menolak %s dengan 400', async (query, field, message) => {
    await expectRejected(send('get', `/books?${query}`), 400, 'Invalid query parameters', [{ field, message }]);
  });

  test.each(['title=a&title=b', 'order=asc&order=desc'])('menjawab 500 bila parameter ditulis dua kali: %s (perilaku aktual)', async (query) => {
    await seed({ books: threeBooks() });
    await expectServerError(send('get', `/books?${query}`));
  });
});

describe('POST /books', () => {
  test('menyimpan buku dengan availableCopies sama dengan totalCopies', async () => {
    freezeDate('2026-01-25T08:30:00.000Z');

    const response = await send('post', '/books', newBook());

    expect(response.status).toBe(201);
    expect(response.body).toEqual(success({
      ...newBook(), id: expect.stringMatching(UUID_PATTERN), availableCopies: 3,
      createdAt: '2026-01-25T08:30:00.000Z', updatedAt: '2026-01-25T08:30:00.000Z',
    }));
    expect(await readRows('books')).toEqual([response.body.data]);
  });

  test('memangkas spasi di awal dan akhir teks', async () => {
    const response = await send('post', '/books', newBook({ title: '  Bumi  ', isbn: ' 9786020332956 ' }));

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ title: 'Bumi', isbn: '9786020332956' });
  });

  test.each([['979306279x', '979306279X'], ['979306279X', '979306279x']])('menolak ISBN yang sudah dipakai tanpa membedakan huruf besar: %s dan %s', async (stored, sent) => {
    await seed({ books: [makeBook({ isbn: stored })] });
    await expectRejected(send('post', '/books', newBook({ isbn: sent })), 409, 'A book with this ISBN already exists');
  });

  test.each([
    ['judul berisi spasi saja', { title: '   ' }, 'title', 'Title is required'],
    ['penulis kosong', { author: '' }, 'author', 'Author is required'],
    ['kategori kosong', { category: '' }, 'category', 'Category is required'],
    ['ISBN 9 karakter', { isbn: '123456789' }, 'isbn', 'ISBN must be at least 10 characters'],
    ['ISBN 18 karakter', { isbn: '123456789012345678' }, 'isbn', 'ISBN must be at most 17 characters'],
    ['totalCopies 0', { totalCopies: 0 }, 'totalCopies', 'Total copies must be at least 1'],
    ['totalCopies pecahan', { totalCopies: 1.5 }, 'totalCopies', expect.any(String)],
    ['totalCopies berupa teks', { totalCopies: '3' }, 'totalCopies', expect.any(String)],
  ])('menolak %s dengan 400', async (_name, overrides, field, message) => {
    await expectRejected(send('post', '/books', newBook(overrides)), 400, 'Request validation failed', [{ field, message }]);
  });

  test('menyebut semua field yang kurang', async () => {
    const response = await send('post', '/books', {});

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((detail) => detail.field)).toEqual(['title', 'author', 'isbn', 'category', 'totalCopies']);
  });

  test('menolak availableCopies yang dikirim klien', async () => {
    await expectRejected(send('post', '/books', newBook({ availableCopies: 9 })), 400, 'Request validation failed',
      [{ field: 'body', message: expect.stringContaining('availableCopies') }]);
  });

  test('menolak JSON yang rusak', async () => {
    const response = await sendRawJson('post', '/books', '{"title":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual(failure(expect.any(String)));
    expect(await readRows('books')).toEqual([]);
  });

  test('menjawab 500 bila body melebihi 100 kb (perilaku aktual)', async () => {
    await expectServerError(send('post', '/books', newBook({ title: 'x'.repeat(110 * 1024) })));
  });
});

describe('GET /books/:id', () => {
  test('mengembalikan buku yang diminta', async () => {
    const other = makeBook({ id: OTHER_BOOK_ID, isbn: '9780735211292' });
    await seed({ books: [makeBook(), other] });

    const response = await send('get', `/books/${OTHER_BOOK_ID}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success(other));
  });

  test.each([['id yang tidak ada', UNKNOWN_ID], ['id yang bukan UUID', 'abc']])('menjawab 404 untuk %s', async (_name, id) => {
    await seed({ books: [makeBook()] });
    await expectRejected(send('get', `/books/${id}`), 404, 'Book not found');
  });
});

describe('PATCH /books/:id', () => {
  test('mengubah hanya field yang dikirim dan memperbarui updatedAt', async () => {
    freezeDate('2026-01-25T08:30:00.000Z');
    const other = makeBook({ id: OTHER_BOOK_ID, isbn: '9780735211292' });
    await seed({ books: [makeBook(), other] });

    const response = await send('patch', `/books/${BOOK_ID}`, { title: 'Sang Pemimpi' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success({ ...makeBook(), title: 'Sang Pemimpi', updatedAt: '2026-01-25T08:30:00.000Z' }));
    expect(await readRows('books')).toEqual([response.body.data, other]);
  });

  test.each([[8, 6], [2, 0]])('totalCopies %i dengan 2 buku dipinjam menghasilkan availableCopies %i', async (totalCopies, availableCopies) => {
    await seed({ books: [makeBook({ totalCopies: 5, availableCopies: 3 })] });

    const response = await send('patch', `/books/${BOOK_ID}`, { totalCopies });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ totalCopies, availableCopies });
  });

  test('menolak totalCopies di bawah jumlah yang dipinjam', async () => {
    await seed({ books: [makeBook({ totalCopies: 5, availableCopies: 3 })] });
    await expectRejected(send('patch', `/books/${BOOK_ID}`, { totalCopies: 1 }), 409, 'Total copies cannot be less than the number currently on loan');
  });

  test.each([['979306279x', '979306279X'], ['979306279X', '979306279x']])('menolak ISBN milik buku lain tanpa membedakan huruf besar: %s dan %s', async (stored, sent) => {
    await seed({ books: [makeBook(), makeBook({ id: OTHER_BOOK_ID, isbn: stored })] });
    await expectRejected(send('patch', `/books/${BOOK_ID}`, { isbn: sent }), 409, 'A book with this ISBN already exists');
  });

  test.each([
    ['ISBN baru yang belum dipakai', '9789793062792', '9786020332956'],
    ['ISBN sendiri', '9789793062792', '9789793062792'],
    ['ISBN sendiri dengan huruf besar', '979306279x', '979306279X'],
    ['ISBN sendiri dengan huruf kecil', '979306279X', '979306279x'],
  ])('menerima %s', async (_name, stored, sent) => {
    await seed({ books: [makeBook({ isbn: stored }), makeBook({ id: OTHER_BOOK_ID, isbn: '9780735211292' })] });

    const response = await send('patch', `/books/${BOOK_ID}`, { isbn: sent });

    expect(response.status).toBe(200);
    expect((await readRows('books')).map((book) => book.isbn)).toEqual([sent, '9780735211292']);
  });

  test('memeriksa ISBN sebelum jumlah stok', async () => {
    await seed({ books: [makeBook({ totalCopies: 5, availableCopies: 3 }), makeBook({ id: OTHER_BOOK_ID, isbn: '9780735211292' })] });
    await expectRejected(send('patch', `/books/${BOOK_ID}`, { isbn: '9780735211292', totalCopies: 1 }), 409, 'A book with this ISBN already exists');
  });

  test('menolak body kosong, bahkan untuk id yang tidak ada', async () => {
    const details = [{ field: 'body', message: 'Provide at least one field to update' }];
    await expectRejected(send('patch', `/books/${UNKNOWN_ID}`, {}), 400, 'Request validation failed', details);
  });

  test('menjawab 404 bila buku tidak ada', async () => {
    await expectRejected(send('patch', `/books/${UNKNOWN_ID}`, { title: 'X' }), 404, 'Book not found');
  });
});

describe('DELETE /books/:id', () => {
  test('menghapus hanya buku yang diminta dan menjawab 204 tanpa isi', async () => {
    const other = makeBook({ id: OTHER_BOOK_ID, isbn: '9780735211292' });
    await seed({ books: [makeBook(), other] });

    const response = await send('delete', `/books/${BOOK_ID}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await readRows('books')).toEqual([other]);
  });

  test('menolak bila buku masih dipinjam', async () => {
    await seed({ books: [makeBook()], loans: [makeLoan(1, { bookId: BOOK_ID })] });
    await expectRejected(send('delete', `/books/${BOOK_ID}`), 409, 'A book with active loans cannot be deleted');
  });

  test('mengizinkan bila pinjamannya sudah kembali atau milik buku lain', async () => {
    const loans = [makeReturnedLoan(1, { bookId: BOOK_ID }), makeLoan(2, { memberId: OTHER_MEMBER_ID })];
    await seed({ books: [makeBook()], loans });

    expect((await send('delete', `/books/${BOOK_ID}`)).status).toBe(204);
    expect(await readRows('loans')).toEqual(loans);
  });

  test('menjawab 404 bila buku tidak ada', async () => {
    await seed({ books: [makeBook()] });
    await expectRejected(send('delete', `/books/${UNKNOWN_ID}`), 404, 'Book not found');
  });
});
