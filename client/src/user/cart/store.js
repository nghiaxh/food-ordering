import { defineStore } from 'pinia';
import { addCartItem, clearCart, getCart, removeCartItem, setCartItemQuantity } from '@/user/cart/api';
import { useAuthStore } from '@/user/auth/store';
import { message } from '@/shared/api/message';
const loggedIn = () => !!useAuthStore().user;
/**
 * Thay dong optimistic bang CartItem server tra: food day du field, price la so va
 * available dung, nen mon them tu chatbot khong con hien "Het mon" gia.
 */
const withServerItem = (items, item) => {
    const id = item.food?.id;
    if (id == null)
        return items;
    return items.some((i) => i.food?.id === id)
        ? items.map((i) => (i.food?.id === id ? item : i))
        : [...items, item];
};
/**
 * So thu tu request theo tung mon: chi response cua request moi nhat duoc ghi vao gio.
 * So sanh so luong khong du tin vi response ve muon van co the mang so khac dong dang hien thi
 * (vi du server da cong don tu thiet bi khac) va khi do dong tam giu nguyen object thieu field.
 */
const requestSeq = new Map();
/** Tang khi xoa sach gio de response dang bay khong dung lai dong vua xoa. */
let cartGeneration = 0;
const beginRequest = (foodId) => {
    const seq = (requestSeq.get(foodId) ?? 0) + 1;
    requestSeq.set(foodId, seq);
    return { seq, generation: cartGeneration };
};
const canApply = (foodId, token) => token.generation === cartGeneration && requestSeq.get(foodId) === token.seq;
export const useCartStore = defineStore('cart', {
    state: () => ({
        items: [],
        loaded: !loggedIn(),
        // Danh sach mon duoc chon de dat; mac dinh chon tat ca khi tai gio.
        selectedIds: [],
    }),
    getters: {
        count: (state) => state.items.reduce((n, i) => n + i.quantity, 0),
        total: (state) => state.items.reduce((sum, i) => sum + (i.food?.price ?? 0) * i.quantity, 0),
        selectedItems: (state) => state.items.filter((i) => i.food != null && state.selectedIds.includes(i.food.id)),
        hasSelection: (state) => state.items.some((i) => i.food != null && state.selectedIds.includes(i.food.id)),
    },
    actions: {
        async load() {
            if (!loggedIn()) {
                this.items = [];
                this.selectedIds = [];
                this.loaded = true;
                return;
            }
            try {
                this.items = await getCart();
                this.selectedIds = this.items.map((i) => i.food?.id).filter((id) => id != null);
                this.loaded = true;
            }
            catch {
                this.loaded = true;
            }
        },
        async add(food, quantity = 1) {
            // UI da chan khach; store van kiem tra lan nua de khong ai tao duoc gio local.
            if (!loggedIn())
                return false;
            const token = beginRequest(food.id);
            const before = this.items;
            const existing = before.find((i) => i.food?.id === food.id);
            this.items = existing
                ? before.map((i) => (i.food?.id === food.id ? { ...i, quantity: i.quantity + quantity } : i))
                : [...before, { food, quantity }];
            if (!this.selectedIds.includes(food.id))
                this.selectedIds.push(food.id);
            try {
                const saved = await addCartItem(food.id, quantity);
                if (canApply(food.id, token))
                    this.items = withServerItem(this.items, saved);
                return true;
            }
            catch {
                if (canApply(food.id, token))
                    this.items = before;
                message.error('Không thêm được món vào giỏ. Vui lòng thử lại.');
                return false;
            }
        },
        async setQuantity(foodId, quantity) {
            if (!loggedIn())
                return;
            const token = beginRequest(foodId);
            const before = this.items;
            const current = before.find((i) => i.food?.id === foodId);
            if (!current)
                return;
            this.items = before.map((i) => (i.food?.id === foodId ? { ...i, quantity } : i));
            try {
                const saved = await setCartItemQuantity(foodId, quantity);
                if (canApply(foodId, token))
                    this.items = withServerItem(this.items, saved);
            }
            catch {
                if (canApply(foodId, token))
                    this.items = before;
                message.error('Không cập nhật được giỏ hàng. Vui lòng thử lại.');
            }
        },
        async remove(foodId) {
            if (!loggedIn())
                return;
            // Request dang bay cua chinh mon nay khong duoc dung lai dong vua xoa.
            const token = beginRequest(foodId);
            const before = this.items;
            this.items = before.filter((i) => i.food?.id !== foodId);
            this.selectedIds = this.selectedIds.filter((id) => id !== foodId);
            try {
                await removeCartItem(foodId);
            }
            catch {
                // Chi khoi phuc khi khong co request moi cua mon nay chen vao.
                if (canApply(foodId, token))
                    this.items = before;
                message.error('Không xóa được món khỏi giỏ. Vui lòng thử lại.');
            }
        },
        async clear() {
            if (!loggedIn())
                return;
            const before = this.items;
            // Token generation chan rollback khi da co lan clear/reset khac chen vao.
            const token = { generation: ++cartGeneration };
            this.items = [];
            this.selectedIds = [];
            try {
                await clearCart();
            }
            catch {
                if (token.generation === cartGeneration)
                    this.items = before;
                message.error('Không xóa được giỏ hàng. Vui lòng thử lại.');
            }
        },
        toggleSelect(foodId) {
            const idx = this.selectedIds.indexOf(foodId);
            if (idx === -1)
                this.selectedIds.push(foodId);
            else
                this.selectedIds.splice(idx, 1);
        },
        selectAll() {
            this.selectedIds = this.items.map((i) => i.food?.id).filter((id) => id != null);
        },
        clearSelection() {
            this.selectedIds = [];
        },
        isSelected(foodId) {
            return this.selectedIds.includes(foodId);
        },
        async removeSelected() {
            const ids = [...this.selectedIds];
            for (const id of ids) {
                await this.remove(id);
            }
            this.selectedIds = [];
        },
        resetLocal() {
            cartGeneration += 1;
            this.items = [];
            this.selectedIds = [];
            this.loaded = true;
        },
    },
});
