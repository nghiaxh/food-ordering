import http from '@/shared/api/http';
export const createOrder = (data) => http.post('/orders', data).then((r) => r.data);
export const getMyOrders = (signal) => http.get('/orders/my', { signal }).then((r) => r.data);
export const cancelOrder = (id) => http.patch(`/orders/${id}/cancel`).then((r) => r.data);
export const getOrderReceipt = (id, signal) => http.get(`/orders/${id}/receipt`, { signal }).then((r) => r.data);
export const getAddresses = (signal) => http.get('/addresses', { signal }).then((r) => r.data);
export const saveAddress = (id, data) => id
    ? http.put(`/addresses/${id}`, data).then((r) => r.data)
    : http.post('/addresses', data).then((r) => r.data);
export const deleteAddress = (id) => http.delete(`/addresses/${id}`);
