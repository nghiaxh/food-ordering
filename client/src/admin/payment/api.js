import http from '@/shared/api/http';
export const adminUpdateOrderPayment = (id, paid) => http.patch(`/admin/orders/${id}/payment`, null, { params: { paid } });
