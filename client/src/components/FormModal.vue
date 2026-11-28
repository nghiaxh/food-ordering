<script setup>
import { NModal, NButton } from 'naive-ui';
const props = defineProps({ "title": { type: String, required: true }, "show": { type: Boolean, required: true }, "saving": { type: Boolean, default: false }, "width": { type: Number, default: 460 }, "onClose": { type: Function, required: true }, "onSubmit": { type: Function, required: true } });
</script>

<template>
  <!-- Modal chua Form: bam Luu van chay form.submit() qua onSubmit; cac hop bieu mau deu co cung nut Luu/Huy + loading. -->
  <NModal :show="props.show" preset="card" :title="props.title" :style="{ width: `${props.width}px`, maxWidth: '95vw' }" @update:show="(v) => !v && props.onClose()">
    <slot />
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="props.onClose">Hủy</NButton>
        <NButton type="primary" :loading="props.saving" @click="props.onSubmit">Lưu</NButton>
      </div>
    </template>
  </NModal>
</template>
