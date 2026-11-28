import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useCartStore } from '@/user/cart/store';
// Xac dinh trang co thanh co dinh day de widget chatbot tranh bi che.
export const useHasBottomBar = () => {
    const route = useRoute();
    const cart = useCartStore();
    return computed(() => (route.path === '/checkout' && cart.count > 0 ? 'checkout' : null));
};
