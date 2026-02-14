# Oil Manufacturing ERP Starter Blueprint

This repository now includes a production-oriented starter blueprint for building an ERP platform for an oil manufacturing company on both **factory** and **sales** basis.

## What is included

- **Runnable backend service scaffold** with role-aware API endpoints and tests (`backend-service/`)
- **Backend API contract** for core ERP domains (`backend/openapi.yaml`)
- **Database schema** for transactional workloads + analytics-readiness (`backend/schema.sql`)
- **Analytics and dashboard KPI definitions** (`analytics/kpi-definitions.md`)
- **Scalable infrastructure reference stack** (`infrastructure/docker-compose.yml`)

## Scale target this design supports

- ~10,000 named users
- Hundreds to thousands of daily transactions
- Strict RBAC + auditable workflows
- High availability and high data integrity

## Run the backend service scaffold

```bash
cd erp-starter/backend-service
npm install
npm test
npm run dev
```

Default login for local development:

- Email: `admin@oil-erp.local`
- Password: `Admin@123`

## Core modules

1. Identity, authentication, authorization (RBAC + MFA)
2. Factory operations (shift logs, production batches, quality checks)
3. Procurement and raw material inventory
4. Sales, invoicing, receivables, dispatch
5. Finance (GL mapping, journal integration points)
6. Dashboard + KPI analytics (near-real-time operational + strategic)

## Recommended implementation sequence

1. Provision infra (`postgres`, `redis`, `kafka`, `clickhouse`)
2. Deploy IAM and API gateway
3. Implement auth + user/role management endpoints
4. Implement production + inventory domains
5. Implement sales + dispatch domains
6. Implement analytics ingest and dashboard APIs
7. Add SIEM hooks, WAF, security hardening, and DR drills

## Security baseline

- OAuth2/OIDC with short-lived JWT + refresh tokens
- Mandatory MFA for privileged users
- Row-level security for branch/factory-scoped data
- End-to-end audit trail for every state transition
- Encryption in transit (TLS 1.2+) and at rest
