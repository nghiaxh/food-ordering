import { updatePayment } from "../../user/order/service.js";
export const updatePaymentStatus = (order, paid, client) => updatePayment(order, paid, client);
