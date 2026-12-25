// Menilai hasil percobaan sesuai kriteria.md.
// Pakai: node bukti/tahap-5/nilai.mjs <folder-eksperimen>
// Folder itu berisi x1 (A, tanpa konteks) dan x2 (B, dengan konteks).
// Setiap pemeriksaan berjalan di salinan sendiri, jadi hasil agen tidak diubah.
import { spawn } from 'node:child_process';
import { cp, mkdir, readFile, readdir, symlink, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';

const eks = resolve(process.argv[2]);
const kerja = join(eks, `kerja-${Date.now()}`);
await mkdir(kerja);
await symlink(join(eks, 'x1', 'node_modules'), join(kerja, 'node_modules'), 'junction');
const jest = join(eks, 'x1', 'node_modules', 'jest', 'bin', 'jest.js');

const SVC = 'src/services/library-service.js';
const SCH = 'src/validation/schemas.js';
const ganti = (berkas, dari, ke) => ({ berkas, ubah: (s) => { if (s.split(dari).length !== 2) throw new Error(`pola tidak unik: ${dari}`); return s.replace(dari, () => ke); } });
const mutan = [
  ['stok habis tetap boleh', ganti(SVC, 'book.availableCopies < 1', 'book.availableCopies < 0')],
  ['batas 3 menjadi 4', ganti(SVC, 'activeLoans.length >= 3', 'activeLoans.length >= 4')],
  ['batas 3 menjadi 2', ganti(SVC, 'activeLoans.length >= 3', 'activeLoans.length >= 2')],
  ['pinjaman kembali ikut dihitung', ganti(SVC, 'filter((loan) => loan.memberId === memberId && loan.status === ACTIVE)', 'filter((loan) => loan.memberId === memberId)')],
  ['pinjaman anggota lain ikut dihitung', ganti(SVC, 'filter((loan) => loan.memberId === memberId && loan.status === ACTIVE)', 'filter((loan) => loan.status === ACTIVE)')],
  ['jatuh tempo 15 hari', ganti(SVC, 'dueAt.getDate() + 14', 'dueAt.getDate() + 15')],
  ['stok tidak berkurang', ganti(SVC, 'availableCopies: book.availableCopies - 1', 'availableCopies: book.availableCopies')],
  ['anggota tidak diperiksa', ganti(SVC, 'await this.getMember(memberId);', '')],
  ['field asing diterima', ganti(SCH, "memberId: z.uuid('Member ID must be a valid UUID') }).strict()", "memberId: z.uuid('Member ID must be a valid UUID') })")],
  ['urutan stok dan batas ditukar', { berkas: SVC, ubah: (s) => {
    const stok = s.match(/^.*book\.availableCopies < 1.*\r?\n/m)[0];
    const batas = s.match(/^.*activeLoans\.length >= 3.*\r?\n/m)[0];
    return s.replace(stok, '').replace(batas, () => batas + stok);
  } }],
];

async function salin(asal, nama) {
  const dir = join(kerja, nama);
  await cp(asal, dir, { recursive: true, filter: (p) => basename(p) !== 'node_modules' });
  return dir;
}
function jalankan(dir, extra = []) {
  return new Promise((selesai) => {
    const p = spawn(process.execPath, ['--experimental-vm-modules', '--no-warnings', jest, '--rootDir', dir, '--json', '--runInBand', ...extra], { cwd: dir, timeout: 40000 });
    let out = ''; let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (kode) => {
      try { const j = JSON.parse(out.slice(out.indexOf('{'))); selesai({ kode, lulus: j.numPassedTests, gagal: j.numFailedTests, total: j.numTotalTests, hasil: j.testResults }); } catch { selesai({ kode, lulus: 0, gagal: -1, total: 0, hasil: [], err: err.slice(-600) }); }
    });
  });
}
const isiData = async (dir) => {
  const nama = (await readdir(join(dir, 'data'))).sort();
  return JSON.stringify(await Promise.all(nama.map(async (n) => [n, await readFile(join(dir, 'data', n), 'utf8')])));
};
const sumber = async (dir) => {
  const nama = (await readdir(join(dir, 'src'), { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).sort();
  return JSON.stringify(await Promise.all(nama.map(async (n) => [n.slice(dir.length), (await readFile(n, 'utf8')).replaceAll('\r\n', '\n')])));
};

const tugas = [];
const catat = {};
for (const [label, folder] of [['A', 'x1'], ['B', 'x2']]) {
  const asal = join(eks, folder);
  const c = catat[label] = { mutan: [], acak: [] };
  tugas.push(async () => {
    const d = await salin(asal, `${label}-normal`);
    const awal = await isiData(d);
    c.normal = await jalankan(d);
    c.dataUtuh = awal === await isiData(d);
    c.sumber = await sumber(d);
  });
  tugas.push(async () => {
    const d = await salin(asal, `${label}-data-lain`);
    const w = '2026-01-01T00:00:00.000Z';
    await writeFile(join(d, 'data/books.json'), JSON.stringify([{ id: '11111111-1111-4111-8111-111111111111', createdAt: w, updatedAt: w, title: 'Lama', author: 'Lama', isbn: '9999999999', category: 'Lama', totalCopies: 1, availableCopies: 0 }]));
    await writeFile(join(d, 'data/members.json'), JSON.stringify([{ id: '22222222-2222-4222-8222-222222222222', createdAt: w, updatedAt: w, name: 'Lama', email: 'lama@contoh.test', phone: '1', membershipType: 'standard' }]));
    await writeFile(join(d, 'data/loans.json'), JSON.stringify([{ id: '33333333-3333-4333-8333-333333333333', createdAt: w, updatedAt: w, bookId: '11111111-1111-4111-8111-111111111111', memberId: '22222222-2222-4222-8222-222222222222', issuedAt: w, dueAt: w, returnedAt: null, status: 'active', lateFee: null }]));
    const awal = await isiData(d);
    c.dataLain = await jalankan(d);
    c.dataLainUtuh = awal === await isiData(d);
  });
  for (const seed of [1, 2, 3]) tugas.push(async () => { c.acak.push(await jalankan(await salin(asal, `${label}-acak-${seed}`), ['--randomize', `--seed=${seed}`])); });
  mutan.forEach(([nama, m], i) => tugas.push(async () => {
    const d = await salin(asal, `${label}-mutan-${i + 1}`);
    const f = join(d, m.berkas);
    const s = await readFile(f, 'utf8');
    const t = m.ubah(s);
    if (t === s) throw new Error(`mutan ${nama} tidak mengubah kode`);
    await writeFile(f, t);
    const r = await jalankan(d);
    c.mutan[i] = { nama, terdeteksi: r.gagal > 0, gagal: r.hasil.flatMap((h) => h.assertionResults).filter((a) => a.status === 'failed').map((a) => a.title), rusak: r.gagal < 0 ? r.err : null };
  }));
}
const antre = [...tugas];
await Promise.all(Array.from({ length: 4 }, async () => { while (antre.length) await antre.shift()(); }));

for (const [label, c] of Object.entries(catat)) {
  console.log(`\n===== ${label} (${label === 'A' ? 'tanpa' : 'dengan'} konteks) =====`);
  console.log(`tes lulus: ${c.normal.lulus}/${c.normal.total}${c.normal.err ? ` | ${c.normal.err}` : ''}`);
  for (const a of c.normal.hasil.flatMap((h) => h.assertionResults)) console.log(`  [${a.status}] ${a.fullName}`);
  console.log(`src/ sama dengan salinan lain: ${c.sumber === catat[label === 'A' ? 'B' : 'A'].sumber}`);
  console.log(`data/ utuh setelah tes: ${c.dataUtuh}`);
  console.log(`dengan data/ berisi data lain: lulus ${c.dataLain.lulus}/${c.dataLain.total}, data utuh: ${c.dataLainUtuh}`);
  console.log(`urutan acak 3 kali: ${c.acak.map((r) => `${r.lulus}/${r.total}`).join(', ')}`);
  console.log(`mutan terdeteksi: ${c.mutan.filter((m) => m.terdeteksi).length}/${c.mutan.length}`);
  c.mutan.forEach((m, i) => console.log(`  ${String(i + 1).padStart(2)}. ${m.terdeteksi ? 'TERDETEKSI' : 'LOLOS     '} ${m.nama}${m.rusak ? ` | GAGAL JALAN: ${m.rusak}` : ''}${m.gagal.length ? ` <- ${m.gagal.join(' ; ')}` : ''}`));
}
