<script setup>
"use strict";
defineProps({ "title": { type: String, required: true } });
</script>

<template>
  <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
    <h2 class="text-lg font-semibold tracking-tight text-stone-900">{{ title }}</h2>
    <div v-if="$slots.extra" class="flex shrink-0 items-center gap-2"><slot name="extra" /></div>
  </div>
</template>
