import http from '@/shared/api/http';
export const getNotifications = (signal) => http.get('/notifications', { signal }).then((r) => r.data);
export const markNotificationsRead = () => http.post('/notifications/read-all');
export const markNotificationRead = (id) => http.post(`/notifications/${id}/read`);
export const deleteReadNotifications = () => http.delete('/notifications/read');
export const deleteNotification = (id) => http.delete(`/notifications/${id}`);
