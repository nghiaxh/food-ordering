<script setup>
import { RouterLink } from 'vue-router';
import { NIcon } from 'naive-ui';
import { HomeOutline } from '@vicons/ionicons5';
defineProps({ "class": { type: String, default: '' } });
</script>

<template>
  <RouterLink
    to="/"
    aria-label="FoodOrdering, về trang chủ"
    class="flex shrink-0 cursor-pointer items-center gap-2"
    :class="$props.class"
  >
    <span class="grid h-9 w-9 place-items-center rounded-xl transition hover:bg-orange-50">
      <NIcon :size="20" aria-hidden="true"><HomeOutline /></NIcon>
    </span>
  </RouterLink>
</template>
