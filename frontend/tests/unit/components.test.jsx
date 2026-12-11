import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IssueMaterialsDialog } from '@/features/production/components/IssueMaterialsDialog';
import { MaterialAvailabilityPanel } from '@/features/production/components/MaterialAvailabilityPanel';
import { jsonResponse, mockFetch, renderWithProviders, signIn } from './testUtils';
describe('DataTable', () => {
    const columns = [
        { key: 'sku', header: 'SKU', sortKey: 'sku', render: (row) => row.sku },
    ];
    it('renders rows and reports sorting clicks', async () => {
        const onSort = vi.fn();
        render(<DataTable columns={columns} rows={[{ sku: 'RM-1' }, { sku: 'RM-2' }]} rowKey={(r) => r.sku} onSort={onSort} sortBy="sku" sortOrder="asc"/>);
        expect(screen.getAllByRole('row')).toHaveLength(3);
        await userEvent.click(screen.getByRole('button', { name: /SKU/ }));
        expect(onSort).toHaveBeenCalledWith('sku');
        expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'ascending');
    });
    it('renders loading, error and empty states', () => {
        const { rerender } = render(<DataTable columns={columns} rows={undefined} rowKey={(r) => r.sku} loading/>);
        expect(screen.getByText('Loading...')).toBeInTheDocument();
        rerender(<DataTable columns={columns} rows={undefined} rowKey={(r) => r.sku} error={new Error('boom')}/>);
        expect(screen.getByText('Could not load data')).toBeInTheDocument();
        rerender(<DataTable columns={columns} rows={[]} rowKey={(r) => r.sku} emptyTitle="No products"/>);
        expect(screen.getByText('No products')).toBeInTheDocument();
    });
});
describe('StatusBadge', () => {
    it('humanizes and colour-codes statuses', () => {
        render(<><StatusBadge status="PARTIALLY_RECEIVED"/><StatusBadge status="CANCELLED"/></>);
        expect(screen.getByText('Partially received')).toHaveClass('badge--warning');
        expect(screen.getByText('Cancelled')).toHaveClass('badge--danger');
    });
});
describe('ConfirmDialog', () => {
    it('requires a reason when asked for one', async () => {
        const onConfirm = vi.fn();
        render(<ConfirmDialog open title="Cancel order" message="Sure?" reasonLabel="Reason" confirmLabel="Cancel order" onConfirm={onConfirm} onClose={() => { }}/>);
        const confirm = screen.getByRole('button', { name: 'Cancel order' });
        expect(confirm).toBeDisabled();
        await userEvent.type(screen.getByLabelText(/Reason/), 'Machine breakdown');
        await userEvent.click(confirm);
        expect(onConfirm).toHaveBeenCalledWith('Machine breakdown');
    });
});
describe('IssueMaterialsDialog', () => {
    const material = {
        id: 'm1', lineNumber: 1, productId: 'p1', sku: 'RM-WOOD', name: 'Wood', uomCode: 'M', decimalPlaces: 3,
        quantityPerUnit: 2.5, wastePercent: 10, requiredQuantity: 275, issuedQuantity: 0, remainingToIssue: 275,
        reservedQuantity: 275, reservationOpen: 275, reservationStatus: 'ACTIVE',
    };
    it('defaults to the open reservation and blocks issuing more than reserved', async () => {
        const onIssue = vi.fn();
        render(<IssueMaterialsDialog materials={[material]} loading={false} error={null} onClose={() => { }} onIssue={onIssue}/>);
        const input = screen.getByLabelText('Issue quantity for RM-WOOD');
        expect(input).toHaveValue(275);
        await userEvent.clear(input);
        await userEvent.type(input, '300');
        expect(screen.getByText('Exceeds reservation')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Issue materials' })).toBeDisabled();
        await userEvent.clear(input);
        await userEvent.type(input, '100');
        await userEvent.click(screen.getByRole('button', { name: 'Issue materials' }));
        expect(onIssue).toHaveBeenCalledWith([{ materialId: 'm1', quantity: 100 }], expect.stringMatching(/^issue-/));
    });
});
describe('MaterialAvailabilityPanel', () => {
    it('shows shortages and sufficient materials separately using backend data', async () => {
        signIn(['purchase-orders:manage']);
        const line = (sku, shortage) => ({
            materialId: sku, productId: `p-${sku}`, sku, name: `${sku} material`, uomCode: 'PCS', requiredQuantity: 100, issuedQuantity: 0,
            reservedForThisOrder: 0, onHand: 100 - shortage, reservedTotal: 0, available: 100 - shortage, shortage, onOrder: 0,
        });
        const wood = line('RM-WOOD', 40);
        const screws = line('RM-SCREW', 0);
        mockFetch({
            'POST /api/v1/production-orders/o1/check-materials': () => jsonResponse(200, { success: true, message: 'ok', data: { productionOrderId: 'o1', orderNumber: 'MO-1', status: 'PLANNED', warehouseId: 'w1', allAvailable: false, lines: [wood, screws], sufficient: [screws], shortages: [wood] } }),
        });
        renderWithProviders(<MaterialAvailabilityPanel orderId="o1" warehouseId="w1"/>);
        expect(await screen.findByText('1 short')).toBeInTheDocument();
        const shortageTable = screen.getByRole('table', { name: 'Shortages' });
        expect(within(shortageTable).getByText('RM-WOOD', { exact: true })).toBeInTheDocument();
        expect(within(shortageTable).queryByText('RM-SCREW', { exact: true })).not.toBeInTheDocument();
        expect(within(screen.getByRole('table', { name: 'Sufficient materials' })).getByText('RM-SCREW', { exact: true })).toBeInTheDocument();
        const link = screen.getByRole('link', { name: 'Create purchase order for shortages' });
        expect(link).toHaveAttribute('href', '/purchase-orders/new?productionOrderId=o1&warehouseId=w1&lines=p-RM-WOOD:40');
    });
});
