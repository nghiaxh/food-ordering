import http from '@/shared/api/http';
export const adminGetUsers = () => http.get('/admin/users').then((r) => r.data);
export const adminSaveUser = (id, data) => id ? http.put(`/admin/users/${id}`, data) : http.post('/admin/users', data);
export const adminDeleteUser = (id) => http.delete(`/admin/users/${id}`);
export const adminSetUserActive = (id, active) => http.patch(`/admin/users/${id}/active`, null, { params: { active } });
