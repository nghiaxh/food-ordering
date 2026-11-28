import { onUnmounted, ref, watch } from 'vue';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isCanceled = (e) => typeof e === 'object' && e !== null && 'code' in e && e.code === 'ERR_CANCELED';
const isNetworkError = (e) => typeof e === 'object' && e !== null && !('response' in e) && !isCanceled(e);
export default function useAsyncData(fn, deps, options = {}) {
    const { retries = 2 } = options;
    const data = ref();
    const loading = ref(true);
    const error = ref(null);
    let seq = 0;
    let controller = null;
    const run = async () => {
        const current = ++seq;
        controller?.abort();
        controller = new AbortController();
        loading.value = true;
        error.value = null;
        for (let attempt = 0;; attempt++) {
            try {
                const result = await fn(controller.signal);
                if (current !== seq)
                    return;
                data.value = result;
                loading.value = false;
                return;
            }
            catch (e) {
                if (current !== seq || isCanceled(e))
                    return;
                if (attempt < retries && isNetworkError(e)) {
                    await sleep(300 * (attempt + 1));
                    if (current === seq)
                        continue;
                    return;
                }
                error.value = e;
                loading.value = false;
                return;
            }
        }
    };
    watch(deps, run, { immediate: true, deep: true });
    onUnmounted(() => {
        seq += 1;
        controller?.abort();
    });
    const refresh = () => run();
    return { data, loading, error, refresh };
}
