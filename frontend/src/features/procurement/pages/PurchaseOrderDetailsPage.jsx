import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Alert } from '@/components/ui/Alert';
import { DataTable } from '@/components/tables/DataTable';
import { QueryBoundary } from '@/components/common/QueryState';
import { Can } from '@/components/common/Can';
import { toast } from '@/stores/toastStore';
import { formatDate, formatDateTime, formatMoney, formatQuantity } from '@/utils/format';
import { usePurchaseOrder, usePurchaseOrderAction, useReceipts } from '../hooks';
export default function PurchaseOrderDetailsPage() {
    const { id = '' } = useParams();
    const order = usePurchaseOrder(id);
    const receipts = useReceipts(id);
    const action = usePurchaseOrderAction();
    const [dialog, setDialog] = useState(null);
    const run = (kind, reason) => action.mutate({ id, action: kind, reason }, {
        onSuccess: (result) => { toast.success(result.message); setDialog(null); },
        onError: (error) => toast.error(kind === 'submit' ? 'Could not submit' : 'Could not cancel', error.message),
    });
    return (<QueryBoundary query={order}>
      {(po) => (<>
          <PageHeader title={<span className="row">Purchase order <span className="mono">{po.poNumber}</span> <StatusBadge status={po.status}/></span>} breadcrumbs={[{ label: 'Purchase orders', to: '/purchase-orders' }, { label: po.poNumber }]} actions={<>
                <Can permission="purchase-orders:manage">
                  {po.status === 'DRAFT' ? <ButtonLink to={`/purchase-orders/${po.id}/edit`}>Edit</ButtonLink> : null}
                  {po.status === 'DRAFT' || po.status === 'SUBMITTED' ? <Button variant="danger" onClick={() => setDialog('cancel')}>Cancel PO</Button> : null}
                  {po.status === 'DRAFT' ? <Button variant="primary" onClick={() => setDialog('submit')}>Submit to supplier</Button> : null}
                </Can>
                <Can permission="purchase-orders:receive">
                  {po.status === 'SUBMITTED' || po.status === 'PARTIALLY_RECEIVED' ? <ButtonLink to={`/purchase-orders/${po.id}/receive`} variant="primary">Receive goods</ButtonLink> : null}
                </Can>
              </>}/>
          {po.status === 'CANCELLED' ? <Alert tone="danger" title="Cancelled">{po.cancelReason}</Alert> : null}
          <Card title="Order details">
            <DescriptionList items={[
                { label: 'Supplier', value: `${po.supplierCode} - ${po.supplierName}` },
                { label: 'Warehouse', value: po.warehouseCode },
                { label: 'Order date', value: formatDate(po.orderDate) },
                { label: 'Expected delivery', value: formatDate(po.expectedDate) },
                { label: 'Total', value: formatMoney(po.totalAmount, po.currencyCode) },
                { label: 'Received value', value: formatMoney(po.receivedAmount, po.currencyCode) },
                { label: 'For production order', value: po.productionOrderId ? <Link to={`/production-orders/${po.productionOrderId}`}>{po.productionOrderNumber}</Link> : '-' },
                { label: 'Created by', value: po.createdByName },
                { label: 'Submitted', value: po.submittedAt ? `${formatDateTime(po.submittedAt)} by ${po.submittedByName ?? ''}` : '-' },
                { label: 'Notes', value: po.notes ?? '-' },
            ]}/>
          </Card>
          <Card title="Lines" flush>
            <DataTable rows={po.items} rowKey={(item) => item.id} columns={[
                { key: 'line', header: '#', render: (item) => item.lineNumber },
                { key: 'sku', header: 'Material', render: (item) => <Link to={`/products/${item.productId}`}><span className="mono">{item.sku}</span> {item.productName}</Link> },
                { key: 'ordered', header: 'Ordered', numeric: true, render: (item) => `${formatQuantity(item.quantityOrdered)} ${item.uomCode}` },
                { key: 'received', header: 'Received', numeric: true, render: (item) => formatQuantity(item.quantityReceived) },
                { key: 'remaining', header: 'Remaining', numeric: true, render: (item) => <strong className={item.quantityRemaining > 0 ? 'text-warning' : 'text-success'}>{formatQuantity(item.quantityRemaining)}</strong> },
                { key: 'price', header: 'Unit price', numeric: true, render: (item) => formatMoney(item.unitPrice, po.currencyCode) },
                { key: 'total', header: 'Line total', numeric: true, render: (item) => formatMoney(item.lineTotal, po.currencyCode) },
            ]}/>
          </Card>
          <Card title={`Receipt history (${receipts.data?.length ?? 0})`} flush>
            <DataTable rows={receipts.data} loading={receipts.isPending} error={receipts.error} rowKey={(r) => r.id} emptyTitle="Nothing received yet" columns={[
                { key: 'no', header: 'Receipt', render: (r) => <span className="mono">{r.receiptNumber}</span> },
                { key: 'when', header: 'Received', render: (r) => formatDateTime(r.receivedAt) },
                { key: 'by', header: 'By', render: (r) => r.receivedByName },
                { key: 'dn', header: 'Delivery note', render: (r) => r.deliveryNoteRef ?? '-' },
                { key: 'lines', header: 'Lines', render: (r) => r.items.map((i) => `${i.sku}: ${formatQuantity(i.quantityReceived)} ${i.uomCode}`).join(', ') },
            ]}/>
          </Card>
          <ConfirmDialog open={dialog === 'submit'} title="Submit purchase order" confirmLabel="Submit" message="After submission the order can no longer be edited. Stock increases only when goods are received." loading={action.isPending} onClose={() => setDialog(null)} onConfirm={() => run('submit')}/>
          <ConfirmDialog open={dialog === 'cancel'} title="Cancel purchase order" confirmLabel="Cancel PO" tone="danger" reasonLabel="Reason" message="Cancelled orders cannot be received or reopened." loading={action.isPending} onClose={() => setDialog(null)} onConfirm={(reason) => run('cancel', reason)}/>
        </>)}
    </QueryBoundary>);
}
