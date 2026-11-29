import http from '@/shared/api/http';
export const getFavorites = (signal) => http.get('/favorites', { signal }).then((r) => r.data);
export const addFavorite = (foodId) => http.post(`/favorites/${foodId}`).then((r) => r.data);
export const removeFavorite = (foodId) => http.delete(`/favorites/${foodId}`).then((r) => r.data);
