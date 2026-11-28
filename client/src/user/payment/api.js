import http from '@/shared/api/http';
export const payOrder = (id) => http.patch(`/orders/${id}/pay`).then((r) => r.data);
