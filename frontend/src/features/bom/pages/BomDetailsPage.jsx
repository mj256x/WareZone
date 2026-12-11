import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { StatusBadge, Badge } from '@/components/ui/Badge';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { NumberInput, Field } from '@/components/ui/FormControls';
import { Alert } from '@/components/ui/Alert';
import { DataTable } from '@/components/tables/DataTable';
import { QueryBoundary } from '@/components/common/QueryState';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { Can } from '@/components/common/Can';
import { useCurrency } from '@/hooks/useMasterData';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatMoney, formatQuantity } from '@/utils/format';
import { useBom, useBomAction, useRequirements } from '../hooks';
function MaterialRequirements({ bomId }) {
    const [quantity, setQuantity] = useState(100);
    const [warehouseId, setWarehouseId] = useState('');
    const debouncedQuantity = useDebouncedValue(quantity, 300);
    const requirements = useRequirements(bomId, Number.isFinite(debouncedQuantity) ? debouncedQuantity : 0, warehouseId || undefined);
    return (<Card title="Material requirements" flush>
      <div className="filter-bar">
        <Field label="Quantity to produce">{(c) => <NumberInput {...c} min={1} value={Number.isFinite(quantity) ? quantity : ''} onChange={(e) => setQuantity(e.target.valueAsNumber)}/>}</Field>
        <Field label="Warehouse">{(c) => <WarehouseSelect {...c} allowAll placeholder="Default warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}/>}</Field>
        {requirements.data ? (requirements.data.allAvailable ? <Badge tone="success">All materials available</Badge> : <Badge tone="danger">Shortages</Badge>) : null}
      </div>
      <DataTable rows={requirements.data?.lines} loading={requirements.isPending} error={requirements.error} rowKey={(l) => l.componentProductId} rowClassName={(l) => (l.shortage > 0 ? 'table__row--danger' : undefined)} emptyTitle="Enter a quantity" columns={[
            { key: 'sku', header: 'Material', render: (l) => <><span className="mono">{l.sku}</span> {l.name}</> },
            { key: 'req', header: 'Required (incl. waste)', numeric: true, render: (l) => `${formatQuantity(l.requiredQuantity)} ${l.uomCode}` },
            { key: 'onHand', header: 'On hand', numeric: true, render: (l) => formatQuantity(l.onHand) },
            { key: 'reserved', header: 'Reserved', numeric: true, render: (l) => formatQuantity(l.reserved) },
            { key: 'available', header: 'Available', numeric: true, render: (l) => formatQuantity(l.available) },
            { key: 'short', header: 'Shortage', numeric: true, render: (l) => (l.shortage > 0 ? <strong className="text-danger">{formatQuantity(l.shortage)}</strong> : <span className="text-success">0</span>) },
        ]}/>
    </Card>);
}
export default function BomDetailsPage() {
    const { id = '' } = useParams();
    const bom = useBom(id);
    const action = useBomAction();
    const currency = useCurrency();
    const navigate = useNavigate();
    const [confirmActivate, setConfirmActivate] = useState(false);
    return (<QueryBoundary query={bom}>
      {(b) => (<>
          <PageHeader title={<span className="row">{b.name} <StatusBadge status={b.status}/></span>} subtitle={<>Version {b.version} for <Link to={`/products/${b.productId}`}>{b.productSku} {b.productName}</Link></>} breadcrumbs={[{ label: 'BOMs', to: '/boms' }, { label: `${b.productSku} v${b.version}` }]} actions={<Can permission="boms:manage">
                {b.status === 'DRAFT' ? <ButtonLink to={`/boms/${b.id}/edit`}>Edit</ButtonLink> : null}
                <Button loading={action.isPending && action.variables?.action === 'new-version'} onClick={() => action.mutate({ id: b.id, action: 'new-version' }, {
                    onSuccess: (result) => { toast.success(result.message); navigate(`/boms/${result.data.id}`); },
                    onError: (error) => toast.error('Could not create a new version', error.message),
                })}>
                  Copy as new version
                </Button>
                {b.status === 'DRAFT' ? <Button variant="primary" onClick={() => setConfirmActivate(true)}>Activate</Button> : null}
              </Can>}/>
          {b.status === 'ARCHIVED' ? <Alert tone="info">This version is archived. Existing production orders keep the snapshot they were created with.</Alert> : null}
          <Card title="Summary">
            <DescriptionList items={[
                { label: 'Finished product', value: `${b.productSku} - ${b.productName}` },
                { label: 'Version', value: `v${b.version}` },
                { label: 'Components', value: b.itemCount },
                { label: 'Est. material cost / unit', value: formatMoney(b.estimatedUnitMaterialCost, currency) },
                { label: 'Activated', value: formatDateTime(b.activatedAt) },
                { label: 'Created by', value: b.createdByName },
                { label: 'Notes', value: b.notes ?? '-' },
            ]}/>
          </Card>
          <Card title="Components (per 1 unit)" flush>
            <DataTable rows={b.items} rowKey={(item) => item.id} columns={[
                { key: 'line', header: '#', render: (item) => item.lineNumber },
                { key: 'sku', header: 'Raw material', render: (item) => <Link to={`/products/${item.componentProductId}`}><span className="mono">{item.sku}</span> {item.name}</Link> },
                { key: 'qty', header: 'Quantity', numeric: true, render: (item) => `${formatQuantity(item.quantityPerUnit, 6)} ${item.uomCode}` },
                { key: 'waste', header: 'Waste', numeric: true, render: (item) => `${formatQuantity(item.wastePercent, 2)}%` },
                { key: 'cost', header: 'Std. cost', numeric: true, render: (item) => formatMoney(item.standardCost, currency) },
            ]}/>
          </Card>
          <MaterialRequirements bomId={b.id}/>
          <ConfirmDialog open={confirmActivate} title={`Activate version ${b.version}`} confirmLabel="Activate" message="Activating freezes this version and archives the currently active version of this product. New production orders will use it; existing orders keep their snapshot." loading={action.isPending} onClose={() => setConfirmActivate(false)} onConfirm={() => action.mutate({ id: b.id, action: 'activate' }, {
                onSuccess: (result) => { toast.success(result.message); setConfirmActivate(false); },
                onError: (error) => toast.error('Could not activate', error.message),
            })}/>
        </>)}
    </QueryBoundary>);
}
