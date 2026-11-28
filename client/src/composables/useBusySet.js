import { ref, computed } from 'vue';
export default function useBusySet() {
    const busyIds = ref(new Set());
    const mark = (id, value) => {
        const next = new Set(busyIds.value);
        if (value)
            next.add(id);
        else
            next.delete(id);
        busyIds.value = next;
    };
    const has = (id) => busyIds.value.has(id);
    return { busyIds: computed(() => busyIds.value), has, mark };
}
