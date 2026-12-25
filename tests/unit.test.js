// Unit test untuk fungsi dan kelas yang diuji langsung, tanpa lewat HTTP.
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { z } from 'zod';
import { JsonRepository } from '../src/data/json-repository.js';
import { booksRepository, loansRepository, membersRepository } from '../src/data/repositories.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { AppError } from '../src/utils/app-error.js';
import { paginateAndSort } from '../src/utils/pagination.js';
import { validate } from '../src/utils/validate.js';

describe('paginateAndSort', () => {
  const items = [{ n: 10, t: 'b' }, { n: 9, t: 'C' }, { n: null, t: 'a' }];

  test('mengurutkan angka sebagai angka dan menaruh null lebih dulu', () => {
    expect(paginateAndSort(items, { sortBy: 'n' }, ['n']).items.map((item) => item.n)).toEqual([null, 9, 10]);
  });

  test.each([
    ['0 dan null', [0, null]], ['null dan 0', [null, 0]], ['teks dan null', ['a', null]], ['null dan teks', [null, 'a']],
  ])('menaruh null lebih dulu: %s', (_name, values) => {
    const rows = values.map((n) => ({ n }));
    expect(paginateAndSort(rows, { sortBy: 'n' }, ['n']).items[0].n).toBeNull();
  });

  test('mengurutkan teks tanpa membedakan huruf besar', () => {
    expect(paginateAndSort(items, { sortBy: 't', order: 'DESC' }, ['t']).items.map((item) => item.t)).toEqual(['C', 'b', 'a']);
  });

  test('mempertahankan urutan asal untuk teks yang hanya berbeda huruf besar', () => {
    const rows = [{ t: 'A', no: 1 }, { t: 'a', no: 2 }, { t: 'A', no: 3 }];
    expect(paginateAndSort(rows, { sortBy: 't' }, ['t']).items.map((item) => item.no)).toEqual([1, 2, 3]);
  });

  test.each([
    ['page', { page: '0', limit: '0', sortBy: 'x', order: 'y' }],
    ['limit', { limit: '0', sortBy: 'x', order: 'y' }],
    ['sortBy', { sortBy: 'x', order: 'y' }],
  ])('melaporkan %s lebih dulu bila beberapa parameter salah', (field, query) => {
    expect(() => paginateAndSort(items, query, ['n'])).toThrow(expect.objectContaining({ details: [expect.objectContaining({ field })] }));
  });

  test('tidak mengubah array asal', () => {
    const source = [{ n: 2 }, { n: 1 }];
    paginateAndSort(source, { sortBy: 'n' }, ['n']);
    expect(source).toEqual([{ n: 2 }, { n: 1 }]);
  });

  test('mengembalikan items kosong untuk halaman yang melewati akhir', () => {
    expect(paginateAndSort(items, { page: '5', limit: '2', sortBy: 'n' }, ['n'])).toEqual({
      items: [], pagination: { page: 5, limit: 2, total: 3, totalPages: 2 },
    });
  });

  test.each([['1', 1], ['100', 100]])('menerima limit di batas: %s', (limit, expected) => {
    expect(paginateAndSort(items, { limit, sortBy: 'n' }, ['n']).pagination.limit).toBe(expected);
  });

  test.each([{ page: '1.5' }, { page: '-1' }, { page: '' }, { limit: '0' }, { limit: 'abc' }])('menolak %j', (query) => {
    expect(() => paginateAndSort(items, { sortBy: 'n', ...query }, ['n'])).toThrow(expect.objectContaining({
      status: 400, details: [expect.objectContaining({ field: Object.keys(query)[0] })],
    }));
  });
});

describe('JsonRepository', () => {
  let directory;
  let repository;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'library-repo-'));
    repository = new JsonRepository(join(directory, 'baru', 'items.json'));
  });
  afterEach(() => rm(directory, { recursive: true, force: true }));

  test('membaca berkas yang belum ada sebagai daftar kosong', async () => {
    expect(await repository.readAll()).toEqual([]);
  });

  test('membuat folder, menyimpan data, dan tidak meninggalkan berkas .tmp', async () => {
    const created = await repository.create({ name: 'A' });

    expect(JSON.parse(await readFile(repository.filePath, 'utf8'))).toEqual([created]);
    expect(await readdir(join(directory, 'baru'))).toEqual(['items.json']);
  });

  test('mengembalikan null saat mencari, mengubah, atau menghapus id yang tidak ada', async () => {
    const created = await repository.create({ name: 'A' });

    expect(await repository.findById('x')).toBeNull();
    expect(await repository.update('x', { name: 'B' })).toBeNull();
    expect(await repository.delete('x')).toBeNull();
    expect(await repository.readAll()).toEqual([created]);
  });

  test.each([['JSON rusak', '{rusak', SyntaxError], ['bukan array', '{}', 'Expected a JSON array']])('melempar error bila isi berkas %s', async (_name, contents, error) => {
    const file = join(directory, 'rusak.json');
    await writeFile(file, contents);
    await expect(new JsonRepository(file).readAll()).rejects.toThrow(error);
  });
});

test('repository bawaan menyimpan ke folder data/ di akar proyek', () => {
  const data = resolve(fileURLToPath(new URL('../data', import.meta.url)));
  expect([booksRepository, membersRepository, loansRepository].map((item) => item.filePath))
    .toEqual([join(data, 'books.json'), join(data, 'members.json'), join(data, 'loans.json')]);
});

test('validate menyebut letak field bertingkat dengan titik', () => {
  const schema = z.object({ alamat: z.object({ kota: z.string() }) });
  expect(() => validate(schema, { alamat: { kota: 1 } })).toThrow(expect.objectContaining({
    status: 400, details: [{ field: 'alamat.kota', message: expect.any(String) }],
  }));
});

describe('errorHandler', () => {
  const makeResponse = () => {
    const response = { headersSent: false, status: jest.fn(() => response), json: jest.fn(() => response) };
    return response;
  };
  afterEach(() => { jest.restoreAllMocks(); });

  test('meneruskan status, pesan, dan rincian AppError tanpa mencatatnya ke log', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const response = makeResponse();
    errorHandler(new AppError(409, 'Bentrok', [{ field: 'x', message: 'y' }]), {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({ success: false, data: null, error: { message: 'Bentrok', details: [{ field: 'x', message: 'y' }] } });
    expect(consoleError).not.toHaveBeenCalled();
  });

  test.each([
    ['SyntaxError biasa', new SyntaxError('x')],
    ['SyntaxError berstatus 400 tanpa body', Object.assign(new SyntaxError('x'), { status: 400 })],
    ['error lain berstatus 400 dengan body', Object.assign(new TypeError('x'), { status: 400, body: '{' })],
  ])('tidak menganggap %s sebagai JSON rusak dari klien', (_name, error) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const response = makeResponse();
    errorHandler(error, {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(500);
  });

  test('menyembunyikan pesan error yang tidak dikenal', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const response = makeResponse();
    const error = new Error('rahasia');
    errorHandler(error, {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ success: false, data: null, error: { message: 'An unexpected error occurred', details: null } });
    expect(consoleError).toHaveBeenCalledWith(error);
  });

  test('menyerahkan ke Express bila respons sudah terkirim', () => {
    const response = { ...makeResponse(), headersSent: true };
    const next = jest.fn();
    const error = new Error('terlambat');
    errorHandler(error, {}, response, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(response.status).not.toHaveBeenCalled();
  });
});
