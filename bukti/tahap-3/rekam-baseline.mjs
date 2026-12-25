// Merekam respons asli API tanpa mengubah src/.
// Pakai: node bukti/tahap-3/rekam-baseline.mjs <folder-keluaran>
// Isi data/ disimpan dulu lalu dikembalikan persis seperti semula.
import { spawn } from 'node:child_process';
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = resolve(process.argv[2] ?? 'bukti/tahap-3');
const port = process.env.PORT ?? '3111';
const base = `http://localhost:${port}/api/v1`;
const files = ['books', 'members', 'loans'].map((n) => resolve(root, 'data', `${n}.json`));
const saved = await Promise.all(files.map((f) => readFile(f)));
const listTmp = async () => (await readdir(resolve(root, 'data'))).filter((n) => n.endsWith('.tmp'));
const tmpAwal = await listTmp();
const resetData = () => Promise.all(files.map((f) => writeFile(f, '[]\n')));

const records = [];
async function call(endpoint, kasus, method, path, body, opts = {}) {
  const headers = body === undefined ? {} : { 'content-type': opts.type ?? 'application/json' };
  const payload = body === undefined ? undefined : opts.raw ? body : JSON.stringify(body);
  const res = await fetch(base + path, { method, headers, body: payload, signal: AbortSignal.timeout(5000) });
  const text = await res.text();
  let isi = text;
  try { isi = JSON.parse(text); } catch { /* bukan JSON */ }
  records.push({ endpoint, kasus, permintaan: { method, path, body: opts.label ?? body ?? null }, status: res.status, tipe: res.headers.get('content-type'), respons: isi });
  return isi?.data;
}
const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });

const server = spawn(process.execPath, ['src/server.js'], { cwd: root, env: { ...process.env, PORT: port } });
let log = '';
server.stdout.on('data', (d) => { log += d; });
server.stderr.on('data', (d) => { log += d; });

const NONE = '00000000-0000-4000-8000-000000000000';
const buku = (n, x = {}) => ({ title: `Buku ${n}`, author: `Penulis ${n}`, isbn: `978000000000${n}`, category: 'Fiksi', totalCopies: 2, ...x });
const anggota = (n, x = {}) => ({ name: `Anggota ${n}`, email: `anggota${n}@contoh.test`, phone: `080000000${n}`, membershipType: 'student', ...x });

try {
  await resetData();
  for (let i = 0; ; i++) {
    try { await fetch(`${base}/health`, { signal: AbortSignal.timeout(1000) }); break; } catch (e) { if (i > 40) throw e; await new Promise((r) => setTimeout(r, 100)); }
  }
  let E = 'GET /health';
  await call(E, 'sukses', 'GET', '/health');

  E = 'POST /books';
  const b1 = await call(E, 'sukses', 'POST', '/books', buku(1));
  const b2 = await call(E, 'sukses, stok 1', 'POST', '/books', buku(2, { category: 'Sains', totalCopies: 1 }));
  const b3 = await call(E, 'sukses, stok 5', 'POST', '/books', buku(3, { totalCopies: 5 }));
  await call(E, 'ISBN duplikat', 'POST', '/books', buku(1));
  await call(E, 'body kosong {}', 'POST', '/books', {});
  await call(E, 'tanpa body', 'POST', '/books');
  await call(E, 'field asing', 'POST', '/books', buku(4, { availableCopies: 9 }));
  await call(E, 'totalCopies 0', 'POST', '/books', buku(4, { totalCopies: 0 }));
  await call(E, 'ISBN 9 karakter', 'POST', '/books', buku(4, { isbn: '123456789' }));
  await call(E, 'JSON rusak', 'POST', '/books', '{"title":', { raw: true });
  await call(E, 'body di atas 100 kb', 'POST', '/books', buku(4, { title: 'x'.repeat(110000) }), { label: 'title berisi 110000 huruf x' });

  E = 'GET /books';
  await call(E, 'sukses', 'GET', '/books');
  await call(E, 'filter category', 'GET', '/books?category=sains');
  await call(E, 'urut title desc, limit 1, page 2', 'GET', '/books?sortBy=title&order=desc&limit=1&page=2');
  await call(E, 'page melewati akhir', 'GET', '/books?page=99');
  await call(E, 'limit 0', 'GET', '/books?limit=0');
  await call(E, 'limit 101', 'GET', '/books?limit=101');
  await call(E, 'sortBy tidak dikenal', 'GET', '/books?sortBy=warna');
  await call(E, 'order tidak dikenal', 'GET', '/books?order=naik');
  await call(E, 'title ditulis dua kali', 'GET', '/books?title=a&title=b');
  await call(E, 'order ditulis dua kali', 'GET', '/books?order=asc&order=desc');

  E = 'GET /books/:id';
  await call(E, 'sukses', 'GET', `/books/${b1.id}`);
  await call(E, 'id tidak ada', 'GET', `/books/${NONE}`);
  await call(E, 'id bukan UUID', 'GET', '/books/abc');
  await call(E, 'encoding URL rusak', 'GET', '/books/%E0%A4%A');

  E = 'PATCH /books/:id';
  await call(E, 'sukses', 'PATCH', `/books/${b1.id}`, { title: 'Buku 1 revisi' });
  await call(E, 'body kosong {}', 'PATCH', `/books/${b1.id}`, {});
  await call(E, 'ISBN milik buku lain', 'PATCH', `/books/${b1.id}`, { isbn: buku(2).isbn });
  await call(E, 'id tidak ada', 'PATCH', `/books/${NONE}`, { title: 'X' });

  E = 'POST /members';
  const m1 = await call(E, 'sukses, email huruf besar', 'POST', '/members', anggota(1, { email: 'Anggota1@Contoh.TEST' }));
  const m2 = await call(E, 'sukses', 'POST', '/members', anggota(2));
  await call(E, 'email duplikat', 'POST', '/members', anggota(1));
  await call(E, 'email diapit spasi', 'POST', '/members', anggota(3, { email: ' anggota3@contoh.test ' }));
  await call(E, 'membershipType tidak dikenal', 'POST', '/members', anggota(3, { membershipType: 'gold' }));

  E = 'GET /members';
  await call(E, 'sukses', 'GET', '/members');
  await call(E, 'filter name (tidak didukung)', 'GET', '/members?name=tidakada');
  await call(E, 'sortBy tidak dikenal', 'GET', '/members?sortBy=phone');
  E = 'GET /members/:id';
  await call(E, 'sukses', 'GET', `/members/${m1.id}`);
  await call(E, 'id tidak ada', 'GET', `/members/${NONE}`);
  E = 'PATCH /members/:id';
  await call(E, 'sukses', 'PATCH', `/members/${m1.id}`, { phone: '0811' });
  await call(E, 'email milik anggota lain', 'PATCH', `/members/${m1.id}`, { email: anggota(2).email });
  await call(E, 'body kosong {}', 'PATCH', `/members/${m1.id}`, {});
  await call(E, 'id tidak ada', 'PATCH', `/members/${NONE}`, { phone: '1' });

  E = 'POST /loans';
  const l1 = await call(E, 'sukses, menghabiskan stok buku 2', 'POST', '/loans', { bookId: b2.id, memberId: m1.id });
  await call(E, 'stok habis', 'POST', '/loans', { bookId: b2.id, memberId: m2.id });
  const l2 = await call(E, 'sukses, pinjaman ke-2', 'POST', '/loans', { bookId: b3.id, memberId: m1.id });
  await call(E, 'sukses, pinjaman ke-3, buku sama', 'POST', '/loans', { bookId: b3.id, memberId: m1.id });
  await call(E, 'pinjaman ke-4', 'POST', '/loans', { bookId: b3.id, memberId: m1.id });
  await call(E, 'bookId bukan UUID', 'POST', '/loans', { bookId: 'abc', memberId: m1.id });
  await call(E, 'buku tidak ada', 'POST', '/loans', { bookId: NONE, memberId: m1.id });
  await call(E, 'anggota tidak ada', 'POST', '/loans', { bookId: b3.id, memberId: NONE });
  await call('PATCH /books/:id', 'totalCopies di bawah jumlah dipinjam', 'PATCH', `/books/${b3.id}`, { totalCopies: 1 });
  await call('PATCH /books/:id', 'totalCopies dinaikkan saat dipinjam', 'PATCH', `/books/${b3.id}`, { totalCopies: 6 });

  // Pinjaman l1 dibuat terlambat 2,5 hari dengan mengubah berkas data (cara yang disebut README asli).
  const loans = JSON.parse(await readFile(files[2], 'utf8'));
  loans.find((l) => l.id === l1.id).dueAt = new Date(Date.now() - 2.5 * 86400000).toISOString();
  await writeFile(files[2], `${JSON.stringify(loans, null, 2)}\n`);

  E = 'GET /loans';
  await call(E, 'sukses', 'GET', '/loans');
  await call(E, 'overdue=true', 'GET', '/loans?overdue=true');
  await call(E, 'status=returned, belum ada', 'GET', '/loans?status=returned');
  await call(E, 'status tidak dikenal', 'GET', '/loans?status=ngawur');
  E = 'POST /loans/:id/return';
  await call(E, 'terlambat 2,5 hari', 'POST', `/loans/${l1.id}/return`);
  await call(E, 'tepat waktu', 'POST', `/loans/${l2.id}/return`);
  await call(E, 'dikembalikan dua kali', 'POST', `/loans/${l1.id}/return`);
  await call(E, 'id tidak ada', 'POST', `/loans/${NONE}/return`);

  E = 'DELETE /books/:id';
  await call(E, 'masih dipinjam', 'DELETE', `/books/${b3.id}`);
  await call(E, 'sukses, punya riwayat pinjaman selesai', 'DELETE', `/books/${b2.id}`);
  await call(E, 'id tidak ada', 'DELETE', `/books/${b2.id}`);
  E = 'DELETE /members/:id';
  await call(E, 'masih meminjam', 'DELETE', `/members/${m1.id}`);
  await call(E, 'sukses', 'DELETE', `/members/${m2.id}`);
  await call(E, 'id tidak ada', 'DELETE', `/members/${m2.id}`);

  E = '(rute tidak terdaftar)';
  await call(E, 'GET satu pinjaman', 'GET', `/loans/${l2.id}`);
  await call(E, 'PUT buku', 'PUT', `/books/${b1.id}`, { title: 'X' });

  // Hasil uji paralel bisa berbeda tiap kali, jadi disimpan terpisah.
  const paralel = [];
  const total = async (p) => (await (await fetch(`${base}${p}`)).json()).data;
  for (let putaran = 1; putaran <= 5; putaran++) {
    await resetData();
    const s1 = await Promise.all(Array.from({ length: 10 }, (_, i) => post('/books', buku(i)).then((r) => r.status)));
    paralel.push(`[${putaran}] 10 POST /books paralel: status ${s1.join(',')} | buku tersimpan: ${(await total('/books')).pagination.total}`);
    await resetData();
    const b = (await (await post('/books', buku(1, { totalCopies: 1 }))).json()).data;
    const m = (await (await post('/members', anggota(1))).json()).data;
    const s2 = await Promise.all(Array.from({ length: 3 }, () => post('/loans', { bookId: b.id, memberId: m.id }).then((r) => r.status)));
    paralel.push(`[${putaran}] 3 POST /loans paralel, stok 1: status ${s2.join(',')} | pinjaman tersimpan: ${(await total('/loans')).pagination.total}, availableCopies: ${(await total(`/books/${b.id}`)).availableCopies}`);
  }
  paralel.push(`Berkas .tmp yang tertinggal di data/: ${(await listTmp()).length - tmpAwal.length}`);

  await mkdir(out, { recursive: true });
  const ids = new Map();
  const normal = JSON.stringify(records, null, 2)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/g, (id) => { if (id === NONE) return id; if (!ids.has(id)) ids.set(id, `<id-${ids.size + 1}>`); return ids.get(id); })
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g, '<waktu>');
  await writeFile(resolve(out, 'respons-asli.json'), `${JSON.stringify(records, null, 2)}\n`);
  await writeFile(resolve(out, 'respons-normal.json'), `${normal}\n`);
  await writeFile(resolve(out, 'paralel.txt'), `${paralel.join('\n')}\n`);
  await writeFile(resolve(out, 'log-server.txt'), log.replaceAll(root.replaceAll('\\', '\\\\'), '<proyek>').replaceAll(root, '<proyek>').replaceAll(encodeURI(root.replaceAll('\\', '/')), '<proyek>'));
  const rows = records.map((r) => `| ${r.endpoint} | ${r.kasus} | ${r.status} | ${r.respons?.error?.message?.slice(0, 90) ?? ''} |`);
  await writeFile(resolve(out, 'tabel-respons.md'), `| Endpoint | Kasus | Status | Pesan error |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n`);
  console.log(`${records.length} permintaan, ${new Set(records.map((r) => r.endpoint).filter((e) => !e.startsWith('('))).size} endpoint`);
  console.log(paralel.join('\n'));
} finally {
  server.kill();
  await Promise.all(files.map((f, i) => writeFile(f, saved[i])));
  for (const n of await listTmp()) if (!tmpAwal.includes(n)) await unlink(resolve(root, 'data', n));
}
