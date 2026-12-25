import { describe, expect, test } from '@jest/globals';
import {
  MEMBER_ID, OTHER_MEMBER_ID, UNKNOWN_ID, UUID_PATTERN,
  expectRejected, freezeDate, isolateData, makeLoan, makeMember, makeReturnedLoan, readRows, seed, send, success,
} from './bantuan/data-uji.js';

isolateData();

const newMember = (overrides = {}) => ({ name: 'Siti', email: 'siti@example.com', phone: '0812', membershipType: 'student', ...overrides });
const otherMember = () => makeMember({ id: OTHER_MEMBER_ID, name: 'Ani', email: 'ani@example.com' });

describe('GET /members', () => {
  test('mengurutkan dan membagi hasil per halaman', async () => {
    await seed({ members: [makeMember(), otherMember()] });

    const response = await send('get', '/members?sortBy=name&limit=1');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success({ items: [otherMember()], pagination: { page: 1, limit: 1, total: 2, totalPages: 2 } }));
  });

  test('mengabaikan filter name (perilaku aktual)', async () => {
    await seed({ members: [makeMember(), otherMember()] });

    const response = await send('get', '/members?name=tidakada');

    expect(response.body.data.items).toHaveLength(2);
  });

  test('menolak sortBy=phone dengan 400', async () => {
    await expectRejected(send('get', '/members?sortBy=phone'), 400, 'Invalid query parameters',
      [{ field: 'sortBy', message: 'Must be one of: name, email, membershipType, createdAt' }]);
  });
});

describe('POST /members', () => {
  test('menyimpan anggota dengan email huruf kecil', async () => {
    freezeDate('2026-01-25T08:30:00.000Z');

    const response = await send('post', '/members', newMember({ email: 'Siti@Example.COM' }));

    expect(response.status).toBe(201);
    expect(response.body).toEqual(success({
      ...newMember(), id: expect.stringMatching(UUID_PATTERN), createdAt: '2026-01-25T08:30:00.000Z', updatedAt: '2026-01-25T08:30:00.000Z',
    }));
    expect(await readRows('members')).toEqual([response.body.data]);
  });

  test.each([['budi@example.com', 'BUDI@example.com'], ['BUDI@example.com', 'budi@example.com']])('menolak email yang sudah dipakai tanpa membedakan huruf besar: %s dan %s', async (stored, sent) => {
    await seed({ members: [makeMember({ email: stored })] });
    await expectRejected(send('post', '/members', newMember({ email: sent })), 409, 'A member with this email already exists');
  });

  test.each(['standard', 'premium', 'student'])('menerima membershipType %s', async (membershipType) => {
    const response = await send('post', '/members', newMember({ membershipType }));

    expect(response.status).toBe(201);
    expect(response.body.data.membershipType).toBe(membershipType);
  });

  test.each([
    ['email tidak sah', { email: 'bukan-email' }, 'email', 'Enter a valid email address'],
    ['email diapit spasi (perilaku aktual)', { email: ' siti@example.com ' }, 'email', 'Enter a valid email address'],
    ['membershipType tidak dikenal', { membershipType: 'gold' }, 'membershipType', 'Membership type must be standard, premium, or student'],
    ['nama kosong', { name: '' }, 'name', 'Name is required'],
    ['telepon kosong', { phone: '' }, 'phone', 'Phone is required'],
    ['field asing', { umur: 20 }, 'body', expect.stringContaining('umur')],
  ])('menolak %s dengan 400', async (_name, overrides, field, message) => {
    await expectRejected(send('post', '/members', newMember(overrides)), 400, 'Request validation failed', [{ field, message }]);
  });
});

describe('GET /members/:id', () => {
  test('mengembalikan anggota yang diminta', async () => {
    await seed({ members: [makeMember(), otherMember()] });

    const response = await send('get', `/members/${OTHER_MEMBER_ID}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success(otherMember()));
  });

  test('menjawab 404 bila anggota tidak ada', async () => {
    await seed({ members: [makeMember()] });
    await expectRejected(send('get', `/members/${UNKNOWN_ID}`), 404, 'Member not found');
  });
});

describe('PATCH /members/:id', () => {
  test('mengubah hanya field yang dikirim', async () => {
    freezeDate('2026-01-25T08:30:00.000Z');
    await seed({ members: [makeMember(), otherMember()] });

    const response = await send('patch', `/members/${MEMBER_ID}`, { phone: '0899' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success({ ...makeMember(), phone: '0899', updatedAt: '2026-01-25T08:30:00.000Z' }));
    expect(await readRows('members')).toEqual([response.body.data, otherMember()]);
  });

  test('menolak email milik anggota lain', async () => {
    await seed({ members: [makeMember(), otherMember()] });
    await expectRejected(send('patch', `/members/${MEMBER_ID}`, { email: 'ANI@example.com' }), 409, 'A member with this email already exists');
  });

  test.each([['email baru yang belum dipakai', 'budi.baru@example.com'], ['email sendiri', 'budi@example.com']])('menerima %s', async (_name, email) => {
    await seed({ members: [makeMember(), otherMember()] });

    const response = await send('patch', `/members/${MEMBER_ID}`, { email });

    expect(response.status).toBe(200);
    expect((await readRows('members')).map((member) => member.email)).toEqual([email, 'ani@example.com']);
  });

  test('menolak body kosong', async () => {
    await seed({ members: [makeMember()] });
    await expectRejected(send('patch', `/members/${MEMBER_ID}`, {}), 400, 'Request validation failed',
      [{ field: 'body', message: 'Provide at least one field to update' }]);
  });

  test('menjawab 404 bila anggota tidak ada', async () => {
    await expectRejected(send('patch', `/members/${UNKNOWN_ID}`, { phone: '1' }), 404, 'Member not found');
  });
});

describe('DELETE /members/:id', () => {
  test('menghapus hanya anggota yang diminta dan menjawab 204 tanpa isi', async () => {
    await seed({ members: [makeMember(), otherMember()], loans: [makeReturnedLoan(1), makeLoan(2, { memberId: OTHER_MEMBER_ID })] });

    const response = await send('delete', `/members/${MEMBER_ID}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await readRows('members')).toEqual([otherMember()]);
  });

  test('menolak bila anggota masih meminjam', async () => {
    await seed({ members: [makeMember()], loans: [makeLoan(1)] });
    await expectRejected(send('delete', `/members/${MEMBER_ID}`), 409, 'A member with active loans cannot be deleted');
  });

  test('menjawab 404 bila anggota tidak ada', async () => {
    await seed({ members: [makeMember()] });
    await expectRejected(send('delete', `/members/${UNKNOWN_ID}`), 404, 'Member not found');
  });
});
