import { readFileSync } from 'node:fs';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

const specification = parse(readFileSync(new URL('./openapi.yaml', import.meta.url), 'utf8'));

export const swaggerDocs = [...swaggerUi.serve, swaggerUi.setup(specification, { customSiteTitle: 'Library Management API' })];
