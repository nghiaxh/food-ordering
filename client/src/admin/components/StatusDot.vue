<script setup>
import { STATUS_TONE_CLASS } from '@/admin/components/shared';
defineProps({ "tone": { type: null, required: true }, "label": { type: String, required: true }, "muted": { type: Boolean, default: false } });
</script>

<template>
  <span class="inline-flex items-center gap-1.5">
    <span class="h-2 w-2 shrink-0 rounded-full" :class="STATUS_TONE_CLASS[tone]" />
    <span class="text-sm" :class="muted ? 'text-stone-400' : 'text-stone-700'">{{ label }}</span>
  </span>
</template>
