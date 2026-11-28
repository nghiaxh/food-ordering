<script setup>
"use strict";
defineProps({ "class": { type: String, required: false } });
</script>

<template>
  <div class="overflow-hidden rounded-lg border border-stone-200 bg-white" :class="$props.class">
    <slot />
  </div>
</template>
