<script setup>
import { NModal, NButton } from 'naive-ui';
const props = defineProps({ "title": { type: String, required: true }, "show": { type: Boolean, required: true }, "saving": { type: Boolean, default: false }, "width": { type: Number, default: 640 }, "onClose": { type: Function, required: true }, "onSubmit": { type: Function, required: true } });
</script>

<template>
  <!-- Modal chua Form: bam Luu van chay form.submit() qua onSubmit; cac hop bieu mau deu co cung nut Luu/Huy + loading. -->
  <!-- Cap chieu cao + body cuon, giu header/footer de modal khong qua dai; rong hon de giam wrap. -->
  <NModal :show="props.show" preset="card" :title="props.title" class="form-modal" :style="{ width: `${props.width}px`, maxWidth: '95vw' }" content-scrollable @update:show="(v) => !v && props.onClose()">
    <slot />
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="props.onClose">Hủy</NButton>
        <NButton type="primary" :loading="props.saving" @click="props.onSubmit">Lưu</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.form-modal :deep(.n-card) { max-height: 90vh; }
.form-modal :deep(.n-card-header) { flex-shrink: 0; }
.form-modal :deep(.n-card__footer) { flex-shrink: 0; }
.form-modal :deep(.n-card__content-scrollbar) { flex: 1; min-height: 0; }
</style>
