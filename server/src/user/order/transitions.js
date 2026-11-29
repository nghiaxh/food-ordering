import { badRequest } from "../../lib/errors.js";
export const ORDER_STATUS_LABEL = {
    PENDING: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận",
    PREPARING: "Đang vận chuyển",
    COMPLETED: "Hoàn thành",
    CANCELLED: "Đã hủy",
};
export const canEditItems = (order) => order.status === "PENDING" && order.paymentStatus === "UNPAID";
export const STATUS_TIMESTAMP_FIELD = {
    CONFIRMED: "confirmedAt",
    PREPARING: "preparingAt",
    COMPLETED: "completedAt",
    CANCELLED: "cancelledAt",
};
/** Patch cap nhat DB: gan moc thoi gian cho trang thai moi de client hien timeline that. */
export const statusPatch = (next, now = new Date()) => {
    const field = STATUS_TIMESTAMP_FIELD[next];
    return field ? { status: next, [field]: now } : { status: next };
};
// Luat chuyen trang thai don hang mot chieu; tach khoi service de test doc lap.
export function isValidTransition(from, to) {
    if (from === "COMPLETED" || from === "CANCELLED")
        return false;
    // Trạng thái "Đang vận chuyển" (PREPARING) chỉ được chuyển sang Hoàn thành, không hủy được.
    if (from === "PREPARING" && to === "CANCELLED")
        return false;
    if (to === "CANCELLED")
        return true;
    switch (from) {
        case "PENDING":
            return to === "CONFIRMED";
        case "CONFIRMED":
            return to === "PREPARING";
        case "PREPARING":
            return to === "COMPLETED";
        default:
            return false;
    }
}
/**
 * Trang thai duoc phep luc TAO don moi: don luon bat dau o PENDING nen chi tao duoc
 * trang thai PENDING, CONFIRMED (duyet ngay) hoac CANCELLED; tao thang PREPARING/COMPLETED
 * se bo qua cac buoc trong vong doi don.
 */
export function isCreatableStatus(status) {
    return status === "PENDING" || isValidTransition("PENDING", status);
}
export const parseStatus = (status) => {
    if (["PENDING", "CONFIRMED", "PREPARING", "COMPLETED", "CANCELLED"].includes(status)) {
        return status;
    }
    throw badRequest("Trạng thái đơn không hợp lệ");
};
