import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../src/server.js';

let app: FastifyInstance;
let token: string;

beforeAll(async () => {
  app = await buildServer();
  await app.ready();
  const res = await app.inject({
    method: 'POST',
    url: '/v1/auth/login',
    payload: { email: 'admin@oil-erp.local', password: 'Admin@123' }
  });
  token = res.json().accessToken;
});

afterAll(async () => {
  await app.close();
});

describe('ERP API', () => {
  it('returns users for authorized admin', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/users', headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(200);
    expect(res.json().total).toBeGreaterThan(0);
  });

  it('creates production batch', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/production/batches',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        factoryId: '11111111-1111-1111-1111-111111111111',
        shiftDate: '2026-01-01',
        productCode: 'OIL-A',
        plannedQtyLiters: 1200
      }
    });
    expect(res.statusCode).toBe(201);
  });

  it('returns KPI snapshot', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/dashboard/kpis', headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveProperty('dailyRevenue');
  });
});
