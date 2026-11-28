import http from '@/shared/api/http';
export const getCart = (signal) => http.get('/cart', { signal }).then((r) => r.data);
export const addCartItem = (foodId, quantity) => http.post('/cart/items', { foodId, quantity }).then((r) => r.data);
export const setCartItemQuantity = (foodId, quantity) => http.patch(`/cart/items/${foodId}`, { quantity }).then((r) => r.data);
export const removeCartItem = (foodId) => http.delete(`/cart/items/${foodId}`);
export const clearCart = () => http.delete('/cart');
export const quoteCart = (items, signal) => http.post('/cart/quote', { items }, { signal }).then((r) => r.data);
