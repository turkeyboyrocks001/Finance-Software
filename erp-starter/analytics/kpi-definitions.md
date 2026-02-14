# KPI Dictionary for Factory + Sales ERP

## Factory KPIs

1. **Production Efficiency %**
   - Formula: `(Produced Quantity / Planned Quantity) * 100`
   - Grain: Shift / Day / Factory

2. **Quality Pass Rate %**
   - Formula: `(QC Passed Batches / Total QC Checked Batches) * 100`

3. **Wastage %**
   - Formula: `(Wastage Quantity / Produced Quantity) * 100`

4. **Machine Utilization %**
   - Formula: `(Run Time / Available Time) * 100`

## Inventory KPIs

1. **Inventory Turnover Ratio**
   - Formula: `COGS / Average Inventory`

2. **Days Inventory Outstanding (DIO)**
   - Formula: `(Average Inventory / COGS) * 365`

3. **Stockout Incidents**
   - Count of SKU-day where required dispatch quantity > available quantity

## Sales KPIs

1. **Daily Revenue**
   - Formula: Sum of invoiced totals per day

2. **Gross Margin %**
   - Formula: `((Revenue - COGS) / Revenue) * 100`

3. **Order Fill Rate %**
   - Formula: `(Delivered Quantity / Ordered Quantity) * 100`

4. **On-Time Dispatch %**
   - Formula: `(Orders dispatched on or before SLA / Total dispatched orders) * 100`

## Finance Risk KPIs

1. **Receivables >30 days**
2. **Receivables >60 days**
3. **Overdue Invoice Ratio %**
4. **Credit Utilization by Customer %**

## Data freshness targets

- Operational KPIs: 1 to 5 min latency
- Executive dashboards: <= 15 min latency
- Month-end finance packs: T+0 finalization support
