import { and, desc, eq } from "drizzle-orm";
import { db } from "../../lib/db.js";
import { foods, orderItems, orders, reviews, users } from "../../db/schema.js";
import { forbidden, badRequest, notFound } from "../../lib/errors.js";
const normalizeComment = (comment) => {
    const trimmed = comment?.trim();
    return trimmed ? trimmed : null;
};
const toReviewJson = (r, currentUserId) => ({
    id: r.id,
    userName: r.user?.fullName ?? null,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
    // mine chi la goi y hien thi nut Sua/Xoa; quyen that van duoc kiem o server moi request.
    mine: currentUserId !== undefined && r.userId === currentUserId,
});
export async function listByFood(foodId, currentUserId) {
    // Mon khong ton tai phai ve 404 chu khong phai danh sach rong: client can phan biet
    // "chua co danh gia" va "mon da bi xoa/khong hop le".
    const food = await db.query.foods.findFirst({
        where: eq(foods.id, foodId),
        columns: { id: true },
    });
    if (!food)
        throw notFound("Không tìm thấy món ăn");
    const list = await db.query.reviews.findMany({
        where: eq(reviews.foodId, foodId),
        with: { user: { columns: { fullName: true } } },
        orderBy: [desc(reviews.createdAt)],
    });
    return list.map((r) => toReviewJson(r, currentUserId));
}
export async function create(userId, req) {
    // Chi mon trong don hoan thanh cua chinh minh moi duoc danh gia ("danh gia sau khi dung").
    const [ordered] = await db
        .select({ id: orders.id })
        .from(orders)
        .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
        .where(and(eq(orders.userId, userId), eq(orders.status, "COMPLETED"), eq(orderItems.foodId, req.foodId)))
        .limit(1);
    if (!ordered) {
        throw forbidden("Bạn chỉ có thể đánh giá món đã dùng trong đơn hàng hoàn thành");
    }
    const food = await db.query.foods.findFirst({
        where: eq(foods.id, req.foodId),
        columns: { id: true },
    });
    if (!food)
        throw notFound("Không tìm thấy món ăn");
    // Moi user mot danh gia cho moi mon; migration 0007 co unique index nen request trung van bi chan.
    const [existing] = await db
        .select({ id: reviews.id })
        .from(reviews)
        .where(and(eq(reviews.userId, userId), eq(reviews.foodId, req.foodId)))
        .limit(1);
    if (existing) {
        throw badRequest("Bạn đã đánh giá món này rồi, hãy sửa đánh giá cũ của bạn");
    }
    const [review] = await db
        .insert(reviews)
        .values({
        userId,
        foodId: req.foodId,
        rating: req.rating,
        comment: normalizeComment(req.comment),
    })
        .onConflictDoNothing()
        .returning();
    if (!review)
        throw badRequest("Bạn đã đánh giá món này rồi, hãy sửa đánh giá cũ của bạn");
    const user = await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: { fullName: true },
    });
    return toReviewJson({ ...review, user: { fullName: user?.fullName ?? null } }, userId);
}
export async function update(userId, id, req) {
    const review = await ownReview(userId, id);
    const [saved] = await db
        .update(reviews)
        .set({ rating: req.rating, comment: normalizeComment(req.comment) })
        .where(eq(reviews.id, review.id))
        .returning();
    const user = await db.query.users.findFirst({
        where: eq(users.id, userId),
        columns: { fullName: true },
    });
    return toReviewJson({ ...saved, user: { fullName: user?.fullName ?? null } }, userId);
}
export async function remove(userId, id) {
    const review = await ownReview(userId, id);
    await db.delete(reviews).where(eq(reviews.id, review.id));
}
/** Sua/xoa chi ap dung cho danh gia cua chinh nguoi dang dang nhap. */
async function ownReview(userId, id) {
    const review = await db.query.reviews.findFirst({ where: eq(reviews.id, id) });
    if (!review)
        throw notFound("Không tìm thấy đánh giá");
    if (review.userId !== userId) {
        throw forbidden("Bạn chỉ có thể sửa hoặc xóa đánh giá của mình");
    }
    return review;
}
