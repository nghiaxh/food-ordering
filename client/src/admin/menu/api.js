import http from '@/shared/api/http';
export const adminSaveFood = (id, data) => id ? http.put(`/admin/foods/${id}`, data) : http.post('/admin/foods', data);
export const adminDeleteFood = (id) => http.delete(`/admin/foods/${id}`);
export const adminSaveCategory = (id, data) => id ? http.put(`/admin/categories/${id}`, data) : http.post('/admin/categories', data);
export const adminDeleteCategory = (id) => http.delete(`/admin/categories/${id}`);
export const adminUploadImage = (file) => {
    const form = new FormData();
    form.append('file', file);
    return http.post('/admin/uploads/image', form).then((r) => r.data);
};
