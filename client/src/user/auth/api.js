import http from '@/shared/api/http';
export const login = (email, password) => http.post('/auth/login', { email, password }).then((r) => r.data);
export const register = (data) => http.post('/auth/register', data).then((r) => r.data);
export const getMe = (signal) => http.get('/auth/me', { signal }).then((r) => r.data);
export const updateMe = (data) => http.put('/auth/me', data).then((r) => r.data);
export const changePassword = (data) => http.put('/auth/password', data);
