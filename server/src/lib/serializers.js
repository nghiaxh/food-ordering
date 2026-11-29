import { env } from "../config/env.js";
import { paymentDeadlineAt } from "../user/order/expiry.js";
const PAYMENT_TIMEOUT_MS = env.ORDER_PAYMENT_TIMEOUT_MINUTES * 60_000;
export const toCategoryJson = (c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    imageUrl: c.imageUrl,
    description: c.description,
});
// Shape Food tra ra client; cac truong giam gia transient do lop pricing dien them.
export const toFoodJson = (food) => {
    const extras = {};
    if (food.discountedPrice !== undefined)
        extras.discountedPrice = Number(food.discountedPrice);
    if (food.discountAmount !== undefined)
        extras.discountAmount = Number(food.discountAmount);
    if (food.discountPercent !== undefined)
        extras.discountPercent = food.discountPercent;
    if (food.discountLabel !== undefined)
        extras.discountLabel = food.discountLabel;
    if (food.ratingAvg !== undefined)
        extras.ratingAvg = Number(food.ratingAvg);
    if (food.reviewCount !== undefined)
        extras.reviewCount = Number(food.reviewCount);
    return {
        id: food.id,
        name: food.name,
        category: food.category ? toCategoryJson(food.category) : null,
        description: food.description,
        ingredients: food.ingredients,
        price: Number(food.price),
        imageUrl: food.imageUrl,
        servingSize: food.servingSize,
        spicyLevel: food.spicyLevel,
        dietaryTags: food.dietaryTags,
        allergens: food.allergens,
        available: food.available,
        ...extras,
    };
};
export const toUserJson = (u) => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    address: u.address,
    role: u.role,
    active: u.active,
    createdAt: u.createdAt.toISOString(),
});
export const toCartItemJson = (item) => ({
    food: item.food ? toFoodJson(item.food) : null,
    quantity: item.quantity,
});
export const toOrderItemJson = (item) => ({
    id: item.id,
    food: item.food ? toFoodJson(item.food) : null,
    quantity: item.quantity,
    price: Number(item.price),
    discountAmount: Number(item.discountAmount),
});
export const toOrderJson = (order) => ({
    id: order.id,
    ...(order.user ? { user: toUserJson(order.user) } : {}),
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    total: Number(order.total),
    discountTotal: Number(order.discountTotal),
    receiverName: order.receiverName,
    phone: order.phone,
    address: order.address,
    note: order.note,
    createdAt: order.createdAt.toISOString(),
    /** Moc that cua tung buoc; null neu don chua di qua buoc do. */
    confirmedAt: order.confirmedAt?.toISOString() ?? null,
    preparingAt: order.preparingAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    /** Han tra tien de client dem nguoc; null voi COD, don da tra tien hoac da chot. */
    paymentDeadlineAt: paymentDeadlineAt(order, PAYMENT_TIMEOUT_MS),
    items: (order.items ?? []).map(toOrderItemJson),
});
export const toNotificationJson = (n) => ({
    id: n.id,
    content: n.content,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
    /** Don lien quan; null voi thong bao cu nen chi danh dau da doc, khong dieu huong. */
    orderId: n.orderId,
});
