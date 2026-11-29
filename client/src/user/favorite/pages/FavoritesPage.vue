<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NIcon } from 'naive-ui';
import { HeartOutline } from '@vicons/ionicons5';
import { getFavorites } from '@/user/favorite/api';
import { useFavoriteStore } from '@/user/favorite/store';
import FoodCard from '@/user/menu/components/FoodCard.vue';
const router = useRouter();
const favorite = useFavoriteStore();
const foods = ref([]);
// Nut tim cap nhat store ngay; loc theo id de thẻ va empty state theo kip thao tac.
const visibleFoods = computed(() => foods.value.filter((food) => favorite.isFavorite(food.id)));
const loading = ref(true);
const error = ref(false);
const load = async () => {
    loading.value = true;
    error.value = false;
    try {
        const list = await getFavorites();
        foods.value = list;
        favorite.setIds(list);
    }
    catch {
        error.value = true;
    }
    finally {
        loading.value = false;
    }
};
onMounted(load);
</script>

<template>
  <div class="mx-auto max-w-6xl px-3 py-5 pb-12 sm:px-6">
    <h1 class="text-xl font-bold text-stone-900 sm:text-2xl">Món yêu thích</h1>
    <p class="mt-1 text-sm text-stone-500">Những món bạn đã lưu để đặt lại nhanh hơn.</p>

    <div v-if="loading" class="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
      <div v-for="n in 4" :key="n" class="aspect-[16/13] animate-pulse rounded-2xl bg-stone-200/70" />
    </div>

    <NEmpty v-else-if="error" class="mt-12" description="Không tải được danh sách yêu thích">
      <template #extra>
        <NButton type="primary" class="mt-4" @click="load">Thử lại</NButton>
      </template>
    </NEmpty>

    <div v-else-if="visibleFoods.length === 0" class="mt-12">
      <NEmpty description="Bạn chưa lưu món nào">
        <template #icon><NIcon :size="32"><HeartOutline /></NIcon></template>
        <template #extra>
          <NButton type="primary" class="mt-4" @click="router.push('/')">Khám phá thực đơn</NButton>
        </template>
      </NEmpty>
    </div>

    <div v-else class="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
      <FoodCard v-for="food in visibleFoods" :key="food.id" :food="food" />
    </div>
  </div>
</template>
