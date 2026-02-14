export type Role =
  | 'SUPER_ADMIN'
  | 'FACTORY_MANAGER'
  | 'SALES_MANAGER'
  | 'QUALITY_MANAGER'
  | 'ACCOUNTANT'
  | 'VIEWER';

export interface User {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
  status: 'ACTIVE' | 'SUSPENDED';
}

export interface ProductionBatch {
  id: string;
  batchNumber: string;
  factoryId: string;
  productCode: string;
  plannedQtyLiters: number;
  producedQtyLiters: number;
  wastageQtyLiters: number;
  status: 'PLANNED' | 'IN_PROGRESS' | 'QC_PENDING' | 'RELEASED' | 'REJECTED';
  shiftDate: string;
}

export interface InventoryMovement {
  id: string;
  factoryId: string;
  skuCode: string;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  unit: 'KG' | 'LITER' | 'UNIT';
  referenceType?: 'PO' | 'BATCH' | 'SALES_ORDER' | 'MANUAL';
  referenceId?: string;
  createdAt: string;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  orderDate: string;
  status: 'DRAFT' | 'CONFIRMED' | 'PICKED' | 'INVOICED' | 'CLOSED' | 'CANCELLED';
  totalAmount: number;
}
