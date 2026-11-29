import { expect, test } from '@playwright/test';
import { API_URL, apiLogin, authHeaders, createOrder, firstAvailableFoodId, loginInBrowser, } from './support/extended-api';
/** Tai khoan va mon rieng de test khong lam thay doi don cua cac ca khac. */
const CUSTOMER = 'hungvinh@demo.com';
const ADMIN = 'namnguyen@demo.com';
test.describe.configure({ mode: 'serial' });
let customerToken;
let adminToken;
let order;
test.beforeEach(async ({ request }) => {
    customerToken = (await apiLogin(request, CUSTOMER)).token;
    adminToken = (await apiLogin(request, ADMIN)).token;
    const foodId = await firstAvailableFoodId(request);
    order = await createOrder(request, customerToken, foodId, {
        fullName: 'Khach Test Timeline',
        phone: '0900000123',
        address: '1 Test Street',
    });
});
test.afterEach(async ({ request }) => {
    if (order && adminToken)
        await request.delete(`${API_URL}/admin/orders/${order.id}`, { headers: authHeaders(adminToken) });
});
test('Admin confirmation stores a real timestamp shown on the customer timeline', async ({ page, request }) => {
    const res = await request.patch(`${API_URL}/admin/orders/${order.id}/status`, {
        headers: authHeaders(adminToken),
        data: { status: 'CONFIRMED' },
    });
    expect(res.ok()).toBeTruthy();
    const listRes = await request.get(`${API_URL}/orders/my`, { headers: authHeaders(customerToken) });
    const saved = (await listRes.json()).find((item) => item.id === order.id);
    expect(saved.confirmedAt).toBeTruthy();
    expect(saved.cancelledAt).toBeNull();

    await loginInBrowser(page, CUSTOMER);
    await page.goto(`/orders?orderId=${order.id}`);
    const card = page.locator(`#order-${order.id}`);
    await expect(card).toBeVisible();
    await expect(card.getByTestId('order-step-time')).toHaveCount(2);
});
