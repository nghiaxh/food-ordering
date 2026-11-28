import { expect } from '@playwright/test';
/**
 * Du lieu E2E dung API that de dung/ don trang thai thay vi dung CSDL truc tiep.
 * `VITE_API_URL` cua client tro thang cong 8080 nen test cung goi cung dia chi do.
 */
export const API_URL = process.env.API_URL ?? 'http://localhost:8080/api';
/** Mat khau cua tai khoan demo luon la phan truoc dau `@`. */
export function demoPassword(email) {
    return email.split('@')[0];
}
export function authHeaders(token) {
    return { Authorization: `Bearer ${token}` };
}
export async function apiLogin(request, email) {
    const res = await request.post(`${API_URL}/auth/login`, {
        data: { email, password: demoPassword(email) },
    });
    if (!res.ok()) {
        throw new Error(`API login failed for ${email}: ${res.status()} ${await res.text()}`);
    }
    return (await res.json());
}
/** Dang nhap qua giao dien; dung khi da ve trang chu de form va store gio da san sang. */
export async function loginInBrowser(page, email) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(demoPassword(email));
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    // Absolute pathname check vi `waitForURL('/')` so khop ca URL goc co origin.
    await page.waitForURL((url) => url.pathname === '/');
}
export async function clearCart(request, token) {
    await request.delete(`${API_URL}/cart`, { headers: authHeaders(token) });
}
/**
 * Nut them chi co tren trang chi tiet; sau khi them drawer gio tu mo.
 */
export async function openFoodAndAdd(page, food, quantity = 1) {
    await page.goto(`/foods/${food.id}`);
    await expect(page.getByRole('heading', { name: food.name })).toBeVisible();
    for (let i = 1; i < quantity; i += 1) {
        await page.getByRole('button', { name: 'Tăng số lượng' }).click();
    }
    await page.getByRole('button', { name: 'Thêm vào giỏ' }).click();
    await expect(page.getByText(`Đã thêm ${quantity} phần ${food.name} vào giỏ`, { exact: true })).toBeVisible();
}
export async function listFoods(request) {
    const res = await request.get(`${API_URL}/foods`);
    if (!res.ok())
        throw new Error(`Could not load the menu: ${res.status()}`);
    return (await res.json());
}
export async function foodIdByName(request, name) {
    const food = (await listFoods(request)).find((f) => f.name === name);
    if (!food)
        throw new Error(`Food "${name}" not found in the seed data`);
    return food.id;
}
export async function firstAvailableFoodId(request) {
    const food = (await listFoods(request)).find((f) => f.available);
    if (!food)
        throw new Error('No available dish in the menu');
    return food.id;
}
export async function getReviews(request, token, foodId) {
    const res = await request.get(`${API_URL}/reviews/food/${foodId}`, {
        headers: authHeaders(token),
    });
    if (!res.ok())
        throw new Error(`Could not load reviews: ${res.status()}`);
    return (await res.json());
}
export async function findMyReview(request, token, foodId) {
    return (await getReviews(request, token, foodId)).find((r) => r.mine);
}
export async function deleteMyReviews(request, token, foodId) {
    for (const review of (await getReviews(request, token, foodId)).filter((r) => r.mine)) {
        await request.delete(`${API_URL}/reviews/${review.id}`, { headers: authHeaders(token) });
    }
}
export async function createReview(request, token, foodId, rating, comment) {
    const res = await request.post(`${API_URL}/reviews`, {
        headers: authHeaders(token),
        data: { foodId, rating, comment },
    });
    if (!res.ok())
        throw new Error(`Could not create the review: ${res.status()} ${await res.text()}`);
}
/** Moi don moi sinh mot thong bao "da duoc tao" nen test thong bao khong phu thuoc seed. */
export async function createOrder(request, token, foodId, receiver) {
    const res = await request.post(`${API_URL}/orders`, {
        headers: authHeaders(token),
        data: {
            items: [{ foodId, quantity: 1 }],
            receiverName: receiver.fullName,
            phone: receiver.phone,
            address: receiver.address,
            paymentMethod: 'COD',
        },
    });
    if (!res.ok())
        throw new Error(`Could not create the order: ${res.status()} ${await res.text()}`);
    return (await res.json());
}
export async function getNotifications(request, token) {
    const res = await request.get(`${API_URL}/notifications`, { headers: authHeaders(token) });
    if (!res.ok())
        throw new Error(`Could not load notifications: ${res.status()}`);
    return (await res.json());
}
export async function markNotificationRead(request, token, id) {
    await request.post(`${API_URL}/notifications/${id}/read`, { headers: authHeaders(token) });
}
/** Don thong bao do chinh test tao de lan chay sau khong phinh danh sach. */
export async function deleteNotificationsForOrder(request, token, orderId) {
    for (const notification of (await getNotifications(request, token)).filter((n) => n.orderId === orderId)) {
        await request.delete(`${API_URL}/notifications/${notification.id}`, {
            headers: authHeaders(token),
        });
    }
}
