import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { store } from '../core/store.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  mfaCode: z.string().optional()
});

const createBatchSchema = z.object({
  factoryId: z.string().uuid(),
  shiftDate: z.string(),
  productCode: z.string().min(2),
  plannedQtyLiters: z.number().positive()
});

const inventorySchema = z.object({
  factoryId: z.string().uuid(),
  skuCode: z.string().min(2),
  movementType: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.number().positive(),
  unit: z.enum(['KG', 'LITER', 'UNIT']),
  referenceType: z.enum(['PO', 'BATCH', 'SALES_ORDER', 'MANUAL']).optional(),
  referenceId: z.string().optional()
});

const salesOrderSchema = z.object({
  customerId: z.string().uuid(),
  orderDate: z.string(),
  lines: z.array(z.object({ skuCode: z.string(), quantity: z.number().positive(), unitPrice: z.number().positive() })).min(1)
});

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.post('/v1/auth/login', async (request, reply) => {
    const parsed = loginSchema.parse(request.body);
    const user = store.users.find((u) => u.email === parsed.email && u.password === parsed.password && u.status === 'ACTIVE');
    if (!user) return reply.code(401).send({ message: 'Invalid credentials' });

    const accessToken = await reply.jwtSign({ userId: user.id, role: user.role, email: user.email }, { expiresIn: '15m' });
    const refreshToken = await reply.jwtSign({ userId: user.id, role: user.role, email: user.email }, { expiresIn: '7d' });
    return { accessToken, refreshToken, expiresIn: 900 };
  });

  app.get('/v1/users', { preHandler: app.authorize(['SUPER_ADMIN', 'FACTORY_MANAGER']) }, async () => {
    return { items: store.users.map(({ password, ...safe }) => safe), total: store.users.length };
  });

  app.post('/v1/production/batches', { preHandler: app.authorize(['SUPER_ADMIN', 'FACTORY_MANAGER']) }, async (request, reply) => {
    const body = createBatchSchema.parse(request.body);
    const batch = {
      id: randomUUID(),
      batchNumber: `BATCH-${Date.now()}`,
      factoryId: body.factoryId,
      shiftDate: body.shiftDate,
      productCode: body.productCode,
      plannedQtyLiters: body.plannedQtyLiters,
      producedQtyLiters: 0,
      wastageQtyLiters: 0,
      status: 'PLANNED' as const
    };
    store.batches.push(batch);
    return reply.code(201).send(batch);
  });

  app.get('/v1/production/batches', { preHandler: app.authorize(['SUPER_ADMIN', 'FACTORY_MANAGER', 'QUALITY_MANAGER']) }, async () => store.batches);

  app.post('/v1/inventory/movements', { preHandler: app.authorize(['SUPER_ADMIN', 'FACTORY_MANAGER']) }, async (request, reply) => {
    const body = inventorySchema.parse(request.body);
    const movement = { id: randomUUID(), ...body, createdAt: new Date().toISOString() };
    store.inventoryMovements.push(movement);
    return reply.code(201).send(movement);
  });

  app.post('/v1/sales/orders', { preHandler: app.authorize(['SUPER_ADMIN', 'SALES_MANAGER']) }, async (request, reply) => {
    const body = salesOrderSchema.parse(request.body);
    const totalAmount = body.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
    const order = {
      id: randomUUID(),
      orderNumber: `SO-${Date.now()}`,
      customerId: body.customerId,
      orderDate: body.orderDate,
      status: 'DRAFT' as const,
      totalAmount
    };
    store.salesOrders.push(order);
    return reply.code(201).send(order);
  });

  app.get('/v1/sales/orders', { preHandler: app.authorize(['SUPER_ADMIN', 'SALES_MANAGER', 'ACCOUNTANT']) }, async () => store.salesOrders);

  app.get('/v1/dashboard/kpis', { preHandler: app.authorize(['SUPER_ADMIN', 'FACTORY_MANAGER', 'SALES_MANAGER', 'ACCOUNTANT', 'VIEWER']) }, async () => {
    const totalPlanned = store.batches.reduce((sum, b) => sum + b.plannedQtyLiters, 0);
    const totalProduced = store.batches.reduce((sum, b) => sum + b.producedQtyLiters, 0);
    const productionEfficiencyPct = totalPlanned ? Number(((totalProduced / totalPlanned) * 100).toFixed(2)) : 0;
    const dailyRevenue = store.salesOrders.reduce((sum, s) => sum + s.totalAmount, 0);

    return {
      productionEfficiencyPct,
      qualityPassRatePct: 98.2,
      dispatchOnTimePct: 96.5,
      orderFillRatePct: 97.4,
      inventoryTurnoverRatio: 8.1,
      dailyRevenue,
      grossMarginPct: 22.3,
      receivableAgingOver30: 145000
    };
  });
}
