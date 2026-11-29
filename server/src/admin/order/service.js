import { and, desc, eq } from "drizzle-orm";
import { notifications, orderItems, orders, paymentTransactions, users, } from "../../db/schema.js";
import { db } from "../../lib/db.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { toOrderJson } from "../../lib/serializers.js";
import { toReceiptJson } from "../../user/order/receipt.js";
import { markUsed, storedPromotions, unmarkUsed } from "../../user/pricing/service.js";
import { canEditItems, isCreatableStatus, ORDER_STATUS_LABEL, parseStatus, statusPatch, } from "../../user/order/transitions.js";
import { adminOrderSchema } from "./schema.js";
import { ORDER_WITH, fillItems, transition, updatePayment, trimNote, notify } from "../../user/order/service.js";
const notifyMsg = (id, next) => ({
    CONFIRMED: `Đơn hàng #${id} đã được xác nhận.`,
    PREPARING: `Đơn hàng #${id} đang được vận chuyển.`,
    COMPLETED: `Đơn hàng #${id} đã giao. Cảm ơn bạn đã đặt món!`,
    CANCELLED: `Đơn hàng #${id} đã bị hủy. Liên hệ hotline nếu bạn cần hỗ trợ.`,
}[next] ?? null);
// Nghiep vu don hang: tao don (gia tu DB), vong doi trang thai mot chieu, thanh toan gia lap COD/QR.
export const updatePaymentStatus = (order, paid, client = db) => updatePayment(order, paid, client);
/** Hoan doi trang thai trong admin: transition mot chieu + thong bao cho khach theo dung noi dung. */
export async function adminUpdateStatus(id, status) {
    const next = parseStatus(status);
    const content = notifyMsg(id, next);
    const saved = await db.transaction(async (tx) => {
        const order = await tx.query.orders.findFirst({ where: eq(orders.id, id), with: ORDER_WITH });
        if (!order)
            throw notFound("Không tìm thấy đơn");
        if (order.status === next)
            return toOrderJson(order);
        const draft = {
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
        };
        transition(draft, next);
        // Dieu kien status giup request cung cap chuyen trang thai thanh no-op thay vi ghi de.
        const updated = await tx
            .update(orders)
            .set(statusPatch(next))
            .where(and(eq(orders.id, id), eq(orders.status, order.status)))
            .returning({ id: orders.id });
        if (updated.length > 0 && content)
            await notify(tx, order, content);
        return tx.query.orders.findFirst({
            where: eq(orders.id, id),
            with: ORDER_WITH,
        });
    });
    return toOrderJson(saved);
}
export async function adminCreateOrder(req) {
    if (!req.items || req.items.length === 0) {
        throw badRequest("Đơn phải có ít nhất một món");
    }
    const user = await db.query.users.findFirst({ where: eq(users.email, req.customerEmail) });
    if (!user)
        throw badRequest("Khách hàng không tồn tại");
    const order = await db.transaction(async (tx) => {
        const { items, priced } = await fillItems(tx, req.items);
        // Don moi luon bat dau o PENDING; admin chi duoc tao san trang thai di tiep duoc tu PENDING.
        let status = "PENDING";
        const paid = req.paid === true;
        if (req.status && req.status.trim()) {
            const next = parseStatus(req.status.trim());
            if (!isCreatableStatus(next)) {
                throw badRequest(`Không thể tạo đơn ở trạng thái "${ORDER_STATUS_LABEL[next]}"`);
            }
            // Tao thang sau buoc cho xac nhan voi QR thi phai da thu tien, nhu duong duyet don.
            if (next === "CONFIRMED" && req.paymentMethod === "QR" && !paid) {
                throw badRequest("Đơn chưa thanh toán nên chưa thể xác nhận");
            }
            status = next;
        }
        const [created] = await tx
            .insert(orders)
            .values({
            userId: user.id,
            receiverName: req.receiverName,
            phone: req.phone,
            address: req.address,
            paymentMethod: req.paymentMethod,
            note: trimNote(req.note),
            ...statusPatch(status),
            total: String(priced.total),
            discountTotal: String(priced.discountTotal),
        })
            .returning();
        if (!created)
            throw new Error("Không thể tạo đơn hàng");
        if (items.length > 0) {
            await tx.insert(orderItems).values(items.map((it) => ({
                orderId: created.id,
                foodId: it.foodId,
                quantity: it.quantity,
                price: String(it.price),
                discountAmount: String(it.discountAmount),
                promotionId: it.promotionId,
            })));
        }
        await markUsed(priced.appliedPromotions, tx);
        await tx.insert(paymentTransactions).values({
            orderId: created.id,
            method: created.paymentMethod,
            amount: String(created.total),
        });
        if (paid) {
            await tx.update(orders).set({ paymentStatus: "PAID" }).where(eq(orders.id, created.id));
            await tx
                .update(paymentTransactions)
                .set({ status: "PAID", paidAt: new Date() })
                .where(eq(paymentTransactions.orderId, created.id));
        }
        return created;
    });
    const full = await db.query.orders.findFirst({ where: eq(orders.id, order.id), with: ORDER_WITH });
    return toOrderJson(full);
}
export async function adminUpdateOrder(id, req) {
    // Khach hang cua don co dinh tu luc tao; req.customerEmail duoc gui len nhung bi bo qua.
    const order = await db.query.orders.findFirst({ where: eq(orders.id, id), with: ORDER_WITH });
    if (!order)
        throw notFound("Không tìm thấy đơn");
    if (order.status === "COMPLETED" || order.status === "CANCELLED") {
        throw badRequest(`Đơn đã ${order.status === "COMPLETED" ? "hoàn thành" : "hủy"} nên không sửa được nữa`);
    }
    const order2 = await db.transaction(async (tx) => {
        const data = {
            receiverName: req.receiverName,
            phone: req.phone,
            address: req.address,
            note: trimNote(req.note),
        };
        // Phương thức thanh toán chỉ sửa được khi đơn PENDING+UNPAID; đơn đã chốt thì chỉ
        // thay đổi thông tin giao hàng (như định nghĩa canEditItems trong transitions.ts).
        if (canEditItems(order))
            data.paymentMethod = req.paymentMethod ?? order.paymentMethod;
        // items rong hoac khong gui nghia la KHONG doi mon; chi danh sach co mon moi duoc thay the.
        if (req.items && req.items.length > 0) {
            if (!canEditItems(order)) {
                throw badRequest("Chỉ sửa được món khi đơn đang chờ xác nhận và chưa thanh toán");
            }
            const { items, priced } = await fillItems(tx, req.items);
            await tx.delete(orderItems).where(eq(orderItems.orderId, id));
            await tx
                .update(orders)
                .set({
                ...data,
                total: String(priced.total),
                discountTotal: String(priced.discountTotal),
            })
                .where(eq(orders.id, id));
            await tx.insert(orderItems).values(items.map((it) => ({
                orderId: id,
                foodId: it.foodId,
                quantity: it.quantity,
                price: String(it.price),
                discountAmount: String(it.discountAmount),
                promotionId: it.promotionId,
            })));
            await syncPromotionUsage(tx, order, priced.appliedPromotions);
            await tx
                .update(paymentTransactions)
                .set({ amount: String(priced.total) })
                .where(eq(paymentTransactions.orderId, id));
        }
        else {
            await tx.update(orders).set(data).where(eq(orders.id, id));
        }
        // Cap nhat thanh toan truoc khi doi trang thai: don QR chi duoc xac nhan khi da thu tien,
        // nen guard trong transition phai nhin thay trang thai thanh toan moi cua cung request.
        // Don da chot chi sua thong tin giao hang, nen bo qua paid thay vi cho dao PAID/UNPAID.
        if (req.paid != null && canEditItems(order)) {
            const current = await tx.query.orders.findFirst({
                where: eq(orders.id, id),
                with: { user: true },
            });
            if (current && req.paid !== (current.paymentStatus === "PAID")) {
                await updatePayment(current, req.paid, tx);
            }
        }
        if (req.status && req.status.trim()) {
            const next = parseStatus(req.status.trim());
            // So sánh với trạng thái hiện tại trong transaction: nếu có request khác cập
            // nhật trùng, request này là no-op thay vì throw 400 "chuyển từ X sang X".
            const current = await tx.query.orders.findFirst({ where: eq(orders.id, id) });
            if (!current)
                throw notFound("Không tìm thấy đơn");
            if (next !== current.status) {
                const draft = {
                    status: current.status,
                    paymentMethod: current.paymentMethod,
                    paymentStatus: current.paymentStatus,
                };
                transition(draft, next);
                await tx.update(orders).set(statusPatch(next)).where(eq(orders.id, id));
                const content = notifyMsg(id, next);
                if (content) {
                    const withUser = await tx.query.orders.findFirst({
                        where: eq(orders.id, id),
                        with: { user: true },
                    });
                    if (withUser)
                        await notify(tx, withUser, content);
                }
            }
        }
        return tx.query.orders.findFirst({ where: eq(orders.id, id), with: ORDER_WITH });
    });
    return toOrderJson(order2);
}
/**
 * Cap nhat so luot dung khuyen mai khi admin doi mon cua don.
 * Id KM duoc luu tren tung dong luc tao/sua don, nen hoan luot dung cu theo id da luu thay vi
 * tinh lai tu gia hien tai. KM xuat hien o ca hai danh sach se duoc tru roi cong lai.
 */
async function syncPromotionUsage(tx, order, applied) {
    await unmarkUsed(storedPromotions(order.items), tx);
    await markUsed(applied, tx);
}
export async function adminDeleteOrder(id) {
    const order = await db.query.orders.findFirst({ where: eq(orders.id, id), with: { items: true } });
    if (!order)
        throw notFound("Không tìm thấy đơn");
    // Xoa trong mot transaction de khong con du lieu moc: thong bao gan don khong co khoa
    // trong DB nen phai xoa tay, dong thanh toan va dong mon xoa theo don.
    await db.transaction(async (tx) => {
        await unmarkUsed(storedPromotions(order.items), tx);
        await tx.delete(notifications).where(eq(notifications.orderId, id));
        await tx.delete(paymentTransactions).where(eq(paymentTransactions.orderId, id));
        await tx.delete(orderItems).where(eq(orderItems.orderId, id));
        await tx.delete(orders).where(eq(orders.id, id));
    });
}
export async function adminListOrders() {
    const orderList = await db.query.orders.findMany({
        with: ORDER_WITH,
        orderBy: [desc(orders.createdAt)],
    });
    return orderList.map(toOrderJson);
}
export async function adminGetReceipt(id) {
    const order = await db.query.orders.findFirst({ where: eq(orders.id, id), with: ORDER_WITH });
    return toReceiptJson(order);
}
export async function adminGetOrder(id) {
    const order = await db.query.orders.findFirst({ where: eq(orders.id, id), with: ORDER_WITH });
    if (!order)
        throw notFound("Không tìm thấy đơn");
    return {
        id: order.id,
        user: order.user ? { id: order.user.id } : { id: order.userId },
        paymentStatus: order.paymentStatus,
    };
}
