import http from '@/shared/api/http';
export const adminGetOrders = () => http.get('/admin/orders').then((r) => r.data);
export const adminSaveOrder = (id, data) => id ? http.put(`/admin/orders/${id}`, data) : http.post('/admin/orders', data);
export const adminDeleteOrder = (id) => http.delete(`/admin/orders/${id}`);
export const adminUpdateOrderStatus = (id, status) => http.patch(`/admin/orders/${id}/status`, { status });
export const adminGetReceipt = (id, signal) => http.get(`/admin/orders/${id}/receipt`, { signal }).then((r) => r.data);
