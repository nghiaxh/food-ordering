import { notFound } from "../../lib/errors.js";
import { ORDER_STATUS_LABEL } from "./transitions.js";
/** Du lieu bien lai duoc dung chung cho khach va admin; moi gia tri lap tu DB luc doc. */
export function toReceiptJson(order) {
    if (!order)
        throw notFound("Không tìm thấy đơn");
    return {
        id: order.id,
        code: `FO-${String(order.id).padStart(4, "0")}`,
        createdAt: order.createdAt.toISOString(),
        status: order.status,
        statusLabel: ORDER_STATUS_LABEL[order.status] ?? order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        receiverName: order.receiverName,
        phone: order.phone,
        address: order.address,
        note: order.note,
        discountTotal: Number(order.discountTotal ?? 0),
        total: Number(order.total),
        items: (order.items ?? []).map((item) => {
            const unitPrice = Number(item.price);
            const discount = Number(item.discountAmount ?? 0);
            return {
                name: item.food?.name ?? "Món đã xóa",
                quantity: item.quantity,
                unitPrice,
                discountAmount: discount,
                lineTotal: unitPrice * item.quantity - discount,
            };
        }),
    };
}
