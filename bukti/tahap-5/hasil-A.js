import { afterAll, beforeAll, beforeEach, describe, expect, test } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { app } from '../src/app.js';
import { booksRepository, loansRepository, membersRepository } from '../src/data/repositories.js';

const URL = '/api/v1/loans';
const testsDirectory = dirname(fileURLToPath(import.meta.url));
const repositories = { books: booksRepository, members: membersRepository, loans: loansRepository };
const originalPaths = Object.fromEntries(Object.entries(repositories).map(([name, repo]) => [name, repo.filePath]));
let temporaryDirectory;

// Repository diarahkan ke folder sementara agar data/*.json yang asli tidak tersentuh.
beforeAll(async () => {
  temporaryDirectory = await mkdtemp(join(testsDirectory, '.tmp-loans-'));
  for (const [name, repo] of Object.entries(repositories)) repo.filePath = join(temporaryDirectory, `${name}.json`);
});

afterAll(async () => {
  for (const [name, repo] of Object.entries(repositories)) repo.filePath = originalPaths[name];
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true });
});

beforeEach(async () => {
  for (const repo of Object.values(repositories)) await repo.writeAll([]);
});

const createBook = (overrides = {}) => booksRepository.create({
  title: 'Laskar Pelangi', author: 'Andrea Hirata', isbn: '9789793062792', category: 'Novel', totalCopies: 2, availableCopies: 2, ...overrides,
});
const createMember = (overrides = {}) => membersRepository.create({
  name: 'Budi', email: 'budi@example.com', phone: '0800000000', membershipType: 'student', ...overrides,
});
const createLoan = (memberId, status = 'active') => loansRepository.create({
  bookId: randomUUID(), memberId, issuedAt: '2026-01-01T00:00:00.000Z', dueAt: '2026-01-15T00:00:00.000Z',
  returnedAt: status === 'active' ? null : '2026-01-10T00:00:00.000Z', status, lateFee: status === 'active' ? null : 0,
});
const createLoans = async (memberId, count, status) => { for (let i = 0; i < count; i += 1) await createLoan(memberId, status); };
const failure = (message, details = null) => ({ success: false, data: null, error: { message, details } });

describe('POST /api/v1/loans', () => {
  describe('berhasil', () => {
    test('membalas 201 dengan data pinjaman aktif', async () => {
      const book = await createBook();
      const member = await createMember();

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        success: true,
        data: {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/),
          bookId: book.id,
          memberId: member.id,
          issuedAt: expect.any(String),
          dueAt: expect.any(String),
          returnedAt: null,
          status: 'active',
          lateFee: null,
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        },
        error: null,
      });
    });

    test('mencatat waktu pinjam saat ini dan jatuh tempo 14 hari kalender kemudian', async () => {
      const book = await createBook();
      const member = await createMember();

      const before = Date.now();
      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });
      const after = Date.now();

      expect(response.status).toBe(201);
      const issuedAt = new Date(response.body.data.issuedAt);
      expect(issuedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(issuedAt.getTime()).toBeLessThanOrEqual(after);
      const expectedDueAt = new Date(issuedAt);
      expectedDueAt.setDate(expectedDueAt.getDate() + 14);
      expect(response.body.data.dueAt).toBe(expectedDueAt.toISOString());
    });

    test('menyimpan pinjaman dan mengurangi stok hanya pada buku yang dipinjam', async () => {
      const book = await createBook({ totalCopies: 5, availableCopies: 3 });
      const otherBook = await createBook({ isbn: '9786020324784' });
      const member = await createMember();

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });

      expect(response.status).toBe(201);
      expect(await loansRepository.readAll()).toEqual([response.body.data]);
      expect(await booksRepository.findById(book.id)).toMatchObject({ totalCopies: 5, availableCopies: 2 });
      expect(await booksRepository.findById(otherBook.id)).toEqual(otherBook);
    });
  });

  describe('validasi body (400)', () => {
    const validId = '3f2b8c1e-5d4a-4e6f-8a9b-1c2d3e4f5a6b';
    const bookError = { field: 'bookId', message: 'Book ID must be a valid UUID' };
    const memberError = { field: 'memberId', message: 'Member ID must be a valid UUID' };

    test.each([
      ['body kosong', {}, [bookError, memberError]],
      ['bookId tidak ada', { memberId: validId }, [bookError]],
      ['memberId tidak ada', { bookId: validId }, [memberError]],
      ['bookId bukan UUID', { bookId: '123', memberId: validId }, [bookError]],
      ['memberId bukan UUID', { bookId: validId, memberId: 'abc' }, [memberError]],
      ['id bertipe angka dan null', { bookId: 123, memberId: null }, [bookError, memberError]],
    ])('menolak %s', async (_name, body, details) => {
      const response = await request(app).post(URL).send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual(failure('Request validation failed', details));
      expect(await loansRepository.readAll()).toEqual([]);
    });

    test('menolak field tambahan tanpa mengubah data', async () => {
      const book = await createBook();
      const member = await createMember();

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id, status: 'returned' });

      expect(response.status).toBe(400);
      expect(response.body).toEqual(failure('Request validation failed', [{ field: 'body', message: expect.stringContaining('status') }]));
      expect(await loansRepository.readAll()).toEqual([]);
      expect(await booksRepository.findById(book.id)).toEqual(book);
    });

    test('menolak request tanpa body', async () => {
      const response = await request(app).post(URL);

      expect(response.status).toBe(400);
      expect(response.body).toEqual(failure('Request validation failed', [{ field: 'body', message: expect.any(String) }]));
    });

    test('menolak JSON yang rusak', async () => {
      const response = await request(app).post(URL).set('Content-Type', 'application/json').send('{"bookId": ');

      expect(response.status).toBe(400);
      expect(response.body).toEqual(failure(expect.any(String)));
    });
  });

  describe('data tidak ditemukan (404)', () => {
    test('menolak buku yang tidak terdaftar', async () => {
      const member = await createMember();

      const response = await request(app).post(URL).send({ bookId: randomUUID(), memberId: member.id });

      expect(response.status).toBe(404);
      expect(response.body).toEqual(failure('Book not found'));
      expect(await loansRepository.readAll()).toEqual([]);
    });

    test('menolak anggota yang tidak terdaftar tanpa mengurangi stok', async () => {
      const book = await createBook();

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: randomUUID() });

      expect(response.status).toBe(404);
      expect(response.body).toEqual(failure('Member not found'));
      expect(await loansRepository.readAll()).toEqual([]);
      expect(await booksRepository.findById(book.id)).toEqual(book);
    });
  });

  describe('aturan stok (409)', () => {
    test('salinan terakhir bisa dipinjam, permintaan berikutnya ditolak', async () => {
      const book = await createBook({ totalCopies: 1, availableCopies: 1 });
      const first = await createMember();
      const second = await createMember({ email: 'siti@example.com' });

      const accepted = await request(app).post(URL).send({ bookId: book.id, memberId: first.id });
      const rejected = await request(app).post(URL).send({ bookId: book.id, memberId: second.id });

      expect(accepted.status).toBe(201);
      expect(rejected.status).toBe(409);
      expect(rejected.body).toEqual(failure('No copies of this book are available'));
      expect(await loansRepository.readAll()).toEqual([accepted.body.data]);
      expect((await booksRepository.findById(book.id)).availableCopies).toBe(0);
    });
  });

  describe('batas 3 pinjaman aktif per anggota (409)', () => {
    test('mengizinkan pinjaman aktif ketiga', async () => {
      const book = await createBook();
      const member = await createMember();
      await createLoans(member.id, 2);

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });

      expect(response.status).toBe(201);
      expect(await loansRepository.readAll()).toHaveLength(3);
    });

    test('menolak pinjaman aktif keempat tanpa mengurangi stok', async () => {
      const book = await createBook();
      const member = await createMember();
      await createLoans(member.id, 3);

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });

      expect(response.status).toBe(409);
      expect(response.body).toEqual(failure('A member cannot have more than 3 active loans'));
      expect(await loansRepository.readAll()).toHaveLength(3);
      expect(await booksRepository.findById(book.id)).toEqual(book);
    });

    test('tidak menghitung pinjaman yang sudah dikembalikan', async () => {
      const book = await createBook();
      const member = await createMember();
      await createLoans(member.id, 3, 'returned');

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });

      expect(response.status).toBe(201);
    });

    test('tidak menghitung pinjaman milik anggota lain', async () => {
      const book = await createBook();
      const member = await createMember();
      const other = await createMember({ email: 'siti@example.com' });
      await createLoans(other.id, 3);

      const response = await request(app).post(URL).send({ bookId: book.id, memberId: member.id });

      expect(response.status).toBe(201);
    });
  });
});
