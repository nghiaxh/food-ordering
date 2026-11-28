import http from '@/shared/api/http';
export const getCategories = (signal) => http.get('/categories', { signal }).then((r) => r.data);
export const getFoods = (params, signal) => http.get('/foods', { params, signal }).then((r) => r.data);
export const getFood = (id, signal) => http.get(`/foods/${id}`, { signal }).then((r) => r.data);
