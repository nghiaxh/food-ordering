// Chi don QR chua tra tien moi het han thanh toan; COD tra khi giao nen khong tinh gio.
export const isAwaitingQrPayment = (order) => order.status === "PENDING" && order.paymentStatus === "UNPAID" && order.paymentMethod === "QR";
export const isExpiredUnpaidQr = (order, now, timeoutMs) => isAwaitingQrPayment(order) && now.getTime() - order.createdAt.getTime() >= timeoutMs;
/** Han tra tien de client dem nguoc; null khi don khong con cho thanh toan QR. */
export const paymentDeadlineAt = (order, timeoutMs) => isAwaitingQrPayment(order) ? new Date(order.createdAt.getTime() + timeoutMs).toISOString() : null;
