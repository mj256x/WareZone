import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { DataTable } from '@/components/tables/DataTable';
import { Can } from '@/components/common/Can';
import { ErrorState, LoadingState } from '@/components/common/QueryState';
import { formatQuantity } from '@/utils/format';
import { useMaterialCheck } from '../hooks';
const baseColumns = [
    { key: 'sku', header: 'Material', render: (l) => <><span className="mono">{l.sku}</span> {l.name}</> },
    { key: 'required', header: 'Required', numeric: true, render: (l) => `${formatQuantity(l.requiredQuantity)} ${l.uomCode}` },
    { key: 'issued', header: 'Issued', numeric: true, render: (l) => formatQuantity(l.issuedQuantity) },
    { key: 'reserved', header: 'Reserved for order', numeric: true, render: (l) => formatQuantity(l.reservedForThisOrder) },
    { key: 'available', header: 'Available', numeric: true, render: (l) => formatQuantity(l.available) },
];
/** Shows sufficient materials and shortages separately (data from POST /check-materials). */
export function MaterialAvailabilityPanel({ orderId, warehouseId }) {
    const check = useMaterialCheck(orderId, true);
    if (check.isPending)
        return <Card title="Material availability"><LoadingState label="Checking availability..."/></Card>;
    if (check.isError)
        return <Card title="Material availability"><ErrorState error={check.error} onRetry={() => void check.refetch()}/></Card>;
    const data = check.data;
    const poLink = `/purchase-orders/new?productionOrderId=${orderId}&warehouseId=${warehouseId}&lines=${data.shortages.map((l) => `${l.productId}:${l.shortage}`).join(',')}`;
    return (<Card title={<span className="row"><h2>Material availability</h2>{data.allAvailable ? <Badge tone="success">All available</Badge> : <Badge tone="danger">{data.shortages.length} short</Badge>}</span>} actions={<Button size="sm" loading={check.isFetching} onClick={() => void check.refetch()}>Re-check</Button>} flush>
      {data.shortages.length > 0 ? (<div className="stack" style={{ padding: 16 }}>
          <Alert tone="warning" title="Shortages - the order cannot be released yet">
            Buy the missing quantities (or wait for open purchase orders), then re-check. Nothing has been reserved or deducted.
          </Alert>
          <DataTable caption="Shortages" rows={data.shortages} rowKey={(l) => l.materialId} rowClassName={() => 'table__row--danger'} columns={[
                ...baseColumns,
                { key: 'short', header: 'Shortage', numeric: true, render: (l) => <strong className="text-danger">{formatQuantity(l.shortage)} {l.uomCode}</strong> },
                { key: 'onOrder', header: 'On open POs', numeric: true, render: (l) => formatQuantity(l.onOrder) },
            ]}/>
          <Can permission="purchase-orders:manage">
            <div><ButtonLink to={poLink} variant="primary">Create purchase order for shortages</ButtonLink></div>
          </Can>
        </div>) : null}
      {data.sufficient.length > 0 ? (<div style={{ padding: data.shortages.length > 0 ? '0 16px 16px' : 0 }}>
          {data.shortages.length > 0 ? <h3 style={{ margin: '4px 0 8px' }}>Sufficient</h3> : null}
          <DataTable caption="Sufficient materials" rows={data.sufficient} rowKey={(l) => l.materialId} columns={baseColumns}/>
        </div>) : null}
    </Card>);
}
