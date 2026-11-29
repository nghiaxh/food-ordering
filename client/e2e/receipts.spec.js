import { expect, test } from '@playwright/test';
import { API_URL, apiLogin, authHeaders, createOrder, firstAvailableFoodId, loginInBrowser, } from './support/extended-api';
/** Tai khoan rieng; don test duoc xoa sau moi ca de khong anh huong seed. */
const CUSTOMER = 'sonnguyen@demo.com';
const ADMIN = 'namnguyen@demo.com';
test.describe.configure({ mode: 'serial' });
let customerToken;
let adminToken;
let adminSession;
let order;
test.beforeEach(async ({ request }) => {
    customerToken = (await apiLogin(request, CUSTOMER)).token;
    adminSession = await apiLogin(request, ADMIN);
    adminToken = adminSession.token;
    const foodId = await firstAvailableFoodId(request);
    order = await createOrder(request, customerToken, foodId, {
        fullName: 'Khach Test Bien Lai',
        phone: '0900000456',
        address: '2 Test Street',
    });
});
test.afterEach(async ({ request }) => {
    if (order && adminToken)
        await request.delete(`${API_URL}/admin/orders/${order.id}`, { headers: authHeaders(adminToken) });
});
test('Customer opens the receipt and can print it', async ({ page }) => {
    await loginInBrowser(page, CUSTOMER);
    await page.goto(`/orders?orderId=${order.id}`);
    await page.evaluate(() => {
        window.__printCalled = false;
        window.print = () => { window.__printCalled = true; };
    });
    const card = page.locator(`#order-${order.id}`);
    await card.getByRole('button', { name: 'Biên lai' }).click();
    await expect(page.getByText('Biên lai đơn hàng')).toBeVisible();
    await expect(page.getByText('Tổng cộng')).toBeVisible();
    await page.getByRole('button', { name: 'In biên lai' }).click();
    expect(await page.evaluate(() => window.__printCalled)).toBe(true);
});
test('Admin opens a receipt for any customer order', async ({ page }) => {
    await page.addInitScript((user) => localStorage.setItem('auth', JSON.stringify(user)), adminSession);
    await page.goto('/admin/orders');
    await expect(page.getByRole('heading', { name: 'Đơn hàng' })).toBeVisible();
    await page.getByRole('button', { name: 'Chi tiết' }).first().click();
    await page.getByRole('button', { name: 'Biên lai' }).click();
    await expect(page.getByText('Biên lai đơn hàng')).toBeVisible();
});
test('A customer cannot read someone else\'s receipt', async ({ request }) => {
    const other = (await apiLogin(request, 'tuanpham@demo.com')).token;
    const res = await request.get(`${API_URL}/orders/${order.id}/receipt`, { headers: authHeaders(other) });
    expect(res.status()).toBe(403);
});
