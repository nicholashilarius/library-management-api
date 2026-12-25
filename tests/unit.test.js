// Unit test untuk fungsi dan kelas yang diuji langsung, tanpa lewat HTTP.
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { JsonRepository } from '../src/data/json-repository.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { AppError } from '../src/utils/app-error.js';
import { paginateAndSort } from '../src/utils/pagination.js';

describe('paginateAndSort', () => {
  const items = [{ n: 10, t: 'b' }, { n: 9, t: 'C' }, { n: null, t: 'a' }];

  test('mengurutkan angka sebagai angka dan menaruh null lebih dulu', () => {
    expect(paginateAndSort(items, { sortBy: 'n' }, ['n']).items.map((item) => item.n)).toEqual([null, 9, 10]);
  });

  test('mengurutkan teks tanpa membedakan huruf besar', () => {
    expect(paginateAndSort(items, { sortBy: 't', order: 'DESC' }, ['t']).items.map((item) => item.t)).toEqual(['C', 'b', 'a']);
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

  test.each([['JSON rusak', '{rusak'], ['bukan array', '{}']])('melempar error bila isi berkas %s', async (_name, contents) => {
    const file = join(directory, 'rusak.json');
    await writeFile(file, contents);
    await expect(new JsonRepository(file).readAll()).rejects.toThrow();
  });
});

describe('errorHandler', () => {
  const makeResponse = () => {
    const response = { headersSent: false, status: jest.fn(() => response), json: jest.fn(() => response) };
    return response;
  };
  afterEach(() => { jest.restoreAllMocks(); });

  test('meneruskan status, pesan, dan rincian AppError', () => {
    const response = makeResponse();
    errorHandler(new AppError(409, 'Bentrok', [{ field: 'x', message: 'y' }]), {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({ success: false, data: null, error: { message: 'Bentrok', details: [{ field: 'x', message: 'y' }] } });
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
