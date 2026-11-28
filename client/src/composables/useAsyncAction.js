import { ref } from 'vue';
export default function useAsyncAction(fn) {
    const pending = ref(false);
    let lock = false;
    const run = async (...args) => {
        if (lock)
            return { ok: false, error: new Error('Đang xử lý') };
        lock = true;
        pending.value = true;
        try {
            const data = await fn(...args);
            return { ok: true, data };
        }
        catch (error) {
            return { ok: false, error };
        }
        finally {
            lock = false;
            pending.value = false;
        }
    };
    return { run, pending };
}
