<script setup>
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { NButton, NIcon } from 'naive-ui';
import { Heart, HeartOutline, Star } from '@vicons/ionicons5';
import { formatVND } from '@/shared/utils/format';
import { foodChips, discountText } from '@/shared/utils/food-tags';
import { useAuthStore } from '@/user/auth/store';
import { useFavoriteStore } from '@/user/favorite/store';
import { message } from '@/shared/api/message';
const MAX_CHIPS = 2;
const MENU_SCROLL_KEY = 'menu-scroll';
const props = defineProps({ "food": { type: null, required: true }, "class": { type: String, default: '' } });
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const favorite = useFavoriteStore();
const unit = () => props.food.discountedPrice ?? props.food.price;
const onToggleFavorite = async () => {
    if (!auth.user) {
        message.info('Đăng nhập để lưu món yêu thích');
        router.push({ path: '/login', state: { from: { pathname: route.path, search: route.fullPath.slice(route.path.length) } } });
        return;
    }
    if (!(await favorite.toggle(props.food.id)))
        message.error('Không cập nhật được món yêu thích');
};
// Ca the mo trang chi tiet; luu vi tri cuon cua bang mon de khoi phuc khi quay lai.
const saveScroll = () => {
    const scroller = document.querySelector('.kiosk-scroll');
    if (scroller)
        sessionStorage.setItem(MENU_SCROLL_KEY, String(scroller.scrollTop));
};
const openDetail = () => {
    saveScroll();
    router.push({ path: `/foods/${props.food.id}`, state: { from: `${route.fullPath}` } });
};
const onCardClick = (event) => {
    // Bo qua khi cu bam roi vao lien ket hoac nut ben trong the.
    if (event.target.closest('a, button'))
        return;
    openDetail();
};
</script>

<template>
  <div
    class="group flex cursor-pointer flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/60 transition hover:-translate-y-0.5 hover:shadow-md"
    :class="props.class"
    @click="onCardClick"
  >
    <div class="relative aspect-[16/10] overflow-hidden">
      <RouterLink :to="`/foods/${props.food.id}`" :state="{ from: route.fullPath }" class="block h-full w-full" :aria-label="`Xem chi tiết ${props.food.name}`" @click="saveScroll">
        <img
          :src="props.food.imageUrl ?? ''"
          :alt="props.food.name"
          loading="lazy"
          class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          :class="props.food.available ? '' : 'grayscale'"
        />
      </RouterLink>
      <div class="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
        <span v-if="!props.food.available" class="rounded-md bg-stone-900/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">Hết món</span>
        <span v-else-if="!!props.food.discountPercent" class="rounded-md bg-orange-700 px-1.5 py-0.5 text-[11px] font-semibold text-white">
          -{{ props.food.discountPercent }}%
        </span>
      </div>
      <NButton
        size="tiny"
        circle
        class="absolute right-2 top-2 !border-0 !bg-white/90 !text-orange-700 shadow-sm hover:!bg-white"
        :aria-label="favorite.isFavorite(props.food.id) ? `Bỏ yêu thích ${props.food.name}` : `Yêu thích ${props.food.name}`"
        @click="onToggleFavorite"
      >
        <NIcon :size="14">
          <Heart v-if="favorite.isFavorite(props.food.id)" />
          <HeartOutline v-else />
        </NIcon>
      </NButton>
    </div>

    <div class="flex flex-1 flex-col p-2.5 sm:p-3">
      <RouterLink :to="`/foods/${props.food.id}`" :state="{ from: route.fullPath }" class="min-h-0" @click="saveScroll">
        <h3 class="line-clamp-2 min-h-[2.5em] text-[13px] font-semibold leading-tight text-stone-900 group-hover:text-orange-800 sm:text-sm">
          {{ props.food.name }}
        </h3>
      </RouterLink>

      <div class="mt-1 flex flex-wrap gap-1 sm:mt-1.5">
        <span
          v-for="chip in foodChips(props.food).slice(0, MAX_CHIPS)"
          :key="chip.label"
          class="whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium"
          :class="chip.className"
        >
          {{ chip.label }}
        </span>
      </div>

      <span v-if="(props.food.reviewCount ?? 0) > 0" class="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-orange-700">
        <NIcon :size="11"><Star /></NIcon>
        {{ Number(props.food.ratingAvg).toFixed(1) }} ({{ props.food.reviewCount }})
      </span>

      <div class="mt-auto pt-2">
        <div class="flex flex-wrap items-baseline gap-1.5">
          <span class="text-base font-bold tabular-nums text-orange-800 sm:text-lg">{{ formatVND(unit()) }}</span>
          <span v-if="unit() < props.food.price" class="text-xs tabular-nums text-stone-500 line-through">
            {{ formatVND(props.food.price) }}
          </span>
        </div>
        <p class="mt-0.5 min-h-4 truncate text-[11px] font-medium text-emerald-700">
          {{ unit() < props.food.price ? discountText(props.food.discountLabel) ?? '' : '' }}
        </p>
      </div>
    </div>
  </div>
</template>
