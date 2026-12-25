// Uji mutasi: merusak src/ satu per satu di salinan proyek, lalu memeriksa apakah ada tes yang gagal.
// Pakai: node bukti/tahap-7/mutasi.mjs <folder-kerja-sementara> [dasar|tambahan] [berkas atau berkas:baris, dipisah koma]
// dasar: operator, angka, teks, kondisi, pernyataan. tambahan: properti objek dihapus, urutan pemeriksaan ditukar.
// Proyek asli hanya dibaca. Yang dirusak adalah salinannya di folder kerja.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { cp, mkdir, readFile, readdir, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { parse } = createRequire(join(root, 'package.json'))('@babel/parser');
const kerja = join(resolve(process.argv[2]), `mutasi-${Date.now()}`);
const kelompok = process.argv[3] ?? 'dasar';
const filter = (process.argv[4] ?? '').split(',').map((f) => f.split(':'));
// Lebih dari 3 proses Jest sekaligus membuat memori laptop habis dan prosesnya berhenti paksa.
const PEKERJA = 3;
// server.js hanya membuka port, swagger.js hanya memasang dokumen.
const DILEWATI = ['server.js', 'swagger.js'];

const TUKAR = { '<': '<=', '<=': '<', '>': '>=', '>=': '>', '===': '!==', '!==': '===', '+': '-', '-': '+', '*': '/', '/': '*', '&&': '||', '||': '&&', '??': '&&' };
const HAPUS_PANGGILAN = ['trim', 'toLowerCase', 'toLocaleLowerCase', 'strict', 'int', 'min', 'max', 'filter', 'refine', 'partial'];

function buatMutan(kode) {
  const hasil = [];
  const tambah = (node, ganti, jenis) => {
    const asli = kode.slice(node.start, node.end);
    if (asli !== ganti) hasil.push({ start: node.start, end: node.end, ganti, jenis, baris: node.loc.start.line, asli: asli.replace(/\s+/g, ' ').slice(0, 90) });
  };
  (function telusuri(node, induk) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'ImportDeclaration') return;
    if (kelompok === 'tambahan') {
      if (node.type === 'ObjectExpression') node.properties.forEach((p, i) => {
        const berikut = node.properties[i + 1];
        const koma = berikut ? null : kode.slice(p.end).match(/^\s*,/);
        tambah({ start: p.start, end: berikut ? berikut.start : p.end + (koma?.[0].length ?? 0), loc: p.loc }, '', 'properti dihapus');
      });
      if (node.type === 'BlockStatement') node.body.forEach((a, i) => {
        const b = node.body[i + 1];
        if (a.type === 'IfStatement' && b?.type === 'IfStatement') tambah({ start: a.start, end: b.end, loc: a.loc }, `${kode.slice(b.start, b.end)} ${kode.slice(a.start, a.end)}`, 'dua pemeriksaan ditukar');
        const c = node.body[i + 2];
        if (a.type === 'IfStatement' && b?.type === 'VariableDeclaration' && c?.type === 'IfStatement') tambah({ start: a.start, end: c.end, loc: a.loc }, `${kode.slice(b.start, c.end)} ${kode.slice(a.start, a.end)}`, 'dua pemeriksaan ditukar');
      });
    } else if (node.type === 'BinaryExpression' || node.type === 'LogicalExpression') {
      const ke = TUKAR[node.operator];
      if (ke) {
        const posisi = kode.indexOf(node.operator, node.left.end);
        tambah({ start: posisi, end: posisi + node.operator.length, loc: node.loc }, ke, `${node.operator} menjadi ${ke}`);
        hasil.at(-1).asli = kode.slice(node.start, node.end).replace(/\s+/g, ' ').slice(0, 90);
      }
    }
    if (kelompok === 'dasar') {
    if (node.type === 'NumericLiteral') tambah(node, String(node.value + 1), `angka ${node.value} menjadi ${node.value + 1}`);
    if (node.type === 'BooleanLiteral') tambah(node, String(!node.value), `${node.value} menjadi ${!node.value}`);
    if (node.type === 'StringLiteral' && !(induk?.type === 'ObjectProperty' && induk.key === node)) tambah(node, "'MUTAN'", 'teks diganti');
    if (node.type === 'UnaryExpression' && node.operator === '!') tambah(node, kode.slice(node.argument.start, node.argument.end), 'negasi dihapus');
    if (node.type === 'IfStatement') {
      tambah(node.test, 'true', 'kondisi selalu benar');
      tambah(node.test, 'false', 'kondisi selalu salah');
    }
    if (node.type === 'ConditionalExpression') {
      tambah(node.test, 'true', 'ternary selalu benar');
      tambah(node.test, 'false', 'ternary selalu salah');
    }
    if (node.type === 'ExpressionStatement') tambah(node, ';', 'pernyataan dihapus');
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && HAPUS_PANGGILAN.includes(node.callee.property.name)) {
      tambah(node, kode.slice(node.callee.object.start, node.callee.object.end), `.${node.callee.property.name}() dihapus`);
    }
    }
    for (const [kunci, nilai] of Object.entries(node)) {
      if (['loc', 'extra', 'errors', 'leadingComments', 'trailingComments', 'innerComments'].includes(kunci)) continue;
      if (Array.isArray(nilai)) nilai.forEach((n) => telusuri(n, node));
      else if (nilai && typeof nilai === 'object') telusuri(nilai, node);
    }
  })(parse(kode, { sourceType: 'module' }).program, null);
  return hasil;
}

function jalankan(dir, berkas) {
  return new Promise((selesai) => {
    const p = spawn(process.execPath, ['--experimental-vm-modules', '--no-warnings', join(root, 'node_modules/jest/bin/jest.js'), '--rootDir', dir, '--json', '--runInBand', ...berkas], { cwd: dir });
    let out = '';
    let habis = false;
    const batas = setTimeout(() => { habis = true; p.kill(); }, 20000);
    p.stdout.on('data', (d) => { out += d; });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (kode) => {
      clearTimeout(batas);
      if (habis) return selesai({ gagal: 1, sebab: ['(melewati batas waktu)'] });
      if (!out.includes('{')) return selesai({ gagal: 0, macet: true, sebab: [`(Jest berhenti, kode ${kode}: ${err.trim().split('\n').slice(0, 6).join(' / ')})`] });
      const j = JSON.parse(out.slice(out.indexOf('{')));
      const gagal = j.testResults.flatMap((t) => t.assertionResults).filter((a) => a.status === 'failed').map((a) => a.fullName);
      return selesai({ gagal: j.numFailedTests + j.numRuntimeErrorTestSuites, sebab: gagal.length ? gagal : ['(berkas gagal dimuat)'], total: j.numTotalTests });
    });
  });
}

await mkdir(kerja, { recursive: true });
await symlink(join(root, 'node_modules'), join(kerja, 'node_modules'), 'junction');
const pekerja = await Promise.all(Array.from({ length: PEKERJA }, async (_, i) => {
  const dir = join(kerja, `p${i}`);
  for (const n of ['src', 'tests', 'data', 'package.json', 'bukti/tahap-3/respons-asli.json']) await cp(join(root, n), join(dir, n), { recursive: true });
  return dir;
}));

// Berkas tes yang paling mungkin menangkap mutan dijalankan lebih dulu. Mutan baru disebut lolos bila semua berkas tes lulus.
const semua = (await readdir(join(root, 'tests'))).filter((n) => n.endsWith('.test.js'));
function urutan(m) {
  const teks = m.kode.split('\n')[m.baris - 1];
  let utama = 'books.test.js';
  if (/pagination|json-repository|error-handler|app-error/.test(m.berkas)) utama = 'unit.test.js';
  else if (/loan|due|overdue|lateFee/i.test(teks)) utama = 'loans.test.js';
  else if (/member|email/i.test(teks)) utama = 'members.test.js';
  return [[utama], semua.filter((n) => n !== utama)];
}
async function periksa(dir, m) {
  let r;
  for (const berkas of urutan(m)) {
    r = await jalankan(dir, berkas);
    if (r.macet) r = await jalankan(dir, berkas);
    if (r.gagal || r.macet) return r;
  }
  return r;
}

const kontrol = await jalankan(pekerja[0], []);
if (kontrol.gagal) throw new Error(`Kontrol tanpa mutasi gagal: ${kontrol.sebab.join('; ')}`);
console.log(`Kontrol tanpa mutasi: ${kontrol.total} tes lulus`);

const daftar = [];
for (const e of await readdir(join(root, 'src'), { recursive: true, withFileTypes: true })) {
  const berkas = relative(root, join(e.parentPath, e.name)).replaceAll('\\', '/');
  if (!e.isFile() || !e.name.endsWith('.js') || DILEWATI.includes(e.name)) continue;
  const kode = await readFile(join(root, berkas), 'utf8');
  for (const m of buatMutan(kode)) {
    // Mutan yang salah sintaks pasti menggagalkan tes, jadi skornya akan menipu. Skrip berhenti bila ada.
    try { parse(kode.slice(0, m.start) + m.ganti + kode.slice(m.end), { sourceType: 'module' }); } catch { throw new Error(`Mutan salah sintaks: ${berkas}:${m.baris} ${m.jenis} ${m.asli}`); }
    if (filter.some(([nama, baris]) => berkas.includes(nama) && (!baris || Number(baris) === m.baris))) daftar.push({ ...m, berkas, kode });
  }
}
daftar.forEach((m, i) => { m.no = i + 1; });

const antre = [...daftar];
await Promise.all(pekerja.map(async (dir) => {
  while (antre.length) {
    const m = antre.shift();
    await writeFile(join(dir, m.berkas), m.kode.slice(0, m.start) + m.ganti + m.kode.slice(m.end));
    m.hasil = await periksa(dir, m);
    await writeFile(join(dir, m.berkas), m.kode);
  }
}));

const macet = daftar.filter((m) => m.hasil.macet);
if (macet.length) console.log(`PERHATIAN: ${macet.length} mutan tidak dapat dinilai karena Jest berhenti paksa dua kali`);
const lolos = daftar.filter((m) => !m.hasil.gagal && !m.hasil.macet);
console.log(`Mutan: ${daftar.length} | terdeteksi: ${daftar.length - lolos.length - macet.length} | lolos: ${lolos.length} | skor: ${((100 * (daftar.length - lolos.length - macet.length)) / daftar.length).toFixed(1)}%\n`);
const perBerkas = Map.groupBy(daftar, (m) => m.berkas);
for (const [berkas, isi] of perBerkas) console.log(`${berkas}: ${isi.filter((m) => m.hasil.gagal).length}/${isi.length}`);
console.log('\n== LOLOS ==');
for (const m of lolos) console.log(`${m.berkas}:${m.baris} | ${m.jenis} | ${m.asli}`);
console.log('\n== TERDETEKSI ==');
for (const m of daftar.filter((x) => x.hasil.gagal)) console.log(`${m.berkas}:${m.baris} | ${m.jenis} | ${m.asli} <- ${m.hasil.sebab[0]}`);
