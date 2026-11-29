<script setup>
const props = defineProps({ "title": { type: String, required: true }, "maxWidth": { type: String, default: 'max-w-[400px]' } });
</script>

<template>
  <div
    class="auth-shell relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-stone-900 p-4"
    :style="{
      backgroundImage: 'url(/images/hero.webp)',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }"
  >
    <div class="absolute inset-0 bg-gradient-to-b from-stone-950/45 via-stone-950/65 to-stone-950/80 backdrop-blur-[2px]" aria-hidden="true" />

    <div :class="`relative z-10 w-full ${props.maxWidth} rounded-2xl bg-white p-5 shadow-xl shadow-stone-950/30 ring-1 ring-stone-950/5 sm:p-6`">
      <h1 class="text-center text-xl font-bold tracking-tight text-stone-900">{{ props.title }}</h1>
      <div class="mt-5"><slot /></div>
    </div>
  </div>
</template>
