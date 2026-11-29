import { expect, test } from '@playwright/test';
import { API_URL } from './support/extended-api';
/** Tu khoa nam trong mo ta cua Goi cuon, khong nam trong ten mon: chung minh tim ca mo ta. */
const TERM = 'đậu phộng';
test('Ingredient search covers descriptions and returns rating fields', async ({ request }) => {
    const res = await request.get(`${API_URL}/foods`, { params: { ingredient: TERM } });
    expect(res.ok()).toBeTruthy();
    const list = await res.json();
    expect(list.map((food) => food.name)).toContain('Gỏi cuốn tôm thịt');
    expect(list.every((food) => typeof food.ratingAvg === 'number' && typeof food.reviewCount === 'number')).toBe(true);
});
test('Ingredient filter is restored from the menu URL', async ({ page }) => {
    await page.goto(`/?ingredient=${encodeURIComponent(TERM)}`);
    await expect(page.getByText(`Món có “${TERM}”`)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gỏi cuốn tôm thịt' })).toBeVisible();
});
