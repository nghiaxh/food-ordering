import { count, desc, eq } from "drizzle-orm";
import { cartItems, chatMessages, notifications, orders, reviews, userAddresses, users, } from "../../db/schema.js";
import { db } from "../../lib/db.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { hashPassword } from "../../lib/password.js";
import { toUserJson } from "../../lib/serializers.js";
// Quan ly tai khoan khach hang: tao, sua, khoa, xoa khi chua co don hang.
export const listUsers = async () => {
    const userList = await db.query.users.findMany({ orderBy: [desc(users.id)] });
    return userList.map(toUserJson);
};
export const adminCreateUser = async (req) => {
    const exists = await db.query.users.findFirst({
        where: eq(users.email, req.email),
        columns: { id: true },
    });
    if (exists)
        throw badRequest("Email đã tồn tại");
    if (!req.password)
        throw badRequest("Mật khẩu không được để trống");
    const [user] = await db
        .insert(users)
        .values({
        email: req.email,
        password: await hashPassword(req.password),
        fullName: req.fullName,
        phone: req.phone || null,
        address: req.address ?? null,
        role: "CUSTOMER",
    })
        .returning();
    return toUserJson(user);
};
export const adminUpdateUser = async (id, req) => {
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!user)
        throw notFound("Không tìm thấy tài khoản");
    // Sua tai khoan quan tri de sua email/mat khau se lam mat quyen truy cap he thong nen bi chan.
    if (user.role === "ADMIN")
        throw badRequest("Không thể thao tác trên tài khoản quản trị");
    if (user.email !== req.email) {
        const exists = await db.query.users.findFirst({
            where: eq(users.email, req.email),
            columns: { id: true },
        });
        if (exists)
            throw badRequest("Email đã tồn tại");
    }
    const [updated] = await db
        .update(users)
        .set({
        email: req.email,
        fullName: req.fullName,
        phone: req.phone || null,
        address: req.address ?? null,
        ...(req.password ? { password: await hashPassword(req.password) } : {}),
    })
        .where(eq(users.id, id))
        .returning();
    return toUserJson(updated);
};
/** Khoa hoac xoa tai khoan quan tri se lam mat quyen truy cap he thong nen bi chan. */
export const setUserActive = async (id, active) => {
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!user)
        throw notFound("Không tìm thấy tài khoản");
    if (user.role === "ADMIN")
        throw badRequest("Không thể thao tác trên tài khoản quản trị");
    const [updated] = await db
        .update(users)
        .set({ active })
        .where(eq(users.id, id))
        .returning();
    return toUserJson(updated);
};
export const adminDeleteUser = async (id) => {
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!user)
        throw notFound("Không tìm thấy tài khoản");
    if (user.role === "ADMIN")
        throw badRequest("Không thể thao tác trên tài khoản quản trị");
    const [orderRows, reviewRows] = await Promise.all([
        db.select({ value: count() }).from(orders).where(eq(orders.userId, id)),
        db.select({ value: count() }).from(reviews).where(eq(reviews.userId, id)),
    ]);
    const orderCount = orderRows[0]?.value ?? 0;
    const reviewCount = reviewRows[0]?.value ?? 0;
    if (orderCount > 0 || reviewCount > 0) {
        const parts = [];
        if (orderCount > 0)
            parts.push(`${orderCount} đơn hàng`);
        if (reviewCount > 0)
            parts.push(`${reviewCount} đánh giá`);
        throw conflict(`Không xoá được: khách đã có ${parts.join(" và ")}. Hãy khoá tài khoản để giữ lịch sử.`);
    }
    await db.transaction(async (tx) => {
        await tx.delete(cartItems).where(eq(cartItems.userId, id));
        await tx.delete(chatMessages).where(eq(chatMessages.userId, id));
        await tx.delete(notifications).where(eq(notifications.userId, id));
        await tx.delete(userAddresses).where(eq(userAddresses.userId, id));
        await tx.delete(users).where(eq(users.id, id));
    });
};
