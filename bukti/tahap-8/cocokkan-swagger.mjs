// Mencocokkan respons yang diambil lewat "Try it out" Swagger UI dengan skema di openapi.yaml.
// Pakai dari akar proyek: node bukti/tahap-8/cocokkan-swagger.mjs
import { readFileSync } from 'node:fs';
import SwaggerParser from '@apidevtools/swagger-parser';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const spesifikasi = await SwaggerParser.validate('src/openapi/openapi.yaml');
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
const hasil = JSON.parse(readFileSync('bukti/tahap-8/swagger-try-it-out.json', 'utf8'));

function periksa({ method, path, status, statusDiharapkan, statusTerdokumentasi, respons }) {
  if (status !== statusDiharapkan) return `status ${status}, seharusnya ${statusDiharapkan}`;
  const dokumen = spesifikasi.paths[path][method.toLowerCase()].responses[status];
  if (!dokumen || !statusTerdokumentasi.includes(String(status))) return 'status tidak terdokumentasi';
  if (!dokumen.content) return respons === '' ? null : 'seharusnya tanpa isi';
  const cek = ajv.compile(dokumen.content['application/json'].schema);
  return cek(respons) ? null : ajv.errorsText(cek.errors);
}

let gagal = 0;
for (const h of hasil) {
  const masalah = periksa(h);
  if (masalah) gagal += 1;
  console.log(`${masalah ? 'TIDAK COCOK' : 'cocok'} | ${h.method} ${h.path} | ${h.kasus} | ${h.status}${masalah ? ` | ${masalah}` : ''}`);
}
const dokumen = Object.entries(spesifikasi.paths).flatMap(([p, i]) => ['get', 'post', 'put', 'patch', 'delete'].filter((m) => i[m]).map((m) => `${m.toUpperCase()} ${p}`));
const dicoba = new Set(hasil.map((h) => `${h.method} ${h.path}`));
const terlewat = dokumen.filter((e) => !dicoba.has(e));
console.log(`\n${hasil.length} permintaan, ${gagal} tidak cocok. Endpoint dicoba: ${dokumen.length - terlewat.length} dari ${dokumen.length}.`);
process.exitCode = gagal || terlewat.length ? 1 : 0;
