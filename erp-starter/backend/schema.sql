-- Oil Manufacturing ERP transactional schema (PostgreSQL)
-- Recommended extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ---------- Identity and access ----------
CREATE TABLE app_user (
  user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','SUSPENDED')),
  mfa_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE role (
  role_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  role_code TEXT UNIQUE NOT NULL,
  role_name TEXT NOT NULL
);

CREATE TABLE user_role (
  user_id UUID NOT NULL REFERENCES app_user(user_id),
  role_id UUID NOT NULL REFERENCES role(role_id),
  factory_id UUID,
  PRIMARY KEY (user_id, role_id, factory_id)
);

-- ---------- Master data ----------
CREATE TABLE factory (
  factory_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  factory_code TEXT UNIQUE NOT NULL,
  factory_name TEXT NOT NULL,
  state TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE product (
  product_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sku_code TEXT UNIQUE NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  pack_size_liter NUMERIC(10,3) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE customer (
  customer_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_code TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  credit_limit NUMERIC(18,2) NOT NULL DEFAULT 0,
  payment_terms_days INTEGER NOT NULL DEFAULT 30,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ---------- Production ----------
CREATE TABLE production_batch (
  batch_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_number TEXT UNIQUE NOT NULL,
  factory_id UUID NOT NULL REFERENCES factory(factory_id),
  product_id UUID NOT NULL REFERENCES product(product_id),
  shift_date DATE NOT NULL,
  planned_qty_liter NUMERIC(18,3) NOT NULL,
  produced_qty_liter NUMERIC(18,3) NOT NULL DEFAULT 0,
  wastage_qty_liter NUMERIC(18,3) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('PLANNED','IN_PROGRESS','QC_PENDING','RELEASED','REJECTED')),
  created_by UUID NOT NULL REFERENCES app_user(user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_batch_factory_date ON production_batch(factory_id, shift_date);

CREATE TABLE quality_check (
  qc_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id UUID NOT NULL REFERENCES production_batch(batch_id),
  moisture_pct NUMERIC(8,3),
  ffa_pct NUMERIC(8,3),
  passed BOOLEAN NOT NULL,
  remarks TEXT,
  checked_by UUID NOT NULL REFERENCES app_user(user_id),
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Inventory ----------
CREATE TABLE inventory_balance (
  inventory_balance_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  factory_id UUID NOT NULL REFERENCES factory(factory_id),
  product_id UUID NOT NULL REFERENCES product(product_id),
  on_hand_qty_liter NUMERIC(18,3) NOT NULL DEFAULT 0,
  reserved_qty_liter NUMERIC(18,3) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (factory_id, product_id)
);

CREATE TABLE inventory_movement (
  movement_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  factory_id UUID NOT NULL REFERENCES factory(factory_id),
  product_id UUID NOT NULL REFERENCES product(product_id),
  movement_type TEXT NOT NULL CHECK (movement_type IN ('IN','OUT','ADJUSTMENT')),
  qty_liter NUMERIC(18,3) NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id UUID,
  performed_by UUID NOT NULL REFERENCES app_user(user_id),
  performed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_movement_time ON inventory_movement(performed_at DESC);

-- ---------- Sales ----------
CREATE TABLE sales_order (
  sales_order_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customer(customer_id),
  factory_id UUID NOT NULL REFERENCES factory(factory_id),
  order_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT','CONFIRMED','PICKED','INVOICED','CLOSED','CANCELLED')),
  subtotal NUMERIC(18,2) NOT NULL,
  tax_amount NUMERIC(18,2) NOT NULL,
  total_amount NUMERIC(18,2) NOT NULL,
  created_by UUID NOT NULL REFERENCES app_user(user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sales_order_line (
  sales_order_line_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sales_order_id UUID NOT NULL REFERENCES sales_order(sales_order_id),
  product_id UUID NOT NULL REFERENCES product(product_id),
  ordered_qty_liter NUMERIC(18,3) NOT NULL,
  unit_price NUMERIC(18,2) NOT NULL,
  line_total NUMERIC(18,2) NOT NULL
);

CREATE TABLE invoice (
  invoice_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_number TEXT UNIQUE NOT NULL,
  sales_order_id UUID NOT NULL REFERENCES sales_order(sales_order_id),
  invoice_date DATE NOT NULL,
  due_date DATE NOT NULL,
  amount_due NUMERIC(18,2) NOT NULL,
  amount_paid NUMERIC(18,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('OPEN','PARTIAL','PAID','OVERDUE'))
);

-- ---------- Observability and audit ----------
CREATE TABLE audit_event (
  audit_event_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_user_id UUID REFERENCES app_user(user_id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address INET,
  user_agent TEXT
);

CREATE INDEX idx_audit_event_time ON audit_event(occurred_at DESC);

-- Recommended production hardening notes:
-- 1) Enable pg_partman/partitioning for high-volume movement and audit tables.
-- 2) Add RLS policies by factory_id for branch-scoped data.
-- 3) Add CDC (Debezium/Kafka) for analytics fan-out to ClickHouse.
