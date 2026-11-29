import { expect } from '@playwright/test';
import { API_URL, apiLogin, listFoods } from './extended-api';
const DEMO_EMAIL = 'tuanpham@demo.com';
export const SKIP_REASON = 'Chatbot AI needs a real AI_API_KEYS; CI skips this. Set the key and run npm run test:e2e:ai locally.';
// Luong khong goi AI van phai chay duoc khi CI de trong AI_API_KEYS.
export async function mockChatbotAvailable(page) {
    await page.route('**/api/chatbot/status', async (route) => {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ available: true, notice: null }) });
    });
}
export async function chatbotAvailable(request) {
    const res = await request.get(`${API_URL}/chatbot/status`);
    if (!res.ok())
        return false;
    const status = (await res.json());
    return status.available === true;
}
export async function openChatPanel(page) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Mở trợ lý' }).click();
    await expect(page.getByTestId('chatbot-panel')).toBeVisible();
}
export async function openChat(page) {
    await openChatPanel(page);
    await expect(page.getByLabel('Nhập câu hỏi cho chatbot')).toBeEnabled({ timeout: 10_000 }).catch(() => { });
}
export async function ask(page, question) {
    const botMessages = page.getByTestId('chatbot-bot-message');
    const before = await botMessages.count();
    const responsePromise = page.waitForResponse((res) => res.url().includes('/api/chatbot/chat') && res.request().method() === 'POST');
    await page.getByLabel('Nhập câu hỏi cho chatbot').fill(question);
    await page.getByRole('button', { name: 'Gửi câu hỏi' }).click();
    const response = await responsePromise;
    expect(response.status(), 'Chatbot should return 200 once the key is configured').toBe(200);
    const payload = response.request().postDataJSON();
    const body = (await response.json());
    await expect(botMessages).toHaveCount(before + 1, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Huỷ' })).toHaveCount(0, { timeout: 20_000 });
    return { body, payload };
}
export async function foodsById(request) {
    const foods = await listFoods(request);
    return new Map(foods.map((food) => [food.id, food]));
}
export async function signIn(page) {
    const session = await apiLogin(page.request, DEMO_EMAIL);
    await page.addInitScript((user) => localStorage.setItem('auth', JSON.stringify(user)), session);
    await page.goto('/');
}
