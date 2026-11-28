import http from '@/shared/api/http';
export const getReviews = (foodId, signal) => http.get(`/reviews/food/${foodId}`, { signal }).then((r) => r.data);
export const createReview = (data) => http.post('/reviews', data).then((r) => r.data);
export const updateReview = (id, data) => http.put(`/reviews/${id}`, data).then((r) => r.data);
export const deleteReview = (id) => http.delete(`/reviews/${id}`);
