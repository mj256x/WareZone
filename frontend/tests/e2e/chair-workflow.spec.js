/**
 * The complete "100 wooden chairs" manufacturing workflow, executed through
 * the browser UI against the real backend and database:
 * BOM -> production order -> shortage -> purchase order -> partial + final
 * receipt -> release (reservation) -> start -> material issue -> work orders
 * -> finish -> QC inspection -> approval -> finished goods in stock.
 * Master data is created through the API so the test is independent of demo data.
 * Quantities are ILLUSTRATIVE.
 */
import { expect, test } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, apiAs, requireCredentials, uniqueSuffix } from './api';
async function login(page, email, password) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByTestId('current-user-name')).toBeVisible();
}
test('manufactures 100 wooden chairs end to end through the UI', async ({ page, request }) => {
    requireCredentials();
    const api = await apiAs(request);
    const suffix = uniqueSuffix();
    // ---- master data (API) -------------------------------------------------
    const units = await api.get('/units-of-measure');
    const unit = (code) => units.find((u) => u.code === code)?.id ?? '';
    const createProduct = (sku, name, productType, uom, standardCost) => api.post('/products', { sku, name, productType, uomId: unit(uom), minStock: 0, standardCost });
    const wood = await createProduct(`E2E-WOOD-${suffix}`, 'E2E beech plank', 'RAW_MATERIAL', 'M', 85);
    const screws = await createProduct(`E2E-SCREW-${suffix}`, 'E2E wood screw', 'RAW_MATERIAL', 'PCS', 0.6);
    const cushion = await createProduct(`E2E-CUSH-${suffix}`, 'E2E seat cushion', 'RAW_MATERIAL', 'PCS', 110);
    const chair = await createProduct(`E2E-CHAIR-${suffix}`, `E2E Wooden Chair ${suffix}`, 'FINISHED_GOOD', 'PCS', 1200);
    const supplier = await api.post('/suppliers', { code: `E2E-${suffix}`, name: `E2E Supplier ${suffix}` });
    // opening stock: enough screws and cushions, wood is short (150 m on hand vs 275 m needed)
    await api.post('/inventory/adjustments', {
        reasonCode: 'OPENING_BALANCE',
        lines: [
            { productId: wood.id, quantity: 150 },
            { productId: screws.id, quantity: 5000 },
            { productId: cushion.id, quantity: 100 },
        ],
    });
    const bom = await api.post('/boms', {
        productId: chair.id,
        items: [
            { componentProductId: wood.id, quantityPerUnit: 2.5, wastePercent: 10 },
            { componentProductId: screws.id, quantityPerUnit: 16, wastePercent: 2 },
            { componentProductId: cushion.id, quantityPerUnit: 1, wastePercent: 0 },
        ],
    });
    await api.post(`/boms/${bom.id}/activate`);
    // ---- STEP 2: production order (UI) -------------------------------------
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto('/production-orders/new');
    await page.getByLabel('Finished product').selectOption(chair.id);
    await page.getByLabel(/^Quantity/).fill('100');
    await page.getByRole('button', { name: 'Create draft order' }).click();
    await expect(page).toHaveURL(/\/production-orders\/[0-9a-f-]{36}$/);
    const orderUrl = page.url();
    await expect(page.getByRole('cell', { name: '275 M', exact: true }).first()).toBeVisible(); // 2.5 m x 100 x 1.10 waste
    await page.getByRole('button', { name: 'Plan', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Plan order' }).click();
    await expect(page.getByRole('button', { name: 'Release & reserve materials' })).toBeVisible();
    await expect(page.getByText('Shortages - the order cannot be released yet')).toBeVisible();
    // release is refused while wood is short - nothing gets reserved
    await page.getByRole('button', { name: 'Release & reserve materials' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Release', exact: true }).click();
    await expect(page.getByRole('dialog').getByText(/material\(s\) are short/)).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Back' }).click();
    // ---- STEP 3: purchase the shortage (UI) --------------------------------
    await page.getByRole('link', { name: 'Create purchase order for shortages' }).click();
    await expect(page.getByRole('heading', { name: 'New purchase order' })).toBeVisible();
    await page.getByLabel('Supplier').selectOption(supplier.id);
    await expect(page.getByLabel('Material line 1')).toHaveValue(wood.id);
    await expect(page.getByLabel('Quantity line 1')).toHaveValue('125');
    await page.getByRole('button', { name: 'Create draft' }).click();
    await expect(page).toHaveURL(/\/purchase-orders\/[0-9a-f-]{36}$/);
    await page.getByRole('button', { name: 'Submit to supplier' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByRole('link', { name: 'Receive goods' })).toBeVisible();
    // partial delivery: 75 of 125 m
    await page.getByRole('link', { name: 'Receive goods' }).click();
    await page.getByLabel(`Receive quantity for E2E-WOOD-${suffix}`).fill('75');
    await page.getByLabel('Supplier delivery note').fill(`DN-${suffix}-1`);
    await page.getByRole('button', { name: 'Post receipt' }).click();
    await expect(page.getByText('Partially received').first()).toBeVisible();
    // remaining 50 m
    await page.getByRole('link', { name: 'Receive goods' }).click();
    await page.getByRole('button', { name: 'All' }).click();
    await page.getByLabel('Supplier delivery note').fill(`DN-${suffix}-2`);
    await page.getByRole('button', { name: 'Post receipt' }).click();
    await expect(page.getByText('Received', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/GR-\d{6}/)).toHaveCount(2);
    // ---- STEP 4: release, start, issue, work orders (UI) -------------------
    await page.goto(orderUrl);
    await expect(page.getByText('All available')).toBeVisible();
    await page.getByRole('button', { name: 'Release & reserve materials' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Release', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Start production' })).toBeVisible();
    await page.getByRole('button', { name: 'Start production' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Issue materials' })).toBeVisible();
    await page.getByRole('button', { name: 'Issue materials' }).click();
    const issueDialog = page.getByRole('dialog', { name: 'Issue materials to production' });
    await expect(issueDialog.getByLabel(`Issue quantity for E2E-WOOD-${suffix}`)).toHaveValue('275');
    await issueDialog.getByRole('button', { name: 'Issue materials' }).click();
    await expect(issueDialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Issue materials' })).toBeHidden(); // nothing left to issue
    for (const operation of ['Cutting', 'Assembly', 'Finishing']) {
        const row = page.getByRole('row', { name: new RegExp(operation) });
        await row.getByRole('button', { name: 'Start', exact: true }).click();
        await row.getByRole('button', { name: 'Complete', exact: true }).click();
        await expect(row.getByText('Completed')).toBeVisible();
    }
    await page.getByRole('button', { name: 'Finish production' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Send to quality control' }).click();
    await expect(page.getByText('Waiting for quality control', { exact: true })).toBeVisible();
    // ---- STEP 5: quality control (UI) --------------------------------------
    await page.getByRole('link', { name: 'Record inspection' }).click();
    await page.getByLabel('Inspected quantity').fill('100');
    await page.getByLabel('Accepted quantity').fill('98');
    await page.getByLabel('Result').selectOption('PARTIAL_PASS');
    await expect(page.getByLabel('Rejected quantity')).toHaveValue('2');
    await page.getByRole('button', { name: 'Record inspection' }).click();
    await expect(page.getByText('Awaiting approval', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Approve & post' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve & post' }).click();
    await expect(page.getByText('Posted to finished goods', { exact: true })).toBeVisible();
    // ---- verify final state (UI + API) -------------------------------------
    await page.goto(orderUrl);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Completed');
    await page.goto(`/products/${chair.id}`);
    await expect(page.getByText('On hand (PCS)')).toBeVisible();
    await expect(page.locator('.stat').filter({ hasText: 'On hand (PCS)' }).locator('.stat__value')).toHaveText('98');
    const order = await api.get(orderUrl.replace(/^.*\/production-orders/, '/production-orders'));
    expect(order).toMatchObject({ status: 'COMPLETED', quantityAccepted: 98, quantityRejected: 2 });
    const woodStock = await api.get(`/products/${wood.id}`);
    expect(woodStock.stock).toMatchObject({ onHand: 0, reserved: 0 }); // 150 + 125 - 275
});
