import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import { app } from '../src/app.js';
import { booksRepository, loansRepository, membersRepository } from '../src/data/repositories.js';

const BOOK_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_BOOK_ID = '22222222-2222-4222-8222-222222222222';
const MEMBER_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_MEMBER_ID = '44444444-4444-4444-8444-444444444444';
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const OLD_TIME = '2025-12-01T00:00:00.000Z';

const testsDirectory = dirname(fileURLToPath(import.meta.url));
const repositories = { books: booksRepository, members: membersRepository, loans: loansRepository };
const originalPaths = Object.fromEntries(Object.entries(repositories).map(([name, repository]) => [name, repository.filePath]));
let temporaryDirectory;

beforeEach(async () => {
  temporaryDirectory = await mkdtemp(join(testsDirectory, 'tmp-loans-'));
  for (const [name, repository] of Object.entries(repositories)) repository.filePath = join(temporaryDirectory, `${name}.json`);
});

afterEach(async () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  for (const [name, repository] of Object.entries(repositories)) repository.filePath = originalPaths[name];
  await rm(temporaryDirectory, { recursive: true, force: true });
});

const makeBook = (overrides = {}) => ({
  id: BOOK_ID, createdAt: OLD_TIME, updatedAt: OLD_TIME, title: 'Laskar Pelangi', author: 'Andrea Hirata',
  isbn: '9789793062792', category: 'Novel', totalCopies: 5, availableCopies: 5, ...overrides,
});
const makeMember = (overrides = {}) => ({
  id: MEMBER_ID, createdAt: OLD_TIME, updatedAt: OLD_TIME, name: 'Budi', email: 'budi@example.com',
  phone: '0800000000', membershipType: 'standard', ...overrides,
});
const makeLoan = (number, overrides = {}) => ({
  id: `55555555-5555-4555-8555-55555555555${number}`, createdAt: OLD_TIME, updatedAt: OLD_TIME,
  bookId: OTHER_BOOK_ID, memberId: MEMBER_ID, issuedAt: OLD_TIME, dueAt: '2025-12-15T00:00:00.000Z',
  returnedAt: null, status: 'active', lateFee: null, ...overrides,
});
const makeReturnedLoan = (number) => makeLoan(number, {
  status: 'returned', returnedAt: '2025-12-10T00:00:00.000Z', overdueDays: 0, lateFee: 0,
});

async function seed({ books = [makeBook()], members = [makeMember()], loans = [] } = {}) {
  await writeFile(booksRepository.filePath, JSON.stringify(books));
  await writeFile(membersRepository.filePath, JSON.stringify(members));
  await writeFile(loansRepository.filePath, JSON.stringify(loans));
}

const readRows = async (name) => JSON.parse(await readFile(repositories[name].filePath, 'utf8'));
const readAllData = async () => ({ books: await readRows('books'), members: await readRows('members'), loans: await readRows('loans') });
const postLoan = (body) => request(app).post('/api/v1/loans').send(body);

// Mengirim permintaan yang harus gagal, lalu memastikan pesan galat dan data yang tidak berubah.
async function expectRejected(body, status, message) {
  const before = await readAllData();
  const response = await postLoan(body);
  expect(response.status).toBe(status);
  expect(response.body).toEqual({ success: false, data: null, error: { message, details: null } });
  expect(await readAllData()).toEqual(before);
}

describe('POST /api/v1/loans - berhasil', () => {
  test('membuat pinjaman aktif, menjawab 201, dan menyimpannya', async () => {
    await seed();

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(response.status).toBe(201);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      success: true,
      data: {
        id: expect.stringMatching(UUID_PATTERN),
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        bookId: BOOK_ID,
        memberId: MEMBER_ID,
        issuedAt: expect.any(String),
        dueAt: expect.any(String),
        returnedAt: null,
        status: 'active',
        lateFee: null,
      },
      error: null,
    });
    expect(await readRows('loans')).toEqual([response.body.data]);
  });

  test('menetapkan jatuh tempo 14 hari setelah tanggal pinjam', async () => {
    await seed();
    // Hanya Date yang dipalsukan supaya operasi jaringan dan berkas tetap berjalan.
    jest.useFakeTimers({
      now: new Date('2026-01-25T08:30:00.000Z'),
      doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    });

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(response.status).toBe(201);
    expect(response.body.data.issuedAt).toBe('2026-01-25T08:30:00.000Z');
    expect(response.body.data.dueAt).toBe('2026-02-08T08:30:00.000Z');
  });

  test('mengurangi availableCopies buku yang dipinjam sebanyak 1 tanpa mengubah data lain', async () => {
    const otherBook = makeBook({ id: OTHER_BOOK_ID, isbn: '9780000000002', totalCopies: 4, availableCopies: 4 });
    await seed({ books: [makeBook(), otherBook] });

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(response.status).toBe(201);
    expect(await readRows('books')).toEqual([
      { ...makeBook(), availableCopies: 4, updatedAt: expect.any(String) },
      otherBook,
    ]);
    expect(await readRows('members')).toEqual([makeMember()]);
  });

  test('meminjamkan eksemplar terakhir, lalu menolak peminjam berikutnya', async () => {
    await seed({
      books: [makeBook({ totalCopies: 1, availableCopies: 1 })],
      members: [makeMember(), makeMember({ id: OTHER_MEMBER_ID, email: 'siti@example.com' })],
    });

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(response.status).toBe(201);
    expect((await readRows('books'))[0].availableCopies).toBe(0);
    await expectRejected({ bookId: BOOK_ID, memberId: OTHER_MEMBER_ID }, 409, 'No copies of this book are available');
  });

  test('mengizinkan anggota meminjam buku yang sama dua kali (perilaku aktual)', async () => {
    await seed();

    const first = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });
    const second = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data.id).not.toBe(first.body.data.id);
    expect(await readRows('loans')).toHaveLength(2);
    expect((await readRows('books'))[0].availableCopies).toBe(3);
  });
});

describe('POST /api/v1/loans - batas 3 pinjaman aktif', () => {
  test('menerima pinjaman ketiga dan menolak pinjaman keempat', async () => {
    await seed({ loans: [makeLoan(1), makeLoan(2)] });

    const third = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(third.status).toBe(201);
    expect(await readRows('loans')).toHaveLength(3);
    await expectRejected({ bookId: BOOK_ID, memberId: MEMBER_ID }, 409, 'A member cannot have more than 3 active loans');
  });

  test.each(['standard', 'premium', 'student'])('berlaku sama untuk anggota %s', async (membershipType) => {
    await seed({ members: [makeMember({ membershipType })], loans: [makeLoan(1), makeLoan(2), makeLoan(3)] });

    await expectRejected({ bookId: BOOK_ID, memberId: MEMBER_ID }, 409, 'A member cannot have more than 3 active loans');
  });

  test('tidak menghitung pinjaman yang sudah dikembalikan', async () => {
    await seed({ loans: [makeReturnedLoan(1), makeReturnedLoan(2), makeReturnedLoan(3)] });

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(response.status).toBe(201);
    expect(await readRows('loans')).toHaveLength(4);
  });

  test('tidak menghitung pinjaman aktif milik anggota lain', async () => {
    await seed({ loans: [1, 2, 3].map((number) => makeLoan(number, { memberId: OTHER_MEMBER_ID })) });

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID });

    expect(response.status).toBe(201);
    expect(response.body.data.memberId).toBe(MEMBER_ID);
  });
});

describe('POST /api/v1/loans - data tidak ditemukan dan urutan pemeriksaan', () => {
  test('menjawab 404 bila buku tidak ada', async () => {
    await seed();
    await expectRejected({ bookId: UNKNOWN_ID, memberId: MEMBER_ID }, 404, 'Book not found');
  });

  test('menjawab 404 bila anggota tidak ada', async () => {
    await seed();
    await expectRejected({ bookId: BOOK_ID, memberId: UNKNOWN_ID }, 404, 'Member not found');
  });

  test('memeriksa buku sebelum anggota', async () => {
    await seed();
    await expectRejected({ bookId: UNKNOWN_ID, memberId: UNKNOWN_ID }, 404, 'Book not found');
  });

  test('memeriksa anggota sebelum stok buku', async () => {
    await seed({ books: [makeBook({ availableCopies: 0 })] });
    await expectRejected({ bookId: BOOK_ID, memberId: UNKNOWN_ID }, 404, 'Member not found');
  });

  test('memeriksa stok buku sebelum batas pinjaman', async () => {
    await seed({ books: [makeBook({ availableCopies: 0 })], loans: [makeLoan(1), makeLoan(2), makeLoan(3)] });
    await expectRejected({ bookId: BOOK_ID, memberId: MEMBER_ID }, 409, 'No copies of this book are available');
  });
});

describe('POST /api/v1/loans - validasi body', () => {
  const invalidBook = { field: 'bookId', message: 'Book ID must be a valid UUID' };
  const invalidMember = { field: 'memberId', message: 'Member ID must be a valid UUID' };

  test.each([
    ['bookId tidak ada', { memberId: MEMBER_ID }, [invalidBook]],
    ['memberId tidak ada', { bookId: BOOK_ID }, [invalidMember]],
    ['bookId bukan UUID', { bookId: 'abc', memberId: MEMBER_ID }, [invalidBook]],
    ['memberId bukan UUID', { bookId: BOOK_ID, memberId: 'abc' }, [invalidMember]],
    ['bookId bukan string', { bookId: 123, memberId: MEMBER_ID }, [invalidBook]],
    ['memberId null', { bookId: BOOK_ID, memberId: null }, [invalidMember]],
    ['body objek kosong', {}, [invalidBook, invalidMember]],
    // Buku tidak dikenal dan memberId salah: 400 membuktikan validasi berjalan sebelum pencarian buku.
    ['memberId salah pada buku yang tidak ada', { bookId: UNKNOWN_ID, memberId: 'abc' }, [invalidMember]],
  ])('menjawab 400 bila %s', async (_name, body, details) => {
    await seed();
    const before = await readAllData();

    const response = await postLoan(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, data: null, error: { message: 'Request validation failed', details } });
    expect(await readAllData()).toEqual(before);
  });

  // Teks rincian pada dua tes berikut berasal dari Zod, jadi hanya bagian yang penting yang diperiksa.
  test('menolak field yang tidak dikenal', async () => {
    await seed();
    const before = await readAllData();

    const response = await postLoan({ bookId: BOOK_ID, memberId: MEMBER_ID, status: 'returned' });

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      message: 'Request validation failed',
      details: [{ field: 'body', message: expect.stringContaining('status') }],
    });
    expect(await readAllData()).toEqual(before);
  });

  test('menolak permintaan tanpa body', async () => {
    await seed();
    const before = await readAllData();

    const response = await request(app).post('/api/v1/loans');

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      message: 'Request validation failed',
      details: [{ field: 'body', message: expect.any(String) }],
    });
    expect(await readAllData()).toEqual(before);
  });

  test('menolak JSON yang rusak', async () => {
    await seed();
    const before = await readAllData();

    const response = await request(app).post('/api/v1/loans').set('Content-Type', 'application/json').send('{"bookId":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, data: null, error: { message: expect.any(String), details: null } });
    expect(response.body.error.message).not.toBe('Request validation failed');
    expect(await readAllData()).toEqual(before);
  });

  test('menjawab 500 bila body melebihi 100 kb (perilaku aktual)', async () => {
    await seed();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expectRejected({ bookId: BOOK_ID, memberId: MEMBER_ID, note: 'a'.repeat(110 * 1024) }, 500, 'An unexpected error occurred');

    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError.mock.calls[0][0]).toMatchObject({ type: 'entity.too.large' });
  });
});
