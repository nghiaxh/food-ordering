import { defineStore } from 'pinia';
const KEY = 'auth';
// Email nho san de lan sau chi can nhap mat khau; chi luu khi khach tick "Ghi nho dang nhap".
const REMEMBERED_EMAIL_KEY = 'auth.remembered-email';
const readRememberedEmail = () => {
    const email = localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
    // Storage bi sua tay co the chua chuoi rac, tranh bom vao o email cua form dang nhap.
    return email.includes('@') ? email : '';
};
// Validate schema AuthUser tranh storage bi sua tay gay loi runtime.
const isAuthUser = (value) => {
    if (typeof value !== 'object' || value === null)
        return false;
    const u = value;
    return (typeof u.token === 'string' &&
        u.token.length > 0 &&
        typeof u.id === 'number' &&
        typeof u.email === 'string' &&
        u.email.length > 0 &&
        typeof u.fullName === 'string' &&
        (u.role === 'CUSTOMER' || u.role === 'ADMIN'));
};
const loadUser = () => {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
    if (!raw)
        return null;
    try {
        const parsed = JSON.parse(raw);
        if (isAuthUser(parsed))
            return parsed;
    }
    catch {
        // JSON hong: roi xuong xoa storage o duoi.
    }
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    return null;
};
export const useAuthStore = defineStore('auth', {
    state: () => ({
        user: loadUser(),
    }),
    getters: {
        isAdmin: (state) => state.user?.role === 'ADMIN',
    },
    actions: {
        setUser(user, persist = true) {
            localStorage.removeItem(KEY);
            sessionStorage.removeItem(KEY);
            (persist ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(user));
            // Bo tick "Ghi nho dang nhap" thi xoa email da nho; logout() thi giu lai.
            if (persist)
                localStorage.setItem(REMEMBERED_EMAIL_KEY, user.email);
            else
                localStorage.removeItem(REMEMBERED_EMAIL_KEY);
            this.user = user;
        },
        rememberedEmail() {
            return readRememberedEmail();
        },
        forgetRememberedEmail() {
            localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        },
        logout() {
            localStorage.removeItem(KEY);
            sessionStorage.removeItem(KEY);
            this.user = null;
        },
    },
});
