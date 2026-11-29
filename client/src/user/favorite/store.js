import { defineStore } from 'pinia';
import { ref } from 'vue';
import { addFavorite, getFavorites, removeFavorite } from '@/user/favorite/api';
import { useAuthStore } from '@/user/auth/store';
export const useFavoriteStore = defineStore('favorite', () => {
    const ids = ref([]);
    let loadCtrl;
    const isFavorite = (foodId) => ids.value.includes(foodId);
    const setIds = (list) => {
        ids.value = list.map((food) => food.id);
    };
    const load = async () => {
        const auth = useAuthStore();
        loadCtrl?.abort();
        if (!auth.user) {
            ids.value = [];
            return;
        }
        loadCtrl = new AbortController();
        try {
            setIds(await getFavorites(loadCtrl.signal));
        }
        catch {
            // Loi mang giu danh sach cu de cac nut tim khong nhay ve trang thai chua luu.
        }
    };
    const toggle = async (foodId) => {
        const wasFavorite = isFavorite(foodId);
        // Cap nhat truoc de nut bam phan hoi ngay; loi thi hoan lai.
        ids.value = wasFavorite ? ids.value.filter((id) => id !== foodId) : [...ids.value, foodId];
        try {
            if (wasFavorite)
                await removeFavorite(foodId);
            else
                await addFavorite(foodId);
            return true;
        }
        catch {
            ids.value = wasFavorite ? [...ids.value, foodId] : ids.value.filter((id) => id !== foodId);
            return false;
        }
    };
    const resetLocal = () => {
        loadCtrl?.abort();
        ids.value = [];
    };
    return { ids, isFavorite, setIds, load, toggle, resetLocal };
});
