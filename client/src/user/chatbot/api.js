import http from '@/shared/api/http';
export const chat = (message, sessionId, signal) => http
    .post('/chatbot/chat', { message, sessionId }, { signal })
    .then((r) => r.data);
export const getLatestChatSession = () => http.get('/chatbot/sessions/latest').then((r) => r.data);
export const getChatbotStatus = (signal) => http.get('/chatbot/status', { signal }).then((r) => r.data);
/** Lich su chi co khi da dang nhap; server loc theo tai khoan trong token. */
export const listChatSessions = () => http.get('/chatbot/sessions').then((r) => r.data);
export const getChatSession = (sessionId) => http
    .get(`/chatbot/sessions/${encodeURIComponent(sessionId)}`)
    .then((r) => r.data);
export const deleteChatSession = (sessionId) => http.delete(`/chatbot/sessions/${encodeURIComponent(sessionId)}`);
