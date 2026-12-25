// Menjalankan koleksi Postman bawaan secara berurutan dan membandingkan status dengan yang tertulis di nama permintaan.
// Data diarahkan ke folder sementara. Pakai: node bukti/tahap-4/jalankan-postman.mjs
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app } from '../../src/app.js';
import { booksRepository, loansRepository, membersRepository } from '../../src/data/repositories.js';

const dir = await mkdtemp(join(tmpdir(), 'postman-'));
booksRepository.filePath = join(dir, 'books.json');
membersRepository.filePath = join(dir, 'members.json');
loansRepository.filePath = join(dir, 'loans.json');
const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const koleksi = JSON.parse(await readFile(new URL('../../postman/Library Management API.postman_collection.json', import.meta.url)));
const vars = Object.fromEntries((koleksi.variable ?? []).map((v) => [v.key, v.value]));
vars.baseUrl = `http://localhost:${server.address().port}/api/v1`;
const isi = (s) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `(kosong:${k})`);
const daftar = [];
(function telusuri(items, p) { for (const x of items) x.item ? telusuri(x.item, `${p}${x.name}/`) : daftar.push([p + x.name, x]); })(koleksi.item, '');
let beda = 0;
for (const [nama, x] of daftar) {
  const { method, url, body } = x.request;
  const r = await fetch(isi(url.raw ?? url), { method, headers: { 'content-type': 'application/json' }, body: body?.raw ? isi(body.raw) : undefined, signal: AbortSignal.timeout(4000) });
  const j = await r.json().catch(() => null);
  const skrip = (x.event ?? []).filter((e) => e.listen === 'test').flatMap((e) => e.script.exec).join('\n');
  const set = skrip.match(/code === (\d+)\) pm\.collectionVariables\.set\('(\w+)'/);
  if (set && r.status === Number(set[1])) vars[set[2]] = j.data.id;
  const harap = nama.match(/\((\d{3})/)?.[1];
  const cocok = !harap || Number(harap) === r.status;
  if (!cocok) beda++;
  console.log(`${cocok ? 'cocok' : 'BEDA '} | ${nama} | ${r.status}${j?.error ? ` ${j.error.message}` : ''}`);
}
console.log(`${daftar.length} permintaan, ${beda} tidak sesuai namanya, asersi pm.test: ${JSON.stringify(koleksi).split('pm.test').length - 1}`);
server.close();
process.exit(0);
