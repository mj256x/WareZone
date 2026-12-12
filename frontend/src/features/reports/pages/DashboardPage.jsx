import { useBrandName } from '@/hooks/useBrandName';
import { displayName } from '@/utils/displayName';
import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { DataTable } from '@/components/tables/DataTable';
import { QueryBoundary } from '@/components/common/QueryState';
import { useCurrentUser } from '@/hooks/usePermission';
import { formatDate, formatDateTime, formatMoney, formatQuantity, humanize } from '@/utils/format';
import { useDashboard } from '../hooks';
import { useUiStore } from '@/stores/uiStore';
import { t, translateVisibleText } from '@/i18n';
export default function DashboardPage() {
    const dashboard = useDashboard();
    const brandName = useBrandName();
    const locale = useUiStore((state) => state.locale);
    const user = useCurrentUser();
    return (<QueryBoundary query={dashboard}>
      {(d) => (<>
          <PageHeader title={`${t('Welcome', locale)}${locale === 'ar' ? '،' : ','} ${displayName(user, locale).split(' ')[0]}`} subtitle={`${brandName} · ${locale === 'ar' ? 'ملخص مباشر للعمليات' : 'live overview'}`}/>
          <div className="grid grid-4">
            <StatCard icon="box" label={t('Active products', locale)} value={d.counts.products} hint={`${d.counts.rawMaterials} ${locale === 'ar' ? 'خامات' : 'raw materials'} · ${d.counts.finishedGoods} ${locale === 'ar' ? 'منتجات نهائية' : 'finished goods'}`} to="/products"/>
            <StatCard icon="alert" label={t('Low-stock alerts', locale)} value={d.counts.lowStock} tone={d.counts.lowStock > 0 ? 'danger' : 'default'} hint={locale === 'ar' ? 'الكمية المتاحة أقل من الحد الأدنى' : 'Available below minimum'} to="/inventory/low-stock"/>
            <StatCard icon="factory" label={t('Active production orders', locale)} value={d.counts.activeProductionOrders} hint={`${d.counts.ordersAwaitingQc} ${locale === 'ar' ? 'بانتظار فحص الجودة' : 'awaiting QC'}`} to="/production-orders?status=PLANNED,RELEASED,IN_PROGRESS,PENDING_QC"/>
            <StatCard icon="shield" label={t('Pending quality checks', locale)} value={d.counts.pendingQualityChecks} tone={d.counts.pendingQualityChecks > 0 ? 'warning' : 'default'} hint={locale === 'ar' ? 'بانتظار الاعتماد' : 'Awaiting approval'} to="/quality-checks?status=PENDING"/>
          </div>
          <div className="grid grid-main-side">
            <Card title={t('Active production orders', locale)} actions={<Link to="/production-orders">{locale === 'ar' ? 'كل الأوامر' : 'All orders'}</Link>} flush>
              <DataTable rows={d.activeProductionOrders} rowKey={(o) => o.id} emptyTitle={t('No active production', locale)} columns={[
                { key: 'no', header: t('Order', locale), render: (o) => <Link className="mono" to={`/production-orders/${o.id}`}>{o.orderNumber}</Link> },
                { key: 'product', header: t('Product', locale), render: (o) => o.productName },
                { key: 'qty', header: t('Qty', locale), numeric: true, render: (o) => formatQuantity(o.quantityOrdered) },
                { key: 'status', header: t('Status', locale), render: (o) => <StatusBadge status={o.status}/> },
                { key: 'progress', header: t('Operations', locale), render: (o) => (o.workOrdersTotal ? <ProgressBar value={o.workOrdersCompleted} max={o.workOrdersTotal}/> : '-') },
                { key: 'due', header: t('Due', locale), render: (o) => formatDate(o.plannedEndDate) },
            ]}/>
            </Card>
            <Card title={t('Procurement overview', locale)} actions={<Link to="/purchase-orders">{t('Purchase orders', locale)}</Link>}>
              <div className="stack-sm">
                <div className="row row--between"><span className="muted">{t('Open purchase orders', locale)}</span><strong>{d.counts.openPurchaseOrders}</strong></div>
                <div className="row row--between"><span className="muted">{t('Value still to be delivered', locale)}</span><strong>{formatMoney(d.procurement.openValue, d.currencyCode)}</strong></div>
                <hr style={{ border: 0, borderTop: '1px solid var(--color-border)', width: '100%' }}/>
                {Object.entries(d.procurement.statusCounts).length === 0 ? <span className="subtle">{t('No purchase orders yet', locale)}</span> : null}
                {Object.entries(d.procurement.statusCounts).map(([status, count]) => (<div key={status} className="row row--between"><StatusBadge status={status}/><span>{count}</span></div>))}
              </div>
            </Card>
          </div>
          <div className="grid grid-2">
            <Card title={t('Low-stock alerts', locale)} actions={<Link to="/inventory/low-stock">{t('View all', locale)}</Link>} flush>
              <DataTable rows={d.lowStock} rowKey={(r) => r.productId} emptyTitle={t('Stock levels are healthy', locale)} columns={[
                { key: 'sku', header: t('Product', locale), render: (r) => <Link to={`/products/${r.productId}`}><span className="mono">{r.sku}</span> {r.productName}</Link> },
                { key: 'available', header: t('Available', locale), numeric: true, render: (r) => formatQuantity(r.available) },
                { key: 'min', header: t('Min', locale), numeric: true, render: (r) => formatQuantity(r.minStock) },
                { key: 'short', header: t('Short', locale), numeric: true, render: (r) => <strong className="text-danger">{formatQuantity(r.shortage)} {r.uomCode}</strong> },
            ]}/>
            </Card>
            <Card title={t('Pending quality checks', locale)} actions={<Link to="/quality-checks">{t('All checks', locale)}</Link>} flush>
              <DataTable rows={d.pendingQualityChecks} rowKey={(q) => q.id} emptyTitle={t('Nothing waiting for approval', locale)} columns={[
                { key: 'no', header: t('Check', locale), render: (q) => <Link className="mono" to={`/quality-checks/${q.id}`}>{q.checkNumber}</Link> },
                { key: 'order', header: t('Order', locale), render: (q) => <span className="mono">{q.orderNumber}</span> },
                { key: 'qty', header: t('Inspected', locale), numeric: true, render: (q) => formatQuantity(q.inspectedQuantity) },
                { key: 'result', header: t('Result', locale), render: (q) => <StatusBadge status={q.result}/> },
            ]}/>
            </Card>
          </div>
          <Card title={t('Recent stock movements', locale)} actions={<Link to="/inventory/movements">{t('Ledger', locale)}</Link>} flush>
            <DataTable rows={d.recentMovements} rowKey={(m) => m.id} emptyTitle={t('No stock movements yet', locale)} columns={[
                { key: 'when', header: t('When', locale), render: (m) => formatDateTime(m.createdAt) },
                { key: 'type', header: t('Type', locale), render: (m) => <StatusBadge status={m.movementType}/> },
                { key: 'product', header: t('Product', locale), render: (m) => <><span className="mono">{m.sku}</span> {m.productName}</> },
                { key: 'qty', header: t('Quantity', locale), numeric: true, render: (m) => <span className={m.quantity < 0 ? 'text-danger' : 'text-success'}>{m.quantity > 0 ? '+' : ''}{formatQuantity(m.quantity)} {m.uomCode}</span> },
                { key: 'wh', header: t('Warehouse', locale), render: (m) => m.warehouseCode },
            ]}/>
          </Card>
          <span className="subtle">
          {locale === 'ar' ? 'دليل الحالات: ' : 'Status legend: '}
          {[
                'PLANNED',
                'RELEASED',
                'IN_PROGRESS',
                'PENDING_QC',
                'COMPLETED',
                'REJECTED',
                'ON_HOLD',
            ]
                .map((status) => translateVisibleText(humanize(status), locale))
                .join(locale === 'ar' ? ' ← ' : ' → ')}
          </span>
        </>)}
    </QueryBoundary>);
}
