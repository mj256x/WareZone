import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar } from '@/components/tables/FilterBar';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { QueryBoundary } from '@/components/common/QueryState';
import { formatDate, formatMoney, formatPercent, formatQuantity, humanize } from '@/utils/format';
import { useInventoryReport, useProcurementReport, useProductionReport } from '../hooks';
function InventoryTab() {
    const [warehouseId, setWarehouseId] = useState('');
    const [productType, setProductType] = useState('');
    const report = useInventoryReport({ warehouseId: warehouseId || undefined, productType: productType || undefined }, true);
    return (<>
      <FilterBar>
        <WarehouseSelect allowAll aria-label="Warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}/>
        <Select aria-label="Product type" value={productType} onChange={(e) => setProductType(e.target.value)}>
          <option value="">All types</option><option value="RAW_MATERIAL">Raw materials</option><option value="FINISHED_GOOD">Finished goods</option>
        </Select>
      </FilterBar>
      <QueryBoundary query={report}>
        {(r) => (<div className="stack" style={{ padding: 16 }}>
            <div className="grid grid-4">
              <StatCard label="Stock value (standard cost)" value={formatMoney(r.totals.stockValue, r.currencyCode)}/>
              {r.byType.map((t) => <StatCard key={t.productType} label={humanize(t.productType)} value={formatMoney(t.stockValue, r.currencyCode)} hint={`${t.lines} stock lines`}/>)}
              <StatCard label="Lines below minimum" value={r.totals.lowStockLines} tone={r.totals.lowStockLines > 0 ? 'danger' : 'default'}/>
            </div>
            {r.totals.linesWithoutCost > 0 ? <span className="subtle">{r.totals.linesWithoutCost} line(s) have no standard cost and are valued at 0.</span> : null}
            <DataTable rows={r.rows} rowKey={(row) => `${row.productId}-${row.warehouseCode}`} rowClassName={(row) => (row.isLowStock ? 'table__row--danger' : undefined)} columns={[
                { key: 'sku', header: 'Product', render: (row) => <Link to={`/products/${row.productId}`}><span className="mono">{row.sku}</span> {row.name}</Link> },
                { key: 'type', header: 'Type', render: (row) => <StatusBadge status={row.productType}/> },
                { key: 'wh', header: 'Warehouse', render: (row) => row.warehouseCode },
                { key: 'onHand', header: 'On hand', numeric: true, render: (row) => `${formatQuantity(row.onHand)} ${row.uomCode}` },
                { key: 'reserved', header: 'Reserved', numeric: true, render: (row) => formatQuantity(row.reserved) },
                { key: 'available', header: 'Available', numeric: true, render: (row) => formatQuantity(row.available) },
                { key: 'cost', header: 'Std. cost', numeric: true, render: (row) => formatMoney(row.standardCost, r.currencyCode) },
                { key: 'value', header: 'Value', numeric: true, render: (row) => formatMoney(row.stockValue, r.currencyCode) },
            ]}/>
          </div>)}
      </QueryBoundary>
    </>);
}
function DateFilters({ value, onChange }) {
    return (<FilterBar>
      <Input type="date" aria-label="From date" value={value.dateFrom} onChange={(e) => onChange({ ...value, dateFrom: e.target.value })}/>
      <Input type="date" aria-label="To date" value={value.dateTo} onChange={(e) => onChange({ ...value, dateTo: e.target.value })}/>
    </FilterBar>);
}
function ProductionTab() {
    const [range, setRange] = useState({ dateFrom: '', dateTo: '' });
    const report = useProductionReport({ dateFrom: range.dateFrom || undefined, dateTo: range.dateTo || undefined }, true);
    return (<>
      <DateFilters value={range} onChange={setRange}/>
      <QueryBoundary query={report}>
        {(r) => (<div className="stack" style={{ padding: 16 }}>
            <div className="grid grid-4">
              <StatCard label="Ordered (excl. cancelled)" value={formatQuantity(r.totals.ordered)}/>
              <StatCard label="Produced" value={formatQuantity(r.totals.completed)}/>
              <StatCard label="Accepted by QC" value={formatQuantity(r.totals.accepted)} hint={`${formatQuantity(r.totals.rejected)} rejected · ${formatQuantity(r.totals.scrapped)} scrapped`}/>
              <StatCard label="Quality yield" value={formatPercent(r.totals.qualityYieldPercent)} hint="Accepted / all QC decisions"/>
            </div>
            <div className="row">{Object.entries(r.statusCounts).map(([s, n]) => <span key={s} className="row"><StatusBadge status={s}/> {n}</span>)}</div>
            <h3>Orders</h3>
            <DataTable rows={r.orders} rowKey={(o) => o.id} emptyTitle="No production orders in this period" columns={[
                { key: 'no', header: 'Order', render: (o) => <Link className="mono" to={`/production-orders/${o.id}`}>{o.orderNumber}</Link> },
                { key: 'product', header: 'Product', render: (o) => o.productName },
                { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status}/> },
                { key: 'ordered', header: 'Ordered', numeric: true, render: (o) => formatQuantity(o.quantityOrdered) },
                { key: 'produced', header: 'Produced', numeric: true, render: (o) => formatQuantity(o.quantityCompleted) },
                { key: 'accepted', header: 'Accepted', numeric: true, render: (o) => formatQuantity(o.quantityAccepted) },
                { key: 'rejected', header: 'Rejected + scrap', numeric: true, render: (o) => formatQuantity(o.quantityRejected + o.quantityScrapped) },
                { key: 'issued', header: 'Material issued', numeric: true, render: (o) => formatPercent(o.materialIssuedPercent) },
            ]}/>
            <h3>Material consumption (planned vs. issued)</h3>
            <DataTable rows={r.materialConsumption} rowKey={(m) => m.productId} emptyTitle="No materials planned" columns={[
                { key: 'sku', header: 'Material', render: (m) => <><span className="mono">{m.sku}</span> {m.name}</> },
                { key: 'required', header: 'Planned', numeric: true, render: (m) => `${formatQuantity(m.required)} ${m.uomCode}` },
                { key: 'issued', header: 'Issued', numeric: true, render: (m) => formatQuantity(m.issued) },
            ]}/>
          </div>)}
      </QueryBoundary>
    </>);
}
function ProcurementTab() {
    const [range, setRange] = useState({ dateFrom: '', dateTo: '' });
    const report = useProcurementReport({ dateFrom: range.dateFrom || undefined, dateTo: range.dateTo || undefined }, true);
    return (<>
      <DateFilters value={range} onChange={setRange}/>
      <QueryBoundary query={report}>
        {(r) => (<div className="stack" style={{ padding: 16 }}>
            <div className="grid grid-4">
              <StatCard label="Purchase orders" value={r.totals.purchaseOrders} hint="Excluding cancelled"/>
              <StatCard label="Ordered value" value={formatMoney(r.totals.orderedValue, r.currencyCode)}/>
              <StatCard label="Received value" value={formatMoney(r.totals.receivedValue, r.currencyCode)}/>
              <StatCard label="Open value" value={formatMoney(r.totals.openValue, r.currencyCode)}/>
            </div>
            <h3>By supplier</h3>
            <DataTable rows={r.bySupplier} rowKey={(s) => s.supplierId} emptyTitle="No purchasing in this period" columns={[
                { key: 'supplier', header: 'Supplier', render: (s) => `${s.supplierCode} - ${s.supplierName}` },
                { key: 'count', header: 'POs', numeric: true, render: (s) => s.purchaseOrders },
                { key: 'ordered', header: 'Ordered', numeric: true, render: (s) => formatMoney(s.orderedValue, r.currencyCode) },
                { key: 'received', header: 'Received', numeric: true, render: (s) => formatMoney(s.receivedValue, r.currencyCode) },
                { key: 'open', header: 'Open', numeric: true, render: (s) => formatMoney(s.openValue, r.currencyCode) },
            ]}/>
            <h3>Open lines awaiting delivery</h3>
            <DataTable rows={r.openLines} rowKey={(l) => `${l.purchaseOrderId}-${l.sku}`} emptyTitle="Everything has been delivered" columns={[
                { key: 'po', header: 'PO', render: (l) => <Link className="mono" to={`/purchase-orders/${l.purchaseOrderId}`}>{l.poNumber}</Link> },
                { key: 'supplier', header: 'Supplier', render: (l) => l.supplierName },
                { key: 'material', header: 'Material', render: (l) => <><span className="mono">{l.sku}</span> {l.productName}</> },
                { key: 'remaining', header: 'Remaining', numeric: true, render: (l) => `${formatQuantity(l.quantityRemaining)} / ${formatQuantity(l.quantityOrdered)} ${l.uomCode}` },
                { key: 'expected', header: 'Expected', render: (l) => formatDate(l.expectedDate) },
            ]}/>
          </div>)}
      </QueryBoundary>
    </>);
}
export default function ReportsPage() {
    const [tab, setTab] = useState('inventory');
    return (<>
      <PageHeader title="Reports" subtitle="Calculated live by the backend from the database"/>
      <Tabs tabs={[{ id: 'inventory', label: 'Inventory' }, { id: 'production', label: 'Production' }, { id: 'procurement', label: 'Procurement' }]} active={tab} onChange={setTab}/>
      <Card flush>
        {tab === 'inventory' ? <InventoryTab /> : tab === 'production' ? <ProductionTab /> : <ProcurementTab />}
      </Card>
    </>);
}
