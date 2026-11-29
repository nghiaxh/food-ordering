import { badRequest } from "../../lib/errors.js";
import { toOrderJson } from "../../lib/serializers.js";
import { env } from "../../config/env.js";
import { ownOrder, updatePayment } from "../order/service.js";
import { isExpiredUnpaidQr } from "../order/expiry.js";
const PAYMENT_TIMEOUT_MS = env.ORDER_PAYMENT_TIMEOUT_MINUTES * 60_000;
export async function payOrder(email, id) {
    const order = await ownOrder(email, id);
    // Client chi khoa nut; server phai tu chan de khach khong tu danh dau don COD la da tra.
    if (order.paymentMethod !== "QR")
        throw badRequest("Chỉ thanh toán được đơn đặt bằng mã QR");
    if (order.status !== "PENDING" || order.paymentStatus !== "UNPAID")
        throw badRequest("Đơn này không còn chờ thanh toán");
    if (isExpiredUnpaidQr(order, new Date(), PAYMENT_TIMEOUT_MS))
        throw badRequest("Đơn đã quá hạn thanh toán, vui lòng đặt lại");
    const updated = await updatePayment(order, true);
    return toOrderJson(updated);
}
