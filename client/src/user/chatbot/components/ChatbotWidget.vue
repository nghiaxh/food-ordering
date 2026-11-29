<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { NInput, NIcon, NPopconfirm, NTooltip } from 'naive-ui';
import { ChatbubbleOutline, CloseOutline, SendOutline, RefreshOutline, StopCircleOutline, TimeOutline, ArrowBackOutline, TrashOutline, ExpandOutline, ContractOutline, ChevronForwardOutline, MicOutline, } from '@vicons/ionicons5';
import { formatRelativeTime } from '@/shared/utils/format';
import { useHasBottomBar } from '@/composables/useHasBottomBar';
import { useChatConversation, GREETING_STARTERS } from '@/user/chatbot/useChatConversation';
import { useAuthStore } from '@/user/auth/store';
import { useUiStore } from '@/shared/stores/uiStore';
import { message } from '@/shared/api/message';
const route = useRoute();
const router = useRouter();
const bottomBar = useHasBottomBar();
const ui = useUiStore();
const auth = useAuthStore();
const { input, setInput, loading, statusText, error, messages, unavailable, statusNotice, handleSend, handleRetry, resetChat, cancelRequest, sessionId, sessions, sessionsLoading, loadSessions, openSession, removeSession, } = useChatConversation();
const historyOpen = ref(false);
const listRef = ref(null);
const onEnterKey = (event) => {
    if (event.shiftKey)
        return;
    event.preventDefault();
    void handleSend();
};
const atBottom = ref(true);
const NEAR_BOTTOM_PX = 64;
const stickToBottom = () => {
    void nextTick(() => {
        const el = listRef.value;
        if (el)
            el.scrollTop = el.scrollHeight;
    });
};
const onListScroll = () => {
    const el = listRef.value;
    if (!el)
        return;
    atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_PX;
};
const jumpToLatest = () => {
    atBottom.value = true;
    stickToBottom();
};
watch([messages, loading], () => {
    if (atBottom.value)
        stickToBottom();
}, { deep: true });
watch(() => ui.chatExpanded, jumpToLatest);
// Esc thu nho truoc, bam lan nua moi dong han; tranh dong mat hoi thoai dang doc.
const onKeydown = (event) => {
    if (event.key !== 'Escape' || !ui.chatOpen)
        return;
    if (ui.chatExpanded)
        ui.setChatExpanded(false);
    else
        ui.closeChat();
};
onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
const panelClass = computed(() => ui.chatExpanded
    ? 'max-h-none w-full max-w-none rounded-none border-0 shadow-none'
    : 'max-h-[600px] w-[420px] max-w-full rounded-2xl border border-orange-200/70 shadow-2xl shadow-orange-900/10 max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0');
const isAdmin = computed(() => route.path.startsWith('/admin') || auth.user?.role === 'ADMIN');
const canUseHistory = computed(() => auth.user?.role === 'CUSTOMER');
const isGuest = computed(() => auth.user?.role !== 'CUSTOMER');
watch(() => ui.chatOpen, (open) => {
    if (!open) {
        historyOpen.value = false;
        cancelRequest();
        return;
    }
    jumpToLatest();
});
const resetAndScroll = () => {
    atBottom.value = true;
    resetChat();
    void nextTick(() => {
        const el = listRef.value;
        if (el)
            el.scrollTop = el.scrollHeight;
    });
};
const openHistory = () => {
    if (loading.value)
        return;
    historyOpen.value = true;
    void loadSessions();
};
const pickSession = async (id) => {
    if (!(await openSession(id))) {
        message.error('Không mở được hội thoại, quý khách thử lại nhé!');
        return;
    }
    historyOpen.value = false;
};
const onDeleteSession = async (id) => {
    if (await removeSession(id))
        message.success('Đã xoá hội thoại');
    else
        message.error('Không xoá được hội thoại');
};
const showBody = computed(() => !unavailable.value || messages.value.some((m) => m.sender === 'USER'));
const showStarters = computed(() => !unavailable.value && !loading.value && messages.value.length === 2 && messages.value.every((m) => m.sender === 'BOT'));
// Web Speech API khong co san o moi trinh duyet; nut microphone bi vo hieu hoa thay vi bao loi.
const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const voiceSupported = Boolean(SpeechRecognition);
const listening = ref(false);
const voiceNotice = ref('');
const finalPreview = ref('');
const interimPreview = ref('');
const inputRef = ref(null);
let recognition;
let noticeTimer;
const clearVoicePreview = () => {
    finalPreview.value = '';
    interimPreview.value = '';
};
const stopVoice = () => {
    recognition?.stop();
    recognition = undefined;
    listening.value = false;
};
const toggleVoice = () => {
    if (listening.value) {
        stopVoice();
        return;
    }
    if (!voiceSupported || unavailable.value || loading.value)
        return;
    recognition = new SpeechRecognition();
    recognition.lang = 'vi-VN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    // Rebuild tu toan bo results moi lan: result final van nam trong mang, khong duoc cong them.
    recognition.onresult = (event) => {
        const results = Array.from(event.results ?? []);
        finalPreview.value = results.filter((r) => r.isFinal).map((r) => r[0]?.transcript ?? '').join(' ').trim();
        interimPreview.value = results.filter((r) => !r.isFinal).map((r) => r[0]?.transcript ?? '').join(' ').trim();
    };
    recognition.onerror = (event) => {
        listening.value = false;
        recognition = undefined;
        clearVoicePreview();
        voiceNotice.value = '';
        if (event.error === 'no-speech') {
            voiceNotice.value = 'Không nghe thấy gì, thử lại nhé';
            window.clearTimeout(noticeTimer);
            noticeTimer = window.setTimeout(() => { voiceNotice.value = ''; }, 3000);
            return;
        }
        if (event.error !== 'aborted')
            message.error('Không nhận được giọng nói. Vui lòng thử lại hoặc gõ tay.');
    };
    recognition.onend = () => {
        const transcript = [finalPreview.value, interimPreview.value].filter(Boolean).join(' ').trim();
        listening.value = false;
        recognition = undefined;
        clearVoicePreview();
        if (!transcript)
            return;
        // Chi chen mot lan luc ket thuc; khach van tu bam gui, khong tu dong gui.
        setInput(`${input.value.trim()} ${transcript}`.trim());
        voiceNotice.value = 'Đã chuyển giọng nói thành văn bản';
        window.clearTimeout(noticeTimer);
        noticeTimer = window.setTimeout(() => { voiceNotice.value = ''; }, 3000);
        void nextTick(() => {
            inputRef.value?.focus?.();
            const el = document.activeElement;
            if (el instanceof HTMLTextAreaElement) {
                const end = el.value.length;
                el.setSelectionRange(end, end);
            }
        });
    };
    try {
        window.clearTimeout(noticeTimer);
        voiceNotice.value = '';
        clearVoicePreview();
        recognition.start();
        listening.value = true;
    }
    catch {
        listening.value = false;
        recognition = undefined;
        clearVoicePreview();
    }
};
onBeforeUnmount(() => {
    stopVoice();
    window.clearTimeout(noticeTimer);
    clearVoicePreview();
});
</script>

<template>
  <div
    v-if="!isAdmin"
    class="pointer-events-none fixed inset-x-0 bottom-0 top-[var(--header-h)] z-40 flex flex-col items-end justify-end gap-3"
    :class="ui.chatExpanded ? 'p-0' : ['px-4 sm:px-5', bottomBar ? 'pb-[6.25rem] lg:pb-3' : 'pb-2 sm:pb-3']"
  >
    <div v-if="ui.chatOpen" data-testid="chatbot-panel" class="chat-open pointer-events-auto flex min-h-0 flex-1 flex-col overflow-hidden bg-white" :class="panelClass">
      <div class="flex shrink-0 items-center gap-2 bg-orange-600 px-2.5 py-1.5">
        <NTooltip v-if="historyOpen" placement="bottom">
          <template #trigger>
            <button type="button" aria-label="Quay lại hội thoại" class="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-orange-100 transition hover:bg-white/15 hover:text-white" @click="historyOpen = false">
              <NIcon :size="18"><ArrowBackOutline /></NIcon>
            </button>
          </template>
          Quay lại hội thoại
        </NTooltip>
        <p class="m-0 min-w-0 flex-1 truncate text-sm font-semibold text-white">
          {{ historyOpen ? 'Lịch sử trò chuyện' : 'Trợ lý gợi ý món ăn' }}
        </p>
        <NTooltip v-if="!historyOpen" placement="bottom">
          <template #trigger>
            <button type="button"
              :aria-label="ui.chatExpanded ? 'Thu nhỏ khung chat' : 'Mở rộng khung chat'"
              :aria-pressed="ui.chatExpanded"
              class="hidden h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-orange-100 transition hover:bg-white/15 hover:text-white sm:grid"
              @click="ui.toggleChatExpanded()"
            >
              <NIcon :size="18"><ContractOutline v-if="ui.chatExpanded" /><ExpandOutline v-else /></NIcon>
            </button>
          </template>
          {{ ui.chatExpanded ? 'Thu nhỏ khung chat' : 'Mở rộng khung chat' }}
        </NTooltip>
        <NTooltip v-if="!historyOpen && canUseHistory" placement="bottom">
          <template #trigger>
            <button type="button"
              data-testid="chatbot-history-open"
              aria-label="Lịch sử trò chuyện"
              :disabled="loading"
              class="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-orange-100 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              @click="openHistory"
            >
              <NIcon :size="18"><TimeOutline /></NIcon>
            </button>
          </template>
          Lịch sử trò chuyện
        </NTooltip>
        <NTooltip v-if="!historyOpen" placement="bottom">
          <template #trigger>
            <button type="button" aria-label="Làm mới hội thoại" class="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-orange-100 transition hover:bg-white/15 hover:text-white" @click="resetAndScroll">
              <NIcon :size="18"><RefreshOutline /></NIcon>
            </button>
          </template>
          Làm mới hội thoại
        </NTooltip>
        <NTooltip placement="bottom">
          <template #trigger>
            <button type="button" aria-label="Đóng trợ lý" class="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-orange-100 transition hover:bg-white/15 hover:text-white" @click="ui.closeChat()">
              <NIcon :size="18"><CloseOutline /></NIcon>
            </button>
          </template>
          Đóng trợ lý
        </NTooltip>
      </div>

      <div v-if="unavailable" class="shrink-0 border-b border-orange-200 bg-orange-50 px-3 py-2 text-center text-xs text-orange-700">
        {{ statusNotice }}
      </div>

      <div v-if="historyOpen" data-testid="chatbot-history" class="flex-1 overflow-y-auto bg-stone-50/70 p-3">
        <div class="space-y-1.5">
          <p v-if="sessionsLoading && sessions.length === 0" class="py-8 text-center text-sm text-stone-500">Đang tải lịch sử...</p>
          <div v-else-if="sessions.length === 0" class="py-8 text-center text-sm text-stone-500">
            <p class="m-0">Chưa có hội thoại nào được lưu.</p>
            <p class="m-0 mt-1 text-xs">Nhắn cho trợ lý để bắt đầu.</p>
          </div>
          <div v-else class="divide-y divide-stone-100 overflow-hidden rounded-xl bg-white ring-1 ring-stone-200/70">
            <div
              v-for="s in sessions"
              :key="s.sessionId"
              class="flex items-center gap-2 px-3 py-2.5"
              :class="s.sessionId === sessionId ? 'bg-orange-50' : ''"
            >
              <button type="button" data-testid="chatbot-history-item" class="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-left" @click="pickSession(s.sessionId)">
                <p class="m-0 truncate text-sm font-medium text-stone-800">{{ s.title }}</p>
                <p class="m-0 mt-0.5 text-xs text-stone-500">{{ s.messageCount }} tin nhắn · {{ formatRelativeTime(s.updatedAt) }}</p>
              </button>
              <span v-if="s.sessionId === sessionId" class="shrink-0 text-[11px] font-semibold text-orange-600">Đang mở</span>
              <NPopconfirm positive-text="Xoá" negative-text="Huỷ" @positive-click="onDeleteSession(s.sessionId)">
                <template #trigger>
                  <button type="button" data-testid="chatbot-history-delete" aria-label="Xoá hội thoại" class="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-stone-400 transition hover:bg-stone-100 hover:text-red-500">
                    <NIcon :size="16"><TrashOutline /></NIcon>
                  </button>
                </template>
                Xoá hội thoại này? Không thể hoàn tác.
              </NPopconfirm>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="!isGuest" class="relative flex min-h-0 flex-1 flex-col">
        <div
          ref="listRef"
          role="log"
          aria-label="Hội thoại với trợ lý"
          :aria-live="loading ? 'off' : 'polite'"
          :aria-busy="loading"
          tabindex="0"
          class="flex-1 space-y-3 overflow-y-auto bg-stone-50/70 p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-400/60"
          :class="ui.chatExpanded ? 'mx-auto w-full max-w-3xl' : ''"
          @scroll.passive="onListScroll"
        >
          <template v-if="showBody">
            <div v-for="(m, index) in messages" :key="index" :class="m.sender === 'BOT' ? '' : 'flex justify-end'">
              <div :class="m.sender === 'BOT' ? 'max-w-[92%]' : 'max-w-[85%]'">
                <div v-if="m.sender === 'BOT'" data-testid="chatbot-bot-message" class="chat-rise whitespace-pre-wrap rounded-2xl rounded-bl-md bg-white px-3 py-2 text-sm leading-relaxed text-stone-700 ring-1 ring-stone-200/70">
                  {{ m.content }}
                </div>
                <div v-else data-testid="chatbot-user-message" class="whitespace-pre-wrap rounded-2xl rounded-br-md bg-orange-600 px-3 py-2 text-sm text-white">
                  {{ m.content }}
                </div>

                <p v-if="m.sender === 'BOT' && m.citations && m.citations.length > 0" class="mt-1 text-[11px] text-stone-500">
                  Nguồn: {{ m.citations.map((c) => c.sourceName).join(', ') }}
                </p>

                <div v-if="m.foods && m.foods.length > 0" class="chat-rise mt-2 divide-y divide-stone-100 overflow-hidden rounded-xl bg-white ring-1 ring-stone-200/70">
                  <RouterLink v-for="f in m.foods" :key="f.id" :to="`/foods/${f.id}`" data-testid="chatbot-food-card" class="flex items-center gap-2.5 px-2.5 py-2 transition hover:bg-orange-50" :aria-label="`Xem chi tiết ${f.name}`">
                    <img :src="f.imageUrl ?? ''" :alt="f.name" loading="lazy" class="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm font-medium text-stone-800">{{ f.name }}</span>
                      <span v-if="f.categoryName" class="block truncate text-xs text-stone-500">{{ f.categoryName }}</span>
                    </span>
                    <NIcon class="shrink-0 text-stone-400" :size="16"><ChevronForwardOutline /></NIcon>
                  </RouterLink>
                </div>

                <div v-if="index === messages.length - 1 && m.sender === 'BOT' && !loading && m.quickReplies && m.quickReplies.length > 0" class="mt-2 flex flex-wrap gap-1.5">
                  <button type="button"
                    v-for="s in m.quickReplies"
                    :key="s"
                    :disabled="loading || unavailable"
                    class="cursor-pointer rounded-md bg-orange-50 px-2.5 py-1.5 text-xs text-orange-700 ring-1 ring-orange-200/70 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
                    @click="handleSend(s)"
                  >
                    {{ s }}
                  </button>
                </div>
              </div>
            </div>

            <div v-if="showStarters" class="flex flex-wrap gap-1.5 pl-0.5">
              <button type="button"
                v-for="s in GREETING_STARTERS"
                :key="s"
                class="cursor-pointer rounded-md bg-orange-50 px-2.5 py-1.5 text-xs text-orange-700 ring-1 ring-orange-200/70 transition hover:bg-orange-100"
                @click="handleSend(s)"
              >
                {{ s }}
              </button>
            </div>
          </template>

          <div v-if="loading" role="status" class="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-white px-3 py-2.5 ring-1 ring-stone-200/70">
            <span class="text-xs text-stone-500">{{ statusText ?? 'Đang trả lời...' }}</span>
          </div>

          <button type="button"
            v-if="error && !loading"
            class="cursor-pointer rounded-md bg-white px-3 py-1.5 text-xs font-medium text-orange-600 ring-1 ring-stone-200 transition hover:bg-orange-50"
            @click="handleRetry"
          >
            Thử lại
          </button>
        </div>

        <button type="button"
          v-if="!atBottom"
          class="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 cursor-pointer rounded-full bg-orange-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg transition hover:bg-orange-500"
          @click="jumpToLatest"
        >
          Tin mới nhất
        </button>
      </div>

      <div v-if="isGuest" class="shrink-0 border-t border-stone-100 bg-white p-4 flex flex-col items-center justify-center gap-2 text-center">
        <p class="text-xs text-stone-500">Bạn cần đăng nhập để sử dụng chatbot.</p>
        <button type="button" class="cursor-pointer rounded-md bg-orange-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-orange-500" @click="router.push('/login')">Đăng nhập</button>
      </div>

      <div v-if="!historyOpen && !isGuest" class="shrink-0 border-t border-stone-100 bg-white p-2.5">
        <div
          v-if="listening || voiceNotice"
          data-testid="chat-voice-status"
          class="mb-1 flex items-center gap-2 text-xs"
          :class="listening ? 'text-orange-600' : 'text-stone-500'"
          aria-live="polite"
        >
          <span v-if="listening" class="flex items-end gap-0.5" aria-hidden="true">
            <span class="h-2 w-0.5 animate-pulse rounded-full bg-orange-600" />
            <span class="h-3 w-0.5 animate-pulse rounded-full bg-orange-600 [animation-delay:150ms]" />
            <span class="h-2 w-0.5 animate-pulse rounded-full bg-orange-600 [animation-delay:300ms]" />
          </span>
          <span class="min-w-0 flex-1">{{ listening ? 'Đang nghe...' : voiceNotice }}</span>
          <button v-if="listening" type="button" class="shrink-0 cursor-pointer border-0 bg-transparent px-1 text-xs font-semibold text-orange-600 hover:underline" @click="stopVoice">Dừng</button>
        </div>
        <!-- Chu hien theo thoi gian that; an voi screen reader de khong doc tung chu. -->
        <div
          v-if="listening && (finalPreview || interimPreview)"
          data-testid="chat-voice-preview"
          class="mb-1 rounded-md bg-orange-50 px-2 py-1.5 text-sm leading-relaxed"
          aria-hidden="true"
        >
          <span class="text-stone-800">{{ finalPreview }}</span><span v-if="finalPreview && interimPreview"> </span><span class="italic text-stone-400">{{ interimPreview }}</span><span class="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-orange-500 align-middle" />
        </div>
        <NInput
          ref="inputRef"
          type="textarea"
          :value="input"
          :disabled="unavailable"
          :placeholder="unavailable ? 'Trợ lý đang tạm tắt' : 'Nhập yêu cầu món ăn...'"
          :input-props="{ 'aria-label': 'Nhập câu hỏi cho chatbot' }"
          :autosize="{ minRows: 1, maxRows: 4 }"
          class="!pr-1.5"
          :class="ui.chatExpanded ? 'mx-auto w-full max-w-3xl' : ''"
          size="large"
          @update:value="setInput"
          @keydown.enter="onEnterKey"
        >
          <template #suffix>
            <NTooltip v-if="voiceSupported" placement="top">
              <template #trigger>
                <button type="button"
                  data-testid="chat-voice-button"
                  :aria-label="listening ? 'Dừng ghi âm' : 'Nhập bằng giọng nói'"
                  :aria-pressed="listening"
                  :disabled="unavailable || loading"
                  class="mr-1 grid h-9 w-9 cursor-pointer place-items-center rounded-full border-0 transition disabled:cursor-not-allowed disabled:bg-stone-200"
                  :class="listening ? 'bg-red-600 text-white' : 'bg-orange-50 text-orange-600 hover:bg-orange-100'"
                  @click="toggleVoice"
                >
                  <NIcon :size="17"><MicOutline /></NIcon>
                </button>
              </template>
              {{ listening ? 'Đang nghe... bấm để dừng' : 'Nhập bằng giọng nói' }}
            </NTooltip>
            <button type="button"
              v-if="!loading"
              aria-label="Gửi câu hỏi"
              :disabled="!input.trim() || unavailable"
              class="grid h-9 w-9 cursor-pointer place-items-center rounded-full border-0 bg-orange-600 text-white transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:bg-stone-200"
              @click="handleSend()"
            >
              <NIcon :size="18"><SendOutline /></NIcon>
            </button>
            <button type="button"
              v-else
              aria-label="Huỷ"
              class="grid h-9 w-9 cursor-pointer place-items-center rounded-full border-0 bg-stone-500 text-white transition hover:bg-stone-600"
              @click="cancelRequest"
            >
              <NIcon :size="18"><StopCircleOutline /></NIcon>
            </button>
          </template>
        </NInput>
      </div>
    </div>

    <button type="button"
      v-if="!ui.chatExpanded"
      data-testid="chatbot-launcher"
      :aria-label="ui.chatOpen ? 'Đóng trợ lý' : 'Mở trợ lý'"
      class="pointer-events-auto grid h-16 w-16 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-orange-600 text-white shadow-2xl shadow-orange-900/30 transition hover:bg-orange-500 max-sm:h-14 max-sm:w-14"
      :class="ui.chatOpen ? 'max-sm:invisible' : ''"
      @click="ui.chatOpen ? ui.closeChat() : ui.openChat()"
    >
      <NIcon :size="28"><CloseOutline v-if="ui.chatOpen" /><ChatbubbleOutline v-else /></NIcon>
    </button>
  </div>
</template>
