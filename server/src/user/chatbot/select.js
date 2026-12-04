import { and, eq, inArray, lte, gt, or, sql, notInArray } from "drizzle-orm";
import { foods, orderItems, orders } from "../../db/schema.js";
import { db } from "../../lib/db.js";
import { plain } from "../../lib/text-normalizer.js";
const DRINK_DESSERT_SLUGS = new Set(["do-uong", "trang-mieng"]);
const DRINK_WORDS = ["uong", "tra", "ca phe", "sinh to", "nuoc", "che", "banh", "trang mieng", "dessert"];
// Cot nullable: NOT ILIKE voi NULL tra NULL va loai mat ca dong, nen phai chap nhan NULL.
const notContains = (column, term) => or(sql`${column} IS NULL`, sql`${column} NOT ILIKE ${"%" + term + "%"}`);
const asksForDrinkOrDessert = (criteria) => {
    const text = plain([...criteria.groups, ...criteria.dishIds.map(String)].join(" "));
    return DRINK_WORDS.some((k) => text.includes(k));
};
const perDishCap = (criteria) => {
    if (!criteria.budgetTotal || criteria.budgetTotal <= 0)
        return null;
    const people = Math.max(1, criteria.people ?? 1);
    return Math.max(1, Math.floor(criteria.budgetTotal / people));
};
/** Dem so luong da ban theo mon bang mot query, khong lo N+1. Don huy khong tinh. */
const withSoldCounts = async (foodList) => {
    if (foodList.length === 0)
        return foodList;
    const rows = await db
        .select({ foodId: orderItems.foodId, sold: sql`sum(${orderItems.quantity})` })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .where(and(inArray(orderItems.foodId, foodList.map((f) => f.id)), sql`${orders.status} <> 'CANCELLED'`))
        .groupBy(orderItems.foodId);
    const byFood = new Map(rows.map((r) => [r.foodId, Number(r.sold)]));
    return foodList.map((food) => ({ ...food, soldCount: byFood.get(food.id) ?? 0 }));
};
export const filterMenu = async (criteria, options) => {
    const whereConditions = [eq(foods.available, true)];
    if (options.restrictToLast && options.lastFoodIds?.length) {
        whereConditions.push(inArray(foods.id, options.lastFoodIds));
    }
    if (options.restrictIds?.length) {
        whereConditions.push(inArray(foods.id, options.restrictIds));
    }
    if (options.excludeIds?.length) {
        whereConditions.push(notInArray(foods.id, options.excludeIds));
    }
    if (criteria.spicyMax != null)
        whereConditions.push(lte(foods.spicyLevel, criteria.spicyMax));
    if (criteria.spicyRequired)
        whereConditions.push(gt(foods.spicyLevel, 0));
    if (criteria.spicyMax === 0) {
        whereConditions.push(sql `${foods.name} NOT ILIKE ${"%ớt%"}`);
        whereConditions.push(notContains(foods.ingredients, "ớt"));
    }
    const cap = perDishCap(criteria);
    if (cap != null)
        whereConditions.push(sql `${foods.price}::numeric <= ${cap}`);
    if (criteria.exclude?.length) {
        for (const a of criteria.exclude) {
            whereConditions.push(notContains(foods.allergens, a));
            whereConditions.push(notContains(foods.ingredients, a));
        }
    }
    if (criteria.diets?.length) {
        for (const d of criteria.diets) {
            whereConditions.push(sql `${foods.dietaryTags} ILIKE ${"%" + d + "%"}`);
        }
    }
    if (criteria.dishIds?.length) {
        whereConditions.push(inArray(foods.id, criteria.dishIds));
    }
    const rows = await db.query.foods.findMany({
        where: and(...whereConditions),
        with: { category: true },
    });
    // Xep o JS sau khi loc nhom: cat 40 truoc buoc loc mon chinh/do uong se lam mat mon ban chay.
    let result = await withSoldCounts(rows.filter((f) => f.available));
    const wantsMain = criteria.groups.some((g) => plain(g).includes("mon chinh") || plain(g).includes("mon man"));
    const wantsDrink = asksForDrinkOrDessert(criteria);
    const both = wantsDrink && wantsMain;
    if (!wantsDrink || wantsMain) {
        const mains = result.filter((f) => !DRINK_DESSERT_SLUGS.has(f.category?.slug ?? ""));
        const drinks = result.filter((f) => DRINK_DESSERT_SLUGS.has(f.category?.slug ?? ""));
        if (mains.length > 0) {
            result = mains;
            // both: neu khong co mon chinh nao khop thi result dang chua drinks, khong concat lap.
            if (both && drinks.length > 0)
                result = result.concat(drinks);
        }
    }
    if (criteria.groups?.length && !both) {
        const wanted = criteria.groups.map((c) => plain(c));
        const matched = result.filter((f) => {
            const name = plain(f.category?.name ?? "");
            if (!name)
                return false;
            return wanted.some((c) => name.includes(c) || c.includes(name));
        });
        if (matched.length > 0)
            result = matched;
    }
    return result
        .sort((a, b) => b.soldCount - a.soldCount || Number(a.price) - Number(b.price) || a.id - b.id)
        .slice(0, 40);
};
export const buildCards = (foods, maxSugg) => {
    return foods.slice(0, maxSugg).map((f) => ({
        id: f.id,
        name: f.name,
        imageUrl: f.imageUrl,
        categoryName: f.category?.name ?? null,
    }));
};
export const quickRepliesFor = (cards) => {
    return cards.length > 0 ? ["Món khác", "Món chay không cay"] : ["Gợi ý món cho 2 người", "Giờ mở cửa là mấy giờ?"];
};
