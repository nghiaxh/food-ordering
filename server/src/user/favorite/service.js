import { and, desc, eq } from "drizzle-orm";
import { db } from "../../lib/db.js";
import { favorites, foods, users } from "../../db/schema.js";
import { notFound, unauthorized } from "../../lib/errors.js";
import { toFoodJson } from "../../lib/serializers.js";
import { decorateFoods } from "../pricing/service.js";
const getUserOrThrow = async (email) => {
    const user = await db.query.users.findFirst({ where: eq(users.email, email) });
    if (!user)
        throw unauthorized("Phiên đăng nhập không hợp lệ");
    return user;
};
export async function listFavorites(email) {
    const user = await getUserOrThrow(email);
    const rows = await db.query.favorites.findMany({
        where: eq(favorites.userId, user.id),
        with: { food: { with: { category: true } } },
        orderBy: [desc(favorites.createdAt)],
    });
    // Mon da bi xoa van con dong yeu thich: bo qua thay tra ve the khong co du lieu.
    const list = rows.map((row) => row.food).filter(Boolean);
    const decorated = await decorateFoods(list);
    return decorated.map(toFoodJson);
}
export async function addFavorite(email, foodId) {
    const user = await getUserOrThrow(email);
    const food = await db.query.foods.findFirst({ where: eq(foods.id, foodId) });
    if (!food)
        throw notFound("Không tìm thấy món ăn");
    await db.insert(favorites).values({ userId: user.id, foodId }).onConflictDoNothing();
    return { foodId };
}
export async function removeFavorite(email, foodId) {
    const user = await getUserOrThrow(email);
    const row = await db.query.favorites.findFirst({
        where: and(eq(favorites.userId, user.id), eq(favorites.foodId, foodId)),
    });
    if (!row)
        throw notFound("Món chưa có trong danh sách yêu thích");
    await db.delete(favorites).where(eq(favorites.id, row.id));
    return {};
}
