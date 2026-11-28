import http from '@/shared/api/http';
export const adminGetReportSummary = (from, to) => http.get('/admin/reports/summary', { params: { from, to } }).then((r) => r.data);
export const adminGetReportRevenue = (from, to) => http.get('/admin/reports/revenue', { params: { from, to } }).then((r) => r.data);
export const adminGetReportTopFoods = (from, to, limit = 10) => http.get('/admin/reports/top-foods', { params: { from, to, limit } }).then((r) => r.data);
export const adminExportReport = (from, to) => http.get('/admin/reports/export', { params: { from, to }, responseType: 'blob' }).then((r) => r.data);
