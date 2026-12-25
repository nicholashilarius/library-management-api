// Memastikan dokumentasi OpenAPI sah, lengkap, dan cocok dengan perilaku asli API.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import SwaggerParser from '@apidevtools/swagger-parser';
import { beforeAll, describe, expect, test } from '@jest/globals';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { app } from '../src/app.js';
import { router } from '../src/routes/library-routes.js';
import { failure, isolateData, send, success } from './bantuan/data-uji.js';

isolateData();

const specificationPath = fileURLToPath(new URL('../src/openapi/openapi.yaml', import.meta.url));
// Rekaman respons API sebelum diubah, dibuat di Tahap 3.
const baseline = JSON.parse(readFileSync(new URL('../bukti/tahap-3/respons-asli.json', import.meta.url), 'utf8'));
const documentedCalls = baseline.filter((record) => !record.endpoint.startsWith('('));
let specification;
let ajv;

beforeAll(async () => {
  specification = await SwaggerParser.validate(specificationPath);
  ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats.default(ajv);
});

const toDocumentedPath = (path) => path.replace(/:(\w+)/g, '{$1}');

describe('Dokumen OpenAPI', () => {
  test('mencakup tepat 14 endpoint yang terdaftar di kode', () => {
    const inCode = router.stack.flatMap(({ route }) => Object.keys(route.methods).map((method) => `${method} ${toDocumentedPath(route.path)}`));
    const inDocument = Object.entries(specification.paths).flatMap(([path, item]) => ['get', 'post', 'put', 'patch', 'delete'].filter((method) => item[method]).map((method) => `${method} ${path}`));

    expect(inDocument.sort()).toEqual([...inCode, 'get /health'].sort());
    expect(inDocument).toHaveLength(14);
  });

  test.each(documentedCalls.map((record) => [record.endpoint, record.kasus, record.status, record.respons]))(
    'cocok dengan respons asli: %s (%s) %i', (endpoint, _kasus, status, body) => {
      const [method, path] = endpoint.split(' ');
      const response = specification.paths[toDocumentedPath(path)][method.toLowerCase()].responses[status];

      expect(response).toBeDefined();
      if (status === 204) {
        expect(response.content).toBeUndefined();
        expect(body).toBe('');
        return;
      }
      const validate = ajv.compile(response.content['application/json'].schema);
      validate(body);
      expect(validate.errors).toBeNull();
    },
  );
});

describe('Rute di luar kontrak', () => {
  test('GET /health menjawab status ok', async () => {
    const response = await send('get', '/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(success({ status: 'ok' }));
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  test('rute yang tidak terdaftar dijawab 404 dalam format JSON', async () => {
    const response = await send('put', '/books/1', {});

    expect(response.status).toBe(404);
    expect(response.body).toEqual(failure('Route PUT /api/v1/books/1 not found'));
  });

  test('/api-docs menampilkan Swagger UI beserta spesifikasinya', async () => {
    const page = await request(app).get('/api-docs/');
    const script = await request(app).get('/api-docs/swagger-ui-init.js');

    expect(page.status).toBe(200);
    expect(page.text).toContain('<title>Library Management API</title>');
    expect(script.status).toBe(200);
    expect(script.text).toContain('/loans/{id}/return');
  });
});
