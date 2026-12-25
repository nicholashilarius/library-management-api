import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, jest } from '@jest/globals';
import request from 'supertest';
import { app } from '../../src/app.js';
import { booksRepository, loansRepository, membersRepository } from '../../src/data/repositories.js';

export const API = '/api/v1';
export const BOOK_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_BOOK_ID = '22222222-2222-4222-8222-222222222222';
export const MEMBER_ID = '33333333-3333-4333-8333-333333333333';
export const OTHER_MEMBER_ID = '44444444-4444-4444-8444-444444444444';
export const LOAN_ID = '55555555-5555-4555-8555-555555555551';
export const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const OLD_TIME = '2025-12-01T00:00:00.000Z';

const repositories = { books: booksRepository, members: membersRepository, loans: loansRepository };

// Mengarahkan penyimpanan ke folder sementara baru untuk setiap tes, sehingga data/ tidak tersentuh.
export function isolateData() {
  const originalPaths = Object.fromEntries(Object.entries(repositories).map(([name, repository]) => [name, repository.filePath]));
  let directory;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'library-api-'));
    for (const [name, repository] of Object.entries(repositories)) repository.filePath = join(directory, `${name}.json`);
    await seed();
  });

  afterEach(async () => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    for (const [name, repository] of Object.entries(repositories)) repository.filePath = originalPaths[name];
    await rm(directory, { recursive: true, force: true });
  });
}

export const makeBook = (overrides = {}) => ({
  id: BOOK_ID, createdAt: OLD_TIME, updatedAt: OLD_TIME, title: 'Laskar Pelangi', author: 'Andrea Hirata',
  isbn: '9789793062792', category: 'Novel', totalCopies: 5, availableCopies: 5, ...overrides,
});
export const makeMember = (overrides = {}) => ({
  id: MEMBER_ID, createdAt: OLD_TIME, updatedAt: OLD_TIME, name: 'Budi', email: 'budi@example.com',
  phone: '0800000000', membershipType: 'standard', ...overrides,
});
export const makeLoan = (number, overrides = {}) => ({
  id: `55555555-5555-4555-8555-55555555555${number}`, createdAt: OLD_TIME, updatedAt: OLD_TIME,
  bookId: OTHER_BOOK_ID, memberId: MEMBER_ID, issuedAt: OLD_TIME, dueAt: '2025-12-15T00:00:00.000Z',
  returnedAt: null, status: 'active', lateFee: null, ...overrides,
});
export const makeReturnedLoan = (number, overrides = {}) => makeLoan(number, {
  status: 'returned', returnedAt: '2025-12-10T00:00:00.000Z', overdueDays: 0, lateFee: 0, ...overrides,
});

export async function seed({ books = [], members = [], loans = [] } = {}) {
  await writeFile(booksRepository.filePath, JSON.stringify(books));
  await writeFile(membersRepository.filePath, JSON.stringify(members));
  await writeFile(loansRepository.filePath, JSON.stringify(loans));
}
export const readRows = async (name) => JSON.parse(await readFile(repositories[name].filePath, 'utf8'));
export const readAllData = async () => ({ books: await readRows('books'), members: await readRows('members'), loans: await readRows('loans') });

export function send(method, path, body) {
  const pending = request(app)[method](`${API}${path}`);
  return body === undefined ? pending : pending.send(body);
}
export const sendRawJson = (method, path, text) => request(app)[method](`${API}${path}`).set('Content-Type', 'application/json').send(text);

export const failure = (message, details = null) => ({ success: false, data: null, error: { message, details } });
export const success = (data) => ({ success: true, data, error: null });

// Memastikan permintaan gagal dengan status dan pesan yang tepat, dan data yang tersimpan tidak berubah.
export async function expectRejected(pending, status, message, details = null) {
  const before = await readAllData();
  const response = await pending;
  expect(response.status).toBe(status);
  expect(response.body).toEqual(failure(message, details));
  expect(await readAllData()).toEqual(before);
}

// Memastikan jawaban 500 dan menahan log error yang memang diharapkan.
export async function expectServerError(pending) {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  await expectRejected(pending, 500, 'An unexpected error occurred');
  expect(consoleError).toHaveBeenCalledTimes(1);
}

// Hanya Date yang dipalsukan, supaya operasi jaringan dan berkas tetap berjalan.
export function freezeDate(isoDate) {
  jest.useFakeTimers({
    now: new Date(isoDate),
    doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
  });
}
