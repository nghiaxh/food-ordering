import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { chat, deleteChatSession, getChatbotStatus, getChatSession, getLatestChatSession, listChatSessions } from '@/user/chatbot/api';
import { apiErrorMessage } from '@/shared/utils/api-error';
import { useAuthStore } from '@/user/auth/store';
export const GREETING_INTRO = 'Chào quý khách! Tôi là trợ lý đặt món của quán.';
export const GREETING_TASKS = 'Quý khách chưa biết ăn gì? Nhắn tôi số người và ngân sách, ví dụ: "Cho 2 người 200k, không cay". Hỏi giờ mở cửa, giao hàng hay cách đặt đơn cũng được.';
export const GREETING_STARTERS = [
    'Gợi ý món cho 2 người',
    'Món chay không cay',
    'Giờ mở cửa là mấy giờ?',
    'Cách đặt món thế nào?',
];
const CHATBOT_OFF_NOTICE = 'Trợ lý AI chưa được cấu hình, vui lòng thử lại sau.';
/** Trang thai tieu trinh: chat server tra 1 response tu luc dau, khong stream. */
const PROGRESS_TEXTS = ['Đang phân tích...', 'Đang tra cứu...', 'Đang soạn câu trả lời...'];
const PROGRESS_INTERVAL_MS = 600;
/** Giu phan hoi hien it nhat 2s de khong nhay qua nhanh khi server tra ve tuc thi. */
const MIN_REPLY_MS = 2000;
/** Cho du thoi gian toi thieu; tra false neu nguoi dung huy giua luc cho. */
const waitMinimumReply = (startedAt, signal) => {
    if (signal.aborted)
        return Promise.resolve(false);
    const remaining = MIN_REPLY_MS - (Date.now() - startedAt);
    if (remaining <= 0)
        return Promise.resolve(true);
    return new Promise((resolve) => {
        const timer = window.setTimeout(() => resolve(true), remaining);
        signal.addEventListener('abort', () => { window.clearTimeout(timer); resolve(false); }, { once: true });
    });
};
const greetingMessages = () => [
    { sender: 'BOT', content: GREETING_INTRO },
    { sender: 'BOT', content: GREETING_TASKS },
];
const KNOWN_GREETING_BUBBLES = new Set([
    GREETING_INTRO,
    GREETING_TASKS,
]);
const freshGreeting = () => ({ messages: greetingMessages(), sessionId: crypto.randomUUID() });
const isGreetingOnly = (messages) => messages.length === 0 || messages.every((m) => m.sender === 'BOT' && KNOWN_GREETING_BUBBLES.has(m.content));
const keepLastBotActions = (messages) => {
    let lastBot = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].sender === 'BOT') {
            lastBot = i;
            break;
        }
    }
    return messages.map((m, i) => m.sender === 'BOT' && i !== lastBot ? { sender: 'BOT', content: m.content } : m);
};
const fromHistoryEntry = (entry) => ({
    sender: entry.sender,
    content: entry.content,
    foods: entry.foods ?? undefined,
    intent: entry.intent ?? undefined,
    citations: entry.citations ?? undefined,
    quickReplies: entry.quickReplies ?? undefined,
});
let requestEpoch = 0;
export const useChatConversation = () => {
    const auth = useAuthStore();
    const input = ref('');
    const loading = ref(false);
    const statusText = ref(null);
    const error = ref(false);
    const initial = freshGreeting();
    const messages = ref(initial.messages);
    const sessionId = ref(initial.sessionId);
    const status = ref(null);
    const sessions = ref([]);
    const sessionsLoading = ref(false);
    const unavailable = computed(() => status.value?.available === false);
    const statusNotice = computed(() => status.value?.notice ?? CHATBOT_OFF_NOTICE);
    let progressTimer;
    let progressStage = 0;
    let abortController = null;
    onMounted(async () => {
        try {
            status.value = await getChatbotStatus();
        }
        catch {
            status.value = { available: false, notice: null };
        }
        if (auth.user?.role === 'CUSTOMER' && isGreetingOnly(messages.value)) {
            try {
                await restoreLatest();
            }
            catch {
                // Loi mang: giu loi chao.
            }
        }
    });
    watch(() => auth.user?.id ?? null, async (id, previous) => {
        if (id === previous)
            return;
        sessions.value = [];
        resetChat();
        if (auth.user?.role === 'CUSTOMER' && isGreetingOnly(messages.value)) {
            try {
                await restoreLatest();
            }
            catch {
                // Loi mang.
            }
        }
    });
    const pushBotMessage = (content, foods = [], citations, intent, quickReplies) => {
        messages.value = [
            ...messages.value.map((m) => (m.sender === 'BOT' ? { sender: 'BOT', content: m.content } : m)),
            { sender: 'BOT', content, foods, citations, intent, quickReplies },
        ];
    };
    const clearProgress = () => {
        if (progressTimer) {
            window.clearInterval(progressTimer);
            progressTimer = undefined;
        }
        progressStage = 0;
    };
    // Doi nhanh de kip hien ca 3 buoc trong 2s; dung o buoc cuoi, khong lap lai buoc dau.
    const startProgress = () => {
        clearProgress();
        progressStage = 0;
        statusText.value = PROGRESS_TEXTS[0];
        progressTimer = window.setInterval(() => {
            progressStage = Math.min(progressStage + 1, PROGRESS_TEXTS.length - 1);
            statusText.value = PROGRESS_TEXTS[progressStage];
        }, PROGRESS_INTERVAL_MS);
    };
    onBeforeUnmount(() => {
        clearProgress();
        abortController?.abort();
    });
    const handleSend = async (raw) => {
        const text = (raw ?? input.value).trim();
        if (!text || loading.value || unavailable.value)
            return;
        input.value = '';
        messages.value = [...messages.value, { sender: 'USER', content: text }];
        loading.value = true;
        startProgress();
        const epoch = requestEpoch;
        abortController = new AbortController();
        const signal = abortController.signal;
        const startedAt = Date.now();
        try {
            const res = await chat(text, sessionId.value, signal);
            if (epoch !== requestEpoch)
                return;
            if (!(await waitMinimumReply(startedAt, signal)))
                return;
            if (epoch !== requestEpoch)
                return;
            clearProgress();
            error.value = false;
            const foods = (res.foods || []).slice(0, 5);
            const citations = res.citations || undefined;
            const intent = res.intent || undefined;
            const quickReplies = res.quickReplies || undefined;
            pushBotMessage(res.reply, foods, citations, intent, quickReplies);
        }
        catch (e) {
            if (epoch !== requestEpoch)
                return;
            if (e.name === 'CanceledError' || e.code === 'ERR_CANCELED')
                return;
            if (!(await waitMinimumReply(startedAt, signal)))
                return;
            if (epoch !== requestEpoch)
                return;
            clearProgress();
            const httpStatus = e.response?.status;
            if (httpStatus === 429) {
                error.value = true;
                messages.value = [...messages.value, { sender: 'BOT', content: 'Quá nhiều yêu cầu, quý khách vui lòng thử lại sau ít phút!' }];
                return;
            }
            if (httpStatus === 503) {
                status.value = { available: false, notice: apiErrorMessage(e) ?? CHATBOT_OFF_NOTICE };
                error.value = false;
                return;
            }
            error.value = true;
            messages.value = [
                ...messages.value,
                { sender: 'BOT', content: apiErrorMessage(e) ?? 'Trợ lý đang gặp sự cố, quý khách vui lòng thử lại sau ít phút!' },
            ];
        }
        finally {
            if (epoch === requestEpoch) {
                loading.value = false;
                statusText.value = null;
                abortController = null;
            }
        }
    };
    const cancelRequest = () => {
        abortController?.abort();
        clearProgress();
        loading.value = false;
        statusText.value = null;
    };
    const handleRetry = () => {
        // Bo cap tin that bai truoc khi gui lai, tranh nhan doi cau hoi va tin bao loi.
        const lastUserIndex = messages.value.map((m) => m.sender).lastIndexOf('USER');
        if (lastUserIndex < 0)
            return;
        const text = messages.value[lastUserIndex].content;
        messages.value = messages.value.slice(0, lastUserIndex);
        error.value = false;
        void handleSend(text);
    };
    const resetChat = () => {
        requestEpoch += 1;
        abortController?.abort();
        abortController = null;
        clearProgress();
        const fresh = freshGreeting();
        messages.value = fresh.messages;
        sessionId.value = fresh.sessionId;
        input.value = '';
        error.value = false;
        loading.value = false;
        statusText.value = null;
    };
    const applyHistory = (detail) => {
        requestEpoch += 1;
        abortController?.abort();
        abortController = null;
        clearProgress();
        messages.value = keepLastBotActions(detail.messages.map(fromHistoryEntry));
        sessionId.value = detail.sessionId;
        error.value = false;
        loading.value = false;
        statusText.value = null;
    };
    const restoreLatest = async () => {
        const detail = await getLatestChatSession();
        if (detail.sessionId) {
            applyHistory({ sessionId: detail.sessionId, messages: detail.messages });
        }
    };
    const loadSessions = async () => {
        if (auth.user?.role !== 'CUSTOMER')
            return;
        sessionsLoading.value = true;
        try {
            sessions.value = await listChatSessions();
        }
        catch {
            // Giu danh sach cu.
        }
        finally {
            sessionsLoading.value = false;
        }
    };
    const openSession = async (id) => {
        if (loading.value)
            return false;
        try {
            applyHistory(await getChatSession(id));
            return true;
        }
        catch {
            return false;
        }
    };
    const removeSession = async (id) => {
        try {
            await deleteChatSession(id);
        }
        catch {
            return false;
        }
        sessions.value = sessions.value.filter((s) => s.sessionId !== id);
        if (sessionId.value === id)
            resetChat();
        return true;
    };
    return {
        input,
        setInput: (v) => { input.value = v; },
        loading: loading,
        statusText: statusText,
        error: error,
        messages,
        unavailable,
        statusNotice,
        sessionId,
        sessions,
        sessionsLoading,
        loadSessions,
        openSession,
        removeSession,
        handleSend,
        handleRetry,
        resetChat,
        cancelRequest,
    };
};
