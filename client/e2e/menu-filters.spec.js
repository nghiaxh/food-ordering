import { expect, test } from '@playwright/test';
test('Serving filter shows any-serving by default and can be cleared', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: /Khẩu phần:/ });
    await expect(trigger).toHaveText('Khẩu phần: Mọi khẩu phần');
    await trigger.click();
    await page.locator('[data-dropdown-option]').getByText('2 người', { exact: true }).click();
    await expect(trigger).toHaveText('Khẩu phần: 2 người');
    await trigger.click();
    await page.locator('[data-dropdown-option]').getByText('Mọi khẩu phần', { exact: true }).click();
    await expect(trigger).toHaveText('Khẩu phần: Mọi khẩu phần');
});
