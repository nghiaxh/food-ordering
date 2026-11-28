import http from '@/shared/api/http';
export const adminGetPromotions = () => http.get('/admin/promotions').then((r) => r.data);
export const adminSavePromotion = (id, data) => id ? http.put(`/admin/promotions/${id}`, data) : http.post('/admin/promotions', data);
export const adminDeletePromotion = (id) => http.delete(`/admin/promotions/${id}`);
