import { defineStore } from 'pinia';
export const useUiStore = defineStore('ui', {
    state: () => ({
        activeDrawer: null,
        chatOpen: false,
        // Mo rong khung chat thanh toan vung duoi header; dong chat thi tra ve kich thuoc nho.
        chatExpanded: false,
    }),
    actions: {
        openDrawer(drawer) {
            this.activeDrawer = drawer;
        },
        closeDrawer() {
            this.activeDrawer = null;
        },
        openChat() {
            this.chatOpen = true;
        },
        closeChat() {
            this.chatOpen = false;
            this.chatExpanded = false;
        },
        setChatExpanded(value) {
            this.chatExpanded = value;
        },
        toggleChatExpanded() {
            this.chatExpanded = !this.chatExpanded;
        },
    },
});
