import { expect, test } from '@playwright/test';
import { API_URL, apiLogin, authHeaders, firstAvailableFoodId, loginInBrowser } from './support/extended-api';
/** Tai khoan rieng de test khong anh huong danh sach yeu thich cua cac ca khac. */
const FAVORITE_EMAIL = 'linhduong@demo.com';
test.describe.configure({ mode: 'serial' });
let session;
let foodId;
test.beforeEach(async ({ request }) => {
    session = await apiLogin(request, FAVORITE_EMAIL);
    foodId = await firstAvailableFoodId(request);
    await request.delete(`${API_URL}/favorites/${foodId}`, { headers: authHeaders(session.token) });
});
test.afterEach(async ({ request }) => {
    if (session && foodId)
        await request.delete(`${API_URL}/favorites/${foodId}`, { headers: authHeaders(session.token) });
});
test('Guest is sent to login when tapping the favorite button', async ({ page }) => {
    await page.goto(`/foods/${foodId}`);
    await page.getByRole('button', { name: /Yêu thích/ }).first().click();
    await expect(page).toHaveURL(/\/login$/);
});
test('Favorite survives reload and can be removed from the favorites page', async ({ page }) => {
    await loginInBrowser(page, FAVORITE_EMAIL);
    await page.goto(`/foods/${foodId}`);
    await page.getByRole('button', { name: /Yêu thích/ }).last().click();
    await expect(page.getByRole('button', { name: /Đã yêu thích/ })).toBeVisible();
    await page.goto('/favorites');
    await expect(page.getByRole('heading', { name: 'Món yêu thích' })).toBeVisible();
    await expect(page.locator('.grid > div').first()).toBeVisible();
    await page.reload();
    await expect(page.locator('.grid > div').first()).toBeVisible();
    await page.getByRole('button', { name: /Bỏ yêu thích/ }).first().click();
    await expect(page.getByText('Bạn chưa lưu món nào')).toBeVisible();
    await expect.poll(async () => {
        const res = await page.request.get(`${API_URL}/favorites`, { headers: authHeaders(session.token) });
        return res.json();
    }).toEqual([]);
});
