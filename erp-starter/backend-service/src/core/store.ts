import { randomUUID } from 'node:crypto';
import type { InventoryMovement, ProductionBatch, SalesOrder, User } from './types.js';

export const store: {
  users: User[];
  batches: ProductionBatch[];
  inventoryMovements: InventoryMovement[];
  salesOrders: SalesOrder[];
} = {
  users: [
    {
      id: randomUUID(),
      email: 'admin@oil-erp.local',
      password: 'Admin@123',
      fullName: 'ERP Super Admin',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE'
    }
  ],
  batches: [],
  inventoryMovements: [],
  salesOrders: []
};
