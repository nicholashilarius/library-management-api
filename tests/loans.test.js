// Tes POST /loans dikembangkan dari hasil percobaan B di Tahap 5 (bukti/tahap-5/hasil-B.js).
import { beforeEach, describe, expect, test } from '@jest/globals';
import {
  BOOK_ID, LOAN_ID, MEMBER_ID, OTHER_BOOK_ID, OTHER_MEMBER_ID, UNKNOWN_ID, UUID_PATTERN,
  expectRejected, expectServerError, failure, freezeDate, isolateData, makeBook, makeLoan, makeMember, makeReturnedLoan, readRows, seed, send, sendRawJson, success,
} from './bantuan/data-uji.js';

isolateData();

const borrow = (body = { bookId: BOOK_ID, memberId: MEMBER_ID }) => send('post', '/loans', body);
const seedLoan = ({ books = [makeBook()], members = [makeMember()], loans = [] } = {}) => seed({ books, members, loans });
const threeActiveLoans = () => [makeLoan(1), makeLoan(2), makeLoan(3)];
const LIMIT_MESSAGE = 'A member cannot have more than 3 active loans';
const STOCK_MESSAGE = 'No copies of this book are available';

describe('POST /loans - berhasil', () => {
  test('membuat pinjaman aktif dengan jatuh tempo 14 hari dan menyimpannya', async () => {
    await seedLoan();
    freezeDate('2026-01-25T08:30:00.000Z');

    const response = await borrow();

    expect(response.status).toBe(201);
    expect(response.body).toEqual(success({
      id: expect.stringMatching(UUID_PATTERN), createdAt: '2026-01-25T08:30:00.000Z', updatedAt: '2026-01-25T08:30:00.000Z',
      bookId: BOOK_ID, memberId: MEMBER_ID, issuedAt: '2026-01-25T08:30:00.000Z', dueAt: '2026-02-08T08:30:00.000Z',
      returnedAt: null, status: 'active', lateFee: null,
    }));
    expect(await readRows('loans')).toEqual([response.body.data]);
  });

  test('mengurangi availableCopies buku yang dipinjam sebanyak 1 tanpa mengubah data lain', async () => {
    const otherBook = makeBook({ id: OTHER_BOOK_ID, isbn: '9780000000002' });
    await seedLoan({ books: [makeBook(), otherBook] });

    expect((await borrow()).status).toBe(201);

    expect(await readRows('books')).toEqual([{ ...makeBook(), availableCopies: 4, updatedAt: expect.any(String) }, otherBook]);
    expect(await readRows('members')).toEqual([makeMember()]);
  });

  test('meminjamkan eksemplar terakhir, lalu menolak peminjam berikutnya', async () => {
    await seedLoan({
      books: [makeBook({ totalCopies: 1, availableCopies: 1 })],
      members: [makeMember(), makeMember({ id: OTHER_MEMBER_ID, email: 'siti@example.com' })],
    });

    expect((await borrow()).status).toBe(201);
    expect((await readRows('books'))[0].availableCopies).toBe(0);
    await expectRejected(borrow({ bookId: BOOK_ID, memberId: OTHER_MEMBER_ID }), 409, STOCK_MESSAGE);
  });

  test('mengizinkan anggota meminjam buku yang sama dua kali (perilaku aktual)', async () => {
    await seedLoan();

    expect((await borrow()).status).toBe(201);
    expect((await borrow()).status).toBe(201);
    expect(await readRows('loans')).toHaveLength(2);
    expect((await readRows('books'))[0].availableCopies).toBe(3);
  });
});

describe('POST /loans - batas 3 pinjaman aktif', () => {
  test('menerima pinjaman ketiga dan menolak pinjaman keempat', async () => {
    await seedLoan({ loans: [makeLoan(1), makeLoan(2)] });

    expect((await borrow()).status).toBe(201);
    await expectRejected(borrow(), 409, LIMIT_MESSAGE);
  });

  test.each(['standard', 'premium', 'student'])('berlaku sama untuk anggota %s', async (membershipType) => {
    await seedLoan({ members: [makeMember({ membershipType })], loans: threeActiveLoans() });
    await expectRejected(borrow(), 409, LIMIT_MESSAGE);
  });

  test('tidak menghitung pinjaman yang sudah kembali atau milik anggota lain', async () => {
    await seedLoan({ loans: [
      makeReturnedLoan(1), makeReturnedLoan(2), makeReturnedLoan(3),
      ...[4, 5, 6].map((number) => makeLoan(number, { memberId: OTHER_MEMBER_ID })),
    ] });

    expect((await borrow()).status).toBe(201);
    expect(await readRows('loans')).toHaveLength(7);
  });
});

describe('POST /loans - data tidak ditemukan dan urutan pemeriksaan', () => {
  test.each([
    ['buku diperiksa sebelum anggota', { bookId: UNKNOWN_ID, memberId: UNKNOWN_ID }, 'Book not found'],
    ['anggota diperiksa sebelum stok', { bookId: BOOK_ID, memberId: UNKNOWN_ID }, 'Member not found'],
    ['UUID huruf besar dianggap tidak ada (perilaku aktual)', { bookId: 'ABCDEF00-0000-4000-8000-000000000000', memberId: MEMBER_ID }, 'Book not found'],
  ])('menjawab 404: %s', async (_name, body, message) => {
    await seedLoan({ books: [makeBook({ availableCopies: 0 }), makeBook({ id: 'abcdef00-0000-4000-8000-000000000000' })] });
    await expectRejected(borrow(body), 404, message);
  });

  test('memeriksa stok sebelum batas pinjaman', async () => {
    await seedLoan({ books: [makeBook({ availableCopies: 0 })], loans: threeActiveLoans() });
    await expectRejected(borrow(), 409, STOCK_MESSAGE);
  });
});

describe('POST /loans - validasi body', () => {
  const invalidBook = { field: 'bookId', message: 'Book ID must be a valid UUID' };
  const invalidMember = { field: 'memberId', message: 'Member ID must be a valid UUID' };
  beforeEach(() => seedLoan());

  test.each([
    ['bookId tidak ada', { memberId: MEMBER_ID }, [invalidBook]],
    ['memberId bukan UUID', { bookId: BOOK_ID, memberId: 'abc' }, [invalidMember]],
    ['body objek kosong', {}, [invalidBook, invalidMember]],
    ['field tidak dikenal', { bookId: BOOK_ID, memberId: MEMBER_ID, status: 'returned' }, [{ field: 'body', message: expect.stringContaining('status') }]],
    ['tanpa body', undefined, [{ field: 'body', message: expect.any(String) }]],
  ])('menjawab 400: %s', async (_name, body, details) => {
    await expectRejected(send('post', '/loans', body), 400, 'Request validation failed', details);
  });

  test('menolak JSON yang rusak', async () => {
    const response = await sendRawJson('post', '/loans', '{"bookId":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual(failure(expect.any(String)));
    expect(await readRows('loans')).toEqual([]);
  });

  test('menjawab 500 bila body melebihi 100 kb (perilaku aktual)', async () => {
    await expectServerError(borrow({ bookId: BOOK_ID, memberId: MEMBER_ID, note: 'a'.repeat(110 * 1024) }));
  });
});

describe('GET /loans', () => {
  // Pada 20 Januari: pinjaman 1 terlambat, pinjaman 2 dan 4 belum, pinjaman 3 sudah kembali. Pinjaman 4 jatuh tempo tepat saat itu.
  beforeEach(async () => {
    await seed({ loans: [
      makeLoan(1, { dueAt: '2026-01-19T23:59:59.000Z' }),
      makeLoan(2, { dueAt: '2026-01-20T00:00:01.000Z' }),
      makeReturnedLoan(3, { dueAt: '2026-01-01T00:00:00.000Z' }),
      makeLoan(4, { dueAt: '2026-01-20T00:00:00.000Z' }),
    ] });
    freezeDate('2026-01-20T00:00:00.000Z');
  });

  test.each([
    ['tanpa filter', '', [1, 2, 3, 4]],
    ['status=active', '?status=active', [1, 2, 4]],
    ['status=returned', '?status=returned', [3]],
    ['overdue=true', '?overdue=true', [1]],
    ['overdue=TRUE diabaikan (perilaku aktual)', '?overdue=TRUE', [1, 2, 3, 4]],
    ['status tidak dikenal (perilaku aktual)', '?status=ngawur', []],
    ['urut dueAt', '?sortBy=dueAt', [3, 1, 4, 2]],
  ])('menampilkan pinjaman yang tepat: %s', async (_name, query, numbers) => {
    const response = await send('get', `/loans${query}`);

    expect(response.status).toBe(200);
    expect(response.body.data.items.map((loan) => Number(loan.id.at(-1)))).toEqual(numbers);
    expect(response.body.data.pagination.total).toBe(numbers.length);
  });

  test('menolak sortBy yang tidak dikenal dan menyebut semua pilihannya', async () => {
    await expectRejected(send('get', '/loans?sortBy=bookId'), 400, 'Invalid query parameters',
      [{ field: 'sortBy', message: 'Must be one of: issuedAt, dueAt, returnedAt, status, lateFee, createdAt' }]);
  });

  test('menolak limit=0 dengan 400', async () => {
    await expectRejected(send('get', '/loans?limit=0'), 400, 'Invalid query parameters', [{ field: 'limit', message: 'Must be an integer between 1 and 100' }]);
  });
});

describe('POST /loans/:id/return', () => {
  const seedActiveLoan = () => seedLoan({
    books: [makeBook({ totalCopies: 5, availableCopies: 4 }), makeBook({ id: OTHER_BOOK_ID, isbn: '9780000000002' })],
    loans: [makeLoan(1, { bookId: BOOK_ID, dueAt: '2026-01-15T00:00:00.000Z' }), makeLoan(2)],
  });

  test('mencatat pengembalian dan menambah stok buku yang dipinjam', async () => {
    await seedActiveLoan();
    freezeDate('2026-01-10T00:00:00.000Z');

    const response = await send('post', `/loans/${LOAN_ID}/return`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success({
      ...makeLoan(1, { bookId: BOOK_ID, dueAt: '2026-01-15T00:00:00.000Z' }),
      status: 'returned', returnedAt: '2026-01-10T00:00:00.000Z', updatedAt: '2026-01-10T00:00:00.000Z', overdueDays: 0, lateFee: 0,
    }));
    expect(await readRows('loans')).toEqual([response.body.data, makeLoan(2)]);
    expect((await readRows('books')).map((book) => book.availableCopies)).toEqual([5, 5]);
  });

  test.each([
    ['tepat saat jatuh tempo', '2026-01-15T00:00:00.000Z', 0, 0],
    ['1 milidetik sebelum genap sehari', '2026-01-15T23:59:59.999Z', 0, 0],
    ['tepat 1 hari', '2026-01-16T00:00:00.000Z', 1, 10],
    ['2,5 hari', '2026-01-17T12:00:00.000Z', 2, 20],
  ])('menghitung denda per hari penuh: %s', async (_name, now, overdueDays, lateFee) => {
    await seedActiveLoan();
    freezeDate(now);

    const response = await send('post', `/loans/${LOAN_ID}/return`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ overdueDays, lateFee });
  });

  test('menolak pengembalian kedua tanpa menambah stok lagi', async () => {
    await seedActiveLoan();

    expect((await send('post', `/loans/${LOAN_ID}/return`)).status).toBe(200);
    await expectRejected(send('post', `/loans/${LOAN_ID}/return`), 409, 'This loan has already been returned');
  });

  test('menjawab 404 bila peminjaman tidak ada', async () => {
    await seedActiveLoan();
    await expectRejected(send('post', `/loans/${UNKNOWN_ID}/return`), 404, 'Loan not found');
  });
});
