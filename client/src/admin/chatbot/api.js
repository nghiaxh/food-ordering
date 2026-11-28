import http from '@/shared/api/http';
export const adminGetSettings = () => http.get('/admin/chatbot/settings').then((r) => r.data);
export const adminSaveSetting = (settingKey, settingValue) => http.put('/admin/chatbot/settings', { settingKey, settingValue });
export const adminGetDocuments = () => http.get('/admin/chatbot/documents').then((r) => r.data);
export const adminGetDocumentChunks = (id) => http.get(`/admin/chatbot/documents/${id}/chunks`).then((r) => r.data);
export const adminSaveDocument = (id, data) => id
    ? http.put(`/admin/chatbot/documents/${id}`, data).then((r) => r.data)
    : http.post('/admin/chatbot/documents', data).then((r) => r.data);
export const adminDeleteDocument = (id) => http.delete(`/admin/chatbot/documents/${id}`);
export const adminUploadDocument = (file, title, category, keywords, onProgress) => {
    const form = new FormData();
    form.append('file', file);
    if (title.trim())
        form.append('title', title.trim());
    if (category.trim())
        form.append('category', category.trim());
    if (keywords.trim())
        form.append('keywords', keywords.trim());
    return http
        .post('/admin/chatbot/documents/upload', form, {
        onUploadProgress: (event) => {
            if (event.total)
                onProgress?.(Math.min(100, Math.round((event.loaded * 100) / event.total)));
        },
    })
        .then((r) => r.data);
};
export const adminReingestDocument = (id) => http.post(`/admin/chatbot/documents/${id}/reingest`, {}).then((r) => r.data);
