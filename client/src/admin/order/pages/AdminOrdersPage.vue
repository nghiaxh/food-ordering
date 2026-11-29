<script setup>
import { computed, h, reactive, ref, watchEffect } from 'vue';
import { NButton, NCheckbox, NDataTable, NDrawer, NDrawerContent, NInput, NInputNumber, NSelect, NForm, NFormItem, NIcon, NEmpty, NModal, NTag, NTooltip, } from 'naive-ui';
import { TrashOutline, ReceiptOutline } from '@vicons/ionicons5';
import { adminDeleteOrder, adminGetReceipt, adminGetOrders, adminSaveOrder, adminUpdateOrderStatus, } from '@/admin/order/api';
import { adminGetUsers } from '@/admin/customer/api';
import { adminUpdateOrderPayment } from '@/admin/payment/api';
import { getFoods } from '@/user/menu/api';
import useAsyncData from '@/composables/useAsyncData';
import useAsyncAction from '@/composables/useAsyncAction';
import useBusySet from '@/composables/useBusySet';
import { formatVND } from '@/shared/utils/format';
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_METHODS, allowedNextStatuses, canConfirmOrder, orderCode } from '@/shared/utils/orders';
import { PHONE_PATTERN } from '@/shared/utils/validators';
import { confirmRemove, runAndMessage, STATUS_TONE_CLASS } from '@/admin/components/shared';
import PageCard from '@/admin/components/PageCard.vue';
import PageHeader from '@/admin/components/PageHeader.vue';
import StatusDot from '@/admin/components/StatusDot.vue';
import TableSkeleton from '@/admin/components/TableSkeleton.vue';
import FormModal from '@/components/FormModal.vue';
import OrderReceipt from '@/shared/components/OrderReceipt.vue';
import { message } from '@/shared/api/message';
const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED'];
const CREATABLE_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED'];
const STATUS_TONE = {
    PENDING: 'warning',
    CONFIRMED: 'info',
    PREPARING: 'progress',
    COMPLETED: 'success',
    CANCELLED: 'danger',
};
const { data: orders, loading, error, refresh } = useAsyncData(() => adminGetOrders(), () => []);
const { data: users } = useAsyncData(() => adminGetUsers(), () => []);
const { data: foods } = useAsyncData(() => getFoods(undefined, undefined), () => []);
watchEffect(() => {
    if (error.value)
        message.error('Không tải được đơn hàng');
});
const { run: updateStatus } = useAsyncAction((payload) => adminUpdateOrderStatus(payload.id, payload.status));
const { run: updatePayment } = useAsyncAction((payload) => adminUpdateOrderPayment(payload.id, payload.paid));
const { run: saveOrder, pending: saving } = useAsyncAction((payload) => adminSaveOrder(payload.id, payload.data));
const { run: deleteOrder } = useAsyncAction((id) => adminDeleteOrder(id));
const { busyIds, mark } = useBusySet();
const statusFilter = ref('ALL');
const detailId = ref(null);
const receipt = ref(null);
const receiptLoading = ref(false);
const openReceipt = async (id) => {
    receipt.value = null;
    receiptLoading.value = true;
    try {
        receipt.value = await adminGetReceipt(id);
    }
    catch {
        message.error('Không tải được biên lai. Vui lòng thử lại.');
    }
    finally {
        receiptLoading.value = false;
    }
};
const modal = ref(false);
const editing = ref(null);
const detail = computed(() => orders.value?.find((o) => o.id === detailId.value) ?? null);
const rows = computed(() => {
    const list = orders.value ?? [];
    const filtered = statusFilter.value === 'ALL' ? list : list.filter((o) => o.status === statusFilter.value);
    return [...filtered].sort((a, b) => b.id - a.id);
});
const finalState = (o) => o.status === 'COMPLETED' || o.status === 'CANCELLED';
// Don da giao/huy bi khoa; da thu tien hoac da xac nhan chi sua thong tin giao hang.
const itemsLocked = computed(() => !!editing.value && !(editing.value.status === 'PENDING' && editing.value.paymentStatus === 'UNPAID'));
const changeStatus = async (id, status) => {
    mark(id, true);
    const res = await updateStatus({ id, status });
    mark(id, false);
    await runAndMessage(res, {
        success: 'Đã cập nhật trạng thái',
        fallback: 'Cập nhật thất bại',
        onSuccess: () => void refresh(),
    });
};
const changePayment = async (id, paid) => {
    mark(id, true);
    const res = await updatePayment({ id, paid });
    mark(id, false);
    await runAndMessage(res, {
        success: 'Đã cập nhật trạng thái thanh toán',
        fallback: 'Cập nhật thanh toán thất bại',
        onSuccess: () => void refresh(),
    });
};
const form = reactive({
    customerEmail: '',
    receiverName: '',
    phone: '',
    address: '',
    paymentMethod: 'COD',
    status: 'PENDING',
    paid: false,
    note: '',
    items: [],
});
const formRef = ref(null);
const userOptions = computed(() => (users.value ?? []).filter((u) => u.email).map((u) => ({ label: `${u.fullName} (${u.email})`, value: u.email })));
const foodOptions = computed(() => (foods.value ?? []).map((f) => ({
    label: `${f.name} · ${formatVND(f.price)}${f.available ? '' : ' (tạm hết)'}`,
    value: f.id,
    disabled: !f.available,
})));
const statusOptions = computed(() => (editing.value ? ORDER_STATUSES : CREATABLE_STATUSES).map((s) => ({
    label: ORDER_STATUS_LABEL[s],
    value: s,
    disabled: s === 'CONFIRMED' &&
        !!editing.value &&
        !canConfirmOrder(editing.value),
})));
const openCreate = () => {
    editing.value = null;
    Object.assign(form, { customerEmail: '', receiverName: '', phone: '', address: '', paymentMethod: 'COD', status: 'PENDING', paid: false, note: '', items: [{ foodId: null, quantity: 1 }] });
    modal.value = true;
};
const openEdit = (o) => {
    editing.value = o;
    Object.assign(form, {
        customerEmail: o.user?.email ?? '',
        receiverName: o.receiverName,
        phone: o.phone,
        address: o.address,
        paymentMethod: o.paymentMethod,
        status: o.status,
        paid: o.paymentStatus === 'PAID',
        note: o.note ?? '',
        items: o.items.map((i) => ({ foodId: i.food?.id ?? null, quantity: i.quantity })),
    });
    modal.value = true;
};
const addItem = () => form.items.push({ foodId: null, quantity: 1 });
const removeItem = (index) => form.items.splice(index, 1);
const submit = async () => {
    try {
        await formRef.value?.validate();
    }
    catch {
        message.error('Vui lòng nhập đầy đủ thông tin');
        return;
    }
    // Don da qua buoc dat mon khong gui danh sach mon de tranh sua mon sai luat.
    const { items, ...rest } = form;
    const data = {
        ...rest,
        note: form.note.trim() || undefined,
        ...(itemsLocked.value ? {} : { items: items.map((i) => ({ foodId: i.foodId ?? undefined, quantity: i.quantity })) }),
    };
    const res = await saveOrder({ id: editing.value?.id ?? null, data });
    await runAndMessage(res, {
        success: editing.value ? 'Đã cập nhật đơn hàng' : 'Đã tạo đơn hàng',
        fallback: 'Lưu thất bại',
        onSuccess: () => {
            modal.value = false;
            editing.value = null;
            void refresh();
        },
    });
};
const remove = async (id) => {
    mark(id, true);
    const res = await deleteOrder(id);
    mark(id, false);
    await runAndMessage(res, {
        success: 'Đã xóa đơn hàng',
        fallback: 'Xóa thất bại',
        onSuccess: () => {
            if (detailId.value === id)
                detailId.value = null;
            void refresh();
        },
    });
};
const counts = computed(() => {
    const acc = new Map();
    for (const status of ORDER_STATUSES) {
        acc.set(status, (orders.value ?? []).filter((o) => o.status === status).length);
    }
    return acc;
});
const columns = [
    { title: 'Mã đơn', key: 'id', width: 90, fixed: 'left', render: (row) => h('span', { class: 'text-sm tabular-nums' }, `#${orderCode(row.id)}`) },
    {
        title: 'Khách', key: 'receiver', width: 160, fixed: 'left',
        render: (row) => h('div', { class: 'flex flex-col text-stone-700' }, [
            h('span', { class: 'block truncate text-sm font-medium', title: row.receiverName }, row.receiverName),
            h('span', { class: 'text-xs tabular-nums text-stone-400' }, row.phone),
        ]),
    },
    { title: 'Địa chỉ', key: 'address', width: 190, render: (row) => h('span', { class: 'text-sm text-stone-500' }, row.address) },
    {
        title: 'Món đặt', key: 'items', width: 100,
        render: (row) => h(NTag, { size: 'small', round: false, bordered: false }, () => `${row.items.reduce((sum, i) => sum + i.quantity, 0)} món`),
    },
    { title: 'Tổng tiền', key: 'total', width: 130, render: (row) => h('b', { class: 'text-sm tabular-nums' }, formatVND(row.total)) },
    {
        title: 'Trạng thái', key: 'status', width: 160,
        render: (row) => h(StatusDot, { tone: STATUS_TONE[row.status], label: ORDER_STATUS_LABEL[row.status] ?? row.status }),
    },
    {
        title: 'Thao tác nhanh', key: 'actions', width: 270,
        render: (row) => {
            const nexts = allowedNextStatuses(row.status);
            const primaryNext = nexts.find((s) => s !== 'CANCELLED');
            const blockedByQr = primaryNext === 'CONFIRMED' && !canConfirmOrder(row);
            return h('div', { class: 'flex items-center gap-1.5' }, [
                primaryNext
                    ? h(NTooltip, { ...(blockedByQr ? { title: 'Khách chưa thanh toán' } : {}) }, {
                        trigger: () => h('span', {}, [
                            h(NButton, {
                                type: 'primary',
                                size: 'small',
                                loading: busyIds.value.has(row.id),
                                disabled: blockedByQr,
                                onClick: () => void changeStatus(row.id, primaryNext),
                            }, () => (primaryNext === 'CONFIRMED' ? 'Duyệt đơn' : primaryNext === 'PREPARING' ? 'Giao hàng' : 'Hoàn thành')),
                        ]),
                    })
                    : null,
                h(NButton, { size: 'small', onClick: () => { detailId.value = row.id; } }, () => 'Chi tiết'),
                h(NButton, {
                    size: 'small',
                    disabled: finalState(row),
                    title: finalState(row) ? 'Đơn đã chốt nên không sửa được' : undefined,
                    onClick: () => openEdit(row),
                }, () => 'Sửa'),
                h(NButton, {
                    size: 'small', type: 'error', ghost: true,
                    loading: busyIds.value.has(row.id),
                    'aria-label': 'Xóa đơn',
                    title: 'Xóa đơn',
                    onClick: () => confirmRemove({ title: 'Xóa đơn này?', onOk: () => remove(row.id) }),
                }, () => h(NIcon, { size: 15 }, () => h(TrashOutline))),
            ]);
        },
    },
];
const STATUS_TABS = computed(() => [
    { key: 'ALL', label: `Tất cả (${orders.value?.length ?? 0})` },
    ...ORDER_STATUSES.map((s) => ({ key: s, label: `${ORDER_STATUS_LABEL[s]}${counts.value.get(s) ? ` (${counts.value.get(s)})` : ''}`, dot: STATUS_TONE_CLASS[STATUS_TONE[s]] })),
]);
const onDetailStatusChange = (s) => {
    if (detail.value)
        changeStatus(detail.value.id, s);
};
const statusSelectOptions = computed(() => {
    const d = detail.value;
    if (!d)
        return [];
    return [
        { label: ORDER_STATUS_LABEL[d.status], value: d.status, disabled: true },
        ...allowedNextStatuses(d.status).map((s) => ({
            label: ORDER_STATUS_LABEL[s],
            value: s,
            disabled: s === 'CONFIRMED' && !canConfirmOrder(d),
        })),
    ];
});
</script>

<template>
  <div>
    <PageHeader title="Đơn hàng"><template #extra>
      <NButton type="primary" size="small" @click="openCreate">Thêm đơn</NButton>
    </template></PageHeader>

    <div class="mb-3 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc theo trạng thái đơn">
      <NButton
        v-for="tab in STATUS_TABS"
        :key="tab.key"
        role="tab"
        :aria-selected="statusFilter === tab.key"
        size="small"
        :type="statusFilter === tab.key ? 'primary' : 'default'"
        :quaternary="statusFilter !== tab.key"
        @click="statusFilter = tab.key"
      >
        <template v-if="tab.dot" #icon>
          <span class="h-2 w-2 rounded-full" :class="tab.dot" />
        </template>
        {{ tab.label }}
      </NButton>
    </div>

    <PageCard>
      <TableSkeleton v-if="loading && !orders" />
      <NEmpty v-else-if="rows.length === 0" class="py-10" description="Không có đơn hàng nào." />
      <NDataTable v-else :columns="columns" :data="rows" :row-key="(row) => row.id" :pagination="{ pageSize: 10 }" :scroll-x="1200" size="small" />
    </PageCard>

    <!-- Chi tiet don -->
    <!-- NDrawer khong render slot header; phai bo NDrawerContent de co tieu de va nut dong. -->
    <NDrawer :show="detailId !== null" placement="right" :width="480" :auto-focus="false" @update:show="(v) => !v && (detailId = null)">
      <NDrawerContent closable header-class="px-4 py-3" body-content-class="px-4 py-3">
        <template #header>
          <span class="text-base font-semibold text-stone-900">{{ detail ? `Đơn #${orderCode(detail.id)}` : 'Chi tiết đơn' }}</span>
        </template>
        <div v-if="detail" class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <StatusDot :tone="STATUS_TONE[detail.status]" :label="ORDER_STATUS_LABEL[detail.status] ?? detail.status" />
            <div class="flex items-center gap-2">
              <NSelect
                size="small"
                :value="detail.status"
                :loading="busyIds.has(detail.id)"
                :disabled="busyIds.has(detail.id) || allowedNextStatuses(detail.status).length === 0"
                style="width: 160px"
                :options="statusSelectOptions"
                @update:value="onDetailStatusChange"
              />
              <NButton size="small" :disabled="finalState(detail)" :title="finalState(detail) ? 'Đơn đã chốt nên không sửa được' : undefined" @click="openEdit(detail)">Sửa</NButton>
              <NButton size="small" @click="openReceipt(detail.id)">
                <template #icon><NIcon :size="14"><ReceiptOutline /></NIcon></template>
                Biên lai
              </NButton>
            </div>
          </div>

          <div>
            <p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-400">Thông tin đơn</p>
            <div class="space-y-1.5 rounded-md bg-stone-50 p-2.5 text-sm text-stone-600">
              <p>Đặt lúc: <b class="font-medium text-stone-800">{{ new Date(detail.createdAt).toLocaleString('vi-VN') }}</b></p>
              <p>Thanh toán: <b class="font-medium text-stone-800">{{ PAYMENT_METHOD_LABEL[detail.paymentMethod] ?? detail.paymentMethod }}</b></p>
              <div class="flex items-center justify-between gap-3 pt-1.5">
                <span class="text-sm text-stone-600">Trạng thái: <b class="font-medium text-stone-800">{{ detail.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán' }}</b></span>
                <NButton v-if="detail.paymentStatus === 'PAID'" size="small" :loading="busyIds.has(detail.id)" :disabled="busyIds.has(detail.id)" @click="changePayment(detail.id, false)">Hoàn tác</NButton>
                <NButton v-else type="primary" size="small" :loading="busyIds.has(detail.id)" :disabled="busyIds.has(detail.id)" @click="changePayment(detail.id, true)">Đã thanh toán</NButton>
              </div>
            </div>
          </div>

          <div>
            <p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-400">Người nhận</p>
            <div class="space-y-1.5 rounded-md bg-stone-50 p-2.5 text-sm text-stone-600">
              <p><b class="font-medium text-stone-800">{{ detail.receiverName }}</b></p>
              <p class="tabular-nums">{{ detail.phone }}</p>
              <p>{{ detail.address }}</p>
              <p v-if="detail.user?.email" class="text-stone-400">{{ detail.user.email }}</p>
            </div>
          </div>

          <div v-if="detail.note">
            <p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-400">Lưu ý cho quán</p>
            <p class="rounded-md bg-orange-50 p-2.5 text-sm leading-relaxed text-orange-900">{{ detail.note }}</p>
          </div>

          <div>
            <p class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-400">Món đặt ({{ detail.items.length }})</p>
            <div class="space-y-2">
              <div v-for="item in detail.items" :key="item.id" class="flex items-center gap-2.5 rounded-md border border-stone-100 p-2">
                <img v-if="item.food?.imageUrl" :src="item.food.imageUrl" :alt="item.food?.name ?? ''" loading="lazy" class="h-10 w-10 rounded-md object-cover" />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium text-stone-800">{{ item.food?.name }}</p>
                  <p class="text-xs text-stone-400">
                    {{ formatVND(item.price) }} × {{ item.quantity }}
                    <span v-if="item.discountAmount" class="ml-1 text-emerald-600">· giảm {{ formatVND(item.discountAmount) }}</span>
                  </p>
                </div>
                <b class="text-sm tabular-nums text-stone-800">{{ formatVND(item.price * item.quantity - (item.discountAmount ?? 0)) }}</b>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between border-t border-stone-100 pt-3">
            <span class="text-sm text-stone-500">Tổng cộng</span>
            <b class="text-lg tabular-nums text-stone-900">{{ formatVND(detail.total) }}</b>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- Form tao/sua don -->
    <FormModal :title="editing ? `Đơn #${orderCode(editing.id)}` : 'Thêm đơn'" :show="modal" :saving="saving" :on-close="() => { modal = false }" :on-submit="submit">
      <NForm ref="formRef" :model="form" :show-require-mark="false" size="small" class="mt-3">
        <NFormItem label="Khách hàng" path="customerEmail" :rule="[{ required: true, message: 'Chọn khách hàng', trigger: 'change' }]">
          <NSelect v-model:value="form.customerEmail" filterable placeholder="Chọn khách để gắn đơn" :options="userOptions" :disabled="!!editing" />
        </NFormItem>

        <div class="grid gap-x-3 sm:grid-cols-2">
          <NFormItem label="Người nhận" path="receiverName" :rule="[{ required: true, message: 'Nhập tên người nhận', trigger: ['blur', 'input'] }]">
            <NInput v-model:value="form.receiverName" />
          </NFormItem>
          <NFormItem label="Số điện thoại" path="phone" :rule="[{ required: true, message: 'Nhập số điện thoại', trigger: ['blur', 'input'] }, { pattern: PHONE_PATTERN, message: 'Số điện thoại phải gồm đúng 10 chữ số', trigger: ['input'] }]">
            <NInput v-model:value="form.phone" placeholder="0900000000" />
          </NFormItem>
        </div>

        <NFormItem label="Địa chỉ giao hàng" path="address" :rule="[{ required: true, message: 'Nhập địa chỉ', trigger: ['blur', 'input'] }]">
          <NInput v-model:value="form.address" />
        </NFormItem>

        <div class="grid gap-x-3 sm:grid-cols-3">
          <NFormItem label="Thanh toán" path="paymentMethod" :rule="[{ required: true }]" :disabled="itemsLocked">
            <NSelect v-model:value="form.paymentMethod" :options="PAYMENT_METHODS" />
          </NFormItem>
          <NFormItem label="Trạng thái" path="status">
            <NSelect v-model:value="form.status" :options="statusOptions" />
          </NFormItem>
          <NFormItem label="Thanh toán" path="paid">
            <NCheckbox v-model:checked="form.paid">Đã thanh toán</NCheckbox>
          </NFormItem>
        </div>

        <p v-if="editing && !canConfirmOrder(editing)" class="mb-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs leading-relaxed text-amber-900">
          Đơn QR chưa thanh toán nên chưa thể xác nhận. Hãy đánh dấu đã thanh toán trước.
        </p>
        <p class="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-400">Món đặt</p>
        <p v-if="itemsLocked" class="mb-2 rounded-md bg-stone-50 px-2.5 py-1.5 text-xs leading-relaxed text-stone-500">
          Đơn đã xác nhận hoặc đã thu tiền nên chỉ sửa được người nhận, số điện thoại, địa chỉ và ghi chú. Muốn đổi món, hãy hủy đơn và tạo đơn mới.
        </p>
        <div v-for="(item, index) in form.items" :key="index" class="mb-2 flex items-start gap-2">
          <NSelect v-model:value="item.foodId" filterable placeholder="Chọn món" :options="foodOptions" :disabled="itemsLocked" class="min-w-0 flex-1" />
          <NInputNumber v-model:value="item.quantity" :min="1" :max="99" :disabled="itemsLocked" style="width: 80px" />
          <NButton size="small" type="error" ghost :disabled="itemsLocked" :aria-label="'Bỏ món khỏi đơn'" @click="removeItem(index)">
            <template #icon><NIcon :size="14"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <NButton size="small" block dashed :disabled="itemsLocked" @click="addItem">Thêm món</NButton>

        <NFormItem label="Lưu ý cho quán" path="note" class="mt-3" :show-feedback="false">
          <NInput v-model:value="form.note" type="textarea" :autosize="{ minRows: 2 }" :maxlength="255" show-count />
        </NFormItem>
      </NForm>
    </FormModal>

    <NModal :show="receipt !== null" preset="card" :title="receipt ? `Biên lai đơn #${orderCode(receipt.id)}` : 'Biên lai'" :style="{ maxWidth: '30rem' }" @update:show="(v) => !v && (receipt = null)">
      <div v-if="receiptLoading" class="py-8 text-center text-sm text-stone-500">Đang tải biên lai...</div>
      <OrderReceipt v-else-if="receipt" :receipt="receipt" />
    </NModal>
  </div>
</template>
