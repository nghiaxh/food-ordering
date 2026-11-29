<script setup>
import { NButton, NIcon } from 'naive-ui';
import { PrintOutline } from '@vicons/ionicons5';
import { formatVND } from '@/shared/utils/format';
import { PAYMENT_METHOD_LABEL } from '@/shared/utils/orders';
const props = defineProps({ receipt: { type: null, required: true } });
const print = () => window.print();
</script>

<template>
  <div id="receipt-print-root" class="bg-white px-4 py-3 text-stone-900 sm:px-6">
    <div class="no-print mb-3 flex justify-end">
      <NButton type="primary" size="small" @click="print">
        <template #icon><NIcon :size="15"><PrintOutline /></NIcon></template>
        In biên lai
      </NButton>
    </div>

    <div class="mx-auto max-w-md font-sans text-[13px]">
      <div class="border-b-2 border-stone-900 pb-3 text-center">
        <p class="text-base font-bold uppercase tracking-wide">Food Ordering</p>
        <p class="mt-0.5 text-[11px] text-stone-500">Biên lai đơn hàng</p>
      </div>

      <div class="mt-3 space-y-0.5 text-[12px]">
        <div class="flex justify-between"><span>Mã đơn</span><b class="tabular-nums">{{ props.receipt.code }}</b></div>
        <div class="flex justify-between"><span>Ngày đặt</span><span>{{ new Date(props.receipt.createdAt).toLocaleString('vi-VN') }}</span></div>
        <div class="flex justify-between"><span>Trạng thái</span><span>{{ props.receipt.statusLabel }}</span></div>
        <div class="flex justify-between">
          <span>Thanh toán</span>
          <span>{{ props.receipt.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán' }} · {{ PAYMENT_METHOD_LABEL[props.receipt.paymentMethod] ?? props.receipt.paymentMethod }}</span>
        </div>
      </div>

      <div class="mt-4 border-t border-dashed border-stone-300 pt-3">
        <p class="font-semibold">Thông tin nhận món</p>
        <p class="mt-1">{{ props.receipt.receiverName }} · {{ props.receipt.phone }}</p>
        <p class="text-stone-600">{{ props.receipt.address }}</p>
        <p v-if="props.receipt.note" class="mt-1 text-stone-500">Ghi chú: {{ props.receipt.note }}</p>
      </div>

      <table class="mt-4 w-full border-collapse text-left">
        <thead>
          <tr class="border-b border-stone-300 text-[11px] uppercase text-stone-500">
            <th class="py-1">Món</th>
            <th class="py-1 text-center">SL</th>
            <th class="py-1 text-right">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in props.receipt.items" :key="index" class="border-b border-stone-100 align-top">
            <td class="py-1.5">
              <span class="block font-medium">{{ item.name }}</span>
              <span class="text-[11px] text-stone-500">{{ formatVND(item.unitPrice) }}</span>
            </td>
            <td class="py-1.5 text-center tabular-nums">{{ item.quantity }}</td>
            <td class="py-1.5 text-right tabular-nums">{{ formatVND(item.lineTotal) }}</td>
          </tr>
        </tbody>
      </table>

      <div class="mt-3 space-y-1">
        <div v-if="props.receipt.discountTotal > 0" class="flex justify-between text-emerald-700">
          <span>Giảm giá</span><span class="tabular-nums">-{{ formatVND(props.receipt.discountTotal) }}</span>
        </div>
        <div class="flex justify-between border-t border-stone-300 pt-2 text-base font-bold">
          <span>Tổng cộng</span><span class="tabular-nums">{{ formatVND(props.receipt.total) }}</span>
        </div>
      </div>

      <p class="mt-5 border-t border-dashed border-stone-300 pt-2 text-center text-[11px] text-stone-500">
        Cảm ơn bạn đã đặt món tại Food Ordering
      </p>
    </div>
  </div>
</template>
