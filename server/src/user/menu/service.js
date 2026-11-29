import { and, asc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "../../lib/db.js";
import { categories, foods, reviews } from "../../db/schema.js";
import { notFound } from "../../lib/errors.js";
import { plain } from "../../lib/text-normalizer.js";
import { toCategoryJson, toFoodJson } from "../../lib/serializers.js";
import { decorateFoods } from "../pricing/service.js";
// Thoat ky tu dac biet cua LIKE de nguoi dung tim ca "%" ma khong khop moi mon.
const likePattern = (value) => `%${value.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
/** Dem diem danh gia trung binh cho danh sach mon bang mot query, khong lo N+1. */
async function withRatings(foodList) {
    if (foodList.length === 0)
        return foodList;
    const rows = await db
        .select({ foodId: reviews.foodId, avg: sql`avg(${reviews.rating})`, count: sql`count(*)` })
        .from(reviews)
        .where(inArray(reviews.foodId, foodList.map((f) => f.id)))
        .groupBy(reviews.foodId);
    const byFood = new Map(rows.map((r) => [r.foodId, r]));
    return foodList.map((food) => {
        const r = byFood.get(food.id);
        return {
            ...food,
            ratingAvg: r ? Number(r.avg) : 0,
            reviewCount: r ? Number(r.count) : 0,
        };
    });
}
export async function searchFoods(filter) {
    const conditions = [];
    if (filter.categoryId !== undefined) {
        conditions.push(eq(foods.categoryId, filter.categoryId));
    }
    if (filter.minPrice !== undefined) {
        conditions.push(gte(foods.price, String(filter.minPrice)));
    }
    if (filter.maxPrice !== undefined) {
        conditions.push(lte(foods.price, String(filter.maxPrice)));
    }
    // Loc theo khau phan: mon phuc vu tu so nguoi dang chon tro len.
    if (filter.people !== undefined) {
        conditions.push(gte(foods.servingSize, filter.people));
    }
    const ingredient = filter.ingredient?.trim();
    if (ingredient) {
        const pattern = likePattern(ingredient);
        conditions.push(or(ilike(foods.ingredients, pattern), ilike(foods.description, pattern)));
    }
    const foodList = await db.query.foods.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: { category: true },
        orderBy: [asc(foods.id)],
    });
    const keyword = plain(filter.keyword);
    const matched = keyword ? foodList.filter((f) => plain(f.name).includes(keyword)) : foodList;
    const decorated = await decorateFoods(await withRatings(matched));
    return decorated.map((f) => toFoodJson(f));
}
export async function getFood(id) {
    const food = await db.query.foods.findFirst({
        where: eq(foods.id, id),
        with: { category: true },
    });
    if (!food)
        throw notFound("Không tìm thấy món ăn");
    const [rated] = await withRatings([food]);
    const [decorated] = await decorateFoods([rated]);
    return toFoodJson(decorated);
}
export async function listCategories() {
    const catList = await db.query.categories.findMany({
        orderBy: [asc(categories.id)],
    });
    return catList.map(toCategoryJson);
}
