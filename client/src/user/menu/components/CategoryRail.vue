<script setup>
import { NButton } from 'naive-ui';
const props = defineProps({ "categories": { type: Array, required: true }, "activeId": { type: Number, required: false } });
const emit = defineEmits(["pick"]);
const chip = (active) => `inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition ${active ? 'bg-orange-700 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50'}`;
</script>

<template>
  <!-- Dai danh muc chip chu thuan; cuon ngang tren mobile, cung ngon ngu voi hang chip bo loc. -->
  <div v-if="props.categories.length > 0" class="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <NButton :class="chip(props.activeId === undefined)" @click="emit('pick', undefined)">
      Tất cả
    </NButton>

    <NButton
      v-for="category in props.categories"
      :key="category.id"
      :title="category.description || category.name"
      :aria-pressed="props.activeId === category.id"
      :class="chip(props.activeId === category.id)"
      @click="emit('pick', category.id)"
    >
      {{ category.name }}
    </NButton>
  </div>
</template>

